import React, { useState, useMemo } from 'react';
import {
  Assignment,
  AttendanceRecord,
  AutomatedNotification,
  Certificate,
  Course,
  FeeRecord,
  Institution,
  QuizHistoryRecord,
  Subject,
  Submission,
  TimetableEntry,
  User,
} from '../../types';
import { analyzeStudentDay } from '../../utils/attendanceIntelligence';
import {
  LayoutDashboard,
  DoorOpen,
  BookOpenCheck,
  Bell,
  Award,
  MapPin,
  LogOut,
  Menu,
  X,
  Eye,
  Clock,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';

export type ParentNavTab = 'overview' | 'gate_logs' | 'class_attendance' | 'notifications' | 'academics';

interface ParentLayoutProps {
  parentUser: User;
  student: User;
  institution?: Institution;
  courses: Course[];
  subjects: Subject[];
  timetable: TimetableEntry[];
  attendance: AttendanceRecord[];
  notifications: AutomatedNotification[];
  assignments: Assignment[];
  submissions: Submission[];
  certificates: Certificate[];
  fees: FeeRecord[];
  quizHistory: QuizHistoryRecord[];
  onLogout: () => void;
}

const PARENT_NAV: { id: ParentNavTab; label: string; icon: React.ReactNode }[] = [
  { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4 shrink-0" /> },
  { id: 'gate_logs', label: 'Campus Entry & Exit', icon: <DoorOpen className="w-4 h-4 shrink-0" /> },
  { id: 'class_attendance', label: 'Class Attendance', icon: <BookOpenCheck className="w-4 h-4 shrink-0" /> },
  { id: 'notifications', label: 'Parent Alerts', icon: <Bell className="w-4 h-4 shrink-0" /> },
  { id: 'academics', label: 'Academic Summary', icon: <Award className="w-4 h-4 shrink-0" /> },
];

export const ParentLayout: React.FC<ParentLayoutProps> = ({
  parentUser,
  student,
  institution,
  courses,
  subjects,
  timetable,
  attendance,
  notifications,
  assignments,
  submissions,
  certificates,
  fees,
  quizHistory,
  onLogout,
}) => {
  const [activeTab, setActiveTab] = useState<ParentNavTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split('T')[0]);

  const studentCourse = courses.find((c) => c.id === student.course || c.title === student.course);
  const studentAttendance = useMemo(
    () => attendance.filter((a) => a.userId === student.id),
    [attendance, student.id]
  );
  const studentNotifications = useMemo(
    () =>
      notifications
        .filter((n) => n.userId === student.id)
        .slice()
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()),
    [notifications, student.id]
  );

  const dayAnalysis = useMemo(
    () =>
      analyzeStudentDay(
        student,
        selectedDate,
        attendance,
        timetable,
        subjects,
        notifications
      ),
    [student, selectedDate, attendance, timetable, subjects, notifications]
  );

  const gateEntries = useMemo(
    () =>
      studentAttendance
        .filter((a) => a.type === 'gate')
        .slice()
        .sort((a, b) => new Date(b.entryTime || b.date).getTime() - new Date(a.entryTime || a.date).getTime()),
    [studentAttendance]
  );

  const gateExits = useMemo(
    () =>
      studentAttendance
        .filter((a) => a.type === 'gate_exit')
        .slice()
        .sort((a, b) => new Date(b.exitTime || b.date).getTime() - new Date(a.exitTime || a.date).getTime()),
    [studentAttendance]
  );

  const classRecords = useMemo(
    () =>
      studentAttendance
        .filter((a) => a.type === 'class')
        .slice()
        .sort((a, b) => new Date(b.checkInTime || b.date).getTime() - new Date(a.checkInTime || a.date).getTime()),
    [studentAttendance]
  );

  const overallAttendancePct = useMemo(() => {
    if (studentAttendance.length === 0) return 100;
    const positive = studentAttendance.filter(
      (a) => a.status === 'present' || a.status === 'in-class' || a.status === 'late'
    ).length;
    return Math.round((positive / studentAttendance.length) * 100);
  }, [studentAttendance]);

  const studentAssignments = assignments.filter(
    (a) => !student.course || a.course === student.course
  );
  const studentSubmissions = submissions.filter((s) => s.studentId === student.id);
  const studentCerts = certificates.filter((c) => c.studentId === student.id);
  const studentFees = fees.filter((f) => f.studentId === student.id);
  const studentQuizzes = quizHistory.filter((q) => q.studentId === student.id);

  const activeLabel = PARENT_NAV.find((n) => n.id === activeTab)?.label || 'Overview';

  const statusTone =
    dayAnalysis.status === 'Normal Attendance'
      ? 'text-teal-700'
      : dayAnalysis.status === 'Early Departure'
      ? 'text-amber-700'
      : 'text-red-700';

  return (
    <div className="min-h-screen w-full bg-[#FAF9F6] text-stone-900 flex flex-col lg:flex-row">
      {/* Mobile Header */}
      <div className="lg:hidden bg-white border-b border-stone-200 px-4 py-3 flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center gap-2.5">
          <Eye className="w-5 h-5 text-teal-700" />
          <span className="font-bold text-stone-900 whitespace-nowrap">Parent Monitoring Portal</span>
        </div>
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="p-2 rounded-lg text-stone-600 hover:bg-stone-100"
          aria-label="Toggle navigation"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Parent Sidebar */}
      <aside
        className={`${
          mobileMenuOpen ? 'fixed inset-0 z-50 flex' : 'hidden'
        } lg:flex lg:w-64 lg:shrink-0 flex-col bg-white border-r border-stone-200`}
      >
        <div className="p-5 border-b border-stone-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-teal-700 text-white flex items-center justify-center shrink-0">
              <Eye className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-extrabold text-stone-900 truncate">
                {institution?.shortCode || 'Family'} Parent View
              </p>
              <p className="text-xs text-teal-700 font-medium truncate">Read-Only Monitoring</p>
            </div>
          </div>
          {mobileMenuOpen && (
            <button onClick={() => setMobileMenuOpen(false)} className="lg:hidden p-1.5 text-stone-400">
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Linked Child Card */}
        <div className="m-4 p-3.5 bg-[#FAF9F6] border border-stone-200 rounded-xl space-y-2">
          <div className="flex items-center gap-3">
            <img
              src={student.pic || `https://ui-avatars.com/api/?name=${encodeURIComponent(student.name)}`}
              alt={student.name}
              className="w-10 h-10 rounded-lg object-cover border border-stone-200 shrink-0"
            />
            <div className="min-w-0">
              <p className="text-xs text-stone-500">Monitored Student</p>
              <p className="text-sm font-bold text-stone-900 truncate">{student.name}</p>
              <p className="text-xs font-mono text-teal-700 truncate">
                {student.rollNo || student.id} · {studentCourse?.code || student.course || 'Program'}
              </p>
            </div>
          </div>
          <div className="pt-2 border-t border-stone-200 text-xs text-stone-500 space-y-0.5">
            <p className="truncate">Guardian: {parentUser.name}</p>
            {student.parentPhone && <p className="font-mono truncate">{student.parentPhone}</p>}
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 pb-4 space-y-1">
          {PARENT_NAV.map((item) => {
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
                    ? 'bg-teal-700 text-white'
                    : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
                }`}
              >
                {item.icon}
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-stone-100">
          <button
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl border border-stone-200 text-stone-700 hover:bg-red-50 hover:border-red-200 hover:text-red-700 text-xs font-semibold transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out of Parent Portal
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white/95 backdrop-blur border-b border-stone-200 px-6 lg:px-10 h-16 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-2 text-sm min-w-0">
            <span className="text-teal-700 font-semibold truncate max-w-[200px]">
              {institution?.name || 'Parent Transparency Portal'}
            </span>
            <span className="text-stone-300">/</span>
            <span className="font-bold text-stone-900 truncate">{activeLabel}</span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <label className="text-xs font-medium text-stone-500 hidden sm:inline">Inspect Date:</label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-3 py-1.5 bg-stone-50 border border-stone-200 rounded-lg text-xs font-mono text-stone-800"
            />
          </div>
        </header>

        <main className="flex-1 p-6 lg:p-10 max-w-6xl w-full mx-auto space-y-8">
          {/* ==================== 1. OVERVIEW ==================== */}
          {activeTab === 'overview' && (
            <div className="space-y-8">
              <div className="bg-stone-900 text-white rounded-2xl p-6 lg:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-teal-300">
                    Read-Only Student Transparency · {studentCourse?.title || student.course || 'Program'} ({student.semester || '1st'} Semester)
                  </p>
                  <h1 className="text-2xl lg:text-3xl font-extrabold tracking-tight">
                    {student.name} — Daily Campus Status
                  </h1>
                  <p className="text-sm text-stone-300">
                    Live gate entry, subject attendance, campus exit tracking, and last known campus location for {selectedDate}.
                  </p>
                </div>
                <div className="bg-white/10 border border-white/15 rounded-xl px-5 py-4 shrink-0 text-right">
                  <p className="text-xs text-stone-300">Attendance Intelligence Status</p>
                  <p className="text-lg font-extrabold text-teal-300 mt-1">{dayAnalysis.status}</p>
                </div>
              </div>

              {/* 4 KPI Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="bg-white border border-stone-200 rounded-xl p-5">
                  <p className="text-xs font-medium text-stone-500">Last Seen Location</p>
                  <p className="text-base font-bold text-stone-900 mt-2 flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-teal-700 shrink-0" />
                    <span>{dayAnalysis.lastSeen?.locationName || 'No recent scan'}</span>
                  </p>
                  <p className="text-xs font-mono text-stone-500 mt-1.5">
                    {dayAnalysis.lastSeen
                      ? `${dayAnalysis.lastSeen.date} · ${new Date(dayAnalysis.lastSeen.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}`
                      : 'Awaiting gate scan'}
                  </p>
                </div>

                <div className="bg-white border border-stone-200 rounded-xl p-5">
                  <p className="text-xs font-medium text-stone-500">Campus Arrival ({selectedDate})</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-stone-900 mt-2">
                    {dayAnalysis.arrivalTime
                      ? new Date(dayAnalysis.arrivalTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                      : 'Not Entered'}
                  </p>
                  <p className="text-xs text-stone-500 mt-1">{dayAnalysis.gateName || 'No gate log'}</p>
                </div>

                <div className="bg-white border border-stone-200 rounded-xl p-5">
                  <p className="text-xs font-medium text-stone-500">Classes Attended / Missed</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-teal-700 mt-2">
                    {dayAnalysis.attendedSubjects.length} / {dayAnalysis.missedSubjects.length}
                  </p>
                  <p className="text-xs text-stone-500 mt-1">
                    {dayAnalysis.scheduledSubjects.length} scheduled for day
                  </p>
                </div>

                <div className="bg-white border border-stone-200 rounded-xl p-5">
                  <p className="text-xs font-medium text-stone-500">Overall Attendance Rate</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-stone-900 mt-2">
                    {overallAttendancePct}%
                  </p>
                  <p className="text-xs text-stone-500 mt-1">{studentNotifications.length} parent alerts logged</p>
                </div>
              </div>

              {/* 7 Institutional Questions Read-Only Audit Card */}
              <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-4">
                  <div>
                    <h2 className="text-base font-bold text-stone-900">
                      7-Point Daily Campus Intelligence Report ({selectedDate})
                    </h2>
                    <p className="text-xs text-stone-500">
                      Automated verification of campus entry, classroom participation, early departure, and notification status.
                    </p>
                  </div>
                  <span className={`text-xs font-bold ${statusTone}`}>{dayAnalysis.status}</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
                  <div className="p-3.5 bg-[#FAF9F6] border border-stone-200 rounded-lg">
                    <p className="text-xs text-stone-500">1. Entered campus today?</p>
                    <p className="font-bold text-stone-900 mt-1">{dayAnalysis.enteredCampus ? 'Yes' : 'No'}</p>
                  </div>
                  <div className="p-3.5 bg-[#FAF9F6] border border-stone-200 rounded-lg">
                    <p className="text-xs text-stone-500">2. What time did student arrive?</p>
                    <p className="font-mono font-bold text-stone-900 mt-1">
                      {dayAnalysis.arrivalTime
                        ? `${new Date(dayAnalysis.arrivalTime).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })} (${dayAnalysis.gateName || 'Gate'})`
                        : '—'}
                    </p>
                  </div>
                  <div className="p-3.5 bg-[#FAF9F6] border border-stone-200 rounded-lg">
                    <p className="text-xs text-stone-500">3. Which classes attended?</p>
                    <p className="font-semibold text-teal-800 mt-1">
                      {dayAnalysis.attendedSubjects.length > 0
                        ? dayAnalysis.attendedSubjects.map((c) => c.subjectTitle).join(', ')
                        : 'None logged'}
                    </p>
                  </div>
                  <div className="p-3.5 bg-[#FAF9F6] border border-stone-200 rounded-lg">
                    <p className="text-xs text-stone-500">4. Which classes missed?</p>
                    <p className="font-semibold text-amber-800 mt-1">
                      {dayAnalysis.missedSubjects.length > 0
                        ? dayAnalysis.missedSubjects.map((c) => `${c.subjectTitle} (${c.timeSlot})`).join(', ')
                        : 'None missed'}
                    </p>
                  </div>
                  <div className="p-3.5 bg-[#FAF9F6] border border-stone-200 rounded-lg">
                    <p className="text-xs text-stone-500">5. Did student leave early?</p>
                    <p className="font-bold text-stone-900 mt-1">
                      {dayAnalysis.leftEarly ? 'Yes — Early Departure' : 'No'}
                    </p>
                  </div>
                  <div className="p-3.5 bg-[#FAF9F6] border border-stone-200 rounded-lg">
                    <p className="text-xs text-stone-500">6. Exit gate &amp; time?</p>
                    <p className="font-mono font-bold text-stone-900 mt-1">
                      {dayAnalysis.exitTime
                        ? `${new Date(dayAnalysis.exitTime).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })} (${dayAnalysis.exitGate || 'Gate'})`
                        : 'Still on campus / Not logged'}
                    </p>
                  </div>
                  <div className="p-3.5 bg-[#FAF9F6] border border-stone-200 rounded-lg md:col-span-2">
                    <p className="text-xs text-stone-500">7. Were parents notified?</p>
                    <p className="font-bold text-stone-900 mt-1">
                      {dayAnalysis.parentsNotified
                        ? `Yes · ${dayAnalysis.notificationsSent.length} alert(s) via ${Array.from(
                            new Set(dayAnalysis.notificationsSent.map((n) => n.channel || 'in_app'))
                          ).join(', ')}`
                        : 'No alert required today'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Guardian Details + Recent Alerts */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-5 bg-white border border-stone-200 rounded-xl p-6 space-y-3">
                  <h2 className="text-base font-bold text-stone-900">Registered Family Profile (Read-Only)</h2>
                  <div className="text-sm divide-y divide-stone-100">
                    <div className="py-2 flex justify-between">
                      <span className="text-stone-500">Father Name</span>
                      <span className="font-semibold text-stone-900">{student.fatherName || 'Not set'}</span>
                    </div>
                    <div className="py-2 flex justify-between">
                      <span className="text-stone-500">Mother Name</span>
                      <span className="font-semibold text-stone-900">{student.motherName || 'Not set'}</span>
                    </div>
                    <div className="py-2 flex justify-between">
                      <span className="text-stone-500">Parent Phone (WhatsApp/SMS)</span>
                      <span className="font-mono text-stone-900">{student.parentPhone || 'Not set'}</span>
                    </div>
                    <div className="py-2 flex justify-between">
                      <span className="text-stone-500">Parent Email</span>
                      <span className="font-mono text-stone-900">{student.parentEmail || 'Not set'}</span>
                    </div>
                    <div className="py-2 flex justify-between">
                      <span className="text-stone-500">Emergency Contact</span>
                      <span className="font-mono text-stone-900">{student.emergencyContact || 'Not set'}</span>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-7 bg-white border border-stone-200 rounded-xl p-6 space-y-4">
                  <div className="flex items-center justify-between border-b border-stone-100 pb-3">
                    <h2 className="text-base font-bold text-stone-900">Recent Automated Notifications</h2>
                    <button
                      onClick={() => setActiveTab('notifications')}
                      className="text-xs font-semibold text-teal-700 hover:underline"
                    >
                      View All
                    </button>
                  </div>
                  <div className="space-y-3">
                    {studentNotifications.slice(0, 4).map((n) => (
                      <div key={n.id} className="pb-3 border-b border-stone-100 last:border-0">
                        <div className="flex items-center justify-between text-xs text-stone-400">
                          <span className="font-mono uppercase font-semibold text-teal-700">
                            {(n.channel || 'in_app').toUpperCase()} · {(n.alertType || 'alert').replace('_', ' ')}
                          </span>
                          <span className="font-mono">{new Date(n.timestamp).toLocaleString()}</span>
                        </div>
                        <p className="text-sm text-stone-700 mt-1">{n.message}</p>
                      </div>
                    ))}
                    {studentNotifications.length === 0 && (
                      <p className="py-6 text-sm text-stone-400">No parent alerts recorded yet.</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ==================== 2. CAMPUS ENTRY & EXIT LOGS ==================== */}
          {activeTab === 'gate_logs' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-stone-900">Campus Entry &amp; Exit Gate Logs</h1>
                <p className="text-sm text-stone-500">
                  Biometric gate timestamps, gate names, and verification confidence scores.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-stone-200 rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-stone-200 bg-stone-50">
                    <h2 className="text-sm font-bold text-stone-900">Level 1 · Campus Gate Entry Logs ({gateEntries.length})</h2>
                  </div>
                  <table className="w-full text-left">
                    <thead className="border-b border-stone-200 text-xs font-semibold text-stone-500">
                      <tr>
                        <th className="px-4 py-3">Date</th>
                        <th className="px-4 py-3">Gate Name</th>
                        <th className="px-4 py-3">Time</th>
                        <th className="px-4 py-3 text-right">Confidence</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100 text-sm">
                      {gateEntries.map((g) => (
                        <tr key={g.id}>
                          <td className="px-4 py-3 font-mono text-xs">{g.date}</td>
                          <td className="px-4 py-3 font-medium text-stone-900">{g.gateName || g.locationName || 'Main Gate'}</td>
                          <td className="px-4 py-3 font-mono text-xs text-stone-600">
                            {g.entryTime ? new Date(g.entryTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-right font-semibold text-teal-700">
                            {g.verificationConfidence ? `${g.verificationConfidence}%` : '96%'}
                          </td>
                        </tr>
                      ))}
                      {gateEntries.length === 0 && (
                        <tr>
                          <td colSpan={4} className="px-4 py-8 text-center text-sm text-stone-400">
                            No gate entry records found.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="bg-white border border-stone-200 rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-stone-200 bg-stone-50">
                    <h2 className="text-sm font-bold text-stone-900">Level 3 · Campus Exit Logs ({gateExits.length})</h2>
                  </div>
                  <table className="w-full text-left">
                    <thead className="border-b border-stone-200 text-xs font-semibold text-stone-500">
                      <tr>
                        <th className="px-4 py-3">Date</th>
                        <th className="px-4 py-3">Exit Gate</th>
                        <th className="px-4 py-3">Exit Time</th>
                        <th className="px-4 py-3 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100 text-sm">
                      {gateExits.map((g) => (
                        <tr key={g.id}>
                          <td className="px-4 py-3 font-mono text-xs">{g.date}</td>
                          <td className="px-4 py-3 font-medium text-stone-900">{g.exitGate || g.locationName || 'Exit Gate'}</td>
                          <td className="px-4 py-3 font-mono text-xs text-stone-600">
                            {g.exitTime ? new Date(g.exitTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
                          </td>
                          <td className="px-4 py-3 text-xs text-right font-semibold uppercase text-amber-700">
                            {g.status === 'left-early' ? 'Early Departure' : 'Normal Exit'}
                          </td>
                        </tr>
                      ))}
                      {gateExits.length === 0 && (
                        <tr>
                          <td colSpan={4} className="px-4 py-8 text-center text-sm text-stone-400">
                            No campus exit records found.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ==================== 3. CLASS ATTENDANCE ==================== */}
          {activeTab === 'class_attendance' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-stone-900">Subject &amp; Lecture Attendance</h1>
                <p className="text-sm text-stone-500">
                  Individual lecture attendance verified by facial recognition, QR pass, or instructor confirmation.
                </p>
              </div>

              <div className="bg-white border border-stone-200 rounded-xl overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-stone-50 border-b border-stone-200 text-xs font-semibold text-stone-500">
                    <tr>
                      <th className="px-5 py-3">Date</th>
                      <th className="px-5 py-3">Subject</th>
                      <th className="px-5 py-3">Classroom</th>
                      <th className="px-5 py-3">Time Slot</th>
                      <th className="px-5 py-3">Verification Method</th>
                      <th className="px-5 py-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100 text-sm">
                    {classRecords.map((rec) => {
                      const sub = subjects.find((s) => s.id === rec.subjectId);
                      return (
                        <tr key={rec.id}>
                          <td className="px-5 py-3 font-mono text-xs">{rec.date}</td>
                          <td className="px-5 py-3 font-semibold text-stone-900">
                            {sub?.title || rec.subjectId || 'Course Lecture'}
                          </td>
                          <td className="px-5 py-3 text-stone-700">{rec.classroom || rec.locationName || 'Classroom'}</td>
                          <td className="px-5 py-3 font-mono text-xs text-stone-600">{rec.timeSlot || 'Scheduled'}</td>
                          <td className="px-5 py-3 font-mono text-xs text-stone-600">
                            {(rec.verificationMethod || 'facial_recognition').replace('_', ' ')} (
                            {rec.verificationConfidence ? `${rec.verificationConfidence}%` : '96%'})
                          </td>
                          <td className="px-5 py-3 text-right font-semibold text-xs uppercase text-teal-700">
                            {rec.status}
                          </td>
                        </tr>
                      );
                    })}
                    {classRecords.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-5 py-10 text-center text-sm text-stone-400">
                          No lecture attendance logs found yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ==================== 4. NOTIFICATIONS ==================== */}
          {activeTab === 'notifications' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-stone-900">Automated Parent Notifications</h1>
                <p className="text-sm text-stone-500">
                  WhatsApp, SMS, Email, and In-App attendance alerts dispatched for {student.name}.
                </p>
              </div>
              <div className="bg-white border border-stone-200 rounded-xl divide-y divide-stone-100">
                {studentNotifications.map((n) => (
                  <div key={n.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
                        <span className="font-bold text-teal-700 uppercase">{n.channel || 'in_app'}</span>
                        <span className="text-stone-400">·</span>
                        <span className="text-stone-600 uppercase">{(n.alertType || 'alert').replace('_', ' ')}</span>
                        <span className="text-stone-400">·</span>
                        <span className="text-stone-500">{n.deliveryProvider || 'Campus Alert Engine'}</span>
                      </div>
                      <p className="text-sm text-stone-800">{n.message}</p>
                      <p className="text-xs font-mono text-stone-400">
                        To: {n.recipientPhone} {n.recipientEmail ? `· ${n.recipientEmail}` : ''} ·{' '}
                        {new Date(n.timestamp).toLocaleString()}
                      </p>
                    </div>
                    <span className="text-xs font-bold uppercase text-teal-700 shrink-0">{n.status}</span>
                  </div>
                ))}
                {studentNotifications.length === 0 && (
                  <p className="p-8 text-center text-sm text-stone-400">No parent alerts logged yet.</p>
                )}
              </div>
            </div>
          )}

          {/* ==================== 5. ACADEMIC SUMMARY ==================== */}
          {activeTab === 'academics' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-stone-900">Academic &amp; Fee Summary (Read-Only)</h1>
                <p className="text-sm text-stone-500">
                  Assignments, quiz performance, issued certificates, and tuition fee ledger for {student.name}.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-3">
                  <h2 className="text-base font-bold text-stone-900">Assignments &amp; Quiz Assessments</h2>
                  <div className="divide-y divide-stone-100 text-sm">
                    {studentAssignments.map((a) => {
                      const sub = studentSubmissions.find((s) => s.assignmentId === a.id);
                      return (
                        <div key={a.id} className="py-2.5 flex items-center justify-between gap-3">
                          <div>
                            <p className="font-semibold text-stone-900">{a.title}</p>
                            <p className="text-xs font-mono text-stone-400">Due {a.dueDate}</p>
                          </div>
                          <span className={`text-xs font-semibold ${sub ? 'text-teal-700' : 'text-amber-700'}`}>
                            {sub ? (sub.grade ? `Graded: ${sub.grade}` : 'Submitted') : 'Pending'}
                          </span>
                        </div>
                      );
                    })}
                    {studentQuizzes.map((q) => (
                      <div key={q.id} className="py-2.5 flex items-center justify-between gap-3">
                        <div>
                          <p className="font-semibold text-stone-900">{q.quizTitle}</p>
                          <p className="text-xs text-stone-400">{q.subjectTitle}</p>
                        </div>
                        <span className="font-mono text-xs font-bold text-teal-700">{q.percentage}%</span>
                      </div>
                    ))}
                    {studentAssignments.length === 0 && studentQuizzes.length === 0 && (
                      <p className="py-4 text-sm text-stone-400">No assignments or quiz records posted yet.</p>
                    )}
                  </div>
                </div>

                <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
                  <div>
                    <h2 className="text-base font-bold text-stone-900 mb-2">Fee Ledger</h2>
                    <div className="divide-y divide-stone-100 text-sm">
                      {studentFees.map((f) => (
                        <div key={f.id} className="py-2 flex justify-between">
                          <span className="text-stone-700">{f.month}</span>
                          <span className="font-mono font-semibold text-stone-900">
                            PKR {f.amount.toLocaleString()} ({f.status})
                          </span>
                        </div>
                      ))}
                      {studentFees.length === 0 && <p className="text-sm text-stone-400">No fee challans recorded.</p>}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-stone-100">
                    <h2 className="text-base font-bold text-stone-900 mb-2">Official Certificates ({studentCerts.length})</h2>
                    {studentCerts.map((c) => (
                      <div key={c.id} className="py-2 flex justify-between text-sm">
                        <span className="font-medium text-stone-900">{c.title}</span>
                        <span className="font-mono text-xs text-stone-500">
                          {new Date(c.issueDate).toLocaleDateString()}
                        </span>
                      </div>
                    ))}
                    {studentCerts.length === 0 && <p className="text-sm text-stone-400">No certificates issued yet.</p>}
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
