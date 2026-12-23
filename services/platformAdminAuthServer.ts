import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import QRCode from 'qrcode';
import { Express, NextFunction, Request, Response } from 'express';
import {
  AttendanceHubTokenRecord,
  AttendanceHubTokenScope,
  InstitutionSubscription,
  PlatformAuthAuditEntry,
  PlatformFailedAttempt,
  PlatformGlobalSettings,
  PlatformRecoveryCodeInfo,
  SalesInquiry,
} from '../types';
import { eduosRepository, hashPassword, verifyPassword } from './eduosRepository';

interface EncryptedPayload {
  iv: string;
  tag: string;
  ciphertext: string;
}

export interface StoredAttendanceToken extends AttendanceHubTokenRecord {
  tokenHash: string;
}

interface StoredRecoveryCode {
  id: string;
  label: string;
  hint: string;
  hash: string;
  used: boolean;
  usedAt?: string;
}

interface PlatformAdminStore {
  configured: boolean;
  pinHash?: string;
  encryptedTotpSecret?: EncryptedPayload;
  pendingEncryptedTotpSecret?: EncryptedPayload;
  totpEnrolledAt?: string;
  lastUsedTotpStep?: number;
  recoveryCodeHashes: StoredRecoveryCode[];
  pendingRecoveryCodeHashes?: StoredRecoveryCode[];
  pendingRecoveryPlaintexts?: string[];
  globalSettings: PlatformGlobalSettings;
  loginAudits: PlatformAuthAuditEntry[];
  failedAttempts: PlatformFailedAttempt[];
  lockouts: Record<string, { failures: number; lockedUntil?: number }>;
  attendanceHubTokens: StoredAttendanceToken[];
  consumedResetTokenHashes?: string[];
  lastControlledTotpResetAt?: string;
}

interface ChallengePayload {
  kind: 'challenge';
  sid: string;
  stage: 'pin';
  ip: string;
  exp: number;
}

interface ResetChallengePayload {
  kind: 'totp_reset';
  rid: string;
  ip: string;
  exp: number;
}

interface PendingControlledReset {
  secretBase32: string;
  encryptedPayload: EncryptedPayload;
  useEnvKey: boolean;
  stagedKeyHex?: string;
  stagedKeyBuf: Buffer;
  recoveryCodeHashes: StoredRecoveryCode[];
  resetTokenHash?: string;
  exp: number;
}

interface SessionPayload {
  kind: 'session';
  jti: string;
  operator: string;
  role: 'platform_admin';
  exp: number;
}

interface AuthedRequest extends Request {
  platformAdmin?: { operator: string; jti: string; exp: number };
}

export const DEFAULT_PLATFORM_GLOBAL_SETTINGS: PlatformGlobalSettings = {
  platformName: 'EduOS · AI-Powered Education OS',
  supportEmail: 'governance@eduos.edu',
  maintenanceMode: false,
  maintenanceBanner: '',
  allowPublicInstitutionRequests: true,
  requireAccreditationVerification: true,
  defaultExpectedArrivalTime: '08:30',
  defaultGracePeriodMinutes: 15,
  maxFailedLoginAttempts: 5,
  lockoutDurationMinutes: 15,
  enforceBiometricGateConfidence: 80,
  globalAiAssistantEnabled: true,
  globalBiometricsEnabled: true,
};

const SESSION_SIGNING_SECRET =
  process.env.PLATFORM_ADMIN_SESSION_SECRET ||
  process.env.TENANT_SESSION_SECRET ||
  crypto.randomBytes(32).toString('hex');

const MAX_AUDIT_ROWS = 250;
const CHALLENGE_TTL_MS = 5 * 60 * 1000;
const SESSION_TTL_MS = 4 * 60 * 60 * 1000;
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const SESSION_COOKIE_NAME = 'eduos_platform_session';

const revokedSessionIds = new Map<string, number>();

let activeStorePath = path.join(process.cwd(), 'data', 'platform_admin.json');
let activeKeyFilePath = path.join(process.cwd(), 'data', '.platform_totp.key');
let cachedStore: PlatformAdminStore | null = null;
let cachedTotpKeyHex: string | null = null;

export class TotpDecryptionError extends Error {
  readonly code: 'TOTP_KEY_MISSING' | 'TOTP_KEY_MISMATCH';

  constructor(code: 'TOTP_KEY_MISSING' | 'TOTP_KEY_MISMATCH', message: string) {
    super(message);
    this.name = 'TotpDecryptionError';
    this.code = code;
  }
}

export interface PlatformTotpKeyDiagnostics {
  totpEnvKeyConfigured: boolean;
  totpKeyInStore: boolean;
  totpEnrolled: boolean;
  totpDecryptionHealthy: boolean | null;
  totpKeySource: string | null;
  totpDecryptionIssue: 'key_missing' | 'key_mismatch' | null;
}

let totpDiagnosticState: {
  totpDecryptionHealthy: boolean | null;
  totpKeySource: string | null;
  totpDecryptionIssue: 'key_missing' | 'key_mismatch' | null;
} = {
  totpDecryptionHealthy: null,
  totpKeySource: null,
  totpDecryptionIssue: null,
};

export function getPlatformTotpKeyDiagnostics(): PlatformTotpKeyDiagnostics {
  const store = cachedStore;
  return {
    totpEnvKeyConfigured: Boolean(process.env.PLATFORM_ADMIN_TOTP_ENCRYPTION_KEY?.trim()),
    totpKeyInStore: Boolean(cachedTotpKeyHex && /^[0-9a-f]{64}$/i.test(cachedTotpKeyHex)),
    totpEnrolled: Boolean(store?.encryptedTotpSecret),
    totpDecryptionHealthy: totpDiagnosticState.totpDecryptionHealthy,
    totpKeySource: totpDiagnosticState.totpKeySource,
    totpDecryptionIssue: totpDiagnosticState.totpDecryptionIssue,
  };
}

function cleanRevokedSessions() {
  const now = Date.now();
  for (const [jti, exp] of revokedSessionIds.entries()) {
    if (exp <= now) revokedSessionIds.delete(jti);
  }
}

function getClientIp(req: Request): string {
  const ip = req.ip || req.socket?.remoteAddress || 'unknown';
  return String(ip).replace(/^::ffff:/, '');
}

function getUserAgent(req: Request): string {
  return String(req.headers['user-agent'] || 'Unknown Client').slice(0, 140);
}

function timingSafeTextEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

const pendingControlledResets = new Map<string, PendingControlledReset>();

function cleanPendingControlledResets() {
  const now = Date.now();
  for (const [rid, entry] of pendingControlledResets.entries()) {
    if (entry.exp <= now) pendingControlledResets.delete(rid);
  }
}

function signToken(
  payload: ChallengePayload | ResetChallengePayload | SessionPayload
): string {
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(body)
    .digest('base64url');
  return `${body}.${sig}`;
}

