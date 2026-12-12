import React, { useState, useMemo } from 'react';
import {
  AttendanceRecord,
  AutomatedNotification,
  Certificate,
  Course,
  FeeRecord,
  Institution,
  KnowledgeDocument,
  LeaveRequest,
  Payroll,
  Subject,
  SystemMessage,
  User,
} from '../../types';
import { computeStudentLastSeen } from '../../utils/attendanceIntelligence';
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
  MapPin,
  Command,
  CalendarDays,
  MessageSquare,
  Table,
  Printer,
} from 'lucide-react';
import { InstituteEvent, LiveClass, TimetableEntry } from '../../types';
import { EduOSLogo } from '../EduOSLogo';
import { EduOSReportHeader, EduOSReportFooter } from '../EduOSReportHeader';
import { EduOSWorkspaceProps } from '../workspace/eduosTypes';
import { AcademicCommandCenter } from '../workspace/AcademicCommandCenter';
import { AcademicCalendarHub } from '../workspace/AcademicCalendarHub';
import { UniversityChatHub } from '../workspace/UniversityChatHub';
import { GoogleSheetsHub } from '../workspace/GoogleSheetsHub';

export type StaffNavTab =
  | 'dashboard'
  | 'academic_command'
  | 'student_records'
  | 'leave_records'
  | 'documents'
  | 'attendance_reports'
  | 'academic_calendar'
  | 'university_chat'
  | 'google_sheets'
  | 'notifications'
  | 'profile';

interface StaffLayoutProps {
  user: User;
  users: User[];
  courses: Course[];
  subjects?: Subject[];
  attendance: AttendanceRecord[];
  onLogCheckpoint?: (record: AttendanceRecord) => void;
  certificates: Certificate[];
  fees: FeeRecord[];
  payrolls: Payroll[];
  leaveRequests: LeaveRequest[];
  onUpdateLeaveRequests: (lr: LeaveRequest[]) => void;
  documents: KnowledgeDocument[];
  institution?: Institution;
  automatedNotifications: AutomatedNotification[];
  messages: SystemMessage[];
  onOpenGateScanner: () => void;
  onOpenExitScanner?: () => void;
  onOpenAttendance: () => void;
  onOpenRegister: () => void;
  onLogout: () => void;
  events?: InstituteEvent[];
  timetable?: TimetableEntry[];
  liveClasses?: LiveClass[];
  eduos?: EduOSWorkspaceProps;
}

const STAFF_NAV: { id: StaffNavTab; label: string; icon: React.ReactNode }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4 shrink-0" /> },
  { id: 'academic_command', label: 'Command Center', icon: <Command className="w-4 h-4 shrink-0" /> },
  { id: 'student_records', label: 'Student Records', icon: <Users className="w-4 h-4 shrink-0" /> },
  { id: 'leave_records', label: 'Leave Records', icon: <CalendarCheck2 className="w-4 h-4 shrink-0" /> },
  { id: 'documents', label: 'Documents', icon: <FolderOpen className="w-4 h-4 shrink-0" /> },
  { id: 'attendance_reports', label: 'Attendance Reports', icon: <FileBarChart className="w-4 h-4 shrink-0" /> },
  { id: 'academic_calendar', label: 'Academic Calendar', icon: <CalendarDays className="w-4 h-4 shrink-0" /> },
  { id: 'university_chat', label: 'University Chat', icon: <MessageSquare className="w-4 h-4 shrink-0" /> },
  { id: 'google_sheets', label: 'Google Sheets Sync', icon: <Table className="w-4 h-4 shrink-0" /> },
  { id: 'notifications', label: 'Notifications', icon: <Bell className="w-4 h-4 shrink-0" /> },
  { id: 'profile', label: 'Profile', icon: <UserCircle className="w-4 h-4 shrink-0" /> },
];

