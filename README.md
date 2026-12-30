# EDU-OS — AI-Powered Multi-Tenant Education Operating System

> Full-stack university & campus management platform uniting multi-tenant isolation, biometric Classroom Snap & gate attendance, IP camera fleet management, semester/examination/academic progression governance, Google Workspace integrations, and a RAG-grounded AI Education Suite.

---

## Table of Contents

1. [Project Overview (What Was Built & Why)](#1-project-overview-what-was-built--why)
2. [Architecture & Tech Stack](#2-architecture--tech-stack)
   - [System Architecture Diagram](#system-architecture-diagram)
   - [Core Runtime Flows (ASCII Diagrams)](#core-runtime-flows-ascii-diagrams)
   - [Technology Stack](#technology-stack)
   - [Folder & File Structure Map](#folder--file-structure-map)
3. [File-by-File & Function-by-Function Reference](#3-file-by-file--function-by-function-reference)
   - [Root Entry Points & Configuration](#root-entry-points--configuration)
   - [Backend & Client Services (`services/`)](#backend--client-services-services)
   - [Constants & Utilities (`constants/`, `utils/`)](#constants--utilities-constants-utils)
   - [Core UI Components (`components/`)](#core-ui-components-components)
   - [Role Layouts (`components/layouts/`)](#role-layouts-componentslayouts)
   - [Public & Role Portals (`components/portals/`)](#public--role-portals-componentsportals)
   - [Workspace Modules (`components/workspace/`)](#workspace-modules-componentsworkspace)
4. [Complete API Endpoints Reference](#4-complete-api-endpoints-reference)
5. [Security, Stability & Performance Notes](#5-security-stability--performance-notes)
6. [Desktop Attendance Hub Integration Contract](#6-desktop-attendance-hub-integration-contract)
7. [Setup, Environment Variables, Supabase SQL & Cloudflare Tunnel Operations](#7-setup-environment-variables-supabase-sql--cloudflare-tunnel-operations)

---

## 1. Project Overview (What Was Built & Why)

### What Is EDU-OS?
**EDU-OS** is a multi-tenant education operating system built to run entire universities, colleges, and multi-campus institutions from one unified web platform paired with edge biometric Attendance Hubs.

### The Core Problem It Solves
Institutions typically fragment their operations across disconnected tools for:
- Manual paper/spreadsheet roll calls and unverified gate entry/exit tracking
- Uncoordinated CCTV/kiosk cameras across gates, classrooms, and faculty rooms
- Semester enrollment, exam mark approvals, supplementary exams, and GPA/CGPA progression audits
- Parent absence/safety alerting across WhatsApp, Email, SMS, and in-app channels
- Unstructured lecture PDFs and past papers with no syllabus-grounded study tools

EDU-OS consolidates all of those workflows under strict **per-institution (`institutionId`) tenant isolation** so multiple universities can run independently on shared infrastructure without ever seeing each other's users, attendance, cameras, documents, or academic records.

### Who Uses It (Portals)
| Role / Portal | Purpose |
| :--- | :--- |
| **University Admin** | Institution governance, campus/faculty/department structure, user registration, timetable, camera & Attendance Hub fleet management, academic years/semesters/grading policies, exam approval & publishing, progression decisions, notifications, and settings. |
| **Teacher** | Classroom Snap biometric group attendance, QR/selfie verification, course & subject knowledge base uploads (PDF/DOCX/TXT/MD), mark entry for assigned offerings, live sessions, tasks/assignments, and Google Workspace classroom/sheets tools. |
| **Staff** | Gate entry/exit checkpoint scanning, campus log monitoring, academic read-only views (supplementary/progression/reports), leave/operations support, and daily alerts. |
| **Student** | Liveness-verified attendance, personal QR pass, timetable, **My Semester / Results / GPA & CGPA / Failed & Supplementary** workspace, AI Study Assistant, Exam Prep Agent, Past Paper Analyzer, Quiz Generator, Vault, and University Chat. |
| **Parent** | Read-only child monitoring: attendance trends, gate entry/exit timestamps, last-seen location, academic progress & semester results, notifications, and fee/leave visibility. |
| **Platform Super Admin** | Hidden governance portal for onboarding approvals, tenant suspension, subscription tiers, global biometric/security settings, Attendance Hub token provisioning/revocation, and cross-tenant camera fleet monitoring. |

### Key Capabilities
- **Multi-Campus Tenant Isolation**: Every user, record, camera, document, and academic entity is scoped by `institutionId` (and optionally `campusId`, `facultyId`, `departmentId`).
- **Biometric Classroom Snap & Gate Logs**: Server-proxied Face++ recognition with a local `@vladmandic/face-api` fallback, liveness checks, multi-face group scanning, QR passes, and gate entry/exit logging.
- **Desktop Attendance Hub & Camera Fleet**: Scoped Bearer-token edge hubs register cameras, push health heartbeats, pull minimal biometric rosters, and upload single/batch scans with active assignment resolution and holiday pausing.
- **Academic Management & Progression**: Academic years, institution-specific grading policies, semesters, course/subject offerings, enrollments (regular/repeat/supplementary), midterm/final/practical/supplementary exams, teacher-scoped mark entry, admin approval/publish workflows, GPA/CGPA computation, and policy-gated promotion decisions.
- **Automated Multi-Channel Alerts**: In-app, Email, SMS, and WhatsApp Business Cloud API notifications for gate entry, gate exit, and daily/class absences with deduplication and loop guards.
- **RAG-Grounded AI Education Suite**: Document ingestion (`unpdf` / `mammoth` / UTF-8), chunking, `768`-dim embeddings stored in Supabase `pgvector` (HNSW index), cosine RPC search (`match_knowledge_chunks`), and Gemini-backed Study Assistant, Exam Prep Packs, Past Paper Analyzer, and Quiz Generator/Grader.
- **Google Workspace Integration**: Client-side OAuth (`googleWorkspaceAuth.ts`) for Classroom, Calendar, Sheets, Chat, Tasks, and Meet hubs without storing client secrets on the server.
- **Public Landing & Experience Layer**: Cinematic initial-load preloader (`CinematicPreloader.tsx`), scroll-synced WebGL/Canvas hero motion (`HeroMotionCanvas.tsx`), 3D campus partner globe (`CampusGlobeCanvas.tsx`), and onboarding/sales inquiry flows.

---

## 2. Architecture & Tech Stack

### System Architecture Diagram

```text
+-----------------------------------------------------------------------------+
|                         CLIENT (Browser / React 19 SPA)                     |
|  index.tsx -> CinematicPreloader + BrowserRouter -> App.tsx                 |
|  +---------------+  +----------------+  +----------------+  +------------+  |
|  | Public Hero & |  | 5 Tenant       |  | Platform Admin |  | Google     |  |
|  | Gateways      |  | Role Portals   |  | Hidden Portal  |  | Workspace  |  |
|  | (Canvas/Globe)|  | + Workspaces   |  |                |  | Client     |  |
|  +-------+-------+  +-------+--------+  +--------+-------+  +-----+------+  |
|          |                  |                    |                |         |
|          +--------- apiClient.ts (Bearer + Cookie + X-Requested-With)       |
+----------------------------------|------------------------------------------+
                                   | HTTPS (Cloudflare Tunnel / Reverse Proxy)
                                   v
+-----------------------------------------------------------------------------+
|              EXPRESS 5 SERVER  (server.ts  |  0.0.0.0:3000)                 |
|  trust proxy=1 | X-Request-Id diagnostics | keepAliveTimeout=65s            |
|  express.json(50mb) | All /api/* registered BEFORE Vite/dist SPA fallback   |
|  +------------------+  +-------------------+  +--------------------------+  |
|  | Tenant Auth &    |  | Platform Admin    |  | Attendance Hub & Camera  |  |
|  | Data Routes      |  | Auth & Fleet      |  | Routes                   |  |
|  | (scrypt + HMAC)  |  | (PIN + TOTP)      |  | (Bearer eduos_hub_...)   |  |
|  +--------+---------+  +---------+---------+  +------------+-------------+  |
|  +--------+---------+  +---------+---------+  +------------+-------------+  |
|  | Academic Mgmt    |  | Face++ Proxy      |  | RAG KB + Gemini AI +     |  |
|  | Routes           |  | (or Local Fallback|  | Notification Dispatch    |  |
|  | (23 endpoints)   |  |  in browser)      |  | + Cached /api/health     |  |
|  +--------+---------+  +---------+---------+  +------------+-------------+  |
+-----------|----------------------|-------------------------|----------------+
            |                      |                         |
            v                      v                         v
+-------------------------+  +-------------+  +-------------------------------+
| PERSISTENCE LAYER       |  | EXTERNAL    |  | DESKTOP EDGE HARDWARE         |
| Supabase PostgreSQL     |  | APIS        |  | EduOS Attendance Hub          |
| + pgvector (HNSW 768d)  |  | - Gemini AI |  | - Gate Entry / Exit Kiosks    |
| + tenant_records JSONB  |  | - Face++    |  | - Classroom Camera Hubs       |
| + Graceful local JSON   |  | - Meta WA   |  | - IP Camera Heartbeats        |
|   fallback under data/  |  |   Cloud API |  |   (Bearer eduos_hub_...)      |
+-------------------------+  +-------------+  +-------------------------------+
```

### Core Runtime Flows (ASCII Diagrams)

#### 1. Tenant Authentication & Session Persistence Flow
```text
PortalGateway                  POST /api/auth/login              eduosRepository
     |                                  |                               |
     |--- { institutionId, email/id, -->|                               |
     |      password, role }            |--- findUsersInInst(instId) -->|
     |                                  |<-- indexed user bucket -------|
     |                                  |                               |
     |                                  |-- verifyPasswordAsync()       |
     |                                  |   (Node async crypto.scrypt)  |
     |                                  |-- sign HMAC-SHA256 token      |
     |                                  |   (TENANT_SESSION_SECRET or   |
     |                                  |    data/.tenant_session.key)  |
     |                                  |-- appendAuthLog + updateIp -->|
     |<-- Set-Cookie: eduos_tenant_ ----|                               |
     |    session (HttpOnly, SameSite=  |                               |
     |    None, 12h TTL) + { token,     |                               |
     |    user, institution }           |                               |
     |                                  |                               |
  apiClient stores token in memory      |                               |
  On 401 from any /api/tenant/* call -> App.tsx onTenantUnauthorizedRef |
  clears stale session & halts loops    |                               |
```

#### 2. RAG Knowledge Base Ingestion & AI Retrieval Flow
```text
TeacherKnowledgeBase         POST /api/kb/upload             knowledgeBaseRepository
     |                                |                                 |
     |--- { fileName, base64,         |--- resolveKbCaller()            |
     |      courseId, subjectId,      |--- extractDocumentText()        |
     |      materialCategory } ------>|    (unpdf / mammoth / utf-8)    |
     |                                |--- chunkText()                  |
     |                                |--- generateEmbeddingsBatch()    |
     |                                |    (768-dim Gemini embeddings)  |
     |                                |--- insertDocumentWithChunks() ->|
     |                                |    Supabase knowledge_documents |
     |                                |    + knowledge_chunks (pgvector)|
     |<-- { ok, document meta } ------|    (or local JSON fallback)     |

Student AI Suite             POST /api/ai/study-assistant (etc.)
     |                                |
     |--- { query, courseId, ... } -->|--- resolveKbCaller()
     |                                |--- retrieveRelevantChunks() --->|
     |                                |    RPC match_knowledge_chunks   |
     |                                |    (scoped by p_institution_id) |
     |                                |    or keywordOverlapScore()     |
     |                                |--- Gemini generation w/ sources |
     |<-- answer + grounded sources --|                                 |
```

#### 3. Desktop Attendance Hub Sync & Scan Flow
```text
EduOS Desktop Hub             server.ts / attendanceHubServer.ts
     |                                  |
     |  POST /api/attendance-hub/       |
     |  register (Bearer eduos_hub_...) |--> verifyAttendanceHubBearerTokenAsync()
     |  { deviceSerial, hubName,        |--> upsertAttendanceHub()
     |    cameras[] }                   |--> validate/upsert cameras (scope-checked)
     |<-- { ok, hub, cameras, inst } ---|
     |                                  |
     |  POST /api/attendance-hub/sync   |
     |  { deviceSerial? }               |--> resolve dept/faculty names from inst
     |<-- { students (minimal fields,   |    (no passwords or parent PII!)
     |      dept, faculty, status),     |--> list hub cameras + effective status
     |      subjects, timetable,        |--> list active camera assignments
     |      activeHoliday, cameras } ---|
     |                                  |
     |  POST /api/attendance-hub/       |
     |  cameras/heartbeat               |--> touchCameraHeartbeat() + health logs
     |                                  |    (logs on status change, >=60s, or err)
     |  POST /api/attendance-hub/scan   |
     |  { scans[] or single scan }      |--> check scope + cameraType + holiday
     |                                  |--> resolve active camera assignment
     |                                  |--> appendAttendanceRecords()
     |<-- { recordedCount, rejected } --|--> gate/exit -> appendNotifications()
```

#### 4. Request Lifecycle & SPA Fallback Order
```text
Incoming HTTP Request
        |
        v
[1] Request Diagnostics Middleware (/api/* only)
    - Assigns 12-hex X-Request-Id header
    - Logs [REQ] JSON on errors, aborts, or duration >= 1000ms
        |
        v
[2] express.json({ limit: '50mb' })
        |
        v
[3] All 93 /api/* Route Modules
    - Platform Admin, Tenant Auth/Data, Attendance Hub,
      Camera Fleet, Academic Management, Face++, Health,
      Gemini, Knowledge Base, AI Suite, Notifications
        |
        v
[4] Centralized Express JSON Error Middleware
    - Converts malformed JSON -> 400, payload limit -> 413, other -> 500 JSON
        |
        v
[5] SPA Fallback (ONLY reached if no /api/* route matched)
    - Dev:  vite.middlewares (appType: 'spa')
    - Prod: express.static('dist') -> index.html
```

### Technology Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React `^19.2.3`, TypeScript `~5.8.2`, React Router DOM `^7.18.7`, Vite `^6.2.0`, `lucide-react` |
| **Backend** | Node.js, Express `^5.3.0`, `tsx` runtime, `dotenv` |
| **Database** | Supabase PostgreSQL (`@supabase/supabase-js` `^2.120.0`) with `pgvector` (HNSW `vector_cosine_ops`, `768` dimensions) + JSON fallbacks under `data/` |
| **Authentication** | HMAC-SHA256 signed cookies (`SameSite=None`, `HttpOnly`, 12h TTL) + Bearer tokens; async `crypto.scrypt` password hashing; Platform Admin PIN + encrypted TOTP; Hub Bearer tokens (`eduos_hub_...`) |
| **AI & Document Parsing** | `@google/genai` `^3.9.0` (server-side Gemini chat, liveness, STT, TTS, embeddings, study/exam/quiz), `unpdf`, `mammoth` |
| **Biometrics & QR** | Face++ server-side proxy + browser `@vladmandic/face-api` `^1.7.15` fallback + `qrcode` `^1.5.4` |
| **Workspace** | Client-side Google Workspace OAuth (Classroom, Calendar, Sheets, Chat, Tasks, Meet) |

### Folder & File Structure Map

```text
.
├── server.ts                                 # Express 5 entry, diagnostics, health, Gemini, RAG KB, notifications
├── App.tsx                                   # Root app state, tenant syncing, notification guards, routing
├── index.tsx                                 # React mount (CinematicPreloader + BrowserRouter + App)
├── index.html                                # HTML entry point & Tailwind/font config
├── types.ts                                  # Shared domain TypeScript interfaces & unions
├── vite.config.ts                            # Vite dev server & @ path alias config
├── tsconfig.json                             # TypeScript compiler config
├── package.json                              # Dependencies & npm scripts
├── metadata.json                             # App metadata & browser permissions
├── .env.example                              # Template of server-side environment variables
├── vercel.json                               # SPA rewrite excluding /api/* and /assets/*
├── netlify.toml                              # (if present) Netlify deploy config
├── firebase-applet-config.json               # Firebase applet config (present in root)
├── supabase_schema.sql                       # Core multi-tenant, camera, KB pgvector SQL schema + RPC
├── supabase_migration_academic_management.sql# Academic years, semesters, exams, marks & progression SQL
│
├── constants/
│   ├── institutions.ts                       # Default seed institutions, courses, subjects, timetables, demo users
│   └── enterpriseDemoUniversity.ts           # Full Veritas National University demo bundle (hubs, cameras, KB)
│
├── utils/
│   └── attendanceIntelligence.ts             # Holiday checks, last-seen computation, daily & trend analysis
│
├── services/                                 # 17 backend & frontend service modules
│   ├── academicRepository.ts                 # Academic CRUD + GPA/CGPA progression (Postgres/tenant_records/JSON)
│   ├── academicRoutesServer.ts               # 23 REST endpoints for academic lifecycle & progression
│   ├── apiClient.ts                          # In-memory Bearer token + cookie fetch wrapper
│   ├── attendanceHubServer.ts                # 4 REST endpoints for Desktop Attendance Hub edge devices
│   ├── cameraRepository.ts                   # Camera devices, heartbeats, assignments & fleet summary
│   ├── cameraRoutesServer.ts                 # 13 REST endpoints for tenant camera admin & platform summary
│   ├── eduosRepository.ts                    # Core multi-tenant store, scrypt hashing, diff-based Supabase queues
│   ├── facePlusServer.ts                     # 5 Face++ proxy endpoints (tenant or hub auth)
│   ├── facePlusService.ts                    # Browser Face++ client + cached fetchHealthDiagnostics()
│   ├── geminiService.ts                      # Browser client for Gemini, RAG KB & AI study endpoints
│   ├── googleWorkspaceApis.ts                # Client-side Sheets/Calendar/Chat/Tasks/Classroom/Meet API calls
│   ├── googleWorkspaceAuth.ts                # Client-side Google Workspace OAuth state & token manager
│   ├── knowledgeBaseRepository.ts            # KB document & pgvector chunk storage/search + JSON fallback
│   ├── localFaceService.ts                   # In-browser @vladmandic/face-api recognition fallback
│   ├── notificationService.ts                # Multi-channel templates & dispatch helper
│   ├── platformAdminAuthServer.ts            # 23 routes for Platform Admin PIN/TOTP auth, governance & hub tokens
│   └── tenantAuthServer.ts                   # 11 routes for public bootstrap, tenant auth & tenant data persistence
│
└── components/
    ├── (17 core components)                  # AI suite, attendance scanners, auth forms, branding, chat, vault
    ├── layouts/ (6 files)                    # Admin, Teacher, Staff, Student, Parent, PlatformAdmin layouts
    ├── portals/ (10 files)                   # HomePage, HeroMotionCanvas, Globe, Gateways, Onboarding, Portals
    └── workspace/ (16 files)                 # Academics, Cameras, Calendar, Chat, Tasks & Google Workspace hubs
```

*(Note: `data/` is a runtime directory ignored by git for local JSON fallbacks and the persistent `data/.tenant_session.key` file.)*

---

## 3. File-by-File & Function-by-Function Reference

### Root Entry Points & Configuration

#### `server.ts` (1,609 lines)
Express 5 HTTP server entry point binding `0.0.0.0:3000`. Initializes all repositories, mounts all route modules above the Vite/static SPA fallback, handles safe request diagnostics, cached health checks, Gemini routes, RAG Knowledge Base routes, AI Education Suite routes, and notification dispatch.
- `classifyHttpError(status, reqPath)` — Maps HTTP status codes to safe diagnostic categories (`auth_required`, `forbidden`, `not_found`, `rate_limited`, `payload_too_large`, `malformed_json`, `server_error`, etc.) without leaking bodies or PII.
- `isKbSameOriginMutation(req)` — CSRF guard verifying same-origin headers for cookie-authenticated mutating requests on KB/AI routes.
- `resolveKbCaller(req)` — Authenticates KB/AI callers as either an active tenant session (blocking suspended tenants) or a Platform Admin session; returns `401`/`403` on failure.
- `parseGeminiError(error)` / `sendGeminiError(res, error, fallback)` — Normalizes Gemini SDK errors (quota, invalid key, model errors) into safe JSON HTTP responses.
- `getAI()` / `getTtsAI()` — Lazy-initialized server-side `@google/genai` client factories using `GEMINI_API_KEY`.
- `chunkText(text, ...)` — Splits extracted document text into overlapping chunks for embedding and vector retrieval.
- `generateEmbeddingsBatch(texts)` — Batches calls to Gemini embeddings to produce `768`-dim vectors matching `knowledge_chunks`.
- `extractDocumentText(fileName, base64, ...)` — Extracts plain text from PDF (`unpdf`), DOCX (`mammoth`), and UTF-8 text/markdown uploads.
- `retrieveRelevantChunks(params)` — Performs tenant- and course/subject-scoped vector search via `knowledgeBaseRepository.searchRelevantChunks`.
- `startServer()` — Sets `trust proxy = 1`, registers `X-Request-Id` middleware, `50mb` JSON parser, initializes `eduosRepository`, `cameraRepository`, `knowledgeBaseRepository`, `academicRepository`, seeds Veritas demo data if empty, registers all 6 route modules, mounts `/api/health` (30 s cache + single-flight) and server routes, centralized JSON error middleware, Vite/dist fallback, and configures `keepAliveTimeout = 65_000`, `headersTimeout = 66_000`, `requestTimeout = 120_000`.
- Also registers process-level `unhandledRejection` / `uncaughtException` guards.

#### `App.tsx` (2,609 lines)
Top-level React application controller managing routing, session hydration, tenant state caching, automated notification checks, and action handlers passed to layouts/portals.
- Helper functions: `normalizePath`, `mergeSeedById`, `belongsToInst`, `scopeByInst`, `mergeScoped`.
- Persistence helpers (each invokes `onTenantUnauthorizedRef` on `401` to clear stale sessions and stop retries): `persistCollection`, `persistSettings`, `persistInstitutionPatch`, `persistAttendanceAppend`, `persistNotificationsAppend`.
- State loaders & cleanup: `clearTenantState`, `loadPublicBootstrap`, `loadTenantState`, `loadPlatformOverview`.
- Action handlers: `handleDispatchAlertForInst` (returns `false` on `401` so `checkAbsences` aborts immediately), `handleAuthenticateUser`, `handleSubmitInstitutionRequest`, `handleApproveInstitutionRequest`, `handleRejectInstitutionRequest`, `handleToggleInstitutionStatus`, `handleUpdateInstitutionSubscription`, `handlePlatformAdminLogout`, `handleSubmitInquiry`, `handleUpdateInquiryStatus`, `handlePortalLogout`, `handleRegistration`, `handleGroupAttendance`, `handleCaptureAttendance`, `handleStaffCheckpoint`, `handleAttendanceSuccess`.
- Automated checks (`checkAbsences` / `runAutomatedChecks`) protected by refs, persistent dedupe sets, in-flight guards, immediate date marking, and deterministic IDs to prevent infinite notification loops.

#### `index.tsx` (22 lines)
Mounts React 19 `createRoot` on `#root` with `<CinematicPreloader />` outside `<BrowserRouter>` so the preloader only runs on initial app load, wrapping `<App />`.

#### `types.ts` (1,188+ lines)
Central TypeScript domain contract shared between backend and frontend:
- Core identity & tenancy: `Role`, `UserStatus`, `InstitutionType`, `InstitutionStatus`, `Campus`, `Faculty`, `Department`, `SubscriptionPlanTier`, `SubscriptionStatus`, `InstitutionSubscription`, `Institution`, `InstitutionRequest`, `SalesInquiry`, `PlatformAuditEntry`.
- Hubs & Cameras: `AttendanceHubTokenScope`, `AttendanceHubTokenRecord`, `AttendanceHubDevice`, `CameraType`, `CameraStatus`, `CameraHealthSource`, `CameraDevice`, `CameraHealthLog`, `CameraAssignment`.
- Platform Admin & Auth: `PlatformAuthAuditEntry`, `PlatformFailedAttempt`, `PlatformRecoveryCodeInfo`, `PlatformGlobalSettings`, `AuthLog`, `User`, `LeaveRequest`.
- Academics & Operations: `Course`, `Subject`, `TimetableEntry`, `VerificationMethod`, `CheckpointType`, `AttendanceRecord`, `Assignment`, `OnlineSessionKind`, `LiveClass`, `Lecture`, `Submission`, `Certificate`, `Payroll`, `FeeRecord`, `AcademicEventType`, `InstituteEvent`, `SystemMessage`.
- Notifications & Settings: `NotificationChannel`, `AttendanceAlertType`, `NotificationChannelToggles`, `WhatsAppBusinessConfig`, `AutomatedNotification`, `SheetsSyncFrequency`, `SheetsReportTemplate`, `WorkspaceSyncLog`, `GoogleWorkspaceTenantConfig`, `InstituteSettings`.
- RAG & AI Education: `MaterialCategory`, `KnowledgeDocument`, `StudyMode`, `StudySource`, `StudyAssistantMessage`, `ExamType`, `ExamPrepPack`, `PriorityTopic`, `PastPaperAnalysis`, `QuizQuestionType`, `QuizDifficulty`, `QuizQuestion`, `GeneratedQuiz`, `QuizGradeResult`, `QuizGradeReport`, `QuizHistoryRecord`.
- Chat, Tasks & Classroom: `UniversityChatChannelType`, `UniversityChatAttachment`, `UniversityChatChannel`, `UniversityChatMessage`, `AcademicTaskCategory`, `AcademicTask`, `ClassroomAnnouncement`, `ClassroomMaterialItem`, `ClassroomGradeEntry`.
- Academic Progression Module: `AcademicYearStatus`, `SemesterTermType`, `SemesterStatus`, `EnrollmentType`, `EnrollmentStatus`, `AcademicExamType`, `ExaminationStatus`, `MarkStatus`, `SupplementaryStatus`, `PromotionEligibility`, `ProgressionDecisionType`, `GradingScaleBand`, `GradingPolicy`, `AcademicYear`, `Semester`, `SemesterCourseOffering`, `SemesterEnrollment`, `Examination`, `ExamMark`, `SupplementaryRegistration`, `ProgressionDecision`, `SubjectResultBreakdown`, `StudentSemesterSummary`, `StudentProgressionSummary`.

#### Config & Schema Files
- `vite.config.ts` — Configures Vite on port `3000`, `host: '0.0.0.0'`, `allowedHosts: true` (required for tunnel hostnames), React plugin, and `@` root alias.
- `package.json` — Defines scripts (`dev`, `build`, `start`, `preview`, `lint`) and runtime/dev dependencies.
- `metadata.json` — App name, description, permissions (`camera`, `microphone`, `geolocation`), and `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API`.
- `.env.example` — Template listing server-side env var names (no secret values).
- `vercel.json` — Rewrites all non-`/api/` and non-`/assets/` paths to `/index.html`.
- `supabase_schema.sql` — Creates `vector` extension, core multi-tenant tables, camera/hub tables, `knowledge_documents`/`knowledge_chunks` (with HNSW index), and `match_knowledge_chunks` RPC.
- `supabase_migration_academic_management.sql` — Creates the 9 normalized academic management tables and indexes.

---

### Backend & Client Services (`services/`)

#### `services/eduosRepository.ts`
Primary multi-tenant repository managing institutions, requests, inquiries, users, courses, subjects, timetables, attendance, notifications, settings, attendance hubs, auth logs, platform audit logs, and platform admin state.
- **Helpers & Crypto**: `DEFAULT_INSTITUTE_SETTINGS`, `hashPassword`, `hashPasswordAsync` (async `crypto.scrypt` so event loop never blocks), `verifyPassword`, `verifyPasswordAsync`, `sanitizeUser`, `sanitizeInstitutionRequest`.
- **Indexing & Sync Queue**: `rebuildUsersIndex`, `invalidateUsersIndex`, `enqueueSync` (serialized diff-based Supabase sync queue), `diffDeleteRemovedIds`, `upsertInBatches`, `fetchAllRows`, `scheduleAsyncLocalFlush`, `drainAsyncLocalFlush`, `flushLocal`, `persistChanges`, `userRecordChanged`.
- **Supabase Lifecycle**: `isSupabaseConfigured`, `isSupabaseActive`, `getSupabaseClient`, `getSupabaseProjectHost`, `getPlatformStateLastError`, `init`, `tryLoadFromSupabase`, `trySeedSupabase`, `ensureEnterpriseDemoHubsSeeded`, `ensureEnterpriseDemoUniversitySeeded`.
- **Collection Syncers**: `syncInstitutionsToSupabase`, `syncRequestsToSupabase`, `syncInquiriesToSupabase`, `syncUsersToSupabase`, `syncCoursesToSupabase`, `syncSubjectsToSupabase`, `syncTimetableToSupabase`, `syncAttendanceToSupabase`, `syncNotificationsToSupabase`, `syncSettingsToSupabase`, `syncTenantRecordsToSupabase`.
- **Public & Tenant Queries/Writes**: `getPublicInstitutions`, `getInstitutionById`, `getSettingsForInst`, `findUsersInInst`, `findUserById`, `updateUserLastIp` (targeted single-row update), `appendAuthLog`, `submitInstitutionRequest`, `submitSalesInquiry`, `getTenantState` (caps `authLogs` to `200`, `notifications` to `500`), `saveTenantCollectionAsync`, `saveTenantCollection`, `saveTenantSettings`, `updateTenantInstitution`, `appendAttendanceRecords`, `appendNotifications` (server-side dedupe), `getAttendanceHubs`, `upsertAttendanceHub`, `getAttendanceByInst`, `getCoursesByInst`, `getSubjectsByInst`, `getTimetableByInst`, `getEventsByInst`.
- **Platform Admin & State Checks**: `appendPlatformAudit`, `getPlatformOverview`, `approveInstitutionRequest`, `rejectInstitutionRequest`, `toggleInstitutionStatus`, `updateInstitutionSubscription`, `updateInquiryStatus`, `savePlatformAdminState`, `backupPlatformAdminState`, `replacePlatformTotpKeyOnReset`, `backupLocalPlatformFiles`, `readLocalPlatformTotpKey`, `loadPlatformTotpKey`, `savePlatformTotpKey`, `checkPlatformAdminStateTable`, `verifyPlatformAdminStateRoundTrip`.
- Exports singleton `eduosRepository`.

#### `services/tenantAuthServer.ts`
Handles public bootstrap/onboarding, tenant authentication, HMAC-SHA256 session cookies + Bearer tokens, and tenant-scoped data mutations.
- Session key resolution: reads `TENANT_SESSION_SECRET` (or `PLATFORM_ADMIN_SESSION_SECRET`) and falls back to persisting a generated key at `data/.tenant_session.key` (`0600`) so sessions survive server restarts.
- `extractTenantSession(req)` (+ `.cleanRevoked`) — Validates Bearer token or `eduos_tenant_session` cookie (12h TTL), checks revocation list.
- `requireTenantAuth(allowedRoles?)` — Express middleware enforcing valid tenant session, active institution status, and optional role restriction.
- `registerTenantAuthAndDataRoutes(app)` — Registers all 11 public, auth, and `/api/tenant/*` routes; includes async login/save/profile handling and duplicate pending institution-request deduplication.

#### `services/platformAdminAuthServer.ts`
Hidden Platform Super Admin authentication (PIN + encrypted TOTP + recovery codes), global security settings, tenant governance, and Attendance Hub Bearer token issuance/revocation.
- Exports: `DEFAULT_PLATFORM_GLOBAL_SETTINGS`, `TotpDecryptionError`, `getPlatformTotpKeyDiagnostics()`, `extractPlatformAdminSession(req)` (+ `.cleanRevokedSessions`), `getPlatformGlobalSettings()`, `verifyAttendanceHubBearerToken(raw)`, `verifyAttendanceHubBearerTokenAsync(raw)`, `registerPlatformAdminRoutes(app, dataDir)`.
- Registers all 23 `/api/platform-admin/*` and `/api/platform/*` governance routes.

#### `services/attendanceHubServer.ts`
Desktop Attendance Hub integration server module.
- `registerAttendanceHubRoutes(app)` — Registers the 4 `requireAttendanceHubAuth` routes (`register`, `sync`, `cameras/heartbeat`, `scan`). Enforces scope matching (`gate_entry`, `gate_exit`, `classroom_kiosk`, `all_checkpoints`), camera type validation, tenant isolation, holiday checks, and minimal student roster payloads with resolved `department`, `faculty`, and `status`.

#### `services/cameraRepository.ts`
Manages camera devices, health telemetry logs, and time/course/faculty-scoped camera assignments across Supabase Postgres and local JSON fallback.
- Helpers: `VALID_CAMERA_TYPES`, `VALID_CAMERA_STATUSES`, `isValidCameraIpOrHost`, `isCameraTypeAllowedForHubScope`, `isScanTypeAllowedForCameraType`, `computeEffectiveCameraStatus`.
- Methods: `isPostgresActive`, `hasAttendanceCameraIdColumn`, `getClient`, `init`, `probeAndMigrateIfReady`, `loadLocalStore`, `saveLocalStore`, `autoMigrateFromLocalJson`, `listCameras`, `getCameraById`, `findCameraInHub`, `upsertCamera`, `touchCameraHeartbeat`, `deleteCamera`, `appendHealthLog`, `listHealthLogs`, `seedDemoCamerasIfEmpty`, `listAssignments`, `getAssignmentById`, `upsertAssignment`, `deleteAssignment`, `resolveActiveAssignmentForCamera`, `getPlatformFleetSummary`, `newId`.
- Exports singleton `cameraRepository`.

#### `services/cameraRoutesServer.ts`
- `registerCameraRoutes(app)` — Registers 12 tenant-admin-only `/api/tenant/cameras*`, `/api/tenant/camera-*`, and `/api/tenant/attendance-hubs` routes plus 1 Platform Admin fleet summary route (`GET /api/platform/cameras/summary`).

#### `services/academicRepository.ts`
Academic lifecycle repository supporting 3 storage modes (`postgres` normalized tables, `tenant_records` JSONB in Supabase, or local `data/academic_store.json`) with automatic probing and transparent fallback.
- Helpers: `DEFAULT_GRADING_BANDS`, `buildDefaultGradingPolicy`, `resolveGradeBand`, `round2`.
- Methods: `getStorageMode`, `isPostgresActive`, `isNormalizedTablesActive`, `newId`, `init`, `probeNormalizedTables`, `loadFromLocalJson`, `persistLocalJson`, `fetchAllRows`, `loadFromNormalizedTables`, `loadFromTenantRecords`, `persistTenantRecord`, `persistTenantRecordsBatch`, `deleteTenantRecord`, `listYears`, `listPolicies`, `getActivePolicy`, `listSemesters`, `getSemesterById`, `listOfferings`, `getOfferingById`, `listEnrollments`, `listExaminations`, `getExaminationById`, `listMarks`, `listSupplementary`, `getSupplementaryById`, `listDecisions`, `upsertYear`, `upsertPolicy`, `upsertSemester`, `upsertOffering`, `deleteOffering`, `upsertEnrollmentsBatch`, `deleteEnrollment`, `upsertExamination`, `deleteExamination`, `upsertMarksBatch`, `upsertSupplementary`, `upsertDecision`, `computeStudentProgression`, `seedDemoVeritasAcademicsIfEmpty`.
- Exports singleton `academicRepository`.

#### `services/academicRoutesServer.ts`
- `registerAcademicRoutes(app)` — Registers 23 role-guarded `/api/tenant/academics/*` routes covering bootstrap, years, grading policies, semesters, offerings, enrollments, examinations, teacher-scoped marks entry, admin approval/publish review, supplementary exams, policy-checked progression decisions, student/parent academic records, and summary reports.

#### `services/knowledgeBaseRepository.ts`
Manages uploaded course documents and `768`-dim vector chunks (`pgvector` in Supabase or local JSON fallback with lexical scoring).
- Exports: `KB_EMBEDDING_DIMENSIONS` (`768`), `keywordOverlapScore`.
- Methods: `isPostgresActive`, `init`, `getClient`, `probeAndMigrateIfReady`, `loadLocalStore`, `saveLocalStore`, `autoMigrateFromLocalJson`, `listDocuments`, `getDocumentsByIds`, `insertDocumentWithChunks`, `seedDemoDocumentsIfEmpty`, `deleteDocument`, `searchRelevantChunks`.
- Exports singleton `knowledgeBaseRepository`.

#### `services/facePlusServer.ts`
- `registerFacePlusRoutes(app)` — Registers 5 server-side Face++ proxy endpoints protected by `requireTenantOrHubAuth` (accepts either a valid tenant session or a valid `eduos_hub_...` Bearer token) so API secrets never reach the browser.

#### `services/apiClient.ts` (42 lines)
Frontend HTTP wrapper keeping auth tokens in memory and attaching `Authorization: Bearer`, `X-Requested-With: EduOS-Platform`, and `credentials: 'include'`.
- Exports: `setTenantAuthToken` (also syncs token to `facePlusService`), `setPlatformAdminAuthToken`, `getTenantAuthToken`, `buildTenantHeaders`, `apiFetch`.

#### `services/facePlusService.ts`
Frontend biometric API client plus shared 30 s cached `/api/health` consumer.
- Exports: `fetchHealthDiagnostics`, `setFaceAuthToken`, `isFacePlusConfigured`, `checkLivenessWithFacePlus`, `detectFaceAndGetToken`, `enrollInFaceSet`, `findStudentsInImage`, `compareFaces`.

#### `services/localFaceService.ts`
Client-side facial recognition fallback using `@vladmandic/face-api` when Face++ is unconfigured or offline.
- Exports: `loadModels`, `extractFaceDescriptor`, `identifyStudentsLocally`, `compareFaceDescriptors`.

#### `services/geminiService.ts`
Browser API client for server-side Gemini & RAG endpoints.
- Exports: `checkLiveness`, `chatWithAIInstructor`, `getProResponse`, `transcribeAudio`, `speakText`, `fetchKnowledgeDocuments`, `uploadKnowledgeDocument`, `deleteKnowledgeDocument`, `StudyAssistantAcademicContext`, `queryStudyAssistant`, `generateExamPrepPack`, `analyzePastPapers`, `generateQuiz`, `gradeQuiz`.

#### `services/notificationService.ts`
Multi-channel alert template rendering, branded HTML email builder, and server dispatch helper.
- Exports: `DEFAULT_WHATSAPP_TEMPLATES`, `DEFAULT_EMAIL_TEMPLATES`, `buildBrandedEmailHtml`, `getEnabledChannels`, `renderAlertTemplate`, `dispatchMultiChannelAlert`.

#### `services/googleWorkspaceAuth.ts` & `services/googleWorkspaceApis.ts`
Client-side-only Google Workspace OAuth & REST wrappers (no server-side client secrets).
- `googleWorkspaceAuth.ts`: `WORKSPACE_SCOPES`, `initWorkspaceAuth`, `signInWorkspaceForInstitution`, `getWorkspaceAccessToken`, `getWorkspaceConnectionInfo`, `disconnectWorkspaceForInstitution`.
- `googleWorkspaceApis.ts`: Sheets (`createGoogleSpreadsheet`, `getGoogleSpreadsheetMetadata`, `readGoogleSheetRange`, `writeGoogleSheetValues`), Calendar (`listGoogleCalendarEvents`, `createGoogleCalendarEvent`, `deleteGoogleCalendarEvent`), Chat (`listGoogleChatSpaces`, `createGoogleChatSpace`, `listGoogleChatMessages`, `sendGoogleChatMessage`), Tasks (`listGoogleTaskLists`, `listGoogleTasks`, `createGoogleTask`, `completeGoogleTask`), Classroom (`listGoogleClassroomCourses`, `listGoogleClassroomCourseWork`, `createGoogleClassroomAnnouncement`, `listGoogleClassroomMaterials`, `listGoogleClassroomAnnouncements`), Meet (`createGoogleMeetSpace`).

---

### Constants & Utilities (`constants/`, `utils/`)

#### `constants/institutions.ts`
Seeds default multi-tenant fixtures for fresh environments: `DEFAULT_INSTITUTIONS`, `DEFAULT_INSTITUTION_REQUESTS`, `DEFAULT_SALES_INQUIRIES`, `DEFAULT_TENANT_COURSES`, `DEFAULT_TENANT_SUBJECTS`, `DEFAULT_TENANT_TIMETABLE`, `DEFAULT_DEMO_USERS`, `DEFAULT_DEMO_PARENTS`, `buildDemoAttendanceSeeds()`, `buildEduOSSeeds()`.

#### `constants/enterpriseDemoUniversity.ts`
Builds the complete **Veritas National University** (`DEMO_UNIV_ID = 'veritas-univ'`) demo bundle via `buildEnterpriseDemoUniversity()` including campuses, faculties, departments, attendance hubs, cameras, camera assignments, health logs, and seed KB documents.

#### `utils/attendanceIntelligence.ts`
Pure analytics helpers shared by server and client:
- `isHolidayEvent(ev)` / `getActiveHolidayForDate(events, date)` — Detects active institution holidays to pause attendance & hub scans.
- `computeStudentLastSeen(...)` — Resolves last-seen gate/classroom timestamp and location.
- `analyzeStudentDay(...)` — Computes daily intelligence status (`present`, `late`, `absent`, `left-early`, `holiday`, etc.).
- `buildAttendanceTrends(...)` — Aggregates time-bucketed trend metrics for dashboards and reports.

---

### Core UI Components (`components/`)

| File | Lines | Primary Exports & Role |
| :--- | ---: | :--- |
| `CinematicPreloader.tsx` | 114 | `CinematicPreloader` — Full-screen `#0b0b0f` initial-load wordmark preloader with gradient progress bar, cycling `STATUS_MESSAGES`, ~2–2.5 s duration, smooth fade-out and unmount (never re-runs on tab switches). |
| `EduOSLogo.tsx` | 131 | `EduOSLogo`, `EDUOS_LOGO_SRC` — Brand wordmark/icon renderer. |
| `EduOSReportHeader.tsx` | 59 | `EduOSReportHeader`, `EduOSReportFooter` — Printable institution report headers/footers. |
| `Header.tsx` | 57 | `Header` — Shared top bar for legacy/standalone views. |
| `ThreeDCard.tsx` | 38 | `ThreeDCard` — Interactive tilt card wrapper. |
| `AttendanceMarker.tsx` | 464 | `AttendanceMarker`, `AttendanceCapturePayload` — Liveness + geolocation + Face++/local webcam attendance capture with gate/campus coordinates. |
| `GroupAttendanceScanner.tsx` | 336 | `GroupAttendanceScanner`, `ScanMode` — Classroom Snap multi-face group scanner matching against enrolled student roster. |
| `RegistrationForm.tsx` | 566 | `RegistrationForm` — User registration form with facial enrollment capture. |
| `RolePortal.tsx` | 1,405 | `RolePortal` — Shared role portal shell/views. |
| `AdminPortal.tsx` | 1,996 | `AdminPortal`, `AdminNavTab` — Legacy/core admin dashboard view. |
| `GlobalChat.tsx` | 190 | `GlobalChat` — AI Instructor floating/embedded chat interface (`/api/gemini/chat`). |
| `AIStudyAssistant.tsx` | 414 | `AIStudyAssistant` — RAG-grounded study chat with `MODES` (`chat`, `explain`, `notes`, `summary`, `revision`, `practice`) and `STARTER_PROMPTS`. |
| `ExamPrepAgent.tsx` | 542 | `ExamPrepAgent` — Generates structured exam prep packs by `EXAM_TYPES` and `PrepSectionTab`. |
| `PastPaperAnalyzer.tsx` | 453 | `PastPaperAnalyzer` — Analyzes uploaded past papers via `/api/ai/past-paper-analyze` to extract priority topics. |
| `QuizGenerator.tsx` | 463 | `QuizGenerator` — Generates and grades MCQ/True-False/Short quizzes via `/api/ai/quiz-generate` and `/api/ai/quiz-grade`. |
| `TeacherKnowledgeBase.tsx` | 456 | `TeacherKnowledgeBase` — Upload/manage/delete course PDFs, DOCX, and notes in the tenant RAG KB. |
| `Vault.tsx` | 348 | `Vault` — Personal/student academic materials & certificates vault. |

---

### Role Layouts (`components/layouts/`)

| File | Lines | Primary Exports & Role |
| :--- | ---: | :--- |
| `AdminLayout.tsx` | 3,385 | `AdminLayout`, `AdminNavTab`, `ADMIN_NAV` — Full University Admin workspace integrating structure, users, attendance, cameras, academics, notifications, and settings. |
| `TeacherLayout.tsx` | 1,537 | `TeacherLayout`, `TeacherNavTab`, `TEACHER_NAV` — Teacher workspace with Classroom Snap, KB manager, `TeacherMarksWorkspace`, courses, live classes, and Google Workspace tools. |
| `StaffLayout.tsx` | 1,086 | `StaffLayout`, `StaffNavTab`, `STAFF_NAV` — Staff checkpoint scanning, gate logs, and operations workspace. |
| `StudentLayout.tsx` | 1,413 | `StudentLayout`, `StudentNavTab`, `STUDENT_NAV` — Student workspace featuring QR pass, attendance, `StudentAcademicWorkspace`, AI Suite, Vault, and Chat. |
| `ParentLayout.tsx` | 1,208 | `ParentLayout`, `ParentNavTab`, `ParentRoutePath`, `PARENT_NAV`, `routeToTab` — Parent dashboard with child attendance trends, gate timestamps, academic progress, and notifications. |
| `PlatformAdminLayout.tsx` | 2,452 | `PlatformAdminLayout`, `PlatformAdminNavTab`, `PLATFORM_NAV`, `SecurityTelemetryState`, `DEFAULT_SUBSCRIPTION` — Hidden Platform Super Admin console (approvals, subscriptions, security telemetry, hub tokens, camera fleet summary). |

---

### Public & Role Portals (`components/portals/`)

| File | Lines | Primary Exports & Role |
| :--- | ---: | :--- |
| `HomePage.tsx` | 1,067 | `HomePage`, `PortalSelectionPage`, `PublicTopBar`, `useCountUp`, `ECOSYSTEM_TIERS`, `ROLE_EXPERIENCES`, `AI_MODULES` — Public landing experience with stats, role previews, AI suite showcase, and portal switcher. |
| `HeroMotionCanvas.tsx` | 454 | `HeroMotionCanvas` — Self-contained HTML5 Canvas animated background strictly scoped to the public landing hero: depth grid, muted navy/teal/violet light beams & nodes, scroll-synced parallax/zoom via `requestAnimationFrame`, and `prefers-reduced-motion` static fallback. |
| `CampusGlobeCanvas.tsx` | 341 | `CampusGlobeCanvas`, `GLOBAL_PARTNER_HUBS` — Interactive animated campus network globe for the public site. |
| `PortalCards.tsx` | 170 | `PortalAccessGrid`, `PORTALS`, `PortalRoute`, `PortalDefinition` — Portal launcher cards. |
| `PortalGateways.tsx` | 923 | `submitPortalLogin`, `StudentGateway`, `TeacherGateway`, `StaffGateway`, `AdminGateway`, `ParentGateway` — Role-specific login pages wired to `/api/auth/login`. |
| `PlatformAdminGateway.tsx` | 988 | `PlatformAdminGateway` — Multi-step Platform Super Admin authentication gateway (PIN -> TOTP / recovery flow). |
| `InstitutionOnboardingFlows.tsx` | 662 | `RequestInstitutionAccessPage`, `CommercialInquiryPage` — Public onboarding & commercial sales forms calling `/api/public/institution-requests` and `/api/public/sales-inquiries`. |
| `StaffPortal.tsx` | 865 | `StaffPortal`, `StaffNavTab` — Staff portal view module. |
| `StudentPortal.tsx` | 1,156 | `StudentPortal`, `StudentNavTab` — Student portal view module. |
| `TeacherPortal.tsx` | 1,217 | `TeacherPortal`, `TeacherNavTab` — Teacher portal view module. |

---

### Workspace Modules (`components/workspace/`)

| File | Lines | Primary Exports & Role |
| :--- | ---: | :--- |
| `AcademicManagementWorkspace.tsx` | 1,935 | `AcademicManagementWorkspace` — Admin module for academic years, grading policies, semesters, offerings, enrollments, exams, mark approvals/publishing, supplementary registrations, progression decisions, and reports. |
| `StudentAcademicWorkspace.tsx` | 417 | `StudentAcademicWorkspace` — Student/Parent read-only view for My Semester, Semester Results, GPA/CGPA, failed subjects, pending supplementary exams, and promotion eligibility. |
| `TeacherMarksWorkspace.tsx` | 393 | `TeacherMarksWorkspace` — Teacher-only mark entry and submission for assigned course offerings. |
| `CameraManagementWorkspace.tsx` | 2,417 | `CameraManagementWorkspace` — Admin console for Attendance Hubs, IP camera CRUD, effective online/degraded/offline status, health telemetry logs, and schedule/course camera assignments (includes client IP/host regex validators). |
| `AcademicCommandCenter.tsx` | 521 | `AcademicCommandCenter` — High-level operational dashboard combining attendance intelligence, active alerts, and schedules. |
| `AcademicCalendarHub.tsx` | 771 | `AcademicCalendarHub` — Unified academic calendar with holiday events (which automatically pause attendance scanning) and optional Google Calendar sync. |
| `UniversityStructurePanel.tsx` | 413 | `UniversityStructurePanel` — CRUD for institution campuses, faculties, and departments. |
| `UniversityChatHub.tsx` | 856 | `UniversityChatHub` — Scoped campus/course messaging channels with attachments and optional Google Chat sync. |
| `TasksAndAssignmentsHub.tsx` | 658 | `TasksAndAssignmentsHub` — Academic tasks/assignments tracker with category filtering and Google Tasks sync. |
| `GoogleClassroomHub.tsx` | 927 | `GoogleClassroomHub` — Client-side Google Classroom integration (courses, coursework, announcements, materials). |
| `GoogleSheetsHub.tsx` | 661 | `GoogleSheetsHub` — Spreadsheet report creation/syncing for attendance & academic templates. |
| `OnlineMeetHub.tsx` | 578 | `OnlineMeetHub`, `makeFallbackMeetUrl` — Live class & online session scheduler with Google Meet creation/fallback URLs. |
| `GoogleSignInButton.tsx` | 46 | `GoogleSignInButton` — Trigger button for client-side Google Workspace OAuth. |
| `WorkspaceConnectBanner.tsx` | 190 | `WorkspaceConnectBanner` — Status banner prompting connection/reconnection of Google Workspace OAuth. |
| `ConfirmMutationModal.tsx` | 92 | `ConfirmMutationModal`, `ConfirmMutationRequest` — Shared confirmation dialog for destructive/sensitive actions. |
| `eduosTypes.ts` | 63 | Shared TypeScript prop/helper types for workspace modules. |

---

## 4. Complete API Endpoints Reference

All **93 backend routes** are registered in `server.ts` and the 6 server route modules **above** the Vite/dist SPA fallback, ensuring `/api/*` always returns JSON.

### Core Health, Gemini, RAG KB, AI Suite & Notifications (`server.ts` — 14 routes)

| Method | Endpoint | Auth / Role | Purpose & Behavior |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Returns config/DB readiness & TOTP key diagnostics. Cached 30 s with single-flight coalescing; pass `?refresh=1` or `?deep=1` for a forced deep write/read round-trip probe. |
| `POST` | `/api/gemini/liveness` | Public / Server Proxy | Evaluates base64 webcam frame for AI liveness check via Gemini. |
| `POST` | `/api/gemini/chat` | Public / Server Proxy | Sends text + optional image + system instruction to Gemini AI Instructor. |
| `POST` | `/api/gemini/transcribe` | Public / Server Proxy | Transcribes base64 audio to text using Gemini. |
| `POST` | `/api/gemini/tts` | Public / Server Proxy | Synthesizes speech audio from text via Gemini TTS. |
| `GET` | `/api/kb/documents` | `resolveKbCaller` (Tenant or Platform Admin) | Lists Knowledge Base document metadata scoped to caller's institution. |
| `POST` | `/api/kb/upload` | `resolveKbCaller` (+ same-origin CSRF check on cookies) | Extracts text (`unpdf`/`mammoth`/UTF-8), chunks, generates `768`-dim embeddings, and persists doc + chunks. |
| `DELETE` | `/api/kb/documents/:id` | `resolveKbCaller` (+ same-origin CSRF check on cookies) | Deletes a document and its chunks within the caller's institution. |
| `POST` | `/api/ai/study-assistant` | `resolveKbCaller` | RAG-grounded study chat answering in selected mode with source citations. |
| `POST` | `/api/ai/exam-prep` | `resolveKbCaller` | Builds structured Exam Prep Packs grounded in course KB chunks. |
| `POST` | `/api/ai/past-paper-analyze` | `resolveKbCaller` | Extracts topic frequency & priority areas from uploaded past papers. |
| `POST` | `/api/ai/quiz-generate` | `resolveKbCaller` | Generates MCQ / True-False / Short-answer quizzes from KB context. |
| `POST` | `/api/ai/quiz-grade` | `resolveKbCaller` | Grades submitted quiz answers with explanations & score report. |
| `POST` | `/api/notifications/dispatch` | Server Proxy | Dispatches alerts via WhatsApp Business Cloud API (when configured) or returns in-app/email/SMS delivery result. |

### Public Bootstrap, Tenant Auth & Tenant Data (`services/tenantAuthServer.ts` — 11 routes)

| Method | Endpoint | Auth / Role | Purpose & Behavior |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/public/bootstrap` | Public | Returns public active institution directory and sanitized metadata for gateways. |
| `POST` | `/api/public/institution-requests` | Public | Submits new institution onboarding request (deduplicates pending duplicates). |
| `POST` | `/api/public/sales-inquiries` | Public | Submits commercial/enterprise inquiry. |
| `POST` | `/api/auth/login` | Public | Async `scrypt` password verification; issues `eduos_tenant_session` cookie (12h) + Bearer token; logs auth event & IP. |
| `GET` | `/api/auth/session` | Public (checks cookie/Bearer) | Returns active tenant session or unauthenticated state. |
| `POST` | `/api/auth/logout` | Public (checks cookie/Bearer) | Revokes current token and clears `eduos_tenant_session` cookie. |
| `GET` | `/api/tenant/state` | `requireTenantAuth()` | Returns full tenant-scoped state (bounded `authLogs <= 200`, `notifications <= 500`). |
| `PUT` | `/api/tenant/profile` | `requireTenantAuth(['student','teacher','staff','admin'])` | Updates current authenticated user's profile fields (async). |
| `POST` | `/api/tenant/save` | `requireTenantAuth()` (role-gated per collection) | Persists tenant collection/settings/institution changes; blocks `parent`, restricts `users`/`settings`/etc. to authorized roles. |
| `POST` | `/api/tenant/attendance` | `requireTenantAuth()` (blocks `parent`) | Appends attendance records scoped to caller's institution. |
| `POST` | `/api/tenant/notifications` | `requireTenantAuth()` (blocks `parent`) | Appends notifications with server-side deduplication. |

### Platform Super Admin & Governance (`services/platformAdminAuthServer.ts` — 23 routes)

| Method | Endpoint | Auth / Role | Purpose & Behavior |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/platform-admin/status` | Public | Reports bootstrap/configuration status (no secrets). |
| `POST` | `/api/platform-admin/bootstrap` | Public (one-time/guarded) | Initializes Platform Admin state when unbootstrapped. |
| `POST` | `/api/platform-admin/auth/step-pin` | Public (rate-limited) | Verifies Step 1 Platform Admin PIN. |
| `POST` | `/api/platform-admin/auth/step-totp` | Public (challenge token) | Verifies Step 2 TOTP code or recovery code and issues Platform Admin session. |
| `POST` | `/api/platform-admin/auth/totp-recovery/begin` | Public (reset token guarded) | Starts TOTP reset flow when authorized reset token is configured. |
| `POST` | `/api/platform-admin/auth/totp-recovery/commit` | Public (reset token guarded) | Commits new encrypted TOTP secret during reset. |
| `GET` | `/api/platform-admin/session` | `requirePlatformAdmin` | Returns active Platform Admin session info. |
| `POST` | `/api/platform-admin/auth/logout` | `requirePlatformAdmin` | Revokes Platform Admin session and clears cookie. |
| `GET` | `/api/platform-admin/security-telemetry` | `requirePlatformAdmin` | Returns audit logs, lockouts, and failed attempt telemetry. |
| `GET` | `/api/platform-admin/global-settings` | `requirePlatformAdmin` | Reads global biometric & platform policy settings. |
| `PUT` | `/api/platform-admin/global-settings` | `requirePlatformAdmin` | Updates global settings (e.g., gate confidence threshold). |
| `POST` | `/api/platform-admin/security/regenerate-recovery-codes` | `requirePlatformAdmin` | Issues a fresh set of one-time recovery codes. |
| `POST` | `/api/platform-admin/security/clear-lockout` | `requirePlatformAdmin` | Clears active auth lockout state. |
| `POST` | `/api/platform-admin/security/rotate-totp` | `requirePlatformAdmin` | Prepares a new encrypted TOTP secret for rotation. |
| `POST` | `/api/platform-admin/security/confirm-totp` | `requirePlatformAdmin` | Confirms rotated TOTP secret with a live code. |
| `POST` | `/api/platform-admin/attendance-tokens` | `requirePlatformAdmin` | Provisions scoped `eduos_hub_...` Bearer token for a Desktop Attendance Hub. |
| `POST` | `/api/platform-admin/attendance-tokens/:id/revoke` | `requirePlatformAdmin` | Revokes an Attendance Hub token. |
| `GET` | `/api/platform/overview` | `requirePlatformAdmin` | Cross-tenant summary of institutions, requests, inquiries, tokens & audits. |
| `POST` | `/api/platform/requests/:id/approve` | `requirePlatformAdmin` | Approves onboarding request and provisions tenant + initial admin. |
| `POST` | `/api/platform/requests/:id/reject` | `requirePlatformAdmin` | Rejects pending onboarding request. |
| `POST` | `/api/platform/institutions/:id/toggle-status` | `requirePlatformAdmin` | Suspends or reactivates an institution tenant. |
| `PUT` | `/api/platform/institutions/:id/subscription` | `requirePlatformAdmin` | Updates tenant subscription plan tier/status/limits. |
| `PUT` | `/api/platform/inquiries/:id/status` | `requirePlatformAdmin` | Updates commercial sales inquiry status. |

### Desktop Attendance Hub (`services/attendanceHubServer.ts` — 4 routes)

| Method | Endpoint | Auth / Role | Purpose & Behavior |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/attendance-hub/register` | `requireAttendanceHubAuth` | Registers or updates a Desktop Hub device and optional connected cameras (scope-checked). |
| `POST` | `/api/attendance-hub/sync` | `requireAttendanceHubAuth` | Returns minimal student roster (with resolved `department`, `faculty`, `status`), subjects, timetable, active holiday, hub cameras (with effective status), and active assignments. |
| `POST` | `/api/attendance-hub/cameras/heartbeat` | `requireAttendanceHubAuth` | Updates camera `lastSeenAt`/status and records health logs on change, >=60 s interval, error, or `forceLog`. |
| `POST` | `/api/attendance-hub/scan` | `requireAttendanceHubAuth` | Accepts single or batch biometric/QR scans; enforces scope, camera type, holiday pause, and active assignment routing; auto-creates gate entry/exit alerts. |

### Camera Fleet & Assignments (`services/cameraRoutesServer.ts` — 13 routes)

| Method | Endpoint | Auth / Role | Purpose & Behavior |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/tenant/cameras` | `requireTenantAuth(['admin'])` | Lists tenant cameras with computed effective status. |
| `POST` | `/api/tenant/cameras` | `requireTenantAuth(['admin'])` | Registers a camera under a tenant Attendance Hub. |
| `PATCH` | `/api/tenant/cameras/:cameraId` | `requireTenantAuth(['admin'])` | Updates camera metadata, IP, room, or operational status. |
| `DELETE` | `/api/tenant/cameras/:cameraId` | `requireTenantAuth(['admin'])` | Deletes a camera scoped to tenant. |
| `GET` | `/api/tenant/cameras/:cameraId/health-logs` | `requireTenantAuth(['admin'])` | Fetches health telemetry logs for a specific camera. |
| `GET` | `/api/tenant/camera-health-logs` | `requireTenantAuth(['admin'])` | Fetches tenant-wide camera health logs. |
| `GET` | `/api/tenant/attendance-hubs` | `requireTenantAuth(['admin'])` | Lists registered Attendance Hubs for the tenant. |
| `POST` | `/api/tenant/attendance-hubs` | `requireTenantAuth(['admin'])` | Creates/updates a tenant Attendance Hub entry. |
| `GET` | `/api/tenant/camera-assignments` | `requireTenantAuth(['admin'])` | Lists camera-to-course/subject/checkpoint schedule assignments. |
| `POST` | `/api/tenant/camera-assignments` | `requireTenantAuth(['admin'])` | Creates a new camera routing assignment. |
| `PATCH` | `/api/tenant/camera-assignments/:assignmentId` | `requireTenantAuth(['admin'])` | Updates an existing camera assignment. |
| `DELETE` | `/api/tenant/camera-assignments/:assignmentId` | `requireTenantAuth(['admin'])` | Removes a camera assignment. |
| `GET` | `/api/platform/cameras/summary` | `extractPlatformAdminSession` | Cross-tenant camera fleet health summary for Platform Admin. |

### Academic Management & Progression (`services/academicRoutesServer.ts` — 23 routes)

| Method | Endpoint | Auth / Role | Purpose & Behavior |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/tenant/academics/bootstrap` | `requireTenantAuth(['admin','teacher','staff','student','parent'])` | Role-scoped bootstrap of years, grading policies, semesters, offerings, enrollments, exams & storage mode. |
| `POST` | `/api/tenant/academics/years` | `requireTenantAuth(['admin'])` | Creates an academic year. |
| `PATCH` | `/api/tenant/academics/years/:yearId` | `requireTenantAuth(['admin'])` | Updates academic year dates or status. |
| `POST` | `/api/tenant/academics/grading-policies` | `requireTenantAuth(['admin'])` | Creates an institution-specific grading policy & grade scale bands. |
| `PATCH` | `/api/tenant/academics/grading-policies/:policyId` | `requireTenantAuth(['admin'])` | Updates grading policy rules/bands. |
| `POST` | `/api/tenant/academics/semesters` | `requireTenantAuth(['admin'])` | Creates a semester linked to an academic year and grading policy. |
| `PATCH` | `/api/tenant/academics/semesters/:semesterId` | `requireTenantAuth(['admin'])` | Updates semester dates, active policy, or status. |
| `POST` | `/api/tenant/academics/offerings` | `requireTenantAuth(['admin'])` | Assigns a course/subject offering & instructor to a semester. |
| `DELETE` | `/api/tenant/academics/offerings/:offeringId` | `requireTenantAuth(['admin'])` | Deletes an offering. |
| `POST` | `/api/tenant/academics/enrollments` | `requireTenantAuth(['admin'])` | Batch-enrolls students (regular/repeat/supplementary) into offerings. |
| `DELETE` | `/api/tenant/academics/enrollments/:enrollmentId` | `requireTenantAuth(['admin'])` | Drops/removes an enrollment record. |
| `POST` | `/api/tenant/academics/examinations` | `requireTenantAuth(['admin'])` | Schedules midterm, final, practical, or supplementary exam. |
| `DELETE` | `/api/tenant/academics/examinations/:examId` | `requireTenantAuth(['admin'])` | Deletes an examination. |
| `GET` | `/api/tenant/academics/examinations/:examId/marks` | `requireTenantAuth(['admin','teacher'])` | Reads marks roster (teachers restricted to assigned offerings). |
| `POST` | `/api/tenant/academics/examinations/:examId/marks` | `requireTenantAuth(['admin','teacher'])` | Saves draft/submits exam marks (teachers restricted to assigned subjects). |
| `POST` | `/api/tenant/academics/examinations/:examId/review` | `requireTenantAuth(['admin'])` | Approves, rejects, or publishes submitted examination marks. |
| `GET` | `/api/tenant/academics/supplementary` | `requireTenantAuth(['admin','staff'])` | Lists supplementary exam registrations. |
| `POST` | `/api/tenant/academics/supplementary` | `requireTenantAuth(['admin'])` | Registers a student for a supplementary exam. |
| `PATCH` | `/api/tenant/academics/supplementary/:suppId` | `requireTenantAuth(['admin'])` | Updates supplementary registration status/result. |
| `GET` | `/api/tenant/academics/progression` | `requireTenantAuth(['admin','staff'])` | Computes GPA, CGPA, earned credits, failed/pending subjects & eligibility per policy. |
| `POST` | `/api/tenant/academics/progression/decide` | `requireTenantAuth(['admin'])` | Records an explicit promotion/conditional/hold decision after policy validation. |
| `GET` | `/api/tenant/academics/my-academic-record` | `requireTenantAuth(['student','parent'])` | Returns authenticated student's (or linked child's) semesters, published results, GPA/CGPA & eligibility. |
| `GET` | `/api/tenant/academics/reports/summary` | `requireTenantAuth(['admin','staff'])` | Aggregated academic summary statistics for admin/staff reporting. |

### Face++ Biometric Proxy (`services/facePlusServer.ts` — 5 routes)

| Method | Endpoint | Auth / Role | Purpose & Behavior |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/face/liveness` | `requireTenantOrHubAuth` | Server-side proxy for Face++ liveness check. |
| `POST` | `/api/face/detect` | `requireTenantOrHubAuth` | Detects faces and returns Face++ `face_token`. |
| `POST` | `/api/face/enroll` | `requireTenantOrHubAuth` | Enrolls `face_token` into `orasoft_classroom_gallery` FaceSet. |
| `POST` | `/api/face/search` | `requireTenantOrHubAuth` | Searches group/frame image against enrolled FaceSet. |
| `POST` | `/api/face/compare` | `requireTenantOrHubAuth` | Compares two faces/tokens for verification confidence. |

---

## 5. Security, Stability & Performance Notes

### Security & Tenant Isolation
- **Strict `institutionId` Scoping**: Every tenant query, KB vector RPC (`p_institution_id`), camera lookup, academic record, and Attendance Hub sync filters strictly by the authenticated caller's institution. Suspended institutions are blocked at auth/KB middleware.
- **Persistent Session Signing Secret**: `services/tenantAuthServer.ts` uses `TENANT_SESSION_SECRET` (or `PLATFORM_ADMIN_SESSION_SECRET`) and otherwise auto-generates and persists a key in `data/.tenant_session.key` (`chmod 0600`, gitignored). Sessions survive dev/production server restarts instead of failing with `401` storms.
- **Async `crypto.scrypt` Password Hashing**: `hashPasswordAsync` / `verifyPasswordAsync` offload scrypt derivation to libuv's thread pool so logins and registrations never freeze the Node event loop.
- **CSRF & Header Hygiene**: Cookie-authenticated mutating KB/AI requests check same-origin headers; `apiClient.ts` attaches `X-Requested-With: EduOS-Platform` and stores bearer tokens in memory (not `localStorage`).
- **No Credential Leakage**: Request diagnostics never log headers, bodies, query secrets, passwords, or PII. Hub `/sync` strictly excludes password hashes and parent contact details.
- **Role-Enforced Academic Integrity**: Teachers can only read/submit marks for assigned offerings; only admins can approve/publish results or record progression decisions.

### Stability & Anti-Loop Guards
- **Notification Loop Prevention (`App.tsx` + `eduosRepository.ts`)**: `checkAbsences` and `runAutomatedChecks` use refs, persistent dedupe sets, in-flight guards, immediate date marking, deterministic IDs, and abort immediately if `handleDispatchAlertForInst` returns `false` (e.g., on `401`). The server also deduplicates inside `appendNotifications`.
- **`401` Session Recovery**: `onTenantUnauthorizedRef` in `App.tsx` clears stale client sessions immediately upon any `401` response from `persist*` helpers to stop repeated unauthorized retries.
- **Cached, Single-Flight `/api/health`**: Defaults to read-only status cached for **30 s** with in-flight promise coalescing so concurrent polls never trigger colliding `__probe_roundtrip__` database write/delete probes. Use `?refresh=1` only for deliberate deep diagnostics.
- **Keep-Alive & Proxy Timeouts (`server.ts`)**: `keepAliveTimeout = 65_000`, `headersTimeout = 66_000`, `requestTimeout = 120_000` prevent premature socket resets behind Cloudflare Tunnel and reverse proxies.
- **Bounded Queries & Diff-Based Sync Queues**: `automated_notifications` loads bounded to `1000` rows (and state response capped to `500`), `auth_logs` / `platform_audit_logs` bounded to `500` (state `authLogs` capped to `200`). Serialized `enqueueSync` queues diff-delete removed IDs and coalesce async local JSON flushes.
- **`X-Request-Id` Diagnostics**: Every `/api/*` request receives a 12-hex `X-Request-Id` response header and logs structured `[REQ]` JSON only when an error occurs, the client aborts, or duration is `>= 1000ms`.
- **Crash Hardening**: Process-level `unhandledRejection`/`uncaughtException` handlers plus centralized JSON error middleware convert malformed JSON (`400`) and oversized payloads (`413`) cleanly without dropping sockets.

### Verified Audit Benchmarks (Before vs. After Optimization)
| Metric | Before Audit | After Optimization |
| :--- | :--- | :--- |
| Server startup | ~94 s (561 MB RSS) | **2,538 ms** |
| `GET /api/tenant/state` | 5,779 ms (178.96 MB payload; 348,454 notifications) | **17 ms** (0.76 MB payload; capped 500) |
| `GET /api/health` | 695 ms (concurrent probe collisions) | **149 ms** cold / **4 ms** cached (0 errors) |
| Dashboard load | 6,891 ms | **207 ms** |
| Concurrent burst | 815 ms | **260 ms** (0 errors; parallel logins ~54–55 ms) |

---

## 6. Desktop Attendance Hub Integration Contract

Desktop edge apps authenticate using a Platform-Admin-provisioned Bearer token:

```http
Authorization: Bearer eduos_hub_<token>
Content-Type: application/json
```

**Supported Token Scopes** (`AttendanceHubTokenScope`):
- `gate_entry` — Allows `gate` scans only.
- `gate_exit` — Allows `gate_exit` scans only.
- `classroom_kiosk` — Allows `class` and `checkpoint` scans only.
- `all_checkpoints` — Allows all scan types.

> All `/api/attendance-hub/*` routes are registered above the SPA fallback and return JSON exclusively. Students and cameras are strictly isolated to the token's `institutionId`.

### 1. Register Hub & Connected Cameras — `POST /api/attendance-hub/register`
**Request body:**
```json
{
  "deviceSerial": "HUB-SN-001",
  "hubName": "Main Gate Terminal",
  "locationName": "North Campus Gate A",
  "firmwareVersion": "1.0.0",
  "checkpointType": "all_checkpoints",
  "cameras": [
    {
      "id": "optional-existing-camera-id",
      "cameraName": "Gate A Entry Cam",
      "cameraType": "main_gate",
      "cameraIp": "192.168.10.21",
      "cameraLocation": "North Gate Lane 1",
      "building": "Main Gate",
      "floor": "G",
      "room": "Lane 1",
      "status": "online"
    }
  ]
}
```
- `deviceSerial` is required. Each camera validates `cameraName`, `cameraType` (`main_gate` | `exit_gate` | `classroom` | `faculty`), hub scope compatibility, and `cameraIp` format.
- Existing `disabled` or `maintenance` camera statuses are preserved across re-registration.
- **Response (`200 OK`)**: `{ ok, hub, cameras, rejectedCameras?, institution: { id, name, campusId, campusName, scope } }`.

### 2. Sync Roster, Schedule & Cameras — `POST /api/attendance-hub/sync`
**Request body (optional `deviceSerial`):**
```json
{ "deviceSerial": "HUB-SN-001" }
```
**Response (`200 OK`):**
```json
{
  "ok": true,
  "syncedAt": "2026-12-30T00:00:00.000Z",
  "institution": {
    "id": "veritas-univ",
    "name": "Veritas National University",
    "shortCode": "VNU",
    "campusId": "campus-main"
  },
  "scope": "all_checkpoints",
  "minConfidence": 85,
  "activeHoliday": null,
  "students": [
    {
      "id": "stu-001",
      "rollNo": "CS-2025-001",
      "name": "Student Name",
      "course": "course-id",
      "semester": 3,
      "campusId": "campus-main",
      "departmentId": "dept-cs",
      "department": "Department of Computer Science",
      "facultyId": "fac-eng",
      "faculty": "Faculty of Engineering",
      "status": "active",
      "faceToken": null,
      "faceDescriptor": null
    }
  ],
  "subjects": [],
  "timetable": [],
  "cameras": [],
  "cameraAssignments": []
}
```
- `department` and `faculty` names are resolved from the institution's `departments[]`, `faculties[]`, and `courses[]` hierarchy.
- Withdrawn students, passwords, and parent contact PII are never returned.

### 3. Camera Health Heartbeat — `POST /api/attendance-hub/cameras/heartbeat`
**Request body:** Accepts `{ cameras: [...] }`, `{ heartbeats: [...] }`, or a single camera object at the top level (with optional `hubId` / `deviceSerial`).
```json
{
  "deviceSerial": "HUB-SN-001",
  "cameras": [
    {
      "cameraId": "cam-123",
      "cameraIp": "192.168.10.21",
      "cameraName": "Gate A Entry Cam",
      "status": "online",
      "latencyMs": 18,
      "fps": 25,
      "packetLossPct": 0.1,
      "streamResolution": "1920x1080",
      "errorCode": "",
      "message": "Healthy",
      "forceLog": false
    }
  ]
}
```
- Note: Reporting `status: "error"` stores the camera status as `degraded` while recording `error` in health logs.
- Logs are written when status changes, `>= 60s` elapsed since `lastSeenAt`, `errorCode` is present, or `forceLog` is `true`.
- **Response (`200 OK`)**: `{ ok, recordedAt, updatedCount, rejectedCount, cameras, rejected }`.

### 4. Submit Scans — `POST /api/attendance-hub/scan`
**Request body:** Accepts `{ scans: [...] }` or a single scan object.
```json
{
  "deviceSerial": "HUB-SN-001",
  "scans": [
    {
      "type": "gate",
      "userId": "stu-001",
      "rollNo": "CS-2025-001",
      "cameraId": "cam-123",
      "timestamp": "2026-12-30T08:15:00.000Z",
      "verificationMethod": "facial_recognition",
      "verificationConfidence": 96.5,
      "locationName": "North Gate Lane 1",
      "leftEarly": false,
      "overrideHoliday": false
    }
  ]
}
```
- `type` must be one of `gate`, `gate_exit`, `class`, `checkpoint` and must match both the token scope and camera `cameraType`.
- `faculty` cameras accept `teacher`, `staff`, or `student`; all other camera types accept `student` only.
- Scans on active holiday dates are rejected unless `overrideHoliday: true`.
- `gate` and `gate_exit` scans automatically enqueue tenant-scoped `in_app` notifications.
- **Response (`200 OK`)**: `{ ok, recordedCount, rejectedCount, records, rejected }`.

---

## 7. Setup, Environment Variables, Supabase SQL & Cloudflare Tunnel Operations

### Environment Variables (Names Only — Never Commit Secrets)

| Variable | Required? | Purpose |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | Optional (enables AI/RAG) | Server-side `@google/genai` key for chat, liveness, STT, TTS, embeddings & AI Education Suite. |
| `FACEPLUSPLUS_API_KEY` | Optional (enables Face++) | Face++ server-side API key; browser falls back to `@vladmandic/face-api` when unset. |
| `FACEPLUSPLUS_API_SECRET` | Optional (enables Face++) | Face++ server-side API secret paired with the key above. |
| `SUPABASE_URL` | Optional (enables Postgres) | Supabase project URL. Without Supabase vars, repositories fall back gracefully to local JSON files under `data/`. |
| `SUPABASE_SERVICE_ROLE_KEY` | Optional (enables Postgres) | Server-side Supabase service role key (never expose to frontend). |
| `TENANT_SESSION_SECRET` | Recommended in prod | HMAC-SHA256 signing secret for tenant sessions. Falls back to `PLATFORM_ADMIN_SESSION_SECRET` or persisted `data/.tenant_session.key`. |
| `PLATFORM_ADMIN_SESSION_SECRET` | Recommended in prod | Signing secret for Platform Admin sessions. |
| `PLATFORM_ADMIN_PIN` | Required for Platform Admin | Initial/configured Platform Admin Step-1 PIN. |
| `PLATFORM_ADMIN_TOTP_ENCRYPTION_KEY` | Required for Platform Admin | Symmetric key encrypting stored Platform Admin TOTP secrets. |
| `PLATFORM_ADMIN_TOTP_RESET_TOKEN` | Optional | Enables the Platform Admin TOTP recovery endpoints when set. |
| `NODE_ENV` | Runtime | Set to `production` to serve built `dist/` static assets instead of Vite dev middleware. |

### Local Development, Build & Production Commands

```bash
# 1. Install dependencies
npm install

# 2. Copy env template and populate values locally
cp .env.example .env

# 3. Start development server (Express 5 + Vite middleware on http://0.0.0.0:3000)
npm run dev

# 4. Type-check the codebase
npm run lint

# 5. Build frontend bundle into dist/
npm run build

# 6. Run production server (serves dist/ + all /api/* routes on port 3000)
NODE_ENV=production npm start
```

### Supabase Schema & Migration Notes

Run the SQL scripts in your Supabase SQL Editor in this order:
1. **`supabase_schema.sql`** — Enables `vector` (`pgvector`) extension and creates:
   - Core multi-tenant tables: `institutions`, `institution_requests`, `sales_inquiries`, `platform_audit_logs`, `users`, `courses`, `subjects`, `timetable_entries`, `attendance_records`, `automated_notifications`, `auth_logs`, `institute_settings`, `tenant_records`, `platform_admin_state`.
   - Camera & Hub tables: `attendance_hubs`, `cameras`, `camera_health_logs`, `camera_assignments`.
   - RAG Vector tables & RPC: `knowledge_documents`, `knowledge_chunks` (with HNSW `vector_cosine_ops` index on `768`-dim embeddings), and `match_knowledge_chunks(...)`.
2. **`supabase_migration_academic_management.sql`** — Adds the 9 normalized academic tables:
   - `academic_years`, `grading_policies`, `semesters`, `semester_course_offerings`, `semester_enrollments`, `examinations`, `exam_marks`, `supplementary_registrations`, `progression_decisions`.
   - *Note*: If this migration has not been applied yet, `academicRepository.ts` automatically falls back to storing academic records inside `tenant_records` in Supabase (or `data/academic_store.json` locally) without crashing.

#### Historical Notification Cleanup SQL (Optional Maintenance)
If an older deployment accumulated duplicate automated daily absence alerts in `automated_notifications`, run a dry-run preview first and then keep **one row per `(institution_id, user_id, alert_type, date)`** while removing known synthetic duplicate test rows:

```sql
-- 1. Preview duplicate count before deleting
WITH ranked AS (
  SELECT
    id,
    ROW_NUMBER() OVER (
      PARTITION BY institution_id, user_id, alert_type, LEFT(timestamp::text, 10)
      ORDER BY timestamp ASC, id ASC
    ) AS rn
  FROM automated_notifications
  WHERE alert_type IN ('absence', 'class_absence')
)
SELECT COUNT(*) AS duplicate_rows_to_delete
FROM ranked
WHERE rn > 1;

-- 2. Delete duplicates (keeping earliest row per daily key) + remove benchmark duplicate
WITH ranked AS (
  SELECT
    id,
    ROW_NUMBER() OVER (
      PARTITION BY institution_id, user_id, alert_type, LEFT(timestamp::text, 10)
      ORDER BY timestamp ASC, id ASC
    ) AS rn
  FROM automated_notifications
  WHERE alert_type IN ('absence', 'class_absence')
)
DELETE FROM automated_notifications
WHERE id IN (SELECT id FROM ranked WHERE rn > 1)
   OR id = 'bench-dup-1';
```

*(Take a snapshot/backup before running bulk deletes in production.)*

### Cloudflare Tunnel & Reverse-Proxy Setup Notes

1. **Port & Host Binding**: `server.ts` listens on `0.0.0.0:3000`. Point your `cloudflared` ingress rule to `http://127.0.0.1:3000` (or `http://localhost:3000`).
2. **Keep-Alive Alignment**: Express sets `keepAliveTimeout = 65_000`, `headersTimeout = 66_000`, and `requestTimeout = 120_000` so origin keep-alive stays open longer than typical proxy idle connection reuse windows, preventing *"An existing connection was forcibly closed by the remote host"* resets.
3. **Proxy Trust & Cookies**: `app.set('trust proxy', 1)` is enabled so Express respects `X-Forwarded-Proto` / `X-Forwarded-For` from Cloudflare Tunnel when issuing `SameSite=None` session cookies over HTTPS.
4. **SPA Fallback Ordering**: All `/api/*` routes and the JSON error middleware are mounted **before** `vite.middlewares` / `express.static('dist')` + `index.html` fallback. In `vercel.json`, rewrites explicitly exclude `/api/` and `/assets/`. Verify with:
   ```bash
   curl -i https://<your-tunnel-domain>/api/health
   # Expect: HTTP 200, Content-Type: application/json, X-Request-Id header
   ```
5. **Avoid Heavy Dev Polling**: Keep `GET /api/health` on its default cached mode (30 s TTL). Reserve `?refresh=1` for manual troubleshooting.
6. **Production Mode Recommended**: For long-running tunnels serving desktop Attendance Hubs, run `npm run build && NODE_ENV=production npm start` instead of `vite.middlewares` dev mode to eliminate HMR socket noise and reduce startup/request overhead.
7. **Allowed Hosts**: `vite.config.ts` sets `server.allowedHosts: true` so tunnel hostnames work cleanly during local dev as well.
8. **Tracing Tunnel Errors**: Correlate any client/tunnel error using the returned `X-Request-Id` header against server `[REQ]` / `[ERR]` structured JSON logs.
