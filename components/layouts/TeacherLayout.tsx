import React, { useState, useMemo } from 'react';
import {
  Assignment,
  AttendanceRecord,
  Course,
  Institution,
  KnowledgeDocument,
  Lecture,
  LiveClass,
  Payroll,
  Subject,
  Submission,
  SystemMessage,
  TimetableEntry,
  User,
} from '../../types';
import { TeacherKnowledgeBase } from '../TeacherKnowledgeBase';
import {
  LayoutDashboard,
  Camera,
  ScanFace,
  Users,
  Video,
  ClipboardList,
  FolderOpen,
  BookOpen,
  BarChart2,
  UserCircle,
  LogOut,
  Download,
  ExternalLink,
  Plus,
  CheckCircle2,
  Menu,
  X,
  Command,
  CalendarDays,
  MessageSquare,
  CheckSquare,
  Table,
  GraduationCap,
  Printer,
} from 'lucide-react';

import { QrCode, Check } from 'lucide-react';
import { InstituteEvent, VerificationMethod } from '../../types';
import { EduOSLogo } from '../EduOSLogo';
import { EduOSReportHeader, EduOSReportFooter } from '../EduOSReportHeader';
import { EduOSWorkspaceProps } from '../workspace/eduosTypes';
import { AcademicCommandCenter } from '../workspace/AcademicCommandCenter';
import { GoogleClassroomHub } from '../workspace/GoogleClassroomHub';
import { UniversityChatHub } from '../workspace/UniversityChatHub';
import { TasksAndAssignmentsHub } from '../workspace/TasksAndAssignmentsHub';
import { OnlineMeetHub } from '../workspace/OnlineMeetHub';
import { AcademicCalendarHub } from '../workspace/AcademicCalendarHub';
import { GoogleSheetsHub } from '../workspace/GoogleSheetsHub';
import { TeacherMarksWorkspace } from '../workspace/TeacherMarksWorkspace';

export type TeacherNavTab =
  | 'dashboard'
  | 'academic_command'
  | 'take_attendance'
  | 'facial_sessions'
  | 'students'
  | 'classes'
  | 'classroom_hub'
  | 'online_meet'
  | 'assignments'
  | 'exam_marks'
  | 'tasks_hub'
  | 'university_chat'
  | 'academic_calendar'
  | 'google_sheets'
  | 'study_materials'
  | 'knowledge_base'
  | 'reports'
  | 'profile';

interface TeacherLayoutProps {
  user: User;
  users: User[];
  courses: Course[];
  subjects: Subject[];
  timetable: TimetableEntry[];
  attendance: AttendanceRecord[];
  onMarkStudentAttendance?: (records: AttendanceRecord[]) => void;
  assignments: Assignment[];
  onAddAssignment: (a: Assignment) => void;
  submissions: Submission[];
  liveClasses: LiveClass[];
  onAddLiveClass: (lc: LiveClass) => void;
  onUpdateLiveClass: (lc: LiveClass) => void;
  lectures: Lecture[];
  onAddLecture: (l: Lecture) => void;
  payrolls: Payroll[];
  messages: SystemMessage[];
  documents: KnowledgeDocument[];
  institution?: Institution;
  onDocumentsChange: (docs: KnowledgeDocument[]) => void;
  onOpenAttendance: () => void;
  onOpenGroupScan: () => void;
  onOpenRegister: () => void;
  onLogout: () => void;
  events?: InstituteEvent[];
  eduos?: EduOSWorkspaceProps;
}

const TEACHER_NAV: { id: TeacherNavTab; label: string; icon: React.ReactNode }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4 shrink-0" /> },
  { id: 'academic_command', label: 'Command Center', icon: <Command className="w-4 h-4 shrink-0" /> },
  { id: 'take_attendance', label: 'Take Attendance', icon: <Camera className="w-4 h-4 shrink-0" /> },
  { id: 'facial_sessions', label: 'Facial Recognition Sessions', icon: <ScanFace className="w-4 h-4 shrink-0" /> },
  { id: 'students', label: 'Students', icon: <Users className="w-4 h-4 shrink-0" /> },
  { id: 'classes', label: 'Classes', icon: <Video className="w-4 h-4 shrink-0" /> },
  { id: 'classroom_hub', label: 'Classroom Hub', icon: <GraduationCap className="w-4 h-4 shrink-0" /> },
  { id: 'online_meet', label: 'Google Meet', icon: <Video className="w-4 h-4 shrink-0" /> },
  { id: 'assignments', label: 'Assignments', icon: <ClipboardList className="w-4 h-4 shrink-0" /> },
  { id: 'exam_marks', label: 'Exam Marks Entry', icon: <CheckSquare className="w-4 h-4 shrink-0" /> },
  { id: 'tasks_hub', label: 'Google Tasks', icon: <CheckSquare className="w-4 h-4 shrink-0" /> },
  { id: 'university_chat', label: 'University Chat', icon: <MessageSquare className="w-4 h-4 shrink-0" /> },
  { id: 'academic_calendar', label: 'Calendar', icon: <CalendarDays className="w-4 h-4 shrink-0" /> },
  { id: 'google_sheets', label: 'Sheets Export', icon: <Table className="w-4 h-4 shrink-0" /> },
  { id: 'study_materials', label: 'Study Materials', icon: <FolderOpen className="w-4 h-4 shrink-0" /> },
  { id: 'knowledge_base', label: 'Knowledge Base', icon: <BookOpen className="w-4 h-4 shrink-0" /> },
  { id: 'reports', label: 'Reports', icon: <BarChart2 className="w-4 h-4 shrink-0" /> },
  { id: 'profile', label: 'Profile', icon: <UserCircle className="w-4 h-4 shrink-0" /> },
];

