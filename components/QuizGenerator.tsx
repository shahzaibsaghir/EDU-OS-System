import React, { useState } from 'react';
import {
  Course,
  GeneratedQuiz,
  KnowledgeDocument,
  QuizDifficulty,
  QuizGradeReport,
  QuizHistoryRecord,
  QuizQuestionType,
  Subject,
  User,
} from '../types';
import { generateQuiz, gradeQuiz } from '../services/geminiService';
import {
  Sparkles,
  Loader2,
  CheckCircle2,
  XCircle,
  Trophy,
  RefreshCw,
  ClipboardCheck,
} from 'lucide-react';

interface QuizGeneratorProps {
  user: User;
  courses: Course[];
  subjects: Subject[];
  documents: KnowledgeDocument[];
  onSaveQuizResult?: (record: QuizHistoryRecord) => void;
}

export const QuizGenerator: React.FC<QuizGeneratorProps> = ({
  user,
  courses,
  subjects,
  documents,
  onSaveQuizResult,
}) => {
  const [selectedCourseId, setSelectedCourseId] = useState<string>(user.course || courses[0]?.id || 'BSCS');
  const courseSubjects = subjects.filter((s) => s.courseId === selectedCourseId);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(courseSubjects[0]?.id || '');
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [questionTypes, setQuestionTypes] = useState<QuizQuestionType[]>(['mcq', 'true_false', 'short']);
  const [difficulty, setDifficulty] = useState<QuizDifficulty>('medium');
  const [questionCount, setQuestionCount] = useState<number>(6);
  const [topicFocus, setTopicFocus] = useState('');

  const [isGenerating, setIsGenerating] = useState(false);
  const [isGrading, setIsGrading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [quiz, setQuiz] = useState<GeneratedQuiz | null>(null);
  const [sourcesUsed, setSourcesUsed] = useState<string[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [gradeReport, setGradeReport] = useState<QuizGradeReport | null>(null);

  const relevantDocs = documents.filter(
    (d) => !selectedCourseId || d.courseId === selectedCourseId || d.courseId === 'GENERAL'
  );

  const toggleQuestionType = (qt: QuizQuestionType) => {
    setQuestionTypes((prev) => {
      if (prev.includes(qt)) {
        return prev.length > 1 ? prev.filter((item) => item !== qt) : prev;
      }
      return [...prev, qt];
    });
  };

  const handleGenerateQuiz = async () => {
    setErrorMsg(null);
    setGradeReport(null);
    setAnswers({});
    setIsGenerating(true);

    const subjectObj = subjects.find((s) => s.id === selectedSubjectId);
    try {
      const res = await generateQuiz({
        institutionId: user.institutionId || 'orasoft',
        courseId: selectedCourseId || undefined,
        subjectId: selectedSubjectId || undefined,
        subjectTitle: subjectObj?.title || undefined,
        documentIds: selectedDocIds.length > 0 ? selectedDocIds : undefined,
        questionTypes,
        difficulty,
        count: questionCount,
        topicFocus: topicFocus || undefined,
      });
      setQuiz(res.quiz);
      setSourcesUsed(res.sourcesUsed || []);
    } catch (err: any) {
      setErrorMsg(err.message || 'Could not generate quiz from uploaded materials.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSubmitQuiz = async () => {
    if (!quiz) return;
    setIsGrading(true);
    setErrorMsg(null);
    try {
      const report = await gradeQuiz({
        questions: quiz.questions,
        answers,
      });
      setGradeReport(report);
      if (onSaveQuizResult) {
        const subjectObj = subjects.find((s) => s.id === selectedSubjectId);
        onSaveQuizResult({
          id: `quiz-${Date.now()}`,
          institutionId: user.institutionId || 'orasoft',
          studentId: user.id,
          quizTitle: quiz.quizTitle,
          subjectTitle: subjectObj?.title || selectedCourseId || 'General',
          difficulty,
          earnedPoints: report.earnedPoints,
          totalPoints: report.totalPoints,
          percentage: report.percentage,
          completedAt: new Date().toISOString(),
        });
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Grading failed.');
    } finally {
      setIsGrading(false);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Config Panel */}
      <div className="bg-white p-8 rounded-[40px] border border-gray-100 shadow-sm space-y-6">
        <div>
          <span className="px-3 py-1 bg-emerald-100 text-emerald-700 rounded-full text-[10px] font-black uppercase tracking-widest inline-flex items-center gap-1 mb-2">
            <ClipboardCheck className="w-3 h-3" /> Course-Material Quiz Engine
          </span>
          <h2 className="text-3xl font-black text-blue-900 tracking-tighter">Quiz Generator 📝</h2>
          <p className="text-sm text-gray-500 mt-1">
            Generate MCQ, True/False, and Short Question quizzes directly from teacher-uploaded course materials and get instant AI scoring.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-[10px] font-black uppercase text-gray-400 tracking-widest mb-2">
              Course
            </label>
            <select
              value={selectedCourseId}
              onChange={(e) => {
                setSelectedCourseId(e.target.value);
                setSelectedSubjectId('');
                setSelectedDocIds([]);
              }}
              className="w-full p-4 bg-gray-50 border border-gray-200 rounded-2xl text-sm font-bold outline-none"
            >
              <option value="">All Courses</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title} ({c.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-black uppercase text-gray-400 tracking-widest mb-2">
              Subject
            </label>
            <select
              value={selectedSubjectId}
              onChange={(e) => setSelectedSubjectId(e.target.value)}
              className="w-full p-4 bg-gray-50 border border-gray-200 rounded-2xl text-sm font-bold outline-none"
            >
              <option value="">All Course Subjects</option>
              {courseSubjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-black uppercase text-gray-400 tracking-widest mb-2">
              Difficulty
            </label>
            <div className="grid grid-cols-3 gap-1.5 bg-gray-100 p-1.5 rounded-2xl">
              {(['easy', 'medium', 'hard'] as QuizDifficulty[]).map((lvl) => (
                <button
                  key={lvl}
                  onClick={() => setDifficulty(lvl)}
                  className={`py-2.5 rounded-xl text-[10px] font-black uppercase transition-all ${
                    difficulty === lvl
                      ? 'bg-orange-500 text-white shadow-sm'
                      : 'text-gray-500 hover:text-gray-800'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-black uppercase text-gray-400 tracking-widest mb-2">
              Questions Count
            </label>
            <select
              value={questionCount}
              onChange={(e) => setQuestionCount(Number(e.target.value))}
              className="w-full p-4 bg-gray-50 border border-gray-200 rounded-2xl text-sm font-bold outline-none"
            >
              <option value={4}>4 Questions</option>
              <option value={6}>6 Questions</option>
              <option value={8}>8 Questions</option>
              <option value={10}>10 Questions</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
          <div>
            <label className="block text-[10px] font-black uppercase text-gray-400 tracking-widest mb-2">
              Question Formats
            </label>
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'mcq', label: 'MCQ' },
                { id: 'true_false', label: 'True / False' },
                { id: 'short', label: 'Short Questions' },
              ].map((qt) => {
                const active = questionTypes.includes(qt.id as QuizQuestionType);
                return (
                  <button
                    key={qt.id}
                    onClick={() => toggleQuestionType(qt.id as QuizQuestionType)}
                    className={`px-4 py-2.5 rounded-2xl text-xs font-black uppercase border-2 transition-all ${
                      active
                        ? 'bg-blue-900 text-white border-blue-900'
                        : 'bg-white text-gray-500 border-gray-200'
                    }`}
                  >
                    {qt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-black uppercase text-gray-400 tracking-widest mb-2">
              Specific Topic (Optional)
            </label>
            <input
              type="text"
              placeholder="e.g. SQL Joins, React State, Chapter 2"
              value={topicFocus}
              onChange={(e) => setTopicFocus(e.target.value)}
              className="w-full p-3.5 bg-gray-50 border border-gray-200 rounded-2xl text-sm font-bold outline-none focus:border-orange-500"
            />
          </div>
        </div>

        {relevantDocs.length > 0 && (
          <div>
            <label className="block text-[10px] font-black uppercase text-gray-400 tracking-widest mb-2">
              Source Materials ({selectedDocIds.length === 0 ? 'Auto-selecting best matching documents' : `${selectedDocIds.length} selected`})
            </label>
            <div className="flex flex-wrap gap-2">
              {relevantDocs.map((doc) => {
                const active = selectedDocIds.includes(doc.id);
                return (
                  <button
                    key={doc.id}
                    onClick={() =>
                      setSelectedDocIds((prev) =>
                        prev.includes(doc.id) ? prev.filter((id) => id !== doc.id) : [...prev, doc.id]
                      )
                    }
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-all ${
                      active
                        ? 'bg-orange-500 text-white border-orange-500'
                        : 'bg-gray-50 text-gray-600 border-gray-200 hover:border-orange-300'
                    }`}
                  >
                    📄 {doc.fileName}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-2xl text-xs font-bold">
            {errorMsg}
          </div>
        )}

        <div className="flex justify-end">
          <button
            onClick={handleGenerateQuiz}
            disabled={isGenerating}
            className="px-8 py-4 bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-lg shadow-orange-100 flex items-center gap-2 transition-all"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Generating Quiz from Materials...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" /> Generate Quiz
              </>
            )}
          </button>
        </div>
      </div>

      {/* Active Quiz / Graded Results */}
      {quiz && (
        <div className="bg-white p-8 rounded-[40px] border border-gray-100 shadow-sm space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-gray-100 pb-6">
            <div>
              <h3 className="text-2xl font-black text-blue-900">{quiz.quizTitle}</h3>
              <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mt-1">
                Difficulty: {difficulty} • {quiz.questions.length} Questions
                {sourcesUsed.length > 0 ? ` • Sources: ${sourcesUsed.join(', ')}` : ''}
              </p>
            </div>
            {gradeReport && (
              <div className="px-6 py-4 bg-emerald-50 border-2 border-emerald-400 rounded-3xl flex items-center gap-4">
                <Trophy className="w-8 h-8 text-emerald-600" />
                <div>
                  <p className="text-2xl font-black text-emerald-900">
                    {gradeReport.earnedPoints} / {gradeReport.totalPoints} ({gradeReport.percentage}%)
                  </p>
                  <p className="text-[10px] font-black uppercase text-emerald-600 tracking-widest">
                    Final Quiz Score
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-6">
            {quiz.questions.map((q, idx) => {
              const graded = gradeReport?.results.find((r) => r.id === q.id);
              const currentAns = answers[q.id] || '';
              return (
                <div
                  key={q.id}
                  className={`p-6 rounded-3xl border-2 space-y-4 ${
                    graded
                      ? graded.isCorrect
                        ? 'bg-emerald-50/40 border-emerald-200'
                        : 'bg-red-50/40 border-red-200'
                      : 'bg-gray-50 border-gray-200'
                  }`}
                >
                  <div className="flex justify-between items-start gap-4">
                    <p className="font-black text-gray-900">
                      <span className="text-orange-500 mr-2">Q{idx + 1}.</span>
                      {q.question}
                    </p>
                    <span className="px-2.5 py-1 bg-white border rounded-full text-[9px] font-black uppercase text-gray-500 flex-shrink-0">
                      {q.type.replace('_', ' ')}
                    </span>
                  </div>

                  {q.type === 'short' ? (
                    <textarea
                      disabled={Boolean(gradeReport)}
                      placeholder="Write your short answer here..."
                      value={currentAns}
                      onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                      className="w-full h-24 p-4 bg-white border border-gray-200 rounded-2xl text-sm font-medium outline-none focus:border-orange-500"
                    />
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {q.options.map((opt, oIdx) => {
                        const isSelected = currentAns === opt;
                        let optClass = 'bg-white border-gray-200 text-gray-700 hover:border-blue-400';
                        if (gradeReport) {
                          if (opt.toLowerCase() === q.correctAnswer.toLowerCase()) {
                            optClass = 'bg-emerald-100 border-emerald-500 text-emerald-900';
                          } else if (isSelected && !graded?.isCorrect) {
                            optClass = 'bg-red-100 border-red-400 text-red-900';
                          }
                        } else if (isSelected) {
                          optClass = 'bg-blue-900 border-blue-900 text-white shadow-md';
                        }

                        return (
                          <button
                            key={oIdx}
                            disabled={Boolean(gradeReport)}
                            onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                            className={`p-4 rounded-2xl border-2 text-left text-sm font-bold transition-all ${optClass}`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {graded && (
                    <div className="p-4 bg-white rounded-2xl border border-gray-200 space-y-1 text-xs">
                      <div className="flex items-center gap-2 font-black">
                        {graded.isCorrect ? (
                          <span className="text-emerald-600 flex items-center gap-1">
                            <CheckCircle2 className="w-4 h-4" /> Correct ({graded.score} pt)
                          </span>
                        ) : (
                          <span className="text-red-600 flex items-center gap-1">
                            <XCircle className="w-4 h-4" /> Score: {graded.score} pt • {graded.feedback}
                          </span>
                        )}
                      </div>
                      <p className="text-gray-600">
                        <span className="font-black text-blue-900">Explanation: </span>
                        {graded.explanation}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex justify-end gap-4 pt-4">
            {!gradeReport ? (
              <button
                onClick={handleSubmitQuiz}
                disabled={isGrading}
                className="px-10 py-4 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-lg flex items-center gap-2"
              >
                {isGrading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Grading Answers...
                  </>
                ) : (
                  <>
                    <ClipboardCheck className="w-4 h-4" /> Submit & View Score
                  </>
                )}
              </button>
            ) : (
              <button
                onClick={handleGenerateQuiz}
                className="px-8 py-4 bg-blue-900 hover:bg-blue-800 text-white rounded-2xl font-black text-xs uppercase tracking-widest flex items-center gap-2"
              >
                <RefreshCw className="w-4 h-4" /> Generate Another Quiz
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
