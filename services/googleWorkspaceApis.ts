import firebaseConfig from '../firebase-applet-config.json';

export interface WorkspaceApiError {
  ok: false;
  error: string;
  needsChatAppConfig?: boolean;
  consoleSetupUrl?: string;
}

export type WorkspaceResult<T> =
  | {
      ok: true;
      data: T;
      error?: string;
      needsChatAppConfig?: boolean;
      consoleSetupUrl?: string;
    }
  | WorkspaceApiError;

const GOOGLE_CHAT_CONSOLE_URL = `https://console.cloud.google.com/apis/api/chat.googleapis.com/hangouts-chat?project=${firebaseConfig.projectId}`;

async function parseGoogleResponse<T>(res: Response): Promise<WorkspaceResult<T>> {
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = payload?.error?.message || payload?.message || `Google API HTTP ${res.status}`;
    const isChatAppNotFound =
      res.status === 404 && msg.toLowerCase().includes('chat app not found');
    return {
      ok: false,
      error: msg,
      needsChatAppConfig: isChatAppNotFound,
      consoleSetupUrl: isChatAppNotFound ? GOOGLE_CHAT_CONSOLE_URL : undefined,
    };
  }
  return { ok: true, data: payload as T };
}

/* ==================== 1. GOOGLE SHEETS API ==================== */

export interface GoogleSheetMetadata {
  spreadsheetId: string;
  title: string;
  spreadsheetUrl: string;
  sheetNames: string[];
}

export async function createGoogleSpreadsheet(
  token: string,
  title: string,
  tabTitles: string[] = ['Attendance', 'Students', 'Results', 'Daily_Analytics']
): Promise<WorkspaceResult<GoogleSheetMetadata>> {
  const res = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      properties: { title },
      sheets: tabTitles.map((t) => ({ properties: { title: t } })),
    }),
  });
  const parsed = await parseGoogleResponse<any>(res);
  if (!parsed.ok) return parsed;
  return {
    ok: true,
    data: {
      spreadsheetId: parsed.data.spreadsheetId,
      title: parsed.data.properties?.title || title,
      spreadsheetUrl:
        parsed.data.spreadsheetUrl ||
        `https://docs.google.com/spreadsheets/d/${parsed.data.spreadsheetId}`,
      sheetNames: (parsed.data.sheets || []).map((s: any) => s.properties?.title).filter(Boolean),
    },
  };
}

export async function getGoogleSpreadsheetMetadata(
  token: string,
  spreadsheetId: string
): Promise<WorkspaceResult<GoogleSheetMetadata>> {
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties.title`,
    {
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  const parsed = await parseGoogleResponse<any>(res);
  if (!parsed.ok) return parsed;
  return {
    ok: true,
    data: {
      spreadsheetId: parsed.data.spreadsheetId,
      title: parsed.data.properties?.title || 'Spreadsheet',
      spreadsheetUrl:
        parsed.data.spreadsheetUrl ||
        `https://docs.google.com/spreadsheets/d/${parsed.data.spreadsheetId}`,
      sheetNames: (parsed.data.sheets || []).map((s: any) => s.properties?.title).filter(Boolean),
    },
  };
}

export async function readGoogleSheetRange(
  token: string,
  spreadsheetId: string,
  range: string
): Promise<WorkspaceResult<string[][]>> {
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  const parsed = await parseGoogleResponse<any>(res);
  if (!parsed.ok) return parsed;
  return { ok: true, data: (parsed.data.values || []) as string[][] };
}

export async function writeGoogleSheetValues(
  token: string,
  spreadsheetId: string,
  sheetTabName: string,
  rows: (string | number)[][]
): Promise<WorkspaceResult<{ updatedRows: number; spreadsheetUrl: string }>> {
  const range = `${sheetTabName}!A1`;
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ range, majorDimension: 'ROWS', values: rows }),
    }
  );
  const parsed = await parseGoogleResponse<any>(res);
  if (!parsed.ok) return parsed;
  return {
    ok: true,
    data: {
      updatedRows: parsed.data.updatedRows || rows.length,
      spreadsheetUrl: `https://docs.google.com/spreadsheets/d/${spreadsheetId}`,
    },
  };
}

/* ==================== 2. GOOGLE CALENDAR API ==================== */

export interface GoogleCalendarItem {
  id: string;
  summary: string;
  description?: string;
  location?: string;
  start?: { date?: string; dateTime?: string };
  end?: { date?: string; dateTime?: string };
  htmlLink?: string;
  hangoutLink?: string;
}

