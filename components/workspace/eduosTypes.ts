import {
  AcademicTask,
  Campus,
  ClassroomAnnouncement,
  ClassroomGradeEntry,
  ClassroomMaterialItem,
  Course,
  Department,
  Faculty,
  GoogleWorkspaceTenantConfig,
  InstituteEvent,
  LiveClass,
  UniversityChatChannel,
  UniversityChatMessage,
  WorkspaceSyncLog,
} from '../../types';

export interface EduOSWorkspaceProps {
  workspaceConfig: GoogleWorkspaceTenantConfig;
  activeHoliday: InstituteEvent | null;
  chatChannels: UniversityChatChannel[];
  chatMessages: UniversityChatMessage[];
  academicTasks: AcademicTask[];
  classroomAnnouncements: ClassroomAnnouncement[];
  classroomMaterials: ClassroomMaterialItem[];
  classroomGrades: ClassroomGradeEntry[];
  onUpdateWorkspaceConfig: (patch: Partial<GoogleWorkspaceTenantConfig>) => void;
  onAppendSyncLog: (log: Omit<WorkspaceSyncLog, 'id' | 'timestamp'>) => void;
  onWorkspaceConnected: (email: string) => void;
  onWorkspaceDisconnected: () => void;
  onNotifyHoliday: (ev: InstituteEvent) => void;
  onCreateChatChannel: (ch: UniversityChatChannel) => void;
  onSendChatMessage: (msg: UniversityChatMessage) => void;
  onLinkChannelGoogleSpace: (channelId: string, spaceName: string) => void;
  onAddAcademicTask: (task: AcademicTask) => void;
  onToggleTaskStatus: (
    taskId: string,
    studentId: string,
    nextStatus: 'pending' | 'in_progress' | 'completed'
  ) => void;
  onLinkTaskGoogle: (taskId: string, googleTaskId: string, googleTaskListId: string) => void;
  onLinkCourseClassroom: (
    courseId: string,
    gc: { id: string; name: string; link?: string }
  ) => void;
  onAddClassroomAnnouncement: (ann: ClassroomAnnouncement) => void;
  onAddClassroomMaterial: (mat: ClassroomMaterialItem) => void;
  onAddClassroomGrade: (grade: ClassroomGradeEntry) => void;
  onImportClassroomTasks: (tasks: AcademicTask[]) => void;
  onCreateMeetSession: (session: LiveClass) => void;
  onUpdateMeetSession: (sessionId: string, patch: Partial<LiveClass>) => void;
  onAddCalendarEvent: (ev: InstituteEvent) => void;
  onDeleteCalendarEvent: (eventId: string) => void;
  onMarkEventSynced: (eventId: string, googleCalendarEventId: string) => void;
  onImportGoogleEvents: (events: InstituteEvent[]) => void;
  onBroadcastNotification: (content: string) => void;
  onJoinMeetAndMarkAttendance?: (session: LiveClass) => void;
  onAddCampus?: (campus: Campus) => void;
  onAddFaculty?: (faculty: Faculty) => void;
  onAddDepartment?: (dept: Department) => void;
  onUpdateCourseHierarchy?: (courseId: string, patch: Partial<Course>) => void;
}
