import React, { useState, useEffect } from 'react';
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
  LiveClass,
  Payroll,
  QuizHistoryRecord,
  Role,
  Subject,
  Submission,
  SystemMessage,
  TimetableEntry,
  User,
} from '../types';
import { TeacherKnowledgeBase } from './TeacherKnowledgeBase';
import { AIStudyAssistant } from './AIStudyAssistant';
import { ExamPrepAgent } from './ExamPrepAgent';
import { PastPaperAnalyzer } from './PastPaperAnalyzer';
import { QuizGenerator } from './QuizGenerator';
import {
  LayoutDashboard,
  History,
  CalendarDays,
  Award,
  CalendarOff,
  Sparkles,
  UserCircle,
  Camera,
  ScanFace,
  BookOpen,
  Users,
  BarChart2,
  DoorOpen,
  FolderOpen,
  FileText,
  Wallet,
  Bell,
  ArrowLeft,
  Download,
  CheckCircle2,
  XCircle,
  Clock,
} from 'lucide-react';

interface RolePortalProps {
  role: Role;
  user: User;
  users: User[];
  courses: Course[];
  subjects: Subject[];
  timetable: TimetableEntry[];
  attendance: AttendanceRecord[];
  certificates: Certificate[];
  payrolls: Payroll[];
  fees: FeeRecord[];
  assignments: Assignment[];
  onAddAssignment: (a: Assignment) => void;
  submissions: Submission[];
  liveClasses: LiveClass[];
  onAddLiveClass: (lc: LiveClass) => void;
  events: InstituteEvent[];
  messages: SystemMessage[];
  leaveRequests: LeaveRequest[];
  onAddLeaveRequest: (lr: LeaveRequest) => void;
  automatedNotifications: AutomatedNotification[];
  settings: InstituteSettings;
  documents: KnowledgeDocument[];
  onDocumentsChange: (docs: KnowledgeDocument[]) => void;
  quizHistory: QuizHistoryRecord[];
  onSaveQuizResult: (record: QuizHistoryRecord) => void;
  onOpenAttendance: () => void;
  onOpenGroupScan: () => void;
  onOpenGateScanner: () => void;
  onOpenRegister: () => void;
  onOpenVault: () => void;
  onBackToPortals: () => void;
}

