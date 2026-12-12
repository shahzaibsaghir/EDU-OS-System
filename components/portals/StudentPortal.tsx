import React, { useState, useMemo } from 'react';
import {
  Assignment,
  AttendanceRecord,
  AutomatedNotification,
  Certificate,
  Course,
  FeeRecord,
  InstituteEvent,
  InstituteSettings,
  KnowledgeDocument,
  LeaveRequest,
  Lecture,
  LiveClass,
  QuizHistoryRecord,
  Subject,
  Submission,
  SystemMessage,
  TimetableEntry,
  User,
} from '../../types';
import { AIStudyAssistant } from '../AIStudyAssistant';
import { ExamPrepAgent } from '../ExamPrepAgent';
import { PastPaperAnalyzer } from '../PastPaperAnalyzer';
import { QuizGenerator } from '../QuizGenerator';
import {
  LayoutDashboard,
  CalendarCheck,
  CalendarDays,
  BookOpen,
  Award,
  ClipboardList,
  CalendarOff,
  Sparkles,
  GraduationCap,
  UserCircle,
  Camera,
  LogOut,
  ExternalLink,
  CheckCircle2,
  Printer,
  Menu,
  X,
} from 'lucide-react';

export type StudentNavTab =
  | 'dashboard'
  | 'attendance'
  | 'timetable'
  | 'courses'
  | 'results'
  | 'assignments'
  | 'leaves'
  | 'ai_assistant'
  | 'exam_prep'
  | 'profile';

interface StudentPortalProps {
  user: User;
  courses: Course[];
  subjects: Subject[];
  timetable: TimetableEntry[];
  attendance: AttendanceRecord[];
  certificates: Certificate[];
  fees: FeeRecord[];
  assignments: Assignment[];
  submissions: Submission[];
  onAddSubmission: (s: Submission) => void;
  liveClasses: LiveClass[];
  lectures: Lecture[];
  events: InstituteEvent[];
  messages: SystemMessage[];
  automatedNotifications: AutomatedNotification[];
  leaveRequests: LeaveRequest[];
  onAddLeaveRequest: (lr: LeaveRequest) => void;
  settings: InstituteSettings;
  documents: KnowledgeDocument[];
  quizHistory: QuizHistoryRecord[];
  onSaveQuizResult: (record: QuizHistoryRecord) => void;
  onOpenAttendance: () => void;
  onOpenRegister: () => void;
  onLogout: () => void;
  isAdminPreview?: boolean;
  onExitPreview?: () => void;
}

