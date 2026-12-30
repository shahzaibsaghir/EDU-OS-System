import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { Express, NextFunction, Request, Response } from 'express';
import {
  AttendanceRecord,
  AutomatedNotification,
  InstituteSettings,
  Institution,
  InstitutionRequest,
  Role,
  SalesInquiry,
  User,
} from '../types';
import {
  eduosRepository,
  sanitizeUser,
  StoredUser,
  TenantCollectionKey,
  verifyPasswordAsync,
} from './eduosRepository';
import { getPlatformGlobalSettings } from './platformAdminAuthServer';

export interface TenantSessionPayload {
  kind: 'tenant_session';
  jti: string;
  userId: string;
  institutionId: string;
  role: Role;
  linkedStudentIds?: string[];
  snapshot?: User;
  exp: number;
}

export interface TenantAuthedRequest extends Request {
  tenantAuth?: TenantSessionPayload;
}

function resolveTenantSessionSecret(): string {
  const fromEnv =
    process.env.TENANT_SESSION_SECRET?.trim() || process.env.PLATFORM_ADMIN_SESSION_SECRET?.trim();
  if (fromEnv) return fromEnv;

  const keyFile = path.join(process.cwd(), 'data', '.tenant_session.key');
  try {
    if (fs.existsSync(keyFile)) {
      const existing = fs.readFileSync(keyFile, 'utf8').trim();
      if (existing.length >= 32) {
        return existing;
      }
    }
    fs.mkdirSync(path.dirname(keyFile), { recursive: true });
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(keyFile, generated, { encoding: 'utf8', mode: 0o600 });
    return generated;
  } catch {
    return crypto.randomBytes(32).toString('hex');
  }
}

const TENANT_SESSION_SECRET = resolveTenantSessionSecret();

const TENANT_COOKIE_NAME = 'eduos_tenant_session';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const revokedTenantTokens = new Map<string, number>();

const ALLOWED_COLLECTIONS: TenantCollectionKey[] = [
  'users',
  'courses',
  'subjects',
  'timetable',
  'attendance',
  'certificates',
  'payrolls',
  'fees',
  'assignments',
  'submissions',
  'liveClasses',
  'lectures',
  'events',
  'messages',
  'leaveRequests',
  'notifications',
  'authLogs',
  'quizHistory',
  'chatChannels',
  'chatMessages',
  'academicTasks',
  'classroomAnnouncements',
  'classroomMaterials',
  'classroomGrades',
];

function cleanRevoked() {
  const now = Date.now();
  for (const [jti, exp] of revokedTenantTokens.entries()) {
    if (exp <= now) revokedTenantTokens.delete(jti);
  }
}

function timingSafeTextEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function signTenantToken(payload: TenantSessionPayload): string {
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', TENANT_SESSION_SECRET)
    .update(body)
    .digest('base64url');
  return `${body}.${sig}`;
}

function verifyTenantTokenString(token: string): TenantSessionPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', TENANT_SESSION_SECRET)
    .update(body)
    .digest('base64url');
  if (!timingSafeTextEqual(sig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as TenantSessionPayload;
    if (
      !parsed ||
      parsed.kind !== 'tenant_session' ||
      !parsed.userId ||
      !parsed.institutionId ||
      typeof parsed.exp !== 'number'
    ) {
      return null;
    }
    if (parsed.exp <= Date.now()) return null;
    if (revokedTenantTokens.has(parsed.jti)) return null;
    return parsed;
  } catch {
    return null;
  }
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

function getClientIp(req: Request): string {
  const ip = req.ip || req.socket?.remoteAddress || 'unknown';
  return String(ip).replace(/^::ffff:/, '');
}

function phoneMatches(stored?: string, inputDigits?: string): boolean {
  const a = (stored || '').replace(/[^0-9]/g, '');
  const b = inputDigits || '';
  if (!a || b.length < 7) return false;
  if (a === b) return true;
  return a.length >= 10 && b.length >= 10 && a.slice(-10) === b.slice(-10);
}

export function extractTenantSession(
  req: Request
): { session: TenantSessionPayload; viaCookie: boolean } | null {
  cleanRevoked();
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (!token.startsWith('eduos_hub_')) {
      const verified = verifyTenantTokenString(token);
      if (verified) {
        return { session: verified, viaCookie: false };
      }
    }
  }
  const cookies = parseCookies(req);
  const cookieToken = cookies[TENANT_COOKIE_NAME];
  if (cookieToken) {
    const verified = verifyTenantTokenString(cookieToken);
    if (verified) {
      return { session: verified, viaCookie: true };
    }
  }
  return null;
}

