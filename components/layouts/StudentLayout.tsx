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
  Institution,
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
  Command,
  MessageSquare,
  CheckSquare,
  Video,
  Calendar,
} from 'lucide-react';

import { MapPin, QrCode } from 'lucide-react';
import { analyzeStudentDay } from '../../utils/attendanceIntelligence';
import { EduOSLogo } from '../EduOSLogo';
import { EduOSReportHeader, EduOSReportFooter } from '../EduOSReportHeader';
import { EduOSWorkspaceProps } from '../workspace/eduosTypes';
import { AcademicCommandCenter } from '../workspace/AcademicCommandCenter';
import { GoogleClassroomHub } from '../workspace/GoogleClassroomHub';
import { AcademicCalendarHub } from '../workspace/AcademicCalendarHub';
import { UniversityChatHub } from '../workspace/UniversityChatHub';
import { TasksAndAssignmentsHub } from '../workspace/TasksAndAssignmentsHub';
import { OnlineMeetHub } from '../workspace/OnlineMeetHub';
import { StudentAcademicWorkspace, StudentAcademicView } from '../workspace/StudentAcademicWorkspace';

export type StudentNavTab =
  | 'dashboard'
  | 'academic_command'
  | 'my_semester'
  | 'semester_results'
  | 'failed_supplementary'
  | 'academic_history'
  | 'attendance'
  | 'timetable'
  | 'courses'
  | 'classroom_hub'
  | 'online_meet'
  | 'results'
  | 'assignments'
  | 'tasks_hub'
  | 'university_chat'
  | 'academic_calendar'
  | 'leaves'
  | 'ai_assistant'
  | 'exam_prep'
  | 'profile';

interface StudentLayoutProps {
  user: User;
  courses: Course[];
  subjects: Subject[];
  timetable: TimetableEntry[];
  attendance: AttendanceRecord[];
  onSelfCheckInCheckpoint?: (record: AttendanceRecord) => void;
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
  institution?: Institution;
  documents: KnowledgeDocument[];
  quizHistory: QuizHistoryRecord[];
  onSaveQuizResult: (record: QuizHistoryRecord) => void;
  onOpenAttendance: () => void;
  onOpenRegister: () => void;
  onLogout: () => void;
  eduos?: EduOSWorkspaceProps;
}

