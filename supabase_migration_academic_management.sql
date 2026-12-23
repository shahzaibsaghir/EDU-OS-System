-- EduOS Incremental Migration: Semester, Examination & Academic Progression Management
-- Safe to run on an existing EduOS Supabase PostgreSQL database.
-- Does NOT drop, alter, or overwrite any existing tables.
-- Enforces strict multi-tenant isolation via institution_id foreign keys, composite unique constraints, indexes, and RLS.

CREATE TABLE IF NOT EXISTS academic_years (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('planned', 'active', 'closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_academic_years_inst_id UNIQUE (institution_id, id),
  CONSTRAINT uq_academic_years_inst_name UNIQUE (institution_id, name)
);
CREATE INDEX IF NOT EXISTS idx_academic_years_inst ON academic_years(institution_id, status);

CREATE TABLE IF NOT EXISTS grading_policies (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  is_default BOOLEAN NOT NULL DEFAULT false,
  scale_max NUMERIC(4,2) NOT NULL DEFAULT 4.00,
  pass_percentage NUMERIC(5,2) NOT NULL DEFAULT 50.00,
  min_gpa_for_promotion NUMERIC(4,2) NOT NULL DEFAULT 2.00,
  max_failed_subjects_conditional INTEGER NOT NULL DEFAULT 2,
  max_pending_supplementary_promotion INTEGER NOT NULL DEFAULT 2,
  allow_repeat_for_improvement BOOLEAN NOT NULL DEFAULT true,
  bands JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_grading_policies_inst_id UNIQUE (institution_id, id)
);
CREATE INDEX IF NOT EXISTS idx_grading_policies_inst ON grading_policies(institution_id, is_default);

CREATE TABLE IF NOT EXISTS semesters (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  academic_year_id TEXT NOT NULL,
  name TEXT NOT NULL,
  sequence_number INTEGER NOT NULL DEFAULT 1,
  term_type TEXT NOT NULL CHECK (term_type IN ('fall', 'spring', 'summer')),
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  add_drop_deadline TEXT,
  exam_start_date TEXT,
  exam_end_date TEXT,
  grading_policy_id TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'enrollment_open', 'active', 'exam_period', 'grading', 'completed', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_semesters_year_tenant
    FOREIGN KEY (institution_id, academic_year_id)
    REFERENCES academic_years(institution_id, id)
    ON DELETE CASCADE,
  CONSTRAINT fk_semesters_policy_tenant
    FOREIGN KEY (institution_id, grading_policy_id)
    REFERENCES grading_policies(institution_id, id)
    ON DELETE SET NULL,
  CONSTRAINT uq_semesters_inst_id UNIQUE (institution_id, id),
  CONSTRAINT uq_semesters_inst_name UNIQUE (institution_id, name)
);
CREATE INDEX IF NOT EXISTS idx_semesters_inst_status ON semesters(institution_id, status);
CREATE INDEX IF NOT EXISTS idx_semesters_inst_year ON semesters(institution_id, academic_year_id);

CREATE TABLE IF NOT EXISTS semester_course_offerings (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  semester_id TEXT NOT NULL,
  course_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  teacher_id TEXT,
  credit_hours NUMERIC(4,2) NOT NULL DEFAULT 3.00 CHECK (credit_hours > 0 AND credit_hours <= 12),
  section TEXT NOT NULL DEFAULT 'A',
  is_repeat_offering BOOLEAN NOT NULL DEFAULT false,
  max_marks NUMERIC(6,2) NOT NULL DEFAULT 100.00,
  midterm_weight_pct NUMERIC(5,2) NOT NULL DEFAULT 30.00,
  final_weight_pct NUMERIC(5,2) NOT NULL DEFAULT 50.00,
  practical_weight_pct NUMERIC(5,2) NOT NULL DEFAULT 20.00,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_offerings_semester_tenant
    FOREIGN KEY (institution_id, semester_id)
    REFERENCES semesters(institution_id, id)
    ON DELETE CASCADE,
  CONSTRAINT uq_offerings_inst_id UNIQUE (institution_id, id),
  CONSTRAINT uq_offerings_sem_subj_sec UNIQUE (institution_id, semester_id, subject_id, section)
);
CREATE INDEX IF NOT EXISTS idx_offerings_inst_sem ON semester_course_offerings(institution_id, semester_id);
CREATE INDEX IF NOT EXISTS idx_offerings_inst_teacher ON semester_course_offerings(institution_id, teacher_id);
CREATE INDEX IF NOT EXISTS idx_offerings_inst_course ON semester_course_offerings(institution_id, course_id);

CREATE TABLE IF NOT EXISTS semester_enrollments (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  semester_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  course_id TEXT NOT NULL,
  offering_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  credit_hours NUMERIC(4,2) NOT NULL DEFAULT 3.00,
  enrollment_type TEXT NOT NULL DEFAULT 'regular' CHECK (enrollment_type IN ('regular', 'repeat', 'supplementary')),
  status TEXT NOT NULL DEFAULT 'enrolled' CHECK (status IN ('enrolled', 'dropped', 'completed', 'failed')),
  enrolled_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_enrollments_sem_tenant
    FOREIGN KEY (institution_id, semester_id)
    REFERENCES semesters(institution_id, id)
    ON DELETE CASCADE,
  CONSTRAINT fk_enrollments_offering_tenant
    FOREIGN KEY (institution_id, offering_id)
    REFERENCES semester_course_offerings(institution_id, id)
    ON DELETE CASCADE,
  CONSTRAINT uq_enrollments_student_offering UNIQUE (institution_id, student_id, offering_id)
);
CREATE INDEX IF NOT EXISTS idx_enrollments_inst_student ON semester_enrollments(institution_id, student_id, semester_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_inst_sem ON semester_enrollments(institution_id, semester_id);

CREATE TABLE IF NOT EXISTS examinations (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  semester_id TEXT NOT NULL,
  offering_id TEXT NOT NULL,
  course_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  title TEXT NOT NULL,
  exam_type TEXT NOT NULL CHECK (exam_type IN ('midterm', 'final', 'practical', 'supplementary')),
  exam_date TEXT NOT NULL,
  start_time TEXT,
  end_time TEXT,
  room TEXT,
  total_marks NUMERIC(6,2) NOT NULL CHECK (total_marks > 0),
  passing_marks NUMERIC(6,2) NOT NULL DEFAULT 0 CHECK (passing_marks >= 0),
  weight_percentage NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (weight_percentage >= 0 AND weight_percentage <= 100),
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'marks_entry', 'submitted', 'approved', 'published')),
  created_by TEXT NOT NULL,
  approved_by TEXT,
  approved_at TIMESTAMPTZ,
  published_by TEXT,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_exams_sem_tenant
    FOREIGN KEY (institution_id, semester_id)
    REFERENCES semesters(institution_id, id)
    ON DELETE CASCADE,
  CONSTRAINT fk_exams_offering_tenant
    FOREIGN KEY (institution_id, offering_id)
    REFERENCES semester_course_offerings(institution_id, id)
    ON DELETE CASCADE,
  CONSTRAINT uq_exams_inst_id UNIQUE (institution_id, id)
);
CREATE INDEX IF NOT EXISTS idx_exams_inst_sem ON examinations(institution_id, semester_id, status);
CREATE INDEX IF NOT EXISTS idx_exams_inst_offering ON examinations(institution_id, offering_id);