function verifyToken<T extends ChallengePayload | ResetChallengePayload | SessionPayload>(
  token: string,
  expectedKind: T['kind']
): T | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(body)
    .digest('base64url');
  if (!timingSafeTextEqual(sig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as T;
    if (!parsed || parsed.kind !== expectedKind || typeof parsed.exp !== 'number') {
      return null;
    }
    if (parsed.exp <= Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

function encodeBase32(buffer: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = '';
  for (let i = 0; i < buffer.length; i++) {
    value = (value << 8) | buffer[i];
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

function decodeBase32(base32: string): Buffer {
  const cleaned = base32.toUpperCase().replace(/=+$/, '').replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (let i = 0; i < cleaned.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(cleaned[i]);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

function computeTotpAtStep(secretBase32: string, stepCounter: number): string {
  const key = decodeBase32(secretBase32);
  const counterBuf = Buffer.alloc(8);
  const high = Math.floor(stepCounter / 0x100000000);
  const low = stepCounter >>> 0;
  counterBuf.writeUInt32BE(high, 0);
  counterBuf.writeUInt32BE(low, 4);

  const hmac = crypto.createHmac('sha1', key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(binary % 1000000).padStart(6, '0');
}

function verifyTotpCode(
  secretBase32: string,
  codeInput: string,
  lastUsedStep?: number
): { valid: boolean; matchedStep?: number; replayed?: boolean } {
  const normalized = String(codeInput || '').replace(/\s+/g, '');
  if (!/^\d{6}$/.test(normalized)) {
    return { valid: false };
  }
  const currentStep = Math.floor(Date.now() / 1000 / 30);
  for (const delta of [-1, 0, 1]) {
    const step = currentStep + delta;
    const expected = computeTotpAtStep(secretBase32, step);
    if (timingSafeTextEqual(normalized, expected)) {
      if (typeof lastUsedStep === 'number' && step <= lastUsedStep) {
        return { valid: false, replayed: true };
      }
      return { valid: true, matchedStep: step };
    }
  }
  return { valid: false };
}

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie;
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const key = part.slice(0, idx).trim();
      const val = part.slice(idx + 1).trim();
      out[key] = decodeURIComponent(val);
    }
  }
  return out;
}

export function extractPlatformAdminSession(
  req: Request
): { session: SessionPayload; viaCookie: boolean } | null {
  cleanRevokedSessions();
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    const verified = verifyToken<SessionPayload>(token, 'session');
    if (verified && !revokedSessionIds.has(verified.jti)) {
      return { session: verified, viaCookie: false };
    }
  }
  const cookies = parseCookies(req);
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  if (cookieToken) {
    const verified = verifyToken<SessionPayload>(cookieToken, 'session');
    if (verified && !revokedSessionIds.has(verified.jti)) {
      return { session: verified, viaCookie: true };
    }
  }
  return null;
}

function generateRecoveryCodeBatch(count = 5): {
  plaintexts: string[];
  stored: StoredRecoveryCode[];
} {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const randChunk = (len: number) => {
    const bytes = crypto.randomBytes(len);
    let out = '';
    for (let i = 0; i < len; i++) {
      out += alphabet[bytes[i] % alphabet.length];
    }
    return out;
  };

  const plaintexts: string[] = [];
  const stored: StoredRecoveryCode[] = [];
  for (let i = 0; i < count; i++) {
    const code = `EDUOS-${randChunk(4)}-${randChunk(4)}`;
    plaintexts.push(code);
    stored.push({
      id: `rec-${Date.now()}-${i + 1}-${crypto.randomBytes(2).toString('hex')}`,
      label: `Recovery Code ${i + 1}`,
      hint: `${code.slice(0, 8)}••••${code.slice(-2)}`,
      hash: hashPassword(code),
      used: false,
    });
  }
  return { plaintexts, stored };
}

function normalizeStore(parsed?: Partial<PlatformAdminStore> | null): PlatformAdminStore {
  return {
    configured: Boolean(parsed?.configured),
    pinHash: parsed?.pinHash,
    encryptedTotpSecret: parsed?.encryptedTotpSecret,
    pendingEncryptedTotpSecret: parsed?.pendingEncryptedTotpSecret,
    totpEnrolledAt: parsed?.totpEnrolledAt,
    lastUsedTotpStep: parsed?.lastUsedTotpStep,
    recoveryCodeHashes: Array.isArray(parsed?.recoveryCodeHashes)
      ? parsed!.recoveryCodeHashes
      : [],
    pendingRecoveryCodeHashes: Array.isArray(parsed?.pendingRecoveryCodeHashes)
      ? parsed!.pendingRecoveryCodeHashes
      : undefined,
    pendingRecoveryPlaintexts: Array.isArray(parsed?.pendingRecoveryPlaintexts)
      ? parsed!.pendingRecoveryPlaintexts
      : undefined,
    globalSettings: {
      ...DEFAULT_PLATFORM_GLOBAL_SETTINGS,
      ...(parsed?.globalSettings || {}),
    },
    loginAudits: Array.isArray(parsed?.loginAudits) ? parsed!.loginAudits : [],
    failedAttempts: Array.isArray(parsed?.failedAttempts) ? parsed!.failedAttempts : [],
    lockouts: parsed?.lockouts && typeof parsed.lockouts === 'object' ? parsed.lockouts : {},
    attendanceHubTokens: Array.isArray(parsed?.attendanceHubTokens)
      ? parsed!.attendanceHubTokens
      : [],
    consumedResetTokenHashes: Array.isArray(parsed?.consumedResetTokenHashes)
      ? parsed!.consumedResetTokenHashes
      : undefined,
    lastControlledTotpResetAt:
      typeof parsed?.lastControlledTotpResetAt === 'string'
        ? parsed.lastControlledTotpResetAt
        : undefined,
  };
}

function cloneStore(store: PlatformAdminStore): PlatformAdminStore {
  return JSON.parse(JSON.stringify(store)) as PlatformAdminStore;
}

function getStoreSync(): PlatformAdminStore {
  if (cachedStore) return cachedStore;
  try {
    if (fs.existsSync(activeStorePath)) {
      const parsed = JSON.parse(fs.readFileSync(activeStorePath, 'utf8'));
      cachedStore = normalizeStore(parsed);
      return cachedStore;
    }
  } catch (err) {
    console.error('Failed to load platform_admin store:', err);
  }
  cachedStore = normalizeStore(null);
  return cachedStore;
}

async function loadFreshStore(): Promise<PlatformAdminStore> {
  if (eduosRepository.isSupabaseActive()) {
    const loaded = await eduosRepository.loadPlatformAdminState<PlatformAdminStore>(activeStorePath);
    if (loaded) {
      cachedStore = normalizeStore(loaded);
      return cachedStore;
    }
  }
  return getStoreSync();
}

async function saveStore(
  store: PlatformAdminStore,
  options: { verifyReadBack?: boolean } = {}
): Promise<void> {
  await eduosRepository.savePlatformAdminState(store, activeStorePath, options);
  cachedStore = store;
}

export function getPlatformGlobalSettings(): PlatformGlobalSettings {
  return getStoreSync().globalSettings;
}

function validateBearerTokenAgainstStore(
  rawToken: string,
  store: PlatformAdminStore
): {
  valid: boolean;
  reason?: string;
  record?: StoredAttendanceToken;
} {
  if (!rawToken || !rawToken.startsWith('eduos_hub_')) {
    return { valid: false, reason: 'Invalid Attendance Hub token format.' };
  }
  const tokenHash = crypto.createHash('sha256').update(rawToken.trim()).digest('hex');
  const found = store.attendanceHubTokens.find((t) => timingSafeTextEqual(t.tokenHash, tokenHash));
  if (!found) {
    return { valid: false, reason: 'Unrecognized Attendance Hub token.' };
  }
  if (found.status !== 'active') {
    return { valid: false, reason: 'Attendance Hub token has been revoked.' };
  }
  if (new Date(found.expiresAt).getTime() <= Date.now()) {
    return { valid: false, reason: 'Attendance Hub token has expired.' };
  }
  const inst = eduosRepository.getInstitutionById(found.institutionId);
  if (!inst) {
    return { valid: false, reason: 'Target institution not found.' };
  }
  if (inst.status === 'suspended') {
    return { valid: false, reason: 'Target institution tenant is currently suspended.' };
  }
  return { valid: true, record: found };
}

export function verifyAttendanceHubBearerToken(rawToken: string): {
  valid: boolean;
  reason?: string;
  record?: StoredAttendanceToken;
} {
  return validateBearerTokenAgainstStore(rawToken, getStoreSync());
}

export async function verifyAttendanceHubBearerTokenAsync(rawToken: string): Promise<{
  valid: boolean;
  reason?: string;
  record?: StoredAttendanceToken;
}> {
  if (!rawToken || !rawToken.startsWith('eduos_hub_')) {
    return { valid: false, reason: 'Invalid Attendance Hub token format.' };
  }
  const store = eduosRepository.isSupabaseActive()
    ? await loadFreshStore()
    : getStoreSync();
  return validateBearerTokenAgainstStore(rawToken, store);
}

export async function registerPlatformAdminRoutes(app: Express, dataDir: string) {
  activeStorePath = path.join(dataDir, 'platform_admin.json');
  activeKeyFilePath = path.join(dataDir, '.platform_totp.key');

  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  // Back up any local Platform Admin state or TOTP key files before reading or migrating
  eduosRepository.backupLocalPlatformFiles(activeStorePath, activeKeyFilePath);

  const initialLoaded = await eduosRepository.loadPlatformAdminState<PlatformAdminStore>(activeStorePath);
  cachedStore = normalizeStore(initialLoaded);
  cachedTotpKeyHex = await eduosRepository.loadPlatformTotpKey(activeKeyFilePath);

  const startupTableCheck = await eduosRepository.checkPlatformAdminStateTable();
  if (startupTableCheck.supabaseActive) {
    const roundTrip = await eduosRepository.verifyPlatformAdminStateRoundTrip();
    if (startupTableCheck.tableReadable && roundTrip.writable && roundTrip.readable) {
      console.log(
        `Platform Admin Store: Supabase PostgreSQL (${startupTableCheck.supabaseProjectHost || 'active'}) · writable=true · readable=true · primary=${startupTableCheck.hasPrimaryRow} · totp_key=${startupTableCheck.hasTotpKeyRow}`
      );
    } else {
      console.error(
        `Platform Admin Store: Supabase verification failed (${startupTableCheck.supabaseProjectHost || 'active'}): ${roundTrip.error || startupTableCheck.lastError}`
      );
    }
  } else {
    console.log('Platform Admin Store: Running on local encrypted-permission JSON fallback.');
  }

  type KeySource =
    | 'env_sha256'
    | 'env_raw_hex'
    | 'memory'
    | 'supabase_totp_key'
    | 'local_key_file';

  interface CandidateDecryptionKey {
    source: KeySource;
    keyHex?: string;
    key: Buffer;
  }

  function tryAes256GcmDecrypt(payload: EncryptedPayload, key: Buffer): string | null {
    if (!payload?.iv || !payload?.tag || !payload?.ciphertext) return null;
    try {
      const decipher = crypto.createDecipheriv(
        'aes-256-gcm',
        key,
        Buffer.from(payload.iv, 'hex')
      );
      decipher.setAuthTag(Buffer.from(payload.tag, 'hex'));
      const plain = Buffer.concat([
        decipher.update(Buffer.from(payload.ciphertext, 'hex')),
        decipher.final(),
      ])
        .toString('utf8')
        .trim();
      if (!/^[A-Z2-7]{8,}={0,6}$/i.test(plain)) {
        return null;
      }
      return plain;
    } catch {
      return null;
    }
  }

  async function collectCandidateDecryptionKeys(): Promise<{
    candidates: CandidateDecryptionKey[];
    supabaseHex: string | null;
  }> {
    const candidates: CandidateDecryptionKey[] = [];
    const seenBuffers = new Set<string>();
    const addCandidate = (candidate: CandidateDecryptionKey) => {
      const bufId = candidate.key.toString('hex');
      if (seenBuffers.has(bufId)) return;
      seenBuffers.add(bufId);
      candidates.push(candidate);
    };

    const envKey = process.env.PLATFORM_ADMIN_TOTP_ENCRYPTION_KEY?.trim();
    if (envKey && envKey.length > 0) {
      addCandidate({
        source: 'env_sha256',
        key: crypto.createHash('sha256').update(envKey).digest(),
      });
      if (/^[0-9a-f]{64}$/i.test(envKey)) {
        addCandidate({
          source: 'env_raw_hex',
          key: Buffer.from(envKey, 'hex'),
        });
      }
    }

    if (cachedTotpKeyHex && /^[0-9a-f]{64}$/i.test(cachedTotpKeyHex)) {
      addCandidate({
        source: 'memory',
        keyHex: cachedTotpKeyHex,
        key: Buffer.from(cachedTotpKeyHex, 'hex'),
      });
    }

    const supabaseHex = await eduosRepository.loadPlatformTotpKey(activeKeyFilePath);
    if (supabaseHex && /^[0-9a-f]{64}$/i.test(supabaseHex)) {
      if (!cachedTotpKeyHex) cachedTotpKeyHex = supabaseHex;
      addCandidate({
        source: 'supabase_totp_key',
        keyHex: supabaseHex,
        key: Buffer.from(supabaseHex, 'hex'),
      });
    }

    const localHex = eduosRepository.readLocalPlatformTotpKey(activeKeyFilePath);
    if (localHex && /^[0-9a-f]{64}$/i.test(localHex)) {
      addCandidate({
        source: 'local_key_file',
        keyHex: localHex,
        key: Buffer.from(localHex, 'hex'),
      });
    }

    return { candidates, supabaseHex };
  }

  async function decryptTotpSecretWithRecovery(
    payload: EncryptedPayload,
    options: { allowHealLocalToSupabase?: boolean } = {}
  ): Promise<{ secret: string; source: KeySource; key: Buffer }> {
    const { candidates, supabaseHex } = await collectCandidateDecryptionKeys();
    if (candidates.length === 0) {
      throw new TotpDecryptionError(
        'TOTP_KEY_MISSING',
        'Stored authenticator encryption key is missing. Restore the original PLATFORM_ADMIN_TOTP_ENCRYPTION_KEY or .platform_totp.key without resetting enrollment.'
      );
    }

    let supabaseKeyFailed = false;
    for (const candidate of candidates) {
      const decrypted = tryAes256GcmDecrypt(payload, candidate.key);
      if (decrypted) {
        if (candidate.keyHex) {
          cachedTotpKeyHex = candidate.keyHex;
          if (
            options.allowHealLocalToSupabase &&
            candidate.source === 'local_key_file' &&
            eduosRepository.isSupabaseActive()
          ) {
            if (!supabaseHex) {
              await eduosRepository.savePlatformTotpKey(candidate.keyHex, activeKeyFilePath, {
                overwrite: false,
              });
            } else if (supabaseKeyFailed) {
              await eduosRepository.savePlatformTotpKey(candidate.keyHex, activeKeyFilePath, {
                overwrite: true,
              });
              console.log(
                'Platform Admin TOTP: Synced verified local encryption key to Supabase after mismatch check.'
              );
            }
          }
        }
        return { secret: decrypted, source: candidate.source, key: candidate.key };
      }
      if (candidate.source === 'supabase_totp_key') {
        supabaseKeyFailed = true;
      }
    }

    throw new TotpDecryptionError(
      'TOTP_KEY_MISMATCH',
      'Unable to decrypt stored authenticator secret: encryption key mismatch. Restore the original encryption key; existing enrollment has been preserved.'
    );
  }

  async function getEncryptionKeyForWrite(store: PlatformAdminStore): Promise<Buffer> {
    const envKey = process.env.PLATFORM_ADMIN_TOTP_ENCRYPTION_KEY?.trim();
    if (envKey && envKey.length > 0) {
      return crypto.createHash('sha256').update(envKey).digest();
    }
    if (cachedTotpKeyHex && /^[0-9a-f]{64}$/i.test(cachedTotpKeyHex)) {
      return Buffer.from(cachedTotpKeyHex, 'hex');
    }
    const existingHex = await eduosRepository.loadPlatformTotpKey(activeKeyFilePath);
    if (existingHex && /^[0-9a-f]{64}$/i.test(existingHex)) {
      cachedTotpKeyHex = existingHex;
      return Buffer.from(existingHex, 'hex');
    }
    const localHex = eduosRepository.readLocalPlatformTotpKey(activeKeyFilePath);
    if (localHex && /^[0-9a-f]{64}$/i.test(localHex)) {
      cachedTotpKeyHex = localHex;
      return Buffer.from(localHex, 'hex');
    }

    // Never silently generate a replacement key when an encrypted authenticator secret already exists
    if (store.encryptedTotpSecret || store.pendingEncryptedTotpSecret) {
      throw new TotpDecryptionError(
        'TOTP_KEY_MISSING',
        'Stored authenticator encryption key is missing. Refusing to generate a replacement key while an encrypted authenticator secret exists.'
      );
    }

    const generated = crypto.randomBytes(32).toString('hex');
    await eduosRepository.savePlatformTotpKey(generated, activeKeyFilePath, { overwrite: false });
    cachedTotpKeyHex = generated;
    return Buffer.from(generated, 'hex');
  }

  async function encryptTotpSecretAsync(
    secretBase32: string,
    store: PlatformAdminStore,
    explicitKey?: Buffer
  ): Promise<EncryptedPayload> {
    const key = explicitKey || (await getEncryptionKeyForWrite(store));
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    const ciphertext = Buffer.concat([cipher.update(secretBase32, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return {
      iv: iv.toString('hex'),
      tag: tag.toString('hex'),
      ciphertext: ciphertext.toString('hex'),
    };
  }

  async function decryptTotpSecretAsync(payload: EncryptedPayload): Promise<string> {
    const resolved = await decryptTotpSecretWithRecovery(payload, {
      allowHealLocalToSupabase: true,
    });
    return resolved.secret;
  }

  if (cachedStore.encryptedTotpSecret) {
    try {
      const verified = await decryptTotpSecretWithRecovery(cachedStore.encryptedTotpSecret, {
        allowHealLocalToSupabase: true,
      });
      totpDiagnosticState = {
        totpDecryptionHealthy: true,
        totpKeySource: verified.source,
        totpDecryptionIssue: null,
      };
      console.log(
        `Platform Admin TOTP: Enrolled secret decryption verified via ${verified.source}.`
      );
    } catch (err: any) {
      const code = err instanceof TotpDecryptionError ? err.code : 'TOTP_KEY_MISMATCH';
      totpDiagnosticState = {
        totpDecryptionHealthy: false,
        totpKeySource: null,
        totpDecryptionIssue: code === 'TOTP_KEY_MISSING' ? 'key_missing' : 'key_mismatch',
      };
      console.error(`Platform Admin TOTP startup health check failed [${code}]: ${err?.message || err}`);
    }
  } else {
    totpDiagnosticState = {
      totpDecryptionHealthy: null,
      totpKeySource: null,
      totpDecryptionIssue: null,
    };
  }

  function getEnvPin(): string {
    return (process.env.PLATFORM_ADMIN_PIN || '').trim();
  }

  function isCredentialReady(store: PlatformAdminStore): boolean {
    if (getEnvPin().length >= 4) return true;
    return Boolean(store.configured && store.pinHash);
  }

  function checkPin(pinInput: string, store: PlatformAdminStore): boolean {
    const envPin = getEnvPin();
    if (envPin) {
      return timingSafeTextEqual(pinInput, envPin);
    }
    return store.pinHash ? verifyPassword(pinInput, store.pinHash) : false;
  }

  async function recordFailure(
    store: PlatformAdminStore,
    req: Request,
    step: PlatformFailedAttempt['step'],
    reason: string,
    operatorAttempted?: string
  ) {
    const nextStore = cloneStore(store);
    const ip = getClientIp(req);
    const entry: PlatformFailedAttempt = {
      id: `fail-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      step,
      ip,
      usernameAttempted: operatorAttempted ? operatorAttempted.slice(0, 64) : 'Platform Admin',
      reason,
      userAgent: getUserAgent(req),
      timestamp: new Date().toISOString(),
    };
    nextStore.failedAttempts = [entry, ...nextStore.failedAttempts].slice(0, MAX_AUDIT_ROWS);

    const maxFailures = Math.max(3, Number(nextStore.globalSettings.maxFailedLoginAttempts) || 5);
    const lockWindowMs = Math.max(1, Number(nextStore.globalSettings.lockoutDurationMinutes) || 15) * 60 * 1000;

    const prevLock = nextStore.lockouts[ip] || { failures: 0 };
    const nextFailures = prevLock.failures + 1;
    nextStore.lockouts[ip] = {
      failures: nextFailures,
      lockedUntil: nextFailures >= maxFailures ? Date.now() + lockWindowMs : undefined,
    };
    try {
      await saveStore(nextStore);
    } catch (err: any) {
      console.error('Failed to persist Platform Admin failed-attempt telemetry:', err?.message || err);
    }
  }

  async function recordAudit(
    store: PlatformAdminStore,
    req: Request,
    event: PlatformAuthAuditEntry['event'],
    operator = 'Platform Admin',
    saveOptions: { verifyReadBack?: boolean } = {}
  ) {
    const entry: PlatformAuthAuditEntry = {
      id: `auth-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      event,
      username: operator,
      ip: getClientIp(req),
      userAgent: getUserAgent(req),
      timestamp: new Date().toISOString(),
    };
    store.loginAudits = [entry, ...store.loginAudits].slice(0, MAX_AUDIT_ROWS);
    await saveStore(store, saveOptions);
  }

  async function isIpLocked(store: PlatformAdminStore, ip: string): Promise<number> {
    const record = store.lockouts[ip];
    if (!record || !record.lockedUntil) return 0;
    if (record.lockedUntil <= Date.now()) {
      const nextStore = cloneStore(store);
      delete nextStore.lockouts[ip];
      try {
        await saveStore(nextStore);
      } catch (err: any) {
        console.error('Failed to clear expired IP lockout:', err?.message || err);
      }
      return 0;
    }
    return Math.ceil((record.lockedUntil - Date.now()) / 1000);
  }

  function extractAuthSession(req: Request): { session: SessionPayload; viaCookie: boolean } | null {
    return extractPlatformAdminSession(req);
  }

  function isSameOriginMutation(req: Request): boolean {
    const origin = req.headers.origin;
    const host = (req.headers['x-forwarded-host'] || req.headers.host || '')
      .toString()
      .split(',')[0]
      .trim();
    if (origin && host) {
      try {
        const parsedOrigin = new URL(origin);
        if (parsedOrigin.host === host) return true;
      } catch {
        return false;
      }
    }
    return req.headers['x-requested-with'] === 'EduOS-Platform';
  }

  function requirePlatformAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
    const extracted = extractAuthSession(req);
    if (!extracted) {
      return res.status(401).json({ error: 'Platform Admin authentication required.' });
    }
    if (
      extracted.viaCookie &&
      ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase()) &&
      !isSameOriginMutation(req)
    ) {
      return res.status(403).json({ error: 'Cross-origin request blocked.' });
    }
    req.platformAdmin = {
      operator: extracted.session.operator,
      jti: extracted.session.jti,
      exp: extracted.session.exp,
    };
    return next();
  }

  function setSessionCookie(res: Response, token: string) {
    res.cookie(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      partitioned: true,
      path: '/',
      maxAge: SESSION_TTL_MS,
    });
  }

  function clearSessionCookie(res: Response) {
    res.clearCookie(SESSION_COOKIE_NAME, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      partitioned: true,
      path: '/',
    });
  }

  function getConfiguredEnvResetTokenHash(store: PlatformAdminStore): string | null {
    const raw = (process.env.PLATFORM_ADMIN_TOTP_RESET_TOKEN || '').trim();
    if (raw.length < 16) return null;
    const hash = crypto.createHash('sha256').update(raw).digest('hex');
    if (
      Array.isArray(store.consumedResetTokenHashes) &&
      store.consumedResetTokenHashes.includes(hash)
    ) {
      return null;
    }
    return hash;
  }

  function isControlledRecoveryPermitted(store: PlatformAdminStore): boolean {
    if (!store.encryptedTotpSecret) return false;
    const diag = getPlatformTotpKeyDiagnostics();
    if (diag.totpDecryptionHealthy === false) return true;
    return getConfiguredEnvResetTokenHash(store) !== null;
  }

  // 1. Public Status Probe (NO secrets, only setup/session status)
  app.get('/api/platform-admin/status', async (req: Request, res: Response) => {
    const store = await loadFreshStore();
    const extracted = extractAuthSession(req);
    const ip = getClientIp(req);
    const lockSeconds = await isIpLocked(store, ip);
    const diag = getPlatformTotpKeyDiagnostics();
    const controlledRecoveryAvailable = isControlledRecoveryPermitted(store);
    res.json({
      needsInitialSetup: !isCredentialReady(store),
      totpEnrolled: Boolean(store.encryptedTotpSecret),
      totpDecryptionHealthy: diag.totpDecryptionHealthy,
      totpDecryptionIssue: diag.totpDecryptionIssue,
      controlledRecoveryAvailable,
      authenticated: Boolean(extracted),
      operator: extracted ? extracted.session.operator : undefined,
      lockedSeconds: lockSeconds,
    });
  });

  // 2. First-Run PIN Bootstrap (Only when PLATFORM_ADMIN_PIN env is unset and store is unconfigured)
  app.post('/api/platform-admin/bootstrap', async (req: Request, res: Response) => {
    try {
      const store = await loadFreshStore();
      if (isCredentialReady(store)) {
        return res.status(403).json({
          error: 'Platform Access PIN is already configured.',
        });
      }

      const cleanPin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
      if (!/^\d{4,12}$/.test(cleanPin)) {
        return res.status(400).json({ error: 'Platform Access PIN must be 4 to 12 digits.' });
      }

      const nextStore = cloneStore(store);
      nextStore.configured = true;
      nextStore.pinHash = hashPassword(cleanPin);
      await recordAudit(nextStore, req, 'INITIAL_SETUP', 'Platform Admin');

      return res.json({ ok: true, configured: true });
    } catch (err: any) {
      console.error('POST /api/platform-admin/bootstrap error:', err?.message || err);
      return res.status(500).json({
        error: err?.message || 'Failed to persist Platform Access PIN to database.',
      });
    }
  });

  // 3. Step 1: Verify Platform Access PIN -> Immediately Prepare Step 2 (Authenticator TOTP / QR + Recovery Codes)
  app.post('/api/platform-admin/auth/step-pin', async (req: Request, res: Response) => {
    try {
      const store = await loadFreshStore();
      if (!isCredentialReady(store)) {
        return res.status(412).json({ error: 'Initial Platform Access PIN setup required.' });
      }

      const ip = getClientIp(req);
      const lockSec = await isIpLocked(store, ip);
      if (lockSec > 0) {
        await recordFailure(store, req, 'LOCKOUT', `Blocked during ${lockSec}s lockout cooldown`);
        return res.status(429).json({
          error: `Too many failed verification attempts. Retry in ${Math.ceil(lockSec / 60)} minute(s).`,
          lockedSeconds: lockSec,
        });
      }

      const pin = typeof req.body?.pin === 'string' ? req.body.pin.trim() : '';
      if (!pin || !checkPin(pin, store)) {
        await recordFailure(store, req, 'PIN', 'Invalid Platform Access PIN');
        return res.status(401).json({ error: 'Invalid Platform Access PIN.' });
      }

      const challengeToken = signToken({
        kind: 'challenge',
        sid: crypto.randomBytes(16).toString('hex'),
        stage: 'pin',
        ip,
        exp: Date.now() + CHALLENGE_TTL_MS,
      });

      if (store.encryptedTotpSecret) {
        let diag = getPlatformTotpKeyDiagnostics();
        if (diag.totpDecryptionHealthy === null) {
          try {
            const verified = await decryptTotpSecretWithRecovery(store.encryptedTotpSecret, {
              allowHealLocalToSupabase: true,
            });
            totpDiagnosticState = {
              totpDecryptionHealthy: true,
              totpKeySource: verified.source,
              totpDecryptionIssue: null,
            };
          } catch (err: any) {
            const code = err instanceof TotpDecryptionError ? err.code : 'TOTP_KEY_MISMATCH';
            totpDiagnosticState = {
              totpDecryptionHealthy: false,
              totpKeySource: null,
              totpDecryptionIssue: code === 'TOTP_KEY_MISSING' ? 'key_missing' : 'key_mismatch',
            };
          }
          diag = getPlatformTotpKeyDiagnostics();
        }
        const controlledRecoveryAvailable = isControlledRecoveryPermitted(store);
        return res.json({
          ok: true,
          challengeToken,
          totpSetupRequired: false,
          recoveryCodesRemaining: store.recoveryCodeHashes.filter((r) => !r.used).length,
          totpDecryptionHealthy: diag.totpDecryptionHealthy,
          totpDecryptionIssue: diag.totpDecryptionIssue,
          controlledRecoveryAvailable,
          resetTokenConfigured: controlledRecoveryAvailable
            ? getConfiguredEnvResetTokenHash(store) !== null
            : false,
        });
      }

      // First-time Authenticator enrollment: generate encrypted TOTP secret + 5 hashed recovery codes
      let manualSecret: string;
      let recoveryPlaintexts: string[];

      if (
        store.pendingEncryptedTotpSecret &&
        store.pendingRecoveryCodeHashes &&
        store.pendingRecoveryPlaintexts
      ) {
        manualSecret = await decryptTotpSecretAsync(store.pendingEncryptedTotpSecret);
        recoveryPlaintexts = store.pendingRecoveryPlaintexts;
      } else {
        manualSecret = encodeBase32(crypto.randomBytes(20));
        const batch = generateRecoveryCodeBatch(5);
        const nextStore = cloneStore(store);
        nextStore.pendingEncryptedTotpSecret = await encryptTotpSecretAsync(manualSecret, store);
        nextStore.pendingRecoveryCodeHashes = batch.stored;
        nextStore.pendingRecoveryPlaintexts = batch.plaintexts;
        recoveryPlaintexts = batch.plaintexts;
        await saveStore(nextStore);
      }

      const issuer = 'EduOS';
      const accountLabel = 'EduOS:PlatformAdmin';
      const otpauthUri = `otpauth://totp/${encodeURIComponent(accountLabel)}?secret=${manualSecret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
      const qrCodeDataUrl = await QRCode.toDataURL(otpauthUri, {
        width: 240,
        margin: 2,
        errorCorrectionLevel: 'M',
        color: { dark: '#0B2239', light: '#FFFFFF' },
      });

      return res.json({
        ok: true,
        challengeToken,
        totpSetupRequired: true,
        qrCodeDataUrl,
        manualSecret,
        recoveryCodes: recoveryPlaintexts,
      });
    } catch (err: any) {
      console.error('POST /api/platform-admin/auth/step-pin error:', err?.message || err);
      return res.status(500).json({
        error: err?.message || 'Failed to prepare Authenticator challenge.',
        ...(err instanceof TotpDecryptionError ? { errorCode: err.code } : {}),
      });
    }
  });

  // 4. Step 2: Verify Authenticator 6-Digit TOTP OR Single-Use Recovery Code & Mint Session
  app.post('/api/platform-admin/auth/step-totp', async (req: Request, res: Response) => {
    try {
      const store = await loadFreshStore();
      const ip = getClientIp(req);
      const lockSec = await isIpLocked(store, ip);
      if (lockSec > 0) {
        return res.status(429).json({
          error: `Too many failed verification attempts. Retry in ${Math.ceil(lockSec / 60)} minute(s).`,
          lockedSeconds: lockSec,
        });
      }

      const challenge = verifyToken<ChallengePayload>(req.body?.challengeToken, 'challenge');
      if (!challenge || challenge.stage !== 'pin' || challenge.ip !== ip) {
        return res.status(401).json({ error: 'Authentication sequence expired. Restart at Step 1.' });
      }

      const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
      const recoveryCode =
        typeof req.body?.recoveryCode === 'string' ? req.body.recoveryCode.trim().toUpperCase() : '';
      const isFirstEnrollment = !store.encryptedTotpSecret && Boolean(store.pendingEncryptedTotpSecret);

      // Recovery Code fallback (not allowed on first-time setup; must verify authenticator first)
      if (recoveryCode) {
        if (isFirstEnrollment) {
          return res.status(400).json({
            error: 'Complete initial Authenticator verification with your 6-digit code first.',
          });
        }
        const nextStore = cloneStore(store);
        const matched = nextStore.recoveryCodeHashes.find(
          (rc) => !rc.used && verifyPassword(recoveryCode, rc.hash)
        );
        if (!matched) {
          await recordFailure(
            store,
            req,
            'RECOVERY',
            'Invalid or already-consumed recovery code',
            'Platform Admin'
          );
          return res.status(401).json({
            error: 'Invalid or already used recovery code.',
          });
        }

        matched.used = true;
        matched.usedAt = new Date().toISOString();
        delete nextStore.lockouts[ip];
        await recordAudit(nextStore, req, 'RECOVERY_CODE_USED', 'Platform Admin');

        const sessionToken = signToken({
          kind: 'session',
          jti: crypto.randomBytes(16).toString('hex'),
          operator: 'Platform Admin',
          role: 'platform_admin',
          exp: Date.now() + SESSION_TTL_MS,
        });
        setSessionCookie(res, sessionToken);
        return res.json({
          ok: true,
          authenticated: true,
          token: sessionToken,
          usedRecoveryCode: matched.label,
          admin: { username: 'Platform Admin' },
        });
      }

      // Standard 6-digit Authenticator TOTP verification (Google Authenticator, Microsoft Authenticator, Authy)
      const encryptedTarget = store.encryptedTotpSecret || store.pendingEncryptedTotpSecret;
      if (!encryptedTarget) {
        return res.status(400).json({ error: 'Authenticator secret not initialized. Restart login.' });
      }

      let plainSecret: string;
      let resolvedSource: KeySource;
      try {
        const resolved = await decryptTotpSecretWithRecovery(encryptedTarget, {
          allowHealLocalToSupabase: true,
        });
        plainSecret = resolved.secret;
        resolvedSource = resolved.source;
        totpDiagnosticState = {
          totpDecryptionHealthy: true,
          totpKeySource: resolvedSource,
          totpDecryptionIssue: null,
        };
      } catch (err: any) {
        const code = err instanceof TotpDecryptionError ? err.code : 'TOTP_KEY_MISMATCH';
        totpDiagnosticState = {
          totpDecryptionHealthy: false,
          totpKeySource: null,
          totpDecryptionIssue: code === 'TOTP_KEY_MISSING' ? 'key_missing' : 'key_mismatch',
        };
        return res.status(500).json({
          error:
            err instanceof TotpDecryptionError
              ? err.message
              : 'Unable to decrypt stored authenticator secret.',
          errorCode: code,
        });
      }

      const result = verifyTotpCode(plainSecret, code, store.lastUsedTotpStep);
      if (!result.valid) {
        await recordFailure(
          store,
          req,
          'TOTP',
          result.replayed ? 'Replayed 6-digit TOTP code' : 'Invalid 6-digit Authenticator code',
          'Platform Admin'
        );
        return res.status(401).json({
          error: result.replayed
            ? 'This 6-digit code was already used. Wait for the next code in your authenticator app.'
            : 'Invalid 6-digit authenticator code.',
        });
      }

      const nextStore = cloneStore(store);
      if (isFirstEnrollment && nextStore.pendingEncryptedTotpSecret) {
        nextStore.encryptedTotpSecret = nextStore.pendingEncryptedTotpSecret;
        delete nextStore.pendingEncryptedTotpSecret;
        if (nextStore.pendingRecoveryCodeHashes) {
          nextStore.recoveryCodeHashes = nextStore.pendingRecoveryCodeHashes;
        }
        delete nextStore.pendingRecoveryCodeHashes;
        delete nextStore.pendingRecoveryPlaintexts;
        nextStore.totpEnrolledAt = new Date().toISOString();
        await recordAudit(nextStore, req, 'TOTP_ENROLLED', 'Platform Admin');
      }

      nextStore.lastUsedTotpStep = result.matchedStep;
      delete nextStore.lockouts[ip];
      await recordAudit(nextStore, req, 'LOGIN_SUCCESS', 'Platform Admin');

      const sessionToken = signToken({
        kind: 'session',
        jti: crypto.randomBytes(16).toString('hex'),
        operator: 'Platform Admin',
        role: 'platform_admin',
        exp: Date.now() + SESSION_TTL_MS,
      });

      setSessionCookie(res, sessionToken);
      return res.json({
        ok: true,
        authenticated: true,
        token: sessionToken,
        totpJustEnrolled: isFirstEnrollment,
        admin: { username: 'Platform Admin' },
      });
    } catch (err: any) {
      console.error('POST /api/platform-admin/auth/step-totp error:', err?.message || err);
      return res.status(500).json({
        error: err?.message || 'Failed to persist Authenticator login state.',
        ...(err instanceof TotpDecryptionError ? { errorCode: err.code } : {}),
      });
    }
  });

  // 4B. Controlled One-Time Authenticator Reset (Requires PIN challenge + Second Owner Factor; NEVER PIN alone)
  app.post('/api/platform-admin/auth/totp-recovery/begin', async (req: Request, res: Response) => {
    try {
      cleanPendingControlledResets();
      const store = await loadFreshStore();
      const ip = getClientIp(req);
      const lockSec = await isIpLocked(store, ip);
      if (lockSec > 0) {
        return res.status(429).json({
          error: `Too many failed verification attempts. Retry in ${Math.ceil(lockSec / 60)} minute(s).`,
          lockedSeconds: lockSec,
        });
      }

      const challenge = verifyToken<ChallengePayload>(req.body?.challengeToken, 'challenge');
      if (!challenge || challenge.stage !== 'pin' || challenge.ip !== ip) {
        return res.status(401).json({
          error: 'Verify your Platform Access PIN at Step 1 before initiating Authenticator recovery.',
        });
      }

      if (!isControlledRecoveryPermitted(store)) {
        return res.status(403).json({
          error:
            'Controlled Authenticator recovery is disabled because your Authenticator enrollment is healthy.',
        });
      }

      if (eduosRepository.isSupabaseConfigured()) {
        const roundTrip = await eduosRepository.verifyPlatformAdminStateRoundTrip();
        if (!eduosRepository.isSupabaseActive() || !roundTrip.writable || !roundTrip.readable) {
          return res.status(503).json({
            error:
              'Supabase persistence verification failed before reset. Existing security records were not modified.',
          });
        }
      }

      const recoveryCode =
        typeof req.body?.recoveryCode === 'string' ? req.body.recoveryCode.trim().toUpperCase() : '';
      const recoveryToken =
        typeof req.body?.recoveryToken === 'string' ? req.body.recoveryToken.trim() : '';

      if (!recoveryCode && !recoveryToken) {
        await recordFailure(
          store,
          req,
          'RECOVERY',
          'Rejected TOTP recovery attempt with PIN alone',
          'Platform Admin'
        );
        return res.status(403).json({
          error:
            'Platform PIN alone is not sufficient authorization. Provide a Single-Use Recovery Code or Owner Recovery Authorization Token.',
        });
      }

      let authorized = false;
      let resetTokenHash: string | undefined;

      if (recoveryToken) {
        const envResetRaw = (process.env.PLATFORM_ADMIN_TOTP_RESET_TOKEN || '').trim();
        const envResetHash = getConfiguredEnvResetTokenHash(store);
        if (envResetRaw.length >= 16 && envResetHash && timingSafeTextEqual(recoveryToken, envResetRaw)) {
          authorized = true;
          resetTokenHash = envResetHash;
        }
      }

      if (!authorized && recoveryCode) {
        const matchedCode = store.recoveryCodeHashes.find(
          (rc) => !rc.used && verifyPassword(recoveryCode, rc.hash)
        );
        if (matchedCode) {
          authorized = true;
        }
      }

      if (!authorized) {
        await recordFailure(
          store,
          req,
          'RECOVERY',
          'Invalid or already-consumed owner TOTP reset proof',
          'Platform Admin'
        );
        return res.status(403).json({
          error: 'Invalid or already used owner recovery authorization.',
        });
      }

      // Phase 1 Backup: Snapshot existing primary + totp_key records cleanly before staging
      await eduosRepository.backupPlatformAdminState(
        store,
        activeStorePath,
        activeKeyFilePath,
        'controlled_totp_reset_begin'
      );

      // Stage new key + new TOTP secret + fresh recovery codes in memory ONLY (do NOT alter DB until 6-digit TOTP verifies)
      const envEncKey = process.env.PLATFORM_ADMIN_TOTP_ENCRYPTION_KEY?.trim();
      const useEnvKey = Boolean(envEncKey && envEncKey.length > 0);
      const stagedKeyHex = useEnvKey ? undefined : crypto.randomBytes(32).toString('hex');
      const stagedKeyBuf = useEnvKey
        ? crypto.createHash('sha256').update(envEncKey!).digest()
        : Buffer.from(stagedKeyHex!, 'hex');

      const nextSecret = encodeBase32(crypto.randomBytes(20));
      const encryptedPayload = await encryptTotpSecretAsync(nextSecret, store, stagedKeyBuf);
      const batch = generateRecoveryCodeBatch(5);

      const rid = crypto.randomBytes(16).toString('hex');
      const exp = Date.now() + 10 * 60 * 1000;
      pendingControlledResets.set(rid, {
        secretBase32: nextSecret,
        encryptedPayload,
        useEnvKey,
        stagedKeyHex,
        stagedKeyBuf,
        recoveryCodeHashes: batch.stored,
        resetTokenHash,
        exp,
      });

      const resetChallengeToken = signToken({
        kind: 'totp_reset',
        rid,
        ip,
        exp,
      });

      const accountLabel = 'EduOS:PlatformAdmin';
      const otpauthUri = `otpauth://totp/${encodeURIComponent(accountLabel)}?secret=${nextSecret}&issuer=EduOS&algorithm=SHA1&digits=6&period=30`;
      const qrCodeDataUrl = await QRCode.toDataURL(otpauthUri, {
        width: 240,
        margin: 2,
        errorCorrectionLevel: 'M',
        color: { dark: '#0B2239', light: '#FFFFFF' },
      });

      return res.json({
        ok: true,
        resetChallengeToken,
        qrCodeDataUrl,
        manualSecret: nextSecret,
        recoveryCodes: batch.plaintexts,
        backupCreated: true,
      });
    } catch (err: any) {
      console.error('POST /api/platform-admin/auth/totp-recovery/begin error:', err?.message || err);
      return res.status(500).json({
        error: err?.message || 'Failed to prepare controlled Authenticator reset.',
      });
    }
  });

  app.post('/api/platform-admin/auth/totp-recovery/commit', async (req: Request, res: Response) => {
    try {
      cleanPendingControlledResets();
      const store = await loadFreshStore();
      const ip = getClientIp(req);
      const lockSec = await isIpLocked(store, ip);
      if (lockSec > 0) {
        return res.status(429).json({
          error: `Too many failed verification attempts. Retry in ${Math.ceil(lockSec / 60)} minute(s).`,
          lockedSeconds: lockSec,
        });
      }

      const challenge = verifyToken<ChallengePayload>(req.body?.challengeToken, 'challenge');
      const resetChallenge = verifyToken<ResetChallengePayload>(
        req.body?.resetChallengeToken,
        'totp_reset'
      );
      if (
        !challenge ||
        challenge.stage !== 'pin' ||
        challenge.ip !== ip ||
        !resetChallenge ||
        resetChallenge.ip !== ip
      ) {
        return res.status(401).json({
          error: 'Recovery verification session expired. Existing security records were preserved.',
        });
      }

      const staged = pendingControlledResets.get(resetChallenge.rid);
      if (!staged || staged.exp <= Date.now()) {
        pendingControlledResets.delete(resetChallenge.rid);
        return res.status(401).json({
          error: 'Recovery enrollment timed out. Existing security records were preserved.',
        });
      }

      const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
      const verified = verifyTotpCode(staged.secretBase32, code);
      if (!verified.valid) {
        await recordFailure(
          store,
          req,
          'TOTP',
          'Invalid 6-digit verification code during controlled TOTP reset',
          'Platform Admin'
        );
        return res.status(401).json({
          error:
            'Invalid 6-digit Authenticator code. Scan the new QR code and enter the current 6-digit code. Existing security records remain unchanged.',
        });
      }

      // Sanity-check staged ciphertext decryption before committing anything
      const sanityPlain = tryAes256GcmDecrypt(staged.encryptedPayload, staged.stagedKeyBuf);
      if (!sanityPlain || sanityPlain !== staged.secretBase32) {
        throw new Error('Staged TOTP encryption round-trip failed before commit.');
      }

      if (eduosRepository.isSupabaseConfigured()) {
        const roundTrip = await eduosRepository.verifyPlatformAdminStateRoundTrip();
        if (!eduosRepository.isSupabaseActive() || !roundTrip.writable || !roundTrip.readable) {
          return res.status(503).json({
            error:
              'Supabase persistence check failed before committing new Authenticator. Existing security records were preserved.',
          });
        }
      }

      // Final pre-commit backup, key replacement, and verified primary state update
      await eduosRepository.backupPlatformAdminState(
        store,
        activeStorePath,
        activeKeyFilePath,
        'controlled_totp_reset_commit'
      );

      await eduosRepository.replacePlatformTotpKeyOnReset(
        staged.useEnvKey ? null : staged.stagedKeyHex!,
        activeKeyFilePath
      );
      cachedTotpKeyHex = staged.useEnvKey ? null : staged.stagedKeyHex || null;

      const nextStore = cloneStore(store);
      nextStore.encryptedTotpSecret = staged.encryptedPayload;
      delete nextStore.pendingEncryptedTotpSecret;
      delete nextStore.pendingRecoveryCodeHashes;
      delete nextStore.pendingRecoveryPlaintexts;
      nextStore.recoveryCodeHashes = staged.recoveryCodeHashes;
      nextStore.totpEnrolledAt = new Date().toISOString();
      nextStore.lastUsedTotpStep = verified.matchedStep;
      nextStore.lastControlledTotpResetAt = new Date().toISOString();
      if (staged.resetTokenHash) {
        nextStore.consumedResetTokenHashes = Array.from(
          new Set([...(nextStore.consumedResetTokenHashes || []), staged.resetTokenHash])
        ).slice(-20);
      }
      delete nextStore.lockouts[ip];

      await recordAudit(nextStore, req, 'TOTP_RESET', 'Platform Admin', { verifyReadBack: true });

      totpDiagnosticState = {
        totpDecryptionHealthy: true,
        totpKeySource: staged.useEnvKey
          ? 'env_sha256'
          : eduosRepository.isSupabaseActive()
          ? 'supabase_totp_key'
          : 'local_key_file',
        totpDecryptionIssue: null,
      };
      pendingControlledResets.delete(resetChallenge.rid);

      const sessionToken = signToken({
        kind: 'session',
        jti: crypto.randomBytes(16).toString('hex'),
        operator: 'Platform Admin',
        role: 'platform_admin',
        exp: Date.now() + SESSION_TTL_MS,
      });

      setSessionCookie(res, sessionToken);
      return res.json({
        ok: true,
        authenticated: true,
        token: sessionToken,
        totpEnrolledAt: nextStore.totpEnrolledAt,
        admin: { username: 'Platform Admin' },
      });
    } catch (err: any) {
      console.error('POST /api/platform-admin/auth/totp-recovery/commit error:', err?.message || err);
      return res.status(500).json({
        error: err?.message || 'Failed to commit new Authenticator enrollment.',
      });
    }
  });

  // 5. Protected Session & Logout
  app.get('/api/platform-admin/session', requirePlatformAdmin, async (req: AuthedRequest, res: Response) => {
    const store = await loadFreshStore();
    return res.json({
      authenticated: true,
      admin: { username: req.platformAdmin!.operator },
      totpEnrolledAt: store.totpEnrolledAt,
    });
  });

  app.post('/api/platform-admin/auth/logout', requirePlatformAdmin, async (req: AuthedRequest, res: Response) => {
    const store = cloneStore(await loadFreshStore());
    revokedSessionIds.set(req.platformAdmin!.jti, req.platformAdmin!.exp);
    clearSessionCookie(res);
    try {
      await recordAudit(store, req, 'LOGOUT', req.platformAdmin!.operator);
    } catch (err: any) {
      console.error('Failed to persist logout audit:', err?.message || err);
    }
    return res.json({ ok: true });
  });

  // 6. Security Telemetry: Audits, Failed Attempts, Lockouts, Tokens, Recovery Codes, Hubs, Global Settings
  app.get(
    '/api/platform-admin/security-telemetry',
    requirePlatformAdmin,
    async (_req: AuthedRequest, res: Response) => {
      const store = await loadFreshStore();
      const tableCheck = await eduosRepository.checkPlatformAdminStateTable();
      const now = Date.now();
      const activeLockouts = Object.entries(store.lockouts)
        .filter(([, v]) => Boolean(v.lockedUntil && v.lockedUntil > now))
        .map(([ip, v]) => ({
          ip,
          failures: v.failures,
          remainingSeconds: Math.ceil(((v.lockedUntil || now) - now) / 1000),
        }));

      const publicTokens: AttendanceHubTokenRecord[] = store.attendanceHubTokens.map(
        ({ tokenHash: _omit, ...rest }) => rest
      );

      const recoveryCodes: PlatformRecoveryCodeInfo[] = store.recoveryCodeHashes.map(
        ({ hash: _omit, ...rest }) => rest
      );

      res.json({
        loginAudits: store.loginAudits,
        failedAttempts: store.failedAttempts,
        activeLockouts,
        attendanceHubTokens: publicTokens,
        attendanceHubs: eduosRepository.getAttendanceHubs(),
        recoveryCodes,
        globalSettings: store.globalSettings,
        totpEnrolledAt: store.totpEnrolledAt || null,
        totpEncryptedAlgorithm: 'AES-256-GCM',
        envOverridesActive: getEnvPin().length >= 4,
        runtimeMetrics: {
          uptimeSeconds: Math.floor(process.uptime()),
          memoryRssMb: Math.round(process.memoryUsage().rss / (1024 * 1024)),
          nodeVersion: process.version,
          geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
          facePlusConfigured: Boolean(
            process.env.FACEPLUSPLUS_API_KEY && process.env.FACEPLUSPLUS_API_SECRET
          ),
          supabaseConfigured: eduosRepository.isSupabaseConfigured(),
          supabaseActive: eduosRepository.isSupabaseActive(),
          supabaseProjectHost: tableCheck.supabaseProjectHost,
          platformStateTableReadable: tableCheck.tableReadable,
          platformStateHasPrimaryRow: tableCheck.hasPrimaryRow,
          platformStateHasTotpKeyRow: tableCheck.hasTotpKeyRow,
          platformStateError: tableCheck.lastError,
          ...getPlatformTotpKeyDiagnostics(),
        },
      });
    }
  );

  // 7. Global Settings Management (Platform Admin only)
  app.get(
    '/api/platform-admin/global-settings',
    requirePlatformAdmin,
    async (_req: AuthedRequest, res: Response) => {
      const store = await loadFreshStore();
      return res.json({ globalSettings: store.globalSettings });
    }
  );

  app.put(
    '/api/platform-admin/global-settings',
    requirePlatformAdmin,
    async (req: AuthedRequest, res: Response) => {
      try {
        const store = await loadFreshStore();
        const nextStore = cloneStore(store);
        const incoming = req.body || {};
        const nextSettings: PlatformGlobalSettings = {
          platformName:
            typeof incoming.platformName === 'string' && incoming.platformName.trim()
              ? incoming.platformName.trim().slice(0, 120)
              : nextStore.globalSettings.platformName,
          supportEmail:
            typeof incoming.supportEmail === 'string' && incoming.supportEmail.trim()
              ? incoming.supportEmail.trim().slice(0, 120)
              : nextStore.globalSettings.supportEmail,
          maintenanceMode: Boolean(incoming.maintenanceMode),
          maintenanceBanner:
            typeof incoming.maintenanceBanner === 'string'
              ? incoming.maintenanceBanner.trim().slice(0, 280)
              : nextStore.globalSettings.maintenanceBanner,
          allowPublicInstitutionRequests:
            incoming.allowPublicInstitutionRequests !== undefined
              ? Boolean(incoming.allowPublicInstitutionRequests)
              : nextStore.globalSettings.allowPublicInstitutionRequests,
          requireAccreditationVerification:
            incoming.requireAccreditationVerification !== undefined
              ? Boolean(incoming.requireAccreditationVerification)
              : nextStore.globalSettings.requireAccreditationVerification,
          defaultExpectedArrivalTime:
            typeof incoming.defaultExpectedArrivalTime === 'string' &&
            /^\d{2}:\d{2}$/.test(incoming.defaultExpectedArrivalTime)
              ? incoming.defaultExpectedArrivalTime
              : nextStore.globalSettings.defaultExpectedArrivalTime,
          defaultGracePeriodMinutes: Math.min(
            Math.max(Number(incoming.defaultGracePeriodMinutes) || 15, 0),
            120
          ),
          maxFailedLoginAttempts: Math.min(
            Math.max(Number(incoming.maxFailedLoginAttempts) || 5, 3),
            20
          ),
          lockoutDurationMinutes: Math.min(
            Math.max(Number(incoming.lockoutDurationMinutes) || 15, 1),
            120
          ),
          enforceBiometricGateConfidence: Math.min(
            Math.max(Number(incoming.enforceBiometricGateConfidence) || 80, 50),
            99
          ),
          globalAiAssistantEnabled:
            incoming.globalAiAssistantEnabled !== undefined
              ? Boolean(incoming.globalAiAssistantEnabled)
              : nextStore.globalSettings.globalAiAssistantEnabled,
          globalBiometricsEnabled:
            incoming.globalBiometricsEnabled !== undefined
              ? Boolean(incoming.globalBiometricsEnabled)
              : nextStore.globalSettings.globalBiometricsEnabled,
          updatedAt: new Date().toISOString(),
          updatedBy: req.platformAdmin!.operator,
        };

        nextStore.globalSettings = nextSettings;
        await recordAudit(nextStore, req, 'GLOBAL_SETTINGS_UPDATED', req.platformAdmin!.operator);
        eduosRepository.appendPlatformAudit(
          req.platformAdmin!.operator,
          'Updated Platform Global Settings',
          `Maintenance: ${nextSettings.maintenanceMode ? 'ON' : 'OFF'} · Lockout: ${nextSettings.maxFailedLoginAttempts}x/${nextSettings.lockoutDurationMinutes}m`
        );
        return res.json({ ok: true, globalSettings: nextSettings });
      } catch (err: any) {
        console.error('PUT /api/platform-admin/global-settings error:', err?.message || err);
        return res.status(500).json({
          error: err?.message || 'Failed to persist global settings to database.',
        });
      }
    }
  );

  // 8. Regenerate Single-Use Recovery Codes (requires valid current 6-digit TOTP code)
  app.post(
    '/api/platform-admin/security/regenerate-recovery-codes',
    requirePlatformAdmin,
    async (req: AuthedRequest, res: Response) => {
      try {
        const store = await loadFreshStore();
        const currentCode = typeof req.body?.currentCode === 'string' ? req.body.currentCode.trim() : '';
        if (!store.encryptedTotpSecret) {
          return res.status(400).json({ error: 'Authenticator TOTP must be enrolled first.' });
        }
        const plainSecret = await decryptTotpSecretAsync(store.encryptedTotpSecret);
        const verified = verifyTotpCode(plainSecret, currentCode, store.lastUsedTotpStep);
        if (!verified.valid) {
          return res.status(401).json({
            error: 'Enter your current valid 6-digit Authenticator code to regenerate recovery codes.',
          });
        }
        const nextStore = cloneStore(store);
        nextStore.lastUsedTotpStep = verified.matchedStep;
        const batch = generateRecoveryCodeBatch(5);
        nextStore.recoveryCodeHashes = batch.stored;
        await recordAudit(nextStore, req, 'RECOVERY_CODES_REGENERATED', req.platformAdmin!.operator);
        eduosRepository.appendPlatformAudit(
          req.platformAdmin!.operator,
          'Regenerated 5 Platform Recovery Codes',
          'Security Vault'
        );

        return res.json({
          ok: true,
          plaintextCodes: batch.plaintexts,
          recoveryCodes: batch.stored.map(({ hash: _omit, ...rest }) => rest),
        });
      } catch (err: any) {
        console.error('POST /api/platform-admin/security/regenerate-recovery-codes error:', err?.message || err);
        return res.status(500).json({
          error: err?.message || 'Failed to persist regenerated recovery codes to database.',
          ...(err instanceof TotpDecryptionError ? { errorCode: err.code } : {}),
        });
      }
    }
  );

  // 9. Clear IP Lockout
  app.post(
    '/api/platform-admin/security/clear-lockout',
    requirePlatformAdmin,
    async (req: AuthedRequest, res: Response) => {
      try {
        const store = await loadFreshStore();
        const ip = typeof req.body?.ip === 'string' ? req.body.ip.trim() : '';
        if (!ip) return res.status(400).json({ error: 'IP address is required.' });
        const nextStore = cloneStore(store);
        delete nextStore.lockouts[ip];
        await saveStore(nextStore);
        return res.json({ ok: true });
      } catch (err: any) {
        console.error('POST /api/platform-admin/security/clear-lockout error:', err?.message || err);
        return res.status(500).json({
          error: err?.message || 'Failed to persist IP lockout update to database.',
        });
      }
    }
  );

  // 10. Rotate / Re-enroll Authenticator TOTP Secret
  app.post(
    '/api/platform-admin/security/rotate-totp',
    requirePlatformAdmin,
    async (req: AuthedRequest, res: Response) => {
      try {
        const store = await loadFreshStore();
        const currentCode = typeof req.body?.currentCode === 'string' ? req.body.currentCode.trim() : '';
        const nextStore = cloneStore(store);
        let workingKey: Buffer | undefined;
        if (nextStore.encryptedTotpSecret) {
          const resolved = await decryptTotpSecretWithRecovery(nextStore.encryptedTotpSecret, {
            allowHealLocalToSupabase: true,
          });
          workingKey = resolved.key;
          const verified = verifyTotpCode(resolved.secret, currentCode, nextStore.lastUsedTotpStep);
          if (!verified.valid) {
            return res.status(401).json({
              error: 'Enter your current valid 6-digit Authenticator code to rotate the secret.',
            });
          }
          nextStore.lastUsedTotpStep = verified.matchedStep;
        }

        const nextSecret = encodeBase32(crypto.randomBytes(20));
        nextStore.pendingEncryptedTotpSecret = await encryptTotpSecretAsync(
          nextSecret,
          store,
          workingKey
        );
        await saveStore(nextStore);

        const accountLabel = 'EduOS:PlatformAdmin';
        const otpauthUri = `otpauth://totp/${encodeURIComponent(accountLabel)}?secret=${nextSecret}&issuer=EduOS&algorithm=SHA1&digits=6&period=30`;
        const qrCodeDataUrl = await QRCode.toDataURL(otpauthUri, {
          width: 240,
          margin: 2,
          errorCorrectionLevel: 'M',
          color: { dark: '#0B2239', light: '#FFFFFF' },
        });

        return res.json({
          ok: true,
          qrCodeDataUrl,
          manualSecret: nextSecret,
        });
      } catch (err: any) {
        console.error('POST /api/platform-admin/security/rotate-totp error:', err?.message || err);
        return res.status(500).json({
          error: err?.message || 'Failed to persist pending TOTP rotation to database.',
          ...(err instanceof TotpDecryptionError ? { errorCode: err.code } : {}),
        });
      }
    }
  );

  app.post(
    '/api/platform-admin/security/confirm-totp',
    requirePlatformAdmin,
    async (req: AuthedRequest, res: Response) => {
      try {
        const store = await loadFreshStore();
        if (!store.pendingEncryptedTotpSecret) {
          return res.status(400).json({ error: 'No pending TOTP rotation found.' });
        }
        const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
        const resolved = await decryptTotpSecretWithRecovery(store.pendingEncryptedTotpSecret, {
          allowHealLocalToSupabase: true,
        });
        const verified = verifyTotpCode(resolved.secret, code);
        if (!verified.valid) {
          return res.status(401).json({ error: 'Invalid 6-digit verification code from new device.' });
        }
        const nextStore = cloneStore(store);
        nextStore.encryptedTotpSecret = nextStore.pendingEncryptedTotpSecret;
        delete nextStore.pendingEncryptedTotpSecret;
        nextStore.totpEnrolledAt = new Date().toISOString();
        nextStore.lastUsedTotpStep = verified.matchedStep;
        await recordAudit(nextStore, req, 'TOTP_RESET', req.platformAdmin!.operator);
        totpDiagnosticState = {
          totpDecryptionHealthy: true,
          totpKeySource: resolved.source,
          totpDecryptionIssue: null,
        };
        return res.json({ ok: true, totpEnrolledAt: nextStore.totpEnrolledAt });
      } catch (err: any) {
        console.error('POST /api/platform-admin/security/confirm-totp error:', err?.message || err);
        return res.status(500).json({
          error: err?.message || 'Failed to persist new TOTP enrollment to database.',
          ...(err instanceof TotpDecryptionError ? { errorCode: err.code } : {}),
        });
      }
    }
  );

  // 11. Attendance Hub Token Generation & Revocation
  app.post(
    '/api/platform-admin/attendance-tokens',
    requirePlatformAdmin,
    async (req: AuthedRequest, res: Response) => {
      try {
        const store = await loadFreshStore();
        const {
          institutionId,
          institutionName,
          campusId,
          campusName,
          hubName,
          scope = 'all_checkpoints',
          validDays = 365,
        } = req.body || {};

        if (!institutionId || !institutionName || !hubName) {
          return res
            .status(400)
            .json({ error: 'Institution and Attendance Hub name are required.' });
        }

        const allowedScopes: AttendanceHubTokenScope[] = [
          'gate_entry',
          'gate_exit',
          'classroom_kiosk',
          'all_checkpoints',
        ];
        const safeScope: AttendanceHubTokenScope = allowedScopes.includes(scope)
          ? scope
          : 'all_checkpoints';

        const rawToken = `eduos_hub_${crypto.randomBytes(24).toString('hex')}`;
        const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
        const tokenPrefix = `${rawToken.slice(0, 16)}••••${rawToken.slice(-4)}`;
        const days = Math.min(Math.max(Number(validDays) || 365, 7), 1095);
        const createdAt = new Date();
        const expiresAt = new Date(createdAt.getTime() + days * 24 * 60 * 60 * 1000);

        const stored: StoredAttendanceToken = {
          id: `hubtok-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
          institutionId: String(institutionId),
          institutionName: String(institutionName),
          campusId: String(campusId || 'main'),
          campusName: String(campusName || 'Main Campus'),
          hubName: String(hubName).trim(),
          scope: safeScope,
          tokenPrefix,
          tokenHash,
          status: 'active',
          createdBy: req.platformAdmin!.operator,
          createdAt: createdAt.toISOString(),
          expiresAt: expiresAt.toISOString(),
        };

        const nextStore = cloneStore(store);
        nextStore.attendanceHubTokens = [stored, ...nextStore.attendanceHubTokens];
        await saveStore(nextStore);

        eduosRepository.appendPlatformAudit(
          req.platformAdmin!.operator,
          'Generated Attendance Hub Token',
          `${institutionName} · ${stored.hubName}`
        );

        const { tokenHash: _omit, ...publicRecord } = stored;
        return res.json({
          ok: true,
          record: publicRecord,
          plaintextToken: rawToken,
        });
      } catch (err: any) {
        console.error('POST /api/platform-admin/attendance-tokens error:', err?.message || err);
        return res.status(500).json({
          error: err?.message || 'Failed to persist Attendance Hub token to database.',
        });
      }
    }
  );

  app.post(
    '/api/platform-admin/attendance-tokens/:id/revoke',
    requirePlatformAdmin,
    async (req: AuthedRequest, res: Response) => {
      try {
        const store = await loadFreshStore();
        const targetId = req.params.id;
        const nextStore = cloneStore(store);
        const found = nextStore.attendanceHubTokens.find((t) => t.id === targetId);
        if (!found) {
          return res.status(404).json({ error: 'Attendance Hub token not found.' });
        }
        found.status = 'revoked';
        await saveStore(nextStore);

        eduosRepository.appendPlatformAudit(
          req.platformAdmin!.operator,
          'Revoked Attendance Hub Token',
          `${found.institutionName} · ${found.hubName}`
        );
        return res.json({ ok: true });
      } catch (err: any) {
        console.error('POST /api/platform-admin/attendance-tokens/:id/revoke error:', err?.message || err);
        return res.status(500).json({
          error: err?.message || 'Failed to persist token revocation to database.',
        });
      }
    }
  );

  // 12. Platform Admin Multi-Tenant Governance Endpoints
  app.get('/api/platform/overview', requirePlatformAdmin, (_req: AuthedRequest, res: Response) => {
    return res.json(eduosRepository.getPlatformOverview());
  });

  app.post(
    '/api/platform/requests/:id/approve',
    requirePlatformAdmin,
    (req: AuthedRequest, res: Response) => {
      const result = eduosRepository.approveInstitutionRequest(
        String(req.params.id),
        req.platformAdmin!.operator
      );
      if (!result) {
        return res.status(404).json({ error: 'Pending institution request not found.' });
      }
      return res.json({ ok: true, ...result });
    }
  );

  app.post(
    '/api/platform/requests/:id/reject',
    requirePlatformAdmin,
    (req: AuthedRequest, res: Response) => {
      const reason =
        typeof req.body?.reason === 'string' && req.body.reason.trim()
          ? req.body.reason.trim()
          : 'Accreditation verification unsuccessful.';
      const updated = eduosRepository.rejectInstitutionRequest(
        String(req.params.id),
        reason,
        req.platformAdmin!.operator
      );
      if (!updated) {
        return res.status(404).json({ error: 'Institution request not found.' });
      }
      return res.json({ ok: true, request: updated });
    }
  );

  app.post(
    '/api/platform/institutions/:id/toggle-status',
    requirePlatformAdmin,
    (req: AuthedRequest, res: Response) => {
      const updated = eduosRepository.toggleInstitutionStatus(
        String(req.params.id),
        req.platformAdmin!.operator
      );
      if (!updated) {
        return res.status(404).json({ error: 'Institution not found.' });
      }
      return res.json({ ok: true, institution: updated });
    }
  );

  app.put(
    '/api/platform/institutions/:id/subscription',
    requirePlatformAdmin,
    (req: AuthedRequest, res: Response) => {
      const sub = req.body as InstitutionSubscription;
      if (!sub || !sub.plan) {
        return res.status(400).json({ error: 'Valid subscription payload is required.' });
      }
      const updated = eduosRepository.updateInstitutionSubscription(
        String(req.params.id),
        sub,
        req.platformAdmin!.operator
      );
      if (!updated) {
        return res.status(404).json({ error: 'Institution not found.' });
      }
      return res.json({ ok: true, institution: updated });
    }
  );

  app.put(
    '/api/platform/inquiries/:id/status',
    requirePlatformAdmin,
    (req: AuthedRequest, res: Response) => {
      const status = req.body?.status as SalesInquiry['status'];
      if (!['new', 'scheduled', 'contacted'].includes(status)) {
        return res.status(400).json({ error: 'Invalid inquiry status.' });
      }
      const updated = eduosRepository.updateInquiryStatus(
        String(req.params.id),
        status,
        req.platformAdmin!.operator
      );
      if (!updated) {
        return res.status(404).json({ error: 'Sales inquiry not found.' });
      }
      return res.json({ ok: true, inquiry: updated });
    }
  );
}
