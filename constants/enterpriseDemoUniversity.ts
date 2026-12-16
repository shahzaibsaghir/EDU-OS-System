import {
  AcademicTask,
  AttendanceHubDevice,
  AttendanceRecord,
  AutomatedNotification,
  CameraAssignment,
  CameraDevice,
  CameraHealthLog,
  Certificate,
  ClassroomAnnouncement,
  ClassroomGradeEntry,
  ClassroomMaterialItem,
  Course,
  FeeRecord,
  InstituteEvent,
  Institution,
  LeaveRequest,
  LiveClass,
  Payroll,
  Subject,
  TimetableEntry,
  UniversityChatChannel,
  UniversityChatMessage,
  User,
} from '../types';

export const DEMO_UNIV_ID = 'veritas-univ';

export interface SeedKbDocInput {
  id: string;
  institutionId: string;
  fileName: string;
  fileType: string;
  materialCategory: 'course_material' | 'lecture_notes' | 'past_paper' | 'syllabus' | 'study_guide';
  courseId: string;
  subjectId?: string;
  uploadedBy: string;
  uploadedByName: string;
  uploadDate: string;
  textPreview: string;
  fullText: string;
  chunks: Array<{
    id: string;
    chunkIndex: number;
    text: string;
  }>;
}

export interface EnterpriseDemoUniversityBundle {
  institution: Institution;
  courses: Course[];
  subjects: Subject[];
  teachers: User[];
  students: User[];
  parents: User[];
  adminAndStaff: User[];
  timetable: TimetableEntry[];
  attendance: AttendanceRecord[];
  notifications: AutomatedNotification[];
  events: InstituteEvent[];
  chatChannels: UniversityChatChannel[];
  chatMessages: UniversityChatMessage[];
  academicTasks: AcademicTask[];
  classroomAnnouncements: ClassroomAnnouncement[];
  classroomMaterials: ClassroomMaterialItem[];
  classroomGrades: ClassroomGradeEntry[];
  liveClasses: LiveClass[];
  fees: FeeRecord[];
  payrolls: Payroll[];
  leaveRequests: LeaveRequest[];
  certificates: Certificate[];
  knowledgeDocuments: SeedKbDocInput[];
  attendanceHubs: AttendanceHubDevice[];
  cameras: CameraDevice[];
  cameraAssignments: CameraAssignment[];
  cameraHealthLogs: CameraHealthLog[];
}

const FIRST_NAMES = [
  'Aarav', 'Zainab', 'Hamza', 'Ayesha', 'Bilal', 'Fatima', 'Usman', 'Hira', 'Saad', 'Mariam',
  'Omar', 'Sana', 'Hassan', 'Noor', 'Ali', 'Amna', 'Ibrahim', 'Mahnoor', 'Tariq', 'Laiba',
  'Danish', 'Anum', 'Fawad', 'Iqra', 'Salman', 'Khadija', 'Raza', 'Mehwish', 'Kamran', 'Sidra',
  'Farhan', 'Hafsa', 'Waqas', 'Zoya', 'Taimoor', 'Sadia', 'Noman', 'Rabia', 'Shahzaib', 'Eman',
];

const LAST_NAMES = [
  'Qureshi', 'Siddiqui', 'Malik', 'Khan', 'Tariq', 'Ahmed', 'Farooq', 'Javed', 'Raza', 'Mehmood',
  'Chaudhry', 'Butt', 'Sheikh', 'Hashmi', 'Abbasi', 'Mirza', 'Niazi', 'Bukhari', 'Gillani', 'Dar',
  'Aslam', 'Mansoor', 'Akhtar', 'Zafar', 'Naqvi',
];

const GUARDIAN_FIRST_NAMES = [
  'Muhammad', 'Khalid', 'Nadeem', 'Shafiq', 'Imran', 'Ashraf', 'Waheed', 'Jamil', 'Saeed', 'Anwar',
  'Nasir', 'Rauf', 'Arshad', 'Saleem', 'Zaheer', 'Azhar', 'Muneer', 'Bashir', 'Majid', 'Latif',
];

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const TIME_SLOTS: Array<{ start: string; end: string }> = [
  { start: '08:30', end: '09:50' },
  { start: '10:00', end: '11:20' },
  { start: '11:30', end: '12:50' },
  { start: '13:30', end: '14:50' },
  { start: '15:00', end: '16:20' },
];

