import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  User,
  AttendanceRecord,
  Certificate,
  Payroll,
  FeeRecord,
  Assignment,
  Submission,
  LiveClass,
  Lecture,
  InstituteEvent,
  SystemMessage,
  AuthLog,
  Course,
  Subject,
  TimetableEntry,
  LeaveRequest,
  AutomatedNotification,
  InstituteSettings,
  Institution,
  InstitutionRequest,
  SalesInquiry,
  PlatformAuditEntry,
  KnowledgeDocument,
  QuizHistoryRecord,
  AttendanceAlertType,
  UniversityChatChannel,
  UniversityChatMessage,
  AcademicTask,
  ClassroomAnnouncement,
  ClassroomMaterialItem,
  ClassroomGradeEntry,
  GoogleWorkspaceTenantConfig,
  WorkspaceSyncLog,
  Campus,
  Faculty,
  Department,
} from './types';
import {
  DEFAULT_INSTITUTIONS,
  DEFAULT_INSTITUTION_REQUESTS,
  DEFAULT_SALES_INQUIRIES,
  DEFAULT_TENANT_COURSES,
  DEFAULT_TENANT_SUBJECTS,
  DEFAULT_TENANT_TIMETABLE,
  DEFAULT_DEMO_USERS,
  DEFAULT_DEMO_PARENTS,
  buildDemoAttendanceSeeds,
  buildEduOSSeeds,
} from './constants/institutions';
import { RegistrationForm } from './components/RegistrationForm';
import { AttendanceMarker, AttendanceCapturePayload } from './components/AttendanceMarker';
import { GroupAttendanceScanner } from './components/GroupAttendanceScanner';
import { detectFaceAndGetToken, enrollInFaceSet } from './services/facePlusService';
import { extractFaceDescriptor } from './services/localFaceService';
import { fetchKnowledgeDocuments } from './services/geminiService';
import { initWorkspaceAuth } from './services/googleWorkspaceAuth';
import {
  DEFAULT_WHATSAPP_TEMPLATES,
  dispatchMultiChannelAlert,
  renderAlertTemplate,
} from './services/notificationService';
import { analyzeStudentDay, getActiveHolidayForDate } from './utils/attendanceIntelligence';
import { EduOSWorkspaceProps } from './components/workspace/eduosTypes';
import { HomePage, PortalSelectionPage } from './components/portals/HomePage';
import {
  StudentGateway,
  TeacherGateway,
  StaffGateway,
  AdminGateway,
  SuperAdminGateway,
  ParentGateway,
} from './components/portals/PortalGateways';
import {
  RequestInstitutionAccessPage,
  CommercialInquiryPage,
} from './components/portals/InstitutionOnboardingFlows';
import { StudentLayout } from './components/layouts/StudentLayout';
import { TeacherLayout } from './components/layouts/TeacherLayout';
import { StaffLayout } from './components/layouts/StaffLayout';
import { AdminLayout } from './components/layouts/AdminLayout';
import { SuperAdminLayout } from './components/layouts/SuperAdminLayout';
import { ParentLayout, ParentRoutePath } from './components/layouts/ParentLayout';

type ActivePortalTool =
  | null
  | 'attendance'
  | 'gate_scanner'
  | 'gate_exit_scanner'
  | 'group_scan'
  | 'register';

const DEMO_SEED_FLAG = 'orasoft_demo_intelligence_v1';
const EDUOS_SEED_FLAG = 'orasoft_eduos_seeds_v1';
const PARENT_SEED_FLAG = 'orasoft_parent_seeds_v1';

const PARENT_PROTECTED_ROUTES: ParentRoutePath[] = [
  '/parent/dashboard',
  '/parent/attendance',
  '/parent/academic-progress',
  '/parent/notifications',
  '/parent/profile',
];

const DEFAULT_WORKSPACE_CONFIG: GoogleWorkspaceTenantConfig = {
  sheetsSyncFrequency: 'manual',
  sheetsTemplate: 'attendance_full',
  sheetsAutoSyncEnabled: false,
  calendarId: 'primary',
  defaultTaskListId: '@default',
  syncLogs: [],
};

const DEFAULT_SETTINGS: InstituteSettings = {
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
    templates: DEFAULT_WHATSAPP_TEMPLATES,
  },
  googleWorkspace: DEFAULT_WORKSPACE_CONFIG,
};

const normalizePath = (rawPath: string): string => {
  const cleaned = rawPath.split('?')[0].split('#')[0].replace(/\/+$/, '');
  return cleaned || '/';
};

const load = <T,>(key: string, def: T): T => {
  try {
    const saved = localStorage.getItem(key);
    return saved ? (JSON.parse(saved) as T) : def;
  } catch {
    return def;
  }
};

const mergeSeedById = <T extends { id: string }>(existing: T[], seeds: T[]): T[] => {
  const map = new Map<string, T>();
  existing.forEach((item) => map.set(item.id, item));
  seeds.forEach((seed) => {
    if (!map.has(seed.id)) {
      map.set(seed.id, seed);
    }
  });
  return Array.from(map.values());
};

const belongsToInst = <T extends { institutionId?: string }>(item: T, instId: string): boolean =>
  (item.institutionId || 'orasoft') === instId;

const scopeByInst = <T extends { institutionId?: string }>(items: T[], instId: string): T[] =>
  items.filter((item) => belongsToInst(item, instId));

const mergeScoped = <T extends { institutionId?: string }>(
  allItems: T[],
  instId: string,
  nextScopedItems: T[]
): T[] => [
  ...allItems.filter((item) => !belongsToInst(item, instId)),
  ...nextScopedItems.map((item) => ({ ...item, institutionId: instId })),
];

