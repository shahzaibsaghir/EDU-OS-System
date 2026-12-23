
export type Role = 'super_admin' | 'admin' | 'teacher' | 'staff' | 'student' | 'parent' | 'applicant' | 'guest';
export type UserStatus = 'active' | 'withdrawn' | 'on-leave';

export type InstitutionType =
  | 'Public University'
  | 'Private University'
  | 'Affiliated College'
  | 'Institute'
  | 'Training Center';

export type InstitutionStatus = 'active' | 'suspended';

export interface Campus {
  id: string;
  name: string;
  city: string;
}

export interface Faculty {
  id: string;
  name: string;
  code: string;
  campusId?: string;
  deanName?: string;
}

export interface Department {
  id: string;
  facultyId: string;
  name: string;
  code: string;
  headName?: string;
}

export type SubscriptionPlanTier =
  | 'Starter'
  | 'Institutional'
  | 'Enterprise Multi-Campus'
  | 'National Network';

export type SubscriptionStatus = 'active' | 'trial' | 'past_due' | 'suspended';

export interface InstitutionSubscription {
  plan: SubscriptionPlanTier;
  billingCycle: 'Annual' | 'Monthly' | 'Pilot';
  status: SubscriptionStatus;
  maxStudents: number;
  maxCampuses: number;
  monthlyFeeUsd: number;
  renewalDate: string;
  aiSuiteEnabled: boolean;
  biometricsEnabled: boolean;
}

export interface Institution {
  id: string;
  name: string;
  shortCode: string;
  type: InstitutionType;
  city: string;
  officialDomain?: string;
  status?: InstitutionStatus;
  campuses: Campus[];
  faculties?: Faculty[];
  departments?: Department[];
  subscription?: InstitutionSubscription;
}

export interface InstitutionRequest {
  id: string;
  institutionName: string;
  shortCode: string;
  type: InstitutionType;
  officialDomain: string;
  accreditationRef: string;
  city: string;
  campusCount: number;
  adminName: string;
  adminEmail: string;
  adminPhone: string;
  proposedUsername: string;
  proposedPassword: string;
  notes?: string;
  status: 'pending' | 'approved' | 'rejected';
  submittedAt: string;
  reviewedAt?: string;
  rejectionReason?: string;
}

export interface SalesInquiry {
  id: string;
  kind: 'demo' | 'sales';
  fullName: string;
  workEmail: string;
  phone: string;
  institutionName: string;
  institutionType: InstitutionType;
  estimatedStudents: string;
  preferredDate?: string;
  message: string;
  status: 'new' | 'scheduled' | 'contacted';
  submittedAt: string;
}

export interface PlatformAuditEntry {
  id: string;
  actor: string;
  action: string;
  target: string;
  timestamp: string;
}

export type AttendanceHubTokenScope =
  | 'gate_entry'
  | 'gate_exit'
  | 'classroom_kiosk'
  | 'all_checkpoints';

export interface AttendanceHubTokenRecord {
  id: string;
  institutionId: string;
  institutionName: string;
  campusId: string;
  campusName: string;
  hubName: string;
  scope: AttendanceHubTokenScope;
  tokenPrefix: string;
  status: 'active' | 'revoked';
  createdBy: string;
  createdAt: string;
  expiresAt: string;
}

export interface PlatformAuthAuditEntry {
  id: string;
  event:
    | 'LOGIN_SUCCESS'
    | 'TOTP_ENROLLED'
    | 'TOTP_RESET'
    | 'RECOVERY_CODE_USED'
    | 'RECOVERY_CODES_REGENERATED'
    | 'GLOBAL_SETTINGS_UPDATED'
    | 'LOGOUT'
    | 'INITIAL_SETUP';
  username: string;
  ip: string;
  userAgent: string;
  timestamp: string;
}

export interface PlatformFailedAttempt {
  id: string;
  step: 'PIN' | 'TOTP' | 'RECOVERY' | 'LOCKOUT';
  ip: string;
  usernameAttempted?: string;
  reason: string;
  userAgent: string;
  timestamp: string;
}

export interface PlatformRecoveryCodeInfo {
  id: string;
  label: string;
  hint: string;
  used: boolean;
  usedAt?: string;
}

