import React, { useState, useMemo, useEffect } from 'react';
import {
  AcademicTask,
  Assignment,
  AttendanceRecord,
  AutomatedNotification,
  Certificate,
  ClassroomAnnouncement,
  ClassroomGradeEntry,
  Course,
  FeeRecord,
  InstituteEvent,
  Institution,
  QuizHistoryRecord,
  Subject,
  Submission,
  SystemMessage,
  TimetableEntry,
  User,
} from '../../types';
import { analyzeStudentDay } from '../../utils/attendanceIntelligence';
import { EduOSLogo } from '../EduOSLogo';
import { EduOSReportHeader, EduOSReportFooter } from '../EduOSReportHeader';
import {
  LayoutDashboard,
  CalendarCheck2,
  Bell,
  Award,
  UserCircle,
  MapPin,
  LogOut,
  Menu,
  X,
  Eye,
  DoorOpen,
  BookOpenCheck,
  CalendarDays,
  Megaphone,
  ClipboardList,
  Lock,
  Printer,
} from 'lucide-react';

export type ParentRoutePath =
  | '/parent/dashboard'
  | '/parent/attendance'
  | '/parent/academic-progress'
  | '/parent/notifications'
  | '/parent/profile';

export type ParentNavTab = 'dashboard' | 'attendance' | 'academic_progress' | 'notifications' | 'profile';

interface ParentLayoutProps {
  parentUser: User;
  student: User;
  linkedStudents?: User[];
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
  events?: InstituteEvent[];
  academicTasks?: AcademicTask[];
  classroomAnnouncements?: ClassroomAnnouncement[];
  classroomGrades?: ClassroomGradeEntry[];
  messages?: SystemMessage[];
  activeRoute?: ParentRoutePath;
  onNavigate?: (path: ParentRoutePath) => void;
  onLogout: () => void;
}

const PARENT_NAV: { id: ParentNavTab; route: ParentRoutePath; label: string; icon: React.ReactNode }[] = [
  {
    id: 'dashboard',
    route: '/parent/dashboard',
    label: 'Dashboard',
    icon: <LayoutDashboard className="w-4 h-4 shrink-0" />,
  },
  {
    id: 'attendance',
    route: '/parent/attendance',
    label: 'Attendance & Gates',
    icon: <CalendarCheck2 className="w-4 h-4 shrink-0" />,
  },
  {
    id: 'academic_progress',
    route: '/parent/academic-progress',
    label: 'Academic Progress',
    icon: <Award className="w-4 h-4 shrink-0" />,
  },
  {
    id: 'notifications',
    route: '/parent/notifications',
    label: 'Notifications',
    icon: <Bell className="w-4 h-4 shrink-0" />,
  },
  {
    id: 'profile',
    route: '/parent/profile',
    label: 'Parent Profile',
    icon: <UserCircle className="w-4 h-4 shrink-0" />,
  },
];

const routeToTab = (route?: string): ParentNavTab => {
  const found = PARENT_NAV.find((n) => n.route === route);
  return found ? found.id : 'dashboard';
};

