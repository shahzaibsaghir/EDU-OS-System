import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  AcademicTask,
  Assignment,
  AttendanceHubDevice,
  AttendanceRecord,
  AuthLog,
  AutomatedNotification,
  Certificate,
  ClassroomAnnouncement,
  ClassroomGradeEntry,
  ClassroomMaterialItem,
  Course,
  FeeRecord,
  InstituteEvent,
  InstituteSettings,
  Institution,
  InstitutionRequest,
  InstitutionSubscription,
  LeaveRequest,
  Lecture,
  LiveClass,
  Payroll,
  PlatformAuditEntry,
  QuizHistoryRecord,
  SalesInquiry,
  Subject,
  Submission,
  SystemMessage,
  TimetableEntry,
  UniversityChatChannel,
  UniversityChatMessage,
  User,
} from '../types';
import {
  DEFAULT_DEMO_USERS,
  DEFAULT_INSTITUTIONS,
  DEFAULT_INSTITUTION_REQUESTS,
  DEFAULT_SALES_INQUIRIES,
  DEFAULT_TENANT_COURSES,
  DEFAULT_TENANT_SUBJECTS,
  DEFAULT_TENANT_TIMETABLE,
  buildDemoAttendanceSeeds,
  buildEduOSSeeds,
} from '../constants/institutions';
import {
  buildEnterpriseDemoUniversity,
  DEMO_UNIV_ID,
} from '../constants/enterpriseDemoUniversity';

export interface StoredUser extends User {
  passwordHash?: string;
  parentPasswordHash?: string;
}

export interface StoredInstitutionRequest extends Omit<InstitutionRequest, 'proposedPassword'> {
  proposedPassword?: string;
  proposedPasswordHash?: string;
}

export const DEFAULT_INSTITUTE_SETTINGS: InstituteSettings = {
  paymentNumber: '0300-1234567',
  absenceCheckTime: '10:30',
  expectedArrivalTime: '08:30',
  lastAbsenceCheckDate: null,
  lastClassAbsenceCheckKey: null,
  lastFeeNotificationMonth: null,
  lastCertCheckDate: null,
  lastSemesterCheckDate: null,
  notificationChannels: {
    inApp: true,
    email: true,
    sms: false,
    whatsapp: true,
  },
  whatsappConfig: {
    enabled: false,
    phoneNumberId: '',
    businessAccountId: '',
    accessToken: '',
    templates: {
      absence:
        '{{institution}} ALERT: {{student}} ({{rollNo}}) did not enter campus by {{time}}.',
      class_absence:
        '{{institution}} CLASS ALERT: {{student}} ({{rollNo}}) entered campus but missed {{subject}} in {{classroom}} ({{time}}).',
      early_departure:
        '{{institution}} EARLY EXIT: {{student}} ({{rollNo}}) exited {{gate}} at {{time}} while classes remained scheduled.',
      attendance_report:
        '{{institution}} SUMMARY: {{student}} ({{rollNo}}) status: {{status}}. Entry: {{arrival}}.',
    },
  },
  googleWorkspace: {
    sheetsSyncFrequency: 'manual',
    sheetsTemplate: 'attendance_full',
    sheetsAutoSyncEnabled: false,
    calendarId: 'primary',
    defaultTaskListId: '@default',
    syncLogs: [],
  },
};

export interface EduOSStore {
  seeded: boolean;
  institutions: Institution[];
  institutionRequests: StoredInstitutionRequest[];
  salesInquiries: SalesInquiry[];
  platformAuditLogs: PlatformAuditEntry[];
  attendanceHubs: AttendanceHubDevice[];
  users: StoredUser[];
  courses: Course[];
  subjects: Subject[];
  timetable: TimetableEntry[];
  attendance: AttendanceRecord[];
  certificates: Certificate[];
  payrolls: Payroll[];
  fees: FeeRecord[];
  assignments: Assignment[];
  submissions: Submission[];
  liveClasses: LiveClass[];
  lectures: Lecture[];
  events: InstituteEvent[];
  messages: SystemMessage[];
  leaveRequests: LeaveRequest[];
  notifications: AutomatedNotification[];
  authLogs: AuthLog[];
  settingsByInst: Record<string, InstituteSettings>;
  quizHistory: QuizHistoryRecord[];
  chatChannels: UniversityChatChannel[];
  chatMessages: UniversityChatMessage[];
  academicTasks: AcademicTask[];
  classroomAnnouncements: ClassroomAnnouncement[];
  classroomMaterials: ClassroomMaterialItem[];
  classroomGrades: ClassroomGradeEntry[];
}

export type TenantCollectionKey =
  | 'users'
  | 'courses'
  | 'subjects'
  | 'timetable'
  | 'attendance'
  | 'certificates'
  | 'payrolls'
  | 'fees'
  | 'assignments'
  | 'submissions'
  | 'liveClasses'
  | 'lectures'
  | 'events'
  | 'messages'
  | 'leaveRequests'
  | 'notifications'
  | 'authLogs'
  | 'quizHistory'
  | 'chatChannels'
  | 'chatMessages'
  | 'academicTasks'
  | 'classroomAnnouncements'
  | 'classroomMaterials'
  | 'classroomGrades';

export function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function scryptAsync(plain: string, salt: string, keylen: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(plain, salt, keylen, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey);
    });
  });
}

export async function hashPasswordAsync(plain: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = await scryptAsync(plain, salt, 64);
  return `${salt}:${derived.toString('hex')}`;
}

export function verifyPassword(plain: string, storedHash?: string): boolean {
  if (!plain || !storedHash) return false;
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  try {
    const keyBuf = Buffer.from(keyHex, 'hex');
    const derived = crypto.scryptSync(plain, salt, 64);
    if (keyBuf.length !== derived.length) return false;
    return crypto.timingSafeEqual(keyBuf, derived);
  } catch {
    return false;
  }
}

export async function verifyPasswordAsync(plain: string, storedHash?: string): Promise<boolean> {
  if (!plain || !storedHash) return false;
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  try {
    const keyBuf = Buffer.from(keyHex, 'hex');
    const derived = await scryptAsync(plain, salt, 64);
    if (keyBuf.length !== derived.length) return false;
    return crypto.timingSafeEqual(keyBuf, derived);
  } catch {
    return false;
  }
}

export function sanitizeUser(u: StoredUser): User {
  const { passwordHash, parentPasswordHash, password: _p, parentPassword: _pp, ...rest } = u;
  return {
    ...rest,
    institutionId: rest.institutionId || 'orasoft',
    hasPassword: Boolean(passwordHash),
    hasParentPassword: Boolean(parentPasswordHash),
  };
}

export function sanitizeInstitutionRequest(r: StoredInstitutionRequest): InstitutionRequest {
  const { proposedPasswordHash: _h, proposedPassword: _p, ...rest } = r;
  return {
    ...rest,
    proposedPassword: '',
  };
}

function hashDemoUsersBatch(users: User[]): StoredUser[] {
  const hashCache = new Map<string, string>();
  const getHashed = (plain: string): string => {
    let cached = hashCache.get(plain);
    if (!cached) {
      cached = hashPassword(plain);
      hashCache.set(plain, cached);
    }
    return cached;
  };

  return users.map((u) => {
    const stored: StoredUser = {
      ...u,
      institutionId: u.institutionId || 'orasoft',
    };
    if (u.password) {
      stored.passwordHash = getHashed(u.password);
    }
    if (u.parentPassword) {
      stored.parentPasswordHash = getHashed(u.parentPassword);
    }
    delete stored.password;
    delete stored.parentPassword;
    return stored;
  });
}

function chunkArray<T>(items: T[], size = 100): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size));
  }
  return out;
}

function buildInitialSeedStore(): EduOSStore {
  const demoAtt = buildDemoAttendanceSeeds();
  const eduosSeeds = buildEduOSSeeds();
  const demoUniv = buildEnterpriseDemoUniversity();

  const seededUsers: StoredUser[] = DEFAULT_DEMO_USERS.map((u) => {
    const stored: StoredUser = {
      ...u,
      institutionId: u.institutionId || 'orasoft',
    };
    if (u.password) {
      stored.passwordHash = hashPassword(u.password);
    }
    if (u.parentPassword) {
      stored.parentPasswordHash = hashPassword(u.parentPassword);
    }
    delete stored.password;
    delete stored.parentPassword;
    return stored;
  });

  // Seed a default University Admin account (password hashed with scrypt) for every default tenant
  const defaultAdminHash = hashPassword('admin123');
  for (const inst of DEFAULT_INSTITUTIONS) {
    seededUsers.push({
      id: `admin-${inst.id}`,
      institutionId: inst.id,
      campusId: inst.campuses[0]?.id,
      name: `${inst.shortCode} University Admin`,
      email: `admin@${inst.officialDomain || `${inst.id}.edu`}`,
      rollNo: 'admin',
      role: 'admin',
      passwordHash: defaultAdminHash,
      profileComplete: true,
      status: 'active',
    });
  }

  const demoUnivUsers = hashDemoUsersBatch([
    ...demoUniv.adminAndStaff,
    ...demoUniv.teachers,
    ...demoUniv.students,
    ...demoUniv.parents,
  ]);

  const seededRequests: StoredInstitutionRequest[] = DEFAULT_INSTITUTION_REQUESTS.map((r) => ({
    ...r,
    proposedPasswordHash: hashPassword(r.proposedPassword || 'ChangeMe@2026'),
    proposedPassword: '',
  }));

  const settingsByInst: Record<string, InstituteSettings> = {};
  for (const inst of [...DEFAULT_INSTITUTIONS, demoUniv.institution]) {
    settingsByInst[inst.id] = {
      ...DEFAULT_INSTITUTE_SETTINGS,
      institutionId: inst.id,
    };
  }

  return {
    seeded: true,
    institutions: [...DEFAULT_INSTITUTIONS.map((i) => ({ ...i })), demoUniv.institution],
    institutionRequests: seededRequests,
    salesInquiries: DEFAULT_SALES_INQUIRIES.map((i) => ({ ...i })),
    platformAuditLogs: [],
    attendanceHubs: [...demoUniv.attendanceHubs],
    users: [...seededUsers, ...demoUnivUsers],
    courses: [...DEFAULT_TENANT_COURSES.map((c) => ({ ...c })), ...demoUniv.courses],
    subjects: [...DEFAULT_TENANT_SUBJECTS.map((s) => ({ ...s })), ...demoUniv.subjects],
    timetable: [...DEFAULT_TENANT_TIMETABLE.map((t) => ({ ...t })), ...demoUniv.timetable],
    attendance: [...demoAtt.attendance, ...demoUniv.attendance],
    certificates: [...demoUniv.certificates],
    payrolls: [...demoUniv.payrolls],
    fees: [...demoUniv.fees],
    assignments: [],
    submissions: [],
    liveClasses: [...eduosSeeds.liveClasses, ...demoUniv.liveClasses],
    lectures: [],
    events: [
      {
        id: '1',
        institutionId: 'orasoft',
        title: 'Institute Orientation',
        date: '2025-09-01',
        description: 'Welcome to EduOS — AI-Powered Education OS.',
        type: 'workshop',
      },
      ...eduosSeeds.events,
      ...demoUniv.events,
    ],
    messages: [],
    leaveRequests: [...demoUniv.leaveRequests],
    notifications: [...demoAtt.notifications, ...demoUniv.notifications],
    authLogs: [],
    settingsByInst,
    quizHistory: [],
    chatChannels: [...eduosSeeds.channels, ...demoUniv.chatChannels],
    chatMessages: [...eduosSeeds.chatMessages, ...demoUniv.chatMessages],
    academicTasks: [...eduosSeeds.tasks, ...demoUniv.academicTasks],
    classroomAnnouncements: [
      ...eduosSeeds.classroomAnnouncements,
      ...demoUniv.classroomAnnouncements,
    ],
    classroomMaterials: [...eduosSeeds.classroomMaterials, ...demoUniv.classroomMaterials],
    classroomGrades: [...eduosSeeds.classroomGrades, ...demoUniv.classroomGrades],
  };
}