export const RolePortal: React.FC<RolePortalProps> = ({
  role,
  user,
  users,
  courses,
  subjects,
  timetable,
  attendance,
  certificates,
  payrolls,
  fees,
  assignments,
  onAddAssignment,
  submissions,
  liveClasses,
  onAddLiveClass,
  events,
  messages,
  leaveRequests,
  onAddLeaveRequest,
  automatedNotifications,
  settings,
  documents,
  onDocumentsChange,
  quizHistory,
  onSaveQuizResult,
  onOpenAttendance,
  onOpenGroupScan,
  onOpenGateScanner,
  onOpenRegister,
  onOpenVault,
  onBackToPortals,
}) => {
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [viewingCert, setViewingCert] = useState<Certificate | null>(null);

  // Leave form state
  const [leaveType, setLeaveType] = useState<'sick' | 'casual' | 'emergency'>('sick');
  const [leaveStart, setLeaveStart] = useState('');
  const [leaveEnd, setLeaveEnd] = useState('');
  const [leaveReason, setLeaveReason] = useState('');

  // Teacher states
  const [liveTitle, setLiveTitle] = useState('');
  const [liveLink, setLiveLink] = useState('');
  const [assignTitle, setAssignTitle] = useState('');
  const [assignDesc, setAssignDesc] = useState('');
  const [assignDue, setAssignDue] = useState('');
  const [assignCourse, setAssignCourse] = useState(user.course || courses[0]?.id || 'BSCS');
  const [selectedSubjectFilter, setSelectedSubjectFilter] = useState('');

  // Staff states
  const [staffSearch, setStaffSearch] = useState('');
  const [reportDate, setReportDate] = useState(new Date().toISOString().split('T')[0]);

  useEffect(() => {
    setActiveTab('dashboard');
  }, [role]);

  const todayStr = new Date().toISOString().split('T')[0];
  const myAttendance = attendance.filter((a) => a.userId === user.id);
  const myGateCount = myAttendance.filter((a) => a.type === 'gate').length;
  const myClassCount = myAttendance.filter((a) => a.type === 'class').length;
  const myTimetable = timetable.filter((t) => !user.course || t.courseId === user.course);
  const myCertificates = certificates.filter((c) => c.studentId === user.id);
  const myQuizHistory = quizHistory.filter((q) => q.studentId === user.id);
  const myLeaves = leaveRequests.filter((l) => l.userId === user.id);
  const myFees = fees.filter((f) => f.studentId === user.id);
  const myPayrolls = payrolls.filter((p) => p.userId === user.id);
  const studentsList = users.filter((u) => u.role === 'student' && u.status !== 'withdrawn');
  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

  const studentNav = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'attendance_history', label: 'Attendance History', icon: <History className="w-4 h-4" /> },
    { id: 'timetable', label: 'Timetable', icon: <CalendarDays className="w-4 h-4" /> },
    { id: 'results', label: 'Results', icon: <Award className="w-4 h-4" /> },
    { id: 'leaves', label: 'Leave Requests', icon: <CalendarOff className="w-4 h-4" /> },
    { id: 'ai_assistant', label: 'AI Study Assistant', icon: <Sparkles className="w-4 h-4" /> },
    { id: 'exam_prep', label: 'Exam Prep Agent', icon: <BookOpen className="w-4 h-4" /> },
    { id: 'past_papers', label: 'Past Paper Analyzer', icon: <FileText className="w-4 h-4" /> },
    { id: 'quiz_gen', label: 'Quiz Generator', icon: <BarChart2 className="w-4 h-4" /> },
    { id: 'profile', label: 'Profile', icon: <UserCircle className="w-4 h-4" /> },
  ];

  const teacherNav = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'take_attendance', label: 'Take Attendance', icon: <Camera className="w-4 h-4" /> },
    { id: 'facial_mgmt', label: 'Facial Recognition', icon: <ScanFace className="w-4 h-4" /> },
    { id: 'knowledge_base', label: 'Upload Study Materials', icon: <BookOpen className="w-4 h-4" /> },
    { id: 'student_mgmt', label: 'Student Management', icon: <Users className="w-4 h-4" /> },
    { id: 'reports', label: 'Reports', icon: <BarChart2 className="w-4 h-4" /> },
  ];

  const staffNav = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'student_records', label: 'Student Records', icon: <Users className="w-4 h-4" /> },
    { id: 'reports', label: 'Reports', icon: <BarChart2 className="w-4 h-4" /> },
    { id: 'documents', label: 'Documents', icon: <FolderOpen className="w-4 h-4" /> },
  ];

  const navItems =
    role === 'teacher' ? teacherNav : role === 'staff' ? staffNav : studentNav;

  const portalMeta =
    role === 'teacher'
      ? { title: 'Teacher Portal', badge: 'Faculty HQ', accent: 'bg-orange-500' }
      : role === 'staff'
      ? { title: 'Staff Portal', badge: 'Operations Center', accent: 'bg-emerald-500' }
      : { title: 'Student Portal', badge: 'Academic Hub', accent: 'bg-blue-600' };

  const handleSubmitLeave = () => {
    if (!leaveStart || !leaveEnd || !leaveReason.trim()) {
      alert('Please fill in start date, end date, and reason.');
      return;
    }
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
  };

  const handleCreateLiveClass = () => {
    if (!liveTitle.trim() || !liveLink.trim()) return;
    onAddLiveClass({
      id: Date.now().toString(),
      teacherId: user.id,
      title: liveTitle.trim(),
      course: user.course || 'General',
      status: 'active',
      meetLink: liveLink.trim(),
      startedAt: new Date().toISOString(),
    });
    setLiveTitle('');
    setLiveLink('');
  };

  const handleCreateAssignment = () => {
    if (!assignTitle.trim() || !assignDue) return;
    onAddAssignment({
      id: `asg-${Date.now()}`,
      teacherId: user.id,
      title: assignTitle.trim(),
      description: assignDesc.trim(),
      type: 'project',
      dueDate: assignDue,
      course: assignCourse,
      status: 'approved',
    });
    setAssignTitle('');
    setAssignDesc('');
    setAssignDue('');
  };

  const exportTeacherCSV = () => {
    const rows = [
      ['Student Name', 'Roll No', 'Course', 'Gate Check-ins', 'Class Sessions'],
      ...studentsList
        .filter((s) => !user.course || s.course === user.course)
        .map((s) => {
          const sAtt = attendance.filter((a) => a.userId === s.id);
          return [
            s.name,
            s.rollNo || 'N/A',
            s.course || 'N/A',
            sAtt.filter((a) => a.type === 'gate').length,
            sAtt.filter((a) => a.type === 'class').length,
          ];
        }),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `orasoft_teacher_report_${todayStr}.csv`;
    link.click();
  };

  const exportStaffGateCSV = () => {
    const gateRecords = attendance.filter((a) => a.type === 'gate' && a.date === reportDate);
    const rows = [
      ['Name', 'Role', 'Roll No', 'Date', 'Entry Time', 'Status'],
      ...gateRecords.map((g) => {
        const u = users.find((usr) => usr.id === g.userId);
        return [
          u?.name || 'Unknown',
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
    link.download = `orasoft_gate_report_${reportDate}.csv`;
    link.click();
  };

  return (
    <div className="w-full max-w-7xl mx-auto space-y-6 animate-in fade-in duration-300">
      {/* Top Portal Header */}
      <div className="bg-white p-6 rounded-[36px] border border-gray-100 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4 print:hidden">
        <div className="flex items-center gap-4">
          <div className={`w-14 h-14 ${portalMeta.accent} rounded-2xl flex items-center justify-center text-white font-black text-2xl shadow-lg`}>
            {user.name?.[0]?.toUpperCase() || 'O'}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-black text-blue-900 tracking-tighter">{portalMeta.title}</h1>
              <span className="px-3 py-0.5 bg-orange-50 text-orange-600 rounded-full text-[10px] font-black uppercase tracking-widest">
                {portalMeta.badge}
              </span>
            </div>
            <p className="text-xs font-bold text-gray-500 mt-0.5">
              Welcome, <span className="text-gray-900">{user.name}</span>
              {user.course ? ` • ${user.course}` : ''}
              {user.rollNo ? ` • ${user.rollNo}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={onOpenVault}
            className="px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-2xl font-black text-[10px] uppercase tracking-widest transition-all"
          >
            Classic Vault
          </button>
          <button
            onClick={onBackToPortals}
            className="px-4 py-2.5 bg-blue-50 hover:bg-blue-100 text-blue-800 rounded-2xl font-black text-[10px] uppercase tracking-widest flex items-center gap-1.5 transition-all"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Switch Hub
          </button>
        </div>
      </div>

      {/* Main Grid Layout: Sidebar + Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Role Sidebar */}
        <aside className="lg:col-span-3 space-y-4 print:hidden">
          <div className="bg-white p-4 rounded-[36px] border border-gray-100 shadow-sm space-y-1.5">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 px-5 py-3.5 rounded-2xl font-black text-xs uppercase tracking-wider transition-all text-left ${
                    active
                      ? 'bg-orange-500 text-white shadow-lg shadow-orange-100'
                      : 'text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Quick Attendance Launch Card (Preserving Existing Flows) */}
          <div className="bg-white p-6 rounded-[36px] border border-gray-100 shadow-sm space-y-3">
            <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">
              Quick Biometric Access
            </p>
            <button
              onClick={onOpenAttendance}
              className="w-full py-3.5 px-4 bg-blue-900 hover:bg-blue-800 text-white rounded-2xl font-black text-[11px] uppercase tracking-widest flex items-center justify-center gap-2 transition-all"
            >
              <Camera className="w-4 h-4" /> Attendance Check-In
            </button>
            {(role === 'teacher' || role === 'admin') && (
              <button
                onClick={onOpenGroupScan}
                className="w-full py-3.5 px-4 bg-orange-50 hover:bg-orange-100 text-orange-700 border border-orange-200 rounded-2xl font-black text-[11px] uppercase tracking-widest flex items-center justify-center gap-2 transition-all"
              >
                <ScanFace className="w-4 h-4" /> Classroom Snap Scan
              </button>
            )}
            {(role === 'staff' || role === 'admin') && (
              <button
                onClick={onOpenGateScanner}
                className="w-full py-3.5 px-4 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-2xl font-black text-[11px] uppercase tracking-widest flex items-center justify-center gap-2 transition-all"
              >
                <DoorOpen className="w-4 h-4" /> Gate Scanner
              </button>
            )}
          </div>
        </aside>

        {/* Main Panel */}
        <section className="lg:col-span-9 space-y-6">
          {/* ================= STUDENT PORTAL ================= */}
          {role === 'student' && (
            <>
              {activeTab === 'dashboard' && (
                <div className="space-y-6 animate-in fade-in">
                  {/* KPI Cards */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="bg-white p-6 rounded-[32px] border border-gray-100 shadow-sm">
                      <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest">Gate Entries</p>
                      <p className="text-3xl font-black text-blue-900 mt-1">{myGateCount}</p>
                    </div>
                    <div className="bg-white p-6 rounded-[32px] border border-gray-100 shadow-sm">
                      <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest">Classes Attended</p>
                      <p className="text-3xl font-black text-orange-500 mt-1">{myClassCount}</p>
                    </div>
                    <div className="bg-white p-6 rounded-[32px] border border-gray-100 shadow-sm">
                      <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest">Quiz Avg Score</p>
                      <p className="text-3xl font-black text-emerald-600 mt-1">
                        {myQuizHistory.length > 0
                          ? `${Math.round(
                              myQuizHistory.reduce((a, b) => a + b.percentage, 0) / myQuizHistory.length
                            )}%`
                          : '—'}
                      </p>
                    </div>
                    <div className="bg-white p-6 rounded-[32px] border border-gray-100 shadow-sm">
                      <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest">Study Materials</p>
                      <p className="text-3xl font-black text-purple-600 mt-1">{documents.length}</p>
                    </div>
                  </div>

                  {/* AI Study Suite Shortcuts */}
                  <div className="bg-white p-8 rounded-[40px] border border-gray-100 shadow-sm space-y-4">
                    <div className="flex justify-between items-center">
                      <h3 className="text-xl font-black text-blue-900">AI Learning Suite ✨</h3>
                      <span className="text-[10px] font-black uppercase text-orange-500 tracking-widest">
                        Powered by RAG & Gemini
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <button
                        onClick={() => setActiveTab('ai_assistant')}
                        className="p-6 bg-blue-50 hover:bg-blue-100/70 border border-blue-100 rounded-3xl text-left transition-all"
                      >
                        <p className="font-black text-blue-900 text-lg">🧠 AI Study Assistant</p>
                        <p className="text-xs text-gray-600 mt-1">
                          Chat, concept explanations, chapter summaries & practice from teacher notes.
                        </p>
                      </button>
                      <button
                        onClick={() => setActiveTab('exam_prep')}
                        className="p-6 bg-purple-50 hover:bg-purple-100/70 border border-purple-100 rounded-3xl text-left transition-all"
                      >
                        <p className="font-black text-purple-900 text-lg">🎯 Exam Preparation Agent</p>
                        <p className="text-xs text-gray-600 mt-1">
                          Generate revision notes, checklist, mock papers & flashcards.
                        </p>
                      </button>
                      <button
                        onClick={() => setActiveTab('past_papers')}
                        className="p-6 bg-orange-50 hover:bg-orange-100/70 border border-orange-100 rounded-3xl text-left transition-all"
                      >
                        <p className="font-black text-orange-900 text-lg">🔍 Past Paper Analyzer</p>
                        <p className="text-xs text-gray-600 mt-1">
                          Identify high, medium & low priority topics and exam patterns.
                        </p>
                      </button>
                      <button
                        onClick={() => setActiveTab('quiz_gen')}
                        className="p-6 bg-emerald-50 hover:bg-emerald-100/70 border border-emerald-100 rounded-3xl text-left transition-all"
                      >
                        <p className="font-black text-emerald-900 text-lg">📝 Quiz Generator</p>
                        <p className="text-xs text-gray-600 mt-1">
                          Take MCQ, True/False & Short Question quizzes from course files.
                        </p>
                      </button>
                    </div>
                  </div>

                  {/* Live Classes & Broadcasts */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="bg-white p-8 rounded-[40px] border border-gray-100 shadow-sm space-y-4">
                      <h3 className="text-lg font-black text-blue-900">Active Live Classes 🚀</h3>
                      {liveClasses.filter((lc) => lc.status === 'active').length > 0 ? (
                        liveClasses
                          .filter((lc) => lc.status === 'active')
                          .map((lc) => (
                            <div key={lc.id} className="p-4 bg-blue-50 rounded-2xl flex justify-between items-center">
                              <div>
                                <p className="font-black text-blue-900 text-sm">{lc.title}</p>
                                <p className="text-[10px] font-bold text-blue-500 uppercase">{lc.course}</p>
                              </div>
                              <a
                                href={lc.meetLink}
                                target="_blank"
                                rel="noreferrer"
                                className="px-4 py-2 bg-blue-600 text-white rounded-xl text-[10px] font-black uppercase"
                              >
                                Join
                              </a>
                            </div>
                          ))
                      ) : (
                        <p className="text-xs text-gray-400 italic">No active live sessions right now.</p>
                      )}
                    </div>

                    <div className="bg-white p-8 rounded-[40px] border border-gray-100 shadow-sm space-y-4">
                      <h3 className="text-lg font-black text-blue-900">Campus Events & Fee Ledger 💰</h3>
                      <div className="space-y-2">
                        {events.slice(0, 3).map((ev) => (
                          <div key={ev.id} className="p-3 bg-gray-50 rounded-2xl flex justify-between items-center">
                            <span className="font-bold text-xs text-gray-800">{ev.title}</span>
                            <span className="text-[10px] font-black text-orange-500">{ev.date}</span>
                          </div>
                        ))}
                        {myFees.slice(0, 2).map((f) => (
                          <div key={f.id} className="p-3 bg-orange-50/50 rounded-2xl flex justify-between items-center">
                            <span className="font-bold text-xs text-gray-800">
                              Fee ({f.month}): PKR {f.amount.toLocaleString()}
                            </span>
                            <span className="text-[10px] font-black uppercase text-orange-600">{f.status}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'attendance_history' && (
                <div className="bg-white p-8 rounded-[40px] border border-gray-100 shadow-sm space-y-6">
                  <div className="flex flex-wrap justify-between items-center gap-4">
                    <div>
                      <h2 className="text-2xl font-black text-blue-900">Attendance History 📸</h2>
                      <p className="text-xs text-gray-500">Your biometric gate check-ins and classroom attendance log.</p>
                    </div>
                    <button
                      onClick={onOpenAttendance}
                      className="px-6 py-3 bg-orange-500 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-lg"
                    >
                      Mark Attendance Now
                    </button>
                  </div>
                  <div className="space-y-3">
                    {myAttendance.length > 0 ? (
                      myAttendance
                        .slice()
                        .reverse()
                        .map((a) => {
                          const sub = subjects.find((s) => s.id === a.subjectId);
                          return (
                            <div
                              key={a.id}
                              className="p-5 bg-gray-50 rounded-3xl border border-gray-100 flex justify-between items-center"
                            >
                              <div>
                                <p className="font-black text-gray-900 text-sm">
                                  {a.type === 'gate' ? '🚪 Campus Gate Entry' : `📚 ${sub?.title || 'Class Session'}`}
                                </p>
                                <p className="text-[11px] font-bold text-gray-400 uppercase mt-0.5">
                                  {a.date} •{' '}
                                  {a.entryTime || a.checkInTime
                                    ? new Date((a.entryTime || a.checkInTime)!).toLocaleTimeString()
                                    : 'Recorded'}
                                </p>
                              </div>
                              <span className="px-4 py-1.5 bg-emerald-100 text-emerald-700 rounded-full text-[10px] font-black uppercase">
                                {a.status}
                              </span>
                            </div>
                          );
                        })
                    ) : (
                      <p className="text-center py-12 text-gray-400 text-xs font-bold uppercase tracking-widest">
                        No attendance records yet.
                      </p>
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'timetable' && (
                <div className="bg-white p-8 rounded-[40px] border border-gray-100 shadow-sm space-y-6">
                  <h2 className="text-2xl font-black text-blue-900">Class Timetable 🗓️</h2>
                  <div className="space-y-4">
                    {days.map((day) => {
                      const entries = myTimetable.filter((t) => t.day === day);
                      if (entries.length === 0) return null;
                      return (
                        <div key={day} className="flex flex-col sm:flex-row gap-4 items-start">
                          <div className="w-32 py-3 bg-gray-100 rounded-2xl text-center font-black text-xs uppercase text-gray-600">
                            {day}
                          </div>
                          <div className="flex-1 flex flex-wrap gap-3">
                            {entries.map((e) => {
                              const sub = subjects.find((s) => s.id === e.subjectId);
                              return (
                                <div
                                  key={e.id}
                                  className="px-6 py-4 bg-blue-50 border border-blue-100 rounded-3xl"
                                >
                                  <p className="font-black text-blue-900 text-sm">{sub?.title || 'Subject'}</p>
                                  <p className="text-[10px] font-bold text-blue-500 uppercase">
                                    {e.startTime} - {e.endTime}
                                  </p>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                    {myTimetable.length === 0 && (
                      <p className="text-center py-12 text-gray-400 text-xs font-bold uppercase">
                        No timetable entries for your course yet.
                      </p>
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'results' && (
                <div className="space-y-6">
                  {/* Certificate Viewer Modal */}
                  {viewingCert && (
                    <div className="fixed inset-0 z-[150] bg-black/80 backdrop-blur-xl flex items-center justify-center p-4">
                      <div className="bg-white w-full max-w-3xl rounded-[40px] p-12 text-center relative border-8 border-orange-50">
                        <div className="absolute top-6 right-6 flex gap-3 print:hidden">
                          <button
                            onClick={() => window.print()}
                            className="px-5 py-2 bg-blue-600 text-white rounded-xl text-xs font-black uppercase"
                          >
                            Print PDF
                          </button>
                          <button
                            onClick={() => setViewingCert(null)}
                            className="px-4 py-2 bg-gray-100 rounded-xl text-xs font-black"
                          >
                            Close
                          </button>
                        </div>
                        <h4 className="text-xl font-serif italic text-orange-600 mb-2">Orasoft Training Institute</h4>
                        <h1 className="text-4xl font-black text-blue-900 mb-6 uppercase">Certificate of Achievement</h1>
                        <p className="text-gray-500 mb-4">This certifies that</p>
                        <h2 className="text-5xl font-black text-orange-500 mb-6 font-serif italic">{user.name}</h2>
                        <p className="text-lg font-black text-blue-900 uppercase mb-4">{viewingCert.title}</p>
                        <p className="text-xs text-gray-400 uppercase">
                          Issued {new Date(viewingCert.issueDate).toLocaleDateString()} • ID: {viewingCert.id}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Quiz Scores */}
                  <div className="bg-white p-8 rounded-[40px] border border-gray-100 shadow-sm space-y-4">
                    <h2 className="text-2xl font-black text-blue-900">AI Quiz & Assessment Results 🏆</h2>
                    {myQuizHistory.length > 0 ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {myQuizHistory.map((q) => (
                          <div
                            key={q.id}
                            className="p-5 bg-gray-50 border border-gray-200 rounded-3xl flex justify-between items-center"
                          >
                            <div>
                              <p className="font-black text-gray-900 text-sm">{q.quizTitle}</p>
                              <p className="text-[10px] font-bold text-gray-400 uppercase mt-1">
                                {q.subjectTitle} • {q.difficulty} • {new Date(q.completedAt).toLocaleDateString()}
                              </p>
                            </div>
                            <span
                              className={`px-4 py-2 rounded-2xl text-xs font-black ${
                                q.percentage >= 70
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : 'bg-orange-100 text-orange-700'
                              }`}
                            >
                              {q.earnedPoints}/{q.totalPoints} ({q.percentage}%)
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-gray-400 italic">
                        No quiz scores recorded yet. Try the Quiz Generator to test your skills!
                      </p>
                    )}
                  </div>

                  {/* Certificates */}
                  <div className="bg-white p-8 rounded-[40px] border border-gray-100 shadow-sm space-y-4">
                    <h3 className="text-xl font-black text-emerald-900">Official Certificates 🎓</h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {myCertificates.map((c) => (
                        <div
                          key={c.id}
                          onClick={() => setViewingCert(c)}
                          className="p-6 bg-emerald-50/50 border border-emerald-200 rounded-3xl cursor-pointer hover:shadow-md transition-all"
                        >
                          <p className="font-black text-blue-900">{c.title}</p>
                          <p className="text-[10px] text-gray-500 font-bold uppercase mt-1">
                            {new Date(c.issueDate).toLocaleDateString()}
                          </p>
                        </div>
                      ))}
                      {myCertificates.length === 0 && (
                        <p className="col-span-full text-xs text-gray-400 italic">No certificates issued yet.</p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'leaves' && (
                <div className="space-y-6">
                  <div className="bg-white p-8 rounded-[40px] border border-gray-100 shadow-sm space-y-6">
                    <h2 className="text-2xl font-black text-blue-900">Apply for Leave 🍃</h2>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-[10px] font-black uppercase text-gray-400 mb-1">Leave Type</label>
                        <select
                          value={leaveType}
                          onChange={(e) => setLeaveType(e.target.value as any)}
                          className="w-full p-4 bg-gray-50 border rounded-2xl text-sm font-bold"
                        >
                          <option value="sick">Sick Leave</option>
                          <option value="casual">Casual Leave</option>
                          <option value="emergency">Emergency Leave</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-black uppercase text-gray-400 mb-1">Start Date</label>
                        <input
                          type="date"
                          value={leaveStart}
                          onChange={(e) => setLeaveStart(e.target.value)}
                          className="w-full p-4 bg-gray-50 border rounded-2xl text-sm font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-black uppercase text-gray-400 mb-1">End Date</label>
                        <input
                          type="date"
                          value={leaveEnd}
                          onChange={(e) => setLeaveEnd(e.target.value)}
                          className="w-full p-4 bg-gray-50 border rounded-2xl text-sm font-bold"
                        />
                      </div>
                    </div>
                    <textarea
                      placeholder="Explain your reason for leave..."
                      value={leaveReason}
                      onChange={(e) => setLeaveReason(e.target.value)}
                      className="w-full h-28 p-4 bg-gray-50 border rounded-2xl text-sm font-medium outline-none"
                    />
                    <button
                      onClick={handleSubmitLeave}
                      className="px-8 py-4 bg-orange-500 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-lg"
                    >
                      Submit Leave Request
                    </button>
                  </div>

                  <div className="bg-white p-8 rounded-[40px] border border-gray-100 shadow-sm space-y-4">
                    <h3 className="text-xl font-black text-blue-900">My Leave History</h3>
                    {myLeaves.map((l) => (
                      <div key={l.id} className="p-5 bg-gray-50 rounded-3xl flex justify-between items-center">
                        <div>
                          <p className="font-black text-gray-900 text-sm uppercase">
                            {l.type} Leave ({l.startDate} to {l.endDate})
                          </p>
                          <p className="text-xs text-gray-600 mt-1">{l.reason}</p>
                        </div>
                        <span
                          className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase ${
                            l.status === 'approved'
                              ? 'bg-emerald-100 text-emerald-700'
                              : l.status === 'rejected'
                              ? 'bg-red-100 text-red-700'
                              : 'bg-orange-100 text-orange-700'
                          }`}
                        >
                          {l.status}
                        </span>
                      </div>
                    ))}
                    {myLeaves.length === 0 && (
                      <p className="text-xs text-gray-400 italic">No leave applications submitted.</p>
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'ai_assistant' && (
                <AIStudyAssistant
                  user={user}
                  courses={courses}
                  subjects={subjects}
                  documents={documents}
                />
              )}

              {activeTab === 'exam_prep' && (
                <ExamPrepAgent user={user} courses={courses} subjects={subjects} />
              )}

              {activeTab === 'past_papers' && (
                <PastPaperAnalyzer courses={courses} subjects={subjects} documents={documents} />
              )}

              {activeTab === 'quiz_gen' && (
                <QuizGenerator
                  user={user}
                  courses={courses}
                  subjects={subjects}
                  documents={documents}
                  onSaveQuizResult={onSaveQuizResult}
                />
              )}

              {activeTab === 'profile' && (
                <div className="bg-white p-8 rounded-[40px] border border-gray-100 shadow-sm space-y-6">
                  <div className="flex flex-col sm:flex-row items-center gap-6">
                    <img
                      src={user.pic || `https://ui-avatars.com/api/?name=${user.name}`}
                      alt={user.name}
                      className="w-28 h-28 rounded-3xl object-cover border-4 border-orange-500 shadow-lg"
                    />
                    <div className="text-center sm:text-left">
                      <h2 className="text-3xl font-black text-blue-900">{user.name}</h2>
                      <p className="text-xs font-black uppercase text-orange-500 tracking-widest mt-1">
                        {user.rollNo || 'No Roll No'} • {user.course || 'No Course'} • {user.semester || '1st'}
                      </p>
                      <p className="text-xs text-gray-500 mt-1">{user.email}</p>
                    </div>
                    <button
                      onClick={onOpenRegister}
                      className="sm:ml-auto px-6 py-3 bg-orange-500 text-white rounded-2xl font-black text-xs uppercase tracking-widest"
                    >
                      Update Profile / Photo
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-gray-100">
                    <div className="p-4 bg-gray-50 rounded-2xl">
                      <p className="text-[10px] font-black uppercase text-gray-400">Shift & Contact</p>
                      <p className="font-bold text-gray-900 text-sm mt-1">
                        {user.shift || 'Morning'} • {user.phone || 'N/A'}
                      </p>
                    </div>
                    <div className="p-4 bg-gray-50 rounded-2xl">
                      <p className="text-[10px] font-black uppercase text-gray-400">Biometric Status</p>
                      <p className="font-bold text-emerald-700 text-sm mt-1">
                        {user.faceDescriptor ? '✅ Local 128-D Descriptor Active' : '⚠️ Re-upload photo to enroll face'}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {/* ================= TEACHER PORTAL ================= */}
          {role === 'teacher' && (
            <>
              {activeTab === 'dashboard' && (
                <div className="space-y-6 animate-in fade-in">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="bg-white p-6 rounded-[32px] border border-gray-100 shadow-sm">
                      <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest">Active Students</p>
                      <p className="text-3xl font-black text-blue-900 mt-1">{studentsList.length}</p>
                    </div>
                    <div className="bg-white p-6 rounded-[32px] border border-gray-100 shadow-sm">
                      <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest">Knowledge Base</p>
                      <p className="text-3xl font-black text-orange-500 mt-1">{documents.length} Docs</p>
                    </div>
                    <div className="bg-white p-6 rounded-[32px] border border-gray-100 shadow-sm">
                      <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest">On Campus Today</p>
                      <p className="text-3xl font-black text-emerald-600 mt-1">
                        {attendance.filter((a) => a.type === 'gate' && a.date === todayStr).length}
                      </p>
                    </div>
                    <div className="bg-white p-6 rounded-[32px] border border-gray-100 shadow-sm">
                      <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest">Assignments</p>
                      <p className="text-3xl font-black text-purple-600 mt-1">{assignments.length}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <button
                      onClick={() => setActiveTab('knowledge_base')}
                      className="p-8 bg-white rounded-[40px] border-2 border-orange-100 hover:border-orange-500 text-left shadow-sm transition-all"
                    >
                      <p className="text-2xl font-black text-blue-900">📚 Upload Study Materials</p>
                      <p className="text-xs text-gray-500 mt-2">
                        Upload PDFs, DOCX, notes, assignments & past papers into the RAG Knowledge Base.
                      </p>
                    </button>
                    <button
                      onClick={onOpenGroupScan}
                      className="p-8 bg-white rounded-[40px] border-2 border-blue-100 hover:border-blue-500 text-left shadow-sm transition-all"
                    >
                      <p className="text-2xl font-black text-blue-900">📸 Classroom Snap Scan</p>
                      <p className="text-xs text-gray-500 mt-2">
                        Launch the Hybrid AI multi-face classroom attendance scanner.
                      </p>
                    </button>
                  </div>

                  {/* Broadcasts & Payroll */}
                  <div className="bg-white p-8 rounded-[40px] border border-gray-100 shadow-sm space-y-4">
                    <h3 className="text-lg font-black text-blue-900">Campus Broadcasts & Salary Ledger</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {messages.slice(-3).map((m) => (
                        <div key={m.id} className="p-4 bg-blue-50/50 rounded-2xl text-xs font-bold text-gray-700">
                          📢 {m.content}
                        </div>
                      ))}
                      {myPayrolls.slice(-2).map((p) => (
                        <div key={p.id} className="p-4 bg-emerald-50 rounded-2xl flex justify-between items-center text-xs font-bold">
                          <span>Salary ({p.month}): PKR {p.amount.toLocaleString()}</span>
                          <span className="uppercase text-emerald-700">{p.status}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'take_attendance' && (
                <div className="bg-white p-8 rounded-[40px] border border-gray-100 shadow-sm space-y-6">
                  <h2 className="text-2xl font-black text-blue-900">Take Attendance 📸</h2>
                  <p className="text-sm text-gray-500">
                    Use your existing biometric single check-in or multi-face classroom snapshot scanner.
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <button
                      onClick={onOpenGroupScan}
                      className="p-10 bg-blue-50 hover:bg-blue-100 border-2 border-blue-200 rounded-[40px] text-center space-y-3 transition-all"
                    >
                      <span className="text-5xl block">📸</span>
                      <p className="text-xl font-black text-blue-900">Classroom Snap Scan</p>
                      <p className="text-xs text-blue-600 font-bold uppercase tracking-widest">
                        Fast / Pro / Turbo Multi-Face AI
                      </p>
                    </button>
                    <button
                      onClick={onOpenAttendance}
                      className="p-10 bg-orange-50 hover:bg-orange-100 border-2 border-orange-200 rounded-[40px] text-center space-y-3 transition-all"
                    >
                      <span className="text-5xl block">🪪</span>
                      <p className="text-xl font-black text-orange-900">Individual Biometric Check-In</p>
                      <p className="text-xs text-orange-600 font-bold uppercase tracking-widest">
                        Liveness + GPS Verification
                      </p>
                    </button>
                  </div>
                </div>
              )}

              {activeTab === 'facial_mgmt' && (
                <div className="bg-white p-8 rounded-[40px] border border-gray-100 shadow-sm space-y-6">
                  <div className="flex flex-wrap justify-between items-center gap-4">
                    <div>
                      <h2 className="text-2xl font-black text-blue-900">Facial Recognition Management 🪪</h2>
                      <p className="text-xs text-gray-500">
                        Review student 128-D local descriptors and Cloud Face++ gallery token status.
                      </p>
                    </div>
                    <button
                      onClick={onOpenGroupScan}
                      className="px-6 py-3 bg-blue-600 text-white rounded-2xl font-black text-xs uppercase tracking-widest"
                    >
                      Open Snap Scanner
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {studentsList.map((s) => (
                      <div key={s.id} className="p-5 bg-gray-50 border border-gray-200 rounded-3xl flex items-center gap-4">
                        <img
                          src={s.pic || `https://ui-avatars.com/api/?name=${s.name}`}
                          alt={s.name}
                          className="w-14 h-14 rounded-2xl object-cover border-2 border-white shadow-sm"
                        />
                        <div className="flex-1">
                          <p className="font-black text-gray-900">{s.name}</p>
                          <p className="text-[10px] font-bold text-gray-400 uppercase">
                            {s.rollNo || 'No ID'} • {s.course || 'N/A'}
                          </p>
                          <div className="flex flex-wrap gap-1.5 mt-2">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                                s.faceDescriptor ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-600'
                              }`}
                            >
                              {s.faceDescriptor ? 'Local 128-D Ready' : 'No Local Face'}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                                s.faceToken ? 'bg-blue-100 text-blue-700' : 'bg-gray-200 text-gray-600'
                              }`}
                            >
                              {s.faceToken ? 'Cloud Token Ready' : 'No Cloud Token'}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                    {studentsList.length === 0 && (
                      <p className="col-span-full text-center py-10 text-gray-400 text-xs font-bold uppercase">
                        No active students enrolled yet.
                      </p>
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'knowledge_base' && (
                <TeacherKnowledgeBase
                  user={user}
                  courses={courses}
                  subjects={subjects}
                  documents={documents}
                  onDocumentsChange={onDocumentsChange}
                />
              )}

              {activeTab === 'student_mgmt' && (
                <div className="space-y-6">
                  {/* Live Class & Assignment Creators */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="bg-white p-8 rounded-[40px] border border-gray-100 shadow-sm space-y-4">
                      <h3 className="text-lg font-black text-blue-900">Schedule Live Class 🚀</h3>
                      <input
                        type="text"
                        placeholder="Session Title"
                        value={liveTitle}
                        onChange={(e) => setLiveTitle(e.target.value)}
                        className="w-full p-3.5 bg-gray-50 border rounded-2xl text-sm font-bold"
                      />
                      <input
                        type="text"
                        placeholder="https://meet.google.com/..."
                        value={liveLink}
                        onChange={(e) => setLiveLink(e.target.value)}
                        className="w-full p-3.5 bg-gray-50 border rounded-2xl text-sm font-bold"
                      />
                      <button
                        onClick={handleCreateLiveClass}
                        className="w-full py-3.5 bg-blue-600 text-white rounded-2xl font-black text-xs uppercase tracking-widest"
                      >
                        Publish Live Session
                      </button>
                    </div>

                    <div className="bg-white p-8 rounded-[40px] border border-gray-100 shadow-sm space-y-4">
                      <h3 className="text-lg font-black text-blue-900">Post Student Assignment 📝</h3>
                      <input
                        type="text"
                        placeholder="Assignment Title"
                        value={assignTitle}
                        onChange={(e) => setAssignTitle(e.target.value)}
                        className="w-full p-3 bg-gray-50 border rounded-2xl text-sm font-bold"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={assignCourse}
                          onChange={(e) => setAssignCourse(e.target.value)}
                          className="p-3 bg-gray-50 border rounded-2xl text-xs font-bold"
                        >
                          {courses.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.code}
                            </option>
                          ))}
                        </select>
                        <input
                          type="date"
                          value={assignDue}
                          onChange={(e) => setAssignDue(e.target.value)}
                          className="p-3 bg-gray-50 border rounded-2xl text-xs font-bold"
                        />
                      </div>
                      <input
                        type="text"
                        placeholder="Brief instructions..."
                        value={assignDesc}
                        onChange={(e) => setAssignDesc(e.target.value)}
                        className="w-full p-3 bg-gray-50 border rounded-2xl text-sm"
                      />
                      <button
                        onClick={handleCreateAssignment}
                        className="w-full py-3.5 bg-orange-500 text-white rounded-2xl font-black text-xs uppercase tracking-widest"
                      >
                        Assign to Course
                      </button>
                    </div>
                  </div>

                  {/* Student Roster */}
                  <div className="bg-white p-8 rounded-[40px] border border-gray-100 shadow-sm space-y-4">
                    <div className="flex justify-between items-center">
                      <h3 className="text-xl font-black text-blue-900">Enrolled Students ({studentsList.length})</h3>
                      <select
                        value={selectedSubjectFilter}
                        onChange={(e) => setSelectedSubjectFilter(e.target.value)}
                        className="p-2.5 bg-gray-50 border rounded-xl text-xs font-bold"
                      >
                        <option value="">All Courses</option>
                        {courses.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.title}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {studentsList
                        .filter((s) => !selectedSubjectFilter || s.course === selectedSubjectFilter)
                        .map((s) => {
                          const onCampus = attendance.some(
                            (a) => a.userId === s.id && a.type === 'gate' && a.date === todayStr
                          );
                          return (
                            <div key={s.id} className="p-4 bg-gray-50 rounded-2xl flex items-center justify-between">
                              <div className="flex items-center gap-3">
                                <img
                                  src={s.pic || `https://ui-avatars.com/api/?name=${s.name}`}
                                  alt={s.name}
                                  className="w-10 h-10 rounded-xl object-cover"
                                />
                                <div>
                                  <p className="font-black text-sm text-gray-900">{s.name}</p>
                                  <p className="text-[10px] text-gray-400 font-bold uppercase">
                                    {s.rollNo || 'No ID'} • {s.course} • {s.semester}
                                  </p>
                                </div>
                              </div>
                              <span
                                className={`px-3 py-1 rounded-full text-[9px] font-black uppercase ${
                                  onCampus ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-200 text-gray-500'
                                }`}
                              >
                                {onCampus ? 'On Campus' : 'Off Campus'}
                              </span>
                            </div>
                          );
                        })}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'reports' && (
                <div className="bg-white p-8 rounded-[40px] border border-gray-100 shadow-sm space-y-6">
                  <div className="flex justify-between items-center">
                    <h2 className="text-2xl font-black text-blue-900">Class Attendance & Material Reports 📊</h2>
                    <button
                      onClick={exportTeacherCSV}
                      className="px-5 py-3 bg-emerald-600 text-white rounded-2xl font-black text-xs uppercase tracking-widest flex items-center gap-2"
                    >
                      <Download className="w-4 h-4" /> Export CSV
                    </button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead className="bg-gray-50 text-[10px] font-black uppercase text-gray-400 border-b">
                        <tr>
                          <th className="p-4">Student</th>
                          <th className="p-4">Course</th>
                          <th className="p-4">Gate Entries</th>
                          <th className="p-4">Class Sessions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y text-sm">
                        {studentsList.map((s) => {
                          const sAtt = attendance.filter((a) => a.userId === s.id);
                          return (
                            <tr key={s.id}>
                              <td className="p-4 font-bold text-gray-900">{s.name}</td>
                              <td className="p-4 text-xs font-bold text-gray-500">{s.course || 'N/A'}</td>
                              <td className="p-4 font-black text-blue-900">
                                {sAtt.filter((a) => a.type === 'gate').length}
                              </td>
                              <td className="p-4 font-black text-orange-600">
                                {sAtt.filter((a) => a.type === 'class').length}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}

          {/* ================= STAFF PORTAL ================= */}
          {role === 'staff' && (
            <>
              {activeTab === 'dashboard' && (
                <div className="space-y-6 animate-in fade-in">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="bg-white p-6 rounded-[32px] border border-gray-100 shadow-sm">
                      <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest">Gate Arrivals Today</p>
                      <p className="text-3xl font-black text-emerald-600 mt-1">
                        {attendance.filter((a) => a.type === 'gate' && a.date === todayStr).length}
                      </p>
                    </div>
                    <div className="bg-white p-6 rounded-[32px] border border-gray-100 shadow-sm">
                      <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest">Total Students</p>
                      <p className="text-3xl font-black text-blue-900 mt-1">{studentsList.length}</p>
                    </div>
                    <div className="bg-white p-6 rounded-[32px] border border-gray-100 shadow-sm">
                      <p className="text-[10px] font-black uppercase text-gray-400 tracking-widest">Pending Leaves</p>
                      <p className="text-3xl font-black text-orange-500 mt-1">
                        {leaveRequests.filter((l) => l.status === 'pending').length}
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={onOpenGateScanner}
                    className="w-full p-10 bg-emerald-50 hover:bg-emerald-100 border-2 border-emerald-200 rounded-[40px] flex items-center justify-center gap-6 transition-all"
                  >
                    <span className="text-6xl">🚪</span>
                    <div className="text-left">
                      <p className="text-2xl font-black text-emerald-900">Launch Gate Entrance Scanner</p>
                      <p className="text-xs font-black uppercase text-emerald-600 tracking-widest mt-1">
                        Biometric Liveness & Parent SMS Verification
                      </p>
                    </div>
                  </button>

                  <div className="bg-white p-8 rounded-[40px] border border-gray-100 shadow-sm space-y-4">
                    <h3 className="text-lg font-black text-blue-900 flex items-center gap-2">
                      <Bell className="w-5 h-5 text-orange-500" /> Recent Automated Notifications
                    </h3>
                    {automatedNotifications.slice(-4).reverse().map((n) => (
                      <div key={n.id} className="p-4 bg-gray-50 rounded-2xl flex justify-between items-center text-xs">
                        <span className="font-bold text-gray-700">{n.message}</span>
                        <span className="text-[10px] font-black uppercase text-emerald-600">{n.status}</span>
                      </div>
                    ))}
                    {automatedNotifications.length === 0 && (
                      <p className="text-xs text-gray-400 italic">No automated notifications triggered yet.</p>
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'student_records' && (
                <div className="bg-white p-8 rounded-[40px] border border-gray-100 shadow-sm space-y-6">
                  <div className="flex flex-wrap justify-between items-center gap-4">
                    <h2 className="text-2xl font-black text-blue-900">Student Records 📋</h2>
                    <input
                      type="text"
                      placeholder="Search by name or roll no..."
                      value={staffSearch}
                      onChange={(e) => setStaffSearch(e.target.value)}
                      className="px-4 py-2.5 bg-gray-50 border rounded-xl text-xs font-bold outline-none"
                    />
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead className="bg-gray-50 text-[10px] font-black uppercase text-gray-400 border-b">
                        <tr>
                          <th className="p-4">Student</th>
                          <th className="p-4">Roll No</th>
                          <th className="p-4">Course</th>
                          <th className="p-4">Parent Contact</th>
                          <th className="p-4">Today Gate</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y text-sm">
                        {studentsList
                          .filter(
                            (s) =>
                              s.name.toLowerCase().includes(staffSearch.toLowerCase()) ||
                              (s.rollNo || '').toLowerCase().includes(staffSearch.toLowerCase())
                          )
                          .map((s) => {
                            const arrived = attendance.some(
                              (a) => a.userId === s.id && a.type === 'gate' && a.date === todayStr
                            );
                            return (
                              <tr key={s.id}>
                                <td className="p-4 font-bold text-gray-900">{s.name}</td>
                                <td className="p-4 text-xs font-bold text-gray-500">{s.rollNo || 'N/A'}</td>
                                <td className="p-4 text-xs font-bold text-blue-900">{s.course || 'N/A'}</td>
                                <td className="p-4 text-xs text-gray-600">{s.parentPhone || s.phone || 'N/A'}</td>
                                <td className="p-4">
                                  <span
                                    className={`px-3 py-1 rounded-full text-[9px] font-black uppercase ${
                                      arrived ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-500'
                                    }`}
                                  >
                                    {arrived ? 'Arrived' : 'Not Scanned'}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {activeTab === 'reports' && (
                <div className="bg-white p-8 rounded-[40px] border border-gray-100 shadow-sm space-y-6">
                  <div className="flex flex-wrap justify-between items-center gap-4">
                    <h2 className="text-2xl font-black text-blue-900">Gate Attendance Reports 📊</h2>
                    <div className="flex gap-3">
                      <input
                        type="date"
                        value={reportDate}
                        onChange={(e) => setReportDate(e.target.value)}
                        className="p-2.5 bg-gray-50 border rounded-xl text-xs font-bold"
                      />
                      <button
                        onClick={exportStaffGateCSV}
                        className="px-5 py-2.5 bg-emerald-600 text-white rounded-xl text-xs font-black uppercase flex items-center gap-2"
                      >
                        <Download className="w-4 h-4" /> Export CSV
                      </button>
                    </div>
                  </div>
                  <div className="space-y-3">
                    {attendance
                      .filter((a) => a.type === 'gate' && a.date === reportDate)
                      .map((a) => {
                        const u = users.find((usr) => usr.id === a.userId);
                        return (
                          <div key={a.id} className="p-4 bg-gray-50 rounded-2xl flex justify-between items-center">
                            <div>
                              <p className="font-black text-sm text-gray-900">{u?.name || 'Unknown'}</p>
                              <p className="text-[10px] font-bold text-gray-400 uppercase">
                                {u?.role} • {a.entryTime ? new Date(a.entryTime).toLocaleTimeString() : 'N/A'}
                              </p>
                            </div>
                            <span className="px-3 py-1 bg-emerald-100 text-emerald-700 rounded-full text-[10px] font-black uppercase">
                              {a.status}
                            </span>
                          </div>
                        );
                      })}
                    {attendance.filter((a) => a.type === 'gate' && a.date === reportDate).length === 0 && (
                      <p className="text-center py-10 text-gray-400 text-xs font-bold uppercase">
                        No gate entries on {reportDate}.
                      </p>
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'documents' && (
                <div className="space-y-6">
                  <div className="bg-white p-8 rounded-[40px] border border-gray-100 shadow-sm space-y-4">
                    <h2 className="text-2xl font-black text-blue-900">Campus Documents & Ledgers 📁</h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="p-6 bg-gray-50 rounded-3xl space-y-3">
                        <h4 className="font-black text-sm uppercase text-blue-900">Issued Certificates ({certificates.length})</h4>
                        {certificates.slice(0, 5).map((c) => {
                          const st = users.find((u) => u.id === c.studentId);
                          return (
                            <div key={c.id} className="p-3 bg-white rounded-2xl border text-xs">
                              <p className="font-black text-gray-900">{c.title}</p>
                              <p className="text-gray-400 font-bold">
                                {st?.name || 'Student'} • {new Date(c.issueDate).toLocaleDateString()}
                              </p>
                            </div>
                          );
                        })}
                        {certificates.length === 0 && <p className="text-xs text-gray-400 italic">No certificates issued.</p>}
                      </div>

                      <div className="p-6 bg-gray-50 rounded-3xl space-y-3">
                        <h4 className="font-black text-sm uppercase text-emerald-900">My Payroll & Leave Docs</h4>
                        {myPayrolls.map((p) => (
                          <div key={p.id} className="p-3 bg-white rounded-2xl border flex justify-between text-xs">
                            <span className="font-bold">Salary {p.month}: PKR {p.amount.toLocaleString()}</span>
                            <span className="font-black uppercase text-emerald-600">{p.status}</span>
                          </div>
                        ))}
                        {leaveRequests.slice(0, 5).map((l) => {
                          const st = users.find((u) => u.id === l.userId);
                          return (
                            <div key={l.id} className="p-3 bg-white rounded-2xl border flex justify-between text-xs">
                              <span>
                                {st?.name || 'User'} — {l.type} ({l.startDate})
                              </span>
                              <span className="font-black uppercase text-orange-600">{l.status}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
};
