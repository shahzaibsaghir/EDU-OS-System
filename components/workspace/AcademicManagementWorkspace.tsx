import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BarChart3,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Edit3,
  GraduationCap,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  AcademicExamType,
  AcademicYear,
  AcademicYearStatus,
  Course,
  EnrollmentType,
  Examination,
  GradingPolicy,
  Institution,
  ProgressionDecision,
  ProgressionDecisionType,
  Semester,
  SemesterCourseOffering,
  SemesterEnrollment,
  SemesterStatus,
  SemesterTermType,
  StudentProgressionSummary,
  Subject,
  SupplementaryRegistration,
  SupplementaryStatus,
  User,
} from '../../types';
import { apiFetch } from '../../services/apiClient';

export type AcademicSubTab =
  | 'semesters'
  | 'examinations'
  | 'approvals'
  | 'supplementary'
  | 'promotion'
  | 'reports'
  | 'policies';

interface EnrichedSupplementary extends SupplementaryRegistration {
  studentName: string;
  rollNo: string;
  subjectCode: string;
  subjectTitle: string;
  originalSemesterName: string;
  targetSemesterName?: string;
}

interface RosterEntry {
  studentId: string;
  studentName: string;
  rollNo: string;
  enrollmentType: EnrollmentType;
  mark: {
    id: string;
    marksObtained: number;
    totalMarks: number;
    isAbsent: boolean;
    remarks?: string;
    status: string;
    rejectionReason?: string;
  } | null;
}

interface AcademicReportSummary {
  totalStudentsEvaluated: number;
  averageCgpa: number;
  gpaBands: { deanList: number; goodStanding: number; marginal: number; atRisk: number };
  eligibilityCounts: { eligible: number; conditional: number; notEligible: number };
  topFailedSubjects: Array<{ code: string; title: string; count: number }>;
  supplementaryStats: {
    total: number;
    eligible: number;
    registered: number;
    scheduled: number;
    passed: number;
    failed: number;
  };
  decisionStats: {
    promoted: number;
    conditionalPromoted: number;
    retained: number;
    probation: number;
    pending: number;
  };
}

interface AcademicManagementWorkspaceProps {
  institution?: Institution;
  users: User[];
  courses: Course[];
  subjects: Subject[];
  initialSubTab?: AcademicSubTab;
  onNotify: (msg: string) => void;
}

const STATUS_BADGE: Record<string, string> = {
  active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  completed: 'bg-blue-50 text-blue-700 border-blue-200',
  published: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  approved: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  submitted: 'bg-amber-50 text-amber-800 border-amber-200',
  marks_entry: 'bg-sky-50 text-sky-700 border-sky-200',
  scheduled: 'bg-slate-100 text-slate-700 border-slate-200',
  exam_period: 'bg-orange-50 text-orange-700 border-orange-200',
  grading: 'bg-purple-50 text-purple-700 border-purple-200',
  enrollment_open: 'bg-teal-50 text-teal-700 border-teal-200',
  draft: 'bg-slate-100 text-slate-600 border-slate-200',
  planned: 'bg-slate-100 text-slate-600 border-slate-200',
  closed: 'bg-slate-200 text-slate-700 border-slate-300',
  archived: 'bg-slate-100 text-slate-500 border-slate-200',
  eligible: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  conditional: 'bg-amber-50 text-amber-800 border-amber-200',
  not_eligible: 'bg-rose-50 text-rose-700 border-rose-200',
  promoted: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  conditional_promoted: 'bg-amber-50 text-amber-800 border-amber-200',
  retained: 'bg-rose-50 text-rose-700 border-rose-200',
  probation: 'bg-orange-50 text-orange-700 border-orange-200',
  pending: 'bg-slate-100 text-slate-600 border-slate-200',
  registered: 'bg-blue-50 text-blue-700 border-blue-200',
  passed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  failed: 'bg-rose-50 text-rose-700 border-rose-200',
  waived: 'bg-slate-100 text-slate-600 border-slate-200',
};

const humanize = (s: string) => s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