class EduOSRepository {
  private dataDir = path.join(process.cwd(), 'data');
  private storePath = path.join(this.dataDir, 'eduos_store.json');
  private store: EduOSStore = buildInitialSeedStore();
  private supabase: SupabaseClient | null = null;
  private supabaseReady = false;
  private supabaseProjectHost: string | null = null;
  private platformStateLastError: string | null = null;
  private initialized = false;
  private attendanceCameraColReady = false;
  private localFlushTimer: NodeJS.Timeout | null = null;
  private localFlushInFlight = false;
  private localFlushDirty = false;
  private syncQueues = new Map<string, Promise<void>>();
  private usersByInstIndex = new Map<string, StoredUser[]>();
  private userByIdIndex = new Map<string, StoredUser>();
  private usersIndexDirty = true;
  private readonly MAX_LOADED_NOTIFICATIONS = 1000;
  private readonly MAX_STATE_NOTIFICATIONS = 500;

  private rebuildUsersIndex() {
    const byInst = new Map<string, StoredUser[]>();
    const byId = new Map<string, StoredUser>();
    for (const u of this.store.users) {
      const instId = u.institutionId || 'orasoft';
      let bucket = byInst.get(instId);
      if (!bucket) {
        bucket = [];
        byInst.set(instId, bucket);
      }
      bucket.push(u);
      byId.set(u.id, u);
    }
    this.usersByInstIndex = byInst;
    this.userByIdIndex = byId;
    this.usersIndexDirty = false;
  }

  private invalidateUsersIndex() {
    this.usersIndexDirty = true;
  }

  private enqueueSync(queueKey: string, task: () => Promise<void>) {
    const prev = this.syncQueues.get(queueKey) || Promise.resolve();
    const next = prev
      .catch(() => {})
      .then(task)
      .catch((err: any) => {
        console.error(
          JSON.stringify({
            event: 'supabase_sync_error',
            errorCategory: 'supabase_sync',
            queueKey,
            detail: String(err?.message || 'sync_failed').slice(0, 160),
          })
        );
      })
      .finally(() => {
        if (this.syncQueues.get(queueKey) === next) {
          this.syncQueues.delete(queueKey);
        }
      });
    this.syncQueues.set(queueKey, next);
  }

  isSupabaseConfigured(): boolean {
    return Boolean(
      process.env.SUPABASE_URL?.trim() && process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
    );
  }

  isSupabaseActive(): boolean {
    return this.supabaseReady;
  }

  getSupabaseClient(): SupabaseClient | null {
    return this.supabase;
  }

  getSupabaseProjectHost(): string | null {
    return this.supabaseProjectHost;
  }

  getPlatformStateLastError(): string | null {
    return this.platformStateLastError;
  }

  async init(dataDir: string): Promise<void> {
    if (this.initialized) return;
    this.dataDir = dataDir;
    this.storePath = path.join(dataDir, 'eduos_store.json');
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }

    const url = process.env.SUPABASE_URL?.trim();
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

