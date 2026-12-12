import React, { useState, useMemo } from 'react';
import {
  Assignment,
  AttendanceRecord,
  Course,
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
} from 'lucide-react';

export type TeacherNavTab =
  | 'dashboard'
  | 'take_attendance'
  | 'facial_sessions'
  | 'students'
  | 'classes'
  | 'assignments'
  | 'study_materials'
  | 'knowledge_base'
  | 'reports'
  | 'profile';

interface TeacherPortalProps {
  user: User;
  users: User[];
  courses: Course[];
  subjects: Subject[];
  timetable: TimetableEntry[];
  attendance: AttendanceRecord[];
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
  onDocumentsChange: (docs: KnowledgeDocument[]) => void;
  onOpenAttendance: () => void;
  onOpenGroupScan: () => void;
  onOpenRegister: () => void;
  onLogout: () => void;
  isAdminPreview?: boolean;
  onExitPreview?: () => void;
}

const SIDEBAR_ITEMS: { id: TeacherNavTab; label: string; icon: React.ReactNode }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4 shrink-0" /> },
  { id: 'take_attendance', label: 'Take Attendance', icon: <Camera className="w-4 h-4 shrink-0" /> },
  { id: 'facial_sessions', label: 'Facial Recognition Sessions', icon: <ScanFace className="w-4 h-4 shrink-0" /> },
  { id: 'students', label: 'Students', icon: <Users className="w-4 h-4 shrink-0" /> },
  { id: 'classes', label: 'Classes', icon: <Video className="w-4 h-4 shrink-0" /> },
  { id: 'assignments', label: 'Assignments', icon: <ClipboardList className="w-4 h-4 shrink-0" /> },
  { id: 'study_materials', label: 'Study Materials', icon: <FolderOpen className="w-4 h-4 shrink-0" /> },
  { id: 'knowledge_base', label: 'Knowledge Base', icon: <BookOpen className="w-4 h-4 shrink-0" /> },
  { id: 'reports', label: 'Reports', icon: <BarChart2 className="w-4 h-4 shrink-0" /> },
  { id: 'profile', label: 'Profile', icon: <UserCircle className="w-4 h-4 shrink-0" /> },
];