export interface PlatformGlobalSettings {
  platformName: string;
  supportEmail: string;
  maintenanceMode: boolean;
  maintenanceBanner: string;
  allowPublicInstitutionRequests: boolean;
  requireAccreditationVerification: boolean;
  defaultExpectedArrivalTime: string;
  defaultGracePeriodMinutes: number;
  maxFailedLoginAttempts: number;
  lockoutDurationMinutes: number;
  enforceBiometricGateConfidence: number;
  globalAiAssistantEnabled: boolean;
  globalBiometricsEnabled: boolean;
  updatedAt?: string;
  updatedBy?: string;
}

export interface AttendanceHubDevice {
  id: string;
  institutionId: string;
  campusId: string;
  tokenId: string;
  hubName: string;
  deviceSerial: string;
  locationName: string;
  checkpointType: AttendanceHubTokenScope;
  firmwareVersion?: string;
  status: 'online' | 'offline' | 'revoked';
  registeredAt: string;
  lastSyncAt?: string;
  lastScanAt?: string;
  totalScansProcessed: number;
}

export type CameraType = 'main_gate' | 'exit_gate' | 'classroom' | 'faculty';

export type CameraStatus = 'online' | 'offline' | 'degraded' | 'maintenance' | 'disabled';

export type CameraHealthSource =
  | 'hub_heartbeat'
  | 'admin_action'
  | 'watchdog_timeout'
  | 'scan_activity';

export interface CameraDevice {
  id: string;
  institutionId: string;
  hubId: string;
  cameraName: string;
  cameraType: CameraType;
  cameraIp: string;
  cameraLocation: string;
  building: string;
  floor: string;
  room: string;
  status: CameraStatus;
  lastSeenAt?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface CameraHealthLog {
  id: string;
  institutionId: string;
  hubId: string;
  cameraId: string;
  status: CameraStatus | 'error';
  source: CameraHealthSource;
  latencyMs?: number;
  fps?: number;
  packetLossPct?: number;
  streamResolution?: string;
  errorCode?: string;
  message?: string;
  recordedAt: string;
}

export interface CameraAssignment {
  id: string;
  institutionId: string;
  cameraId: string;
  assignmentScope: CameraType;
  campusId?: string;
  facultyId?: string;
  departmentId?: string;
  courseId?: string;
  subjectId?: string;
  timetableEntryId?: string;
  checkpointLabel: string;
  scheduleDays?: string[];
  startTime?: string;
  endTime?: string;
  isActive: boolean;
  assignedBy?: string;
  createdAt: string;
  updatedAt?: string;
}


export interface User {
  id: string;
  institutionId?: string;
  campusId?: string;
  name: string;
  email: string;
  role: Role;
  password?: string;
  rollNo?: string;
  shift?: string;
  course?: string; // Links to Course.id
  semester?: string;
  phone?: string;
  parentPhone?: string;
  parentEmail?: string;
  fatherName?: string;
  motherName?: string;
  emergencyContact?: string;
  parentPassword?: string;
  pic?: string;
  faceToken?: string;
  faceDescriptor?: string; // JSON string of the 128-float array
  courseStartDate?: string; // ISO Date string
  courseEndDate?: string; // ISO Date string
  isCertRequested?: boolean;
  lastIp?: string;
  profileComplete?: boolean;
  status?: UserStatus;
  facultyId?: string;
  departmentId?: string;
  linkedStudentIds?: string[];
  hasPassword?: boolean;
  hasParentPassword?: boolean;
}

export interface Course {
  id: string;
  institutionId?: string;
  facultyId?: string;
  departmentId?: string;
  programLevel?: string;
  semesters?: string[];
  title: string; // e.g., "BSCS", "BBA"
  code: string;
  googleClassroomId?: string;
  googleClassroomName?: string;
  googleClassroomLink?: string;
  syllabusOutline?: string;
}

export interface Subject {
  id: string;
  institutionId?: string;
  departmentId?: string;
  courseId: string;
  title: string; // e.g., "Web Engineering"
  code: string;  // e.g., "CS-101"
  semester: string; // e.g., "1st", "2nd", etc.
  courseOutline?: string;
}

export interface TimetableEntry {
  id: string;
  institutionId?: string;
  campusId?: string;
  courseId: string;
  subjectId: string;
  teacherId?: string;
  classroom?: string;
  day: string; // "Monday", etc.
  startTime: string; // "09:00"
  endTime: string;   // "10:00"
}

export interface LeaveRequest {
  id: string;
  institutionId?: string;
  userId: string;
  type: 'sick' | 'casual' | 'emergency';
  startDate: string;
  endDate: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  appliedOn: string;
}

export interface AuthLog {
  id: string;
  institutionId?: string;
  userId: string;
  userName: string;
  action: 'signup' | 'login';
  timestamp: string;
  ip: string;
  role: Role;
}

export type VerificationMethod = 'facial_recognition' | 'qr_code' | 'teacher_verification';

export type CheckpointType = 'gate_entry' | 'gate_exit' | 'classroom' | 'lab' | 'library';

export interface AttendanceRecord {
  id: string;
  institutionId?: string;
  campusId?: string;
  userId: string;
  date: string; // ISO Date string for the day
  type: 'gate' | 'gate_exit' | 'class' | 'checkpoint';

