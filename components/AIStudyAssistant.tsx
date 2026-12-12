import React, { useState, useRef, useEffect } from 'react';
import {
  AcademicTask,
  ClassroomMaterialItem,
  Course,
  InstituteEvent,
  KnowledgeDocument,
  StudyAssistantMessage,
  StudyMode,
  Subject,
  User,
} from '../types';
import { queryStudyAssistant, speakText } from '../services/geminiService';
import {
  Send,
  Sparkles,
  BookOpen,
  FileText,
  Lightbulb,
  ListChecks,
  HelpCircle,
  MessageSquare,
  Volume2,
  Loader2,
  Database,
} from 'lucide-react';

interface AIStudyAssistantProps {
  user: User;
  courses: Course[];
  subjects: Subject[];
  documents: KnowledgeDocument[];
  tasks?: AcademicTask[];
  classroomMaterials?: ClassroomMaterialItem[];
  events?: InstituteEvent[];
}

const MODES: { id: StudyMode; label: string; icon: React.ReactNode; promptHint: string }[] = [
  {
    id: 'chat',
    label: 'Q&A Chat',
    icon: <MessageSquare className="w-4 h-4" />,
    promptHint: 'Ask any question from your lecture notes, PDFs, or books...',
  },
  {
    id: 'explain',
    label: 'Explain Concepts',
    icon: <Lightbulb className="w-4 h-4" />,
    promptHint: 'Which concept or theorem should I break down step-by-step?',
  },
  {
    id: 'notes',
    label: 'Generate Notes',
    icon: <FileText className="w-4 h-4" />,
    promptHint: 'Enter a topic or chapter to generate structured study notes...',
  },
  {
    id: 'summary',
    label: 'Summaries',
    icon: <BookOpen className="w-4 h-4" />,
    promptHint: 'Enter a chapter name or topic to summarize from course materials...',
  },
  {
    id: 'revision',
    label: 'Revision Plans',
    icon: <ListChecks className="w-4 h-4" />,
    promptHint: 'Enter your exam date or topics to create a structured revision plan...',
  },
  {
    id: 'practice',
    label: 'Practice Qs',
    icon: <HelpCircle className="w-4 h-4" />,
    promptHint: 'Enter a topic to generate worked practice questions...',
  },
];

const STARTER_PROMPTS: Record<StudyMode, string[]> = {
  chat: [
    'What are the key topics covered in my course notes?',
    'Explain the main concepts from the latest uploaded PDF.',
    'What assignments or deadlines should I focus on?',
  ],
  explain: [
    'Explain normalization in database systems with an example.',
    'Break down React hooks and state lifecycle clearly.',
    'Explain how object-oriented inheritance works.',
  ],
  notes: [
    'Generate detailed study notes on Chapter 1 from my course PDF.',
    'Create structured lecture notes on SQL Joins and Indexing.',
    'Generate concise formula and concept notes for revision.',
  ],
  summary: [
    'Summarize Chapter 1 from the uploaded course materials.',
    'Give me bullet-point takeaways of the lecture notes.',
    'Summarize the core syllabus outline for this course.',
  ],
  revision: [
    'Build a 7-day revision plan for my upcoming midterm exam.',
    'List must-remember formulas and definitions for quick review.',
    'Create a high-yield revision plan covering weak topics first.',
  ],
  practice: [
    'Give me 4 practice questions with step-by-step answers.',
    'Create conceptual short questions from my notes.',
    'Test my understanding with applied scenario questions.',
  ],
};