export function buildEnterpriseDemoUniversity(): EnterpriseDemoUniversityBundle {
  const campuses = [
    { id: 'ver-main', name: 'Campus A · Johar Flagship Campus', city: 'Lahore' },
    { id: 'ver-eng', name: 'Campus B · North Engineering Complex', city: 'Lahore' },
    { id: 'ver-city', name: 'Campus C · Gulberg Business Center', city: 'Lahore' },
  ];

  // 3 Faculties
  const faculties = [
    {
      id: 'fac-ver-comp',
      name: 'Faculty of Computing & Artificial Intelligence',
      code: 'FCAI',
      campusId: 'ver-main',
      deanName: 'Dr. Tariq Mehmood',
    },
    {
      id: 'fac-ver-eng',
      name: 'Faculty of Engineering & Applied Sciences',
      code: 'FEAS',
      campusId: 'ver-eng',
      deanName: 'Prof. Dr. Sadia Qureshi',
    },
    {
      id: 'fac-ver-mgmt',
      name: 'Faculty of Business & Quantitative Studies',
      code: 'FBQS',
      campusId: 'ver-city',
      deanName: 'Dr. Kamran Haider',
    },
  ];

  // 5 Departments across the 3 Faculties
  const departments = [
    {
      id: 'dept-ver-cs',
      facultyId: 'fac-ver-comp',
      name: 'Department of Computer Science',
      code: 'CS',
      headName: 'Dr. Ayesha Bukhari',
    },
    {
      id: 'dept-ver-ai',
      facultyId: 'fac-ver-comp',
      name: 'Department of Artificial Intelligence & Data Science',
      code: 'AI',
      headName: 'Dr. Usman Gillani',
    },
    {
      id: 'dept-ver-se',
      facultyId: 'fac-ver-eng',
      name: 'Department of Software & Systems Engineering',
      code: 'SE',
      headName: 'Engr. Salman Hashmi',
    },
    {
      id: 'dept-ver-ee',
      facultyId: 'fac-ver-eng',
      name: 'Department of Electrical & Embedded Systems',
      code: 'EE',
      headName: 'Dr. Farhan Abbasi',
    },
    {
      id: 'dept-ver-ba',
      facultyId: 'fac-ver-mgmt',
      name: 'Department of Business Analytics & Finance',
      code: 'BAF',
      headName: 'Dr. Nadia Mansoor',
    },
  ];

  // 1 University
  const institution: Institution = {
    id: DEMO_UNIV_ID,
    name: 'Veritas National University',
    shortCode: 'VERITAS',
    type: 'Public University',
    city: 'Lahore',
    officialDomain: 'veritas.edu.pk',
    status: 'active',
    campuses,
    faculties,
    departments,
    subscription: {
      plan: 'Enterprise Multi-Campus',
      billingCycle: 'Annual',
      status: 'active',
      maxStudents: 5000,
      maxCampuses: 5,
      monthlyFeeUsd: 1490,
      renewalDate: '2027-09-01',
      aiSuiteEnabled: true,
      biometricsEnabled: true,
    },
  };

  // 20 Courses (4 per Department across 5 Departments)
  const courseDefs: Array<{
    id: string;
    code: string;
    title: string;
    departmentId: string;
    facultyId: string;
    campusId: string;
    programLevel: string;
    semesters: string[];
    outline: string;
  }> = [
    // Dept 1: CS (4)
    { id: 'VER-BSCS', code: 'BS-CS', title: 'BS Computer Science', departmentId: 'dept-ver-cs', facultyId: 'fac-ver-comp', campusId: 'ver-main', programLevel: 'Undergraduate (4 Years)', semesters: ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'], outline: 'Core algorithms, compilers, database engines, operating systems, and distributed computing.' },
    { id: 'VER-BSDS', code: 'BS-DS', title: 'BS Data Science', departmentId: 'dept-ver-cs', facultyId: 'fac-ver-comp', campusId: 'ver-main', programLevel: 'Undergraduate (4 Years)', semesters: ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'], outline: 'Statistical inference, data warehousing, big data pipelines, and predictive modeling.' },
    { id: 'VER-BSCYB', code: 'BS-CYB', title: 'BS Cybersecurity', departmentId: 'dept-ver-cs', facultyId: 'fac-ver-comp', campusId: 'ver-main', programLevel: 'Undergraduate (4 Years)', semesters: ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'], outline: 'Cryptography, network defense, application security, and digital forensics.' },
    { id: 'VER-MSCS', code: 'MS-CS', title: 'MS Computer Science', departmentId: 'dept-ver-cs', facultyId: 'fac-ver-comp', campusId: 'ver-main', programLevel: 'Graduate (2 Years)', semesters: ['1st', '2nd', '3rd', '4th'], outline: 'Advanced theory of computation, distributed consensus, and research thesis.' },

    // Dept 2: AI (4)
    { id: 'VER-BSAI', code: 'BS-AI', title: 'BS Artificial Intelligence', departmentId: 'dept-ver-ai', facultyId: 'fac-ver-comp', campusId: 'ver-main', programLevel: 'Undergraduate (4 Years)', semesters: ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'], outline: 'Machine learning, deep neural architectures, computer vision, and natural language processing.' },
    { id: 'VER-BSROB', code: 'BS-ROB', title: 'BS Robotics & Autonomous Systems', departmentId: 'dept-ver-ai', facultyId: 'fac-ver-comp', campusId: 'ver-main', programLevel: 'Undergraduate (4 Years)', semesters: ['1st', '2nd', '3rd', '4th', '5th', '6th'], outline: 'Kinematics, SLAM navigation, reinforcement learning, and sensor fusion.' },
    { id: 'VER-MSAI', code: 'MS-AI', title: 'MS Artificial Intelligence', departmentId: 'dept-ver-ai', facultyId: 'fac-ver-comp', campusId: 'ver-main', programLevel: 'Graduate (2 Years)', semesters: ['1st', '2nd', '3rd', '4th'], outline: 'Foundation models, retrieval-augmented generation, and multimodal reasoning.' },
    { id: 'VER-PGDAI', code: 'PGD-ML', title: 'Postgraduate Diploma in Applied ML', departmentId: 'dept-ver-ai', facultyId: 'fac-ver-comp', campusId: 'ver-main', programLevel: 'Postgraduate Diploma', semesters: ['1st', '2nd'], outline: 'MLOps deployment, vector search architectures, and production model evaluation.' },

    // Dept 3: SE (4)
    { id: 'VER-BSSE', code: 'BS-SE', title: 'BS Software Engineering', departmentId: 'dept-ver-se', facultyId: 'fac-ver-eng', campusId: 'ver-eng', programLevel: 'Undergraduate (4 Years)', semesters: ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'], outline: 'Software architecture, automated testing, cloud microservices, and agile engineering.' },
    { id: 'VER-BSCE', code: 'BS-CE', title: 'BS Cloud & DevOps Engineering', departmentId: 'dept-ver-se', facultyId: 'fac-ver-eng', campusId: 'ver-eng', programLevel: 'Undergraduate (4 Years)', semesters: ['1st', '2nd', '3rd', '4th', '5th', '6th'], outline: 'Container orchestration, infrastructure-as-code, observability, and SRE practices.' },
    { id: 'VER-BSMOB', code: 'BS-MOB', title: 'BS Mobile & Interactive Systems', departmentId: 'dept-ver-se', facultyId: 'fac-ver-eng', campusId: 'ver-eng', programLevel: 'Undergraduate (4 Years)', semesters: ['1st', '2nd', '3rd', '4th'], outline: 'Cross-platform mobile apps, offline-first synchronization, and human-computer interaction.' },
    { id: 'VER-MSSE', code: 'MS-SE', title: 'MS Software Engineering', departmentId: 'dept-ver-se', facultyId: 'fac-ver-eng', campusId: 'ver-eng', programLevel: 'Graduate (2 Years)', semesters: ['1st', '2nd', '3rd', '4th'], outline: 'Formal verification, enterprise scalability, and software quality assurance.' },

    // Dept 4: EE (4)
    { id: 'VER-BSEE', code: 'BS-EE', title: 'BS Electrical Engineering', departmentId: 'dept-ver-ee', facultyId: 'fac-ver-eng', campusId: 'ver-eng', programLevel: 'Undergraduate (4 Years)', semesters: ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'], outline: 'Circuit analysis, power systems, electromagnetics, and control theory.' },
    { id: 'VER-BSIOT', code: 'BS-IOT', title: 'BS Embedded & IoT Engineering', departmentId: 'dept-ver-ee', facultyId: 'fac-ver-eng', campusId: 'ver-eng', programLevel: 'Undergraduate (4 Years)', semesters: ['1st', '2nd', '3rd', '4th', '5th', '6th'], outline: 'Microcontroller firmware, RTOS, edge biometric terminals, and wireless telemetry.' },
    { id: 'VER-BSVLSI', code: 'BS-VLSI', title: 'BS VLSI & Computer Hardware', departmentId: 'dept-ver-ee', facultyId: 'fac-ver-eng', campusId: 'ver-eng', programLevel: 'Undergraduate (4 Years)', semesters: ['1st', '2nd', '3rd', '4th'], outline: 'Digital logic design, Verilog HDL, FPGA prototyping, and ASIC verification.' },
    { id: 'VER-MSEE', code: 'MS-EE', title: 'MS Electrical & Control Systems', departmentId: 'dept-ver-ee', facultyId: 'fac-ver-eng', campusId: 'ver-eng', programLevel: 'Graduate (2 Years)', semesters: ['1st', '2nd', '3rd', '4th'], outline: 'Smart grids, digital signal processing, and adaptive control.' },

    // Dept 5: BAF (4)
    { id: 'VER-BBA', code: 'BBA', title: 'Bachelor of Business Administration', departmentId: 'dept-ver-ba', facultyId: 'fac-ver-mgmt', campusId: 'ver-city', programLevel: 'Undergraduate (4 Years)', semesters: ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'], outline: 'Strategic management, corporate finance, marketing analytics, and supply chains.' },
    { id: 'VER-BSBA', code: 'BS-BA', title: 'BS Business Analytics', departmentId: 'dept-ver-ba', facultyId: 'fac-ver-mgmt', campusId: 'ver-city', programLevel: 'Undergraduate (4 Years)', semesters: ['1st', '2nd', '3rd', '4th', '5th', '6th'], outline: 'Econometrics, SQL business intelligence, optimization, and decision modeling.' },
    { id: 'VER-BSFIN', code: 'BS-FIN', title: 'BS FinTech & Accounting', departmentId: 'dept-ver-ba', facultyId: 'fac-ver-mgmt', campusId: 'ver-city', programLevel: 'Undergraduate (4 Years)', semesters: ['1st', '2nd', '3rd', '4th', '5th', '6th'], outline: 'Financial reporting, digital payment rails, risk modeling, and audit compliance.' },
    { id: 'VER-MBA', code: 'MBA', title: 'Master of Business Administration', departmentId: 'dept-ver-ba', facultyId: 'fac-ver-mgmt', campusId: 'ver-city', programLevel: 'Graduate (2 Years)', semesters: ['1st', '2nd', '3rd', '4th'], outline: 'Executive leadership, venture finance, organizational economics, and global operations.' },
  ];

  const courses: Course[] = courseDefs.map((c) => ({
    id: c.id,
    institutionId: DEMO_UNIV_ID,
    facultyId: c.facultyId,
    departmentId: c.departmentId,
    programLevel: c.programLevel,
    semesters: c.semesters,
    title: c.title,
    code: c.code,
    syllabusOutline: c.outline,
  }));

  // 50 Subjects (3 subjects for first 10 courses = 30, + 2 subjects for next 10 courses = 20 -> exact 50 subjects)
  const subjectTitlePool: Record<string, string[]> = {
    'VER-BSCS': ['Data Structures & Algorithms', 'Relational Database Systems', 'Operating Systems & Concurrency'],
    'VER-BSDS': ['Probability & Statistical Inference', 'Data Warehousing & ETL', 'Applied Predictive Modeling'],
    'VER-BSCYB': ['Applied Cryptography', 'Network Penetration & Defense', 'Digital Forensics & Incident Response'],
    'VER-MSCS': ['Advanced Algorithms & Complexity', 'Distributed Consensus Protocols', 'Formal Verification Methods'],
    'VER-BSAI': ['Supervised Machine Learning', 'Deep Neural Networks', 'Natural Language Processing'],
    'VER-BSROB': ['Robot Kinematics & Control', 'SLAM & Computer Vision', 'Reinforcement Learning'],
    'VER-MSAI': ['Large Language & Foundation Models', 'Retrieval-Augmented Generation', 'Multimodal Perception'],
    'VER-PGDAI': ['Production MLOps Pipelines', 'Vector Indexing & Similarity Search', 'Model Evaluation & Governance'],
    'VER-BSSE': ['Software Architecture & Design Patterns', 'Automated Testing & QA', 'Microservices & Cloud APIs'],
    'VER-BSCE': ['Kubernetes & Container Orchestration', 'Infrastructure as Code', 'Site Reliability Engineering'],
    'VER-BSMOB': ['Cross-Platform Mobile Engineering', 'Offline-First Client Persistence'],
    'VER-MSSE': ['Enterprise Systems Architecture', 'Empirical Software Engineering'],
    'VER-BSEE': ['Linear Circuit Analysis', 'Power Electronics & Smart Grids'],
    'VER-BSIOT': ['ARM Microcontroller Firmware', 'Real-Time Operating Systems (RTOS)'],
    'VER-BSVLSI': ['Digital Logic & Verilog HDL', 'FPGA System Prototyping'],
    'VER-MSEE': ['Adaptive Control Theory', 'Digital Signal Processing'],
    'VER-BBA': ['Organizational Behavior & Strategy', 'Principles of Marketing'],
    'VER-BSBA': ['Business Intelligence & SQL Analytics', 'Operations Research & Optimization'],
    'VER-BSFIN': ['Corporate Financial Reporting', 'Digital Payments & Quantitative Risk'],
    'VER-MBA': ['Executive Financial Management', 'Global Supply Chain Strategy'],
  };

  const subjects: Subject[] = [];
  let subjSeq = 1;
  for (const c of courseDefs) {
    const titles = subjectTitlePool[c.id] || [];
    titles.forEach((title, idx) => {
      const semNum = idx + 1;
      const semLabel = semNum === 1 ? '1st' : semNum === 2 ? '2nd' : '3rd';
      subjects.push({
        id: `ver-subj-${String(subjSeq).padStart(2, '0')}`,
        institutionId: DEMO_UNIV_ID,
        departmentId: c.departmentId,
        courseId: c.id,
        title,
        code: `${c.code.replace('-', '')}-${100 + (idx + 1) * 101}`,
        semester: semLabel,
        courseOutline: `Comprehensive syllabus for ${title} (${c.title}) covering core theory, lab exercises, and midterm/final assessments.`,
      });
      subjSeq++;
    });
  }

  // 25 Teachers (5 per Department across 5 Departments)
  const teachers: User[] = [];
  for (let i = 0; i < 25; i++) {
    const dept = departments[Math.floor(i / 5)];
    const faculty = faculties.find((f) => f.id === dept.facultyId)!;
    const deptCourses = courses.filter((c) => c.departmentId === dept.id);
    const primaryCourse = deptCourses[i % deptCourses.length];
    const fn = FIRST_NAMES[(i * 3) % FIRST_NAMES.length];
    const ln = LAST_NAMES[(i * 5) % LAST_NAMES.length];
    const titlePrefix = i % 3 === 0 ? 'Dr.' : i % 2 === 0 ? 'Prof.' : 'Engr.';
    const num = String(i + 1).padStart(2, '0');
    teachers.push({
      id: `ver-tch-${num}`,
      institutionId: DEMO_UNIV_ID,
      campusId: faculty.campusId,
      facultyId: faculty.id,
      departmentId: dept.id,
      name: `${titlePrefix} ${fn} ${ln}`,
      email: `${fn.toLowerCase()}.${ln.toLowerCase()}.${num}@veritas.edu.pk`,
      role: 'teacher',
      password: 'teacher123',
      rollNo: `VER-FAC-${num}`,
      course: primaryCourse.id,
      phone: `+92301550${String(1000 + i).slice(-4)}`,
      profileComplete: true,
      status: 'active',
    });
  }

  // 1 University Admin + 2 Staff members for complete portal testing
  const adminAndStaff: User[] = [
    {
      id: 'admin-veritas-univ',
      institutionId: DEMO_UNIV_ID,
      campusId: 'ver-main',
      name: 'VERITAS University Admin',
      email: 'admin@veritas.edu.pk',
      rollNo: 'admin',
      role: 'admin',
      password: 'admin123',
      phone: '+923008001001',
      profileComplete: true,
      status: 'active',
    },
    {
      id: 'ver-stf-01',
      institutionId: DEMO_UNIV_ID,
      campusId: 'ver-main',
      facultyId: 'fac-ver-comp',
      departmentId: 'dept-ver-cs',
      name: 'Imran Ashraf (Registrar Operations)',
      email: 'registrar.ops@veritas.edu.pk',
      rollNo: 'VER-STF-01',
      role: 'staff',
      password: 'staff123',
      phone: '+923008001011',
      profileComplete: true,
      status: 'active',
    },
    {
      id: 'ver-stf-02',
      institutionId: DEMO_UNIV_ID,
      campusId: 'ver-eng',
      facultyId: 'fac-ver-eng',
      departmentId: 'dept-ver-se',
      name: 'Sadia Latif (Campus Security & Attendance)',
      email: 'campus.gate@veritas.edu.pk',
      rollNo: 'VER-STF-02',
      role: 'staff',
      password: 'staff123',
      phone: '+923008001012',
      profileComplete: true,
      status: 'active',
    },
  ];

  // 200 Students (10 per Course across 20 Courses) + 200 Linked Parents (1 per Student)
  const students: User[] = [];
  const parents: User[] = [];
  for (let i = 0; i < 200; i++) {
    const courseDef = courseDefs[Math.floor(i / 10)];
    const seqNum = String(i + 1).padStart(3, '0');
    const fn = FIRST_NAMES[(i * 7 + 1) % FIRST_NAMES.length];
    const ln = LAST_NAMES[(i * 3 + 2) % LAST_NAMES.length];
    const gFn = GUARDIAN_FIRST_NAMES[(i * 3) % GUARDIAN_FIRST_NAMES.length];
    const stuId = `ver-stu-${seqNum}`;
    const stuRoll = `VER-2026-${seqNum}`;
    const parentPhone = `+92321770${String(1000 + i).slice(-4)}`;
    const parentEmail = `parent.${seqNum}@veritas.edu.pk`;
    const semIndex = i % courseDef.semesters.length;
    const semester = courseDef.semesters[semIndex];

    students.push({
      id: stuId,
      institutionId: DEMO_UNIV_ID,
      campusId: courseDef.campusId,
      facultyId: courseDef.facultyId,
      departmentId: courseDef.departmentId,
      name: `${fn} ${ln}`,
      email: `student.${seqNum}@veritas.edu.pk`,
      role: 'student',
      password: '123',
      rollNo: stuRoll,
      shift: i % 3 === 2 ? 'Evening' : 'Morning',
      course: courseDef.id,
      semester,
      phone: `+92333770${String(1000 + i).slice(-4)}`,
      parentPhone,
      parentEmail,
      fatherName: `${gFn} ${ln}`,
      motherName: `Mrs. ${ln}`,
      emergencyContact: parentPhone,
      parentPassword: 'parent123',
      courseStartDate: '2026-09-01',
      courseEndDate: '2030-06-30',
      profileComplete: true,
      status: 'active',
    });

    parents.push({
      id: `ver-par-${seqNum}`,
      institutionId: DEMO_UNIV_ID,
      campusId: courseDef.campusId,
      name: `${gFn} ${ln}`,
      email: parentEmail,
      role: 'parent',
      password: 'parent123',
      rollNo: `PAR-VER-${seqNum}`,
      phone: parentPhone,
      parentPhone,
      parentEmail,
      linkedStudentIds: [stuId],
      profileComplete: true,
      status: 'active',
    });
  }

  // 10 Timetable Entries Per Course (20 * 10 = 200 entries)
  const timetable: TimetableEntry[] = [];
  for (let cIdx = 0; cIdx < courseDefs.length; cIdx++) {
    const courseDef = courseDefs[cIdx];
    const courseSubjects = subjects.filter((s) => s.courseId === courseDef.id);
    const deptTeachers = teachers.filter((t) => t.departmentId === courseDef.departmentId);

    for (let slotIdx = 0; slotIdx < 10; slotIdx++) {
      const day = WEEKDAYS[slotIdx % WEEKDAYS.length];
      const timeSlot = TIME_SLOTS[Math.floor(slotIdx / WEEKDAYS.length) * 2 + (cIdx % 2)] || TIME_SLOTS[slotIdx % TIME_SLOTS.length];
      const subject = courseSubjects[slotIdx % courseSubjects.length];
      const teacher = deptTeachers[(cIdx + slotIdx) % deptTeachers.length];
      const roomPrefix = courseDef.departmentId.split('-')[2].toUpperCase();

      timetable.push({
        id: `tt-ver-${cIdx + 1}-${slotIdx + 1}`,
        institutionId: DEMO_UNIV_ID,
        campusId: courseDef.campusId,
        courseId: courseDef.id,
        subjectId: subject.id,
        teacherId: teacher.id,
        classroom: `Block-${roomPrefix} Room ${101 + (cIdx % 4) * 10 + (slotIdx % 3)}`,
        day,
        startTime: timeSlot.start,
        endTime: timeSlot.end,
      });
    }
  }

  // Sample Attendance Records (Today + Past 3 Days across Gates, Classrooms & Labs)
  const now = new Date();
  const isoDay = (offset: number) => {
    const d = new Date(now);
    d.setDate(d.getDate() + offset);
    return d.toISOString().split('T')[0];
  };
  const atTime = (dateStr: string, h: number, m: number) => {
    const d = new Date(`${dateStr}T00:00:00`);
    d.setHours(h, m, 0, 0);
    return d.toISOString();
  };
  const today = isoDay(0);
  const recentDays = [isoDay(-3), isoDay(-2), isoDay(-1), today];

  const attendance: AttendanceRecord[] = [];
  for (let dIdx = 0; dIdx < recentDays.length; dIdx++) {
    const dateStr = recentDays[dIdx];
    // Pick 25 students spread across all 20 courses per day -> ~150+ attendance records
    for (let sOffset = 0; sOffset < 25; sOffset++) {
      const stu = students[(sOffset * 8 + dIdx) % students.length];
      const courseSubjects = subjects.filter((s) => s.courseId === stu.course);
      const subj = courseSubjects[0];
      const deptTeachers = teachers.filter((t) => t.departmentId === stu.departmentId);
      const tch = deptTeachers[0];
      const isLate = sOffset % 7 === 0;
      const isEarlyExit = sOffset % 9 === 0;

      attendance.push({
        id: `ver-att-gate-${dIdx}-${stu.id}`,
        institutionId: DEMO_UNIV_ID,
        campusId: stu.campusId,
        userId: stu.id,
        date: dateStr,
        type: 'gate',
        entryTime: atTime(dateStr, isLate ? 8 : 8, isLate ? 44 : 10 + (sOffset % 15)),
        gateName: stu.campusId === 'ver-eng' ? 'North Engineering Gate' : 'Main Flagship Gate',
        locationName: stu.campusId === 'ver-eng' ? 'North Engineering Gate' : 'Main Flagship Gate',
        checkpointType: 'gate_entry',
        verificationConfidence: Number((95.2 + (sOffset % 4)).toFixed(1)),
        verificationMethod: sOffset % 5 === 0 ? 'qr_code' : 'facial_recognition',
        status: isLate ? 'late' : 'present',
      });

      if (subj) {
        attendance.push({
          id: `ver-att-cls-${dIdx}-${stu.id}`,
          institutionId: DEMO_UNIV_ID,
          campusId: stu.campusId,
          userId: stu.id,
          date: dateStr,
          type: 'class',
          courseId: stu.course,
          subjectId: subj.id,
          teacherId: tch?.id,
          teacherName: tch?.name,
          classroom: `Room ${stu.course?.replace('VER-', '')}-101`,
          timeSlot: '08:30 - 09:50',
          locationName: `Room ${stu.course?.replace('VER-', '')}-101`,
          checkpointType: 'classroom',
          checkInTime: atTime(dateStr, 8, 34 + (sOffset % 10)),
          verificationConfidence: Number((94.8 + (sOffset % 5)).toFixed(1)),
          verificationMethod: 'facial_recognition',
          status: 'present',
        });
      }

      if (isEarlyExit) {
        attendance.push({
          id: `ver-att-exit-${dIdx}-${stu.id}`,
          institutionId: DEMO_UNIV_ID,
          campusId: stu.campusId,
          userId: stu.id,
          date: dateStr,
          type: 'gate_exit',
          exitTime: atTime(dateStr, 11, 18),
          exitGate: 'South Campus Exit Gate',
          exitVerification: 'Attendance Hub',
          locationName: 'South Campus Exit Gate',
          checkpointType: 'gate_exit',
          verificationConfidence: 96.4,
          verificationMethod: 'facial_recognition',
          status: 'left-early',
        });
      }
    }
  }

  // Teacher & Staff daily check-ins (today)
  for (let tIdx = 0; tIdx < 10; tIdx++) {
    const tch = teachers[tIdx];
    attendance.push({
      id: `ver-att-tch-${tch.id}`,
      institutionId: DEMO_UNIV_ID,
      campusId: tch.campusId,
      userId: tch.id,
      date: today,
      type: 'checkpoint',
      locationName: 'Faculty Biometric Lounge',
      checkpointType: 'classroom',
      checkInTime: atTime(today, 8, 5 + tIdx),
      verificationConfidence: 98.1,
      verificationMethod: 'facial_recognition',
      status: 'present',
    });
  }

  // Sample Notifications (30 notifications across Parent & Student alerts)
  const notifications: AutomatedNotification[] = [];
  for (let i = 0; i < 30; i++) {
    const stu = students[i * 5];
    const alertTypes: Array<AutomatedNotification['alertType']> = [
      'gate_entry',
      'class_absence',
      'early_departure',
      'gate_exit',
      'absence',
    ];
    const alertType = alertTypes[i % alertTypes.length]!;
    const channel: AutomatedNotification['channel'] =
      i % 3 === 0 ? 'whatsapp' : i % 3 === 1 ? 'email' : 'in_app';

    const messages: Record<string, string> = {
      gate_entry: `VERITAS: ${stu.name} (${stu.rollNo}) entered Main Flagship Gate at 08:14 AM (97.4% confidence).`,
      class_absence: `VERITAS ALERT: ${stu.name} (${stu.rollNo}) entered campus but missed scheduled morning lecture in ${stu.course}.`,
      early_departure: `VERITAS EARLY EXIT: ${stu.name} (${stu.rollNo}) exited South Campus Exit Gate at 11:18 AM while afternoon labs remained scheduled.`,
      gate_exit: `VERITAS: ${stu.name} (${stu.rollNo}) safely exited campus via Main Exit Turnstile at 03:45 PM.`,
      absence: `VERITAS ABSENCE: ${stu.name} (${stu.rollNo}) has not recorded gate arrival by 08:50 AM.`,
    };

    notifications.push({
      id: `ver-notif-${String(i + 1).padStart(2, '0')}`,
      institutionId: DEMO_UNIV_ID,
      userId: stu.id,
      studentName: stu.name,
      recipientPhone: stu.parentPhone || stu.phone || '+923000000000',
      recipientEmail: stu.parentEmail || stu.email,
      channel,
      alertType,
      deliveryProvider:
        channel === 'whatsapp'
          ? 'WhatsApp Business Cloud'
          : channel === 'email'
          ? 'Veritas SMTP Relay'
          : 'Veritas Portal Dispatch',
      message: messages[alertType],
      timestamp: atTime(today, 8 + (i % 7), (i * 7) % 59),
      status: i % 4 === 0 ? 'sent' : 'delivered',
    });
  }

  // Academic Calendar Events, Chats, Tasks, Classroom Hub, Live Classes, Fees, Payroll, Leave & Certificates
  const events: InstituteEvent[] = [
    {
      id: 'evt-ver-midterm',
      institutionId: DEMO_UNIV_ID,
      campusId: 'ver-main',
      facultyId: 'fac-ver-comp',
      title: 'Fall Midterm Examination Week',
      date: isoDay(4),
      endDate: isoDay(9),
      description: 'Centralized midterm exams across FCAI, FEAS, and FBQS departments.',
      type: 'exam_week',
      blocksAttendance: false,
      createdBy: 'Veritas Registrar',
    },
    {
      id: 'evt-ver-holiday',
      institutionId: DEMO_UNIV_ID,
      title: 'National Iqbal Day Campus Holiday',
      date: isoDay(15),
      description: 'Public holiday closure. All automated gate/class absence triggers paused.',
      type: 'national_holiday',
      blocksAttendance: true,
      createdBy: 'University Admin',
    },
    {
      id: 'evt-ver-ai-conf',
      institutionId: DEMO_UNIV_ID,
      campusId: 'ver-main',
      facultyId: 'fac-ver-comp',
      title: 'Veritas AI & Embedded Robotics Colloquium',
      date: isoDay(2),
      description: 'Research showcase across CS, AI, SE, and EE student cohorts.',
      type: 'department_event',
      blocksAttendance: false,
      createdBy: 'Dean FCAI',
    },
  ];

  const chatChannels: UniversityChatChannel[] = [
    {
      id: 'ch-ver-announce',
      institutionId: DEMO_UNIV_ID,
      name: 'Veritas Official Announcements',
      type: 'announcement',
      description: 'Registrar notices, exam schedules, and campus security advisories.',
    },
    {
      id: 'ch-ver-bscs',
      institutionId: DEMO_UNIV_ID,
      name: 'BSCS Cohort Academic Hub',
      type: 'class_group',
      courseId: 'VER-BSCS',
      description: 'Algorithms, Database Systems & Operating Systems collaboration.',
    },
    {
      id: 'ch-ver-faculty',
      institutionId: DEMO_UNIV_ID,
      name: 'University Senate & Faculty Channel',
      type: 'faculty',
      facultyId: 'fac-ver-comp',
      description: 'Cross-department curriculum & grading coordination.',
    },
  ];

  const chatMessages: UniversityChatMessage[] = [
    {
      id: 'cmsg-ver-1',
      institutionId: DEMO_UNIV_ID,
      channelId: 'ch-ver-announce',
      senderId: 'admin-veritas-univ',
      senderName: 'Veritas Registrar Office',
      senderRole: 'admin',
      text: 'Midterm seating plans and AI Study Assistant Knowledge Base notes are live across all 20 degree programs.',
      timestamp: new Date(Date.now() - 3600000 * 4).toISOString(),
    },
    {
      id: 'cmsg-ver-2',
      institutionId: DEMO_UNIV_ID,
      channelId: 'ch-ver-bscs',
      senderId: teachers[0].id,
      senderName: teachers[0].name,
      senderRole: 'teacher',
      text: 'Updated BCNF Normalization & B+ Tree study guides have been uploaded to the AI Knowledge Base.',
      timestamp: new Date(Date.now() - 3600000 * 1.5).toISOString(),
    },
  ];

  const academicTasks: AcademicTask[] = [
    {
      id: 'task-ver-1',
      institutionId: DEMO_UNIV_ID,
      courseId: 'VER-BSCS',
      subjectId: subjects[0].id,
      departmentId: 'dept-ver-cs',
      teacherId: teachers[0].id,
      teacherName: teachers[0].name,
      title: 'Graph Shortest-Path & Dijkstra Complexity Lab',
      description: 'Benchmark priority-queue vs Fibonacci heap implementations on sparse graphs.',
      category: 'lab_task',
      dueDate: isoDay(3),
      maxMarks: 25,
      statusByStudent: { [students[0].id]: 'in_progress', [students[1].id]: 'pending' },
      createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
    },
    {
      id: 'task-ver-2',
      institutionId: DEMO_UNIV_ID,
      courseId: 'VER-BSAI',
      subjectId: subjects[12]?.id,
      departmentId: 'dept-ver-ai',
      teacherId: teachers[5].id,
      teacherName: teachers[5].name,
      title: 'Transformer Self-Attention Matrix Derivation',
      description: 'Submit annotated notebook verifying scaled dot-product gradients.',
      category: 'assignment',
      dueDate: isoDay(5),
      maxMarks: 30,
      statusByStudent: { [students[40].id]: 'pending' },
      createdAt: new Date(Date.now() - 86400000).toISOString(),
    },
  ];

  const classroomAnnouncements: ClassroomAnnouncement[] = [
    {
      id: 'cls-ann-ver-1',
      institutionId: DEMO_UNIV_ID,
      courseId: 'VER-BSCS',
      authorName: teachers[0].name,
      authorRole: 'teacher',
      text: 'Midterm syllabus covers Weeks 1–7. Use the AI Exam Prep Agent to generate practice drills from our uploaded Knowledge Base notes.',
      createdAt: new Date(Date.now() - 86400000).toISOString(),
    },
  ];

  const classroomMaterials: ClassroomMaterialItem[] = [
    {
      id: 'cls-mat-ver-1',
      institutionId: DEMO_UNIV_ID,
      courseId: 'VER-BSCS',
      subjectId: subjects[1].id,
      title: 'PostgreSQL Query Plans, MVCC & Isolation Levels Guide',
      description: 'Complete lecture handbook covering Serializability, B-Tree indexes, and WAL recovery.',
      topic: 'Database Systems',
      attachmentType: 'notes',
      postedBy: teachers[0].name,
      postedAt: new Date(Date.now() - 86400000 * 2).toISOString(),
    },
  ];

  const classroomGrades: ClassroomGradeEntry[] = [
    {
      id: 'cgr-ver-1',
      institutionId: DEMO_UNIV_ID,
      courseId: 'VER-BSCS',
      studentId: students[0].id,
      taskTitle: 'Quiz 1: Asymptotic Complexity',
      score: 19,
      maxScore: 20,
      gradedAt: isoDay(-4),
    },
  ];

  const liveClasses: LiveClass[] = [
    {
      id: 'meet-ver-1',
      institutionId: DEMO_UNIV_ID,
      campusId: 'ver-main',
      departmentId: 'dept-ver-cs',
      subjectId: subjects[0].id,
      teacherId: teachers[0].id,
      teacherName: teachers[0].name,
      title: 'BSCS Live Doubt Clearing: Trees & Dynamic Programming',
      course: 'VER-BSCS',
      sessionKind: 'online_class',
      scheduledDate: today,
      startTime: '17:00',
      endTime: '18:00',
      status: 'active',
      startedAt: new Date().toISOString(),
      meetLink: 'https://meet.google.com/veritas-bscs-live',
      attendanceSessionEnabled: true,
    },
  ];

  const fees: FeeRecord[] = students.slice(0, 20).map((s, idx) => ({
    id: `ver-fee-${idx + 1}`,
    institutionId: DEMO_UNIV_ID,
    studentId: s.id,
    amount: 45000,
    month: 'Fall 2026',
    status: idx % 4 === 0 ? 'pending' : 'paid',
    datePaid: idx % 4 === 0 ? undefined : isoDay(-5),
  }));

  const payrolls: Payroll[] = teachers.slice(0, 10).map((t, idx) => ({
    id: `ver-pay-${idx + 1}`,
    institutionId: DEMO_UNIV_ID,
    userId: t.id,
    amount: 185000 + idx * 5000,
    month: 'December 2026',
    status: idx % 5 === 0 ? 'pending' : 'paid',
    datePaid: idx % 5 === 0 ? undefined : isoDay(-2),
  }));

  const leaveRequests: LeaveRequest[] = [
    {
      id: 'ver-leave-1',
      institutionId: DEMO_UNIV_ID,
      userId: students[2].id,
      type: 'sick',
      startDate: isoDay(1),
      endDate: isoDay(2),
      reason: 'Medical appointment and recovery.',
      status: 'pending',
      appliedOn: today,
    },
    {
      id: 'ver-leave-2',
      institutionId: DEMO_UNIV_ID,
      userId: teachers[1].id,
      type: 'casual',
      startDate: isoDay(6),
      endDate: isoDay(6),
      reason: 'Attending National Computing Curriculum Review Workshop.',
      status: 'approved',
      appliedOn: isoDay(-1),
    },
  ];

  const certificates: Certificate[] = [
    {
      id: 'ver-cert-1',
      institutionId: DEMO_UNIV_ID,
      studentId: students[0].id,
      title: 'Dean’s Honor Roll Distinction — Fall 2026',
      issueDate: isoDay(-7),
      url: '#certificate-veritas-honor',
      description: 'Awarded for maintaining a 3.92 GPA in BS Computer Science.',
    },
  ];

  // Sample AI Knowledge Documents (10 rich documents across courses & categories -> 30 semantic chunks)
  const kbDocTemplates: Array<{
    id: string;
    fileName: string;
    fileType: string;
    materialCategory: SeedKbDocInput['materialCategory'];
    courseId: string;
    subjectId: string;
    teacherIdx: number;
    paragraphs: string[];
  }> = [
    {
      id: 'ver-kb-doc-01',
      fileName: 'Data_Structures_Algorithms_Handbook.pdf',
      fileType: 'PDF',
      materialCategory: 'course_material',
      courseId: 'VER-BSCS',
      subjectId: subjects[0].id,
      teacherIdx: 0,
      paragraphs: [
        'Module 1 — Asymptotic Analysis and Recurrence Relations: Time complexity bounds (Big-O, Omega, Theta) classify algorithm growth as input size n approaches infinity. Merge sort obeys T(n) = 2T(n/2) + O(n), resolving via the Master Theorem (Case 2) to Theta(n log n) worst-case time.',
        'Module 2 — Balanced Search Trees and Heaps: AVL trees enforce a strict height balance factor of -1, 0, or +1 using single (LL/RR) and double (LR/RL) rotations, guaranteeing O(log n) search, insert, and delete. Binary heaps maintain partial ordering inside contiguous arrays for O(log n) priority extraction.',
        'Module 3 — Graph Traversal and Shortest Paths: Breadth-First Search (BFS) computes unweighted shortest paths in O(V + E). Dijkstra algorithm solves single-source shortest paths on non-negative edge weights in O((V + E) log V) using a binary min-heap, while Bellman-Ford handles negative weights and detects negative cycles in O(VE).',
      ],
    },
    {
      id: 'ver-kb-doc-02',
      fileName: 'Relational_Databases_Normalization_ACID.pdf',
      fileType: 'PDF',
      materialCategory: 'lecture_notes',
      courseId: 'VER-BSCS',
      subjectId: subjects[1].id,
      teacherIdx: 1,
      paragraphs: [
        'Relational Normalization (1NF to BCNF): First Normal Form eliminates repeating groups and ensures atomic attributes. Second Normal Form removes partial dependencies on composite primary keys. Third Normal Form eliminates transitive dependencies, and Boyce-Codd Normal Form (BCNF) requires every non-trivial functional dependency X -> Y to have X as a superkey.',
        'Transactions and ACID Guarantees: Atomicity guarantees all-or-nothing execution via Write-Ahead Logging (WAL). Consistency preserves schema constraints. Isolation prevents dirty reads, non-repeatable reads, and phantom reads via Multi-Version Concurrency Control (MVCC) and Serializable Snapshot Isolation. Durability guarantees committed changes survive crashes.',
        'Indexing and Query Optimization: B+ Trees store sorted keys in internal nodes and doubly-linked data pointers in leaf pages for rapid range scans. Hash indexes accelerate exact equality lookups. PostgreSQL query planners evaluate sequential vs index scans using table statistics and cost estimation.',
      ],
    },
    {
      id: 'ver-kb-doc-03',
      fileName: 'Operating_Systems_Concurrency_VirtualMemory.pdf',
      fileType: 'PDF',
      materialCategory: 'study_guide',
      courseId: 'VER-BSCS',
      subjectId: subjects[2].id,
      teacherIdx: 2,
      paragraphs: [
        'Process Scheduling and Synchronization: Preemptive schedulers (Round Robin, Multi-Level Feedback Queue) balance CPU utilization and interactive latency. Race conditions occur when threads interleave critical sections unsafely; mutex locks, counting semaphores, and condition variables enforce mutual exclusion.',
        'Deadlock Conditions (Coffman): Deadlock requires four simultaneous conditions — Mutual Exclusion, Hold and Wait, No Preemption, and Circular Wait. Breaking any single condition (such as imposing total lock ordering) prevents deadlock structurally.',
        'Virtual Memory and Paging: Multi-level page tables translate virtual addresses to physical frames using a hardware Translation Lookaside Buffer (TLB). Page faults trigger OS frame replacement policies such as Clock / LRU approximation.',
      ],
    },
    {
      id: 'ver-kb-doc-04',
      fileName: 'Supervised_ML_Neural_Networks_Notes.pdf',
      fileType: 'PDF',
      materialCategory: 'lecture_notes',
      courseId: 'VER-BSAI',
      subjectId: subjects[12].id,
      teacherIdx: 5,
      paragraphs: [
        'Bias-Variance Tradeoff and Regularization: Underfitting reflects high bias from overly rigid hypotheses, while overfitting reflects high variance fitting training noise. Ridge (L2) and Lasso (L1) regularization penalize parameter magnitudes to improve out-of-sample generalization.',
        'Gradient Descent and Backpropagation: Multi-layer neural networks apply chain-rule differentiation backward from cross-entropy or MSE loss to weight matrices. Activation functions like ReLU and GELU mitigate vanishing gradients compared to saturating sigmoid units.',
        'Model Evaluation Metrics: Precision measures positive predictive accuracy TP/(TP+FP), Recall measures sensitivity TP/(TP+FN), and F1-Score provides their harmonic mean for imbalanced classification.',
      ],
    },
    {
      id: 'ver-kb-doc-05',
      fileName: 'RAG_Vector_Search_LLM_Systems.pdf',
      fileType: 'PDF',
      materialCategory: 'course_material',
      courseId: 'VER-MSAI',
      subjectId: subjects[19].id,
      teacherIdx: 6,
      paragraphs: [
        'Retrieval-Augmented Generation (RAG) Pipeline: Documents are segmented into overlapping semantic chunks (500-1000 characters), embedded into dense 768-dimensional vectors, and indexed using Hierarchical Navigable Small World (HNSW) cosine similarity structures for sub-10ms approximate nearest-neighbor retrieval.',
        'Hybrid Ranking and Grounding: Combining dense vector similarity (cosine distance) with lexical keyword overlap mitigates exact identifier misses (such as course codes or theorem names) while forcing grounded citations that prevent hallucination.',
        'Multi-Tenant Security in RAG: Every document and chunk table must scope vector RPC filters directly by verified institution_id so no cross-university leakage can occur during semantic retrieval.',
      ],
    },
    {
      id: 'ver-kb-doc-06',
      fileName: 'Software_Architecture_Microservices_Syllabus.pdf',
      fileType: 'PDF',
      materialCategory: 'syllabus',
      courseId: 'VER-BSSE',
      subjectId: subjects[24].id,
      teacherIdx: 10,
      paragraphs: [
        'Course Syllabus — BS Software Engineering Architecture: Covers Clean Architecture boundaries, domain-driven bounded contexts, event-driven messaging, idempotency keys, and circuit-breaker resilience patterns.',
        'API Design & Auth Boundaries: RESTful endpoints separate public bootstrap routes from authenticated tenant routes, enforce role-based access control on mutations, and keep third-party API secrets strictly on backend servers.',
      ],
    },
    {
      id: 'ver-kb-doc-07',
      fileName: 'Cryptography_Network_Defense_PastPaper_2025.pdf',
      fileType: 'PDF',
      materialCategory: 'past_paper',
      courseId: 'VER-BSCYB',
      subjectId: subjects[6].id,
      teacherIdx: 3,
      paragraphs: [
        'VERITAS Fall 2025 Past Paper — Q1 (20 Marks): Compare symmetric AES-256-GCM authenticated encryption with asymmetric RSA-2048 and Elliptic Curve Diffie-Hellman (ECDH) key exchange. Explain why constant-time comparisons prevent timing side-channel attacks on HMAC verification.',
        'VERITAS Fall 2025 Past Paper — Q2 (20 Marks): Given a multi-tenant web API using HttpOnly SameSite=None cookies inside iframes, explain Cross-Site Request Forgery (CSRF) defenses using Origin host verification and custom request headers.',
        'VERITAS Fall 2025 Past Paper — Q3 (20 Marks): Analyze password storage security comparing plain SHA-256 against memory-hard salted scrypt/Argon2 derivation.',
      ],
    },
    {
      id: 'ver-kb-doc-08',
      fileName: 'Embedded_IoT_RTOS_Biometric_Hubs.pdf',
      fileType: 'PDF',
      materialCategory: 'course_material',
      courseId: 'VER-BSIOT',
      subjectId: subjects[36].id,
      teacherIdx: 16,
      paragraphs: [
        'Edge Camera & Attendance Hub Architecture: Campus edge hubs interface with IP RTSP cameras (Main Gate, Exit Gate, Classroom, Faculty checkpoints) over isolated local VLANs and push signed HTTPS heartbeats and biometric verification payloads upstream to cloud APIs.',
        'Real-Time Operating Systems (RTOS): Priority-preemptive task scheduling handles frame capture, local template matching, and resilient offline store-and-forward queuing during campus WAN interruptions.',
      ],
    },
    {
      id: 'ver-kb-doc-09',
      fileName: 'Business_Analytics_SQL_Optimization.pdf',
      fileType: 'PDF',
      materialCategory: 'study_guide',
      courseId: 'VER-BSBA',
      subjectId: subjects[44].id,
      teacherIdx: 21,
      paragraphs: [
        'Analytical SQL Window Functions: ROW_NUMBER(), RANK(), LAG(), and rolling SUM() OVER (PARTITION BY department_id ORDER BY date) enable cohort retention, attendance streak computation, and revenue trend attribution without self-joins.',
        'Linear Programming & Operations Optimization: Formulating objective functions subject to resource constraints via Simplex and sensitivity shadow-price analysis.',
      ],
    },
    {
      id: 'ver-kb-doc-10',
      fileName: 'BSCS_Midterm_PastPaper_2025.pdf',
      fileType: 'PDF',
      materialCategory: 'past_paper',
      courseId: 'VER-BSCS',
      subjectId: subjects[1].id,
      teacherIdx: 0,
      paragraphs: [
        'VERITAS BSCS Past Exam 2025 — Section A (Databases, 30 Marks): Normalize an unnormalized University Enrollment schema containing StudentID, CourseCode, InstructorOffice, and Grade into BCNF, proving lossless-join and dependency preservation.',
        'VERITAS BSCS Past Exam 2025 — Section B (Algorithms, 30 Marks): Trace Dijkstra shortest-path relaxation on a 6-node weighted directed graph and prove why dynamic programming outperforms naive recursion for 0/1 Knapsack.',
      ],
    },
  ];

  const knowledgeDocuments: SeedKbDocInput[] = kbDocTemplates.map((tpl, idx) => {
    const uploader = teachers[tpl.teacherIdx] || teachers[0];
    const fullText = tpl.paragraphs.join('\n\n');
    const uploadDate = new Date(Date.now() - 86400000 * (10 - idx)).toISOString();
    return {
      id: tpl.id,
      institutionId: DEMO_UNIV_ID,
      fileName: tpl.fileName,
      fileType: tpl.fileType,
      materialCategory: tpl.materialCategory,
      courseId: tpl.courseId,
      subjectId: tpl.subjectId,
      uploadedBy: uploader.id,
      uploadedByName: uploader.name,
      uploadDate,
      textPreview: fullText.slice(0, 260),
      fullText,
      chunks: tpl.paragraphs.map((p, cIdx) => ({
        id: `${tpl.id}-c${cIdx}`,
        chunkIndex: cIdx,
        text: p,
      })),
    };
  });

  const nowIso = new Date().toISOString();
  const minAgoIso = (mins: number) => new Date(Date.now() - mins * 60_000).toISOString();

  const attendanceHubs: AttendanceHubDevice[] = [
    {
      id: 'hub-ver-main-gate',
      institutionId: DEMO_UNIV_ID,
      campusId: 'ver-main',
      tokenId: 'seed-tok-ver-main',
      hubName: 'Johar Flagship Security & Academic Hub',
      deviceSerial: 'VER-HUB-A01',
      locationName: 'Campus A · Flagship Gate & FCAI Block',
      checkpointType: 'all_checkpoints',
      firmwareVersion: '2.4.1',
      status: 'online',
      registeredAt: minAgoIso(4320),
      lastSyncAt: minAgoIso(1),
      lastScanAt: minAgoIso(2),
      totalScansProcessed: 1842,
    },
    {
      id: 'hub-ver-eng-kiosk',
      institutionId: DEMO_UNIV_ID,
      campusId: 'ver-eng',
      tokenId: 'seed-tok-ver-eng',
      hubName: 'North Engineering Classroom Hub',
      deviceSerial: 'VER-HUB-B02',
      locationName: 'Campus B · SE/EE Wing',
      checkpointType: 'classroom_kiosk',
      firmwareVersion: '2.4.0',
      status: 'online',
      registeredAt: minAgoIso(2880),
      lastSyncAt: minAgoIso(2),
      lastScanAt: minAgoIso(4),
      totalScansProcessed: 916,
    },
    {
      id: 'hub-ver-city-exit',
      institutionId: DEMO_UNIV_ID,
      campusId: 'ver-city',
      tokenId: 'seed-tok-ver-city',
      hubName: 'Gulberg Exit & Business Gate Hub',
      deviceSerial: 'VER-HUB-C03',
      locationName: 'Campus C · South Turnstile & FBQS',
      checkpointType: 'all_checkpoints',
      firmwareVersion: '2.3.8',
      status: 'online',
      registeredAt: minAgoIso(2160),
      lastSyncAt: minAgoIso(6),
      lastScanAt: minAgoIso(11),
      totalScansProcessed: 534,
    },
  ];

  const cameras: CameraDevice[] = [
    {
      id: 'cam-ver-mg-01',
      institutionId: DEMO_UNIV_ID,
      hubId: 'hub-ver-main-gate',
      cameraName: 'Main Flagship Gate Entry Cam 01',
      cameraType: 'main_gate',
      cameraIp: '10.20.1.11',
      cameraLocation: 'Main Flagship Pedestrian Gate Lane 1',
      building: 'Gatehouse North',
      floor: 'Ground',
      room: 'Lane A',
      status: 'online',
      lastSeenAt: minAgoIso(1),
      createdAt: minAgoIso(4320),
      updatedAt: nowIso,
    },
    {
      id: 'cam-ver-eg-01',
      institutionId: DEMO_UNIV_ID,
      hubId: 'hub-ver-city-exit',
      cameraName: 'South Campus Exit Turnstile Cam',
      cameraType: 'exit_gate',
      cameraIp: '10.20.3.22',
      cameraLocation: 'South Campus Exit Gate Turnstile 2',
      building: 'Security Pavilion South',
      floor: 'Ground',
      room: 'Exit B',
      status: 'online',
      lastSeenAt: minAgoIso(1),
      createdAt: minAgoIso(2160),
      updatedAt: nowIso,
    },
    {
      id: 'cam-ver-cls-cs101',
      institutionId: DEMO_UNIV_ID,
      hubId: 'hub-ver-main-gate',
      cameraName: 'CS-101 Algorithms Lecture Cam',
      cameraType: 'classroom',
      cameraIp: '10.20.12.41',
      cameraLocation: 'FCAI Academic Block · Room CS-101',
      building: 'Block-CS',
      floor: '1st Floor',
      room: 'Room 101',
      status: 'online',
      lastSeenAt: minAgoIso(1),
      createdAt: minAgoIso(2880),
      updatedAt: nowIso,
    },
    {
      id: 'cam-ver-cls-se204',
      institutionId: DEMO_UNIV_ID,
      hubId: 'hub-ver-eng-kiosk',
      cameraName: 'SE-204 Architecture Lab Cam',
      cameraType: 'classroom',
      cameraIp: '10.20.22.18',
      cameraLocation: 'North Engineering Wing · Lab 204',
      building: 'Block-SE',
      floor: '2nd Floor',
      room: 'Lab 204',
      status: 'degraded',
      lastSeenAt: minAgoIso(5),
      createdAt: minAgoIso(2880),
      updatedAt: nowIso,
    },
    {
      id: 'cam-ver-fac-01',
      institutionId: DEMO_UNIV_ID,
      hubId: 'hub-ver-main-gate',
      cameraName: 'FCAI Faculty Biometric Lounge Cam',
      cameraType: 'faculty',
      cameraIp: '10.20.14.9',
      cameraLocation: 'FCAI Dean & Faculty Lounge Entrance',
      building: 'Block-CS',
      floor: '3rd Floor',
      room: 'Faculty Lounge',
      status: 'online',
      lastSeenAt: minAgoIso(1),
      createdAt: minAgoIso(2880),
      updatedAt: nowIso,
    },
    {
      id: 'cam-ver-cls-ee105',
      institutionId: DEMO_UNIV_ID,
      hubId: 'hub-ver-eng-kiosk',
      cameraName: 'EE-105 Embedded IoT Studio Cam',
      cameraType: 'classroom',
      cameraIp: '10.20.24.33',
      cameraLocation: 'North Engineering Wing · IoT Studio 105',
      building: 'Block-EE',
      floor: '1st Floor',
      room: 'Room 105',
      status: 'maintenance',
      lastSeenAt: minAgoIso(90),
      createdAt: minAgoIso(1440),
      updatedAt: nowIso,
    },
  ];

  const cameraAssignments: CameraAssignment[] = [
    {
      id: 'camassign-ver-01',
      institutionId: DEMO_UNIV_ID,
      cameraId: 'cam-ver-mg-01',
      assignmentScope: 'main_gate',
      campusId: 'ver-main',
      checkpointLabel: 'Campus A · Morning Gate Entry',
      scheduleDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
      startTime: '07:30',
      endTime: '18:00',
      isActive: true,
      assignedBy: 'admin-veritas-univ',
      createdAt: minAgoIso(2880),
      updatedAt: nowIso,
    },
    {
      id: 'camassign-ver-02',
      institutionId: DEMO_UNIV_ID,
      cameraId: 'cam-ver-eg-01',
      assignmentScope: 'exit_gate',
      campusId: 'ver-city',
      checkpointLabel: 'South Campus Turnstile Exit Monitor',
      scheduleDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
      startTime: '09:00',
      endTime: '20:00',
      isActive: true,
      assignedBy: 'admin-veritas-univ',
      createdAt: minAgoIso(2160),
      updatedAt: nowIso,
    },
    {
      id: 'camassign-ver-03',
      institutionId: DEMO_UNIV_ID,
      cameraId: 'cam-ver-cls-cs101',
      assignmentScope: 'classroom',
      campusId: 'ver-main',
      facultyId: 'fac-ver-comp',
      departmentId: 'dept-ver-cs',
      courseId: 'VER-BSCS',
      subjectId: subjects[0].id,
      timetableEntryId: timetable[0]?.id,
      checkpointLabel: 'BSCS Data Structures Lecture Capture',
      scheduleDays: ['Monday', 'Wednesday', 'Friday'],
      startTime: '08:30',
      endTime: '12:50',
      isActive: true,
      assignedBy: 'admin-veritas-univ',
      createdAt: minAgoIso(1440),
      updatedAt: nowIso,
    },
    {
      id: 'camassign-ver-04',
      institutionId: DEMO_UNIV_ID,
      cameraId: 'cam-ver-fac-01',
      assignmentScope: 'faculty',
      campusId: 'ver-main',
      facultyId: 'fac-ver-comp',
      departmentId: 'dept-ver-cs',
      checkpointLabel: 'FCAI Faculty Check-In Terminal',
      scheduleDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
      startTime: '08:00',
      endTime: '17:30',
      isActive: true,
      assignedBy: 'admin-veritas-univ',
      createdAt: minAgoIso(1440),
      updatedAt: nowIso,
    },
  ];

  const cameraHealthLogs: CameraHealthLog[] = [
    {
      id: 'camlog-ver-01',
      institutionId: DEMO_UNIV_ID,
      hubId: 'hub-ver-main-gate',
      cameraId: 'cam-ver-mg-01',
      status: 'online',
      source: 'hub_heartbeat',
      latencyMs: 18,
      fps: 30,
      packetLossPct: 0.0,
      streamResolution: '1920x1080',
      message: 'Gate RTSP stream nominal · facial detection pipeline active',
      recordedAt: minAgoIso(1),
    },
    {
      id: 'camlog-ver-02',
      institutionId: DEMO_UNIV_ID,
      hubId: 'hub-ver-city-exit',
      cameraId: 'cam-ver-eg-01',
      status: 'online',
      source: 'scan_activity',
      latencyMs: 24,
      fps: 29.8,
      packetLossPct: 0.1,
      streamResolution: '1920x1080',
      message: 'Turnstile exit batch verified (12 events flushed)',
      recordedAt: minAgoIso(2),
    },
    {
      id: 'camlog-ver-03',
      institutionId: DEMO_UNIV_ID,
      hubId: 'hub-ver-main-gate',
      cameraId: 'cam-ver-cls-cs101',
      status: 'online',
      source: 'hub_heartbeat',
      latencyMs: 21,
      fps: 25,
      packetLossPct: 0.0,
      streamResolution: '1920x1080',
      message: 'Classroom kiosk stream healthy',
      recordedAt: minAgoIso(1),
    },
    {
      id: 'camlog-ver-04',
      institutionId: DEMO_UNIV_ID,
      hubId: 'hub-ver-eng-kiosk',
      cameraId: 'cam-ver-cls-se204',
      status: 'degraded',
      source: 'hub_heartbeat',
      latencyMs: 312,
      fps: 11.4,
      packetLossPct: 4.8,
      streamResolution: '1280x720',
      errorCode: 'RTSP_JITTER_HIGH',
      message: 'Elevated VLAN packet loss detected on Engineering Switch B2',
      recordedAt: minAgoIso(5),
    },
    {
      id: 'camlog-ver-05',
      institutionId: DEMO_UNIV_ID,
      hubId: 'hub-ver-main-gate',
      cameraId: 'cam-ver-fac-01',
      status: 'online',
      source: 'hub_heartbeat',
      latencyMs: 16,
      fps: 30,
      packetLossPct: 0.0,
      streamResolution: '1920x1080',
      message: 'Faculty lounge camera online',
      recordedAt: minAgoIso(1),
    },
    {
      id: 'camlog-ver-06',
      institutionId: DEMO_UNIV_ID,
      hubId: 'hub-ver-eng-kiosk',
      cameraId: 'cam-ver-cls-ee105',
      status: 'maintenance',
      source: 'admin_action',
      message: 'Lens recalibration and PoE injector replacement scheduled',
      recordedAt: minAgoIso(90),
    },
  ];

  return {
    institution,
    courses,
    subjects,
    teachers,
    students,
    parents,
    adminAndStaff,
    timetable,
    attendance,
    notifications,
    events,
    chatChannels,
    chatMessages,
    academicTasks,
    classroomAnnouncements,
    classroomMaterials,
    classroomGrades,
    liveClasses,
    fees,
    payrolls,
    leaveRequests,
    certificates,
    knowledgeDocuments,
    attendanceHubs,
    cameras,
    cameraAssignments,
    cameraHealthLogs,
  };
}