    if (url && serviceKey) {
      try {
        try {
          this.supabaseProjectHost = new URL(url).host;
        } catch {
          this.supabaseProjectHost = null;
        }
        this.supabase = createClient(url, serviceKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        });
        const loaded = await this.tryLoadFromSupabase();
        if (loaded) {
          this.store = loaded;
          this.invalidateUsersIndex();
          this.supabaseReady = true;
          await this.ensureEnterpriseDemoUniversitySeeded();
          await this.ensureEnterpriseDemoHubsSeeded();
          this.initialized = true;
          console.log(
            `EduOS Repository: Connected to Supabase PostgreSQL (${this.supabaseProjectHost || 'configured'}).`
          );
          return;
        }
        // Try seeding Supabase if tables exist and institutions is empty
        const seeded = await this.trySeedSupabase(this.store);
        if (seeded) {
          this.supabaseReady = true;
          await this.ensureEnterpriseDemoUniversitySeeded();
          await this.ensureEnterpriseDemoHubsSeeded();
          this.initialized = true;
          console.log(
            `EduOS Repository: Initialized & seeded Supabase PostgreSQL (${this.supabaseProjectHost || 'configured'}).`
          );
          return;
        }
      } catch (err) {
        console.warn('EduOS Repository: Supabase connection failed, falling back to local JSON store:', err);
      }
    }

    // Local encrypted-permission JSON file fallback for local/preview execution
    if (fs.existsSync(this.storePath)) {
      try {
        const raw = JSON.parse(fs.readFileSync(this.storePath, 'utf8')) as Partial<EduOSStore>;
        const defaults = buildInitialSeedStore();
        this.store = {
          ...defaults,
          ...raw,
          seeded: true,
          settingsByInst: {
            ...defaults.settingsByInst,
            ...(raw.settingsByInst || {}),
          },
        };
      } catch (err) {
        console.error('Failed to load local eduos_store.json, regenerating defaults:', err);
        this.store = buildInitialSeedStore();
        this.flushLocal();
      }
    } else {
      this.store = buildInitialSeedStore();
      this.flushLocal();
    }

    await this.ensureEnterpriseDemoUniversitySeeded();
    await this.ensureEnterpriseDemoHubsSeeded();
    this.initialized = true;
  }

  private async ensureEnterpriseDemoHubsSeeded(): Promise<void> {
    if (this.store.attendanceHubs.some((h) => h.institutionId === DEMO_UNIV_ID)) {
      return;
    }
    const hubs = buildEnterpriseDemoUniversity().attendanceHubs;
    this.store.attendanceHubs = [...this.store.attendanceHubs, ...hubs];
    if (this.supabaseReady && this.supabase) {
      await this.upsertInBatches(
        'attendance_hubs',
        hubs.map((hub) => ({
          id: hub.id,
          institution_id: hub.institutionId,
          campus_id: hub.campusId,
          token_id: hub.tokenId,
          hub_name: hub.hubName,
          device_serial: hub.deviceSerial,
          location_name: hub.locationName,
          checkpoint_type: hub.checkpointType,
          firmware_version: hub.firmwareVersion || null,
          status: hub.status,
          registered_at: hub.registeredAt,
          last_sync_at: hub.lastSyncAt || null,
          last_scan_at: hub.lastScanAt || null,
          total_scans_processed: hub.totalScansProcessed,
        }))
      );
    } else {
      this.flushLocal();
    }
  }

  private async upsertInBatches(table: string, rows: any[], batchSize = 100): Promise<void> {
    if (!this.supabase || rows.length === 0) return;
    for (const batch of chunkArray(rows, batchSize)) {
      const { error } = await this.supabase.from(table).upsert(batch);
      if (error) {
        console.error(`Supabase batch upsert error (${table}):`, error.message);
      }
    }
  }

  private async fetchAllRows(table: string): Promise<{ data: any[] }> {
    if (!this.supabase) return { data: [] };
    const pageSize = 1000;
    const all: any[] = [];
    let from = 0;
    while (true) {
      const { data, error } = await this.supabase
        .from(table)
        .select('*')
        .range(from, from + pageSize - 1);
      if (error || !data || data.length === 0) break;
      all.push(...data);
      if (data.length < pageSize) break;
      from += pageSize;
    }
    return { data: all };
  }

  private async ensureEnterpriseDemoUniversitySeeded(): Promise<void> {
    if (this.store.institutions.some((i) => i.id === DEMO_UNIV_ID)) {
      return;
    }

    const demoUniv = buildEnterpriseDemoUniversity();
    const hashedUsers = hashDemoUsersBatch([
      ...demoUniv.adminAndStaff,
      ...demoUniv.teachers,
      ...demoUniv.students,
      ...demoUniv.parents,
    ]);
    const demoSettings: InstituteSettings = {
      ...DEFAULT_INSTITUTE_SETTINGS,
      institutionId: DEMO_UNIV_ID,
    };

    this.store.institutions = [...this.store.institutions, demoUniv.institution];
    this.store.users = [...this.store.users, ...hashedUsers];
    this.invalidateUsersIndex();
    this.store.courses = [...this.store.courses, ...demoUniv.courses];
    this.store.subjects = [...this.store.subjects, ...demoUniv.subjects];
    this.store.timetable = [...this.store.timetable, ...demoUniv.timetable];
    this.store.attendance = [...this.store.attendance, ...demoUniv.attendance];
    this.store.notifications = [...this.store.notifications, ...demoUniv.notifications];
    this.store.events = [...this.store.events, ...demoUniv.events];
    this.store.chatChannels = [...this.store.chatChannels, ...demoUniv.chatChannels];
    this.store.chatMessages = [...this.store.chatMessages, ...demoUniv.chatMessages];
    this.store.academicTasks = [...this.store.academicTasks, ...demoUniv.academicTasks];
    this.store.classroomAnnouncements = [
      ...this.store.classroomAnnouncements,
      ...demoUniv.classroomAnnouncements,
    ];
    this.store.classroomMaterials = [
      ...this.store.classroomMaterials,
      ...demoUniv.classroomMaterials,
    ];
    this.store.classroomGrades = [...this.store.classroomGrades, ...demoUniv.classroomGrades];
    this.store.liveClasses = [...this.store.liveClasses, ...demoUniv.liveClasses];
    this.store.fees = [...this.store.fees, ...demoUniv.fees];
    this.store.payrolls = [...this.store.payrolls, ...demoUniv.payrolls];
    this.store.leaveRequests = [...this.store.leaveRequests, ...demoUniv.leaveRequests];
    this.store.certificates = [...this.store.certificates, ...demoUniv.certificates];
    this.store.settingsByInst[DEMO_UNIV_ID] = demoSettings;

    if (this.supabaseReady && this.supabase) {
      // Upsert institution first to satisfy foreign keys, then batch-upsert all scoped records
      const { error: instErr } = await this.supabase.from('institutions').upsert([
        {
          id: demoUniv.institution.id,
          name: demoUniv.institution.name,
          short_code: demoUniv.institution.shortCode,
          type: demoUniv.institution.type,
          city: demoUniv.institution.city,
          official_domain: demoUniv.institution.officialDomain || null,
          status: demoUniv.institution.status || 'active',
          campuses: demoUniv.institution.campuses,
          faculties: demoUniv.institution.faculties || [],
          departments: demoUniv.institution.departments || [],
          subscription: demoUniv.institution.subscription || null,
        },
      ]);
      if (instErr) {
        console.error('Failed to upsert Veritas University institution:', instErr.message);
        return;
      }

      await Promise.all([
        this.syncUsersToSupabase(hashedUsers),
        this.syncCoursesToSupabase(demoUniv.courses),
        this.syncSubjectsToSupabase(demoUniv.subjects),
        this.syncTimetableToSupabase(demoUniv.timetable),
        this.syncAttendanceToSupabase(demoUniv.attendance),
        this.syncNotificationsToSupabase(demoUniv.notifications),
        this.syncSettingsToSupabase({ [DEMO_UNIV_ID]: demoSettings }),
        this.syncTenantRecordsToSupabase('events', demoUniv.events),
        this.syncTenantRecordsToSupabase('chatChannels', demoUniv.chatChannels),
        this.syncTenantRecordsToSupabase('chatMessages', demoUniv.chatMessages),
        this.syncTenantRecordsToSupabase('academicTasks', demoUniv.academicTasks),
        this.syncTenantRecordsToSupabase('classroomAnnouncements', demoUniv.classroomAnnouncements),
        this.syncTenantRecordsToSupabase('classroomMaterials', demoUniv.classroomMaterials),
        this.syncTenantRecordsToSupabase('classroomGrades', demoUniv.classroomGrades),
        this.syncTenantRecordsToSupabase('liveClasses', demoUniv.liveClasses),
        this.syncTenantRecordsToSupabase('fees', demoUniv.fees),
        this.syncTenantRecordsToSupabase('payrolls', demoUniv.payrolls),
        this.syncTenantRecordsToSupabase('leaveRequests', demoUniv.leaveRequests),
        this.syncTenantRecordsToSupabase('certificates', demoUniv.certificates),
      ]);
      console.log(
        `EduOS Repository: Seeded ${demoUniv.institution.name} (${hashedUsers.length} users, ${demoUniv.courses.length} courses, ${demoUniv.subjects.length} subjects, ${demoUniv.timetable.length} timetable entries) into Supabase PostgreSQL.`
      );
    } else {
      this.flushLocal();
    }
  }

  private flushLocal(): void {
    try {
      const tmp = `${this.storePath}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.store, null, 2), {
        encoding: 'utf8',
        mode: 0o600,
      });
      fs.renameSync(tmp, this.storePath);
    } catch (err) {
      console.error('Failed to persist local eduos_store.json:', err);
    }
  }

  private async tryLoadFromSupabase(): Promise<EduOSStore | null> {
    if (!this.supabase) return null;
    const { data: instRows, error: instErr } = await this.supabase.from('institutions').select('*');
    if (instErr || !instRows || instRows.length === 0) {
      return null;
    }

    const [
      reqRes,
      inqRes,
      auditRes,
      usersRes,
      coursesRes,
      subjectsRes,
      ttRes,
      attRes,
      hubsRes,
      notifRes,
      authLogsRes,
      settingsRes,
      recordsRes,
      attCamColRes,
    ] = await Promise.all([
      this.supabase.from('institution_requests').select('*'),
      this.supabase.from('sales_inquiries').select('*'),
      this.supabase.from('platform_audit_logs').select('*').order('timestamp', { ascending: false }).limit(500),
      this.fetchAllRows('users'),
      this.fetchAllRows('courses'),
      this.fetchAllRows('subjects'),
      this.fetchAllRows('timetable_entries'),
      this.fetchAllRows('attendance_records'),
      this.supabase.from('attendance_hubs').select('*'),
      // Bounded window prevents pulling hundreds of thousands of historical/duplicate rows into RAM on startup
      this.supabase
        .from('automated_notifications')
        .select('*')
        .order('timestamp', { ascending: false })
        .limit(this.MAX_LOADED_NOTIFICATIONS),
      this.supabase.from('auth_logs').select('*').order('timestamp', { ascending: false }).limit(500),
      this.supabase.from('institute_settings').select('*'),
      this.fetchAllRows('tenant_records'),
      this.supabase.from('attendance_records').select('camera_id').limit(1),
    ]);

    this.attendanceCameraColReady = !attCamColRes.error;

    const defaults = buildInitialSeedStore();
    const tenantRecs = recordsRes.data || [];
    const byCollection = <T>(name: string): T[] =>
      tenantRecs
        .filter((r: any) => r.collection_name === name)
        .map((r: any) => r.data as T);

    const settingsByInst: Record<string, InstituteSettings> = { ...defaults.settingsByInst };
    for (const row of settingsRes.data || []) {
      settingsByInst[row.institution_id] = {
        ...DEFAULT_INSTITUTE_SETTINGS,
        ...(row.data || {}),
        institutionId: row.institution_id,
      };
    }

    return {
      seeded: true,
      institutions: instRows.map((r: any) => ({
        id: r.id,
        name: r.name,
        shortCode: r.short_code,
        type: r.type,
        city: r.city,
        officialDomain: r.official_domain || undefined,
        status: r.status || 'active',
        campuses: r.campuses || [],
        faculties: r.faculties || [],
        departments: r.departments || [],
        subscription: r.subscription || undefined,
      })),
      institutionRequests: (reqRes.data || []).map((r: any) => ({
        id: r.id,
        institutionName: r.institution_name,
        shortCode: r.short_code,
        type: r.type,
        officialDomain: r.official_domain,
        accreditationRef: r.accreditation_ref,
        city: r.city,
        campusCount: r.campus_count,
        adminName: r.admin_name,
        adminEmail: r.admin_email,
        adminPhone: r.admin_phone,
        proposedUsername: r.proposed_username,
        proposedPasswordHash: r.proposed_password_hash,
        notes: r.notes || undefined,
        status: r.status,
        submittedAt: r.submitted_at,
        reviewedAt: r.reviewed_at || undefined,
        rejectionReason: r.rejection_reason || undefined,
      })),
      salesInquiries: (inqRes.data || []).map((r: any) => ({
        id: r.id,
        kind: r.kind,
        fullName: r.full_name,
        workEmail: r.work_email,
        phone: r.phone,
        institutionName: r.institution_name,
        institutionType: r.institution_type,
        estimatedStudents: r.estimated_students,
        preferredDate: r.preferred_date || undefined,
        message: r.message,
        status: r.status,
        submittedAt: r.submitted_at,
      })),
      platformAuditLogs: (auditRes.data || []).map((r: any) => ({
        id: r.id,
        actor: r.actor,
        action: r.action,
        target: r.target,
        timestamp: r.timestamp,
      })),
      attendanceHubs: (hubsRes.data || []).map((r: any) => ({
        id: r.id,
        institutionId: r.institution_id,
        campusId: r.campus_id,
        tokenId: r.token_id,
        hubName: r.hub_name,
        deviceSerial: r.device_serial,
        locationName: r.location_name,
        checkpointType: r.checkpoint_type,
        firmwareVersion: r.firmware_version || undefined,
        status: r.status,
        registeredAt: r.registered_at,
        lastSyncAt: r.last_sync_at || undefined,
        lastScanAt: r.last_scan_at || undefined,
        totalScansProcessed: r.total_scans_processed || 0,
      })),
      users: (usersRes.data || []).map((r: any) => ({
        id: r.id,
        institutionId: r.institution_id,
        campusId: r.campus_id || undefined,
        name: r.name,
        email: r.email,
        role: r.role,
        passwordHash: r.password_hash || undefined,
        parentPasswordHash: r.parent_password_hash || undefined,
        rollNo: r.roll_no || undefined,
        shift: r.shift || undefined,
        course: r.course || undefined,
        semester: r.semester || undefined,
        phone: r.phone || undefined,
        parentPhone: r.parent_phone || undefined,
        parentEmail: r.parent_email || undefined,
        fatherName: r.father_name || undefined,
        motherName: r.mother_name || undefined,
        emergencyContact: r.emergency_contact || undefined,
        pic: r.pic || undefined,
        faceToken: r.face_token || undefined,
        faceDescriptor: r.face_descriptor || undefined,
        courseStartDate: r.course_start_date || undefined,
        courseEndDate: r.course_end_date || undefined,
        isCertRequested: Boolean(r.is_cert_requested),
        lastIp: r.last_ip || undefined,
        profileComplete: Boolean(r.profile_complete),
        status: r.status || 'active',
        facultyId: r.faculty_id || undefined,
        departmentId: r.department_id || undefined,
        linkedStudentIds: r.linked_student_ids || [],
      })),
      courses: (coursesRes.data || []).map((r: any) => ({
        id: r.id,
        institutionId: r.institution_id,
        facultyId: r.faculty_id || undefined,
        departmentId: r.department_id || undefined,
        programLevel: r.program_level || undefined,
        semesters: r.semesters || undefined,
        title: r.title,
        code: r.code,
        googleClassroomId: r.google_classroom_id || undefined,
        googleClassroomName: r.google_classroom_name || undefined,
        googleClassroomLink: r.google_classroom_link || undefined,
        syllabusOutline: r.syllabus_outline || undefined,
      })),
      subjects: (subjectsRes.data || []).map((r: any) => ({
        id: r.id,
        institutionId: r.institution_id,
        departmentId: r.department_id || undefined,
        courseId: r.course_id,
        title: r.title,
        code: r.code,
        semester: r.semester,
        courseOutline: r.course_outline || undefined,
      })),
      timetable: (ttRes.data || []).map((r: any) => ({
        id: r.id,
        institutionId: r.institution_id,
        campusId: r.campus_id || undefined,
        courseId: r.course_id,
        subjectId: r.subject_id,
        teacherId: r.teacher_id || undefined,
        classroom: r.classroom || undefined,
        day: r.day,
        startTime: r.start_time,
        endTime: r.end_time,
      })),
      attendance: (attRes.data || []).map((r: any) => ({
        id: r.id,
        institutionId: r.institution_id,
        campusId: r.campus_id || undefined,
        userId: r.user_id,
        date: r.date,
        type: r.type,
        entryTime: r.entry_time || undefined,
        gateName: r.gate_name || undefined,
        exitTime: r.exit_time || undefined,
        exitGate: r.exit_gate || undefined,
        exitVerification: r.exit_verification || undefined,
        courseId: r.course_id || undefined,
        subjectId: r.subject_id || undefined,
        teacherId: r.teacher_id || undefined,
        teacherName: r.teacher_name || undefined,
        classroom: r.classroom || undefined,
        timeSlot: r.time_slot || undefined,
        locationName: r.location_name || undefined,
        checkpointType: r.checkpoint_type || undefined,
        capturedImage: r.captured_image || undefined,
        verificationConfidence:
          r.verification_confidence != null ? Number(r.verification_confidence) : undefined,
        verificationMethod: r.verification_method || undefined,
        checkInTime: r.check_in_time || undefined,
        checkOutTime: r.check_out_time || undefined,
        durationMinutes: r.duration_minutes != null ? Number(r.duration_minutes) : undefined,
        overtimeMinutes: r.overtime_minutes != null ? Number(r.overtime_minutes) : undefined,
        hubId: r.hub_id || undefined,
        cameraId: r.camera_id || undefined,
        status: r.status,
      })),
      notifications: (notifRes.data || []).map((r: any) => ({
        id: r.id,
        institutionId: r.institution_id,
        userId: r.user_id,
        studentName: r.student_name || undefined,
        recipientPhone: r.recipient_phone,
        recipientEmail: r.recipient_email || undefined,
        channel: r.channel || undefined,
        alertType: r.alert_type || undefined,
        deliveryProvider: r.delivery_provider || undefined,
        message: r.message,
        timestamp: r.timestamp,
        status: r.status,
      })),
      authLogs: (authLogsRes.data || []).map((r: any) => ({
        id: r.id,
        institutionId: r.institution_id,
        userId: r.user_id,
        userName: r.user_name,
        action: r.action,
        timestamp: r.timestamp,
        ip: r.ip,
        role: r.role,
      })),
      settingsByInst,
      certificates: byCollection<Certificate>('certificates'),
      payrolls: byCollection<Payroll>('payrolls'),
      fees: byCollection<FeeRecord>('fees'),
      assignments: byCollection<Assignment>('assignments'),
      submissions: byCollection<Submission>('submissions'),
      liveClasses: byCollection<LiveClass>('liveClasses'),
      lectures: byCollection<Lecture>('lectures'),
      events: byCollection<InstituteEvent>('events'),
      messages: byCollection<SystemMessage>('messages'),
      leaveRequests: byCollection<LeaveRequest>('leaveRequests'),
      quizHistory: byCollection<QuizHistoryRecord>('quizHistory'),
      chatChannels: byCollection<UniversityChatChannel>('chatChannels'),
      chatMessages: byCollection<UniversityChatMessage>('chatMessages'),
      academicTasks: byCollection<AcademicTask>('academicTasks'),
      classroomAnnouncements: byCollection<ClassroomAnnouncement>('classroomAnnouncements'),
      classroomMaterials: byCollection<ClassroomMaterialItem>('classroomMaterials'),
      classroomGrades: byCollection<ClassroomGradeEntry>('classroomGrades'),
    };
  }

  private async trySeedSupabase(seed: EduOSStore): Promise<boolean> {
    if (!this.supabase) return false;
    const { error } = await this.supabase.from('institutions').upsert(
      seed.institutions.map((i) => ({
        id: i.id,
        name: i.name,
        short_code: i.shortCode,
        type: i.type,
        city: i.city,
        official_domain: i.officialDomain || null,
        status: i.status || 'active',
        campuses: i.campuses,
        faculties: i.faculties || [],
        departments: i.departments || [],
        subscription: i.subscription || null,
      }))
    );
    if (error) return false;

    await Promise.all([
      this.syncRequestsToSupabase(seed.institutionRequests),
      this.syncInquiriesToSupabase(seed.salesInquiries),
      this.syncUsersToSupabase(seed.users),
      this.syncCoursesToSupabase(seed.courses),
      this.syncSubjectsToSupabase(seed.subjects),
      this.syncTimetableToSupabase(seed.timetable),
      this.syncAttendanceToSupabase(seed.attendance),
      this.syncNotificationsToSupabase(seed.notifications),
      this.syncSettingsToSupabase(seed.settingsByInst),
      this.syncTenantRecordsToSupabase('liveClasses', seed.liveClasses),
      this.syncTenantRecordsToSupabase('events', seed.events),
      this.syncTenantRecordsToSupabase('chatChannels', seed.chatChannels),
      this.syncTenantRecordsToSupabase('chatMessages', seed.chatMessages),
      this.syncTenantRecordsToSupabase('academicTasks', seed.academicTasks),
      this.syncTenantRecordsToSupabase('classroomAnnouncements', seed.classroomAnnouncements),
      this.syncTenantRecordsToSupabase('classroomMaterials', seed.classroomMaterials),
      this.syncTenantRecordsToSupabase('classroomGrades', seed.classroomGrades),
      this.syncTenantRecordsToSupabase('fees', seed.fees),
      this.syncTenantRecordsToSupabase('payrolls', seed.payrolls),
      this.syncTenantRecordsToSupabase('leaveRequests', seed.leaveRequests),
      this.syncTenantRecordsToSupabase('certificates', seed.certificates),
    ]);
    return true;
  }

  private async syncInstitutionsToSupabase(items: Institution[]) {
    if (!this.supabaseReady || !this.supabase || items.length === 0) return;
    await this.supabase.from('institutions').upsert(
      items.map((i) => ({
        id: i.id,
        name: i.name,
        short_code: i.shortCode,
        type: i.type,
        city: i.city,
        official_domain: i.officialDomain || null,
        status: i.status || 'active',
        campuses: i.campuses,
        faculties: i.faculties || [],
        departments: i.departments || [],
        subscription: i.subscription || null,
      }))
    );
  }

  private async syncRequestsToSupabase(items: StoredInstitutionRequest[]) {
    if (!this.supabase || items.length === 0) return;
    await this.supabase.from('institution_requests').upsert(
      items.map((r) => ({
        id: r.id,
        institution_name: r.institutionName,
        short_code: r.shortCode,
        type: r.type,
        official_domain: r.officialDomain,
        accreditation_ref: r.accreditationRef,
        city: r.city,
        campus_count: r.campusCount,
        admin_name: r.adminName,
        admin_email: r.adminEmail,
        admin_phone: r.adminPhone,
        proposed_username: r.proposedUsername,
        proposed_password_hash: r.proposedPasswordHash || '',
        notes: r.notes || null,
        status: r.status,
        submitted_at: r.submittedAt,
        reviewed_at: r.reviewedAt || null,
        rejection_reason: r.rejectionReason || null,
      }))
    );
  }

  private async syncInquiriesToSupabase(items: SalesInquiry[]) {
    if (!this.supabase || items.length === 0) return;
    await this.supabase.from('sales_inquiries').upsert(
      items.map((q) => ({
        id: q.id,
        kind: q.kind,
        full_name: q.fullName,
        work_email: q.workEmail,
        phone: q.phone,
        institution_name: q.institutionName,
        institution_type: q.institutionType,
        estimated_students: q.estimatedStudents,
        preferred_date: q.preferredDate || null,
        message: q.message,
        status: q.status,
        submitted_at: q.submittedAt,
      }))
    );
  }

  private async diffDeleteRemovedIds(
    table: string,
    scopedInstId: string,
    keepIds: Set<string>,
    extraEq?: { column: string; value: string }
  ) {
    if (!this.supabase) return;
    let q = this.supabase.from(table).select('id').eq('institution_id', scopedInstId);
    if (extraEq) {
      q = q.eq(extraEq.column, extraEq.value);
    }
    const { data: existing, error } = await q;
    if (error || !existing) return;
    const toDelete = existing.map((r: any) => r.id).filter((id: string) => !keepIds.has(id));
    if (toDelete.length === 0) return;
    for (const batch of chunkArray(toDelete, 100)) {
      let delQ = this.supabase.from(table).delete().in('id', batch).eq('institution_id', scopedInstId);
      if (extraEq) {
        delQ = delQ.eq(extraEq.column, extraEq.value);
      }
      await delQ;
    }
  }

  private async syncUsersToSupabase(items: StoredUser[], scopedInstId?: string) {
    if (!this.supabase) return;
    if (scopedInstId) {
      await this.diffDeleteRemovedIds('users', scopedInstId, new Set(items.map((u) => u.id)));
    }
    if (items.length === 0) return;
    await this.upsertInBatches(
      'users',
      items.map((u) => ({
        id: u.id,
        institution_id: u.institutionId || 'orasoft',
        campus_id: u.campusId || null,
        name: u.name,
        email: u.email,
        role: u.role,
        password_hash: u.passwordHash || null,
        parent_password_hash: u.parentPasswordHash || null,
        roll_no: u.rollNo || null,
        shift: u.shift || null,
        course: u.course || null,
        semester: u.semester || null,
        phone: u.phone || null,
        parent_phone: u.parentPhone || null,
        parent_email: u.parentEmail || null,
        father_name: u.fatherName || null,
        mother_name: u.motherName || null,
        emergency_contact: u.emergencyContact || null,
        pic: u.pic || null,
        face_token: u.faceToken || null,
        face_descriptor: u.faceDescriptor || null,
        course_start_date: u.courseStartDate || null,
        course_end_date: u.courseEndDate || null,
        is_cert_requested: Boolean(u.isCertRequested),
        last_ip: u.lastIp || null,
        profile_complete: Boolean(u.profileComplete),
        status: u.status || 'active',
        faculty_id: u.facultyId || null,
        department_id: u.departmentId || null,
        linked_student_ids: u.linkedStudentIds || [],
      }))
    );
  }

  private async syncCoursesToSupabase(items: Course[], scopedInstId?: string) {
    if (!this.supabase) return;
    if (scopedInstId) {
      await this.diffDeleteRemovedIds('courses', scopedInstId, new Set(items.map((c) => c.id)));
    }
    if (items.length === 0) return;
    await this.upsertInBatches(
      'courses',
      items.map((c) => ({
        id: c.id,
        institution_id: c.institutionId || 'orasoft',
        faculty_id: c.facultyId || null,
        department_id: c.departmentId || null,
        program_level: c.programLevel || null,
        semesters: c.semesters || [],
        title: c.title,
        code: c.code,
        google_classroom_id: c.googleClassroomId || null,
        google_classroom_name: c.googleClassroomName || null,
        google_classroom_link: c.googleClassroomLink || null,
        syllabus_outline: c.syllabusOutline || null,
      }))
    );
  }

  private async syncSubjectsToSupabase(items: Subject[], scopedInstId?: string) {
    if (!this.supabase) return;
    if (scopedInstId) {
      await this.diffDeleteRemovedIds('subjects', scopedInstId, new Set(items.map((s) => s.id)));
    }
    if (items.length === 0) return;
    await this.upsertInBatches(
      'subjects',
      items.map((s) => ({
        id: s.id,
        institution_id: s.institutionId || 'orasoft',
        department_id: s.departmentId || null,
        course_id: s.courseId,
        title: s.title,
        code: s.code,
        semester: s.semester,
        course_outline: s.courseOutline || null,
      }))
    );
  }

  private async syncTimetableToSupabase(items: TimetableEntry[], scopedInstId?: string) {
    if (!this.supabase) return;
    if (scopedInstId) {
      await this.diffDeleteRemovedIds('timetable_entries', scopedInstId, new Set(items.map((t) => t.id)));
    }
    if (items.length === 0) return;
    await this.upsertInBatches(
      'timetable_entries',
      items.map((t) => ({
        id: t.id,
        institution_id: t.institutionId || 'orasoft',
        campus_id: t.campusId || null,
        course_id: t.courseId,
        subject_id: t.subjectId,
        teacher_id: t.teacherId || null,
        classroom: t.classroom || null,
        day: t.day,
        start_time: t.startTime,
        end_time: t.endTime,
      }))
    );
  }

  private async syncAttendanceToSupabase(items: AttendanceRecord[], scopedInstId?: string) {
    if (!this.supabase) return;
    if (!this.attendanceCameraColReady) {
      const { error: colErr } = await this.supabase
        .from('attendance_records')
        .select('camera_id')
        .limit(1);
      if (!colErr) this.attendanceCameraColReady = true;
    }
    if (scopedInstId) {
      await this.diffDeleteRemovedIds('attendance_records', scopedInstId, new Set(items.map((a) => a.id)));
    }
    if (items.length === 0) return;
    await this.upsertInBatches(
      'attendance_records',
      items.map((a) => ({
        id: a.id,
        institution_id: a.institutionId || 'orasoft',
        campus_id: a.campusId || null,
        user_id: a.userId,
        date: a.date,
        type: a.type,
        entry_time: a.entryTime || null,
        gate_name: a.gateName || null,
        exit_time: a.exitTime || null,
        exit_gate: a.exitGate || null,
        exit_verification: a.exitVerification || null,
        course_id: a.courseId || null,
        subject_id: a.subjectId || null,
        teacher_id: a.teacherId || null,
        teacher_name: a.teacherName || null,
        classroom: a.classroom || null,
        time_slot: a.timeSlot || null,
        location_name: a.locationName || null,
        checkpoint_type: a.checkpointType || null,
        captured_image: a.capturedImage || null,
        verification_confidence: a.verificationConfidence ?? null,
        verification_method: a.verificationMethod || null,
        check_in_time: a.checkInTime || null,
        check_out_time: a.checkOutTime || null,
        duration_minutes: a.durationMinutes ?? null,
        overtime_minutes: a.overtimeMinutes ?? null,
        hub_id: a.hubId || null,
        ...(this.attendanceCameraColReady ? { camera_id: a.cameraId || null } : {}),
        status: a.status,
      }))
    );
  }

  private async syncNotificationsToSupabase(items: AutomatedNotification[]) {
    if (!this.supabase || items.length === 0) return;
    await this.upsertInBatches(
      'automated_notifications',
      items.map((n) => ({
        id: n.id,
        institution_id: n.institutionId || 'orasoft',
        user_id: n.userId,
        student_name: n.studentName || null,
        recipient_phone: n.recipientPhone,
        recipient_email: n.recipientEmail || null,
        channel: n.channel || null,
        alert_type: n.alertType || null,
        delivery_provider: n.deliveryProvider || null,
        message: n.message,
        timestamp: n.timestamp,
        status: n.status,
      }))
    );
  }

  private async syncSettingsToSupabase(settingsMap: Record<string, InstituteSettings>) {
    if (!this.supabase) return;
    const rows = Object.entries(settingsMap).map(([institutionId, data]) => ({
      institution_id: institutionId,
      data,
      updated_at: new Date().toISOString(),
    }));
    if (rows.length > 0) {
      const { error } = await this.supabase.from('institute_settings').upsert(rows);
      if (error) {
        throw new Error(`Settings upsert failed: ${error.message}`);
      }
    }
  }

  private async syncTenantRecordsToSupabase(
    collectionName: string,
    items: Array<{ id: string; institutionId?: string }>,
    scopedInstId?: string
  ) {
    if (!this.supabase) return;
    if (scopedInstId) {
      await this.diffDeleteRemovedIds('tenant_records', scopedInstId, new Set(items.map((i) => i.id)), {
        column: 'collection_name',
        value: collectionName,
      });
    }
    if (items.length === 0) return;
    await this.upsertInBatches(
      'tenant_records',
      items.map((item) => ({
        collection_name: collectionName,
        id: item.id,
        institution_id: item.institutionId || scopedInstId || 'orasoft',
        data: item,
        updated_at: new Date().toISOString(),
      }))
    );
  }

  private scheduleAsyncLocalFlush() {
    this.localFlushDirty = true;
    if (this.localFlushTimer) return;
    this.localFlushTimer = setTimeout(() => {
      this.localFlushTimer = null;
      void this.drainAsyncLocalFlush();
    }, 150);
  }

  private async drainAsyncLocalFlush(): Promise<void> {
    if (this.localFlushInFlight || !this.localFlushDirty) return;
    this.localFlushInFlight = true;
    this.localFlushDirty = false;
    try {
      const tmp = `${this.storePath}.tmp`;
      const payload = JSON.stringify(this.store);
      await fs.promises.writeFile(tmp, payload, { encoding: 'utf8', mode: 0o600 });
      await fs.promises.rename(tmp, this.storePath);
    } catch (err) {
      console.error('Failed to persist local eduos_store.json:', err);
    } finally {
      this.localFlushInFlight = false;
      if (this.localFlushDirty) {
        this.scheduleAsyncLocalFlush();
      }
    }
  }

  private persistChanges() {
    if (!this.supabaseReady) {
      this.scheduleAsyncLocalFlush();
    }
  }

  // ==================== PUBLIC / AUTH HELPERS ====================

  getPublicInstitutions(): Institution[] {
    return this.store.institutions;
  }

  getInstitutionById(instId: string): Institution | undefined {
    return this.store.institutions.find((i) => i.id === instId);
  }

  getSettingsForInst(instId: string): InstituteSettings {
    return {
      ...DEFAULT_INSTITUTE_SETTINGS,
      ...(this.store.settingsByInst[instId] || {}),
      institutionId: instId,
    };
  }

  findUsersInInst(institutionId: string): StoredUser[] {
    if (this.usersIndexDirty) {
      this.rebuildUsersIndex();
    }
    return this.usersByInstIndex.get(institutionId) || [];
  }

  findUserById(userId: string): StoredUser | undefined {
    if (this.usersIndexDirty) {
      this.rebuildUsersIndex();
    }
    return this.userByIdIndex.get(userId);
  }

  updateUserLastIp(userId: string, ip: string) {
    const idx = this.store.users.findIndex((u) => u.id === userId);
    if (idx !== -1 && this.store.users[idx].lastIp !== ip) {
      this.store.users[idx] = { ...this.store.users[idx], lastIp: ip };
      this.invalidateUsersIndex();
      this.persistChanges();
      if (this.supabaseReady && this.supabase) {
        const sb = this.supabase;
        this.enqueueSync(`user-ip:${userId}`, async () => {
          const { error } = await sb.from('users').update({ last_ip: ip }).eq('id', userId);
          if (error) throw new Error(error.message);
        });
      }
    }
  }

  appendAuthLog(entry: AuthLog) {
    this.store.authLogs = [entry, ...this.store.authLogs].slice(0, 500);
    this.persistChanges();
    if (this.supabaseReady && this.supabase) {
      const sb = this.supabase;
      this.enqueueSync('auth-logs', async () => {
        const { error } = await sb.from('auth_logs').upsert({
          id: entry.id,
          institution_id: entry.institutionId || 'orasoft',
          user_id: entry.userId,
          user_name: entry.userName,
          action: entry.action,
          timestamp: entry.timestamp,
          ip: entry.ip,
          role: entry.role,
        });
        if (error) throw new Error(error.message);
      });
    }
  }

  submitInstitutionRequest(req: InstitutionRequest): InstitutionRequest {
    const stored: StoredInstitutionRequest = {
      ...req,
      proposedPasswordHash: hashPassword(req.proposedPassword || 'Admin@2026'),
      proposedPassword: '',
    };
    this.store.institutionRequests = [stored, ...this.store.institutionRequests];
    this.appendPlatformAudit(
      req.adminEmail,
      'Submitted Institution Verification Request',
      `${req.institutionName} (${req.shortCode})`
    );
    this.persistChanges();
    if (this.supabaseReady) {
      void this.syncRequestsToSupabase([stored]);
    }
    return sanitizeInstitutionRequest(stored);
  }

  submitSalesInquiry(inquiry: SalesInquiry): SalesInquiry {
    this.store.salesInquiries = [inquiry, ...this.store.salesInquiries];
    this.appendPlatformAudit(
      inquiry.workEmail,
      inquiry.kind === 'demo' ? 'Submitted Demo Booking' : 'Submitted Sales Inquiry',
      inquiry.institutionName
    );
    this.persistChanges();
    if (this.supabaseReady) {
      void this.syncInquiriesToSupabase([inquiry]);
    }
    return inquiry;
  }

  // ==================== TENANT SCOPED STATE & MUTATIONS ====================

  getTenantState(institutionId: string) {
    const belongs = <T extends { institutionId?: string }>(item: T) =>
      (item.institutionId || 'orasoft') === institutionId;

    const scopedNotifs = this.store.notifications
      .filter(belongs)
      .slice(0, this.MAX_STATE_NOTIFICATIONS);

    return {
      institution: this.getInstitutionById(institutionId) || this.store.institutions[0],
      settings: this.getSettingsForInst(institutionId),
      users: this.findUsersInInst(institutionId).map(sanitizeUser),
      courses: this.store.courses.filter(belongs),
      subjects: this.store.subjects.filter(belongs),
      timetable: this.store.timetable.filter(belongs),
      attendance: this.store.attendance.filter(belongs),
      certificates: this.store.certificates.filter(belongs),
      payrolls: this.store.payrolls.filter(belongs),
      fees: this.store.fees.filter(belongs),
      assignments: this.store.assignments.filter(belongs),
      submissions: this.store.submissions.filter(belongs),
      liveClasses: this.store.liveClasses.filter(belongs),
      lectures: this.store.lectures.filter(belongs),
      events: this.store.events.filter(belongs),
      messages: this.store.messages.filter(belongs),
      leaveRequests: this.store.leaveRequests.filter(belongs),
      notifications: scopedNotifs,
      authLogs: this.store.authLogs.filter(belongs).slice(0, 200),
      quizHistory: this.store.quizHistory.filter(belongs),
      chatChannels: this.store.chatChannels.filter(belongs),
      chatMessages: this.store.chatMessages.filter(belongs),
      academicTasks: this.store.academicTasks.filter(belongs),
      classroomAnnouncements: this.store.classroomAnnouncements.filter(belongs),
      classroomMaterials: this.store.classroomMaterials.filter(belongs),
      classroomGrades: this.store.classroomGrades.filter(belongs),
    };
  }

  private userRecordChanged(prev: StoredUser | undefined, next: StoredUser): boolean {
    if (!prev) return true;
    const keys = Object.keys(next) as Array<keyof StoredUser>;
    for (const k of keys) {
      const pv = prev[k];
      const nv = next[k];
      if (pv === nv) continue;
      if (JSON.stringify(pv) !== JSON.stringify(nv)) return true;
    }
    return false;
  }

  async saveTenantCollectionAsync(
    institutionId: string,
    collection: TenantCollectionKey,
    nextScopedItems: any[]
  ) {
    if (collection !== 'users') {
      return this.saveTenantCollection(institutionId, collection, nextScopedItems);
    }

    const belongs = <T extends { institutionId?: string }>(item: T) =>
      (item.institutionId || 'orasoft') === institutionId;

    const existingList = this.findUsersInInst(institutionId);
    const existingById = new Map<string, StoredUser>();
    for (const u of existingList) {
      existingById.set(u.id, u);
    }

    const processedScoped: StoredUser[] = await Promise.all(
      nextScopedItems.map(async (incoming: User) => {
        const prev = existingById.get(incoming.id);
        let passwordHash = prev?.passwordHash;
        let parentPasswordHash = prev?.parentPasswordHash;

        if (incoming.password && incoming.password.trim().length > 0) {
          passwordHash = await hashPasswordAsync(incoming.password);
        }
        if (incoming.parentPassword && incoming.parentPassword.trim().length > 0) {
          parentPasswordHash = await hashPasswordAsync(incoming.parentPassword);
        }

        const { password: _p, parentPassword: _pp, hasPassword: _hp, hasParentPassword: _hpp, ...clean } =
          incoming;
        return {
          ...clean,
          institutionId,
          passwordHash,
          parentPasswordHash,
        };
      })
    );

    const changedUsers = processedScoped.filter((u) =>
      this.userRecordChanged(existingById.get(u.id), u)
    );
    const nextIds = new Set(processedScoped.map((u) => u.id));
    const removedIds = existingList.filter((u) => !nextIds.has(u.id)).map((u) => u.id);

    this.store.users = [
      ...this.store.users.filter((u) => !belongs(u)),
      ...processedScoped,
    ];
    this.invalidateUsersIndex();
    this.persistChanges();

    if (this.supabaseReady && (changedUsers.length > 0 || removedIds.length > 0)) {
      const sb = this.supabase;
      this.enqueueSync(`users:${institutionId}`, async () => {
        if (removedIds.length > 0 && sb) {
          for (const batch of chunkArray(removedIds, 100)) {
            await sb.from('users').delete().in('id', batch).eq('institution_id', institutionId);
          }
        }
        if (changedUsers.length > 0) {
          await this.syncUsersToSupabase(changedUsers);
        }
      });
    }
    return processedScoped.map(sanitizeUser);
  }

  saveTenantCollection(
    institutionId: string,
    collection: TenantCollectionKey,
    nextScopedItems: any[]
  ) {
    const belongs = <T extends { institutionId?: string }>(item: T) =>
      (item.institutionId || 'orasoft') === institutionId;

    if (collection === 'users') {
      const existingList = this.findUsersInInst(institutionId);
      const existingById = new Map<string, StoredUser>();
      for (const u of existingList) {
        existingById.set(u.id, u);
      }

      const processedScoped: StoredUser[] = nextScopedItems.map((incoming: User) => {
        const prev = existingById.get(incoming.id);
        let passwordHash = prev?.passwordHash;
        let parentPasswordHash = prev?.parentPasswordHash;

        if (incoming.password && incoming.password.trim().length > 0) {
          passwordHash = hashPassword(incoming.password);
        }
        if (incoming.parentPassword && incoming.parentPassword.trim().length > 0) {
          parentPasswordHash = hashPassword(incoming.parentPassword);
        }

        const { password: _p, parentPassword: _pp, hasPassword: _hp, hasParentPassword: _hpp, ...clean } =
          incoming;
        return {
          ...clean,
          institutionId,
          passwordHash,
          parentPasswordHash,
        };
      });

      const changedUsers = processedScoped.filter((u) =>
        this.userRecordChanged(existingById.get(u.id), u)
      );
      const nextIds = new Set(processedScoped.map((u) => u.id));
      const removedIds = existingList.filter((u) => !nextIds.has(u.id)).map((u) => u.id);

      this.store.users = [
        ...this.store.users.filter((u) => !belongs(u)),
        ...processedScoped,
      ];
      this.invalidateUsersIndex();
      this.persistChanges();
      if (this.supabaseReady && (changedUsers.length > 0 || removedIds.length > 0)) {
        const sb = this.supabase;
        this.enqueueSync(`users:${institutionId}`, async () => {
          if (removedIds.length > 0 && sb) {
            for (const batch of chunkArray(removedIds, 100)) {
              await sb.from('users').delete().in('id', batch).eq('institution_id', institutionId);
            }
          }
          if (changedUsers.length > 0) {
            await this.syncUsersToSupabase(changedUsers);
          }
        });
      }
      return processedScoped.map(sanitizeUser);
    }

    const tagged = nextScopedItems.map((item) => ({ ...item, institutionId }));
    (this.store[collection] as any[]) = [
      ...(this.store[collection] as any[]).filter((item) => !belongs(item)),
      ...tagged,
    ];
    this.persistChanges();

    if (this.supabaseReady) {
      this.enqueueSync(`${collection}:${institutionId}`, async () => {
        if (collection === 'courses') await this.syncCoursesToSupabase(tagged, institutionId);
        else if (collection === 'subjects') await this.syncSubjectsToSupabase(tagged, institutionId);
        else if (collection === 'timetable') await this.syncTimetableToSupabase(tagged, institutionId);
        else if (collection === 'attendance') await this.syncAttendanceToSupabase(tagged, institutionId);
        else if (collection === 'notifications') await this.syncNotificationsToSupabase(tagged);
        else {
          await this.syncTenantRecordsToSupabase(collection, tagged, institutionId);
        }
      });
    }
    return tagged;
  }

  saveTenantSettings(institutionId: string, nextSettings: InstituteSettings): InstituteSettings {
    const merged: InstituteSettings = {
      ...DEFAULT_INSTITUTE_SETTINGS,
      ...nextSettings,
      institutionId,
    };
    this.store.settingsByInst[institutionId] = merged;
    this.persistChanges();
    if (this.supabaseReady) {
      this.enqueueSync(`settings:${institutionId}`, async () => {
        await this.syncSettingsToSupabase({ [institutionId]: merged });
      });
    }
    return merged;
  }

  updateTenantInstitution(institutionId: string, patch: Partial<Institution>): Institution | null {
    const idx = this.store.institutions.findIndex((i) => i.id === institutionId);
    if (idx === -1) return null;
    const current = this.store.institutions[idx];
    // Tenant Admins may ONLY update campuses, faculties, departments, name, city, officialDomain (never status or subscription)
    const updated: Institution = {
      ...current,
      name: patch.name ?? current.name,
      city: patch.city ?? current.city,
      officialDomain: patch.officialDomain ?? current.officialDomain,
      campuses: Array.isArray(patch.campuses) ? patch.campuses : current.campuses,
      faculties: Array.isArray(patch.faculties) ? patch.faculties : current.faculties,
      departments: Array.isArray(patch.departments) ? patch.departments : current.departments,
    };
    this.store.institutions[idx] = updated;
    this.persistChanges();
    if (this.supabaseReady) {
      this.enqueueSync(`institution:${institutionId}`, async () => {
        await this.syncInstitutionsToSupabase([updated]);
      });
    }
    return updated;
  }

  appendAttendanceRecords(institutionId: string, records: AttendanceRecord[]) {
    const tagged = records.map((r) => ({ ...r, institutionId }));
    this.store.attendance = [...this.store.attendance, ...tagged];
    this.persistChanges();
    if (this.supabaseReady && tagged.length > 0) {
      this.enqueueSync(`attendance-append:${institutionId}`, async () => {
        await this.syncAttendanceToSupabase(tagged);
      });
    }
    return tagged;
  }

  appendNotifications(institutionId: string, records: AutomatedNotification[]) {
    // Server-side deduplication prevents runaway duplicate alert storms from stale or looping tabs
    const existingIds = new Set(this.store.notifications.map((n) => n.id));
    const existingDailyKeys = new Set<string>();
    for (const n of this.store.notifications) {
      if (
        (n.institutionId || 'orasoft') === institutionId &&
        (n.alertType === 'absence' || n.alertType === 'class_absence')
      ) {
        const day = (n.timestamp || '').slice(0, 10);
        existingDailyKeys.add(`${n.userId}|${n.alertType}|${n.channel || 'in_app'}|${day}`);
      }
    }

    const accepted: AutomatedNotification[] = [];
    for (const raw of records) {
      if (!raw?.id || existingIds.has(raw.id)) continue;
      const tagged: AutomatedNotification = { ...raw, institutionId };
      if (tagged.alertType === 'absence' || tagged.alertType === 'class_absence') {
        const day = (tagged.timestamp || '').slice(0, 10);
        const dailyKey = `${tagged.userId}|${tagged.alertType}|${tagged.channel || 'in_app'}|${day}`;
        if (existingDailyKeys.has(dailyKey)) continue;
        existingDailyKeys.add(dailyKey);
      }
      existingIds.add(tagged.id);
      accepted.push(tagged);
    }

    if (accepted.length === 0) return [];
    this.store.notifications = [...accepted, ...this.store.notifications].slice(
      0,
      this.MAX_LOADED_NOTIFICATIONS
    );
    this.persistChanges();
    if (this.supabaseReady) {
      this.enqueueSync(`notifications:${institutionId}`, async () => {
        await this.syncNotificationsToSupabase(accepted);
      });
    }
    return accepted;
  }

  // ==================== ATTENDANCE HUB DEVICES ====================

  getAttendanceHubs(institutionId?: string): AttendanceHubDevice[] {
    if (!institutionId) return this.store.attendanceHubs;
    return this.store.attendanceHubs.filter((h) => h.institutionId === institutionId);
  }

  upsertAttendanceHub(hub: AttendanceHubDevice): AttendanceHubDevice {
    const idx = this.store.attendanceHubs.findIndex(
      (h) => h.id === hub.id || (h.institutionId === hub.institutionId && h.deviceSerial === hub.deviceSerial)
    );
    if (idx !== -1) {
      this.store.attendanceHubs[idx] = hub;
    } else {
      this.store.attendanceHubs = [hub, ...this.store.attendanceHubs];
    }
    this.persistChanges();
    if (this.supabaseReady && this.supabase) {
      void this.supabase
        .from('attendance_hubs')
        .upsert({
          id: hub.id,
          institution_id: hub.institutionId,
          campus_id: hub.campusId,
          token_id: hub.tokenId,
          hub_name: hub.hubName,
          device_serial: hub.deviceSerial,
          location_name: hub.locationName,
          checkpoint_type: hub.checkpointType,
          firmware_version: hub.firmwareVersion || null,
          status: hub.status,
          registered_at: hub.registeredAt,
          last_sync_at: hub.lastSyncAt || null,
          last_scan_at: hub.lastScanAt || null,
          total_scans_processed: hub.totalScansProcessed,
        })
        .then(({ error }) => {
          if (error) {
            console.error('Supabase attendance_hubs upsert error:', error.message);
          }
        });
    }
    return hub;
  }

  getAttendanceByInst(institutionId: string): AttendanceRecord[] {
    return this.store.attendance.filter((a) => (a.institutionId || 'orasoft') === institutionId);
  }

  getCoursesByInst(institutionId: string): Course[] {
    return this.store.courses.filter((c) => (c.institutionId || 'orasoft') === institutionId);
  }

  getSubjectsByInst(institutionId: string): Subject[] {
    return this.store.subjects.filter((s) => (s.institutionId || 'orasoft') === institutionId);
  }

  getTimetableByInst(institutionId: string): TimetableEntry[] {
    return this.store.timetable.filter((t) => (t.institutionId || 'orasoft') === institutionId);
  }

  getEventsByInst(institutionId: string): InstituteEvent[] {
    return this.store.events.filter((e) => (e.institutionId || 'orasoft') === institutionId);
  }

  // ==================== PLATFORM ADMIN GOVERNANCE ====================

  appendPlatformAudit(actor: string, action: string, target: string): PlatformAuditEntry {
    const entry: PlatformAuditEntry = {
      id: `audit-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      actor,
      action,
      target,
      timestamp: new Date().toISOString(),
    };
    this.store.platformAuditLogs = [entry, ...this.store.platformAuditLogs].slice(0, 500);
    this.persistChanges();
    if (this.supabaseReady && this.supabase) {
      void this.supabase
        .from('platform_audit_logs')
        .upsert(entry)
        .then(({ error }) => {
          if (error) {
            console.error('Supabase platform_audit_logs upsert error:', error.message);
          }
        });
    }
    return entry;
  }

  getPlatformOverview() {
    return {
      institutions: this.store.institutions,
      requests: this.store.institutionRequests.map(sanitizeInstitutionRequest),
      inquiries: this.store.salesInquiries,
      users: this.store.users.map(sanitizeUser),
      attendance: this.store.attendance,
      quizHistory: this.store.quizHistory,
      auditLogs: this.store.platformAuditLogs,
      attendanceHubs: this.store.attendanceHubs,
    };
  }

  approveInstitutionRequest(
    reqId: string,
    actor: string
  ): { institution: Institution; request: InstitutionRequest } | null {
    const req = this.store.institutionRequests.find((r) => r.id === reqId);
    if (!req || req.status !== 'pending') return null;

    const slug = `${req.shortCode.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()
      .toString()
      .slice(-4)}`;
    const campusLabels = ['Main Flagship', 'North Annex', 'Technology Wing', 'City Campus'];
    const campuses = Array.from({ length: Math.min(Math.max(req.campusCount, 1), 6) }, (_, i) => ({
      id: `${slug}-campus-${i + 1}`,
      name: `Campus ${String.fromCharCode(65 + i)} · ${campusLabels[i] || `Branch ${i + 1}`}`,
      city: req.city,
    }));

    const newInst: Institution = {
      id: slug,
      name: req.institutionName,
      shortCode: req.shortCode,
      type: req.type,
      city: req.city,
      officialDomain: req.officialDomain,
      status: 'active',
      campuses,
    };

    const universityAdmin: StoredUser = {
      id: `admin-${Date.now()}`,
      institutionId: slug,
      campusId: campuses[0].id,
      name: req.adminName,
      email: req.adminEmail,
      rollNo: req.proposedUsername,
      passwordHash: req.proposedPasswordHash || hashPassword('Admin@2026'),
      role: 'admin',
      profileComplete: true,
      status: 'active',
    };

    const starterCourse: Course = {
      id: `${req.shortCode}-GEN`,
      institutionId: slug,
      title: `${req.shortCode} Core Academic Track`,
      code: `${req.shortCode}-101`,
    };

    const instSettings: InstituteSettings = {
      ...DEFAULT_INSTITUTE_SETTINGS,
      institutionId: slug,
    };

    req.status = 'approved';
    req.reviewedAt = new Date().toISOString();

    this.store.institutions = [...this.store.institutions, newInst];
    this.store.courses = [...this.store.courses, starterCourse];
    this.store.users = [...this.store.users, universityAdmin];
    this.invalidateUsersIndex();
    this.store.settingsByInst[slug] = instSettings;

    this.appendPlatformAudit(
      actor,
      'Verified & Provisioned Institution Tenant',
      `${req.institutionName} (${slug})`
    );
    this.persistChanges();

    if (this.supabaseReady) {
      void this.syncInstitutionsToSupabase([newInst]);
      void this.syncCoursesToSupabase([starterCourse]);
      void this.syncUsersToSupabase([universityAdmin]);
      void this.syncSettingsToSupabase({ [slug]: instSettings });
      void this.syncRequestsToSupabase([req]);
    }

    return {
      institution: newInst,
      request: sanitizeInstitutionRequest(req),
    };
  }

  rejectInstitutionRequest(reqId: string, reason: string, actor: string): InstitutionRequest | null {
    const req = this.store.institutionRequests.find((r) => r.id === reqId);
    if (!req) return null;
    req.status = 'rejected';
    req.rejectionReason = reason;
    req.reviewedAt = new Date().toISOString();
    this.appendPlatformAudit(
      actor,
      'Rejected Institution Request',
      `${req.institutionName} (${reason})`
    );
    this.persistChanges();
    if (this.supabaseReady) {
      void this.syncRequestsToSupabase([req]);
    }
    return sanitizeInstitutionRequest(req);
  }

  toggleInstitutionStatus(instId: string, actor: string): Institution | null {
    const inst = this.store.institutions.find((i) => i.id === instId);
    if (!inst) return null;
    const nextStatus = inst.status === 'suspended' ? 'active' : 'suspended';
    inst.status = nextStatus;
    this.appendPlatformAudit(
      actor,
      nextStatus === 'suspended' ? 'Suspended Tenant' : 'Reactivated Tenant',
      `${inst.name} (${instId})`
    );
    this.persistChanges();
    if (this.supabaseReady) {
      void this.syncInstitutionsToSupabase([inst]);
    }
    return inst;
  }

  updateInstitutionSubscription(
    instId: string,
    subscription: InstitutionSubscription,
    actor: string
  ): Institution | null {
    const inst = this.store.institutions.find((i) => i.id === instId);
    if (!inst) return null;
    inst.subscription = subscription;
    this.appendPlatformAudit(
      actor,
      `Updated Subscription (${subscription.plan} · ${subscription.status})`,
      `${inst.name} (${instId})`
    );
    this.persistChanges();
    if (this.supabaseReady) {
      void this.syncInstitutionsToSupabase([inst]);
    }
    return inst;
  }

  updateInquiryStatus(
    inquiryId: string,
    status: SalesInquiry['status'],
    actor: string
  ): SalesInquiry | null {
    const inq = this.store.salesInquiries.find((q) => q.id === inquiryId);
    if (!inq) return null;
    inq.status = status;
    this.appendPlatformAudit(actor, `Updated Inquiry Status -> ${status}`, inquiryId);
    this.persistChanges();
    if (this.supabaseReady) {
      void this.syncInquiriesToSupabase([inq]);
    }
    return inq;
  }

  // ==================== PLATFORM ADMIN STATE PERSISTENCE BRIDGE ====================

  async loadPlatformAdminState<T>(fallbackFilePath: string): Promise<T | null> {
    this.platformStateLastError = null;
    let supabaseRowMissing = false;

    if (this.supabaseReady && this.supabase) {
      try {
        const { data, error } = await this.supabase
          .from('platform_admin_state')
          .select('data')
          .eq('id', 'primary')
          .maybeSingle();
        if (error) {
          this.platformStateLastError = error.message;
          console.error(
            'Supabase loadPlatformAdminState error:',
            error.message,
            error.code ? `(code ${error.code})` : ''
          );
        } else if (data?.data) {
          return data.data as T;
        } else {
          supabaseRowMissing = true;
        }
      } catch (err: any) {
        this.platformStateLastError = err?.message || 'Unknown Supabase read error';
        console.error('Supabase loadPlatformAdminState exception:', this.platformStateLastError);
      }
    }

    if (fs.existsSync(fallbackFilePath)) {
      try {
        const localState = JSON.parse(fs.readFileSync(fallbackFilePath, 'utf8')) as T;
        if (this.supabaseReady && this.supabase && supabaseRowMissing && localState) {
          try {
            await this.savePlatformAdminState(localState, fallbackFilePath);
            console.log(
              'EduOS Repository: Migrated local platform_admin.json into Supabase platform_admin_state.'
            );
          } catch (migErr: any) {
            console.error(
              'EduOS Repository: Failed to migrate local platform_admin.json to Supabase:',
              migErr?.message || migErr
            );
          }
        }
        return localState;
      } catch (err: any) {
        console.error('Failed to parse local platform_admin.json:', err?.message || err);
        return null;
      }
    }

    return null;
  }

  async savePlatformAdminState(
    state: unknown,
    fallbackFilePath: string,
    options: { verifyReadBack?: boolean } = {}
  ): Promise<void> {
    if (this.supabaseReady && this.supabase) {
      const updatedAt = new Date().toISOString();
      const { error } = await this.supabase.from('platform_admin_state').upsert(
        {
          id: 'primary',
          data: state,
          updated_at: updatedAt,
        },
        { onConflict: 'id' }
      );
      if (error) {
        this.platformStateLastError = error.message;
        console.error(
          'Supabase savePlatformAdminState FAILED:',
          error.message,
          error.code ? `(code ${error.code})` : ''
        );
        throw new Error(`Failed to persist Platform Admin state to Supabase: ${error.message}`);
      }
      if (options.verifyReadBack) {
        const { data: readBack, error: readErr } = await this.supabase
          .from('platform_admin_state')
          .select('id, updated_at')
          .eq('id', 'primary')
          .maybeSingle();
        if (readErr || !readBack) {
          const msg = readErr?.message || 'Primary row missing on read-back verification';
          this.platformStateLastError = msg;
          throw new Error(`Supabase Platform Admin read-back verification failed: ${msg}`);
        }
      }
      this.platformStateLastError = null;
    }

    try {
      const tmp = `${fallbackFilePath}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(state, null, 2), {
        encoding: 'utf8',
        mode: 0o600,
      });
      fs.renameSync(tmp, fallbackFilePath);
    } catch (err: any) {
      console.error('Failed to write local platform_admin.json:', err);
      if (!this.supabaseReady) {
        throw new Error(`Failed to persist local Platform Admin state: ${err?.message || err}`);
      }
    }
  }

  async backupPlatformAdminState(
    state: unknown,
    fallbackFilePath: string,
    fallbackKeyPath: string,
    reason: string
  ): Promise<{ backedUpAt: string; supabaseBackedUp: boolean; localBackedUp: boolean }> {
    const backedUpAt = new Date().toISOString();
    const stamp = backedUpAt.replace(/[:.]/g, '-');
    let supabaseBackedUp = false;
    let localBackedUp = false;

    if (this.supabaseReady && this.supabase) {
      const { data: currentPrimary } = await this.supabase
        .from('platform_admin_state')
        .select('data')
        .eq('id', 'primary')
        .maybeSingle();

      const snapshotState = currentPrimary?.data || state;
      const { error: backupErr } = await this.supabase.from('platform_admin_state').upsert(
        {
          id: 'primary_backup_latest',
          data: {
            backedUpAt,
            reason,
            snapshot: snapshotState,
          },
          updated_at: backedUpAt,
        },
        { onConflict: 'id' }
      );
      if (backupErr) {
        this.platformStateLastError = backupErr.message;
        throw new Error(`Failed to back up Platform Admin state in Supabase: ${backupErr.message}`);
      }

      const { data: currentKeyRow } = await this.supabase
        .from('platform_admin_state')
        .select('data')
        .eq('id', 'totp_key')
        .maybeSingle();
      if (currentKeyRow?.data) {
        await this.supabase.from('platform_admin_state').upsert(
          {
            id: 'totp_key_backup_latest',
            data: {
              backedUpAt,
              reason,
              snapshot: currentKeyRow.data,
            },
            updated_at: backedUpAt,
          },
          { onConflict: 'id' }
        );
      }
      supabaseBackedUp = true;
    }

    try {
      const dir = path.dirname(fallbackFilePath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      const stateBak = `${fallbackFilePath}.reset-${stamp}.bak`;
      fs.writeFileSync(
        stateBak,
        JSON.stringify({ backedUpAt, reason, snapshot: state }, null, 2),
        { encoding: 'utf8', mode: 0o600 }
      );
      if (fs.existsSync(fallbackKeyPath)) {
        const keyBak = `${fallbackKeyPath}.reset-${stamp}.bak`;
        fs.copyFileSync(fallbackKeyPath, keyBak);
        fs.chmodSync(keyBak, 0o600);
      }
      localBackedUp = true;
    } catch (err: any) {
      console.error('Failed to write local reset backup files:', err?.message || err);
      if (!this.supabaseReady) {
        throw new Error(`Failed to create local security state backup: ${err?.message || err}`);
      }
    }

    return { backedUpAt, supabaseBackedUp, localBackedUp };
  }

  async replacePlatformTotpKeyOnReset(
    nextKeyHex: string | null,
    fallbackKeyPath: string
  ): Promise<void> {
    if (nextKeyHex === null) {
      if (this.supabaseReady && this.supabase) {
        const { error } = await this.supabase
          .from('platform_admin_state')
          .delete()
          .eq('id', 'totp_key');
        if (error) {
          this.platformStateLastError = error.message;
          throw new Error(`Failed to clear stale TOTP key in Supabase: ${error.message}`);
        }
      }
      try {
        if (fs.existsSync(fallbackKeyPath)) {
          fs.unlinkSync(fallbackKeyPath);
        }
      } catch (err: any) {
        console.error('Failed to remove stale local .platform_totp.key:', err?.message || err);
      }
      return;
    }

    await this.savePlatformTotpKey(nextKeyHex, fallbackKeyPath, { overwrite: true });
    if (this.supabaseReady && this.supabase) {
      const { data: verifyRow, error: verifyErr } = await this.supabase
        .from('platform_admin_state')
        .select('data')
        .eq('id', 'totp_key')
        .maybeSingle();
      const persistedHex = (verifyRow?.data as any)?.keyHex;
      if (verifyErr || !persistedHex || persistedHex.toLowerCase() !== nextKeyHex.trim().toLowerCase()) {
        throw new Error('Failed to verify persisted TOTP encryption key in Supabase.');
      }
    }
  }

  backupLocalPlatformFiles(storePath: string, keyPath: string): void {
    for (const filePath of [storePath, keyPath]) {
      try {
        if (fs.existsSync(filePath)) {
          const bakPath = `${filePath}.bak`;
          if (!fs.existsSync(bakPath)) {
            fs.copyFileSync(filePath, bakPath);
            fs.chmodSync(bakPath, 0o600);
          }
        }
      } catch (err: any) {
        console.error(`Failed to back up ${path.basename(filePath)}:`, err?.message || err);
      }
    }
  }

  readLocalPlatformTotpKey(fallbackKeyPath: string): string | null {
    for (const candidatePath of [fallbackKeyPath, `${fallbackKeyPath}.bak`]) {
      if (fs.existsSync(candidatePath)) {
        try {
          const hex = fs.readFileSync(candidatePath, 'utf8').trim();
          if (/^[0-9a-f]{64}$/i.test(hex)) {
            return hex;
          }
        } catch (err: any) {
          console.error('Failed to read local .platform_totp.key:', err?.message || err);
        }
      }
    }
    return null;
  }

  async loadPlatformTotpKey(fallbackKeyPath: string): Promise<string | null> {
    let supabaseKeyMissing = false;

    if (this.supabaseReady && this.supabase) {
      try {
        const { data, error } = await this.supabase
          .from('platform_admin_state')
          .select('data')
          .eq('id', 'totp_key')
          .maybeSingle();
        if (error) {
          this.platformStateLastError = error.message;
          console.error('Supabase loadPlatformTotpKey error:', error.message);
        } else if (
          data?.data &&
          typeof (data.data as any).keyHex === 'string' &&
          /^[0-9a-f]{64}$/i.test((data.data as any).keyHex.trim())
        ) {
          const hex = (data.data as any).keyHex.trim();
          try {
            if (!fs.existsSync(fallbackKeyPath)) {
              fs.writeFileSync(fallbackKeyPath, hex, { encoding: 'utf8', mode: 0o600 });
            }
          } catch {
            // Non-fatal local cache sync
          }
          return hex;
        } else {
          supabaseKeyMissing = true;
        }
      } catch (err: any) {
        console.error('Supabase loadPlatformTotpKey exception:', err?.message || err);
      }
    }

    const localHex = this.readLocalPlatformTotpKey(fallbackKeyPath);
    if (localHex) {
      if (this.supabaseReady && this.supabase && supabaseKeyMissing) {
        try {
          await this.savePlatformTotpKey(localHex, fallbackKeyPath);
          console.log(
            'EduOS Repository: Migrated local TOTP encryption key into Supabase platform_admin_state.'
          );
        } catch (migErr: any) {
          console.error(
            'EduOS Repository: Failed to migrate TOTP encryption key to Supabase:',
            migErr?.message || migErr
          );
        }
      }
      return localHex;
    }

    return null;
  }

  async savePlatformTotpKey(
    keyHex: string,
    fallbackKeyPath: string,
    options: { overwrite?: boolean } = {}
  ): Promise<void> {
    const cleanHex = keyHex.trim();
    if (!/^[0-9a-f]{64}$/i.test(cleanHex)) {
      throw new Error('Invalid TOTP encryption key format.');
    }

    if (this.supabaseReady && this.supabase) {
      if (!options.overwrite) {
        const { data: existingRow, error: checkErr } = await this.supabase
          .from('platform_admin_state')
          .select('data')
          .eq('id', 'totp_key')
          .maybeSingle();
        if (checkErr) {
          this.platformStateLastError = checkErr.message;
          throw new Error(`Failed to verify existing TOTP key state: ${checkErr.message}`);
        }
        const existingHex = (existingRow?.data as any)?.keyHex;
        if (
          typeof existingHex === 'string' &&
          /^[0-9a-f]{64}$/i.test(existingHex.trim()) &&
          existingHex.trim().toLowerCase() !== cleanHex.toLowerCase()
        ) {
          throw new Error('Refusing to overwrite an existing TOTP encryption key in Supabase.');
        }
      }

      const { error } = await this.supabase.from('platform_admin_state').upsert(
        {
          id: 'totp_key',
          data: { keyHex: cleanHex, updatedAt: new Date().toISOString() },
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      );
      if (error) {
        this.platformStateLastError = error.message;
        console.error('Supabase savePlatformTotpKey FAILED:', error.message);
        throw new Error(`Failed to persist TOTP encryption key to Supabase: ${error.message}`);
      }
      this.platformStateLastError = null;
    }

    try {
      if (!options.overwrite && fs.existsSync(fallbackKeyPath)) {
        const diskHex = fs.readFileSync(fallbackKeyPath, 'utf8').trim();
        if (/^[0-9a-f]{64}$/i.test(diskHex) && diskHex.toLowerCase() !== cleanHex.toLowerCase()) {
          throw new Error('Refusing to overwrite an existing local .platform_totp.key file.');
        }
      }
      fs.writeFileSync(fallbackKeyPath, cleanHex, { encoding: 'utf8', mode: 0o600 });
    } catch (err: any) {
      console.error('Failed to write local .platform_totp.key:', err?.message || err);
      if (!this.supabaseReady) {
        throw new Error(`Failed to persist local TOTP encryption key: ${err?.message || err}`);
      }
    }
  }

  async checkPlatformAdminStateTable(): Promise<{
    supabaseActive: boolean;
    supabaseProjectHost: string | null;
    tableReadable: boolean;
    hasPrimaryRow: boolean;
    hasTotpKeyRow: boolean;
    hasBackupRow: boolean;
    rowCount: number;
    lastError: string | null;
  }> {
    if (!this.supabaseReady || !this.supabase) {
      return {
        supabaseActive: false,
        supabaseProjectHost: this.supabaseProjectHost,
        tableReadable: false,
        hasPrimaryRow: false,
        hasTotpKeyRow: false,
        hasBackupRow: false,
        rowCount: 0,
        lastError: this.platformStateLastError,
      };
    }

    try {
      const { data, error } = await this.supabase
        .from('platform_admin_state')
        .select('id, updated_at');
      if (error) {
        this.platformStateLastError = error.message;
        return {
          supabaseActive: true,
          supabaseProjectHost: this.supabaseProjectHost,
          tableReadable: false,
          hasPrimaryRow: false,
          hasTotpKeyRow: false,
          hasBackupRow: false,
          rowCount: 0,
          lastError: error.message,
        };
      }
      const rows = data || [];
      return {
        supabaseActive: true,
        supabaseProjectHost: this.supabaseProjectHost,
        tableReadable: true,
        hasPrimaryRow: rows.some((r: any) => r.id === 'primary'),
        hasTotpKeyRow: rows.some((r: any) => r.id === 'totp_key'),
        hasBackupRow: rows.some((r: any) => r.id === 'primary_backup_latest'),
        rowCount: rows.length,
        lastError: null,
      };
    } catch (err: any) {
      const msg = err?.message || 'Failed to query platform_admin_state';
      this.platformStateLastError = msg;
      return {
        supabaseActive: true,
        supabaseProjectHost: this.supabaseProjectHost,
        tableReadable: false,
        hasPrimaryRow: false,
        hasTotpKeyRow: false,
        hasBackupRow: false,
        rowCount: 0,
        lastError: msg,
      };
    }
  }

  async verifyPlatformAdminStateRoundTrip(): Promise<{
    writable: boolean;
    readable: boolean;
    error: string | null;
  }> {
    if (!this.supabaseReady || !this.supabase) {
      return { writable: false, readable: false, error: 'Supabase not active' };
    }
    const probeId = '__probe_roundtrip__';
    const probeStamp = new Date().toISOString();
    try {
      const { error: upsertErr } = await this.supabase.from('platform_admin_state').upsert(
        {
          id: probeId,
          data: { probe: true, checkedAt: probeStamp },
          updated_at: probeStamp,
        },
        { onConflict: 'id' }
      );
      if (upsertErr) {
        this.platformStateLastError = upsertErr.message;
        return { writable: false, readable: false, error: upsertErr.message };
      }

      const { data: readBack, error: readErr } = await this.supabase
        .from('platform_admin_state')
        .select('id, data')
        .eq('id', probeId)
        .maybeSingle();

      await this.supabase.from('platform_admin_state').delete().eq('id', probeId);

      if (readErr || !readBack || (readBack.data as any)?.checkedAt !== probeStamp) {
        const msg = readErr?.message || 'Read-back mismatch on platform_admin_state';
        this.platformStateLastError = msg;
        return { writable: true, readable: false, error: msg };
      }

      return { writable: true, readable: true, error: null };
    } catch (err: any) {
      const msg = err?.message || 'Round-trip probe exception';
      this.platformStateLastError = msg;
      return { writable: false, readable: false, error: msg };
    }
  }
}

export const eduosRepository = new EduOSRepository();