export const StaffLayout: React.FC<StaffLayoutProps> = ({
  user,
  users,
  courses,
  subjects = [],
  attendance,
  onLogCheckpoint,
  certificates,
  fees,
  payrolls,
  leaveRequests,
  onUpdateLeaveRequests,
  documents,
  institution,
  automatedNotifications,
  messages,
  onOpenGateScanner,
  onOpenExitScanner,
  onOpenAttendance,
  onOpenRegister,
  onLogout,
  events = [],
  timetable = [],
  liveClasses = [],
  eduos,
}) => {
  const [activeTab, setActiveTab] = useState<StaffNavTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const todayStr = new Date().toISOString().split('T')[0];
  const [studentSearch, setStudentSearch] = useState('');
  const [leaveFilter, setLeaveFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [reportDate, setReportDate] = useState(todayStr);
  const [gateSelect, setGateSelect] = useState('Main Entrance Gate');
  const [staffNotice, setStaffNotice] = useState<string | null>(null);

  const allStudents = useMemo(() => users.filter((u) => u.role === 'student'), [users]);
  const activeStudents = useMemo(() => allStudents.filter((u) => u.status !== 'withdrawn'), [allStudents]);
  const pendingLeaves = useMemo(() => leaveRequests.filter((l) => l.status === 'pending'), [leaveRequests]);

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

  const filteredLeaves = useMemo(
    () => leaveRequests.filter((l) => leaveFilter === 'all' || l.status === leaveFilter).slice().reverse(),
    [leaveRequests, leaveFilter]
  );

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
    link.download = `eduos_staff_gate_report_${reportDate}.csv`;
    link.click();
  };

  const activeLabel = STAFF_NAV.find((i) => i.id === activeTab)?.label || 'Dashboard';

  return (
    <div className="min-h-screen w-full bg-[#F4F7FA] text-[#0B2239] flex flex-col">
      {/* Top Institutional Office Header */}
      <header className="bg-[#0B2239] text-white border-b border-[#071729] sticky top-0 z-40 print:hidden">
        <div className="px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <EduOSLogo variant="compact" darkSurface={true} subtitle="Staff Portal" />
            <div className="hidden sm:block border-l border-white/15 pl-4 min-w-0">
              <p className="text-sm font-bold tracking-tight truncate text-white">
                {institution?.name || 'Campus'} · Office Administration
              </p>
              <p className="text-xs text-slate-300 truncate">
                {user.name} · {institution?.type || 'Staff Operations Desk'} · {activeLabel}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={onOpenGateScanner}
              disabled={Boolean(eduos?.activeHoliday)}
              className="px-3.5 py-2 bg-white text-[#0B2239] hover:bg-teal-50 rounded-lg text-xs font-bold flex items-center gap-2 transition-colors whitespace-nowrap disabled:opacity-50"
            >
              <DoorOpen className="w-4 h-4 text-[#0D9488]" /> Gate Entry Scanner
            </button>
            {onOpenExitScanner && (
              <button
                onClick={onOpenExitScanner}
                disabled={Boolean(eduos?.activeHoliday)}
                className="hidden md:inline-flex px-3.5 py-2 bg-[#0D9488] hover:bg-teal-600 text-white rounded-lg text-xs font-bold items-center gap-1.5 transition-colors whitespace-nowrap disabled:opacity-50"
              >
                <LogOut className="w-3.5 h-3.5" /> Exit Gate Scanner
              </button>
            )}
            <button
              onClick={onLogout}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 bg-[#0F2C4A] hover:bg-red-600 text-white rounded-lg text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign Out
            </button>
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 rounded-lg hover:bg-[#0F2C4A]"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      <div className="flex-1 flex flex-col lg:flex-row">
        {/* Compact Office Registry Rail */}
        <aside
          className={`${
            mobileMenuOpen ? 'fixed inset-0 top-16 z-40 flex' : 'hidden'
          } lg:flex lg:w-56 lg:shrink-0 flex-col bg-white border-r border-slate-200 print:hidden`}
        >
          <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
            {STAFF_NAV.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#0B2239] text-white font-semibold'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-[#0B2239]'
                  }`}
                >
                  <span className={active ? 'text-[#2DD4BF]' : ''}>{item.icon}</span>
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="p-3 border-t border-slate-200 lg:hidden">
            <button
              onClick={onLogout}
              className="w-full py-2 bg-red-50 text-red-700 rounded-lg text-xs font-semibold"
            >
              Sign Out
            </button>
          </div>
        </aside>

        {/* Office Main Workspace */}
        <main className="flex-1 p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-8">
          {/* ==================== 1. DASHBOARD ==================== */}
          {activeTab === 'dashboard' && (
            <div className="space-y-8">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
                    Office Administration Overview
                  </h1>
                  <p className="text-sm text-slate-500 mt-0.5">
                    Student registries, leave approvals, campus gate intake, and official document tracking.
                  </p>
                </div>
                <span className="font-mono text-xs text-slate-500">Desk Date: {todayStr}</span>
              </div>

              {/* 4 Staff Dashboard Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <button
                  onClick={() => setActiveTab('student_records')}
                  className="bg-white border border-slate-200 rounded-xl p-5 text-left hover:border-[#0D9488] transition-colors"
                >
                  <p className="text-xs font-medium text-slate-500">Total Students</p>
                  <p className="text-3xl font-bold text-[#0B2239] font-mono tabular-nums mt-2">
                    {allStudents.length}
                  </p>
                  <p className="text-xs text-slate-500 mt-2">{courses.length} active programs</p>
                </button>

                <button
                  onClick={() => setActiveTab('student_records')}
                  className="bg-white border border-slate-200 rounded-xl p-5 text-left hover:border-[#0D9488] transition-colors"
                >
                  <p className="text-xs font-medium text-slate-500">Active Records</p>
                  <p className="text-3xl font-bold text-[#0D9488] font-mono tabular-nums mt-2">
                    {activeStudents.length}
                  </p>
                  <p className="text-xs text-slate-500 mt-2">
                    {attendance.filter((a) => a.type === 'gate' && a.date === todayStr).length} checked in today
                  </p>
                </button>

                <button
                  onClick={() => setActiveTab('leave_records')}
                  className="bg-white border border-slate-200 rounded-xl p-5 text-left hover:border-[#0D9488] transition-colors"
                >
                  <p className="text-xs font-medium text-slate-500">Pending Requests</p>
                  <p className="text-3xl font-bold text-amber-600 font-mono tabular-nums mt-2">
                    {pendingLeaves.length}
                  </p>
                  <p className="text-xs text-slate-500 mt-2">Leave approvals required</p>
                </button>

                <button
                  onClick={() => setActiveTab('documents')}
                  className="bg-white border border-slate-200 rounded-xl p-5 text-left hover:border-[#0D9488] transition-colors"
                >
                  <p className="text-xs font-medium text-slate-500">Recent Changes</p>
                  <p className="text-3xl font-bold text-[#0B2239] font-mono tabular-nums mt-2">
                    {recentChanges.length}
                  </p>
                  <p className="text-xs text-slate-500 mt-2">
                    {certificates.length} certs · {fees.length} challans
                  </p>
                </button>
              </div>

              {/* Office Desk Dual Ledger */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                    <h2 className="text-base font-bold text-[#0B2239]">Leave Approval Inbox</h2>
                    <button
                      onClick={() => setActiveTab('leave_records')}
                      className="text-xs font-semibold text-[#0D9488] hover:underline whitespace-nowrap"
                    >
                      Open Leave Desk
                    </button>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {pendingLeaves.slice(0, 5).map((lr) => {
                      const applicant = users.find((u) => u.id === lr.userId);
                      return (
                        <div key={lr.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                          <div>
                            <p className="text-sm font-semibold text-[#0B2239]">
                              {applicant?.name || 'Student'} ·{' '}
                              <span className="capitalize text-[#0D9488]">{lr.type}</span>
                            </p>
                            <p className="text-xs text-slate-500">
                              {lr.startDate} to {lr.endDate} — {lr.reason}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              onClick={() => handleLeaveDecision(lr.id, 'approved')}
                              className="px-3 py-1.5 bg-[#0D9488] hover:bg-teal-700 text-white rounded-lg text-xs font-semibold"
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
                      <p className="py-6 text-sm text-slate-400">No pending leave requests in inbox.</p>
                    )}
                  </div>
                </div>

                <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                    <h2 className="text-base font-bold text-[#0B2239]">Recent Changes Log</h2>
                    <span className="font-mono text-xs text-slate-400 tabular-nums">{recentChanges.length}</span>
                  </div>
                  <div className="space-y-3">
                    {recentChanges.map((item) => (
                      <div key={item.id} className="pb-3 border-b border-slate-100 last:border-0">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-[#0D9488]">{item.label}</span>
                          <span className="font-mono text-slate-400">
                            {new Date(item.time).toLocaleDateString()}
                          </span>
                        </div>
                        <p className="text-sm text-slate-700 mt-0.5">{item.detail}</p>
                      </div>
                    ))}
                    {recentChanges.length === 0 && (
                      <p className="py-6 text-sm text-slate-400">No recent record updates logged.</p>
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
                  <h1 className="text-2xl font-bold text-slate-900">Student Records &amp; Gate Checkpoint Desk</h1>
                  <p className="text-sm text-slate-500">
                    Search enrolled students, inspect Last Seen Location, and verify Gate Entry or Campus Exit checkpoints.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <select
                    value={gateSelect}
                    onChange={(e) => setGateSelect(e.target.value)}
                    aria-label="Active Gate Checkpoint"
                    className="px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-700"
                  >
                    <option value="Main Entrance Gate">Main Entrance Gate</option>
                    <option value="North Gate">North Gate</option>
                    <option value="South Gate">South Gate</option>
                    <option value="Library">Library Checkpoint</option>
                    <option value="Computer Lab">Computer Lab Checkpoint</option>
                  </select>
                  <input
                    type="text"
                    placeholder="Search by name, roll no, or course..."
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    className="px-4 py-2 bg-white border border-slate-200 rounded-lg text-sm outline-none focus:border-emerald-600 w-full sm:w-64"
                  />
                </div>
              </div>

              {staffNotice && (
                <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold">
                  {staffNotice}
                </div>
              )}

              <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Student</th>
                      <th className="px-5 py-3">Roll No / Course</th>
                      <th className="px-5 py-3">Last Seen Location</th>
                      <th className="px-5 py-3">Today Gate &amp; Exit</th>
                      <th className="px-5 py-3 text-right">Checkpoint Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredStudents.map((s) => {
                      const gateRec = attendance.find(
                        (a) => a.userId === s.id && a.type === 'gate' && a.date === todayStr
                      );
                      const exitRec = attendance.find(
                        (a) => a.userId === s.id && a.type === 'gate_exit' && a.date === todayStr
                      );
                      const lastSeen = computeStudentLastSeen(s.id, attendance, subjects);

                      const recordStaffCheckpoint = (kind: 'gate' | 'gate_exit' | 'checkpoint') => {
                        if (eduos?.activeHoliday) {
                          setStaffNotice(`Blocked: ${eduos.activeHoliday.title} (${eduos.activeHoliday.date}) is an active holiday closure.`);
                          return;
                        }
                        if (!onLogCheckpoint) return;
                        const nowIso = new Date().toISOString();
                        const rec: AttendanceRecord =
                          kind === 'gate'
                            ? {
                                id: `g-stf-${Date.now()}-${s.id}`,
                                userId: s.id,
                                date: todayStr,
                                type: 'gate',
                                entryTime: nowIso,
                                gateName: gateSelect,
                                locationName: gateSelect,
                                checkpointType: 'gate_entry',
                                verificationConfidence: 97.2,
                                verificationMethod: 'facial_recognition',
                                status: 'present',
                              }
                            : kind === 'gate_exit'
                            ? {
                                id: `gx-stf-${Date.now()}-${s.id}`,
                                userId: s.id,
                                date: todayStr,
                                type: 'gate_exit',
                                exitTime: nowIso,
                                exitGate: gateSelect,
                                exitVerification: 'facial_recognition',
                                locationName: `${gateSelect} (Exit)`,
                                checkpointType: 'gate_exit',
                                verificationConfidence: 97.0,
                                verificationMethod: 'facial_recognition',
                                status: 'present',
                              }
                            : {
                                id: `cp-stf-${Date.now()}-${s.id}`,
                                userId: s.id,
                                date: todayStr,
                                type: 'checkpoint',
                                locationName: gateSelect,
                                checkpointType: gateSelect.toLowerCase().includes('lab') ? 'lab' : 'library',
                                checkInTime: nowIso,
                                verificationConfidence: 96.0,
                                verificationMethod: 'facial_recognition',
                                status: 'present',
                              };
                        onLogCheckpoint(rec);
                        setStaffNotice(
                          `Logged ${kind === 'gate' ? 'Campus Entry' : kind === 'gate_exit' ? 'Campus Exit' : 'Checkpoint'} for ${s.name} at ${gateSelect}.`
                        );
                        setTimeout(() => setStaffNotice(null), 3500);
                      };

                      return (
                        <tr key={s.id} className="hover:bg-slate-50">
                          <td className="px-5 py-3">
                            <p className="font-semibold text-slate-900">{s.name}</p>
                            <p className="text-xs text-slate-400 font-mono">{s.parentPhone || s.phone || s.email}</p>
                          </td>
                          <td className="px-5 py-3 text-slate-700">
                            <span className="font-mono text-xs">{s.rollNo || 'Pending'}</span> · {s.course || 'N/A'}
                          </td>
                          <td className="px-5 py-3 text-xs">
                            {lastSeen ? (
                              <div className="flex items-start gap-1.5">
                                <MapPin className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                                <div>
                                  <p className="font-semibold text-slate-800">{lastSeen.locationName}</p>
                                  <p className="font-mono text-slate-400">
                                    {new Date(lastSeen.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                  </p>
                                </div>
                              </div>
                            ) : (
                              <span className="text-slate-400">No scans recorded</span>
                            )}
                          </td>
                          <td className="px-5 py-3 text-xs font-mono">
                            {gateRec ? (
                              <p className="text-emerald-700 font-semibold">
                                In: {gateRec.entryTime ? new Date(gateRec.entryTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Yes'}
                              </p>
                            ) : (
                              <p className="text-slate-400">No Gate Entry</p>
                            )}
                            {exitRec && (
                              <p className="text-amber-700">
                                Out: {exitRec.exitTime ? new Date(exitRec.exitTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Yes'}
                              </p>
                            )}
                          </td>
                          <td className="px-5 py-3 text-right">
                            {onLogCheckpoint ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  onClick={() => recordStaffCheckpoint('gate')}
                                  className="px-2.5 py-1.5 bg-[#0D9488] hover:bg-teal-700 text-white rounded-lg text-xs font-semibold whitespace-nowrap"
                                >
                                  Gate Entry
                                </button>
                                <button
                                  onClick={() => recordStaffCheckpoint('gate_exit')}
                                  className="px-2.5 py-1.5 bg-[#0B2239] hover:bg-[#13406C] text-white rounded-lg text-xs font-semibold whitespace-nowrap"
                                >
                                  Campus Exit
                                </button>
                              </div>
                            ) : (
                              <span className={s.status === 'withdrawn' ? 'text-red-600 text-xs font-bold uppercase' : 'text-[#0D9488] text-xs font-bold uppercase'}>
                                {s.status || 'active'}
                              </span>
                            )}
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
                  <h1 className="text-2xl font-bold text-[#0B2239]">Leave Records Administration</h1>
                  <p className="text-sm text-slate-500">Approve or reject student leave requests.</p>
                </div>
                <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg">
                  {(['all', 'pending', 'approved', 'rejected'] as const).map((status) => (
                    <button
                      key={status}
                      onClick={() => setLeaveFilter(status)}
                      className={`px-3 py-1.5 rounded-md text-xs font-semibold capitalize transition-colors ${
                        leaveFilter === status
                          ? 'bg-[#0B2239] text-white'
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
                        <p className="font-bold text-[#0B2239]">
                          {applicant?.name || 'Student'}{' '}
                          <span className="text-xs font-mono text-slate-400">({applicant?.rollNo || 'No ID'})</span>
                        </p>
                        <p className="text-sm text-slate-600 mt-0.5">
                          <span className="capitalize font-semibold text-[#0D9488]">{lr.type} Leave</span> ·{' '}
                          {lr.startDate} to {lr.endDate}
                        </p>
                        <p className="text-xs text-slate-500 mt-1">{lr.reason}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {lr.status === 'pending' ? (
                          <>
                            <button
                              onClick={() => handleLeaveDecision(lr.id, 'approved')}
                              className="px-3.5 py-2 bg-[#0D9488] hover:bg-teal-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1"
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
                <p className="text-sm text-slate-500">Issued certificates, fee challans, and academic documents index.</p>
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
                    {certificates.length === 0 && <p className="py-6 text-sm text-slate-400">No certificates issued yet.</p>}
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
                <h2 className="text-base font-bold text-slate-900">Uploaded Course Files ({documents.length})</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {documents.map((doc) => (
                    <div
                      key={doc.id}
                      className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between text-sm"
                    >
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
              <div className="hidden print:block">
                <EduOSReportHeader
                  institutionName={institution?.name}
                  reportTitle="Campus Gate Attendance Report"
                  reportSubtitle={`Gate Entry Registry · ${reportDate} · ${gateLogsForDate.length} Records`}
                  generatedBy={user.name}
                  dateLabel={reportDate}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
                <div>
                  <h1 className="text-2xl font-bold text-[#0B2239]">Gate Attendance Reports</h1>
                  <p className="text-sm text-slate-500">Daily gate records, CSV exports, and branded PDF reports.</p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    type="date"
                    value={reportDate}
                    onChange={(e) => setReportDate(e.target.value)}
                    className="px-3.5 py-2 bg-white border border-slate-200 rounded-lg text-sm"
                  />
                  <button
                    onClick={() => window.print()}
                    className="px-4 py-2 bg-[#0B2239] hover:bg-[#13406C] text-white rounded-lg text-xs font-semibold flex items-center gap-2 whitespace-nowrap"
                  >
                    <Printer className="w-4 h-4" /> Export PDF Report
                  </button>
                  <button
                    onClick={exportGateReportCSV}
                    className="px-4 py-2 bg-[#0D9488] hover:bg-teal-700 text-white rounded-lg text-xs font-semibold flex items-center gap-2 whitespace-nowrap"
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
                          <td className="px-5 py-3 font-semibold text-[#0B2239]">{u?.name || 'Unknown'}</td>
                          <td className="px-5 py-3 capitalize text-slate-600">{u?.role || 'student'}</td>
                          <td className="px-5 py-3 font-mono text-xs text-slate-600">
                            {u?.rollNo || u?.course || 'N/A'}
                          </td>
                          <td className="px-5 py-3 font-mono text-xs text-slate-500">
                            {g.entryTime ? new Date(g.entryTime).toLocaleTimeString() : '—'}
                          </td>
                          <td className="px-5 py-3 text-right font-semibold text-xs uppercase text-[#0D9488]">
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

              <div className="hidden print:block">
                <EduOSReportFooter institutionName={institution?.name} />
              </div>
            </div>
          )}

          {/* ==================== 6. NOTIFICATIONS ==================== */}
          {activeTab === 'notifications' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-slate-900">Notifications & SMS Log</h1>
                <p className="text-sm text-slate-500">Campus broadcasts and automated parent notification dispatches.</p>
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
                  <p className="text-sm text-slate-500 mt-1">
                    Administrative Staff · ID {user.rollNo || 'Staff'} · {user.email}
                  </p>
                  <p className="text-xs text-slate-400 font-mono mt-1">Phone: {user.phone || 'Not set'}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={onOpenAttendance}
                    className="px-4 py-2.5 bg-[#0B2239] hover:bg-[#13406C] text-white rounded-lg text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Camera className="w-3.5 h-3.5" /> Personal Check-In
                  </button>
                  <button
                    onClick={onOpenRegister}
                    className="px-4 py-2.5 bg-[#0D9488] hover:bg-teal-700 text-white rounded-lg text-xs font-semibold"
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
          {/* ==================== EDUOS GOOGLE WORKSPACE HUBS ==================== */}
          {eduos && activeTab === 'academic_command' && (
            <AcademicCommandCenter
              institutionName={institution?.name || 'Office Desk'}
              currentUser={user}
              users={users}
              courses={courses}
              subjects={subjects}
              timetable={timetable}
              events={events}
              liveClasses={liveClasses}
              tasks={eduos.academicTasks}
              attendance={attendance}
              activeHoliday={eduos.activeHoliday}
              onNavigate={(nextTab) => setActiveTab(nextTab as StaffNavTab)}
            />
          )}

          {eduos && activeTab === 'academic_calendar' && (
            <AcademicCalendarHub
              institutionId={institution?.id || user.institutionId || 'orasoft'}
              institutionName={institution?.name || 'Office Desk'}
              events={events}
              faculties={institution?.faculties || []}
              departments={institution?.departments || []}
              workspaceConfig={eduos.workspaceConfig}
              canManageCalendar={false}
              currentUserId={user.id}
              onAddEvent={eduos.onAddCalendarEvent}
              onDeleteEvent={eduos.onDeleteCalendarEvent}
              onMarkEventSynced={eduos.onMarkEventSynced}
              onImportGoogleEvents={eduos.onImportGoogleEvents}
              onAppendSyncLog={eduos.onAppendSyncLog}
              onWorkspaceConnected={eduos.onWorkspaceConnected}
              onWorkspaceDisconnected={eduos.onWorkspaceDisconnected}
            />
          )}

          {eduos && activeTab === 'university_chat' && (
            <UniversityChatHub
              institutionId={institution?.id || user.institutionId || 'orasoft'}
              institutionName={institution?.name || 'Office Desk'}
              currentUser={user}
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

          {eduos && activeTab === 'google_sheets' && (
            <GoogleSheetsHub
              institutionId={institution?.id || user.institutionId || 'orasoft'}
              institutionName={institution?.name || 'Office Desk'}
              config={eduos.workspaceConfig}
              users={users}
              courses={courses}
              subjects={subjects}
              attendance={attendance}
              grades={eduos.classroomGrades}
              canManageSyncConfig={false}
              onUpdateConfig={eduos.onUpdateWorkspaceConfig}
              onAppendSyncLog={eduos.onAppendSyncLog}
              onWorkspaceConnected={eduos.onWorkspaceConnected}
              onWorkspaceDisconnected={eduos.onWorkspaceDisconnected}
            />
          )}
        </main>
      </div>
    </div>
  );
};