export const TeacherPortal: React.FC<TeacherPortalProps> = ({
  user,
  users,
  courses,
  subjects,
  timetable,
  attendance,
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
  onDocumentsChange,
  onOpenAttendance,
  onOpenGroupScan,
  onOpenRegister,
  onLogout,
  isAdminPreview,
  onExitPreview,
}) => {
  const [activeTab, setActiveTab] = useState<TeacherNavTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Students & Materials filters
  const [studentSearch, setStudentSearch] = useState('');
  const [courseFilter, setCourseFilter] = useState<string>(user.course || 'ALL');
  const [materialFilter, setMaterialFilter] = useState<string>('ALL');

  // Class & Lecture creation forms
  const [liveTitle, setLiveTitle] = useState('');
  const [liveLink, setLiveLink] = useState('');
  const [liveCourse, setLiveCourse] = useState(user.course || courses[0]?.id || 'BSCS');
  const [lecTitle, setLecTitle] = useState('');
  const [lecUrl, setLecUrl] = useState('');
  const [lecCourse, setLecCourse] = useState(user.course || courses[0]?.id || 'BSCS');

  // Assignment form
  const [assignTitle, setAssignTitle] = useState('');
  const [assignDesc, setAssignDesc] = useState('');
  const [assignDue, setAssignDue] = useState('');
  const [assignCourse, setAssignCourse] = useState(user.course || courses[0]?.id || 'BSCS');
  const [assignType, setAssignType] = useState<'project' | 'quiz'>('project');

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

  const todaysTimetable = useMemo(() => {
    return timetable.filter(
      (t) => t.day === todayName && (!user.course || t.courseId === user.course)
    );
  }, [timetable, todayName, user.course]);

  const attendanceRatePct = useMemo(() => {
    if (deptStudents.length === 0) return 0;
    const presentIds = new Set(
      attendance
        .filter((a) => a.date === todayStr && (a.status === 'present' || a.status === 'in-class' || a.status === 'late'))
        .map((a) => a.userId)
    );
    const presentCount = deptStudents.filter((s) => presentIds.has(s.id)).length;
    return Math.round((presentCount / deptStudents.length) * 100);
  }, [deptStudents, attendance, todayStr]);

  const pendingAssignmentsCount = useMemo(() => {
    const relevant = assignments.filter((a) => !user.course || a.course === user.course);
    return relevant.filter((a) => a.dueDate >= todayStr || submissions.filter((s) => s.assignmentId === a.id).length === 0).length;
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
    link.download = `orasoft_faculty_attendance_${todayStr}.csv`;
    link.click();
  };

  const activeLabel = SIDEBAR_ITEMS.find((i) => i.id === activeTab)?.label || 'Dashboard';

  return (
    <div className="min-h-screen w-full bg-stone-50 text-zinc-900 flex flex-col lg:flex-row">
      {/* Mobile Header */}
      <div className="lg:hidden bg-zinc-900 text-white px-4 py-3 flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center gap-3">
          <span className="w-8 h-8 rounded-lg bg-orange-600 flex items-center justify-center font-bold text-sm">
            F
          </span>
          <span className="font-bold tracking-tight whitespace-nowrap">Faculty Command</span>
        </div>
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="p-2 rounded-lg hover:bg-white/10"
          aria-label="Toggle navigation"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Dedicated Teacher Sidebar (260px) */}
      <aside
        className={`${
          mobileMenuOpen ? 'fixed inset-0 z-50 flex' : 'hidden'
        } lg:flex lg:w-64 lg:shrink-0 flex-col bg-zinc-900 text-zinc-100 border-r border-zinc-800 print:hidden`}
      >
        <div className="px-6 py-6 border-b border-zinc-800 flex items-center justify-between">
          <div>
            <p className="text-lg font-extrabold tracking-tight text-white whitespace-nowrap">
              Orasoft Faculty
            </p>
            <p className="text-xs text-orange-400 mt-0.5 truncate">
              {myCourse?.code || user.course || 'All Departments'} · Instructor
            </p>
          </div>
          {mobileMenuOpen && (
            <button onClick={() => setMobileMenuOpen(false)} className="lg:hidden p-1.5 text-zinc-400">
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
                    ? 'bg-orange-600 text-white shadow-sm'
                    : 'text-zinc-300 hover:bg-zinc-800 hover:text-white'
                }`}
              >
                {item.icon}
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-zinc-800 space-y-2">
          <div className="flex items-center gap-3 px-2 py-1.5">
            <img
              src={user.pic || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name)}`}
              alt={user.name}
              className="w-9 h-9 rounded-lg object-cover border border-zinc-700 shrink-0"
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white truncate">{user.name}</p>
              <p className="text-xs text-zinc-400 font-mono truncate">{user.course || 'Faculty'}</p>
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
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-zinc-800 hover:bg-red-600 text-zinc-200 hover:text-white text-xs font-semibold transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Contextual Top Bar */}
        <header className="bg-white border-b border-zinc-200 px-6 lg:px-10 h-16 flex items-center justify-between gap-6 sticky top-0 z-30 print:hidden">
          <div className="flex items-center gap-2 text-sm min-w-0">
            <span className="text-zinc-400 font-medium whitespace-nowrap">Faculty Portal</span>
            <span className="text-zinc-300">/</span>
            <span className="font-bold text-zinc-900 truncate">{activeLabel}</span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={onOpenGroupScan}
              className="px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-lg text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <ScanFace className="w-3.5 h-3.5" /> Launch Classroom Snap
            </button>
          </div>
        </header>

        <main className="flex-1 p-6 lg:p-10 max-w-6xl w-full mx-auto space-y-8">
          {/* ==================== 1. DASHBOARD ==================== */}
          {activeTab === 'dashboard' && (
            <div className="space-y-8">
              <div>
                <h1 className="text-2xl lg:text-3xl font-extrabold text-zinc-900 tracking-tight">
                  Instructor Workspace, {user.name}
                </h1>
                <p className="text-sm text-zinc-500 mt-1">
                  {myCourse?.title || user.course || 'Faculty Department'} · {todayName} ({todayStr})
                </p>
              </div>

              {/* 4 Requested Teacher Dashboard Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <button
                  onClick={() => setActiveTab('classes')}
                  className="bg-white border border-zinc-200 rounded-xl p-5 text-left hover:border-orange-400 transition-colors"
                >
                  <p className="text-xs font-medium text-zinc-500">Today's Classes</p>
                  <p className="text-3xl font-bold text-zinc-900 font-mono tabular-nums mt-2">
                    {todaysTimetable.length + liveClasses.filter((lc) => lc.status === 'active').length}
                  </p>
                  <p className="text-xs text-zinc-500 mt-2">
                    {todaysTimetable.length} scheduled · {liveClasses.filter((lc) => lc.status === 'active').length} live now
                  </p>
                </button>

                <button
                  onClick={() => setActiveTab('take_attendance')}
                  className="bg-white border border-zinc-200 rounded-xl p-5 text-left hover:border-orange-400 transition-colors"
                >
                  <p className="text-xs font-medium text-zinc-500">Attendance Rate</p>
                  <p className="text-3xl font-bold text-orange-600 font-mono tabular-nums mt-2">
                    {attendanceRatePct}%
                  </p>
                  <p className="text-xs text-zinc-500 mt-2">
                    Present on campus today
                  </p>
                </button>

                <button
                  onClick={() => setActiveTab('assignments')}
                  className="bg-white border border-zinc-200 rounded-xl p-5 text-left hover:border-orange-400 transition-colors"
                >
                  <p className="text-xs font-medium text-zinc-500">Pending Assignments</p>
                  <p className="text-3xl font-bold text-amber-600 font-mono tabular-nums mt-2">
                    {pendingAssignmentsCount}
                  </p>
                  <p className="text-xs text-zinc-500 mt-2">
                    {submissions.length} total submissions
                  </p>
                </button>

                <button
                  onClick={() => setActiveTab('students')}
                  className="bg-white border border-zinc-200 rounded-xl p-5 text-left hover:border-orange-400 transition-colors"
                >
                  <p className="text-xs font-medium text-zinc-500">Student Statistics</p>
                  <p className="text-3xl font-bold text-emerald-700 font-mono tabular-nums mt-2">
                    {deptStudents.length}
                  </p>
                  <p className="text-xs text-zinc-500 mt-2">
                    {enrolledBiometricCount} face-enrolled · {documents.length} KB docs
                  </p>
                </button>
              </div>

              {/* Action Panels */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 bg-white border border-zinc-200 rounded-xl p-6 space-y-5">
                  <div className="flex items-center justify-between border-b border-zinc-100 pb-4">
                    <h2 className="text-base font-bold text-zinc-900">Today's Teaching Schedule</h2>
                    <button
                      onClick={() => setActiveTab('classes')}
                      className="text-xs font-semibold text-orange-600 hover:underline whitespace-nowrap"
                    >
                      Manage Classes
                    </button>
                  </div>

                  <div className="divide-y divide-zinc-100">
                    {todaysTimetable.map((t) => {
                      const sub = subjects.find((s) => s.id === t.subjectId);
                      return (
                        <div key={t.id} className="py-3 flex items-center justify-between gap-4">
                          <div>
                            <p className="text-sm font-semibold text-zinc-900">{sub?.title || 'Subject Lecture'}</p>
                            <p className="text-xs text-zinc-500">
                              {sub?.code || t.courseId} · Course {t.courseId}
                            </p>
                          </div>
                          <span className="font-mono text-xs font-semibold text-zinc-700 tabular-nums">
                            {t.startTime} - {t.endTime}
                          </span>
                        </div>
                      );
                    })}
                    {todaysTimetable.length === 0 && (
                      <p className="py-6 text-sm text-zinc-400">
                        No timetable sessions assigned for {todayName}. Start an instant live class or launch Classroom Snap.
                      </p>
                    )}
                  </div>
                </div>

                <div className="lg:col-span-5 bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
                  <div className="flex items-center justify-between border-b border-zinc-100 pb-4">
                    <h2 className="text-base font-bold text-zinc-900">Faculty Notices & Payroll</h2>
                    <button
                      onClick={() => setActiveTab('knowledge_base')}
                      className="text-xs font-semibold text-orange-600 hover:underline whitespace-nowrap"
                    >
                      Open Knowledge Base
                    </button>
                  </div>
                  <div className="space-y-3">
                    {facultyMessages.map((m) => (
                      <div key={m.id} className="pb-3 border-b border-zinc-100 last:border-0">
                        <p className="text-xs text-zinc-400 font-mono">
                          {new Date(m.timestamp).toLocaleDateString()}
                        </p>
                        <p className="text-sm text-zinc-700 mt-0.5">{m.content}</p>
                      </div>
                    ))}
                    {facultyMessages.length === 0 && (
                      <p className="text-sm text-zinc-400">No recent faculty announcements.</p>
                    )}
                  </div>
                </div>
              </div>

              {/* Quick Workflows */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-zinc-900 text-white rounded-xl p-6 flex flex-col justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold text-orange-400">Classroom Biometrics</p>
                    <h3 className="text-xl font-bold mt-1">Classroom Snap Attendance</h3>
                    <p className="text-sm text-zinc-300 mt-2">
                      Capture a single room photo or live camera feed to detect and mark multiple students simultaneously.
                    </p>
                  </div>
                  <button
                    onClick={onOpenGroupScan}
                    className="self-start px-4 py-2 bg-orange-600 hover:bg-orange-500 text-white rounded-lg text-xs font-semibold transition-colors"
                  >
                    Start Multi-Face Scan
                  </button>
                </div>

                <div className="bg-white border border-zinc-200 rounded-xl p-6 flex flex-col justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold text-orange-600">RAG Curriculum Store</p>
                    <h3 className="text-xl font-bold text-zinc-900 mt-1">Teacher Knowledge Base</h3>
                    <p className="text-sm text-zinc-600 mt-2">
                      Upload PDFs, DOCX, notes, assignments, and past papers. Everything becomes searchable in the Student AI Assistant.
                    </p>
                  </div>
                  <button
                    onClick={() => setActiveTab('knowledge_base')}
                    className="self-start px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg text-xs font-semibold transition-colors"
                  >
                    Upload Study Materials
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ==================== 2. TAKE ATTENDANCE ==================== */}
          {activeTab === 'take_attendance' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-zinc-900">Take Attendance</h1>
                <p className="text-sm text-zinc-500">
                  Launch multi-student Classroom Snap recognition or record your individual biometric check-in.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <button
                  onClick={onOpenGroupScan}
                  className="bg-white border border-zinc-200 hover:border-orange-500 rounded-xl p-8 text-left space-y-3 transition-colors"
                >
                  <div className="w-12 h-12 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center">
                    <ScanFace className="w-6 h-6" />
                  </div>
                  <h2 className="text-lg font-bold text-zinc-900">Classroom Snap Multi-Face Scan</h2>
                  <p className="text-sm text-zinc-500">
                    Runs in Fast, Pro, or Turbo mode against enrolled 128-D student facial descriptors.
                  </p>
                </button>

                <button
                  onClick={onOpenAttendance}
                  className="bg-white border border-zinc-200 hover:border-orange-500 rounded-xl p-8 text-left space-y-3 transition-colors"
                >
                  <div className="w-12 h-12 rounded-xl bg-zinc-100 text-zinc-800 flex items-center justify-center">
                    <Camera className="w-6 h-6" />
                  </div>
                  <h2 className="text-lg font-bold text-zinc-900">Individual Biometric Check-In</h2>
                  <p className="text-sm text-zinc-500">
                    Record single-subject class check-in or check-out with liveness verification.
                  </p>
                </button>
              </div>

              <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
                <h2 className="text-base font-bold text-zinc-900">Recent Class Attendance Logs ({todayStr})</h2>
                <div className="divide-y divide-zinc-100">
                  {attendance
                    .filter((a) => a.date === todayStr && a.type === 'class')
                    .slice()
                    .reverse()
                    .slice(0, 10)
                    .map((rec) => {
                      const stu = users.find((u) => u.id === rec.userId);
                      const sub = subjects.find((s) => s.id === rec.subjectId);
                      return (
                        <div key={rec.id} className="py-3 flex items-center justify-between text-sm">
                          <div>
                            <p className="font-semibold text-zinc-900">{stu?.name || 'Student'}</p>
                            <p className="text-xs text-zinc-500">{sub?.title || 'Class Session'}</p>
                          </div>
                          <span className="font-mono text-xs font-semibold text-emerald-700 uppercase">
                            {rec.status}
                          </span>
                        </div>
                      );
                    })}
                  {attendance.filter((a) => a.date === todayStr && a.type === 'class').length === 0 && (
                    <p className="py-6 text-sm text-zinc-400">No class attendance scans recorded yet today.</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ==================== 3. FACIAL RECOGNITION SESSIONS ==================== */}
          {activeTab === 'facial_sessions' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-zinc-900">Facial Recognition Sessions</h1>
                  <p className="text-sm text-zinc-500">
                    Verify student biometric readiness before running Classroom Snap group attendance.
                  </p>
                </div>
                <button
                  onClick={onOpenGroupScan}
                  className="px-4 py-2.5 bg-orange-600 hover:bg-orange-700 text-white rounded-lg text-xs font-semibold flex items-center gap-2"
                >
                  <ScanFace className="w-4 h-4" /> Start Snap Session
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white border border-zinc-200 rounded-xl p-5">
                  <p className="text-xs text-zinc-500">Total Students</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-zinc-900 mt-1">
                    {deptStudents.length}
                  </p>
                </div>
                <div className="bg-white border border-zinc-200 rounded-xl p-5">
                  <p className="text-xs text-zinc-500">Face Gallery Enrolled</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
                    {enrolledBiometricCount}
                  </p>
                </div>
                <div className="bg-white border border-zinc-200 rounded-xl p-5">
                  <p className="text-xs text-zinc-500">Pending Face Photo</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-amber-600 mt-1">
                    {Math.max(0, deptStudents.length - enrolledBiometricCount)}
                  </p>
                </div>
              </div>

              <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
                <table className="w-full text-left">
                  <thead className="bg-zinc-50 border-b border-zinc-200 text-xs font-semibold text-zinc-500">
                    <tr>
                      <th className="px-5 py-3">Student</th>
                      <th className="px-5 py-3">Roll No</th>
                      <th className="px-5 py-3">Course</th>
                      <th className="px-5 py-3 text-right">Gallery Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 text-sm">
                    {deptStudents.map((s) => (
                      <tr key={s.id} className="hover:bg-zinc-50">
                        <td className="px-5 py-3 flex items-center gap-3">
                          <img
                            src={s.pic || `https://ui-avatars.com/api/?name=${encodeURIComponent(s.name)}`}
                            alt={s.name}
                            className="w-8 h-8 rounded-lg object-cover border border-zinc-200"
                          />
                          <span className="font-semibold text-zinc-900">{s.name}</span>
                        </td>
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
                  <h1 className="text-2xl font-bold text-zinc-900">Students Directory</h1>
                  <p className="text-sm text-zinc-500">
                    View enrolled students, attendance counts, and coursework progress.
                  </p>
                </div>
                <div className="flex flex-wrap gap-3">
                  <input
                    type="text"
                    placeholder="Search student or roll no..."
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    className="px-3.5 py-2 bg-white border border-zinc-200 rounded-lg text-sm outline-none focus:border-orange-500"
                  />
                  <select
                    value={courseFilter}
                    onChange={(e) => setCourseFilter(e.target.value)}
                    className="px-3.5 py-2 bg-white border border-zinc-200 rounded-lg text-sm outline-none"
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

              <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
                <table className="w-full text-left">
                  <thead className="bg-zinc-50 border-b border-zinc-200 text-xs font-semibold text-zinc-500">
                    <tr>
                      <th className="px-5 py-3">Student</th>
                      <th className="px-5 py-3">Roll No</th>
                      <th className="px-5 py-3">Course / Semester</th>
                      <th className="px-5 py-3">Gate Scans</th>
                      <th className="px-5 py-3 text-right">Class Sessions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 text-sm">
                    {filteredStudents.map((s) => {
                      const sAtt = attendance.filter((a) => a.userId === s.id);
                      return (
                        <tr key={s.id} className="hover:bg-zinc-50">
                          <td className="px-5 py-3">
                            <p className="font-semibold text-zinc-900">{s.name}</p>
                            <p className="text-xs text-zinc-400">{s.email}</p>
                          </td>
                          <td className="px-5 py-3 font-mono text-xs text-zinc-700">{s.rollNo || 'Pending'}</td>
                          <td className="px-5 py-3 text-zinc-700">
                            {s.course || 'Unassigned'} · {s.semester || '1st'}
                          </td>
                          <td className="px-5 py-3 font-mono tabular-nums text-zinc-700">
                            {sAtt.filter((a) => a.type === 'gate').length}
                          </td>
                          <td className="px-5 py-3 font-mono tabular-nums text-right font-semibold text-orange-600">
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
                <h1 className="text-2xl font-bold text-zinc-900">Live Classes & Recorded Lectures</h1>
                <p className="text-sm text-zinc-500">
                  Launch live online sessions and publish recorded lecture links for students.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <form onSubmit={handleCreateLiveClass} className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
                  <h2 className="text-base font-bold text-zinc-900">Start Live Session</h2>
                  <div className="space-y-3">
                    <input
                      type="text"
                      required
                      placeholder="Session title (e.g., Week 6 Database Normalization)"
                      value={liveTitle}
                      onChange={(e) => setLiveTitle(e.target.value)}
                      className="w-full p-2.5 bg-zinc-50 border border-zinc-200 rounded-lg text-sm outline-none focus:border-orange-500"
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
                        placeholder="Google Meet / Zoom URL"
                        value={liveLink}
                        onChange={(e) => setLiveLink(e.target.value)}
                        className="p-2.5 bg-zinc-50 border border-zinc-200 rounded-lg text-sm outline-none focus:border-orange-500"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" /> Go Live Now
                  </button>
                </form>

                <form onSubmit={handleCreateLecture} className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
                  <h2 className="text-base font-bold text-zinc-900">Publish Recorded Lecture</h2>
                  <div className="space-y-3">
                    <input
                      type="text"
                      required
                      placeholder="Lecture title"
                      value={lecTitle}
                      onChange={(e) => setLecTitle(e.target.value)}
                      className="w-full p-2.5 bg-zinc-50 border border-zinc-200 rounded-lg text-sm outline-none focus:border-orange-500"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <select
                        value={lecCourse}
                        onChange={(e) => setLecCourse(e.target.value)}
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
                        placeholder="Drive / YouTube recording link"
                        value={lecUrl}
                        onChange={(e) => setLecUrl(e.target.value)}
                        className="p-2.5 bg-zinc-50 border border-zinc-200 rounded-lg text-sm outline-none focus:border-orange-500"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" /> Publish Recording
                  </button>
                </form>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-3">
                  <h3 className="text-base font-bold text-zinc-900">Active & Past Live Classes</h3>
                  {liveClasses.map((lc) => (
                    <div key={lc.id} className="p-4 bg-zinc-50 border border-zinc-200 rounded-lg flex items-center justify-between gap-4">
                      <div>
                        <p className="font-semibold text-sm text-zinc-900">{lc.title}</p>
                        <p className="text-xs text-zinc-500">
                          {lc.course} · Status: {lc.status}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {lc.meetLink && (
                          <a
                            href={lc.meetLink}
                            target="_blank"
                            rel="noreferrer"
                            className="p-2 text-zinc-600 hover:text-zinc-900"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </a>
                        )}
                        {lc.status === 'active' && (
                          <button
                            onClick={() => onUpdateLiveClass({ ...lc, status: 'ended' })}
                            className="px-3 py-1.5 bg-red-600 text-white rounded-md text-xs font-semibold"
                          >
                            End
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                  {liveClasses.length === 0 && <p className="text-sm text-zinc-400">No live classes created yet.</p>}
                </div>

                <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-3">
                  <h3 className="text-base font-bold text-zinc-900">Published Recordings ({lectures.length})</h3>
                  {lectures.map((lec) => (
                    <div key={lec.id} className="p-4 bg-zinc-50 border border-zinc-200 rounded-lg flex items-center justify-between gap-4">
                      <div>
                        <p className="font-semibold text-sm text-zinc-900">{lec.title}</p>
                        <p className="text-xs text-zinc-500">
                          {lec.course} · {lec.date}
                        </p>
                      </div>
                      <a
                        href={lec.videoUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs font-semibold text-orange-600 hover:underline flex items-center gap-1"
                      >
                        Open <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  ))}
                  {lectures.length === 0 && <p className="text-sm text-zinc-400">No recorded lectures posted yet.</p>}
                </div>
              </div>
            </div>
          )}

          {/* ==================== 6. ASSIGNMENTS ==================== */}
          {activeTab === 'assignments' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-bold text-zinc-900">Assignments & Submissions</h1>
                <p className="text-sm text-zinc-500">Create coursework tasks and review student turn-ins.</p>
              </div>

              <form onSubmit={handleCreateAssignment} className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
                <h2 className="text-base font-bold text-zinc-900">Post New Assignment</h2>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <input
                    type="text"
                    required
                    placeholder="Assignment title"
                    value={assignTitle}
                    onChange={(e) => setAssignTitle(e.target.value)}
                    className="md:col-span-2 p-2.5 bg-zinc-50 border border-zinc-200 rounded-lg text-sm outline-none focus:border-orange-500"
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
                    className="md:col-span-3 p-2.5 bg-zinc-50 border border-zinc-200 rounded-lg text-sm h-20 outline-none focus:border-orange-500"
                  />
                  <div className="flex flex-col justify-between gap-2">
                    <div>
                      <label className="block text-xs font-semibold text-zinc-500 mb-1">Due Date</label>
                      <input
                        type="date"
                        required
                        value={assignDue}
                        onChange={(e) => setAssignDue(e.target.value)}
                        className="w-full p-2.5 bg-zinc-50 border border-zinc-200 rounded-lg text-sm"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full py-2.5 bg-orange-600 hover:bg-orange-700 text-white rounded-lg text-xs font-semibold"
                    >
                      Publish Assignment
                    </button>
                  </div>
                </div>
              </form>

              <div className="bg-white border border-zinc-200 rounded-xl divide-y divide-zinc-100">
                {assignments.map((a) => {
                  const subCount = submissions.filter((s) => s.assignmentId === a.id).length;
                  return (
                    <div key={a.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <p className="font-bold text-zinc-900">{a.title}</p>
                        <p className="text-sm text-zinc-600 mt-0.5">{a.description || 'No description provided.'}</p>
                        <p className="text-xs text-zinc-400 font-mono mt-1">
                          {a.course} · {a.type.toUpperCase()} · Due {a.dueDate}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 shrink-0">
                        <CheckCircle2 className="w-4 h-4" />
                        <span className="font-mono tabular-nums">{subCount} submissions</span>
                      </div>
                    </div>
                  );
                })}
                {assignments.length === 0 && (
                  <p className="p-8 text-center text-sm text-zinc-400">No assignments posted yet.</p>
                )}
              </div>
            </div>
          )}

          {/* ==================== 7. STUDY MATERIALS ==================== */}
          {activeTab === 'study_materials' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-zinc-900">Study Materials Repository</h1>
                  <p className="text-sm text-zinc-500">
                    All course notes, PDFs, DOCX files, assignments, and past papers shared with students.
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <select
                    value={materialFilter}
                    onChange={(e) => setMaterialFilter(e.target.value)}
                    className="px-3.5 py-2 bg-white border border-zinc-200 rounded-lg text-sm"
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
                    className="px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-lg text-xs font-semibold whitespace-nowrap"
                  >
                    Upload in Knowledge Base
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredMaterials.map((doc) => (
                  <div key={doc.id} className="bg-white border border-zinc-200 rounded-xl p-5 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <p className="font-bold text-zinc-900 text-sm">{doc.fileName}</p>
                      <span className="font-mono text-xs text-orange-600 font-semibold shrink-0">
                        {doc.courseId}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-500 line-clamp-2">{doc.textPreview}</p>
                    <div className="flex items-center justify-between pt-2 border-t border-zinc-100 text-xs text-zinc-400">
                      <span className="capitalize">{doc.materialCategory.replace('_', ' ')}</span>
                      <span className="font-mono">{new Date(doc.uploadDate).toLocaleDateString()}</span>
                    </div>
                  </div>
                ))}
                {filteredMaterials.length === 0 && (
                  <div className="col-span-full bg-white border border-zinc-200 rounded-xl p-10 text-center text-sm text-zinc-400">
                    No study materials uploaded yet. Open Knowledge Base to upload documents.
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
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-zinc-900">Faculty Attendance Reports</h1>
                  <p className="text-sm text-zinc-500">
                    Export course attendance summaries and monitor student engagement.
                  </p>
                </div>
                <button
                  onClick={exportTeacherCSV}
                  className="px-4 py-2.5 bg-zinc-900 hover:bg-zinc-800 text-white rounded-lg text-xs font-semibold flex items-center gap-2"
                >
                  <Download className="w-4 h-4" /> Export Attendance CSV
                </button>
              </div>

              <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
                <table className="w-full text-left">
                  <thead className="bg-zinc-50 border-b border-zinc-200 text-xs font-semibold text-zinc-500">
                    <tr>
                      <th className="px-5 py-3">Student</th>
                      <th className="px-5 py-3">Course</th>
                      <th className="px-5 py-3">Gate Entries</th>
                      <th className="px-5 py-3 text-right">Class Attendance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 text-sm">
                    {filteredStudents.map((s) => {
                      const sAtt = attendance.filter((a) => a.userId === s.id);
                      return (
                        <tr key={s.id} className="hover:bg-zinc-50">
                          <td className="px-5 py-3 font-semibold text-zinc-900">
                            {s.name} <span className="font-mono text-xs text-zinc-400">({s.rollNo || 'N/A'})</span>
                          </td>
                          <td className="px-5 py-3 text-zinc-600">{s.course || 'General'}</td>
                          <td className="px-5 py-3 font-mono tabular-nums text-zinc-700">
                            {sAtt.filter((a) => a.type === 'gate').length}
                          </td>
                          <td className="px-5 py-3 font-mono tabular-nums text-right font-semibold text-zinc-900">
                            {sAtt.filter((a) => a.type === 'class').length}
                          </td>
                        </tr>
                      );
                    })}
                    {filteredStudents.length === 0 && (
                      <tr>
                        <td colSpan={4} className="px-5 py-10 text-center text-sm text-zinc-400">
                          No student records available for reporting.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ==================== 10. PROFILE ==================== */}
          {activeTab === 'profile' && (
            <div className="space-y-6">
              <div className="bg-white border border-zinc-200 rounded-xl p-6 flex flex-col sm:flex-row items-center gap-6">
                <img
                  src={user.pic || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name)}`}
                  alt={user.name}
                  className="w-24 h-24 rounded-2xl object-cover border border-zinc-200"
                />
                <div className="text-center sm:text-left flex-1">
                  <h1 className="text-2xl font-bold text-zinc-900">{user.name}</h1>
                  <p className="text-sm text-zinc-500 mt-1">
                    Faculty Instructor · Department: {myCourse?.title || user.course || 'General'}
                  </p>
                  <p className="text-xs text-zinc-400 mt-1">{user.email}</p>
                </div>
                <button
                  onClick={onOpenRegister}
                  className="px-4 py-2.5 bg-orange-600 hover:bg-orange-700 text-white rounded-lg text-xs font-semibold"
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
        </main>
      </div>
    </div>
  );
};
