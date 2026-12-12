import {
  AttendanceRecord,
  AutomatedNotification,
  CheckpointType,
  InstituteEvent,
  Subject,
  TimetableEntry,
  User,
  VerificationMethod,
} from '../types';

export const isHolidayEvent = (ev: InstituteEvent): boolean =>
  Boolean(ev.blocksAttendance) ||
  ev.type === 'holiday' ||
  ev.type === 'public_holiday' ||
  ev.type === 'national_holiday' ||
  ev.type === 'university_closure';

export const getActiveHolidayForDate = (
  events: InstituteEvent[],
  dateStr: string
): InstituteEvent | null => {
  const target = dateStr || new Date().toISOString().split('T')[0];
  return (
    events.find((ev) => {
      if (!isHolidayEvent(ev)) return false;
      const start = ev.date;
      const end = ev.endDate || ev.date;
      return target >= start && target <= end;
    }) || null
  );
};

export type DailyIntelligenceStatus =
  | 'Normal Attendance'
  | 'Campus Present · Classroom Absent'
  | 'Early Departure'
  | 'Absent';

export interface LastSeenLocationInfo {
  locationName: string;
  checkpointType: CheckpointType;
  timestamp: string;
  date: string;
  verificationMethod: VerificationMethod;
  confidence: number;
}

export interface StudentDayAnalysis {
  student: User;
  date: string;
  status: DailyIntelligenceStatus;
  // Question 1 & 2: Gate Entry
  enteredCampus: boolean;
  arrivalTime: string | null;
  gateName: string | null;
  // Question 3 & 4: Classes
  scheduledSubjects: {
    subjectId: string;
    subjectTitle: string;
    classroom: string;
    timeSlot: string;
    endTime: string;
  }[];
  attendedSubjects: {
    subjectId: string;
    subjectTitle: string;
    classroom: string;
    checkInTime: string;
    method: VerificationMethod;
    confidence: number;
  }[];
  missedSubjects: {
    subjectId: string;
    subjectTitle: string;
    classroom: string;
    timeSlot: string;
  }[];
  // Question 5 & 6: Exit
  exitedCampus: boolean;
  exitTime: string | null;
  exitGate: string | null;
  leftEarly: boolean;
  // Question 7: Parents notified
  parentsNotified: boolean;
  notificationsSent: AutomatedNotification[];
  // Last seen
  lastSeen: LastSeenLocationInfo | null;
}

const getRecordTimestamp = (r: AttendanceRecord): string => {
  if (r.type === 'gate_exit') return r.exitTime || r.checkOutTime || `${r.date}T17:00:00.000Z`;
  if (r.type === 'gate') return r.entryTime || `${r.date}T08:00:00.000Z`;
  return r.checkInTime || r.entryTime || `${r.date}T09:00:00.000Z`;
};

const getRecordLocation = (r: AttendanceRecord, subjects: Subject[]): string => {
  if (r.locationName) return r.locationName;
  if (r.type === 'gate') return r.gateName || 'Main Entrance Gate';
  if (r.type === 'gate_exit') return r.exitGate ? `${r.exitGate} (Exit)` : 'Main Campus Exit Gate';
  if (r.classroom) return r.classroom;
  const sub = subjects.find((s) => s.id === r.subjectId);
  return sub ? `${sub.code} Classroom` : 'Campus Classroom';
};

const getRecordCheckpointType = (r: AttendanceRecord): CheckpointType => {
  if (r.checkpointType) return r.checkpointType;
  if (r.type === 'gate') return 'gate_entry';
  if (r.type === 'gate_exit') return 'gate_exit';
  const loc = (r.locationName || r.classroom || '').toLowerCase();
  if (loc.includes('lab')) return 'lab';
  if (loc.includes('library')) return 'library';
  return 'classroom';
};

export const computeStudentLastSeen = (
  studentId: string,
  attendance: AttendanceRecord[],
  subjects: Subject[]
): LastSeenLocationInfo | null => {
  const mine = attendance
    .filter((a) => a.userId === studentId && a.status !== 'absent')
    .slice()
    .sort((a, b) => new Date(getRecordTimestamp(b)).getTime() - new Date(getRecordTimestamp(a)).getTime());

  if (mine.length === 0) return null;
  const latest = mine[0];
  return {
    locationName: getRecordLocation(latest, subjects),
    checkpointType: getRecordCheckpointType(latest),
    timestamp: getRecordTimestamp(latest),
    date: latest.date,
    verificationMethod: latest.verificationMethod || 'facial_recognition',
    confidence: latest.verificationConfidence ?? 95,
  };
};

