import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { SupabaseClient } from '@supabase/supabase-js';
import {
  AcademicExamType,
  AcademicYear,
  AcademicYearStatus,
  Course,
  EnrollmentStatus,
  EnrollmentType,
  Examination,
  ExaminationStatus,
  ExamMark,
  GradingPolicy,
  GradingScaleBand,
  MarkStatus,
  ProgressionDecision,
  ProgressionDecisionType,
  PromotionEligibility,
  Semester,
  SemesterCourseOffering,
  SemesterEnrollment,
  SemesterStatus,
  SemesterTermType,
  StudentProgressionSummary,
  StudentSemesterSummary,
  Subject,
  SubjectResultBreakdown,
  SupplementaryRegistration,
  SupplementaryStatus,
  User,
} from '../types';
import { DEMO_UNIV_ID } from '../constants/enterpriseDemoUniversity';
import { eduosRepository } from './eduosRepository';

export type AcademicStorageMode = 'normalized_tables' | 'tenant_records_supabase' | 'local_json';

interface AcademicStoreData {
  years: AcademicYear[];
  policies: GradingPolicy[];
  semesters: Semester[];
  offerings: SemesterCourseOffering[];
  enrollments: SemesterEnrollment[];
  examinations: Examination[];
  marks: ExamMark[];
  supplementary: SupplementaryRegistration[];
  decisions: ProgressionDecision[];
}

const EMPTY_STORE: AcademicStoreData = {
  years: [],
  policies: [],
  semesters: [],
  offerings: [],
  enrollments: [],
  examinations: [],
  marks: [],
  supplementary: [],
  decisions: [],
};

const TENANT_REC_COLLECTIONS = {
  years: 'academic_years',
  policies: 'academic_grading_policies',
  semesters: 'academic_semesters',
  offerings: 'academic_offerings',
  enrollments: 'academic_enrollments',
  examinations: 'academic_examinations',
  marks: 'academic_exam_marks',
  supplementary: 'academic_supplementary',
  decisions: 'academic_progression_decisions',
} as const;

export const DEFAULT_GRADING_BANDS: GradingScaleBand[] = [
  { grade: 'A', minPercentage: 85, maxPercentage: 100, gradePoints: 4.0, isPass: true, remarks: 'Outstanding' },
  { grade: 'A-', minPercentage: 80, maxPercentage: 84.99, gradePoints: 3.7, isPass: true, remarks: 'Excellent' },
  { grade: 'B+', minPercentage: 75, maxPercentage: 79.99, gradePoints: 3.3, isPass: true, remarks: 'Very Good' },
  { grade: 'B', minPercentage: 70, maxPercentage: 74.99, gradePoints: 3.0, isPass: true, remarks: 'Good' },
  { grade: 'B-', minPercentage: 65, maxPercentage: 69.99, gradePoints: 2.7, isPass: true, remarks: 'Above Average' },
  { grade: 'C+', minPercentage: 60, maxPercentage: 64.99, gradePoints: 2.3, isPass: true, remarks: 'Satisfactory' },
  { grade: 'C', minPercentage: 55, maxPercentage: 59.99, gradePoints: 2.0, isPass: true, remarks: 'Acceptable' },
  { grade: 'D', minPercentage: 50, maxPercentage: 54.99, gradePoints: 1.5, isPass: true, remarks: 'Marginal Pass' },
  { grade: 'F', minPercentage: 0, maxPercentage: 49.99, gradePoints: 0.0, isPass: false, remarks: 'Fail' },
];

export function buildDefaultGradingPolicy(institutionId: string, name?: string): GradingPolicy {
  const now = new Date().toISOString();
  return {
    id: `gpol-${institutionId}-default`,
    institutionId,
    name: name || 'Standard 4.0 Semester Policy',
    isDefault: true,
    scaleMax: 4.0,
    passPercentage: 50,
    minGpaForPromotion: 2.0,
    maxFailedSubjectsForConditionalPromotion: 2,
    maxPendingSupplementaryForPromotion: 2,
    allowRepeatForImprovement: true,
    bands: DEFAULT_GRADING_BANDS.map((b) => ({ ...b })),
    createdAt: now,
    updatedAt: now,
  };
}

export function resolveGradeBand(percentage: number, policy: GradingPolicy): GradingScaleBand {
  const clamped = Math.max(0, Math.min(100, Number(percentage.toFixed(2))));
  const sorted = [...(policy.bands?.length ? policy.bands : DEFAULT_GRADING_BANDS)].sort(
    (a, b) => b.minPercentage - a.minPercentage
  );
  for (const band of sorted) {
    if (clamped >= band.minPercentage) {
      return {
        ...band,
        isPass: band.isPass && clamped >= policy.passPercentage,
      };
    }
  }
  return {
    grade: 'F',
    minPercentage: 0,
    maxPercentage: Math.max(0, policy.passPercentage - 0.01),
    gradePoints: 0,
    isPass: false,
    remarks: 'Fail',
  };
}

export function round2(val: number): number {
  return Math.round((Number.isFinite(val) ? val : 0) * 100) / 100;
}

class AcademicRepository {
  private dataDir = '';
  private localPath = '';
  private storageMode: AcademicStorageMode = 'local_json';
  private supabase: SupabaseClient | null = null;
  private initialized = false;
  private store: AcademicStoreData = {
    years: [],
    policies: [],
    semesters: [],
    offerings: [],
    enrollments: [],
    examinations: [],
    marks: [],
    supplementary: [],
    decisions: [],
  };

  getStorageMode(): AcademicStorageMode {
    return this.storageMode;
  }

  isPostgresActive(): boolean {
    return this.storageMode === 'normalized_tables' || this.storageMode === 'tenant_records_supabase';
  }

  isNormalizedTablesActive(): boolean {
    return this.storageMode === 'normalized_tables';
  }

