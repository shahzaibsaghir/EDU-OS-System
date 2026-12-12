import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  CheckSquare,
  CloudUpload,
  Plus,
  RefreshCw,
} from 'lucide-react';
import {
  AcademicTask,
  AcademicTaskCategory,
  Course,
  GoogleWorkspaceTenantConfig,
  Subject,
  User,
  WorkspaceSyncLog,
} from '../../types';
import {
  completeGoogleTask,
  createGoogleTask,
  GoogleTaskItem,
  GoogleTaskList,
  listGoogleTaskLists,
  listGoogleTasks,
} from '../../services/googleWorkspaceApis';
import { getWorkspaceAccessToken } from '../../services/googleWorkspaceAuth';
import { ConfirmMutationModal, ConfirmMutationRequest } from './ConfirmMutationModal';
import { WorkspaceConnectBanner } from './WorkspaceConnectBanner';

interface TasksAndAssignmentsHubProps {
  institutionId: string;
  institutionName: string;
  currentUser: User;
  courses: Course[];
  subjects: Subject[];
  tasks: AcademicTask[];
  workspaceConfig: GoogleWorkspaceTenantConfig;
  onAddTask: (task: AcademicTask) => void;
  onToggleTaskStatus: (
    taskId: string,
    studentId: string,
    nextStatus: 'pending' | 'in_progress' | 'completed'
  ) => void;
  onLinkTaskGoogle: (taskId: string, googleTaskId: string, googleTaskListId: string) => void;
  onAppendSyncLog: (log: Omit<WorkspaceSyncLog, 'id' | 'timestamp'>) => void;
  onWorkspaceConnected: (email: string) => void;
  onWorkspaceDisconnected: () => void;
}

const CATEGORY_LABELS: Record<AcademicTaskCategory, string> = {
  assignment: 'Assignment',
  homework: 'Homework',
  quiz: 'Quiz',
  assessment: 'Assessment',
  project: 'Project',
  lab_task: 'Lab Task',
};

