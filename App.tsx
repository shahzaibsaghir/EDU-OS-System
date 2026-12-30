import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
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
  InstitutionSubscription,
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
  AttendanceHubDevice,
} from './types';
import { DEFAULT_INSTITUTIONS } from './constants/institutions';
import { RegistrationForm } from './components/RegistrationForm';
import { AttendanceMarker, AttendanceCapturePayload } from './components/AttendanceMarker';
import { GroupAttendanceScanner } from './components/GroupAttendanceScanner';
import {
  detectFaceAndGetToken,
  enrollInFaceSet,
  fetchHealthDiagnostics,
} from './services/facePlusService';
import { extractFaceDescriptor } from './services/localFaceService';
import { fetchKnowledgeDocuments } from './services/geminiService';
import { initWorkspaceAuth } from './services/googleWorkspaceAuth';
import { apiFetch, setPlatformAdminAuthToken, setTenantAuthToken } from './services/apiClient';
import { EduOSLogo } from './components/EduOSLogo';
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
  ParentGateway,
} from './components/portals/PortalGateways';
import {
  PlatformAdminGateway,
  PlatformAdminAuthSession,
} from './components/portals/PlatformAdminGateway';
import {
  RequestInstitutionAccessPage,
  CommercialInquiryPage,
} from './components/portals/InstitutionOnboardingFlows';
import { StudentLayout } from './components/layouts/StudentLayout';
import { TeacherLayout } from './components/layouts/TeacherLayout';
import { StaffLayout } from './components/layouts/StaffLayout';
import { AdminLayout } from './components/layouts/AdminLayout';
import { PlatformAdminLayout } from './components/layouts/PlatformAdminLayout';
import { ParentLayout, ParentRoutePath } from './components/layouts/ParentLayout';

type ActivePortalTool =
  | null
  | 'attendance'
  | 'gate_scanner'
  | 'gate_exit_scanner'
  | 'group_scan'
  | 'register';

