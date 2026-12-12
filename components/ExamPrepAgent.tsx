import React, { useState } from 'react';
import { Course, ExamPrepPack, ExamType, Subject, User } from '../types';
import { generateExamPrepPack } from '../services/geminiService';
import { EduOSReportHeader, EduOSReportFooter } from './EduOSReportHeader';
import {
  Sparkles,
  Loader2,
  CheckSquare,
  Square,
  BookOpen,
  FileText,
  HelpCircle,
  Layers,
  RotateCw,
  Printer,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

interface ExamPrepAgentProps {
  user: User;
  courses: Course[];
  subjects: Subject[];
}

const EXAM_TYPES: ExamType[] = ['Quiz', 'Midterm Exam', 'Final Exam', 'Practical / Lab', 'Comprehensive'];

type PrepSectionTab = 'topics' | 'notes' | 'mcqs' | 'qa' | 'mock' | 'flashcards';

export const ExamPrepAgent: React.FC<ExamPrepAgentProps> = ({ user, courses, subjects }) => {
  const [selectedCourseId, setSelectedCourseId] = useState<string>(user.course || courses[0]?.id || 'BSCS');
  const courseSubjects = subjects.filter((s) => s.courseId === selectedCourseId);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(courseSubjects[0]?.id || '');
  const [examType, setExamType] = useState<ExamType>('Midterm Exam');
  const [customFocus, setCustomFocus] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [prepPack, setPrepPack] = useState<ExamPrepPack | null>(null);
  const [sourcesUsed, setSourcesUsed] = useState<string[]>([]);
  const [activeSection, setActiveSection] = useState<PrepSectionTab>('topics');

  // Interactive states
  const [checkedTasks, setCheckedTasks] = useState<Record<number, boolean>>({});
  const [mcqSelections, setMcqSelections] = useState<Record<number, number>>({});
  const [flashcardIndex, setFlashcardIndex] = useState(0);
  const [isCardFlipped, setIsCardFlipped] = useState(false);

  const handleGenerate = async () => {
    setErrorMsg(null);
    setIsGenerating(true);
    setCheckedTasks({});
    setMcqSelections({});
    setFlashcardIndex(0);
    setIsCardFlipped(false);

    const courseObj = courses.find((c) => c.id === selectedCourseId);
    const subjectObj = subjects.find((s) => s.id === selectedSubjectId);

    try {
      const res = await generateExamPrepPack({
        institutionId: user.institutionId || 'orasoft',
        courseId: selectedCourseId,
        courseTitle: courseObj?.title || selectedCourseId,
        subjectId: selectedSubjectId,
        subjectTitle: subjectObj?.title || 'Core Curriculum',
        examType,
        customFocus,
      });
      setPrepPack(res.prepData);
      setSourcesUsed(res.sourcesUsed || []);
      setActiveSection('topics');
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to generate exam preparation pack.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Control Header */}
      <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-sm space-y-6">
        <div>
          <span className="text-xs font-bold text-[#0D9488] inline-flex items-center gap-1.5 mb-1">
            <Sparkles className="w-3.5 h-3.5" /> EduOS Exam Preparation Agent
          </span>
          <h2 className="text-2xl font-extrabold text-[#0B2239] tracking-tight">Exam Preparation Agent</h2>
          <p className="text-sm text-slate-500 mt-1">
            Select your course, subject, and exam type to generate important topics, revision notes, checklist, MCQs, Q&A, a mock paper, and interactive flashcards.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Course
            </label>
            <select
              value={selectedCourseId}
              onChange={(e) => {
                const nextCourse = e.target.value;
                setSelectedCourseId(nextCourse);
                const firstSub = subjects.find((s) => s.courseId === nextCourse);
                setSelectedSubjectId(firstSub?.id || '');
              }}
              className="w-full p-3 bg-[#F4F7FA] border border-slate-200 rounded-xl text-sm font-semibold outline-none focus:border-[#0D9488]"
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title} ({c.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Subject
            </label>
            <select
              value={selectedSubjectId}
              onChange={(e) => setSelectedSubjectId(e.target.value)}
              className="w-full p-3 bg-[#F4F7FA] border border-slate-200 rounded-xl text-sm font-semibold outline-none focus:border-[#0D9488]"
            >
              <option value="">All Course Subjects</option>
              {courseSubjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title} ({s.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Exam Type
            </label>
            <select
              value={examType}
              onChange={(e) => setExamType(e.target.value as ExamType)}
              className="w-full p-3 bg-[#F4F7FA] border border-slate-200 rounded-xl text-sm font-semibold outline-none focus:border-[#0D9488]"
            >
              {EXAM_TYPES.map((et) => (
                <option key={et} value={et}>
                  {et}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Focus Topic (Optional)
            </label>
            <input
              type="text"
              placeholder="e.g. Chapters 1-4, SQL Joins"
              value={customFocus}
              onChange={(e) => setCustomFocus(e.target.value)}
              className="w-full p-3 bg-[#F4F7FA] border border-slate-200 rounded-xl text-sm font-semibold outline-none focus:border-[#0D9488]"
            />
          </div>
        </div>

        {errorMsg && (
          <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs font-semibold">
            {errorMsg}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4">
          {sourcesUsed.length > 0 && (
            <div className="text-xs font-semibold text-teal-800 bg-teal-50 px-4 py-2 rounded-xl border border-teal-100">
              Grounded in {sourcesUsed.length} teacher file(s): {sourcesUsed.join(', ')}
            </div>
          )}
          <button
            onClick={handleGenerate}
            disabled={isGenerating}
            className="ml-auto px-6 py-3 bg-[#0B2239] hover:bg-[#13406C] disabled:opacity-60 text-white rounded-xl font-semibold text-xs flex items-center gap-2 transition-colors"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Building Complete Exam Pack...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-[#2DD4BF]" /> Generate Exam Preparation Pack
              </>
            )}
          </button>
        </div>
      </div>

      {/* Results Area */}
      {prepPack && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          {/* Sub-tabs */}
          <div className="flex overflow-x-auto no-scrollbar border-b border-slate-200 bg-[#F4F7FA] p-2.5 gap-1.5">
            {[
              { id: 'topics', label: 'Topics & Checklist', icon: <CheckSquare className="w-4 h-4" /> },
              { id: 'notes', label: 'Revision Notes', icon: <BookOpen className="w-4 h-4" /> },
              { id: 'mcqs', label: 'Practice MCQs', icon: <HelpCircle className="w-4 h-4" /> },
              { id: 'qa', label: 'Short & Long Qs', icon: <FileText className="w-4 h-4" /> },
              { id: 'mock', label: 'Mock Paper', icon: <Printer className="w-4 h-4" /> },
              { id: 'flashcards', label: 'Flashcards', icon: <Layers className="w-4 h-4" /> },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setActiveSection(t.id as PrepSectionTab)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold flex-shrink-0 transition-colors ${
                  activeSection === t.id
                    ? 'bg-[#0B2239] text-white shadow-sm'
                    : 'text-slate-600 hover:bg-white'
                }`}
              >
                {t.icon}
                {t.label}
              </button>
            ))}
          </div>

          <div className="p-8">
            {/* 1. Topics & Checklist */}
            {activeSection === 'topics' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                <div className="space-y-4">
                  <h3 className="text-xl font-black text-blue-900">Important Exam Topics 📌</h3>
                  <div className="space-y-3">
                    {prepPack.importantTopics.map((topic, idx) => (
                      <div
                        key={idx}
                        className="p-4 bg-blue-50/70 border border-blue-100 rounded-2xl flex items-center gap-3"
                      >
                        <span className="w-7 h-7 bg-blue-600 text-white rounded-xl flex items-center justify-center text-xs font-black flex-shrink-0">
                          {idx + 1}
                        </span>
                        <span className="font-bold text-gray-800 text-sm">{topic}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xl font-black text-blue-900">Interactive Study Checklist ✅</h3>
                  <div className="space-y-3">
                    {prepPack.studyChecklist.map((item, idx) => {
                      const done = Boolean(checkedTasks[idx]);
                      return (
                        <button
                          key={idx}
                          onClick={() => setCheckedTasks((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                          className={`w-full text-left p-4 rounded-2xl border flex items-start gap-3 transition-all ${
                            done
                              ? 'bg-emerald-50 border-emerald-200 opacity-75'
                              : 'bg-gray-50 border-gray-200 hover:border-orange-300'
                          }`}
                        >
                          {done ? (
                            <CheckSquare className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
                          ) : (
                            <Square className="w-5 h-5 text-gray-400 flex-shrink-0 mt-0.5" />
                          )}
                          <div className="flex-1">
                            <p className={`font-bold text-sm ${done ? 'line-through text-gray-500' : 'text-gray-900'}`}>
                              {item.task}
                            </p>
                            <div className="flex gap-2 mt-1.5">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                                  item.priority === 'high'
                                    ? 'bg-red-100 text-red-600'
                                    : item.priority === 'medium'
                                    ? 'bg-orange-100 text-orange-600'
                                    : 'bg-gray-200 text-gray-600'
                                }`}
                              >
                                {item.priority} priority
                              </span>
                              <span className="px-2 py-0.5 bg-white border rounded-full text-[9px] font-bold text-gray-500">
                                ⏱ {item.estimatedTime}
                              </span>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* 2. Revision Notes */}
            {activeSection === 'notes' && (
              <div className="space-y-6">
                <h3 className="text-xl font-black text-blue-900">Structured Revision Notes 📖</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {prepPack.revisionNotes.map((note, idx) => (
                    <div key={idx} className="p-6 bg-gray-50 border border-gray-200 rounded-3xl space-y-3">
                      <h4 className="font-black text-lg text-blue-900">{note.topic}</h4>
                      <p className="text-sm text-gray-700 leading-relaxed">{note.summary}</p>
                      <ul className="space-y-1.5 pt-2 border-t border-gray-200">
                        {note.keyPoints.map((kp, kIdx) => (
                          <li key={kIdx} className="text-xs font-medium text-gray-700 flex items-start gap-2">
                            <span className="text-orange-500 font-black">•</span>
                            <span>{kp}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 3. Practice MCQs */}
            {activeSection === 'mcqs' && (
              <div className="space-y-6">
                <h3 className="text-xl font-black text-blue-900">Practice Multiple Choice Questions 🎯</h3>
                <div className="space-y-6">
                  {prepPack.practiceMcqs.map((mcq, qIdx) => {
                    const chosen = mcqSelections[qIdx];
                    const hasAnswered = chosen !== undefined;
                    return (
                      <div key={qIdx} className="p-6 bg-gray-50 border border-gray-200 rounded-3xl space-y-4">
                        <p className="font-black text-gray-900">
                          Q{qIdx + 1}. {mcq.question}
                        </p>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {mcq.options.map((opt, oIdx) => {
                            const isSelected = chosen === oIdx;
                            const isRight = mcq.correctIndex === oIdx;
                            let btnStyle = 'bg-white border-gray-200 text-gray-700 hover:border-blue-400';
                            if (hasAnswered) {
                              if (isRight) btnStyle = 'bg-emerald-50 border-emerald-500 text-emerald-900';
                              else if (isSelected) btnStyle = 'bg-red-50 border-red-400 text-red-800';
                            }
                            return (
                              <button
                                key={oIdx}
                                onClick={() => setMcqSelections((prev) => ({ ...prev, [qIdx]: oIdx }))}
                                className={`p-4 rounded-2xl border-2 text-left text-sm font-bold transition-all ${btnStyle}`}
                              >
                                <span className="mr-2 uppercase text-xs opacity-60">
                                  {String.fromCharCode(65 + oIdx)}.
                                </span>
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                        {hasAnswered && (
                          <div className="p-4 bg-blue-50 border border-blue-100 rounded-2xl text-xs text-blue-900">
                            <span className="font-black uppercase mr-2">Explanation:</span>
                            {mcq.explanation}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 4. Short & Long Questions */}
            {activeSection === 'qa' && (
              <div className="space-y-10">
                <div className="space-y-4">
                  <h3 className="text-xl font-black text-blue-900">Short Questions ✍️</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {prepPack.shortQuestions.map((sq, idx) => (
                      <div key={idx} className="p-6 bg-gray-50 border border-gray-200 rounded-3xl space-y-3">
                        <div className="flex justify-between items-start gap-2">
                          <p className="font-black text-gray-900 text-sm">
                            {idx + 1}. {sq.question}
                          </p>
                          <span className="px-2.5 py-1 bg-orange-100 text-orange-600 rounded-full text-[10px] font-black flex-shrink-0">
                            {sq.marks} Marks
                          </span>
                        </div>
                        <p className="text-xs text-gray-700 leading-relaxed bg-white p-4 rounded-2xl border border-gray-100">
                          {sq.answer}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-4">
                  <h3 className="text-xl font-black text-blue-900">Long / Essay Questions 📝</h3>
                  <div className="space-y-4">
                    {prepPack.longQuestions.map((lq, idx) => (
                      <div key={idx} className="p-6 bg-gray-50 border border-gray-200 rounded-3xl space-y-4">
                        <div className="flex justify-between items-start gap-2">
                          <p className="font-black text-gray-900">
                            {idx + 1}. {lq.question}
                          </p>
                          <span className="px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-[10px] font-black flex-shrink-0">
                            {lq.marks} Marks
                          </span>
                        </div>
                        <div className="bg-white p-4 rounded-2xl border border-gray-100 space-y-2">
                          <p className="text-[10px] font-black uppercase text-orange-500 tracking-widest">
                            Recommended Answer Outline
                          </p>
                          <ul className="list-disc list-inside text-xs font-bold text-gray-700 space-y-1">
                            {lq.outline.map((step, sIdx) => (
                              <li key={sIdx}>{step}</li>
                            ))}
                          </ul>
                        </div>
                        <p className="text-sm text-gray-700 leading-relaxed bg-white p-5 rounded-2xl border border-gray-100">
                          {lq.sampleAnswer}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* 5. Mock Paper */}
            {activeSection === 'mock' && (
              <div className="space-y-6">
                <div className="flex justify-between items-center print:hidden">
                  <h3 className="text-xl font-extrabold text-[#0B2239]">Generated Mock Examination Paper</h3>
                  <button
                    onClick={() => window.print()}
                    className="px-5 py-2.5 bg-[#0B2239] hover:bg-[#13406C] text-white rounded-xl text-xs font-semibold flex items-center gap-2"
                  >
                    <Printer className="w-4 h-4" /> Print Mock Paper
                  </button>
                </div>

                <div className="p-8 md:p-10 bg-white border border-slate-200 rounded-2xl space-y-6">
                  <EduOSReportHeader
                    institutionName={user.institutionId ? `${user.institutionId.toUpperCase()} Academic Department` : 'EduOS Practice Assessment'}
                    reportTitle={prepPack.mockPaper.title}
                    reportSubtitle={`Duration: ${prepPack.mockPaper.duration} · Total Marks: ${prepPack.mockPaper.totalMarks}`}
                    generatedBy={user.name}
                  />

                  <div className="bg-[#F4F7FA] p-4 rounded-xl border border-slate-200">
                    <p className="text-xs font-bold text-[#0B2239] mb-2">
                      Candidate Instructions
                    </p>
                    <ul className="list-disc list-inside text-xs text-slate-700 space-y-1">
                      {prepPack.mockPaper.instructions.map((ins, i) => (
                        <li key={i}>{ins}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="space-y-5">
                    {prepPack.mockPaper.sections.map((sec, sIdx) => (
                      <div key={sIdx} className="bg-white p-6 rounded-xl border border-slate-200 space-y-3">
                        <div className="flex justify-between items-center border-b border-slate-100 pb-2">
                          <h5 className="font-bold text-[#0B2239]">{sec.sectionTitle}</h5>
                          <span className="text-xs font-mono font-bold text-[#0D9488]">{sec.marks} Marks</span>
                        </div>
                        <ol className="list-decimal list-inside space-y-2 text-sm text-slate-800">
                          {sec.questions.map((q, qIdx) => (
                            <li key={qIdx} className="leading-relaxed">
                              {q}
                            </li>
                          ))}
                        </ol>
                      </div>
                    ))}
                  </div>

                  <EduOSReportFooter />
                </div>
              </div>
            )}

            {/* 6. Interactive Flashcards */}
            {activeSection === 'flashcards' && prepPack.flashcards.length > 0 && (
              <div className="max-w-xl mx-auto space-y-6 py-4">
                <div className="flex justify-between items-center">
                  <h3 className="text-xl font-extrabold text-[#0B2239]">Active Recall Flashcards</h3>
                  <span className="text-xs font-mono font-semibold text-slate-500">
                    Card {flashcardIndex + 1} of {prepPack.flashcards.length}
                  </span>
                </div>

                <div
                  onClick={() => setIsCardFlipped(!isCardFlipped)}
                  className={`min-h-[260px] p-10 rounded-2xl border-2 cursor-pointer flex flex-col items-center justify-center text-center shadow-sm transition-all ${
                    isCardFlipped
                      ? 'bg-[#0B2239] text-white border-[#0B2239]'
                      : 'bg-[#F4F7FA] text-[#0B2239] border-slate-200 hover:border-[#0D9488]'
                  }`}
                >
                  <span
                    className={`px-3 py-1 rounded-lg text-[11px] font-bold mb-4 ${
                      isCardFlipped ? 'bg-white/15 text-[#2DD4BF]' : 'bg-teal-100 text-[#0D9488]'
                    }`}
                  >
                    {isCardFlipped ? 'Answer' : prepPack.flashcards[flashcardIndex].topic}
                  </span>
                  <p className="text-xl font-bold leading-relaxed">
                    {isCardFlipped
                      ? prepPack.flashcards[flashcardIndex].back
                      : prepPack.flashcards[flashcardIndex].front}
                  </p>
                  <p className="mt-6 text-[11px] font-semibold opacity-65 flex items-center gap-1">
                    <RotateCw className="w-3 h-3" /> Click card to flip
                  </p>
                </div>

                <div className="flex justify-between items-center gap-4">
                  <button
                    onClick={() => {
                      setFlashcardIndex((i) => Math.max(0, i - 1));
                      setIsCardFlipped(false);
                    }}
                    disabled={flashcardIndex === 0}
                    className="px-5 py-2.5 bg-slate-100 disabled:opacity-40 rounded-xl font-semibold text-xs text-[#0B2239] flex items-center gap-2"
                  >
                    <ChevronLeft className="w-4 h-4" /> Previous
                  </button>
                  <button
                    onClick={() => {
                      setFlashcardIndex((i) => Math.min(prepPack.flashcards.length - 1, i + 1));
                      setIsCardFlipped(false);
                    }}
                    disabled={flashcardIndex === prepPack.flashcards.length - 1}
                    className="px-5 py-2.5 bg-[#0D9488] text-white disabled:opacity-40 rounded-xl font-semibold text-xs flex items-center gap-2"
                  >
                    Next <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