const getDayName = (dateStr: string): string => {
  const d = new Date(`${dateStr}T12:00:00`);
  return d.toLocaleDateString('en-US', { weekday: 'long' });
};

const toMinutes = (hhmm: string): number => {
  const [h, m] = (hhmm || '00:00').split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};

export const analyzeStudentDay = (
  student: User,
  dateStr: string,
  attendance: AttendanceRecord[],
  timetable: TimetableEntry[],
  subjects: Subject[],
  notifications: AutomatedNotification[]
): StudentDayAnalysis => {
  const dayRecords = attendance.filter((a) => a.userId === student.id && a.date === dateStr);
  const gateEntries = dayRecords
    .filter((a) => a.type === 'gate')
    .sort((a, b) => new Date(getRecordTimestamp(a)).getTime() - new Date(getRecordTimestamp(b)).getTime());
  const gateExits = dayRecords
    .filter((a) => a.type === 'gate_exit')
    .sort((a, b) => new Date(getRecordTimestamp(b)).getTime() - new Date(getRecordTimestamp(a)).getTime());
  const classRecords = dayRecords.filter((a) => a.type === 'class');

  const dayName = getDayName(dateStr);
  const studentCourse = student.course || '';
  const scheduledEntries = timetable
    .filter((t) => (!studentCourse || t.courseId === studentCourse) && t.day === dayName)
    .slice()
    .sort((a, b) => toMinutes(a.startTime) - toMinutes(b.startTime));

  const scheduledSubjects = scheduledEntries.map((entry) => {
    const sub = subjects.find((s) => s.id === entry.subjectId);
    return {
      subjectId: entry.subjectId,
      subjectTitle: sub?.title || entry.subjectId,
      classroom: entry.classroom || 'Academic Hall',
      timeSlot: `${entry.startTime} - ${entry.endTime}`,
      endTime: entry.endTime,
    };
  });

  const attendedSubjectIds = new Set(classRecords.map((c) => c.subjectId).filter(Boolean) as string[]);
  const attendedSubjects = classRecords.map((rec) => {
    const sub = subjects.find((s) => s.id === rec.subjectId);
    return {
      subjectId: rec.subjectId || rec.id,
      subjectTitle: sub?.title || rec.locationName || 'Class Session',
      classroom: rec.classroom || rec.locationName || 'Room',
      checkInTime: rec.checkInTime || getRecordTimestamp(rec),
      method: rec.verificationMethod || 'facial_recognition',
      confidence: rec.verificationConfidence ?? 95,
    };
  });

  const missedSubjects = scheduledSubjects
    .filter((s) => !attendedSubjectIds.has(s.subjectId))
    .map(({ subjectId, subjectTitle, classroom, timeSlot }) => ({
      subjectId,
      subjectTitle,
      classroom,
      timeSlot,
    }));

  const enteredCampus = gateEntries.length > 0 || classRecords.length > 0;
  const arrivalTime = gateEntries[0]?.entryTime || null;
  const gateName = gateEntries[0]?.gateName || gateEntries[0]?.locationName || null;

  const latestExit = gateExits[0] || null;
  const exitedCampus = Boolean(latestExit);
  const exitTime = latestExit?.exitTime || null;
  const exitGate = latestExit?.exitGate || latestExit?.locationName || null;

  let leftEarly = latestExit?.status === 'left-early';
  if (!leftEarly && exitTime && scheduledSubjects.length > 0) {
    const exitDate = new Date(exitTime);
    const exitMinutes = exitDate.getUTCHours() * 60 + exitDate.getUTCMinutes();
    const localExitMinutes = exitDate.getHours() * 60 + exitDate.getMinutes();
    const effectiveExitMins = Math.max(exitMinutes, localExitMinutes);
    const lastScheduledEnd = Math.max(...scheduledSubjects.map((s) => toMinutes(s.endTime)));
    if (effectiveExitMins < lastScheduledEnd && missedSubjects.length > 0) {
      leftEarly = true;
    }
  }

  let status: DailyIntelligenceStatus = 'Normal Attendance';
  if (!enteredCampus) {
    status = 'Absent';
  } else if (leftEarly) {
    status = 'Early Departure';
  } else if (scheduledSubjects.length > 0 && attendedSubjects.length === 0) {
    status = 'Campus Present · Classroom Absent';
  } else if (missedSubjects.length > 0 && exitedCampus) {
    status = 'Early Departure';
  } else {
    status = 'Normal Attendance';
  }

  const notificationsSent = notifications.filter(
    (n) => n.userId === student.id && n.timestamp.startsWith(dateStr)
  );

  return {
    student,
    date: dateStr,
    status,
    enteredCampus,
    arrivalTime,
    gateName,
    scheduledSubjects,
    attendedSubjects,
    missedSubjects,
    exitedCampus,
    exitTime,
    exitGate,
    leftEarly,
    parentsNotified: notificationsSent.length > 0,
    notificationsSent,
    lastSeen: computeStudentLastSeen(student.id, attendance, subjects),
  };
};