const App: React.FC = () => {
  const [currentPath, setCurrentPath] = useState<string>(() =>
    normalizePath(window.location.pathname || '/')
  );
  const [currentUser, setCurrentUser] = useState<User | null>(() =>
    load<User | null>('orasoft_active_session', null)
  );
  const [activeTool, setActiveTool] = useState<ActivePortalTool>(null);
  const [isSimulatingCampus, setIsSimulatingCampus] = useState(false);
  const [attendanceSuccessName, setAttendanceSuccessName] = useState<string | null>(null);
  const [isRegistering, setIsRegistering] = useState(false);

  // --- MULTI-TENANT ORGANIZATIONS & PERSISTED PLATFORM STATE ---
  const [institutions, setInstitutions] = useState<Institution[]>(() =>
    mergeSeedById(load<Institution[]>('orasoft_institutions', []), DEFAULT_INSTITUTIONS)
  );
  const [institutionRequests, setInstitutionRequests] = useState<InstitutionRequest[]>(() =>
    mergeSeedById(
      load<InstitutionRequest[]>('orasoft_institution_requests', []),
      DEFAULT_INSTITUTION_REQUESTS
    )
  );
  const [salesInquiries, setSalesInquiries] = useState<SalesInquiry[]>(() =>
    mergeSeedById(load<SalesInquiry[]>('orasoft_sales_inquiries', []), DEFAULT_SALES_INQUIRIES)
  );
  const [platformAuditLogs, setPlatformAuditLogs] = useState<PlatformAuditEntry[]>(() =>
    load<PlatformAuditEntry[]>('orasoft_platform_audit', [])
  );
  const [users, setUsers] = useState<User[]>(() => {
    let existing = load<User[]>('orasoft_users', []);
    if (!localStorage.getItem(DEMO_SEED_FLAG)) {
      existing = mergeSeedById(existing, DEFAULT_DEMO_USERS);
    }
    if (!localStorage.getItem(PARENT_SEED_FLAG)) {
      existing = mergeSeedById(existing, DEFAULT_DEMO_PARENTS);
    }
    return existing;
  });
  const [courses, setCourses] = useState<Course[]>(() =>
    mergeSeedById(load<Course[]>('orasoft_courses', []), DEFAULT_TENANT_COURSES)
  );
  const [subjects, setSubjects] = useState<Subject[]>(() =>
    mergeSeedById(load<Subject[]>('orasoft_subjects', []), DEFAULT_TENANT_SUBJECTS)
  );
  const [timetable, setTimetable] = useState<TimetableEntry[]>(() =>
    mergeSeedById(load<TimetableEntry[]>('orasoft_timetable', []), DEFAULT_TENANT_TIMETABLE)
  );
  const [attendance, setAttendance] = useState<AttendanceRecord[]>(() => {
    const existing = load<AttendanceRecord[]>('orasoft_attendance', []);
    if (!localStorage.getItem(DEMO_SEED_FLAG)) {
      return mergeSeedById(existing, buildDemoAttendanceSeeds().attendance);
    }
    return existing;
  });
  const [certificates, setCertificates] = useState<Certificate[]>(() =>
    load('orasoft_certificates', [])
  );
  const [payrolls, setPayrolls] = useState<Payroll[]>(() => load('orasoft_payrolls', []));
  const [fees, setFees] = useState<FeeRecord[]>(() => load('orasoft_fees', []));
  const [assignments, setAssignments] = useState<Assignment[]>(() =>
    load('orasoft_assignments', [])
  );
  const [submissions, setSubmissions] = useState<Submission[]>(() =>
    load('orasoft_submissions', [])
  );
  const [eduosSeeds] = useState(() =>
    !localStorage.getItem(EDUOS_SEED_FLAG) ? buildEduOSSeeds() : null
  );
  const [liveClasses, setLiveClasses] = useState<LiveClass[]>(() => {
    const existing = load<LiveClass[]>('orasoft_liveclasses', []);
    return eduosSeeds ? mergeSeedById(existing, eduosSeeds.liveClasses) : existing;
  });
  const [lectures, setLectures] = useState<Lecture[]>(() => load('orasoft_lectures', []));
  const [events, setEvents] = useState<InstituteEvent[]>(() => {
    const existing = load<InstituteEvent[]>('orasoft_events', [
      {
        id: '1',
        institutionId: 'orasoft',
        title: 'Institute Orientation',
        date: '2025-09-01',
        description: 'Welcome to EduOS — AI-Powered Education OS.',
        type: 'workshop',
      },
    ]);
    return eduosSeeds ? mergeSeedById(existing, eduosSeeds.events) : existing;
  });
  const [messages, setMessages] = useState<SystemMessage[]>(() => load('orasoft_messages', []));
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>(() =>
    load('orasoft_leaveRequests', load('orasoft_leaves', []))
  );
  const [notifications, setNotifications] = useState<AutomatedNotification[]>(() => {
    const existing = load<AutomatedNotification[]>('orasoft_notifications', []);
    if (!localStorage.getItem(DEMO_SEED_FLAG)) {
      return mergeSeedById(existing, buildDemoAttendanceSeeds().notifications);
    }
    return existing;
  });
  const [authLogs, setAuthLogs] = useState<AuthLog[]>(() => load('orasoft_auth_logs', []));
  const [knowledgeDocs, setKnowledgeDocs] = useState<KnowledgeDocument[]>([]);
  const [quizHistory, setQuizHistory] = useState<QuizHistoryRecord[]>(() =>
    load('orasoft_quiz_history', [])
  );
  const [chatChannels, setChatChannels] = useState<UniversityChatChannel[]>(() => {
    const existing = load<UniversityChatChannel[]>('orasoft_chat_channels', []);
    return eduosSeeds ? mergeSeedById(existing, eduosSeeds.channels) : existing;
  });
  const [chatMessages, setChatMessages] = useState<UniversityChatMessage[]>(() => {
    const existing = load<UniversityChatMessage[]>('orasoft_chat_messages', []);
    return eduosSeeds ? mergeSeedById(existing, eduosSeeds.chatMessages) : existing;
  });
  const [academicTasks, setAcademicTasks] = useState<AcademicTask[]>(() => {
    const existing = load<AcademicTask[]>('orasoft_academic_tasks', []);
    return eduosSeeds ? mergeSeedById(existing, eduosSeeds.tasks) : existing;
  });
  const [classroomAnnouncements, setClassroomAnnouncements] = useState<ClassroomAnnouncement[]>(
    () => {
      const existing = load<ClassroomAnnouncement[]>('orasoft_classroom_announcements', []);
      return eduosSeeds ? mergeSeedById(existing, eduosSeeds.classroomAnnouncements) : existing;
    }
  );
  const [classroomMaterials, setClassroomMaterials] = useState<ClassroomMaterialItem[]>(() => {
    const existing = load<ClassroomMaterialItem[]>('orasoft_classroom_materials', []);
    return eduosSeeds ? mergeSeedById(existing, eduosSeeds.classroomMaterials) : existing;
  });
  const [classroomGrades, setClassroomGrades] = useState<ClassroomGradeEntry[]>(() => {
    const existing = load<ClassroomGradeEntry[]>('orasoft_classroom_grades', []);
    return eduosSeeds ? mergeSeedById(existing, eduosSeeds.classroomGrades) : existing;
  });
  const [workspaceAuthRevision, setWorkspaceAuthRevision] = useState(0);
  const [settingsByInst, setSettingsByInst] = useState<Record<string, InstituteSettings>>(() => {
    const savedMap = load<Record<string, InstituteSettings> | null>(
      'orasoft_settings_by_inst',
      null
    );
    if (savedMap) return savedMap;
    const legacySettings = load<InstituteSettings>('orasoft_settings', DEFAULT_SETTINGS);
    return { orasoft: legacySettings };
  });

  // --- ACTIVE TENANT RESOLUTION ---
  const activeInstId = currentUser?.institutionId || 'orasoft';
  const activeInstitution = useMemo(
    () => institutions.find((inst) => inst.id === activeInstId) || institutions[0],
    [institutions, activeInstId]
  );
  const activeSettings = useMemo(
    () => ({ ...(settingsByInst[activeInstId] || DEFAULT_SETTINGS), institutionId: activeInstId }),
    [settingsByInst, activeInstId]
  );

  // Strictly tenant-isolated views for the signed-in portal
  const tenantUsers = useMemo(() => scopeByInst(users, activeInstId), [users, activeInstId]);
  const tenantCourses = useMemo(() => scopeByInst(courses, activeInstId), [courses, activeInstId]);
  const tenantSubjects = useMemo(
    () => scopeByInst(subjects, activeInstId),
    [subjects, activeInstId]
  );
  const tenantTimetable = useMemo(
    () => scopeByInst(timetable, activeInstId),
    [timetable, activeInstId]
  );
  const tenantAttendance = useMemo(
    () => scopeByInst(attendance, activeInstId),
    [attendance, activeInstId]
  );
  const tenantCertificates = useMemo(
    () => scopeByInst(certificates, activeInstId),
    [certificates, activeInstId]
  );
  const tenantPayrolls = useMemo(
    () => scopeByInst(payrolls, activeInstId),
    [payrolls, activeInstId]
  );
  const tenantFees = useMemo(() => scopeByInst(fees, activeInstId), [fees, activeInstId]);
  const tenantAssignments = useMemo(
    () => scopeByInst(assignments, activeInstId),
    [assignments, activeInstId]
  );
  const tenantSubmissions = useMemo(
    () => scopeByInst(submissions, activeInstId),
    [submissions, activeInstId]
  );
  const tenantLiveClasses = useMemo(
    () => scopeByInst(liveClasses, activeInstId),
    [liveClasses, activeInstId]
  );
  const tenantLectures = useMemo(
    () => scopeByInst(lectures, activeInstId),
    [lectures, activeInstId]
  );
  const tenantEvents = useMemo(() => scopeByInst(events, activeInstId), [events, activeInstId]);
  const tenantMessages = useMemo(
    () => scopeByInst(messages, activeInstId),
    [messages, activeInstId]
  );
  const tenantLeaveRequests = useMemo(
    () => scopeByInst(leaveRequests, activeInstId),
    [leaveRequests, activeInstId]
  );
  const tenantNotifications = useMemo(
    () => scopeByInst(notifications, activeInstId),
    [notifications, activeInstId]
  );
  const tenantAuthLogs = useMemo(
    () => scopeByInst(authLogs, activeInstId),
    [authLogs, activeInstId]
  );
  const tenantKnowledgeDocs = useMemo(
    () => scopeByInst(knowledgeDocs, activeInstId),
    [knowledgeDocs, activeInstId]
  );
  const tenantQuizHistory = useMemo(
    () => scopeByInst(quizHistory, activeInstId),
    [quizHistory, activeInstId]
  );
  const tenantChatChannels = useMemo(
    () => scopeByInst(chatChannels, activeInstId),
    [chatChannels, activeInstId]
  );
  const tenantChatMessages = useMemo(
    () => scopeByInst(chatMessages, activeInstId),
    [chatMessages, activeInstId]
  );
  const tenantAcademicTasks = useMemo(
    () => scopeByInst(academicTasks, activeInstId),
    [academicTasks, activeInstId]
  );
  const tenantClassroomAnnouncements = useMemo(
    () => scopeByInst(classroomAnnouncements, activeInstId),
    [classroomAnnouncements, activeInstId]
  );
  const tenantClassroomMaterials = useMemo(
    () => scopeByInst(classroomMaterials, activeInstId),
    [classroomMaterials, activeInstId]
  );
  const tenantClassroomGrades = useMemo(
    () => scopeByInst(classroomGrades, activeInstId),
    [classroomGrades, activeInstId]
  );
  const activeHolidayForToday = useMemo(
    () => getActiveHolidayForDate(tenantEvents, new Date().toISOString().split('T')[0]),
    [tenantEvents]
  );
  const activeWorkspaceConfig: GoogleWorkspaceTenantConfig = useMemo(
    () => ({
      ...DEFAULT_WORKSPACE_CONFIG,
      ...(activeSettings.googleWorkspace || {}),
      syncLogs: activeSettings.googleWorkspace?.syncLogs || [],
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeSettings.googleWorkspace, workspaceAuthRevision]
  );

  // --- ROUTING HELPERS ---
  const navigate = useCallback((path: string) => {
    const normalized = normalizePath(path);
    if (normalizePath(window.location.pathname) !== normalized) {
      window.history.pushState({}, '', normalized);
    }
    setActiveTool(null);
    setCurrentPath(normalized);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setActiveTool(null);
      setCurrentPath(normalizePath(window.location.pathname || '/'));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Persist active portal session across reloads
  useEffect(() => {
    if (currentUser) {
      localStorage.setItem('orasoft_active_session', JSON.stringify(currentUser));
    } else {
      localStorage.removeItem('orasoft_active_session');
    }
  }, [currentUser]);

  // Guard protected dashboard URLs if user is unauthenticated or holds wrong role
  useEffect(() => {
    if (currentPath === '/student/dashboard' && currentUser?.role !== 'student') {
      window.history.replaceState({}, '', '/student');
      setCurrentPath('/student');
    } else if (currentPath === '/teacher/dashboard' && currentUser?.role !== 'teacher') {
      window.history.replaceState({}, '', '/teacher');
      setCurrentPath('/teacher');
    } else if (currentPath === '/staff/dashboard' && currentUser?.role !== 'staff') {
      window.history.replaceState({}, '', '/staff');
      setCurrentPath('/staff');
    } else if (currentPath === '/admin/dashboard' && currentUser?.role !== 'admin') {
      window.history.replaceState({}, '', '/admin');
      setCurrentPath('/admin');
    } else if (currentPath === '/super-admin/dashboard' && currentUser?.role !== 'super_admin') {
      window.history.replaceState({}, '', '/super-admin');
      setCurrentPath('/super-admin');
    } else if (currentPath.startsWith('/parent/')) {
      if (currentUser?.role !== 'parent') {
        window.history.replaceState({}, '', '/parent');
        setCurrentPath('/parent');
      } else if (!PARENT_PROTECTED_ROUTES.includes(currentPath as ParentRoutePath)) {
        window.history.replaceState({}, '', '/parent/dashboard');
        setCurrentPath('/parent/dashboard');
      }
    }
  }, [currentPath, currentUser]);

  useEffect(() => {
    if (!localStorage.getItem(DEMO_SEED_FLAG)) {
      localStorage.setItem(DEMO_SEED_FLAG, '1');
    }
    if (!localStorage.getItem(EDUOS_SEED_FLAG)) {
      localStorage.setItem(EDUOS_SEED_FLAG, '1');
    }
    if (!localStorage.getItem(PARENT_SEED_FLAG)) {
      localStorage.setItem(PARENT_SEED_FLAG, '1');
    }
  }, []);

  useEffect(() => {
    const unsubscribe = initWorkspaceAuth(
      activeInstId,
      () => setWorkspaceAuthRevision((r) => r + 1),
      () => setWorkspaceAuthRevision((r) => r + 1)
    );
    return () => unsubscribe();
  }, [activeInstId]);

  // Health Diagnostics (run once)
  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((health) => {
        console.log('--- 🛠️ ORASOFT SYSTEM DIAGNOSTICS ---');
        console.log(
          'Server-Side Gemini AI:',
          health.geminiConfigured ? '✅ READY' : '❌ MISSING (Check .env file)'
        );
        console.log('Face++ API Key:', process.env.FACEPLUSPLUS_API_KEY ? '✅ LOADED' : '❌ MISSING');
        console.log(
          'Face++ API Secret:',
          process.env.FACEPLUSPLUS_API_SECRET ? '✅ LOADED' : '❌ MISSING'
        );
        console.log('-------------------------------------');
      })
      .catch(() => {});
  }, []);

  // Load Knowledge Base Documents scoped to active institution
  useEffect(() => {
    let cancelled = false;
    fetchKnowledgeDocuments(undefined, activeInstId)
      .then((docs) => {
        if (!cancelled) {
          setKnowledgeDocs(docs);
        }
      })
      .catch((err) => console.warn('Could not load knowledge base documents:', err));
    return () => {
      cancelled = true;
    };
  }, [activeInstId]);

  // Sync Data to LocalStorage
  useEffect(() => {
    const data = {
      orasoft_institutions: institutions,
      orasoft_institution_requests: institutionRequests,
      orasoft_sales_inquiries: salesInquiries,
      orasoft_platform_audit: platformAuditLogs,
      orasoft_users: users,
      orasoft_courses: courses,
      orasoft_subjects: subjects,
      orasoft_timetable: timetable,
      orasoft_attendance: attendance,
      orasoft_certificates: certificates,
      orasoft_payrolls: payrolls,
      orasoft_fees: fees,
      orasoft_assignments: assignments,
      orasoft_submissions: submissions,
      orasoft_liveclasses: liveClasses,
      orasoft_lectures: lectures,
      orasoft_events: events,
      orasoft_messages: messages,
      orasoft_leaveRequests: leaveRequests,
      orasoft_notifications: notifications,
      orasoft_auth_logs: authLogs,
      orasoft_settings_by_inst: settingsByInst,
      orasoft_settings: settingsByInst.orasoft || DEFAULT_SETTINGS,
      orasoft_quiz_history: quizHistory,
      orasoft_chat_channels: chatChannels,
      orasoft_chat_messages: chatMessages,
      orasoft_academic_tasks: academicTasks,
      orasoft_classroom_announcements: classroomAnnouncements,
      orasoft_classroom_materials: classroomMaterials,
      orasoft_classroom_grades: classroomGrades,
    };
    Object.entries(data).forEach(([key, val]) => localStorage.setItem(key, JSON.stringify(val)));
  }, [
    institutions,
    institutionRequests,
    salesInquiries,
    platformAuditLogs,
    users,
    courses,
    subjects,
    timetable,
    attendance,
    certificates,
    payrolls,
    fees,
    assignments,
    submissions,
    liveClasses,
    lectures,
    events,
    messages,
    leaveRequests,
    notifications,
    authLogs,
    settingsByInst,
    quizHistory,
    chatChannels,
    chatMessages,
    academicTasks,
    classroomAnnouncements,
    classroomMaterials,
    classroomGrades,
  ]);

  const handleDispatchAlertForInst = useCallback(
    async (
      inst: Institution | undefined,
      instSettings: InstituteSettings,
      student: User,
      alertType: AttendanceAlertType,
      customMessage?: string
    ) => {
      const msg =
        customMessage ||
        renderAlertTemplate(
          instSettings.whatsappConfig?.templates?.attendance_report ||
            DEFAULT_WHATSAPP_TEMPLATES.attendance_report,
          {
            institution: inst?.shortCode || 'CAMPUS',
            student: student.name,
            rollNo: student.rollNo || student.id,
            time: new Date().toLocaleTimeString(),
            status: 'Active Alert',
            arrival: 'Logged',
            attendedCount: 0,
            lastSeen: 'Campus',
            subject: 'Scheduled Lecture',
            classroom: 'Academic Block',
            gate: 'Main Entrance Gate',
          }
        );

      const created = await dispatchMultiChannelAlert({
        institution: inst,
        settings: instSettings,
        student,
        alertType,
        message: msg,
      });
      if (created.length > 0) {
        setNotifications((prev) => [...prev, ...created]);
      }
    },
    []
  );

  // Automated Campus Absence & Class Absence Check scoped per institution
  useEffect(() => {
    const dispatchedKeys = new Set<string>();

    const checkAbsences = async () => {
      const now = new Date();
      const today = now.toISOString().split('T')[0];
      const todayWeekday = now.toLocaleDateString('en-US', { weekday: 'long' });
      const currentMinutes = now.getHours() * 60 + now.getMinutes();
      const nextSettingsMap: Record<string, InstituteSettings> = {};
      let settingsChanged = false;

      for (const inst of institutions) {
        const instSettings = {
          ...DEFAULT_SETTINGS,
          ...(settingsByInst[inst.id] || {}),
          institutionId: inst.id,
        };
        const targetTimeStr = instSettings.expectedArrivalTime || instSettings.absenceCheckTime || '08:30';
        const [hour, minute] = targetTimeStr.split(':').map(Number);
        const checkTime = new Date();
        checkTime.setHours(hour || 8, minute || 30, 0, 0);

        const activeStudents = users.filter(
          (u) => belongsToInst(u, inst.id) && u.role === 'student' && u.status === 'active'
        );

        // 1. Campus Gate Absence Alert past Expected Arrival Time
        if (now > checkTime && instSettings.lastAbsenceCheckDate !== today) {
          for (const student of activeStudents) {
            const hasArrived = attendance.some(
              (a) =>
                belongsToInst(a, inst.id) &&
                a.userId === student.id &&
                (a.type === 'gate' || a.type === 'class') &&
                a.date === today
            );
            const alreadySentToday = notifications.some(
              (n) =>
                belongsToInst(n, inst.id) &&
                n.userId === student.id &&
                n.alertType === 'absence' &&
                n.timestamp.startsWith(today)
            );
            if (!hasArrived && !alreadySentToday) {
              const tpl =
                instSettings.whatsappConfig?.templates?.absence || DEFAULT_WHATSAPP_TEMPLATES.absence;
              const msg = renderAlertTemplate(tpl, {
                institution: inst.shortCode,
                student: student.name,
                rollNo: student.rollNo || student.id,
                time: targetTimeStr,
              });
              await handleDispatchAlertForInst(inst, instSettings, student, 'absence', msg);
            }
          }

          nextSettingsMap[inst.id] = {
            ...instSettings,
            lastAbsenceCheckDate: today,
          };
          settingsChanged = true;
        }

        // 2. Classroom Absence Alert: Student entered Campus Gate today, lecture started +15m ago, no class record
        const instTimetable = timetable.filter(
          (t) => belongsToInst(t, inst.id) && t.day === todayWeekday
        );
        for (const student of activeStudents) {
          const enteredGateToday = attendance.some(
            (a) =>
              belongsToInst(a, inst.id) &&
              a.userId === student.id &&
              a.type === 'gate' &&
              a.date === today
          );
          if (!enteredGateToday) continue;

          const studentSlots = instTimetable.filter(
            (t) => !student.course || t.courseId === student.course
          );
          for (const slot of studentSlots) {
            const [sHour, sMin] = slot.startTime.split(':').map(Number);
            const slotStartPlus15 = (sHour || 0) * 60 + (sMin || 0) + 15;
            if (currentMinutes < slotStartPlus15) continue;

            const attendedLecture = attendance.some(
              (a) =>
                belongsToInst(a, inst.id) &&
                a.userId === student.id &&
                a.type === 'class' &&
                a.date === today &&
                a.subjectId === slot.subjectId
            );
            if (attendedLecture) continue;

            const subject = subjects.find((s) => s.id === slot.subjectId);
            const subTitle = subject?.title || slot.subjectId;
            const dedupeKey = `${inst.id}:${today}:${student.id}:${slot.subjectId}`;
            const alreadyAlerted =
              dispatchedKeys.has(dedupeKey) ||
              notifications.some(
                (n) =>
                  belongsToInst(n, inst.id) &&
                  n.userId === student.id &&
                  n.alertType === 'class_absence' &&
                  n.timestamp.startsWith(today) &&
                  n.message.includes(subTitle)
              );

            if (!alreadyAlerted) {
              dispatchedKeys.add(dedupeKey);
              const tpl =
                instSettings.whatsappConfig?.templates?.class_absence ||
                DEFAULT_WHATSAPP_TEMPLATES.class_absence;
              const msg = renderAlertTemplate(tpl, {
                institution: inst.shortCode,
                student: student.name,
                rollNo: student.rollNo || student.id,
                subject: subTitle,
                classroom: slot.classroom || 'Academic Room',
                time: slot.startTime,
              });
              await handleDispatchAlertForInst(inst, instSettings, student, 'class_absence', msg);
            }
          }
        }
      }

      if (settingsChanged) {
        setSettingsByInst((prev) => ({ ...prev, ...nextSettingsMap }));
      }
    };

    const timer = setInterval(checkAbsences, 60000);
    checkAbsences();
    return () => clearInterval(timer);
  }, [
    institutions,
    users,
    attendance,
    timetable,
    subjects,
    notifications,
    settingsByInst,
    handleDispatchAlertForInst,
  ]);

  // Automated Fee Notifications, Certificate Approval Requests & Semester Updates (Tenant-Scoped)
  useEffect(() => {
    const runAutomatedChecks = () => {
      const now = new Date();
      const today = now.toISOString().split('T')[0];
      const currentMonth = today.substring(0, 7);

      const newNotifications: AutomatedNotification[] = [];
      const newMessages: SystemMessage[] = [];
      let updatedUsers = [...users];
      let usersChanged = false;
      const nextSettingsMap: Record<string, InstituteSettings> = {};
      let settingsChanged = false;

      institutions.forEach((inst) => {
        const currentSettings = settingsByInst[inst.id] || DEFAULT_SETTINGS;
        let updatedInstSettings = { ...currentSettings, institutionId: inst.id };
        let instSettingsDirty = false;

        if (currentSettings.lastFeeNotificationMonth !== currentMonth) {
          const students = updatedUsers.filter(
            (u) => belongsToInst(u, inst.id) && u.role === 'student' && u.status === 'active'
          );
          students.forEach((student) => {
            newNotifications.push({
              id: `fee-notif-${inst.id}-${Date.now()}-${student.id}`,
              institutionId: inst.id,
              userId: student.id,
              recipientPhone: student.parentPhone || student.phone || 'N/A',
              message: `${inst.shortCode}: Monthly fee for ${now.toLocaleString('default', {
                month: 'long',
              })} is now due. Please clear all dues to ensure smooth academic progress.`,
              timestamp: now.toISOString(),
              status: 'sent',
            });
          });
          updatedInstSettings = {
            ...updatedInstSettings,
            lastFeeNotificationMonth: currentMonth,
          };
          instSettingsDirty = true;
        }

        if (currentSettings.lastCertCheckDate !== today) {
          const students = updatedUsers.filter(
            (u) =>
              belongsToInst(u, inst.id) &&
              u.role === 'student' &&
              u.status === 'active' &&
              u.courseEndDate &&
              !u.isCertRequested
          );
          students.forEach((student) => {
            const courseEnded = new Date(student.courseEndDate!) <= now;
            if (courseEnded) {
              const studentFees = fees.filter(
                (f) => belongsToInst(f, inst.id) && f.studentId === student.id
              );
              const allFeesCleared =
                studentFees.length > 0 && studentFees.every((f) => f.status === 'paid');

              if (allFeesCleared) {
                newMessages.push({
                  id: `cert-req-${inst.id}-${Date.now()}-${student.id}`,
                  institutionId: inst.id,
                  senderId: 'system',
                  receiverRole: 'admin',
                  content: `🎓 CERTIFICATE APPROVAL: Student ${student.name} (${student.rollNo}) has completed their program and cleared all fees. Shall I approve their certificate?`,
                  timestamp: now.toISOString(),
                  type: 'cert_approval',
                  metadata: { studentId: student.id, studentName: student.name },
                });

                const userIdx = updatedUsers.findIndex((u) => u.id === student.id);
                if (userIdx !== -1) {
                  updatedUsers[userIdx] = { ...updatedUsers[userIdx], isCertRequested: true };
                  usersChanged = true;
                }
              }
            }
          });
          updatedInstSettings = { ...updatedInstSettings, lastCertCheckDate: today };
          instSettingsDirty = true;
        }

        if (currentSettings.lastSemesterCheckDate !== today) {
          const students = updatedUsers.filter(
            (u) =>
              belongsToInst(u, inst.id) &&
              u.role === 'student' &&
              u.status === 'active' &&
              u.courseStartDate
          );
          students.forEach((student) => {
            const startDate = new Date(student.courseStartDate!);
            const diffTime = Math.abs(now.getTime() - startDate.getTime());
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
            const monthsPassed = diffDays / 30.44;
            const calculatedSemesterNum = Math.floor(monthsPassed / 6) + 1;
            const semesterSuffix = (n: number) => {
              if (n === 1) return '1st';
              if (n === 2) return '2nd';
              if (n === 3) return '3rd';
              return `${n}th`;
            };
            const newSemester = semesterSuffix(calculatedSemesterNum);

            if (student.semester !== newSemester) {
              const userIdx = updatedUsers.findIndex((u) => u.id === student.id);
              if (userIdx !== -1) {
                updatedUsers[userIdx] = { ...updatedUsers[userIdx], semester: newSemester };
                usersChanged = true;

                newNotifications.push({
                  id: `sem-update-${inst.id}-${Date.now()}-${student.id}`,
                  institutionId: inst.id,
                  userId: student.id,
                  recipientPhone: student.parentPhone || student.phone || 'N/A',
                  message: `${inst.shortCode}: Congratulations! Student ${student.name} has been promoted to ${newSemester} semester.`,
                  timestamp: now.toISOString(),
                  status: 'sent',
                });
              }
            }

            const daysIntoSemester = diffDays % 183;
            if (daysIntoSemester >= 178 && daysIntoSemester <= 182) {
              const studentFees = fees.filter(
                (f) =>
                  belongsToInst(f, inst.id) &&
                  f.studentId === student.id &&
                  f.status === 'pending'
              );
              if (studentFees.length > 0) {
                newNotifications.push({
                  id: `fee-warning-${inst.id}-${Date.now()}-${student.id}`,
                  institutionId: inst.id,
                  userId: student.id,
                  recipientPhone: student.parentPhone || student.phone || 'N/A',
                  message: `${inst.shortCode} URGENT: Student ${student.name} has pending fees. Please clear all dues within 5 days to avoid issues with semester promotion.`,
                  timestamp: now.toISOString(),
                  status: 'sent',
                });
              }
            }
          });
          updatedInstSettings = { ...updatedInstSettings, lastSemesterCheckDate: today };
          instSettingsDirty = true;
        }

        if (instSettingsDirty) {
          nextSettingsMap[inst.id] = updatedInstSettings;
          settingsChanged = true;
        }
      });

      if (newNotifications.length > 0) {
        setNotifications((prev) => [...prev, ...newNotifications]);
      }
      if (newMessages.length > 0) {
        setMessages((prev) => [...prev, ...newMessages]);
      }
      if (usersChanged) {
        setUsers(updatedUsers);
      }
      if (settingsChanged) {
        setSettingsByInst((prev) => ({ ...prev, ...nextSettingsMap }));
      }
    };

    const timer = setInterval(runAutomatedChecks, 3600000);
    runAutomatedChecks();
    return () => clearInterval(timer);
  }, [institutions, users, fees, settingsByInst]);

  // --- PORTAL AUTH & TENANT PROVISIONING ---
  const logAuthEvent = (user: User, action: 'login' | 'signup') => {
    const instId = user.institutionId || activeInstId;
    const entry: AuthLog = {
      id: Date.now().toString(),
      institutionId: instId,
      userId: user.id,
      userName: user.name,
      action,
      timestamp: new Date().toISOString(),
      ip: '127.0.0.1',
      role: user.role,
    };
    setAuthLogs((prev) => [entry, ...prev]);
  };

  const appendPlatformAudit = (actor: string, action: string, target: string) => {
    setPlatformAuditLogs((prev) => [
      {
        id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        actor,
        action,
        target,
        timestamp: new Date().toISOString(),
      },
      ...prev,
    ]);
  };

  const handleAuthenticateUser = (user: User, targetDashboard: string) => {
    const normalizedUser = { ...user, institutionId: user.institutionId || 'orasoft' };
    logAuthEvent(normalizedUser, 'login');
    setCurrentUser(normalizedUser);
    navigate(targetDashboard);
  };

  const handleSubmitInstitutionRequest = (req: InstitutionRequest) => {
    setInstitutionRequests((prev) => [req, ...prev]);
    appendPlatformAudit(
      req.adminEmail,
      'Submitted Institution Verification Request',
      `${req.institutionName} (${req.shortCode})`
    );
  };

  const handleApproveInstitutionRequest = (req: InstitutionRequest) => {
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

    const universityAdmin: User = {
      id: `admin-${Date.now()}`,
      institutionId: slug,
      campusId: campuses[0].id,
      name: req.adminName,
      email: req.adminEmail,
      rollNo: req.proposedUsername,
      password: req.proposedPassword,
      role: 'admin',
      profileComplete: true,
      status: 'active',
    };

    setInstitutions((prev) => [...prev, newInst]);
    setCourses((prev) => [
      ...prev,
      {
        id: `${req.shortCode}-GEN`,
        institutionId: slug,
        title: `${req.shortCode} Core Academic Track`,
        code: `${req.shortCode}-101`,
      },
    ]);
    setUsers((prev) => [...prev, universityAdmin]);
    setSettingsByInst((prev) => ({
      ...prev,
      [slug]: { ...DEFAULT_SETTINGS, institutionId: slug },
    }));
    setInstitutionRequests((prev) =>
      prev.map((item) =>
        item.id === req.id
          ? { ...item, status: 'approved', reviewedAt: new Date().toISOString() }
          : item
      )
    );
    appendPlatformAudit(
      currentUser?.name || 'Platform Super Admin',
      'Verified & Provisioned Institution Tenant',
      `${req.institutionName} (${slug})`
    );
  };

  const handleRejectInstitutionRequest = (reqId: string, reason: string) => {
    const targetReq = institutionRequests.find((r) => r.id === reqId);
    setInstitutionRequests((prev) =>
      prev.map((item) =>
        item.id === reqId
          ? {
              ...item,
              status: 'rejected',
              rejectionReason: reason,
              reviewedAt: new Date().toISOString(),
            }
          : item
      )
    );
    appendPlatformAudit(
      currentUser?.name || 'Platform Super Admin',
      'Rejected Institution Request',
      targetReq ? `${targetReq.institutionName} (${reason})` : reqId
    );
  };

  const handleToggleInstitutionStatus = (instId: string) => {
    const target = institutions.find((i) => i.id === instId);
    const nextStatus = target?.status === 'suspended' ? 'active' : 'suspended';
    setInstitutions((prev) =>
      prev.map((inst) => (inst.id === instId ? { ...inst, status: nextStatus } : inst))
    );
    appendPlatformAudit(
      currentUser?.name || 'Platform Super Admin',
      nextStatus === 'suspended' ? 'Suspended Tenant' : 'Reactivated Tenant',
      target ? `${target.name} (${instId})` : instId
    );
  };

  const handleSubmitInquiry = (inquiry: SalesInquiry) => {
    setSalesInquiries((prev) => [inquiry, ...prev]);
    appendPlatformAudit(
      inquiry.workEmail,
      inquiry.kind === 'demo' ? 'Submitted Demo Booking' : 'Submitted Sales Inquiry',
      inquiry.institutionName
    );
  };

  const handleUpdateInquiryStatus = (id: string, status: SalesInquiry['status']) => {
    setSalesInquiries((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status } : item))
    );
    appendPlatformAudit(
      currentUser?.name || 'Platform Super Admin',
      `Updated Inquiry Status -> ${status}`,
      id
    );
  };

  const handlePortalLogout = (gatewayPath: string) => {
    setCurrentUser(null);
    setActiveTool(null);
    navigate(gatewayPath);
  };

  // --- BIOMETRIC ACTIONS ---
  const handleRegistration = async (data: any) => {
    if (!currentUser) return;
    setIsRegistering(true);

    let faceToken = currentUser.faceToken || '';
    let faceDescriptor = currentUser.faceDescriptor || '';

    if (data.pic && data.pic !== currentUser.pic) {
      const token = await detectFaceAndGetToken(data.pic);
      if (token) {
        const success = await enrollInFaceSet(token);
        if (success) faceToken = token;
      }

      const descriptor = await extractFaceDescriptor(data.pic);
      if (descriptor) {
        faceDescriptor = JSON.stringify(Array.from(descriptor));
      }
    }

    const updatedMe: User = {
      ...currentUser,
      ...data,
      institutionId: activeInstId,
      faceToken,
      faceDescriptor,
      profileComplete: true,
    };

    setUsers((prev) => {
      const exists = prev.some((u) => u.id === currentUser.id);
      return exists
        ? prev.map((u) => (u.id === currentUser.id ? updatedMe : u))
        : [...prev, updatedMe];
    });
    setCurrentUser(updatedMe);
    setIsRegistering(false);
    setActiveTool(null);
  };

  const handleGroupAttendance = (records: AttendanceRecord[]) => {
    const taggedRecords = records.map((rec) => ({
      ...rec,
      institutionId: activeInstId,
      campusId: currentUser?.campusId,
    }));
    setAttendance((prev) => [...prev, ...taggedRecords]);
    setAttendanceSuccessName(`Group (${records.length} Students)`);
    setTimeout(() => setAttendanceSuccessName(null), 3000);
  };

  const handleCaptureAttendance = async (payload: AttendanceCapturePayload) => {
    if (!currentUser) return;
    const today = new Date().toISOString().split('T')[0];
    const now = new Date();
    const nowIso = now.toISOString();

    if (payload.mode === 'gate') {
      if (
        tenantAttendance.some(
          (a) => a.userId === currentUser.id && a.type === 'gate' && a.date === today
        )
      ) {
        alert('Campus Gate Entry already logged today.');
        setActiveTool(null);
        return;
      }
      setAttendance((prev) => [
        ...prev,
        {
          id: `g-${Date.now()}`,
          institutionId: activeInstId,
          campusId: currentUser.campusId,
          userId: currentUser.id,
          date: today,
          type: 'gate',
          entryTime: nowIso,
          gateName: payload.gateName || payload.locationName,
          locationName: payload.locationName,
          checkpointType: 'gate_entry',
          capturedImage: payload.capturedImage,
          verificationConfidence: payload.verificationConfidence,
          verificationMethod: 'facial_recognition',
          status: 'present',
        },
      ]);
      await handleDispatchAlertForInst(
        activeInstitution,
        activeSettings,
        currentUser,
        'gate_entry',
        `${activeInstitution?.shortCode || 'ORASOFT'}: ${currentUser.name} entered ${payload.locationName} at ${now.toLocaleTimeString()} (${payload.verificationConfidence}% confidence).`
      );
      setAttendanceSuccessName(`${currentUser.name} · ${payload.locationName}`);
      setTimeout(() => setAttendanceSuccessName(null), 4000);
      setActiveTool(null);
      return;
    }

    if (payload.mode === 'gate_exit') {
      const dayAnalysis = analyzeStudentDay(
        currentUser,
        today,
        tenantAttendance,
        tenantTimetable,
        tenantSubjects,
        tenantNotifications
      );
      const nowMins = now.getHours() * 60 + now.getMinutes();
      const lastEndMins =
        dayAnalysis.scheduledSubjects.length > 0
          ? Math.max(
              ...dayAnalysis.scheduledSubjects.map((s) => {
                const [h, m] = s.endTime.split(':').map(Number);
                return (h || 0) * 60 + (m || 0);
              })
            )
          : 0;
      const isEarlyExit =
        currentUser.role === 'student' &&
        dayAnalysis.scheduledSubjects.length > 0 &&
        (nowMins < lastEndMins || dayAnalysis.missedSubjects.length > 0);

      setAttendance((prev) => [
        ...prev,
        {
          id: `ge-${Date.now()}`,
          institutionId: activeInstId,
          campusId: currentUser.campusId,
          userId: currentUser.id,
          date: today,
          type: 'gate_exit',
          exitTime: nowIso,
          exitGate: payload.gateName || payload.locationName,
          exitVerification: 'Facial Recognition Exit Gate',
          locationName: `${payload.locationName} (Exit)`,
          checkpointType: 'gate_exit',
          capturedImage: payload.capturedImage,
          verificationConfidence: payload.verificationConfidence,
          verificationMethod: 'facial_recognition',
          status: isEarlyExit ? 'left-early' : 'present',
        },
      ]);

      if (isEarlyExit) {
        const tpl =
          activeSettings.whatsappConfig?.templates?.early_departure ||
          DEFAULT_WHATSAPP_TEMPLATES.early_departure;
        const msg = renderAlertTemplate(tpl, {
          institution: activeInstitution?.shortCode || 'CAMPUS',
          student: currentUser.name,
          rollNo: currentUser.rollNo || currentUser.id,
          gate: payload.gateName || payload.locationName,
          time: now.toLocaleTimeString(),
        });
        await handleDispatchAlertForInst(
          activeInstitution,
          activeSettings,
          currentUser,
          'early_departure',
          msg
        );
      } else {
        await handleDispatchAlertForInst(
          activeInstitution,
          activeSettings,
          currentUser,
          'gate_exit',
          `${activeInstitution?.shortCode || 'CAMPUS'}: ${currentUser.name} exited ${payload.locationName} at ${now.toLocaleTimeString()}.`
        );
      }

      setAttendanceSuccessName(`${currentUser.name} · Exited Campus`);
      setTimeout(() => setAttendanceSuccessName(null), 4000);
      setActiveTool(null);
      return;
    }

    // Level 2: Subject Classroom Attendance
    if (
      currentUser.role === 'student' &&
      !tenantAttendance.some(
        (a) => a.userId === currentUser.id && a.type === 'gate' && a.date === today
      )
    ) {
      alert('❌ ACCESS DENIED: Scan at Main Gate first.');
      return;
    }

    const activeClass = tenantAttendance.find(
      (a) =>
        a.userId === currentUser.id &&
        a.type === 'class' &&
        a.date === today &&
        a.status === 'in-class'
    );
    if (activeClass) {
      setAttendance((prev) =>
        prev.map((a) =>
          a.id === activeClass.id
            ? { ...a, checkOutTime: nowIso, durationMinutes: 60, status: 'present' }
            : a
        )
      );
      alert('Class Checked-Out. 📚');
    } else {
      setAttendance((prev) => [
        ...prev,
        {
          id: `c-${Date.now()}`,
          institutionId: activeInstId,
          campusId: currentUser.campusId,
          userId: currentUser.id,
          date: today,
          type: 'class',
          courseId: currentUser.course,
          subjectId: payload.subjectId,
          classroom: payload.locationName,
          locationName: payload.locationName,
          checkpointType: payload.checkpointType,
          checkInTime: nowIso,
          capturedImage: payload.capturedImage,
          verificationConfidence: payload.verificationConfidence,
          verificationMethod: 'facial_recognition',
          status: 'in-class',
        },
      ]);
      setAttendanceSuccessName(`${currentUser.name} · ${payload.locationName}`);
      setTimeout(() => setAttendanceSuccessName(null), 4000);
    }
    setActiveTool(null);
  };

  const handleStaffCheckpoint = async (record: AttendanceRecord) => {
    const taggedRecord: AttendanceRecord = {
      ...record,
      institutionId: activeInstId,
      campusId: currentUser?.campusId,
    };
    setAttendance((prev) => [...prev, taggedRecord]);

    const targetStudent = tenantUsers.find((u) => u.id === record.userId);
    if (targetStudent) {
      if (record.type === 'gate_exit' && record.status === 'left-early') {
        const tpl =
          activeSettings.whatsappConfig?.templates?.early_departure ||
          DEFAULT_WHATSAPP_TEMPLATES.early_departure;
        const msg = renderAlertTemplate(tpl, {
          institution: activeInstitution?.shortCode || 'CAMPUS',
          student: targetStudent.name,
          rollNo: targetStudent.rollNo || targetStudent.id,
          gate: record.exitGate || record.locationName || 'Campus Exit Gate',
          time: new Date().toLocaleTimeString(),
        });
        await handleDispatchAlertForInst(
          activeInstitution,
          activeSettings,
          targetStudent,
          'early_departure',
          msg
        );
      } else if (record.type === 'gate') {
        await handleDispatchAlertForInst(
          activeInstitution,
          activeSettings,
          targetStudent,
          'gate_entry',
          `${activeInstitution?.shortCode || 'CAMPUS'}: ${targetStudent.name} arrived at ${record.gateName || record.locationName} (${new Date().toLocaleTimeString()}).`
        );
      }
    }
    setAttendanceSuccessName(`${targetStudent?.name || 'Student'} · ${record.locationName || 'Checkpoint'}`);
    setTimeout(() => setAttendanceSuccessName(null), 2500);
  };

  const handleAttendanceSuccess = (subjectId: string) => {
    if (!currentUser) return;
    const today = new Date().toISOString().split('T')[0];
    const now = new Date();

    if (activeTool === 'gate_scanner') {
      if (
        tenantAttendance.some(
          (a) => a.userId === currentUser.id && a.type === 'gate' && a.date === today
        )
      ) {
        return alert('Already marked entry.');
      }
      setAttendance((prev) => [
        ...prev,
        {
          id: `g-${Date.now()}`,
          institutionId: activeInstId,
          campusId: currentUser.campusId,
          userId: currentUser.id,
          date: today,
          type: 'gate',
          entryTime: now.toISOString(),
          gateName: 'Main Entrance Gate',
          locationName: 'Main Entrance Gate',
          checkpointType: 'gate_entry',
          verificationConfidence: 97,
          verificationMethod: 'facial_recognition',
          status: 'present',
        },
      ]);
      setNotifications((prev) => [
        ...prev,
        {
          id: Date.now().toString(),
          institutionId: activeInstId,
          userId: currentUser.id,
          studentName: currentUser.name,
          recipientPhone: currentUser.parentPhone || currentUser.phone || 'N/A',
          channel: 'in_app',
          alertType: 'gate_entry',
          message: `${activeInstitution?.shortCode || 'ORASOFT'}: Your child ${currentUser.name} entered campus at ${now.toLocaleTimeString()}.`,
          timestamp: now.toISOString(),
          status: 'sent',
        },
      ]);
      setAttendanceSuccessName(currentUser.name);
      setTimeout(() => setAttendanceSuccessName(null), 4000);
      setActiveTool(null);
    } else {
      if (
        !tenantAttendance.some(
          (a) => a.userId === currentUser.id && a.type === 'gate' && a.date === today
        )
      ) {
        return alert('❌ ACCESS DENIED: Scan at Main Gate first.');
      }
      const activeClass = tenantAttendance.find(
        (a) =>
          a.userId === currentUser.id &&
          a.type === 'class' &&
          a.date === today &&
          a.status === 'in-class'
      );
      if (activeClass) {
        setAttendance((prev) =>
          prev.map((a) =>
            a.id === activeClass.id
              ? { ...a, checkOutTime: now.toISOString(), durationMinutes: 60, status: 'present' }
              : a
          )
        );
        alert('Class Checked-Out. 📚');
      } else {
        setAttendance((prev) => [
          ...prev,
          {
            id: `c-${Date.now()}`,
            institutionId: activeInstId,
            campusId: currentUser.campusId,
            userId: currentUser.id,
            date: today,
            type: 'class',
            subjectId,
            checkInTime: now.toISOString(),
            status: 'in-class',
          },
        ]);
        setAttendanceSuccessName(currentUser.name);
        setTimeout(() => setAttendanceSuccessName(null), 4000);
      }
      setActiveTool(null);
    }
  };

  // --- PORTAL BIOMETRIC OVERLAY (Strictly Scoped to Active Organization) ---
  const renderPortalToolOverlay = () => {
    if (!activeTool || !currentUser) return null;

    return (
      <div className="min-h-screen w-full bg-slate-100 px-4 py-10 flex flex-col items-center">
        <div className="w-full max-w-4xl">
          {activeTool === 'register' && (
            <div className="relative">
              {isRegistering && (
                <div className="fixed inset-0 z-[200] flex flex-col items-center justify-center bg-white/90 backdrop-blur-md">
                  <div className="w-20 h-20 border-8 border-orange-500 border-t-transparent rounded-full animate-spin mb-6" />
                  <h2 className="text-2xl font-black text-slate-900 tracking-tight uppercase">
                    Biometric Enrollment
                  </h2>
                  <p className="text-slate-500 font-bold text-xs uppercase tracking-widest mt-2">
                    Syncing Face with {activeInstitution?.shortCode || 'Campus'} Gallery...
                  </p>
                </div>
              )}
              <RegistrationForm
                role={currentUser.role}
                initialData={currentUser}
                onSubmit={handleRegistration}
                onCancel={() => setActiveTool(null)}
              />
            </div>
          )}

          {(activeTool === 'attendance' ||
            activeTool === 'gate_scanner' ||
            activeTool === 'gate_exit_scanner') && (
            <AttendanceMarker
              userName={currentUser.name}
              defaultMode={
                activeTool === 'gate_exit_scanner'
                  ? 'gate_exit'
                  : activeTool === 'gate_scanner'
                  ? 'gate'
                  : 'class'
              }
              isSimulated={isSimulatingCampus}
              onSuccess={handleAttendanceSuccess}
              onCaptureSuccess={handleCaptureAttendance}
              onCancel={() => setActiveTool(null)}
              subjects={tenantSubjects}
              userCourse={currentUser.course}
              userPhoto={currentUser.pic}
              userDescriptor={currentUser.faceDescriptor}
              activeHoliday={activeHolidayForToday}
            />
          )}

          {activeTool === 'group_scan' && (
            <GroupAttendanceScanner
              users={tenantUsers}
              subjects={tenantSubjects.filter(
                (s) => !currentUser.course || s.courseId === currentUser.course
              )}
              teacherId={currentUser.id}
              teacherName={currentUser.name}
              onAttendanceMarked={handleGroupAttendance}
              onCancel={() => setActiveTool(null)}
              activeHoliday={activeHolidayForToday}
            />
          )}
        </div>
      </div>
    );
  };

  // --- EDUOS GOOGLE WORKSPACE SHARED PROPS ---
  const updateWorkspaceConfig = useCallback(
    (patch: Partial<GoogleWorkspaceTenantConfig>) => {
      setSettingsByInst((prev) => {
        const current = prev[activeInstId] || DEFAULT_SETTINGS;
        const currentWs = { ...DEFAULT_WORKSPACE_CONFIG, ...(current.googleWorkspace || {}) };
        return {
          ...prev,
          [activeInstId]: {
            ...current,
            institutionId: activeInstId,
            googleWorkspace: { ...currentWs, ...patch },
          },
        };
      });
    },
    [activeInstId]
  );

  const eduosProps: EduOSWorkspaceProps = useMemo(
    () => ({
      workspaceConfig: activeWorkspaceConfig,
      activeHoliday: activeHolidayForToday,
      chatChannels: tenantChatChannels,
      chatMessages: tenantChatMessages,
      academicTasks: tenantAcademicTasks,
      classroomAnnouncements: tenantClassroomAnnouncements,
      classroomMaterials: tenantClassroomMaterials,
      classroomGrades: tenantClassroomGrades,
      onUpdateWorkspaceConfig: updateWorkspaceConfig,
      onAppendSyncLog: (log: Omit<WorkspaceSyncLog, 'id' | 'timestamp'>) => {
        const entry: WorkspaceSyncLog = {
          ...log,
          id: `wslog-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: new Date().toISOString(),
        };
        setSettingsByInst((prev) => {
          const current = prev[activeInstId] || DEFAULT_SETTINGS;
          const currentWs = { ...DEFAULT_WORKSPACE_CONFIG, ...(current.googleWorkspace || {}) };
          return {
            ...prev,
            [activeInstId]: {
              ...current,
              institutionId: activeInstId,
              googleWorkspace: {
                ...currentWs,
                lastSyncedAt: entry.status === 'synced' ? entry.timestamp : currentWs.lastSyncedAt,
                syncLogs: [entry, ...(currentWs.syncLogs || [])].slice(0, 40),
              },
            },
          };
        });
      },
      onWorkspaceConnected: (email: string) => {
        updateWorkspaceConfig({ connectedEmail: email });
        setWorkspaceAuthRevision((r) => r + 1);
      },
      onWorkspaceDisconnected: () => {
        updateWorkspaceConfig({ connectedEmail: undefined });
        setWorkspaceAuthRevision((r) => r + 1);
      },
      onNotifyHoliday: (ev: InstituteEvent) => {
        const noticeText = `📅 CALENDAR NOTICE (${ev.type.replace(/_/g, ' ').toUpperCase()}): ${ev.title} (${ev.date}${ev.endDate ? ` to ${ev.endDate}` : ''}). ${ev.blocksAttendance ? 'Campus attendance sessions are automatically paused.' : ev.description}`;
        setMessages((prev) => [
          ...prev,
          {
            id: `hol-msg-${Date.now()}`,
            institutionId: activeInstId,
            senderId: currentUser?.id || 'system',
            receiverRole: 'all',
            content: noticeText,
            timestamp: new Date().toISOString(),
            type: 'text',
          },
        ]);
        const nowIso = new Date().toISOString();
        const studentNotices: AutomatedNotification[] = tenantUsers
          .filter((u) => u.role === 'student' && u.status === 'active')
          .map((student) => ({
            id: `hol-notif-${Date.now()}-${student.id}`,
            institutionId: activeInstId,
            userId: student.id,
            studentName: student.name,
            recipientPhone: student.parentPhone || student.phone || 'N/A',
            recipientEmail: student.email,
            channel: 'in_app',
            alertType: 'general',
            message: `${activeInstitution?.shortCode || 'CAMPUS'}: ${noticeText}`,
            timestamp: nowIso,
            status: 'sent',
          }));
        if (studentNotices.length > 0) {
          setNotifications((prev) => [...prev, ...studentNotices]);
        }
      },
      onCreateChatChannel: (ch: UniversityChatChannel) => {
        setChatChannels((prev) => [...prev, { ...ch, institutionId: activeInstId }]);
      },
      onSendChatMessage: (msg: UniversityChatMessage) => {
        setChatMessages((prev) => [...prev, { ...msg, institutionId: activeInstId }]);
      },
      onLinkChannelGoogleSpace: (channelId: string, spaceName: string) => {
        setChatChannels((prev) =>
          prev.map((ch) =>
            ch.id === channelId && belongsToInst(ch, activeInstId)
              ? { ...ch, googleChatSpaceName: spaceName }
              : ch
          )
        );
      },
      onAddAcademicTask: (task: AcademicTask) => {
        setAcademicTasks((prev) => [{ ...task, institutionId: activeInstId }, ...prev]);
      },
      onToggleTaskStatus: (
        taskId: string,
        studentId: string,
        nextStatus: 'pending' | 'in_progress' | 'completed'
      ) => {
        setAcademicTasks((prev) =>
          prev.map((task) =>
            task.id === taskId && belongsToInst(task, activeInstId)
              ? {
                  ...task,
                  statusByStudent: {
                    ...(task.statusByStudent || {}),
                    [studentId]: nextStatus,
                  },
                }
              : task
          )
        );
      },
      onLinkTaskGoogle: (taskId: string, googleTaskId: string, googleTaskListId: string) => {
        setAcademicTasks((prev) =>
          prev.map((task) =>
            task.id === taskId && belongsToInst(task, activeInstId)
              ? { ...task, googleTaskId, googleTaskListId }
              : task
          )
        );
      },
      onLinkCourseClassroom: (
        courseId: string,
        gc: { id: string; name: string; link?: string }
      ) => {
        setCourses((prev) =>
          prev.map((c) =>
            c.id === courseId && belongsToInst(c, activeInstId)
              ? {
                  ...c,
                  googleClassroomId: gc.id,
                  googleClassroomName: gc.name,
                  googleClassroomLink: gc.link,
                }
              : c
          )
        );
      },
      onAddClassroomAnnouncement: (ann: ClassroomAnnouncement) => {
        setClassroomAnnouncements((prev) => [{ ...ann, institutionId: activeInstId }, ...prev]);
      },
      onAddClassroomMaterial: (mat: ClassroomMaterialItem) => {
        setClassroomMaterials((prev) => [{ ...mat, institutionId: activeInstId }, ...prev]);
      },
      onAddClassroomGrade: (grade: ClassroomGradeEntry) => {
        setClassroomGrades((prev) => [{ ...grade, institutionId: activeInstId }, ...prev]);
      },
      onImportClassroomTasks: (imported: AcademicTask[]) => {
        setAcademicTasks((prev) =>
          mergeSeedById(
            prev,
            imported.map((t) => ({ ...t, institutionId: activeInstId }))
          )
        );
      },
      onCreateMeetSession: (session: LiveClass) => {
        setLiveClasses((prev) => [
          { ...session, institutionId: activeInstId, campusId: currentUser?.campusId },
          ...prev,
        ]);
        setMessages((prev) => [
          ...prev,
          {
            id: `meet-msg-${Date.now()}`,
            institutionId: activeInstId,
            senderId: currentUser?.id || session.teacherId,
            receiverRole: 'student',
            content: `🎥 LIVE SESSION SCHEDULED (${session.course}): ${session.title}${session.scheduledDate ? ` on ${session.scheduledDate}` : ''}${session.meetLink ? ` · Join: ${session.meetLink}` : ''}`,
            timestamp: new Date().toISOString(),
            type: 'text',
          },
        ]);
      },
      onUpdateMeetSession: (sessionId: string, patch: Partial<LiveClass>) => {
        setLiveClasses((prev) =>
          prev.map((lc) =>
            lc.id === sessionId && belongsToInst(lc, activeInstId) ? { ...lc, ...patch } : lc
          )
        );
      },
      onAddCalendarEvent: (ev: InstituteEvent) => {
        setEvents((prev) => [{ ...ev, institutionId: activeInstId }, ...prev]);
      },
      onDeleteCalendarEvent: (eventId: string) => {
        setEvents((prev) =>
          prev.filter((ev) => !(ev.id === eventId && belongsToInst(ev, activeInstId)))
        );
      },
      onMarkEventSynced: (eventId: string, googleCalendarEventId: string) => {
        setEvents((prev) =>
          prev.map((ev) =>
            ev.id === eventId && belongsToInst(ev, activeInstId)
              ? { ...ev, googleCalendarEventId, syncedToGoogle: true }
              : ev
          )
        );
      },
      onImportGoogleEvents: (imported: InstituteEvent[]) => {
        setEvents((prev) =>
          mergeSeedById(
            prev,
            imported.map((ev) => ({ ...ev, institutionId: activeInstId }))
          )
        );
      },
      onBroadcastNotification: (content: string) => {
        setMessages((prev) => [
          ...prev,
          {
            id: `bcast-${Date.now()}`,
            institutionId: activeInstId,
            senderId: currentUser?.id || 'system',
            receiverRole: 'all',
            content,
            timestamp: new Date().toISOString(),
            type: 'text',
          },
        ]);
      },
      onJoinMeetAndMarkAttendance: (session: LiveClass) => {
        if (!currentUser || activeHolidayForToday) return;
        const today = new Date().toISOString().split('T')[0];
        const targetSubId = session.subjectId || session.id;
        const alreadyMarked = tenantAttendance.some(
          (a) =>
            a.userId === currentUser.id &&
            a.date === today &&
            a.type === 'class' &&
            a.subjectId === targetSubId
        );
        if (!alreadyMarked && session.attendanceSessionEnabled !== false) {
          setAttendance((prev) => [
            ...prev,
            {
              id: `meet-att-${Date.now()}`,
              institutionId: activeInstId,
              campusId: currentUser.campusId,
              userId: currentUser.id,
              date: today,
              type: 'class',
              courseId: session.course || currentUser.course,
              subjectId: targetSubId,
              teacherId: session.teacherId,
              teacherName: session.teacherName,
              classroom: `Google Meet · ${session.title}`,
              locationName: `Google Meet · ${session.title}`,
              checkpointType: 'classroom',
              checkInTime: new Date().toISOString(),
              verificationMethod: 'teacher_verification',
              verificationConfidence: 100,
              status: 'present',
            },
          ]);
          setAttendanceSuccessName(`${currentUser.name} · Online Class Attendance`);
          setTimeout(() => setAttendanceSuccessName(null), 3000);
        }
      },
      onAddCampus: (campus: Campus) => {
        setInstitutions((prev) =>
          prev.map((inst) =>
            inst.id === activeInstId
              ? { ...inst, campuses: [...inst.campuses, campus] }
              : inst
          )
        );
      },
      onAddFaculty: (faculty: Faculty) => {
        setInstitutions((prev) =>
          prev.map((inst) =>
            inst.id === activeInstId
              ? { ...inst, faculties: [...(inst.faculties || []), faculty] }
              : inst
          )
        );
      },
      onAddDepartment: (dept: Department) => {
        setInstitutions((prev) =>
          prev.map((inst) =>
            inst.id === activeInstId
              ? { ...inst, departments: [...(inst.departments || []), dept] }
              : inst
          )
        );
      },
      onUpdateCourseHierarchy: (courseId: string, patch: Partial<Course>) => {
        setCourses((prev) =>
          prev.map((c) =>
            c.id === courseId && belongsToInst(c, activeInstId) ? { ...c, ...patch } : c
          )
        );
      },
    }),
    [
      activeWorkspaceConfig,
      activeHolidayForToday,
      tenantChatChannels,
      tenantChatMessages,
      tenantAcademicTasks,
      tenantClassroomAnnouncements,
      tenantClassroomMaterials,
      tenantClassroomGrades,
      updateWorkspaceConfig,
      activeInstId,
      currentUser,
      tenantUsers,
      activeInstitution,
      tenantAttendance,
    ]
  );

  // --- URL ROUTE RESOLUTION ---
  const renderRoute = () => {
    if (currentPath === '/') {
      return <HomePage institutions={institutions} onNavigate={navigate} />;
    }

    if (currentPath === '/portals') {
      return <PortalSelectionPage onNavigate={navigate} />;
    }

    if (currentPath === '/request-access') {
      return (
        <RequestInstitutionAccessPage
          onNavigate={navigate}
          onSubmitRequest={handleSubmitInstitutionRequest}
        />
      );
    }

    if (currentPath === '/book-demo') {
      return (
        <CommercialInquiryPage
          kind="demo"
          onNavigate={navigate}
          onSubmitInquiry={handleSubmitInquiry}
        />
      );
    }

    if (currentPath === '/contact-sales') {
      return (
        <CommercialInquiryPage
          kind="sales"
          onNavigate={navigate}
          onSubmitInquiry={handleSubmitInquiry}
        />
      );
    }

    if (currentPath === '/super-admin') {
      return (
        <SuperAdminGateway
          users={users}
          onNavigate={navigate}
          onAuthenticateSuperAdmin={(superAdminUser) => {
            setCurrentUser(superAdminUser);
            navigate('/super-admin/dashboard');
          }}
        />
      );
    }

    if (currentPath === '/super-admin/dashboard') {
      if (currentUser?.role !== 'super_admin') {
        return (
          <SuperAdminGateway
            users={users}
            onNavigate={navigate}
            onAuthenticateSuperAdmin={(superAdminUser) => {
              setCurrentUser(superAdminUser);
              navigate('/super-admin/dashboard');
            }}
          />
        );
      }
      return (
        <SuperAdminLayout
          superAdmin={currentUser}
          institutions={institutions}
          requests={institutionRequests}
          inquiries={salesInquiries}
          users={users}
          auditLogs={platformAuditLogs}
          onApproveRequest={handleApproveInstitutionRequest}
          onRejectRequest={handleRejectInstitutionRequest}
          onToggleInstitutionStatus={handleToggleInstitutionStatus}
          onUpdateInquiryStatus={handleUpdateInquiryStatus}
          onLogout={() => handlePortalLogout('/super-admin')}
        />
      );
    }

    if (currentPath === '/student') {
      return (
        <StudentGateway
          institutions={institutions}
          users={users}
          onNavigate={navigate}
          onAuthenticateUser={handleAuthenticateUser}
        />
      );
    }

    if (currentPath === '/student/dashboard') {
      if (currentUser?.role !== 'student') {
        return (
          <StudentGateway
            institutions={institutions}
            users={users}
            onNavigate={navigate}
            onAuthenticateUser={handleAuthenticateUser}
          />
        );
      }
      if (activeTool) return renderPortalToolOverlay();
      return (
        <StudentLayout
          user={currentUser}
          institution={activeInstitution}
          courses={tenantCourses}
          subjects={tenantSubjects}
          timetable={tenantTimetable}
          attendance={tenantAttendance}
          onSelfCheckInCheckpoint={(rec) => {
            setAttendance((prev) => [
              ...prev,
              { ...rec, institutionId: activeInstId, campusId: currentUser.campusId },
            ]);
            setAttendanceSuccessName(`${currentUser.name} · ${rec.locationName || 'Classroom'}`);
            setTimeout(() => setAttendanceSuccessName(null), 2500);
          }}
          certificates={tenantCertificates}
          fees={tenantFees}
          assignments={tenantAssignments}
          submissions={tenantSubmissions}
          onAddSubmission={(s) =>
            setSubmissions((prev) => [...prev, { ...s, institutionId: activeInstId }])
          }
          liveClasses={tenantLiveClasses}
          lectures={tenantLectures}
          events={tenantEvents}
          messages={tenantMessages}
          automatedNotifications={tenantNotifications}
          leaveRequests={tenantLeaveRequests}
          onAddLeaveRequest={(lr) =>
            setLeaveRequests((prev) => [...prev, { ...lr, institutionId: activeInstId }])
          }
          settings={activeSettings}
          documents={tenantKnowledgeDocs}
          quizHistory={tenantQuizHistory}
          onSaveQuizResult={(rec) =>
            setQuizHistory((prev) => [{ ...rec, institutionId: activeInstId }, ...prev])
          }
          onOpenAttendance={() => setActiveTool('attendance')}
          onOpenRegister={() => setActiveTool('register')}
          onLogout={() => handlePortalLogout('/student')}
          eduos={eduosProps}
        />
      );
    }

    if (currentPath === '/teacher') {
      return (
        <TeacherGateway
          institutions={institutions}
          users={users}
          onNavigate={navigate}
          onAuthenticateUser={handleAuthenticateUser}
        />
      );
    }

    if (currentPath === '/teacher/dashboard') {
      if (currentUser?.role !== 'teacher') {
        return (
          <TeacherGateway
            institutions={institutions}
            users={users}
            onNavigate={navigate}
            onAuthenticateUser={handleAuthenticateUser}
          />
        );
      }
      if (activeTool) return renderPortalToolOverlay();
      return (
        <TeacherLayout
          user={currentUser}
          institution={activeInstitution}
          users={tenantUsers}
          courses={tenantCourses}
          subjects={tenantSubjects}
          timetable={tenantTimetable}
          attendance={tenantAttendance}
          onMarkStudentAttendance={(records) => {
            setAttendance((prev) => [
              ...prev,
              ...records.map((r) => ({
                ...r,
                institutionId: activeInstId,
                campusId: currentUser.campusId,
              })),
            ]);
            setAttendanceSuccessName(`${records.length} Student(s) Verified`);
            setTimeout(() => setAttendanceSuccessName(null), 2500);
          }}
          assignments={tenantAssignments}
          onAddAssignment={(a) =>
            setAssignments((prev) => [
              ...prev,
              { ...a, institutionId: activeInstId, campusId: currentUser.campusId },
            ])
          }
          submissions={tenantSubmissions}
          liveClasses={tenantLiveClasses}
          onAddLiveClass={(lc) =>
            setLiveClasses((prev) => [
              ...prev,
              { ...lc, institutionId: activeInstId, campusId: currentUser.campusId },
            ])
          }
          onUpdateLiveClass={(lc) =>
            setLiveClasses((prev) =>
              prev.map((item) =>
                item.id === lc.id ? { ...lc, institutionId: activeInstId } : item
              )
            )
          }
          lectures={tenantLectures}
          onAddLecture={(l) =>
            setLectures((prev) => [...prev, { ...l, institutionId: activeInstId }])
          }
          payrolls={tenantPayrolls}
          messages={tenantMessages}
          documents={tenantKnowledgeDocs}
          onDocumentsChange={(docs) =>
            setKnowledgeDocs((prev) => mergeScoped(prev, activeInstId, docs))
          }
          onOpenAttendance={() => setActiveTool('attendance')}
          onOpenGroupScan={() => setActiveTool('group_scan')}
          onOpenRegister={() => setActiveTool('register')}
          onLogout={() => handlePortalLogout('/teacher')}
          events={tenantEvents}
          eduos={eduosProps}
        />
      );
    }

    if (currentPath === '/staff') {
      return (
        <StaffGateway
          institutions={institutions}
          users={users}
          onNavigate={navigate}
          onAuthenticateUser={handleAuthenticateUser}
        />
      );
    }

    if (currentPath === '/staff/dashboard') {
      if (currentUser?.role !== 'staff') {
        return (
          <StaffGateway
            institutions={institutions}
            users={users}
            onNavigate={navigate}
            onAuthenticateUser={handleAuthenticateUser}
          />
        );
      }
      if (activeTool) return renderPortalToolOverlay();
      return (
        <StaffLayout
          user={currentUser}
          institution={activeInstitution}
          users={tenantUsers}
          courses={tenantCourses}
          subjects={tenantSubjects}
          attendance={tenantAttendance}
          onLogCheckpoint={handleStaffCheckpoint}
          certificates={tenantCertificates}
          fees={tenantFees}
          payrolls={tenantPayrolls}
          leaveRequests={tenantLeaveRequests}
          onUpdateLeaveRequests={(nextScoped) =>
            setLeaveRequests((prev) => mergeScoped(prev, activeInstId, nextScoped))
          }
          documents={tenantKnowledgeDocs}
          automatedNotifications={tenantNotifications}
          messages={tenantMessages}
          onOpenGateScanner={() => setActiveTool('gate_scanner')}
          onOpenExitScanner={() => setActiveTool('gate_exit_scanner')}
          onOpenAttendance={() => setActiveTool('attendance')}
          onOpenRegister={() => setActiveTool('register')}
          onLogout={() => handlePortalLogout('/staff')}
          events={tenantEvents}
          timetable={tenantTimetable}
          liveClasses={tenantLiveClasses}
          eduos={eduosProps}
        />
      );
    }

    if (currentPath === '/parent') {
      return (
        <ParentGateway
          institutions={institutions}
          users={users}
          currentUser={currentUser}
          onNavigate={navigate}
          onAuthenticateParent={(parentSession) =>
            handleAuthenticateUser(parentSession, '/parent/dashboard')
          }
        />
      );
    }

    if (currentPath.startsWith('/parent/')) {
      const linkedStudents =
        currentUser?.role === 'parent'
          ? tenantUsers.filter(
              (u) =>
                u.role === 'student' &&
                ((currentUser.linkedStudentIds &&
                  (currentUser.linkedStudentIds.includes(u.id) ||
                    (u.rollNo && currentUser.linkedStudentIds.includes(u.rollNo)))) ||
                  u.id === currentUser.rollNo)
            )
          : [];
      if (currentUser?.role !== 'parent' || linkedStudents.length === 0) {
        return (
          <ParentGateway
            institutions={institutions}
            users={users}
            currentUser={null}
            onNavigate={navigate}
            onAuthenticateParent={(parentSession) =>
              handleAuthenticateUser(parentSession, '/parent/dashboard')
            }
          />
        );
      }
      const activeParentRoute: ParentRoutePath = PARENT_PROTECTED_ROUTES.includes(
        currentPath as ParentRoutePath
      )
        ? (currentPath as ParentRoutePath)
        : '/parent/dashboard';
      return (
        <ParentLayout
          parentUser={currentUser}
          student={linkedStudents[0]}
          linkedStudents={linkedStudents}
          institution={activeInstitution}
          courses={tenantCourses}
          subjects={tenantSubjects}
          timetable={tenantTimetable}
          attendance={tenantAttendance}
          notifications={tenantNotifications}
          assignments={tenantAssignments}
          submissions={tenantSubmissions}
          certificates={tenantCertificates}
          fees={tenantFees}
          quizHistory={tenantQuizHistory}
          events={tenantEvents}
          academicTasks={tenantAcademicTasks}
          classroomAnnouncements={tenantClassroomAnnouncements}
          classroomGrades={tenantClassroomGrades}
          messages={tenantMessages}
          activeRoute={activeParentRoute}
          onNavigate={(nextRoute) => navigate(nextRoute)}
          onLogout={() => handlePortalLogout('/parent')}
        />
      );
    }

    if (currentPath === '/admin') {
      return (
        <AdminGateway
          institutions={institutions}
          users={users}
          onNavigate={navigate}
          onAuthenticateAdmin={(adminUser) => {
            logAuthEvent(adminUser, 'login');
            setCurrentUser(adminUser);
            navigate('/admin/dashboard');
          }}
        />
      );
    }

    if (currentPath === '/admin/dashboard') {
      if (currentUser?.role !== 'admin') {
        return (
          <AdminGateway
            institutions={institutions}
            users={users}
            onNavigate={navigate}
            onAuthenticateAdmin={(adminUser) => {
              logAuthEvent(adminUser, 'login');
              setCurrentUser(adminUser);
              navigate('/admin/dashboard');
            }}
          />
        );
      }
      return (
        <AdminLayout
          institution={activeInstitution}
          onUpdateInstitution={(updatedInst) =>
            setInstitutions((prev) =>
              prev.map((inst) => (inst.id === updatedInst.id ? updatedInst : inst))
            )
          }
          users={tenantUsers}
          attendance={tenantAttendance}
          onUpdateAttendance={(nextScoped) =>
            setAttendance((prev) => mergeScoped(prev, activeInstId, nextScoped))
          }
          certificates={tenantCertificates}
          payrolls={tenantPayrolls}
          fees={tenantFees}
          authLogs={tenantAuthLogs}
          onUpdateUsers={(nextScoped) =>
            setUsers((prev) => mergeScoped(prev, activeInstId, nextScoped))
          }
          onIssueCertificate={(c) =>
            setCertificates((prev) => [...prev, { ...c, institutionId: activeInstId }])
          }
          onUpdateCertificates={(nextScoped) =>
            setCertificates((prev) => mergeScoped(prev, activeInstId, nextScoped))
          }
          onGeneratePayroll={(p) =>
            setPayrolls((prev) => [...prev, { ...p, institutionId: activeInstId }])
          }
          onProcessFee={(f) => {
            const tagged = { ...f, institutionId: activeInstId };
            setFees((prev) =>
              prev.some((item) => item.id === tagged.id)
                ? prev.map((item) => (item.id === tagged.id ? tagged : item))
                : [...prev, tagged]
            );
          }}
          onLogout={() => handlePortalLogout('/admin')}
          assignments={tenantAssignments}
          onUpdateAssignments={(nextScoped) =>
            setAssignments((prev) => mergeScoped(prev, activeInstId, nextScoped))
          }
          liveClasses={tenantLiveClasses}
          onUpdateLiveClasses={(nextScoped) =>
            setLiveClasses((prev) => mergeScoped(prev, activeInstId, nextScoped))
          }
          events={tenantEvents}
          onUpdateEvents={(nextScoped) =>
            setEvents((prev) => mergeScoped(prev, activeInstId, nextScoped))
          }
          messages={tenantMessages}
          onAddMessage={(m) =>
            setMessages((prev) => [...prev, { ...m, institutionId: activeInstId }])
          }
          isCampusMode={isSimulatingCampus}
          onToggleCampus={() => setIsSimulatingCampus(!isSimulatingCampus)}
          courses={tenantCourses}
          onUpdateCourses={(nextScoped) =>
            setCourses((prev) => mergeScoped(prev, activeInstId, nextScoped))
          }
          subjects={tenantSubjects}
          onUpdateSubjects={(nextScoped) =>
            setSubjects((prev) => mergeScoped(prev, activeInstId, nextScoped))
          }
          timetable={tenantTimetable}
          onUpdateTimetable={(nextScoped) =>
            setTimetable((prev) => mergeScoped(prev, activeInstId, nextScoped))
          }
          leaveRequests={tenantLeaveRequests}
          onUpdateLeaveRequests={(nextScoped) =>
            setLeaveRequests((prev) => mergeScoped(prev, activeInstId, nextScoped))
          }
          automatedNotifications={tenantNotifications}
          onSendAutomatedNotification={(records) =>
            setNotifications((prev) => [
              ...prev,
              ...records.map((r) => ({ ...r, institutionId: activeInstId })),
            ])
          }
          onDispatchAlert={(student, alertType, customMessage) =>
            handleDispatchAlertForInst(
              activeInstitution,
              activeSettings,
              student,
              alertType,
              customMessage
            )
          }
          settings={activeSettings}
          onUpdateSettings={(nextSettings) =>
            setSettingsByInst((prev) => ({
              ...prev,
              [activeInstId]: { ...nextSettings, institutionId: activeInstId },
            }))
          }
          knowledgeDocuments={tenantKnowledgeDocs}
          adminUser={currentUser}
          eduos={eduosProps}
        />
      );
    }

    return <HomePage institutions={institutions} onNavigate={navigate} />;
  };

  return (
    <>
      {attendanceSuccessName && (
        <div className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-black/40 backdrop-blur-md">
          <div className="bg-white p-10 rounded-3xl shadow-2xl border-4 border-orange-500 text-center max-w-md">
            <div className="text-6xl mb-4">✅</div>
            <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
              {attendanceSuccessName} your Attendance is mark
            </h2>
            <p className="text-slate-500 mt-3 font-semibold uppercase tracking-widest text-xs">
              Bio-Metric Verification Confirmed
            </p>
          </div>
        </div>
      )}

      {renderRoute()}
    </>
  );
};

export default App;
