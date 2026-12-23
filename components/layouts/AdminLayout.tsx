import React, { useState, useMemo } from 'react';
import {
  User,
  AttendanceRecord,
  Certificate,
  Payroll,
  FeeRecord,
  Role,
  Assignment,
  LiveClass,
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
  KnowledgeDocument,
  AttendanceAlertType,
} from '../../types';
import { RegistrationForm } from '../RegistrationForm';
import {
  analyzeStudentDay,
  buildAttendanceTrends,
  DailyIntelligenceStatus,
} from '../../utils/attendanceIntelligence';
import {
  DEFAULT_WHATSAPP_TEMPLATES,
  DEFAULT_EMAIL_TEMPLATES,
  buildBrandedEmailHtml,
  renderAlertTemplate,
} from '../../services/notificationService';
import {
  LayoutDashboard,
  GraduationCap,
  BookOpenCheck,
  Briefcase,
  Activity,
  BarChart3,
  Building2,
  BookOpen,
  Users,
  Settings,
  FileSpreadsheet,
  LogOut,
  Download,
  Menu,
  X,
  Plus,
  Check,
  MapPin,
  ShieldAlert,
  MessageSquare,
  Send,
  CalendarDays,
  Command,
  FolderTree,
  Table,
  Video,
  CheckSquare,
  Printer,
  Copy,
  Mail,
  Camera,
} from 'lucide-react';
import { EduOSLogo } from '../EduOSLogo';
import { EduOSReportHeader, EduOSReportFooter } from '../EduOSReportHeader';
import { EduOSWorkspaceProps } from '../workspace/eduosTypes';
import { AcademicCommandCenter } from '../workspace/AcademicCommandCenter';
import { UniversityStructurePanel } from '../workspace/UniversityStructurePanel';
import { AcademicCalendarHub } from '../workspace/AcademicCalendarHub';
import { GoogleSheetsHub } from '../workspace/GoogleSheetsHub';
import { GoogleClassroomHub } from '../workspace/GoogleClassroomHub';
import { UniversityChatHub } from '../workspace/UniversityChatHub';
import { OnlineMeetHub } from '../workspace/OnlineMeetHub';
import { TasksAndAssignmentsHub } from '../workspace/TasksAndAssignmentsHub';
import { CameraManagementWorkspace } from '../workspace/CameraManagementWorkspace';
import { AcademicManagementWorkspace, AcademicSubTab } from '../workspace/AcademicManagementWorkspace';

export type AdminNavTab =
  | 'dashboard'
  | 'academic_command'
  | 'university_structure'
  | 'academic_calendar'
  | 'semesters_mgmt'
  | 'examinations_mgmt'
  | 'results_approval'
  | 'supplementary_exams'
  | 'promotion_mgmt'
  | 'academic_reports'
  | 'google_sheets'
  | 'classroom_hub'
  | 'university_chat'
  | 'online_meet'
  | 'tasks_hub'
  | 'students'
  | 'teachers'
  | 'staff'
  | 'attendance_analytics'
  | 'cameras'
  | 'attendance_intelligence'
  | 'whatsapp_alerts'
  | 'academic_analytics'
  | 'departments'
  | 'courses'
  | 'user_management'
  | 'system_settings'
  | 'reports';

interface AdminLayoutProps {
  users: User[];
  attendance: AttendanceRecord[];
  onUpdateAttendance: (records: AttendanceRecord[]) => void;
  certificates: Certificate[];
  payrolls: Payroll[];
  fees: FeeRecord[];
  authLogs: AuthLog[];
  onUpdateUsers: (users: User[]) => void;
  onIssueCertificate: (cert: Certificate) => void;
  onUpdateCertificates: (certs: Certificate[]) => void;
  onGeneratePayroll: (pay: Payroll) => void;
  onProcessFee: (fee: FeeRecord) => void;
  onLogout: () => void;
  assignments: Assignment[];
  onUpdateAssignments: (a: Assignment[]) => void;
  liveClasses: LiveClass[];
  onUpdateLiveClasses: (lc: LiveClass[]) => void;
  events: InstituteEvent[];
  onUpdateEvents: (evs: InstituteEvent[]) => void;
  messages: SystemMessage[];
  onAddMessage: (msg: SystemMessage) => void;
  isCampusMode: boolean;
  onToggleCampus: () => void;
  courses: Course[];
  onUpdateCourses: (c: Course[]) => void;
  subjects: Subject[];
  onUpdateSubjects: (s: Subject[]) => void;
  timetable: TimetableEntry[];
  onUpdateTimetable: (t: TimetableEntry[]) => void;
  leaveRequests: LeaveRequest[];
  onUpdateLeaveRequests: (lr: LeaveRequest[]) => void;
  automatedNotifications: AutomatedNotification[];
  onSendAutomatedNotification?: (records: AutomatedNotification[]) => void;
  onDispatchAlert?: (
    student: User,
    alertType: AttendanceAlertType,
    customMessage?: string
  ) => Promise<void>;
  settings: InstituteSettings;
  onUpdateSettings: (s: InstituteSettings) => void;
  knowledgeDocuments?: KnowledgeDocument[];
  institution?: Institution;
  onUpdateInstitution?: (inst: Institution) => void;
  adminUser?: User;
  eduos?: EduOSWorkspaceProps;
}

const ADMIN_NAV: { id: AdminNavTab; label: string; icon: React.ReactNode }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4 shrink-0" /> },
  { id: 'academic_command', label: 'Academic Command', icon: <Command className="w-4 h-4 shrink-0" /> },
  { id: 'university_structure', label: 'University Structure', icon: <FolderTree className="w-4 h-4 shrink-0" /> },
  { id: 'academic_calendar', label: 'Academic Calendar', icon: <CalendarDays className="w-4 h-4 shrink-0" /> },
  { id: 'semesters_mgmt', label: 'Semester Management', icon: <CalendarDays className="w-4 h-4 shrink-0" /> },
  { id: 'examinations_mgmt', label: 'Examinations', icon: <BookOpenCheck className="w-4 h-4 shrink-0" /> },
  { id: 'results_approval', label: 'Results Approval', icon: <CheckSquare className="w-4 h-4 shrink-0" /> },
  { id: 'supplementary_exams', label: 'Supplementary Exams', icon: <Activity className="w-4 h-4 shrink-0" /> },
  { id: 'promotion_mgmt', label: 'Promotion Management', icon: <GraduationCap className="w-4 h-4 shrink-0" /> },
  { id: 'academic_reports', label: 'Academic Reports', icon: <BarChart3 className="w-4 h-4 shrink-0" /> },
  { id: 'google_sheets', label: 'Google Sheets Sync', icon: <Table className="w-4 h-4 shrink-0" /> },
  { id: 'classroom_hub', label: 'Classroom Hub', icon: <BookOpen className="w-4 h-4 shrink-0" /> },
  { id: 'university_chat', label: 'University Chat', icon: <MessageSquare className="w-4 h-4 shrink-0" /> },
  { id: 'online_meet', label: 'Google Meet Classes', icon: <Video className="w-4 h-4 shrink-0" /> },
  { id: 'tasks_hub', label: 'Tasks & Deadlines', icon: <CheckSquare className="w-4 h-4 shrink-0" /> },
  { id: 'students', label: 'Students', icon: <GraduationCap className="w-4 h-4 shrink-0" /> },
  { id: 'teachers', label: 'Teachers', icon: <BookOpenCheck className="w-4 h-4 shrink-0" /> },
  { id: 'staff', label: 'Staff', icon: <Briefcase className="w-4 h-4 shrink-0" /> },
  { id: 'attendance_intelligence', label: 'Attendance Intelligence', icon: <ShieldAlert className="w-4 h-4 shrink-0" /> },
  { id: 'attendance_analytics', label: 'Attendance Analytics', icon: <Activity className="w-4 h-4 shrink-0" /> },
  { id: 'cameras', label: 'Cameras & Hubs', icon: <Camera className="w-4 h-4 shrink-0" /> },
  { id: 'whatsapp_alerts', label: 'Parent Alerts & WhatsApp', icon: <MessageSquare className="w-4 h-4 shrink-0" /> },
  { id: 'academic_analytics', label: 'Academic Analytics', icon: <BarChart3 className="w-4 h-4 shrink-0" /> },
  { id: 'departments', label: 'Departments', icon: <Building2 className="w-4 h-4 shrink-0" /> },
  { id: 'courses', label: 'Courses', icon: <BookOpen className="w-4 h-4 shrink-0" /> },
  { id: 'user_management', label: 'User Management', icon: <Users className="w-4 h-4 shrink-0" /> },
  { id: 'system_settings', label: 'System Settings', icon: <Settings className="w-4 h-4 shrink-0" /> },
  { id: 'reports', label: 'Reports', icon: <FileSpreadsheet className="w-4 h-4 shrink-0" /> },
];

