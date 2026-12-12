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
  KnowledgeDocument,
} from '../types';
import { RegistrationForm } from './RegistrationForm';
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
} from 'lucide-react';

export type AdminNavTab =
  | 'dashboard'
  | 'students'
  | 'teachers'
  | 'staff'
  | 'attendance_analytics'
  | 'academic_analytics'
  | 'departments'
  | 'courses'
  | 'user_management'
  | 'system_settings'
  | 'reports';

interface AdminPortalProps {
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
  onClose: () => void;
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
  settings: InstituteSettings;
  onUpdateSettings: (s: InstituteSettings) => void;
  knowledgeDocuments?: KnowledgeDocument[];
  onPreviewRole?: (role: 'student' | 'teacher' | 'staff') => void;
}

const SIDEBAR_ITEMS: { id: AdminNavTab; label: string; icon: React.ReactNode }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4 shrink-0" /> },
  { id: 'students', label: 'Students', icon: <GraduationCap className="w-4 h-4 shrink-0" /> },
  { id: 'teachers', label: 'Teachers', icon: <BookOpenCheck className="w-4 h-4 shrink-0" /> },
  { id: 'staff', label: 'Staff', icon: <Briefcase className="w-4 h-4 shrink-0" /> },
  { id: 'attendance_analytics', label: 'Attendance Analytics', icon: <Activity className="w-4 h-4 shrink-0" /> },
  { id: 'academic_analytics', label: 'Academic Analytics', icon: <BarChart3 className="w-4 h-4 shrink-0" /> },
  { id: 'departments', label: 'Departments', icon: <Building2 className="w-4 h-4 shrink-0" /> },
  { id: 'courses', label: 'Courses', icon: <BookOpen className="w-4 h-4 shrink-0" /> },
  { id: 'user_management', label: 'User Management', icon: <Users className="w-4 h-4 shrink-0" /> },
  { id: 'system_settings', label: 'System Settings', icon: <Settings className="w-4 h-4 shrink-0" /> },
  { id: 'reports', label: 'Reports', icon: <FileSpreadsheet className="w-4 h-4 shrink-0" /> },
];