const SIDEBAR_ITEMS: { id: StudentNavTab; label: string; icon: React.ReactNode }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4 shrink-0" /> },
  { id: 'attendance', label: 'My Attendance', icon: <CalendarCheck className="w-4 h-4 shrink-0" /> },
  { id: 'timetable', label: 'Timetable', icon: <CalendarDays className="w-4 h-4 shrink-0" /> },
  { id: 'courses', label: 'Courses', icon: <BookOpen className="w-4 h-4 shrink-0" /> },
  { id: 'results', label: 'Results', icon: <Award className="w-4 h-4 shrink-0" /> },
  { id: 'assignments', label: 'Assignments', icon: <ClipboardList className="w-4 h-4 shrink-0" /> },
  { id: 'leaves', label: 'Leave Requests', icon: <CalendarOff className="w-4 h-4 shrink-0" /> },
  { id: 'ai_assistant', label: 'AI Study Assistant', icon: <Sparkles className="w-4 h-4 shrink-0" /> },
  { id: 'exam_prep', label: 'Exam Preparation', icon: <GraduationCap className="w-4 h-4 shrink-0" /> },
  { id: 'profile', label: 'Profile', icon: <UserCircle className="w-4 h-4 shrink-0" /> },
];

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export const StudentPortal: React.FC<StudentPortalProps> = ({
  user,
  courses,
  subjects,
  timetable,
  attendance,
  certificates,
  fees,
  assignments,
  submissions,
  onAddSubmission,
  liveClasses,
  lectures,
  events,
  messages,
  automatedNotifications,
  leaveRequests,
  onAddLeaveRequest,
  settings,
  documents,
  quizHistory,
  onSaveQuizResult,
  onOpenAttendance,
  onOpenRegister,
  onLogout,
  isAdminPreview,
  onExitPreview,
}) => {
  const [activeTab, setActiveTab] = useState<StudentNavTab>('dashboard');
  const [examPrepSubTab, setExamPrepSubTab] = useState<'agent' | 'past_papers' | 'quiz'>('agent');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [viewingCert, setViewingCert] = useState<Certificate | null>(null);

  // Leave form state
  const [leaveType, setLeaveType] = useState<'sick' | 'casual' | 'emergency'>('sick');
  const [leaveStart, setLeaveStart] = useState('');
  const [leaveEnd, setLeaveEnd] = useState('');
  const [leaveReason, setLeaveReason] = useState('');
  const [leaveNotice, setLeaveNotice] = useState<string | null>(null);

  const todayName = new Date().toLocaleDateString('en-US', { weekday: 'long' });
  const myCourse = courses.find((c) => c.id === user.course || c.title === user.course);
  const myCourseId = myCourse?.id || user.course || '';
  const mySubjects = subjects.filter((s) => !myCourseId || s.courseId === myCourseId);
  const myTimetable = timetable.filter((t) => !myCourseId || t.courseId === myCourseId);
  const myAttendance = attendance.filter((a) => a.userId === user.id);
  const myCertificates = certificates.filter((c) => c.studentId === user.id);
  const myQuizHistory = quizHistory.filter((q) => q.studentId === user.id);
  const myLeaves = leaveRequests.filter((l) => l.userId === user.id);
  const myFees = fees.filter((f) => f.studentId === user.id);
  const myAssignments = assignments.filter(
    (a) => !myCourseId || a.course === myCourseId || a.course === user.course
  );
  const mySubmissions = submissions.filter((s) => s.studentId === user.id);
  const myCourseDocs = documents.filter(
    (d) => !myCourseId || d.courseId === myCourseId || d.courseId === 'GENERAL'
  );

  // Metrics
  const attendancePct = useMemo(() => {
    if (myAttendance.length === 0) return 100;
    const attended = myAttendance.filter(
      (a) => a.status === 'present' || a.status === 'in-class' || a.status === 'late'
    ).length;
    return Math.round((attended / myAttendance.length) * 100);
  }, [myAttendance]);

  const upcomingClasses = useMemo(() => {
    const todayClasses = myTimetable.filter((t) => t.day === todayName);
    return todayClasses.length > 0 ? todayClasses : myTimetable.slice(0, 4);
  }, [myTimetable, todayName]);

  const pendingAssignments = useMemo(() => {
    return myAssignments.filter((a) => !mySubmissions.some((s) => s.assignmentId === a.id));
  }, [myAssignments, mySubmissions]);

  const examEvents = useMemo(() => {
    return events
      .filter((e) => e.type === 'exam')
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  }, [events]);

  const recentNotifications = useMemo(() => {
    const roleMsgs = messages
      .filter((m) => m.receiverRole === 'all' || m.receiverRole === 'student')
      .map((m) => ({
        id: m.id,
        title: 'Campus Notice',
        body: m.content,
        timestamp: m.timestamp,
      }));
    const userAlerts = automatedNotifications
      .filter((n) => n.userId === user.id)
      .map((n) => ({
        id: n.id,
        title: 'Attendance & Fee Alert',
        body: n.message,
        timestamp: n.timestamp,
      }));
    return [...roleMsgs, ...userAlerts]
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 5);
  }, [messages, automatedNotifications, user.id]);

  const handleSubmitLeave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!leaveStart || !leaveEnd || !leaveReason.trim()) return;
    onAddLeaveRequest({
      id: `leave-${Date.now()}`,
      userId: user.id,
      type: leaveType,
      startDate: leaveStart,
      endDate: leaveEnd,
      reason: leaveReason.trim(),
      status: 'pending',
      appliedOn: new Date().toISOString(),
    });
    setLeaveStart('');
    setLeaveEnd('');
    setLeaveReason('');
    setLeaveNotice('Leave request submitted and queued for review.');
    setTimeout(() => setLeaveNotice(null), 4000);
  };

  const handleTurnInAssignment = (assignmentId: string) => {
    if (mySubmissions.some((s) => s.assignmentId === assignmentId)) return;
    onAddSubmission({
      id: `sub-${Date.now()}`,
      assignmentId,
      studentId: user.id,
      submittedAt: new Date().toISOString(),
      status: 'submitted',
    });
  };

  const activeLabel = SIDEBAR_ITEMS.find((i) => i.id === activeTab)?.label || 'Dashboard';

  return (
    <div className="min-h-screen w-full bg-slate-50 text-slate-900 flex flex-col lg:flex-row">
      {/* Mobile Header */}
      <div className="lg:hidden bg-indigo-950 text-white px-4 py-3 flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center gap-3">
          <span className="w-8 h-8 rounded-lg bg-sky-500 flex items-center justify-center font-bold text-sm">
            S
          </span>
          <span className="font-bold tracking-tight whitespace-nowrap">Student Learning Portal</span>
        </div>
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="p-2 rounded-lg hover:bg-white/10"
          aria-label="Toggle navigation"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Dedicated Student Sidebar (260px) */}
      <aside
        className={`${
          mobileMenuOpen ? 'fixed inset-0 z-50 flex' : 'hidden'
        } lg:flex lg:w-64 lg:shrink-0 flex-col bg-indigo-950 text-slate-100 border-r border-indigo-900/60 print:hidden`}
      >
        <div className="px-6 py-6 border-b border-indigo-900/70 flex items-center justify-between">
          <div>
            <p className="text-lg font-extrabold tracking-tight text-white whitespace-nowrap">
              Orasoft Student
            </p>
            <p className="text-xs text-sky-300 mt-0.5 truncate">
              {myCourse?.code || user.course || 'Academic'} · {user.semester || '1st'}
            </p>
          </div>
          {mobileMenuOpen && (
            <button onClick={() => setMobileMenuOpen(false)} className="lg:hidden p-1.5 text-slate-300">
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
                    ? 'bg-sky-500 text-white shadow-sm'
                    : 'text-indigo-200 hover:bg-indigo-900/70 hover:text-white'
                }`}
              >
                {item.icon}
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-indigo-900/70 space-y-2">
          <div className="flex items-center gap-3 px-2 py-1.5">
            <img
              src={user.pic || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name)}`}
              alt={user.name}
              className="w-9 h-9 rounded-lg object-cover border border-indigo-700 shrink-0"
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white truncate">{user.name}</p>
              <p className="text-xs text-indigo-300 font-mono truncate">{user.rollNo || 'Student'}</p>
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
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-indigo-900/80 hover:bg-red-600/90 text-indigo-100 hover:text-white text-xs font-semibold transition-colors"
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
            <span className="text-slate-400 font-medium whitespace-nowrap">Student Portal</span>
            <span className="text-slate-300">/</span>
            <span className="font-bold text-slate-900 truncate">{activeLabel}</span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={onOpenAttendance}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <Camera className="w-3.5 h-3.5" /> Check-In Attendance
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 lg:p-10 max-w-6xl w-full mx-auto space-y-8">
          {/* ==================== 1. DASHBOARD ==================== */}
          {activeTab === 'dashboard' && (
            <div className="space-y-8">
              <div>
                <h1 className="text-2xl lg:text-3xl font-extrabold text-slate-900 tracking-tight">
                  Welcome back, {user.name}
                </h1>
                <p className="text-sm text-slate-500 mt-1">
                  {myCourse?.title || user.course || 'Enrolled Program'} · {user.semester || '1st'} Semester · Roll No {user.rollNo || 'Pending'}
                </p>
              </div>

              {/* 5 Requested Student Dashboard Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
                <button
                  onClick={() => setActiveTab('attendance')}
                  className="bg-white border border-slate-200 rounded-xl p-5 text-left hover:border-blue-400 transition-colors"
                >
                  <p className="text-xs font-medium text-slate-500">Attendance %</p>
                  <p className="text-3xl font-bold text-blue-700 font-mono tabular-nums mt-2">
                    {attendancePct}%
                  </p>
                  <p className="text-xs text-slate-500 mt-2">
                    {myAttendance.length} logged sessions
                  </p>
                </button>

                <button
                  onClick={() => setActiveTab('timetable')}
                  className="bg-white border border-slate-200 rounded-xl p-5 text-left hover:border-blue-400 transition-colors"
                >
                  <p className="text-xs font-medium text-slate-500">Upcoming Classes</p>
                  <p className="text-3xl font-bold text-slate-900 font-mono tabular-nums mt-2">
                    {upcomingClasses.length}
                  </p>
                  <p className="text-xs text-slate-500 mt-2">
                    Scheduled for {todayName}
                  </p>
                </button>

                <button
                  onClick={() => setActiveTab('assignments')}
                  className="bg-white border border-slate-200 rounded-xl p-5 text-left hover:border-blue-400 transition-colors"
                >
                  <p className="text-xs font-medium text-slate-500">Assignments Due</p>
                  <p className="text-3xl font-bold text-amber-600 font-mono tabular-nums mt-2">
                    {pendingAssignments.length}
                  </p>
                  <p className="text-xs text-slate-500 mt-2">
                    {mySubmissions.length} submitted
                  </p>
                </button>

                <button
                  onClick={() => setActiveTab('exam_prep')}
                  className="bg-white border border-slate-200 rounded-xl p-5 text-left hover:border-blue-400 transition-colors"
                >
                  <p className="text-xs font-medium text-slate-500">Exam Schedule</p>
                  <p className="text-3xl font-bold text-indigo-700 font-mono tabular-nums mt-2">
                    {examEvents.length}
                  </p>
                  <p className="text-xs text-slate-500 mt-2 truncate">
                    {examEvents[0] ? `${examEvents[0].title} (${examEvents[0].date})` : 'Open Exam Prep'}
                  </p>
                </button>

                <div className="bg-white border border-slate-200 rounded-xl p-5 text-left">
                  <p className="text-xs font-medium text-slate-500">Recent Notifications</p>
                  <p className="text-3xl font-bold text-emerald-700 font-mono tabular-nums mt-2">
                    {recentNotifications.length}
                  </p>
                  <p className="text-xs text-slate-500 mt-2">
                    Campus notices & alerts
                  </p>
                </div>
              </div>

              {/* Split Workspace: Upcoming Classes & Exam Schedule + Recent Notifications */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                    <h2 className="text-base font-bold text-slate-900">Upcoming Classes & Exam Schedule</h2>
                    <button
                      onClick={() => setActiveTab('timetable')}
                      className="text-xs font-semibold text-blue-600 hover:underline whitespace-nowrap"
                    >
                      Full Timetable
                    </button>
                  </div>

                  <div className="divide-y divide-slate-100">
                    {upcomingClasses.map((entry) => {
                      const sub = subjects.find((s) => s.id === entry.subjectId);
                      return (
                        <div key={entry.id} className="py-3 flex items-center justify-between gap-4">
                          <div>
                            <p className="text-sm font-semibold text-slate-900">
                              {sub?.title || 'Course Lecture'}
                            </p>
                            <p className="text-xs text-slate-500">
                              {sub?.code || entry.courseId} · {entry.day}
                            </p>
                          </div>
                          <span className="text-xs font-mono font-semibold text-slate-700 tabular-nums">
                            {entry.startTime} - {entry.endTime}
                          </span>
                        </div>
                      );
                    })}
                    {upcomingClasses.length === 0 && (
                      <p className="py-6 text-sm text-slate-400">No upcoming timetable classes scheduled.</p>
                    )}
                  </div>

                  {examEvents.length > 0 && (
                    <div className="pt-4 border-t border-slate-100 space-y-2">
                      <p className="text-xs font-semibold text-slate-500">Scheduled Exams</p>
                      {examEvents.map((ev) => (
                        <div key={ev.id} className="flex items-center justify-between py-2 text-sm">
                          <span className="font-medium text-slate-800">{ev.title}</span>
                          <span className="font-mono text-xs text-amber-700 font-semibold">{ev.date}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                    <h2 className="text-base font-bold text-slate-900">Recent Notifications</h2>
                    <span className="text-xs text-slate-400 font-mono tabular-nums">
                      {recentNotifications.length}
                    </span>
                  </div>
                  <div className="space-y-3">
                    {recentNotifications.map((n) => (
                      <div key={n.id} className="pb-3 border-b border-slate-100 last:border-0">
                        <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
                          <span className="font-semibold text-slate-700">{n.title}</span>
                          <span className="font-mono">{new Date(n.timestamp).toLocaleDateString()}</span>
                        </div>
                        <p className="text-sm text-slate-600 leading-relaxed">{n.body}</p>
                      </div>
                    ))}
                    {recentNotifications.length === 0 && (
                      <p className="py-6 text-sm text-slate-400">No recent notifications.</p>
                    )}
                  </div>
                </div>
              </div>

              {/* AI Learning Shortcuts */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-indigo-950 text-white rounded-xl p-6 flex flex-col justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold text-sky-300">Student AI Assistant</p>
                    <h3 className="text-xl font-bold mt-1">AI Study Assistant</h3>
                    <p className="text-sm text-indigo-200 mt-2">
                      Chat with teacher-uploaded notes and PDFs, explain tough concepts, generate notes, and build revision plans.
                    </p>
                  </div>
                  <button
                    onClick={() => setActiveTab('ai_assistant')}
                    className="self-start px-4 py-2 bg-sky-500 hover:bg-sky-400 text-white rounded-lg text-xs font-semibold transition-colors"
                  >
                    Open Study Assistant
                  </button>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold text-blue-600">Exam Intelligence Suite</p>
                    <h3 className="text-xl font-bold text-slate-900 mt-1">Exam Preparation Agent</h3>
                    <p className="text-sm text-slate-600 mt-2">
                      Analyze past papers for topic importance, generate timed mock papers, practice quizzes, and active-recall flashcards.
                    </p>
                  </div>
                  <button
                    onClick={() => setActiveTab('exam_prep')}
                    className="self-start px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold transition-colors"
                  >
                    Launch Exam Preparation
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ==================== 2. MY ATTENDANCE ==================== */}
          {activeTab === 'attendance' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-slate-900">My Attendance</h1>
                  <p className="text-sm text-slate-500">
                    Biometric gate check-ins and classroom attendance history.
                  </p>
                </div>
                <button
                  onClick={onOpenAttendance}
                  className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold flex items-center gap-2"
                >
                  <Camera className="w-4 h-4" /> Scan Attendance Now
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">Overall Rate</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-blue-700 mt-1">
                    {attendancePct}%
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">Gate Entries</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                    {myAttendance.filter((a) => a.type === 'gate').length}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">Class Sessions</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
                    {myAttendance.filter((a) => a.type === 'class').length}
                  </p>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Date</th>
                      <th className="px-5 py-3">Type</th>
                      <th className="px-5 py-3">Subject / Gate</th>
                      <th className="px-5 py-3">Time</th>
                      <th className="px-5 py-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {myAttendance
                      .slice()
                      .reverse()
                      .map((a) => {
                        const sub = subjects.find((s) => s.id === a.subjectId);
                        const timeVal = a.entryTime || a.checkInTime;
                        return (
                          <tr key={a.id} className="hover:bg-slate-50">
                            <td className="px-5 py-3 font-mono text-xs text-slate-700 tabular-nums">
                              {a.date}
                            </td>
                            <td className="px-5 py-3 capitalize font-medium text-slate-800">{a.type}</td>
                            <td className="px-5 py-3 text-slate-700">
                              {a.type === 'gate' ? 'Main Campus Gate' : sub?.title || 'Class Session'}
                            </td>
                            <td className="px-5 py-3 font-mono text-xs text-slate-500">
                              {timeVal ? new Date(timeVal).toLocaleTimeString() : '—'}
                            </td>
                            <td className="px-5 py-3 text-right font-semibold text-xs uppercase text-emerald-700">
                              {a.status}
                            </td>
                          </tr>
                        );
                      })}
                    {myAttendance.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-5 py-10 text-center text-sm text-slate-400">
                          No attendance records yet. Use Check-In Attendance to log your first entry.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ==================== 3. TIMETABLE ==================== */}
          {activeTab === 'timetable' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-slate-900">Class Timetable</h1>
                <p className="text-sm text-slate-500">
                  Weekly schedule for {myCourse?.title || user.course || 'your program'}.
                </p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
                {DAYS.map((day) => {
                  const entries = myTimetable.filter((t) => t.day === day);
                  if (entries.length === 0) return null;
                  return (
                    <div key={day} className="p-5 flex flex-col sm:flex-row sm:items-center gap-4">
                      <div className="w-32 text-sm font-bold text-slate-900 shrink-0">{day}</div>
                      <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {entries.map((e) => {
                          const sub = subjects.find((s) => s.id === e.subjectId);
                          return (
                            <div
                              key={e.id}
                              className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between"
                            >
                              <div>
                                <p className="text-sm font-semibold text-slate-900">
                                  {sub?.title || 'Subject'}
                                </p>
                                <p className="text-xs text-slate-500">{sub?.code || e.courseId}</p>
                              </div>
                              <span className="font-mono text-xs font-semibold text-blue-700 tabular-nums">
                                {e.startTime} - {e.endTime}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
                {myTimetable.length === 0 && (
                  <p className="p-8 text-center text-sm text-slate-400">
                    No timetable entries configured for your course yet.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* ==================== 4. COURSES ==================== */}
          {activeTab === 'courses' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-slate-900">My Courses & Study Resources</h1>
                <p className="text-sm text-slate-500">
                  Enrolled subjects, active live sessions, recorded lectures, and teacher-uploaded study materials.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {mySubjects.map((sub) => (
                  <div key={sub.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-slate-900">{sub.title}</h3>
                      <span className="font-mono text-xs text-blue-700 font-semibold">{sub.code}</span>
                    </div>
                    <p className="text-xs text-slate-500">
                      Semester: {sub.semester} · Course: {sub.courseId}
                    </p>
                  </div>
                ))}
                {mySubjects.length === 0 && (
                  <p className="text-sm text-slate-400 col-span-full">No subjects listed for your course.</p>
                )}
              </div>

              {/* Live Classes & Recorded Lectures */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <h2 className="text-base font-bold text-slate-900">Live Online Classes</h2>
                  {liveClasses.filter((lc) => lc.status === 'active').length > 0 ? (
                    liveClasses
                      .filter((lc) => lc.status === 'active')
                      .map((lc) => (
                        <div
                          key={lc.id}
                          className="p-4 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between gap-4"
                        >
                          <div>
                            <p className="font-semibold text-sm text-slate-900">{lc.title}</p>
                            <p className="text-xs text-slate-500">{lc.course}</p>
                          </div>
                          <a
                            href={lc.meetLink}
                            target="_blank"
                            rel="noreferrer"
                            className="px-3.5 py-2 bg-blue-600 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                          >
                            Join <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      ))
                  ) : (
                    <p className="text-sm text-slate-400">No active live sessions right now.</p>
                  )}
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <h2 className="text-base font-bold text-slate-900">Course Study Materials ({myCourseDocs.length})</h2>
                  <div className="space-y-2 max-h-60 overflow-y-auto">
                    {myCourseDocs.map((doc) => (
                      <div key={doc.id} className="py-2 border-b border-slate-100 last:border-0 flex items-center justify-between text-sm">
                        <div className="min-w-0">
                          <p className="font-medium text-slate-800 truncate">{doc.fileName}</p>
                          <p className="text-xs text-slate-400">
                            {doc.materialCategory.replace('_', ' ')} · {new Date(doc.uploadDate).toLocaleDateString()}
                          </p>
                        </div>
                        <button
                          onClick={() => setActiveTab('ai_assistant')}
                          className="text-xs font-semibold text-blue-600 hover:underline whitespace-nowrap ml-3"
                        >
                          Ask AI
                        </button>
                      </div>
                    ))}
                    {myCourseDocs.length === 0 && (
                      <p className="text-sm text-slate-400">No teacher materials uploaded yet.</p>
                    )}
                  </div>
                </div>
              </div>

              {lectures.length > 0 && (
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                  <h2 className="text-base font-bold text-slate-900">Recorded Lectures</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {lectures.map((lec) => (
                      <a
                        key={lec.id}
                        href={lec.videoUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="p-4 border border-slate-200 rounded-lg hover:border-blue-400 flex items-center justify-between"
                      >
                        <div>
                          <p className="font-semibold text-sm text-slate-900">{lec.title}</p>
                          <p className="text-xs text-slate-500">{lec.course} · {lec.date}</p>
                        </div>
                        <ExternalLink className="w-4 h-4 text-blue-600" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ==================== 5. RESULTS ==================== */}
          {activeTab === 'results' && (
            <div className="space-y-6">
              {viewingCert && (
                <div className="fixed inset-0 z-[150] bg-black/75 flex items-center justify-center p-4">
                  <div className="bg-white w-full max-w-3xl rounded-2xl p-10 text-center relative border border-slate-200">
                    <div className="flex justify-end gap-3 mb-6 print:hidden">
                      <button
                        onClick={() => window.print()}
                        className="px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5"
                      >
                        <Printer className="w-3.5 h-3.5" /> Print PDF
                      </button>
                      <button
                        onClick={() => setViewingCert(null)}
                        className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold"
                      >
                        Close
                      </button>
                    </div>
                    <p className="text-sm font-semibold text-blue-600">Orasoft Training Institute</p>
                    <h2 className="text-3xl font-extrabold text-slate-900 mt-2">Certificate of Achievement</h2>
                    <p className="text-slate-500 mt-6">This certifies that</p>
                    <p className="text-4xl font-extrabold text-indigo-900 mt-2">{user.name}</p>
                    <p className="text-lg font-bold text-slate-800 mt-4">{viewingCert.title}</p>
                    <p className="text-sm text-slate-500 mt-2">{viewingCert.description}</p>
                    <p className="text-xs font-mono text-slate-400 mt-8">
                      Issued {new Date(viewingCert.issueDate).toLocaleDateString()} · ID {viewingCert.id}
                    </p>
                  </div>
                </div>
              )}

              <div>
                <h1 className="text-2xl font-bold text-slate-900">Academic Results & Certifications</h1>
                <p className="text-sm text-slate-500">Quiz assessments, assignment grades, and official certificates.</p>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h2 className="text-base font-bold text-slate-900">Quiz Generator Scores</h2>
                {myQuizHistory.length > 0 ? (
                  <div className="divide-y divide-slate-100">
                    {myQuizHistory.map((q) => (
                      <div key={q.id} className="py-3 flex items-center justify-between gap-4">
                        <div>
                          <p className="font-semibold text-sm text-slate-900">{q.quizTitle}</p>
                          <p className="text-xs text-slate-500">
                            {q.subjectTitle} · {q.difficulty} · {new Date(q.completedAt).toLocaleDateString()}
                          </p>
                        </div>
                        <span className="font-mono text-sm font-bold text-blue-700 tabular-nums">
                          {q.earnedPoints}/{q.totalPoints} ({q.percentage}%)
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-slate-400">
                    No quizzes completed yet. Take a quiz in Exam Preparation to record your score.
                  </p>
                )}
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h2 className="text-base font-bold text-slate-900">Official Certificates</h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {myCertificates.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => setViewingCert(c)}
                      className="p-4 border border-slate-200 hover:border-blue-400 rounded-xl text-left transition-colors"
                    >
                      <p className="font-bold text-sm text-slate-900">{c.title}</p>
                      <p className="text-xs text-slate-500 mt-1 font-mono">
                        {new Date(c.issueDate).toLocaleDateString()}
                      </p>
                    </button>
                  ))}
                  {myCertificates.length === 0 && (
                    <p className="text-sm text-slate-400 col-span-full">No official certificates issued yet.</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ==================== 6. ASSIGNMENTS ==================== */}
          {activeTab === 'assignments' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-slate-900">Assignments</h1>
                <p className="text-sm text-slate-500">Coursework, deadlines, and submission status.</p>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
                {myAssignments.map((a) => {
                  const sub = mySubmissions.find((s) => s.assignmentId === a.id);
                  return (
                    <div key={a.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <p className="font-bold text-slate-900">{a.title}</p>
                        <p className="text-sm text-slate-600">{a.description}</p>
                        <p className="text-xs text-slate-400 font-mono">
                          Course: {a.course} · Due: {a.dueDate}
                        </p>
                      </div>
                      <div className="shrink-0">
                        {sub ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="w-4 h-4" />
                            {sub.grade ? `Graded: ${sub.grade}` : 'Submitted'}
                          </span>
                        ) : (
                          <button
                            onClick={() => handleTurnInAssignment(a.id)}
                            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold"
                          >
                            Submit Assignment
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
                {myAssignments.length === 0 && (
                  <p className="p-8 text-center text-sm text-slate-400">No assignments posted for your course.</p>
                )}
              </div>
            </div>
          )}

          {/* ==================== 7. LEAVE REQUESTS ==================== */}
          {activeTab === 'leaves' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-slate-900">Leave Requests</h1>
                <p className="text-sm text-slate-500">Submit absence requests and monitor approval status.</p>
              </div>

              <form onSubmit={handleSubmitLeave} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h2 className="text-base font-bold text-slate-900">Apply for Leave</h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Leave Type</label>
                    <select
                      value={leaveType}
                      onChange={(e) => setLeaveType(e.target.value as any)}
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                    >
                      <option value="sick">Sick Leave</option>
                      <option value="casual">Casual Leave</option>
                      <option value="emergency">Emergency Leave</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Start Date</label>
                    <input
                      type="date"
                      value={leaveStart}
                      onChange={(e) => setLeaveStart(e.target.value)}
                      required
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">End Date</label>
                    <input
                      type="date"
                      value={leaveEnd}
                      onChange={(e) => setLeaveEnd(e.target.value)}
                      required
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Reason</label>
                  <textarea
                    value={leaveReason}
                    onChange={(e) => setLeaveReason(e.target.value)}
                    required
                    placeholder="Provide details for your leave request..."
                    className="w-full h-24 p-3 bg-slate-50 border border-slate-200 rounded-lg text-sm outline-none focus:border-blue-500"
                  />
                </div>
                {leaveNotice && <p className="text-xs font-semibold text-emerald-700">{leaveNotice}</p>}
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold"
                >
                  Submit Request
                </button>
              </form>

              <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
                {myLeaves.map((lr) => (
                  <div key={lr.id} className="p-5 flex items-center justify-between gap-4">
                    <div>
                      <p className="font-semibold text-sm text-slate-900 capitalize">
                        {lr.type} Leave · {lr.startDate} to {lr.endDate}
                      </p>
                      <p className="text-xs text-slate-500 mt-1">{lr.reason}</p>
                    </div>
                    <span
                      className={`text-xs font-bold uppercase ${
                        lr.status === 'approved'
                          ? 'text-emerald-700'
                          : lr.status === 'rejected'
                          ? 'text-red-600'
                          : 'text-amber-600'
                      }`}
                    >
                      {lr.status}
                    </span>
                  </div>
                ))}
                {myLeaves.length === 0 && (
                  <p className="p-8 text-center text-sm text-slate-400">No leave requests submitted.</p>
                )}
              </div>
            </div>
          )}

          {/* ==================== 8. AI STUDY ASSISTANT (Student-Only) ==================== */}
          {activeTab === 'ai_assistant' && (
            <AIStudyAssistant
              user={user}
              courses={courses}
              subjects={subjects}
              documents={documents}
            />
          )}

          {/* ==================== 9. EXAM PREPARATION (Student-Only) ==================== */}
          {activeTab === 'exam_prep' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-slate-200 rounded-xl p-4">
                <div>
                  <h1 className="text-xl font-bold text-slate-900">Exam Preparation Agent</h1>
                  <p className="text-xs text-slate-500">
                    Past paper topic importance, mock paper generation, flashcards, and adaptive quizzes.
                  </p>
                </div>
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  <button
                    onClick={() => setExamPrepSubTab('agent')}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                      examPrepSubTab === 'agent'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Exam Pack & Flashcards
                  </button>
                  <button
                    onClick={() => setExamPrepSubTab('past_papers')}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                      examPrepSubTab === 'past_papers'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Past Paper Analyzer
                  </button>
                  <button
                    onClick={() => setExamPrepSubTab('quiz')}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                      examPrepSubTab === 'quiz'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Quiz Generator
                  </button>
                </div>
              </div>

              {examPrepSubTab === 'agent' && (
                <ExamPrepAgent user={user} courses={courses} subjects={subjects} />
              )}
              {examPrepSubTab === 'past_papers' && (
                <PastPaperAnalyzer courses={courses} subjects={subjects} documents={documents} />
              )}
              {examPrepSubTab === 'quiz' && (
                <QuizGenerator
                  user={user}
                  courses={courses}
                  subjects={subjects}
                  documents={documents}
                  onSaveQuizResult={onSaveQuizResult}
                />
              )}
            </div>
          )}

          {/* ==================== 10. PROFILE ==================== */}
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
                    {user.rollNo || 'No Roll No'} · {myCourse?.title || user.course || 'Program'} · {user.semester || '1st'}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">{user.email}</p>
                </div>
                <button
                  onClick={onOpenRegister}
                  className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold"
                >
                  Edit Profile & Face Photo
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                  <h2 className="text-base font-bold text-slate-900">Student Details</h2>
                  <div className="text-sm space-y-2">
                    <div className="flex justify-between py-1.5 border-b border-slate-100">
                      <span className="text-slate-500">Shift</span>
                      <span className="font-semibold text-slate-900">{user.shift || 'Morning'}</span>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-slate-100">
                      <span className="text-slate-500">Phone</span>
                      <span className="font-mono text-slate-900">{user.phone || 'N/A'}</span>
                    </div>
                    <div className="flex justify-between py-1.5 border-b border-slate-100">
                      <span className="text-slate-500">Parent Phone</span>
                      <span className="font-mono text-slate-900">{user.parentPhone || 'N/A'}</span>
                    </div>
                    <div className="flex justify-between py-1.5">
                      <span className="text-slate-500">Face Biometrics</span>
                      <span className="font-semibold text-emerald-700">
                        {user.faceDescriptor ? 'Enrolled' : 'Pending Photo'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                  <div className="flex justify-between items-center">
                    <h2 className="text-base font-bold text-slate-900">Fee Ledger</h2>
                    <span className="text-xs font-mono text-slate-500">Pay: {settings.paymentNumber}</span>
                  </div>
                  <div className="space-y-2">
                    {myFees.map((f) => (
                      <div key={f.id} className="flex justify-between py-2 border-b border-slate-100 text-sm">
                        <span className="text-slate-700">{f.month}</span>
                        <span className="font-mono font-semibold text-slate-900">
                          PKR {f.amount.toLocaleString()} ({f.status})
                        </span>
                      </div>
                    ))}
                    {myFees.length === 0 && (
                      <p className="text-sm text-slate-400">No fee challans recorded.</p>
                    )}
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
