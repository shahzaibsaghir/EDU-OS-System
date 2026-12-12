import React, { useMemo, useState } from 'react';
import {
  Ban,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  CloudUpload,
  Download,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  AcademicEventType,
  Department,
  Faculty,
  GoogleWorkspaceTenantConfig,
  InstituteEvent,
  WorkspaceSyncLog,
} from '../../types';
import {
  createGoogleCalendarEvent,
  deleteGoogleCalendarEvent,
  listGoogleCalendarEvents,
} from '../../services/googleWorkspaceApis';
import { getWorkspaceAccessToken } from '../../services/googleWorkspaceAuth';
import { isHolidayEvent } from '../../utils/attendanceIntelligence';
import { ConfirmMutationModal, ConfirmMutationRequest } from './ConfirmMutationModal';
import { WorkspaceConnectBanner } from './WorkspaceConnectBanner';

interface AcademicCalendarHubProps {
  institutionId: string;
  institutionName: string;
  events: InstituteEvent[];
  faculties: Faculty[];
  departments: Department[];
  workspaceConfig: GoogleWorkspaceTenantConfig;
  canManageCalendar: boolean;
  currentUserId: string;
  onAddEvent: (ev: InstituteEvent) => void;
  onDeleteEvent: (id: string) => void;
  onMarkEventSynced: (id: string, googleCalendarEventId: string) => void;
  onImportGoogleEvents: (items: InstituteEvent[]) => void;
  onNotifyHoliday?: (ev: InstituteEvent) => void;
  onAppendSyncLog: (log: Omit<WorkspaceSyncLog, 'id' | 'timestamp'>) => void;
  onWorkspaceConnected: (email: string) => void;
  onWorkspaceDisconnected: () => void;
}

const EVENT_TYPE_META: Record<
  AcademicEventType,
  { label: string; badgeClass: string; blocksByDefault: boolean }
> = {
  public_holiday: {
    label: 'Public Holiday',
    badgeClass: 'bg-red-50 text-red-700 border-red-200',
    blocksByDefault: true,
  },
  national_holiday: {
    label: 'National Holiday',
    badgeClass: 'bg-red-50 text-red-700 border-red-200',
    blocksByDefault: true,
  },
  university_closure: {
    label: 'University Closure',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
    blocksByDefault: true,
  },
  exam_week: {
    label: 'Exam Week',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    blocksByDefault: false,
  },
  convocation: {
    label: 'Convocation',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    blocksByDefault: false,
  },
  festival: {
    label: 'Cultural Festival',
    badgeClass: 'bg-teal-50 text-teal-700 border-teal-200',
    blocksByDefault: false,
  },
  admissions: {
    label: 'Admissions Window',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
    blocksByDefault: false,
  },
  department_event: {
    label: 'Department Event',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    blocksByDefault: false,
  },
  holiday: {
    label: 'Holiday',
    badgeClass: 'bg-red-50 text-red-700 border-red-200',
    blocksByDefault: true,
  },
  exam: {
    label: 'Exam',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    blocksByDefault: false,
  },
  workshop: {
    label: 'Workshop',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
    blocksByDefault: false,
  },
  other: {
    label: 'Other Academic Event',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
    blocksByDefault: false,
  },
};

