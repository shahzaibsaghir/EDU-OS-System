-- EduOS Multi-Tenant PostgreSQL Schema (Supabase Ready)
-- Run this script once in your Supabase SQL Editor before enabling SUPABASE_URL & SUPABASE_SERVICE_ROLE_KEY.
-- All tables enforce multi-tenant isolation via institution_id indexes and RLS (accessed exclusively by backend service role).

CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS institutions (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  short_code TEXT NOT NULL,
  type TEXT NOT NULL,
  city TEXT NOT NULL,
  official_domain TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  campuses JSONB NOT NULL DEFAULT '[]'::jsonb,
  faculties JSONB NOT NULL DEFAULT '[]'::jsonb,
  departments JSONB NOT NULL DEFAULT '[]'::jsonb,
  subscription JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS institution_requests (
  id TEXT PRIMARY KEY,
  institution_name TEXT NOT NULL,
  short_code TEXT NOT NULL,
  type TEXT NOT NULL,
  official_domain TEXT NOT NULL,
  accreditation_ref TEXT NOT NULL,
  city TEXT NOT NULL,
  campus_count INTEGER NOT NULL DEFAULT 1,
  admin_name TEXT NOT NULL,
  admin_email TEXT NOT NULL,
  admin_phone TEXT NOT NULL,
  proposed_username TEXT NOT NULL,
  proposed_password_hash TEXT NOT NULL,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_at TIMESTAMPTZ,
  rejection_reason TEXT
);

CREATE TABLE IF NOT EXISTS sales_inquiries (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  full_name TEXT NOT NULL,
  work_email TEXT NOT NULL,
  phone TEXT NOT NULL,
  institution_name TEXT NOT NULL,
  institution_type TEXT NOT NULL,
  estimated_students TEXT NOT NULL,
  preferred_date TEXT,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new',
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS platform_audit_logs (
  id TEXT PRIMARY KEY,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT NOT NULL,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  campus_id TEXT,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL,
  password_hash TEXT,
  parent_password_hash TEXT,
  roll_no TEXT,
  shift TEXT,
  course TEXT,
  semester TEXT,
  phone TEXT,
  parent_phone TEXT,
  parent_email TEXT,
  father_name TEXT,
  mother_name TEXT,
  emergency_contact TEXT,
  pic TEXT,
  face_token TEXT,
  face_descriptor TEXT,
  course_start_date TEXT,
  course_end_date TEXT,
  is_cert_requested BOOLEAN DEFAULT false,
  last_ip TEXT,
  profile_complete BOOLEAN DEFAULT false,
  status TEXT NOT NULL DEFAULT 'active',
  faculty_id TEXT,
  department_id TEXT,
  linked_student_ids JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_users_inst_role ON users(institution_id, role);
CREATE INDEX IF NOT EXISTS idx_users_roll_no ON users(institution_id, roll_no);

CREATE TABLE IF NOT EXISTS courses (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  faculty_id TEXT,
  department_id TEXT,
  program_level TEXT,
  semesters JSONB DEFAULT '[]'::jsonb,
  title TEXT NOT NULL,
  code TEXT NOT NULL,
  google_classroom_id TEXT,
  google_classroom_name TEXT,
  google_classroom_link TEXT,
  syllabus_outline TEXT
);
CREATE INDEX IF NOT EXISTS idx_courses_inst ON courses(institution_id);

CREATE TABLE IF NOT EXISTS subjects (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  department_id TEXT,
  course_id TEXT NOT NULL,
  title TEXT NOT NULL,
  code TEXT NOT NULL,
  semester TEXT NOT NULL,
  course_outline TEXT
);
CREATE INDEX IF NOT EXISTS idx_subjects_inst ON subjects(institution_id);

CREATE TABLE IF NOT EXISTS timetable_entries (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  campus_id TEXT,
  course_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  teacher_id TEXT,
  classroom TEXT,
  day TEXT NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_timetable_inst ON timetable_entries(institution_id);

CREATE TABLE IF NOT EXISTS attendance_records (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  campus_id TEXT,
  user_id TEXT NOT NULL,
  date TEXT NOT NULL,
  type TEXT NOT NULL,
  entry_time TEXT,
  gate_name TEXT,
  exit_time TEXT,
  exit_gate TEXT,
  exit_verification TEXT,
  course_id TEXT,
  subject_id TEXT,
  teacher_id TEXT,
  teacher_name TEXT,
  classroom TEXT,
  time_slot TEXT,
  location_name TEXT,
  checkpoint_type TEXT,
  captured_image TEXT,
  verification_confidence NUMERIC,
  verification_method TEXT,
  check_in_time TEXT,
  check_out_time TEXT,
  duration_minutes INTEGER,
  overtime_minutes INTEGER,
  hub_id TEXT,
  camera_id TEXT,
  status TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_attendance_inst_date ON attendance_records(institution_id, date);
CREATE INDEX IF NOT EXISTS idx_attendance_user ON attendance_records(institution_id, user_id);
CREATE INDEX IF NOT EXISTS idx_attendance_camera ON attendance_records(institution_id, camera_id);

CREATE TABLE IF NOT EXISTS attendance_hubs (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  campus_id TEXT NOT NULL,
  token_id TEXT NOT NULL,
  hub_name TEXT NOT NULL,
  device_serial TEXT NOT NULL,
  location_name TEXT NOT NULL,
  checkpoint_type TEXT NOT NULL,
  firmware_version TEXT,
  status TEXT NOT NULL DEFAULT 'online',
  registered_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_sync_at TIMESTAMPTZ,
  last_scan_at TIMESTAMPTZ,
  total_scans_processed INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT uq_attendance_hubs_inst_id UNIQUE (institution_id, id)
);
CREATE INDEX IF NOT EXISTS idx_attendance_hubs_inst ON attendance_hubs(institution_id);

-- Attendance Hub Camera Management (Main Gate, Exit Gate, Classroom & Faculty Cameras)
CREATE TABLE IF NOT EXISTS cameras (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  hub_id TEXT NOT NULL,
  camera_name TEXT NOT NULL,
  camera_type TEXT NOT NULL CHECK (camera_type IN ('main_gate', 'exit_gate', 'classroom', 'faculty')),
  camera_ip TEXT NOT NULL,
  camera_location TEXT NOT NULL,
  building TEXT NOT NULL DEFAULT '',
  floor TEXT NOT NULL DEFAULT '',
  room TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'online' CHECK (status IN ('online', 'offline', 'degraded', 'maintenance', 'disabled')),
  last_seen_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_cameras_hub_tenant
    FOREIGN KEY (institution_id, hub_id)
    REFERENCES attendance_hubs(institution_id, id)
    ON DELETE CASCADE,
  CONSTRAINT uq_cameras_inst_id UNIQUE (institution_id, id),
  CONSTRAINT uq_cameras_hub_name UNIQUE (institution_id, hub_id, camera_name)
);
CREATE INDEX IF NOT EXISTS idx_cameras_inst_hub ON cameras(institution_id, hub_id);
CREATE INDEX IF NOT EXISTS idx_cameras_inst_type_status ON cameras(institution_id, camera_type, status);
CREATE INDEX IF NOT EXISTS idx_cameras_inst_building_room ON cameras(institution_id, building, room);

CREATE TABLE IF NOT EXISTS camera_health_logs (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  hub_id TEXT NOT NULL,
  camera_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('online', 'offline', 'degraded', 'maintenance', 'disabled', 'error')),
  source TEXT NOT NULL DEFAULT 'hub_heartbeat' CHECK (source IN ('hub_heartbeat', 'admin_action', 'watchdog_timeout', 'scan_activity')),
  latency_ms INTEGER,
  fps NUMERIC(5,2),
  packet_loss_pct NUMERIC(5,2),
  stream_resolution TEXT,
  error_code TEXT,
  message TEXT,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_camera_health_camera_tenant
    FOREIGN KEY (institution_id, camera_id)
    REFERENCES cameras(institution_id, id)
    ON DELETE CASCADE,
  CONSTRAINT fk_camera_health_hub_tenant
    FOREIGN KEY (institution_id, hub_id)
    REFERENCES attendance_hubs(institution_id, id)
    ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_cam_health_inst_cam_time ON camera_health_logs(institution_id, camera_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_cam_health_inst_status ON camera_health_logs(institution_id, status, recorded_at DESC);

CREATE TABLE IF NOT EXISTS camera_assignments (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  camera_id TEXT NOT NULL,
  assignment_scope TEXT NOT NULL CHECK (assignment_scope IN ('main_gate', 'exit_gate', 'classroom', 'faculty')),
  campus_id TEXT,
  faculty_id TEXT,
  department_id TEXT,
  course_id TEXT,
  subject_id TEXT,
  timetable_entry_id TEXT,
  checkpoint_label TEXT NOT NULL,
  schedule_days JSONB NOT NULL DEFAULT '[]'::jsonb,
  start_time TEXT,
  end_time TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  assigned_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT fk_camera_assign_camera_tenant
    FOREIGN KEY (institution_id, camera_id)
    REFERENCES cameras(institution_id, id)
    ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_cam_assign_inst_cam ON camera_assignments(institution_id, camera_id, is_active);
CREATE INDEX IF NOT EXISTS idx_cam_assign_inst_course ON camera_assignments(institution_id, course_id, subject_id);
CREATE INDEX IF NOT EXISTS idx_cam_assign_inst_faculty ON camera_assignments(institution_id, faculty_id, department_id);

CREATE TABLE IF NOT EXISTS automated_notifications (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  student_name TEXT,
  recipient_phone TEXT NOT NULL,
  recipient_email TEXT,
  channel TEXT,
  alert_type TEXT,
  delivery_provider TEXT,
  message TEXT NOT NULL,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT now(),
  status TEXT NOT NULL DEFAULT 'sent'
);
CREATE INDEX IF NOT EXISTS idx_notifications_inst ON automated_notifications(institution_id);

CREATE TABLE IF NOT EXISTS auth_logs (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  user_name TEXT NOT NULL,
  action TEXT NOT NULL,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT now(),
  ip TEXT NOT NULL,
  role TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_auth_logs_inst ON auth_logs(institution_id);

CREATE TABLE IF NOT EXISTS institute_settings (
  institution_id TEXT PRIMARY KEY REFERENCES institutions(id) ON DELETE CASCADE,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Tenant-scoped academic, financial & Google Workspace entity store tables
CREATE TABLE IF NOT EXISTS tenant_records (
  collection_name TEXT NOT NULL,
  id TEXT NOT NULL,
  institution_id TEXT NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  data JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (collection_name, id)
);
CREATE INDEX IF NOT EXISTS idx_tenant_records_lookup ON tenant_records(institution_id, collection_name);

-- Platform-wide security & governance store (Platform Admin only)
CREATE TABLE IF NOT EXISTS platform_admin_state (
  id TEXT PRIMARY KEY,
  data JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Teacher Knowledge Base & RAG Vector Store (pgvector 768-dim embeddings, strictly tenant-isolated)
CREATE TABLE IF NOT EXISTS knowledge_documents (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  file_type TEXT NOT NULL,
  material_category TEXT NOT NULL DEFAULT 'course_material',
  course_id TEXT NOT NULL DEFAULT 'GENERAL',
  subject_id TEXT,
  uploaded_by TEXT NOT NULL,
  uploaded_by_name TEXT NOT NULL,
  upload_date TIMESTAMPTZ NOT NULL DEFAULT now(),
  chunk_count INTEGER NOT NULL DEFAULT 0,
  text_preview TEXT NOT NULL DEFAULT '',
  full_text TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_kb_docs_inst_course ON knowledge_documents(institution_id, course_id);
CREATE INDEX IF NOT EXISTS idx_kb_docs_inst_cat ON knowledge_documents(institution_id, material_category);

CREATE TABLE IF NOT EXISTS knowledge_chunks (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL REFERENCES institutions(id) ON DELETE CASCADE,
  document_id TEXT NOT NULL REFERENCES knowledge_documents(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  course_id TEXT NOT NULL DEFAULT 'GENERAL',
  subject_id TEXT,
  material_category TEXT NOT NULL DEFAULT 'course_material',
  chunk_index INTEGER NOT NULL DEFAULT 0,
  text TEXT NOT NULL,
  embedding vector(768),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_kb_chunks_inst_course ON knowledge_chunks(institution_id, course_id);
CREATE INDEX IF NOT EXISTS idx_kb_chunks_doc ON knowledge_chunks(document_id);
CREATE INDEX IF NOT EXISTS idx_kb_chunks_embedding_hnsw ON knowledge_chunks USING hnsw (embedding vector_cosine_ops);

CREATE OR REPLACE FUNCTION match_knowledge_chunks(
  p_institution_id TEXT,
  p_query_embedding vector(768),
  p_course_id TEXT DEFAULT NULL,
  p_subject_id TEXT DEFAULT NULL,
  p_document_ids TEXT[] DEFAULT NULL,
  p_match_count INT DEFAULT 6
)
RETURNS TABLE (
  id TEXT,
  institution_id TEXT,
  document_id TEXT,
  file_name TEXT,
  course_id TEXT,
  subject_id TEXT,
  material_category TEXT,
  chunk_index INTEGER,
  text TEXT,
  similarity DOUBLE PRECISION
)
LANGUAGE sql
STABLE
AS $$
  SELECT
    kc.id,
    kc.institution_id,
    kc.document_id,
    kc.file_name,
    kc.course_id,
    kc.subject_id,
    kc.material_category,
    kc.chunk_index,
    kc.text,
    (1 - (kc.embedding <=> p_query_embedding))::DOUBLE PRECISION AS similarity
  FROM knowledge_chunks kc
  WHERE kc.institution_id = p_institution_id
    AND kc.embedding IS NOT NULL
    AND (p_document_ids IS NULL OR kc.document_id = ANY(p_document_ids))
    AND (p_course_id IS NULL OR kc.course_id = p_course_id)
    AND (p_subject_id IS NULL OR kc.subject_id = p_subject_id)
  ORDER BY kc.embedding <=> p_query_embedding ASC
  LIMIT GREATEST(COALESCE(p_match_count, 6), 1);
$$;

-- Enable Row Level Security on all tables (service_role bypasses RLS; public anon access is completely denied)
ALTER TABLE institutions ENABLE ROW LEVEL SECURITY;
ALTER TABLE institution_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales_inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE timetable_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance_hubs ENABLE ROW LEVEL SECURITY;
ALTER TABLE cameras ENABLE ROW LEVEL SECURITY;
ALTER TABLE camera_health_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE camera_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE automated_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE auth_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE institute_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenant_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform_admin_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE knowledge_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE knowledge_chunks ENABLE ROW LEVEL SECURITY;

NOTIFY pgrst, 'reload schema';