export interface TrendBucket {
  label: string;
  present: number;
  absent: number;
  earlyDeparture: number;
  classroomAbsent: number;
  attendanceRate: number;
}

export const buildAttendanceTrends = (
  students: User[],
  attendance: AttendanceRecord[],
  timetable: TimetableEntry[],
  subjects: Subject[],
  notifications: AutomatedNotification[]
): {
  daily: TrendBucket[];
  weekly: TrendBucket[];
  monthly: TrendBucket[];
} => {
  const totalStudents = Math.max(1, students.length);
  const now = new Date();

  // Last 7 days
  const daily: TrendBucket[] = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now);
    d.setDate(d.getDate() - (6 - i));
    const dateStr = d.toISOString().split('T')[0];
    const analyses = students.map((s) =>
      analyzeStudentDay(s, dateStr, attendance, timetable, subjects, notifications)
    );
    const present = analyses.filter((a) => a.enteredCampus).length;
    const absent = analyses.filter((a) => !a.enteredCampus).length;
    const earlyDeparture = analyses.filter((a) => a.status === 'Early Departure').length;
    const classroomAbsent = analyses.filter(
      (a) => a.status === 'Campus Present · Classroom Absent'
    ).length;
    return {
      label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      present,
      absent,
      earlyDeparture,
      classroomAbsent,
      attendanceRate: Math.round((present / totalStudents) * 100),
    };
  });

  // 4 Weekly buckets (aggregate average across days in each week)
  const weekly: TrendBucket[] = Array.from({ length: 4 }, (_, wIdx) => {
    const startOffset = (3 - wIdx) * 7 + 6;
    let sumPresent = 0;
    let sumEarly = 0;
    let sumClassAbs = 0;
    for (let d = 0; d < 7; d++) {
      const target = new Date(now);
      target.setDate(target.getDate() - (startOffset - d));
      const dateStr = target.toISOString().split('T')[0];
      const dayPresent = students.filter((s) =>
        attendance.some((a) => a.userId === s.id && a.date === dateStr && (a.type === 'gate' || a.type === 'class'))
      ).length;
      const dayEarly = attendance.filter(
        (a) => a.date === dateStr && a.type === 'gate_exit' && a.status === 'left-early'
      ).length;
      sumPresent += dayPresent;
      sumEarly += dayEarly;
      if (dayPresent > 0 && attendance.filter((a) => a.date === dateStr && a.type === 'class').length === 0) {
        sumClassAbs += 1;
      }
    }
    const avgPresent = Math.round(sumPresent / 7);
    const avgRate = Math.min(100, Math.round((sumPresent / (totalStudents * 7)) * 100));
    return {
      label: `Wk ${wIdx + 1}`,
      present: avgPresent,
      absent: Math.max(0, totalStudents - avgPresent),
      earlyDeparture: sumEarly,
      classroomAbsent: sumClassAbs,
      attendanceRate: avgRate,
    };
  });

  // 6 Monthly buckets
  const monthly: TrendBucket[] = Array.from({ length: 6 }, (_, mIdx) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (5 - mIdx), 1);
    const monthPrefix = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const monthRecs = attendance.filter((a) => a.date.startsWith(monthPrefix) && a.type === 'gate');
    const uniqueStudentDays = new Set(monthRecs.map((r) => `${r.userId}:${r.date}`)).size;
    const distinctDays = Math.max(1, new Set(monthRecs.map((r) => r.date)).size);
    const avgPresent = monthRecs.length > 0 ? Math.round(uniqueStudentDays / distinctDays) : 0;
    const earlyCount = attendance.filter(
      (a) => a.date.startsWith(monthPrefix) && a.type === 'gate_exit' && a.status === 'left-early'
    ).length;
    return {
      label: d.toLocaleDateString('en-US', { month: 'short' }),
      present: avgPresent,
      absent: Math.max(0, totalStudents - avgPresent),
      earlyDeparture: earlyCount,
      classroomAbsent: 0,
      attendanceRate: monthRecs.length > 0 ? Math.min(100, Math.round((avgPresent / totalStudents) * 100)) : 0,
    };
  });

  return { daily, weekly, monthly };
};