export async function listGoogleCalendarEvents(
  token: string,
  calendarId = 'primary'
): Promise<WorkspaceResult<GoogleCalendarItem[]>> {
  const timeMin = new Date(Date.now() - 30 * 86400000).toISOString();
  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events?maxResults=50&singleEvents=true&orderBy=startTime&timeMin=${encodeURIComponent(timeMin)}`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  const parsed = await parseGoogleResponse<any>(res);
  if (!parsed.ok) return parsed;
  return { ok: true, data: (parsed.data.items || []) as GoogleCalendarItem[] };
}

export async function createGoogleCalendarEvent(
  token: string,
  calendarId = 'primary',
  event: {
    summary: string;
    description?: string;
    location?: string;
    startDate?: string;
    endDate?: string;
    startDateTime?: string;
    endDateTime?: string;
    withMeet?: boolean;
  }
): Promise<WorkspaceResult<GoogleCalendarItem>> {
  const body: any = {
    summary: event.summary,
    description: event.description || '',
    location: event.location || '',
    start: event.startDateTime
      ? { dateTime: event.startDateTime }
      : { date: event.startDate || new Date().toISOString().split('T')[0] },
    end: event.endDateTime
      ? { dateTime: event.endDateTime }
      : { date: event.endDate || event.startDate || new Date().toISOString().split('T')[0] },
  };
  if (event.withMeet) {
    body.conferenceData = {
      createRequest: {
        requestId: `eduos-meet-${Date.now()}`,
        conferenceSolutionKey: { type: 'hangoutsMeet' },
      },
    };
  }
  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events${event.withMeet ? '?conferenceDataVersion=1' : ''}`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    }
  );
  return parseGoogleResponse<GoogleCalendarItem>(res);
}

export async function deleteGoogleCalendarEvent(
  token: string,
  calendarId = 'primary',
  eventId: string
): Promise<WorkspaceResult<{ deleted: boolean }>> {
  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    }
  );
  if (res.status === 204 || res.ok) {
    return { ok: true, data: { deleted: true } };
  }
  return parseGoogleResponse<{ deleted: boolean }>(res);
}

/* ==================== 3. GOOGLE CHAT API ==================== */

export interface GoogleChatSpace {
  name: string;
  displayName?: string;
  spaceType?: string;
}

export interface GoogleChatMessage {
  name: string;
  text?: string;
  createTime?: string;
  sender?: { displayName?: string; name?: string; type?: string };
}

export async function listGoogleChatSpaces(
  token: string
): Promise<WorkspaceResult<GoogleChatSpace[]>> {
  const res = await fetch('https://chat.googleapis.com/v1/spaces?pageSize=25', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const parsed = await parseGoogleResponse<any>(res);
  if (!parsed.ok) return parsed;
  return { ok: true, data: (parsed.data.spaces || []) as GoogleChatSpace[] };
}

export async function createGoogleChatSpace(
  token: string,
  displayName: string
): Promise<WorkspaceResult<GoogleChatSpace>> {
  const res = await fetch('https://chat.googleapis.com/v1/spaces', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ spaceType: 'SPACE', displayName }),
  });
  return parseGoogleResponse<GoogleChatSpace>(res);
}

export async function listGoogleChatMessages(
  token: string,
  spaceName: string
): Promise<WorkspaceResult<GoogleChatMessage[]>> {
  const res = await fetch(
    `https://chat.googleapis.com/v1/${spaceName}/messages?pageSize=30`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  const parsed = await parseGoogleResponse<any>(res);
  if (!parsed.ok) return parsed;
  return { ok: true, data: (parsed.data.messages || []) as GoogleChatMessage[] };
}

export async function sendGoogleChatMessage(
  token: string,
  spaceName: string,
  text: string
): Promise<WorkspaceResult<GoogleChatMessage>> {
  const res = await fetch(`https://chat.googleapis.com/v1/${spaceName}/messages`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ text }),
  });
  return parseGoogleResponse<GoogleChatMessage>(res);
}

/* ==================== 4. GOOGLE TASKS API ==================== */

export interface GoogleTaskList {
  id: string;
  title: string;
}

export interface GoogleTaskItem {
  id: string;
  title: string;
  notes?: string;
  due?: string;
  status: 'needsAction' | 'completed';
}

