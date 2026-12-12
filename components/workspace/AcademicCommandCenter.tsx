import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Ban,
  BookOpen,
  Calendar,
  CheckSquare,
  Clock,
  GraduationCap,
  ShieldCheck,
  Video,
} from 'lucide-react';
import {
  AcademicTask,
  AttendanceRecord,
  Course,
  InstituteEvent,
  LiveClass,
  Subject,
  TimetableEntry,
  User,
} from '../../types';
import { isHolidayEvent } from '../../utils/attendanceIntelligence';

interface AcademicCommandCenterProps {
  institutionName: string;
  currentUser: User;
  users: User[];
  courses: Course[];
  subjects: Subject[];
  timetable: TimetableEntry[];
  events: InstituteEvent[];
  liveClasses: LiveClass[];
  tasks: AcademicTask[];
  attendance: AttendanceRecord[];
  activeHoliday: InstituteEvent | null;
  onNavigate: (tab: string) => void;
}

export const AcademicCommandCenter: React.FC<AcademicCommandCenterProps> = ({
  institutionName,
  currentUser,
  users,
  courses,
  subjects,
  timetable,
  events,
  liveClasses,
  tasks,
  attendance,
  activeHoliday,
  onNavigate,
}) => {
  const todayStr = new Date().toISOString().split('T')[0];
  const weekday = new Date().toLocaleDateString('en-US', { weekday: 'long' });

  const todaysClasses = useMemo(() => {
    return timetable
      .filter((t) => {
        if (t.day.toLowerCase() !== weekday.toLowerCase()) return false;
        if (currentUser.role === 'student' && currentUser.course) {
          return t.courseId === currentUser.course;
        }
        if (currentUser.role === 'teacher' && t.teacherId) {
          return t.teacherId === currentUser.id;
        }
        return true;
      })
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  }, [currentUser.course, currentUser.id, currentUser.role, timetable, weekday]);

  const upcomingExams = useMemo(() => {
    const examEvents = events
      .filter((e) => (e.type === 'exam_week' || e.type === 'exam') && e.date >= todayStr)
      .map((e) => ({
        id: e.id,
        title: e.title,
        date: e.date,
        tag: 'Exam Schedule',
      }));
    const quizTasks = tasks
      .filter(
        (t) =>
          (t.category === 'quiz' || t.category === 'assessment') &&
          t.dueDate >= todayStr &&
          (currentUser.role !== 'student' || !currentUser.course || t.courseId === currentUser.course)
      )
      .map((t) => ({
        id: t.id,
        title: `${t.courseId}: ${t.title}`,
        date: t.dueDate,
        tag: t.category.toUpperCase(),
      }));
    return [...examEvents, ...quizTasks].sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5);
  }, [currentUser.course, currentUser.role, events, tasks, todayStr]);

  const upcomingEvents = useMemo(
    () =>
      events
        .filter((e) => !isHolidayEvent(e) && (e.endDate || e.date) >= todayStr)
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(0, 5),
    [events, todayStr]
  );

  const upcomingHolidays = useMemo(
    () =>
      events
        .filter((e) => isHolidayEvent(e) && (e.endDate || e.date) >= todayStr)
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(0, 5),
    [events, todayStr]
  );

  const activeMeetings = useMemo(() => {
    return liveClasses
      .filter((lc) => lc.status !== 'ended')
      .slice(0, 5);
  }, [liveClasses]);

  const taskSummary = useMemo(() => {
    const scoped =
      currentUser.role === 'student' && currentUser.course
        ? tasks.filter((t) => t.courseId === currentUser.course)
        : tasks;
    const open = scoped.filter((t) => (t.statusByStudent[currentUser.id] || 'pending') !== 'completed');
    const overdue = open.filter((t) => t.dueDate < todayStr);
    return { total: scoped.length, open: open.length, overdue: overdue.length, list: open.slice(0, 4) };
  }, [currentUser.course, currentUser.id, currentUser.role, tasks, todayStr]);

  const attendanceSummary = useMemo(() => {
    const todayRecs = attendance.filter((a) => a.date === todayStr);
    if (currentUser.role === 'student') {
      const myRecs = attendance.filter((a) => a.userId === currentUser.id);
      const presentCount = myRecs.filter((r) => r.status === 'present' || r.status === 'in-class').length;
      const pct = myRecs.length > 0 ? Math.round((presentCount / myRecs.length) * 100) : 100;
      return {
        primaryLabel: 'My Overall Attendance',
        primaryValue: `${pct}%`,
        secondary: `${todayRecs.filter((r) => r.userId === currentUser.id).length} scans logged today`,
      };
    }
    const studentCount = users.filter((u) => u.role === 'student').length;
    const gatePresentToday = new Set(
      todayRecs.filter((r) => r.type === 'gate').map((r) => r.userId)
    ).size;
    return {
      primaryLabel: 'Campus Gate Check-Ins Today',
      primaryValue: `${gatePresentToday} / ${studentCount}`,
      secondary: `${todayRecs.filter((r) => r.type === 'class').length} lecture marks recorded today`,
    };
  }, [attendance, currentUser.id, currentUser.role, todayStr, users]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Academic Command Center
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Live institutional pulse for {institutionName} · {weekday},{' '}
            <span className="font-mono">{todayStr}</span>
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('academic_calendar')}
            className="px-3 py-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 whitespace-nowrap"
          >
            Academic Calendar
          </button>
          <button
            type="button"
            onClick={() => onNavigate('university_chat')}
            className="px-3 py-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 whitespace-nowrap"
          >
            University Chat
          </button>
          {currentUser.role !== 'staff' && (
            <button
              type="button"
              onClick={() => onNavigate('online_meet')}
              className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold whitespace-nowrap"
            >
              Google Meet Classes
            </button>
          )}
        </div>
      </div>

      {activeHoliday && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl flex items-start gap-3">
          <Ban className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-bold text-red-900">
              Holiday / Closure Active Today: {activeHoliday.title}
            </p>
            <p className="text-xs text-red-800 mt-0.5">
              {activeHoliday.description} Attendance marking is automatically blocked for this
              scheduled closure.
            </p>
          </div>
        </div>
      )}

      {/* Top Metrics Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            {attendanceSummary.primaryLabel}
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {attendanceSummary.primaryValue}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">{attendanceSummary.secondary}</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Today&apos;s Classes ({weekday})
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {todaysClasses.length}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {courses.length} active programs
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Pending Tasks
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {taskSummary.open}
          </p>
          <p
            className={`text-[11px] font-semibold mt-1 ${
              taskSummary.overdue > 0 ? 'text-red-700' : 'text-emerald-700'
            }`}
          >
            {taskSummary.overdue} overdue deadlines
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Active Meet Sessions
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {activeMeetings.length}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {upcomingExams.length} upcoming exams/quizzes
          </p>
        </div>
      </div>

      {/* 6 Operations Widgets */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {/* 1. Today's Classes */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-slate-600" />
                Today&apos;s Classes
              </h3>
              <span className="text-xs font-mono text-slate-500">{weekday}</span>
            </div>
            <div className="space-y-2.5">
              {todaysClasses.slice(0, 4).map((t) => {
                const sub = subjects.find((s) => s.id === t.subjectId);
                return (
                  <div
                    key={t.id}
                    className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">
                        {sub?.title || t.subjectId}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {t.courseId} · {t.classroom || 'Lecture Hall'}
                      </p>
                    </div>
                    <span className="text-[11px] font-mono tabular-nums font-semibold text-slate-700 shrink-0">
                      {t.startTime}–{t.endTime}
                    </span>
                  </div>
                );
              })}
              {todaysClasses.length === 0 && (
                <p className="text-xs text-slate-500 py-6 text-center">
                  No regular timetable slots scheduled for {weekday}.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* 2. Upcoming Exams */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-slate-600" />
                Upcoming Exams &amp; Quizzes
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('academic_calendar')}
                className="text-xs font-semibold text-slate-600 hover:text-slate-900 inline-flex items-center gap-1"
              >
                View <ArrowRight className="w-3 h-3" />
              </button>
            </div>
            <div className="space-y-2.5">
              {upcomingExams.map((ex) => (
                <div
                  key={ex.id}
                  className="p-2.5 bg-amber-50/50 border border-amber-200 rounded-lg flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 truncate">{ex.title}</p>
                    <p className="text-[11px] text-amber-800">{ex.tag}</p>
                  </div>
                  <span className="text-[11px] font-mono tabular-nums font-semibold text-slate-800 shrink-0">
                    {ex.date}
                  </span>
                </div>
              ))}
              {upcomingExams.length === 0 && (
                <p className="text-xs text-slate-500 py-6 text-center">
                  No upcoming exams or timed quizzes found.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* 3. Online Meetings */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Video className="w-4 h-4 text-slate-600" />
                Online Meetings &amp; Meet
              </h3>
              {currentUser.role !== 'staff' && (
                <button
                  type="button"
                  onClick={() => onNavigate('online_meet')}
                  className="text-xs font-semibold text-slate-600 hover:text-slate-900 inline-flex items-center gap-1"
                >
                  Open <ArrowRight className="w-3 h-3" />
                </button>
              )}
            </div>
            <div className="space-y-2.5">
              {activeMeetings.map((m) => (
                <div
                  key={m.id}
                  className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 truncate">{m.title}</p>
                    <p className="text-[11px] font-mono text-slate-500">
                      {m.course} · {m.scheduledDate || todayStr} {m.startTime || ''}
                    </p>
                  </div>
                  {m.meetLink && (
                    <a
                      href={m.meetLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1 bg-slate-900 text-white rounded text-[11px] font-semibold whitespace-nowrap shrink-0"
                    >
                      Join
                    </a>
                  )}
                </div>
              ))}
              {activeMeetings.length === 0 && (
                <p className="text-xs text-slate-500 py-6 text-center">
                  No live Google Meet classes scheduled.
                </p>
              )}
            </div>
          </div>
        </div>

        {/* 4. University Events */}
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-slate-600" />
              University Events
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('academic_calendar')}
              className="text-xs font-semibold text-slate-600 hover:text-slate-900 inline-flex items-center gap-1"
            >
              Calendar <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          <div className="space-y-2.5">
            {upcomingEvents.map((ev) => (
              <div
                key={ev.id}
                className="p-2.5 border border-slate-200 rounded-lg flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate">{ev.title}</p>
                  <p className="text-[11px] text-slate-500 truncate">{ev.description}</p>
                </div>
                <span className="text-[11px] font-mono tabular-nums text-slate-700 shrink-0">
                  {ev.date}
                </span>
              </div>
            ))}
            {upcomingEvents.length === 0 && (
              <p className="text-xs text-slate-500 py-6 text-center">
                No upcoming non-holiday events listed.
              </p>
            )}
          </div>
        </div>

        {/* 5. Holiday Calendar */}
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Clock className="w-4 h-4 text-red-600" />
              Holiday &amp; Closure Calendar
            </h3>
            <span className="text-[11px] font-semibold text-red-700">Blocks Attendance</span>
          </div>
          <div className="space-y-2.5">
            {upcomingHolidays.map((h) => (
              <div
                key={h.id}
                className="p-2.5 bg-red-50/40 border border-red-200 rounded-lg flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate">{h.title}</p>
                  <p className="text-[11px] text-red-700 truncate">{h.description}</p>
                </div>
                <span className="text-[11px] font-mono tabular-nums font-bold text-red-800 shrink-0">
                  {h.date}
                </span>
              </div>
            ))}
            {upcomingHolidays.length === 0 && (
              <p className="text-xs text-slate-500 py-6 text-center">
                No upcoming campus holidays or closures.
              </p>
            )}
          </div>
        </div>

        {/* 6. Pending Tasks */}
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <CheckSquare className="w-4 h-4 text-slate-600" />
              Pending Tasks
            </h3>
            {currentUser.role !== 'staff' && (
              <button
                type="button"
                onClick={() => onNavigate('tasks_hub')}
                className="text-xs font-semibold text-slate-600 hover:text-slate-900 inline-flex items-center gap-1"
              >
                All Tasks <ArrowRight className="w-3 h-3" />
              </button>
            )}
          </div>
          <div className="space-y-2.5">
            {taskSummary.list.map((t) => {
              const isOverdue = t.dueDate < todayStr;
              return (
                <div
                  key={t.id}
                  className="p-2.5 border border-slate-200 rounded-lg flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 truncate">{t.title}</p>
                    <p className="text-[11px] text-slate-500">
                      {t.courseId} · {t.category}
                    </p>
                  </div>
                  <span
                    className={`text-[11px] font-mono tabular-nums font-semibold shrink-0 flex items-center gap-1 ${
                      isOverdue ? 'text-red-700' : 'text-slate-700'
                    }`}
                  >
                    {isOverdue && <AlertTriangle className="w-3 h-3" />}
                    {t.dueDate}
                  </span>
                </div>
              );
            })}
            {taskSummary.list.length === 0 && (
              <p className="text-xs text-slate-500 py-6 text-center flex flex-col items-center gap-1">
                <ShieldCheck className="w-5 h-5 text-emerald-600" />
                All assigned tasks completed.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