export const AdminLayout: React.FC<AdminLayoutProps> = ({
  users = [],
  attendance = [],
  certificates = [],
  payrolls = [],
  fees = [],
  authLogs = [],
  onUpdateUsers,
  onIssueCertificate,
  onUpdateCertificates,
  onGeneratePayroll,
  onProcessFee,
  onLogout,
  assignments = [],
  liveClasses = [],
  events = [],
  onUpdateEvents,
  messages = [],
  onAddMessage,
  isCampusMode,
  onToggleCampus,
  courses = [],
  onUpdateCourses,
  subjects = [],
  onUpdateSubjects,
  timetable = [],
  onUpdateTimetable,
  leaveRequests = [],
  onUpdateLeaveRequests,
  automatedNotifications = [],
  onSendAutomatedNotification,
  onDispatchAlert,
  settings,
  onUpdateSettings,
  knowledgeDocuments = [],
  institution,
  onUpdateInstitution,
  adminUser,
  eduos,
}) => {
  const todayStr = new Date().toISOString().split('T')[0];
  const [tab, setTab] = useState<AdminNavTab>('dashboard');
  const [userMgmtSubTab, setUserMgmtSubTab] = useState<'directory' | 'finance' | 'certificates'>('directory');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [isAddingUser, setIsAddingUser] = useState<Role | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const [attFilterType, setAttFilterType] = useState<'daily' | 'monthly' | 'yearly'>('daily');
  const [attFilterDate, setAttFilterDate] = useState(todayStr);
  const [attFilterMonth, setAttFilterMonth] = useState(todayStr.substring(0, 7));
  const [attFilterYear, setAttFilterYear] = useState(todayStr.substring(0, 4));
  const [selectedStudentModal, setSelectedStudentModal] = useState<User | null>(null);

  const [intelDate, setIntelDate] = useState(todayStr);
  const [intelStatusFilter, setIntelStatusFilter] = useState<'ALL' | DailyIntelligenceStatus>('ALL');
  const [intelLocationFilter, setIntelLocationFilter] = useState<string>('ALL');
  const [expandedAuditStudentId, setExpandedAuditStudentId] = useState<string | null>(null);
  const [trendRange, setTrendRange] = useState<'daily' | 'weekly' | 'monthly'>('daily');

  const [customAlertTargetId, setCustomAlertTargetId] = useState<string>('ALL');
  const [customAlertMessage, setCustomAlertMessage] = useState('');
  const [isSendingAlert, setIsSendingAlert] = useState(false);
  const [sendingStudentId, setSendingStudentId] = useState<string | null>(null);

  const [issuingCertToStudent, setIssuingCertToStudent] = useState<User | null>(null);
  const [certTitle, setCertTitle] = useState('');
  const [certDate, setCertDate] = useState(todayStr);
  const [certDesc, setCertDesc] = useState('');

  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [editingTimetable, setEditingTimetable] = useState<TimetableEntry | null>(null);

  const [broadcastContent, setBroadcastContent] = useState('');
  const [broadcastTarget, setBroadcastTarget] = useState<Role | 'all'>('all');
  const [noticeBanner, setNoticeBanner] = useState<string | null>(null);

  const [eventTitle, setEventTitle] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [eventType, setEventType] = useState<'holiday' | 'exam' | 'workshop'>('workshop');

  const [showChallanForm, setShowChallanForm] = useState(false);
  const [challanStudentId, setChallanStudentId] = useState('');
  const [challanAmount, setChallanAmount] = useState('5000');
  const [challanMonth, setChallanMonth] = useState('September 2025');

  const [selectedCampusId, setSelectedCampusId] = useState<string>('ALL');
  const [newCampusName, setNewCampusName] = useState('');
  const [newCampusCity, setNewCampusCity] = useState('');
  const [selectedEmailTemplate, setSelectedEmailTemplate] = useState<keyof typeof DEFAULT_EMAIL_TEMPLATES>('attendance_report');
  const [emailHtmlCopied, setEmailHtmlCopied] = useState(false);

  const notify = (msg: string) => {
    setNoticeBanner(msg);
    setTimeout(() => setNoticeBanner(null), 4000);
  };

  const scopedUsers = useMemo(
    () =>
      selectedCampusId === 'ALL'
        ? users
        : users.filter((u) => !u.campusId || u.campusId === selectedCampusId),
    [users, selectedCampusId]
  );

  const studentsList = useMemo(() => scopedUsers.filter((u) => u.role === 'student'), [scopedUsers]);
  const teachersList = useMemo(() => scopedUsers.filter((u) => u.role === 'teacher'), [scopedUsers]);
  const staffList = useMemo(() => scopedUsers.filter((u) => u.role === 'staff'), [scopedUsers]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedUsers.filter(
      (u) =>
        !q ||
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.rollNo || '').toLowerCase().includes(q)
    );
  }, [scopedUsers, searchQuery]);

  const filteredAttendance = useMemo(() => {
    return attendance.filter((a) => {
      if (attFilterType === 'daily') return a.date === attFilterDate;
      if (attFilterType === 'monthly') return a.date.startsWith(attFilterMonth);
      if (attFilterType === 'yearly') return a.date.startsWith(attFilterYear);
      return false;
    });
  }, [attendance, attFilterType, attFilterDate, attFilterMonth, attFilterYear]);

  const attendanceTodayRate = useMemo(() => {
    const activeStudents = studentsList.filter((s) => s.status !== 'withdrawn');
    if (activeStudents.length === 0) return 0;
    const presentIds = new Set(
      attendance
        .filter((a) => a.date === todayStr && (a.status === 'present' || a.status === 'in-class'))
        .map((a) => a.userId)
    );
    return Math.round((activeStudents.filter((s) => presentIds.has(s.id)).length / activeStudents.length) * 100);
  }, [studentsList, attendance, todayStr]);

  const activeStudentsList = useMemo(
    () => studentsList.filter((s) => s.status !== 'withdrawn'),
    [studentsList]
  );

  const dayAnalyses = useMemo(
    () =>
      activeStudentsList.map((student) =>
        analyzeStudentDay(
          student,
          intelDate,
          attendance,
          timetable,
          subjects,
          automatedNotifications
        )
      ),
    [activeStudentsList, intelDate, attendance, timetable, subjects, automatedNotifications]
  );

  const attendanceTrends = useMemo(
    () =>
      buildAttendanceTrends(
        activeStudentsList,
        attendance,
        timetable,
        subjects,
        automatedNotifications
      ),
    [activeStudentsList, attendance, timetable, subjects, automatedNotifications]
  );

  const filteredAnalyses = useMemo(() => {
    return dayAnalyses.filter((a) => {
      if (intelStatusFilter !== 'ALL' && a.status !== intelStatusFilter) return false;
      if (intelLocationFilter !== 'ALL') {
        const loc = (a.lastSeen?.locationName || '').toLowerCase();
        if (!loc.includes(intelLocationFilter.toLowerCase())) return false;
      }
      return true;
    });
  }, [dayAnalyses, intelStatusFilter, intelLocationFilter]);

  const channelToggles = settings.notificationChannels || {
    inApp: true,
    email: true,
    sms: false,
    whatsapp: true,
  };

  const whatsappConfig = settings.whatsappConfig || {
    enabled: false,
    phoneNumberId: '',
    businessAccountId: '',
    accessToken: '',
    templates: DEFAULT_WHATSAPP_TEMPLATES,
  };

  const handleDispatchStudentReport = async (analysis: ReturnType<typeof analyzeStudentDay>) => {
    setSendingStudentId(analysis.student.id);
    const tpl = whatsappConfig.templates?.attendance_report || DEFAULT_WHATSAPP_TEMPLATES.attendance_report;
    const msg = renderAlertTemplate(tpl, {
      institution: institution?.shortCode || 'CAMPUS',
      student: analysis.student.name,
      rollNo: analysis.student.rollNo || analysis.student.id,
      status: analysis.status,
      arrival: analysis.arrivalTime ? new Date(analysis.arrivalTime).toLocaleTimeString() : 'Not Scanned',
      attendedCount: analysis.attendedSubjects.length,
      lastSeen: analysis.lastSeen?.locationName || 'Not Recorded',
      time: new Date().toLocaleTimeString(),
      subject: analysis.missedSubjects[0]?.subjectTitle || 'Scheduled Lectures',
      classroom: analysis.missedSubjects[0]?.classroom || 'Campus',
      gate: analysis.gateName || 'Main Gate',
    });

    if (onDispatchAlert) {
      await onDispatchAlert(analysis.student, 'attendance_report', msg);
    } else if (onSendAutomatedNotification) {
      onSendAutomatedNotification([
        {
          id: `rep-${Date.now()}-${analysis.student.id}`,
          institutionId: institution?.id,
          userId: analysis.student.id,
          studentName: analysis.student.name,
          recipientPhone: analysis.student.parentPhone || analysis.student.phone || 'N/A',
          recipientEmail: analysis.student.parentEmail || analysis.student.email,
          channel: 'whatsapp',
          alertType: 'attendance_report',
          deliveryProvider: 'Campus Dispatch',
          message: msg,
          timestamp: new Date().toISOString(),
          status: 'sent',
        },
      ]);
    }
    setSendingStudentId(null);
    notify(`Parent report dispatched for ${analysis.student.name}.`);
  };

  const handleSendCustomParentAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customAlertMessage.trim()) return;
    setIsSendingAlert(true);
    const targets =
      customAlertTargetId === 'ALL'
        ? activeStudentsList
        : activeStudentsList.filter((s) => s.id === customAlertTargetId);

    for (const student of targets) {
      if (onDispatchAlert) {
        await onDispatchAlert(student, 'general', customAlertMessage.trim());
      } else if (onSendAutomatedNotification) {
        onSendAutomatedNotification([
          {
            id: `gen-${Date.now()}-${student.id}`,
            institutionId: institution?.id,
            userId: student.id,
            studentName: student.name,
            recipientPhone: student.parentPhone || student.phone || 'N/A',
            recipientEmail: student.parentEmail || student.email,
            channel: channelToggles.whatsapp ? 'whatsapp' : 'in_app',
            alertType: 'general',
            deliveryProvider: 'Campus Alert Engine',
            message: customAlertMessage.trim(),
            timestamp: new Date().toISOString(),
            status: 'sent',
          },
        ]);
      }
    }
    setIsSendingAlert(false);
    setCustomAlertMessage('');
    notify(`Alert dispatched to ${targets.length} parent recipient(s).`);
  };

  const handleDeleteUser = (id: string) => {
    if (window.confirm('Permanently remove this user from EduOS systems?')) {
      onUpdateUsers(users.filter((u) => u.id !== id));
    }
  };

  const handleWithdrawUser = (id: string) => {
    if (window.confirm('Mark student as WITHDRAWN? This removes them from their course and semester.')) {
      onUpdateUsers(
        users.map((u) =>
          u.id === id ? { ...u, status: 'withdrawn', course: undefined, semester: undefined } : u
        )
      );
    }
  };

  const exportAttendanceCSV = () => {
    const periodLabel =
      attFilterType === 'daily' ? attFilterDate : attFilterType === 'monthly' ? attFilterMonth : attFilterYear;
    const csvRows = [
      ['Student Name', 'Roll No', 'Course', 'Days Present', 'Days Absent', 'Days Leave', 'Period'],
      ...users
        .filter((u) => u.role === 'student')
        .map((u) => {
          const userAttendance = filteredAttendance.filter((a) => a.userId === u.id);
          const present = userAttendance.filter((a) => a.status === 'present' || a.status === 'in-class').length;
          const absent = userAttendance.filter((a) => a.status === 'absent').length;
          const leave = userAttendance.filter((a) => a.status === 'leave').length;
          return [`"${u.name}"`, u.rollNo || 'N/A', u.course || 'N/A', present, absent, leave, periodLabel];
        }),
    ];

    const csvContent = csvRows.map((e) => e.join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `eduos_attendance_${attFilterType}_${periodLabel}.csv`;
    link.click();
  };

  const exportFinanceCSV = () => {
    const rows = [
      ['Type', 'Member Name', 'Month', 'Amount (PKR)', 'Status'],
      ...fees.map((f) => {
        const s = users.find((u) => u.id === f.studentId);
        return ['Student Fee', `"${s?.name || 'Unknown'}"`, f.month, f.amount, f.status];
      }),
      ...payrolls.map((p) => {
        const st = users.find((u) => u.id === p.userId);
        return ['Payroll', `"${st?.name || 'Unknown'}"`, p.month, p.amount, p.status];
      }),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `eduos_finance_report_${todayStr}.csv`;
    link.click();
  };

  const handleAddEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventTitle || !eventDate) return;
    onUpdateEvents([
      ...events,
      {
        id: Date.now().toString(),
        title: eventTitle,
        date: eventDate,
        description: 'Scheduled by Administrator',
        type: eventType,
      },
    ]);
    setEventTitle('');
    setEventDate('');
  };

  const handleSendBroadcast = (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastContent.trim()) return;
    onAddMessage({
      id: Date.now().toString(),
      senderId: 'admin',
      receiverRole: broadcastTarget,
      content: broadcastContent.trim(),
      timestamp: new Date().toISOString(),
    });
    setBroadcastContent('');
    notify(`Broadcast dispatched to ${broadcastTarget}.`);
  };

  const handleDispatchChallan = () => {
    if (!challanStudentId || !challanAmount) return;
    onProcessFee({
      id: Date.now().toString(),
      studentId: challanStudentId,
      amount: parseInt(challanAmount, 10) || 0,
      month: challanMonth,
      status: 'pending',
    });

    const student = users.find((u) => u.id === challanStudentId);
    if (student) {
      onAddMessage({
        id: `msg-${Date.now()}`,
        senderId: 'admin',
        receiverRole: 'all',
        content: `Fee challan for ${challanMonth} (PKR ${challanAmount}) issued to ${student.name}.`,
        timestamp: new Date().toISOString(),
      });
    }
    setShowChallanForm(false);
    notify('Challan dispatched and student notified.');
  };

  const handleIssueCertSubmit = (studentOverride?: User, titleOverride?: string) => {
    const student = studentOverride || issuingCertToStudent;
    const title = titleOverride || certTitle;
    if (!student || !title) return;

    onIssueCertificate({
      id: `CERT-${Date.now()}`,
      studentId: student.id,
      title,
      issueDate: certDate,
      url: `https://eduos.cloud/verify/${Date.now()}`,
      description: certDesc || `Official Course Completion Certificate for ${title}`,
    });

    onAddMessage({
      id: `msg-cert-${Date.now()}`,
      senderId: 'admin',
      receiverRole: 'all',
      content: `Certificate for "${title}" has been awarded to ${student.name}.`,
      timestamp: new Date().toISOString(),
    });

    if (!studentOverride) {
      setIssuingCertToStudent(null);
      setCertTitle('');
      setCertDesc('');
      notify('Certificate issued successfully.');
    }
  };

  const renderRoleUserTable = (roleFilter: Role, title: string, addRole: Role) => {
    const list = filteredUsers.filter((u) => u.role === roleFilter);
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
            <p className="text-sm text-slate-500">
              {list.length} {roleFilter} accounts registered across institute departments.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="text"
              placeholder={`Search ${roleFilter}s...`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="px-3.5 py-2 bg-white border border-slate-200 rounded-lg text-sm outline-none focus:border-[#0D9488]"
            />
            <button
              onClick={() => setIsAddingUser(addRole)}
              className="px-4 py-2 bg-[#0B2239] hover:bg-[#13406C] text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" /> Add {addRole}
            </button>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500">
              <tr>
                <th className="px-5 py-3">User</th>
                <th className="px-5 py-3">Department / Course</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {list.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50">
                  <td className="px-5 py-3.5 flex items-center gap-3">
                    <img
                      src={u.pic || `https://ui-avatars.com/api/?name=${encodeURIComponent(u.name)}`}
                      alt={u.name}
                      className="w-9 h-9 rounded-lg object-cover border border-slate-200 shrink-0"
                    />
                    <div>
                      <button
                        onClick={() => setSelectedStudentModal(u)}
                        className="font-semibold text-[#0B2239] hover:text-[#0D9488] text-left"
                      >
                        {u.name}
                      </button>
                      <p className="text-xs text-slate-400">
                        {u.email} {u.rollNo ? `· ${u.rollNo}` : ''}
                      </p>
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-slate-700">
                    {u.course || 'General'} {u.semester ? `· ${u.semester}` : ''}
                  </td>
                  <td className="px-5 py-3.5 text-xs font-bold uppercase">
                    <span className={u.status === 'withdrawn' ? 'text-red-600' : 'text-emerald-700'}>
                      {u.status || 'active'}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-right space-x-3 whitespace-nowrap">
                    <button
                      onClick={() => setEditingUser(u)}
                      className="text-xs font-semibold text-blue-600 hover:underline"
                    >
                      Edit
                    </button>
                    {u.role === 'student' && u.status !== 'withdrawn' && (
                      <>
                        <button
                          onClick={() => setIssuingCertToStudent(u)}
                          className="text-xs font-semibold text-emerald-700 hover:underline"
                        >
                          Certificate
                        </button>
                        <button
                          onClick={() => handleWithdrawUser(u.id)}
                          className="text-xs font-semibold text-amber-600 hover:underline"
                        >
                          Withdraw
                        </button>
                      </>
                    )}
                    <button
                      onClick={() => handleDeleteUser(u.id)}
                      className="text-xs font-semibold text-red-600 hover:underline"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
              {list.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-5 py-10 text-center text-sm text-slate-400">
                    No {roleFilter} accounts found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  const activeLabel = ADMIN_NAV.find((i) => i.id === tab)?.label || 'Dashboard';

  return (
    <div className="min-h-screen w-full bg-[#F4F7FA] text-[#0B2239] flex flex-col lg:flex-row">
      {/* Mobile Header */}
      <div className="lg:hidden bg-[#0B2239] text-white px-4 py-3 flex items-center justify-between sticky top-0 z-40 print:hidden">
        <EduOSLogo variant="compact" darkSurface={true} subtitle="Admin Control Center" />
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="p-2 rounded-lg hover:bg-white/10"
          aria-label="Toggle navigation"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Standalone Executive Control Sidebar (NO role switcher buttons) */}
      <aside
        className={`${
          mobileMenuOpen ? 'fixed inset-0 z-50 flex' : 'hidden'
        } lg:flex lg:w-64 lg:shrink-0 flex-col bg-[#0B2239] text-slate-200 border-r border-[#071729] print:hidden`}
      >
        <div className="px-5 py-5 border-b border-white/10 flex items-center justify-between gap-2">
          <div className="min-w-0 space-y-1.5">
            <EduOSLogo
              variant="compact"
              darkSurface={true}
              subtitle={institution?.shortCode ? `${institution.shortCode} · Admin Portal` : 'University Admin'}
            />
            <p className="text-[11px] text-slate-300 truncate pl-0.5">
              {institution?.name || 'Institute Governance'}
            </p>
          </div>
          {mobileMenuOpen && (
            <button onClick={() => setMobileMenuOpen(false)} className="lg:hidden p-1.5 text-slate-400">
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {ADMIN_NAV.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setTab(item.id);
                  setIsAddingUser(null);
                  setEditingUser(null);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#0D9488] text-white font-semibold shadow-sm'
                    : 'text-slate-300 hover:bg-[#0F2C4A] hover:text-white'
                }`}
              >
                {item.icon}
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10">
          <button
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-[#0F2C4A] hover:bg-red-600 text-slate-200 hover:text-white text-xs font-semibold transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out of Admin Portal
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-slate-200 px-6 lg:px-10 h-16 flex items-center justify-between gap-4 sticky top-0 z-30 print:hidden">
          <div className="flex items-center gap-2 text-sm min-w-0">
            <span className="text-slate-400 font-medium whitespace-nowrap truncate max-w-[200px]">
              {institution?.name || 'Control Center'}
            </span>
            <span className="text-slate-300">/</span>
            <span className="font-bold text-[#0B2239] truncate">{activeLabel}</span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {institution && institution.campuses.length > 0 && (
              <select
                value={selectedCampusId}
                onChange={(e) => setSelectedCampusId(e.target.value)}
                aria-label="Filter by campus"
                className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700"
              >
                <option value="ALL">All Campuses ({institution.campuses.length})</option>
                {institution.campuses.map((camp) => (
                  <option key={camp.id} value={camp.id}>
                    {camp.name}
                  </option>
                ))}
              </select>
            )}
            <button
              onClick={onToggleCampus}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition-colors whitespace-nowrap ${
                isCampusMode
                  ? 'bg-teal-50 border-teal-300 text-[#0D9488]'
                  : 'bg-slate-50 border-slate-200 text-slate-600'
              }`}
            >
              <MapPin className="w-3.5 h-3.5" />
              {isCampusMode ? 'GPS: Simulation' : 'GPS: Live'}
            </button>
            <button
              onClick={() => setTab('user_management')}
              className="px-4 py-2 bg-[#0B2239] hover:bg-[#13406C] text-white rounded-lg text-xs font-semibold whitespace-nowrap"
            >
              Manage Accounts
            </button>
          </div>
        </header>

        {noticeBanner && (
          <div className="mx-6 lg:mx-10 mt-4 p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold">
            {noticeBanner}
          </div>
        )}

        {selectedStudentModal && (
          <div className="fixed inset-0 z-[250] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white w-full max-w-md rounded-2xl p-8 border border-slate-200 relative">
              <button
                onClick={() => setSelectedStudentModal(null)}
                className="absolute top-4 right-4 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
              <div className="text-center">
                <img
                  src={selectedStudentModal.pic || `https://ui-avatars.com/api/?name=${encodeURIComponent(selectedStudentModal.name)}`}
                  alt={selectedStudentModal.name}
                  className="w-24 h-24 rounded-2xl object-cover mx-auto mb-4 border border-slate-200"
                />
                <h3 className="text-xl font-bold text-slate-900">{selectedStudentModal.name}</h3>
                <p className="text-xs font-mono text-amber-600 mt-1">
                  {selectedStudentModal.rollNo || selectedStudentModal.role.toUpperCase()}
                </p>
                <div className="mt-6 space-y-2 text-left bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
                  <div className="flex justify-between py-1 border-b border-slate-200">
                    <span className="text-slate-500">Course</span>
                    <span className="font-semibold text-slate-900">{selectedStudentModal.course || 'N/A'}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-200">
                    <span className="text-slate-500">Semester</span>
                    <span className="font-semibold text-slate-900">{selectedStudentModal.semester || 'N/A'}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-200">
                    <span className="text-slate-500">Email</span>
                    <span className="font-semibold text-slate-900">{selectedStudentModal.email}</span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-slate-500">Status</span>
                    <span className="font-bold uppercase text-emerald-700">
                      {selectedStudentModal.status || 'active'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {issuingCertToStudent && (
          <div className="fixed inset-0 z-[250] bg-black/50 flex items-center justify-center p-4 backdrop-blur-sm">
            <div className="bg-white w-full max-w-lg rounded-2xl p-8 border border-slate-200 space-y-4">
              <h3 className="text-xl font-bold text-slate-900">Issue Official Certificate</h3>
              <p className="text-sm text-slate-500">
                Recipient: <span className="font-semibold text-slate-900">{issuingCertToStudent.name}</span>
              </p>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Certificate Title</label>
                  <input
                    type="text"
                    className="w-full p-2.5 border border-slate-200 rounded-lg text-sm"
                    placeholder="e.g. Full Stack Web Development"
                    value={certTitle}
                    onChange={(e) => setCertTitle(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Issue Date</label>
                  <input
                    type="date"
                    className="w-full p-2.5 border border-slate-200 rounded-lg text-sm"
                    value={certDate}
                    onChange={(e) => setCertDate(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Description</label>
                  <textarea
                    className="w-full p-2.5 border border-slate-200 rounded-lg text-sm h-20"
                    placeholder="Achievement notes..."
                    value={certDesc}
                    onChange={(e) => setCertDesc(e.target.value)}
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  onClick={() => setIssuingCertToStudent(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-500"
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleIssueCertSubmit()}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold"
                >
                  Confirm & Issue
                </button>
              </div>
            </div>
          </div>
        )}

        <main className="flex-1 p-6 lg:p-10 max-w-6xl w-full mx-auto space-y-8">
          {(isAddingUser || editingUser) && (
            <div className="bg-white p-6 border border-slate-200 rounded-xl">
              <RegistrationForm
                role={isAddingUser || editingUser?.role || 'student'}
                initialData={editingUser || undefined}
                courses={courses}
                campuses={institution?.campuses}
                students={studentsList}
                includeCredentials={true}
                onSubmit={(data) => {
                  if (editingUser) {
                    onUpdateUsers(
                      users.map((u) =>
                        u.id === editingUser.id
                          ? {
                              ...u,
                              ...data,
                              password: data.password ? data.password : u.password,
                              institutionId: institution?.id || u.institutionId,
                            }
                          : u
                      )
                    );
                  } else {
                    onUpdateUsers([
                      ...users,
                      {
                        ...data,
                        id: `${isAddingUser}-${Date.now()}`,
                        institutionId: institution?.id,
                        role: isAddingUser!,
                        profileComplete: true,
                        status: 'active',
                      },
                    ]);
                  }
                  setIsAddingUser(null);
                  setEditingUser(null);
                  notify('Institution user account provisioned.');
                }}
                onCancel={() => {
                  setIsAddingUser(null);
                  setEditingUser(null);
                }}
              />
            </div>
          )}

          {/* ==================== 1. DASHBOARD ==================== */}
          {!isAddingUser && !editingUser && tab === 'dashboard' && (
            <div className="space-y-8">
              <div>
                <h1 className="text-2xl lg:text-3xl font-extrabold text-slate-900 tracking-tight">
                  Institute Control Center
                </h1>
                <p className="text-sm text-slate-500 mt-1">
                  Real-time governance across all students, faculty, support staff, finance, and AI knowledge systems.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
                <button
                  onClick={() => setTab('user_management')}
                  className="bg-white border border-slate-200 rounded-xl p-5 text-left hover:border-[#0D9488] transition-colors"
                >
                  <p className="text-xs font-medium text-slate-500">Total Users</p>
                  <p className="text-3xl font-bold text-[#0B2239] font-mono tabular-nums mt-2">{users.length}</p>
                  <p className="text-xs text-slate-500 mt-2">
                    {studentsList.length} Students · {teachersList.length} Faculty · {staffList.length} Staff
                  </p>
                </button>

                <button
                  onClick={() => setTab('attendance_analytics')}
                  className="bg-white border border-slate-200 rounded-xl p-5 text-left hover:border-[#0D9488] transition-colors"
                >
                  <p className="text-xs font-medium text-slate-500">Attendance Statistics</p>
                  <p className="text-3xl font-bold text-[#0D9488] font-mono tabular-nums mt-2">
                    {attendanceTodayRate}%
                  </p>
                  <p className="text-xs text-slate-500 mt-2">
                    {attendance.filter((a) => a.date === todayStr).length} logs today
                  </p>
                </button>

                <button
                  onClick={() => setTab('academic_analytics')}
                  className="bg-white border border-slate-200 rounded-xl p-5 text-left hover:border-[#0D9488] transition-colors"
                >
                  <p className="text-xs font-medium text-slate-500">Academic Performance</p>
                  <p className="text-3xl font-bold text-[#0B2239] font-mono tabular-nums mt-2">
                    {courses.length} / {subjects.length}
                  </p>
                  <p className="text-xs text-slate-500 mt-2">
                    Programs & Subjects · {certificates.length} Certs
                  </p>
                </button>

                <button
                  onClick={() => setTab('system_settings')}
                  className="bg-white border border-slate-200 rounded-xl p-5 text-left hover:border-[#0D9488] transition-colors"
                >
                  <p className="text-xs font-medium text-slate-500">System Health</p>
                  <p className="text-3xl font-bold text-[#0D9488] font-mono tabular-nums mt-2">
                    {knowledgeDocuments.length} Docs
                  </p>
                  <p className="text-xs text-slate-500 mt-2">
                    {knowledgeDocuments.reduce((a, d) => a + (d.chunkCount || 0), 0)} RAG vectors ·{' '}
                    {isCampusMode ? 'GPS Sim' : 'GPS Live'}
                  </p>
                </button>

                <button
                  onClick={() => setTab('reports')}
                  className="bg-white border border-slate-200 rounded-xl p-5 text-left hover:border-[#0D9488] transition-colors"
                >
                  <p className="text-xs font-medium text-slate-500">Recent Activity</p>
                  <p className="text-3xl font-bold text-[#0B2239] font-mono tabular-nums mt-2">{authLogs.length}</p>
                  <p className="text-xs text-slate-500 mt-2">
                    {leaveRequests.filter((l) => l.status === 'pending').length} pending leaves
                  </p>
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <h2 className="text-base font-bold text-[#0B2239]">Leave Governance Queue</h2>
                  <div className="divide-y divide-slate-100">
                    {leaveRequests.map((lr) => {
                      const applicant = users.find((u) => u.id === lr.userId);
                      return (
                        <div key={lr.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="text-sm font-semibold text-[#0B2239]">
                              {applicant?.name || 'User'} ·{' '}
                              <span className="capitalize text-[#0D9488]">{lr.type}</span>
                            </p>
                            <p className="text-xs text-slate-500">
                              {lr.startDate} to {lr.endDate} — {lr.reason}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            {lr.status === 'pending' ? (
                              <>
                                <button
                                  onClick={() =>
                                    onUpdateLeaveRequests(
                                      leaveRequests.map((item) =>
                                        item.id === lr.id ? { ...item, status: 'approved' } : item
                                      )
                                    )
                                  }
                                  className="px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-semibold flex items-center gap-1"
                                >
                                  <Check className="w-3.5 h-3.5" /> Approve
                                </button>
                                <button
                                  onClick={() =>
                                    onUpdateLeaveRequests(
                                      leaveRequests.map((item) =>
                                        item.id === lr.id ? { ...item, status: 'rejected' } : item
                                      )
                                    )
                                  }
                                  className="px-3 py-1.5 bg-red-600 text-white rounded-lg text-xs font-semibold"
                                >
                                  Reject
                                </button>
                              </>
                            ) : (
                              <span
                                className={`text-xs font-bold uppercase ${
                                  lr.status === 'approved' ? 'text-emerald-700' : 'text-red-600'
                                }`}
                              >
                                {lr.status}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                    {leaveRequests.length === 0 && (
                      <p className="py-6 text-sm text-slate-400">No leave requests submitted.</p>
                    )}
                  </div>
                </div>

                <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <h2 className="text-base font-bold text-slate-900">Authentication Audit Stream</h2>
                  <div className="divide-y divide-slate-100">
                    {authLogs.slice(0, 6).map((l) => (
                      <div key={l.id} className="py-2.5 flex items-center justify-between text-xs">
                        <div>
                          <p className="font-semibold text-slate-900">{l.userName}</p>
                          <p className="text-slate-400 uppercase">{l.role}</p>
                        </div>
                        <span className="font-mono text-slate-500">
                          {new Date(l.timestamp).toLocaleTimeString()}
                        </span>
                      </div>
                    ))}
                    {authLogs.length === 0 && (
                      <p className="py-6 text-sm text-slate-400">No auth activity recorded yet.</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {!isAddingUser && !editingUser && tab === 'students' && renderRoleUserTable('student', 'Students Management', 'student')}
          {!isAddingUser && !editingUser && tab === 'teachers' && renderRoleUserTable('teacher', 'Teachers Management', 'teacher')}
          {!isAddingUser && !editingUser && tab === 'staff' && renderRoleUserTable('staff', 'Staff Management', 'staff')}

          {!isAddingUser && !editingUser && tab === 'attendance_analytics' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-slate-900">Attendance Analytics</h1>
                  <p className="text-sm text-slate-500">Gate entry logs and classroom session tracking.</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex bg-white border border-slate-200 p-1 rounded-lg">
                    {(['daily', 'monthly', 'yearly'] as const).map((t) => (
                      <button
                        key={t}
                        onClick={() => setAttFilterType(t)}
                        className={`px-3 py-1 rounded-md text-xs font-semibold capitalize ${
                          attFilterType === t ? 'bg-slate-900 text-white' : 'text-slate-600'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                  {attFilterType === 'daily' && (
                    <input
                      type="date"
                      value={attFilterDate}
                      onChange={(e) => setAttFilterDate(e.target.value)}
                      className="p-2 bg-white border border-slate-200 rounded-lg text-xs"
                    />
                  )}
                  {attFilterType === 'monthly' && (
                    <input
                      type="month"
                      value={attFilterMonth}
                      onChange={(e) => setAttFilterMonth(e.target.value)}
                      className="p-2 bg-white border border-slate-200 rounded-lg text-xs"
                    />
                  )}
                  {attFilterType === 'yearly' && (
                    <select
                      value={attFilterYear}
                      onChange={(e) => setAttFilterYear(e.target.value)}
                      className="p-2 bg-white border border-slate-200 rounded-lg text-xs"
                    >
                      {[2024, 2025, 2026, 2027].map((y) => (
                        <option key={y} value={y.toString()}>
                          {y}
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    onClick={exportAttendanceCSV}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" /> Export CSV
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                  <h2 className="text-base font-bold text-slate-900">Gate Entry Log</h2>
                  <div className="divide-y divide-slate-100">
                    {filteredAttendance
                      .filter((a) => a.type === 'gate')
                      .map((a) => {
                        const u = users.find((user) => user.id === a.userId);
                        return (
                          <button
                            key={a.id}
                            onClick={() => u && setSelectedStudentModal(u)}
                            className="w-full py-3 flex items-center justify-between text-left hover:bg-slate-50 px-2 rounded"
                          >
                            <div>
                              <p className="font-semibold text-sm text-slate-900">{u?.name || 'Unknown'}</p>
                              <p className="text-xs text-slate-500 font-mono">
                                {a.date} · {a.entryTime ? new Date(a.entryTime).toLocaleTimeString() : 'N/A'}
                              </p>
                            </div>
                            <span className="text-xs font-semibold uppercase text-emerald-700">{a.status}</span>
                          </button>
                        );
                      })}
                    {filteredAttendance.filter((a) => a.type === 'gate').length === 0 && (
                      <p className="py-6 text-sm text-slate-400">No gate records for this period.</p>
                    )}
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                  <h2 className="text-base font-bold text-slate-900">Class Session Log</h2>
                  <div className="divide-y divide-slate-100">
                    {filteredAttendance
                      .filter((a) => a.type === 'class')
                      .map((a) => {
                        const u = users.find((user) => user.id === a.userId);
                        const sub = subjects.find((s) => s.id === a.subjectId);
                        return (
                          <button
                            key={a.id}
                            onClick={() => u && setSelectedStudentModal(u)}
                            className="w-full py-3 flex items-center justify-between text-left hover:bg-slate-50 px-2 rounded"
                          >
                            <div>
                              <p className="font-semibold text-sm text-slate-900">{u?.name || 'Unknown'}</p>
                              <p className="text-xs text-slate-500">
                                {a.date} · {sub?.title || 'Class Session'}
                              </p>
                            </div>
                            <span className="text-xs font-semibold uppercase text-blue-700">{a.status}</span>
                          </button>
                        );
                      })}
                    {filteredAttendance.filter((a) => a.type === 'class').length === 0 && (
                      <p className="py-6 text-sm text-slate-400">No class records for this period.</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {!isAddingUser && !editingUser && tab === 'academic_analytics' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-slate-900">Academic & AI Analytics</h1>
                <p className="text-sm text-slate-500">Enrollment breakdown, financial collections, and RAG corpus telemetry.</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <h2 className="text-base font-bold text-slate-900">Students by Department / Program</h2>
                  <div className="space-y-3">
                    {courses.map((c) => {
                      const count = studentsList.filter((u) => u.course === c.id).length;
                      const totalStudents = Math.max(1, studentsList.length);
                      const pct = Math.round((count / totalStudents) * 100);
                      return (
                        <div key={c.id} className="space-y-1">
                          <div className="flex justify-between text-xs font-semibold text-slate-700">
                            <span>
                              {c.title} ({c.code})
                            </span>
                            <span className="font-mono tabular-nums">
                              {count} ({pct}%)
                            </span>
                          </div>
                          <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                            <div className="h-full bg-[#0D9488] rounded-full" style={{ width: `${Math.max(4, pct)}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <h2 className="text-base font-bold text-slate-900">Institute Performance Metrics</h2>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
                      <p className="text-xs text-slate-500">Paid Fees</p>
                      <p className="text-xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
                        PKR {fees.filter((f) => f.status === 'paid').reduce((s, f) => s + f.amount, 0).toLocaleString()}
                      </p>
                    </div>
                    <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
                      <p className="text-xs text-slate-500">Pending Fees</p>
                      <p className="text-xl font-bold font-mono tabular-nums text-amber-600 mt-1">
                        PKR {fees.filter((f) => f.status === 'pending').reduce((s, f) => s + f.amount, 0).toLocaleString()}
                      </p>
                    </div>
                    <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
                      <p className="text-xs text-slate-500">Knowledge Base</p>
                      <p className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                        {knowledgeDocuments.length} docs
                      </p>
                    </div>
                    <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
                      <p className="text-xs text-slate-500">Assignments / Live</p>
                      <p className="text-xl font-bold font-mono tabular-nums text-blue-700 mt-1">
                        {assignments.length} / {liveClasses.length}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {!isAddingUser && !editingUser && tab === 'departments' && (
            <div className="space-y-8">
              {institution && (
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h2 className="text-xl font-bold text-slate-900">
                        Campuses — {institution.name}
                      </h2>
                      <p className="text-xs text-slate-500">
                        Manage branch campuses inside this {institution.type}. Each campus partitions its own users and schedules.
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {institution.campuses.map((camp) => (
                      <div key={camp.id} className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                        <p className="font-bold text-sm text-slate-900">{camp.name}</p>
                        <p className="text-xs text-slate-500">{camp.city}</p>
                        <p className="text-xs font-mono text-amber-700 pt-1">
                          {users.filter((u) => u.campusId === camp.id).length} assigned users
                        </p>
                      </div>
                    ))}
                  </div>
                  {onUpdateInstitution && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!newCampusName.trim() || !newCampusCity.trim()) return;
                        onUpdateInstitution({
                          ...institution,
                          campuses: [
                            ...institution.campuses,
                            {
                              id: `${institution.id}-${Date.now()}`,
                              name: newCampusName.trim(),
                              city: newCampusCity.trim(),
                            },
                          ],
                        });
                        setNewCampusName('');
                        setNewCampusCity('');
                        notify('New campus added to organization.');
                      }}
                      className="flex flex-wrap gap-3 pt-2 border-t border-slate-100"
                    >
                      <input
                        type="text"
                        required
                        placeholder="Campus name (e.g. Campus D · West Wing)"
                        value={newCampusName}
                        onChange={(e) => setNewCampusName(e.target.value)}
                        className="flex-1 min-w-[200px] p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                      />
                      <input
                        type="text"
                        required
                        placeholder="City"
                        value={newCampusCity}
                        onChange={(e) => setNewCampusCity(e.target.value)}
                        className="w-40 p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                      />
                      <button
                        type="submit"
                        className="px-4 py-2.5 bg-slate-900 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add Campus
                      </button>
                    </form>
                  )}
                </div>
              )}

              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h1 className="text-xl font-bold text-slate-900">Academic Departments & Programs</h1>
                    <p className="text-xs text-slate-500">Create, edit, or remove institute degree and diploma departments.</p>
                  </div>
                  <button
                    onClick={() => setEditingCourse({ id: '', title: '', code: '' })}
                    className="px-4 py-2 bg-slate-900 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Department
                  </button>
                </div>

                {editingCourse && (
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex flex-wrap gap-3 items-end">
                    <div className="flex-1 min-w-[200px]">
                      <label className="block text-xs font-semibold text-slate-600 mb-1">Title</label>
                      <input
                        type="text"
                        className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm"
                        value={editingCourse.title}
                        onChange={(e) => setEditingCourse({ ...editingCourse, title: e.target.value })}
                      />
                    </div>
                    <div className="w-32">
                      <label className="block text-xs font-semibold text-slate-600 mb-1">Code</label>
                      <input
                        type="text"
                        className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm"
                        value={editingCourse.code}
                        onChange={(e) => setEditingCourse({ ...editingCourse, code: e.target.value })}
                      />
                    </div>
                    <button
                      onClick={() => {
                        if (editingCourse.id)
                          onUpdateCourses(courses.map((c) => (c.id === editingCourse.id ? editingCourse : c)));
                        else onUpdateCourses([...courses, { ...editingCourse, id: editingCourse.code || Date.now().toString() }]);
                        setEditingCourse(null);
                      }}
                      className="px-4 py-2.5 bg-[#0D9488] hover:bg-teal-700 text-white rounded-lg text-xs font-bold"
                    >
                      Save
                    </button>
                    <button
                      onClick={() => setEditingCourse(null)}
                      className="px-3 py-2.5 text-xs font-semibold text-slate-500"
                    >
                      Cancel
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {courses.map((c) => (
                    <div key={c.id} className="p-4 border border-slate-200 rounded-xl flex items-center justify-between">
                      <div>
                        <p className="font-bold text-sm text-slate-900">{c.title}</p>
                        <p className="text-xs font-mono text-slate-500">{c.code}</p>
                      </div>
                      <div className="flex gap-3">
                        <button onClick={() => setEditingCourse(c)} className="text-xs font-semibold text-blue-600">
                          Edit
                        </button>
                        <button
                          onClick={() => onUpdateCourses(courses.filter((item) => item.id !== c.id))}
                          className="text-xs font-semibold text-red-600"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                <h2 className="text-xl font-bold text-slate-900">Academic Calendar & Exam Events</h2>
                <form onSubmit={handleAddEvent} className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <input
                    type="text"
                    required
                    placeholder="Event title"
                    value={eventTitle}
                    onChange={(e) => setEventTitle(e.target.value)}
                    className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                  />
                  <input
                    type="date"
                    required
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                  />
                  <select
                    value={eventType}
                    onChange={(e) => setEventType(e.target.value as any)}
                    className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                  >
                    <option value="workshop">Workshop</option>
                    <option value="exam">Exam Phase</option>
                    <option value="holiday">Holiday</option>
                  </select>
                  <button
                    type="submit"
                    className="px-4 py-2.5 bg-slate-900 text-white rounded-lg text-xs font-semibold"
                  >
                    Post Event
                  </button>
                </form>

                <div className="divide-y divide-slate-100">
                  {events
                    .slice()
                    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
                    .map((ev) => (
                      <div key={ev.id} className="py-3 flex items-center justify-between text-sm">
                        <div>
                          <p className="font-semibold text-slate-900">{ev.title}</p>
                          <p className="text-xs text-slate-500 capitalize">
                            {ev.type} · <span className="font-mono">{ev.date}</span>
                          </p>
                        </div>
                        <button
                          onClick={() => onUpdateEvents(events.filter((item) => item.id !== ev.id))}
                          className="text-xs font-semibold text-red-600 hover:underline"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          )}

          {!isAddingUser && !editingUser && tab === 'courses' && (
            <div className="space-y-8">
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h1 className="text-xl font-bold text-slate-900">Subjects & Curriculum</h1>
                    <p className="text-xs text-slate-500">Manage course subjects and semester allocations.</p>
                  </div>
                  <button
                    onClick={() =>
                      setEditingSubject({ id: '', courseId: courses[0]?.id || '', title: '', code: '', semester: '1st' })
                    }
                    className="px-4 py-2 bg-slate-900 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Subject
                  </button>
                </div>

                {editingSubject && (
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                    <input
                      type="text"
                      placeholder="Subject Title"
                      className="p-2.5 bg-white border border-slate-200 rounded-lg text-sm"
                      value={editingSubject.title}
                      onChange={(e) => setEditingSubject({ ...editingSubject, title: e.target.value })}
                    />
                    <input
                      type="text"
                      placeholder="Code (CS-101)"
                      className="p-2.5 bg-white border border-slate-200 rounded-lg text-sm"
                      value={editingSubject.code}
                      onChange={(e) => setEditingSubject({ ...editingSubject, code: e.target.value })}
                    />
                    <select
                      className="p-2.5 bg-white border border-slate-200 rounded-lg text-sm"
                      value={editingSubject.courseId}
                      onChange={(e) => setEditingSubject({ ...editingSubject, courseId: e.target.value })}
                    >
                      {courses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.title}
                        </option>
                      ))}
                    </select>
                    <div className="flex gap-2">
                      <button
                        onClick={() => {
                          if (editingSubject.id)
                            onUpdateSubjects(subjects.map((s) => (s.id === editingSubject.id ? editingSubject : s)));
                          else onUpdateSubjects([...subjects, { ...editingSubject, id: Date.now().toString() }]);
                          setEditingSubject(null);
                        }}
                        className="px-4 py-2.5 bg-[#0D9488] hover:bg-teal-700 text-white rounded-lg text-xs font-bold flex-1"
                      >
                        Save
                      </button>
                      <button onClick={() => setEditingSubject(null)} className="px-3 py-2.5 text-xs text-slate-500">
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                <div className="divide-y divide-slate-100">
                  {subjects.map((s) => {
                    const course = courses.find((c) => c.id === s.courseId);
                    return (
                      <div key={s.id} className="py-3 flex items-center justify-between text-sm">
                        <div>
                          <p className="font-semibold text-slate-900">
                            {s.title} <span className="font-mono text-xs text-slate-500">({s.code})</span>
                          </p>
                          <p className="text-xs text-slate-500">
                            {course?.title || s.courseId} · Semester {s.semester}
                          </p>
                        </div>
                        <div className="flex gap-3">
                          <button onClick={() => setEditingSubject(s)} className="text-xs font-semibold text-blue-600">
                            Edit
                          </button>
                          <button
                            onClick={() => onUpdateSubjects(subjects.filter((item) => item.id !== s.id))}
                            className="text-xs font-semibold text-red-600"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-bold text-slate-900">Class Timetable</h2>
                  <button
                    onClick={() =>
                      setEditingTimetable({
                        id: '',
                        courseId: courses[0]?.id || '',
                        subjectId: subjects[0]?.id || '',
                        day: 'Monday',
                        startTime: '09:00',
                        endTime: '10:00',
                        classroom: 'Room CS-204',
                      })
                    }
                    className="px-4 py-2 bg-slate-900 text-white rounded-lg text-xs font-semibold"
                  >
                    + Add Slot
                  </button>
                </div>

                {editingTimetable && (
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl grid grid-cols-1 md:grid-cols-6 gap-3 items-end">
                    <select
                      className="p-2.5 bg-white border border-slate-200 rounded-lg text-xs"
                      value={editingTimetable.courseId}
                      onChange={(e) => setEditingTimetable({ ...editingTimetable, courseId: e.target.value })}
                    >
                      {courses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.title}
                        </option>
                      ))}
                    </select>
                    <select
                      className="p-2.5 bg-white border border-slate-200 rounded-lg text-xs"
                      value={editingTimetable.subjectId}
                      onChange={(e) => setEditingTimetable({ ...editingTimetable, subjectId: e.target.value })}
                    >
                      {subjects
                        .filter((s) => s.courseId === editingTimetable.courseId)
                        .map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.title}
                          </option>
                        ))}
                    </select>
                    <select
                      className="p-2.5 bg-white border border-slate-200 rounded-lg text-xs"
                      value={editingTimetable.day}
                      onChange={(e) => setEditingTimetable({ ...editingTimetable, day: e.target.value })}
                    >
                      {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      placeholder="Classroom (e.g. Room CS-204)"
                      className="p-2.5 bg-white border border-slate-200 rounded-lg text-xs"
                      value={editingTimetable.classroom || ''}
                      onChange={(e) => setEditingTimetable({ ...editingTimetable, classroom: e.target.value })}
                    />
                    <div className="flex gap-2">
                      <input
                        type="time"
                        className="p-2 bg-white border border-slate-200 rounded-lg text-xs flex-1"
                        value={editingTimetable.startTime}
                        onChange={(e) => setEditingTimetable({ ...editingTimetable, startTime: e.target.value })}
                      />
                      <input
                        type="time"
                        className="p-2 bg-white border border-slate-200 rounded-lg text-xs flex-1"
                        value={editingTimetable.endTime}
                        onChange={(e) => setEditingTimetable({ ...editingTimetable, endTime: e.target.value })}
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => {
                          if (editingTimetable.id)
                            onUpdateTimetable(
                              timetable.map((t) => (t.id === editingTimetable.id ? editingTimetable : t))
                            );
                          else onUpdateTimetable([...timetable, { ...editingTimetable, id: Date.now().toString() }]);
                          setEditingTimetable(null);
                        }}
                        className="px-4 py-2 bg-[#0D9488] hover:bg-teal-700 text-white rounded-lg text-xs font-bold flex-1"
                      >
                        Save
                      </button>
                      <button onClick={() => setEditingTimetable(null)} className="px-2 py-2 text-xs text-slate-500">
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                <div className="divide-y divide-slate-100">
                  {timetable.map((t) => {
                    const course = courses.find((c) => c.id === t.courseId);
                    const subject = subjects.find((s) => s.id === t.subjectId);
                    return (
                      <div key={t.id} className="py-3 flex items-center justify-between text-sm">
                        <div>
                          <p className="font-semibold text-slate-900">
                            {subject?.title || 'Subject'} ({course?.code || t.courseId})
                          </p>
                          <p className="text-xs font-mono text-slate-500">
                            {t.day} · {t.startTime} - {t.endTime} · {t.classroom || 'Academic Hall'}
                          </p>
                        </div>
                        <div className="flex gap-3">
                          <button onClick={() => setEditingTimetable(t)} className="text-xs font-semibold text-blue-600">
                            Edit
                          </button>
                          <button
                            onClick={() => onUpdateTimetable(timetable.filter((item) => item.id !== t.id))}
                            className="text-xs font-semibold text-red-600"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {!isAddingUser && !editingUser && tab === 'user_management' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-slate-900">User Management & Ledgers</h1>
                  <p className="text-sm text-slate-500">Manage all user accounts, fee challans, payroll, and certificates.</p>
                </div>
                <div className="flex bg-white border border-slate-200 p-1 rounded-lg">
                  {[
                    { id: 'directory', label: 'All Accounts' },
                    { id: 'finance', label: 'Fees & Payroll' },
                    { id: 'certificates', label: 'Certificates' },
                  ].map((st) => (
                    <button
                      key={st.id}
                      onClick={() => setUserMgmtSubTab(st.id as any)}
                      className={`px-3 py-1.5 rounded-md text-xs font-semibold ${
                        userMgmtSubTab === st.id ? 'bg-slate-900 text-white' : 'text-slate-600'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>

              {userMgmtSubTab === 'directory' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap justify-between gap-3">
                    <select
                      onChange={(e) => e.target.value && setIsAddingUser(e.target.value as Role)}
                      value=""
                      className="px-4 py-2 bg-white border border-slate-200 rounded-lg text-xs font-semibold"
                    >
                      <option value="">+ Provision New Account</option>
                      <option value="student">New Student</option>
                      <option value="teacher">New Teacher</option>
                      <option value="staff">New Staff</option>
                      <option value="parent">New Parent</option>
                    </select>
                    <input
                      type="text"
                      placeholder="Search all users..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="px-3.5 py-2 bg-white border border-slate-200 rounded-lg text-sm"
                    />
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                    <table className="w-full text-left">
                      <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500">
                        <tr>
                          <th className="px-5 py-3">User</th>
                          <th className="px-5 py-3">Role</th>
                          <th className="px-5 py-3">Course / Status</th>
                          <th className="px-5 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {filteredUsers.map((u) => (
                          <tr key={u.id} className="hover:bg-slate-50">
                            <td className="px-5 py-3 flex items-center gap-3">
                              <img
                                src={u.pic || `https://ui-avatars.com/api/?name=${encodeURIComponent(u.name)}`}
                                alt={u.name}
                                className="w-9 h-9 rounded-lg object-cover border border-slate-200"
                              />
                              <div>
                                <p className="font-semibold text-slate-900">{u.name}</p>
                                <p className="text-xs text-slate-400">{u.email}</p>
                              </div>
                            </td>
                            <td className="px-5 py-3 capitalize font-medium text-slate-700">{u.role}</td>
                            <td className="px-5 py-3 text-slate-600">
                              {u.role === 'parent'
                                ? `${(u.linkedStudentIds || []).length || 1} linked student(s) · ${u.status || 'active'}`
                                : `${u.course || 'None'} · ${u.status || 'active'}`}
                            </td>
                            <td className="px-5 py-3 text-right space-x-3 whitespace-nowrap">
                              <button onClick={() => setEditingUser(u)} className="text-xs font-semibold text-blue-600">
                                Edit
                              </button>
                              {u.role === 'student' && u.status !== 'withdrawn' && (
                                <>
                                  <button
                                    onClick={() => setIssuingCertToStudent(u)}
                                    className="text-xs font-semibold text-emerald-700"
                                  >
                                    Cert
                                  </button>
                                  <button
                                    onClick={() => handleWithdrawUser(u.id)}
                                    className="text-xs font-semibold text-amber-600"
                                  >
                                    Withdraw
                                  </button>
                                </>
                              )}
                              <button onClick={() => handleDeleteUser(u.id)} className="text-xs font-semibold text-red-600">
                                Delete
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {userMgmtSubTab === 'finance' && (
                <div className="space-y-6">
                  <div className="flex justify-end">
                    <button
                      onClick={() => setShowChallanForm(!showChallanForm)}
                      className="px-4 py-2 bg-amber-500 text-slate-950 rounded-lg text-xs font-bold"
                    >
                      {showChallanForm ? 'Close Form' : 'Issue New Fee Challan'}
                    </button>
                  </div>

                  {showChallanForm && (
                    <div className="bg-white border border-slate-200 rounded-xl p-6 grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                      <select
                        className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                        value={challanStudentId}
                        onChange={(e) => setChallanStudentId(e.target.value)}
                      >
                        <option value="">Choose student...</option>
                        {studentsList
                          .filter((s) => s.status !== 'withdrawn')
                          .map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name} ({s.rollNo || 'No ID'})
                            </option>
                          ))}
                      </select>
                      <input
                        type="number"
                        className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                        value={challanAmount}
                        onChange={(e) => setChallanAmount(e.target.value)}
                      />
                      <input
                        type="text"
                        className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                        value={challanMonth}
                        onChange={(e) => setChallanMonth(e.target.value)}
                      />
                      <button
                        onClick={handleDispatchChallan}
                        className="px-4 py-2.5 bg-slate-900 text-white rounded-lg text-xs font-semibold"
                      >
                        Send Challan
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                      <h2 className="text-base font-bold text-slate-900">Student Fee Ledger</h2>
                      <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                        {fees.map((f) => {
                          const student = users.find((u) => u.id === f.studentId);
                          return (
                            <div key={f.id} className="py-3 flex justify-between items-center text-sm">
                              <div>
                                <p className="font-semibold text-slate-900">{student?.name || 'Unknown'}</p>
                                <p className="text-xs text-slate-500">
                                  {f.month} · PKR {f.amount.toLocaleString()}
                                </p>
                              </div>
                              <button
                                onClick={() =>
                                  onProcessFee({
                                    ...f,
                                    status: f.status === 'paid' ? 'pending' : 'paid',
                                    datePaid: f.status === 'pending' ? todayStr : undefined,
                                  })
                                }
                                className={`px-3 py-1 rounded text-xs font-bold uppercase ${
                                  f.status === 'paid'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-amber-50 text-amber-700'
                                }`}
                              >
                                {f.status}
                              </button>
                            </div>
                          );
                        })}
                        {fees.length === 0 && <p className="text-sm text-slate-400">No fee records found.</p>}
                      </div>
                    </div>

                    <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                      <h2 className="text-base font-bold text-slate-900">Payroll Ledger</h2>
                      <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                        {payrolls.map((p) => {
                          const member = users.find((u) => u.id === p.userId);
                          return (
                            <div key={p.id} className="py-3 flex justify-between items-center text-sm">
                              <div>
                                <p className="font-semibold text-slate-900">{member?.name || 'Unknown'}</p>
                                <p className="text-xs text-slate-500">
                                  {p.month} · PKR {p.amount.toLocaleString()}
                                </p>
                              </div>
                              <button
                                onClick={() =>
                                  onGeneratePayroll({ ...p, status: p.status === 'paid' ? 'pending' : 'paid' })
                                }
                                className={`px-3 py-1 rounded text-xs font-bold uppercase ${
                                  p.status === 'paid'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-amber-50 text-amber-700'
                                }`}
                              >
                                {p.status}
                              </button>
                            </div>
                          );
                        })}
                        {payrolls.length === 0 && <p className="text-sm text-slate-400">No payroll records found.</p>}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {userMgmtSubTab === 'certificates' && (
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <table className="w-full text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500">
                      <tr>
                        <th className="px-5 py-3">Recipient</th>
                        <th className="px-5 py-3">Title</th>
                        <th className="px-5 py-3">Issue Date</th>
                        <th className="px-5 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {certificates.map((c) => {
                        const student = users.find((u) => u.id === c.studentId);
                        return (
                          <tr key={c.id} className="hover:bg-slate-50">
                            <td className="px-5 py-3 font-semibold text-slate-900">{student?.name || 'Unknown'}</td>
                            <td className="px-5 py-3 text-slate-700">{c.title}</td>
                            <td className="px-5 py-3 font-mono text-xs text-slate-500">
                              {new Date(c.issueDate).toLocaleDateString()}
                            </td>
                            <td className="px-5 py-3 text-right">
                              <button
                                onClick={() => onUpdateCertificates(certificates.filter((item) => item.id !== c.id))}
                                className="text-xs font-semibold text-red-600 hover:underline"
                              >
                                Revoke
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                      {certificates.length === 0 && (
                        <tr>
                          <td colSpan={4} className="px-5 py-10 text-center text-sm text-slate-400">
                            No certificates issued yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {!isAddingUser && !editingUser && tab === 'attendance_intelligence' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-slate-900">Campus Attendance Intelligence</h1>
                  <p className="text-sm text-slate-500">
                    Track campus entry, subject lectures, campus exits, early departures, and real-time student locations.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="date"
                    value={intelDate}
                    onChange={(e) => setIntelDate(e.target.value)}
                    className="p-2 bg-white border border-slate-200 rounded-lg text-xs font-mono"
                  />
                  <select
                    value={intelStatusFilter}
                    onChange={(e) => setIntelStatusFilter(e.target.value as any)}
                    className="p-2 bg-white border border-slate-200 rounded-lg text-xs font-semibold"
                  >
                    <option value="ALL">All Statuses</option>
                    <option value="Normal Attendance">Normal Attendance</option>
                    <option value="Campus Present · Classroom Absent">Campus Present · Classroom Absent</option>
                    <option value="Early Departure">Early Departure</option>
                    <option value="Absent">Absent</option>
                  </select>
                  <select
                    value={intelLocationFilter}
                    onChange={(e) => setIntelLocationFilter(e.target.value)}
                    className="p-2 bg-white border border-slate-200 rounded-lg text-xs font-semibold"
                  >
                    <option value="ALL">All Locations</option>
                    <option value="Gate">Campus Gates</option>
                    <option value="Room CS-204">Room CS-204</option>
                    <option value="Room CS-301">Room CS-301</option>
                    <option value="Computer Lab">Computer Lab</option>
                    <option value="Library">Library</option>
                    <option value="Exit">Campus Exit</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs font-medium text-slate-500">Students Present</p>
                  <p className="text-3xl font-bold text-emerald-700 font-mono tabular-nums mt-2">
                    {dayAnalyses.filter((a) => a.enteredCampus).length}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs font-medium text-slate-500">Students Absent</p>
                  <p className="text-3xl font-bold text-red-700 font-mono tabular-nums mt-2">
                    {dayAnalyses.filter((a) => !a.enteredCampus).length}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs font-medium text-slate-500">Classroom Absent</p>
                  <p className="text-3xl font-bold text-amber-700 font-mono tabular-nums mt-2">
                    {dayAnalyses.filter((a) => a.status === 'Campus Present · Classroom Absent').length}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs font-medium text-slate-500">Early Departures</p>
                  <p className="text-3xl font-bold text-slate-900 font-mono tabular-nums mt-2">
                    {dayAnalyses.filter((a) => a.status === 'Early Departure').length}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs font-medium text-slate-500">Checkpoints Logged</p>
                  <p className="text-3xl font-bold text-blue-700 font-mono tabular-nums mt-2">
                    {attendance.filter((a) => a.date === intelDate).length}
                  </p>
                </div>
              </div>

              {/* Daily / Weekly / Monthly SVG Attendance Charts */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Attendance Trends ({trendRange === 'daily' ? 'Daily · Last 7 Days' : trendRange === 'weekly' ? 'Weekly · 4 Weeks' : 'Monthly · 6 Months'})
                    </h2>
                    <p className="text-xs text-slate-500">
                      Campus Presence Rate, Absence Volume, and Early Departures across the selected window.
                    </p>
                  </div>
                  <div className="flex bg-slate-100 p-1 rounded-lg">
                    {(['daily', 'weekly', 'monthly'] as const).map((r) => (
                      <button
                        key={r}
                        onClick={() => setTrendRange(r)}
                        className={`px-3 py-1.5 rounded-md text-xs font-semibold capitalize whitespace-nowrap ${
                          trendRange === r ? 'bg-slate-900 text-white' : 'text-slate-600'
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>

                {(() => {
                  const buckets = attendanceTrends[trendRange];
                  const chartW = 680;
                  const chartH = 170;
                  const maxCount = Math.max(
                    1,
                    ...buckets.map((b) => Math.max(b.present + b.absent, b.earlyDeparture))
                  );
                  const stepX = chartW / Math.max(1, buckets.length);
                  return (
                    <div className="space-y-4">
                      <div className="overflow-x-auto">
                        <svg viewBox={`0 0 ${chartW} ${chartH + 34}`} className="w-full min-w-[540px] h-52">
                          {[0, 0.25, 0.5, 0.75, 1].map((frac, idx) => {
                            const y = chartH - frac * (chartH - 20);
                            return (
                              <line
                                key={idx}
                                x1={0}
                                y1={y}
                                x2={chartW}
                                y2={y}
                                stroke="#e2e8f0"
                                strokeDasharray="3 3"
                              />
                            );
                          })}
                          {buckets.map((b, idx) => {
                            const xCenter = idx * stepX + stepX / 2;
                            const presentH = ((b.present / maxCount) * (chartH - 28)) || 0;
                            const absentH = ((b.absent / maxCount) * (chartH - 28)) || 0;
                            const earlyH = ((b.earlyDeparture / maxCount) * (chartH - 28)) || 0;
                            return (
                              <g key={b.label}>
                                <rect
                                  x={xCenter - 22}
                                  y={chartH - presentH}
                                  width={14}
                                  height={Math.max(2, presentH)}
                                  rx={3}
                                  fill="#059669"
                                />
                                <rect
                                  x={xCenter - 5}
                                  y={chartH - absentH}
                                  width={14}
                                  height={Math.max(2, absentH)}
                                  rx={3}
                                  fill="#dc2626"
                                />
                                <rect
                                  x={xCenter + 12}
                                  y={chartH - earlyH}
                                  width={10}
                                  height={Math.max(2, earlyH)}
                                  rx={3}
                                  fill="#d97706"
                                />
                                <text
                                  x={xCenter}
                                  y={chartH + 16}
                                  textAnchor="middle"
                                  fontSize="11"
                                  fill="#475569"
                                  fontWeight="600"
                                >
                                  {b.label}
                                </text>
                                <text
                                  x={xCenter}
                                  y={chartH + 30}
                                  textAnchor="middle"
                                  fontSize="10"
                                  fill="#0f172a"
                                  fontFamily="monospace"
                                >
                                  {b.attendanceRate}%
                                </text>
                              </g>
                            );
                          })}
                        </svg>
                      </div>
                      <div className="flex flex-wrap items-center gap-6 text-xs text-slate-600 pt-1 border-t border-slate-100">
                        <span className="flex items-center gap-2">
                          <span className="w-3 h-3 rounded-sm bg-emerald-600 inline-block" /> Campus Present
                        </span>
                        <span className="flex items-center gap-2">
                          <span className="w-3 h-3 rounded-sm bg-red-600 inline-block" /> Absent
                        </span>
                        <span className="flex items-center gap-2">
                          <span className="w-3 h-3 rounded-sm bg-amber-600 inline-block" /> Early Departure
                        </span>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Student Last Seen Location Table */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">Student Last Seen Location</h2>
                    <p className="text-xs text-slate-500">
                      Most recent biometric, QR, or faculty checkpoint recorded for each student.
                    </p>
                  </div>
                </div>
                <table className="w-full text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Student</th>
                      <th className="px-5 py-3">Course</th>
                      <th className="px-5 py-3">Last Seen Location</th>
                      <th className="px-5 py-3">Checkpoint Type</th>
                      <th className="px-5 py-3">Time</th>
                      <th className="px-5 py-3 text-right">Verification</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredAnalyses.map((a) => (
                      <tr key={`loc-${a.student.id}`} className="hover:bg-slate-50">
                        <td className="px-5 py-3.5">
                          <p className="font-semibold text-slate-900">{a.student.name}</p>
                          <p className="text-xs font-mono text-slate-500">{a.student.rollNo || a.student.id}</p>
                        </td>
                        <td className="px-5 py-3.5 text-slate-700">{a.student.course || 'General'}</td>
                        <td className="px-5 py-3.5 font-semibold text-slate-900">
                          {a.lastSeen?.locationName || 'No Campus Checkpoint Yet'}
                        </td>
                        <td className="px-5 py-3.5 text-xs uppercase font-semibold text-slate-600">
                          {a.lastSeen ? a.lastSeen.checkpointType.replace('_', ' ') : '—'}
                        </td>
                        <td className="px-5 py-3.5 font-mono tabular-nums text-xs text-slate-600">
                          {a.lastSeen ? new Date(a.lastSeen.timestamp).toLocaleTimeString() : '—'}
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono tabular-nums text-xs text-slate-600">
                          {a.lastSeen
                            ? `${a.lastSeen.verificationMethod.replace('_', ' ')} (${a.lastSeen.confidence}%)`
                            : '—'}
                        </td>
                      </tr>
                    ))}
                    {filteredAnalyses.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-5 py-8 text-center text-sm text-slate-400">
                          No students match this filter criteria.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* 7-Question Daily Student Audit Table */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                <div className="px-6 py-4 border-b border-slate-200">
                  <h2 className="text-base font-bold text-slate-900">
                    7-Question Campus & Classroom Audit ({intelDate})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Cross-verification of Gate Entry, Subject Lectures, Campus Exit, and Parent Notifications.
                  </p>
                </div>
                <table className="w-full text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Student</th>
                      <th className="px-5 py-3">Gate Entry</th>
                      <th className="px-5 py-3">Classes</th>
                      <th className="px-5 py-3">Exit</th>
                      <th className="px-5 py-3">Daily Status</th>
                      <th className="px-5 py-3">Parents Notified</th>
                      <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredAnalyses.map((a) => {
                      const isExpanded = expandedAuditStudentId === a.student.id;
                      return (
                        <React.Fragment key={`audit-${a.student.id}`}>
                          <tr className="hover:bg-slate-50">
                            <td className="px-5 py-3.5">
                              <p className="font-semibold text-slate-900">{a.student.name}</p>
                              <p className="text-xs font-mono text-slate-500">{a.student.rollNo}</p>
                            </td>
                            <td className="px-5 py-3.5 font-mono tabular-nums text-xs text-slate-700">
                              {a.enteredCampus && a.arrivalTime
                                ? `${new Date(a.arrivalTime).toLocaleTimeString()} · ${a.gateName || 'Gate'}`
                                : a.enteredCampus
                                ? 'Verified'
                                : 'Not Entered'}
                            </td>
                            <td className="px-5 py-3.5 text-xs font-mono tabular-nums text-slate-700">
                              {a.attendedSubjects.length} attended · {a.missedSubjects.length} missed
                            </td>
                            <td className="px-5 py-3.5 text-xs font-mono tabular-nums text-slate-700">
                              {a.exitedCampus && a.exitTime
                                ? `${new Date(a.exitTime).toLocaleTimeString()}${a.leftEarly ? ' (Early)' : ''}`
                                : a.enteredCampus
                                ? 'On Campus'
                                : '—'}
                            </td>
                            <td className="px-5 py-3.5 text-xs font-bold">
                              <span
                                className={
                                  a.status === 'Normal Attendance'
                                    ? 'text-emerald-700'
                                    : a.status === 'Absent'
                                    ? 'text-red-700'
                                    : 'text-amber-700'
                                }
                              >
                                {a.status}
                              </span>
                            </td>
                            <td className="px-5 py-3.5 text-xs font-semibold text-slate-700">
                              {a.parentsNotified ? `Yes (${a.notificationsSent.length})` : 'No'}
                            </td>
                            <td className="px-5 py-3.5 text-right whitespace-nowrap space-x-2">
                              <button
                                onClick={() =>
                                  setExpandedAuditStudentId(isExpanded ? null : a.student.id)
                                }
                                className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-semibold"
                              >
                                {isExpanded ? 'Hide 7-Q' : '7-Q Audit'}
                              </button>
                              <button
                                disabled={sendingStudentId === a.student.id}
                                onClick={() => handleDispatchStudentReport(a)}
                                className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold disabled:opacity-50"
                              >
                                {sendingStudentId === a.student.id ? 'Sending...' : 'Send Parent Report'}
                              </button>
                            </td>
                          </tr>
                          {isExpanded && (
                            <tr className="bg-slate-50">
                              <td colSpan={7} className="px-6 py-4">
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                                  <div className="p-3 bg-white border border-slate-200 rounded-lg">
                                    <p className="text-slate-500">1. Did student enter campus?</p>
                                    <p className="font-bold text-slate-900 mt-1">
                                      {a.enteredCampus ? 'Yes · Campus Present' : 'No · No Gate Record'}
                                    </p>
                                  </div>
                                  <div className="p-3 bg-white border border-slate-200 rounded-lg">
                                    <p className="text-slate-500">2. Arrival Time & Gate</p>
                                    <p className="font-bold font-mono text-slate-900 mt-1">
                                      {a.arrivalTime
                                        ? `${new Date(a.arrivalTime).toLocaleTimeString()} (${a.gateName || 'Main Gate'})`
                                        : 'N/A'}
                                    </p>
                                  </div>
                                  <div className="p-3 bg-white border border-slate-200 rounded-lg">
                                    <p className="text-slate-500">3. Classes Attended</p>
                                    <p className="font-bold text-emerald-700 mt-1">
                                      {a.attendedSubjects.length > 0
                                        ? a.attendedSubjects.map((s) => s.subjectTitle).join(', ')
                                        : 'None recorded'}
                                    </p>
                                  </div>
                                  <div className="p-3 bg-white border border-slate-200 rounded-lg">
                                    <p className="text-slate-500">4. Classes Missed</p>
                                    <p className="font-bold text-red-700 mt-1">
                                      {a.missedSubjects.length > 0
                                        ? a.missedSubjects.map((s) => `${s.subjectTitle} (${s.timeSlot})`).join(', ')
                                        : 'None'}
                                    </p>
                                  </div>
                                  <div className="p-3 bg-white border border-slate-200 rounded-lg">
                                    <p className="text-slate-500">5. Campus Departure</p>
                                    <p className="font-bold font-mono text-slate-900 mt-1">
                                      {a.exitTime
                                        ? `${new Date(a.exitTime).toLocaleTimeString()} (${a.exitGate || 'Gate'})`
                                        : 'Not Exited'}
                                    </p>
                                  </div>
                                  <div className="p-3 bg-white border border-slate-200 rounded-lg">
                                    <p className="text-slate-500">6. Left Before Classes Ended?</p>
                                    <p className="font-bold text-slate-900 mt-1">
                                      {a.leftEarly ? 'Yes · Early Departure Flagged' : 'No'}
                                    </p>
                                  </div>
                                  <div className="p-3 bg-white border border-slate-200 rounded-lg md:col-span-2">
                                    <p className="text-slate-500">7. Parents Notified</p>
                                    <p className="font-bold text-slate-900 mt-1">
                                      {a.parentsNotified
                                        ? `Yes via ${Array.from(new Set(a.notificationsSent.map((n) => n.channel || 'in_app'))).join(', ')}`
                                        : 'Not notified yet today'}
                                    </p>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {!isAddingUser && !editingUser && tab === 'whatsapp_alerts' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-slate-900">Parent Alerts & WhatsApp Business API</h1>
                <p className="text-sm text-slate-500">
                  Configure automated arrival deadlines, multi-channel toggles, WhatsApp Cloud API credentials, and custom parent broadcasts.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <h2 className="text-base font-bold text-slate-900">Expected Arrival & Notification Channels</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Expected Campus Arrival Time
                      </label>
                      <input
                        type="time"
                        value={settings.expectedArrivalTime || settings.absenceCheckTime || '08:30'}
                        onChange={(e) =>
                          onUpdateSettings({
                            ...settings,
                            expectedArrivalTime: e.target.value,
                            absenceCheckTime: e.target.value,
                          })
                        }
                        className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Absence Evaluation Cutoff
                      </label>
                      <input
                        type="time"
                        value={settings.absenceCheckTime || '10:30'}
                        onChange={(e) =>
                          onUpdateSettings({ ...settings, absenceCheckTime: e.target.value })
                        }
                        className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm font-mono"
                      />
                    </div>
                  </div>

                  <div className="pt-2 space-y-2">
                    <p className="text-xs font-semibold text-slate-600">Active Alert Channels</p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {(
                        [
                          { key: 'inApp', label: 'In-App' },
                          { key: 'email', label: 'Email' },
                          { key: 'sms', label: 'SMS' },
                          { key: 'whatsapp', label: 'WhatsApp' },
                        ] as const
                      ).map((ch) => {
                        const enabled = Boolean(channelToggles[ch.key]);
                        return (
                          <button
                            key={ch.key}
                            type="button"
                            onClick={() =>
                              onUpdateSettings({
                                ...settings,
                                notificationChannels: {
                                  ...channelToggles,
                                  [ch.key]: !enabled,
                                },
                              })
                            }
                            className={`p-3 rounded-lg border text-xs font-bold flex items-center justify-between transition-colors ${
                              enabled
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                                : 'bg-slate-50 border-slate-200 text-slate-500'
                            }`}
                          >
                            <span>{ch.label}</span>
                            <span>{enabled ? 'ON' : 'OFF'}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-slate-900">WhatsApp Business Cloud API</h2>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSettings({
                          ...settings,
                          whatsappConfig: {
                            ...whatsappConfig,
                            enabled: !whatsappConfig.enabled,
                          },
                        })
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                        whatsappConfig.enabled
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                          : 'bg-slate-50 border-slate-200 text-slate-600'
                      }`}
                    >
                      {whatsappConfig.enabled ? 'API Enabled' : 'Sandbox Relay'}
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Phone Number ID
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. 104928471029384"
                        value={whatsappConfig.phoneNumberId}
                        onChange={(e) =>
                          onUpdateSettings({
                            ...settings,
                            whatsappConfig: { ...whatsappConfig, phoneNumberId: e.target.value },
                          })
                        }
                        className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Business Account ID
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. 982374982374982"
                        value={whatsappConfig.businessAccountId}
                        onChange={(e) =>
                          onUpdateSettings({
                            ...settings,
                            whatsappConfig: { ...whatsappConfig, businessAccountId: e.target.value },
                          })
                        }
                        className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Access Token (Graph API v19.0)
                    </label>
                    <input
                      type="password"
                      placeholder="EAAG..."
                      value={whatsappConfig.accessToken}
                      onChange={(e) =>
                        onUpdateSettings({
                          ...settings,
                          whatsappConfig: { ...whatsappConfig, accessToken: e.target.value },
                        })
                      }
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Message Templates */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Automated Alert Templates</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Available variables: <code className="font-mono">{'{{institution}}, {{student}}, {{rollNo}}, {{time}}, {{subject}}, {{classroom}}, {{gate}}, {{status}}, {{lastSeen}}'}</code>
                  </p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {(
                    [
                      { key: 'absence', label: 'Campus Absence Past Expected Arrival' },
                      { key: 'class_absence', label: 'Classroom Absence (Gate Entered, Missed Lecture)' },
                      { key: 'early_departure', label: 'Early Departure Alert' },
                      { key: 'attendance_report', label: 'Daily Attendance Report' },
                    ] as const
                  ).map((item) => (
                    <div key={item.key}>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {item.label}
                      </label>
                      <textarea
                        rows={2}
                        value={whatsappConfig.templates?.[item.key] || DEFAULT_WHATSAPP_TEMPLATES[item.key]}
                        onChange={(e) =>
                          onUpdateSettings({
                            ...settings,
                            whatsappConfig: {
                              ...whatsappConfig,
                              templates: {
                                ...DEFAULT_WHATSAPP_TEMPLATES,
                                ...whatsappConfig.templates,
                                [item.key]: e.target.value,
                              },
                            },
                          })
                        }
                        className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Branded EduOS Email Template Preview */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                {(() => {
                  const tplMeta = DEFAULT_EMAIL_TEMPLATES[selectedEmailTemplate];
                  const sampleStudent = activeStudentsList[0];
                  const renderedSubject = renderAlertTemplate(tplMeta.subject, {
                    institution: institution?.name || 'EduOS University',
                    student: sampleStudent?.name || 'Aarav Sharma',
                    subject: subjects[0]?.title || 'Data Structures',
                  });
                  const previewBody =
                    selectedEmailTemplate === 'general'
                      ? customAlertMessage.trim() ||
                        'Official institutional update from your campus administration via EduOS.'
                      : renderAlertTemplate(
                          whatsappConfig.templates?.[selectedEmailTemplate] ||
                            DEFAULT_WHATSAPP_TEMPLATES[selectedEmailTemplate],
                          {
                            institution: institution?.shortCode || 'EDUOS',
                            student: sampleStudent?.name || 'Aarav Sharma',
                            rollNo: sampleStudent?.rollNo || 'CS-2025-01',
                            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                            subject: subjects[0]?.title || 'Data Structures',
                            classroom: 'Room CS-204',
                            gate: 'Main Entrance Gate',
                            status: 'Campus Present',
                            arrival: '08:12 AM',
                            attendedCount: 3,
                            lastSeen: 'Room CS-204',
                          }
                        );
                  const emailHtml = buildBrandedEmailHtml({
                    institutionName: institution?.name || 'EduOS Accredited Institution',
                    subject: renderedSubject,
                    recipientName: sampleStudent?.fatherName || 'Parent / Guardian',
                    messageBody: previewBody,
                  });

                  return (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-lg bg-[#0B2239] text-[#2DD4BF] flex items-center justify-center shrink-0">
                            <Mail className="w-4 h-4" />
                          </div>
                          <div>
                            <h2 className="text-base font-bold text-[#0B2239]">
                              EduOS Branded Email Template Preview
                            </h2>
                            <p className="text-xs text-slate-500">
                              Official HTML email wrapper featuring the EduOS logo and institution header.
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            value={selectedEmailTemplate}
                            onChange={(e) =>
                              setSelectedEmailTemplate(e.target.value as keyof typeof DEFAULT_EMAIL_TEMPLATES)
                            }
                            aria-label="Email template type"
                            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-[#0B2239]"
                          >
                            <option value="attendance_report">Daily Attendance Report Email</option>
                            <option value="absence">Campus Absence Alert Email</option>
                            <option value="class_absence">Classroom Absence Notice Email</option>
                            <option value="early_departure">Early Departure Email</option>
                            <option value="general">Official Broadcast Email</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(emailHtml);
                              setEmailHtmlCopied(true);
                              setTimeout(() => setEmailHtmlCopied(false), 2500);
                            }}
                            className="px-3 py-2 bg-[#0B2239] hover:bg-[#13406C] text-white rounded-lg text-xs font-semibold flex items-center gap-1.5"
                          >
                            <Copy className="w-3.5 h-3.5" />
                            {emailHtmlCopied ? 'HTML Copied' : 'Copy HTML'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const blob = new Blob([emailHtml], { type: 'text/html;charset=utf-8;' });
                              const link = document.createElement('a');
                              link.href = URL.createObjectURL(blob);
                              link.download = `eduos_email_${selectedEmailTemplate}.html`;
                              link.click();
                            }}
                            className="px-3 py-2 bg-[#0D9488] hover:bg-teal-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5"
                          >
                            <Download className="w-3.5 h-3.5" /> Download .html
                          </button>
                        </div>
                      </div>

                      <iframe
                        srcDoc={emailHtml}
                        title="EduOS Branded Email Template Preview"
                        className="w-full h-[390px] rounded-xl border border-slate-200 bg-[#F4F7FA]"
                      />
                    </>
                  );
                })()}
              </div>

              {/* Custom Message & Parent Directory */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <form
                  onSubmit={handleSendCustomParentAlert}
                  className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
                >
                  <h2 className="text-base font-bold text-[#0B2239]">Send Custom Parent Alert</h2>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Target Guardian
                    </label>
                    <select
                      value={customAlertTargetId}
                      onChange={(e) => setCustomAlertTargetId(e.target.value)}
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                    >
                      <option value="ALL">All Active Student Parents ({activeStudentsList.length})</option>
                      {activeStudentsList.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} · Parent: {s.parentPhone || s.phone || 'N/A'}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Message Body
                    </label>
                    <textarea
                      required
                      rows={4}
                      placeholder="Write a direct WhatsApp / Email / SMS update for parents..."
                      value={customAlertMessage}
                      onChange={(e) => setCustomAlertMessage(e.target.value)}
                      className="w-full p-3 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isSendingAlert}
                    className="w-full py-2.5 bg-[#0B2239] hover:bg-[#13406C] text-white rounded-lg text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {isSendingAlert ? 'Dispatching Alerts...' : 'Dispatch Multi-Channel Alert'}
                  </button>
                </form>

                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-x-auto">
                  <div className="px-6 py-4 border-b border-slate-200">
                    <h2 className="text-base font-bold text-slate-900">Parent Contact Directory</h2>
                    <p className="text-xs text-slate-500">
                      Provisioned guardians with Read-Only Parent Portal access and alert endpoints.
                    </p>
                  </div>
                  <table className="w-full text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500">
                      <tr>
                        <th className="px-4 py-3">Student</th>
                        <th className="px-4 py-3">Parents</th>
                        <th className="px-4 py-3">WhatsApp / Phone</th>
                        <th className="px-4 py-3">Parent Email</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {activeStudentsList.map((s) => (
                        <tr key={`par-${s.id}`} className="hover:bg-slate-50">
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-900">{s.name}</p>
                            <p className="font-mono text-slate-500">{s.rollNo}</p>
                          </td>
                          <td className="px-4 py-3 text-slate-700">
                            {s.fatherName || 'Guardian'}
                            {s.motherName ? ` / ${s.motherName}` : ''}
                          </td>
                          <td className="px-4 py-3 font-mono text-slate-700">
                            {s.parentPhone || s.emergencyContact || s.phone || 'Not set'}
                          </td>
                          <td className="px-4 py-3 text-slate-600">{s.parentEmail || s.email}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Automated Delivery Log */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                <div className="px-6 py-4 border-b border-slate-200">
                  <h2 className="text-base font-bold text-slate-900">Automated Delivery Log</h2>
                </div>
                <table className="w-full text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Time</th>
                      <th className="px-4 py-3">Channel</th>
                      <th className="px-4 py-3">Recipient</th>
                      <th className="px-4 py-3">Provider</th>
                      <th className="px-4 py-3">Message</th>
                      <th className="px-4 py-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {automatedNotifications
                      .slice()
                      .reverse()
                      .slice(0, 30)
                      .map((n) => (
                        <tr key={n.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                            {new Date(n.timestamp).toLocaleString()}
                          </td>
                          <td className="px-4 py-3 uppercase font-bold text-slate-800 whitespace-nowrap">
                            {n.channel || 'sms'}
                          </td>
                          <td className="px-4 py-3 font-mono text-slate-700 whitespace-nowrap">
                            {n.recipientPhone}
                          </td>
                          <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                            {n.deliveryProvider || 'Campus Alert'}
                          </td>
                          <td className="px-4 py-3 text-slate-800 max-w-md">{n.message}</td>
                          <td className="px-4 py-3 text-right font-bold uppercase text-emerald-700 whitespace-nowrap">
                            {n.status}
                          </td>
                        </tr>
                      ))}
                    {automatedNotifications.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-sm text-slate-400">
                          No parent notifications dispatched yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {!isAddingUser && !editingUser && tab === 'system_settings' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-slate-900">System Settings & Security</h1>
                  <p className="text-sm text-slate-500">Configure payment numbers, automated checks, WhatsApp alerts, and auth logs.</p>
                </div>
                <button
                  onClick={() => setTab('whatsapp_alerts')}
                  className="px-4 py-2 bg-slate-900 text-white rounded-lg text-xs font-semibold whitespace-nowrap"
                >
                  Open WhatsApp & Alert Engine
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <h2 className="text-base font-bold text-slate-900">Payment Configuration</h2>
                  <input
                    type="text"
                    value={settings.paymentNumber}
                    onChange={(e) => onUpdateSettings({ ...settings, paymentNumber: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm font-mono"
                  />
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <h2 className="text-base font-bold text-slate-900">Expected Arrival & Absence Check</h2>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-slate-500 mb-1">Expected Arrival</label>
                      <input
                        type="time"
                        value={settings.expectedArrivalTime || '08:30'}
                        onChange={(e) =>
                          onUpdateSettings({ ...settings, expectedArrivalTime: e.target.value })
                        }
                        className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-500 mb-1">Absence Cutoff</label>
                      <input
                        type="time"
                        value={settings.absenceCheckTime}
                        onChange={(e) => onUpdateSettings({ ...settings, absenceCheckTime: e.target.value })}
                        className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm font-mono"
                      />
                    </div>
                  </div>
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h2 className="text-base font-bold text-slate-900">Security Authentication Logs</h2>
                <div className="divide-y divide-slate-100 text-xs">
                  {authLogs.slice(0, 20).map((l) => (
                    <div key={l.id} className="py-2.5 flex justify-between">
                      <span className="font-semibold text-slate-900">
                        {l.userName} ({l.role}) · {l.action}
                      </span>
                      <span className="font-mono text-slate-500">{new Date(l.timestamp).toLocaleString()}</span>
                    </div>
                  ))}
                  {authLogs.length === 0 && <p className="py-6 text-sm text-slate-400">No security logs recorded yet.</p>}
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h2 className="text-base font-bold text-slate-900">Automated Notification Log</h2>
                <div className="divide-y divide-slate-100 text-xs">
                  {automatedNotifications
                    .slice()
                    .reverse()
                    .slice(0, 15)
                    .map((n) => (
                      <div key={n.id} className="py-2.5 flex justify-between gap-4">
                        <span>
                          <strong className="font-mono uppercase mr-1.5">[{n.channel || 'sms'}]</strong>
                          <strong className="font-mono">{n.recipientPhone}</strong>: {n.message}
                        </span>
                        <span className="uppercase font-bold text-emerald-700 shrink-0">{n.status}</span>
                      </div>
                    ))}
                  {automatedNotifications.length === 0 && (
                    <p className="py-6 text-sm text-slate-400">No automated notifications sent yet.</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {!isAddingUser && !editingUser && tab === 'reports' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
                <div>
                  <h1 className="text-2xl font-bold text-[#0B2239]">Institute Reports & Campus Broadcasts</h1>
                  <p className="text-sm text-slate-500">Export branded EduOS PDF reports, attendance/finance CSV sheets, or send campus notices.</p>
                </div>
                <div className="flex flex-wrap gap-3">
                  <button
                    onClick={() => window.print()}
                    className="px-4 py-2 bg-[#0B2239] hover:bg-[#13406C] text-white rounded-lg text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Printer className="w-3.5 h-3.5" /> Export Institutional PDF Report
                  </button>
                  <button
                    onClick={exportAttendanceCSV}
                    className="px-4 py-2 bg-white border border-slate-200 hover:border-[#0D9488] text-[#0B2239] rounded-lg text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" /> Attendance CSV
                  </button>
                  <button
                    onClick={exportFinanceCSV}
                    className="px-4 py-2 bg-[#0D9488] hover:bg-teal-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" /> Finance CSV
                  </button>
                </div>
              </div>

              {/* Branded EduOS Executive PDF Report Sheet */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 print:border-0 print:p-0">
                <EduOSReportHeader
                  institutionName={institution?.name}
                  reportTitle="Executive Institutional Attendance & Operations Summary"
                  reportSubtitle={`${courses.length} Programs · ${subjects.length} Subjects · ${studentsList.length} Students`}
                  generatedBy={adminUser?.name || 'University Administrator'}
                  dateLabel={todayStr}
                />
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <p className="text-xs text-slate-500">Enrolled Students</p>
                    <p className="text-2xl font-bold font-mono text-[#0B2239] mt-1">{studentsList.length}</p>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <p className="text-xs text-slate-500">Faculty & Staff</p>
                    <p className="text-2xl font-bold font-mono text-[#0B2239] mt-1">
                      {teachersList.length + staffList.length}
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <p className="text-xs text-slate-500">Today Presence Rate</p>
                    <p className="text-2xl font-bold font-mono text-[#0D9488] mt-1">{attendanceTodayRate}%</p>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <p className="text-xs text-slate-500">Issued Certificates</p>
                    <p className="text-2xl font-bold font-mono text-[#0D9488] mt-1">{certificates.length}</p>
                  </div>
                </div>
                <EduOSReportFooter institutionName={institution?.name} />
              </div>

              <form onSubmit={handleSendBroadcast} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 print:hidden">
                <h2 className="text-base font-bold text-[#0B2239]">Campus Broadcast Center</h2>
                <select
                  value={broadcastTarget}
                  onChange={(e) => setBroadcastTarget(e.target.value as any)}
                  className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                >
                  <option value="all">Everyone</option>
                  <option value="student">All Students</option>
                  <option value="teacher">All Teachers</option>
                  <option value="staff">All Staff</option>
                </select>
                <textarea
                  required
                  placeholder="Write an official campus announcement..."
                  value={broadcastContent}
                  onChange={(e) => setBroadcastContent(e.target.value)}
                  className="w-full h-28 p-3 bg-slate-50 border border-slate-200 rounded-lg text-sm outline-none focus:border-[#0D9488]"
                />
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-[#0D9488] hover:bg-teal-700 text-white rounded-lg text-xs font-bold"
                >
                  Send Broadcast
                </button>
              </form>

              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3 print:hidden">
                <h2 className="text-base font-bold text-[#0B2239]">Broadcast & Approval History</h2>
                <div className="divide-y divide-slate-100">
                  {messages
                    .slice()
                    .reverse()
                    .map((m) => (
                      <div key={m.id} className="py-3 space-y-2">
                        <div className="flex justify-between text-xs text-slate-400">
                          <span className="font-semibold uppercase text-[#0D9488]">To: {m.receiverRole}</span>
                          <span className="font-mono">{new Date(m.timestamp).toLocaleString()}</span>
                        </div>
                        <p className="text-sm text-slate-800">{m.content}</p>
                        {m.type === 'cert_approval' && m.metadata && (
                          <button
                            onClick={() => {
                              const student = users.find((u) => u.id === m.metadata.studentId);
                              if (student) {
                                handleIssueCertSubmit(student, student.course || 'Professional IT Certification');
                                notify(`Certificate approved for ${student.name}.`);
                              }
                            }}
                            className="px-3 py-1.5 bg-[#0D9488] hover:bg-teal-700 text-white rounded-md text-xs font-semibold"
                          >
                            Approve & Issue
                          </button>
                        )}
                      </div>
                    ))}
                  {messages.length === 0 && <p className="py-6 text-sm text-slate-400">No broadcasts dispatched yet.</p>}
                </div>
              </div>
            </div>
          )}

          {!isAddingUser && !editingUser && eduos && tab === 'academic_command' && (
            <AcademicCommandCenter
              institutionName={institution?.name || 'University'}
              currentUser={
                adminUser || {
                  id: 'admin',
                  institutionId: institution?.id || 'orasoft',
                  name: 'University Admin',
                  email: 'admin@campus.edu',
                  role: 'admin',
                }
              }
              users={users}
              courses={courses}
              subjects={subjects}
              timetable={timetable}
              events={events}
              liveClasses={liveClasses}
              tasks={eduos.academicTasks}
              attendance={attendance}
              activeHoliday={eduos.activeHoliday}
              onNavigate={(nextTab) => setTab(nextTab as AdminNavTab)}
            />
          )}

          {!isAddingUser && !editingUser && eduos && institution && tab === 'university_structure' && (
            <UniversityStructurePanel
              institution={institution}
              courses={courses}
              subjects={subjects}
              onAddCampus={(c) => eduos.onAddCampus?.(c)}
              onAddFaculty={(f) => eduos.onAddFaculty?.(f)}
              onAddDepartment={(d) => eduos.onAddDepartment?.(d)}
              onUpdateCourseHierarchy={(courseId, patch) =>
                eduos.onUpdateCourseHierarchy?.(courseId, patch)
              }
            />
          )}

          {!isAddingUser && !editingUser && eduos && tab === 'academic_calendar' && (
            <AcademicCalendarHub
              institutionId={institution?.id || 'orasoft'}
              institutionName={institution?.name || 'University'}
              events={events}
              faculties={institution?.faculties || []}
              departments={institution?.departments || []}
              workspaceConfig={eduos.workspaceConfig}
              canManageCalendar
              currentUserId={adminUser?.id || 'admin'}
              onAddEvent={eduos.onAddCalendarEvent}
              onDeleteEvent={eduos.onDeleteCalendarEvent}
              onMarkEventSynced={eduos.onMarkEventSynced}
              onImportGoogleEvents={eduos.onImportGoogleEvents}
              onNotifyHoliday={eduos.onNotifyHoliday}
              onAppendSyncLog={eduos.onAppendSyncLog}
              onWorkspaceConnected={eduos.onWorkspaceConnected}
              onWorkspaceDisconnected={eduos.onWorkspaceDisconnected}
            />
          )}

          {!isAddingUser && !editingUser && eduos && tab === 'google_sheets' && (
            <GoogleSheetsHub
              institutionId={institution?.id || 'orasoft'}
              institutionName={institution?.name || 'University'}
              config={eduos.workspaceConfig}
              users={users}
              courses={courses}
              subjects={subjects}
              attendance={attendance}
              grades={eduos.classroomGrades}
              canManageSyncConfig
              onUpdateConfig={eduos.onUpdateWorkspaceConfig}
              onAppendSyncLog={eduos.onAppendSyncLog}
              onWorkspaceConnected={eduos.onWorkspaceConnected}
              onWorkspaceDisconnected={eduos.onWorkspaceDisconnected}
            />
          )}

          {!isAddingUser && !editingUser && eduos && tab === 'classroom_hub' && (
            <GoogleClassroomHub
              institutionId={institution?.id || 'orasoft'}
              institutionName={institution?.name || 'University'}
              currentUser={
                adminUser || {
                  id: 'admin',
                  institutionId: institution?.id || 'orasoft',
                  name: 'University Admin',
                  email: 'admin@campus.edu',
                  role: 'admin',
                }
              }
              users={users}
              courses={courses}
              subjects={subjects}
              announcements={eduos.classroomAnnouncements}
              materials={eduos.classroomMaterials}
              tasks={eduos.academicTasks}
              grades={eduos.classroomGrades}
              workspaceConfig={eduos.workspaceConfig}
              onLinkCourseClassroom={eduos.onLinkCourseClassroom}
              onAddAnnouncement={eduos.onAddClassroomAnnouncement}
              onAddMaterial={eduos.onAddClassroomMaterial}
              onAddGradeEntry={eduos.onAddClassroomGrade}
              onImportClassroomTasks={eduos.onImportClassroomTasks}
              onAppendSyncLog={eduos.onAppendSyncLog}
              onWorkspaceConnected={eduos.onWorkspaceConnected}
              onWorkspaceDisconnected={eduos.onWorkspaceDisconnected}
            />
          )}

          {!isAddingUser && !editingUser && eduos && tab === 'university_chat' && (
            <UniversityChatHub
              institutionId={institution?.id || 'orasoft'}
              institutionName={institution?.name || 'University'}
              currentUser={
                adminUser || {
                  id: 'admin',
                  institutionId: institution?.id || 'orasoft',
                  name: 'University Admin',
                  email: 'admin@campus.edu',
                  role: 'admin',
                }
              }
              users={users}
              courses={courses}
              faculties={institution?.faculties || []}
              departments={institution?.departments || []}
              channels={eduos.chatChannels}
              messages={eduos.chatMessages}
              workspaceConfig={eduos.workspaceConfig}
              onCreateChannel={eduos.onCreateChatChannel}
              onSendMessage={eduos.onSendChatMessage}
              onLinkChannelGoogleSpace={eduos.onLinkChannelGoogleSpace}
              onAppendSyncLog={eduos.onAppendSyncLog}
              onWorkspaceConnected={eduos.onWorkspaceConnected}
              onWorkspaceDisconnected={eduos.onWorkspaceDisconnected}
            />
          )}

          {!isAddingUser && !editingUser && eduos && tab === 'online_meet' && (
            <OnlineMeetHub
              institutionId={institution?.id || 'orasoft'}
              institutionName={institution?.name || 'University'}
              currentUser={
                adminUser || {
                  id: 'admin',
                  institutionId: institution?.id || 'orasoft',
                  name: 'University Admin',
                  email: 'admin@campus.edu',
                  role: 'admin',
                }
              }
              courses={courses}
              subjects={subjects}
              liveClasses={liveClasses}
              workspaceConfig={eduos.workspaceConfig}
              activeHoliday={eduos.activeHoliday}
              onCreateSession={eduos.onCreateMeetSession}
              onUpdateSession={eduos.onUpdateMeetSession}
              onAddCalendarEvent={eduos.onAddCalendarEvent}
              onBroadcastNotification={eduos.onBroadcastNotification}
              onAppendSyncLog={eduos.onAppendSyncLog}
              onWorkspaceConnected={eduos.onWorkspaceConnected}
              onWorkspaceDisconnected={eduos.onWorkspaceDisconnected}
            />
          )}

          {!isAddingUser && !editingUser && eduos && tab === 'tasks_hub' && (
            <TasksAndAssignmentsHub
              institutionId={institution?.id || 'orasoft'}
              institutionName={institution?.name || 'University'}
              currentUser={
                adminUser || {
                  id: 'admin',
                  institutionId: institution?.id || 'orasoft',
                  name: 'University Admin',
                  email: 'admin@campus.edu',
                  role: 'admin',
                }
              }
              courses={courses}
              subjects={subjects}
              tasks={eduos.academicTasks}
              workspaceConfig={eduos.workspaceConfig}
              onAddTask={eduos.onAddAcademicTask}
              onToggleTaskStatus={eduos.onToggleTaskStatus}
              onLinkTaskGoogle={eduos.onLinkTaskGoogle}
              onAppendSyncLog={eduos.onAppendSyncLog}
              onWorkspaceConnected={eduos.onWorkspaceConnected}
              onWorkspaceDisconnected={eduos.onWorkspaceDisconnected}
            />
          )}

          {!isAddingUser && !editingUser && tab === 'cameras' && (
            <CameraManagementWorkspace
              institution={institution}
              selectedCampusId={selectedCampusId}
              courses={courses}
              subjects={subjects}
              timetable={timetable}
              onNotify={notify}
            />
          )}

          {!isAddingUser &&
            !editingUser &&
            [
              'semesters_mgmt',
              'examinations_mgmt',
              'results_approval',
              'supplementary_exams',
              'promotion_mgmt',
              'academic_reports',
            ].includes(tab) && (
              <AcademicManagementWorkspace
                institution={institution}
                users={users}
                courses={courses}
                subjects={subjects}
                initialSubTab={
                  (
                    {
                      semesters_mgmt: 'semesters',
                      examinations_mgmt: 'examinations',
                      results_approval: 'approvals',
                      supplementary_exams: 'supplementary',
                      promotion_mgmt: 'promotion',
                      academic_reports: 'reports',
                    } as Record<string, AcademicSubTab>
                  )[tab] || 'semesters'
                }
                onNotify={notify}
              />
            )}
        </main>
      </div>
    </div>
  );
};