export const AcademicManagementWorkspace: React.FC<AcademicManagementWorkspaceProps> = ({
  institution,
  users,
  courses,
  subjects,
  initialSubTab = 'semesters',
  onNotify,
}) => {
  const [subTab, setSubTab] = useState<AcademicSubTab>(initialSubTab);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [years, setYears] = useState<AcademicYear[]>([]);
  const [policies, setPolicies] = useState<GradingPolicy[]>([]);
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [offerings, setOfferings] = useState<SemesterCourseOffering[]>([]);
  const [enrollments, setEnrollments] = useState<SemesterEnrollment[]>([]);
  const [examinations, setExaminations] = useState<Examination[]>([]);
  const [supplementary, setSupplementary] = useState<EnrichedSupplementary[]>([]);
  const [progression, setProgression] = useState<StudentProgressionSummary[]>([]);
  const [activePolicy, setActivePolicy] = useState<GradingPolicy | null>(null);
  const [report, setReport] = useState<AcademicReportSummary | null>(null);
  const [storageMode, setStorageMode] = useState<string>('');

  const [selectedSemesterId, setSelectedSemesterId] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');

  // Forms state
  const [newYear, setNewYear] = useState({
    name: '',
    startDate: '2026-09-01',
    endDate: '2027-08-31',
    status: 'planned' as AcademicYearStatus,
  });
  const [newSem, setNewSem] = useState({
    academicYearId: '',
    name: '',
    sequenceNumber: 1,
    termType: 'fall' as SemesterTermType,
    startDate: '2026-09-07',
    endDate: '2027-01-20',
    addDropDeadline: '2026-09-21',
    examStartDate: '2027-01-04',
    examEndDate: '2027-01-18',
    gradingPolicyId: '',
    status: 'enrollment_open' as SemesterStatus,
  });
  const [newOffering, setNewOffering] = useState({
    courseId: '',
    subjectId: '',
    teacherId: '',
    creditHours: 3,
    section: 'A',
    isRepeatOffering: false,
    midtermWeightPct: 30,
    finalWeightPct: 50,
    practicalWeightPct: 20,
  });
  const [enrollForm, setEnrollForm] = useState({
    offeringId: '',
    studentId: '',
    enrollEntireCourse: true,
    enrollmentType: 'regular' as EnrollmentType,
  });
  const [newExam, setNewExam] = useState({
    offeringId: '',
    title: '',
    examType: 'midterm' as AcademicExamType,
    examDate: new Date().toISOString().split('T')[0],
    startTime: '09:00',
    endTime: '11:00',
    room: 'Exam Hall A',
    totalMarks: 30,
    passingMarks: 15,
  });

  // Policy edit state
  const [policyForm, setPolicyForm] = useState({
    name: '',
    passPercentage: 50,
    minGpaForPromotion: 2.0,
    maxFailedSubjectsForConditionalPromotion: 2,
    maxPendingSupplementaryForPromotion: 2,
    allowRepeatForImprovement: true,
  });

  // Marks review modal
  const [reviewExam, setReviewExam] = useState<Examination | null>(null);
  const [reviewRoster, setReviewRoster] = useState<RosterEntry[]>([]);
  const [rejectReason, setRejectReason] = useState('');

  // Supplementary resolution modal
  const [editingSupp, setEditingSupp] = useState<EnrichedSupplementary | null>(null);
  const [suppScoreInput, setSuppScoreInput] = useState('');
  const [suppTotalInput, setSuppTotalInput] = useState('100');
  const [suppStatusInput, setSuppStatusInput] = useState<SupplementaryStatus>('scheduled');

  // Promotion decision modal
  const [decisionTarget, setDecisionTarget] = useState<StudentProgressionSummary | null>(null);
  const [decisionValue, setDecisionValue] = useState<ProgressionDecisionType>('promoted');
  const [decisionToSem, setDecisionToSem] = useState('');
  const [decisionNotes, setDecisionNotes] = useState('');
  const [overrideReason, setOverrideReason] = useState('');

  const teachers = useMemo(() => users.filter((u) => u.role === 'teacher'), [users]);
  const students = useMemo(() => users.filter((u) => u.role === 'student'), [users]);
  const courseMap = useMemo(() => new Map(courses.map((c) => [c.id, c])), [courses]);
  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);
  const teacherMap = useMemo(() => new Map(teachers.map((t) => [t.id, t])), [teachers]);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [bootRes, suppRes, progRes, repRes] = await Promise.all([
        apiFetch('/api/tenant/academics/bootstrap'),
        apiFetch('/api/tenant/academics/supplementary'),
        apiFetch('/api/tenant/academics/progression'),
        apiFetch('/api/tenant/academics/reports/summary'),
      ]);
      const bootData = await bootRes.json();
      if (!bootRes.ok) throw new Error(bootData.error || 'Failed to load academic data.');

      setYears(bootData.years || []);
      setPolicies(bootData.policies || []);
      setSemesters(bootData.semesters || []);
      setOfferings(bootData.offerings || []);
      setEnrollments(bootData.enrollments || []);
      setExaminations(bootData.examinations || []);
      setStorageMode(bootData.storageMode || '');

      if (!selectedSemesterId && bootData.semesters?.length) {
        const preferred =
          bootData.semesters.find((s: Semester) => ['exam_period', 'active', 'grading'].includes(s.status)) ||
          bootData.semesters[bootData.semesters.length - 1];
        setSelectedSemesterId(preferred.id);
      }
      if (!newSem.academicYearId && bootData.years?.length) {
        setNewSem((prev) => ({
          ...prev,
          academicYearId: bootData.years[0].id,
          gradingPolicyId: bootData.policies?.[0]?.id || '',
        }));
      }
      if (bootData.policies?.length) {
        const def = bootData.policies.find((p: GradingPolicy) => p.isDefault) || bootData.policies[0];
        setActivePolicy(def);
        setPolicyForm({
          name: def.name,
          passPercentage: def.passPercentage,
          minGpaForPromotion: def.minGpaForPromotion,
          maxFailedSubjectsForConditionalPromotion: def.maxFailedSubjectsForConditionalPromotion,
          maxPendingSupplementaryForPromotion: def.maxPendingSupplementaryForPromotion,
          allowRepeatForImprovement: def.allowRepeatForImprovement,
        });
      }

      if (suppRes.ok) {
        const sData = await suppRes.json();
        setSupplementary(sData.supplementary || []);
      }
      if (progRes.ok) {
        const pData = await progRes.json();
        setProgression(pData.students || []);
      }
      if (repRes.ok) {
        const rData = await repRes.json();
        setReport(rData);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to load academic module.');
    } finally {
      setLoading(false);
    }
  }, [selectedSemesterId, newSem.academicYearId]);

  useEffect(() => {
    loadAll();
  }, []);

  const semesterOfferings = useMemo(
    () => offerings.filter((o) => !selectedSemesterId || o.semesterId === selectedSemesterId),
    [offerings, selectedSemesterId]
  );

  const semesterExams = useMemo(
    () => examinations.filter((ex) => !selectedSemesterId || ex.semesterId === selectedSemesterId),
    [examinations, selectedSemesterId]
  );

  const approvalExams = useMemo(
    () => examinations.filter((ex) => ['submitted', 'approved', 'published'].includes(ex.status)),
    [examinations]
  );

  const pendingApprovalsCount = useMemo(
    () => examinations.filter((ex) => ex.status === 'submitted' || ex.status === 'approved').length,
    [examinations]
  );

  const filteredProgression = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return progression.filter(
      (s) =>
        !q ||
        s.studentName.toLowerCase().includes(q) ||
        (s.rollNo || '').toLowerCase().includes(q) ||
        (s.courseTitle || '').toLowerCase().includes(q)
    );
  }, [progression, searchQuery]);

  const handleCreateYear = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch('/api/tenant/academics/years', {
        method: 'POST',
        body: JSON.stringify(newYear),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create academic year.');
      onNotify(`Created academic year ${data.year.name}`);
      setNewYear({ ...newYear, name: '' });
      await loadAll();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleCreateSemester = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch('/api/tenant/academics/semesters', {
        method: 'POST',
        body: JSON.stringify(newSem),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create semester.');
      onNotify(`Created semester ${data.semester.name}`);
      setSelectedSemesterId(data.semester.id);
      setNewSem((prev) => ({ ...prev, name: '' }));
      await loadAll();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleUpdateSemesterStatus = async (semId: string, status: SemesterStatus) => {
    try {
      const res = await apiFetch(`/api/tenant/academics/semesters/${semId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update semester status.');
      onNotify(`Semester status updated to ${humanize(status)}`);
      await loadAll();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleCreateOffering = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSemesterId) return setErrorMsg('Select a semester first.');
    try {
      const res = await apiFetch('/api/tenant/academics/offerings', {
        method: 'POST',
        body: JSON.stringify({
          semesterId: selectedSemesterId,
          ...newOffering,
          creditHours: Number(newOffering.creditHours),
          midtermWeightPct: Number(newOffering.midtermWeightPct),
          finalWeightPct: Number(newOffering.finalWeightPct),
          practicalWeightPct: Number(newOffering.practicalWeightPct),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to assign subject offering.');
      onNotify('Subject assigned to semester successfully.');
      await loadAll();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleDeleteOffering = async (offeringId: string) => {
    try {
      const res = await apiFetch(`/api/tenant/academics/offerings/${offeringId}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to remove offering.');
      onNotify('Course offering removed.');
      await loadAll();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleEnrollStudents = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSemesterId || !enrollForm.offeringId) {
      return setErrorMsg('Select a semester and course offering.');
    }
    try {
      const res = await apiFetch('/api/tenant/academics/enrollments', {
        method: 'POST',
        body: JSON.stringify({
          semesterId: selectedSemesterId,
          offeringId: enrollForm.offeringId,
          enrollEntireCourse: enrollForm.enrollEntireCourse,
          studentIds: enrollForm.enrollEntireCourse ? undefined : [enrollForm.studentId],
          enrollmentType: enrollForm.enrollmentType,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to enroll students.');
      onNotify(
        `Enrolled ${data.enrolledCount} student(s) (${data.skippedAlreadyEnrolled} already enrolled).`
      );
      await loadAll();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleScheduleExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newExam.offeringId) return setErrorMsg('Select a course offering.');
    try {
      const res = await apiFetch('/api/tenant/academics/examinations', {
        method: 'POST',
        body: JSON.stringify({
          ...newExam,
          totalMarks: Number(newExam.totalMarks),
          passingMarks: Number(newExam.passingMarks),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to schedule exam.');
      onNotify(`Scheduled ${data.examination.title}`);
      setNewExam((prev) => ({ ...prev, title: '' }));
      await loadAll();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleOpenReview = async (exam: Examination) => {
    setReviewExam(exam);
    setRejectReason('');
    try {
      const res = await apiFetch(`/api/tenant/academics/examinations/${exam.id}/marks`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load marks roster.');
      setReviewRoster(data.roster || []);
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleReviewAction = async (action: 'approve' | 'reject' | 'publish') => {
    if (!reviewExam) return;
    try {
      const res = await apiFetch(`/api/tenant/academics/examinations/${reviewExam.id}/review`, {
        method: 'POST',
        body: JSON.stringify({ action, reason: rejectReason }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Review action failed.');
      onNotify(
        `Exam ${action === 'publish' ? 'published' : action === 'approve' ? 'approved' : 'returned'} (${data.affectedMarks} marks${
          data.createdSupplementary ? `, ${data.createdSupplementary} supplementary flagged` : ''
        }).`
      );
      setReviewExam(null);
      await loadAll();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePolicy) return;
    try {
      const res = await apiFetch(`/api/tenant/academics/grading-policies/${activePolicy.id}`, {
        method: 'PATCH',
        body: JSON.stringify(policyForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update grading policy.');
      onNotify(`Saved grading policy "${data.policy.name}"`);
      await loadAll();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleUpdateSupplementary = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSupp) return;
    try {
      const payload: Record<string, unknown> = { status: suppStatusInput };
      if (suppScoreInput.trim() !== '') {
        payload.supplementaryScore = Number(suppScoreInput);
        payload.totalMarks = Number(suppTotalInput || 100);
      }
      const res = await apiFetch(`/api/tenant/academics/supplementary/${editingSupp.id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update supplementary record.');
      onNotify(`Updated supplementary status to ${humanize(data.supplementary.status)}`);
      setEditingSupp(null);
      await loadAll();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const handleSubmitDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!decisionTarget || !decisionTarget.latestSemesterId) return;
    try {
      const res = await apiFetch('/api/tenant/academics/progression/decide', {
        method: 'POST',
        body: JSON.stringify({
          studentId: decisionTarget.studentId,
          fromSemesterId: decisionTarget.latestSemesterId,
          toSemesterId: decisionToSem || undefined,
          decision: decisionValue,
          notes: decisionNotes,
          overrideReason: overrideReason || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Decision blocked by university policy.');
      onNotify(`Recorded ${humanize(data.decision.decision)} for ${decisionTarget.studentName}`);
      setDecisionTarget(null);
      setOverrideReason('');
      setDecisionNotes('');
      await loadAll();
    } catch (err: any) {
      setErrorMsg(err.message);
    }
  };

  const subTabs: Array<{ id: AcademicSubTab; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'semesters', label: 'Semesters', icon: <CalendarDays className="w-4 h-4" /> },
    { id: 'examinations', label: 'Examinations', icon: <BookOpen className="w-4 h-4" /> },
    {
      id: 'approvals',
      label: 'Results Approval',
      icon: <ClipboardCheck className="w-4 h-4" />,
      badge: pendingApprovalsCount || undefined,
    },
    { id: 'supplementary', label: 'Supplementary Exams', icon: <RotateCcw className="w-4 h-4" /> },
    { id: 'promotion', label: 'Promotion Management', icon: <GraduationCap className="w-4 h-4" /> },
    { id: 'policies', label: 'Grading Policy', icon: <SlidersHorizontal className="w-4 h-4" /> },
    { id: 'reports', label: 'Academic Reports', icon: <BarChart3 className="w-4 h-4" /> },
  ];

  const availableSubjectsForCourse = subjects.filter(
    (s) => !newOffering.courseId || s.courseId === newOffering.courseId
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Academic Management — {institution?.name || 'University'}
          </h1>
          <p className="text-sm text-slate-500">
            Semesters, examinations, marks approval, supplementary tracking, and policy-gated student progression.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={selectedSemesterId}
            onChange={(e) => setSelectedSemesterId(e.target.value)}
            className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm font-medium text-slate-800"
          >
            {semesters.length === 0 && <option value="">No semesters yet</option>}
            {semesters.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({humanize(s.status)})
              </option>
            ))}
          </select>
          <button
            onClick={loadAll}
            disabled={loading}
            className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl px-4 py-3 text-sm flex items-start justify-between gap-3">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
          <button onClick={() => setErrorMsg(null)} className="text-rose-500 hover:text-rose-800">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Sub-navigation */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-slate-200">
        {subTabs.map((t) => {
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id)}
              className={`px-3.5 py-2 rounded-t-lg text-xs font-semibold flex items-center gap-2 whitespace-nowrap border-b-2 transition-colors ${
                active
                  ? 'border-amber-500 bg-white text-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
              {t.badge ? (
                <span className="px-1.5 py-0.5 rounded bg-amber-500 text-slate-950 font-mono text-[10px] font-bold">
                  {t.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* ==================== 1. SEMESTERS, OFFERINGS & ENROLLMENT ==================== */}
      {subTab === 'semesters' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs text-slate-500">Academic Years</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">{years.length}</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs text-slate-500">Semesters Configured</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">{semesters.length}</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs text-slate-500">Subject Offerings</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">{semesterOfferings.length}</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs text-slate-500">Active Enrollments</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
                {enrollments.filter((e) => !selectedSemesterId || e.semesterId === selectedSemesterId).length}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            {/* Academic Years */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <h2 className="text-base font-bold text-slate-900">Academic Years</h2>
              <div className="divide-y divide-slate-100">
                {years.map((y) => (
                  <div key={y.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{y.name}</p>
                      <p className="text-xs text-slate-500 font-mono">
                        {y.startDate} to {y.endDate}
                      </p>
                    </div>
                    <span className={`px-2 py-0.5 rounded border text-xs font-semibold ${STATUS_BADGE[y.status] || ''}`}>
                      {humanize(y.status)}
                    </span>
                  </div>
                ))}
              </div>
              <form onSubmit={handleCreateYear} className="grid grid-cols-2 gap-2.5 pt-3 border-t border-slate-100">
                <input
                  required
                  placeholder="e.g. 2027-2028"
                  value={newYear.name}
                  onChange={(e) => setNewYear({ ...newYear, name: e.target.value })}
                  className="col-span-2 px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
                <input
                  type="date"
                  required
                  value={newYear.startDate}
                  onChange={(e) => setNewYear({ ...newYear, startDate: e.target.value })}
                  className="px-3 py-2 border border-slate-300 rounded-lg text-xs"
                />
                <input
                  type="date"
                  required
                  value={newYear.endDate}
                  onChange={(e) => setNewYear({ ...newYear, endDate: e.target.value })}
                  className="px-3 py-2 border border-slate-300 rounded-lg text-xs"
                />
                <button
                  type="submit"
                  className="col-span-2 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Academic Year
                </button>
              </form>
            </div>

            {/* Create Semester */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <h2 className="text-base font-bold text-slate-900">Create Semester</h2>
              <form onSubmit={handleCreateSemester} className="grid grid-cols-2 gap-3">
                <select
                  required
                  value={newSem.academicYearId}
                  onChange={(e) => setNewSem({ ...newSem, academicYearId: e.target.value })}
                  className="px-3 py-2 border border-slate-300 rounded-lg text-xs"
                >
                  <option value="">Academic Year...</option>
                  {years.map((y) => (
                    <option key={y.id} value={y.id}>
                      {y.name}
                    </option>
                  ))}
                </select>
                <select
                  value={newSem.termType}
                  onChange={(e) => setNewSem({ ...newSem, termType: e.target.value as SemesterTermType })}
                  className="px-3 py-2 border border-slate-300 rounded-lg text-xs"
                >
                  <option value="fall">Fall Term</option>
                  <option value="spring">Spring Term</option>
                  <option value="summer">Summer Term</option>
                </select>
                <input
                  required
                  placeholder="Semester name (e.g. Fall 2026)"
                  value={newSem.name}
                  onChange={(e) => setNewSem({ ...newSem, name: e.target.value })}
                  className="col-span-2 px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
                <label className="text-[11px] text-slate-500">
                  Start Date
                  <input
                    type="date"
                    required
                    value={newSem.startDate}
                    onChange={(e) => setNewSem({ ...newSem, startDate: e.target.value })}
                    className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-800"
                  />
                </label>
                <label className="text-[11px] text-slate-500">
                  End Date
                  <input
                    type="date"
                    required
                    value={newSem.endDate}
                    onChange={(e) => setNewSem({ ...newSem, endDate: e.target.value })}
                    className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-800"
                  />
                </label>
                <label className="text-[11px] text-slate-500">
                  Exam Window Start
                  <input
                    type="date"
                    value={newSem.examStartDate}
                    onChange={(e) => setNewSem({ ...newSem, examStartDate: e.target.value })}
                    className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-800"
                  />
                </label>
                <label className="text-[11px] text-slate-500">
                  Grading Policy
                  <select
                    value={newSem.gradingPolicyId}
                    onChange={(e) => setNewSem({ ...newSem, gradingPolicyId: e.target.value })}
                    className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg text-xs text-slate-800"
                  >
                    {policies.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="submit"
                  className="col-span-2 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" /> Create Semester
                </button>
              </form>
            </div>
          </div>

          {/* Semesters Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">All Semesters</h2>
              {storageMode && (
                <span className="text-[11px] text-slate-400 font-mono">
                  Store: {storageMode}
                </span>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 uppercase">
                  <tr>
                    <th className="text-left px-4 py-2.5">Semester</th>
                    <th className="text-left px-4 py-2.5">Term</th>
                    <th className="text-left px-4 py-2.5">Dates</th>
                    <th className="text-left px-4 py-2.5">Exam Window</th>
                    <th className="text-left px-4 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {semesters.map((s) => (
                    <tr key={s.id} className={s.id === selectedSemesterId ? 'bg-amber-50/40' : ''}>
                      <td className="px-4 py-2.5 font-semibold text-slate-900">
                        <button onClick={() => setSelectedSemesterId(s.id)} className="hover:underline text-left">
                          {s.name}
                        </button>
                      </td>
                      <td className="px-4 py-2.5 text-xs text-slate-600 capitalize">{s.termType}</td>
                      <td className="px-4 py-2.5 text-xs font-mono text-slate-600">
                        {s.startDate} → {s.endDate}
                      </td>
                      <td className="px-4 py-2.5 text-xs font-mono text-slate-500">
                        {s.examStartDate ? `${s.examStartDate} → ${s.examEndDate || ''}` : '—'}
                      </td>
                      <td className="px-4 py-2.5">
                        <select
                          value={s.status}
                          onChange={(e) => handleUpdateSemesterStatus(s.id, e.target.value as SemesterStatus)}
                          className={`px-2 py-1 rounded border text-xs font-semibold ${STATUS_BADGE[s.status] || ''}`}
                        >
                          {(['draft', 'enrollment_open', 'active', 'exam_period', 'grading', 'completed', 'archived'] as SemesterStatus[]).map(
                            (st) => (
                              <option key={st} value={st}>
                                {humanize(st)}
                              </option>
                            )
                          )}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Assign Course/Subject & Enroll Students */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <form onSubmit={handleCreateOffering} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-amber-600" /> Assign Course & Subject to Semester
              </h2>
              <div className="grid grid-cols-2 gap-3">
                <select
                  required
                  value={newOffering.courseId}
                  onChange={(e) => setNewOffering({ ...newOffering, courseId: e.target.value, subjectId: '' })}
                  className="px-3 py-2 border border-slate-300 rounded-lg text-xs"
                >
                  <option value="">Select Program / Course...</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} — {c.title}
                    </option>
                  ))}
                </select>
                <select
                  required
                  value={newOffering.subjectId}
                  onChange={(e) => setNewOffering({ ...newOffering, subjectId: e.target.value })}
                  className="px-3 py-2 border border-slate-300 rounded-lg text-xs"
                >
                  <option value="">Select Subject...</option>
                  {availableSubjectsForCourse.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code} — {s.title}
                    </option>
                  ))}
                </select>
                <select
                  value={newOffering.teacherId}
                  onChange={(e) => setNewOffering({ ...newOffering, teacherId: e.target.value })}
                  className="px-3 py-2 border border-slate-300 rounded-lg text-xs"
                >
                  <option value="">Assign Teacher...</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min={0.5}
                    max={12}
                    step={0.5}
                    value={newOffering.creditHours}
                    onChange={(e) => setNewOffering({ ...newOffering, creditHours: Number(e.target.value) })}
                    className="px-2.5 py-2 border border-slate-300 rounded-lg text-xs"
                    placeholder="Credits"
                  />
                  <input
                    value={newOffering.section}
                    onChange={(e) => setNewOffering({ ...newOffering, section: e.target.value })}
                    className="px-2.5 py-2 border border-slate-300 rounded-lg text-xs"
                    placeholder="Sec"
                  />
                </div>
                <label className="col-span-2 flex items-center gap-2 text-xs text-slate-600">
                  <input
                    type="checkbox"
                    checked={newOffering.isRepeatOffering}
                    onChange={(e) => setNewOffering({ ...newOffering, isRepeatOffering: e.target.checked })}
                  />
                  Allow repeat course enrollment
                </label>
              </div>
              <button
                type="submit"
                className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold"
              >
                Add Offering to Selected Semester
              </button>
            </form>

            <form onSubmit={handleEnrollStudents} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-emerald-600" /> Enroll Students
              </h2>
              <select
                required
                value={enrollForm.offeringId}
                onChange={(e) => setEnrollForm({ ...enrollForm, offeringId: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
              >
                <option value="">Select Subject Offering...</option>
                {semesterOfferings.map((o) => {
                  const sub = subjectMap.get(o.subjectId);
                  return (
                    <option key={o.id} value={o.id}>
                      {sub?.code || o.subjectId} — {sub?.title || o.subjectId} (Sec {o.section}, {o.creditHours} Cr)
                    </option>
                  );
                })}
              </select>
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={enrollForm.enrollmentType}
                  onChange={(e) =>
                    setEnrollForm({ ...enrollForm, enrollmentType: e.target.value as EnrollmentType })
                  }
                  className="px-3 py-2 border border-slate-300 rounded-lg text-xs"
                >
                  <option value="regular">Regular Enrollment</option>
                  <option value="repeat">Repeat Course</option>
                  <option value="supplementary">Supplementary</option>
                </select>
                <label className="flex items-center gap-2 text-xs text-slate-700 font-medium">
                  <input
                    type="checkbox"
                    checked={enrollForm.enrollEntireCourse}
                    onChange={(e) =>
                      setEnrollForm({ ...enrollForm, enrollEntireCourse: e.target.checked })
                    }
                  />
                  Bulk enroll course cohort
                </label>
              </div>
              {!enrollForm.enrollEntireCourse && (
                <select
                  required
                  value={enrollForm.studentId}
                  onChange={(e) => setEnrollForm({ ...enrollForm, studentId: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                >
                  <option value="">Select Student...</option>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.rollNo || s.id} — {s.name}
                    </option>
                  ))}
                </select>
              )}
              <button
                type="submit"
                className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold"
              >
                Confirm Semester Enrollment
              </button>
            </form>
          </div>

          {/* Offerings List */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200">
              <h2 className="text-sm font-bold text-slate-900">
                Semester Subject Offerings ({semesterOfferings.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 uppercase">
                  <tr>
                    <th className="text-left px-4 py-2.5">Subject</th>
                    <th className="text-left px-4 py-2.5">Course</th>
                    <th className="text-left px-4 py-2.5">Teacher</th>
                    <th className="text-right px-4 py-2.5">Credits</th>
                    <th className="text-right px-4 py-2.5">Enrolled</th>
                    <th className="text-right px-4 py-2.5">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {semesterOfferings.map((o) => {
                    const sub = subjectMap.get(o.subjectId);
                    const crs = courseMap.get(o.courseId);
                    const tch = o.teacherId ? teacherMap.get(o.teacherId) : undefined;
                    const enrolledCnt = enrollments.filter((e) => e.offeringId === o.id).length;
                    return (
                      <tr key={o.id}>
                        <td className="px-4 py-2.5">
                          <p className="font-semibold text-slate-900 text-xs">
                            {sub?.code || o.subjectId} · {sub?.title || o.subjectId}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            Sec {o.section} {o.isRepeatOffering ? '· Repeat Allowed' : ''}
                          </p>
                        </td>
                        <td className="px-4 py-2.5 text-xs text-slate-700">{crs?.code || o.courseId}</td>
                        <td className="px-4 py-2.5 text-xs text-slate-700">{tch?.name || 'Unassigned'}</td>
                        <td className="px-4 py-2.5 text-xs font-mono text-right">{o.creditHours}</td>
                        <td className="px-4 py-2.5 text-xs font-mono text-right">{enrolledCnt}</td>
                        <td className="px-4 py-2.5 text-right">
                          <button
                            onClick={() => handleDeleteOffering(o.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 rounded"
                            title="Remove offering"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {semesterOfferings.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-6 text-center text-xs text-slate-400">
                        No offerings assigned to this semester yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 2. EXAMINATIONS ==================== */}
      {subTab === 'examinations' && (
        <div className="space-y-6">
          <form onSubmit={handleScheduleExam} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h2 className="text-base font-bold text-slate-900">Schedule Examination</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-3">
              <select
                required
                value={newExam.offeringId}
                onChange={(e) => setNewExam({ ...newExam, offeringId: e.target.value })}
                className="md:col-span-2 px-3 py-2 border border-slate-300 rounded-lg text-xs"
              >
                <option value="">Select Subject Offering...</option>
                {semesterOfferings.map((o) => {
                  const sub = subjectMap.get(o.subjectId);
                  return (
                    <option key={o.id} value={o.id}>
                      {sub?.code} — {sub?.title} (Sec {o.section})
                    </option>
                  );
                })}
              </select>
              <select
                value={newExam.examType}
                onChange={(e) => {
                  const t = e.target.value as AcademicExamType;
                  const defTotal = t === 'midterm' ? 30 : t === 'final' ? 50 : t === 'practical' ? 20 : 100;
                  setNewExam({
                    ...newExam,
                    examType: t,
                    totalMarks: defTotal,
                    passingMarks: Math.round(defTotal * 0.5),
                  });
                }}
                className="px-3 py-2 border border-slate-300 rounded-lg text-xs"
              >
                <option value="midterm">Midterm Examination</option>
                <option value="final">Final Examination</option>
                <option value="practical">Practical / Lab Exam</option>
                <option value="supplementary">Supplementary Exam</option>
              </select>
              <input
                type="date"
                required
                value={newExam.examDate}
                onChange={(e) => setNewExam({ ...newExam, examDate: e.target.value })}
                className="px-3 py-2 border border-slate-300 rounded-lg text-xs"
              />
              <input
                placeholder="Custom title (optional)"
                value={newExam.title}
                onChange={(e) => setNewExam({ ...newExam, title: e.target.value })}
                className="md:col-span-2 px-3 py-2 border border-slate-300 rounded-lg text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min={1}
                  required
                  value={newExam.totalMarks}
                  onChange={(e) => setNewExam({ ...newExam, totalMarks: Number(e.target.value) })}
                  className="px-2.5 py-2 border border-slate-300 rounded-lg text-xs"
                  placeholder="Total"
                />
                <input
                  type="number"
                  min={0}
                  required
                  value={newExam.passingMarks}
                  onChange={(e) => setNewExam({ ...newExam, passingMarks: Number(e.target.value) })}
                  className="px-2.5 py-2 border border-slate-300 rounded-lg text-xs"
                  placeholder="Pass"
                />
              </div>
              <input
                placeholder="Room / Hall"
                value={newExam.room}
                onChange={(e) => setNewExam({ ...newExam, room: e.target.value })}
                className="px-3 py-2 border border-slate-300 rounded-lg text-xs"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" /> Schedule Exam
            </button>
          </form>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200">
              <h2 className="text-sm font-bold text-slate-900">
                Scheduled Examinations ({semesterExams.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 uppercase">
                  <tr>
                    <th className="text-left px-4 py-2.5">Examination</th>
                    <th className="text-left px-4 py-2.5">Type</th>
                    <th className="text-left px-4 py-2.5">Date & Room</th>
                    <th className="text-right px-4 py-2.5">Marks</th>
                    <th className="text-left px-4 py-2.5">Status</th>
                    <th className="text-right px-4 py-2.5">Review</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {semesterExams.map((ex) => (
                    <tr key={ex.id}>
                      <td className="px-4 py-2.5">
                        <p className="font-semibold text-xs text-slate-900">{ex.title}</p>
                        <p className="text-[11px] text-slate-500">
                          {subjectMap.get(ex.subjectId)?.code || ex.subjectId} · Weight {ex.weightPercentage}%
                        </p>
                      </td>
                      <td className="px-4 py-2.5 text-xs capitalize text-slate-700">{ex.examType}</td>
                      <td className="px-4 py-2.5 text-xs font-mono text-slate-600">
                        {ex.examDate} {ex.room ? `· ${ex.room}` : ''}
                      </td>
                      <td className="px-4 py-2.5 text-xs font-mono text-right">
                        {ex.passingMarks}/{ex.totalMarks}
                      </td>
                      <td className="px-4 py-2.5">
                        <span className={`px-2 py-0.5 rounded border text-xs font-semibold ${STATUS_BADGE[ex.status] || ''}`}>
                          {humanize(ex.status)}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          onClick={() => handleOpenReview(ex)}
                          className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-white rounded text-xs font-semibold"
                        >
                          Inspect
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 3. RESULTS APPROVAL ==================== */}
      {subTab === 'approvals' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Results Approval & Publication Queue</h2>
              <p className="text-xs text-slate-500">
                Approve teacher-submitted marks before publishing. Publishing final exams automatically flags failing students as eligible for supplementary exams.
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500 uppercase">
                <tr>
                  <th className="text-left px-4 py-2.5">Examination</th>
                  <th className="text-left px-4 py-2.5">Course / Type</th>
                  <th className="text-left px-4 py-2.5">Status</th>
                  <th className="text-left px-4 py-2.5">Date</th>
                  <th className="text-right px-4 py-2.5">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {approvalExams.map((ex) => (
                  <tr key={ex.id}>
                    <td className="px-4 py-3 font-semibold text-xs text-slate-900">{ex.title}</td>
                    <td className="px-4 py-3 text-xs text-slate-600 capitalize">
                      {courseMap.get(ex.courseId)?.code || ex.courseId} · {ex.examType}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded border text-xs font-semibold ${STATUS_BADGE[ex.status] || ''}`}>
                        {humanize(ex.status)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs font-mono text-slate-500">{ex.examDate}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => handleOpenReview(ex)}
                        className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-lg text-xs font-bold"
                      >
                        Review & Decide
                      </button>
                    </td>
                  </tr>
                ))}
                {approvalExams.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-xs text-slate-400">
                      No submitted examination marks awaiting review.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ==================== 4. SUPPLEMENTARY EXAMS ==================== */}
      {subTab === 'supplementary' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-base font-bold text-slate-900">
              Supplementary Examinations ({supplementary.length})
            </h2>
            <p className="text-xs text-slate-500">
              Track eligible, registered, scheduled, and resolved supplementary attempts. Recording a passing score updates GPA/CGPA and promotion eligibility automatically.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500 uppercase">
                <tr>
                  <th className="text-left px-4 py-2.5">Student</th>
                  <th className="text-left px-4 py-2.5">Subject</th>
                  <th className="text-left px-4 py-2.5">Original Term</th>
                  <th className="text-left px-4 py-2.5">Score</th>
                  <th className="text-left px-4 py-2.5">Status</th>
                  <th className="text-right px-4 py-2.5">Manage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {supplementary.map((sp) => (
                  <tr key={sp.id}>
                    <td className="px-4 py-2.5">
                      <p className="font-semibold text-xs text-slate-900">{sp.studentName}</p>
                      <p className="text-[11px] font-mono text-slate-500">{sp.rollNo}</p>
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-700">
                      {sp.subjectCode} — {sp.subjectTitle}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-600">{sp.originalSemesterName}</td>
                    <td className="px-4 py-2.5 text-xs font-mono text-slate-700">
                      {sp.supplementaryScore != null ? `${sp.supplementaryScore}/${sp.totalMarks || 100}` : '—'}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className={`px-2 py-0.5 rounded border text-xs font-semibold ${STATUS_BADGE[sp.status] || ''}`}>
                        {humanize(sp.status)}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        onClick={() => {
                          setEditingSupp(sp);
                          setSuppStatusInput(sp.status);
                          setSuppScoreInput(sp.supplementaryScore != null ? String(sp.supplementaryScore) : '');
                          setSuppTotalInput(String(sp.totalMarks || 100));
                        }}
                        className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <Edit3 className="w-3 h-3" /> Update
                      </button>
                    </td>
                  </tr>
                ))}
                {supplementary.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-xs text-slate-400">
                      No supplementary registrations recorded.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ==================== 5. PROMOTION MANAGEMENT ==================== */}
      {subTab === 'promotion' && (
        <div className="space-y-4">
          <div className="bg-slate-900 text-white rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-sm">
              <ShieldCheck className="w-5 h-5 text-amber-400 shrink-0" />
              <span>
                Policy-Gated Promotion: Students are <strong>never</strong> promoted automatically. Every decision checks{' '}
                <strong>{activePolicy?.name}</strong> (Min CGPA {activePolicy?.minGpaForPromotion.toFixed(2)}, Max Failed{' '}
                {activePolicy?.maxFailedSubjectsForConditionalPromotion}).
              </span>
            </div>
            <input
              placeholder="Search student or roll no..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs text-white placeholder-slate-400 w-full md:w-64"
            />
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 uppercase">
                  <tr>
                    <th className="text-left px-4 py-2.5">Student</th>
                    <th className="text-right px-4 py-2.5">GPA / CGPA</th>
                    <th className="text-right px-4 py-2.5">Credits</th>
                    <th className="text-center px-4 py-2.5">Pass / Fail / Supp</th>
                    <th className="text-left px-4 py-2.5">Eligibility</th>
                    <th className="text-left px-4 py-2.5">Latest Decision</th>
                    <th className="text-right px-4 py-2.5">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredProgression.map((st) => {
                    const latestDec = st.decisions.find((d) => d.fromSemesterId === st.latestSemesterId) || st.decisions[st.decisions.length - 1];
                    return (
                      <tr key={st.studentId}>
                        <td className="px-4 py-2.5">
                          <p className="font-semibold text-xs text-slate-900">{st.studentName}</p>
                          <p className="text-[11px] font-mono text-slate-500">
                            {st.rollNo} · {st.courseTitle || st.courseId}
                          </p>
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums">
                          {st.latestSemesterGpa.toFixed(2)} / <strong>{st.cgpa.toFixed(2)}</strong>
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums">
                          {st.totalEarnedCredits}/{st.totalAttemptedCredits}
                        </td>
                        <td className="px-4 py-2.5 text-center font-mono text-xs tabular-nums">
                          <span className="text-emerald-700 font-semibold">{st.passedSubjects.length}</span> /{' '}
                          <span className="text-rose-700 font-semibold">{st.failedSubjects.length}</span> /{' '}
                          <span className="text-amber-700 font-semibold">{st.pendingSupplementary.length}</span>
                        </td>
                        <td className="px-4 py-2.5">
                          <span className={`px-2 py-0.5 rounded border text-xs font-semibold ${STATUS_BADGE[st.promotionEligibility] || ''}`}>
                            {humanize(st.promotionEligibility)}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          {latestDec ? (
                            <span className={`px-2 py-0.5 rounded border text-xs font-semibold ${STATUS_BADGE[latestDec.decision] || ''}`}>
                              {humanize(latestDec.decision)}
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400">Pending Review</span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <button
                            onClick={() => {
                              setDecisionTarget(st);
                              setDecisionValue(
                                st.promotionEligibility === 'eligible'
                                  ? 'promoted'
                                  : st.promotionEligibility === 'conditional'
                                  ? 'conditional_promoted'
                                  : 'probation'
                              );
                              setDecisionNotes('');
                              setOverrideReason('');
                              setDecisionToSem(
                                semesters.find((s) => s.id !== st.latestSemesterId)?.id || ''
                              );
                            }}
                            className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-white rounded text-xs font-semibold"
                          >
                            Decide
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 6. GRADING POLICY ==================== */}
      {subTab === 'policies' && activePolicy && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <form onSubmit={handleSavePolicy} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900">Institution Grading & Promotion Policy</h2>
            <label className="block text-xs font-semibold text-slate-700">
              Policy Name
              <input
                required
                value={policyForm.name}
                onChange={(e) => setPolicyForm({ ...policyForm, name: e.target.value })}
                className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-semibold text-slate-700">
                Pass Percentage (%)
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={policyForm.passPercentage}
                  onChange={(e) => setPolicyForm({ ...policyForm, passPercentage: Number(e.target.value) })}
                  className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                Min GPA for Promotion
                <input
                  type="number"
                  step={0.1}
                  min={0}
                  max={activePolicy.scaleMax}
                  value={policyForm.minGpaForPromotion}
                  onChange={(e) => setPolicyForm({ ...policyForm, minGpaForPromotion: Number(e.target.value) })}
                  className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                Max Failed (Conditional)
                <input
                  type="number"
                  min={0}
                  value={policyForm.maxFailedSubjectsForConditionalPromotion}
                  onChange={(e) =>
                    setPolicyForm({
                      ...policyForm,
                      maxFailedSubjectsForConditionalPromotion: Number(e.target.value),
                    })
                  }
                  className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                Max Pending Supplementary
                <input
                  type="number"
                  min={0}
                  value={policyForm.maxPendingSupplementaryForPromotion}
                  onChange={(e) =>
                    setPolicyForm({
                      ...policyForm,
                      maxPendingSupplementaryForPromotion: Number(e.target.value),
                    })
                  }
                  className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono"
                />
              </label>
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={policyForm.allowRepeatForImprovement}
                onChange={(e) =>
                  setPolicyForm({ ...policyForm, allowRepeatForImprovement: e.target.checked })
                }
              />
              Allow repeating courses for grade improvement
            </label>
            <button
              type="submit"
              className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-lg text-xs font-bold"
            >
              Save Policy Thresholds
            </button>
          </form>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200">
              <h2 className="text-sm font-bold text-slate-900">Grade Scale Bands ({activePolicy.scaleMax.toFixed(1)} Scale)</h2>
            </div>
            <table className="w-full text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase">
                <tr>
                  <th className="text-left px-4 py-2">Grade</th>
                  <th className="text-left px-4 py-2">Percentage</th>
                  <th className="text-right px-4 py-2">Points</th>
                  <th className="text-left px-4 py-2">Outcome</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activePolicy.bands.map((b) => (
                  <tr key={b.grade}>
                    <td className="px-4 py-2 font-bold text-slate-900">{b.grade}</td>
                    <td className="px-4 py-2 font-mono text-slate-600">
                      {b.minPercentage}% – {b.maxPercentage}%
                    </td>
                    <td className="px-4 py-2 font-mono text-right">{b.gradePoints.toFixed(2)}</td>
                    <td className="px-4 py-2">
                      <span className={b.isPass ? 'text-emerald-700 font-semibold' : 'text-rose-700 font-semibold'}>
                        {b.isPass ? 'Pass' : 'Fail'} · {b.remarks}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ==================== 7. ACADEMIC REPORTS ==================== */}
      {subTab === 'reports' && report && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Students Evaluated</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                {report.totalStudentsEvaluated}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Cohort Average CGPA</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-indigo-700 mt-1">
                {report.averageCgpa.toFixed(2)}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Promotion Eligible</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
                {report.eligibilityCounts.eligible}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Supplementary Backlog</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-amber-600 mt-1">
                {report.supplementaryStats.eligible +
                  report.supplementaryStats.registered +
                  report.supplementaryStats.scheduled}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h2 className="text-sm font-bold text-slate-900">GPA Standing Distribution</h2>
              {[
                { label: "Dean's List (3.50 – 4.00)", val: report.gpaBands.deanList, color: 'bg-emerald-500' },
                { label: 'Good Standing (2.50 – 3.49)', val: report.gpaBands.goodStanding, color: 'bg-blue-500' },
                { label: 'Marginal (2.00 – 2.49)', val: report.gpaBands.marginal, color: 'bg-amber-500' },
                { label: 'At Risk (< 2.00)', val: report.gpaBands.atRisk, color: 'bg-rose-500' },
              ].map((b) => {
                const pct = Math.round((b.val / Math.max(1, report.totalStudentsEvaluated)) * 100);
                return (
                  <div key={b.label} className="space-y-1">
                    <div className="flex justify-between text-xs font-medium text-slate-700">
                      <span>{b.label}</span>
                      <span className="font-mono">
                        {b.val} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div className={`h-full rounded-full ${b.color}`} style={{ width: `${Math.max(2, pct)}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h2 className="text-sm font-bold text-slate-900">Subjects with Highest Failure Count</h2>
              <div className="divide-y divide-slate-100">
                {report.topFailedSubjects.map((fs) => (
                  <div key={fs.code} className="py-2 flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800">
                      {fs.code} — {fs.title}
                    </span>
                    <span className="font-mono font-bold text-rose-700">{fs.count} student(s)</span>
                  </div>
                ))}
                {report.topFailedSubjects.length === 0 && (
                  <p className="text-xs text-slate-400 py-4">No failing subjects recorded.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL: REVIEW / APPROVE / PUBLISH EXAM MARKS ==================== */}
      {reviewExam && (
        <div className="fixed inset-0 z-[160] bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-3xl max-h-[88vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">{reviewExam.title}</h3>
                <p className="text-xs text-slate-500 capitalize">
                  {reviewExam.examType} · {reviewExam.passingMarks}/{reviewExam.totalMarks} marks · Status:{' '}
                  {humanize(reviewExam.status)}
                </p>
              </div>
              <button onClick={() => setReviewExam(null)} className="p-1.5 text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="overflow-y-auto flex-1 p-6">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase">
                  <tr>
                    <th className="text-left px-3 py-2">Student</th>
                    <th className="text-right px-3 py-2">Score</th>
                    <th className="text-left px-3 py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {reviewRoster.map((r) => (
                    <tr key={r.studentId}>
                      <td className="px-3 py-2">
                        <p className="font-semibold text-slate-900">{r.studentName}</p>
                        <p className="text-[11px] font-mono text-slate-400">{r.rollNo}</p>
                      </td>
                      <td className="px-3 py-2 text-right font-mono">
                        {r.mark ? (r.mark.isAbsent ? 'ABSENT' : `${r.mark.marksObtained}/${r.mark.totalMarks}`) : 'Not entered'}
                      </td>
                      <td className="px-3 py-2">
                        {r.mark ? (
                          <span className={`px-2 py-0.5 rounded border font-semibold ${STATUS_BADGE[r.mark.status] || ''}`}>
                            {humanize(r.mark.status)}
                          </span>
                        ) : (
                          <span className="text-slate-400">Missing</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="px-6 py-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <input
                placeholder="Optional return/rejection note..."
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                className="px-3 py-2 border border-slate-300 rounded-lg text-xs flex-1"
              />
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleReviewAction('reject')}
                  className="px-3 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs font-semibold"
                >
                  Return
                </button>
                <button
                  onClick={() => handleReviewAction('approve')}
                  className="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold"
                >
                  Approve
                </button>
                <button
                  onClick={() => handleReviewAction('publish')}
                  className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold flex items-center gap-1"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Publish Results
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== MODAL: UPDATE SUPPLEMENTARY ==================== */}
      {editingSupp && (
        <div className="fixed inset-0 z-[160] bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleUpdateSupplementary}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-md p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Update Supplementary Attempt</h3>
              <button type="button" onClick={() => setEditingSupp(null)} className="text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              {editingSupp.studentName} · {editingSupp.subjectCode} ({editingSupp.originalSemesterName})
            </p>
            <label className="block text-xs font-semibold text-slate-700">
              Status
              <select
                value={suppStatusInput}
                onChange={(e) => setSuppStatusInput(e.target.value as SupplementaryStatus)}
                className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
              >
                {(['eligible', 'registered', 'scheduled', 'passed', 'failed', 'waived'] as SupplementaryStatus[]).map(
                  (st) => (
                    <option key={st} value={st}>
                      {humanize(st)}
                    </option>
                  )
                )}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-semibold text-slate-700">
                Score (optional)
                <input
                  type="number"
                  min={0}
                  step={0.5}
                  value={suppScoreInput}
                  onChange={(e) => setSuppScoreInput(e.target.value)}
                  className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                Total Marks
                <input
                  type="number"
                  min={1}
                  value={suppTotalInput}
                  onChange={(e) => setSuppTotalInput(e.target.value)}
                  className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
                />
              </label>
            </div>
            <button
              type="submit"
              className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold"
            >
              Save Supplementary Update
            </button>
          </form>
        </div>
      )}

      {/* ==================== MODAL: PROMOTION DECISION ==================== */}
      {decisionTarget && (
        <div className="fixed inset-0 z-[160] bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitDecision}
            className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Record Progression Decision</h3>
              <button type="button" onClick={() => setDecisionTarget(null)} className="text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1 text-xs">
              <p className="font-bold text-slate-900">
                {decisionTarget.studentName} ({decisionTarget.rollNo})
              </p>
              <p className="font-mono text-slate-600">
                CGPA: {decisionTarget.cgpa.toFixed(2)} · Earned: {decisionTarget.totalEarnedCredits}/
                {decisionTarget.totalAttemptedCredits} Cr · Failed: {decisionTarget.failedSubjects.length} · Supp:{' '}
                {decisionTarget.pendingSupplementary.length}
              </p>
              <p className="text-slate-700 pt-1">
                Policy Eligibility:{' '}
                <strong className="uppercase">{humanize(decisionTarget.promotionEligibility)}</strong> —{' '}
                {decisionTarget.eligibilityReasons.join(' ')}
              </p>
            </div>

            <label className="block text-xs font-semibold text-slate-700">
              Decision
              <select
                value={decisionValue}
                onChange={(e) => setDecisionValue(e.target.value as ProgressionDecisionType)}
                className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                <option value="promoted">Promote to Next Semester</option>
                <option value="conditional_promoted">Conditional Promotion (Clear Supplementary)</option>
                <option value="probation">Academic Probation</option>
                <option value="retained">Retain in Current Semester</option>
              </select>
            </label>

            {(decisionValue === 'promoted' || decisionValue === 'conditional_promoted') && (
              <label className="block text-xs font-semibold text-slate-700">
                Target Next Semester
                <select
                  value={decisionToSem}
                  onChange={(e) => setDecisionToSem(e.target.value)}
                  className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                >
                  <option value="">Select target semester...</option>
                  {semesters.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {decisionTarget.promotionEligibility === 'not_eligible' &&
              (decisionValue === 'promoted' || decisionValue === 'conditional_promoted') && (
                <label className="block text-xs font-semibold text-rose-700">
                  Required Policy Override Justification
                  <textarea
                    required
                    rows={2}
                    value={overrideReason}
                    onChange={(e) => setOverrideReason(e.target.value)}
                    placeholder="Explain academic council approval for overriding promotion policy..."
                    className="mt-1 w-full px-3 py-2 border border-rose-300 rounded-lg text-xs"
                  />
                </label>
              )}

            <label className="block text-xs font-semibold text-slate-700">
              Administrative Notes (optional)
              <input
                value={decisionNotes}
                onChange={(e) => setDecisionNotes(e.target.value)}
                className="mt-1 w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
              />
            </label>

            <button
              type="submit"
              className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold"
            >
              Confirm Progression Decision
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