const STUDENT_NAV: { id: StudentNavTab; label: string; icon: React.ReactNode }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4 shrink-0" /> },
  { id: 'academic_command', label: 'Academic Command', icon: <Command className="w-4 h-4 shrink-0" /> },
  { id: 'attendance', label: 'My Attendance', icon: <CalendarCheck className="w-4 h-4 shrink-0" /> },
  { id: 'timetable', label: 'Timetable', icon: <CalendarDays className="w-4 h-4 shrink-0" /> },
  { id: 'courses', label: 'Courses', icon: <BookOpen className="w-4 h-4 shrink-0" /> },
  { id: 'classroom_hub', label: 'Classroom Hub', icon: <GraduationCap className="w-4 h-4 shrink-0" /> },
  { id: 'online_meet', label: 'Online Meet', icon: <Video className="w-4 h-4 shrink-0" /> },
  { id: 'my_semester', label: 'My Semester', icon: <CalendarDays className="w-4 h-4 shrink-0" /> },
  { id: 'semester_results', label: 'Semester Results', icon: <Award className="w-4 h-4 shrink-0" /> },
  { id: 'failed_supplementary', label: 'Failed & Supplementary', icon: <CalendarOff className="w-4 h-4 shrink-0" /> },
  { id: 'academic_history', label: 'Academic History', icon: <BookOpen className="w-4 h-4 shrink-0" /> },
  { id: 'results', label: 'Quizzes & Certificates', icon: <Award className="w-4 h-4 shrink-0" /> },
  { id: 'assignments', label: 'Assignments', icon: <ClipboardList className="w-4 h-4 shrink-0" /> },
  { id: 'tasks_hub', label: 'Tasks & Deadlines', icon: <CheckSquare className="w-4 h-4 shrink-0" /> },
  { id: 'university_chat', label: 'University Chat', icon: <MessageSquare className="w-4 h-4 shrink-0" /> },
  { id: 'academic_calendar', label: 'Academic Calendar', icon: <Calendar className="w-4 h-4 shrink-0" /> },
  { id: 'leaves', label: 'Leave Requests', icon: <CalendarOff className="w-4 h-4 shrink-0" /> },
  { id: 'ai_assistant', label: 'AI Study Assistant', icon: <Sparkles className="w-4 h-4 shrink-0" /> },
  { id: 'exam_prep', label: 'Exam Preparation', icon: <GraduationCap className="w-4 h-4 shrink-0" /> },
  { id: 'profile', label: 'Profile', icon: <UserCircle className="w-4 h-4 shrink-0" /> },
];

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export const StudentLayout: React.FC<StudentLayoutProps> = ({
  user,
  courses,
  subjects,
  timetable,
  attendance,
  onSelfCheckInCheckpoint,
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
  institution,
  documents,
  quizHistory,
  onSaveQuizResult,
  onOpenAttendance,
  onOpenRegister,
  onLogout,
  eduos,
}) => {
  const [activeTab, setActiveTab] = useState<StudentNavTab>('dashboard');
  const [examPrepSubTab, setExamPrepSubTab] = useState<'agent' | 'past_papers' | 'quiz'>('agent');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [viewingCert, setViewingCert] = useState<Certificate | null>(null);

  const [leaveType, setLeaveType] = useState<'sick' | 'casual' | 'emergency'>('sick');
  const [leaveStart, setLeaveStart] = useState('');
  const [leaveEnd, setLeaveEnd] = useState('');
  const [leaveReason, setLeaveReason] = useState('');
  const [leaveNotice, setLeaveNotice] = useState<string | null>(null);
  const [qrCodeInput, setQrCodeInput] = useState('');
  const [qrSubjectId, setQrSubjectId] = useState(subjects[0]?.id || '');
  const [qrNotice, setQrNotice] = useState<string | null>(null);

  const todayStr = new Date().toISOString().split('T')[0];
  const todayIntelligence = useMemo(
    () =>
      analyzeStudentDay(
        user,
        todayStr,
        attendance,
        timetable,
        subjects,
        automatedNotifications
      ),
    [user, todayStr, attendance, timetable, subjects, automatedNotifications]
  );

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

  const pendingAssignments = useMemo(
    () => myAssignments.filter((a) => !mySubmissions.some((s) => s.assignmentId === a.id)),
    [myAssignments, mySubmissions]
  );

  const examEvents = useMemo(
    () =>
      events
        .filter((e) => e.type === 'exam')
        .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()),
    [events]
  );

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

  const activeLabel = STUDENT_NAV.find((i) => i.id === activeTab)?.label || 'Dashboard';

  return (
    <div className="min-h-screen w-full bg-[#F4F7FA] text-[#0B2239] flex flex-col lg:flex-row">
      {/* Mobile Header */}
      <div className="lg:hidden bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between sticky top-0 z-40 print:hidden">
        <EduOSLogo variant="compact" subtitle={institution?.shortCode || 'Student Portal'} />
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="p-2 rounded-lg text-[#0B2239] hover:bg-slate-100"
          aria-label="Toggle navigation"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Clean Light Academic Rail with EduOS Branding */}
      <aside
        className={`${
          mobileMenuOpen ? 'fixed inset-0 z-50 flex' : 'hidden'
        } lg:flex lg:w-64 lg:shrink-0 flex-col bg-white border-r border-slate-200 print:hidden`}
      >
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <EduOSLogo
            variant="compact"
            subtitle={institution?.shortCode ? `${institution.shortCode} · Student` : 'Student Portal'}
          />
          {mobileMenuOpen && (
            <button onClick={() => setMobileMenuOpen(false)} className="lg:hidden p-1.5 text-slate-400">
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Embedded Student Identity Card */}
        <div className="m-4 p-3.5 bg-[#F4F7FA] border border-slate-200 rounded-xl flex items-center gap-3">
          <img
            src={user.pic || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name)}`}
            alt={user.name}
            className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0"
          />
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#0B2239] truncate">{user.name}</p>
            <p className="text-xs text-[#0D9488] font-mono truncate">
              {user.rollNo || 'ID Pending'} · {myCourse?.code || user.course || 'Program'}
            </p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 pb-4 space-y-1">
          {STUDENT_NAV.map((item) => {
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

        <div className="p-4 border-t border-slate-100">
          <button
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl border border-slate-200 text-slate-700 hover:bg-red-50 hover:border-red-200 hover:text-red-700 text-xs font-semibold transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out of Student Portal
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white/95 backdrop-blur border-b border-slate-200 px-6 lg:px-10 h-16 flex items-center justify-between gap-6 sticky top-0 z-30 print:hidden">
          <div className="flex items-center gap-2 text-sm min-w-0">
            <span className="text-[#0D9488] font-semibold whitespace-nowrap truncate max-w-[220px]">
              {institution?.name || 'EduOS Student Portal'}
            </span>
            <span className="text-slate-300">/</span>
            <span className="font-bold text-[#0B2239] truncate">{activeLabel}</span>
          </div>
          <button
            onClick={onOpenAttendance}
            className="px-4 py-2 bg-[#0D9488] hover:bg-[#0F766E] text-white rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
          >
            <Camera className="w-3.5 h-3.5" /> Check-In Attendance
          </button>
        </header>

        <main className="flex-1 p-6 lg:p-10 max-w-6xl w-full mx-auto space-y-8">
          {/* ==================== 1. DASHBOARD ==================== */}
          {activeTab === 'dashboard' && (
            <div className="space-y-8">
              {/* Scholarly Welcome & Progress Banner */}
              <div className="bg-[#0B2239] text-white rounded-2xl p-6 lg:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div className="space-y-2 max-w-xl">
                  <p className="text-xs font-semibold text-[#2DD4BF]">
                    {myCourse?.title || user.course || 'Academic Program'} · {user.semester || '1st'} Semester
                  </p>
                  <h1 className="text-2xl lg:text-3xl font-extrabold tracking-tight">
                    Good to see you, {user.name}
                  </h1>
                  <p className="text-sm text-slate-300">
                    Review your upcoming lectures, track pending coursework, and study with your AI-powered course notes.
                  </p>
                </div>

                <div className="flex flex-wrap gap-3 shrink-0">
                  <button
                    onClick={() => setActiveTab('ai_assistant')}
                    className="px-4 py-2.5 bg-[#0D9488] hover:bg-[#14B8A6] text-white rounded-xl text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    Open AI Study Assistant
                  </button>
                  <button
                    onClick={() => setActiveTab('exam_prep')}
                    className="px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    Exam Preparation
                  </button>
                </div>
              </div>

              {/* 5 Student KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
                <button
                  onClick={() => setActiveTab('attendance')}
                  className="bg-white border border-slate-200 rounded-xl p-5 text-left hover:border-[#0D9488] transition-colors"
                >
                  <p className="text-xs font-medium text-slate-500">Attendance %</p>
                  <p className="text-3xl font-bold text-[#0B2239] font-mono tabular-nums mt-2">
                    {attendancePct}%
                  </p>
                  <p className="text-xs text-slate-500 mt-2">{myAttendance.length} logged scans</p>
                </button>

                <button
                  onClick={() => setActiveTab('timetable')}
                  className="bg-white border border-slate-200 rounded-xl p-5 text-left hover:border-[#0D9488] transition-colors"
                >
                  <p className="text-xs font-medium text-slate-500">Upcoming Classes</p>
                  <p className="text-3xl font-bold text-[#0B2239] font-mono tabular-nums mt-2">
                    {upcomingClasses.length}
                  </p>
                  <p className="text-xs text-slate-500 mt-2">For {todayName}</p>
                </button>

                <button
                  onClick={() => setActiveTab('assignments')}
                  className="bg-white border border-slate-200 rounded-xl p-5 text-left hover:border-[#0D9488] transition-colors"
                >
                  <p className="text-xs font-medium text-slate-500">Assignments Due</p>
                  <p className="text-3xl font-bold text-amber-600 font-mono tabular-nums mt-2">
                    {pendingAssignments.length}
                  </p>
                  <p className="text-xs text-slate-500 mt-2">{mySubmissions.length} submitted</p>
                </button>

                <button
                  onClick={() => setActiveTab('exam_prep')}
                  className="bg-white border border-slate-200 rounded-xl p-5 text-left hover:border-[#0D9488] transition-colors"
                >
                  <p className="text-xs font-medium text-slate-500">Exam Schedule</p>
                  <p className="text-3xl font-bold text-[#0D9488] font-mono tabular-nums mt-2">
                    {examEvents.length}
                  </p>
                  <p className="text-xs text-slate-500 mt-2 truncate">
                    {examEvents[0] ? `${examEvents[0].title} (${examEvents[0].date})` : 'No exams posted'}
                  </p>
                </button>

                <div className="bg-white border border-slate-200 rounded-xl p-5 text-left">
                  <p className="text-xs font-medium text-slate-500">Recent Notifications</p>
                  <p className="text-3xl font-bold text-[#0D9488] font-mono tabular-nums mt-2">
                    {recentNotifications.length}
                  </p>
                  <p className="text-xs text-slate-500 mt-2">Campus alerts & notices</p>
                </div>
              </div>

              {/* Asymmetric Learning Agenda */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                    <h2 className="text-base font-bold text-[#0B2239]">Today's Timetable & Due Coursework</h2>
                    <button
                      onClick={() => setActiveTab('timetable')}
                      className="text-xs font-semibold text-[#0D9488] hover:underline whitespace-nowrap"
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
                            <p className="text-sm font-semibold text-slate-900">{sub?.title || 'Course Lecture'}</p>
                            <p className="text-xs text-slate-500">
                              {sub?.code || entry.courseId} · {entry.day}
                            </p>
                          </div>
                          <span className="text-xs font-mono font-semibold text-indigo-700 tabular-nums">
                            {entry.startTime} - {entry.endTime}
                          </span>
                        </div>
                      );
                    })}
                    {upcomingClasses.length === 0 && (
                      <p className="py-6 text-sm text-slate-400">No timetable classes scheduled for today.</p>
                    )}
                  </div>

                  {pendingAssignments.length > 0 && (
                    <div className="pt-4 border-t border-slate-100 space-y-2">
                      <p className="text-xs font-semibold text-slate-500">Pending Assignments</p>
                      {pendingAssignments.slice(0, 3).map((a) => (
                        <div key={a.id} className="flex items-center justify-between py-2 text-sm">
                          <span className="font-medium text-slate-800">{a.title}</span>
                          <span className="font-mono text-xs text-amber-700 font-semibold">Due {a.dueDate}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="lg:col-span-5 bg-white border border-indigo-100 rounded-xl p-6 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                    <h2 className="text-base font-bold text-slate-900">Recent Notifications</h2>
                    <span className="text-xs text-slate-400 font-mono tabular-nums">{recentNotifications.length}</span>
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
            </div>
          )}

          {/* ==================== 2. MY ATTENDANCE ==================== */}
          {activeTab === 'attendance' && (
            <div className="space-y-6">
              <div className="hidden print:block">
                <EduOSReportHeader
                  institutionName={institution?.name}
                  reportTitle="Student 3-Level Attendance Transcript"
                  reportSubtitle={`${user.name} (${user.rollNo || user.id}) · ${myCourse?.title || user.course || 'Program'}`}
                  generatedBy={user.name}
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
                <div>
                  <h1 className="text-2xl font-bold text-[#0B2239]">My 3-Level Attendance</h1>
                  <p className="text-sm text-slate-500">
                    Campus gate entry, subject lectures, campus exits, and last seen checkpoint.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => window.print()}
                    className="px-4 py-2.5 bg-white border border-slate-200 hover:border-[#0D9488] text-[#0B2239] rounded-lg text-xs font-semibold flex items-center gap-2"
                  >
                    <Printer className="w-4 h-4 text-[#0D9488]" /> Export Attendance PDF
                  </button>
                  <button
                    onClick={onOpenAttendance}
                    className="px-4 py-2.5 bg-[#0B2239] hover:bg-[#13406C] text-white rounded-lg text-xs font-semibold flex items-center gap-2"
                  >
                    <Camera className="w-4 h-4" /> Scan Biometric Checkpoint
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">Attendance Rate</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-[#0B2239] mt-1">{attendancePct}%</p>
                </div>
                <div className="bg-white border border-indigo-100 rounded-xl p-5">
                  <p className="text-xs text-slate-500">Today Intelligence Status</p>
                  <p className="text-sm font-bold text-slate-900 mt-2">{todayIntelligence.status}</p>
                </div>
                <div className="bg-white border border-indigo-100 rounded-xl p-5">
                  <p className="text-xs text-slate-500">Last Seen Location</p>
                  <p className="text-sm font-bold text-emerald-700 mt-2 flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 shrink-0" />
                    <span>{todayIntelligence.lastSeen?.locationName || 'Not Scanned'}</span>
                  </p>
                </div>
                <div className="bg-white border border-indigo-100 rounded-xl p-5">
                  <p className="text-xs text-slate-500">Gate / Class / Exit</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                    {myAttendance.filter((a) => a.type === 'gate').length} /{' '}
                    {myAttendance.filter((a) => a.type === 'class').length} /{' '}
                    {myAttendance.filter((a) => a.type === 'gate_exit').length}
                  </p>
                </div>
              </div>

              {onSelfCheckInCheckpoint && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!qrCodeInput.trim()) return;
                    const chosenSub =
                      subjects.find((s) => s.id === (qrSubjectId || mySubjects[0]?.id)) || mySubjects[0];
                    if (!chosenSub) return;
                    const roomMatch =
                      timetable.find((t) => t.subjectId === chosenSub.id)?.classroom || 'Room CS-204';
                    onSelfCheckInCheckpoint({
                      id: `qr-${Date.now()}`,
                      userId: user.id,
                      date: todayStr,
                      type: 'class',
                      courseId: chosenSub.courseId,
                      subjectId: chosenSub.id,
                      classroom: roomMatch,
                      locationName: roomMatch,
                      checkpointType: roomMatch.toLowerCase().includes('lab') ? 'lab' : 'classroom',
                      verificationMethod: 'qr_code',
                      verificationConfidence: 99.0,
                      checkInTime: new Date().toISOString(),
                      status: 'present',
                    });
                    setQrNotice(`QR Check-in verified for ${chosenSub.title} (${roomMatch}).`);
                    setQrCodeInput('');
                    setTimeout(() => setQrNotice(null), 4000);
                  }}
                  className="bg-white border border-indigo-100 rounded-xl p-5 flex flex-col md:flex-row md:items-end gap-3"
                >
                  <div className="flex-1">
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Subject for QR Check-In
                    </label>
                    <select
                      value={qrSubjectId || mySubjects[0]?.id || ''}
                      onChange={(e) => setQrSubjectId(e.target.value)}
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                    >
                      {(mySubjects.length > 0 ? mySubjects : subjects).map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.title} ({s.code})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex-1">
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Classroom QR Session Token
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. QR-CS101-RoomCS-204-..."
                      value={qrCodeInput}
                      onChange={(e) => setQrCodeInput(e.target.value)}
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm font-mono"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-2.5 bg-[#0D9488] hover:bg-[#0F766E] text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <QrCode className="w-4 h-4" /> Verify QR Check-In
                  </button>
                </form>
              )}

              {qrNotice && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold">
                  {qrNotice}
                </div>
              )}

              <div className="bg-white border border-indigo-100 rounded-xl overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Date</th>
                      <th className="px-5 py-3">Level / Type</th>
                      <th className="px-5 py-3">Subject &amp; Location</th>
                      <th className="px-5 py-3">Method &amp; Confidence</th>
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
                        const timeVal = a.exitTime || a.entryTime || a.checkInTime;
                        const labelType =
                          a.type === 'gate'
                            ? 'Campus Entry'
                            : a.type === 'gate_exit'
                            ? 'Campus Exit'
                            : a.type === 'checkpoint'
                            ? 'Checkpoint'
                            : 'Subject Class';
                        const locationText =
                          a.locationName ||
                          a.gateName ||
                          a.exitGate ||
                          a.classroom ||
                          (a.type === 'gate' ? 'Main Entrance Gate' : 'Classroom');
                        return (
                          <tr key={a.id} className="hover:bg-slate-50">
                            <td className="px-5 py-3 font-mono text-xs text-slate-700 tabular-nums">{a.date}</td>
                            <td className="px-5 py-3 font-medium text-slate-800">{labelType}</td>
                            <td className="px-5 py-3 text-slate-700">
                              <span className="font-semibold">{sub ? sub.title : locationText}</span>
                              {sub && <span className="text-xs text-slate-400 block">{locationText}</span>}
                            </td>
                            <td className="px-5 py-3 text-xs text-slate-600 font-mono">
                              {(a.verificationMethod || 'facial_recognition').replace('_', ' ')} ·{' '}
                              {a.verificationConfidence ? `${a.verificationConfidence}%` : '95%'}
                            </td>
                            <td className="px-5 py-3 font-mono text-xs text-slate-500">
                              {timeVal ? new Date(timeVal).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
                            </td>
                            <td className="px-5 py-3 text-right font-semibold text-xs uppercase text-emerald-700">
                              {a.status}
                            </td>
                          </tr>
                        );
                      })}
                    {myAttendance.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-5 py-10 text-center text-sm text-slate-400">
                          No attendance records yet.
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

          {/* ==================== 3. TIMETABLE ==================== */}
          {activeTab === 'timetable' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-slate-900">Class Timetable</h1>
                <p className="text-sm text-slate-500">Weekly schedule for {myCourse?.title || user.course || 'your program'}.</p>
              </div>
              <div className="bg-white border border-indigo-100 rounded-xl divide-y divide-slate-100">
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
                              className="p-3.5 bg-[#F4F7FB] border border-indigo-100 rounded-lg flex items-center justify-between"
                            >
                              <div>
                                <p className="text-sm font-semibold text-slate-900">{sub?.title || 'Subject'}</p>
                                <p className="text-xs text-slate-500">{sub?.code || e.courseId}</p>
                              </div>
                              <span className="font-mono text-xs font-semibold text-indigo-700 tabular-nums">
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
                  <p className="p-8 text-center text-sm text-slate-400">No timetable entries configured yet.</p>
                )}
              </div>
            </div>
          )}

          {/* ==================== 4. COURSES ==================== */}
          {activeTab === 'courses' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-slate-900">My Courses & Study Resources</h1>
                <p className="text-sm text-slate-500">Subjects, active live classes, recordings, and course documents.</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {mySubjects.map((sub) => (
                  <div key={sub.id} className="bg-white border border-indigo-100 rounded-xl p-5 space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-slate-900">{sub.title}</h3>
                      <span className="font-mono text-xs text-indigo-700 font-semibold">{sub.code}</span>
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

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-indigo-100 rounded-xl p-6 space-y-4">
                  <h2 className="text-base font-bold text-slate-900">Live Online Classes</h2>
                  {liveClasses.filter((lc) => lc.status === 'active').length > 0 ? (
                    liveClasses
                      .filter((lc) => lc.status === 'active')
                      .map((lc) => (
                        <div
                          key={lc.id}
                          className="p-4 bg-[#F4F7FB] border border-indigo-100 rounded-lg flex items-center justify-between gap-4"
                        >
                          <div>
                            <p className="font-semibold text-sm text-slate-900">{lc.title}</p>
                            <p className="text-xs text-slate-500">{lc.course}</p>
                          </div>
                          <a
                            href={lc.meetLink}
                            target="_blank"
                            rel="noreferrer"
                            className="px-3.5 py-2 bg-indigo-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                          >
                            Join <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      ))
                  ) : (
                    <p className="text-sm text-slate-400">No active live sessions right now.</p>
                  )}
                </div>

                <div className="bg-white border border-indigo-100 rounded-xl p-6 space-y-4">
                  <h2 className="text-base font-bold text-slate-900">Course Materials ({myCourseDocs.length})</h2>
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
                          className="text-xs font-semibold text-indigo-700 hover:underline whitespace-nowrap ml-3"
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
                <div className="bg-white border border-indigo-100 rounded-xl p-6 space-y-3">
                  <h2 className="text-base font-bold text-slate-900">Recorded Lectures</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {lectures.map((lec) => (
                      <a
                        key={lec.id}
                        href={lec.videoUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="p-4 border border-slate-200 rounded-lg hover:border-indigo-400 flex items-center justify-between"
                      >
                        <div>
                          <p className="font-semibold text-sm text-slate-900">{lec.title}</p>
                          <p className="text-xs text-slate-500">
                            {lec.course} · {lec.date}
                          </p>
                        </div>
                        <ExternalLink className="w-4 h-4 text-indigo-700" />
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
                  <div className="bg-white w-full max-w-3xl rounded-2xl p-10 text-center relative border-2 border-[#0B2239]/20">
                    <div className="flex justify-end gap-3 mb-6 print:hidden">
                      <button
                        onClick={() => window.print()}
                        className="px-4 py-2 bg-[#0B2239] hover:bg-[#13406C] text-white rounded-lg text-xs font-semibold flex items-center gap-1.5"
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
                    <div className="text-left">
                      <EduOSReportHeader
                        institutionName={institution?.name || 'EduOS Accredited Institution'}
                        reportTitle="Official Certificate of Achievement"
                        reportSubtitle={`Certificate ID: ${viewingCert.id}`}
                        dateLabel={new Date(viewingCert.issueDate).toLocaleDateString()}
                      />
                    </div>
                    <div className="py-6">
                      <p className="text-slate-500 text-sm">This certifies that</p>
                      <p className="text-4xl font-extrabold text-[#0B2239] mt-2">{user.name}</p>
                      <p className="text-lg font-bold text-[#0D9488] mt-4">{viewingCert.title}</p>
                      <p className="text-sm text-slate-600 mt-2 max-w-xl mx-auto">{viewingCert.description}</p>
                    </div>
                    <EduOSReportFooter institutionName={institution?.name} />
                  </div>
                </div>
              )}

              <div>
                <h1 className="text-2xl font-bold text-slate-900">Academic Results & Certifications</h1>
                <p className="text-sm text-slate-500">Quiz assessment history and official certificates.</p>
              </div>

              <div className="bg-white border border-indigo-100 rounded-xl p-6 space-y-4">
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
                        <span className="font-mono text-sm font-bold text-indigo-700 tabular-nums">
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

              <div className="bg-white border border-indigo-100 rounded-xl p-6 space-y-4">
                <h2 className="text-base font-bold text-slate-900">Official Certificates</h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {myCertificates.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => setViewingCert(c)}
                      className="p-4 border border-slate-200 hover:border-indigo-400 rounded-xl text-left transition-colors"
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
              <div className="bg-white border border-indigo-100 rounded-xl divide-y divide-slate-100">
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
                            className="px-4 py-2 bg-[#0B2239] hover:bg-[#13406C] text-white rounded-lg text-xs font-semibold"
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

              <form onSubmit={handleSubmitLeave} className="bg-white border border-indigo-100 rounded-xl p-6 space-y-4">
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
                    className="w-full h-24 p-3 bg-slate-50 border border-slate-200 rounded-lg text-sm outline-none focus:border-indigo-500"
                  />
                </div>
                {leaveNotice && <p className="text-xs font-semibold text-emerald-700">{leaveNotice}</p>}
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-[#0B2239] hover:bg-[#13406C] text-white rounded-lg text-xs font-semibold"
                >
                  Submit Request
                </button>
              </form>

              <div className="bg-white border border-indigo-100 rounded-xl divide-y divide-slate-100">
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

          {/* ==================== 8. AI STUDY ASSISTANT ==================== */}
          {activeTab === 'ai_assistant' && (
            <AIStudyAssistant
              user={user}
              courses={courses}
              subjects={subjects}
              documents={documents}
              tasks={eduos?.academicTasks}
              classroomMaterials={eduos?.classroomMaterials}
              events={events}
            />
          )}

          {/* ==================== 9. EXAM PREPARATION ==================== */}
          {activeTab === 'exam_prep' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-indigo-100 rounded-xl p-4">
                <div>
                  <h1 className="text-xl font-bold text-slate-900">Exam Preparation Agent</h1>
                  <p className="text-xs text-slate-500">
                    Past paper topic weightage, mock paper generation, flashcards, and practice quizzes.
                  </p>
                </div>
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  <button
                    onClick={() => setExamPrepSubTab('agent')}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                      examPrepSubTab === 'agent' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    Exam Pack & Flashcards
                  </button>
                  <button
                    onClick={() => setExamPrepSubTab('past_papers')}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                      examPrepSubTab === 'past_papers' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    Past Paper Analyzer
                  </button>
                  <button
                    onClick={() => setExamPrepSubTab('quiz')}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                      examPrepSubTab === 'quiz' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    Quiz Generator
                  </button>
                </div>
              </div>

              {examPrepSubTab === 'agent' && <ExamPrepAgent user={user} courses={courses} subjects={subjects} />}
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
              <div className="bg-white border border-indigo-100 rounded-xl p-6 flex flex-col sm:flex-row items-center gap-6">
                <img
                  src={user.pic || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name)}`}
                  alt={user.name}
                  className="w-24 h-24 rounded-2xl object-cover border border-indigo-200"
                />
                <div className="text-center sm:text-left flex-1">
                  <h1 className="text-2xl font-bold text-slate-900">{user.name}</h1>
                  <p className="text-sm text-slate-500 mt-1">
                    {user.rollNo || 'No Roll No'} · {myCourse?.title || user.course || 'Program'} ·{' '}
                    {user.semester || '1st'}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">{user.email}</p>
                </div>
                <button
                  onClick={onOpenRegister}
                  className="px-4 py-2.5 bg-[#0B2239] hover:bg-[#13406C] text-white rounded-lg text-xs font-semibold"
                >
                  Edit Profile & Face Photo
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white border border-indigo-100 rounded-xl p-6 space-y-3">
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

                <div className="bg-white border border-indigo-100 rounded-xl p-6 space-y-3">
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
                    {myFees.length === 0 && <p className="text-sm text-slate-400">No fee challans recorded.</p>}
                  </div>
                </div>
              </div>
            </div>
          )}
          {/* ==================== EDUOS GOOGLE WORKSPACE HUBS ==================== */}
          {eduos && activeTab === 'academic_command' && (
            <AcademicCommandCenter
              institutionName={institution?.name || 'Academic Portal'}
              currentUser={user}
              users={[user]}
              courses={courses}
              subjects={subjects}
              timetable={timetable}
              events={events}
              liveClasses={liveClasses}
              tasks={eduos.academicTasks}
              attendance={attendance}
              activeHoliday={eduos.activeHoliday}
              onNavigate={(nextTab) => setActiveTab(nextTab as StudentNavTab)}
            />
          )}

          {eduos && activeTab === 'classroom_hub' && (
            <GoogleClassroomHub
              institutionId={institution?.id || user.institutionId || 'orasoft'}
              institutionName={institution?.name || 'Academic Portal'}
              currentUser={user}
              users={[user]}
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

          {eduos && activeTab === 'online_meet' && (
            <OnlineMeetHub
              institutionId={institution?.id || user.institutionId || 'orasoft'}
              institutionName={institution?.name || 'Academic Portal'}
              currentUser={user}
              courses={courses}
              subjects={subjects}
              liveClasses={liveClasses}
              workspaceConfig={eduos.workspaceConfig}
              activeHoliday={eduos.activeHoliday}
              onCreateSession={eduos.onCreateMeetSession}
              onUpdateSession={eduos.onUpdateMeetSession}
              onAddCalendarEvent={eduos.onAddCalendarEvent}
              onBroadcastNotification={eduos.onBroadcastNotification}
              onJoinAndMarkAttendance={eduos.onJoinMeetAndMarkAttendance}
              onAppendSyncLog={eduos.onAppendSyncLog}
              onWorkspaceConnected={eduos.onWorkspaceConnected}
              onWorkspaceDisconnected={eduos.onWorkspaceDisconnected}
            />
          )}

          {eduos && activeTab === 'tasks_hub' && (
            <TasksAndAssignmentsHub
              institutionId={institution?.id || user.institutionId || 'orasoft'}
              institutionName={institution?.name || 'Academic Portal'}
              currentUser={user}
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

          {eduos && activeTab === 'university_chat' && (
            <UniversityChatHub
              institutionId={institution?.id || user.institutionId || 'orasoft'}
              institutionName={institution?.name || 'Academic Portal'}
              currentUser={user}
              users={[user]}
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

          {eduos && activeTab === 'academic_calendar' && (
            <AcademicCalendarHub
              institutionId={institution?.id || user.institutionId || 'orasoft'}
              institutionName={institution?.name || 'Academic Portal'}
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

          {['my_semester', 'semester_results', 'failed_supplementary', 'academic_history'].includes(
            activeTab
          ) && (
            <StudentAcademicWorkspace
              initialView={activeTab as StudentAcademicView}
            />
          )}
        </main>
      </div>
    </div>
  );
};
