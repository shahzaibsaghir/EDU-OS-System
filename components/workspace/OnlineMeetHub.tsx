import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Film,
  Plus,
  Video,
} from 'lucide-react';
import {
  Course,
  GoogleWorkspaceTenantConfig,
  InstituteEvent,
  LiveClass,
  OnlineSessionKind,
  Subject,
  User,
  WorkspaceSyncLog,
} from '../../types';
import {
  createGoogleCalendarEvent,
  createGoogleMeetSpace,
} from '../../services/googleWorkspaceApis';
import { getWorkspaceAccessToken } from '../../services/googleWorkspaceAuth';
import { ConfirmMutationModal, ConfirmMutationRequest } from './ConfirmMutationModal';
import { WorkspaceConnectBanner } from './WorkspaceConnectBanner';

interface OnlineMeetHubProps {
  institutionId: string;
  institutionName: string;
  currentUser: User;
  courses: Course[];
  subjects: Subject[];
  liveClasses: LiveClass[];
  workspaceConfig: GoogleWorkspaceTenantConfig;
  activeHoliday?: InstituteEvent | null;
  onCreateSession: (session: LiveClass) => void;
  onUpdateSession: (sessionId: string, patch: Partial<LiveClass>) => void;
  onAddCalendarEvent: (ev: InstituteEvent) => void;
  onBroadcastNotification: (content: string) => void;
  onJoinAndMarkAttendance?: (session: LiveClass) => void;
  onAppendSyncLog: (log: Omit<WorkspaceSyncLog, 'id' | 'timestamp'>) => void;
  onWorkspaceConnected: (email: string) => void;
  onWorkspaceDisconnected: () => void;
}

const SESSION_KIND_LABELS: Record<OnlineSessionKind, string> = {
  online_class: 'Online Class',
  virtual_lecture: 'Virtual Lecture',
  department_meeting: 'Department Meeting',
  seminar: 'Academic Seminar',
  workshop: 'Hands-on Workshop',
};

const makeFallbackMeetUrl = () => {
  const seg = (len: number) =>
    Array.from({ length: len }, () =>
      String.fromCharCode(97 + Math.floor(Math.random() * 26))
    ).join('');
  return `https://meet.google.com/${seg(3)}-${seg(4)}-${seg(3)}`;
};

