import React, { useState, useMemo } from 'react';
import {
  AttendanceRecord,
  AutomatedNotification,
  Certificate,
  Course,
  FeeRecord,
  KnowledgeDocument,
  LeaveRequest,
  Payroll,
  SystemMessage,
  User,
} from '../../types';
import {
  LayoutDashboard,
  Users,
  CalendarCheck2,
  FolderOpen,
  FileBarChart,
  Bell,
  UserCircle,
  DoorOpen,
  LogOut,
  Download,
  Camera,
  Check,
  X,
  Menu,
} from 'lucide-react';

export type StaffNavTab =
  | 'dashboard'
  | 'student_records'
  | 'leave_records'
  | 'documents'
  | 'attendance_reports'
  | 'notifications'
  | 'profile';

interface StaffPortalProps {
  user: User;
  users: User[];
  courses: Course[];
  attendance: AttendanceRecord[];
  certificates: Certificate[];
  fees: FeeRecord[];
  payrolls: Payroll[];
  leaveRequests: LeaveRequest[];
  onUpdateLeaveRequests: (lr: LeaveRequest[]) => void;
  documents: KnowledgeDocument[];
  automatedNotifications: AutomatedNotification[];
  messages: SystemMessage[];
  onOpenGateScanner: () => void;
  onOpenAttendance: () => void;
  onOpenRegister: () => void;
  onLogout: () => void;
  isAdminPreview?: boolean;
  onExitPreview?: () => void;
}

const SIDEBAR_ITEMS: { id: StaffNavTab; label: string; icon: React.ReactNode }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4 shrink-0" /> },
  { id: 'student_records', label: 'Student Records', icon: <Users className="w-4 h-4 shrink-0" /> },
  { id: 'leave_records', label: 'Leave Records', icon: <CalendarCheck2 className="w-4 h-4 shrink-0" /> },
  { id: 'documents', label: 'Documents', icon: <FolderOpen className="w-4 h-4 shrink-0" /> },
  { id: 'attendance_reports', label: 'Attendance Reports', icon: <FileBarChart className="w-4 h-4 shrink-0" /> },
  { id: 'notifications', label: 'Notifications', icon: <Bell className="w-4 h-4 shrink-0" /> },
  { id: 'profile', label: 'Profile', icon: <UserCircle className="w-4 h-4 shrink-0" /> },
];