export const AcademicCalendarHub: React.FC<AcademicCalendarHubProps> = ({
  institutionId,
  institutionName,
  events,
  faculties,
  departments,
  workspaceConfig,
  canManageCalendar,
  currentUserId,
  onAddEvent,
  onDeleteEvent,
  onMarkEventSynced,
  onImportGoogleEvents,
  onNotifyHoliday,
  onAppendSyncLog,
  onWorkspaceConnected,
  onWorkspaceDisconnected,
}) => {
  const todayStr = new Date().toISOString().split('T')[0];
  const [cursorDate, setCursorDate] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [filterType, setFilterType] = useState<string>('all');
  const [showCreateForm, setShowCreateForm] = useState(false);

  const [title, setTitle] = useState('');
  const [eventType, setEventType] = useState<AcademicEventType>('public_holiday');
  const [startDate, setStartDate] = useState(todayStr);
  const [endDate, setEndDate] = useState(todayStr);
  const [facultyId, setFacultyId] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [description, setDescription] = useState('');
  const [blocksAttendance, setBlocksAttendance] = useState(true);
  const [alsoPushGoogle, setAlsoPushGoogle] = useState(false);

  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmReq, setConfirmReq] = useState<ConfirmMutationRequest | null>(null);

  const year = cursorDate.getFullYear();
  const month = cursorDate.getMonth();
  const monthLabel = cursorDate.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOffset = new Date(year, month, 1).getDay();

  const filteredEvents = useMemo(() => {
    return events
      .filter((ev) => (filterType === 'all' ? true : ev.type === filterType))
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [events, filterType]);

  const eventsForDay = (dayNum: number) => {
    const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
    return filteredEvents.filter((ev) => {
      const end = ev.endDate || ev.date;
      return iso >= ev.date && iso <= end;
    });
  };

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !startDate) return;

    const newEv: InstituteEvent = {
      id: `evt-${Date.now()}`,
      institutionId,
      title: title.trim(),
      date: startDate,
      endDate: endDate >= startDate ? endDate : startDate,
      type: eventType,
      description: description.trim() || `${EVENT_TYPE_META[eventType].label} scheduled for ${institutionName}.`,
      blocksAttendance: blocksAttendance || EVENT_TYPE_META[eventType].blocksByDefault,
      facultyId: facultyId || undefined,
      departmentId: departmentId || undefined,
      createdBy: currentUserId,
    };

    const token = getWorkspaceAccessToken(institutionId);
    if (alsoPushGoogle && token) {
      setConfirmReq({
        title: 'Publish Event to Google Calendar',
        description: `Create "${newEv.title}" on your institution's Google Calendar (${workspaceConfig.calendarId || 'primary'}) and broadcast academic notice locally?`,
        affectedSummary: `Date: ${newEv.date} to ${newEv.endDate}\nAttendance Blocked: ${newEv.blocksAttendance ? 'Yes (Holiday/Closure)' : 'No'}`,
        confirmLabel: 'Create & Sync Event',
        onConfirm: async () => {
          setBusy(true);
          const nextDay = new Date(`${newEv.endDate || newEv.date}T00:00:00`);
          nextDay.setDate(nextDay.getDate() + 1);
          const exclusiveEnd = nextDay.toISOString().split('T')[0];

          const res = await createGoogleCalendarEvent(token, workspaceConfig.calendarId || 'primary', {
            summary: `[${institutionName}] ${newEv.title}`,
            description: newEv.description,
            startDate: newEv.date,
            endDate: exclusiveEnd,
          });
          setBusy(false);
          setConfirmReq(null);
          if (res.ok) {
            const syncedEv: InstituteEvent = {
              ...newEv,
              googleCalendarEventId: res.data.id,
              syncedToGoogle: true,
            };
            onAddEvent(syncedEv);
            if (isHolidayEvent(syncedEv)) onNotifyHoliday?.(syncedEv);
            onAppendSyncLog({
              service: 'calendar',
              summary: `Published "${newEv.title}" to Google Calendar`,
              status: 'synced',
              externalUrl: res.data.htmlLink,
            });
            setStatusMsg({ type: 'ok', text: `Created "${newEv.title}" and synced to Google Calendar.` });
          } else {
            onAddEvent(newEv);
            if (isHolidayEvent(newEv)) onNotifyHoliday?.(newEv);
            setStatusMsg({
              type: 'err',
              text: `Saved locally, but Google Calendar sync failed: ${res.error}`,
            });
          }
          setTitle('');
          setDescription('');
          setShowCreateForm(false);
        },
      });
      return;
    }

    onAddEvent(newEv);
    if (isHolidayEvent(newEv)) {
      onNotifyHoliday?.(newEv);
    }
    setStatusMsg({
      type: 'ok',
      text: isHolidayEvent(newEv)
        ? `"${newEv.title}" saved. Campus users notified and attendance blocked on closed dates.`
        : `"${newEv.title}" added to the academic calendar.`,
    });
    setTitle('');
    setDescription('');
    setShowCreateForm(false);
  };

  const handleImportFromGoogle = async () => {
    setStatusMsg(null);
    const token = getWorkspaceAccessToken(institutionId);
    if (!token) {
      setStatusMsg({ type: 'err', text: 'Connect Google Workspace first to import calendar events.' });
      return;
    }
    setBusy(true);
    const res = await listGoogleCalendarEvents(token, workspaceConfig.calendarId || 'primary');
    setBusy(false);
    if (!res.ok) {
      setStatusMsg({ type: 'err', text: res.error });
      return;
    }
    const existingGoogleIds = new Set(events.map((e) => e.googleCalendarEventId).filter(Boolean));
    const imported: InstituteEvent[] = res.data
      .filter((g) => !existingGoogleIds.has(g.id))
      .map((g) => {
        const rawStart = g.start?.date || (g.start?.dateTime ? g.start.dateTime.split('T')[0] : todayStr);
        const summaryLower = (g.summary || '').toLowerCase();
        const inferredType: AcademicEventType = summaryLower.includes('holiday')
          ? 'public_holiday'
          : summaryLower.includes('exam')
          ? 'exam_week'
          : 'department_event';
        return {
          id: `gcal-${g.id}`,
          institutionId,
          title: g.summary || 'Google Calendar Event',
          date: rawStart,
          endDate: rawStart,
          description: g.description || 'Imported from Google Calendar.',
          type: inferredType,
          blocksAttendance: inferredType === 'public_holiday',
          googleCalendarEventId: g.id,
          syncedToGoogle: true,
        };
      });

    if (imported.length > 0) {
      onImportGoogleEvents(imported);
    }
    onAppendSyncLog({
      service: 'calendar',
      summary: `Imported ${imported.length} events from Google Calendar`,
      status: 'synced',
    });
    setStatusMsg({
      type: 'ok',
      text:
        imported.length > 0
          ? `Imported ${imported.length} new event(s) from Google Calendar.`
          : 'Google Calendar is already up to date with EduOS.',
    });
  };

  const requestPushSingleEvent = (ev: InstituteEvent) => {
    const token = getWorkspaceAccessToken(institutionId);
    if (!token) {
      setStatusMsg({ type: 'err', text: 'Connect Google Workspace first to push events.' });
      return;
    }
    setConfirmReq({
      title: 'Push Academic Event to Google Calendar',
      description: `Add "${ev.title}" (${ev.date}) to your connected Google Calendar.`,
      affectedSummary: `Event: ${ev.title}\nDate: ${ev.date}`,
      confirmLabel: 'Push to Google Calendar',
      onConfirm: async () => {
        setBusy(true);
        const nextDay = new Date(`${ev.endDate || ev.date}T00:00:00`);
        nextDay.setDate(nextDay.getDate() + 1);
        const res = await createGoogleCalendarEvent(token, workspaceConfig.calendarId || 'primary', {
          summary: `[${institutionName}] ${ev.title}`,
          description: ev.description,
          startDate: ev.date,
          endDate: nextDay.toISOString().split('T')[0],
        });
        setBusy(false);
        setConfirmReq(null);
        if (!res.ok) {
          setStatusMsg({ type: 'err', text: res.error });
          return;
        }
        onMarkEventSynced(ev.id, res.data.id);
        onAppendSyncLog({
          service: 'calendar',
          summary: `Pushed "${ev.title}"`,
          status: 'synced',
          externalUrl: res.data.htmlLink,
        });
        setStatusMsg({ type: 'ok', text: `"${ev.title}" pushed to Google Calendar.` });
      },
    });
  };

  const requestDeleteEvent = (ev: InstituteEvent) => {
    const token = getWorkspaceAccessToken(institutionId);
    if (ev.googleCalendarEventId && token) {
      setConfirmReq({
        title: 'Delete Synced Calendar Event',
        description: `Remove "${ev.title}" from both EduOS and Google Calendar?`,
        destructive: true,
        confirmLabel: 'Delete Event',
        onConfirm: async () => {
          setBusy(true);
          await deleteGoogleCalendarEvent(
            token,
            workspaceConfig.calendarId || 'primary',
            ev.googleCalendarEventId!
          );
          setBusy(false);
          setConfirmReq(null);
          onDeleteEvent(ev.id);
          setStatusMsg({ type: 'ok', text: `Deleted "${ev.title}".` });
        },
      });
      return;
    }
    onDeleteEvent(ev.id);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Academic Calendar &amp; Holiday Governance
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Schedule holidays, closures, exam weeks, convocations, and department events.
            Closed dates automatically block campus attendance sessions.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <button
            type="button"
            onClick={handleImportFromGoogle}
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Pull Google Calendar
          </button>
          {canManageCalendar && (
            <button
              type="button"
              onClick={() => setShowCreateForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              {showCreateForm ? 'Close Form' : 'New Academic Event'}
            </button>
          )}
        </div>
      </div>

      <WorkspaceConnectBanner
        institutionId={institutionId}
        institutionName={institutionName}
        config={workspaceConfig}
        canManageConnection={canManageCalendar}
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

      {showCreateForm && canManageCalendar && (
        <form
          onSubmit={handleCreateEvent}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <h3 className="text-sm font-bold text-slate-900">Publish Academic Calendar Event</h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Event Title
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Winter Break Closure / Midterm Exam Week"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Category
              </label>
              <select
                value={eventType}
                onChange={(e) => {
                  const nextType = e.target.value as AcademicEventType;
                  setEventType(nextType);
                  setBlocksAttendance(EVENT_TYPE_META[nextType].blocksByDefault);
                }}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs bg-white"
              >
                <option value="public_holiday">Public Holiday</option>
                <option value="national_holiday">National Holiday</option>
                <option value="university_closure">University Closure</option>
                <option value="exam_week">Exam Week</option>
                <option value="convocation">Convocation</option>
                <option value="festival">Cultural Festival</option>
                <option value="admissions">Admissions Window</option>
                <option value="department_event">Department Event</option>
              </select>
            </div>
            <div className="flex items-end">
              <label className="flex items-center gap-2 px-3 py-2 w-full bg-red-50 border border-red-200 rounded-lg text-xs font-semibold text-red-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={blocksAttendance}
                  onChange={(e) => setBlocksAttendance(e.target.checked)}
                />
                Block Attendance
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Start Date
              </label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                End Date
              </label>
              <input
                type="date"
                required
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Faculty Scope (Optional)
              </label>
              <select
                value={facultyId}
                onChange={(e) => setFacultyId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs bg-white"
              >
                <option value="">All Faculties</option>
                {faculties.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Department Scope (Optional)
              </label>
              <select
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs bg-white"
              >
                <option value="">All Departments</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-center">
            <div className="md:col-span-3">
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Official notice or instructions sent to students, teachers, and parents..."
                className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs"
              />
            </div>
            <div className="flex items-center justify-end gap-3">
              <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer whitespace-nowrap">
                <input
                  type="checkbox"
                  checked={alsoPushGoogle}
                  onChange={(e) => setAlsoPushGoogle(e.target.checked)}
                />
                Sync Google Calendar
              </label>
              <button
                type="submit"
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold whitespace-nowrap shrink-0"
              >
                Publish Event
              </button>
            </div>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Monthly Grid */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <CalendarIcon className="w-4 h-4 text-slate-600" />
              {monthLabel}
            </h3>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setCursorDate(new Date(year, month - 1, 1))}
                className="p-1.5 border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-700"
                aria-label="Previous month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setCursorDate(new Date(year, month + 1, 1))}
                className="p-1.5 border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-700"
                aria-label="Next month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-500 mb-2">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: firstDayOffset }).map((_, i) => (
              <div key={`empty-${i}`} className="h-20 bg-slate-50/60 rounded-lg" />
            ))}
            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const dayNum = idx + 1;
              const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
              const dayEvents = eventsForDay(dayNum);
              const isToday = iso === todayStr;
              const hasHoliday = dayEvents.some(isHolidayEvent);

              return (
                <div
                  key={dayNum}
                  className={`h-20 p-1.5 rounded-lg border flex flex-col justify-between overflow-hidden ${
                    hasHoliday
                      ? 'bg-red-50/40 border-red-200'
                      : isToday
                      ? 'bg-slate-900/5 border-slate-900'
                      : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-xs font-mono tabular-nums font-bold ${
                        isToday ? 'text-slate-900 underline' : 'text-slate-700'
                      }`}
                    >
                      {dayNum}
                    </span>
                    {hasHoliday && (
                      <span title="Attendance Blocked">
                        <Ban className="w-3 h-3 text-red-600" />
                      </span>
                    )}
                  </div>
                  <div className="space-y-0.5 overflow-hidden">
                    {dayEvents.slice(0, 2).map((ev) => (
                      <div
                        key={ev.id}
                        className={`px-1 py-0.5 rounded text-[10px] font-semibold truncate border ${
                          (EVENT_TYPE_META[ev.type] || EVENT_TYPE_META.other).badgeClass
                        }`}
                        title={ev.title}
                      >
                        {ev.title}
                      </div>
                    ))}
                    {dayEvents.length > 2 && (
                      <div className="text-[10px] font-mono text-slate-500">
                        +{dayEvents.length - 2} more
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Upcoming Agenda */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <h3 className="text-sm font-bold text-slate-900">Academic Schedule</h3>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs bg-white text-slate-700"
            >
              <option value="all">All Categories</option>
              <option value="public_holiday">Public Holidays</option>
              <option value="national_holiday">National Holidays</option>
              <option value="university_closure">University Closures</option>
              <option value="exam_week">Exam Weeks</option>
              <option value="convocation">Convocations</option>
              <option value="festival">Festivals</option>
              <option value="admissions">Admissions</option>
              <option value="department_event">Department Events</option>
            </select>
          </div>

          <div className="divide-y divide-slate-100 overflow-y-auto max-h-[470px] mt-2">
            {filteredEvents.map((ev) => {
              const meta = EVENT_TYPE_META[ev.type] || EVENT_TYPE_META.other;
              const holidayBlocked = isHolidayEvent(ev);
              return (
                <div key={ev.id} className="py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-mono tabular-nums font-bold text-slate-800">
                        {ev.date}
                        {ev.endDate && ev.endDate !== ev.date ? ` → ${ev.endDate}` : ''}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                      {holidayBlocked && (
                        <span className="text-[10px] font-semibold text-red-700">
                          Attendance Blocked
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-bold text-slate-900">{ev.title}</p>
                    <p className="text-xs text-slate-600">{ev.description}</p>
                  </div>

                  {canManageCalendar && (
                    <div className="flex items-center gap-1 shrink-0">
                      {!ev.syncedToGoogle && (
                        <button
                          type="button"
                          onClick={() => requestPushSingleEvent(ev)}
                          title="Push to Google Calendar"
                          className="p-1.5 border border-slate-200 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                        >
                          <CloudUpload className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => requestDeleteEvent(ev)}
                        title="Delete event"
                        className="p-1.5 border border-slate-200 rounded-lg text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
            {filteredEvents.length === 0 && (
              <p className="py-12 text-center text-xs text-slate-500">
                No academic events match this filter.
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