export const TasksAndAssignmentsHub: React.FC<TasksAndAssignmentsHubProps> = ({
  institutionId,
  institutionName,
  currentUser,
  courses,
  subjects,
  tasks,
  workspaceConfig,
  onAddTask,
  onToggleTaskStatus,
  onLinkTaskGoogle,
  onAppendSyncLog,
  onWorkspaceConnected,
  onWorkspaceDisconnected,
}) => {
  const todayStr = new Date().toISOString().split('T')[0];
  const isInstructor =
    currentUser.role === 'teacher' || currentUser.role === 'admin';

  const [filterMode, setFilterMode] = useState<'all' | 'pending' | 'overdue' | 'completed'>('all');
  const [showForm, setShowForm] = useState(false);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<AcademicTaskCategory>('assignment');
  const [courseId, setCourseId] = useState(courses[0]?.id || '');
  const [subjectId, setSubjectId] = useState('');
  const [dueDate, setDueDate] = useState(todayStr);
  const [maxMarks, setMaxMarks] = useState(25);
  const [description, setDescription] = useState('');

  // Google Tasks state
  const [taskLists, setTaskLists] = useState<GoogleTaskList[]>([]);
  const [selectedListId, setSelectedListId] = useState<string>(
    workspaceConfig.defaultTaskListId || '@default'
  );
  const [googleTasks, setGoogleTasks] = useState<GoogleTaskItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmReq, setConfirmReq] = useState<ConfirmMutationRequest | null>(null);

  const relevantTasks = useMemo(() => {
    const base =
      currentUser.role === 'student' && currentUser.course
        ? tasks.filter((t) => t.courseId === currentUser.course)
        : tasks;
    return [...base].sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [currentUser.course, currentUser.role, tasks]);

  const metrics = useMemo(() => {
    let pending = 0;
    let overdue = 0;
    let upcoming = 0;
    let completed = 0;

    relevantTasks.forEach((t) => {
      const st = t.statusByStudent[currentUser.id] || 'pending';
      if (st === 'completed') {
        completed += 1;
      } else {
        pending += 1;
        if (t.dueDate < todayStr) overdue += 1;
        else upcoming += 1;
      }
    });

    return { pending, overdue, upcoming, completed };
  }, [currentUser.id, relevantTasks, todayStr]);

  const displayedTasks = useMemo(() => {
    return relevantTasks.filter((t) => {
      const st = t.statusByStudent[currentUser.id] || 'pending';
      if (filterMode === 'completed') return st === 'completed';
      if (filterMode === 'pending') return st !== 'completed';
      if (filterMode === 'overdue') return st !== 'completed' && t.dueDate < todayStr;
      return true;
    });
  }, [currentUser.id, filterMode, relevantTasks, todayStr]);

  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !courseId) return;
    const task: AcademicTask = {
      id: `task-${Date.now()}`,
      institutionId,
      courseId,
      subjectId: subjectId || undefined,
      teacherId: currentUser.id,
      teacherName: currentUser.name,
      title: title.trim(),
      description: description.trim() || `${CATEGORY_LABELS[category]} due on ${dueDate}.`,
      category,
      dueDate,
      maxMarks: Number(maxMarks) || 20,
      statusByStudent: {},
      createdAt: new Date().toISOString(),
    };
    onAddTask(task);
    setTitle('');
    setDescription('');
    setShowForm(false);
    setStatusMsg({ type: 'ok', text: `Published "${task.title}" to ${task.courseId}.` });
  };

  const handleLoadGoogleTasks = async () => {
    setStatusMsg(null);
    const token = getWorkspaceAccessToken(institutionId);
    if (!token) {
      setStatusMsg({ type: 'err', text: 'Connect Google Workspace above to load Google Tasks.' });
      return;
    }
    setBusy(true);
    const listsRes = await listGoogleTaskLists(token);
    if (!listsRes.ok) {
      setBusy(false);
      setStatusMsg({ type: 'err', text: listsRes.error });
      return;
    }
    setTaskLists(listsRes.data);
    const activeList = listsRes.data[0]?.id || selectedListId || '@default';
    setSelectedListId(activeList);

    const tasksRes = await listGoogleTasks(token, activeList);
    setBusy(false);
    if (!tasksRes.ok) {
      setStatusMsg({ type: 'err', text: tasksRes.error });
      return;
    }
    setGoogleTasks(tasksRes.data);
    onAppendSyncLog({
      service: 'tasks',
      summary: `Synced ${tasksRes.data.length} Google Tasks`,
      status: 'synced',
    });
    setStatusMsg({
      type: 'ok',
      text: `Loaded ${tasksRes.data.length} items from Google Tasks.`,
    });
  };

  const requestPushToGoogleTasks = (task: AcademicTask) => {
    const token = getWorkspaceAccessToken(institutionId);
    if (!token) {
      setStatusMsg({ type: 'err', text: 'Connect Google Workspace first to push tasks.' });
      return;
    }
    setConfirmReq({
      title: 'Sync Assignment to Google Tasks',
      description: `Add "${task.title}" (Due: ${task.dueDate}) to Google Tasks list (${selectedListId})?`,
      affectedSummary: `Task: ${task.title}\nCourse: ${task.courseId}\nDue: ${task.dueDate}`,
      confirmLabel: 'Create Google Task',
      onConfirm: async () => {
        setBusy(true);
        const res = await createGoogleTask(token, selectedListId, {
          title: `[${task.courseId}] ${task.title}`,
          notes: `${CATEGORY_LABELS[task.category]} — ${task.description}`,
          dueIso: `${task.dueDate}T23:59:00.000Z`,
        });
        setBusy(false);
        setConfirmReq(null);
        if (!res.ok) {
          setStatusMsg({ type: 'err', text: res.error });
          return;
        }
        onLinkTaskGoogle(task.id, res.data.id, selectedListId);
        setGoogleTasks((prev) => [res.data, ...prev]);
        onAppendSyncLog({
          service: 'tasks',
          summary: `Pushed "${task.title}" to Google Tasks`,
          status: 'synced',
        });
        setStatusMsg({ type: 'ok', text: `"${task.title}" synced to Google Tasks.` });
      },
    });
  };

  const requestToggleGoogleTaskDone = (gt: GoogleTaskItem) => {
    const token = getWorkspaceAccessToken(institutionId);
    if (!token) return;
    const nextDone = gt.status !== 'completed';
    setConfirmReq({
      title: nextDone ? 'Complete Google Task' : 'Reopen Google Task',
      description: `Mark "${gt.title}" as ${nextDone ? 'completed' : 'needs action'} in Google Tasks?`,
      confirmLabel: nextDone ? 'Mark Completed' : 'Reopen Task',
      onConfirm: async () => {
        setBusy(true);
        const res = await completeGoogleTask(token, selectedListId, gt.id, nextDone);
        setBusy(false);
        setConfirmReq(null);
        if (!res.ok) {
          setStatusMsg({ type: 'err', text: res.error });
          return;
        }
        setGoogleTasks((prev) => prev.map((item) => (item.id === gt.id ? res.data : item)));
      },
    });
  };

  const courseSubjects = subjects.filter((s) => s.courseId === courseId);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Academic Tasks, Assignments &amp; Google Tasks
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Track assignments, homework, quizzes, projects, and lab deadlines with two-way
            Google Tasks sync.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleLoadGoogleTasks}
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
            Sync Google Tasks
          </button>
          {isInstructor && (
            <button
              type="button"
              onClick={() => setShowForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              {showForm ? 'Close Form' : 'Create Task'}
            </button>
          )}
        </div>
      </div>

      <WorkspaceConnectBanner
        institutionId={institutionId}
        institutionName={institutionName}
        config={workspaceConfig}
        canManageConnection={isInstructor}
        compact
        onConnected={onWorkspaceConnected}
        onDisconnected={onWorkspaceDisconnected}
      />

      {statusMsg && (
        <div
          className={`p-3 rounded-lg border text-xs font-medium ${
            statusMsg.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      {/* Summary Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Pending Tasks
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {metrics.pending}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-semibold text-red-600 uppercase tracking-wider">
            Overdue Tasks
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-red-700 mt-1">
            {metrics.overdue}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-semibold text-amber-700 uppercase tracking-wider">
            Upcoming Deadlines
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-amber-800 mt-1">
            {metrics.upcoming}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-semibold text-emerald-700 uppercase tracking-wider">
            Completed
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
            {metrics.completed}
          </p>
        </div>
      </div>

      {showForm && isInstructor && (
        <form
          onSubmit={handleCreateTask}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <h3 className="text-sm font-bold text-slate-900">Publish Academic Task</h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Task Title
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Lab 4: Binary Search Tree Implementation"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as AcademicTaskCategory)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs bg-white"
              >
                {(Object.keys(CATEGORY_LABELS) as AcademicTaskCategory[]).map((k) => (
                  <option key={k} value={k}>
                    {CATEGORY_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Due Date</label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Course</label>
              <select
                value={courseId}
                onChange={(e) => {
                  setCourseId(e.target.value);
                  setSubjectId('');
                }}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs bg-white"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {c.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Subject (Optional)
              </label>
              <select
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs bg-white"
              >
                <option value="">General Coursework</option>
                {courseSubjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} — {s.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Max Marks
              </label>
              <input
                type="number"
                min={1}
                value={maxMarks}
                onChange={(e) => setMaxMarks(Number(e.target.value))}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs font-mono"
              />
            </div>
            <div className="flex items-end justify-end">
              <button
                type="submit"
                className="w-full px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold"
              >
                Publish Task
              </button>
            </div>
          </div>

          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Instructions, rubric criteria, or submission expectations..."
            className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
          />
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Course Tasks */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <CheckSquare className="w-4 h-4 text-slate-600" />
              Course Assignments &amp; Deadlines
            </h3>
            <div className="flex items-center gap-1.5">
              {(['all', 'pending', 'overdue', 'completed'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setFilterMode(m)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize whitespace-nowrap ${
                    filterMode === m
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {displayedTasks.map((t) => {
              const myStatus = t.statusByStudent[currentUser.id] || 'pending';
              const isOverdue = myStatus !== 'completed' && t.dueDate < todayStr;
              const sub = subjects.find((s) => s.id === t.subjectId);
              return (
                <div
                  key={t.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] font-mono font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                        {t.courseId}
                        {sub ? ` · ${sub.code}` : ''}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-600">
                        {CATEGORY_LABELS[t.category]}
                      </span>
                      <span
                        className={`text-[11px] font-mono tabular-nums font-semibold flex items-center gap-1 ${
                          isOverdue ? 'text-red-700' : 'text-slate-600'
                        }`}
                      >
                        {isOverdue ? (
                          <AlertTriangle className="w-3 h-3" />
                        ) : (
                          <CalendarClock className="w-3 h-3" />
                        )}
                        Due {t.dueDate}
                      </span>
                      {t.maxMarks && (
                        <span className="text-[11px] font-mono text-slate-500">
                          {t.maxMarks} pts
                        </span>
                      )}
                    </div>
                    <p
                      className={`text-sm font-bold ${
                        myStatus === 'completed'
                          ? 'line-through text-slate-400'
                          : 'text-slate-900'
                      }`}
                    >
                      {t.title}
                    </p>
                    <p className="text-xs text-slate-600">{t.description}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onToggleTaskStatus(
                          t.id,
                          currentUser.id,
                          myStatus === 'completed' ? 'pending' : 'completed'
                        )
                      }
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap ${
                        myStatus === 'completed'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {myStatus === 'completed' ? 'Completed' : 'Mark Done'}
                    </button>

                    <button
                      type="button"
                      onClick={() => requestPushToGoogleTasks(t)}
                      disabled={Boolean(t.googleTaskId)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap"
                    >
                      <CloudUpload className="w-3.5 h-3.5" />
                      {t.googleTaskId ? 'Synced' : 'Push to Google Tasks'}
                    </button>
                  </div>
                </div>
              );
            })}
            {displayedTasks.length === 0 && (
              <p className="py-10 text-center text-xs text-slate-500">
                No tasks match this status filter.
              </p>
            )}
          </div>
        </div>

        {/* Google Tasks Panel */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-slate-900">Personal Google Tasks</h3>
            {taskLists.length > 0 && (
              <select
                value={selectedListId}
                onChange={async (e) => {
                  const id = e.target.value;
                  setSelectedListId(id);
                  const token = getWorkspaceAccessToken(institutionId);
                  if (token) {
                    const res = await listGoogleTasks(token, id);
                    if (res.ok) setGoogleTasks(res.data);
                  }
                }}
                className="px-2 py-1 border border-slate-200 rounded text-xs bg-white max-w-[140px]"
              >
                {taskLists.map((tl) => (
                  <option key={tl.id} value={tl.id}>
                    {tl.title}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="space-y-2 max-h-[420px] overflow-y-auto">
            {googleTasks.map((gt) => (
              <div
                key={gt.id}
                className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-start justify-between gap-2"
              >
                <div className="min-w-0">
                  <p
                    className={`text-xs font-semibold ${
                      gt.status === 'completed'
                        ? 'line-through text-slate-400'
                        : 'text-slate-900'
                    }`}
                  >
                    {gt.title}
                  </p>
                  {gt.due && (
                    <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                      Due {gt.due.split('T')[0]}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => requestToggleGoogleTaskDone(gt)}
                  className="px-2 py-1 bg-white border border-slate-200 rounded text-[11px] font-semibold text-slate-700 hover:bg-slate-100 shrink-0"
                >
                  {gt.status === 'completed' ? 'Reopen' : 'Done'}
                </button>
              </div>
            ))}
            {googleTasks.length === 0 && (
              <p className="py-8 text-center text-xs text-slate-500">
                Click &ldquo;Sync Google Tasks&rdquo; to view and toggle tasks synced with your
                Google account.
              </p>
            )}
          </div>
        </div>
      </div>

      <ConfirmMutationModal
        request={confirmReq}
        busy={busy}
        onClose={() => setConfirmReq(null)}
      />
    </div>
  );
};