export const StaffPortal: React.FC<StaffPortalProps> = ({
  user,
  users,
  courses,
  attendance,
  certificates,
  fees,
  payrolls,
  leaveRequests,
  onUpdateLeaveRequests,
  documents,
  automatedNotifications,
  messages,
  onOpenGateScanner,
  onOpenAttendance,
  onOpenRegister,
  onLogout,
  isAdminPreview,
  onExitPreview,
}) => {
  const [activeTab, setActiveTab] = useState<StaffNavTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const todayStr = new Date().toISOString().split('T')[0];
  const [studentSearch, setStudentSearch] = useState('');
  const [leaveFilter, setLeaveFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [reportDate, setReportDate] = useState(todayStr);

  const allStudents = useMemo(() => users.filter((u) => u.role === 'student'), [users]);
  const activeStudents = useMemo(
    () => allStudents.filter((u) => u.status !== 'withdrawn'),
    [allStudents]
  );
  const pendingLeaves = useMemo(
    () => leaveRequests.filter((l) => l.status === 'pending'),
    [leaveRequests]
  );

  const recentChanges = useMemo(() => {
    const items: { id: string; label: string; detail: string; time: string }[] = [];
    leaveRequests
      .slice(-4)
      .reverse()
      .forEach((lr) => {
        const applicant = users.find((u) => u.id === lr.userId);
        items.push({
          id: `chg-lr-${lr.id}`,
          label: `Leave ${lr.status.toUpperCase()}`,
          detail: `${applicant?.name || 'Student'} (${lr.type}: ${lr.startDate})`,
          time: lr.appliedOn,
        });
      });
    certificates
      .slice(-3)
      .reverse()
      .forEach((c) => {
        const stu = users.find((u) => u.id === c.studentId);
        items.push({
          id: `chg-cert-${c.id}`,
          label: 'Certificate Issued',
          detail: `${stu?.name || 'Student'} — ${c.title}`,
          time: c.issueDate,
        });
      });
    return items.slice(0, 6);
  }, [leaveRequests, certificates, users]);

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    return allStudents.filter(
      (s) =>
        !q ||
        s.name.toLowerCase().includes(q) ||
        (s.rollNo || '').toLowerCase().includes(q) ||
        (s.course || '').toLowerCase().includes(q)
    );
  }, [allStudents, studentSearch]);

  const filteredLeaves = useMemo(() => {
    return leaveRequests
      .filter((l) => leaveFilter === 'all' || l.status === leaveFilter)
      .slice()
      .reverse();
  }, [leaveRequests, leaveFilter]);

  const gateLogsForDate = useMemo(
    () => attendance.filter((a) => a.type === 'gate' && a.date === reportDate),
    [attendance, reportDate]
  );

  const myPayrolls = payrolls.filter((p) => p.userId === user.id);
  const staffMessages = messages
    .filter((m) => m.receiverRole === 'all' || m.receiverRole === 'staff')
    .slice()
    .reverse();

  const handleLeaveDecision = (leaveId: string, status: 'approved' | 'rejected') => {
    onUpdateLeaveRequests(
      leaveRequests.map((item) => (item.id === leaveId ? { ...item, status } : item))
    );
  };

  const exportGateReportCSV = () => {
    const rows = [
      ['Name', 'Role', 'Roll No', 'Date', 'Entry Time', 'Status'],
      ...gateLogsForDate.map((g) => {
        const u = users.find((usr) => usr.id === g.userId);
        return [
          `"${u?.name || 'Unknown'}"`,
          u?.role || 'student',
          u?.rollNo || 'N/A',
          g.date,
          g.entryTime ? new Date(g.entryTime).toLocaleTimeString() : 'N/A',
          g.status,
        ];
      }),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `orasoft_staff_gate_report_${reportDate}.csv`;
    link.click();
  };

  const activeLabel = SIDEBAR_ITEMS.find((i) => i.id === activeTab)?.label || 'Dashboard';

  return (
    <div className="min-h-screen w-full bg-slate-50 text-slate-900 flex flex-col lg:flex-row">
      {/* Mobile Header */}
      <div className="lg:hidden bg-emerald-950 text-white px-4 py-3 flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center gap-3">
          <span className="w-8 h-8 rounded-lg bg-emerald-500 flex items-center justify-center font-bold text-sm">
            O
          </span>
          <span className="font-bold tracking-tight whitespace-nowrap">Operations Desk</span>
        </div>
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="p-2 rounded-lg hover:bg-white/10"
          aria-label="Toggle navigation"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Dedicated Staff Sidebar (260px) */}
      <aside
        className={`${
          mobileMenuOpen ? 'fixed inset-0 z-50 flex' : 'hidden'
        } lg:flex lg:w-64 lg:shrink-0 flex-col bg-emerald-950 text-emerald-50 border-r border-emerald-900/70 print:hidden`}
      >
        <div className="px-6 py-6 border-b border-emerald-900/70 flex items-center justify-between">
          <div>
            <p className="text-lg font-extrabold tracking-tight text-white whitespace-nowrap">
              Orasoft Operations
            </p>
            <p className="text-xs text-emerald-300 mt-0.5 truncate">
              Administrative Support Desk
            </p>
          </div>
          {mobileMenuOpen && (
            <button onClick={() => setMobileMenuOpen(false)} className="lg:hidden p-1.5 text-emerald-200">
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {SIDEBAR_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-emerald-200 hover:bg-emerald-900/70 hover:text-white'
                }`}
              >
                {item.icon}
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-emerald-900/70 space-y-2">
          <div className="flex items-center gap-3 px-2 py-1.5">
            <img
              src={user.pic || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name)}`}
              alt={user.name}
              className="w-9 h-9 rounded-lg object-cover border border-emerald-700 shrink-0"
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white truncate">{user.name}</p>
              <p className="text-xs text-emerald-300 font-mono truncate">Staff Officer</p>
            </div>
          </div>
          {isAdminPreview && onExitPreview && (
            <button
              onClick={onExitPreview}
              className="w-full py-2 px-3 rounded-lg bg-amber-500/20 text-amber-200 hover:bg-amber-500/30 text-xs font-semibold transition-colors"
            >
              Return to Admin Console
            </button>
          )}
          <button
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-emerald-900/80 hover:bg-red-600/90 text-emerald-100 hover:text-white text-xs font-semibold transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Contextual Top Bar */}
        <header className="bg-white border-b border-slate-200 px-6 lg:px-10 h-16 flex items-center justify-between gap-6 sticky top-0 z-30 print:hidden">
          <div className="flex items-center gap-2 text-sm min-w-0">
            <span className="text-slate-400 font-medium whitespace-nowrap">Staff Portal</span>
            <span className="text-slate-300">/</span>
            <span className="font-bold text-slate-900 truncate">{activeLabel}</span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={onOpenGateScanner}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <DoorOpen className="w-3.5 h-3.5" /> Gate Entrance Scanner
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 lg:p-10 max-w-6xl w-full mx-auto space-y-8">
          {/* ==================== 1. DASHBOARD ==================== */}
          {activeTab === 'dashboard' && (
            <div className="space-y-8">
              <div>
                <h1 className="text-2xl lg:text-3xl font-extrabold text-slate-900 tracking-tight">
                  Campus Operations Desk
                </h1>
                <p className="text-sm text-slate-500 mt-1">
                  Student records coordination, leave approvals, gate check-ins, and document administration.
                </p>
              </div>

              {/* 4 Requested Staff Dashboard Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <button
                  onClick={() => setActiveTab('student_records')}
                  className="bg-white border border-slate-200 rounded-xl p-5 text-left hover:border-emerald-500 transition-colors"
                >
                  <p className="text-xs font-medium text-slate-500">Total Students</p>
                  <p className="text-3xl font-bold text-slate-900 font-mono tabular-nums mt-2">
                    {allStudents.length}
                  </p>
                  <p className="text-xs text-slate-500 mt-2">
                    Across {courses.length} active programs
                  </p>
                </button>

                <button
                  onClick={() => setActiveTab('student_records')}
                  className="bg-white border border-slate-200 rounded-xl p-5 text-left hover:border-emerald-500 transition-colors"
                >
                  <p className="text-xs font-medium text-slate-500">Active Records</p>
                  <p className="text-3xl font-bold text-emerald-700 font-mono tabular-nums mt-2">
                    {activeStudents.length}
                  </p>
                  <p className="text-xs text-slate-500 mt-2">
                    {attendance.filter((a) => a.type === 'gate' && a.date === todayStr).length} checked in today
                  </p>
                </button>

                <button
                  onClick={() => setActiveTab('leave_records')}
                  className="bg-white border border-slate-200 rounded-xl p-5 text-left hover:border-emerald-500 transition-colors"
                >
                  <p className="text-xs font-medium text-slate-500">Pending Requests</p>
                  <p className="text-3xl font-bold text-amber-600 font-mono tabular-nums mt-2">
                    {pendingLeaves.length}
                  </p>
                  <p className="text-xs text-slate-500 mt-2">
                    Leave requests awaiting action
                  </p>
                </button>

                <button
                  onClick={() => setActiveTab('documents')}
                  className="bg-white border border-slate-200 rounded-xl p-5 text-left hover:border-emerald-500 transition-colors"
                >
                  <p className="text-xs font-medium text-slate-500">Recent Changes</p>
                  <p className="text-3xl font-bold text-slate-900 font-mono tabular-nums mt-2">
                    {recentChanges.length}
                  </p>
                  <p className="text-xs text-slate-500 mt-2">
                    {certificates.length} certs · {fees.length} challans
                  </p>
                </button>
              </div>

              {/* Operations Workspace Split */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                    <h2 className="text-base font-bold text-slate-900">Pending Leave Queue</h2>
                    <button
                      onClick={() => setActiveTab('leave_records')}
                      className="text-xs font-semibold text-emerald-700 hover:underline whitespace-nowrap"
                    >
                      All Leave Records
                    </button>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {pendingLeaves.slice(0, 5).map((lr) => {
                      const applicant = users.find((u) => u.id === lr.userId);
                      return (
                        <div key={lr.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="text-sm font-semibold text-slate-900">
                              {applicant?.name || 'Student'} · <span className="capitalize text-emerald-700">{lr.type}</span>
                            </p>
                            <p className="text-xs text-slate-500">
                              {lr.startDate} to {lr.endDate} — {lr.reason}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              onClick={() => handleLeaveDecision(lr.id, 'approved')}
                              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => handleLeaveDecision(lr.id, 'rejected')}
                              className="px-3 py-1.5 bg-slate-100 hover:bg-red-600 text-slate-700 hover:text-white rounded-lg text-xs font-semibold"
                            >
                              Reject
                            </button>
                          </div>
                        </div>
                      );
                    })}
                    {pendingLeaves.length === 0 && (
                      <p className="py-6 text-sm text-slate-400">All pending leave requests have been processed.</p>
                    )}
                  </div>
                </div>

                <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                    <h2 className="text-base font-bold text-slate-900">Recent Record Changes</h2>
                    <span className="font-mono text-xs text-slate-400 tabular-nums">{recentChanges.length}</span>
                  </div>
                  <div className="space-y-3">
                    {recentChanges.map((item) => (
                      <div key={item.id} className="pb-3 border-b border-slate-100 last:border-0">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-emerald-700">{item.label}</span>
                          <span className="font-mono text-slate-400">
                            {new Date(item.time).toLocaleDateString()}
                          </span>
                        </div>
                        <p className="text-sm text-slate-700 mt-0.5">{item.detail}</p>
                      </div>
                    ))}
                    {recentChanges.length === 0 && (
                      <p className="py-6 text-sm text-slate-400">No recent record changes logged.</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ==================== 2. STUDENT RECORDS ==================== */}
          {activeTab === 'student_records' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-slate-900">Student Records Registry</h1>
                  <p className="text-sm text-slate-500">
                    Enrollment status, parent contact numbers, gate attendance, and fee standings.
                  </p>
                </div>
                <input
                  type="text"
                  placeholder="Search by name, roll no, or course..."
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  className="px-4 py-2 bg-white border border-slate-200 rounded-lg text-sm outline-none focus:border-emerald-500 w-full sm:w-72"
                />
              </div>

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Student</th>
                      <th className="px-5 py-3">Roll No / Course</th>
                      <th className="px-5 py-3">Parent Contact</th>
                      <th className="px-5 py-3">Today Gate</th>
                      <th className="px-5 py-3 text-right">Account Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredStudents.map((s) => {
                      const gateToday = attendance.some(
                        (a) => a.userId === s.id && a.type === 'gate' && a.date === todayStr
                      );
                      return (
                        <tr key={s.id} className="hover:bg-slate-50">
                          <td className="px-5 py-3">
                            <p className="font-semibold text-slate-900">{s.name}</p>
                            <p className="text-xs text-slate-400">{s.email}</p>
                          </td>
                          <td className="px-5 py-3 text-slate-700">
                            <span className="font-mono text-xs">{s.rollNo || 'Pending'}</span> · {s.course || 'N/A'}
                          </td>
                          <td className="px-5 py-3 font-mono text-xs text-slate-600">
                            {s.parentPhone || s.phone || 'N/A'}
                          </td>
                          <td className="px-5 py-3 text-xs font-semibold">
                            {gateToday ? (
                              <span className="text-emerald-700">Entered Campus</span>
                            ) : (
                              <span className="text-slate-400">Not Scanned</span>
                            )}
                          </td>
                          <td className="px-5 py-3 text-right text-xs font-bold uppercase">
                            <span className={s.status === 'withdrawn' ? 'text-red-600' : 'text-emerald-700'}>
                              {s.status || 'active'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                    {filteredStudents.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-5 py-10 text-center text-sm text-slate-400">
                          No matching student records.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ==================== 3. LEAVE RECORDS ==================== */}
          {activeTab === 'leave_records' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-slate-900">Leave Records Administration</h1>
                  <p className="text-sm text-slate-500">Review, approve, or reject student absence requests.</p>
                </div>
                <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg">
                  {(['all', 'pending', 'approved', 'rejected'] as const).map((status) => (
                    <button
                      key={status}
                      onClick={() => setLeaveFilter(status)}
                      className={`px-3 py-1.5 rounded-md text-xs font-semibold capitalize transition-colors ${
                        leaveFilter === status
                          ? 'bg-emerald-600 text-white'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
                {filteredLeaves.map((lr) => {
                  const applicant = users.find((u) => u.id === lr.userId);
                  return (
                    <div key={lr.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <p className="font-bold text-slate-900">
                          {applicant?.name || 'Student'}{' '}
                          <span className="text-xs font-mono text-slate-400">({applicant?.rollNo || 'No ID'})</span>
                        </p>
                        <p className="text-sm text-slate-600 mt-0.5">
                          <span className="capitalize font-semibold text-emerald-700">{lr.type} Leave</span> ·{' '}
                          {lr.startDate} to {lr.endDate}
                        </p>
                        <p className="text-xs text-slate-500 mt-1">{lr.reason}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {lr.status === 'pending' ? (
                          <>
                            <button
                              onClick={() => handleLeaveDecision(lr.id, 'approved')}
                              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1"
                            >
                              <Check className="w-3.5 h-3.5" /> Approve
                            </button>
                            <button
                              onClick={() => handleLeaveDecision(lr.id, 'rejected')}
                              className="px-3.5 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1"
                            >
                              <X className="w-3.5 h-3.5" /> Reject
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
                {filteredLeaves.length === 0 && (
                  <p className="p-8 text-center text-sm text-slate-400">No leave records match this filter.</p>
                )}
              </div>
            </div>
          )}

          {/* ==================== 4. DOCUMENTS ==================== */}
          {activeTab === 'documents' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-slate-900">Official Documents & Ledgers</h1>
                <p className="text-sm text-slate-500">
                  Certificates issued, fee challan ledgers, and academic archive index.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <h2 className="text-base font-bold text-slate-900">Issued Certificates ({certificates.length})</h2>
                  <div className="divide-y divide-slate-100">
                    {certificates.map((c) => {
                      const stu = users.find((u) => u.id === c.studentId);
                      return (
                        <div key={c.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                          <div>
                            <p className="font-semibold text-slate-900">{c.title}</p>
                            <p className="text-xs text-slate-500">Recipient: {stu?.name || 'Student'}</p>
                          </div>
                          <span className="font-mono text-xs text-slate-500">
                            {new Date(c.issueDate).toLocaleDateString()}
                          </span>
                        </div>
                      );
                    })}
                    {certificates.length === 0 && (
                      <p className="py-6 text-sm text-slate-400">No certificates issued yet.</p>
                    )}
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <h2 className="text-base font-bold text-slate-900">Fee Challan Archive ({fees.length})</h2>
                  <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                    {fees.map((f) => {
                      const stu = users.find((u) => u.id === f.studentId);
                      return (
                        <div key={f.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                          <div>
                            <p className="font-semibold text-slate-900">{stu?.name || 'Student'}</p>
                            <p className="text-xs text-slate-500">
                              {f.month} · PKR {f.amount.toLocaleString()}
                            </p>
                          </div>
                          <span
                            className={`text-xs font-bold uppercase ${
                              f.status === 'paid' ? 'text-emerald-700' : 'text-amber-600'
                            }`}
                          >
                            {f.status}
                          </span>
                        </div>
                      );
                    })}
                    {fees.length === 0 && <p className="py-6 text-sm text-slate-400">No fee challans generated.</p>}
                  </div>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h2 className="text-base font-bold text-slate-900">Faculty Academic Documents ({documents.length})</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {documents.map((doc) => (
                    <div key={doc.id} className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between text-sm">
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 truncate">{doc.fileName}</p>
                        <p className="text-xs text-slate-500">
                          {doc.courseId} · {doc.uploadedByName}
                        </p>
                      </div>
                      <span className="font-mono text-xs text-slate-400 shrink-0 ml-3">
                        {new Date(doc.uploadDate).toLocaleDateString()}
                      </span>
                    </div>
                  ))}
                  {documents.length === 0 && (
                    <p className="text-sm text-slate-400 col-span-full">No course documents uploaded yet.</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ==================== 5. ATTENDANCE REPORTS ==================== */}
          {activeTab === 'attendance_reports' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-slate-900">Gate & Campus Attendance Reports</h1>
                  <p className="text-sm text-slate-500">
                    Daily campus entrance records and downloadable CSV attendance sheets.
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <input
                    type="date"
                    value={reportDate}
                    onChange={(e) => setReportDate(e.target.value)}
                    className="px-3.5 py-2 bg-white border border-slate-200 rounded-lg text-sm"
                  />
                  <button
                    onClick={exportGateReportCSV}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center gap-2 whitespace-nowrap"
                  >
                    <Download className="w-4 h-4" /> Export CSV
                  </button>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Member</th>
                      <th className="px-5 py-3">Role</th>
                      <th className="px-5 py-3">Roll No / Course</th>
                      <th className="px-5 py-3">Entry Time</th>
                      <th className="px-5 py-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {gateLogsForDate.map((g) => {
                      const u = users.find((usr) => usr.id === g.userId);
                      return (
                        <tr key={g.id} className="hover:bg-slate-50">
                          <td className="px-5 py-3 font-semibold text-slate-900">{u?.name || 'Unknown'}</td>
                          <td className="px-5 py-3 capitalize text-slate-600">{u?.role || 'student'}</td>
                          <td className="px-5 py-3 font-mono text-xs text-slate-600">
                            {u?.rollNo || u?.course || 'N/A'}
                          </td>
                          <td className="px-5 py-3 font-mono text-xs text-slate-500">
                            {g.entryTime ? new Date(g.entryTime).toLocaleTimeString() : '—'}
                          </td>
                          <td className="px-5 py-3 text-right font-semibold text-xs uppercase text-emerald-700">
                            {g.status}
                          </td>
                        </tr>
                      );
                    })}
                    {gateLogsForDate.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-5 py-10 text-center text-sm text-slate-400">
                          No gate check-in records for {reportDate}.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ==================== 6. NOTIFICATIONS ==================== */}
          {activeTab === 'notifications' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-slate-900">Campus Notifications & Parent Alerts</h1>
                <p className="text-sm text-slate-500">
                  Broadcast notices and automated SMS delivery history.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <h2 className="text-base font-bold text-slate-900">Campus Broadcasts</h2>
                  <div className="divide-y divide-slate-100">
                    {staffMessages.map((m) => (
                      <div key={m.id} className="py-3">
                        <p className="text-xs font-mono text-slate-400">
                          {new Date(m.timestamp).toLocaleString()}
                        </p>
                        <p className="text-sm text-slate-800 mt-1">{m.content}</p>
                      </div>
                    ))}
                    {staffMessages.length === 0 && (
                      <p className="py-6 text-sm text-slate-400">No campus broadcasts yet.</p>
                    )}
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <h2 className="text-base font-bold text-slate-900">Automated SMS Log</h2>
                  <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
                    {automatedNotifications
                      .slice()
                      .reverse()
                      .map((n) => (
                        <div key={n.id} className="py-3">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-mono font-semibold text-slate-700">{n.recipientPhone}</span>
                            <span className="uppercase font-bold text-emerald-700">{n.status}</span>
                          </div>
                          <p className="text-sm text-slate-600 mt-1">{n.message}</p>
                        </div>
                      ))}
                    {automatedNotifications.length === 0 && (
                      <p className="py-6 text-sm text-slate-400">No automated SMS alerts dispatched yet.</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ==================== 7. PROFILE ==================== */}
          {activeTab === 'profile' && (
            <div className="space-y-6">
              <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row items-center gap-6">
                <img
                  src={user.pic || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name)}`}
                  alt={user.name}
                  className="w-24 h-24 rounded-2xl object-cover border border-slate-200"
                />
                <div className="text-center sm:text-left flex-1">
                  <h1 className="text-2xl font-bold text-slate-900">{user.name}</h1>
                  <p className="text-sm text-slate-500 mt-1">Administrative Staff · {user.email}</p>
                  <p className="text-xs text-slate-400 font-mono mt-1">Phone: {user.phone || 'Not set'}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={onOpenAttendance}
                    className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Camera className="w-3.5 h-3.5" /> Personal Check-In
                  </button>
                  <button
                    onClick={onOpenRegister}
                    className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold"
                  >
                    Edit Profile
                  </button>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                <h2 className="text-base font-bold text-slate-900">Staff Payroll Ledger</h2>
                <div className="divide-y divide-slate-100">
                  {myPayrolls.map((p) => (
                    <div key={p.id} className="py-3 flex justify-between text-sm">
                      <span className="text-slate-700">{p.month}</span>
                      <span className="font-mono font-semibold text-slate-900">
                        PKR {p.amount.toLocaleString()} ({p.status})
                      </span>
                    </div>
                  ))}
                  {myPayrolls.length === 0 && (
                    <p className="text-sm text-slate-400">No payroll entries recorded yet.</p>
                  )}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