  // Gate Entry Specific
  entryTime?: string; // ISO Timestamp
  gateName?: string;

  // Campus Exit Specific
  exitTime?: string; // ISO Timestamp
  exitGate?: string;
  exitVerification?: string;

  // Class & Location Specific
  courseId?: string;
  subjectId?: string;
  teacherId?: string;
  teacherName?: string;
  classroom?: string;
  timeSlot?: string;
  locationName?: string;
  checkpointType?: CheckpointType;
  capturedImage?: string;
  verificationConfidence?: number;
  verificationMethod?: VerificationMethod;

  checkInTime?: string;
  checkOutTime?: string;
  durationMinutes?: number;
  overtimeMinutes?: number;
  hubId?: string;
  cameraId?: string;
  status: 'present' | 'absent' | 'leave' | 'late' | 'in-class' | 'left-early';
}

export interface Assignment {
  id: string;
  institutionId?: string;
  teacherId: string;
  title: string;
  description: string;
  type: 'quiz' | 'project';
  dueDate: string;
  course: string;
  status: 'pending' | 'approved' | 'rejected';
}

export type OnlineSessionKind =
  | 'online_class'
  | 'virtual_lecture'
  | 'department_meeting'
  | 'seminar'
  | 'workshop';

export interface LiveClass {
  id: string;
  institutionId?: string;
  campusId?: string;
  departmentId?: string;
  subjectId?: string;
  teacherId: string;
  teacherName?: string;
  title: string;
  course: string;
  sessionKind?: OnlineSessionKind;
  scheduledDate?: string;
  startTime?: string;
  endTime?: string;
  status: 'pending' | 'approved' | 'active' | 'ended';
  startedAt?: string;
  meetLink?: string; // Google Meet URL
  recordingUrl?: string;
  googleMeetSpaceName?: string;
  googleCalendarEventId?: string;
  attendanceSessionEnabled?: boolean;
}

export interface Lecture {
  id: string;
  institutionId?: string;
  teacherId: string;
  title: string;
  course: string;
  videoUrl: string; // Link to recording (Drive/YouTube)
  date: string;
}

export interface Submission {
  id: string;
  institutionId?: string;
  assignmentId: string;
  studentId: string;
  submittedAt: string;
  status: 'submitted' | 'graded';
  grade?: string;
}

export interface Certificate {
  id: string;
  institutionId?: string;
  studentId: string;
  title: string;
  issueDate: string;
  url: string;
  description?: string;
}

export interface Payroll {
  id: string;
  institutionId?: string;
  userId: string;
  amount: number;
  month: string;
  status: 'paid' | 'pending';
  datePaid?: string;
}

export interface FeeRecord {
  id: string;
  institutionId?: string;
  studentId: string;
  amount: number;
  month: string;
  status: 'paid' | 'pending';
  datePaid?: string;
}

export type AcademicEventType =
  | 'public_holiday'
  | 'national_holiday'
  | 'university_closure'
  | 'exam_week'
  | 'convocation'
  | 'festival'
  | 'admissions'
  | 'department_event'
  | 'holiday'
  | 'exam'
  | 'workshop'
  | 'other';

export interface InstituteEvent {
  id: string;
  institutionId?: string;
  campusId?: string;
  facultyId?: string;
  departmentId?: string;
  title: string;
  date: string;
  endDate?: string;
  description: string;
  type: AcademicEventType;
  blocksAttendance?: boolean;
  googleCalendarEventId?: string;
  syncedToGoogle?: boolean;
  createdBy?: string;
}

export interface SystemMessage {
  id: string;
  institutionId?: string;
  senderId: string;
  receiverRole: Role | 'all';
  content: string;
  timestamp: string;
  type?: 'text' | 'cert_approval';
  metadata?: any;
}

export type NotificationChannel = 'in_app' | 'email' | 'sms' | 'whatsapp';

export type AttendanceAlertType =
  | 'absence'
  | 'class_absence'
  | 'early_departure'
  | 'attendance_report'
  | 'gate_entry'
  | 'gate_exit'
  | 'general';

export interface NotificationChannelToggles {
  inApp: boolean;
  email: boolean;
  sms: boolean;
  whatsapp: boolean;
}

export interface WhatsAppBusinessConfig {
  enabled: boolean;
  phoneNumberId: string;
  businessAccountId: string;
  accessToken: string;
  templates: {
    absence: string;
    class_absence: string;
    early_departure: string;
    attendance_report: string;
  };
}

export interface AutomatedNotification {
  id: string;
  institutionId?: string;
  userId: string;
  studentName?: string;
  recipientPhone: string;
  recipientEmail?: string;
  channel?: NotificationChannel;
  alertType?: AttendanceAlertType;
  deliveryProvider?: string;
  message: string;
  timestamp: string;
  status: 'sent' | 'delivered' | 'failed';
}

export type SheetsSyncFrequency = 'manual' | 'hourly' | 'daily';

export type SheetsReportTemplate =
  | 'attendance_full'
  | 'student_records'
  | 'academic_reports'
  | 'grade_sheets'
  | 'daily_analytics';

export interface WorkspaceSyncLog {
  id: string;
  service: 'sheets' | 'calendar' | 'chat' | 'tasks' | 'classroom' | 'meet';
  summary: string;
  timestamp: string;
  status: 'synced' | 'queued' | 'error';
  externalUrl?: string;
}

export interface GoogleWorkspaceTenantConfig {
  connectedEmail?: string;
  sheetsSpreadsheetId?: string;
  sheetsSpreadsheetUrl?: string;
  sheetsSyncFrequency: SheetsSyncFrequency;
  sheetsTemplate: SheetsReportTemplate;
  sheetsAutoSyncEnabled: boolean;
  calendarId: string;
  defaultTaskListId: string;
  lastSyncedAt?: string;
  syncLogs: WorkspaceSyncLog[];
}

export interface InstituteSettings {
  institutionId?: string;
  paymentNumber: string;
  absenceCheckTime: string; // "10:30"
  expectedArrivalTime?: string; // "08:30"
  lastAbsenceCheckDate: string | null; // "2026-04-08"
  lastClassAbsenceCheckKey?: string | null;
  lastFeeNotificationMonth: string | null; // "2026-04"
  lastCertCheckDate: string | null;
  lastSemesterCheckDate: string | null;
  notificationChannels?: NotificationChannelToggles;
  whatsappConfig?: WhatsAppBusinessConfig;
  googleWorkspace?: GoogleWorkspaceTenantConfig;
}

// --- KNOWLEDGE BASE & RAG AI MODULES ---

export type MaterialCategory =
  | 'notes'
  | 'pdf'
  | 'docx'
  | 'assignment'
  | 'course_material'
  | 'past_paper';

export interface KnowledgeDocument {
  id: string;
  institutionId?: string;
  fileName: string;
  fileType: string;
  materialCategory: MaterialCategory;
  courseId: string;
  subjectId?: string;
  uploadedBy: string;
  uploadedByName: string;
  uploadDate: string;
  chunkCount: number;
  textPreview: string;
}

export type StudyMode = 'chat' | 'explain' | 'notes' | 'summary' | 'revision' | 'practice';

export interface StudySource {
  documentId: string;
  fileName: string;
  courseId: string;
  materialCategory: string;
  snippet: string;
  score: number;
}

export interface StudyAssistantMessage {
  id: string;
  role: 'user' | 'ai';
  text: string;
  mode?: StudyMode;
  sources?: StudySource[];
  timestamp: string;
}

export type ExamType = 'Quiz' | 'Midterm Exam' | 'Final Exam' | 'Practical / Lab' | 'Comprehensive';

export interface ExamPrepPack {
  importantTopics: string[];
  revisionNotes: {
    topic: string;
    summary: string;
    keyPoints: string[];
  }[];
  studyChecklist: {
    task: string;
    priority: 'high' | 'medium' | 'low' | string;
    estimatedTime: string;
  }[];
  practiceMcqs: {
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  }[];
  shortQuestions: {
    question: string;
    answer: string;
    marks: number;
  }[];
  longQuestions: {
    question: string;
    outline: string[];
    sampleAnswer: string;
    marks: number;
  }[];
  mockPaper: {
    title: string;
    duration: string;
    totalMarks: number;
    instructions: string[];
    sections: {
      sectionTitle: string;
      marks: number;
      questions: string[];
    }[];
  };
  flashcards: {
    front: string;
    back: string;
    topic: string;
  }[];
}

export interface PriorityTopic {
  topic: string;
  reason: string;
  weightagePercent: number;
  sampleQuestions: string[];
}

export interface PastPaperAnalysis {
  summary: string;
  questionPatterns: {
    pattern: string;
    frequency: string;
    description: string;
  }[];
  importantConcepts: {
    concept: string;
    explanation: string;
    appearanceCount: number;
  }[];
  topicWeightage: {
    topic: string;
    percentage: number;
    questionCount: number;
  }[];
  highPriorityTopics: PriorityTopic[];
  mediumPriorityTopics: PriorityTopic[];
  lowPriorityTopics: PriorityTopic[];
  recommendedStrategy: string[];
}

export type QuizQuestionType = 'mcq' | 'true_false' | 'short';
export type QuizDifficulty = 'easy' | 'medium' | 'hard';

export interface QuizQuestion {
  id: string;
  type: QuizQuestionType;
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  sourceFile?: string;
}

export interface GeneratedQuiz {
  quizTitle: string;
  questions: QuizQuestion[];
}

export interface QuizGradeResult {
  id: string;
  userAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
  score: number;
  feedback: string;
  explanation: string;
}

export interface QuizGradeReport {
  earnedPoints: number;
  totalPoints: number;
  percentage: number;
  results: QuizGradeResult[];
}

export interface QuizHistoryRecord {
  id: string;
  institutionId?: string;
  studentId: string;
  quizTitle: string;
  subjectTitle: string;
  difficulty: QuizDifficulty;
  earnedPoints: number;
  totalPoints: number;
  percentage: number;
  completedAt: string;
}

// --- EDUOS GOOGLE WORKSPACE & COMMUNICATION MODELS ---

export type UniversityChatChannelType =
  | 'direct'
  | 'department'
  | 'faculty'
  | 'class_group'
  | 'announcement'
  | 'academic_group';

export interface UniversityChatAttachment {
  id: string;
  name: string;
  fileType: 'image' | 'document' | 'file';
  dataUrlOrLink: string;
  sizeLabel?: string;
}

export interface UniversityChatChannel {
  id: string;
  institutionId: string;
  name: string;
  type: UniversityChatChannelType;
  courseId?: string;
  departmentId?: string;
  facultyId?: string;
  description?: string;
  googleChatSpaceName?: string;
}

export interface UniversityChatMessage {
  id: string;
  institutionId: string;
  channelId: string;
  senderId: string;
  senderName: string;
  senderRole: Role;
  text: string;
  attachments?: UniversityChatAttachment[];
  timestamp: string;
  syncedToGoogleChat?: boolean;
}

export type AcademicTaskCategory =
  | 'assignment'
  | 'homework'
  | 'quiz'
  | 'assessment'
  | 'project'
  | 'lab_task';

export interface AcademicTask {
  id: string;
  institutionId: string;
  courseId: string;
  subjectId?: string;
  departmentId?: string;
  teacherId: string;
  teacherName: string;
  title: string;
  description: string;
  category: AcademicTaskCategory;
  dueDate: string; // YYYY-MM-DD
  maxMarks?: number;
  statusByStudent: Record<string, 'pending' | 'in_progress' | 'completed'>;
  googleTaskId?: string;
  googleTaskListId?: string;
  createdAt: string;
}

export interface ClassroomAnnouncement {
  id: string;
  institutionId: string;
  courseId: string;
  authorName: string;
  authorRole: Role;
  text: string;
  createdAt: string;
  googleClassroomId?: string;
}

export interface ClassroomMaterialItem {
  id: string;
  institutionId: string;
  courseId: string;
  subjectId?: string;
  title: string;
  description: string;
  topic?: string;
  linkUrl?: string;
  attachmentType: 'notes' | 'slides' | 'lab' | 'link' | 'assignment';
  postedBy: string;
  postedAt: string;
  googleMaterialId?: string;
}

export interface ClassroomGradeEntry {
  id: string;
  institutionId: string;
  courseId: string;
  studentId: string;
  taskTitle: string;
  score: number;
  maxScore: number;
  gradedAt: string;
}

// --- SEMESTER, EXAMINATION & ACADEMIC PROGRESSION MANAGEMENT ---

export type AcademicYearStatus = 'planned' | 'active' | 'closed';

export type SemesterTermType = 'fall' | 'spring' | 'summer';

export type SemesterStatus =
  | 'draft'
  | 'enrollment_open'
  | 'active'
  | 'exam_period'
  | 'grading'
  | 'completed'
  | 'archived';

export type EnrollmentType = 'regular' | 'repeat' | 'supplementary';

export type EnrollmentStatus = 'enrolled' | 'dropped' | 'completed' | 'failed';

export type AcademicExamType = 'midterm' | 'final' | 'practical' | 'supplementary';

export type ExaminationStatus =
  | 'scheduled'
  | 'marks_entry'
  | 'submitted'
  | 'approved'
  | 'published';

export type MarkStatus = 'draft' | 'submitted' | 'approved' | 'published' | 'rejected';

export type SupplementaryStatus =
  | 'eligible'
  | 'registered'
  | 'scheduled'
  | 'passed'
  | 'failed'
  | 'waived';

export type PromotionEligibility = 'eligible' | 'conditional' | 'not_eligible';

export type ProgressionDecisionType =
  | 'pending'
  | 'promoted'
  | 'conditional_promoted'
  | 'retained'
  | 'probation';

export interface GradingScaleBand {
  grade: string;
  minPercentage: number;
  maxPercentage: number;
  gradePoints: number;
  isPass: boolean;
  remarks: string;
}

export interface GradingPolicy {
  id: string;
  institutionId: string;
  name: string;
  isDefault: boolean;
  scaleMax: number;
  passPercentage: number;
  minGpaForPromotion: number;
  maxFailedSubjectsForConditionalPromotion: number;
  maxPendingSupplementaryForPromotion: number;
  allowRepeatForImprovement: boolean;
  bands: GradingScaleBand[];
  createdAt: string;
  updatedAt?: string;
}

export interface AcademicYear {
  id: string;
  institutionId: string;
  name: string;
  startDate: string;
  endDate: string;
  status: AcademicYearStatus;
  createdAt: string;
  updatedAt?: string;
}

export interface Semester {
  id: string;
  institutionId: string;
  academicYearId: string;
  name: string;
  sequenceNumber: number;
  termType: SemesterTermType;
  startDate: string;
  endDate: string;
  addDropDeadline?: string;
  examStartDate?: string;
  examEndDate?: string;
  gradingPolicyId?: string;
  status: SemesterStatus;
  createdAt: string;
  updatedAt?: string;
}

export interface SemesterCourseOffering {
  id: string;
  institutionId: string;
  semesterId: string;
  courseId: string;
  subjectId: string;
  teacherId?: string;
  creditHours: number;
  section: string;
  isRepeatOffering: boolean;
  maxMarks: number;
  midtermWeightPct: number;
  finalWeightPct: number;
  practicalWeightPct: number;
  createdAt: string;
}

export interface SemesterEnrollment {
  id: string;
  institutionId: string;
  semesterId: string;
  studentId: string;
  courseId: string;
  offeringId: string;
  subjectId: string;
  creditHours: number;
  enrollmentType: EnrollmentType;
  status: EnrollmentStatus;
  enrolledAt: string;
}

export interface Examination {
  id: string;
  institutionId: string;
  semesterId: string;
  offeringId: string;
  courseId: string;
  subjectId: string;
  title: string;
  examType: AcademicExamType;
  examDate: string;
  startTime?: string;
  endTime?: string;
  room?: string;
  totalMarks: number;
  passingMarks: number;
  weightPercentage: number;
  status: ExaminationStatus;
  createdBy: string;
  approvedBy?: string;
  approvedAt?: string;
  publishedBy?: string;
  publishedAt?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface ExamMark {
  id: string;
  institutionId: string;
  examinationId: string;
  semesterId: string;
  offeringId: string;
  courseId: string;
  subjectId: string;
  studentId: string;
  marksObtained: number;
  totalMarks: number;
  isAbsent: boolean;
  attemptType: EnrollmentType;
  remarks?: string;
  status: MarkStatus;
  rejectionReason?: string;
  enteredBy: string;
  enteredAt: string;
  approvedBy?: string;
  approvedAt?: string;
  publishedAt?: string;
  updatedAt?: string;
}

export interface SupplementaryRegistration {
  id: string;
  institutionId: string;
  studentId: string;
  courseId: string;
  subjectId: string;
  originalSemesterId: string;
  targetSemesterId?: string;
  originalMarkId?: string;
  attemptNumber: number;
  status: SupplementaryStatus;
  supplementaryScore?: number;
  totalMarks?: number;
  resolvedAt?: string;
  notes?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface ProgressionDecision {
  id: string;
  institutionId: string;
  studentId: string;
  fromSemesterId: string;
  toSemesterId?: string;
  policyId?: string;
  gpa: number;
  cgpa: number;
  earnedCreditHours: number;
  attemptedCreditHours: number;
  passedSubjectsCount: number;
  failedSubjectsCount: number;
  pendingSupplementaryCount: number;
  policyEligibility: PromotionEligibility;
  policyReasons: string[];
  decision: ProgressionDecisionType;
  decidedBy?: string;
  decidedAt?: string;
  notes?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface SubjectResultBreakdown {
  semesterId: string;
  semesterName: string;
  offeringId: string;
  courseId: string;
  courseTitle: string;
  subjectId: string;
  subjectCode: string;
  subjectTitle: string;
  creditHours: number;
  enrollmentType: EnrollmentType;
  midtermObtained?: number;
  midtermTotal?: number;
  finalObtained?: number;
  finalTotal?: number;
  practicalObtained?: number;
  practicalTotal?: number;
  supplementaryObtained?: number;
  supplementaryTotal?: number;
  percentage: number;
  letterGrade: string;
  gradePoints: number;
  qualityPoints: number;
  isPass: boolean;
  hasPublishedResult: boolean;
  status: 'passed' | 'failed' | 'supplementary_pending' | 'pending' | 'repeat_passed';
  remarks?: string;
}

export interface StudentSemesterSummary {
  semesterId: string;
  semesterName: string;
  termType: SemesterTermType;
  academicYearId: string;
  startDate: string;
  endDate: string;
  semesterStatus: SemesterStatus;
  gpa: number;
  attemptedCreditHours: number;
  earnedCreditHours: number;
  passedSubjectsCount: number;
  failedSubjectsCount: number;
  pendingSubjectsCount: number;
  pendingSupplementaryCount: number;
  subjects: SubjectResultBreakdown[];
  decision?: ProgressionDecision;
}

export interface StudentProgressionSummary {
  studentId: string;
  studentName: string;
  rollNo?: string;
  courseId?: string;
  courseTitle?: string;
  currentSemesterLabel?: string;
  policyName: string;
  cgpa: number;
  totalAttemptedCredits: number;
  totalEarnedCredits: number;
  passedSubjects: SubjectResultBreakdown[];
  failedSubjects: SubjectResultBreakdown[];
  pendingSupplementary: SupplementaryRegistration[];
  repeatEnrollments: SemesterEnrollment[];
  promotionEligibility: PromotionEligibility;
  eligibilityReasons: string[];
  latestSemesterId?: string;
  latestSemesterGpa: number;
  semesterHistory: StudentSemesterSummary[];
  decisions: ProgressionDecision[];
}