export function requireTenantAuth(allowedRoles?: Role[]) {
  return (req: TenantAuthedRequest, res: Response, next: NextFunction) => {
    const extracted = extractTenantSession(req);
    if (!extracted) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (
      extracted.viaCookie &&
      ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase()) &&
      !isSameOriginMutation(req)
    ) {
      return res.status(403).json({ error: 'Cross-origin request blocked.' });
    }
    const inst = eduosRepository.getInstitutionById(extracted.session.institutionId);
    if (!inst || inst.status === 'suspended') {
      return res.status(403).json({ error: 'Institution tenant is currently suspended.' });
    }
    if (allowedRoles && !allowedRoles.includes(extracted.session.role)) {
      return res.status(403).json({ error: 'Insufficient role permissions for this action.' });
    }
    req.tenantAuth = extracted.session;
    return next();
  };
}

function setTenantCookie(res: Response, token: string) {
  res.cookie(TENANT_COOKIE_NAME, token, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    partitioned: true,
    path: '/',
    maxAge: SESSION_TTL_MS,
  });
}

function clearTenantCookie(res: Response) {
  res.clearCookie(TENANT_COOKIE_NAME, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    partitioned: true,
    path: '/',
  });
}

export function registerTenantAuthAndDataRoutes(app: Express) {
  // ==================== PUBLIC BOOTSTRAP & INTAKE ====================

  app.get('/api/public/bootstrap', (_req: Request, res: Response) => {
    const gs = getPlatformGlobalSettings();
    return res.json({
      institutions: eduosRepository.getPublicInstitutions(),
      publicSettings: {
        platformName: gs.platformName,
        supportEmail: gs.supportEmail,
        maintenanceMode: gs.maintenanceMode,
        maintenanceBanner: gs.maintenanceBanner,
        allowPublicInstitutionRequests: gs.allowPublicInstitutionRequests,
        globalAiAssistantEnabled: gs.globalAiAssistantEnabled,
        globalBiometricsEnabled: gs.globalBiometricsEnabled,
      },
    });
  });

  app.post('/api/public/institution-requests', (req: Request, res: Response) => {
    const gs = getPlatformGlobalSettings();
    if (!gs.allowPublicInstitutionRequests) {
      return res.status(403).json({
        error: 'Public institution onboarding requests are currently paused by Platform Governance.',
      });
    }
    const body = req.body as InstitutionRequest;
    if (
      !body?.institutionName?.trim() ||
      !body?.shortCode?.trim() ||
      !body?.officialDomain?.trim() ||
      !body?.adminEmail?.trim()
    ) {
      return res.status(400).json({ error: 'Required institution verification fields are missing.' });
    }
    const existingPending = eduosRepository
      .getPlatformOverview()
      .requests.find(
        (r) =>
          r.status === 'pending' &&
          r.shortCode.trim().toUpperCase() === body.shortCode.trim().toUpperCase() &&
          r.adminEmail.trim().toLowerCase() === body.adminEmail.trim().toLowerCase()
      );
    if (existingPending) {
      return res.json({ ok: true, request: existingPending, deduplicated: true });
    }
    const created = eduosRepository.submitInstitutionRequest({
      ...body,
      id: body.id || `req-${Date.now()}`,
      status: 'pending',
      submittedAt: body.submittedAt || new Date().toISOString(),
    });
    return res.json({ ok: true, request: created });
  });

  app.post('/api/public/sales-inquiries', (req: Request, res: Response) => {
    const body = req.body as SalesInquiry;
    if (!body?.fullName?.trim() || !body?.workEmail?.trim() || !body?.institutionName?.trim()) {
      return res.status(400).json({ error: 'Name, work email, and institution name are required.' });
    }
    const created = eduosRepository.submitSalesInquiry({
      ...body,
      id: body.id || `inq-${Date.now()}`,
      status: 'new',
      submittedAt: body.submittedAt || new Date().toISOString(),
    });
    return res.json({ ok: true, inquiry: created });
  });

  // ==================== MULTI-ROLE SERVER AUTHENTICATION ====================

  app.post('/api/auth/login', async (req: Request, res: Response) => {
    try {
      const {
        institutionId = 'orasoft',
        role,
        mode = 'password',
        identifier = '',
        password = '',
        name = '',
        uniqueId = '',
      } = req.body || {};

      const allowedPortalRoles: Role[] = ['student', 'teacher', 'staff', 'parent', 'admin'];
      if (!allowedPortalRoles.includes(role)) {
        return res.status(400).json({ error: 'Unsupported portal login role.' });
      }

      const inst = eduosRepository.getInstitutionById(String(institutionId));
      if (!inst) {
        return res.status(404).json({ error: 'Selected institution was not found.' });
      }
      if (inst.status === 'suspended') {
        return res.status(403).json({
          error: `${inst.name} tenant is currently suspended by Platform Governance.`,
        });
      }

      const gs = getPlatformGlobalSettings();
      if (gs.maintenanceMode && role !== 'admin') {
        return res.status(503).json({
          error:
            gs.maintenanceBanner ||
            'Platform is undergoing scheduled maintenance. Only University Admins may sign in temporarily.',
        });
      }

      const instUsers = eduosRepository.findUsersInInst(inst.id);
      const clientIp = getClientIp(req);
      let authenticatedUser: User | null = null;
      const pwd = String(password);

      if (role === 'student') {
        const students = instUsers.filter((u) => u.role === 'student' && u.status !== 'withdrawn');
        if (mode === 'quick') {
          const nameTrim = String(name).trim().toLowerCase();
          const uidTrim = String(uniqueId).trim().toLowerCase();
          if (!nameTrim || !uidTrim) {
            return res.status(400).json({ error: 'Enter both Student Name and Student Unique ID.' });
          }
          const found = students.find(
            (u) =>
              u.name.trim().toLowerCase() === nameTrim &&
              ((u.rollNo || '').toLowerCase() === uidTrim || u.id.toLowerCase() === uidTrim)
          );
          if (!found) {
            return res.status(401).json({
              error: `No enrolled student matches that Name and ID inside ${inst.name}.`,
            });
          }
          authenticatedUser = sanitizeUser(found);
        } else {
          const idTrim = String(identifier).trim().toLowerCase();
          if (!idTrim || !pwd) {
            return res.status(400).json({ error: 'Enter your institution-issued Student ID and Password.' });
          }
          const candidates = students.filter(
            (u) =>
              (u.rollNo || '').toLowerCase() === idTrim ||
              u.email.toLowerCase() === idTrim ||
              u.id.toLowerCase() === idTrim
          );
          let found: StoredUser | null = null;
          for (const candidate of candidates) {
            if (await verifyPasswordAsync(pwd, candidate.passwordHash)) {
              found = candidate;
              break;
            }
          }
          if (!found) {
            return res.status(401).json({
              error: `No matching student credentials found inside ${inst.name}.`,
            });
          }
          authenticatedUser = sanitizeUser(found);
        }
      } else if (role === 'teacher') {
        const idTrim = String(identifier).trim().toLowerCase();
        if (!idTrim || !pwd) {
          return res.status(400).json({ error: 'Enter your institution-issued Teacher ID and Password.' });
        }
        const candidates = instUsers.filter(
          (u) =>
            u.role === 'teacher' &&
            u.status !== 'withdrawn' &&
            ((u.rollNo || '').toLowerCase() === idTrim ||
              u.email.toLowerCase() === idTrim ||
              u.name.trim().toLowerCase() === idTrim ||
              u.id.toLowerCase() === idTrim)
        );
        let found: StoredUser | null = null;
        for (const candidate of candidates) {
          if (await verifyPasswordAsync(pwd, candidate.passwordHash)) {
            found = candidate;
            break;
          }
        }
        if (!found) {
          return res.status(401).json({ error: `Invalid Teacher credentials for ${inst.name}.` });
        }
        authenticatedUser = sanitizeUser(found);
      } else if (role === 'staff') {
        const idTrim = String(identifier).trim().toLowerCase();
        if (!idTrim || !pwd) {
          return res.status(400).json({ error: 'Enter your institution-issued Staff ID and Password.' });
        }
        const candidates = instUsers.filter(
          (u) =>
            u.role === 'staff' &&
            u.status !== 'withdrawn' &&
            ((u.rollNo || '').toLowerCase() === idTrim ||
              u.email.toLowerCase() === idTrim ||
              u.id.toLowerCase() === idTrim)
        );
        let found: StoredUser | null = null;
        for (const candidate of candidates) {
          if (await verifyPasswordAsync(pwd, candidate.passwordHash)) {
            found = candidate;
            break;
          }
        }
        if (!found) {
          return res.status(401).json({ error: `Invalid Staff credentials for ${inst.name}.` });
        }
        authenticatedUser = sanitizeUser(found);
      } else if (role === 'admin') {
        const uname = String(identifier).trim().toLowerCase();
        if (!uname || !pwd) {
          return res.status(400).json({ error: 'Enter Username and Password.' });
        }
        const candidates = instUsers.filter((u) => {
          if (u.role !== 'admin' || u.status === 'withdrawn') return false;
          const isDefaultAlias =
            (u.rollNo || '').toLowerCase() === 'admin' &&
            (uname === 'admin' || uname === 'admin@orasoft.edu' || uname === 'admin@eduos.edu');
          return (
            isDefaultAlias ||
            u.email.toLowerCase() === uname ||
            u.name.toLowerCase() === uname ||
            (u.rollNo || '').toLowerCase() === uname ||
            u.id.toLowerCase() === uname
          );
        });
        let found: StoredUser | null = null;
        for (const candidate of candidates) {
          if (await verifyPasswordAsync(pwd, candidate.passwordHash)) {
            found = candidate;
            break;
          }
        }
        if (!found) {
          return res.status(401).json({ error: `Invalid credentials for ${inst.name}.` });
        }
        authenticatedUser = sanitizeUser(found);
      } else if (role === 'parent') {
        const q = String(identifier).trim().toLowerCase();
        if (!q || !pwd) {
          return res.status(400).json({
            error: 'Enter your Parent ID or Registered Phone Number and Password.',
          });
        }
        const qPhone = q.replace(/[^0-9]/g, '');
        const tenantStudents = instUsers.filter(
          (u) => u.role === 'student' && u.status !== 'withdrawn'
        );
        const tenantParents = instUsers.filter(
          (u) => u.role === 'parent' && u.status !== 'withdrawn'
        );

        // 1. Check dedicated Parent accounts provisioned by University Admin
        const parentCandidates = tenantParents.filter(
          (p) =>
            (p.rollNo || '').toLowerCase() === q ||
            p.id.toLowerCase() === q ||
            (p.email || '').toLowerCase() === q ||
            phoneMatches(p.phone, qPhone) ||
            phoneMatches(p.parentPhone, qPhone)
        );
        let matchedParent: StoredUser | null = null;
        for (const p of parentCandidates) {
          const hashToVerify = p.passwordHash || p.parentPasswordHash;
          if (await verifyPasswordAsync(pwd, hashToVerify)) {
            matchedParent = p;
            break;
          }
        }

        if (matchedParent) {
          const candidateLinkedIds =
            matchedParent.linkedStudentIds && matchedParent.linkedStudentIds.length > 0
              ? matchedParent.linkedStudentIds
              : matchedParent.rollNo
              ? [matchedParent.rollNo]
              : [];
          const validLinkedStudents = tenantStudents.filter(
            (s) => candidateLinkedIds.includes(s.id) || candidateLinkedIds.includes(s.rollNo || '')
          );
          if (validLinkedStudents.length === 0) {
            return res.status(403).json({
              error:
                'Authorization denied: This Parent account is not linked to any enrolled student record. Contact your University Admin.',
            });
          }
          authenticatedUser = {
            ...sanitizeUser(matchedParent),
            institutionId: inst.id,
            role: 'parent',
            linkedStudentIds: validLinkedStudents.map((s) => s.id),
          };
        } else {
          // 2. Check student-linked guardian credentials configured by University Admin
          const studentCandidates = tenantStudents.filter(
            (s) =>
              (s.rollNo || '').toLowerCase() === q ||
              (s.parentEmail || '').toLowerCase() === q ||
              s.id.toLowerCase() === q ||
              phoneMatches(s.parentPhone, qPhone)
          );
          const verifyResults = await Promise.all(
            studentCandidates.map(async (s) => ({
              student: s,
              ok: await verifyPasswordAsync(pwd, s.parentPasswordHash || s.passwordHash),
            }))
          );
          const matchedStudents = verifyResults.filter((r) => r.ok).map((r) => r.student);

          if (matchedStudents.length === 0) {
            return res.status(401).json({
              error: `Invalid Parent ID / Registered Phone or Password for ${inst.name}.`,
            });
          }
          const primaryStudent = matchedStudents[0];
          authenticatedUser = {
            id: `parent-${primaryStudent.id}`,
            institutionId: inst.id,
            campusId: primaryStudent.campusId,
            name:
              primaryStudent.fatherName ||
              primaryStudent.motherName ||
              `Parent of ${primaryStudent.name}`,
            email: primaryStudent.parentEmail || primaryStudent.email,
            role: 'parent',
            rollNo: `PAR-${primaryStudent.rollNo || primaryStudent.id}`,
            phone: primaryStudent.parentPhone,
            linkedStudentIds: matchedStudents.map((s) => s.id),
            profileComplete: true,
            status: 'active',
          };
        }
      }

      if (!authenticatedUser) {
        return res.status(401).json({ error: 'Authentication failed.' });
      }

      const finalUser: User = {
        ...authenticatedUser,
        institutionId: inst.id,
        lastIp: clientIp,
      };

      if (!finalUser.id.startsWith('parent-')) {
        eduosRepository.updateUserLastIp(finalUser.id, clientIp);
      }

      eduosRepository.appendAuthLog({
        id: `authlog-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        institutionId: inst.id,
        userId: finalUser.id,
        userName: finalUser.name,
        action: 'login',
        timestamp: new Date().toISOString(),
        ip: clientIp,
        role: finalUser.role,
      });

      const sessionPayload: TenantSessionPayload = {
        kind: 'tenant_session',
        jti: crypto.randomBytes(16).toString('hex'),
        userId: finalUser.id,
        institutionId: inst.id,
        role: finalUser.role,
        linkedStudentIds: finalUser.linkedStudentIds,
        snapshot: finalUser.role === 'parent' ? finalUser : undefined,
        exp: Date.now() + SESSION_TTL_MS,
      };
      const token = signTenantToken(sessionPayload);
      setTenantCookie(res, token);

      return res.json({
        ok: true,
        user: finalUser,
        token,
      });
    } catch {
      return res.status(500).json({ error: 'Authentication service temporarily unavailable.' });
    }
  });

  app.get('/api/auth/session', (req: Request, res: Response) => {
    const extracted = extractTenantSession(req);
    if (!extracted) {
      return res.json({ authenticated: false });
    }
    const { session } = extracted;
    const inst = eduosRepository.getInstitutionById(session.institutionId);
    if (!inst || inst.status === 'suspended') {
      clearTenantCookie(res);
      return res.json({ authenticated: false });
    }

    if (session.role === 'parent' && session.snapshot) {
      return res.json({
        authenticated: true,
        user: session.snapshot,
      });
    }

    const stored = eduosRepository.findUserById(session.userId);
    if (!stored || stored.status === 'withdrawn') {
      clearTenantCookie(res);
      return res.json({ authenticated: false });
    }

    const user: User = {
      ...sanitizeUser(stored),
      institutionId: session.institutionId,
      ...(session.linkedStudentIds ? { linkedStudentIds: session.linkedStudentIds } : {}),
    };
    return res.json({ authenticated: true, user });
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    const extracted = extractTenantSession(req);
    if (extracted) {
      revokedTenantTokens.set(extracted.session.jti, extracted.session.exp);
    }
    clearTenantCookie(res);
    return res.json({ ok: true });
  });

  // ==================== TENANT-ISOLATED WORKSPACE STATE ====================

  app.get('/api/tenant/state', requireTenantAuth(), (req: TenantAuthedRequest, res: Response) => {
    const instId = req.tenantAuth!.institutionId;
    return res.json(eduosRepository.getTenantState(instId));
  });

  // Self-service profile & biometric enrollment update for authenticated portal users
  app.put(
    '/api/tenant/profile',
    requireTenantAuth(['student', 'teacher', 'staff', 'admin']),
    async (req: TenantAuthedRequest, res: Response) => {
      try {
        const auth = req.tenantAuth!;
        const instUsers = eduosRepository.findUsersInInst(auth.institutionId);
        const existing = instUsers.find((u) => u.id === auth.userId);
        if (!existing) {
          return res.status(404).json({ error: 'User profile not found.' });
        }
        const patch = req.body || {};
        const updatedUser: StoredUser = {
          ...existing,
          name: typeof patch.name === 'string' && patch.name.trim() ? patch.name.trim() : existing.name,
          email: typeof patch.email === 'string' && patch.email.trim() ? patch.email.trim() : existing.email,
          phone: typeof patch.phone === 'string' ? patch.phone : existing.phone,
          parentPhone: typeof patch.parentPhone === 'string' ? patch.parentPhone : existing.parentPhone,
          parentEmail: typeof patch.parentEmail === 'string' ? patch.parentEmail : existing.parentEmail,
          fatherName: typeof patch.fatherName === 'string' ? patch.fatherName : existing.fatherName,
          motherName: typeof patch.motherName === 'string' ? patch.motherName : existing.motherName,
          emergencyContact:
            typeof patch.emergencyContact === 'string'
              ? patch.emergencyContact
              : existing.emergencyContact,
          pic: typeof patch.pic === 'string' ? patch.pic : existing.pic,
          faceToken: typeof patch.faceToken === 'string' ? patch.faceToken : existing.faceToken,
          faceDescriptor:
            typeof patch.faceDescriptor === 'string' ? patch.faceDescriptor : existing.faceDescriptor,
          profileComplete: true,
        };
        const nextScoped = instUsers.map((u) => (u.id === auth.userId ? updatedUser : u));
        await eduosRepository.saveTenantCollectionAsync(auth.institutionId, 'users', nextScoped);
        return res.json({ ok: true, user: sanitizeUser(updatedUser) });
      } catch {
        return res.status(500).json({ error: 'Failed to update profile.' });
      }
    }
  );

  app.post('/api/tenant/save', requireTenantAuth(), async (req: TenantAuthedRequest, res: Response) => {
    try {
      const auth = req.tenantAuth!;
      if (auth.role === 'parent') {
        return res.status(403).json({ error: 'Parent Portal is strictly read-only.' });
      }

      const { collection, items, settings, institutionPatch } = req.body || {};

      if (institutionPatch) {
        if (auth.role !== 'admin') {
          return res.status(403).json({ error: 'Only University Admins can modify institution structure.' });
        }
        const updatedInst = eduosRepository.updateTenantInstitution(
          auth.institutionId,
          institutionPatch as Partial<Institution>
        );
        return res.json({ ok: true, institution: updatedInst });
      }

      if (settings) {
        if (auth.role !== 'admin' && auth.role !== 'teacher' && auth.role !== 'staff') {
          return res.status(403).json({ error: 'Insufficient permissions to modify institute settings.' });
        }
        const saved = eduosRepository.saveTenantSettings(
          auth.institutionId,
          settings as InstituteSettings
        );
        return res.json({ ok: true, settings: saved });
      }

      if (collection && Array.isArray(items)) {
        if (!ALLOWED_COLLECTIONS.includes(collection as TenantCollectionKey)) {
          return res.status(400).json({ error: 'Unknown tenant collection.' });
        }
        const col = collection as TenantCollectionKey;

        // Enforce per-role write guards
        if (col === 'users' && auth.role !== 'admin') {
          return res.status(403).json({ error: 'Only University Admins may manage tenant users.' });
        }
        if (
          ['payrolls', 'fees', 'certificates'].includes(col) &&
          auth.role !== 'admin' &&
          auth.role !== 'staff'
        ) {
          return res.status(403).json({ error: 'Insufficient permissions for financial/certificate records.' });
        }
        if (
          ['subjects', 'timetable'].includes(col) &&
          auth.role !== 'admin'
        ) {
          return res.status(403).json({ error: 'Only University Admins may modify curriculum schedules.' });
        }
        if (col === 'courses' && auth.role !== 'admin' && auth.role !== 'teacher') {
          return res.status(403).json({ error: 'Insufficient permissions to update courses.' });
        }

        const saved = await eduosRepository.saveTenantCollectionAsync(auth.institutionId, col, items);
        return res.json({ ok: true, collection: col, items: saved });
      }

      return res.status(400).json({ error: 'No valid save payload provided.' });
    } catch {
      return res.status(500).json({ error: 'Failed to save tenant data.' });
    }
  });

  app.post('/api/tenant/attendance', requireTenantAuth(), (req: TenantAuthedRequest, res: Response) => {
    const auth = req.tenantAuth!;
    if (auth.role === 'parent') {
      return res.status(403).json({ error: 'Parent Portal is strictly read-only.' });
    }
    const records = Array.isArray(req.body?.records) ? (req.body.records as AttendanceRecord[]) : [];
    const saved = eduosRepository.appendAttendanceRecords(auth.institutionId, records);
    return res.json({ ok: true, records: saved });
  });

  app.post('/api/tenant/notifications', requireTenantAuth(), (req: TenantAuthedRequest, res: Response) => {
    const auth = req.tenantAuth!;
    if (auth.role === 'parent') {
      return res.status(403).json({ error: 'Parent Portal is strictly read-only.' });
    }
    const records = Array.isArray(req.body?.records)
      ? (req.body.records as AutomatedNotification[])
      : [];
    const saved = eduosRepository.appendNotifications(auth.institutionId, records);
    return res.json({ ok: true, records: saved });
  });
}