  newId(prefix: string): string {
    return `${prefix}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  }

  async init(dataDir: string): Promise<void> {
    if (this.initialized) return;
    this.dataDir = dataDir;
    this.localPath = path.join(dataDir, 'academic_store.json');
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }

    this.supabase = eduosRepository.isSupabaseActive() ? eduosRepository.getSupabaseClient() : null;

    if (this.supabase) {
      const hasNormalized = await this.probeNormalizedTables();
      if (hasNormalized) {
        this.storageMode = 'normalized_tables';
        await this.loadFromNormalizedTables();
      } else {
        this.storageMode = 'tenant_records_supabase';
        await this.loadFromTenantRecords();
      }
    } else {
      this.storageMode = 'local_json';
      this.loadFromLocalJson();
    }

    // Ensure every institution has a default grading policy
    const institutions = eduosRepository.getPublicInstitutions();
    for (const inst of institutions) {
      if (!this.store.policies.some((p) => p.institutionId === inst.id)) {
        const pol = buildDefaultGradingPolicy(
          inst.id,
          inst.id === DEMO_UNIV_ID
            ? 'Veritas 4.0 HEC Semester Policy'
            : `${inst.shortCode} 4.0 Grading Policy`
        );
        await this.upsertPolicy(pol);
      }
    }

    // Seed Veritas National University demo academic records if none exist yet
    await this.seedDemoVeritasAcademicsIfEmpty();

    this.initialized = true;
  }

  private async probeNormalizedTables(): Promise<boolean> {
    if (!this.supabase) return false;
    try {
      const { error } = await this.supabase.from('academic_years').select('id').limit(1);
      if (error) return false;
      const { error: e2 } = await this.supabase.from('progression_decisions').select('id').limit(1);
      return !e2;
    } catch {
      return false;
    }
  }

  private loadFromLocalJson() {
    if (!this.localPath || !fs.existsSync(this.localPath)) {
      this.store = {
        years: [],
        policies: [],
        semesters: [],
        offerings: [],
        enrollments: [],
        examinations: [],
        marks: [],
        supplementary: [],
        decisions: [],
      };
      return;
    }
    try {
      const raw = JSON.parse(fs.readFileSync(this.localPath, 'utf8'));
      this.store = {
        years: Array.isArray(raw.years) ? raw.years : [],
        policies: Array.isArray(raw.policies) ? raw.policies : [],
        semesters: Array.isArray(raw.semesters) ? raw.semesters : [],
        offerings: Array.isArray(raw.offerings) ? raw.offerings : [],
        enrollments: Array.isArray(raw.enrollments) ? raw.enrollments : [],
        examinations: Array.isArray(raw.examinations) ? raw.examinations : [],
        marks: Array.isArray(raw.marks) ? raw.marks : [],
        supplementary: Array.isArray(raw.supplementary) ? raw.supplementary : [],
        decisions: Array.isArray(raw.decisions) ? raw.decisions : [],
      };
    } catch (err) {
      console.warn('Could not parse local academic_store.json, starting empty:', err);
      this.store = { ...EMPTY_STORE };
    }
  }

  private persistLocalJson() {
    if (!this.localPath) return;
    try {
      fs.writeFileSync(this.localPath, JSON.stringify(this.store, null, 2), 'utf8');
    } catch (err) {
      console.error('Failed to write academic_store.json:', err);
    }
  }

  private async fetchAllRows(table: string): Promise<any[]> {
    if (!this.supabase) return [];
    const out: any[] = [];
    const pageSize = 1000;
    let from = 0;
    while (true) {
      const { data, error } = await this.supabase.from(table).select('*').range(from, from + pageSize - 1);
      if (error) throw error;
      const batch = data || [];
      out.push(...batch);
      if (batch.length < pageSize) break;
      from += pageSize;
    }
    return out;
  }

  private async loadFromNormalizedTables(): Promise<void> {
    if (!this.supabase) return;
    const [years, policies, semesters, offerings, enrollments, exams, marks, supp, decisions] =
      await Promise.all([
        this.fetchAllRows('academic_years'),
        this.fetchAllRows('grading_policies'),
        this.fetchAllRows('semesters'),
        this.fetchAllRows('semester_course_offerings'),
        this.fetchAllRows('semester_enrollments'),
        this.fetchAllRows('examinations'),
        this.fetchAllRows('exam_marks'),
        this.fetchAllRows('supplementary_registrations'),
        this.fetchAllRows('progression_decisions'),
      ]);

    this.store = {
      years: years.map((r) => ({
        id: r.id,
        institutionId: r.institution_id,
        name: r.name,
        startDate: r.start_date,
        endDate: r.end_date,
        status: r.status as AcademicYearStatus,
        createdAt: r.created_at,
        updatedAt: r.updated_at || undefined,
      })),
      policies: policies.map((r) => ({
        id: r.id,
        institutionId: r.institution_id,
        name: r.name,
        isDefault: Boolean(r.is_default),
        scaleMax: Number(r.scale_max),
        passPercentage: Number(r.pass_percentage),
        minGpaForPromotion: Number(r.min_gpa_for_promotion),
        maxFailedSubjectsForConditionalPromotion: Number(r.max_failed_subjects_conditional),
        maxPendingSupplementaryForPromotion: Number(r.max_pending_supplementary_promotion),
        allowRepeatForImprovement: Boolean(r.allow_repeat_for_improvement),
        bands: Array.isArray(r.bands) ? r.bands : DEFAULT_GRADING_BANDS,
        createdAt: r.created_at,
        updatedAt: r.updated_at || undefined,
      })),
      semesters: semesters.map((r) => ({
        id: r.id,
        institutionId: r.institution_id,
        academicYearId: r.academic_year_id,
        name: r.name,
        sequenceNumber: Number(r.sequence_number),
        termType: r.term_type as SemesterTermType,
        startDate: r.start_date,
        endDate: r.end_date,
        addDropDeadline: r.add_drop_deadline || undefined,
        examStartDate: r.exam_start_date || undefined,
        examEndDate: r.exam_end_date || undefined,
        gradingPolicyId: r.grading_policy_id || undefined,
        status: r.status as SemesterStatus,
        createdAt: r.created_at,
        updatedAt: r.updated_at || undefined,
      })),
      offerings: offerings.map((r) => ({
        id: r.id,
        institutionId: r.institution_id,
        semesterId: r.semester_id,
        courseId: r.course_id,
        subjectId: r.subject_id,
        teacherId: r.teacher_id || undefined,
        creditHours: Number(r.credit_hours),
        section: r.section || 'A',
        isRepeatOffering: Boolean(r.is_repeat_offering),
        maxMarks: Number(r.max_marks),
        midtermWeightPct: Number(r.midterm_weight_pct),
        finalWeightPct: Number(r.final_weight_pct),
        practicalWeightPct: Number(r.practical_weight_pct),
        createdAt: r.created_at,
      })),
      enrollments: enrollments.map((r) => ({
        id: r.id,
        institutionId: r.institution_id,
        semesterId: r.semester_id,
        studentId: r.student_id,
        courseId: r.course_id,
        offeringId: r.offering_id,
        subjectId: r.subject_id,
        creditHours: Number(r.credit_hours),
        enrollmentType: r.enrollment_type as EnrollmentType,
        status: r.status as EnrollmentStatus,
        enrolledAt: r.enrolled_at,
      })),
      examinations: exams.map((r) => ({
        id: r.id,
        institutionId: r.institution_id,
        semesterId: r.semester_id,
        offeringId: r.offering_id,
        courseId: r.course_id,
        subjectId: r.subject_id,
        title: r.title,
        examType: r.exam_type as AcademicExamType,
        examDate: r.exam_date,
        startTime: r.start_time || undefined,
        endTime: r.end_time || undefined,
        room: r.room || undefined,
        totalMarks: Number(r.total_marks),
        passingMarks: Number(r.passing_marks),
        weightPercentage: Number(r.weight_percentage),
        status: r.status as ExaminationStatus,
        createdBy: r.created_by,
        approvedBy: r.approved_by || undefined,
        approvedAt: r.approved_at || undefined,
        publishedBy: r.published_by || undefined,
        publishedAt: r.published_at || undefined,
        createdAt: r.created_at,
        updatedAt: r.updated_at || undefined,
      })),
      marks: marks.map((r) => ({
        id: r.id,
        institutionId: r.institution_id,
        examinationId: r.examination_id,
        semesterId: r.semester_id,
        offeringId: r.offering_id,
        courseId: r.course_id,
        subjectId: r.subject_id,
        studentId: r.student_id,
        marksObtained: Number(r.marks_obtained),
        totalMarks: Number(r.total_marks),
        isAbsent: Boolean(r.is_absent),
        attemptType: r.attempt_type as EnrollmentType,
        remarks: r.remarks || undefined,
        status: r.status as MarkStatus,
        rejectionReason: r.rejection_reason || undefined,
        enteredBy: r.entered_by,
        enteredAt: r.entered_at,
        approvedBy: r.approved_by || undefined,
        approvedAt: r.approved_at || undefined,
        publishedAt: r.published_at || undefined,
        updatedAt: r.updated_at || undefined,
      })),
      supplementary: supp.map((r) => ({
        id: r.id,
        institutionId: r.institution_id,
        studentId: r.student_id,
        courseId: r.course_id,
        subjectId: r.subject_id,
        originalSemesterId: r.original_semester_id,
        targetSemesterId: r.target_semester_id || undefined,
        originalMarkId: r.original_mark_id || undefined,
        attemptNumber: Number(r.attempt_number),
        status: r.status as SupplementaryStatus,
        supplementaryScore: r.supplementary_score != null ? Number(r.supplementary_score) : undefined,
        totalMarks: r.total_marks != null ? Number(r.total_marks) : undefined,
        resolvedAt: r.resolved_at || undefined,
        notes: r.notes || undefined,
        createdAt: r.created_at,
        updatedAt: r.updated_at || undefined,
      })),
      decisions: decisions.map((r) => ({
        id: r.id,
        institutionId: r.institution_id,
        studentId: r.student_id,
        fromSemesterId: r.from_semester_id,
        toSemesterId: r.to_semester_id || undefined,
        policyId: r.policy_id || undefined,
        gpa: Number(r.gpa),
        cgpa: Number(r.cgpa),
        earnedCreditHours: Number(r.earned_credit_hours),
        attemptedCreditHours: Number(r.attempted_credit_hours),
        passedSubjectsCount: Number(r.passed_subjects_count),
        failedSubjectsCount: Number(r.failed_subjects_count),
        pendingSupplementaryCount: Number(r.pending_supplementary_count),
        policyEligibility: r.policy_eligibility as PromotionEligibility,
        policyReasons: Array.isArray(r.policy_reasons) ? r.policy_reasons : [],
        decision: r.decision as ProgressionDecisionType,
        decidedBy: r.decided_by || undefined,
        decidedAt: r.decided_at || undefined,
        notes: r.notes || undefined,
        createdAt: r.created_at,
        updatedAt: r.updated_at || undefined,
      })),
    };
  }

  private async loadFromTenantRecords(): Promise<void> {
    if (!this.supabase) return;
    const collectionNames = Object.values(TENANT_REC_COLLECTIONS);
    const allRows: any[] = [];
    let from = 0;
    const pageSize = 1000;
    while (true) {
      const { data, error } = await this.supabase
        .from('tenant_records')
        .select('collection_name, id, institution_id, data')
        .in('collection_name', collectionNames)
        .range(from, from + pageSize - 1);
      if (error) {
        console.warn('Could not load academic tenant_records from Supabase, falling back to local JSON:', error.message);
        this.storageMode = 'local_json';
        this.loadFromLocalJson();
        return;
      }
      const batch = data || [];
      allRows.push(...batch);
      if (batch.length < pageSize) break;
      from += pageSize;
    }

    const next: AcademicStoreData = {
      years: [],
      policies: [],
      semesters: [],
      offerings: [],
      enrollments: [],
      examinations: [],
      marks: [],
      supplementary: [],
      decisions: [],
    };
    for (const row of allRows) {
      const item = { ...(row.data || {}), id: row.id, institutionId: row.institution_id };
      switch (row.collection_name) {
        case TENANT_REC_COLLECTIONS.years:
          next.years.push(item as AcademicYear);
          break;
        case TENANT_REC_COLLECTIONS.policies:
          next.policies.push(item as GradingPolicy);
          break;
        case TENANT_REC_COLLECTIONS.semesters:
          next.semesters.push(item as Semester);
          break;
        case TENANT_REC_COLLECTIONS.offerings:
          next.offerings.push(item as SemesterCourseOffering);
          break;
        case TENANT_REC_COLLECTIONS.enrollments:
          next.enrollments.push(item as SemesterEnrollment);
          break;
        case TENANT_REC_COLLECTIONS.examinations:
          next.examinations.push(item as Examination);
          break;
        case TENANT_REC_COLLECTIONS.marks:
          next.marks.push(item as ExamMark);
          break;
        case TENANT_REC_COLLECTIONS.supplementary:
          next.supplementary.push(item as SupplementaryRegistration);
          break;
        case TENANT_REC_COLLECTIONS.decisions:
          next.decisions.push(item as ProgressionDecision);
          break;
      }
    }
    this.store = next;
    this.persistLocalJson();
  }

  private async persistTenantRecord(
    collectionName: string,
    item: { id: string; institutionId: string }
  ): Promise<void> {
    if (this.storageMode === 'tenant_records_supabase' && this.supabase) {
      const { error } = await this.supabase.from('tenant_records').upsert(
        {
          collection_name: collectionName,
          id: item.id,
          institution_id: item.institutionId,
          data: item,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'collection_name,id' }
      );
      if (error) {
        throw new Error(`Supabase write failed (${collectionName}): ${error.message}`);
      }
    }
    this.persistLocalJson();
  }

  private async persistTenantRecordsBatch(
    collectionName: string,
    items: Array<{ id: string; institutionId: string }>
  ): Promise<void> {
    if (items.length === 0) return;
    if (this.storageMode === 'tenant_records_supabase' && this.supabase) {
      const nowIso = new Date().toISOString();
      const rows = items.map((item) => ({
        collection_name: collectionName,
        id: item.id,
        institution_id: item.institutionId,
        data: item,
        updated_at: nowIso,
      }));
      for (let i = 0; i < rows.length; i += 200) {
        const chunk = rows.slice(i, i + 200);
        const { error } = await this.supabase
          .from('tenant_records')
          .upsert(chunk, { onConflict: 'collection_name,id' });
        if (error) {
          throw new Error(`Supabase batch write failed (${collectionName}): ${error.message}`);
        }
      }
    }
    this.persistLocalJson();
  }

  private async deleteTenantRecord(
    collectionName: string,
    institutionId: string,
    id: string
  ): Promise<void> {
    if (this.storageMode === 'tenant_records_supabase' && this.supabase) {
      const { error } = await this.supabase
        .from('tenant_records')
        .delete()
        .eq('collection_name', collectionName)
        .eq('institution_id', institutionId)
        .eq('id', id);
      if (error) {
        throw new Error(`Supabase delete failed (${collectionName}): ${error.message}`);
      }
    }
    this.persistLocalJson();
  }

  private replaceInMemory<T extends { id: string }>(arr: T[], item: T): void {
    const idx = arr.findIndex((x) => x.id === item.id);
    if (idx >= 0) {
      arr[idx] = item;
    } else {
      arr.push(item);
    }
  }

  // ==================== READS (STRICTLY TENANT-ISOLATED) ====================

  listYears(institutionId: string): AcademicYear[] {
    return this.store.years
      .filter((y) => y.institutionId === institutionId)
      .sort((a, b) => b.startDate.localeCompare(a.startDate));
  }

  listPolicies(institutionId: string): GradingPolicy[] {
    return this.store.policies.filter((p) => p.institutionId === institutionId);
  }

  getActivePolicy(institutionId: string, policyId?: string): GradingPolicy {
    const policies = this.listPolicies(institutionId);
    if (policyId) {
      const found = policies.find((p) => p.id === policyId);
      if (found) return found;
    }
    return policies.find((p) => p.isDefault) || policies[0] || buildDefaultGradingPolicy(institutionId);
  }

  listSemesters(institutionId: string, academicYearId?: string): Semester[] {
    return this.store.semesters
      .filter(
        (s) =>
          s.institutionId === institutionId &&
          (!academicYearId || s.academicYearId === academicYearId)
      )
      .sort((a, b) => a.startDate.localeCompare(b.startDate));
  }

  getSemesterById(institutionId: string, semesterId: string): Semester | undefined {
    return this.store.semesters.find(
      (s) => s.institutionId === institutionId && s.id === semesterId
    );
  }

  listOfferings(
    institutionId: string,
    filters?: { semesterId?: string; courseId?: string; teacherId?: string }
  ): SemesterCourseOffering[] {
    return this.store.offerings.filter(
      (o) =>
        o.institutionId === institutionId &&
        (!filters?.semesterId || o.semesterId === filters.semesterId) &&
        (!filters?.courseId || o.courseId === filters.courseId) &&
        (!filters?.teacherId || o.teacherId === filters.teacherId)
    );
  }

  getOfferingById(institutionId: string, offeringId: string): SemesterCourseOffering | undefined {
    return this.store.offerings.find(
      (o) => o.institutionId === institutionId && o.id === offeringId
    );
  }

  listEnrollments(
    institutionId: string,
    filters?: { semesterId?: string; studentId?: string; offeringId?: string; courseId?: string }
  ): SemesterEnrollment[] {
    return this.store.enrollments.filter(
      (e) =>
        e.institutionId === institutionId &&
        (!filters?.semesterId || e.semesterId === filters.semesterId) &&
        (!filters?.studentId || e.studentId === filters.studentId) &&
        (!filters?.offeringId || e.offeringId === filters.offeringId) &&
        (!filters?.courseId || e.courseId === filters.courseId)
    );
  }

  listExaminations(
    institutionId: string,
    filters?: {
      semesterId?: string;
      offeringId?: string;
      courseId?: string;
      subjectId?: string;
      examType?: AcademicExamType;
      status?: ExaminationStatus;
    }
  ): Examination[] {
    return this.store.examinations
      .filter(
        (ex) =>
          ex.institutionId === institutionId &&
          (!filters?.semesterId || ex.semesterId === filters.semesterId) &&
          (!filters?.offeringId || ex.offeringId === filters.offeringId) &&
          (!filters?.courseId || ex.courseId === filters.courseId) &&
          (!filters?.subjectId || ex.subjectId === filters.subjectId) &&
          (!filters?.examType || ex.examType === filters.examType) &&
          (!filters?.status || ex.status === filters.status)
      )
      .sort((a, b) => b.examDate.localeCompare(a.examDate));
  }

  getExaminationById(institutionId: string, examId: string): Examination | undefined {
    return this.store.examinations.find(
      (ex) => ex.institutionId === institutionId && ex.id === examId
    );
  }

  listMarks(
    institutionId: string,
    filters?: {
      examinationId?: string;
      semesterId?: string;
      studentId?: string;
      offeringId?: string;
      subjectId?: string;
      status?: MarkStatus;
    }
  ): ExamMark[] {
    return this.store.marks.filter(
      (m) =>
        m.institutionId === institutionId &&
        (!filters?.examinationId || m.examinationId === filters.examinationId) &&
        (!filters?.semesterId || m.semesterId === filters.semesterId) &&
        (!filters?.studentId || m.studentId === filters.studentId) &&
        (!filters?.offeringId || m.offeringId === filters.offeringId) &&
        (!filters?.subjectId || m.subjectId === filters.subjectId) &&
        (!filters?.status || m.status === filters.status)
    );
  }

  listSupplementary(
    institutionId: string,
    filters?: { studentId?: string; status?: SupplementaryStatus; subjectId?: string }
  ): SupplementaryRegistration[] {
    return this.store.supplementary
      .filter(
        (s) =>
          s.institutionId === institutionId &&
          (!filters?.studentId || s.studentId === filters.studentId) &&
          (!filters?.status || s.status === filters.status) &&
          (!filters?.subjectId || s.subjectId === filters.subjectId)
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  getSupplementaryById(institutionId: string, id: string): SupplementaryRegistration | undefined {
    return this.store.supplementary.find(
      (s) => s.institutionId === institutionId && s.id === id
    );
  }

  listDecisions(
    institutionId: string,
    filters?: { studentId?: string; fromSemesterId?: string }
  ): ProgressionDecision[] {
    return this.store.decisions.filter(
      (d) =>
        d.institutionId === institutionId &&
        (!filters?.studentId || d.studentId === filters.studentId) &&
        (!filters?.fromSemesterId || d.fromSemesterId === filters.fromSemesterId)
    );
  }

  // ==================== WRITES (STRICTLY TENANT-ISOLATED) ====================

  async upsertYear(year: AcademicYear): Promise<AcademicYear> {
    if (this.storageMode === 'normalized_tables' && this.supabase) {
      const { error } = await this.supabase.from('academic_years').upsert(
        {
          id: year.id,
          institution_id: year.institutionId,
          name: year.name,
          start_date: year.startDate,
          end_date: year.endDate,
          status: year.status,
          created_at: year.createdAt,
          updated_at: year.updatedAt || new Date().toISOString(),
        },
        { onConflict: 'id' }
      );
      if (error) throw new Error(error.message);
    } else {
      await this.persistTenantRecord(TENANT_REC_COLLECTIONS.years, year);
    }
    this.replaceInMemory(this.store.years, year);
    return year;
  }

  async upsertPolicy(policy: GradingPolicy): Promise<GradingPolicy> {
    if (policy.isDefault) {
      for (const other of this.store.policies) {
        if (other.institutionId === policy.institutionId && other.id !== policy.id && other.isDefault) {
          other.isDefault = false;
          if (this.storageMode === 'normalized_tables' && this.supabase) {
            await this.supabase
              .from('grading_policies')
              .update({ is_default: false })
              .eq('institution_id', policy.institutionId)
              .eq('id', other.id);
          } else {
            await this.persistTenantRecord(TENANT_REC_COLLECTIONS.policies, other);
          }
        }
      }
    }
    if (this.storageMode === 'normalized_tables' && this.supabase) {
      const { error } = await this.supabase.from('grading_policies').upsert(
        {
          id: policy.id,
          institution_id: policy.institutionId,
          name: policy.name,
          is_default: policy.isDefault,
          scale_max: policy.scaleMax,
          pass_percentage: policy.passPercentage,
          min_gpa_for_promotion: policy.minGpaForPromotion,
          max_failed_subjects_conditional: policy.maxFailedSubjectsForConditionalPromotion,
          max_pending_supplementary_promotion: policy.maxPendingSupplementaryForPromotion,
          allow_repeat_for_improvement: policy.allowRepeatForImprovement,
          bands: policy.bands,
          created_at: policy.createdAt,
          updated_at: policy.updatedAt || new Date().toISOString(),
        },
        { onConflict: 'id' }
      );
      if (error) throw new Error(error.message);
    } else {
      await this.persistTenantRecord(TENANT_REC_COLLECTIONS.policies, policy);
    }
    this.replaceInMemory(this.store.policies, policy);
    return policy;
  }

  async upsertSemester(semester: Semester): Promise<Semester> {
    if (this.storageMode === 'normalized_tables' && this.supabase) {
      const { error } = await this.supabase.from('semesters').upsert(
        {
          id: semester.id,
          institution_id: semester.institutionId,
          academic_year_id: semester.academicYearId,
          name: semester.name,
          sequence_number: semester.sequenceNumber,
          term_type: semester.termType,
          start_date: semester.startDate,
          end_date: semester.endDate,
          add_drop_deadline: semester.addDropDeadline || null,
          exam_start_date: semester.examStartDate || null,
          exam_end_date: semester.examEndDate || null,
          grading_policy_id: semester.gradingPolicyId || null,
          status: semester.status,
          created_at: semester.createdAt,
          updated_at: semester.updatedAt || new Date().toISOString(),
        },
        { onConflict: 'id' }
      );
      if (error) throw new Error(error.message);
    } else {
      await this.persistTenantRecord(TENANT_REC_COLLECTIONS.semesters, semester);
    }
    this.replaceInMemory(this.store.semesters, semester);
    return semester;
  }

  async upsertOffering(offering: SemesterCourseOffering): Promise<SemesterCourseOffering> {
    if (this.storageMode === 'normalized_tables' && this.supabase) {
      const { error } = await this.supabase.from('semester_course_offerings').upsert(
        {
          id: offering.id,
          institution_id: offering.institutionId,
          semester_id: offering.semesterId,
          course_id: offering.courseId,
          subject_id: offering.subjectId,
          teacher_id: offering.teacherId || null,
          credit_hours: offering.creditHours,
          section: offering.section,
          is_repeat_offering: offering.isRepeatOffering,
          max_marks: offering.maxMarks,
          midterm_weight_pct: offering.midtermWeightPct,
          final_weight_pct: offering.finalWeightPct,
          practical_weight_pct: offering.practicalWeightPct,
          created_at: offering.createdAt,
        },
        { onConflict: 'id' }
      );
      if (error) throw new Error(error.message);
    } else {
      await this.persistTenantRecord(TENANT_REC_COLLECTIONS.offerings, offering);
    }
    this.replaceInMemory(this.store.offerings, offering);
    return offering;
  }

  async deleteOffering(institutionId: string, offeringId: string): Promise<boolean> {
    const exists = this.getOfferingById(institutionId, offeringId);
    if (!exists) return false;
    if (this.storageMode === 'normalized_tables' && this.supabase) {
      const { error } = await this.supabase
        .from('semester_course_offerings')
        .delete()
        .eq('institution_id', institutionId)
        .eq('id', offeringId);
      if (error) throw new Error(error.message);
    } else {
      await this.deleteTenantRecord(TENANT_REC_COLLECTIONS.offerings, institutionId, offeringId);
    }
    this.store.offerings = this.store.offerings.filter(
      (o) => !(o.institutionId === institutionId && o.id === offeringId)
    );
    this.store.enrollments = this.store.enrollments.filter(
      (e) => !(e.institutionId === institutionId && e.offeringId === offeringId)
    );
    this.store.examinations = this.store.examinations.filter(
      (ex) => !(ex.institutionId === institutionId && ex.offeringId === offeringId)
    );
    this.store.marks = this.store.marks.filter(
      (m) => !(m.institutionId === institutionId && m.offeringId === offeringId)
    );
    return true;
  }

  async upsertEnrollmentsBatch(items: SemesterEnrollment[]): Promise<SemesterEnrollment[]> {
    if (items.length === 0) return [];
    if (this.storageMode === 'normalized_tables' && this.supabase) {
      for (let i = 0; i < items.length; i += 200) {
        const chunk = items.slice(i, i + 200).map((e) => ({
          id: e.id,
          institution_id: e.institutionId,
          semester_id: e.semesterId,
          student_id: e.studentId,
          course_id: e.courseId,
          offering_id: e.offeringId,
          subject_id: e.subjectId,
          credit_hours: e.creditHours,
          enrollment_type: e.enrollmentType,
          status: e.status,
          enrolled_at: e.enrolledAt,
        }));
        const { error } = await this.supabase
          .from('semester_enrollments')
          .upsert(chunk, { onConflict: 'id' });
        if (error) throw new Error(error.message);
      }
    } else {
      await this.persistTenantRecordsBatch(TENANT_REC_COLLECTIONS.enrollments, items);
    }
    for (const item of items) {
      this.replaceInMemory(this.store.enrollments, item);
    }
    return items;
  }

  async deleteEnrollment(institutionId: string, enrollmentId: string): Promise<boolean> {
    const exists = this.store.enrollments.find(
      (e) => e.institutionId === institutionId && e.id === enrollmentId
    );
    if (!exists) return false;
    if (this.storageMode === 'normalized_tables' && this.supabase) {
      const { error } = await this.supabase
        .from('semester_enrollments')
        .delete()
        .eq('institution_id', institutionId)
        .eq('id', enrollmentId);
      if (error) throw new Error(error.message);
    } else {
      await this.deleteTenantRecord(TENANT_REC_COLLECTIONS.enrollments, institutionId, enrollmentId);
    }
    this.store.enrollments = this.store.enrollments.filter(
      (e) => !(e.institutionId === institutionId && e.id === enrollmentId)
    );
    return true;
  }

  async upsertExamination(exam: Examination): Promise<Examination> {
    if (this.storageMode === 'normalized_tables' && this.supabase) {
      const { error } = await this.supabase.from('examinations').upsert(
        {
          id: exam.id,
          institution_id: exam.institutionId,
          semester_id: exam.semesterId,
          offering_id: exam.offeringId,
          course_id: exam.courseId,
          subject_id: exam.subjectId,
          title: exam.title,
          exam_type: exam.examType,
          exam_date: exam.examDate,
          start_time: exam.startTime || null,
          end_time: exam.endTime || null,
          room: exam.room || null,
          total_marks: exam.totalMarks,
          passing_marks: exam.passingMarks,
          weight_percentage: exam.weightPercentage,
          status: exam.status,
          created_by: exam.createdBy,
          approved_by: exam.approvedBy || null,
          approved_at: exam.approvedAt || null,
          published_by: exam.publishedBy || null,
          published_at: exam.publishedAt || null,
          created_at: exam.createdAt,
          updated_at: exam.updatedAt || new Date().toISOString(),
        },
        { onConflict: 'id' }
      );
      if (error) throw new Error(error.message);
    } else {
      await this.persistTenantRecord(TENANT_REC_COLLECTIONS.examinations, exam);
    }
    this.replaceInMemory(this.store.examinations, exam);
    return exam;
  }

  async deleteExamination(institutionId: string, examId: string): Promise<boolean> {
    const exists = this.getExaminationById(institutionId, examId);
    if (!exists) return false;
    if (this.storageMode === 'normalized_tables' && this.supabase) {
      const { error } = await this.supabase
        .from('examinations')
        .delete()
        .eq('institution_id', institutionId)
        .eq('id', examId);
      if (error) throw new Error(error.message);
    } else {
      await this.deleteTenantRecord(TENANT_REC_COLLECTIONS.examinations, institutionId, examId);
    }
    this.store.examinations = this.store.examinations.filter(
      (ex) => !(ex.institutionId === institutionId && ex.id === examId)
    );
    this.store.marks = this.store.marks.filter(
      (m) => !(m.institutionId === institutionId && m.examinationId === examId)
    );
    return true;
  }

  async upsertMarksBatch(items: ExamMark[]): Promise<ExamMark[]> {
    if (items.length === 0) return [];
    if (this.storageMode === 'normalized_tables' && this.supabase) {
      for (let i = 0; i < items.length; i += 200) {
        const chunk = items.slice(i, i + 200).map((m) => ({
          id: m.id,
          institution_id: m.institutionId,
          examination_id: m.examinationId,
          semester_id: m.semesterId,
          offering_id: m.offeringId,
          course_id: m.courseId,
          subject_id: m.subjectId,
          student_id: m.studentId,
          marks_obtained: m.marksObtained,
          total_marks: m.totalMarks,
          is_absent: m.isAbsent,
          attempt_type: m.attemptType,
          remarks: m.remarks || null,
          status: m.status,
          rejection_reason: m.rejectionReason || null,
          entered_by: m.enteredBy,
          entered_at: m.enteredAt,
          approved_by: m.approvedBy || null,
          approved_at: m.approvedAt || null,
          published_at: m.publishedAt || null,
          updated_at: m.updatedAt || new Date().toISOString(),
        }));
        const { error } = await this.supabase.from('exam_marks').upsert(chunk, { onConflict: 'id' });
        if (error) throw new Error(error.message);
      }
    } else {
      await this.persistTenantRecordsBatch(TENANT_REC_COLLECTIONS.marks, items);
    }
    for (const item of items) {
      this.replaceInMemory(this.store.marks, item);
    }
    return items;
  }

  async upsertSupplementary(item: SupplementaryRegistration): Promise<SupplementaryRegistration> {
    if (this.storageMode === 'normalized_tables' && this.supabase) {
      const { error } = await this.supabase.from('supplementary_registrations').upsert(
        {
          id: item.id,
          institution_id: item.institutionId,
          student_id: item.studentId,
          course_id: item.courseId,
          subject_id: item.subjectId,
          original_semester_id: item.originalSemesterId,
          target_semester_id: item.targetSemesterId || null,
          original_mark_id: item.originalMarkId || null,
          attempt_number: item.attemptNumber,
          status: item.status,
          supplementary_score: item.supplementaryScore ?? null,
          total_marks: item.totalMarks ?? null,
          resolved_at: item.resolvedAt || null,
          notes: item.notes || null,
          created_at: item.createdAt,
          updated_at: item.updatedAt || new Date().toISOString(),
        },
        { onConflict: 'id' }
      );
      if (error) throw new Error(error.message);
    } else {
      await this.persistTenantRecord(TENANT_REC_COLLECTIONS.supplementary, item);
    }
    this.replaceInMemory(this.store.supplementary, item);
    return item;
  }

  async upsertDecision(decision: ProgressionDecision): Promise<ProgressionDecision> {
    if (this.storageMode === 'normalized_tables' && this.supabase) {
      const { error } = await this.supabase.from('progression_decisions').upsert(
        {
          id: decision.id,
          institution_id: decision.institutionId,
          student_id: decision.studentId,
          from_semester_id: decision.fromSemesterId,
          to_semester_id: decision.toSemesterId || null,
          policy_id: decision.policyId || null,
          gpa: decision.gpa,
          cgpa: decision.cgpa,
          earned_credit_hours: decision.earnedCreditHours,
          attempted_credit_hours: decision.attemptedCreditHours,
          passed_subjects_count: decision.passedSubjectsCount,
          failed_subjects_count: decision.failedSubjectsCount,
          pending_supplementary_count: decision.pendingSupplementaryCount,
          policy_eligibility: decision.policyEligibility,
          policy_reasons: decision.policyReasons,
          decision: decision.decision,
          decided_by: decision.decidedBy || null,
          decided_at: decision.decidedAt || null,
          notes: decision.notes || null,
          created_at: decision.createdAt,
          updated_at: decision.updatedAt || new Date().toISOString(),
        },
        { onConflict: 'id' }
      );
      if (error) throw new Error(error.message);
    } else {
      await this.persistTenantRecord(TENANT_REC_COLLECTIONS.decisions, decision);
    }
    this.replaceInMemory(this.store.decisions, decision);
    return decision;
  }

  // ==================== AUTHORITATIVE GPA / CGPA / PROGRESSION ENGINE ====================

  computeStudentProgression(
    institutionId: string,
    studentId: string,
    options?: { includeUnpublished?: boolean }
  ): StudentProgressionSummary | null {
    const users = eduosRepository.findUsersInInst(institutionId);
    const student = users.find((u) => u.id === studentId && u.role === 'student');
    if (!student) return null;

    const courses = eduosRepository.getCoursesByInst(institutionId);
    const subjects = eduosRepository.getSubjectsByInst(institutionId);
    const courseMap = new Map<string, Course>(courses.map((c) => [c.id, c]));
    const subjectMap = new Map<string, Subject>(subjects.map((s) => [s.id, s]));

    const semesters = this.listSemesters(institutionId);
    const offerings = this.listOfferings(institutionId);
    const offeringMap = new Map(offerings.map((o) => [o.id, o]));
    const enrollments = this.listEnrollments(institutionId, { studentId });
    const exams = this.listExaminations(institutionId);
    const examMap = new Map(exams.map((ex) => [ex.id, ex]));
    const rawMarks = this.listMarks(institutionId, { studentId });
    const suppRegs = this.listSupplementary(institutionId, { studentId });
    const decisions = this.listDecisions(institutionId, { studentId });

    const includeUnpublished = Boolean(options?.includeUnpublished);
    const visibleMarks = includeUnpublished
      ? rawMarks
      : rawMarks.filter((m) => m.status === 'published');

    const semesterHistory: StudentSemesterSummary[] = [];
    const passedBySubject = new Map<string, SubjectResultBreakdown>();
    const failedBySubject = new Map<string, SubjectResultBreakdown>();

    let latestSemesterPolicy = this.getActivePolicy(institutionId);

    for (const sem of semesters) {
      const semEnrollments = enrollments.filter(
        (e) => e.semesterId === sem.id && e.status !== 'dropped'
      );
      if (semEnrollments.length === 0) continue;

      const policy = this.getActivePolicy(institutionId, sem.gradingPolicyId);
      latestSemesterPolicy = policy;

      const subjectResults: SubjectResultBreakdown[] = [];
      let semQualityPoints = 0;
      let semGradedCredits = 0;
      let semEarnedCredits = 0;
      let semAttemptedCredits = 0;
      let passedCount = 0;
      let failedCount = 0;
      let pendingCount = 0;

      for (const enr of semEnrollments) {
        const offering = offeringMap.get(enr.offeringId);
        const subj = subjectMap.get(enr.subjectId);
        const crs = courseMap.get(enr.courseId);
        const credits = enr.creditHours || offering?.creditHours || 3;
        semAttemptedCredits += credits;

        const enrMarks = visibleMarks.filter((m) => m.offeringId === enr.offeringId);
        const midMark = enrMarks.find((m) => examMap.get(m.examinationId)?.examType === 'midterm');
        const finMark = enrMarks.find((m) => examMap.get(m.examinationId)?.examType === 'final');
        const pracMark = enrMarks.find((m) => examMap.get(m.examinationId)?.examType === 'practical');
        const suppMark = enrMarks.find(
          (m) => examMap.get(m.examinationId)?.examType === 'supplementary'
        );
        const resolvedSupp = suppRegs.find(
          (s) =>
            s.subjectId === enr.subjectId &&
            s.originalSemesterId === sem.id &&
            (s.status === 'passed' || s.status === 'failed') &&
            s.supplementaryScore != null &&
            s.totalMarks
        );

        const hasAnyMarks = enrMarks.length > 0 || Boolean(resolvedSupp);

        // Weighted score calculation based on offering weights (only counting components that exist or full scale if final exists)
        const midW = offering?.midtermWeightPct ?? 30;
        const finW = offering?.finalWeightPct ?? 50;
        const pracW = offering?.practicalWeightPct ?? 20;

        let totalWeight = 0;
        let weightedPctSum = 0;

        if (midMark && midMark.totalMarks > 0) {
          totalWeight += midW;
          weightedPctSum += ((midMark.isAbsent ? 0 : midMark.marksObtained) / midMark.totalMarks) * midW;
        }
        if (finMark && finMark.totalMarks > 0) {
          totalWeight += finW;
          weightedPctSum += ((finMark.isAbsent ? 0 : finMark.marksObtained) / finMark.totalMarks) * finW;
        }
        if (pracMark && pracMark.totalMarks > 0) {
          totalWeight += pracW;
          weightedPctSum += ((pracMark.isAbsent ? 0 : pracMark.marksObtained) / pracMark.totalMarks) * pracW;
        }

        let percentage = totalWeight > 0 ? round2((weightedPctSum / totalWeight) * 100) : 0;

        // Supplementary overrides failing percentage if resolved/published
        const effectiveSuppScore = suppMark
          ? suppMark.isAbsent
            ? 0
            : suppMark.marksObtained
          : resolvedSupp?.supplementaryScore;
        const effectiveSuppTotal = suppMark?.totalMarks || resolvedSupp?.totalMarks;
        if (effectiveSuppScore != null && effectiveSuppTotal && effectiveSuppTotal > 0) {
          const suppPct = round2((effectiveSuppScore / effectiveSuppTotal) * 100);
          if (suppPct > percentage) {
            percentage = suppPct;
          }
        }

        const isPublishedFinal =
          Boolean(finMark && finMark.status === 'published') ||
          Boolean(suppMark && suppMark.status === 'published') ||
          Boolean(resolvedSupp) ||
          (includeUnpublished && Boolean(finMark));

        const band = resolveGradeBand(percentage, policy);
        const pendingSuppForSubj = suppRegs.find(
          (s) =>
            s.subjectId === enr.subjectId &&
            s.originalSemesterId === sem.id &&
            ['eligible', 'registered', 'scheduled'].includes(s.status)
        );

        let status: SubjectResultBreakdown['status'] = 'pending';
        if (!hasAnyMarks || (!isPublishedFinal && !includeUnpublished && !finMark)) {
          status = 'pending';
          pendingCount++;
        } else if (band.isPass) {
          status = enr.enrollmentType === 'repeat' ? 'repeat_passed' : 'passed';
          passedCount++;
          semEarnedCredits += credits;
          semGradedCredits += credits;
          semQualityPoints += band.gradePoints * credits;
        } else if (pendingSuppForSubj) {
          status = 'supplementary_pending';
          failedCount++;
          semGradedCredits += credits;
          semQualityPoints += band.gradePoints * credits;
        } else {
          status = 'failed';
          failedCount++;
          semGradedCredits += credits;
          semQualityPoints += band.gradePoints * credits;
        }

        const breakdown: SubjectResultBreakdown = {
          semesterId: sem.id,
          semesterName: sem.name,
          offeringId: enr.offeringId,
          courseId: enr.courseId,
          courseTitle: crs?.title || enr.courseId,
          subjectId: enr.subjectId,
          subjectCode: subj?.code || enr.subjectId,
          subjectTitle: subj?.title || enr.subjectId,
          creditHours: credits,
          enrollmentType: enr.enrollmentType,
          midtermObtained: midMark?.isAbsent ? 0 : midMark?.marksObtained,
          midtermTotal: midMark?.totalMarks,
          finalObtained: finMark?.isAbsent ? 0 : finMark?.marksObtained,
          finalTotal: finMark?.totalMarks,
          practicalObtained: pracMark?.isAbsent ? 0 : pracMark?.marksObtained,
          practicalTotal: pracMark?.totalMarks,
          supplementaryObtained: effectiveSuppScore,
          supplementaryTotal: effectiveSuppTotal,
          percentage: hasAnyMarks ? percentage : 0,
          letterGrade: status === 'pending' ? '—' : band.grade,
          gradePoints: status === 'pending' ? 0 : band.gradePoints,
          qualityPoints: status === 'pending' ? 0 : round2(band.gradePoints * credits),
          isPass: band.isPass && status !== 'pending',
          hasPublishedResult: isPublishedFinal || (includeUnpublished && hasAnyMarks),
          status,
          remarks:
            status === 'pending'
              ? 'Results pending publication'
              : status === 'supplementary_pending'
              ? `Supplementary ${pendingSuppForSubj?.status || 'eligible'}`
              : band.remarks,
        };

        subjectResults.push(breakdown);

        if (status === 'passed' || status === 'repeat_passed') {
          passedBySubject.set(enr.subjectId, breakdown);
          failedBySubject.delete(enr.subjectId);
        } else if (status === 'failed' || status === 'supplementary_pending') {
          if (!passedBySubject.has(enr.subjectId)) {
            failedBySubject.set(enr.subjectId, breakdown);
          }
        }
      }

      const semGpa = semGradedCredits > 0 ? round2(semQualityPoints / semGradedCredits) : 0;
      const pendingSuppInSem = suppRegs.filter(
        (s) =>
          s.originalSemesterId === sem.id &&
          ['eligible', 'registered', 'scheduled'].includes(s.status)
      ).length;

      semesterHistory.push({
        semesterId: sem.id,
        semesterName: sem.name,
        termType: sem.termType,
        academicYearId: sem.academicYearId,
        startDate: sem.startDate,
        endDate: sem.endDate,
        semesterStatus: sem.status,
        gpa: semGpa,
        attemptedCreditHours: round2(semAttemptedCredits),
        earnedCreditHours: round2(semEarnedCredits),
        passedSubjectsCount: passedCount,
        failedSubjectsCount: failedCount,
        pendingSubjectsCount: pendingCount,
        pendingSupplementaryCount: pendingSuppInSem,
        subjects: subjectResults,
        decision: decisions.find((d) => d.fromSemesterId === sem.id),
      });
    }

    // Cumulative CGPA uses best/latest resolved attempt per subject
    const allSubjectsFinal = [...passedBySubject.values(), ...failedBySubject.values()];
    const cumAttemptedCredits = round2(
      allSubjectsFinal.reduce((acc, s) => acc + s.creditHours, 0)
    );
    const cumEarnedCredits = round2(
      [...passedBySubject.values()].reduce((acc, s) => acc + s.creditHours, 0)
    );
    const cumQualityPoints = allSubjectsFinal.reduce((acc, s) => acc + s.qualityPoints, 0);
    const cgpa = cumAttemptedCredits > 0 ? round2(cumQualityPoints / cumAttemptedCredits) : 0;

    const pendingSupplementary = suppRegs.filter((s) =>
      ['eligible', 'registered', 'scheduled'].includes(s.status)
    );
    const failedSubjects = [...failedBySubject.values()];
    const passedSubjects = [...passedBySubject.values()];
    const repeatEnrollments = enrollments.filter((e) => e.enrollmentType === 'repeat');

    const latestSem = semesterHistory[semesterHistory.length - 1];
    const latestGpa = latestSem?.gpa ?? 0;

    // Evaluate institution-specific promotion policy (NEVER auto-promotes)
    const reasons: string[] = [];
    let eligibility: PromotionEligibility = 'eligible';

    const failedCount = failedSubjects.length;
    const suppCount = pendingSupplementary.length;

    if (semesterHistory.length === 0) {
      eligibility = 'not_eligible';
      reasons.push('No semester enrollments recorded yet.');
    } else if (allSubjectsFinal.length === 0) {
      eligibility = 'not_eligible';
      reasons.push('Published final examination results are required before evaluating promotion.');
    } else {
      if (cgpa < latestSemesterPolicy.minGpaForPromotion) {
        eligibility = 'not_eligible';
        reasons.push(
          `CGPA ${cgpa.toFixed(2)} is below minimum promotion threshold (${latestSemesterPolicy.minGpaForPromotion.toFixed(2)}).`
        );
      }
      if (failedCount > latestSemesterPolicy.maxFailedSubjectsForConditionalPromotion) {
        eligibility = 'not_eligible';
        reasons.push(
          `${failedCount} failed subject(s) exceed maximum allowed for conditional promotion (${latestSemesterPolicy.maxFailedSubjectsForConditionalPromotion}).`
        );
      }
      if (suppCount > latestSemesterPolicy.maxPendingSupplementaryForPromotion) {
        eligibility = 'not_eligible';
        reasons.push(
          `${suppCount} pending supplementary exam(s) exceed maximum allowed (${latestSemesterPolicy.maxPendingSupplementaryForPromotion}).`
        );
      }

      if (eligibility === 'eligible' && (failedCount > 0 || suppCount > 0)) {
        eligibility = 'conditional';
        reasons.push(
          `Meets minimum CGPA (${cgpa.toFixed(2)}), with ${failedCount} failed subject(s) / ${suppCount} pending supplementary exam(s) within conditional policy limit.`
        );
      } else if (eligibility === 'eligible') {
        reasons.push(
          `Clears all ${latestSemesterPolicy.name} criteria (CGPA ${cgpa.toFixed(2)}, 0 failed subjects).`
        );
      }
    }

    const course = student.course ? courseMap.get(student.course) : undefined;

    return {
      studentId: student.id,
      studentName: student.name,
      rollNo: student.rollNo,
      courseId: student.course,
      courseTitle: course?.title,
      currentSemesterLabel: student.semester,
      policyName: latestSemesterPolicy.name,
      cgpa,
      totalAttemptedCredits: cumAttemptedCredits,
      totalEarnedCredits: cumEarnedCredits,
      passedSubjects,
      failedSubjects,
      pendingSupplementary,
      repeatEnrollments,
      promotionEligibility: eligibility,
      eligibilityReasons: reasons,
      latestSemesterId: latestSem?.semesterId,
      latestSemesterGpa: latestGpa,
      semesterHistory,
      decisions,
    };
  }

  // ==================== VERITAS NATIONAL UNIVERSITY DEMO DATA SEED ====================

  private async seedDemoVeritasAcademicsIfEmpty(): Promise<void> {
    if (this.listYears(DEMO_UNIV_ID).length > 0) return;

    const instUsers = eduosRepository.findUsersInInst(DEMO_UNIV_ID);
    const courses = eduosRepository.getCoursesByInst(DEMO_UNIV_ID);
    const subjects = eduosRepository.getSubjectsByInst(DEMO_UNIV_ID);
    const teachers = instUsers.filter((u) => u.role === 'teacher');
    const students = instUsers.filter((u) => u.role === 'student');
    const admin = instUsers.find((u) => u.role === 'admin');
    const adminId = admin?.id || 'ver-admin';

    if (courses.length === 0 || subjects.length === 0 || students.length === 0 || teachers.length === 0) {
      return;
    }

    const nowIso = new Date().toISOString();
    const policy = this.getActivePolicy(DEMO_UNIV_ID);

    // 2 Academic Years
    const yr2526: AcademicYear = {
      id: 'ay-ver-2025-26',
      institutionId: DEMO_UNIV_ID,
      name: '2025-2026',
      startDate: '2025-09-01',
      endDate: '2026-08-31',
      status: 'active',
      createdAt: nowIso,
    };
    const yr2627: AcademicYear = {
      id: 'ay-ver-2026-27',
      institutionId: DEMO_UNIV_ID,
      name: '2026-2027',
      startDate: '2026-09-01',
      endDate: '2027-08-31',
      status: 'planned',
      createdAt: nowIso,
    };
    await this.upsertYear(yr2526);
    await this.upsertYear(yr2627);

    // 2 Semesters
    const semFall25: Semester = {
      id: 'sem-ver-fall-2025',
      institutionId: DEMO_UNIV_ID,
      academicYearId: yr2526.id,
      name: 'Fall 2025',
      sequenceNumber: 1,
      termType: 'fall',
      startDate: '2025-09-08',
      endDate: '2026-01-20',
      addDropDeadline: '2025-09-22',
      examStartDate: '2026-01-05',
      examEndDate: '2026-01-18',
      gradingPolicyId: policy.id,
      status: 'completed',
      createdAt: nowIso,
    };
    const semSpring26: Semester = {
      id: 'sem-ver-spring-2026',
      institutionId: DEMO_UNIV_ID,
      academicYearId: yr2526.id,
      name: 'Spring 2026',
      sequenceNumber: 2,
      termType: 'spring',
      startDate: '2026-02-02',
      endDate: '2026-06-15',
      addDropDeadline: '2026-02-16',
      examStartDate: '2026-06-01',
      examEndDate: '2026-06-14',
      gradingPolicyId: policy.id,
      status: 'exam_period',
      createdAt: nowIso,
    };
    await this.upsertSemester(semFall25);
    await this.upsertSemester(semSpring26);

    // Offerings for key courses (BSCS, BSDS, BSCYB, BSAI, BSSE) — 3 subjects per course = rich realistic cohort
    const targetCourses = ['VER-BSCS', 'VER-BSDS', 'VER-BSCYB', 'VER-BSAI', 'VER-BSSE'];
    const fallOfferings: SemesterCourseOffering[] = [];
    const springOfferings: SemesterCourseOffering[] = [];

    for (const cId of targetCourses) {
      const courseSubjects = subjects.filter((s) => s.courseId === cId);
      for (let i = 0; i < courseSubjects.length; i++) {
        const subj = courseSubjects[i];
        const teacher = teachers[(fallOfferings.length + i) % teachers.length];
        const fallOff: SemesterCourseOffering = {
          id: `off-fall25-${subj.id}`,
          institutionId: DEMO_UNIV_ID,
          semesterId: semFall25.id,
          courseId: cId,
          subjectId: subj.id,
          teacherId: teacher.id,
          creditHours: i === 2 ? 4 : 3,
          section: 'A',
          isRepeatOffering: false,
          maxMarks: 100,
          midtermWeightPct: 30,
          finalWeightPct: 50,
          practicalWeightPct: 20,
          createdAt: nowIso,
        };
        await this.upsertOffering(fallOff);
        fallOfferings.push(fallOff);

        const springOff: SemesterCourseOffering = {
          id: `off-spr26-${subj.id}`,
          institutionId: DEMO_UNIV_ID,
          semesterId: semSpring26.id,
          courseId: cId,
          subjectId: subj.id,
          teacherId: teacher.id,
          creditHours: i === 2 ? 4 : 3,
          section: 'A',
          isRepeatOffering: i === 0,
          maxMarks: 100,
          midtermWeightPct: 30,
          finalWeightPct: 50,
          practicalWeightPct: 20,
          createdAt: nowIso,
        };
        await this.upsertOffering(springOff);
        springOfferings.push(springOff);
      }
    }

    // Enroll students belonging to those courses
    const targetStudents = students.filter((s) => s.course && targetCourses.includes(s.course));
    const newEnrollments: SemesterEnrollment[] = [];
    for (const stu of targetStudents) {
      const cFallOffs = fallOfferings.filter((o) => o.courseId === stu.course);
      for (const off of cFallOffs) {
        newEnrollments.push({
          id: `enr-fall25-${stu.id}-${off.subjectId}`,
          institutionId: DEMO_UNIV_ID,
          semesterId: semFall25.id,
          studentId: stu.id,
          courseId: stu.course!,
          offeringId: off.id,
          subjectId: off.subjectId,
          creditHours: off.creditHours,
          enrollmentType: 'regular',
          status: 'completed',
          enrolledAt: '2025-09-08T09:00:00.000Z',
        });
      }
      const cSprOffs = springOfferings.filter((o) => o.courseId === stu.course);
      for (const off of cSprOffs) {
        newEnrollments.push({
          id: `enr-spr26-${stu.id}-${off.subjectId}`,
          institutionId: DEMO_UNIV_ID,
          semesterId: semSpring26.id,
          studentId: stu.id,
          courseId: stu.course!,
          offeringId: off.id,
          subjectId: off.subjectId,
          creditHours: off.creditHours,
          enrollmentType: 'regular',
          status: 'enrolled',
          enrolledAt: '2026-02-02T09:00:00.000Z',
        });
      }
    }
    await this.upsertEnrollmentsBatch(newEnrollments);

    // Create Examinations & Marks for Fall 2025 (Published) + Spring 2026 (Midterm Published, Final Submitted awaiting approval)
    const subjMap = new Map(subjects.map((s) => [s.id, s]));
    const marksToSave: ExamMark[] = [];

    for (const off of fallOfferings) {
      const subj = subjMap.get(off.subjectId);
      const midExam: Examination = {
        id: `ex-fall25-mid-${off.subjectId}`,
        institutionId: DEMO_UNIV_ID,
        semesterId: semFall25.id,
        offeringId: off.id,
        courseId: off.courseId,
        subjectId: off.subjectId,
        title: `Midterm Exam — ${subj?.title || off.subjectId}`,
        examType: 'midterm',
        examDate: '2025-11-03',
        startTime: '09:00',
        endTime: '11:00',
        room: 'Hall A-102',
        totalMarks: 30,
        passingMarks: 15,
        weightPercentage: 30,
        status: 'published',
        createdBy: adminId,
        approvedBy: adminId,
        approvedAt: '2025-11-12T10:00:00.000Z',
        publishedBy: adminId,
        publishedAt: '2025-11-13T10:00:00.000Z',
        createdAt: nowIso,
      };
      const finExam: Examination = {
        id: `ex-fall25-fin-${off.subjectId}`,
        institutionId: DEMO_UNIV_ID,
        semesterId: semFall25.id,
        offeringId: off.id,
        courseId: off.courseId,
        subjectId: off.subjectId,
        title: `Final Exam — ${subj?.title || off.subjectId}`,
        examType: 'final',
        examDate: '2026-01-08',
        startTime: '09:00',
        endTime: '12:00',
        room: 'Main Auditorium',
        totalMarks: 50,
        passingMarks: 25,
        weightPercentage: 50,
        status: 'published',
        createdBy: adminId,
        approvedBy: adminId,
        approvedAt: '2026-01-19T12:00:00.000Z',
        publishedBy: adminId,
        publishedAt: '2026-01-20T12:00:00.000Z',
        createdAt: nowIso,
      };
      const pracExam: Examination = {
        id: `ex-fall25-prac-${off.subjectId}`,
        institutionId: DEMO_UNIV_ID,
        semesterId: semFall25.id,
        offeringId: off.id,
        courseId: off.courseId,
        subjectId: off.subjectId,
        title: `Practical / Lab — ${subj?.title || off.subjectId}`,
        examType: 'practical',
        examDate: '2026-01-14',
        startTime: '14:00',
        endTime: '16:00',
        room: 'Computing Lab 2',
        totalMarks: 20,
        passingMarks: 10,
        weightPercentage: 20,
        status: 'published',
        createdBy: adminId,
        approvedBy: adminId,
        approvedAt: '2026-01-19T12:00:00.000Z',
        publishedBy: adminId,
        publishedAt: '2026-01-20T12:00:00.000Z',
        createdAt: nowIso,
      };
      await this.upsertExamination(midExam);
      await this.upsertExamination(finExam);
      await this.upsertExamination(pracExam);

      const courseStudents = targetStudents.filter((s) => s.course === off.courseId);
      const offIdx = fallOfferings.indexOf(off);
      for (let sIdx = 0; sIdx < courseStudents.length; sIdx++) {
        const stu = courseStudents[sIdx];
        // Deterministic realistic spread:
        // ~70% pass cleanly, ~18% conditional (1 failed subject), ~12% probation/retained (multiple fails)
        const globalIdx = targetStudents.indexOf(stu);
        const coursePos = offIdx % 3;
        let pctBase = 68 + ((globalIdx * 7 + coursePos * 5) % 27); // 68-94
        if (globalIdx % 9 === 3 && coursePos === 0) {
          pctBase = 41; // 1 failed subject -> eligible for supplementary & conditional promotion
        } else if (globalIdx % 11 === 5 && coursePos < 2) {
          pctBase = 36; // 2 failed subjects & low GPA -> check retention / probation
        } else if (globalIdx % 13 === 7) {
          pctBase = 32; // multiple failures -> not eligible
        }

        const midScore = Math.min(30, Math.max(0, Math.round((pctBase / 100) * 30)));
        const finScore = Math.min(50, Math.max(0, Math.round((pctBase / 100) * 50)));
        const pracScore = Math.min(20, Math.max(0, Math.round((pctBase / 100) * 20)));

        marksToSave.push(
          {
            id: `mk-fall25-mid-${stu.id}-${off.subjectId}`,
            institutionId: DEMO_UNIV_ID,
            examinationId: midExam.id,
            semesterId: semFall25.id,
            offeringId: off.id,
            courseId: off.courseId,
            subjectId: off.subjectId,
            studentId: stu.id,
            marksObtained: midScore,
            totalMarks: 30,
            isAbsent: false,
            attemptType: 'regular',
            status: 'published',
            enteredBy: off.teacherId || adminId,
            enteredAt: '2025-11-10T10:00:00.000Z',
            approvedBy: adminId,
            approvedAt: '2025-11-12T10:00:00.000Z',
            publishedAt: '2025-11-13T10:00:00.000Z',
          },
          {
            id: `mk-fall25-fin-${stu.id}-${off.subjectId}`,
            institutionId: DEMO_UNIV_ID,
            examinationId: finExam.id,
            semesterId: semFall25.id,
            offeringId: off.id,
            courseId: off.courseId,
            subjectId: off.subjectId,
            studentId: stu.id,
            marksObtained: finScore,
            totalMarks: 50,
            isAbsent: false,
            attemptType: 'regular',
            status: 'published',
            enteredBy: off.teacherId || adminId,
            enteredAt: '2026-01-16T10:00:00.000Z',
            approvedBy: adminId,
            approvedAt: '2026-01-19T12:00:00.000Z',
            publishedAt: '2026-01-20T12:00:00.000Z',
          },
          {
            id: `mk-fall25-prac-${stu.id}-${off.subjectId}`,
            institutionId: DEMO_UNIV_ID,
            examinationId: pracExam.id,
            semesterId: semFall25.id,
            offeringId: off.id,
            courseId: off.courseId,
            subjectId: off.subjectId,
            studentId: stu.id,
            marksObtained: pracScore,
            totalMarks: 20,
            isAbsent: false,
            attemptType: 'regular',
            status: 'published',
            enteredBy: off.teacherId || adminId,
            enteredAt: '2026-01-16T10:00:00.000Z',
            approvedBy: adminId,
            approvedAt: '2026-01-19T12:00:00.000Z',
            publishedAt: '2026-01-20T12:00:00.000Z',
          }
        );

        // Auto-seed supplementary registration for failed Fall 2025 subjects
        if (pctBase < policy.passPercentage) {
          await this.upsertSupplementary({
            id: `supp-fall25-${stu.id}-${off.subjectId}`,
            institutionId: DEMO_UNIV_ID,
            studentId: stu.id,
            courseId: off.courseId,
            subjectId: off.subjectId,
            originalSemesterId: semFall25.id,
            targetSemesterId: semSpring26.id,
            originalMarkId: `mk-fall25-fin-${stu.id}-${off.subjectId}`,
            attemptNumber: 1,
            status: globalIdx % 2 === 0 ? 'registered' : 'eligible',
            notes: `Failed ${subj?.code || off.subjectId} in Fall 2025 (${pctBase}%)`,
            createdAt: '2026-01-21T09:00:00.000Z',
          });
        }
      }
    }

    // Spring 2026 Midterm (published) + Final (submitted awaiting admin approval on first 3 offerings)
    for (let idx = 0; idx < springOfferings.length; idx++) {
      const off = springOfferings[idx];
      const subj = subjMap.get(off.subjectId);
      const midExam: Examination = {
        id: `ex-spr26-mid-${off.subjectId}`,
        institutionId: DEMO_UNIV_ID,
        semesterId: semSpring26.id,
        offeringId: off.id,
        courseId: off.courseId,
        subjectId: off.subjectId,
        title: `Midterm Exam — ${subj?.title || off.subjectId}`,
        examType: 'midterm',
        examDate: '2026-03-30',
        startTime: '09:00',
        endTime: '11:00',
        room: 'Block B-204',
        totalMarks: 30,
        passingMarks: 15,
        weightPercentage: 30,
        status: 'published',
        createdBy: adminId,
        approvedBy: adminId,
        approvedAt: '2026-04-08T10:00:00.000Z',
        publishedBy: adminId,
        publishedAt: '2026-04-09T10:00:00.000Z',
        createdAt: nowIso,
      };
      const finStatus: ExaminationStatus = idx < 3 ? 'submitted' : 'scheduled';
      const finExam: Examination = {
        id: `ex-spr26-fin-${off.subjectId}`,
        institutionId: DEMO_UNIV_ID,
        semesterId: semSpring26.id,
        offeringId: off.id,
        courseId: off.courseId,
        subjectId: off.subjectId,
        title: `Final Exam — ${subj?.title || off.subjectId}`,
        examType: 'final',
        examDate: '2026-06-05',
        startTime: '09:00',
        endTime: '12:00',
        room: 'Examination Hall 1',
        totalMarks: 50,
        passingMarks: 25,
        weightPercentage: 50,
        status: finStatus,
        createdBy: adminId,
        createdAt: nowIso,
      };
      await this.upsertExamination(midExam);
      await this.upsertExamination(finExam);

      const courseStudents = targetStudents.filter((s) => s.course === off.courseId);
      for (const stu of courseStudents) {
        const gIdx = targetStudents.indexOf(stu);
        const pct = 62 + ((gIdx * 5 + idx * 3) % 32);
        marksToSave.push({
          id: `mk-spr26-mid-${stu.id}-${off.subjectId}`,
          institutionId: DEMO_UNIV_ID,
          examinationId: midExam.id,
          semesterId: semSpring26.id,
          offeringId: off.id,
          courseId: off.courseId,
          subjectId: off.subjectId,
          studentId: stu.id,
          marksObtained: Math.min(30, Math.round((pct / 100) * 30)),
          totalMarks: 30,
          isAbsent: false,
          attemptType: 'regular',
          status: 'published',
          enteredBy: off.teacherId || adminId,
          enteredAt: '2026-04-06T10:00:00.000Z',
          approvedBy: adminId,
          approvedAt: '2026-04-08T10:00:00.000Z',
          publishedAt: '2026-04-09T10:00:00.000Z',
        });

        if (idx < 3) {
          marksToSave.push({
            id: `mk-spr26-fin-${stu.id}-${off.subjectId}`,
            institutionId: DEMO_UNIV_ID,
            examinationId: finExam.id,
            semesterId: semSpring26.id,
            offeringId: off.id,
            courseId: off.courseId,
            subjectId: off.subjectId,
            studentId: stu.id,
            marksObtained: Math.min(50, Math.round((pct / 100) * 50)),
            totalMarks: 50,
            isAbsent: false,
            attemptType: 'regular',
            status: 'submitted',
            enteredBy: off.teacherId || adminId,
            enteredAt: nowIso,
          });
        }
      }
    }

    await this.upsertMarksBatch(marksToSave);

    // Seed explicit Fall 2025 progression decisions for first 12 students so Promotion Management has rich examples
    for (let i = 0; i < Math.min(12, targetStudents.length); i++) {
      const stu = targetStudents[i];
      const prog = this.computeStudentProgression(DEMO_UNIV_ID, stu.id);
      if (!prog) continue;
      const fallSum = prog.semesterHistory.find((h) => h.semesterId === semFall25.id);
      if (!fallSum) continue;
      const dec: ProgressionDecisionType =
        prog.promotionEligibility === 'eligible'
          ? 'promoted'
          : prog.promotionEligibility === 'conditional'
          ? 'conditional_promoted'
          : 'probation';
      await this.upsertDecision({
        id: `prog-fall25-${stu.id}`,
        institutionId: DEMO_UNIV_ID,
        studentId: stu.id,
        fromSemesterId: semFall25.id,
        toSemesterId: dec === 'probation' ? undefined : semSpring26.id,
        policyId: policy.id,
        gpa: fallSum.gpa,
        cgpa: prog.cgpa,
        earnedCreditHours: fallSum.earnedCreditHours,
        attemptedCreditHours: fallSum.attemptedCreditHours,
        passedSubjectsCount: fallSum.passedSubjectsCount,
        failedSubjectsCount: fallSum.failedSubjectsCount,
        pendingSupplementaryCount: fallSum.pendingSupplementaryCount,
        policyEligibility: prog.promotionEligibility,
        policyReasons: prog.eligibilityReasons,
        decision: dec,
        decidedBy: adminId,
        decidedAt: '2026-01-28T10:00:00.000Z',
        notes: 'Reviewed against Veritas 4.0 HEC Semester Policy',
        createdAt: '2026-01-28T10:00:00.000Z',
      });
    }
  }
}

export const academicRepository = new AcademicRepository();