export const AIStudyAssistant: React.FC<AIStudyAssistantProps> = ({
  user,
  courses,
  subjects,
  documents,
  tasks = [],
  classroomMaterials = [],
  events = [],
}) => {
  const [mode, setMode] = useState<StudyMode>('chat');
  const [selectedCourseId, setSelectedCourseId] = useState<string>(user.course || '');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('');
  const [includeEduOsContext, setIncludeEduOsContext] = useState(true);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [messages, setMessages] = useState<StudyAssistantMessage[]>([
    {
      id: 'welcome',
      role: 'ai',
      text: `Hello ${user.name}! I am your RAG-powered AI Study Assistant. I search directly across your teachers' uploaded notes, PDFs, assignments, books, course outlines, and past papers to help you learn faster. Pick a study mode above or ask a question below!`,
      timestamp: new Date().toISOString(),
    },
  ]);

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isLoading]);

  const relevantSubjects = selectedCourseId
    ? subjects.filter((s) => s.courseId === selectedCourseId)
    : subjects;

  const indexedDocsCount = selectedCourseId
    ? documents.filter((d) => d.courseId === selectedCourseId || d.courseId === 'GENERAL').length
    : documents.length;

  const activeModeObj = MODES.find((m) => m.id === mode) || MODES[0];

  const handleSend = async (customText?: string) => {
    const queryText = (customText ?? input).trim();
    if (!queryText || isLoading) return;

    const userMsg: StudyAssistantMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: queryText,
      mode,
      timestamp: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!customText) setInput('');
    setIsLoading(true);

    try {
      const historyPayload = messages.slice(-6).map((m) => ({
        role: m.role,
        text: m.text,
      }));
      const scopedCourses = selectedCourseId
        ? courses.filter((c) => c.id === selectedCourseId)
        : courses;
      const scopedSubjects = selectedSubjectId
        ? subjects.filter((s) => s.id === selectedSubjectId)
        : relevantSubjects;
      const academicContextPayload = includeEduOsContext
        ? {
            courseOutlines: [
              ...scopedCourses
                .filter((c) => c.syllabusOutline)
                .map((c) => `${c.code} (${c.title}): ${c.syllabusOutline}`),
              ...scopedSubjects
                .filter((s) => s.courseOutline)
                .map((s) => `${s.code} (${s.title}): ${s.courseOutline}`),
            ],
            classroomMaterials: classroomMaterials
              .filter((m) => !selectedCourseId || m.courseId === selectedCourseId)
              .slice(0, 8)
              .map((m) => `${m.courseId} [${m.attachmentType}] ${m.title}: ${m.description}`),
            assignmentsAndTasks: tasks
              .filter((t) => !selectedCourseId || t.courseId === selectedCourseId)
              .slice(0, 8)
              .map((t) => `${t.courseId} (${t.category}) "${t.title}" due ${t.dueDate}: ${t.description}`),
            academicCalendar: events
              .slice(0, 8)
              .map((ev) => `${ev.date} [${ev.type}] ${ev.title}: ${ev.description}`),
          }
        : undefined;

      const res = await queryStudyAssistant({
        query: queryText,
        institutionId: user.institutionId || 'orasoft',
        courseId: selectedCourseId || undefined,
        subjectId: selectedSubjectId || undefined,
        mode,
        history: historyPayload,
        academicContext: academicContextPayload,
      });

      const aiMsg: StudyAssistantMessage = {
        id: `a-${Date.now()}`,
        role: 'ai',
        text: res.answer,
        mode,
        sources: res.sources,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'ai',
          text: `I encountered an error while querying the study materials: ${err.message || 'Please try again.'}`,
          timestamp: new Date().toISOString(),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Top Header & Scope Filters */}
      <div className="bg-white p-8 rounded-[40px] border border-gray-100 shadow-sm space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-[10px] font-black uppercase tracking-widest flex items-center gap-1">
                <Sparkles className="w-3 h-3" /> RAG Study Assistant
              </span>
              <span className="px-3 py-1 bg-emerald-50 text-emerald-700 rounded-full text-[10px] font-black uppercase tracking-widest flex items-center gap-1">
                <Database className="w-3 h-3" /> {indexedDocsCount} Indexed Sources
              </span>
            </div>
            <h2 className="text-3xl font-black text-blue-900 tracking-tighter">AI Study Assistant 🧠</h2>
            <p className="text-sm text-gray-500 mt-1">
              Grounded answers, explanations, summaries, and practice from teacher-uploaded course materials.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <select
              value={selectedCourseId}
              onChange={(e) => {
                setSelectedCourseId(e.target.value);
                setSelectedSubjectId('');
              }}
              className="px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-xs font-black text-gray-700 outline-none focus:border-orange-500"
            >
              <option value="">All Courses</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title} ({c.code})
                </option>
              ))}
            </select>

            <select
              value={selectedSubjectId}
              onChange={(e) => setSelectedSubjectId(e.target.value)}
              className="px-4 py-3 bg-gray-50 border border-gray-200 rounded-2xl text-xs font-black text-gray-700 outline-none focus:border-orange-500"
            >
              <option value="">All Subjects</option>
              {relevantSubjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>

            <label className="flex items-center gap-2 px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-2xl text-xs font-bold text-gray-700 cursor-pointer">
              <input
                type="checkbox"
                checked={includeEduOsContext}
                onChange={(e) => setIncludeEduOsContext(e.target.checked)}
              />
              Include Classroom, Tasks &amp; Calendar Context
            </label>
          </div>
        </div>

        {/* Mode Selector */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-gray-100">
          {MODES.map((m) => (
            <button
              key={m.id}
              onClick={() => setMode(m.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider transition-all ${
                mode === m.id
                  ? 'bg-orange-500 text-white shadow-lg shadow-orange-100'
                  : 'bg-gray-50 text-gray-500 hover:bg-gray-100'
              }`}
            >
              {m.icon}
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* Chat Workspace */}
      <div className="bg-white rounded-[40px] border border-gray-100 shadow-sm overflow-hidden flex flex-col h-[580px]">
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 md:p-8 space-y-6 bg-gray-50/30">
          {messages.map((m) => (
            <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[85%] p-5 rounded-3xl text-sm leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-orange-500 text-white rounded-tr-none shadow-md shadow-orange-100'
                    : 'bg-white border border-gray-100 text-gray-800 rounded-tl-none shadow-sm'
                }`}
              >
                {m.mode && m.role === 'user' && (
                  <span className="inline-block mb-1.5 px-2.5 py-0.5 bg-white/20 rounded-full text-[9px] font-black uppercase tracking-widest">
                    {m.mode}
                  </span>
                )}
                <div className="whitespace-pre-wrap">{m.text}</div>

                {m.sources && m.sources.length > 0 && (
                  <div className="mt-4 pt-3 border-t border-gray-100 space-y-2">
                    <p className="text-[10px] font-black uppercase tracking-widest text-blue-600 flex items-center gap-1">
                      <ListChecks className="w-3.5 h-3.5" /> Retrieved Sources ({m.sources.length})
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {m.sources.map((src, idx) => (
                        <div
                          key={`${src.documentId}-${idx}`}
                          title={src.snippet}
                          className="px-3 py-1.5 bg-blue-50 border border-blue-100 rounded-xl text-[10px] font-bold text-blue-800"
                        >
                          📄 {src.fileName} • {(src.score * 100).toFixed(0)}% match
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {m.role === 'ai' && (
                  <button
                    onClick={() => speakText(m.text.slice(0, 600))}
                    className="mt-3 inline-flex items-center gap-1 text-[10px] font-black uppercase text-blue-500 hover:text-blue-700"
                  >
                    <Volume2 className="w-3.5 h-3.5" /> Listen
                  </button>
                )}
              </div>
            </div>
          ))}

          {isLoading && (
            <div className="flex justify-start">
              <div className="bg-white border border-gray-100 px-5 py-4 rounded-3xl shadow-sm flex items-center gap-3">
                <Loader2 className="w-4 h-4 text-orange-500 animate-spin" />
                <span className="text-xs font-black uppercase tracking-widest text-gray-400">
                  Searching Vector DB & Generating Answer...
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Quick Prompts */}
        <div className="px-6 py-3 bg-gray-50 border-t border-gray-100 flex gap-2 overflow-x-auto no-scrollbar">
          {STARTER_PROMPTS[mode].map((prompt, i) => (
            <button
              key={i}
              onClick={() => handleSend(prompt)}
              className="flex-shrink-0 px-4 py-2 bg-white border border-gray-200 hover:border-orange-400 rounded-xl text-xs font-bold text-gray-600 hover:text-orange-600 transition-colors"
            >
              {prompt}
            </button>
          ))}
        </div>

        {/* Input Bar */}
        <div className="p-4 md:p-6 bg-white border-t border-gray-100 flex gap-3">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder={activeModeObj.promptHint}
            className="flex-1 bg-gray-50 border border-gray-200 focus:border-orange-500 rounded-2xl px-5 py-4 text-sm font-medium outline-none"
          />
          <button
            onClick={() => handleSend()}
            disabled={isLoading || !input.trim()}
            className="px-6 py-4 bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-lg shadow-orange-100 flex items-center gap-2 transition-all"
          >
            <Send className="w-4 h-4" /> Ask AI
          </button>
        </div>
      </div>
    </div>
  );
};
