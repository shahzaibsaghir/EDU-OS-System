import React, { useState, useRef } from 'react';
import { Course, KnowledgeDocument, PastPaperAnalysis, Subject } from '../types';
import { analyzePastPapers } from '../services/geminiService';
import {
  FileSearch,
  Upload,
  CheckSquare,
  Square,
  Loader2,
  Flame,
  AlertTriangle,
  CheckCircle,
  BarChart3,
  Sparkles,
  Trash2,
} from 'lucide-react';

interface PastPaperAnalyzerProps {
  courses: Course[];
  subjects: Subject[];
  documents: KnowledgeDocument[];
}

interface LocalUploadedPaper {
  id: string;
  fileName: string;
  mimeType?: string;
  base64Data?: string;
  rawText?: string;
}

export const PastPaperAnalyzer: React.FC<PastPaperAnalyzerProps> = ({
  courses,
  subjects,
  documents,
}) => {
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [localPapers, setLocalPapers] = useState<LocalUploadedPaper[]>([]);
  const [pastedText, setPastedText] = useState('');
  const [subjectTitle, setSubjectTitle] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<PastPaperAnalysis | null>(null);
  const [papersAnalyzed, setPapersAnalyzed] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const pastPaperDocs = documents.filter((d) => d.materialCategory === 'past_paper');
  const otherDocs = documents.filter((d) => d.materialCategory !== 'past_paper');

  const toggleDoc = (id: string) => {
    setSelectedDocIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []) as File[];
    for (const file of files) {
      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Read error'));
        reader.readAsDataURL(file);
      });
      setLocalPapers((prev) => [
        ...prev,
        {
          id: `lp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          fileName: file.name,
          mimeType: file.type,
          base64Data,
        },
      ]);
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleAnalyze = async () => {
    setErrorMsg(null);
    const uploadedFiles: { fileName: string; mimeType?: string; base64Data?: string; rawText?: string }[] =
      localPapers.map((lp) => ({
        fileName: lp.fileName,
        mimeType: lp.mimeType,
        base64Data: lp.base64Data,
      }));

    if (pastedText.trim()) {
      uploadedFiles.push({
        fileName: 'Pasted_Past_Paper.txt',
        rawText: pastedText.trim(),
      });
    }

    if (selectedDocIds.length === 0 && uploadedFiles.length === 0) {
      setErrorMsg('Please select at least one past paper from the Knowledge Base or upload/paste a past paper.');
      return;
    }

    setIsAnalyzing(true);
    try {
      const res = await analyzePastPapers({
        documentIds: selectedDocIds,
        uploadedFiles,
        subjectTitle: subjectTitle || undefined,
      });
      setAnalysis(res.analysis);
      setPapersAnalyzed(res.papersAnalyzed || []);
    } catch (err: any) {
      setErrorMsg(err.message || 'Past paper analysis failed.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Header & Selector */}
      <div className="bg-white p-8 rounded-[40px] border border-gray-100 shadow-sm space-y-6">
        <div>
          <span className="px-3 py-1 bg-orange-100 text-orange-600 rounded-full text-[10px] font-black uppercase tracking-widest inline-flex items-center gap-1 mb-2">
            <FileSearch className="w-3 h-3" /> Exam Intelligence
          </span>
          <h2 className="text-3xl font-black text-blue-900 tracking-tighter">Past Paper Analyzer 🔍</h2>
          <p className="text-sm text-gray-500 mt-1">
            Select teacher-uploaded past papers or upload your own to uncover recurring topics, question patterns, topic weightage, and priority tiers.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Select from Knowledge Base */}
          <div className="p-6 bg-gray-50 border border-gray-200 rounded-3xl space-y-4">
            <h3 className="text-sm font-black text-blue-900 uppercase tracking-widest">
              1. Select from Knowledge Base ({pastPaperDocs.length} Past Papers)
            </h3>
            <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
              {[...pastPaperDocs, ...otherDocs].map((doc) => {
                const selected = selectedDocIds.includes(doc.id);
                const course = courses.find((c) => c.id === doc.courseId);
                return (
                  <button
                    key={doc.id}
                    onClick={() => toggleDoc(doc.id)}
                    className={`w-full p-3 rounded-2xl border text-left flex items-center gap-3 transition-all ${
                      selected
                        ? 'bg-orange-50 border-orange-400 text-orange-900'
                        : 'bg-white border-gray-200 hover:border-blue-300'
                    }`}
                  >
                    {selected ? (
                      <CheckSquare className="w-4 h-4 text-orange-500 flex-shrink-0" />
                    ) : (
                      <Square className="w-4 h-4 text-gray-400 flex-shrink-0" />
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-xs truncate">{doc.fileName}</p>
                      <p className="text-[10px] text-gray-400 uppercase font-bold">
                        {course?.code || doc.courseId} • {doc.materialCategory.replace('_', ' ')}
                      </p>
                    </div>
                  </button>
                );
              })}
              {documents.length === 0 && (
                <p className="text-xs text-gray-400 italic py-6 text-center">
                  No documents in Knowledge Base yet. Upload papers on the right!
                </p>
              )}
            </div>
          </div>

          {/* Upload or Paste */}
          <div className="p-6 bg-gray-50 border border-gray-200 rounded-3xl space-y-4">
            <h3 className="text-sm font-black text-blue-900 uppercase tracking-widest">
              2. Or Upload / Paste Past Papers
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select
                value={subjectTitle}
                onChange={(e) => setSubjectTitle(e.target.value)}
                className="p-3 bg-white border border-gray-200 rounded-2xl text-xs font-bold outline-none"
              >
                <option value="">Subject (Auto-detect)</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.title}>
                    {s.title} ({s.code})
                  </option>
                ))}
              </select>
              <button
                onClick={() => fileInputRef.current?.click()}
                className="p-3 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2"
              >
                <Upload className="w-4 h-4" /> Upload PDF / DOCX / Img
              </button>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pdf,.docx,.txt,.md,.png,.jpg,.jpeg"
                className="hidden"
                onChange={handleFileUpload}
              />
            </div>

            {localPapers.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {localPapers.map((lp) => (
                  <div
                    key={lp.id}
                    className="flex items-center gap-2 px-3 py-1.5 bg-white border border-blue-200 rounded-xl text-xs font-bold text-blue-900"
                  >
                    <span className="truncate max-w-[160px]">{lp.fileName}</span>
                    <button
                      onClick={() => setLocalPapers((prev) => prev.filter((item) => item.id !== lp.id))}
                      className="text-red-500 hover:text-red-700"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <textarea
              placeholder="Or paste past paper questions text directly here..."
              value={pastedText}
              onChange={(e) => setPastedText(e.target.value)}
              className="w-full h-24 p-3 bg-white border border-gray-200 rounded-2xl text-xs font-medium outline-none focus:border-orange-500"
            />
          </div>
        </div>

        {errorMsg && (
          <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-2xl text-xs font-bold">
            {errorMsg}
          </div>
        )}

        <div className="flex justify-end">
          <button
            onClick={handleAnalyze}
            disabled={isAnalyzing}
            className="px-8 py-4 bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-lg shadow-orange-100 flex items-center gap-2 transition-all"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Analyzing Question Patterns & Weightage...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" /> Run Past Paper Analysis
              </>
            )}
          </button>
        </div>
      </div>

      {/* Analysis Output */}
      {analysis && (
        <div className="space-y-8">
          {/* Executive Summary */}
          <div className="bg-white p-8 rounded-[40px] border border-gray-100 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xl font-black text-blue-900">Executive Pattern Summary 📊</h3>
              <span className="text-[10px] font-black uppercase tracking-widest text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full">
                Analyzed: {papersAnalyzed.join(', ')}
              </span>
            </div>
            <p className="text-sm text-gray-700 leading-relaxed">{analysis.summary}</p>
          </div>

          {/* PRIORITY TIERS: HIGH / MEDIUM / LOW */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* High Priority */}
            <div className="bg-white p-7 rounded-[36px] border-2 border-red-200 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-black text-red-700 flex items-center gap-2">
                  <Flame className="w-5 h-5 text-red-500" /> High Priority Topics
                </h3>
                <span className="px-2.5 py-1 bg-red-100 text-red-700 rounded-full text-[10px] font-black uppercase">
                  Must Study
                </span>
              </div>
              <div className="space-y-3">
                {analysis.highPriorityTopics.map((t, i) => (
                  <div key={i} className="p-4 bg-red-50/70 border border-red-100 rounded-2xl space-y-2">
                    <div className="flex justify-between items-start gap-2">
                      <p className="font-black text-gray-900 text-sm">{t.topic}</p>
                      <span className="px-2 py-0.5 bg-red-600 text-white rounded-full text-[10px] font-black">
                        {t.weightagePercent}%
                      </span>
                    </div>
                    <p className="text-xs text-gray-600">{t.reason}</p>
                    {t.sampleQuestions.length > 0 && (
                      <ul className="text-[11px] text-red-900/80 list-disc list-inside pt-1 space-y-0.5">
                        {t.sampleQuestions.slice(0, 2).map((q, qIdx) => (
                          <li key={qIdx}>{q}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Medium Priority */}
            <div className="bg-white p-7 rounded-[36px] border-2 border-orange-200 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-black text-orange-700 flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-orange-500" /> Medium Priority Topics
                </h3>
                <span className="px-2.5 py-1 bg-orange-100 text-orange-700 rounded-full text-[10px] font-black uppercase">
                  Recommended
                </span>
              </div>
              <div className="space-y-3">
                {analysis.mediumPriorityTopics.map((t, i) => (
                  <div key={i} className="p-4 bg-orange-50/70 border border-orange-100 rounded-2xl space-y-2">
                    <div className="flex justify-between items-start gap-2">
                      <p className="font-black text-gray-900 text-sm">{t.topic}</p>
                      <span className="px-2 py-0.5 bg-orange-500 text-white rounded-full text-[10px] font-black">
                        {t.weightagePercent}%
                      </span>
                    </div>
                    <p className="text-xs text-gray-600">{t.reason}</p>
                    {t.sampleQuestions.length > 0 && (
                      <ul className="text-[11px] text-orange-900/80 list-disc list-inside pt-1 space-y-0.5">
                        {t.sampleQuestions.slice(0, 2).map((q, qIdx) => (
                          <li key={qIdx}>{q}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Low Priority */}
            <div className="bg-white p-7 rounded-[36px] border-2 border-emerald-200 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-black text-emerald-700 flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-emerald-500" /> Low Priority Topics
                </h3>
                <span className="px-2.5 py-1 bg-emerald-100 text-emerald-700 rounded-full text-[10px] font-black uppercase">
                  Quick Review
                </span>
              </div>
              <div className="space-y-3">
                {analysis.lowPriorityTopics.map((t, i) => (
                  <div key={i} className="p-4 bg-emerald-50/70 border border-emerald-100 rounded-2xl space-y-2">
                    <div className="flex justify-between items-start gap-2">
                      <p className="font-black text-gray-900 text-sm">{t.topic}</p>
                      <span className="px-2 py-0.5 bg-emerald-600 text-white rounded-full text-[10px] font-black">
                        {t.weightagePercent}%
                      </span>
                    </div>
                    <p className="text-xs text-gray-600">{t.reason}</p>
                    {t.sampleQuestions.length > 0 && (
                      <ul className="text-[11px] text-emerald-900/80 list-disc list-inside pt-1 space-y-0.5">
                        {t.sampleQuestions.slice(0, 2).map((q, qIdx) => (
                          <li key={qIdx}>{q}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Topic Weightage + Question Patterns */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="bg-white p-8 rounded-[40px] border border-gray-100 shadow-sm space-y-5">
              <h3 className="text-xl font-black text-blue-900 flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-blue-600" /> Topic Weightage Distribution
              </h3>
              <div className="space-y-4">
                {analysis.topicWeightage.map((tw, idx) => (
                  <div key={idx} className="space-y-1.5">
                    <div className="flex justify-between text-xs font-black text-gray-800">
                      <span>{tw.topic}</span>
                      <span className="text-orange-600">
                        {tw.percentage}% ({tw.questionCount} Qs)
                      </span>
                    </div>
                    <div className="h-3 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-blue-600 to-orange-500 rounded-full"
                        style={{ width: `${Math.min(100, Math.max(4, tw.percentage))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white p-8 rounded-[40px] border border-gray-100 shadow-sm space-y-5">
              <h3 className="text-xl font-black text-blue-900">Recurring Question Patterns 🔄</h3>
              <div className="space-y-3">
                {analysis.questionPatterns.map((qp, idx) => (
                  <div key={idx} className="p-4 bg-blue-50/60 border border-blue-100 rounded-2xl">
                    <div className="flex justify-between items-center mb-1">
                      <p className="font-black text-blue-900 text-sm">{qp.pattern}</p>
                      <span className="px-2.5 py-0.5 bg-blue-600 text-white rounded-full text-[9px] font-black uppercase">
                        {qp.frequency}
                      </span>
                    </div>
                    <p className="text-xs text-gray-600">{qp.description}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Important Concepts & Recommended Strategy */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="bg-white p-8 rounded-[40px] border border-gray-100 shadow-sm space-y-4">
              <h3 className="text-xl font-black text-blue-900">Frequently Tested Concepts 💡</h3>
              <div className="space-y-3">
                {analysis.importantConcepts.map((ic, idx) => (
                  <div key={idx} className="p-4 bg-gray-50 border border-gray-200 rounded-2xl">
                    <div className="flex justify-between items-center mb-1">
                      <p className="font-black text-gray-900 text-sm">{ic.concept}</p>
                      <span className="text-[10px] font-black text-orange-600 uppercase">
                        Seen {ic.appearanceCount}x
                      </span>
                    </div>
                    <p className="text-xs text-gray-600">{ic.explanation}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white p-8 rounded-[40px] border border-gray-100 shadow-sm space-y-4">
              <h3 className="text-xl font-black text-blue-900">Recommended Exam Strategy 🧭</h3>
              <div className="space-y-3">
                {analysis.recommendedStrategy.map((step, idx) => (
                  <div key={idx} className="p-4 bg-emerald-50/60 border border-emerald-100 rounded-2xl flex items-start gap-3">
                    <span className="w-6 h-6 bg-emerald-600 text-white rounded-lg flex items-center justify-center text-xs font-black flex-shrink-0">
                      {idx + 1}
                    </span>
                    <p className="text-xs font-bold text-gray-800 leading-relaxed">{step}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