export async function listGoogleTaskLists(
  token: string
): Promise<WorkspaceResult<GoogleTaskList[]>> {
  const res = await fetch('https://tasks.googleapis.com/tasks/v1/users/@me/lists', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const parsed = await parseGoogleResponse<any>(res);
  if (!parsed.ok) return parsed;
  return { ok: true, data: (parsed.data.items || []) as GoogleTaskList[] };
}

export async function listGoogleTasks(
  token: string,
  taskListId = '@default'
): Promise<WorkspaceResult<GoogleTaskItem[]>> {
  const res = await fetch(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(taskListId)}/tasks?showCompleted=true&maxResults=50`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  const parsed = await parseGoogleResponse<any>(res);
  if (!parsed.ok) return parsed;
  return { ok: true, data: (parsed.data.items || []) as GoogleTaskItem[] };
}

export async function createGoogleTask(
  token: string,
  taskListId = '@default',
  task: { title: string; notes?: string; dueIso?: string }
): Promise<WorkspaceResult<GoogleTaskItem>> {
  const res = await fetch(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(taskListId)}/tasks`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        title: task.title,
        notes: task.notes || '',
        due: task.dueIso,
      }),
    }
  );
  return parseGoogleResponse<GoogleTaskItem>(res);
}

export async function completeGoogleTask(
  token: string,
  taskListId: string,
  taskId: string,
  completed: boolean
): Promise<WorkspaceResult<GoogleTaskItem>> {
  const res = await fetch(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(taskListId)}/tasks/${encodeURIComponent(taskId)}`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        status: completed ? 'completed' : 'needsAction',
      }),
    }
  );
  return parseGoogleResponse<GoogleTaskItem>(res);
}

/* ==================== 5. GOOGLE CLASSROOM API ==================== */

export interface GoogleClassroomCourse {
  id: string;
  name: string;
  section?: string;
  room?: string;
  alternateLink?: string;
  courseState?: string;
}

export interface GoogleClassroomWork {
  id: string;
  title: string;
  description?: string;
  dueDate?: { year: number; month: number; day: number };
  maxPoints?: number;
  alternateLink?: string;
}

export interface GoogleClassroomMaterial {
  id: string;
  title: string;
  description?: string;
  alternateLink?: string;
  materials?: any[];
}

export interface GoogleClassroomAnnouncement {
  id: string;
  text: string;
  creationTime?: string;
  alternateLink?: string;
}

export async function listGoogleClassroomCourses(
  token: string
): Promise<WorkspaceResult<GoogleClassroomCourse[]>> {
  const res = await fetch('https://classroom.googleapis.com/v1/courses?pageSize=30', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const parsed = await parseGoogleResponse<any>(res);
  if (!parsed.ok) return parsed;
  return { ok: true, data: (parsed.data.courses || []) as GoogleClassroomCourse[] };
}

export async function listGoogleClassroomCourseWork(
  token: string,
  courseId: string
): Promise<WorkspaceResult<GoogleClassroomWork[]>> {
  const res = await fetch(
    `https://classroom.googleapis.com/v1/courses/${encodeURIComponent(courseId)}/courseWork`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  const parsed = await parseGoogleResponse<any>(res);
  if (!parsed.ok) return parsed;
  return { ok: true, data: (parsed.data.courseWork || []) as GoogleClassroomWork[] };
}

export async function createGoogleClassroomAnnouncement(
  token: string,
  courseId: string,
  text: string
): Promise<WorkspaceResult<GoogleClassroomAnnouncement>> {
  const res = await fetch(
    `https://classroom.googleapis.com/v1/courses/${encodeURIComponent(courseId)}/announcements`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ text }),
    }
  );
  return parseGoogleResponse<GoogleClassroomAnnouncement>(res);
}

export async function listGoogleClassroomMaterials(
  token: string,
  courseId: string
): Promise<WorkspaceResult<GoogleClassroomMaterial[]>> {
  const res = await fetch(
    `https://classroom.googleapis.com/v1/courses/${encodeURIComponent(courseId)}/courseWorkMaterials`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  const parsed = await parseGoogleResponse<any>(res);
  if (!parsed.ok) return parsed;
  return {
    ok: true,
    data: (parsed.data.courseWorkMaterial || []) as GoogleClassroomMaterial[],
  };
}

export async function listGoogleClassroomAnnouncements(
  token: string,
  courseId: string
): Promise<WorkspaceResult<GoogleClassroomAnnouncement[]>> {
  const res = await fetch(
    `https://classroom.googleapis.com/v1/courses/${encodeURIComponent(courseId)}/announcements`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  const parsed = await parseGoogleResponse<any>(res);
  if (!parsed.ok) return parsed;
  return {
    ok: true,
    data: (parsed.data.announcements || []) as GoogleClassroomAnnouncement[],
  };
}

/* ==================== 6. GOOGLE MEET API ==================== */

export interface GoogleMeetSpace {
  name: string;
  meetingUri: string;
  meetingCode: string;
}

export async function createGoogleMeetSpace(
  token: string
): Promise<WorkspaceResult<GoogleMeetSpace>> {
  const res = await fetch('https://meet.googleapis.com/v2/spaces', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      config: {
        accessType: 'TRUSTED',
      },
    }),
  });
  return parseGoogleResponse<GoogleMeetSpace>(res);
}