CREATE TABLE IF NOT EXISTS exam_marks (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  examination_id TEXT NOT NULL,
  semester_id TEXT NOT NULL,
  offering_id TEXT NOT NULL,
  course_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  marks_obtained NUMERIC(6,2) NOT NULL DEFAULT 0 CHECK (marks_obtained >= 0),
  total_marks NUMERIC(6,2) NOT NULL CHECK (total_marks > 0),
  is_absent BOOLEAN NOT NULL DEFAULT false,
  attempt_type TEXT NOT NULL DEFAULT 'regular' CHECK (attempt_type IN ('regular', 'supplementary', 'repeat')),
  remarks TEXT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'approved', 'published', 'rejected')),
  rejection_reason TEXT,
  entered_by TEXT NOT NULL,
  entered_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  approved_by TEXT,
  approved_at TIMESTAMPTZ,
  published_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_marks_exam_tenant
    FOREIGN KEY (institution_id, examination_id)
    REFERENCES examinations(institution_id, id)
    ON DELETE CASCADE,
  CONSTRAINT uq_marks_exam_student UNIQUE (institution_id, examination_id, student_id)
);
CREATE INDEX IF NOT EXISTS idx_marks_inst_student ON exam_marks(institution_id, student_id, semester_id);
CREATE INDEX IF NOT EXISTS idx_marks_inst_status ON exam_marks(institution_id, status);