export const TeacherLayout: React.FC<TeacherLayoutProps> = ({
  user,
  users,
  courses,
  subjects,
  timetable,
  attendance,
  onMarkStudentAttendance,
  assignments,
  onAddAssignment,
  submissions,
  liveClasses,
  onAddLiveClass,
  onUpdateLiveClass,
  lectures,
  onAddLecture,
  payrolls,
  messages,
  documents,
  institution,
  onDocumentsChange,
  onOpenAttendance,
  onOpenGroupScan,
  onOpenRegister,
  onLogout,
  events = [],
  eduos,
}) => {
  const [activeTab, setActiveTab] = useState<TeacherNavTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [studentSearch, setStudentSearch] = useState('');
  const [courseFilter, setCourseFilter] = useState<string>(user.course || 'ALL');
  const [materialFilter, setMaterialFilter] = useState<string>('ALL');

  const [liveTitle, setLiveTitle] = useState('');
  const [liveLink, setLiveLink] = useState('');
  const [liveCourse, setLiveCourse] = useState(user.course || courses[0]?.id || 'BSCS');
  const [lecTitle, setLecTitle] = useState('');
  const [lecUrl, setLecUrl] = useState('');
  const [lecCourse, setLecCourse] = useState(user.course || courses[0]?.id || 'BSCS');

  const [assignTitle, setAssignTitle] = useState('');
  const [assignDesc, setAssignDesc] = useState('');
  const [assignDue, setAssignDue] = useState('');
  const [assignCourse, setAssignCourse] = useState(user.course || courses[0]?.id || 'BSCS');
  const [assignType, setAssignType] = useState<'project' | 'quiz'>('project');

  const [lectureSubjectId, setLectureSubjectId] = useState<string>(subjects[0]?.id || '');
  const [lectureRoom, setLectureRoom] = useState<string>('Room CS-204');
  const [lectureSlot, setLectureSlot] = useState<string>('09:00 - 10:30');
  const [qrToken, setQrToken] = useState<string | null>(null);
  const [rosterNotice, setRosterNotice] = useState<string | null>(null);

  const todayStr = new Date().toISOString().split('T')[0];
  const todayName = new Date().toLocaleDateString('en-US', { weekday: 'long' });

  const myCourse = courses.find((c) => c.id === user.course || c.title === user.course);
  const studentsList = useMemo(
    () => users.filter((u) => u.role === 'student' && u.status !== 'withdrawn'),
    [users]
  );

  const deptStudents = useMemo(() => {
    if (!user.course) return studentsList;
    const matched = studentsList.filter((s) => s.course === user.course);
    return matched.length > 0 ? matched : studentsList;
  }, [studentsList, user.course]);

  const todaysTimetable = useMemo(
    () => timetable.filter((t) => t.day === todayName && (!user.course || t.courseId === user.course)),
    [timetable, todayName, user.course]
  );

  const attendanceRatePct = useMemo(() => {
    if (deptStudents.length === 0) return 0;
    const presentIds = new Set(
      attendance
        .filter((a) => a.date === todayStr && (a.status === 'present' || a.status === 'in-class' || a.status === 'late'))
        .map((a) => a.userId)
    );
    return Math.round((deptStudents.filter((s) => presentIds.has(s.id)).length / deptStudents.length) * 100);
  }, [deptStudents, attendance, todayStr]);

  const pendingAssignmentsCount = useMemo(() => {
    const relevant = assignments.filter((a) => !user.course || a.course === user.course);
    return relevant.filter(
      (a) => a.dueDate >= todayStr || submissions.filter((s) => s.assignmentId === a.id).length === 0
    ).length;
  }, [assignments, submissions, user.course, todayStr]);

  const enrolledBiometricCount = useMemo(
    () => deptStudents.filter((s) => Boolean(s.faceDescriptor || s.faceToken)).length,
    [deptStudents]
  );

  const myPayrolls = payrolls.filter((p) => p.userId === user.id);
  const facultyMessages = messages
    .filter((m) => m.receiverRole === 'all' || m.receiverRole === 'teacher')
    .slice(-5)
    .reverse();

  const filteredStudents = useMemo(() => {
    return studentsList.filter((s) => {
      const matchesCourse = courseFilter === 'ALL' || s.course === courseFilter;
      const q = studentSearch.trim().toLowerCase();
      const matchesQuery =
        !q ||
        s.name.toLowerCase().includes(q) ||
        (s.rollNo || '').toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q);
      return matchesCourse && matchesQuery;
    });
  }, [studentsList, courseFilter, studentSearch]);

  const filteredMaterials = useMemo(() => {
    if (materialFilter === 'ALL') return documents;
    return documents.filter((d) => d.materialCategory === materialFilter);
  }, [documents, materialFilter]);

  const handleCreateLiveClass = (e: React.FormEvent) => {
    e.preventDefault();
    if (!liveTitle.trim() || !liveLink.trim()) return;
    onAddLiveClass({
      id: `lc-${Date.now()}`,
      teacherId: user.id,
      title: liveTitle.trim(),
      course: liveCourse,
      status: 'active',
      meetLink: liveLink.trim(),
      startedAt: new Date().toISOString(),
    });
    setLiveTitle('');
    setLiveLink('');
  };

  const handleCreateLecture = (e: React.FormEvent) => {
    e.preventDefault();
    if (!lecTitle.trim() || !lecUrl.trim()) return;
    onAddLecture({
      id: `lec-${Date.now()}`,
      teacherId: user.id,
      title: lecTitle.trim(),
      course: lecCourse,
      videoUrl: lecUrl.trim(),
      date: todayStr,
    });
    setLecTitle('');
    setLecUrl('');
  };

  const handleCreateAssignment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignTitle.trim() || !assignDue) return;
    onAddAssignment({
      id: `asg-${Date.now()}`,
      teacherId: user.id,
      title: assignTitle.trim(),
      description: assignDesc.trim(),
      type: assignType,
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
      ['Student Name', 'Roll No', 'Course', 'Semester', 'Gate Check-ins', 'Class Sessions', 'Biometric Status'],
      ...filteredStudents.map((s) => {
        const sAtt = attendance.filter((a) => a.userId === s.id);
        return [
          `"${s.name}"`,
          s.rollNo || 'N/A',
          s.course || 'N/A',
          s.semester || 'N/A',
          sAtt.filter((a) => a.type === 'gate').length,
          sAtt.filter((a) => a.type === 'class').length,
          s.faceDescriptor || s.faceToken ? 'Enrolled' : 'Pending',
        ];
      }),
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `eduos_faculty_attendance_${todayStr}.csv`;
    link.click();
  };

  return (
    <div className="min-h-screen w-full bg-[#F4F7FA] text-[#0B2239] flex flex-col">
      {/* Top Studio Header + Horizontal Classroom Navigation */}
      <header className="bg-[#0B2239] text-slate-100 sticky top-0 z-40 border-b border-[#071729] print:hidden">
        <div className="max-w-7xl mx-auto px-4 lg:px-8 h-16 flex items-center justify-between gap-6">
          <div className="flex items-center gap-4 min-w-0">
            <EduOSLogo
              variant="compact"
              darkSurface={true}
              subtitle={institution?.shortCode ? `${institution.shortCode} · Teacher Portal` : 'Teacher Portal'}
            />
            <div className="hidden sm:block border-l border-white/15 pl-4 min-w-0">
              <p className="text-sm font-bold text-white tracking-tight truncate">
                {institution?.name || 'Classroom Studio'}
              </p>
              <p className="text-xs text-slate-300 truncate">
                {user.name} · {myCourse?.code || user.course || 'Faculty'}
                {user.campusId && institution?.campuses.find((c) => c.id === user.campusId)
                  ? ` · ${institution.campuses.find((c) => c.id === user.campusId)?.name}`
                  : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={onOpenGroupScan}
              className="px-3.5 py-2 bg-[#0D9488] hover:bg-teal-600 text-white rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shadow-xs"
            >
              <ScanFace className="w-4 h-4" /> Classroom Snap
            </button>
            <button
              onClick={onLogout}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 bg-[#0F2C4A] hover:bg-red-600 text-slate-200 hover:text-white rounded-lg text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign Out
            </button>
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 rounded-lg text-slate-200 hover:bg-[#0F2C4A]"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Desktop Horizontal Classroom Tab Strip */}
        <nav className="hidden lg:block bg-[#071729] border-t border-white/10">
          <div className="max-w-7xl mx-auto px-8 flex items-center gap-1 overflow-x-auto no-scrollbar py-1.5">
            {TEACHER_NAV.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#0D9488] text-white'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <nav className="lg:hidden bg-[#0B2239] border-t border-white/10 px-4 py-3 space-y-1">
            {TEACHER_NAV.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium ${
                    active ? 'bg-[#0D9488] text-white' : 'text-slate-200 hover:bg-white/10'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
            <button
              onClick={onLogout}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-red-300 hover:bg-white/10"
            >
              <LogOut className="w-4 h-4" /> Sign Out
            </button>
          </nav>
        )}
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto p-6 lg:p-8 space-y-8">
        {/* ==================== 1. DASHBOARD (Classroom Management Workspace) ==================== */}
        {activeTab === 'dashboard' && (
          <div className="space-y-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <h1 className="text-2xl lg:text-3xl font-extrabold text-zinc-900 tracking-tight">
                  Classroom Command Center
                </h1>
                <p className="text-sm text-zinc-600 mt-1">
                  {myCourse?.title || user.course || 'All Courses'} · {todayName} ({todayStr})
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => setActiveTab('knowledge_base')}
                  className="px-4 py-2 bg-white border border-slate-300 hover:border-[#0D9488] text-[#0B2239] rounded-lg text-xs font-semibold whitespace-nowrap"
                >
                  Upload Knowledge Base Material
                </button>
                <button
                  onClick={() => setActiveTab('classes')}
                  className="px-4 py-2 bg-[#0B2239] hover:bg-[#13406C] text-white rounded-lg text-xs font-semibold whitespace-nowrap"
                >
                  Start Live Session
                </button>
              </div>
            </div>

            {/* 4 Teacher Dashboard Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <button
                onClick={() => setActiveTab('classes')}
                className="bg-white border border-slate-200 rounded-xl p-5 text-left hover:border-[#0D9488] transition-colors"
              >
                <p className="text-xs font-medium text-slate-500">Today's Classes</p>
                <p className="text-3xl font-bold text-[#0B2239] font-mono tabular-nums mt-2">
                  {todaysTimetable.length + liveClasses.filter((lc) => lc.status === 'active').length}
                </p>
                <p className="text-xs text-slate-500 mt-2">
                  {todaysTimetable.length} timetable · {liveClasses.filter((lc) => lc.status === 'active').length} live
                </p>
              </button>

              <button
                onClick={() => setActiveTab('take_attendance')}
                className="bg-white border border-slate-200 rounded-xl p-5 text-left hover:border-[#0D9488] transition-colors"
              >
                <p className="text-xs font-medium text-slate-500">Attendance Rate</p>
                <p className="text-3xl font-bold text-[#0D9488] font-mono tabular-nums mt-2">
                  {attendanceRatePct}%
                </p>
                <p className="text-xs text-slate-500 mt-2">Students checked in today</p>
              </button>

              <button
                onClick={() => setActiveTab('assignments')}
                className="bg-white border border-slate-200 rounded-xl p-5 text-left hover:border-[#0D9488] transition-colors"
              >
                <p className="text-xs font-medium text-slate-500">Pending Assignments</p>
                <p className="text-3xl font-bold text-[#0B2239] font-mono tabular-nums mt-2">
                  {pendingAssignmentsCount}
                </p>
                <p className="text-xs text-slate-500 mt-2">{submissions.length} submissions received</p>
              </button>

              <button
                onClick={() => setActiveTab('students')}
                className="bg-white border border-slate-200 rounded-xl p-5 text-left hover:border-[#0D9488] transition-colors"
              >
                <p className="text-xs font-medium text-slate-500">Student Statistics</p>
                <p className="text-3xl font-bold text-[#0D9488] font-mono tabular-nums mt-2">
                  {deptStudents.length}
                </p>
                <p className="text-xs text-slate-500 mt-2">
                  {enrolledBiometricCount} biometric-ready · {documents.length} KB files
                </p>
              </button>
            </div>

            {/* Classroom Studio Split: Roster Check + Schedule & Notices */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                  <h2 className="text-base font-bold text-[#0B2239]">Classroom Biometric Roster Readiness</h2>
                  <button
                    onClick={() => setActiveTab('facial_sessions')}
                    className="text-xs font-semibold text-[#0D9488] hover:underline whitespace-nowrap"
                  >
                    Open Recognition View
                  </button>
                </div>
                <div className="divide-y divide-slate-100">
                  {deptStudents.slice(0, 6).map((s) => {
                    const presentToday = attendance.some(
                      (a) => a.userId === s.id && a.date === todayStr
                    );
                    return (
                      <div key={s.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                        <div>
                          <p className="font-semibold text-[#0B2239]">{s.name}</p>
                          <p className="text-xs text-slate-500 font-mono">
                            {s.rollNo || 'No ID'} · {s.course || 'General'}
                          </p>
                        </div>
                        <div className="text-right">
                          <span
                            className={`text-xs font-semibold ${
                              presentToday ? 'text-[#0D9488]' : 'text-slate-400'
                            }`}
                          >
                            {presentToday ? 'Present Today' : 'Not Checked In'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                  {deptStudents.length === 0 && (
                    <p className="py-6 text-sm text-slate-400">No students enrolled in this course yet.</p>
                  )}
                </div>
              </div>

              <div className="lg:col-span-5 space-y-6">
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <h2 className="text-base font-bold text-[#0B2239]">Today's Teaching Slots</h2>
                  <div className="divide-y divide-slate-100">
                    {todaysTimetable.map((t) => {
                      const sub = subjects.find((s) => s.id === t.subjectId);
                      return (
                        <div key={t.id} className="py-2.5 flex items-center justify-between text-sm">
                          <span className="font-semibold text-[#0B2239]">{sub?.title || 'Subject'}</span>
                          <span className="font-mono text-xs text-[#0D9488] font-semibold">
                            {t.startTime} - {t.endTime}
                          </span>
                        </div>
                      );
                    })}
                    {todaysTimetable.length === 0 && (
                      <p className="py-4 text-sm text-zinc-400">No scheduled slots for {todayName}.</p>
                    )}
                  </div>
                </div>

                <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-3">
                  <h2 className="text-base font-bold text-zinc-900">Faculty Notices</h2>
                  {facultyMessages.map((m) => (
                    <div key={m.id} className="pb-2.5 border-b border-zinc-100 last:border-0 text-sm text-zinc-700">
                      <p className="text-xs font-mono text-zinc-400">
                        {new Date(m.timestamp).toLocaleDateString()}
                      </p>
                      <p className="mt-0.5">{m.content}</p>
                    </div>
                  ))}
                  {facultyMessages.length === 0 && (
                    <p className="text-sm text-zinc-400">No recent faculty announcements.</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ==================== 2. TAKE ATTENDANCE ==================== */}
        {activeTab === 'take_attendance' && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold text-zinc-900">Take Attendance — Level 2 Subject Tracking</h1>
              <p className="text-sm text-zinc-600">
                Launch Classroom Snap facial recognition, generate lecture QR check-in passes, or verify students manually by subject, classroom, and time slot.
              </p>
            </div>

            {eduos?.activeHoliday && (
              <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-xs text-red-900">
                <span className="font-bold">Holiday Closure Active Today:</span>{' '}
                {eduos.activeHoliday.title} ({eduos.activeHoliday.date}). Lecture attendance
                sessions are disabled while the campus is closed.
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <button
                onClick={onOpenGroupScan}
                disabled={Boolean(eduos?.activeHoliday)}
                className="bg-white border border-slate-200 hover:border-[#0D9488] rounded-xl p-8 text-left space-y-3 transition-colors disabled:opacity-50"
              >
                <div className="w-12 h-12 rounded-xl bg-teal-50 text-[#0D9488] flex items-center justify-center">
                  <ScanFace className="w-6 h-6" />
                </div>
                <h2 className="text-lg font-bold text-[#0B2239]">Classroom Snap Multi-Face Scan</h2>
                <p className="text-sm text-slate-500">
                  Capture a group snapshot or webcam stream to mark multiple students in one pass.
                </p>
              </button>

              <button
                onClick={onOpenAttendance}
                disabled={Boolean(eduos?.activeHoliday)}
                className="bg-white border border-slate-200 hover:border-[#0D9488] rounded-xl p-8 text-left space-y-3 transition-colors disabled:opacity-50"
              >
                <div className="w-12 h-12 rounded-xl bg-slate-100 text-[#0B2239] flex items-center justify-center">
                  <Camera className="w-6 h-6" />
                </div>
                <h2 className="text-lg font-bold text-[#0B2239]">Individual Biometric Check-In</h2>
                <p className="text-sm text-slate-500">
                  Verify single-session faculty or student check-in with live confidence verification.
                </p>
              </button>
            </div>

            {onMarkStudentAttendance && (
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
                  <div>
                    <h2 className="text-base font-bold text-[#0B2239]">
                      Lecture Session Verification &amp; QR Pass Desk
                    </h2>
                    <p className="text-xs text-slate-500">
                      Mark subject attendance tied to course, classroom, teacher, and time slot (requires or logs campus gate context).
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      const sub = subjects.find((s) => s.id === (lectureSubjectId || subjects[0]?.id));
                      const code = sub?.code || 'CLS';
                      setQrToken(`QR-${code}-${lectureRoom.replace(/\s+/g, '')}-${todayStr.slice(-4)}`);
                    }}
                    className="px-4 py-2 bg-[#0B2239] hover:bg-[#13406C] text-white rounded-lg text-xs font-semibold flex items-center gap-2 whitespace-nowrap"
                  >
                    <QrCode className="w-4 h-4" /> Generate Session QR Pass
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-600 mb-1">Subject / Lecture</label>
                    <select
                      value={lectureSubjectId || subjects[0]?.id || ''}
                      onChange={(e) => setLectureSubjectId(e.target.value)}
                      className="w-full p-2.5 bg-zinc-50 border border-zinc-200 rounded-lg text-sm"
                    >
                      {subjects.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.title} ({s.code})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-600 mb-1">Classroom / Lab</label>
                    <select
                      value={lectureRoom}
                      onChange={(e) => setLectureRoom(e.target.value)}
                      className="w-full p-2.5 bg-zinc-50 border border-zinc-200 rounded-lg text-sm"
                    >
                      <option value="Room CS-204">Room CS-204</option>
                      <option value="Room CS-301">Room CS-301</option>
                      <option value="Computer Lab">Computer Lab</option>
                      <option value="Library">Library</option>
                      <option value="Lecture Hall A">Lecture Hall A</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-600 mb-1">Time Slot</label>
                    <select
                      value={lectureSlot}
                      onChange={(e) => setLectureSlot(e.target.value)}
                      className="w-full p-2.5 bg-zinc-50 border border-zinc-200 rounded-lg text-sm font-mono"
                    >
                      <option value="09:00 - 10:30">09:00 - 10:30</option>
                      <option value="11:00 - 12:30">11:00 - 12:30</option>
                      <option value="13:00 - 14:30">13:00 - 14:30</option>
                      <option value="15:00 - 16:30">15:00 - 16:30</option>
                    </select>
                  </div>
                </div>

                {qrToken && (
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex flex-col sm:flex-row items-center gap-5">
                    <svg viewBox="0 0 84 84" className="w-20 h-20 bg-white p-1.5 border border-slate-300 rounded-lg shrink-0">
                      {Array.from({ length: 7 }).map((_, r) =>
                        Array.from({ length: 7 }).map((__, c) => {
                          const charCode = qrToken.charCodeAt((r * 7 + c) % qrToken.length);
                          const isFinder = (r < 2 && c < 2) || (r < 2 && c > 4) || (r > 4 && c < 2);
                          const filled = isFinder || (charCode + r * 3 + c) % 2 === 0;
                          return filled ? (
                            <rect key={`${r}-${c}`} x={c * 12} y={r * 12} width="10" height="10" fill="#0B2239" />
                          ) : null;
                        })
                      )}
                    </svg>
                    <div className="space-y-1 text-center sm:text-left">
                      <p className="text-xs font-semibold text-slate-500">Active Lecture QR Token</p>
                      <p className="font-mono text-lg font-extrabold text-[#0D9488]">{qrToken}</p>
                      <p className="text-xs text-slate-500">
                        Students can enter this code in their Attendance tab for {lectureRoom} ({lectureSlot}).
                      </p>
                    </div>
                  </div>
                )}

                {rosterNotice && (
                  <p className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3.5 py-2 rounded-lg">
                    {rosterNotice}
                  </p>
                )}

                <div className="overflow-x-auto border border-zinc-200 rounded-xl">
                  <table className="w-full text-left">
                    <thead className="bg-zinc-50 border-b border-zinc-200 text-xs font-semibold text-zinc-500">
                      <tr>
                        <th className="px-4 py-3">Student</th>
                        <th className="px-4 py-3">Campus Gate Today</th>
                        <th className="px-4 py-3">Lecture Status</th>
                        <th className="px-4 py-3 text-right">Verify Attendance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 text-sm">
                      {deptStudents.map((stu) => {
                        const activeSubId = lectureSubjectId || subjects[0]?.id || '';
                        const subObj = subjects.find((s) => s.id === activeSubId);
                        const gateRec = attendance.find(
                          (a) => a.userId === stu.id && a.date === todayStr && a.type === 'gate'
                        );
                        const classRec = attendance.find(
                          (a) =>
                            a.userId === stu.id &&
                            a.date === todayStr &&
                            a.type === 'class' &&
                            a.subjectId === activeSubId
                        );

                        const markVia = (method: VerificationMethod) => {
                          const nowIso = new Date().toISOString();
                          onMarkStudentAttendance([
                            {
                              id: `cls-${Date.now()}-${stu.id}`,
                              userId: stu.id,
                              date: todayStr,
                              type: 'class',
                              courseId: subObj?.courseId || stu.course,
                              subjectId: activeSubId,
                              teacherId: user.id,
                              teacherName: user.name,
                              classroom: lectureRoom,
                              timeSlot: lectureSlot,
                              locationName: lectureRoom,
                              checkpointType: lectureRoom.toLowerCase().includes('lab')
                                ? 'lab'
                                : lectureRoom.toLowerCase().includes('library')
                                ? 'library'
                                : 'classroom',
                              verificationMethod: method,
                              verificationConfidence: method === 'teacher_verification' ? 100 : 98.5,
                              checkInTime: nowIso,
                              status: 'present',
                            },
                          ]);
                          setRosterNotice(
                            `Marked ${stu.name} present in ${subObj?.title || 'lecture'} (${lectureRoom}) via ${method.replace('_', ' ')}.`
                          );
                          setTimeout(() => setRosterNotice(null), 4000);
                        };

                        return (
                          <tr key={stu.id} className="hover:bg-zinc-50">
                            <td className="px-4 py-3">
                              <p className="font-semibold text-zinc-900">{stu.name}</p>
                              <p className="font-mono text-xs text-zinc-400">{stu.rollNo || 'No ID'}</p>
                            </td>
                            <td className="px-4 py-3 text-xs font-mono">
                              {gateRec ? (
                                <span className="text-emerald-700 font-semibold">
                                  {gateRec.gateName || 'Main Gate'} ·{' '}
                                  {gateRec.entryTime ? new Date(gateRec.entryTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'In'}
                                </span>
                              ) : (
                                <span className="text-amber-600">No Gate Entry</span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-xs">
                              {classRec ? (
                                <span className="font-semibold text-emerald-700 inline-flex items-center gap-1">
                                  <Check className="w-3.5 h-3.5" /> Verified ({classRec.verificationMethod?.replace('_', ' ') || 'present'})
                                </span>
                              ) : (
                                <span className="text-zinc-400">Unmarked</span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  onClick={() => markVia('teacher_verification')}
                                  className="px-3 py-1.5 bg-[#0D9488] hover:bg-teal-700 text-white rounded-lg text-xs font-semibold whitespace-nowrap"
                                >
                                  Teacher Verify
                                </button>
                                <button
                                  onClick={() => markVia('qr_code')}
                                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-[#0B2239] rounded-lg text-xs font-semibold whitespace-nowrap"
                                >
                                  QR Check-In
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ==================== 3. FACIAL RECOGNITION SESSIONS ==================== */}
        {activeTab === 'facial_sessions' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold text-[#0B2239]">Facial Recognition Sessions</h1>
                <p className="text-sm text-slate-600">Student face descriptor readiness for Classroom Snap.</p>
              </div>
              <button
                onClick={onOpenGroupScan}
                className="px-4 py-2.5 bg-[#0D9488] hover:bg-teal-700 text-white rounded-lg text-xs font-semibold flex items-center gap-2"
              >
                <ScanFace className="w-4 h-4" /> Start Snap Session
              </button>
            </div>

            <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
              <table className="w-full text-left">
                <thead className="bg-zinc-50 border-b border-zinc-200 text-xs font-semibold text-zinc-500">
                  <tr>
                    <th className="px-5 py-3">Student</th>
                    <th className="px-5 py-3">Roll No</th>
                    <th className="px-5 py-3">Course</th>
                    <th className="px-5 py-3 text-right">Biometric Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-sm">
                  {deptStudents.map((s) => (
                    <tr key={s.id} className="hover:bg-zinc-50">
                      <td className="px-5 py-3 font-semibold text-zinc-900">{s.name}</td>
                      <td className="px-5 py-3 font-mono text-xs text-zinc-600">{s.rollNo || 'N/A'}</td>
                      <td className="px-5 py-3 text-zinc-600">{s.course || 'General'}</td>
                      <td className="px-5 py-3 text-right text-xs font-semibold">
                        {s.faceDescriptor || s.faceToken ? (
                          <span className="text-emerald-700">128-D Descriptor Ready</span>
                        ) : (
                          <span className="text-amber-600">Needs Profile Photo</span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {deptStudents.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-5 py-10 text-center text-sm text-zinc-400">
                        No students registered yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ==================== 4. STUDENTS ==================== */}
        {activeTab === 'students' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold text-zinc-900">Course Students</h1>
                <p className="text-sm text-zinc-600">Monitor student enrollment and attendance counts.</p>
              </div>
              <div className="flex flex-wrap gap-3">
                <input
                  type="text"
                  placeholder="Search student or roll no..."
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  className="px-3.5 py-2 bg-white border border-slate-200 rounded-lg text-sm outline-none focus:border-[#0D9488]"
                />
                <select
                  value={courseFilter}
                  onChange={(e) => setCourseFilter(e.target.value)}
                  className="px-3.5 py-2 bg-white border border-slate-200 rounded-lg text-sm"
                >
                  <option value="ALL">All Courses</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Student</th>
                    <th className="px-5 py-3">Roll No</th>
                    <th className="px-5 py-3">Course / Semester</th>
                    <th className="px-5 py-3">Gate Scans</th>
                    <th className="px-5 py-3 text-right">Class Sessions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredStudents.map((s) => {
                    const sAtt = attendance.filter((a) => a.userId === s.id);
                    return (
                      <tr key={s.id} className="hover:bg-slate-50">
                        <td className="px-5 py-3">
                          <p className="font-semibold text-[#0B2239]">{s.name}</p>
                          <p className="text-xs text-slate-400">{s.email}</p>
                        </td>
                        <td className="px-5 py-3 font-mono text-xs text-slate-700">{s.rollNo || 'Pending'}</td>
                        <td className="px-5 py-3 text-slate-700">
                          {s.course || 'Unassigned'} · {s.semester || '1st'}
                        </td>
                        <td className="px-5 py-3 font-mono tabular-nums text-slate-700">
                          {sAtt.filter((a) => a.type === 'gate').length}
                        </td>
                        <td className="px-5 py-3 font-mono tabular-nums text-right font-semibold text-[#0D9488]">
                          {sAtt.filter((a) => a.type === 'class').length}
                        </td>
                      </tr>
                    );
                  })}
                  {filteredStudents.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-5 py-10 text-center text-sm text-zinc-400">
                        No matching students found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ==================== 5. CLASSES ==================== */}
        {activeTab === 'classes' && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold text-zinc-900">Classes & Recorded Lectures</h1>
              <p className="text-sm text-zinc-600">Launch live classroom streams or post recorded video links.</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <form onSubmit={handleCreateLiveClass} className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
                <h2 className="text-base font-bold text-zinc-900">Start Live Session</h2>
                <input
                  type="text"
                  required
                  placeholder="Session title"
                  value={liveTitle}
                  onChange={(e) => setLiveTitle(e.target.value)}
                  className="w-full p-2.5 bg-zinc-50 border border-zinc-200 rounded-lg text-sm"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <select
                    value={liveCourse}
                    onChange={(e) => setLiveCourse(e.target.value)}
                    className="p-2.5 bg-zinc-50 border border-zinc-200 rounded-lg text-sm"
                  >
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                  <input
                    type="url"
                    required
                    placeholder="Meeting URL"
                    value={liveLink}
                    onChange={(e) => setLiveLink(e.target.value)}
                    className="p-2.5 bg-zinc-50 border border-zinc-200 rounded-lg text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#0D9488] hover:bg-teal-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" /> Go Live Now
                </button>
              </form>

              <form onSubmit={handleCreateLecture} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h2 className="text-base font-bold text-[#0B2239]">Publish Recorded Lecture</h2>
                <input
                  type="text"
                  required
                  placeholder="Lecture title"
                  value={lecTitle}
                  onChange={(e) => setLecTitle(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <select
                    value={lecCourse}
                    onChange={(e) => setLecCourse(e.target.value)}
                    className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                  >
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                  <input
                    type="url"
                    required
                    placeholder="Video recording link"
                    value={lecUrl}
                    onChange={(e) => setLecUrl(e.target.value)}
                    className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#0B2239] hover:bg-[#13406C] text-white rounded-lg text-xs font-semibold flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" /> Publish Recording
                </button>
              </form>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                <h3 className="text-base font-bold text-[#0B2239]">Live Sessions ({liveClasses.length})</h3>
                {liveClasses.map((lc) => (
                  <div key={lc.id} className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between gap-4">
                    <div>
                      <p className="font-semibold text-sm text-[#0B2239]">{lc.title}</p>
                      <p className="text-xs text-slate-500">
                        {lc.course} · {lc.status}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {lc.meetLink && (
                        <a href={lc.meetLink} target="_blank" rel="noreferrer" className="text-slate-600 hover:text-[#0B2239]">
                          <ExternalLink className="w-4 h-4" />
                        </a>
                      )}
                      {lc.status === 'active' && (
                        <button
                          onClick={() => onUpdateLiveClass({ ...lc, status: 'ended' })}
                          className="px-3 py-1 bg-red-600 text-white rounded text-xs font-semibold"
                        >
                          End
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                {liveClasses.length === 0 && <p className="text-sm text-slate-400">No live classes yet.</p>}
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
                <h3 className="text-base font-bold text-[#0B2239]">Published Recordings ({lectures.length})</h3>
                {lectures.map((lec) => (
                  <div key={lec.id} className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between gap-4">
                    <div>
                      <p className="font-semibold text-sm text-[#0B2239]">{lec.title}</p>
                      <p className="text-xs text-slate-500">
                        {lec.course} · {lec.date}
                      </p>
                    </div>
                    <a
                      href={lec.videoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-semibold text-[#0D9488] hover:underline flex items-center gap-1"
                    >
                      Open <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                ))}
                {lectures.length === 0 && <p className="text-sm text-zinc-400">No recordings posted yet.</p>}
              </div>
            </div>
          </div>
        )}

        {/* ==================== 6. ASSIGNMENTS ==================== */}
        {activeTab === 'assignments' && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold text-zinc-900">Assignments</h1>
              <p className="text-sm text-zinc-600">Publish tasks and track student turn-ins.</p>
            </div>

            <form onSubmit={handleCreateAssignment} className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
              <h2 className="text-base font-bold text-zinc-900">Create Assignment</h2>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <input
                  type="text"
                  required
                  placeholder="Assignment title"
                  value={assignTitle}
                  onChange={(e) => setAssignTitle(e.target.value)}
                  className="md:col-span-2 p-2.5 bg-zinc-50 border border-zinc-200 rounded-lg text-sm"
                />
                <select
                  value={assignCourse}
                  onChange={(e) => setAssignCourse(e.target.value)}
                  className="p-2.5 bg-zinc-50 border border-zinc-200 rounded-lg text-sm"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
                <select
                  value={assignType}
                  onChange={(e) => setAssignType(e.target.value as 'project' | 'quiz')}
                  className="p-2.5 bg-zinc-50 border border-zinc-200 rounded-lg text-sm"
                >
                  <option value="project">Project / Lab</option>
                  <option value="quiz">Quiz Assessment</option>
                </select>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <textarea
                  placeholder="Assignment instructions..."
                  value={assignDesc}
                  onChange={(e) => setAssignDesc(e.target.value)}
                  className="md:col-span-3 p-2.5 bg-zinc-50 border border-zinc-200 rounded-lg text-sm h-20"
                />
                <div className="flex flex-col justify-between gap-2">
                  <input
                    type="date"
                    required
                    value={assignDue}
                    onChange={(e) => setAssignDue(e.target.value)}
                    className="w-full p-2.5 bg-zinc-50 border border-zinc-200 rounded-lg text-sm"
                  />
                  <button
                    type="submit"
                    className="w-full py-2.5 bg-[#0B2239] hover:bg-[#13406C] text-white rounded-lg text-xs font-semibold"
                  >
                    Publish Assignment
                  </button>
                </div>
              </div>
            </form>

            <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
              {assignments.map((a) => {
                const subCount = submissions.filter((s) => s.assignmentId === a.id).length;
                return (
                  <div key={a.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <p className="font-bold text-[#0B2239]">{a.title}</p>
                      <p className="text-sm text-slate-600 mt-0.5">{a.description || 'No description provided.'}</p>
                      <p className="text-xs text-slate-400 font-mono mt-1">
                        {a.course} · {a.type.toUpperCase()} · Due {a.dueDate}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#0D9488] shrink-0">
                      <CheckCircle2 className="w-4 h-4" />
                      <span className="font-mono tabular-nums">{subCount} submissions</span>
                    </div>
                  </div>
                );
              })}
              {assignments.length === 0 && (
                <p className="p-8 text-center text-sm text-slate-400">No assignments posted yet.</p>
              )}
            </div>
          </div>
        )}

        {/* ==================== 7. STUDY MATERIALS ==================== */}
        {activeTab === 'study_materials' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold text-[#0B2239]">Study Materials</h1>
                <p className="text-sm text-slate-600">Indexed course PDFs, DOCX files, notes, and past papers.</p>
              </div>
              <div className="flex items-center gap-3">
                <select
                  value={materialFilter}
                  onChange={(e) => setMaterialFilter(e.target.value)}
                  className="px-3.5 py-2 bg-white border border-slate-200 rounded-lg text-sm"
                >
                  <option value="ALL">All Types</option>
                  <option value="notes">Teacher Notes</option>
                  <option value="pdf">PDFs</option>
                  <option value="docx">DOCX</option>
                  <option value="course_material">Course Material</option>
                  <option value="assignment">Assignments</option>
                  <option value="past_paper">Past Papers</option>
                </select>
                <button
                  onClick={() => setActiveTab('knowledge_base')}
                  className="px-4 py-2 bg-[#0D9488] hover:bg-teal-700 text-white rounded-lg text-xs font-semibold whitespace-nowrap"
                >
                  Upload in Knowledge Base
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredMaterials.map((doc) => (
                <div key={doc.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-bold text-[#0B2239] text-sm">{doc.fileName}</p>
                    <span className="font-mono text-xs text-[#0D9488] font-semibold shrink-0">{doc.courseId}</span>
                  </div>
                  <p className="text-xs text-slate-500 line-clamp-2">{doc.textPreview}</p>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs text-slate-400">
                    <span className="capitalize">{doc.materialCategory.replace('_', ' ')}</span>
                    <span className="font-mono">{new Date(doc.uploadDate).toLocaleDateString()}</span>
                  </div>
                </div>
              ))}
              {filteredMaterials.length === 0 && (
                <div className="col-span-full bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-400">
                  No study materials uploaded yet.
                </div>
              )}
            </div>
          </div>
        )}

        {/* ==================== 8. KNOWLEDGE BASE ==================== */}
        {activeTab === 'knowledge_base' && (
          <TeacherKnowledgeBase
            user={user}
            courses={courses}
            subjects={subjects}
            documents={documents}
            onDocumentsChange={onDocumentsChange}
          />
        )}

        {/* ==================== 9. REPORTS ==================== */}
        {activeTab === 'reports' && (
          <div className="space-y-6">
            <div className="hidden print:block">
              <EduOSReportHeader
                institutionName={institution?.name}
                reportTitle="Faculty Attendance & Roster Report"
                reportSubtitle={`${myCourse?.title || user.course || 'All Courses'} · ${filteredStudents.length} Students`}
                generatedBy={user.name}
                dateLabel={todayStr}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
              <div>
                <h1 className="text-2xl font-bold text-[#0B2239]">Faculty Attendance Reports</h1>
                <p className="text-sm text-slate-600">Download course attendance summaries as CSV or export branded PDF reports.</p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  onClick={() => window.print()}
                  className="px-4 py-2.5 bg-[#0D9488] hover:bg-teal-700 text-white rounded-lg text-xs font-semibold flex items-center gap-2"
                >
                  <Printer className="w-4 h-4" /> Print / Export PDF Report
                </button>
                <button
                  onClick={exportTeacherCSV}
                  className="px-4 py-2.5 bg-[#0B2239] hover:bg-[#13406C] text-white rounded-lg text-xs font-semibold flex items-center gap-2"
                >
                  <Download className="w-4 h-4" /> Export Attendance CSV
                </button>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Student</th>
                    <th className="px-5 py-3">Course</th>
                    <th className="px-5 py-3">Gate Entries</th>
                    <th className="px-5 py-3 text-right">Class Attendance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredStudents.map((s) => {
                    const sAtt = attendance.filter((a) => a.userId === s.id);
                    return (
                      <tr key={s.id} className="hover:bg-slate-50">
                        <td className="px-5 py-3 font-semibold text-[#0B2239]">
                          {s.name} <span className="font-mono text-xs text-slate-400">({s.rollNo || 'N/A'})</span>
                        </td>
                        <td className="px-5 py-3 text-slate-600">{s.course || 'General'}</td>
                        <td className="px-5 py-3 font-mono tabular-nums text-slate-700">
                          {sAtt.filter((a) => a.type === 'gate').length}
                        </td>
                        <td className="px-5 py-3 font-mono tabular-nums text-right font-semibold text-[#0D9488]">
                          {sAtt.filter((a) => a.type === 'class').length}
                        </td>
                      </tr>
                    );
                  })}
                  {filteredStudents.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-5 py-10 text-center text-sm text-slate-400">
                        No student records available.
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
                <h1 className="text-2xl font-bold text-[#0B2239]">{user.name}</h1>
                <p className="text-sm text-slate-500 mt-1">
                  Faculty Instructor · {myCourse?.title || user.course || 'General'} · ID {user.rollNo || 'Faculty'}
                </p>
                <p className="text-xs text-slate-400 mt-1">{user.email}</p>
              </div>
              <button
                onClick={onOpenRegister}
                className="px-4 py-2.5 bg-[#0D9488] hover:bg-teal-700 text-white rounded-lg text-xs font-semibold"
              >
                Edit Profile & Biometrics
              </button>
            </div>

            <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-3">
              <h2 className="text-base font-bold text-zinc-900">Faculty Payroll Ledger</h2>
              <div className="divide-y divide-zinc-100">
                {myPayrolls.map((p) => (
                  <div key={p.id} className="py-3 flex justify-between text-sm">
                    <span className="text-zinc-700">{p.month}</span>
                    <span className="font-mono font-semibold text-zinc-900">
                      PKR {p.amount.toLocaleString()} ({p.status})
                    </span>
                  </div>
                ))}
                {myPayrolls.length === 0 && (
                  <p className="text-sm text-zinc-400">No salary disbursements recorded yet.</p>
                )}
              </div>
            </div>
          </div>
        )}
        {/* ==================== EDUOS GOOGLE WORKSPACE HUBS ==================== */}
        {eduos && activeTab === 'academic_command' && (
          <AcademicCommandCenter
            institutionName={institution?.name || 'Campus'}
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
            onNavigate={(nextTab) => setActiveTab(nextTab as TeacherNavTab)}
          />
        )}

        {eduos && activeTab === 'classroom_hub' && (
          <GoogleClassroomHub
            institutionId={institution?.id || user.institutionId || 'orasoft'}
            institutionName={institution?.name || 'Campus'}
            currentUser={user}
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

        {eduos && activeTab === 'online_meet' && (
          <OnlineMeetHub
            institutionId={institution?.id || user.institutionId || 'orasoft'}
            institutionName={institution?.name || 'Campus'}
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
            onAppendSyncLog={eduos.onAppendSyncLog}
            onWorkspaceConnected={eduos.onWorkspaceConnected}
            onWorkspaceDisconnected={eduos.onWorkspaceDisconnected}
          />
        )}

        {eduos && activeTab === 'tasks_hub' && (
          <TasksAndAssignmentsHub
            institutionId={institution?.id || user.institutionId || 'orasoft'}
            institutionName={institution?.name || 'Campus'}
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
            institutionName={institution?.name || 'Campus'}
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

        {eduos && activeTab === 'academic_calendar' && (
          <AcademicCalendarHub
            institutionId={institution?.id || user.institutionId || 'orasoft'}
            institutionName={institution?.name || 'Campus'}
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

        {eduos && activeTab === 'google_sheets' && (
          <GoogleSheetsHub
            institutionId={institution?.id || user.institutionId || 'orasoft'}
            institutionName={institution?.name || 'Campus'}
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

        {activeTab === 'exam_marks' && <TeacherMarksWorkspace subjects={subjects} />}
      </main>
    </div>
  );
};
