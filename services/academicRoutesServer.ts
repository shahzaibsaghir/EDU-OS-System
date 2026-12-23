import { Express, Response } from 'express';
import {
  AcademicExamType,
  AcademicYear,
  AcademicYearStatus,
  EnrollmentType,
  Examination,
  ExaminationStatus,
  ExamMark,
  GradingPolicy,
  GradingScaleBand,
  ProgressionDecision,
  ProgressionDecisionType,
  Semester,
  SemesterCourseOffering,
  SemesterEnrollment,
  SemesterStatus,
  SemesterTermType,
  SupplementaryRegistration,
  SupplementaryStatus,
} from '../types';
import {
  academicRepository,
  DEFAULT_GRADING_BANDS,
  round2,
} from './academicRepository';
import { eduosRepository } from './eduosRepository';
import { requireTenantAuth, TenantAuthedRequest } from './tenantAuthServer';

const VALID_YEAR_STATUSES: AcademicYearStatus[] = ['planned', 'active', 'closed'];
const VALID_TERM_TYPES: SemesterTermType[] = ['fall', 'spring', 'summer'];
const VALID_SEM_STATUSES: SemesterStatus[] = [
  'draft',
  'enrollment_open',
  'active',
  'exam_period',
  'grading',
  'completed',
  'archived',
];
const VALID_EXAM_TYPES: AcademicExamType[] = ['midterm', 'final', 'practical', 'supplementary'];
const VALID_ENROLLMENT_TYPES: EnrollmentType[] = ['regular', 'repeat', 'supplementary'];
const VALID_SUPP_STATUSES: SupplementaryStatus[] = [
  'eligible',
  'registered',
  'scheduled',
  'passed',
  'failed',
  'waived',
];
const VALID_DECISIONS: ProgressionDecisionType[] = [
  'pending',
  'promoted',
  'conditional_promoted',
  'retained',
  'probation',
];

function isValidIsoDate(val: unknown): val is string {
  return typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val.trim());
}

function isTeacherAssignedToOffering(
  institutionId: string,
  teacherUserId: string,
  offering: SemesterCourseOffering
): boolean {
  if (offering.teacherId && offering.teacherId === teacherUserId) {
    return true;
  }
  // Fallback: check institution timetable entries assigning this teacher to the subject
  const timetable = eduosRepository.getTimetableByInst(institutionId);
  return timetable.some(
    (t) => t.subjectId === offering.subjectId && t.teacherId === teacherUserId
  );
}

function sanitizeBands(input: unknown): GradingScaleBand[] | null {
  if (!Array.isArray(input) || input.length === 0) return null;
  const out: GradingScaleBand[] = [];
  for (const raw of input) {
    if (!raw || typeof raw !== 'object') return null;
    const grade = typeof (raw as any).grade === 'string' ? (raw as any).grade.trim() : '';
    const minPercentage = Number((raw as any).minPercentage);
    const maxPercentage = Number((raw as any).maxPercentage);
    const gradePoints = Number((raw as any).gradePoints);
    if (
      !grade ||
      !Number.isFinite(minPercentage) ||
      !Number.isFinite(maxPercentage) ||
      !Number.isFinite(gradePoints) ||
      minPercentage < 0 ||
      maxPercentage > 100 ||
      minPercentage > maxPercentage ||
      gradePoints < 0 ||
      gradePoints > 10
    ) {
      return null;
    }
    out.push({
      grade,
      minPercentage: round2(minPercentage),
      maxPercentage: round2(maxPercentage),
      gradePoints: round2(gradePoints),
      isPass: Boolean((raw as any).isPass),
      remarks: typeof (raw as any).remarks === 'string' ? (raw as any).remarks.trim() : '',
    });
  }
  return out;
}

