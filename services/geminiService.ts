import {
  KnowledgeDocument,
  MaterialCategory,
  StudyMode,
  StudySource,
  ExamType,
  ExamPrepPack,
  PastPaperAnalysis,
  QuizQuestionType,
  QuizDifficulty,
  GeneratedQuiz,
  QuizQuestion,
  QuizGradeReport,
} from '../types';

// --- EXISTING FUNCTIONS (Server-Side Proxied, Signatures Preserved) ---

export const checkLiveness = async (imageBase64: string): Promise<boolean> => {
  try {
    const res = await fetch('/api/gemini/liveness', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageBase64 }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      console.error('Liveness check failed:', err.error || res.statusText);
      return false;
    }
    const data = await res.json();
    return Boolean(data.isLive);
  } catch (error) {
    console.error('Liveness check failed:', error);
    return false;
  }
};

export const chatWithAIInstructor = async (message: string, history: any[]) => {
  const res = await fetch('/api/gemini/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message,
      history,
      systemInstruction:
        'You are the EduOS AI Instructor. You help students with technical concepts, career advice, and academic support in a friendly, encouraging manner.',
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Chat failed');
  return data.text;
};

export const getProResponse = async (message: string, imageBase64?: string) => {
  const res = await fetch('/api/gemini/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message,
      imageBase64,
      systemInstruction:
        'You are the EduOS Master Assistant. You use advanced reasoning to solve complex academic and administrative problems for academic institutions on EduOS. You can analyze images, explain code, and provide detailed career roadmaps.',
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'AI Assistant error');
  return data.text;
};

export const transcribeAudio = async (audioBase64: string, mimeType = 'audio/webm'): Promise<string> => {
  const res = await fetch('/api/gemini/transcribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ audioBase64, mimeType }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Transcription failed');
  return data.text || '';
};

export const speakText = async (text: string) => {
  const res = await fetch('/api/gemini/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  });
  const data = await res.json();
  const base64Audio = data.audioBase64;
  if (base64Audio) {
    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({
      sampleRate: 24000,
    });
    const bytes = atob(base64Audio);
    const len = bytes.length;
    const arrayBuffer = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      arrayBuffer[i] = bytes.charCodeAt(i);
    }

    const dataInt16 = new Int16Array(arrayBuffer.buffer);
    const buffer = audioContext.createBuffer(1, dataInt16.length, 24000);
    const channelData = buffer.getChannelData(0);
    for (let i = 0; i < dataInt16.length; i++) {
      channelData[i] = dataInt16[i] / 32768.0;
    }

    const source = audioContext.createBufferSource();
    source.buffer = buffer;
    source.connect(audioContext.destination);
    source.start();
  }
};

// --- KNOWLEDGE BASE API ---

export const fetchKnowledgeDocuments = async (courseId?: string, institutionId?: string): Promise<KnowledgeDocument[]> => {
  const params = new URLSearchParams();
  if (courseId) params.set('courseId', courseId);
  if (institutionId) params.set('institutionId', institutionId);
  const qs = params.toString() ? `?${params.toString()}` : '';
  const res = await fetch(`/api/kb/documents${qs}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to load documents');
  return data.documents || [];
};

export const uploadKnowledgeDocument = async (payload: {
  institutionId?: string;
  fileName: string;
  fileType: string;
  mimeType?: string;
  base64Data?: string;
  rawText?: string;
  materialCategory: MaterialCategory;
  courseId: string;
  subjectId?: string;
  uploadedBy: string;
  uploadedByName: string;
}): Promise<{ document: KnowledgeDocument; chunkCount: number }> => {
  const res = await fetch('/api/kb/upload', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Document upload failed');
  return data;
};

export const deleteKnowledgeDocument = async (id: string): Promise<boolean> => {
  const res = await fetch(`/api/kb/documents/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Delete failed');
  return Boolean(data.deleted);
};

// --- RAG AI STUDY ASSISTANT ---

export interface StudyAssistantAcademicContext {
  courseOutlines?: string[];
  classroomMaterials?: string[];
  assignmentsAndTasks?: string[];
  academicCalendar?: string[];
}

export const queryStudyAssistant = async (payload: {
  query: string;
  institutionId?: string;
  courseId?: string;
  subjectId?: string;
  mode: StudyMode;
  history?: { role: 'user' | 'ai'; text: string }[];
  academicContext?: StudyAssistantAcademicContext;
}): Promise<{ answer: string; sources: StudySource[] }> => {
  const res = await fetch('/api/ai/study-assistant', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Study assistant failed');
  return data;
};

// --- EXAM PREPARATION AGENT ---

export const generateExamPrepPack = async (payload: {
  institutionId?: string;
  courseId: string;
  courseTitle: string;
  subjectId: string;
  subjectTitle: string;
  examType: ExamType;
  customFocus?: string;
}): Promise<{ prepData: ExamPrepPack; sourcesUsed: string[] }> => {
  const res = await fetch('/api/ai/exam-prep', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Exam preparation failed');
  return data;
};

// --- PAST PAPER ANALYZER ---

export const analyzePastPapers = async (payload: {
  documentIds?: string[];
  uploadedFiles?: { fileName: string; mimeType?: string; base64Data?: string; rawText?: string }[];
  subjectTitle?: string;
}): Promise<{ analysis: PastPaperAnalysis; papersAnalyzed: string[] }> => {
  const res = await fetch('/api/ai/past-paper-analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Past paper analysis failed');
  return data;
};

// --- QUIZ GENERATOR & GRADER ---

export const generateQuiz = async (payload: {
  institutionId?: string;
  courseId?: string;
  subjectId?: string;
  subjectTitle?: string;
  documentIds?: string[];
  questionTypes: QuizQuestionType[];
  difficulty: QuizDifficulty;
  count: number;
  topicFocus?: string;
}): Promise<{ quiz: GeneratedQuiz; sourcesUsed: string[] }> => {
  const res = await fetch('/api/ai/quiz-generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Quiz generation failed');
  return data;
};

export const gradeQuiz = async (payload: {
  questions: QuizQuestion[];
  answers: Record<string, string>;
}): Promise<QuizGradeReport> => {
  const res = await fetch('/api/ai/quiz-grade', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Quiz grading failed');
  return data;
};