CREATE TABLE IF NOT EXISTS supplementary_registrations (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL,
  course_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  original_semester_id TEXT NOT NULL,
  target_semester_id TEXT,
  original_mark_id TEXT,
  attempt_number INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'eligible' CHECK (status IN ('eligible', 'registered', 'scheduled', 'passed', 'failed', 'waived')),
  supplementary_score NUMERIC(6,2),
  total_marks NUMERIC(6,2),
  resolved_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_supp_inst_student ON supplementary_registrations(institution_id, student_id, status);

CREATE TABLE IF NOT EXISTS progression_decisions (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL,
  from_semester_id TEXT NOT NULL,
  to_semester_id TEXT,
  policy_id TEXT,
  gpa NUMERIC(4,2) NOT NULL DEFAULT 0,
  cgpa NUMERIC(4,2) NOT NULL DEFAULT 0,
  earned_credit_hours NUMERIC(6,2) NOT NULL DEFAULT 0,
  attempted_credit_hours NUMERIC(6,2) NOT NULL DEFAULT 0,
  passed_subjects_count INTEGER NOT NULL DEFAULT 0,
  failed_subjects_count INTEGER NOT NULL DEFAULT 0,
  pending_supplementary_count INTEGER NOT NULL DEFAULT 0,
  policy_eligibility TEXT NOT NULL CHECK (policy_eligibility IN ('eligible', 'conditional', 'not_eligible')),
  policy_reasons JSONB NOT NULL DEFAULT '[]'::jsonb,
  decision TEXT NOT NULL DEFAULT 'pending' CHECK (decision IN ('pending', 'promoted', 'conditional_promoted', 'retained', 'probation')),
  decided_by TEXT,
  decided_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_prog_from_sem_tenant
    FOREIGN KEY (institution_id, from_semester_id)
    REFERENCES semesters(institution_id, id)
    ON DELETE CASCADE,
  CONSTRAINT uq_prog_student_sem UNIQUE (institution_id, student_id, from_semester_id)
);
CREATE INDEX IF NOT EXISTS idx_prog_inst_student ON progression_decisions(institution_id, student_id);
CREATE INDEX IF NOT EXISTS idx_prog_inst_sem ON progression_decisions(institution_id, from_semester_id, decision);

-- Enable Row Level Security on all new tables (service_role bypasses RLS; public anon access is denied)
ALTER TABLE academic_years ENABLE ROW LEVEL SECURITY;
ALTER TABLE grading_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE semesters ENABLE ROW LEVEL SECURITY;
ALTER TABLE semester_course_offerings ENABLE ROW LEVEL SECURITY;
ALTER TABLE semester_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE examinations ENABLE ROW LEVEL SECURITY;
ALTER TABLE exam_marks ENABLE ROW LEVEL SECURITY;
ALTER TABLE supplementary_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE progression_decisions ENABLE ROW LEVEL SECURITY;

NOTIFY pgrst, 'reload schema';
