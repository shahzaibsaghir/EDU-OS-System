import React, { useState, useEffect, useRef } from 'react';
import { Institution } from '../../types';
import { PortalAccessGrid, PortalRoute } from './PortalCards';
import { CampusGlobeCanvas } from './CampusGlobeCanvas';
import {
  ArrowRight,
  Building2,
  GraduationCap,
  BookOpenCheck,
  Briefcase,
  ShieldCheck,
  Sparkles,
  FileSearch,
  ClipboardCheck,
  Database,
  Layers,
  GitBranch,
  ChevronRight,
} from 'lucide-react';

interface PublicTopBarProps {
  onNavigate: (path: string) => void;
  currentPath: string;
  darkHero?: boolean;
}

export const PublicTopBar: React.FC<PublicTopBarProps> = ({
  onNavigate,
  currentPath,
  darkHero = false,
}) => {
  const scrollToSection = (id: string) => {
    if (currentPath !== '/') {
      onNavigate('/');
      setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
      return;
    }
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <header
      className={`w-full sticky top-0 z-40 border-b transition-colors ${
        darkHero
          ? 'bg-[#060913]/90 backdrop-blur border-slate-800 text-white'
          : 'bg-white/95 backdrop-blur border-slate-200 text-slate-900'
      }`}
    >
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand Title */}
        <button
          onClick={() => onNavigate('/')}
          className="font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0"
        >
          Orasoft Cloud
        </button>

        {/* Zone 2: Concise single-line section navigation links */}
        <nav
          className={`hidden md:flex items-center gap-7 text-sm font-medium ${
            darkHero ? 'text-slate-300' : 'text-slate-600'
          }`}
        >
          <button
            onClick={() => scrollToSection('overview')}
            className="hover:underline underline-offset-4 whitespace-nowrap shrink-0"
          >
            Platform
          </button>
          <button
            onClick={() => scrollToSection('roles')}
            className="hover:underline underline-offset-4 whitespace-nowrap shrink-0"
          >
            Experiences
          </button>
          <button
            onClick={() => scrollToSection('ai-platform')}
            className="hover:underline underline-offset-4 whitespace-nowrap shrink-0"
          >
            AI Suite
          </button>
          <button
            onClick={() => scrollToSection('multi-campus')}
            className="hover:underline underline-offset-4 whitespace-nowrap shrink-0"
          >
            Multi-Campus
          </button>
          <button
            onClick={() => scrollToSection('portals')}
            className="hover:underline underline-offset-4 whitespace-nowrap shrink-0"
          >
            Portals
          </button>
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center shrink-0">
          <button
            onClick={() => onNavigate('/portals')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              darkHero
                ? 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                : 'bg-slate-900 hover:bg-slate-800 text-white'
            }`}
          >
            Portal Login
          </button>
        </div>
      </div>
    </header>
  );
};

/* --- ANIMATED COUNTER HOOK --- */
function useCountUp(target: number, active: boolean, duration = 1100) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!active) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setValue(target);
      return;
    }
    let start: number | null = null;
    let frame = 0;
    const step = (ts: number) => {
      if (start === null) start = ts;
      const p = Math.min(1, (ts - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setValue(Math.round(target * eased));
      if (p < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, active, duration]);
  return value;
}

/* --- SECTION 3 DATA: ECOSYSTEM FLOW --- */
const ECOSYSTEM_TIERS = [
  {
    id: 'university',
    title: 'University',
    subtitle: 'Multi-tenant organization governance',
    detail:
      'Root tenant configuration isolating policies, grading standards, financial ledgers, and academic calendars per institution.',
    metrics: 'Tenant Isolation · Custom Domains · Governance Rules',
  },
  {
    id: 'faculty',
    title: 'Faculty',
    subtitle: 'Instructors, researchers & class leads',
    detail:
      'Dedicated Classroom Studio enabling multi-face biometric snap sessions, lecture broadcasts, and Knowledge Base authoring.',
    metrics: 'Classroom Snap · Course Materials · Live Streams',
  },
  {
    id: 'departments',
    title: 'Departments',
    subtitle: 'Programs, subjects & timetables',
    detail:
      'Structured curricula linking degree tracks, semester schedules, lab hours, and faculty assignments across campuses.',
    metrics: 'Degree Tracks · Weekly Timetables · Attendance Policies',
  },
  {
    id: 'students',
    title: 'Students',
    subtitle: 'Enrolled learners across shifts & campuses',
    detail:
      'Scholarly portal delivering personal attendance history, assignments, exam schedules, certificates, and leave workflows.',
    metrics: 'Biometric Check-In · Grade Transcripts · Exam Schedules',
  },
  {
    id: 'ai-learning',
    title: 'AI Learning',
    subtitle: 'RAG grounding on verified faculty documents',
    detail:
      'Vector embeddings convert uploaded PDFs, notes, and past papers into instant Q&A tutoring, revision plans, and graded quizzes.',
    metrics: 'Vector Retrieval · Past Paper Weights · Exam Prep Packs',
  },
];

/* --- SECTION 4 DATA: INTERACTIVE ROLE EXPERIENCE --- */
interface RolePreviewSpec {
  id: 'student' | 'teacher' | 'staff' | 'parent' | 'admin';
  route: PortalRoute;
  title: string;
  tagline: string;
  surfaceClass: string;
  accentLabel: string;
  sidebarLabel: string;
  navItems: string[];
  headline: string;
  kpis: { label: string; value: string }[];
  panelTitle: string;
  rows: { primary: string; secondary: string }[];
}

const ROLE_EXPERIENCES: RolePreviewSpec[] = [
  {
    id: 'student',
    route: '/student',
    title: 'Student Experience',
    tagline: 'Focused academic workspace paired with RAG-grounded AI tutoring and exam prep.',
    surfaceClass: 'bg-[#F4F7FB] text-slate-900 border-indigo-200',
    accentLabel: 'text-indigo-700',
    sidebarLabel: 'Academic Rail',
    navItems: ['Dashboard', 'My Attendance', 'Timetable', 'AI Study Assistant', 'Exam Preparation'],
    headline: 'Good to see you — Fall Semester Overview',
    kpis: [
      { label: 'Attendance %', value: '96%' },
      { label: 'Upcoming Classes', value: '4' },
      { label: 'Assignments Due', value: '2' },
    ],
    panelTitle: 'AI Study Assistant · Grounded Sources Ready',
    rows: [
      { primary: 'CS-101 Web Engineering Notes.pdf', secondary: 'Cited in Revision Plan' },
      { primary: 'Midterm Past Paper 2024', secondary: 'High-Priority Topics Extracted' },
    ],
  },
  {
    id: 'teacher',
    route: '/teacher',
    title: 'Teacher Experience',
    tagline: 'Studio toolbar workflow built for Classroom Snap attendance and course authoring.',
    surfaceClass: 'bg-stone-100 text-zinc-900 border-zinc-300',
    accentLabel: 'text-orange-600',
    sidebarLabel: 'Faculty Header Ribbon',
    navItems: ['Classroom Studio', 'Take Attendance', 'Facial Recognition', 'Knowledge Base', 'Reports'],
    headline: 'Classroom Command Center',
    kpis: [
      { label: "Today's Classes", value: '3' },
      { label: 'Attendance Rate', value: '92%' },
      { label: 'KB Vector Files', value: '18' },
    ],
    panelTitle: 'Classroom Snap Multi-Face Recognition',
    rows: [
      { primary: 'BSCS Morning Section A', secondary: '48 descriptors synced' },
      { primary: 'Database Systems Lecture 07.docx', secondary: 'Indexed into 32 chunks' },
    ],
  },
  {
    id: 'staff',
    route: '/staff',
    title: 'Staff Experience',
    tagline: 'Administrative registry workspace for gate operations, leave triage, and transcripts.',
    surfaceClass: 'bg-slate-100 text-slate-900 border-emerald-200',
    accentLabel: 'text-emerald-700',
    sidebarLabel: 'Office Operations Desk',
    navItems: ['Student Records', 'Leave Records', 'Gate Scanner', 'Documents', 'Attendance Reports'],
    headline: 'Office Administration Overview',
    kpis: [
      { label: 'Total Students', value: '1,240' },
      { label: 'Active Records', value: '1,198' },
      { label: 'Pending Requests', value: '7' },
    ],
    panelTitle: 'Leave Approval Inbox & Gate Intake',
    rows: [
      { primary: 'Sick Leave · Ayesha Khan (CS-214)', secondary: 'Awaiting Desk Sign-Off' },
      { primary: 'Main Gate Biometric Turnstile', secondary: '842 entries logged today' },
    ],
  },
  {
    id: 'parent',
    route: '/parent',
    title: 'Parent Experience',
    tagline: 'Read-only safety monitor for gate entry/exit timestamps, last seen location, and alerts.',
    surfaceClass: 'bg-[#FAF9F6] text-stone-900 border-teal-200',
    accentLabel: 'text-teal-700',
    sidebarLabel: 'Family Transparency Rail',
    navItems: ['Overview', 'Gate Entry & Exit', 'Class Attendance', 'Parent Alerts', 'Academic Summary'],
    headline: 'Daily Attendance Intelligence & Safety Monitor',
    kpis: [
      { label: 'Gate Arrival', value: '08:03' },
      { label: 'Classes Attended', value: '3/3' },
      { label: 'Overall Rate', value: '96%' },
    ],
    panelTitle: 'Last Seen Location & WhatsApp Parent Alerts',
    rows: [
      { primary: 'Last Seen: Room CS-204 · Database Systems', secondary: '97.4% Verified' },
      { primary: 'Campus Entry · Main Entrance Gate', secondary: 'WhatsApp Delivered' },
    ],
  },
  {
    id: 'admin',
    route: '/admin',
    title: 'University Admin Experience',
    tagline: 'Executive control center for provisioning campus accounts, departments, billing, and compliance.',
    surfaceClass: 'bg-slate-950 text-slate-100 border-slate-800',
    accentLabel: 'text-amber-400',
    sidebarLabel: 'Executive Control Rail',
    navItems: ['Dashboard', 'Attendance Intelligence', 'Departments', 'User Management', 'WhatsApp Alerts'],
    headline: 'Institution Control Center',
    kpis: [
      { label: 'Total Users', value: '4,820' },
      { label: 'Attendance Stat', value: '94%' },
      { label: 'Active Campuses', value: '3' },
    ],
    panelTitle: 'Multi-Campus Governance & Attendance Intelligence',
    rows: [
      { primary: 'Campus A · Flagship Hub', secondary: '100% Biometric Sync' },
      { primary: 'WhatsApp Business Cloud Alerts', secondary: 'Active · Instant Relay' },
    ],
  },
];

/* --- SECTION 5 DATA: AI EDUCATION PLATFORM --- */
const AI_MODULES = [
  {
    id: 'study',
    name: 'AI Study Assistant',
    icon: <Sparkles className="w-4 h-4" />,
    headline: 'Conversational RAG Tutoring Grounded in Instructor Materials',
    description:
      'Students query course concepts, request step-by-step explanations, or generate structured chapter summaries with inline citations tied directly to teacher PDFs and notes.',
    stageTitle: 'Grounded Retrieval Output',
    bullets: [
      'Direct citation to [Lecture_04_Normalization.pdf]',
      '6 study modes: Q&A, Explain, Notes, Summary, Revision, Practice',
      'Voice read-aloud via integrated audio synthesis',
    ],
  },
  {
    id: 'exam',
    name: 'Exam Preparation Agent',
    icon: <Layers className="w-4 h-4" />,
    headline: 'Automated Revision Packs, Flashcards, and Mock Papers',
    description:
      'Synthesizes an entire subject syllabus into prioritized exam topics, time-budgeted checklists, solved short/long questions, and printable mock papers.',
    stageTitle: 'Generated Midterm Preparation Pack',
    bullets: [
      '12 high-yield topics ranked by syllabus coverage',
      'Interactive flip flashcards for active recall sessions',
      'Timed mock paper builder tailored by course and semester',
    ],
  },
  {
    id: 'quiz',
    name: 'Quiz Generator',
    icon: <ClipboardCheck className="w-4 h-4" />,
    headline: 'Instant Practice Assessments with Automated AI Short-Answer Grading',
    description:
      'Generates balanced MCQ, True/False, and conceptual short-answer quizzes directly from indexed vector chunks, grading responses with detailed rubric explanations.',
    stageTitle: 'Adaptive Assessment & Grader',
    bullets: [
      'Configurable difficulty tiers (Easy, Medium, Hard)',
      'Partial-credit AI evaluation on written short answers',
      'Scores persisted automatically to Student Results history',
    ],
  },
  {
    id: 'papers',
    name: 'Past Paper Analyzer',
    icon: <FileSearch className="w-4 h-4" />,
    headline: 'Topic Weightage Heatmaps & Recurring Question Intelligence',
    description:
      'Analyzes multi-year examination papers to compute exact topic weightage percentages and classify syllabus chapters into High, Medium, and Low priority.',
    stageTitle: 'Past Exam Weightage Matrix',
    bullets: [
      'Entity & pattern extraction across scanned PDFs and images',
      'Exact percentage weightage charts per curriculum topic',
      'Actionable high-priority exam preparation roadmap',
    ],
  },
  {
    id: 'kb',
    name: 'Knowledge Base',
    icon: <Database className="w-4 h-4" />,
    headline: 'Tenant-Isolated Document Ingestion & Vector Pipeline',
    description:
      'Faculty upload lecture notes, DOCX syllabi, PDFs, assignments, and past papers. Documents are chunked, embedded, and isolated strictly per institution.',
    stageTitle: 'Document Vector Pipeline',
    bullets: [
      'PDF, DOCX, Markdown, and multimodal image OCR ingestion',
      'Semantic chunking with cosine-similarity vector indexing',
      'Strict organization boundaries prevent cross-tenant leakage',
    ],
  },
];

interface HomePageProps {
  institutions: Institution[];
  onNavigate: (path: string) => void;
}

export const HomePage: React.FC<HomePageProps> = ({ institutions, onNavigate }) => {
  const statsRef = useRef<HTMLDivElement | null>(null);
  const [statsVisible, setStatsVisible] = useState(false);

  const [activeTierId, setActiveTierId] = useState<string>('university');
  const [hoveredRole, setHoveredRole] = useState<RolePreviewSpec>(ROLE_EXPERIENCES[0]);
  const [activeAiId, setActiveAiId] = useState<string>('study');
  const [selectedCampusInstId, setSelectedCampusInstId] = useState<string>(
    institutions[1]?.id || institutions[0]?.id || 'orasoft'
  );

  useEffect(() => {
    const el = statsRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setStatsVisible(true);
        }
      },
      { threshold: 0.25 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const uniCount = useCountUp(184, statsVisible);
  const instCount = useCountUp(640, statsVisible);
  const stuCount = useCountUp(1420, statsVisible);
  const facCount = useCountUp(84, statsVisible);
  const attCount = useCountUp(420, statsVisible);

  const activeTier = ECOSYSTEM_TIERS.find((t) => t.id === activeTierId) || ECOSYSTEM_TIERS[0];
  const activeAi = AI_MODULES.find((m) => m.id === activeAiId) || AI_MODULES[0];
  const activeCampusInst =
    institutions.find((i) => i.id === selectedCampusInstId) || institutions[0];

  return (
    <div className="min-h-screen bg-white text-slate-900 flex flex-col">
      <PublicTopBar onNavigate={onNavigate} currentPath="/" darkHero={true} />

      {/* ==================== SECTION 1: CINEMATIC HERO ==================== */}
      <section className="relative bg-[#060913] text-white min-h-[calc(100vh-4rem)] flex items-center overflow-hidden border-b border-slate-800">
        {/* Subtle Architectural Grid & Radial Atmosphere */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage:
              'radial-gradient(circle at 72% 45%, rgba(30, 64, 175, 0.24), transparent 55%), radial-gradient(circle at 20% 25%, rgba(14, 165, 233, 0.12), transparent 45%)',
          }}
        />
        <div
          className="absolute inset-0 pointer-events-none opacity-[0.07]"
          style={{
            backgroundImage:
              'linear-gradient(to right, #94a3b8 1px, transparent 1px), linear-gradient(to bottom, #94a3b8 1px, transparent 1px)',
            backgroundSize: '64px 64px',
          }}
        />

        <div className="relative z-10 max-w-7xl mx-auto px-6 py-16 lg:py-20 w-full grid grid-cols-1 lg:grid-cols-12 items-center gap-12">
          <div className="lg:col-span-6 space-y-8">
            <div className="text-xs font-semibold text-sky-400 tracking-wide">
              Multi-Tenant Campus Operating System
            </div>

            <h1
              className="font-display font-extrabold tracking-tight leading-[1.06] text-white"
              style={{ fontSize: 'clamp(2.5rem, 4.5vw, 4.25rem)', textWrap: 'balance' }}
            >
              One Platform for Every Campus.
            </h1>

            <p className="text-lg sm:text-xl text-slate-300 leading-relaxed max-w-xl">
              Attendance, Academic Management, AI Learning Assistance, and Institutional Operations powered by one unified platform.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                onClick={() => onNavigate('/request-access')}
                className="px-6 py-3.5 bg-sky-500 hover:bg-sky-400 text-slate-950 rounded-xl text-sm font-bold flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <span>Request Institution Access</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                onClick={() => onNavigate('/book-demo')}
                className="px-5 py-3.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-white rounded-xl text-sm font-semibold transition-colors whitespace-nowrap"
              >
                Book Demo
              </button>
              <button
                onClick={() => onNavigate('/contact-sales')}
                className="px-4 py-3.5 text-sm font-semibold text-slate-300 hover:text-white transition-colors whitespace-nowrap"
              >
                Contact Sales
              </button>
            </div>

            <div className="pt-6 border-t border-slate-800/80 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-400">
              <span>Public Universities</span>
              <span aria-hidden="true">·</span>
              <span>Private Universities</span>
              <span aria-hidden="true">·</span>
              <span>Affiliated Colleges</span>
              <span aria-hidden="true">·</span>
              <span>Institutes</span>
              <span aria-hidden="true">·</span>
              <span>Training Centers</span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <CampusGlobeCanvas institutions={institutions} />
          </div>
        </div>
      </section>

      {/* ==================== SECTION 2: TRUST / SCALE ==================== */}
      <section ref={statsRef} className="bg-slate-50 border-b border-slate-200 py-16">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
            <div className="py-4 sm:py-0 sm:pr-6">
              <p className="text-xs font-medium text-slate-500">Universities</p>
              <p className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 font-mono tabular-nums mt-2">
                {uniCount}+
              </p>
              <p className="text-xs text-slate-500 mt-1">Public & private tenants</p>
            </div>
            <div className="py-4 sm:py-0 sm:px-6">
              <p className="text-xs font-medium text-slate-500">Institutes</p>
              <p className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 font-mono tabular-nums mt-2">
                {instCount}+
              </p>
              <p className="text-xs text-slate-500 mt-1">Colleges & training centers</p>
            </div>
            <div className="py-4 sm:py-0 sm:px-6">
              <p className="text-xs font-medium text-slate-500">Students</p>
              <p className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 font-mono tabular-nums mt-2">
                {(stuCount / 1000).toFixed(2)}M+
              </p>
              <p className="text-xs text-slate-500 mt-1">Enrolled learner portals</p>
            </div>
            <div className="py-4 sm:py-0 sm:px-6">
              <p className="text-xs font-medium text-slate-500">Faculty</p>
              <p className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 font-mono tabular-nums mt-2">
                {facCount}K+
              </p>
              <p className="text-xs text-slate-500 mt-1">Instructors & researchers</p>
            </div>
            <div className="py-4 sm:py-0 sm:pl-6 col-span-2 sm:col-span-1">
              <p className="text-xs font-medium text-slate-500">Attendance Records</p>
              <p className="font-display text-3xl sm:text-4xl font-extrabold text-sky-700 font-mono tabular-nums mt-2">
                {attCount}M+
              </p>
              <p className="text-xs text-slate-500 mt-1">Verified biometric logs</p>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== SECTION 3: PLATFORM OVERVIEW (ANIMATED ECOSYSTEM FLOW) ==================== */}
      <section id="overview" className="py-24 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 space-y-14">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-semibold text-sky-700">Platform Architecture</p>
            <h2
              className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight"
              style={{ textWrap: 'balance' }}
            >
              Connected Institutional Hierarchy from Governance to AI Learning
            </h2>
            <p className="text-base text-slate-600 leading-relaxed">
              Every organization operates within an isolated tenant stack connecting university administration directly to departments, faculty instruction, student records, and RAG-grounded study intelligence.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            {/* Vertical Animated Signal Diagram */}
            <div className="lg:col-span-7 relative space-y-0">
              {ECOSYSTEM_TIERS.map((tier, index) => {
                const selected = tier.id === activeTier.id;
                return (
                  <div key={tier.id} className="relative">
                    <button
                      onClick={() => setActiveTierId(tier.id)}
                      onMouseEnter={() => setActiveTierId(tier.id)}
                      className={`w-full text-left p-5 rounded-xl border transition-all flex items-center justify-between gap-4 ${
                        selected
                          ? 'bg-slate-950 text-white border-slate-950 shadow-sm'
                          : 'bg-white text-slate-900 border-slate-200 hover:border-slate-400'
                      }`}
                    >
                      <div className="flex items-center gap-4 min-w-0">
                        <span
                          className={`font-mono text-xs font-bold tabular-nums w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                            selected ? 'bg-sky-500 text-slate-950' : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          0{index + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="font-display text-lg font-bold tracking-tight">{tier.title}</p>
                          <p className={`text-xs truncate ${selected ? 'text-slate-300' : 'text-slate-500'}`}>
                            {tier.subtitle}
                          </p>
                        </div>
                      </div>
                      <ChevronRight
                        className={`w-4 h-4 shrink-0 transition-transform ${
                          selected ? 'text-sky-400 translate-x-0.5' : 'text-slate-400'
                        }`}
                      />
                    </button>

                    {index < ECOSYSTEM_TIERS.length - 1 && (
                      <div className="h-7 flex items-center pl-8" aria-hidden="true">
                        <svg width="24" height="28" viewBox="0 0 24 28" className="overflow-visible">
                          <line x1="12" y1="0" x2="12" y2="28" stroke="#CBD5E1" strokeWidth="1.5" />
                          <circle cx="12" cy="14" r="3" fill="#0284C7">
                            <animate
                              attributeName="cy"
                              values="2;26"
                              dur="1.6s"
                              begin={`${index * 0.25}s`}
                              repeatCount="indefinite"
                            />
                            <animate
                              attributeName="opacity"
                              values="0.2;1;0.2"
                              dur="1.6s"
                              begin={`${index * 0.25}s`}
                              repeatCount="indefinite"
                            />
                          </circle>
                        </svg>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Live Stage Readout */}
            <div className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-2xl p-8 space-y-6 lg:sticky lg:top-24">
              <div className="text-xs font-mono font-semibold text-sky-700">
                Active Layer · {activeTier.title}
              </div>
              <h3 className="font-display text-2xl font-extrabold text-slate-900 tracking-tight">
                {activeTier.subtitle}
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">{activeTier.detail}</p>
              <div className="pt-4 border-t border-slate-200 text-xs font-medium text-slate-500">
                {activeTier.metrics}
              </div>
              <button
                onClick={() => onNavigate('/portals')}
                className="inline-flex items-center gap-2 text-xs font-bold text-slate-900 hover:text-sky-700"
              >
                <span>Open Institution Portal</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== SECTION 4: ROLE EXPERIENCE (HOVER PREVIEW) ==================== */}
      <section id="roles" className="py-24 bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 space-y-12">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-semibold text-sky-700">Dedicated Portal Interfaces</p>
            <h2
              className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight"
              style={{ textWrap: 'balance' }}
            >
              Four Purpose-Built Workspaces. Zero Shared Templates.
            </h2>
            <p className="text-base text-slate-600 leading-relaxed">
              Hover or select any role below to inspect how each portal adapts navigation, tools, and visual density to its users.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-5 space-y-3">
              {ROLE_EXPERIENCES.map((role) => {
                const isActive = hoveredRole.id === role.id;
                return (
                  <button
                    key={role.id}
                    onMouseEnter={() => setHoveredRole(role)}
                    onFocus={() => setHoveredRole(role)}
                    onClick={() => setHoveredRole(role)}
                    className={`w-full text-left p-5 rounded-xl border transition-all ${
                      isActive
                        ? 'bg-white border-slate-900 shadow-sm'
                        : 'bg-white/60 border-slate-200 hover:bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-4">
                      <h3 className="font-display text-lg font-bold text-slate-900">{role.title}</h3>
                      <ArrowRight
                        className={`w-4 h-4 transition-transform ${
                          isActive ? 'text-slate-900 translate-x-0.5' : 'text-slate-400'
                        }`}
                      />
                    </div>
                    <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">{role.tagline}</p>
                  </button>
                );
              })}
            </div>

            {/* Live Morphed Workspace Preview */}
            <div className="lg:col-span-7 flex">
              <div
                className={`w-full rounded-2xl border p-6 sm:p-8 flex flex-col justify-between gap-6 transition-colors duration-200 ${hoveredRole.surfaceClass}`}
              >
                <div className="space-y-6">
                  <div className="flex items-center justify-between gap-4 pb-4 border-b border-current/10">
                    <div>
                      <p className={`text-xs font-semibold ${hoveredRole.accentLabel}`}>
                        {hoveredRole.sidebarLabel}
                      </p>
                      <h3 className="font-display text-xl font-bold mt-0.5">{hoveredRole.headline}</h3>
                    </div>
                    <button
                      onClick={() => onNavigate(hoveredRole.route)}
                      className="px-3.5 py-2 rounded-lg bg-slate-900 text-white hover:bg-slate-800 text-xs font-semibold whitespace-nowrap shrink-0"
                    >
                      Enter {hoveredRole.title.split(' ')[0]} Portal
                    </button>
                  </div>

                  {/* Role Navigation Mock Strip */}
                  <div className="flex flex-wrap gap-3 text-xs font-medium opacity-80">
                    {hoveredRole.navItems.map((item) => (
                      <span key={item} className="whitespace-nowrap">
                        {item}
                      </span>
                    ))}
                  </div>

                  {/* Metrics Grid */}
                  <div className="grid grid-cols-3 gap-4">
                    {hoveredRole.kpis.map((kpi) => (
                      <div
                        key={kpi.label}
                        className="p-4 rounded-xl bg-black/[0.04] border border-current/10"
                      >
                        <p className="text-xs opacity-70 truncate">{kpi.label}</p>
                        <p className="font-display text-2xl font-bold font-mono tabular-nums mt-1">
                          {kpi.value}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Live Activity Rows */}
                <div className="pt-4 border-t border-current/10 space-y-2.5">
                  <p className="text-xs font-semibold opacity-75">{hoveredRole.panelTitle}</p>
                  {hoveredRole.rows.map((row) => (
                    <div
                      key={row.primary}
                      className="flex items-center justify-between gap-4 text-sm py-1.5"
                    >
                      <span className="font-medium truncate">{row.primary}</span>
                      <span className={`text-xs font-mono shrink-0 ${hoveredRole.accentLabel}`}>
                        {row.secondary}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== SECTION 5: AI EDUCATION PLATFORM ==================== */}
      <section id="ai-platform" className="py-24 bg-[#070B16] text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-6 space-y-14">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-semibold text-sky-400">AI Education Platform</p>
            <h2
              className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-white"
              style={{ textWrap: 'balance' }}
            >
              Retrieval-Augmented Learning Grounded in Your Own Curriculum
            </h2>
            <p className="text-base text-slate-300 leading-relaxed">
              Every uploaded lecture note, textbook PDF, syllabus, and past examination paper feeds a tenant-isolated vector pipeline powering five academic AI capabilities.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-2">
              {AI_MODULES.map((mod) => {
                const active = mod.id === activeAi.id;
                return (
                  <button
                    key={mod.id}
                    onClick={() => setActiveAiId(mod.id)}
                    className={`w-full text-left p-4 rounded-xl border transition-colors flex items-center gap-3.5 ${
                      active
                        ? 'bg-slate-900 border-sky-500 text-white'
                        : 'bg-transparent border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                        active ? 'bg-sky-500 text-slate-950' : 'bg-slate-900 text-sky-400'
                      }`}
                    >
                      {mod.icon}
                    </div>
                    <div className="min-w-0">
                      <p className="font-display font-bold text-sm">{mod.name}</p>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="lg:col-span-7 bg-slate-900/70 border border-slate-800 rounded-2xl p-8 space-y-6">
              <div className="space-y-2">
                <p className="text-xs font-semibold text-sky-400">{activeAi.name}</p>
                <h3 className="font-display text-2xl font-extrabold text-white tracking-tight">
                  {activeAi.headline}
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed">{activeAi.description}</p>
              </div>

              {/* Animated Vector Flow Strip */}
              <div className="py-4 border-y border-slate-800 grid grid-cols-3 gap-4 text-xs">
                <div>
                  <p className="text-slate-400">01. Ingestion</p>
                  <p className="font-semibold text-white mt-1">PDF, DOCX, Past Papers</p>
                </div>
                <div>
                  <p className="text-slate-400">02. Indexing</p>
                  <p className="font-semibold text-sky-300 mt-1">Tenant Vector Store</p>
                </div>
                <div>
                  <p className="text-slate-400">03. Synthesis</p>
                  <p className="font-semibold text-white mt-1">{activeAi.stageTitle}</p>
                </div>
              </div>

              <div className="space-y-3">
                {activeAi.bullets.map((line) => (
                  <div key={line} className="flex items-start gap-3 text-sm text-slate-200">
                    <span className="font-mono text-xs text-sky-400 mt-0.5">—</span>
                    <span>{line}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== SECTION 6: MULTI CAMPUS MANAGEMENT ==================== */}
      <section id="multi-campus" className="py-24 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-6 space-y-12">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-semibold text-sky-700">Multi-Campus Isolation</p>
              <h2
                className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight"
                style={{ textWrap: 'balance' }}
              >
                Separate Users, Campuses, and Data per Organization
              </h2>
              <p className="text-base text-slate-600 leading-relaxed">
                Switch between sample multi-campus organizations to see how a single root institution partitions Campus A, Campus B, and Campus C with zero cross-organization access.
              </p>
            </div>

            {/* Interactive Tenant Selector */}
            <div className="flex flex-wrap gap-1.5 p-1 bg-slate-100 rounded-xl border border-slate-200">
              {institutions.slice(0, 4).map((inst) => (
                <button
                  key={inst.id}
                  onClick={() => setSelectedCampusInstId(inst.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    activeCampusInst.id === inst.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {inst.shortCode}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 sm:p-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              {/* Root Organization Node */}
              <div className="lg:col-span-5 bg-slate-950 text-white rounded-xl p-6 space-y-3">
                <div className="flex items-center gap-3">
                  <Building2 className="w-5 h-5 text-amber-400 shrink-0" />
                  <span className="text-xs font-medium text-amber-400">{activeCampusInst.type}</span>
                </div>
                <h3 className="font-display text-xl font-bold">{activeCampusInst.name}</h3>
                <p className="text-xs text-slate-400">
                  Headquarters: {activeCampusInst.city} · Isolated Tenant ID:{' '}
                  <span className="font-mono text-slate-200">{activeCampusInst.id}</span>
                </p>
                <div className="pt-3 border-t border-slate-800 text-xs text-slate-300 flex items-center justify-between">
                  <span>Campus Branches</span>
                  <span className="font-mono font-bold tabular-nums">
                    {activeCampusInst.campuses.length} Active
                  </span>
                </div>
              </div>

              {/* Branch Connector + Campus Nodes */}
              <div className="lg:col-span-7 space-y-3">
                {activeCampusInst.campuses.map((campus, idx) => (
                  <div
                    key={campus.id}
                    className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <GitBranch className="w-4 h-4 text-sky-700 shrink-0" />
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-slate-900 truncate">{campus.name}</p>
                        <p className="text-xs text-slate-500">
                          {campus.city} · Dedicated Campus Directory & Biometrics
                        </p>
                      </div>
                    </div>
                    <div className="text-xs font-mono text-slate-500 shrink-0 tabular-nums">
                      Node {idx + 1} · Data Isolated
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== SECTION 7: PORTAL ACCESS & INSTITUTION ONBOARDING ==================== */}
      <section id="portals" className="py-24 bg-slate-50">
        <div className="max-w-7xl mx-auto px-6 space-y-12">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-semibold text-sky-700">Portal Access</p>
              <h2
                className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight"
                style={{ textWrap: 'balance' }}
              >
                Institution-Controlled Portal Directory
              </h2>
              <p className="text-base text-slate-600">
                Sign in with credentials issued by your University Administrator. Public self-registration is disabled across all campus roles.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                onClick={() => onNavigate('/request-access')}
                className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold whitespace-nowrap"
              >
                Request Institution Access
              </button>
              <button
                onClick={() => onNavigate('/book-demo')}
                className="px-4 py-2.5 bg-white border border-slate-200 hover:border-slate-400 text-slate-900 rounded-xl text-xs font-semibold whitespace-nowrap"
              >
                Book Demo
              </button>
              <button
                onClick={() => onNavigate('/contact-sales')}
                className="px-4 py-2.5 bg-white border border-slate-200 hover:border-slate-400 text-slate-700 rounded-xl text-xs font-semibold whitespace-nowrap"
              >
                Contact Sales
              </button>
            </div>
          </div>

          <PortalAccessGrid onNavigate={(path) => onNavigate(path)} />
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <span className="font-display font-bold text-slate-900">Orasoft Cloud</span>
          <span>Multi-Tenant University ERP, Academic & AI Learning Platform</span>
          <div className="flex flex-wrap items-center gap-5">
            <button
              onClick={() => onNavigate('/request-access')}
              className="font-semibold text-slate-700 hover:text-slate-900"
            >
              Request Institution Access
            </button>
            <button
              onClick={() => onNavigate('/book-demo')}
              className="font-semibold text-slate-700 hover:text-slate-900"
            >
              Book Demo
            </button>
            <button
              onClick={() => onNavigate('/contact-sales')}
              className="font-semibold text-slate-700 hover:text-slate-900"
            >
              Contact Sales
            </button>
            <button
              onClick={() => onNavigate('/super-admin')}
              className="font-semibold text-sky-700 hover:text-sky-900"
            >
              Platform Super Admin
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};

interface PortalSelectionPageProps {
  onNavigate: (path: string) => void;
}

export const PortalSelectionPage: React.FC<PortalSelectionPageProps> = ({ onNavigate }) => {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <PublicTopBar onNavigate={onNavigate} currentPath="/portals" />

      <main className="flex-1 w-full max-w-7xl mx-auto px-6 py-16 space-y-12">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl space-y-2">
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
              Institution Portal Directory
            </h1>
            <p className="text-base text-slate-600">
              Select your verified campus role to sign in. Accounts for Students, Teachers, and Staff are provisioned exclusively by authorized University Administrators.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              onClick={() => onNavigate('/request-access')}
              className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-semibold whitespace-nowrap"
            >
              Request Institution Access
            </button>
            <button
              onClick={() => onNavigate('/book-demo')}
              className="px-4 py-2.5 bg-white border border-slate-200 hover:border-slate-400 text-slate-900 rounded-xl text-xs font-semibold whitespace-nowrap"
            >
              Book Demo
            </button>
            <button
              onClick={() => onNavigate('/contact-sales')}
              className="px-4 py-2.5 bg-white border border-slate-200 hover:border-slate-400 text-slate-700 rounded-xl text-xs font-semibold whitespace-nowrap"
            >
              Contact Sales
            </button>
          </div>
        </div>

        <PortalAccessGrid onNavigate={(path) => onNavigate(path)} />

        <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="font-display text-base font-bold text-slate-900">
              Platform Super Admin Governance
            </p>
            <p className="text-xs text-slate-600 mt-0.5">
              Authorized platform operators review university accreditation applications and manage active institutional tenants.
            </p>
          </div>
          <button
            onClick={() => onNavigate('/super-admin')}
            className="px-4 py-2.5 bg-sky-600 hover:bg-sky-700 text-white rounded-xl text-xs font-semibold whitespace-nowrap shrink-0"
          >
            Platform Super Admin Login
          </button>
        </div>
      </main>
    </div>
  );
};