export const AdminPortal: React.FC<AdminPortalProps> = ({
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
  onClose,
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
  settings,
  onUpdateSettings,
  knowledgeDocuments = [],
  onPreviewRole,
}) => {
  const todayStr = new Date().toISOString().split('T')[0];
  const [tab, setTab] = useState<AdminNavTab>('dashboard');
  const [userMgmtSubTab, setUserMgmtSubTab] = useState<'directory' | 'finance' | 'certificates'>('directory');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [isAddingUser, setIsAddingUser] = useState<Role | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Attendance Filtering State
  const [attFilterType, setAttFilterType] = useState<'daily' | 'monthly' | 'yearly'>('daily');
  const [attFilterDate, setAttFilterDate] = useState(todayStr);
  const [attFilterMonth, setAttFilterMonth] = useState(todayStr.substring(0, 7));
  const [attFilterYear, setAttFilterYear] = useState(todayStr.substring(0, 4));
  const [selectedStudentModal, setSelectedStudentModal] = useState<User | null>(null);

  // Certificate Issuance State
  const [issuingCertToStudent, setIssuingCertToStudent] = useState<User | null>(null);
  const [certTitle, setCertTitle] = useState('');
  const [certDate, setCertDate] = useState(todayStr);
  const [certDesc, setCertDesc] = useState('');

  // Academic Management States
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [editingTimetable, setEditingTimetable] = useState<TimetableEntry | null>(null);

  // Broadcast State
  const [broadcastContent, setBroadcastContent] = useState('');
  const [broadcastTarget, setBroadcastTarget] = useState<Role | 'all'>('all');
  const [noticeBanner, setNoticeBanner] = useState<string | null>(null);

  // Event Form State
  const [eventTitle, setEventTitle] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [eventType, setEventType] = useState<'holiday' | 'exam' | 'workshop'>('workshop');

  // New Challan Form State
  const [showChallanForm, setShowChallanForm] = useState(false);
  const [challanStudentId, setChallanStudentId] = useState('');
  const [challanAmount, setChallanAmount] = useState('5000');
  const [challanMonth, setChallanMonth] = useState('September 2025');

  const notify = (msg: string) => {
    setNoticeBanner(msg);
    setTimeout(() => setNoticeBanner(null), 4000);
  };

  const studentsList = useMemo(() => users.filter((u) => u.role === 'student'), [users]);
  const teachersList = useMemo(() => users.filter((u) => u.role === 'teacher'), [users]);
  const staffList = useMemo(() => users.filter((u) => u.role === 'staff'), [users]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter(
      (u) =>
        !q ||
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.rollNo || '').toLowerCase().includes(q)
    );
  }, [users, searchQuery]);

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

  const handleDeleteUser = (id: string) => {
    if (window.confirm('Permanently remove this user from Orasoft systems?')) {
      onUpdateUsers(users.filter((u) => u.id !== id));
    }
  };

  const handleWithdrawUser = (id: string) => {
    if (window.confirm('Mark student as WITHDRAWN? This removes them from their course and semester.')) {
      onUpdateUsers(
        users.map((u) =>
          u.id === id
            ? {
                ...u,
                status: 'withdrawn',
                course: undefined,
                semester: undefined,
              }
            : u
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
    link.download = `orasoft_attendance_${attFilterType}_${periodLabel}.csv`;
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
    link.download = `orasoft_finance_report_${todayStr}.csv`;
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
      url: `https://orasoft.edu.pk/verify/${Date.now()}`,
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
              className="px-3.5 py-2 bg-white border border-slate-200 rounded-lg text-sm outline-none focus:border-amber-500"
            />
            <button
              onClick={() => setIsAddingUser(addRole)}
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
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
                        className="font-semibold text-slate-900 hover:text-amber-600 text-left"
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

  const activeLabel = SIDEBAR_ITEMS.find((i) => i.id === tab)?.label || 'Dashboard';

  return (
    <div className="min-h-screen w-full bg-slate-50 text-slate-900 flex flex-col lg:flex-row">
      {/* Mobile Header */}
      <div className="lg:hidden bg-slate-950 text-white px-4 py-3 flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center gap-3">
          <span className="w-8 h-8 rounded-lg bg-amber-500 text-slate-950 flex items-center justify-center font-extrabold text-sm">
            A
          </span>
          <span className="font-bold tracking-tight whitespace-nowrap">Admin Console</span>
        </div>
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="p-2 rounded-lg hover:bg-white/10"
          aria-label="Toggle navigation"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Dedicated Executive Obsidian Admin Sidebar (260px) */}
      <aside
        className={`${
          mobileMenuOpen ? 'fixed inset-0 z-50 flex' : 'hidden'
        } lg:flex lg:w-64 lg:shrink-0 flex-col bg-slate-950 text-slate-200 border-r border-slate-800 print:hidden`}
      >
        <div className="px-6 py-6 border-b border-slate-800 flex items-center justify-between">
          <div>
            <p className="text-lg font-extrabold tracking-tight text-white whitespace-nowrap">
              Orasoft HQ
            </p>
            <p className="text-xs text-amber-400 mt-0.5 truncate">Executive Control Center</p>
          </div>
          {mobileMenuOpen && (
            <button onClick={() => setMobileMenuOpen(false)} className="lg:hidden p-1.5 text-slate-400">
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {SIDEBAR_ITEMS.map((item) => {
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
                    ? 'bg-amber-500 text-slate-950 font-semibold shadow-sm'
                    : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                }`}
              >
                {item.icon}
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 space-y-2">
          {onPreviewRole && (
            <div className="space-y-1 pb-2 border-b border-slate-800">
              <p className="text-[11px] font-semibold text-slate-400 px-1">Inspect Role Portals</p>
              <div className="grid grid-cols-3 gap-1">
                <button
                  onClick={() => onPreviewRole('student')}
                  className="py-1.5 bg-slate-900 hover:bg-indigo-900 text-slate-300 hover:text-white rounded text-[11px] font-semibold"
                >
                  Student
                </button>
                <button
                  onClick={() => onPreviewRole('teacher')}
                  className="py-1.5 bg-slate-900 hover:bg-orange-700 text-slate-300 hover:text-white rounded text-[11px] font-semibold"
                >
                  Teacher
                </button>
                <button
                  onClick={() => onPreviewRole('staff')}
                  className="py-1.5 bg-slate-900 hover:bg-emerald-800 text-slate-300 hover:text-white rounded text-[11px] font-semibold"
                >
                  Staff
                </button>
              </div>
            </div>
          )}
          <button
            onClick={onClose}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-slate-900 hover:bg-red-600 text-slate-200 hover:text-white text-xs font-semibold transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" /> Exit Admin Console
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Contextual Top Bar */}
        <header className="bg-white border-b border-slate-200 px-6 lg:px-10 h-16 flex items-center justify-between gap-4 sticky top-0 z-30 print:hidden">
          <div className="flex items-center gap-2 text-sm min-w-0">
            <span className="text-slate-400 font-medium whitespace-nowrap">Admin Console</span>
            <span className="text-slate-300">/</span>
            <span className="font-bold text-slate-900 truncate">{activeLabel}</span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={onToggleCampus}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 border transition-colors whitespace-nowrap ${
                isCampusMode
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                  : 'bg-slate-50 border-slate-200 text-slate-600'
              }`}
            >
              <MapPin className="w-3.5 h-3.5" />
              {isCampusMode ? 'GPS: Simulation' : 'GPS: Live'}
            </button>
            <button
              onClick={() => setTab('user_management')}
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold whitespace-nowrap"
            >
              Manage Accounts
            </button>
          </div>
        </header>

        {/* Notification Toast */}
        {noticeBanner && (
          <div className="mx-6 lg:mx-10 mt-4 p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold">
            {noticeBanner}
          </div>
        )}

        {/* Modals */}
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
                  <div className="flex justify-between py-1 border-b border-slate-200">
                    <span className="text-slate-500">Start / End</span>
                    <span className="font-mono text-slate-900">
                      {selectedStudentModal.courseStartDate || '—'} / {selectedStudentModal.courseEndDate || '—'}
                    </span>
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
          {/* Add/Edit User Form Override when triggered from Students/Teachers/Staff/User Management */}
          {(isAddingUser || editingUser) && (
            <div className="bg-white p-6 border border-slate-200 rounded-xl">
              <RegistrationForm
                role={isAddingUser || editingUser?.role || 'student'}
                initialData={editingUser || undefined}
                onSubmit={(data) => {
                  if (editingUser) {
                    onUpdateUsers(users.map((u) => (u.id === editingUser.id ? { ...u, ...data } : u)));
                  } else {
                    onUpdateUsers([
                      ...users,
                      { ...data, id: Date.now().toString(), role: isAddingUser!, profileComplete: true, status: 'active' },
                    ]);
                  }
                  setIsAddingUser(null);
                  setEditingUser(null);
                  notify('User account saved.');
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
                  Institute Command Overview
                </h1>
                <p className="text-sm text-slate-500 mt-1">
                  Real-time governance across students, faculty, operations staff, finance, and AI knowledge systems.
                </p>
              </div>

              {/* 5 Requested Admin Dashboard Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
                <button
                  onClick={() => setTab('user_management')}
                  className="bg-white border border-slate-200 rounded-xl p-5 text-left hover:border-amber-500 transition-colors"
                >
                  <p className="text-xs font-medium text-slate-500">Total Users</p>
                  <p className="text-3xl font-bold text-slate-900 font-mono tabular-nums mt-2">{users.length}</p>
                  <p className="text-xs text-slate-500 mt-2">
                    {studentsList.length} Students · {teachersList.length} Faculty · {staffList.length} Staff
                  </p>
                </button>

                <button
                  onClick={() => setTab('attendance_analytics')}
                  className="bg-white border border-slate-200 rounded-xl p-5 text-left hover:border-amber-500 transition-colors"
                >
                  <p className="text-xs font-medium text-slate-500">Attendance Statistics</p>
                  <p className="text-3xl font-bold text-emerald-700 font-mono tabular-nums mt-2">
                    {attendanceTodayRate}%
                  </p>
                  <p className="text-xs text-slate-500 mt-2">
                    {attendance.filter((a) => a.date === todayStr).length} logs today
                  </p>
                </button>

                <button
                  onClick={() => setTab('academic_analytics')}
                  className="bg-white border border-slate-200 rounded-xl p-5 text-left hover:border-amber-500 transition-colors"
                >
                  <p className="text-xs font-medium text-slate-500">Academic Performance</p>
                  <p className="text-3xl font-bold text-blue-700 font-mono tabular-nums mt-2">
                    {courses.length} / {subjects.length}
                  </p>
                  <p className="text-xs text-slate-500 mt-2">
                    Programs & Subjects · {certificates.length} Certs
                  </p>
                </button>

                <button
                  onClick={() => setTab('system_settings')}
                  className="bg-white border border-slate-200 rounded-xl p-5 text-left hover:border-amber-500 transition-colors"
                >
                  <p className="text-xs font-medium text-slate-500">System Health</p>
                  <p className="text-3xl font-bold text-amber-600 font-mono tabular-nums mt-2">
                    {knowledgeDocuments.length} Docs
                  </p>
                  <p className="text-xs text-slate-500 mt-2">
                    {knowledgeDocuments.reduce((a, d) => a + (d.chunkCount || 0), 0)} RAG vectors ·{' '}
                    {isCampusMode ? 'GPS Sim' : 'GPS Live'}
                  </p>
                </button>

                <button
                  onClick={() => setTab('reports')}
                  className="bg-white border border-slate-200 rounded-xl p-5 text-left hover:border-amber-500 transition-colors"
                >
                  <p className="text-xs font-medium text-slate-500">Recent Activity</p>
                  <p className="text-3xl font-bold text-slate-900 font-mono tabular-nums mt-2">
                    {authLogs.length}
                  </p>
                  <p className="text-xs text-slate-500 mt-2">
                    {leaveRequests.filter((l) => l.status === 'pending').length} pending leaves
                  </p>
                </button>
              </div>

              {/* Leave Queue & Recent Auth Activity */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <h2 className="text-base font-bold text-slate-900">Leave Requests Queue</h2>
                  <div className="divide-y divide-slate-100">
                    {leaveRequests.map((lr) => {
                      const applicant = users.find((u) => u.id === lr.userId);
                      return (
                        <div key={lr.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="text-sm font-semibold text-slate-900">
                              {applicant?.name || 'User'} · <span className="capitalize text-amber-700">{lr.type}</span>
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
                  <h2 className="text-base font-bold text-slate-900">Recent Authentication Activity</h2>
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
                    {authLogs.length === 0 && <p className="py-6 text-sm text-slate-400">No auth activity recorded yet.</p>}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ==================== 2. STUDENTS ==================== */}
          {!isAddingUser && !editingUser && tab === 'students' && renderRoleUserTable('student', 'Students Management', 'student')}

          {/* ==================== 3. TEACHERS ==================== */}
          {!isAddingUser && !editingUser && tab === 'teachers' && renderRoleUserTable('teacher', 'Teachers Management', 'teacher')}

          {/* ==================== 4. STAFF ==================== */}
          {!isAddingUser && !editingUser && tab === 'staff' && renderRoleUserTable('staff', 'Staff Management', 'staff')}

          {/* ==================== 5. ATTENDANCE ANALYTICS ==================== */}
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

          {/* ==================== 6. ACADEMIC ANALYTICS ==================== */}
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
                            <div className="h-full bg-amber-500 rounded-full" style={{ width: `${Math.max(4, pct)}%` }} />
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

          {/* ==================== 7. DEPARTMENTS (Programs & Campus Calendar) ==================== */}
          {!isAddingUser && !editingUser && tab === 'departments' && (
            <div className="space-y-8">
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
                      <label className="block text-xs font-semibold text-slate-600 mb-1">Department / Program Title</label>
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
                      className="px-4 py-2.5 bg-amber-500 text-slate-950 rounded-lg text-xs font-bold"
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

              {/* Institute Calendar Events */}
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

          {/* ==================== 8. COURSES (Subjects & Timetable) ==================== */}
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
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">Subject Title</label>
                      <input
                        type="text"
                        className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm"
                        value={editingSubject.title}
                        onChange={(e) => setEditingSubject({ ...editingSubject, title: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">Code</label>
                      <input
                        type="text"
                        placeholder="CS-101"
                        className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm"
                        value={editingSubject.code}
                        onChange={(e) => setEditingSubject({ ...editingSubject, code: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">Department</label>
                      <select
                        className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-sm"
                        value={editingSubject.courseId}
                        onChange={(e) => setEditingSubject({ ...editingSubject, courseId: e.target.value })}
                      >
                        {courses.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.title}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => {
                          if (editingSubject.id)
                            onUpdateSubjects(subjects.map((s) => (s.id === editingSubject.id ? editingSubject : s)));
                          else onUpdateSubjects([...subjects, { ...editingSubject, id: Date.now().toString() }]);
                          setEditingSubject(null);
                        }}
                        className="px-4 py-2.5 bg-amber-500 text-slate-950 rounded-lg text-xs font-bold flex-1"
                      >
                        Save
                      </button>
                      <button
                        onClick={() => setEditingSubject(null)}
                        className="px-3 py-2.5 text-xs font-semibold text-slate-500"
                      >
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
                      })
                    }
                    className="px-4 py-2 bg-slate-900 text-white rounded-lg text-xs font-semibold"
                  >
                    + Add Slot
                  </button>
                </div>

                {editingTimetable && (
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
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
                        className="px-4 py-2 bg-amber-500 text-slate-950 rounded-lg text-xs font-bold flex-1"
                      >
                        Save
                      </button>
                      <button
                        onClick={() => setEditingTimetable(null)}
                        className="px-2 py-2 text-xs text-slate-500"
                      >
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
                            {t.day} · {t.startTime} - {t.endTime}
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

          {/* ==================== 9. USER MANAGEMENT (Directory + Finance + Certificates) ==================== */}
          {!isAddingUser && !editingUser && tab === 'user_management' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-slate-900">User Management & Ledgers</h1>
                  <p className="text-sm text-slate-500">
                    Manage system accounts, student fee challans, payroll, and official certificates.
                  </p>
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
                      <option value="">+ Register New Account</option>
                      <option value="student">New Student</option>
                      <option value="teacher">New Teacher</option>
                      <option value="staff">New Staff</option>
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
                              {u.course || 'None'} · {u.status || 'active'}
                            </td>
                            <td className="px-5 py-3 text-right space-x-3 whitespace-nowrap">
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
                                    Cert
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
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">Student</label>
                        <select
                          className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm"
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
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">Amount (PKR)</label>
                        <input
                          type="number"
                          className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                          value={challanAmount}
                          onChange={(e) => setChallanAmount(e.target.value)}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">Month</label>
                        <input
                          type="text"
                          className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                          value={challanMonth}
                          onChange={(e) => setChallanMonth(e.target.value)}
                        />
                      </div>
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
                      <h2 className="text-base font-bold text-slate-900">Faculty & Staff Payroll Ledger</h2>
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

          {/* ==================== 10. SYSTEM SETTINGS ==================== */}
          {!isAddingUser && !editingUser && tab === 'system_settings' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-slate-900">System Settings & Security</h1>
                <p className="text-sm text-slate-500">
                  Configure payment coordinates, automated absence alerts, SMS logs, and auth audit logs.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <h2 className="text-base font-bold text-slate-900">Payment Configuration</h2>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      EasyPaisa / JazzCash Account
                    </label>
                    <input
                      type="text"
                      value={settings.paymentNumber}
                      onChange={(e) => onUpdateSettings({ ...settings, paymentNumber: e.target.value })}
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm font-mono"
                    />
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <h2 className="text-base font-bold text-slate-900">Automated Absence Check</h2>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Daily Cut-Off Time</label>
                    <input
                      type="time"
                      value={settings.absenceCheckTime}
                      onChange={(e) => onUpdateSettings({ ...settings, absenceCheckTime: e.target.value })}
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                    />
                    <p className="text-xs text-slate-500 mt-2">
                      {settings.lastAbsenceCheckDate === todayStr
                        ? `Completed today at ${settings.absenceCheckTime}`
                        : `Scheduled for ${settings.absenceCheckTime}`}
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h2 className="text-base font-bold text-slate-900">Security Authentication Logs</h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500">
                      <tr>
                        <th className="px-4 py-2.5">User / Role</th>
                        <th className="px-4 py-2.5">Action</th>
                        <th className="px-4 py-2.5">IP</th>
                        <th className="px-4 py-2.5">Timestamp</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {authLogs.slice(0, 20).map((l) => (
                        <tr key={l.id}>
                          <td className="px-4 py-2.5 font-semibold text-slate-900">
                            {l.userName} ({l.role})
                          </td>
                          <td className="px-4 py-2.5 uppercase font-bold text-emerald-700">{l.action}</td>
                          <td className="px-4 py-2.5 font-mono text-slate-500">{l.ip}</td>
                          <td className="px-4 py-2.5 text-slate-500">{new Date(l.timestamp).toLocaleString()}</td>
                        </tr>
                      ))}
                      {authLogs.length === 0 && (
                        <tr>
                          <td colSpan={4} className="px-4 py-8 text-center text-slate-400">
                            No security logs recorded yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h2 className="text-base font-bold text-slate-900">Automated Parent SMS History</h2>
                <div className="divide-y divide-slate-100 text-xs">
                  {automatedNotifications
                    .slice()
                    .reverse()
                    .slice(0, 15)
                    .map((n) => (
                      <div key={n.id} className="py-2.5 flex items-center justify-between gap-4">
                        <div>
                          <span className="font-mono font-semibold text-slate-800">{n.recipientPhone}</span>
                          <p className="text-slate-600 mt-0.5">{n.message}</p>
                        </div>
                        <span className="uppercase font-bold text-emerald-700 shrink-0">{n.status}</span>
                      </div>
                    ))}
                  {automatedNotifications.length === 0 && (
                    <p className="py-6 text-sm text-slate-400">No automated SMS notifications sent yet.</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ==================== 11. REPORTS & BROADCASTS ==================== */}
          {!isAddingUser && !editingUser && tab === 'reports' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-slate-900">Institute Reports & Campus Broadcasts</h1>
                  <p className="text-sm text-slate-500">
                    Download attendance and financial exports or send campus-wide notices.
                  </p>
                </div>
                <div className="flex flex-wrap gap-3">
                  <button
                    onClick={exportAttendanceCSV}
                    className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" /> Attendance CSV
                  </button>
                  <button
                    onClick={exportFinanceCSV}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" /> Finance CSV
                  </button>
                </div>
              </div>

              <form onSubmit={handleSendBroadcast} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h2 className="text-base font-bold text-slate-900">Campus Broadcast Center</h2>
                <div className="flex flex-wrap gap-3">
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
                </div>
                <textarea
                  required
                  placeholder="Write an official campus announcement..."
                  value={broadcastContent}
                  onChange={(e) => setBroadcastContent(e.target.value)}
                  className="w-full h-28 p-3 bg-slate-50 border border-slate-200 rounded-lg text-sm outline-none focus:border-amber-500"
                />
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-lg text-xs font-bold"
                >
                  Send Broadcast
                </button>
              </form>

              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                <h2 className="text-base font-bold text-slate-900">Broadcast & Approval History</h2>
                <div className="divide-y divide-slate-100">
                  {messages
                    .slice()
                    .reverse()
                    .map((m) => (
                      <div key={m.id} className="py-3 space-y-2">
                        <div className="flex justify-between text-xs text-slate-400">
                          <span className="font-semibold uppercase text-amber-700">To: {m.receiverRole}</span>
                          <span className="font-mono">{new Date(m.timestamp).toLocaleString()}</span>
                        </div>
                        <p className="text-sm text-slate-800">{m.content}</p>
                        {m.type === 'cert_approval' && m.metadata && (
                          <div className="flex gap-2">
                            <button
                              onClick={() => {
                                const student = users.find((u) => u.id === m.metadata.studentId);
                                if (student) {
                                  handleIssueCertSubmit(student, student.course || 'Professional IT Certification');
                                  notify(`Certificate approved for ${student.name}.`);
                                }
                              }}
                              className="px-3 py-1.5 bg-emerald-600 text-white rounded-md text-xs font-semibold"
                            >
                              Approve & Issue
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  {messages.length === 0 && <p className="py-6 text-sm text-slate-400">No broadcasts dispatched yet.</p>}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