export function registerAcademicRoutes(app: Express) {
  // ==================== BOOTSTRAP (ROLE-SCOPED) ====================

  app.get(
    '/api/tenant/academics/bootstrap',
    requireTenantAuth(['admin', 'teacher', 'staff', 'student', 'parent']),
    (req: TenantAuthedRequest, res: Response) => {
      const auth = req.tenantAuth!;
      const instId = auth.institutionId;

      const years = academicRepository.listYears(instId);
      const policies = academicRepository.listPolicies(instId);
      const semesters = academicRepository.listSemesters(instId);
      const allOfferings = academicRepository.listOfferings(instId);
      const allExams = academicRepository.listExaminations(instId);

      // Teachers see all semesters/policies and their assigned offerings + exams
      if (auth.role === 'teacher') {
        const myOfferings = allOfferings.filter((o) =>
          isTeacherAssignedToOffering(instId, auth.userId, o)
        );
        const myOfferingIds = new Set(myOfferings.map((o) => o.id));
        const myExams = allExams.filter((ex) => myOfferingIds.has(ex.offeringId));
        const myEnrollments = academicRepository
          .listEnrollments(instId)
          .filter((e) => myOfferingIds.has(e.offeringId) && e.status !== 'dropped');
        return res.json({
          ok: true,
          storageMode: academicRepository.getStorageMode(),
          years,
          policies,
          semesters,
          offerings: myOfferings,
          examinations: myExams,
          enrollments: myEnrollments,
        });
      }

      if (auth.role === 'admin' || auth.role === 'staff') {
        const enrollments = academicRepository.listEnrollments(instId);
        const supplementary = academicRepository.listSupplementary(instId);
        const decisions = academicRepository.listDecisions(instId);
        return res.json({
          ok: true,
          storageMode: academicRepository.getStorageMode(),
          years,
          policies,
          semesters,
          offerings: allOfferings,
          examinations: allExams,
          enrollments,
          supplementary,
          decisions,
        });
      }

      // Students & Parents only receive metadata + published exams summary (full personal data via /my-academic-record)
      return res.json({
        ok: true,
        storageMode: academicRepository.getStorageMode(),
        years,
        policies,
        semesters,
        offerings: [],
        examinations: allExams.filter((ex) => ex.status === 'published'),
      });
    }
  );

  // ==================== ACADEMIC YEARS (ADMIN) ====================

  app.post(
    '/api/tenant/academics/years',
    requireTenantAuth(['admin']),
    async (req: TenantAuthedRequest, res: Response) => {
      try {
        const instId = req.tenantAuth!.institutionId;
        const { name, startDate, endDate, status = 'planned' } = req.body || {};

        if (typeof name !== 'string' || !name.trim()) {
          return res.status(400).json({ error: 'Academic year name is required (e.g., 2026-2027).' });
        }
        if (!isValidIsoDate(startDate) || !isValidIsoDate(endDate)) {
          return res.status(400).json({ error: 'Valid startDate and endDate (YYYY-MM-DD) are required.' });
        }
        if (startDate >= endDate) {
          return res.status(400).json({ error: 'endDate must be after startDate.' });
        }
        const safeStatus: AcademicYearStatus = VALID_YEAR_STATUSES.includes(status)
          ? status
          : 'planned';
        const dup = academicRepository
          .listYears(instId)
          .find((y) => y.name.toLowerCase() === name.trim().toLowerCase());
        if (dup) {
          return res.status(409).json({ error: `Academic year "${name.trim()}" already exists.` });
        }

        const nowIso = new Date().toISOString();
        const year: AcademicYear = {
          id: academicRepository.newId('ay'),
          institutionId: instId,
          name: name.trim(),
          startDate: startDate.trim(),
          endDate: endDate.trim(),
          status: safeStatus,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        const saved = await academicRepository.upsertYear(year);
        return res.status(201).json({ ok: true, year: saved });
      } catch (err: any) {
        console.error('POST /api/tenant/academics/years error:', err);
        return res.status(500).json({ error: err?.message || 'Failed to create academic year.' });
      }
    }
  );

  app.patch(
    '/api/tenant/academics/years/:yearId',
    requireTenantAuth(['admin']),
    async (req: TenantAuthedRequest, res: Response) => {
      try {
        const instId = req.tenantAuth!.institutionId;
        const yearId = String(req.params.yearId);
        const existing = academicRepository.listYears(instId).find((y) => y.id === yearId);
        if (!existing) {
          return res.status(404).json({ error: 'Academic year not found in your institution.' });
        }
        const patch = req.body || {};
        const nextStart = isValidIsoDate(patch.startDate) ? patch.startDate : existing.startDate;
        const nextEnd = isValidIsoDate(patch.endDate) ? patch.endDate : existing.endDate;
        if (nextStart >= nextEnd) {
          return res.status(400).json({ error: 'endDate must be after startDate.' });
        }
        const updated: AcademicYear = {
          ...existing,
          name: typeof patch.name === 'string' && patch.name.trim() ? patch.name.trim() : existing.name,
          startDate: nextStart,
          endDate: nextEnd,
          status: VALID_YEAR_STATUSES.includes(patch.status) ? patch.status : existing.status,
          updatedAt: new Date().toISOString(),
        };
        const saved = await academicRepository.upsertYear(updated);
        return res.json({ ok: true, year: saved });
      } catch (err: any) {
        return res.status(500).json({ error: err?.message || 'Failed to update academic year.' });
      }
    }
  );

  // ==================== GRADING POLICIES (ADMIN) ====================

  app.post(
    '/api/tenant/academics/grading-policies',
    requireTenantAuth(['admin']),
    async (req: TenantAuthedRequest, res: Response) => {
      try {
        const instId = req.tenantAuth!.institutionId;
        const {
          name,
          isDefault = false,
          scaleMax = 4.0,
          passPercentage = 50,
          minGpaForPromotion = 2.0,
          maxFailedSubjectsForConditionalPromotion = 2,
          maxPendingSupplementaryForPromotion = 2,
          allowRepeatForImprovement = true,
          bands,
        } = req.body || {};

        if (typeof name !== 'string' || !name.trim()) {
          return res.status(400).json({ error: 'Policy name is required.' });
        }
        const cleanBands = bands ? sanitizeBands(bands) : DEFAULT_GRADING_BANDS.map((b) => ({ ...b }));
        if (!cleanBands) {
          return res.status(400).json({ error: 'Invalid grading scale bands provided.' });
        }
        const numScale = Number(scaleMax);
        const numPass = Number(passPercentage);
        const numMinGpa = Number(minGpaForPromotion);
        const numMaxFail = Math.max(0, Math.floor(Number(maxFailedSubjectsForConditionalPromotion)));
        const numMaxSupp = Math.max(0, Math.floor(Number(maxPendingSupplementaryForPromotion)));

        if (!Number.isFinite(numScale) || numScale <= 0 || numScale > 10) {
          return res.status(400).json({ error: 'scaleMax must be between 0.5 and 10.' });
        }
        if (!Number.isFinite(numPass) || numPass < 0 || numPass > 100) {
          return res.status(400).json({ error: 'passPercentage must be between 0 and 100.' });
        }
        if (!Number.isFinite(numMinGpa) || numMinGpa < 0 || numMinGpa > numScale) {
          return res.status(400).json({ error: 'minGpaForPromotion must be within 0..scaleMax.' });
        }

        const nowIso = new Date().toISOString();
        const policy: GradingPolicy = {
          id: academicRepository.newId('gpol'),
          institutionId: instId,
          name: name.trim(),
          isDefault: Boolean(isDefault),
          scaleMax: round2(numScale),
          passPercentage: round2(numPass),
          minGpaForPromotion: round2(numMinGpa),
          maxFailedSubjectsForConditionalPromotion: numMaxFail,
          maxPendingSupplementaryForPromotion: numMaxSupp,
          allowRepeatForImprovement: Boolean(allowRepeatForImprovement),
          bands: cleanBands,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        const saved = await academicRepository.upsertPolicy(policy);
        return res.status(201).json({ ok: true, policy: saved });
      } catch (err: any) {
        return res.status(500).json({ error: err?.message || 'Failed to save grading policy.' });
      }
    }
  );

  app.patch(
    '/api/tenant/academics/grading-policies/:policyId',
    requireTenantAuth(['admin']),
    async (req: TenantAuthedRequest, res: Response) => {
      try {
        const instId = req.tenantAuth!.institutionId;
        const policyId = String(req.params.policyId);
        const existing = academicRepository.listPolicies(instId).find((p) => p.id === policyId);
        if (!existing) {
          return res.status(404).json({ error: 'Grading policy not found in your institution.' });
        }
        const patch = req.body || {};
        let nextBands = existing.bands;
        if (patch.bands !== undefined) {
          const parsed = sanitizeBands(patch.bands);
          if (!parsed) return res.status(400).json({ error: 'Invalid grading bands.' });
          nextBands = parsed;
        }
        const updated: GradingPolicy = {
          ...existing,
          name: typeof patch.name === 'string' && patch.name.trim() ? patch.name.trim() : existing.name,
          isDefault: typeof patch.isDefault === 'boolean' ? patch.isDefault : existing.isDefault,
          passPercentage:
            patch.passPercentage !== undefined
              ? Math.max(0, Math.min(100, Number(patch.passPercentage)))
              : existing.passPercentage,
          minGpaForPromotion:
            patch.minGpaForPromotion !== undefined
              ? Math.max(0, Math.min(existing.scaleMax, Number(patch.minGpaForPromotion)))
              : existing.minGpaForPromotion,
          maxFailedSubjectsForConditionalPromotion:
            patch.maxFailedSubjectsForConditionalPromotion !== undefined
              ? Math.max(0, Math.floor(Number(patch.maxFailedSubjectsForConditionalPromotion)))
              : existing.maxFailedSubjectsForConditionalPromotion,
          maxPendingSupplementaryForPromotion:
            patch.maxPendingSupplementaryForPromotion !== undefined
              ? Math.max(0, Math.floor(Number(patch.maxPendingSupplementaryForPromotion)))
              : existing.maxPendingSupplementaryForPromotion,
          allowRepeatForImprovement:
            typeof patch.allowRepeatForImprovement === 'boolean'
              ? patch.allowRepeatForImprovement
              : existing.allowRepeatForImprovement,
          bands: nextBands,
          updatedAt: new Date().toISOString(),
        };
        const saved = await academicRepository.upsertPolicy(updated);
        return res.json({ ok: true, policy: saved });
      } catch (err: any) {
        return res.status(500).json({ error: err?.message || 'Failed to update grading policy.' });
      }
    }
  );

  // ==================== SEMESTERS (ADMIN) ====================

  app.post(
    '/api/tenant/academics/semesters',
    requireTenantAuth(['admin']),
    async (req: TenantAuthedRequest, res: Response) => {
      try {
        const instId = req.tenantAuth!.institutionId;
        const {
          academicYearId,
          name,
          sequenceNumber = 1,
          termType = 'fall',
          startDate,
          endDate,
          addDropDeadline,
          examStartDate,
          examEndDate,
          gradingPolicyId,
          status = 'draft',
        } = req.body || {};

        if (!academicYearId || !academicRepository.listYears(instId).some((y) => y.id === academicYearId)) {
          return res.status(400).json({ error: 'Valid academicYearId from your institution is required.' });
        }
        if (typeof name !== 'string' || !name.trim()) {
          return res.status(400).json({ error: 'Semester name is required (e.g., Fall 2026).' });
        }
        if (!isValidIsoDate(startDate) || !isValidIsoDate(endDate) || startDate >= endDate) {
          return res.status(400).json({ error: 'Valid startDate and endDate (endDate > startDate) are required.' });
        }
        if (gradingPolicyId && !academicRepository.listPolicies(instId).some((p) => p.id === gradingPolicyId)) {
          return res.status(400).json({ error: 'Selected gradingPolicyId does not belong to your institution.' });
        }
        const dup = academicRepository
          .listSemesters(instId)
          .find((s) => s.name.toLowerCase() === name.trim().toLowerCase());
        if (dup) {
          return res.status(409).json({ error: `Semester "${name.trim()}" already exists.` });
        }

        const nowIso = new Date().toISOString();
        const semester: Semester = {
          id: academicRepository.newId('sem'),
          institutionId: instId,
          academicYearId,
          name: name.trim(),
          sequenceNumber: Math.max(1, Math.floor(Number(sequenceNumber) || 1)),
          termType: VALID_TERM_TYPES.includes(termType) ? termType : 'fall',
          startDate,
          endDate,
          addDropDeadline: isValidIsoDate(addDropDeadline) ? addDropDeadline : undefined,
          examStartDate: isValidIsoDate(examStartDate) ? examStartDate : undefined,
          examEndDate: isValidIsoDate(examEndDate) ? examEndDate : undefined,
          gradingPolicyId: gradingPolicyId || academicRepository.getActivePolicy(instId).id,
          status: VALID_SEM_STATUSES.includes(status) ? status : 'draft',
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        const saved = await academicRepository.upsertSemester(semester);
        return res.status(201).json({ ok: true, semester: saved });
      } catch (err: any) {
        return res.status(500).json({ error: err?.message || 'Failed to create semester.' });
      }
    }
  );

  app.patch(
    '/api/tenant/academics/semesters/:semesterId',
    requireTenantAuth(['admin']),
    async (req: TenantAuthedRequest, res: Response) => {
      try {
        const instId = req.tenantAuth!.institutionId;
        const existing = academicRepository.getSemesterById(instId, String(req.params.semesterId));
        if (!existing) {
          return res.status(404).json({ error: 'Semester not found in your institution.' });
        }
        const patch = req.body || {};
        if (
          patch.gradingPolicyId &&
          !academicRepository.listPolicies(instId).some((p) => p.id === patch.gradingPolicyId)
        ) {
          return res.status(400).json({ error: 'Grading policy does not belong to your institution.' });
        }
        const nextStart = isValidIsoDate(patch.startDate) ? patch.startDate : existing.startDate;
        const nextEnd = isValidIsoDate(patch.endDate) ? patch.endDate : existing.endDate;
        if (nextStart >= nextEnd) {
          return res.status(400).json({ error: 'endDate must be after startDate.' });
        }
        const updated: Semester = {
          ...existing,
          name: typeof patch.name === 'string' && patch.name.trim() ? patch.name.trim() : existing.name,
          startDate: nextStart,
          endDate: nextEnd,
          addDropDeadline:
            patch.addDropDeadline === null
              ? undefined
              : isValidIsoDate(patch.addDropDeadline)
              ? patch.addDropDeadline
              : existing.addDropDeadline,
          examStartDate:
            patch.examStartDate === null
              ? undefined
              : isValidIsoDate(patch.examStartDate)
              ? patch.examStartDate
              : existing.examStartDate,
          examEndDate:
            patch.examEndDate === null
              ? undefined
              : isValidIsoDate(patch.examEndDate)
              ? patch.examEndDate
              : existing.examEndDate,
          gradingPolicyId: patch.gradingPolicyId || existing.gradingPolicyId,
          status: VALID_SEM_STATUSES.includes(patch.status) ? patch.status : existing.status,
          updatedAt: new Date().toISOString(),
        };
        const saved = await academicRepository.upsertSemester(updated);
        return res.json({ ok: true, semester: saved });
      } catch (err: any) {
        return res.status(500).json({ error: err?.message || 'Failed to update semester.' });
      }
    }
  );

  // ==================== COURSE & SUBJECT OFFERINGS (ADMIN) ====================

  app.post(
    '/api/tenant/academics/offerings',
    requireTenantAuth(['admin']),
    async (req: TenantAuthedRequest, res: Response) => {
      try {
        const instId = req.tenantAuth!.institutionId;
        const {
          semesterId,
          courseId,
          subjectId,
          teacherId,
          creditHours = 3,
          section = 'A',
          isRepeatOffering = false,
          midtermWeightPct = 30,
          finalWeightPct = 50,
          practicalWeightPct = 20,
        } = req.body || {};

        if (!semesterId || !academicRepository.getSemesterById(instId, semesterId)) {
          return res.status(404).json({ error: 'Semester not found in your institution.' });
        }
        if (!courseId || !eduosRepository.getCoursesByInst(instId).some((c) => c.id === courseId)) {
          return res.status(400).json({ error: 'Course does not belong to your institution.' });
        }
        const subject = eduosRepository.getSubjectsByInst(instId).find((s) => s.id === subjectId);
        if (!subject) {
          return res.status(400).json({ error: 'Subject does not belong to your institution.' });
        }
        if (
          teacherId &&
          !eduosRepository
            .findUsersInInst(instId)
            .some((u) => u.id === teacherId && u.role === 'teacher')
        ) {
          return res.status(400).json({ error: 'Assigned teacher does not belong to your institution.' });
        }

        const safeCredits = Number(creditHours);
        if (!Number.isFinite(safeCredits) || safeCredits <= 0 || safeCredits > 12) {
          return res.status(400).json({ error: 'creditHours must be between 0.5 and 12.' });
        }
        const midW = Math.max(0, Math.min(100, Number(midtermWeightPct)));
        const finW = Math.max(0, Math.min(100, Number(finalWeightPct)));
        const pracW = Math.max(0, Math.min(100, Number(practicalWeightPct)));
        if (Math.abs(midW + finW + pracW - 100) > 0.5) {
          return res.status(400).json({
            error: `Assessment weights must sum to 100% (currently ${midW + finW + pracW}%).`,
          });
        }

        const safeSection = typeof section === 'string' && section.trim() ? section.trim().toUpperCase() : 'A';
        const duplicate = academicRepository
          .listOfferings(instId, { semesterId })
          .find((o) => o.subjectId === subjectId && o.section === safeSection);
        if (duplicate) {
          return res.status(409).json({
            error: `${subject.code} Section ${safeSection} is already offered in this semester.`,
          });
        }

        const offering: SemesterCourseOffering = {
          id: academicRepository.newId('off'),
          institutionId: instId,
          semesterId,
          courseId,
          subjectId,
          teacherId: teacherId || undefined,
          creditHours: round2(safeCredits),
          section: safeSection,
          isRepeatOffering: Boolean(isRepeatOffering),
          maxMarks: 100,
          midtermWeightPct: midW,
          finalWeightPct: finW,
          practicalWeightPct: pracW,
          createdAt: new Date().toISOString(),
        };
        const saved = await academicRepository.upsertOffering(offering);
        return res.status(201).json({ ok: true, offering: saved });
      } catch (err: any) {
        return res.status(500).json({ error: err?.message || 'Failed to create course offering.' });
      }
    }
  );

  app.delete(
    '/api/tenant/academics/offerings/:offeringId',
    requireTenantAuth(['admin']),
    async (req: TenantAuthedRequest, res: Response) => {
      try {
        const instId = req.tenantAuth!.institutionId;
        const deleted = await academicRepository.deleteOffering(instId, String(req.params.offeringId));
        if (!deleted) {
          return res.status(404).json({ error: 'Offering not found in your institution.' });
        }
        return res.json({ ok: true });
      } catch (err: any) {
        return res.status(500).json({ error: err?.message || 'Failed to remove course offering.' });
      }
    }
  );

  // ==================== STUDENT ENROLLMENTS (ADMIN) ====================

  app.post(
    '/api/tenant/academics/enrollments',
    requireTenantAuth(['admin']),
    async (req: TenantAuthedRequest, res: Response) => {
      try {
        const instId = req.tenantAuth!.institutionId;
        const {
          semesterId,
          offeringId,
          studentIds,
          enrollEntireCourse = false,
          enrollmentType = 'regular',
        } = req.body || {};

        if (!semesterId || !academicRepository.getSemesterById(instId, semesterId)) {
          return res.status(404).json({ error: 'Semester not found in your institution.' });
        }
        const offering = academicRepository.getOfferingById(instId, String(offeringId || ''));
        if (!offering || offering.semesterId !== semesterId) {
          return res.status(404).json({ error: 'Course offering not found in the selected semester.' });
        }

        const safeType: EnrollmentType = VALID_ENROLLMENT_TYPES.includes(enrollmentType)
          ? enrollmentType
          : 'regular';
        const instStudents = eduosRepository
          .findUsersInInst(instId)
          .filter((u) => u.role === 'student' && u.status !== 'withdrawn');

        let targetIds: string[] = [];
        if (enrollEntireCourse) {
          targetIds = instStudents
            .filter((s) => s.course === offering.courseId)
            .map((s) => s.id);
        } else if (Array.isArray(studentIds)) {
          const validStudentSet = new Set(instStudents.map((s) => s.id));
          targetIds = studentIds
            .filter((id): id is string => typeof id === 'string' && validStudentSet.has(id));
        }

        if (targetIds.length === 0) {
          return res.status(400).json({ error: 'No valid students selected from your institution.' });
        }

        const existingSet = new Set(
          academicRepository
            .listEnrollments(instId, { semesterId, offeringId: offering.id })
            .map((e) => e.studentId)
        );
        const nowIso = new Date().toISOString();
        const toInsert: SemesterEnrollment[] = [];
        for (const sid of targetIds) {
          if (existingSet.has(sid)) continue;
          toInsert.push({
            id: academicRepository.newId('enr'),
            institutionId: instId,
            semesterId,
            studentId: sid,
            courseId: offering.courseId,
            offeringId: offering.id,
            subjectId: offering.subjectId,
            creditHours: offering.creditHours,
            enrollmentType: safeType,
            status: 'enrolled',
            enrolledAt: nowIso,
          });
        }

        const saved = await academicRepository.upsertEnrollmentsBatch(toInsert);
        return res.status(201).json({
          ok: true,
          enrolledCount: saved.length,
          skippedAlreadyEnrolled: targetIds.length - saved.length,
          enrollments: saved,
        });
      } catch (err: any) {
        return res.status(500).json({ error: err?.message || 'Failed to enroll students.' });
      }
    }
  );

  app.delete(
    '/api/tenant/academics/enrollments/:enrollmentId',
    requireTenantAuth(['admin']),
    async (req: TenantAuthedRequest, res: Response) => {
      try {
        const deleted = await academicRepository.deleteEnrollment(
          req.tenantAuth!.institutionId,
          String(req.params.enrollmentId)
        );
        if (!deleted) {
          return res.status(404).json({ error: 'Enrollment not found in your institution.' });
        }
        return res.json({ ok: true });
      } catch (err: any) {
        return res.status(500).json({ error: err?.message || 'Failed to delete enrollment.' });
      }
    }
  );

  // ==================== EXAMINATIONS (ADMIN) ====================

  app.post(
    '/api/tenant/academics/examinations',
    requireTenantAuth(['admin']),
    async (req: TenantAuthedRequest, res: Response) => {
      try {
        const auth = req.tenantAuth!;
        const instId = auth.institutionId;
        const {
          offeringId,
          title,
          examType = 'midterm',
          examDate,
          startTime,
          endTime,
          room,
          totalMarks = 50,
          passingMarks = 25,
          weightPercentage,
        } = req.body || {};

        const offering = academicRepository.getOfferingById(instId, String(offeringId || ''));
        if (!offering) {
          return res.status(404).json({ error: 'Course offering not found in your institution.' });
        }
        if (!VALID_EXAM_TYPES.includes(examType)) {
          return res.status(400).json({ error: 'Invalid examType.' });
        }
        if (!isValidIsoDate(examDate)) {
          return res.status(400).json({ error: 'Valid examDate (YYYY-MM-DD) is required.' });
        }
        const safeTotal = Number(totalMarks);
        const safePass = Number(passingMarks);
        if (!Number.isFinite(safeTotal) || safeTotal <= 0 || safeTotal > 1000) {
          return res.status(400).json({ error: 'totalMarks must be between 1 and 1000.' });
        }
        if (!Number.isFinite(safePass) || safePass < 0 || safePass > safeTotal) {
          return res.status(400).json({ error: 'passingMarks must be between 0 and totalMarks.' });
        }

        const subj = eduosRepository.getSubjectsByInst(instId).find((s) => s.id === offering.subjectId);
        const defaultWeight =
          examType === 'midterm'
            ? offering.midtermWeightPct
            : examType === 'final'
            ? offering.finalWeightPct
            : examType === 'practical'
            ? offering.practicalWeightPct
            : 100;

        const nowIso = new Date().toISOString();
        const exam: Examination = {
          id: academicRepository.newId('exam'),
          institutionId: instId,
          semesterId: offering.semesterId,
          offeringId: offering.id,
          courseId: offering.courseId,
          subjectId: offering.subjectId,
          title:
            typeof title === 'string' && title.trim()
              ? title.trim()
              : `${examType.charAt(0).toUpperCase() + examType.slice(1)} Exam — ${subj?.title || offering.subjectId}`,
          examType,
          examDate,
          startTime: typeof startTime === 'string' && startTime.trim() ? startTime.trim() : undefined,
          endTime: typeof endTime === 'string' && endTime.trim() ? endTime.trim() : undefined,
          room: typeof room === 'string' && room.trim() ? room.trim() : undefined,
          totalMarks: round2(safeTotal),
          passingMarks: round2(safePass),
          weightPercentage:
            weightPercentage !== undefined
              ? Math.max(0, Math.min(100, Number(weightPercentage)))
              : defaultWeight,
          status: 'scheduled',
          createdBy: auth.userId,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        const saved = await academicRepository.upsertExamination(exam);
        return res.status(201).json({ ok: true, examination: saved });
      } catch (err: any) {
        return res.status(500).json({ error: err?.message || 'Failed to schedule examination.' });
      }
    }
  );

  app.delete(
    '/api/tenant/academics/examinations/:examId',
    requireTenantAuth(['admin']),
    async (req: TenantAuthedRequest, res: Response) => {
      try {
        const deleted = await academicRepository.deleteExamination(
          req.tenantAuth!.institutionId,
          String(req.params.examId)
        );
        if (!deleted) {
          return res.status(404).json({ error: 'Examination not found in your institution.' });
        }
        return res.json({ ok: true });
      } catch (err: any) {
        return res.status(500).json({ error: err?.message || 'Failed to delete examination.' });
      }
    }
  );

  // ==================== MARKS ENTRY (ASSIGNED TEACHERS & ADMIN) ====================

  app.get(
    '/api/tenant/academics/examinations/:examId/marks',
    requireTenantAuth(['admin', 'teacher']),
    (req: TenantAuthedRequest, res: Response) => {
      const auth = req.tenantAuth!;
      const instId = auth.institutionId;
      const exam = academicRepository.getExaminationById(instId, String(req.params.examId));
      if (!exam) {
        return res.status(404).json({ error: 'Examination not found in your institution.' });
      }
      const offering = academicRepository.getOfferingById(instId, exam.offeringId);
      if (!offering) {
        return res.status(404).json({ error: 'Offering not found.' });
      }

      if (auth.role === 'teacher' && !isTeacherAssignedToOffering(instId, auth.userId, offering)) {
        return res.status(403).json({
          error: 'Access denied: Teachers may only view or submit marks for their assigned subjects.',
        });
      }

      const enrollments = academicRepository
        .listEnrollments(instId, { offeringId: offering.id })
        .filter((e) => e.status !== 'dropped');
      const marks = academicRepository.listMarks(instId, { examinationId: exam.id });
      const usersById = new Map(
        eduosRepository.findUsersInInst(instId).map((u) => [u.id, u])
      );

      const roster = enrollments.map((enr) => {
        const stu = usersById.get(enr.studentId);
        const mk = marks.find((m) => m.studentId === enr.studentId);
        return {
          studentId: enr.studentId,
          studentName: stu?.name || enr.studentId,
          rollNo: stu?.rollNo || '',
          enrollmentType: enr.enrollmentType,
          mark: mk || null,
        };
      });

      return res.json({
        ok: true,
        examination: exam,
        offering,
        roster,
      });
    }
  );

  app.post(
    '/api/tenant/academics/examinations/:examId/marks',
    requireTenantAuth(['admin', 'teacher']),
    async (req: TenantAuthedRequest, res: Response) => {
      try {
        const auth = req.tenantAuth!;
        const instId = auth.institutionId;
        const exam = academicRepository.getExaminationById(instId, String(req.params.examId));
        if (!exam) {
          return res.status(404).json({ error: 'Examination not found in your institution.' });
        }
        const offering = academicRepository.getOfferingById(instId, exam.offeringId);
        if (!offering) {
          return res.status(404).json({ error: 'Course offering not found.' });
        }

        // Strict RBAC: teachers can ONLY enter marks for subjects explicitly assigned to them
        if (auth.role === 'teacher' && !isTeacherAssignedToOffering(instId, auth.userId, offering)) {
          return res.status(403).json({
            error: 'Access denied: Teachers can submit marks only for their assigned subjects.',
          });
        }

        if (exam.status === 'published' && auth.role !== 'admin') {
          return res.status(409).json({
            error: 'Published examination results are locked. Contact University Admin for corrections.',
          });
        }

        const { entries, action = 'draft' } = req.body || {};
        if (!Array.isArray(entries) || entries.length === 0) {
          return res.status(400).json({ error: 'Marks entries array is required.' });
        }

        const enrolledStudents = new Map(
          academicRepository
            .listEnrollments(instId, { offeringId: offering.id })
            .filter((e) => e.status !== 'dropped')
            .map((e) => [e.studentId, e])
        );
        const existingMarksByStudent = new Map(
          academicRepository
            .listMarks(instId, { examinationId: exam.id })
            .map((m) => [m.studentId, m])
        );

        const nextStatus = action === 'submit' ? 'submitted' : 'draft';
        const nowIso = new Date().toISOString();
        const toSave: ExamMark[] = [];

        for (const row of entries) {
          const studentId = typeof row?.studentId === 'string' ? row.studentId.trim() : '';
          const enr = enrolledStudents.get(studentId);
          if (!enr) {
            return res.status(400).json({
              error: `Student "${studentId}" is not enrolled in this subject offering.`,
            });
          }
          const isAbsent = Boolean(row.isAbsent);
          const rawScore = isAbsent ? 0 : Number(row.marksObtained);
          if (!Number.isFinite(rawScore) || rawScore < 0 || rawScore > exam.totalMarks) {
            return res.status(400).json({
              error: `Invalid score for student "${studentId}". Must be between 0 and ${exam.totalMarks}.`,
            });
          }

          const existing = existingMarksByStudent.get(studentId);
          toSave.push({
            id: existing?.id || academicRepository.newId('mk'),
            institutionId: instId,
            examinationId: exam.id,
            semesterId: exam.semesterId,
            offeringId: exam.offeringId,
            courseId: exam.courseId,
            subjectId: exam.subjectId,
            studentId,
            marksObtained: round2(rawScore),
            totalMarks: exam.totalMarks,
            isAbsent,
            attemptType: exam.examType === 'supplementary' ? 'supplementary' : enr.enrollmentType,
            remarks: typeof row.remarks === 'string' ? row.remarks.trim() : undefined,
            status: nextStatus,
            rejectionReason: undefined,
            enteredBy: auth.userId,
            enteredAt: existing?.enteredAt || nowIso,
            updatedAt: nowIso,
          });
        }

        const savedMarks = await academicRepository.upsertMarksBatch(toSave);
        const nextExamStatus: ExaminationStatus = action === 'submit' ? 'submitted' : 'marks_entry';
        const updatedExam = await academicRepository.upsertExamination({
          ...exam,
          status: nextExamStatus,
          updatedAt: nowIso,
        });

        return res.json({
          ok: true,
          examination: updatedExam,
          marksCount: savedMarks.length,
          status: nextStatus,
        });
      } catch (err: any) {
        return res.status(500).json({ error: err?.message || 'Failed to save marks.' });
      }
    }
  );

  // ==================== RESULTS APPROVAL & PUBLICATION (ADMIN ONLY) ====================

  app.post(
    '/api/tenant/academics/examinations/:examId/review',
    requireTenantAuth(['admin']),
    async (req: TenantAuthedRequest, res: Response) => {
      try {
        const auth = req.tenantAuth!;
        const instId = auth.institutionId;
        const exam = academicRepository.getExaminationById(instId, String(req.params.examId));
        if (!exam) {
          return res.status(404).json({ error: 'Examination not found in your institution.' });
        }

        const { action, reason } = req.body || {};
        if (!['approve', 'reject', 'publish'].includes(action)) {
          return res.status(400).json({ error: 'action must be "approve", "reject", or "publish".' });
        }

        const marks = academicRepository.listMarks(instId, { examinationId: exam.id });
        if (marks.length === 0) {
          return res.status(400).json({ error: 'No marks have been entered for this examination yet.' });
        }

        const nowIso = new Date().toISOString();
        let nextExamStatus: ExaminationStatus = exam.status;
        let updatedMarks: ExamMark[] = [];

        if (action === 'approve') {
          nextExamStatus = 'approved';
          updatedMarks = marks.map((m) => ({
            ...m,
            status: 'approved',
            approvedBy: auth.userId,
            approvedAt: nowIso,
            rejectionReason: undefined,
            updatedAt: nowIso,
          }));
        } else if (action === 'reject') {
          nextExamStatus = 'marks_entry';
          updatedMarks = marks.map((m) => ({
            ...m,
            status: 'rejected',
            rejectionReason:
              typeof reason === 'string' && reason.trim()
                ? reason.trim()
                : 'Returned by University Admin for verification.',
            updatedAt: nowIso,
          }));
        } else {
          // publish
          nextExamStatus = 'published';
          updatedMarks = marks.map((m) => ({
            ...m,
            status: 'published',
            approvedBy: m.approvedBy || auth.userId,
            approvedAt: m.approvedAt || nowIso,
            publishedAt: nowIso,
            updatedAt: nowIso,
          }));
        }

        await academicRepository.upsertMarksBatch(updatedMarks);
        const updatedExam = await academicRepository.upsertExamination({
          ...exam,
          status: nextExamStatus,
          ...(action === 'approve' ? { approvedBy: auth.userId, approvedAt: nowIso } : {}),
          ...(action === 'publish'
            ? {
                approvedBy: exam.approvedBy || auth.userId,
                approvedAt: exam.approvedAt || nowIso,
                publishedBy: auth.userId,
                publishedAt: nowIso,
              }
            : {}),
          updatedAt: nowIso,
        });

        // Auto-create eligible Supplementary registrations when a Final exam is published with failing subject results
        let createdSupplementary = 0;
        if (action === 'publish' && (exam.examType === 'final' || exam.examType === 'supplementary')) {
          const sem = academicRepository.getSemesterById(instId, exam.semesterId);
          const policy = academicRepository.getActivePolicy(instId, sem?.gradingPolicyId);
          const existingSupps = academicRepository.listSupplementary(instId, {
            subjectId: exam.subjectId,
          });

          for (const mk of updatedMarks) {
            const prog = academicRepository.computeStudentProgression(instId, mk.studentId);
            if (!prog) continue;
            const semSum = prog.semesterHistory.find((h) => h.semesterId === exam.semesterId);
            const subjRes = semSum?.subjects.find((s) => s.subjectId === exam.subjectId);
            if (!subjRes || subjRes.status === 'pending') continue;

            if (exam.examType === 'supplementary') {
              const openSupp = existingSupps.find(
                (s) =>
                  s.studentId === mk.studentId &&
                  ['eligible', 'registered', 'scheduled'].includes(s.status)
              );
              if (openSupp) {
                const passed = (mk.marksObtained / mk.totalMarks) * 100 >= policy.passPercentage;
                await academicRepository.upsertSupplementary({
                  ...openSupp,
                  status: passed ? 'passed' : 'failed',
                  supplementaryScore: mk.marksObtained,
                  totalMarks: mk.totalMarks,
                  resolvedAt: nowIso,
                  updatedAt: nowIso,
                });
              }
            } else if (!subjRes.isPass) {
              const alreadyExists = existingSupps.some(
                (s) =>
                  s.studentId === mk.studentId &&
                  s.originalSemesterId === exam.semesterId &&
                  ['eligible', 'registered', 'scheduled'].includes(s.status)
              );
              if (!alreadyExists) {
                await academicRepository.upsertSupplementary({
                  id: academicRepository.newId('supp'),
                  institutionId: instId,
                  studentId: mk.studentId,
                  courseId: exam.courseId,
                  subjectId: exam.subjectId,
                  originalSemesterId: exam.semesterId,
                  originalMarkId: mk.id,
                  attemptNumber: 1,
                  status: 'eligible',
                  notes: `Auto-flagged on final result publication (${subjRes.percentage}%)`,
                  createdAt: nowIso,
                  updatedAt: nowIso,
                });
                createdSupplementary++;
              }
            }
          }
        }

        return res.json({
          ok: true,
          examination: updatedExam,
          affectedMarks: updatedMarks.length,
          createdSupplementary,
        });
      } catch (err: any) {
        return res.status(500).json({ error: err?.message || 'Failed to review examination results.' });
      }
    }
  );

  // ==================== SUPPLEMENTARY EXAMS (ADMIN) ====================

  app.get(
    '/api/tenant/academics/supplementary',
    requireTenantAuth(['admin', 'staff']),
    (req: TenantAuthedRequest, res: Response) => {
      const instId = req.tenantAuth!.institutionId;
      const status = typeof req.query.status === 'string' && VALID_SUPP_STATUSES.includes(req.query.status as SupplementaryStatus)
        ? (req.query.status as SupplementaryStatus)
        : undefined;
      const records = academicRepository.listSupplementary(instId, { status });
      const usersById = new Map(eduosRepository.findUsersInInst(instId).map((u) => [u.id, u]));
      const subjectsById = new Map(eduosRepository.getSubjectsByInst(instId).map((s) => [s.id, s]));
      const semsById = new Map(academicRepository.listSemesters(instId).map((s) => [s.id, s]));

      const enriched = records.map((r) => ({
        ...r,
        studentName: usersById.get(r.studentId)?.name || r.studentId,
        rollNo: usersById.get(r.studentId)?.rollNo || '',
        subjectCode: subjectsById.get(r.subjectId)?.code || r.subjectId,
        subjectTitle: subjectsById.get(r.subjectId)?.title || r.subjectId,
        originalSemesterName: semsById.get(r.originalSemesterId)?.name || r.originalSemesterId,
        targetSemesterName: r.targetSemesterId ? semsById.get(r.targetSemesterId)?.name : undefined,
      }));
      return res.json({ ok: true, supplementary: enriched });
    }
  );

  app.post(
    '/api/tenant/academics/supplementary',
    requireTenantAuth(['admin']),
    async (req: TenantAuthedRequest, res: Response) => {
      try {
        const instId = req.tenantAuth!.institutionId;
        const { studentId, subjectId, originalSemesterId, targetSemesterId, notes } = req.body || {};
        const student = eduosRepository
          .findUsersInInst(instId)
          .find((u) => u.id === studentId && u.role === 'student');
        if (!student) {
          return res.status(404).json({ error: 'Student not found in your institution.' });
        }
        const subject = eduosRepository.getSubjectsByInst(instId).find((s) => s.id === subjectId);
        if (!subject) {
          return res.status(404).json({ error: 'Subject not found in your institution.' });
        }
        if (!academicRepository.getSemesterById(instId, String(originalSemesterId || ''))) {
          return res.status(404).json({ error: 'Original semester not found in your institution.' });
        }

        const existingAttempts = academicRepository
          .listSupplementary(instId, { studentId, subjectId })
          .length;
        const nowIso = new Date().toISOString();
        const item: SupplementaryRegistration = {
          id: academicRepository.newId('supp'),
          institutionId: instId,
          studentId,
          courseId: student.course || subject.courseId,
          subjectId,
          originalSemesterId,
          targetSemesterId: targetSemesterId || undefined,
          attemptNumber: existingAttempts + 1,
          status: 'registered',
          notes: typeof notes === 'string' ? notes.trim() : undefined,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        const saved = await academicRepository.upsertSupplementary(item);
        return res.status(201).json({ ok: true, supplementary: saved });
      } catch (err: any) {
        return res.status(500).json({ error: err?.message || 'Failed to register supplementary exam.' });
      }
    }
  );

  app.patch(
    '/api/tenant/academics/supplementary/:suppId',
    requireTenantAuth(['admin']),
    async (req: TenantAuthedRequest, res: Response) => {
      try {
        const instId = req.tenantAuth!.institutionId;
        const existing = academicRepository.getSupplementaryById(instId, String(req.params.suppId));
        if (!existing) {
          return res.status(404).json({ error: 'Supplementary record not found in your institution.' });
        }
        const patch = req.body || {};
        const nextStatus: SupplementaryStatus = VALID_SUPP_STATUSES.includes(patch.status)
          ? patch.status
          : existing.status;

        let nextScore = existing.supplementaryScore;
        let nextTotal = existing.totalMarks;
        let resolvedStatus = nextStatus;
        let resolvedAt = existing.resolvedAt;

        if (patch.supplementaryScore !== undefined && patch.supplementaryScore !== null && patch.supplementaryScore !== '') {
          const score = Number(patch.supplementaryScore);
          const total = Number(patch.totalMarks || existing.totalMarks || 100);
          if (!Number.isFinite(total) || total <= 0 || !Number.isFinite(score) || score < 0 || score > total) {
            return res.status(400).json({ error: 'Valid supplementaryScore (0..totalMarks) is required.' });
          }
          nextScore = round2(score);
          nextTotal = round2(total);
          const policy = academicRepository.getActivePolicy(instId);
          resolvedStatus = (score / total) * 100 >= policy.passPercentage ? 'passed' : 'failed';
          resolvedAt = new Date().toISOString();
        } else if (['passed', 'failed', 'waived'].includes(nextStatus)) {
          resolvedAt = new Date().toISOString();
        }

        const updated: SupplementaryRegistration = {
          ...existing,
          targetSemesterId:
            patch.targetSemesterId !== undefined
              ? patch.targetSemesterId || undefined
              : existing.targetSemesterId,
          status: resolvedStatus,
          supplementaryScore: nextScore,
          totalMarks: nextTotal,
          resolvedAt,
          notes: typeof patch.notes === 'string' ? patch.notes.trim() : existing.notes,
          updatedAt: new Date().toISOString(),
        };
        const saved = await academicRepository.upsertSupplementary(updated);
        return res.json({ ok: true, supplementary: saved });
      } catch (err: any) {
        return res.status(500).json({ error: err?.message || 'Failed to update supplementary record.' });
      }
    }
  );

  // ==================== PROGRESSION & PROMOTION (ADMIN — POLICY GATED) ====================

  app.get(
    '/api/tenant/academics/progression',
    requireTenantAuth(['admin', 'staff']),
    (req: TenantAuthedRequest, res: Response) => {
      const instId = req.tenantAuth!.institutionId;
      const semesterId = typeof req.query.semesterId === 'string' && req.query.semesterId.trim()
        ? req.query.semesterId.trim()
        : undefined;
      const courseId = typeof req.query.courseId === 'string' && req.query.courseId.trim()
        ? req.query.courseId.trim()
        : undefined;

      const students = eduosRepository
        .findUsersInInst(instId)
        .filter((u) => u.role === 'student' && u.status !== 'withdrawn')
        .filter((u) => !courseId || u.course === courseId);

      const summaries = students
        .map((s) => academicRepository.computeStudentProgression(instId, s.id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p))
        .filter((p) =>
          semesterId
            ? p.semesterHistory.some((h) => h.semesterId === semesterId)
            : p.semesterHistory.length > 0
        )
        .sort((a, b) => a.studentName.localeCompare(b.studentName));

      return res.json({
        ok: true,
        policy: academicRepository.getActivePolicy(instId),
        students: summaries,
      });
    }
  );

  app.post(
    '/api/tenant/academics/progression/decide',
    requireTenantAuth(['admin']),
    async (req: TenantAuthedRequest, res: Response) => {
      try {
        const auth = req.tenantAuth!;
        const instId = auth.institutionId;
        const {
          studentId,
          fromSemesterId,
          toSemesterId,
          decision,
          notes,
          overrideReason,
        } = req.body || {};

        if (!VALID_DECISIONS.includes(decision)) {
          return res.status(400).json({ error: 'Invalid progression decision.' });
        }
        const fromSem = academicRepository.getSemesterById(instId, String(fromSemesterId || ''));
        if (!fromSem) {
          return res.status(404).json({ error: 'Source semester not found in your institution.' });
        }
        if (toSemesterId && !academicRepository.getSemesterById(instId, String(toSemesterId))) {
          return res.status(404).json({ error: 'Target semester not found in your institution.' });
        }

        const prog = academicRepository.computeStudentProgression(instId, String(studentId || ''));
        if (!prog) {
          return res.status(404).json({ error: 'Student not found in your institution.' });
        }

        // STRICT POLICY ENFORCEMENT: Never allow promotion when policy marks student ineligible without an explicit override reason
        if (
          (decision === 'promoted' || decision === 'conditional_promoted') &&
          prog.promotionEligibility === 'not_eligible' &&
          (!overrideReason || typeof overrideReason !== 'string' || !overrideReason.trim())
        ) {
          return res.status(422).json({
            error: `Blocked by university policy: ${prog.eligibilityReasons.join(' ')} Provide an explicit administrative overrideReason or select "retained"/"probation".`,
            eligibility: prog.promotionEligibility,
            reasons: prog.eligibilityReasons,
          });
        }

        const semSummary = prog.semesterHistory.find((h) => h.semesterId === fromSem.id);
        const policy = academicRepository.getActivePolicy(instId, fromSem.gradingPolicyId);
        const existing = academicRepository
          .listDecisions(instId, { studentId: prog.studentId, fromSemesterId: fromSem.id })[0];

        const nowIso = new Date().toISOString();
        const combinedNotes = [
          typeof notes === 'string' && notes.trim() ? notes.trim() : '',
          typeof overrideReason === 'string' && overrideReason.trim()
            ? `[POLICY OVERRIDE]: ${overrideReason.trim()}`
            : '',
        ]
          .filter(Boolean)
          .join(' | ');

        const record: ProgressionDecision = {
          id: existing?.id || academicRepository.newId('prog'),
          institutionId: instId,
          studentId: prog.studentId,
          fromSemesterId: fromSem.id,
          toSemesterId:
            decision === 'promoted' || decision === 'conditional_promoted'
              ? toSemesterId || undefined
              : undefined,
          policyId: policy.id,
          gpa: semSummary?.gpa ?? prog.latestSemesterGpa,
          cgpa: prog.cgpa,
          earnedCreditHours: semSummary?.earnedCreditHours ?? prog.totalEarnedCredits,
          attemptedCreditHours: semSummary?.attemptedCreditHours ?? prog.totalAttemptedCredits,
          passedSubjectsCount: semSummary?.passedSubjectsCount ?? prog.passedSubjects.length,
          failedSubjectsCount: semSummary?.failedSubjectsCount ?? prog.failedSubjects.length,
          pendingSupplementaryCount:
            semSummary?.pendingSupplementaryCount ?? prog.pendingSupplementary.length,
          policyEligibility: prog.promotionEligibility,
          policyReasons: prog.eligibilityReasons,
          decision,
          decidedBy: auth.userId,
          decidedAt: nowIso,
          notes: combinedNotes || undefined,
          createdAt: existing?.createdAt || nowIso,
          updatedAt: nowIso,
        };
        const saved = await academicRepository.upsertDecision(record);
        return res.json({ ok: true, decision: saved });
      } catch (err: any) {
        return res.status(500).json({ error: err?.message || 'Failed to record progression decision.' });
      }
    }
  );

  // ==================== STUDENT & PARENT SELF-SERVICE ====================

  app.get(
    '/api/tenant/academics/my-academic-record',
    requireTenantAuth(['student', 'parent']),
    (req: TenantAuthedRequest, res: Response) => {
      const auth = req.tenantAuth!;
      const instId = auth.institutionId;

      if (auth.role === 'student') {
        const record = academicRepository.computeStudentProgression(instId, auth.userId, {
          includeUnpublished: false,
        });
        if (!record) {
          return res.status(404).json({ error: 'Student academic record not found.' });
        }
        return res.json({
          ok: true,
          record,
          semesters: academicRepository.listSemesters(instId),
          policy: academicRepository.getActivePolicy(instId),
        });
      }

      // Parent: strictly limited to linkedStudentIds and published results
      const linkedIds = auth.linkedStudentIds || [];
      const records = linkedIds
        .map((sid) =>
          academicRepository.computeStudentProgression(instId, sid, {
            includeUnpublished: false,
          })
        )
        .filter((r): r is NonNullable<typeof r> => Boolean(r));
      return res.json({
        ok: true,
        records,
        record: records[0] || null,
        policy: academicRepository.getActivePolicy(instId),
      });
    }
  );

  // ==================== ACADEMIC REPORTS (ADMIN) ====================

  app.get(
    '/api/tenant/academics/reports/summary',
    requireTenantAuth(['admin', 'staff']),
    (req: TenantAuthedRequest, res: Response) => {
      const instId = req.tenantAuth!.institutionId;
      const semesterId =
        typeof req.query.semesterId === 'string' && req.query.semesterId.trim()
          ? req.query.semesterId.trim()
          : undefined;

      const students = eduosRepository
        .findUsersInInst(instId)
        .filter((u) => u.role === 'student' && u.status !== 'withdrawn');
      const summaries = students
        .map((s) => academicRepository.computeStudentProgression(instId, s.id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p))
        .filter((p) =>
          semesterId
            ? p.semesterHistory.some((h) => h.semesterId === semesterId)
            : p.semesterHistory.length > 0
        );

      const totalEvaluated = summaries.length;
      const avgCgpa =
        totalEvaluated > 0
          ? round2(summaries.reduce((acc, s) => acc + s.cgpa, 0) / totalEvaluated)
          : 0;

      const gpaBands = {
        deanList: summaries.filter((s) => s.cgpa >= 3.5).length,
        goodStanding: summaries.filter((s) => s.cgpa >= 2.5 && s.cgpa < 3.5).length,
        marginal: summaries.filter((s) => s.cgpa >= 2.0 && s.cgpa < 2.5).length,
        atRisk: summaries.filter((s) => s.cgpa < 2.0).length,
      };

      const eligibilityCounts = {
        eligible: summaries.filter((s) => s.promotionEligibility === 'eligible').length,
        conditional: summaries.filter((s) => s.promotionEligibility === 'conditional').length,
        notEligible: summaries.filter((s) => s.promotionEligibility === 'not_eligible').length,
      };

      const failureBySubject = new Map<string, { code: string; title: string; count: number }>();
      for (const s of summaries) {
        for (const f of s.failedSubjects) {
          const prev = failureBySubject.get(f.subjectId) || {
            code: f.subjectCode,
            title: f.subjectTitle,
            count: 0,
          };
          prev.count += 1;
          failureBySubject.set(f.subjectId, prev);
        }
      }

      const supplementary = academicRepository.listSupplementary(instId);
      const decisions = academicRepository.listDecisions(instId, { fromSemesterId: semesterId });

      return res.json({
        ok: true,
        institutionId: instId,
        storageMode: academicRepository.getStorageMode(),
        totalStudentsEvaluated: totalEvaluated,
        averageCgpa: avgCgpa,
        gpaBands,
        eligibilityCounts,
        topFailedSubjects: [...failureBySubject.values()].sort((a, b) => b.count - a.count).slice(0, 10),
        supplementaryStats: {
          total: supplementary.length,
          eligible: supplementary.filter((s) => s.status === 'eligible').length,
          registered: supplementary.filter((s) => s.status === 'registered').length,
          scheduled: supplementary.filter((s) => s.status === 'scheduled').length,
          passed: supplementary.filter((s) => s.status === 'passed').length,
          failed: supplementary.filter((s) => s.status === 'failed').length,
        },
        decisionStats: {
          promoted: decisions.filter((d) => d.decision === 'promoted').length,
          conditionalPromoted: decisions.filter((d) => d.decision === 'conditional_promoted').length,
          retained: decisions.filter((d) => d.decision === 'retained').length,
          probation: decisions.filter((d) => d.decision === 'probation').length,
          pending: Math.max(0, totalEvaluated - decisions.length),
        },
      });
    }
  );
}