export const ParentLayout: React.FC<ParentLayoutProps> = ({
  parentUser,
  student: initialStudent,
  linkedStudents,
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
  events = [],
  academicTasks = [],
  classroomAnnouncements = [],
  classroomGrades = [],
  messages = [],
  activeRoute = '/parent/dashboard',
  onNavigate,
  onLogout,
}) => {
  const childrenList = useMemo(
    () => (linkedStudents && linkedStudents.length > 0 ? linkedStudents : [initialStudent]),
    [linkedStudents, initialStudent]
  );
  const [selectedStudentId, setSelectedStudentId] = useState<string>(childrenList[0].id);
  const student = useMemo(
    () => childrenList.find((s) => s.id === selectedStudentId) || childrenList[0],
    [childrenList, selectedStudentId]
  );

  const [activeTab, setActiveTab] = useState<ParentNavTab>(() => routeToTab(activeRoute));
  const [attendanceSubView, setAttendanceSubView] = useState<'all' | 'gates' | 'subjects'>('all');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split('T')[0]);

  useEffect(() => {
    setActiveTab(routeToTab(activeRoute));
  }, [activeRoute]);

  const handleSelectNav = (item: (typeof PARENT_NAV)[number]) => {
    setActiveTab(item.id);
    setMobileMenuOpen(false);
    if (onNavigate) {
      onNavigate(item.route);
    }
  };

  const todayStr = new Date().toISOString().split('T')[0];
  const studentCourse = courses.find((c) => c.id === student.course || c.title === student.course);
  const studentCampus = institution?.campuses.find((c) => c.id === student.campusId);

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

  const todayAnalysis = useMemo(
    () => analyzeStudentDay(student, todayStr, attendance, timetable, subjects, notifications),
    [student, todayStr, attendance, timetable, subjects, notifications]
  );

  const dayAnalysis = useMemo(
    () => analyzeStudentDay(student, selectedDate, attendance, timetable, subjects, notifications),
    [student, selectedDate, attendance, timetable, subjects, notifications]
  );

  const gateEntries = useMemo(
    () =>
      studentAttendance
        .filter((a) => a.type === 'gate')
        .slice()
        .sort(
          (a, b) =>
            new Date(b.entryTime || b.date).getTime() - new Date(a.entryTime || a.date).getTime()
        ),
    [studentAttendance]
  );

  const gateExits = useMemo(
    () =>
      studentAttendance
        .filter((a) => a.type === 'gate_exit')
        .slice()
        .sort(
          (a, b) =>
            new Date(b.exitTime || b.date).getTime() - new Date(a.exitTime || a.date).getTime()
        ),
    [studentAttendance]
  );

  const classRecords = useMemo(
    () =>
      studentAttendance
        .filter((a) => a.type === 'class')
        .slice()
        .sort(
          (a, b) =>
            new Date(b.checkInTime || b.date).getTime() - new Date(a.checkInTime || a.date).getTime()
        ),
    [studentAttendance]
  );

  const lastCampusEntry = gateEntries[0] || null;
  const lastCampusExit = gateExits[0] || null;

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
  const studentTasks = academicTasks.filter(
    (t) => !student.course || t.courseId === student.course
  );
  const studentSubmissions = submissions.filter((s) => s.studentId === student.id);
  const studentCerts = certificates.filter((c) => c.studentId === student.id);
  const studentFees = fees.filter((f) => f.studentId === student.id);
  const studentQuizzes = quizHistory.filter((q) => q.studentId === student.id);
  const studentClassroomGrades = classroomGrades.filter(
    (g) => g.studentId === student.id || (!g.studentId && g.courseId === student.course)
  );

  const upcomingExams = useMemo(() => {
    const examEvents = events
      .filter(
        (ev) =>
          (ev.type === 'exam' || ev.type === 'exam_week') &&
          (ev.endDate || ev.date) >= todayStr
      )
      .map((ev) => ({
        id: ev.id,
        title: ev.title,
        date: ev.date,
        detail: ev.description,
        kind: 'University Exam',
      }));

    const upcomingQuizzes = studentTasks
      .filter((t) => (t.category === 'quiz' || t.category === 'assessment') && t.dueDate >= todayStr)
      .map((t) => ({
        id: t.id,
        title: t.title,
        date: t.dueDate,
        detail: `${t.courseId} · ${t.teacherName}`,
        kind: t.category === 'quiz' ? 'Quiz' : 'Assessment',
      }));

    return [...examEvents, ...upcomingQuizzes].sort((a, b) => a.date.localeCompare(b.date));
  }, [events, studentTasks, todayStr]);

  const teacherAnnouncements = useMemo(() => {
    const cls = classroomAnnouncements
      .filter((a) => !student.course || a.courseId === student.course)
      .map((a) => ({
        id: a.id,
        author: a.authorName,
        course: a.courseId,
        text: a.text,
        timestamp: a.createdAt,
      }));
    const sys = messages
      .filter((m) => m.receiverRole === 'all' || m.receiverRole === 'student')
      .map((m) => ({
        id: m.id,
        author: 'Campus Administration',
        course: institution?.shortCode || 'CAMPUS',
        text: m.content,
        timestamp: m.timestamp,
      }));
    return [...cls, ...sys].sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  }, [classroomAnnouncements, messages, student.course, institution?.shortCode]);

  const sortedEvents = useMemo(
    () =>
      events
        .slice()
        .sort((a, b) => a.date.localeCompare(b.date)),
    [events]
  );

  const activeLabel = PARENT_NAV.find((n) => n.id === activeTab)?.label || 'Dashboard';

  const statusTone =
    dayAnalysis.status === 'Normal Attendance'
      ? 'text-teal-700'
      : dayAnalysis.status === 'Early Departure'
      ? 'text-amber-700'
      : 'text-red-700';

  return (
    <div className="min-h-screen w-full bg-[#F4F7FA] text-[#0B2239] flex flex-col lg:flex-row">
      {/* Mobile Header */}
      <div className="lg:hidden bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between sticky top-0 z-40 print:hidden">
        <EduOSLogo variant="compact" subtitle="Parent Portal" />
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="p-2 rounded-lg text-[#0B2239] hover:bg-slate-100"
          aria-label="Toggle navigation"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Dedicated Parent Sidebar */}
      <aside
        className={`${
          mobileMenuOpen ? 'fixed inset-0 z-50 flex' : 'hidden'
        } lg:flex lg:w-68 lg:shrink-0 flex-col bg-white border-r border-slate-200 print:hidden`}
      >
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <EduOSLogo
            variant="compact"
            subtitle={institution?.shortCode ? `${institution.shortCode} · Parent` : 'Parent Portal'}
          />
          {mobileMenuOpen && (
            <button onClick={() => setMobileMenuOpen(false)} className="lg:hidden p-1.5 text-slate-400">
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Linked Student Switcher & Card */}
        <div className="m-4 p-3.5 bg-[#F4F7FA] border border-slate-200 rounded-xl space-y-2.5">
          {childrenList.length > 1 && (
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                Linked Students ({childrenList.length})
              </label>
              <select
                value={student.id}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-[#0B2239]"
              >
                {childrenList.map((child) => (
                  <option key={child.id} value={child.id}>
                    {child.name} ({child.rollNo || child.id})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex items-center gap-3">
            <img
              src={student.pic || `https://ui-avatars.com/api/?name=${encodeURIComponent(student.name)}`}
              alt={student.name}
              className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0"
            />
            <div className="min-w-0">
              <p className="text-[11px] text-slate-500">Monitored Student</p>
              <p className="text-sm font-bold text-[#0B2239] truncate">{student.name}</p>
              <p className="text-xs font-mono text-[#0D9488] truncate">
                {student.rollNo || student.id} · {studentCourse?.code || student.course || 'Program'}
              </p>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200 text-xs text-slate-500 space-y-0.5">
            <p className="truncate font-medium text-slate-700">Guardian: {parentUser.name}</p>
            {parentUser.rollNo && (
              <p className="font-mono text-[11px] text-slate-500 truncate">ID: {parentUser.rollNo}</p>
            )}
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 pb-4 space-y-1">
          {PARENT_NAV.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleSelectNav(item)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#0B2239] text-white shadow-sm'
                    : 'text-slate-600 hover:bg-[#F4F7FA] hover:text-[#0B2239]'
                }`}
              >
                <span className={active ? 'text-[#2DD4BF]' : 'text-slate-400'}>{item.icon}</span>
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-100 space-y-2.5">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400 px-1">
            <Lock className="w-3 h-3 shrink-0" />
            <span>Read-only family access</span>
          </div>
          <button
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl border border-slate-200 text-slate-700 hover:bg-red-50 hover:border-red-200 hover:text-red-700 text-xs font-semibold transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out of Parent Portal
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white/95 backdrop-blur border-b border-slate-200 px-6 lg:px-10 h-16 flex items-center justify-between gap-4 sticky top-0 z-30 print:hidden">
          <div className="flex items-center gap-2 text-sm min-w-0">
            <span className="text-[#0D9488] font-semibold truncate max-w-[200px]">
              {institution?.name || 'EduOS Parent Portal'}
            </span>
            <span className="text-slate-300">/</span>
            <span className="font-bold text-[#0B2239] truncate">{activeLabel}</span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <label className="text-xs font-medium text-slate-500 hidden sm:inline">Inspect Date:</label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-3 py-1.5 bg-[#F4F7FA] border border-slate-200 rounded-lg text-xs font-mono text-[#0B2239]"
            />
          </div>
        </header>

        <main className="flex-1 p-6 lg:p-10 max-w-6xl w-full mx-auto space-y-8">
          {/* ==================== 1. PARENT DASHBOARD (/parent/dashboard) ==================== */}
          {activeTab === 'dashboard' && (
            <div className="space-y-8">
              <div className="bg-[#0B2239] text-white rounded-2xl p-6 lg:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#2DD4BF]">
                    Parent Dashboard · {studentCourse?.title || student.course || 'Program'} (
                    {student.semester || '1st'} Semester)
                  </p>
                  <h1 className="text-2xl lg:text-3xl font-extrabold tracking-tight">
                    {student.name} — Family Overview
                  </h1>
                  <p className="text-sm text-slate-300">
                    Real-time campus gate entry &amp; exit logs, subject attendance, upcoming exams, and automated parent alerts.
                  </p>
                </div>
                <div className="bg-white/10 border border-white/15 rounded-xl px-5 py-4 shrink-0 text-right">
                  <p className="text-xs text-slate-300">Today&apos;s Attendance Status</p>
                  <p className="text-lg font-extrabold text-[#2DD4BF] mt-1">{todayAnalysis.status}</p>
                </div>
              </div>

              {/* Required Dashboard Widgets */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="bg-white border border-stone-200 rounded-xl p-5">
                  <p className="text-xs font-medium text-stone-500">Today&apos;s Attendance Status</p>
                  <p className="text-base font-bold text-stone-900 mt-2">{todayAnalysis.status}</p>
                  <p className="text-xs text-stone-500 mt-1.5 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                    <span className="truncate">
                      {todayAnalysis.lastSeen?.locationName || 'Awaiting campus checkpoint'}
                    </span>
                  </p>
                </div>

                <div className="bg-white border border-stone-200 rounded-xl p-5">
                  <p className="text-xs font-medium text-stone-500">Last Campus Entry</p>
                  <p className="text-xl font-bold font-mono tabular-nums text-stone-900 mt-2">
                    {lastCampusEntry?.entryTime
                      ? new Date(lastCampusEntry.entryTime).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : 'No Entry Logged'}
                  </p>
                  <p className="text-xs text-stone-500 mt-1 truncate">
                    {lastCampusEntry
                      ? `${lastCampusEntry.date} · ${lastCampusEntry.gateName || lastCampusEntry.locationName || 'Gate'}`
                      : 'No gate scans yet'}
                  </p>
                </div>

                <div className="bg-white border border-stone-200 rounded-xl p-5">
                  <p className="text-xs font-medium text-stone-500">Last Campus Exit</p>
                  <p className="text-xl font-bold font-mono tabular-nums text-stone-900 mt-2">
                    {lastCampusExit?.exitTime
                      ? new Date(lastCampusExit.exitTime).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : 'On Campus / Pending'}
                  </p>
                  <p className="text-xs text-stone-500 mt-1 truncate">
                    {lastCampusExit
                      ? `${lastCampusExit.date} · ${lastCampusExit.exitGate || lastCampusExit.locationName || 'Exit Gate'}`
                      : 'No exit scan logged'}
                  </p>
                </div>

                <div className="bg-white border border-stone-200 rounded-xl p-5">
                  <p className="text-xs font-medium text-stone-500">Attendance Percentage</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-teal-700 mt-2">
                    {overallAttendancePct}%
                  </p>
                  <p className="text-xs text-stone-500 mt-1">
                    {classRecords.length} subject sessions · {gateEntries.length} gate entries
                  </p>
                </div>
              </div>

              {/* 7-Point Daily Campus Intelligence Report */}
              <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-4">
                  <div>
                    <h2 className="text-base font-bold text-stone-900">
                      Daily Campus Intelligence ({selectedDate})
                    </h2>
                    <p className="text-xs text-stone-500">
                      Automated verification of campus entry, classroom participation, early departure, and notification status.
                    </p>
                  </div>
                  <span className={`text-xs font-bold ${statusTone}`}>{dayAnalysis.status}</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
                  <div className="p-3.5 bg-[#FAF9F6] border border-stone-200 rounded-lg">
                    <p className="text-xs text-stone-500">1. Entered campus?</p>
                    <p className="font-bold text-stone-900 mt-1">{dayAnalysis.enteredCampus ? 'Yes' : 'No'}</p>
                  </div>
                  <div className="p-3.5 bg-[#FAF9F6] border border-stone-200 rounded-lg">
                    <p className="text-xs text-stone-500">2. Arrival time &amp; gate</p>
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
                    <p className="text-xs text-stone-500">3. Classes attended</p>
                    <p className="font-semibold text-teal-800 mt-1">
                      {dayAnalysis.attendedSubjects.length > 0
                        ? dayAnalysis.attendedSubjects.map((c) => c.subjectTitle).join(', ')
                        : 'None logged'}
                    </p>
                  </div>
                  <div className="p-3.5 bg-[#FAF9F6] border border-stone-200 rounded-lg">
                    <p className="text-xs text-stone-500">4. Classes missed</p>
                    <p className="font-semibold text-amber-800 mt-1">
                      {dayAnalysis.missedSubjects.length > 0
                        ? dayAnalysis.missedSubjects
                            .map((c) => `${c.subjectTitle} (${c.timeSlot})`)
                            .join(', ')
                        : 'None missed'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Upcoming Exams + Recent Notifications */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-5 bg-white border border-stone-200 rounded-xl p-6 space-y-4">
                  <div className="flex items-center justify-between border-b border-stone-100 pb-3">
                    <h2 className="text-base font-bold text-stone-900">Upcoming Exams</h2>
                    <button
                      onClick={() => handleSelectNav(PARENT_NAV[2])}
                      className="text-xs font-semibold text-teal-700 hover:underline"
                    >
                      Academic Progress
                    </button>
                  </div>
                  <div className="space-y-3">
                    {upcomingExams.slice(0, 4).map((ex) => (
                      <div key={ex.id} className="pb-3 border-b border-stone-100 last:border-0">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-teal-700">{ex.kind}</span>
                          <span className="font-mono text-stone-500">{ex.date}</span>
                        </div>
                        <p className="text-sm font-semibold text-stone-900 mt-1">{ex.title}</p>
                        <p className="text-xs text-stone-500 line-clamp-2 mt-0.5">{ex.detail}</p>
                      </div>
                    ))}
                    {upcomingExams.length === 0 && (
                      <p className="py-6 text-sm text-stone-400">
                        No upcoming exams or scheduled quizzes on calendar yet.
                      </p>
                    )}
                  </div>
                </div>

                <div className="lg:col-span-7 bg-white border border-stone-200 rounded-xl p-6 space-y-4">
                  <div className="flex items-center justify-between border-b border-stone-100 pb-3">
                    <h2 className="text-base font-bold text-stone-900">Recent Notifications</h2>
                    <button
                      onClick={() => handleSelectNav(PARENT_NAV[3])}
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
                            {(n.channel || 'in_app').toUpperCase()} ·{' '}
                            {(n.alertType || 'alert').replace('_', ' ')}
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

          {/* ==================== 2. PARENT ATTENDANCE (/parent/attendance) ==================== */}
          {activeTab === 'attendance' && (
            <div className="space-y-6">
              <div className="hidden print:block">
                <EduOSReportHeader
                  institutionName={institution?.name}
                  reportTitle="Parent Attendance & Gate Verification Report"
                  reportSubtitle={`Student: ${student.name} (${student.rollNo || student.id}) · Guardian: ${parentUser.name}`}
                  generatedBy="EduOS Parent Portal"
                />
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
                <div>
                  <h1 className="text-2xl font-bold text-[#0B2239]">
                    Attendance Records, Gate Entry &amp; Exit Logs
                  </h1>
                  <p className="text-sm text-slate-500">
                    Complete read-only biometric gate checkpoints and classroom subject attendance for {student.name}.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    onClick={() => window.print()}
                    className="px-3.5 py-2 bg-white border border-slate-200 hover:border-[#0D9488] text-[#0B2239] rounded-xl text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Printer className="w-3.5 h-3.5 text-[#0D9488]" /> Export Attendance PDF
                  </button>
                  <div className="flex bg-white border border-slate-200 p-1 rounded-xl shrink-0">
                    {[
                      { id: 'all', label: 'All Logs' },
                      { id: 'gates', label: 'Entry & Exit Gates' },
                      { id: 'subjects', label: 'Subject Attendance' },
                    ].map((item) => (
                      <button
                        key={item.id}
                        onClick={() => setAttendanceSubView(item.id as 'all' | 'gates' | 'subjects')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                          attendanceSubView === item.id
                            ? 'bg-[#0D9488] text-white'
                            : 'text-slate-600 hover:text-[#0B2239]'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {(attendanceSubView === 'all' || attendanceSubView === 'gates') && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="bg-white border border-stone-200 rounded-xl overflow-hidden">
                    <div className="px-5 py-4 border-b border-stone-200 bg-stone-50 flex items-center gap-2">
                      <DoorOpen className="w-4 h-4 text-teal-700" />
                      <h2 className="text-sm font-bold text-stone-900">
                        Entry Gate Logs ({gateEntries.length})
                      </h2>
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
                            <td className="px-4 py-3 font-medium text-stone-900">
                              {g.gateName || g.locationName || 'Main Gate'}
                            </td>
                            <td className="px-4 py-3 font-mono text-xs text-stone-600">
                              {g.entryTime
                                ? new Date(g.entryTime).toLocaleTimeString([], {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })
                                : '—'}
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
                    <div className="px-5 py-4 border-b border-stone-200 bg-stone-50 flex items-center gap-2">
                      <DoorOpen className="w-4 h-4 text-amber-700" />
                      <h2 className="text-sm font-bold text-stone-900">
                        Exit Gate Logs ({gateExits.length})
                      </h2>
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
                            <td className="px-4 py-3 font-medium text-stone-900">
                              {g.exitGate || g.locationName || 'Exit Gate'}
                            </td>
                            <td className="px-4 py-3 font-mono text-xs text-stone-600">
                              {g.exitTime
                                ? new Date(g.exitTime).toLocaleTimeString([], {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })
                                : '—'}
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
              )}

              {(attendanceSubView === 'all' || attendanceSubView === 'subjects') && (
                <div className="bg-white border border-stone-200 rounded-xl overflow-x-auto">
                  <div className="px-5 py-4 border-b border-stone-200 bg-stone-50 flex items-center gap-2">
                    <BookOpenCheck className="w-4 h-4 text-teal-700" />
                    <h2 className="text-sm font-bold text-stone-900">
                      Subject Attendance Records ({classRecords.length})
                    </h2>
                  </div>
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
                            <td className="px-5 py-3 text-stone-700">
                              {rec.classroom || rec.locationName || 'Classroom'}
                            </td>
                            <td className="px-5 py-3 font-mono text-xs text-stone-600">
                              {rec.timeSlot || 'Scheduled'}
                            </td>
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
                            No subject attendance logs found yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}
              <div className="hidden print:block">
                <EduOSReportFooter institutionName={institution?.name} />
              </div>
            </div>
          )}

          {/* ==================== 3. ACADEMIC PROGRESS (/parent/academic-progress) ==================== */}
          {activeTab === 'academic_progress' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-stone-900">
                  Academic Progress, Exam Results &amp; Campus Updates
                </h1>
                <p className="text-sm text-stone-500">
                  Read-only academic performance, assigned tasks, teacher announcements, university events, and fee status for {student.name}.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Exam Results & Quiz Assessments */}
                <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-3">
                  <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
                    <Award className="w-4 h-4 text-teal-700" />
                    Exam Results &amp; Assessments
                  </h2>
                  <div className="divide-y divide-stone-100 text-sm">
                    {studentClassroomGrades.map((g) => (
                      <div key={g.id} className="py-2.5 flex items-center justify-between gap-3">
                        <div>
                          <p className="font-semibold text-stone-900">{g.taskTitle}</p>
                          <p className="text-xs font-mono text-stone-400">Graded {g.gradedAt}</p>
                        </div>
                        <span className="font-mono text-xs font-bold text-teal-700">
                          {g.score}/{g.maxScore} ({Math.round((g.score / g.maxScore) * 100)}%)
                        </span>
                      </div>
                    ))}
                    {studentQuizzes.map((q) => (
                      <div key={q.id} className="py-2.5 flex items-center justify-between gap-3">
                        <div>
                          <p className="font-semibold text-stone-900">{q.quizTitle}</p>
                          <p className="text-xs text-stone-400">{q.subjectTitle}</p>
                        </div>
                        <span className="font-mono text-xs font-bold text-teal-700">{q.percentage}%</span>
                      </div>
                    ))}
                    {studentClassroomGrades.length === 0 && studentQuizzes.length === 0 && (
                      <p className="py-4 text-sm text-stone-400">No exam or quiz results posted yet.</p>
                    )}
                  </div>
                </div>

                {/* Assigned Tasks */}
                <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-3">
                  <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
                    <ClipboardList className="w-4 h-4 text-teal-700" />
                    Assigned Tasks &amp; Coursework
                  </h2>
                  <div className="divide-y divide-stone-100 text-sm">
                    {studentTasks.map((t) => {
                      const taskStatus = t.statusByStudent?.[student.id] || 'pending';
                      return (
                        <div key={t.id} className="py-2.5 flex items-center justify-between gap-3">
                          <div>
                            <p className="font-semibold text-stone-900">{t.title}</p>
                            <p className="text-xs font-mono text-stone-400">
                              Due {t.dueDate} · {t.teacherName}
                            </p>
                          </div>
                          <span
                            className={`text-xs font-semibold uppercase ${
                              taskStatus === 'completed'
                                ? 'text-teal-700'
                                : taskStatus === 'in_progress'
                                ? 'text-sky-700'
                                : 'text-amber-700'
                            }`}
                          >
                            {taskStatus.replace('_', ' ')}
                          </span>
                        </div>
                      );
                    })}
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
                    {studentTasks.length === 0 && studentAssignments.length === 0 && (
                      <p className="py-4 text-sm text-stone-400">No assigned tasks posted yet.</p>
                    )}
                  </div>
                </div>

                {/* Teacher Announcements */}
                <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-3">
                  <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
                    <Megaphone className="w-4 h-4 text-teal-700" />
                    Teacher &amp; Campus Announcements
                  </h2>
                  <div className="divide-y divide-stone-100 text-sm">
                    {teacherAnnouncements.slice(0, 6).map((ann) => (
                      <div key={ann.id} className="py-2.5 space-y-1">
                        <div className="flex items-center justify-between text-xs text-stone-400">
                          <span className="font-semibold text-teal-700">
                            {ann.author} · {ann.course}
                          </span>
                          <span className="font-mono">
                            {new Date(ann.timestamp).toLocaleDateString()}
                          </span>
                        </div>
                        <p className="text-stone-700">{ann.text}</p>
                      </div>
                    ))}
                    {teacherAnnouncements.length === 0 && (
                      <p className="py-4 text-sm text-stone-400">No teacher announcements yet.</p>
                    )}
                  </div>
                </div>

                {/* University Events */}
                <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-3">
                  <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
                    <CalendarDays className="w-4 h-4 text-teal-700" />
                    University Events &amp; Academic Calendar
                  </h2>
                  <div className="divide-y divide-stone-100 text-sm">
                    {sortedEvents.slice(0, 6).map((ev) => (
                      <div key={ev.id} className="py-2.5 flex items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold text-stone-900">{ev.title}</p>
                          <p className="text-xs text-stone-500 mt-0.5">{ev.description}</p>
                        </div>
                        <span className="font-mono text-xs text-teal-700 shrink-0">{ev.date}</span>
                      </div>
                    ))}
                    {sortedEvents.length === 0 && (
                      <p className="py-4 text-sm text-stone-400">No university events scheduled.</p>
                    )}
                  </div>
                </div>
              </div>

              {/* Fee Ledger & Certificates */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-3">
                  <h2 className="text-base font-bold text-stone-900">Fee Ledger (Read-Only)</h2>
                  <div className="divide-y divide-stone-100 text-sm">
                    {studentFees.map((f) => (
                      <div key={f.id} className="py-2 flex justify-between">
                        <span className="text-stone-700">{f.month}</span>
                        <span className="font-mono font-semibold text-stone-900">
                          PKR {f.amount.toLocaleString()} ({f.status})
                        </span>
                      </div>
                    ))}
                    {studentFees.length === 0 && (
                      <p className="text-sm text-stone-400">No fee challans recorded.</p>
                    )}
                  </div>
                </div>

                <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-3">
                  <h2 className="text-base font-bold text-stone-900">
                    Official Certificates ({studentCerts.length})
                  </h2>
                  {studentCerts.map((c) => (
                    <div key={c.id} className="py-2 flex justify-between text-sm border-b border-stone-100 last:border-0">
                      <span className="font-medium text-stone-900">{c.title}</span>
                      <span className="font-mono text-xs text-stone-500">
                        {new Date(c.issueDate).toLocaleDateString()}
                      </span>
                    </div>
                  ))}
                  {studentCerts.length === 0 && (
                    <p className="text-sm text-stone-400">No certificates issued yet.</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ==================== 4. NOTIFICATIONS (/parent/notifications) ==================== */}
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
                  <div
                    key={n.id}
                    className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
                        <span className="font-bold text-teal-700 uppercase">
                          {n.channel || 'in_app'}
                        </span>
                        <span className="text-stone-400">·</span>
                        <span className="text-stone-600 uppercase">
                          {(n.alertType || 'alert').replace('_', ' ')}
                        </span>
                        <span className="text-stone-400">·</span>
                        <span className="text-stone-500">
                          {n.deliveryProvider || 'Campus Alert Engine'}
                        </span>
                      </div>
                      <p className="text-sm text-stone-800">{n.message}</p>
                      <p className="text-xs font-mono text-stone-400">
                        To: {n.recipientPhone} {n.recipientEmail ? `· ${n.recipientEmail}` : ''} ·{' '}
                        {new Date(n.timestamp).toLocaleString()}
                      </p>
                    </div>
                    <span className="text-xs font-bold uppercase text-teal-700 shrink-0">
                      {n.status}
                    </span>
                  </div>
                ))}
                {studentNotifications.length === 0 && (
                  <p className="p-8 text-center text-sm text-stone-400">
                    No parent alerts logged yet.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* ==================== 5. PARENT PROFILE (/parent/profile) ==================== */}
          {activeTab === 'profile' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-stone-900">
                  Parent Profile &amp; Linked Student Information
                </h1>
                <p className="text-sm text-stone-500">
                  Institution-verified parent credentials and associated student records (read-only).
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
                  <h2 className="text-base font-bold text-stone-900">Parent Account Details</h2>
                  <div className="text-sm divide-y divide-stone-100">
                    <div className="py-2.5 flex justify-between">
                      <span className="text-stone-500">Guardian Name</span>
                      <span className="font-semibold text-stone-900">{parentUser.name}</span>
                    </div>
                    <div className="py-2.5 flex justify-between">
                      <span className="text-stone-500">Parent ID</span>
                      <span className="font-mono text-stone-900">
                        {parentUser.rollNo || parentUser.id}
                      </span>
                    </div>
                    <div className="py-2.5 flex justify-between">
                      <span className="text-stone-500">Registered Phone</span>
                      <span className="font-mono text-stone-900">
                        {parentUser.phone || student.parentPhone || 'Not set'}
                      </span>
                    </div>
                    <div className="py-2.5 flex justify-between">
                      <span className="text-stone-500">Parent Email</span>
                      <span className="font-mono text-stone-900">
                        {parentUser.email || student.parentEmail || 'Not set'}
                      </span>
                    </div>
                    <div className="py-2.5 flex justify-between">
                      <span className="text-slate-500">Institution</span>
                      <span className="font-semibold text-[#0B2239]">
                        {institution?.name || 'EduOS Campus'}
                      </span>
                    </div>
                    <div className="py-2.5 flex justify-between">
                      <span className="text-stone-500">Linked Students</span>
                      <span className="font-mono font-bold text-teal-700">
                        {childrenList.length}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="bg-white border border-stone-200 rounded-xl p-6 space-y-4">
                  <h2 className="text-base font-bold text-stone-900">
                    Monitored Student Information
                  </h2>
                  <div className="flex items-center gap-4 pb-3 border-b border-stone-100">
                    <img
                      src={
                        student.pic ||
                        `https://ui-avatars.com/api/?name=${encodeURIComponent(student.name)}`
                      }
                      alt={student.name}
                      className="w-14 h-14 rounded-xl object-cover border border-stone-200"
                    />
                    <div>
                      <p className="text-base font-bold text-stone-900">{student.name}</p>
                      <p className="text-xs font-mono text-teal-700">
                        {student.rollNo || student.id} · {studentCourse?.title || student.course}
                      </p>
                    </div>
                  </div>
                  <div className="text-sm divide-y divide-stone-100">
                    <div className="py-2 flex justify-between">
                      <span className="text-stone-500">Semester &amp; Shift</span>
                      <span className="font-medium text-stone-900">
                        {student.semester || '1st'} · {student.shift || 'Morning'}
                      </span>
                    </div>
                    <div className="py-2 flex justify-between">
                      <span className="text-stone-500">Campus</span>
                      <span className="font-medium text-stone-900">
                        {studentCampus?.name || 'Main Campus'}
                      </span>
                    </div>
                    <div className="py-2 flex justify-between">
                      <span className="text-stone-500">Father / Mother</span>
                      <span className="font-medium text-stone-900">
                        {student.fatherName || '—'} / {student.motherName || '—'}
                      </span>
                    </div>
                    <div className="py-2 flex justify-between">
                      <span className="text-stone-500">Emergency Contact</span>
                      <span className="font-mono text-stone-900">
                        {student.emergencyContact || student.parentPhone || 'Not set'}
                      </span>
                    </div>
                    <div className="py-2 flex justify-between">
                      <span className="text-stone-500">Enrollment Status</span>
                      <span className="font-semibold uppercase text-xs text-teal-700">
                        {student.status || 'active'}
                      </span>
                    </div>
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