interface PlatformOverviewData {
  institutions: Institution[];
  requests: InstitutionRequest[];
  inquiries: SalesInquiry[];
  users: User[];
  attendance: AttendanceRecord[];
  quizHistory: QuizHistoryRecord[];
  auditLogs: PlatformAuditEntry[];
  attendanceHubs: AttendanceHubDevice[];
}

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
  const routerNavigate = useNavigate();
  const location = useLocation();
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [isTenantLoading, setIsTenantLoading] = useState(false);
  const [platformAdminSession, setPlatformAdminSession] =
    useState<PlatformAdminAuthSession | null>(null);
  const [activeTool, setActiveTool] = useState<ActivePortalTool>(null);
  const [isSimulatingCampus, setIsSimulatingCampus] = useState(false);
  const [attendanceSuccessName, setAttendanceSuccessName] = useState<string | null>(null);
  const [isRegistering, setIsRegistering] = useState(false);

  // --- MULTI-TENANT ORGANIZATIONS & SERVER-HYDRATED STATE ---
  const [institutions, setInstitutions] = useState<Institution[]>(DEFAULT_INSTITUTIONS);
  const [platformOverview, setPlatformOverview] = useState<PlatformOverviewData>({
    institutions: DEFAULT_INSTITUTIONS,
    requests: [],
    inquiries: [],
    users: [],
    attendance: [],
    quizHistory: [],
    auditLogs: [],
    attendanceHubs: [],
  });
  const [users, setUsers] = useState<User[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [timetable, setTimetable] = useState<TimetableEntry[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [payrolls, setPayrolls] = useState<Payroll[]>([]);
  const [fees, setFees] = useState<FeeRecord[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [liveClasses, setLiveClasses] = useState<LiveClass[]>([]);
  const [lectures, setLectures] = useState<Lecture[]>([]);
  const [events, setEvents] = useState<InstituteEvent[]>([]);
  const [messages, setMessages] = useState<SystemMessage[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [notifications, setNotifications] = useState<AutomatedNotification[]>([]);
  const [authLogs, setAuthLogs] = useState<AuthLog[]>([]);
  const [knowledgeDocs, setKnowledgeDocs] = useState<KnowledgeDocument[]>([]);
  const [quizHistory, setQuizHistory] = useState<QuizHistoryRecord[]>([]);
  const [chatChannels, setChatChannels] = useState<UniversityChatChannel[]>([]);
  const [chatMessages, setChatMessages] = useState<UniversityChatMessage[]>([]);
  const [academicTasks, setAcademicTasks] = useState<AcademicTask[]>([]);
  const [classroomAnnouncements, setClassroomAnnouncements] = useState<ClassroomAnnouncement[]>([]);
  const [classroomMaterials, setClassroomMaterials] = useState<ClassroomMaterialItem[]>([]);
  const [classroomGrades, setClassroomGrades] = useState<ClassroomGradeEntry[]>([]);
  const [workspaceAuthRevision, setWorkspaceAuthRevision] = useState(0);
  const [settingsByInst, setSettingsByInst] = useState<Record<string, InstituteSettings>>({});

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

  const currentUserRef = useRef<User | null>(currentUser);
  currentUserRef.current = currentUser;
  const activeSettingsRef = useRef<InstituteSettings>(activeSettings);
  activeSettingsRef.current = activeSettings;
  const onTenantUnauthorizedRef = useRef<() => void>(() => {});

  const persistCollection = useCallback(async (collection: string, items: any[]) => {
    if (!currentUserRef.current || currentUserRef.current.role === 'parent') return;
    try {
      const res = await apiFetch('/api/tenant/save', {
        method: 'POST',
        body: JSON.stringify({ collection, items }),
      });
      if (res.status === 401) {
        onTenantUnauthorizedRef.current();
      }
    } catch (err) {
      console.warn(`Failed to sync ${collection}:`, err);
    }
  }, []);

  const persistSettings = useCallback(async (nextSettings: InstituteSettings) => {
    if (!currentUserRef.current || currentUserRef.current.role === 'parent') return;
    try {
      const res = await apiFetch('/api/tenant/save', {
        method: 'POST',
        body: JSON.stringify({ settings: nextSettings }),
      });
      if (res.status === 401) {
        onTenantUnauthorizedRef.current();
      }
    } catch (err) {
      console.warn('Failed to sync settings:', err);
    }
  }, []);

  const persistInstitutionPatch = useCallback(async (patch: Partial<Institution>) => {
    if (!currentUserRef.current || currentUserRef.current.role !== 'admin') return;
    try {
      const res = await apiFetch('/api/tenant/save', {
        method: 'POST',
        body: JSON.stringify({ institutionPatch: patch }),
      });
      if (res.status === 401) {
        onTenantUnauthorizedRef.current();
      }
    } catch (err) {
      console.warn('Failed to sync institution update:', err);
    }
  }, []);

  const persistAttendanceAppend = useCallback(async (records: AttendanceRecord[]) => {
    if (!currentUserRef.current || currentUserRef.current.role === 'parent' || records.length === 0) {
      return;
    }
    try {
      const res = await apiFetch('/api/tenant/attendance', {
        method: 'POST',
        body: JSON.stringify({ records }),
      });
      if (res.status === 401) {
        onTenantUnauthorizedRef.current();
      }
    } catch (err) {
      console.warn('Failed to sync attendance records:', err);
    }
  }, []);

  const persistNotificationsAppend = useCallback(
    async (records: AutomatedNotification[]): Promise<boolean> => {
      if (!currentUserRef.current || currentUserRef.current.role === 'parent' || records.length === 0) {
        return false;
      }
      try {
        const res = await apiFetch('/api/tenant/notifications', {
          method: 'POST',
          body: JSON.stringify({ records }),
        });
        if (res.status === 401) {
          onTenantUnauthorizedRef.current();
          return false;
        }
        return res.ok;
      } catch (err) {
        console.warn('Failed to sync notifications:', err);
        return false;
      }
    },
    []
  );

  const clearTenantState = useCallback(() => {
    setUsers([]);
    setCourses([]);
    setSubjects([]);
    setTimetable([]);
    setAttendance([]);
    setCertificates([]);
    setPayrolls([]);
    setFees([]);
    setAssignments([]);
    setSubmissions([]);
    setLiveClasses([]);
    setLectures([]);
    setEvents([]);
    setMessages([]);
    setLeaveRequests([]);
    setNotifications([]);
    setAuthLogs([]);
    setQuizHistory([]);
    setChatChannels([]);
    setChatMessages([]);
    setAcademicTasks([]);
    setClassroomAnnouncements([]);
    setClassroomMaterials([]);
    setClassroomGrades([]);
    setSettingsByInst({});
    setKnowledgeDocs([]);
  }, []);

  onTenantUnauthorizedRef.current = () => {
    if (!currentUserRef.current) return;
    currentUserRef.current = null;
    setTenantAuthToken(null);
    setCurrentUser(null);
    clearTenantState();
  };

  const loadPublicBootstrap = useCallback(async () => {
    try {
      const res = await fetch('/api/public/bootstrap', { credentials: 'include' });
      const data = await res.json().catch(() => null);
      if (res.ok && Array.isArray(data?.institutions) && data.institutions.length > 0) {
        setInstitutions(data.institutions);
      }
    } catch {
      // Fallback keeps initial institution list
    }
  }, []);

  const loadTenantState = useCallback(async (instId?: string) => {
    setIsTenantLoading(true);
    try {
      const res = await apiFetch('/api/tenant/state');
      if (!res.ok) return;
      const data = await res.json();
      const targetInstId = data.institution?.id || instId || 'orasoft';
      if (data.institution) {
        setInstitutions((prev) =>
          prev.some((i) => i.id === data.institution.id)
            ? prev.map((i) => (i.id === data.institution.id ? data.institution : i))
            : [...prev, data.institution]
        );
      }
      setUsers(Array.isArray(data.users) ? data.users : []);
      setCourses(Array.isArray(data.courses) ? data.courses : []);
      setSubjects(Array.isArray(data.subjects) ? data.subjects : []);
      setTimetable(Array.isArray(data.timetable) ? data.timetable : []);
      setAttendance(Array.isArray(data.attendance) ? data.attendance : []);
      setCertificates(Array.isArray(data.certificates) ? data.certificates : []);
      setPayrolls(Array.isArray(data.payrolls) ? data.payrolls : []);
      setFees(Array.isArray(data.fees) ? data.fees : []);
      setAssignments(Array.isArray(data.assignments) ? data.assignments : []);
      setSubmissions(Array.isArray(data.submissions) ? data.submissions : []);
      setLiveClasses(Array.isArray(data.liveClasses) ? data.liveClasses : []);
      setLectures(Array.isArray(data.lectures) ? data.lectures : []);
      setEvents(Array.isArray(data.events) ? data.events : []);
      setMessages(Array.isArray(data.messages) ? data.messages : []);
      setLeaveRequests(Array.isArray(data.leaveRequests) ? data.leaveRequests : []);
      setNotifications(Array.isArray(data.notifications) ? data.notifications : []);
      setAuthLogs(Array.isArray(data.authLogs) ? data.authLogs : []);
      setQuizHistory(Array.isArray(data.quizHistory) ? data.quizHistory : []);
      setChatChannels(Array.isArray(data.chatChannels) ? data.chatChannels : []);
      setChatMessages(Array.isArray(data.chatMessages) ? data.chatMessages : []);
      setAcademicTasks(Array.isArray(data.academicTasks) ? data.academicTasks : []);
      setClassroomAnnouncements(
        Array.isArray(data.classroomAnnouncements) ? data.classroomAnnouncements : []
      );
      setClassroomMaterials(
        Array.isArray(data.classroomMaterials) ? data.classroomMaterials : []
      );
      setClassroomGrades(Array.isArray(data.classroomGrades) ? data.classroomGrades : []);
      if (data.settings) {
        setSettingsByInst((prev) => ({
          ...prev,
          [targetInstId]: { ...DEFAULT_SETTINGS, ...data.settings, institutionId: targetInstId },
        }));
      }
    } catch (err) {
      console.warn('Could not load tenant state:', err);
    } finally {
      setIsTenantLoading(false);
    }
  }, []);

  const buildPlatformHeaders = useCallback((tokenOverride?: string | null) => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Requested-With': 'EduOS-Platform',
    };
    const tok = tokenOverride !== undefined ? tokenOverride : platformAdminSession?.token;
    if (tok) headers.Authorization = `Bearer ${tok}`;
    return headers;
  }, [platformAdminSession?.token]);

  const loadPlatformOverview = useCallback(
    async (sessionOverride?: PlatformAdminAuthSession | null) => {
      const session = sessionOverride !== undefined ? sessionOverride : platformAdminSession;
      if (!session) return;
      try {
        const res = await fetch('/api/platform/overview', {
          headers: buildPlatformHeaders(session.token),
          credentials: 'include',
        });
        const data = await res.json().catch(() => null);
        if (res.ok && data) {
          setPlatformOverview({
            institutions: Array.isArray(data.institutions) ? data.institutions : [],
            requests: Array.isArray(data.requests) ? data.requests : [],
            inquiries: Array.isArray(data.inquiries) ? data.inquiries : [],
            users: Array.isArray(data.users) ? data.users : [],
            attendance: Array.isArray(data.attendance) ? data.attendance : [],
            quizHistory: Array.isArray(data.quizHistory) ? data.quizHistory : [],
            auditLogs: Array.isArray(data.auditLogs) ? data.auditLogs : [],
            attendanceHubs: Array.isArray(data.attendanceHubs) ? data.attendanceHubs : [],
          });
        }
      } catch (err) {
        console.warn('Failed to load Platform Overview:', err);
      }
    },
    [platformAdminSession, buildPlatformHeaders]
  );

  // --- ROUTING HELPERS ---
  const navigate = useCallback(
    (path: string) => {
      const normalized = normalizePath(path);
      setActiveTool(null);
      routerNavigate(normalized);
    },
    [routerNavigate]
  );

  useEffect(() => {
    setActiveTool(null);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [location.pathname]);

  useEffect(() => {
    const unsubscribe = initWorkspaceAuth(
      activeInstId,
      () => setWorkspaceAuthRevision((r) => r + 1),
      () => setWorkspaceAuthRevision((r) => r + 1)
    );
    return () => unsubscribe();
  }, [activeInstId]);

  // Initial Public Bootstrap, Health Diagnostics, & Server Session Restore
  useEffect(() => {
    let cancelled = false;
    const bootstrap = async () => {
      await loadPublicBootstrap();
      try {
        const health = await fetchHealthDiagnostics();
        if (!cancelled) {
          console.log('--- 🛠️ EDUOS SYSTEM DIAGNOSTICS ---');
          console.log(
            'Server-Side Gemini AI:',
            health.geminiConfigured ? '✅ READY' : '❌ MISSING (Check .env file)'
          );
          console.log(
            'Server-Side Face++ Biometrics:',
            health.facePlusConfigured ? '✅ READY' : 'ℹ️ Local descriptor fallback active'
          );
          console.log(
            'Database Persistence:',
            health.supabaseActive ? '✅ SUPABASE POSTGRESQL' : 'ℹ️ Local Encrypted/JSON Store'
          );
          console.log('-----------------------------------');
        }
      } catch {
        // Ignore diagnostic failure
      }

      try {
        const sessRes = await apiFetch('/api/auth/session');
        const sessData = await sessRes.json().catch(() => null);
        if (!cancelled && sessRes.ok && sessData?.authenticated && sessData.user) {
          setCurrentUser(sessData.user);
          await loadTenantState(sessData.user.institutionId);
        }
      } catch {
        // Unauthenticated visitor
      } finally {
        if (!cancelled) setAuthChecked(true);
      }
    };
    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, [loadPublicBootstrap, loadTenantState]);

  // Keep Platform Admin bearer token synchronized with apiClient for Knowledge Base oversight
  useEffect(() => {
    setPlatformAdminAuthToken(platformAdminSession?.token || null);
  }, [platformAdminSession]);

  // Load Knowledge Base Documents scoped to signed-in institution (or globally for Platform Admin)
  useEffect(() => {
    if (!currentUser && !platformAdminSession) {
      setKnowledgeDocs([]);
      return;
    }
    let cancelled = false;
    fetchKnowledgeDocuments(undefined, currentUser ? activeInstId : undefined)
      .then((docs) => {
        if (!cancelled) {
          setKnowledgeDocs(docs);
        }
      })
      .catch((err) => console.warn('Could not load knowledge base documents:', err));
    return () => {
      cancelled = true;
    };
  }, [activeInstId, currentUser, platformAdminSession]);

  // Hydrate Platform Admin multi-tenant governance state
  useEffect(() => {
    if (!platformAdminSession) return;
    void loadPlatformOverview(platformAdminSession);
  }, [platformAdminSession, loadPlatformOverview]);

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
        if (!currentUserRef.current) return false;
        setNotifications((prev) => [...created, ...prev].slice(0, 500));
        return persistNotificationsAppend(created);
      }
      return true;
    },
    [persistNotificationsAppend]
  );

  // Keep latest tenant collections in refs so automated background checks never cause infinite re-render/dispatch loops
  const tenantUsersRef = useRef(tenantUsers);
  tenantUsersRef.current = tenantUsers;
  const tenantAttendanceRef = useRef(tenantAttendance);
  tenantAttendanceRef.current = tenantAttendance;
  const tenantTimetableRef = useRef(tenantTimetable);
  tenantTimetableRef.current = tenantTimetable;
  const tenantSubjectsRef = useRef(tenantSubjects);
  tenantSubjectsRef.current = tenantSubjects;
  const tenantNotificationsRef = useRef(tenantNotifications);
  tenantNotificationsRef.current = tenantNotifications;
  const tenantFeesRef = useRef(tenantFees);
  tenantFeesRef.current = tenantFees;
  const tenantMessagesRef = useRef(tenantMessages);
  tenantMessagesRef.current = tenantMessages;
  const settingsByInstRef = useRef(settingsByInst);
  settingsByInstRef.current = settingsByInst;
  const dispatchedAbsenceKeysRef = useRef<Set<string>>(new Set());
  const absenceCheckInFlightRef = useRef(false);
  const absenceBatchDoneRef = useRef<Set<string>>(new Set());
  const automatedCheckDoneRef = useRef<Set<string>>(new Set());

  // Automated Campus Absence & Class Absence Check (runs only for authenticated Admin/Teacher/Staff in active tenant)
  useEffect(() => {
    if (!currentUser || !['admin', 'teacher', 'staff'].includes(currentUser.role) || !activeInstitution) {
      return;
    }
    const inst = activeInstitution;
    let cancelled = false;

    const checkAbsences = async () => {
      if (cancelled || absenceCheckInFlightRef.current) return;
      absenceCheckInFlightRef.current = true;
      try {
        const now = new Date();
        const today = now.toISOString().split('T')[0];
        const todayWeekday = now.toLocaleDateString('en-US', { weekday: 'long' });
        const currentMinutes = now.getHours() * 60 + now.getMinutes();

        const instSettings = {
          ...DEFAULT_SETTINGS,
          ...(settingsByInstRef.current[inst.id] || {}),
          institutionId: inst.id,
        };
        const targetTimeStr = instSettings.expectedArrivalTime || instSettings.absenceCheckTime || '08:30';
        const [hour, minute] = targetTimeStr.split(':').map(Number);
        const checkTime = new Date();
        checkTime.setHours(hour || 8, minute || 30, 0, 0);

        const activeStudents = tenantUsersRef.current.filter(
          (u) => u.role === 'student' && u.status === 'active'
        );
        const currentAttendance = tenantAttendanceRef.current;
        const currentNotifications = tenantNotificationsRef.current;
        const currentTimetable = tenantTimetableRef.current;
        const currentSubjects = tenantSubjectsRef.current;

        // 1. Campus Gate Absence Alert past Expected Arrival Time (at most once per institution per day)
        const dailyBatchKey = `${inst.id}:${today}`;
        if (
          now > checkTime &&
          instSettings.lastAbsenceCheckDate !== today &&
          !absenceBatchDoneRef.current.has(dailyBatchKey)
        ) {
          // Mark date immediately before async dispatches so overlapping runs can never start
          absenceBatchDoneRef.current.add(dailyBatchKey);
          const updatedSettings: InstituteSettings = {
            ...instSettings,
            lastAbsenceCheckDate: today,
          };
          settingsByInstRef.current = { ...settingsByInstRef.current, [inst.id]: updatedSettings };
          setSettingsByInst((prev) => ({ ...prev, [inst.id]: updatedSettings }));
          void persistSettings(updatedSettings);

          for (const student of activeStudents) {
            if (cancelled || !currentUserRef.current) break;
            const absenceKey = `${inst.id}:${today}:${student.id}:absence`;
            if (dispatchedAbsenceKeysRef.current.has(absenceKey)) continue;

            const hasArrived = currentAttendance.some(
              (a) =>
                a.userId === student.id &&
                (a.type === 'gate' || a.type === 'class') &&
                a.date === today
            );
            const alreadySentToday = currentNotifications.some(
              (n) =>
                n.userId === student.id &&
                n.alertType === 'absence' &&
                n.timestamp.startsWith(today)
            );
            if (!hasArrived && !alreadySentToday) {
              dispatchedAbsenceKeysRef.current.add(absenceKey);
              const tpl =
                instSettings.whatsappConfig?.templates?.absence || DEFAULT_WHATSAPP_TEMPLATES.absence;
              const msg = renderAlertTemplate(tpl, {
                institution: inst.shortCode,
                student: student.name,
                rollNo: student.rollNo || student.id,
                time: targetTimeStr,
              });
              const ok = await handleDispatchAlertForInst(inst, instSettings, student, 'absence', msg);
              if (!ok) {
                cancelled = true;
                break;
              }
            }
          }
        }

        // 2. Classroom Absence Alert: Student entered Campus Gate today, lecture started +15m ago, no class record
        const instTimetable = currentTimetable.filter((t) => t.day === todayWeekday);
        for (const student of activeStudents) {
          if (cancelled || !currentUserRef.current) break;
          const enteredGateToday = currentAttendance.some(
            (a) => a.userId === student.id && a.type === 'gate' && a.date === today
          );
          if (!enteredGateToday) continue;

          const studentSlots = instTimetable.filter(
            (t) => !student.course || t.courseId === student.course
          );
          for (const slot of studentSlots) {
            if (cancelled || !currentUserRef.current) break;
            const [sHour, sMin] = slot.startTime.split(':').map(Number);
            const slotStartPlus15 = (sHour || 0) * 60 + (sMin || 0) + 15;
            if (currentMinutes < slotStartPlus15) continue;

            const attendedLecture = currentAttendance.some(
              (a) =>
                a.userId === student.id &&
                a.type === 'class' &&
                a.date === today &&
                a.subjectId === slot.subjectId
            );
            if (attendedLecture) continue;

            const subject = currentSubjects.find((s) => s.id === slot.subjectId);
            const subTitle = subject?.title || slot.subjectId;
            const dedupeKey = `${inst.id}:${today}:${student.id}:${slot.subjectId}:class_absence`;
            const alreadyAlerted =
              dispatchedAbsenceKeysRef.current.has(dedupeKey) ||
              currentNotifications.some(
                (n) =>
                  n.userId === student.id &&
                  n.alertType === 'class_absence' &&
                  n.timestamp.startsWith(today) &&
                  n.message.includes(subTitle)
              );

            if (!alreadyAlerted) {
              dispatchedAbsenceKeysRef.current.add(dedupeKey);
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
              const ok = await handleDispatchAlertForInst(inst, instSettings, student, 'class_absence', msg);
              if (!ok) {
                cancelled = true;
                break;
              }
            }
          }
        }
      } finally {
        absenceCheckInFlightRef.current = false;
      }
    };

    const timer = setInterval(checkAbsences, 60000);
    // Slight defer lets initial tenant state finish hydrating before checking
    const bootTimer = setTimeout(() => {
      void checkAbsences();
    }, 1500);
    return () => {
      cancelled = true;
      clearTimeout(bootTimer);
      clearInterval(timer);
    };
  }, [currentUser?.id, currentUser?.role, activeInstitution?.id, handleDispatchAlertForInst, persistSettings]);

  // Automated Fee Notifications, Certificate Approval Requests & Semester Updates (Admin-only in active tenant)
  useEffect(() => {
    if (currentUser?.role !== 'admin' || !activeInstitution) return;
    const inst = activeInstitution;

    const runAutomatedChecks = () => {
      const now = new Date();
      const today = now.toISOString().split('T')[0];
      const currentMonth = today.substring(0, 7);
      const runKey = `${inst.id}:${today}`;
      if (automatedCheckDoneRef.current.has(runKey)) return;

      const currentUsers = tenantUsersRef.current;
      if (currentUsers.length === 0) return;

      const currentFees = tenantFeesRef.current;
      const currentMessages = tenantMessagesRef.current;
      const newNotifications: AutomatedNotification[] = [];
      const newMessages: SystemMessage[] = [];
      let updatedUsers = [...currentUsers];
      let usersChanged = false;

      const currentSettings = settingsByInstRef.current[inst.id] || DEFAULT_SETTINGS;
      let updatedInstSettings = { ...currentSettings, institutionId: inst.id };
      let instSettingsDirty = false;

      automatedCheckDoneRef.current.add(runKey);

      if (currentSettings.lastFeeNotificationMonth !== currentMonth) {
        const students = updatedUsers.filter((u) => u.role === 'student' && u.status === 'active');
        students.forEach((student) => {
          newNotifications.push({
            id: `fee-notif-${inst.id}-${currentMonth}-${student.id}`,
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
            u.role === 'student' &&
            u.status === 'active' &&
            u.courseEndDate &&
            !u.isCertRequested
        );
        students.forEach((student) => {
          const courseEnded = new Date(student.courseEndDate!) <= now;
          if (courseEnded) {
            const studentFees = currentFees.filter((f) => f.studentId === student.id);
            const allFeesCleared =
              studentFees.length > 0 && studentFees.every((f) => f.status === 'paid');

            if (allFeesCleared) {
              newMessages.push({
                id: `cert-req-${inst.id}-${today}-${student.id}`,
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
          (u) => u.role === 'student' && u.status === 'active' && u.courseStartDate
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
                id: `sem-update-${inst.id}-${today}-${student.id}`,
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
            const studentFees = currentFees.filter(
              (f) => f.studentId === student.id && f.status === 'pending'
            );
            if (studentFees.length > 0) {
              newNotifications.push({
                id: `fee-warning-${inst.id}-${today}-${student.id}`,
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
        settingsByInstRef.current = { ...settingsByInstRef.current, [inst.id]: updatedInstSettings };
        setSettingsByInst((prev) => ({ ...prev, [inst.id]: updatedInstSettings }));
        void persistSettings(updatedInstSettings);
      }
      if (newNotifications.length > 0) {
        setNotifications((prev) => [...newNotifications, ...prev].slice(0, 500));
        void persistNotificationsAppend(newNotifications);
      }
      if (newMessages.length > 0) {
        const nextMsgs = [...currentMessages, ...newMessages];
        setMessages((prev) => mergeScoped(prev, inst.id, nextMsgs));
        void persistCollection('messages', nextMsgs);
      }
      if (usersChanged) {
        setUsers((prev) => mergeScoped(prev, inst.id, updatedUsers));
        void persistCollection('users', updatedUsers);
      }
    };

    const timer = setInterval(runAutomatedChecks, 3600000);
    const bootTimer = setTimeout(runAutomatedChecks, 2000);
    return () => {
      clearTimeout(bootTimer);
      clearInterval(timer);
    };
  }, [currentUser?.id, currentUser?.role, activeInstitution?.id, persistNotificationsAppend, persistCollection, persistSettings]);

  // --- PORTAL AUTH & TENANT PROVISIONING ---
  const appendPlatformAudit = useCallback((actor: string, action: string, target: string) => {
    setPlatformOverview((prev) => ({
      ...prev,
      auditLogs: [
        {
          id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          actor,
          action,
          target,
          timestamp: new Date().toISOString(),
        },
        ...prev.auditLogs,
      ],
    }));
  }, []);

  const handleAuthenticateUser = useCallback(
    async (user: User, targetDashboard: string, token?: string | null) => {
      const normalizedUser = { ...user, institutionId: user.institutionId || 'orasoft' };
      setTenantAuthToken(token || null);
      setCurrentUser(normalizedUser);
      await loadTenantState(normalizedUser.institutionId);
      navigate(targetDashboard);
    },
    [loadTenantState, navigate]
  );

  const handleSubmitInstitutionRequest = async (req: InstitutionRequest) => {
    const res = await fetch('/api/public/institution-requests', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'EduOS-Platform',
      },
      credentials: 'include',
      body: JSON.stringify(req),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      console.warn('Institution request submission issue:', err.error || res.statusText);
    }
  };

  const handleApproveInstitutionRequest = async (req: InstitutionRequest) => {
    const res = await fetch(`/api/platform/requests/${encodeURIComponent(req.id)}/approve`, {
      method: 'POST',
      headers: buildPlatformHeaders(),
      credentials: 'include',
    });
    if (res.ok) {
      await Promise.all([loadPlatformOverview(), loadPublicBootstrap()]);
    }
  };

  const handleRejectInstitutionRequest = async (reqId: string, reason: string) => {
    const res = await fetch(`/api/platform/requests/${encodeURIComponent(reqId)}/reject`, {
      method: 'POST',
      headers: buildPlatformHeaders(),
      credentials: 'include',
      body: JSON.stringify({ reason }),
    });
    if (res.ok) {
      await loadPlatformOverview();
    }
  };

  const handleToggleInstitutionStatus = async (instId: string) => {
    const res = await fetch(
      `/api/platform/institutions/${encodeURIComponent(instId)}/toggle-status`,
      {
        method: 'POST',
        headers: buildPlatformHeaders(),
        credentials: 'include',
      }
    );
    if (res.ok) {
      await Promise.all([loadPlatformOverview(), loadPublicBootstrap()]);
    }
  };

  const handleUpdateInstitutionSubscription = async (
    instId: string,
    subscription: InstitutionSubscription
  ) => {
    const res = await fetch(
      `/api/platform/institutions/${encodeURIComponent(instId)}/subscription`,
      {
        method: 'PUT',
        headers: buildPlatformHeaders(),
        credentials: 'include',
        body: JSON.stringify(subscription),
      }
    );
    if (res.ok) {
      await Promise.all([loadPlatformOverview(), loadPublicBootstrap()]);
    }
  };

  const handlePlatformAdminLogout = async () => {
    try {
      await fetch('/api/platform-admin/auth/logout', {
        method: 'POST',
        headers: buildPlatformHeaders(),
        credentials: 'include',
      });
    } catch {
      // Clear local session regardless of network failure
    } finally {
      setPlatformAdminSession(null);
      navigate('/platform-admin');
    }
  };

  const handleSubmitInquiry = async (inquiry: SalesInquiry) => {
    await fetch('/api/public/sales-inquiries', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'EduOS-Platform',
      },
      credentials: 'include',
      body: JSON.stringify(inquiry),
    }).catch(() => {});
  };

  const handleUpdateInquiryStatus = async (id: string, status: SalesInquiry['status']) => {
    const res = await fetch(`/api/platform/inquiries/${encodeURIComponent(id)}/status`, {
      method: 'PUT',
      headers: buildPlatformHeaders(),
      credentials: 'include',
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      await loadPlatformOverview();
    }
  };

  const handlePortalLogout = async (gatewayPath: string) => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Always clear local state
    } finally {
      setTenantAuthToken(null);
      setCurrentUser(null);
      setActiveTool(null);
      clearTenantState();
      navigate(gatewayPath);
    }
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

    const profilePayload = {
      ...data,
      faceToken,
      faceDescriptor,
    };

    try {
      const res = await apiFetch('/api/tenant/profile', {
        method: 'PUT',
        body: JSON.stringify(profilePayload),
      });
      const resData = await res.json().catch(() => null);
      const updatedMe: User = resData?.user || {
        ...currentUser,
        ...profilePayload,
        institutionId: activeInstId,
        profileComplete: true,
      };
      setUsers((prev) => {
        const exists = prev.some((u) => u.id === currentUser.id);
        return exists
          ? prev.map((u) => (u.id === currentUser.id ? updatedMe : u))
          : [...prev, updatedMe];
      });
      setCurrentUser(updatedMe);
    } catch (err) {
      console.warn('Profile save failed:', err);
    } finally {
      setIsRegistering(false);
      setActiveTool(null);
    }
  };

  const handleGroupAttendance = (records: AttendanceRecord[]) => {
    const taggedRecords = records.map((rec) => ({
      ...rec,
      institutionId: activeInstId,
      campusId: currentUser?.campusId,
    }));
    setAttendance((prev) => [...prev, ...taggedRecords]);
    void persistAttendanceAppend(taggedRecords);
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
      const gateRec: AttendanceRecord = {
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
      };
      setAttendance((prev) => [...prev, gateRec]);
      void persistAttendanceAppend([gateRec]);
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

      const exitRec: AttendanceRecord = {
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
      };
      setAttendance((prev) => [...prev, exitRec]);
      void persistAttendanceAppend([exitRec]);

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
      const nextScoped = tenantAttendance.map((a) =>
        a.id === activeClass.id
          ? { ...a, checkOutTime: nowIso, durationMinutes: 60, status: 'present' as const }
          : a
      );
      setAttendance((prev) => mergeScoped(prev, activeInstId, nextScoped));
      void persistCollection('attendance', nextScoped);
      alert('Class Checked-Out. 📚');
    } else {
      const classRec: AttendanceRecord = {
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
      };
      setAttendance((prev) => [...prev, classRec]);
      void persistAttendanceAppend([classRec]);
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
    void persistAttendanceAppend([taggedRecord]);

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
      const gateRec: AttendanceRecord = {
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
      };
      const gateNotif: AutomatedNotification = {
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
      };
      setAttendance((prev) => [...prev, gateRec]);
      setNotifications((prev) => [...prev, gateNotif]);
      void persistAttendanceAppend([gateRec]);
      void persistNotificationsAppend([gateNotif]);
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
        const nextScoped = tenantAttendance.map((a) =>
          a.id === activeClass.id
            ? { ...a, checkOutTime: now.toISOString(), durationMinutes: 60, status: 'present' as const }
            : a
        );
        setAttendance((prev) => mergeScoped(prev, activeInstId, nextScoped));
        void persistCollection('attendance', nextScoped);
        alert('Class Checked-Out. 📚');
      } else {
        const classRec: AttendanceRecord = {
          id: `c-${Date.now()}`,
          institutionId: activeInstId,
          campusId: currentUser.campusId,
          userId: currentUser.id,
          date: today,
          type: 'class',
          subjectId,
          checkInTime: now.toISOString(),
          status: 'in-class',
        };
        setAttendance((prev) => [...prev, classRec]);
        void persistAttendanceAppend([classRec]);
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
      const current = activeSettingsRef.current;
      const currentWs = { ...DEFAULT_WORKSPACE_CONFIG, ...(current.googleWorkspace || {}) };
      const updatedSettings: InstituteSettings = {
        ...current,
        institutionId: activeInstId,
        googleWorkspace: { ...currentWs, ...patch },
      };
      activeSettingsRef.current = updatedSettings;
      setSettingsByInst((prev) => ({
        ...prev,
        [activeInstId]: updatedSettings,
      }));
      void persistSettings(updatedSettings);
    },
    [activeInstId, persistSettings]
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
        const current = activeSettingsRef.current;
        const currentWs = { ...DEFAULT_WORKSPACE_CONFIG, ...(current.googleWorkspace || {}) };
        const updatedSettings: InstituteSettings = {
          ...current,
          institutionId: activeInstId,
          googleWorkspace: {
            ...currentWs,
            lastSyncedAt: entry.status === 'synced' ? entry.timestamp : currentWs.lastSyncedAt,
            syncLogs: [entry, ...(currentWs.syncLogs || [])].slice(0, 40),
          },
        };
        activeSettingsRef.current = updatedSettings;
        setSettingsByInst((prev) => ({
          ...prev,
          [activeInstId]: updatedSettings,
        }));
        void persistSettings(updatedSettings);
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
        const nextMsg: SystemMessage = {
          id: `hol-msg-${Date.now()}`,
          institutionId: activeInstId,
          senderId: currentUser?.id || 'system',
          receiverRole: 'all',
          content: noticeText,
          timestamp: new Date().toISOString(),
          type: 'text',
        };
        const nextScopedMsgs = [...tenantMessages, nextMsg];
        setMessages((prev) => mergeScoped(prev, activeInstId, nextScopedMsgs));
        void persistCollection('messages', nextScopedMsgs);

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
          void persistNotificationsAppend(studentNotices);
        }
      },
      onCreateChatChannel: (ch: UniversityChatChannel) => {
        const nextScoped = [...tenantChatChannels, { ...ch, institutionId: activeInstId }];
        setChatChannels((prev) => mergeScoped(prev, activeInstId, nextScoped));
        void persistCollection('chatChannels', nextScoped);
      },
      onSendChatMessage: (msg: UniversityChatMessage) => {
        const nextScoped = [...tenantChatMessages, { ...msg, institutionId: activeInstId }];
        setChatMessages((prev) => mergeScoped(prev, activeInstId, nextScoped));
        void persistCollection('chatMessages', nextScoped);
      },
      onLinkChannelGoogleSpace: (channelId: string, spaceName: string) => {
        const nextScoped = tenantChatChannels.map((ch) =>
          ch.id === channelId ? { ...ch, googleChatSpaceName: spaceName } : ch
        );
        setChatChannels((prev) => mergeScoped(prev, activeInstId, nextScoped));
        void persistCollection('chatChannels', nextScoped);
      },
      onAddAcademicTask: (task: AcademicTask) => {
        const nextScoped = [{ ...task, institutionId: activeInstId }, ...tenantAcademicTasks];
        setAcademicTasks((prev) => mergeScoped(prev, activeInstId, nextScoped));
        void persistCollection('academicTasks', nextScoped);
      },
      onToggleTaskStatus: (
        taskId: string,
        studentId: string,
        nextStatus: 'pending' | 'in_progress' | 'completed'
      ) => {
        const nextScoped = tenantAcademicTasks.map((task) =>
          task.id === taskId
            ? {
                ...task,
                statusByStudent: {
                  ...(task.statusByStudent || {}),
                  [studentId]: nextStatus,
                },
              }
            : task
        );
        setAcademicTasks((prev) => mergeScoped(prev, activeInstId, nextScoped));
        void persistCollection('academicTasks', nextScoped);
      },
      onLinkTaskGoogle: (taskId: string, googleTaskId: string, googleTaskListId: string) => {
        const nextScoped = tenantAcademicTasks.map((task) =>
          task.id === taskId ? { ...task, googleTaskId, googleTaskListId } : task
        );
        setAcademicTasks((prev) => mergeScoped(prev, activeInstId, nextScoped));
        void persistCollection('academicTasks', nextScoped);
      },
      onLinkCourseClassroom: (
        courseId: string,
        gc: { id: string; name: string; link?: string }
      ) => {
        const nextScoped = tenantCourses.map((c) =>
          c.id === courseId
            ? {
                ...c,
                googleClassroomId: gc.id,
                googleClassroomName: gc.name,
                googleClassroomLink: gc.link,
              }
            : c
        );
        setCourses((prev) => mergeScoped(prev, activeInstId, nextScoped));
        void persistCollection('courses', nextScoped);
      },
      onAddClassroomAnnouncement: (ann: ClassroomAnnouncement) => {
        const nextScoped = [
          { ...ann, institutionId: activeInstId },
          ...tenantClassroomAnnouncements,
        ];
        setClassroomAnnouncements((prev) => mergeScoped(prev, activeInstId, nextScoped));
        void persistCollection('classroomAnnouncements', nextScoped);
      },
      onAddClassroomMaterial: (mat: ClassroomMaterialItem) => {
        const nextScoped = [
          { ...mat, institutionId: activeInstId },
          ...tenantClassroomMaterials,
        ];
        setClassroomMaterials((prev) => mergeScoped(prev, activeInstId, nextScoped));
        void persistCollection('classroomMaterials', nextScoped);
      },
      onAddClassroomGrade: (grade: ClassroomGradeEntry) => {
        const nextScoped = [{ ...grade, institutionId: activeInstId }, ...tenantClassroomGrades];
        setClassroomGrades((prev) => mergeScoped(prev, activeInstId, nextScoped));
        void persistCollection('classroomGrades', nextScoped);
      },
      onImportClassroomTasks: (imported: AcademicTask[]) => {
        const nextScoped = mergeSeedById(
          tenantAcademicTasks,
          imported.map((t) => ({ ...t, institutionId: activeInstId }))
        );
        setAcademicTasks((prev) => mergeScoped(prev, activeInstId, nextScoped));
        void persistCollection('academicTasks', nextScoped);
      },
      onCreateMeetSession: (session: LiveClass) => {
        const nextLive = [
          { ...session, institutionId: activeInstId, campusId: currentUser?.campusId },
          ...tenantLiveClasses,
        ];
        setLiveClasses((prev) => mergeScoped(prev, activeInstId, nextLive));
        void persistCollection('liveClasses', nextLive);

        const nextMsgs: SystemMessage[] = [
          ...tenantMessages,
          {
            id: `meet-msg-${Date.now()}`,
            institutionId: activeInstId,
            senderId: currentUser?.id || session.teacherId,
            receiverRole: 'student',
            content: `🎥 LIVE SESSION SCHEDULED (${session.course}): ${session.title}${session.scheduledDate ? ` on ${session.scheduledDate}` : ''}${session.meetLink ? ` · Join: ${session.meetLink}` : ''}`,
            timestamp: new Date().toISOString(),
            type: 'text',
          },
        ];
        setMessages((prev) => mergeScoped(prev, activeInstId, nextMsgs));
        void persistCollection('messages', nextMsgs);
      },
      onUpdateMeetSession: (sessionId: string, patch: Partial<LiveClass>) => {
        const nextLive = tenantLiveClasses.map((lc) =>
          lc.id === sessionId ? { ...lc, ...patch } : lc
        );
        setLiveClasses((prev) => mergeScoped(prev, activeInstId, nextLive));
        void persistCollection('liveClasses', nextLive);
      },
      onAddCalendarEvent: (ev: InstituteEvent) => {
        const nextEvents = [{ ...ev, institutionId: activeInstId }, ...tenantEvents];
        setEvents((prev) => mergeScoped(prev, activeInstId, nextEvents));
        void persistCollection('events', nextEvents);
      },
      onDeleteCalendarEvent: (eventId: string) => {
        const nextEvents = tenantEvents.filter((ev) => ev.id !== eventId);
        setEvents((prev) => mergeScoped(prev, activeInstId, nextEvents));
        void persistCollection('events', nextEvents);
      },
      onMarkEventSynced: (eventId: string, googleCalendarEventId: string) => {
        const nextEvents = tenantEvents.map((ev) =>
          ev.id === eventId ? { ...ev, googleCalendarEventId, syncedToGoogle: true } : ev
        );
        setEvents((prev) => mergeScoped(prev, activeInstId, nextEvents));
        void persistCollection('events', nextEvents);
      },
      onImportGoogleEvents: (imported: InstituteEvent[]) => {
        const nextEvents = mergeSeedById(
          tenantEvents,
          imported.map((ev) => ({ ...ev, institutionId: activeInstId }))
        );
        setEvents((prev) => mergeScoped(prev, activeInstId, nextEvents));
        void persistCollection('events', nextEvents);
      },
      onBroadcastNotification: (content: string) => {
        const nextMsgs: SystemMessage[] = [
          ...tenantMessages,
          {
            id: `bcast-${Date.now()}`,
            institutionId: activeInstId,
            senderId: currentUser?.id || 'system',
            receiverRole: 'all',
            content,
            timestamp: new Date().toISOString(),
            type: 'text',
          },
        ];
        setMessages((prev) => mergeScoped(prev, activeInstId, nextMsgs));
        void persistCollection('messages', nextMsgs);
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
          const meetRec: AttendanceRecord = {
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
          };
          setAttendance((prev) => [...prev, meetRec]);
          void persistAttendanceAppend([meetRec]);
          setAttendanceSuccessName(`${currentUser.name} · Online Class Attendance`);
          setTimeout(() => setAttendanceSuccessName(null), 3000);
        }
      },
      onAddCampus: (campus: Campus) => {
        if (!activeInstitution) return;
        const nextCampuses = [...activeInstitution.campuses, campus];
        setInstitutions((prev) =>
          prev.map((inst) =>
            inst.id === activeInstId ? { ...inst, campuses: nextCampuses } : inst
          )
        );
        void persistInstitutionPatch({ campuses: nextCampuses });
      },
      onAddFaculty: (faculty: Faculty) => {
        if (!activeInstitution) return;
        const nextFaculties = [...(activeInstitution.faculties || []), faculty];
        setInstitutions((prev) =>
          prev.map((inst) =>
            inst.id === activeInstId ? { ...inst, faculties: nextFaculties } : inst
          )
        );
        void persistInstitutionPatch({ faculties: nextFaculties });
      },
      onAddDepartment: (dept: Department) => {
        if (!activeInstitution) return;
        const nextDepartments = [...(activeInstitution.departments || []), dept];
        setInstitutions((prev) =>
          prev.map((inst) =>
            inst.id === activeInstId ? { ...inst, departments: nextDepartments } : inst
          )
        );
        void persistInstitutionPatch({ departments: nextDepartments });
      },
      onUpdateCourseHierarchy: (courseId: string, patch: Partial<Course>) => {
        const nextScoped = tenantCourses.map((c) =>
          c.id === courseId ? { ...c, ...patch } : c
        );
        setCourses((prev) => mergeScoped(prev, activeInstId, nextScoped));
        void persistCollection('courses', nextScoped);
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
      tenantCourses,
      tenantLiveClasses,
      tenantEvents,
      tenantMessages,
      updateWorkspaceConfig,
      activeInstId,
      currentUser,
      tenantUsers,
      activeInstitution,
      tenantAttendance,
      persistCollection,
      persistSettings,
      persistNotificationsAppend,
      persistAttendanceAppend,
      persistInstitutionPatch,
    ]
  );

  // --- URL ROUTE RESOLUTION ---
  const linkedParentStudents = useMemo(
    () =>
      currentUser?.role === 'parent'
        ? tenantUsers.filter(
            (u) =>
              u.role === 'student' &&
              ((currentUser.linkedStudentIds &&
                (currentUser.linkedStudentIds.includes(u.id) ||
                  (u.rollNo && currentUser.linkedStudentIds.includes(u.rollNo)))) ||
                u.id === currentUser.rollNo)
          )
        : [],
    [currentUser, tenantUsers]
  );

  const renderAuthLoadingGate = () => (
    <div className="min-h-screen bg-[#F4F7FA] flex flex-col items-center justify-center p-6 gap-4 text-[#0B2239]">
      <EduOSLogo variant="gateway" subtitle="Restoring Verified Institutional Session" />
      <div className="w-8 h-8 rounded-full border-4 border-[#0D9488] border-t-transparent animate-spin" />
    </div>
  );

  const renderParentPortal = (activeParentRoute: ParentRoutePath) => {
    if (!authChecked || isTenantLoading) {
      return renderAuthLoadingGate();
    }
    if (currentUser?.role !== 'parent' || linkedParentStudents.length === 0) {
      return <Navigate to="/parent" replace />;
    }
    return (
      <ParentLayout
        parentUser={currentUser}
        student={linkedParentStudents[0]}
        linkedStudents={linkedParentStudents}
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
        onLogout={() => void handlePortalLogout('/parent')}
      />
    );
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

      <Routes>
        <Route path="/" element={<HomePage institutions={institutions} onNavigate={navigate} />} />
        <Route path="/portals" element={<PortalSelectionPage onNavigate={navigate} />} />
        <Route
          path="/request-access"
          element={
            <RequestInstitutionAccessPage
              onNavigate={navigate}
              onSubmitRequest={handleSubmitInstitutionRequest}
            />
          }
        />
        <Route
          path="/book-demo"
          element={
            <CommercialInquiryPage
              kind="demo"
              onNavigate={navigate}
              onSubmitInquiry={handleSubmitInquiry}
            />
          }
        />
        <Route
          path="/contact-sales"
          element={
            <CommercialInquiryPage
              kind="sales"
              onNavigate={navigate}
              onSubmitInquiry={handleSubmitInquiry}
            />
          }
        />

        <Route path="/super-admin" element={<Navigate to="/" replace />} />
        <Route path="/super-admin/*" element={<Navigate to="/" replace />} />
        <Route
          path="/platform-admin"
          element={
            !platformAdminSession ? (
              <PlatformAdminGateway onAuthenticated={setPlatformAdminSession} />
            ) : (
              <PlatformAdminLayout
                adminUsername={platformAdminSession.username}
                authToken={platformAdminSession.token}
                institutions={platformOverview.institutions}
                requests={platformOverview.requests}
                inquiries={platformOverview.inquiries}
                users={platformOverview.users}
                attendance={platformOverview.attendance}
                knowledgeDocs={knowledgeDocs}
                quizHistory={platformOverview.quizHistory}
                auditLogs={platformOverview.auditLogs}
                onApproveRequest={handleApproveInstitutionRequest}
                onRejectRequest={handleRejectInstitutionRequest}
                onToggleInstitutionStatus={handleToggleInstitutionStatus}
                onUpdateInstitutionSubscription={handleUpdateInstitutionSubscription}
                onUpdateInquiryStatus={handleUpdateInquiryStatus}
                onAppendAudit={(action, target) =>
                  appendPlatformAudit(platformAdminSession.username, action, target)
                }
                onLogout={handlePlatformAdminLogout}
              />
            )
          }
        />
        <Route path="/platform-admin/*" element={<Navigate to="/platform-admin" replace />} />

        <Route
          path="/student"
          element={
            <StudentGateway
              institutions={institutions}
              onNavigate={navigate}
              onAuthenticateUser={(user, target, token) =>
                void handleAuthenticateUser(user, target, token)
              }
            />
          }
        />
        <Route
          path="/student/dashboard"
          element={
            !authChecked || isTenantLoading ? (
              renderAuthLoadingGate()
            ) : currentUser?.role !== 'student' ? (
              <Navigate to="/student" replace />
            ) : activeTool ? (
              renderPortalToolOverlay()
            ) : (
              <StudentLayout
                user={currentUser}
                institution={activeInstitution}
                courses={tenantCourses}
                subjects={tenantSubjects}
                timetable={tenantTimetable}
                attendance={tenantAttendance}
                onSelfCheckInCheckpoint={(rec) => {
                  const tagged = {
                    ...rec,
                    institutionId: activeInstId,
                    campusId: currentUser.campusId,
                  };
                  setAttendance((prev) => [...prev, tagged]);
                  void persistAttendanceAppend([tagged]);
                  setAttendanceSuccessName(`${currentUser.name} · ${rec.locationName || 'Classroom'}`);
                  setTimeout(() => setAttendanceSuccessName(null), 2500);
                }}
                certificates={tenantCertificates}
                fees={tenantFees}
                assignments={tenantAssignments}
                submissions={tenantSubmissions}
                onAddSubmission={(s) => {
                  const nextScoped = [...tenantSubmissions, { ...s, institutionId: activeInstId }];
                  setSubmissions((prev) => mergeScoped(prev, activeInstId, nextScoped));
                  void persistCollection('submissions', nextScoped);
                }}
                liveClasses={tenantLiveClasses}
                lectures={tenantLectures}
                events={tenantEvents}
                messages={tenantMessages}
                automatedNotifications={tenantNotifications}
                leaveRequests={tenantLeaveRequests}
                onAddLeaveRequest={(lr) => {
                  const nextScoped = [
                    ...tenantLeaveRequests,
                    { ...lr, institutionId: activeInstId },
                  ];
                  setLeaveRequests((prev) => mergeScoped(prev, activeInstId, nextScoped));
                  void persistCollection('leaveRequests', nextScoped);
                }}
                settings={activeSettings}
                documents={tenantKnowledgeDocs}
                quizHistory={tenantQuizHistory}
                onSaveQuizResult={(rec) => {
                  const nextScoped = [
                    { ...rec, institutionId: activeInstId },
                    ...tenantQuizHistory,
                  ];
                  setQuizHistory((prev) => mergeScoped(prev, activeInstId, nextScoped));
                  void persistCollection('quizHistory', nextScoped);
                }}
                onOpenAttendance={() => setActiveTool('attendance')}
                onOpenRegister={() => setActiveTool('register')}
                onLogout={() => void handlePortalLogout('/student')}
                eduos={eduosProps}
              />
            )
          }
        />

        <Route
          path="/teacher"
          element={
            <TeacherGateway
              institutions={institutions}
              onNavigate={navigate}
              onAuthenticateUser={(user, target, token) =>
                void handleAuthenticateUser(user, target, token)
              }
            />
          }
        />
        <Route
          path="/teacher/dashboard"
          element={
            !authChecked || isTenantLoading ? (
              renderAuthLoadingGate()
            ) : currentUser?.role !== 'teacher' ? (
              <Navigate to="/teacher" replace />
            ) : activeTool ? (
              renderPortalToolOverlay()
            ) : (
              <TeacherLayout
                user={currentUser}
                institution={activeInstitution}
                users={tenantUsers}
                courses={tenantCourses}
                subjects={tenantSubjects}
                timetable={tenantTimetable}
                attendance={tenantAttendance}
                onMarkStudentAttendance={(records) => {
                  const tagged = records.map((r) => ({
                    ...r,
                    institutionId: activeInstId,
                    campusId: currentUser.campusId,
                  }));
                  setAttendance((prev) => [...prev, ...tagged]);
                  void persistAttendanceAppend(tagged);
                  setAttendanceSuccessName(`${records.length} Student(s) Verified`);
                  setTimeout(() => setAttendanceSuccessName(null), 2500);
                }}
                assignments={tenantAssignments}
                onAddAssignment={(a) => {
                  const nextScoped = [
                    ...tenantAssignments,
                    { ...a, institutionId: activeInstId, campusId: currentUser.campusId },
                  ];
                  setAssignments((prev) => mergeScoped(prev, activeInstId, nextScoped));
                  void persistCollection('assignments', nextScoped);
                }}
                submissions={tenantSubmissions}
                liveClasses={tenantLiveClasses}
                onAddLiveClass={(lc) => {
                  const nextScoped = [
                    ...tenantLiveClasses,
                    { ...lc, institutionId: activeInstId, campusId: currentUser.campusId },
                  ];
                  setLiveClasses((prev) => mergeScoped(prev, activeInstId, nextScoped));
                  void persistCollection('liveClasses', nextScoped);
                }}
                onUpdateLiveClass={(lc) => {
                  const nextScoped = tenantLiveClasses.map((item) =>
                    item.id === lc.id ? { ...lc, institutionId: activeInstId } : item
                  );
                  setLiveClasses((prev) => mergeScoped(prev, activeInstId, nextScoped));
                  void persistCollection('liveClasses', nextScoped);
                }}
                lectures={tenantLectures}
                onAddLecture={(l) => {
                  const nextScoped = [...tenantLectures, { ...l, institutionId: activeInstId }];
                  setLectures((prev) => mergeScoped(prev, activeInstId, nextScoped));
                  void persistCollection('lectures', nextScoped);
                }}
                payrolls={tenantPayrolls}
                messages={tenantMessages}
                documents={tenantKnowledgeDocs}
                onDocumentsChange={(docs) =>
                  setKnowledgeDocs((prev) => mergeScoped(prev, activeInstId, docs))
                }
                onOpenAttendance={() => setActiveTool('attendance')}
                onOpenGroupScan={() => setActiveTool('group_scan')}
                onOpenRegister={() => setActiveTool('register')}
                onLogout={() => void handlePortalLogout('/teacher')}
                events={tenantEvents}
                eduos={eduosProps}
              />
            )
          }
        />

        <Route
          path="/staff"
          element={
            <StaffGateway
              institutions={institutions}
              onNavigate={navigate}
              onAuthenticateUser={(user, target, token) =>
                void handleAuthenticateUser(user, target, token)
              }
            />
          }
        />
        <Route
          path="/staff/dashboard"
          element={
            !authChecked || isTenantLoading ? (
              renderAuthLoadingGate()
            ) : currentUser?.role !== 'staff' ? (
              <Navigate to="/staff" replace />
            ) : activeTool ? (
              renderPortalToolOverlay()
            ) : (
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
                onUpdateLeaveRequests={(nextScoped) => {
                  setLeaveRequests((prev) => mergeScoped(prev, activeInstId, nextScoped));
                  void persistCollection('leaveRequests', nextScoped);
                }}
                documents={tenantKnowledgeDocs}
                automatedNotifications={tenantNotifications}
                messages={tenantMessages}
                onOpenGateScanner={() => setActiveTool('gate_scanner')}
                onOpenExitScanner={() => setActiveTool('gate_exit_scanner')}
                onOpenAttendance={() => setActiveTool('attendance')}
                onOpenRegister={() => setActiveTool('register')}
                onLogout={() => void handlePortalLogout('/staff')}
                events={tenantEvents}
                timetable={tenantTimetable}
                liveClasses={tenantLiveClasses}
                eduos={eduosProps}
              />
            )
          }
        />

        <Route
          path="/parent"
          element={
            <ParentGateway
              institutions={institutions}
              currentUser={currentUser}
              onNavigate={navigate}
              onAuthenticateParent={(parentSession, token) =>
                void handleAuthenticateUser(parentSession, '/parent/dashboard', token)
              }
            />
          }
        />
        <Route path="/parent/dashboard" element={renderParentPortal('/parent/dashboard')} />
        <Route path="/parent/attendance" element={renderParentPortal('/parent/attendance')} />
        <Route
          path="/parent/academic-progress"
          element={renderParentPortal('/parent/academic-progress')}
        />
        <Route
          path="/parent/notifications"
          element={renderParentPortal('/parent/notifications')}
        />
        <Route path="/parent/profile" element={renderParentPortal('/parent/profile')} />
        <Route
          path="/parent/*"
          element={
            !authChecked || isTenantLoading ? (
              renderAuthLoadingGate()
            ) : currentUser?.role === 'parent' && linkedParentStudents.length > 0 ? (
              <Navigate to="/parent/dashboard" replace />
            ) : (
              <Navigate to="/parent" replace />
            )
          }
        />

        <Route
          path="/admin"
          element={
            <AdminGateway
              institutions={institutions}
              onNavigate={navigate}
              onAuthenticateAdmin={(adminUser, token) =>
                void handleAuthenticateUser(adminUser, '/admin/dashboard', token)
              }
            />
          }
        />
        <Route
          path="/admin/dashboard"
          element={
            !authChecked || isTenantLoading ? (
              renderAuthLoadingGate()
            ) : currentUser?.role !== 'admin' ? (
              <Navigate to="/admin" replace />
            ) : (
              <AdminLayout
                institution={activeInstitution}
                onUpdateInstitution={(updatedInst) => {
                  setInstitutions((prev) =>
                    prev.map((inst) => (inst.id === updatedInst.id ? updatedInst : inst))
                  );
                  void persistInstitutionPatch({
                    name: updatedInst.name,
                    city: updatedInst.city,
                    officialDomain: updatedInst.officialDomain,
                    campuses: updatedInst.campuses,
                    faculties: updatedInst.faculties,
                    departments: updatedInst.departments,
                  });
                }}
                users={tenantUsers}
                attendance={tenantAttendance}
                onUpdateAttendance={(nextScoped) => {
                  setAttendance((prev) => mergeScoped(prev, activeInstId, nextScoped));
                  void persistCollection('attendance', nextScoped);
                }}
                certificates={tenantCertificates}
                payrolls={tenantPayrolls}
                fees={tenantFees}
                authLogs={tenantAuthLogs}
                onUpdateUsers={(nextScoped) => {
                  setUsers((prev) => mergeScoped(prev, activeInstId, nextScoped));
                  void persistCollection('users', nextScoped);
                }}
                onIssueCertificate={(c) => {
                  const nextScoped = [...tenantCertificates, { ...c, institutionId: activeInstId }];
                  setCertificates((prev) => mergeScoped(prev, activeInstId, nextScoped));
                  void persistCollection('certificates', nextScoped);
                }}
                onUpdateCertificates={(nextScoped) => {
                  setCertificates((prev) => mergeScoped(prev, activeInstId, nextScoped));
                  void persistCollection('certificates', nextScoped);
                }}
                onGeneratePayroll={(p) => {
                  const nextScoped = [...tenantPayrolls, { ...p, institutionId: activeInstId }];
                  setPayrolls((prev) => mergeScoped(prev, activeInstId, nextScoped));
                  void persistCollection('payrolls', nextScoped);
                }}
                onProcessFee={(f) => {
                  const tagged = { ...f, institutionId: activeInstId };
                  const nextScoped = tenantFees.some((item) => item.id === tagged.id)
                    ? tenantFees.map((item) => (item.id === tagged.id ? tagged : item))
                    : [...tenantFees, tagged];
                  setFees((prev) => mergeScoped(prev, activeInstId, nextScoped));
                  void persistCollection('fees', nextScoped);
                }}
                onLogout={() => void handlePortalLogout('/admin')}
                assignments={tenantAssignments}
                onUpdateAssignments={(nextScoped) => {
                  setAssignments((prev) => mergeScoped(prev, activeInstId, nextScoped));
                  void persistCollection('assignments', nextScoped);
                }}
                liveClasses={tenantLiveClasses}
                onUpdateLiveClasses={(nextScoped) => {
                  setLiveClasses((prev) => mergeScoped(prev, activeInstId, nextScoped));
                  void persistCollection('liveClasses', nextScoped);
                }}
                events={tenantEvents}
                onUpdateEvents={(nextScoped) => {
                  setEvents((prev) => mergeScoped(prev, activeInstId, nextScoped));
                  void persistCollection('events', nextScoped);
                }}
                messages={tenantMessages}
                onAddMessage={(m) => {
                  const nextScoped = [...tenantMessages, { ...m, institutionId: activeInstId }];
                  setMessages((prev) => mergeScoped(prev, activeInstId, nextScoped));
                  void persistCollection('messages', nextScoped);
                }}
                isCampusMode={isSimulatingCampus}
                onToggleCampus={() => setIsSimulatingCampus(!isSimulatingCampus)}
                courses={tenantCourses}
                onUpdateCourses={(nextScoped) => {
                  setCourses((prev) => mergeScoped(prev, activeInstId, nextScoped));
                  void persistCollection('courses', nextScoped);
                }}
                subjects={tenantSubjects}
                onUpdateSubjects={(nextScoped) => {
                  setSubjects((prev) => mergeScoped(prev, activeInstId, nextScoped));
                  void persistCollection('subjects', nextScoped);
                }}
                timetable={tenantTimetable}
                onUpdateTimetable={(nextScoped) => {
                  setTimetable((prev) => mergeScoped(prev, activeInstId, nextScoped));
                  void persistCollection('timetable', nextScoped);
                }}
                leaveRequests={tenantLeaveRequests}
                onUpdateLeaveRequests={(nextScoped) => {
                  setLeaveRequests((prev) => mergeScoped(prev, activeInstId, nextScoped));
                  void persistCollection('leaveRequests', nextScoped);
                }}
                automatedNotifications={tenantNotifications}
                onSendAutomatedNotification={(records) => {
                  const tagged = records.map((r) => ({ ...r, institutionId: activeInstId }));
                  setNotifications((prev) => [...prev, ...tagged]);
                  void persistNotificationsAppend(tagged);
                }}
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
                onUpdateSettings={(nextSettings) => {
                  const merged = { ...nextSettings, institutionId: activeInstId };
                  setSettingsByInst((prev) => ({
                    ...prev,
                    [activeInstId]: merged,
                  }));
                  void persistSettings(merged);
                }}
                knowledgeDocuments={tenantKnowledgeDocs}
                adminUser={currentUser}
                eduos={eduosProps}
              />
            )
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
};

export default App;