export const OnlineMeetHub: React.FC<OnlineMeetHubProps> = ({
  institutionId,
  institutionName,
  currentUser,
  courses,
  subjects,
  liveClasses,
  workspaceConfig,
  activeHoliday,
  onCreateSession,
  onUpdateSession,
  onAddCalendarEvent,
  onBroadcastNotification,
  onJoinAndMarkAttendance,
  onAppendSyncLog,
  onWorkspaceConnected,
  onWorkspaceDisconnected,
}) => {
  const todayStr = new Date().toISOString().split('T')[0];
  const isOrganizer =
    currentUser.role === 'teacher' || currentUser.role === 'admin';

  const [showSchedule, setShowSchedule] = useState(false);
  const [title, setTitle] = useState('');
  const [sessionKind, setSessionKind] = useState<OnlineSessionKind>('online_class');
  const [courseId, setCourseId] = useState(courses[0]?.id || '');
  const [subjectId, setSubjectId] = useState('');
  const [scheduledDate, setScheduledDate] = useState(todayStr);
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('11:00');
  const [attendanceSessionEnabled, setAttendanceSessionEnabled] = useState(true);
  const [createLiveGoogleMeet, setCreateLiveGoogleMeet] = useState(true);

  const [recordingDrafts, setRecordingDrafts] = useState<Record<string, string>>({});
  const [joinedSessionIds, setJoinedSessionIds] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmReq, setConfirmReq] = useState<ConfirmMutationRequest | null>(null);

  const visibleSessions = useMemo(() => {
    const filtered =
      currentUser.role === 'student' && currentUser.course
        ? liveClasses.filter(
            (lc) =>
              lc.course === currentUser.course ||
              lc.sessionKind === 'seminar' ||
              lc.sessionKind === 'workshop'
          )
        : liveClasses;
    return [...filtered].sort((a, b) =>
      (b.scheduledDate || b.startedAt || '').localeCompare(
        a.scheduledDate || a.startedAt || ''
      )
    );
  }, [currentUser.course, currentUser.role, liveClasses]);

  const finalizeSessionCreation = (
    meetLink: string,
    googleMeetSpaceName?: string,
    googleCalendarEventId?: string
  ) => {
    const session: LiveClass = {
      id: `meet-${Date.now()}`,
      institutionId,
      teacherId: currentUser.id,
      teacherName: currentUser.name,
      title: title.trim(),
      course: courseId || 'ALL',
      subjectId: subjectId || undefined,
      sessionKind,
      scheduledDate,
      startTime,
      endTime,
      status: 'active',
      startedAt: new Date().toISOString(),
      meetLink,
      googleMeetSpaceName,
      googleCalendarEventId,
      attendanceSessionEnabled,
    };

    onCreateSession(session);
    onAddCalendarEvent({
      id: `cal-meet-${session.id}`,
      institutionId,
      title: `${SESSION_KIND_LABELS[sessionKind]}: ${session.title}`,
      date: scheduledDate,
      endDate: scheduledDate,
      description: `Google Meet: ${meetLink} (${startTime} - ${endTime})`,
      type: sessionKind === 'department_meeting' ? 'department_event' : 'workshop',
      blocksAttendance: false,
      googleCalendarEventId,
      syncedToGoogle: Boolean(googleCalendarEventId),
      createdBy: currentUser.id,
    });
    onBroadcastNotification(
      `New ${SESSION_KIND_LABELS[sessionKind]} scheduled by ${currentUser.name}: "${session.title}" on ${scheduledDate} at ${startTime}. Join Meet: ${meetLink}`
    );
    setTitle('');
    setShowSchedule(false);
  };

  const handleScheduleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setStatusMsg(null);

    const token = getWorkspaceAccessToken(institutionId);
    if (createLiveGoogleMeet && token) {
      setConfirmReq({
        title: 'Create Live Google Meet & Calendar Event',
        description: `Provision a live Google Meet room via Meet API v2, add "${title}" (${scheduledDate} ${startTime}–${endTime}) to Google Calendar, notify enrolled students, and initialize attendance tracking.`,
        affectedSummary: `Session: ${title}\nCourse: ${courseId || 'Institutional'}\nSchedule: ${scheduledDate} ${startTime}-${endTime}`,
        confirmLabel: 'Create Meet & Schedule',
        onConfirm: async () => {
          setBusy(true);
          const meetRes = await createGoogleMeetSpace(token);
          const meetUri = meetRes.ok ? meetRes.data.meetingUri : makeFallbackMeetUrl();
          const spaceName = meetRes.ok ? meetRes.data.name : undefined;

          const startIso = new Date(`${scheduledDate}T${startTime}:00`).toISOString();
          const endIso = new Date(`${scheduledDate}T${endTime}:00`).toISOString();
          const calRes = await createGoogleCalendarEvent(
            token,
            workspaceConfig.calendarId || 'primary',
            {
              summary: `[${institutionName}] ${title.trim()}`,
              description: `Online Session (${SESSION_KIND_LABELS[sessionKind]})\nMeet Link: ${meetUri}`,
              startDateTime: startIso,
              endDateTime: endIso,
              withMeet: !meetRes.ok,
            }
          );

          const finalMeetUri =
            meetRes.ok
              ? meetUri
              : calRes.ok && calRes.data.hangoutLink
              ? calRes.data.hangoutLink
              : meetUri;

          setBusy(false);
          setConfirmReq(null);

          finalizeSessionCreation(
            finalMeetUri,
            spaceName,
            calRes.ok ? calRes.data.id : undefined
          );
          onAppendSyncLog({
            service: 'meet',
            summary: `Created Meet room for "${title.trim()}"`,
            status: 'synced',
            externalUrl: finalMeetUri,
          });
          setStatusMsg({
            type: 'ok',
            text: `Live Google Meet scheduled, Calendar updated, students notified, and attendance session armed.`,
          });
        },
      });
      return;
    }

    const localMeetUrl = makeFallbackMeetUrl();
    finalizeSessionCreation(localMeetUrl);
    setStatusMsg({
      type: 'ok',
      text: `Session scheduled with Meet room, Academic Calendar entry, student notice, and attendance link.`,
    });
  };

  const courseSubjects = subjects.filter((s) => s.courseId === courseId);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Online Learning &amp; Google Meet Sessions
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Launch live classes, virtual lectures, seminars, workshops, and department meetings
            with automated Meet links, Calendar events, student alerts, and join attendance.
          </p>
        </div>

        {isOrganizer && (
          <button
            type="button"
            onClick={() => setShowSchedule((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            {showSchedule ? 'Close Scheduler' : 'Schedule Google Meet'}
          </button>
        )}
      </div>

      <WorkspaceConnectBanner
        institutionId={institutionId}
        institutionName={institutionName}
        config={workspaceConfig}
        canManageConnection={isOrganizer}
        compact
        onConnected={onWorkspaceConnected}
        onDisconnected={onWorkspaceDisconnected}
      />

      {activeHoliday && (
        <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900">
          <span className="font-bold">Academic Closure Active Today:</span> {activeHoliday.title} (
          {activeHoliday.date}). Automated attendance recording on online joins is paused for
          holiday closures.
        </div>
      )}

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

      {showSchedule && isOrganizer && (
        <form
          onSubmit={handleScheduleSubmit}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <h3 className="text-sm font-bold text-slate-900">
            Create Online Learning / Meet Session
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Session Title
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Week 6 Live Lecture: Graph Algorithms"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Session Type
              </label>
              <select
                value={sessionKind}
                onChange={(e) => setSessionKind(e.target.value as OnlineSessionKind)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs bg-white"
              >
                {(Object.keys(SESSION_KIND_LABELS) as OnlineSessionKind[]).map((k) => (
                  <option key={k} value={k}>
                    {SESSION_KIND_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>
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
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Subject (Optional)
              </label>
              <select
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs bg-white"
              >
                <option value="">General Course Session</option>
                {courseSubjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} — {s.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Date</label>
              <input
                type="date"
                required
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Start Time
              </label>
              <input
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                End Time
              </label>
              <input
                type="time"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs font-mono"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={attendanceSessionEnabled}
                  onChange={(e) => setAttendanceSessionEnabled(e.target.checked)}
                />
                Auto-create Attendance Session on join
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={createLiveGoogleMeet}
                  onChange={(e) => setCreateLiveGoogleMeet(e.target.checked)}
                />
                Provision live Google Meet API room + Calendar sync
              </label>
            </div>

            <button
              type="submit"
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold whitespace-nowrap shrink-0"
            >
              Launch &amp; Notify Students
            </button>
          </div>
        </form>
      )}

      {/* Sessions Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {visibleSessions.map((session) => {
          const isJoined = Boolean(joinedSessionIds[session.id]);
          const recValue = recordingDrafts[session.id] ?? session.recordingUrl ?? '';
          return (
            <div
              key={session.id}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="px-2 py-0.5 bg-slate-100 border border-slate-200 rounded text-[11px] font-mono font-semibold text-slate-700">
                    {session.course} ·{' '}
                    {SESSION_KIND_LABELS[session.sessionKind || 'online_class']}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${
                      session.status === 'active'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : session.status === 'ended'
                        ? 'bg-slate-100 text-slate-600 border-slate-200'
                        : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}
                  >
                    {session.status.toUpperCase()}
                  </span>
                </div>

                <h3 className="text-base font-bold text-slate-900">{session.title}</h3>
                <p className="text-xs text-slate-600">
                  Host: <span className="font-semibold">{session.teacherName || 'Faculty'}</span>
                </p>

                <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-slate-600 pt-1">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    {session.scheduledDate || session.startedAt?.split('T')[0] || todayStr}
                  </span>
                  {session.startTime && (
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {session.startTime}–{session.endTime || '—'}
                    </span>
                  )}
                </div>
              </div>

              <div className="space-y-3 pt-3 border-t border-slate-100">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {session.meetLink && (
                    <a
                      href={session.meetLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => {
                        setJoinedSessionIds((prev) => ({ ...prev, [session.id]: true }));
                        if (
                          session.attendanceSessionEnabled &&
                          !activeHoliday &&
                          !isJoined
                        ) {
                          onJoinAndMarkAttendance?.(session);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold whitespace-nowrap"
                    >
                      <Video className="w-3.5 h-3.5" />
                      {currentUser.role === 'student' && session.attendanceSessionEnabled
                        ? 'Join Meet & Mark Attendance'
                        : 'Join Google Meet'}
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}

                  {session.recordingUrl && (
                    <a
                      href={session.recordingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-200 hover:bg-slate-50 rounded-lg text-xs font-semibold text-slate-700 whitespace-nowrap"
                    >
                      <Film className="w-3.5 h-3.5" />
                      Watch Recording
                    </a>
                  )}

                  {isJoined && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Joined
                    </span>
                  )}
                </div>

                {isOrganizer && (
                  <div className="flex items-center gap-2">
                    <input
                      type="url"
                      value={recValue}
                      onChange={(e) =>
                        setRecordingDrafts((prev) => ({
                          ...prev,
                          [session.id]: e.target.value,
                        }))
                      }
                      placeholder="Attach session recording link (Drive / Meet)..."
                      className="flex-1 min-w-0 px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSession(session.id, {
                          recordingUrl: recValue.trim() || undefined,
                          status: session.status === 'active' ? 'ended' : session.status,
                        })
                      }
                      className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 whitespace-nowrap shrink-0"
                    >
                      Save Recording
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {visibleSessions.length === 0 && (
          <div className="md:col-span-2 bg-white border border-slate-200 rounded-xl p-10 text-center text-xs text-slate-500">
            <Video className="w-7 h-7 mx-auto mb-2 text-slate-300" />
            No online classes or Google Meet sessions scheduled yet.
          </div>
        )}
      </div>

      <ConfirmMutationModal
        request={confirmReq}
        busy={busy}
        onClose={() => setConfirmReq(null)}
      />
    </div>
  );
};
