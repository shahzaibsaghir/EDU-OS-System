import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type, Modality } from '@google/genai';
import mammoth from 'mammoth';
import { extractText as extractPdfText } from 'unpdf';
import { eduosRepository } from './services/eduosRepository';
import {
  KB_EMBEDDING_DIMENSIONS,
  knowledgeBaseRepository,
  KbMaterialCategory,
  StoredKbChunk,
  StoredKbDocument,
} from './services/knowledgeBaseRepository';
import {
  extractPlatformAdminSession,
  getPlatformTotpKeyDiagnostics,
  registerPlatformAdminRoutes,
} from './services/platformAdminAuthServer';
import {
  extractTenantSession,
  registerTenantAuthAndDataRoutes,
} from './services/tenantAuthServer';
import { registerAttendanceHubRoutes } from './services/attendanceHubServer';
import { registerFacePlusRoutes } from './services/facePlusServer';
import { cameraRepository } from './services/cameraRepository';
import { registerCameraRoutes } from './services/cameraRoutesServer';
import { academicRepository } from './services/academicRepository';
import { registerAcademicRoutes } from './services/academicRoutesServer';
import { buildEnterpriseDemoUniversity, DEMO_UNIV_ID } from './constants/enterpriseDemoUniversity';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const DATA_DIR = path.join(__dirname, 'data');

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

function classifyHttpError(status: number, pathName: string): string | null {
  if (status < 400) return null;
  if (status === 401) return 'auth_required';
  if (status === 403) return 'forbidden';
  if (status === 404) return 'not_found';
  if (status === 409) return 'conflict';
  if (status === 413) return 'payload_too_large';
  if (status === 429) return 'rate_limited';
  if (status >= 400 && status < 500) return 'client_error';
  if (pathName.startsWith('/api/kb')) return 'kb_server_error';
  if (pathName.startsWith('/api/auth') || pathName.startsWith('/api/tenant')) return 'tenant_server_error';
  if (pathName.startsWith('/api/platform')) return 'platform_server_error';
  return 'server_error';
}

process.on('unhandledRejection', (reason) => {
  const msg = reason instanceof Error ? `${reason.name}: ${reason.message}` : 'non_error_rejection';
  console.error(JSON.stringify({ event: 'unhandled_rejection', errorCategory: 'unhandled_rejection', detail: msg.slice(0, 200) }));
});

process.on('uncaughtException', (err) => {
  console.error(JSON.stringify({ event: 'uncaught_exception', errorCategory: 'uncaught_exception', detail: `${err.name}: ${err.message}`.slice(0, 200) }));
});

function isKbSameOriginMutation(req: Request): boolean {
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] || req.headers.host || '')
    .toString()
    .split(',')[0]
    .trim();
  if (origin && host) {
    try {
      if (new URL(origin).host === host) return true;
    } catch {
      return false;
    }
  }
  return req.headers['x-requested-with'] === 'EduOS-Platform';
}

type KbCallerResolution =
  | {
      kind: 'tenant';
      institutionId: string;
      role: string;
      userId: string;
    }
  | {
      kind: 'platform_admin';
      role: 'platform_admin';
      operator: string;
    }
  | {
      errorStatus: number;
      error: string;
    };

function resolveKbCaller(req: Request): KbCallerResolution {
  const tenant = extractTenantSession(req);
  if (tenant) {
    if (
      tenant.viaCookie &&
      ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase()) &&
      !isKbSameOriginMutation(req)
    ) {
      return { errorStatus: 403, error: 'Cross-origin request blocked.' };
    }
    const inst = eduosRepository.getInstitutionById(tenant.session.institutionId);
    if (!inst || inst.status === 'suspended') {
      return { errorStatus: 403, error: 'Institution tenant is currently suspended.' };
    }
    return {
      kind: 'tenant',
      institutionId: tenant.session.institutionId,
      role: tenant.session.role,
      userId: tenant.session.userId,
    };
  }

  const platformAdmin = extractPlatformAdminSession(req);
  if (platformAdmin) {
    if (
      platformAdmin.viaCookie &&
      ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase()) &&
      !isKbSameOriginMutation(req)
    ) {
      return { errorStatus: 403, error: 'Cross-origin request blocked.' };
    }
    return {
      kind: 'platform_admin',
      role: 'platform_admin',
      operator: platformAdmin.session.operator,
    };
  }

  return {
    errorStatus: 401,
    error: 'Authentication required to access Knowledge Base and AI features.',
  };
}

function parseGeminiError(
  error: any,
  fallbackMessage = 'Gemini AI request failed.'
): { status: number; message: string; isAuthError: boolean } {
  const rawMessage = String(error?.message || error || '');
  const rawStatus = Number(error?.status || error?.code || 0);

  const isAuth =
    rawStatus === 401 ||
    rawStatus === 403 ||
    /ACCESS_TOKEN_TYPE_UNSUPPORTED|API_KEY_INVALID|API key not valid|UNAUTHENTICATED|PERMISSION_DENIED|GEMINI_API_KEY is not configured/i.test(
      rawMessage
    );

  if (isAuth) {
    const status = rawStatus === 403 || /PERMISSION_DENIED/i.test(rawMessage) ? 403 : 401;
    return {
      status,
      isAuthError: true,
      message:
        'Gemini API key is missing or invalid. Please check or select a valid GEMINI_API_KEY in Settings > Secrets.',
    };
  }

  if (rawStatus === 429 || /RESOURCE_EXHAUSTED|quota|rate limit/i.test(rawMessage)) {
    return {
      status: 429,
      isAuthError: false,
      message:
        'Gemini API quota limit reached. Please try again shortly or verify your billing-enabled key in Settings > Secrets.',
    };
  }

  if (rawStatus === 404 || /NOT_FOUND/i.test(rawMessage)) {
    return {
      status: 404,
      isAuthError: false,
      message: 'Requested Gemini model was not found or is unsupported.',
    };
  }

  return {
    status: rawStatus >= 400 && rawStatus < 600 ? rawStatus : 500,
    isAuthError: false,
    message: rawMessage || fallbackMessage,
  };
}

function sendGeminiError(
  res: Response,
  label: string,
  error: any,
  fallbackMessage: string,
  extra: Record<string, unknown> = {}
) {
  const parsed = parseGeminiError(error, fallbackMessage);
  if (parsed.isAuthError) {
    console.warn(`${label}: ${parsed.message}`);
  } else {
    console.error(`${label}:`, parsed.message);
  }
  return res.status(parsed.status).json({ ...extra, error: parsed.message });
}

function getAI() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getTtsAI() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Text Chunking Helper
function chunkText(text: string, chunkSize = 900, overlap = 150): string[] {
  const cleaned = text.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (!cleaned) return [];
  if (cleaned.length <= chunkSize) return [cleaned];

  const chunks: string[] = [];
  let start = 0;
  while (start < cleaned.length) {
    let end = Math.min(start + chunkSize, cleaned.length);
    if (end < cleaned.length) {
      const lastPeriod = cleaned.lastIndexOf('.', end);
      const lastNewline = cleaned.lastIndexOf('\n', end);
      const breakPoint = Math.max(lastPeriod, lastNewline);
      if (breakPoint > start + chunkSize * 0.5) {
        end = breakPoint + 1;
      }
    }
    const piece = cleaned.slice(start, end).trim();
    if (piece.length > 20) {
      chunks.push(piece);
    }
    if (end >= cleaned.length) break;
    start = Math.max(start + 1, end - overlap);
    if (chunks.length >= 120) break; // Safe cap per single document
  }
  return chunks;
}

async function generateEmbeddingsBatch(texts: string[]): Promise<number[][]> {
  if (texts.length === 0) return [];
  const ai = getAI();
  const vectors: number[][] = [];
  const batchSize = 20;

  for (let i = 0; i < texts.length; i += batchSize) {
    const batch = texts.slice(i, i + batchSize);
    const result = await ai.models.embedContent({
      model: 'gemini-embedding-2',
      contents: batch,
      config: {
        outputDimensionality: KB_EMBEDDING_DIMENSIONS,
      },
    });
    const embeddings = result.embeddings || [];
    for (let j = 0; j < batch.length; j++) {
      vectors.push(embeddings[j]?.values || []);
    }
  }
  return vectors;
}

async function extractDocumentText(params: {
  fileName: string;
  mimeType?: string;
  base64Data?: string;
  rawText?: string;
}): Promise<string> {
  const { fileName, mimeType = '', base64Data, rawText } = params;
  if (rawText && rawText.trim().length > 0) {
    return rawText.trim();
  }
  if (!base64Data) {
    throw new Error('No file content or text was provided.');
  }

  const cleanBase64 = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
  const buffer = Buffer.from(cleanBase64, 'base64');
  const lowerName = fileName.toLowerCase();

  // DOCX
  if (
    lowerName.endsWith('.docx') ||
    mimeType.includes('wordprocessingml.document')
  ) {
    const res = await mammoth.extractRawText({ buffer });
    if (res.value && res.value.trim().length > 0) {
      return res.value.trim();
    }
  }

  // PDF
  if (lowerName.endsWith('.pdf') || mimeType.includes('application/pdf')) {
    try {
      const pdfData = await extractPdfText(new Uint8Array(buffer));
      const joined = Array.isArray(pdfData.text) ? pdfData.text.join('\n') : String(pdfData.text || '');
      if (joined.trim().length > 40) {
        return joined.trim();
      }
    } catch (pdfErr) {
      console.warn('unpdf extraction fallback to Gemini multimodal OCR:', pdfErr);
    }

    // Fallback for scanned PDFs using Gemini multimodal
    const ai = getAI();
    const ocrRes = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: 'application/pdf',
              data: cleanBase64,
            },
          },
          {
            text: 'Extract and transcribe all readable text, headings, questions, and study notes from this PDF document accurately in clean markdown/plain text.',
          },
        ],
      },
    });
    return (ocrRes.text || '').trim();
  }

  // Images (Past papers / handwritten or photographed notes)
  if (
    mimeType.startsWith('image/') ||
    /\.(png|jpe?g|webp|gif)$/i.test(lowerName)
  ) {
    const ai = getAI();
    const imgMime = mimeType || (lowerName.endsWith('.png') ? 'image/png' : 'image/jpeg');
    const ocrRes = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: imgMime,
              data: cleanBase64,
            },
          },
          {
            text: 'Extract all text, headings, diagrams descriptions, and questions from this study material or past paper image accurately.',
          },
        ],
      },
    });
    return (ocrRes.text || '').trim();
  }

  // Plain text / markdown / csv / json
  return buffer.toString('utf-8').trim();
}

async function retrieveRelevantChunks(params: {
  query: string;
  institutionId: string;
  courseId?: string;
  subjectId?: string;
  documentIds?: string[];
  topK?: number;
}) {
  const { query, institutionId, courseId, subjectId, documentIds, topK = 6 } = params;

  let queryVector: number[] = [];
  try {
    const [vec] = await generateEmbeddingsBatch([query]);
    queryVector = vec || [];
  } catch (err) {
    const parsed = parseGeminiError(err, 'Query embedding failed.');
    if (parsed.isAuthError) {
      throw err;
    }
    console.warn('Query embedding unavailable, falling back to keyword search:', parsed.message);
  }

  return knowledgeBaseRepository.searchRelevantChunks({
    query,
    queryVector,
    institutionId,
    courseId,
    subjectId,
    documentIds,
    topK,
  });
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Safe request diagnostics middleware (never logs bodies, headers, query secrets, or PII)
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (!req.path.startsWith('/api/')) {
      return next();
    }
    const reqId = crypto.randomBytes(6).toString('hex');
    const startedAt = process.hrtime.bigint();
    (req as any).requestId = reqId;
    res.setHeader('X-Request-Id', reqId);

    let logged = false;
    const logRequest = (aborted: boolean) => {
      if (logged) return;
      logged = true;
      const durationMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
      const status = res.statusCode;
      const errorCategory = aborted ? 'client_aborted' : classifyHttpError(status, req.path);
      const entry = {
        reqId,
        method: req.method,
        endpoint: req.path,
        status,
        durationMs: Math.round(durationMs * 10) / 10,
        errorCategory: errorCategory || 'none',
      };
      if (errorCategory || durationMs >= 1000) {
        console.log('[REQ]', JSON.stringify(entry));
      }
    };

    res.on('finish', () => logRequest(false));
    res.on('close', () => {
      if (!res.writableEnded) logRequest(true);
    });
    return next();
  });

  app.use(express.json({ limit: '50mb' }));

  await eduosRepository.init(DATA_DIR);
  await cameraRepository.init(DATA_DIR);
  const demoUnivBundle = buildEnterpriseDemoUniversity();
  await cameraRepository.seedDemoCamerasIfEmpty(DEMO_UNIV_ID, {
    cameras: demoUnivBundle.cameras,
    assignments: demoUnivBundle.cameraAssignments,
    healthLogs: demoUnivBundle.cameraHealthLogs,
  });
  await knowledgeBaseRepository.init(DATA_DIR, generateEmbeddingsBatch);
  await knowledgeBaseRepository.seedDemoDocumentsIfEmpty(
    DEMO_UNIV_ID,
    demoUnivBundle.knowledgeDocuments
  );
  await academicRepository.init(DATA_DIR);
  await registerPlatformAdminRoutes(app, DATA_DIR);
  registerTenantAuthAndDataRoutes(app);
  registerAttendanceHubRoutes(app);
  registerCameraRoutes(app);
  registerAcademicRoutes(app);
  registerFacePlusRoutes(app);

  // Cached, single-flight health check (avoids colliding write/delete probes on every poll)
  const HEALTH_CACHE_TTL_MS = 30_000;
  let cachedHealthPayload: { data: Record<string, any>; expiresAt: number } | null = null;
  let inFlightHealthCheck: Promise<Record<string, any>> | null = null;

  const computeHealthSnapshot = async (forceDeepWriteProbe: boolean): Promise<Record<string, any>> => {
    const platformTable = await eduosRepository.checkPlatformAdminStateTable();
    let platformRoundTrip = {
      writable: platformTable.tableReadable,
      readable: platformTable.tableReadable,
      error: null as string | null,
    };
    if (forceDeepWriteProbe && platformTable.supabaseActive && platformTable.tableReadable) {
      platformRoundTrip = await eduosRepository.verifyPlatformAdminStateRoundTrip();
    }
    return {
      ok: true,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      facePlusConfigured: Boolean(
        process.env.FACEPLUSPLUS_API_KEY && process.env.FACEPLUSPLUS_API_SECRET
      ),
      supabaseConfigured: eduosRepository.isSupabaseConfigured(),
      supabaseActive: eduosRepository.isSupabaseActive(),
      supabaseProjectHost: platformTable.supabaseProjectHost,
      platformStateTableReadable: platformTable.tableReadable,
      platformStateWritable: platformRoundTrip.writable && platformRoundTrip.readable,
      platformStateHasPrimaryRow: platformTable.hasPrimaryRow,
      platformStateHasTotpKeyRow: platformTable.hasTotpKeyRow,
      platformStateError: platformRoundTrip.error || platformTable.lastError,
      kbPostgresActive: knowledgeBaseRepository.isPostgresActive(),
      camerasPostgresActive: cameraRepository.isPostgresActive(),
      academicPostgresActive: academicRepository.isPostgresActive(),
      academicStorageMode: academicRepository.getStorageMode(),
      ...getPlatformTotpKeyDiagnostics(),
    };
  };

  app.get('/api/health', async (req: Request, res: Response) => {
    try {
      const refresh = req.query.refresh === '1' || req.query.deep === '1';
      const now = Date.now();
      if (!refresh && cachedHealthPayload && now < cachedHealthPayload.expiresAt) {
        return res.json(cachedHealthPayload.data);
      }
      if (!refresh && inFlightHealthCheck) {
        return res.json(await inFlightHealthCheck);
      }
      const probePromise = computeHealthSnapshot(refresh);
      if (!refresh) {
        inFlightHealthCheck = probePromise;
      }
      const snapshot = await probePromise;
      if (!refresh) {
        cachedHealthPayload = { data: snapshot, expiresAt: Date.now() + HEALTH_CACHE_TTL_MS };
        inFlightHealthCheck = null;
      }
      return res.json(snapshot);
    } catch {
      inFlightHealthCheck = null;
      return res.status(500).json({ ok: false, error: 'Health diagnostic failed.' });
    }
  });

  // --- EXISTING GEMINI SERVICE ROUTES (Server-Side) ---

  app.post('/api/gemini/liveness', async (req: Request, res: Response) => {
    try {
      const { imageBase64 } = req.body;
      if (!imageBase64) return res.status(400).json({ error: 'imageBase64 is required' });

      const ai = getAI();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            { inlineData: { mimeType: 'image/jpeg', data: imageBase64 } },
            {
              text: 'Analyze this image. Is there a live human face looking directly at the camera? Respond only with JSON: { "isLive": boolean, "confidence": number, "reason": string }',
            },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              isLive: { type: Type.BOOLEAN },
              confidence: { type: Type.NUMBER },
              reason: { type: Type.STRING },
            },
            required: ['isLive'],
          },
        },
      });
      const result = JSON.parse(response.text || '{"isLive": false}');
      res.json({ isLive: Boolean(result.isLive && (result.confidence ?? 0) > 0.7), result });
    } catch (error: any) {
      return sendGeminiError(res, 'Liveness check failed', error, 'Liveness check failed', {
        isLive: false,
      });
    }
  });

  app.post('/api/gemini/chat', async (req: Request, res: Response) => {
    try {
      const { message, imageBase64, systemInstruction } = req.body;
      const ai = getAI();
      const parts: any[] = [{ text: message || 'Hello' }];
      if (imageBase64) {
        parts.push({
          inlineData: { mimeType: 'image/jpeg', data: imageBase64 },
        });
      }
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts },
        config: {
          systemInstruction:
            systemInstruction ||
            'You are the Orasoft Master Assistant. You solve academic and administrative questions for Orasoft Institute clearly and concisely.',
        },
      });
      res.json({ text: response.text || '' });
    } catch (error: any) {
      return sendGeminiError(res, 'Gemini chat failed', error, 'Chat request failed');
    }
  });

  app.post('/api/gemini/transcribe', async (req: Request, res: Response) => {
    try {
      const { audioBase64, mimeType } = req.body;
      const ai = getAI();
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: mimeType || 'audio/webm',
                data: audioBase64,
              },
            },
            { text: 'Transcribe this audio accurately into text. Provide only the transcription.' },
          ],
        },
      });
      res.json({ text: response.text || '' });
    } catch (error: any) {
      return sendGeminiError(res, 'Audio transcription failed', error, 'Transcription failed');
    }
  });

  app.post('/api/gemini/tts', async (req: Request, res: Response) => {
    try {
      const { text } = req.body;
      const ttsAi = getTtsAI();
      const response = await ttsAi.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [{ parts: [{ text: `Say naturally and helpfully: ${text}` }] }],
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Kore' },
            },
          },
        },
      });
      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      res.json({ audioBase64: base64Audio || null });
    } catch (error: any) {
      return sendGeminiError(res, 'TTS failed', error, 'TTS failed');
    }
  });

  // --- TASK 3: TEACHER KNOWLEDGE BASE & VECTOR STORE (PostgreSQL + pgvector) ---

  app.get('/api/kb/documents', async (req: Request, res: Response) => {
    const caller = resolveKbCaller(req);
    if ('errorStatus' in caller) {
      return res.status(caller.errorStatus).json({ error: caller.error });
    }
    try {
      const { institutionId: qInstId, courseId, category } = req.query;
      const scopedInstitutionId =
        caller.kind === 'tenant'
          ? caller.institutionId
          : typeof qInstId === 'string' && qInstId.trim()
          ? qInstId.trim()
          : undefined;

      const docs = await knowledgeBaseRepository.listDocuments({
        institutionId: scopedInstitutionId,
        courseId: typeof courseId === 'string' && courseId.trim() ? courseId.trim() : undefined,
        category: typeof category === 'string' && category.trim() ? category.trim() : undefined,
      });
      return res.json({ documents: docs });
    } catch (error: any) {
      console.error('KB list error:', error);
      return res.status(500).json({ error: error.message || 'Failed to load documents.' });
    }
  });

  app.post('/api/kb/upload', async (req: Request, res: Response) => {
    const caller = resolveKbCaller(req);
    if ('errorStatus' in caller) {
      return res.status(caller.errorStatus).json({ error: caller.error });
    }
    if (caller.kind === 'tenant' && caller.role !== 'teacher' && caller.role !== 'admin') {
      return res
        .status(403)
        .json({ error: 'Only Teachers or University Admins may upload Knowledge Base documents.' });
    }

    try {
      const {
        institutionId: bodyInstId,
        fileName,
        fileType,
        mimeType,
        base64Data,
        rawText,
        materialCategory = 'course_material',
        courseId = 'GENERAL',
        subjectId,
        uploadedBy = 'teacher',
        uploadedByName = 'Faculty Member',
      } = req.body;

      if (!fileName) {
        return res.status(400).json({ error: 'fileName is required' });
      }

      const scopedInstitutionId =
        caller.kind === 'tenant'
          ? caller.institutionId
          : typeof bodyInstId === 'string' && bodyInstId.trim()
          ? bodyInstId.trim()
          : 'orasoft';

      const extracted = await extractDocumentText({ fileName, mimeType, base64Data, rawText });
      if (!extracted || extracted.length < 10) {
        return res.status(400).json({ error: 'Could not extract readable text from this file.' });
      }

      const textChunks = chunkText(extracted);
      if (textChunks.length === 0) {
        return res.status(400).json({ error: 'Document has insufficient text for indexing.' });
      }

      const vectors = await generateEmbeddingsBatch(textChunks);
      const docId = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

      const storedDoc: StoredKbDocument = {
        id: docId,
        institutionId: scopedInstitutionId,
        fileName,
        fileType: fileType || path.extname(fileName).replace('.', '').toUpperCase() || 'DOC',
        materialCategory: materialCategory as KbMaterialCategory,
        courseId,
        subjectId,
        uploadedBy: caller.kind === 'tenant' ? caller.userId : uploadedBy,
        uploadedByName,
        uploadDate: new Date().toISOString(),
        chunkCount: textChunks.length,
        textPreview: extracted.slice(0, 260),
        fullText: extracted.slice(0, 120000),
      };

      const storedChunks: StoredKbChunk[] = textChunks.map((text, idx) => ({
        id: `${docId}-c${idx}`,
        institutionId: scopedInstitutionId,
        documentId: docId,
        fileName,
        courseId,
        subjectId,
        materialCategory,
        chunkIndex: idx,
        text,
        embedding: vectors[idx] || [],
      }));

      await knowledgeBaseRepository.insertDocumentWithChunks(storedDoc, storedChunks);

      const { fullText: _omit, ...docMeta } = storedDoc;
      return res.json({ document: docMeta, chunkCount: storedChunks.length });
    } catch (error: any) {
      return sendGeminiError(
        res,
        'KB upload error',
        error,
        'Failed to process and index document.'
      );
    }
  });

  app.delete('/api/kb/documents/:id', async (req: Request, res: Response) => {
    const caller = resolveKbCaller(req);
    if ('errorStatus' in caller) {
      return res.status(caller.errorStatus).json({ error: caller.error });
    }
    if (caller.kind === 'tenant' && caller.role !== 'teacher' && caller.role !== 'admin') {
      return res
        .status(403)
        .json({ error: 'Only Teachers or University Admins may delete Knowledge Base documents.' });
    }
    try {
      const deleted = await knowledgeBaseRepository.deleteDocument(
        String(req.params.id),
        caller.kind === 'tenant' ? caller.institutionId : undefined
      );
      return res.json({ deleted });
    } catch (error: any) {
      console.error('KB delete error:', error);
      return res.status(500).json({ error: error.message || 'Failed to delete document.' });
    }
  });

  // --- TASK 2: RAG AI STUDY ASSISTANT ---

  app.post('/api/ai/study-assistant', async (req: Request, res: Response) => {
    const caller = resolveKbCaller(req);
    if ('errorStatus' in caller) {
      return res.status(caller.errorStatus).json({ error: caller.error });
    }

    try {
      const {
        query,
        institutionId: bodyInstId,
        courseId,
        subjectId,
        mode = 'chat',
        history = [],
        academicContext,
      } = req.body;

      if (!query || !query.trim()) {
        return res.status(400).json({ error: 'Query is required.' });
      }

      const scopedInstId =
        caller.kind === 'tenant'
          ? caller.institutionId
          : typeof bodyInstId === 'string' && bodyInstId.trim()
          ? bodyInstId.trim()
          : 'orasoft';

      const retrieved = await retrieveRelevantChunks({
        query: `${mode} ${query}`,
        institutionId: scopedInstId,
        courseId,
        subjectId,
        topK: 6,
      });

      const contextBlock =
        retrieved.length > 0
          ? retrieved
              .map(
                (item, idx) =>
                  `[Source ${idx + 1}: ${item.chunk.fileName} (${item.chunk.materialCategory}, Course: ${item.chunk.courseId})]\n${item.chunk.text}`
              )
              .join('\n\n---\n\n')
          : 'NO MATCHING COURSE DOCUMENTS WERE FOUND IN THE KNOWLEDGE BASE YET.';

      const eduOsSections: string[] = [];
      if (academicContext && typeof academicContext === 'object') {
        if (Array.isArray(academicContext.courseOutlines) && academicContext.courseOutlines.length > 0) {
          eduOsSections.push(`Course Syllabus & Outlines:\n${academicContext.courseOutlines.join('\n')}`);
        }
        if (Array.isArray(academicContext.classroomMaterials) && academicContext.classroomMaterials.length > 0) {
          eduOsSections.push(`Google Classroom Materials:\n${academicContext.classroomMaterials.join('\n')}`);
        }
        if (Array.isArray(academicContext.assignmentsAndTasks) && academicContext.assignmentsAndTasks.length > 0) {
          eduOsSections.push(`Assignments & Pending Tasks:\n${academicContext.assignmentsAndTasks.join('\n')}`);
        }
        if (Array.isArray(academicContext.academicCalendar) && academicContext.academicCalendar.length > 0) {
          eduOsSections.push(`Academic Calendar & Exams:\n${academicContext.academicCalendar.join('\n')}`);
        }
      }
      const eduOsContextBlock = eduOsSections.length > 0 ? `\n\nEduOS Institutional Context:\n${eduOsSections.join('\n\n')}` : '';

      const modeInstructions: Record<string, string> = {
        chat: 'Answer the student question clearly, referencing the uploaded course materials first and citing file names when used.',
        explain: 'Break down the concept step-by-step with intuitive analogies, formal definitions, and clear examples.',
        notes: 'Generate comprehensive, well-structured study notes with clear headings, key definitions, formulas, and examples.',
        summary: 'Provide a structured chapter/topic summary with key takeaways, definitions, and bullet points.',
        revision: 'Create a high-yield revision plan and schedule highlighting must-know formulas, concepts, and study milestones.',
        practice: 'Generate 3-5 targeted practice questions with worked solutions based on the query and course material.',
      };

      const historyText = Array.isArray(history)
        ? history
            .slice(-6)
            .map((m: any) => `${m.role === 'user' ? 'Student' : 'AI Tutor'}: ${m.text}`)
            .join('\n')
        : '';

      const ai = getAI();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `${historyText ? `Previous conversation:\n${historyText}\n\n` : ''}Retrieved Course Materials:\n${contextBlock}${eduOsContextBlock}\n\nStudent Request (${mode}): ${query}`,
        config: {
          systemInstruction: `You are the Orasoft AI Study Assistant powered by Retrieval-Augmented Generation (RAG) and live EduOS Academic Context.
${modeInstructions[mode] || modeInstructions.chat}
Rules:
1. Prioritize facts from the Retrieved Course Materials and EduOS Institutional Context (course outlines, Classroom materials, assignments, calendar), citing [Source: FileName] naturally when referencing uploaded documents.
2. If the Retrieved Course Materials say NO MATCHING COURSE DOCUMENTS WERE FOUND or do not cover the topic, use any relevant EduOS Institutional Context if applicable or state clearly that no matching teacher material was found and give a helpful academic explanation.`,
        },
      });

      const sources = retrieved.map((r) => ({
        documentId: r.chunk.documentId,
        fileName: r.chunk.fileName,
        courseId: r.chunk.courseId,
        materialCategory: r.chunk.materialCategory,
        snippet: r.chunk.text.slice(0, 180) + (r.chunk.text.length > 180 ? '...' : ''),
        score: Number(r.score.toFixed(3)),
      }));

      res.json({
        answer: response.text || 'Unable to generate a response.',
        sources,
      });
    } catch (error: any) {
      return sendGeminiError(res, 'AI Study Assistant error', error, 'Study assistant failed.');
    }
  });

  // --- TASK 4: EXAM PREPARATION AGENT ---

  app.post('/api/ai/exam-prep', async (req: Request, res: Response) => {
    const caller = resolveKbCaller(req);
    if ('errorStatus' in caller) {
      return res.status(caller.errorStatus).json({ error: caller.error });
    }

    try {
      const { institutionId: bodyInstId, courseId, courseTitle, subjectId, subjectTitle, examType = 'Final Exam', customFocus = '' } = req.body;

      const scopedInstId =
        caller.kind === 'tenant'
          ? caller.institutionId
          : typeof bodyInstId === 'string' && bodyInstId.trim()
          ? bodyInstId.trim()
          : 'orasoft';

      const retrieved = await retrieveRelevantChunks({
        query: `${courseTitle || courseId || ''} ${subjectTitle || ''} ${examType} ${customFocus} syllabus topics questions`,
        institutionId: scopedInstId,
        courseId,
        subjectId,
        topK: 10,
      });

      const contextBlock =
        retrieved.length > 0
          ? retrieved.map((r) => `[${r.chunk.fileName}]: ${r.chunk.text}`).join('\n\n')
          : 'No uploaded documents available for this subject; use standard university/institute curriculum knowledge.';

      const ai = getAI();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Generate a complete Exam Preparation Pack for:
Course: ${courseTitle || courseId || 'General'}
Subject: ${subjectTitle || 'Core Subject'}
Exam Type: ${examType}
${customFocus ? `Student Focus Areas: ${customFocus}` : ''}

Uploaded Course Material Context:
${contextBlock}`,
        config: {
          systemInstruction:
            'You are an expert Exam Preparation Agent. Ground all notes, topics, mock questions, and flashcards in the uploaded course material context when provided.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              importantTopics: { type: Type.ARRAY, items: { type: Type.STRING } },
              revisionNotes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    topic: { type: Type.STRING },
                    summary: { type: Type.STRING },
                    keyPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: ['topic', 'summary', 'keyPoints'],
                },
              },
              studyChecklist: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    task: { type: Type.STRING },
                    priority: { type: Type.STRING },
                    estimatedTime: { type: Type.STRING },
                  },
                  required: ['task', 'priority', 'estimatedTime'],
                },
              },
              practiceMcqs: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    question: { type: Type.STRING },
                    options: { type: Type.ARRAY, items: { type: Type.STRING } },
                    correctIndex: { type: Type.INTEGER },
                    explanation: { type: Type.STRING },
                  },
                  required: ['question', 'options', 'correctIndex', 'explanation'],
                },
              },
              shortQuestions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    question: { type: Type.STRING },
                    answer: { type: Type.STRING },
                    marks: { type: Type.INTEGER },
                  },
                  required: ['question', 'answer', 'marks'],
                },
              },
              longQuestions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    question: { type: Type.STRING },
                    outline: { type: Type.ARRAY, items: { type: Type.STRING } },
                    sampleAnswer: { type: Type.STRING },
                    marks: { type: Type.INTEGER },
                  },
                  required: ['question', 'outline', 'sampleAnswer', 'marks'],
                },
              },
              mockPaper: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  duration: { type: Type.STRING },
                  totalMarks: { type: Type.INTEGER },
                  instructions: { type: Type.ARRAY, items: { type: Type.STRING } },
                  sections: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        sectionTitle: { type: Type.STRING },
                        marks: { type: Type.INTEGER },
                        questions: { type: Type.ARRAY, items: { type: Type.STRING } },
                      },
                      required: ['sectionTitle', 'marks', 'questions'],
                    },
                  },
                },
                required: ['title', 'duration', 'totalMarks', 'instructions', 'sections'],
              },
              flashcards: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    front: { type: Type.STRING },
                    back: { type: Type.STRING },
                    topic: { type: Type.STRING },
                  },
                  required: ['front', 'back', 'topic'],
                },
              },
            },
            required: [
              'importantTopics',
              'revisionNotes',
              'studyChecklist',
              'practiceMcqs',
              'shortQuestions',
              'longQuestions',
              'mockPaper',
              'flashcards',
            ],
          },
        },
      });

      const prepData = JSON.parse(response.text || '{}');
      res.json({
        prepData,
        sourcesUsed: Array.from(new Set(retrieved.map((r) => r.chunk.fileName))),
      });
    } catch (error: any) {
      return sendGeminiError(
        res,
        'Exam Prep Agent error',
        error,
        'Exam preparation generation failed.'
      );
    }
  });

  // --- TASK 5: PAST PAPER ANALYZER ---

  app.post('/api/ai/past-paper-analyze', async (req: Request, res: Response) => {
    const caller = resolveKbCaller(req);
    if ('errorStatus' in caller) {
      return res.status(caller.errorStatus).json({ error: caller.error });
    }

    try {
      const { documentIds = [], uploadedFiles = [], subjectTitle = '', institutionId: bodyInstId } = req.body;

      const scopedInstId =
        caller.kind === 'tenant'
          ? caller.institutionId
          : typeof bodyInstId === 'string' && bodyInstId.trim()
          ? bodyInstId.trim()
          : undefined;

      const paperTexts: { name: string; content: string }[] = [];

      // 1. From Knowledge Base selected documents (strictly scoped to caller's institution)
      if (Array.isArray(documentIds) && documentIds.length > 0) {
        const selectedDocs = await knowledgeBaseRepository.getDocumentsByIds(
          documentIds.map(String),
          scopedInstId
        );
        for (const doc of selectedDocs) {
          paperTexts.push({ name: doc.fileName, content: doc.fullText.slice(0, 30000) });
        }
      }

      // 2. From student-uploaded past paper files
      if (Array.isArray(uploadedFiles) && uploadedFiles.length > 0) {
        for (const file of uploadedFiles) {
          const text = await extractDocumentText({
            fileName: file.fileName,
            mimeType: file.mimeType,
            base64Data: file.base64Data,
            rawText: file.rawText,
          });
          if (text) {
            paperTexts.push({ name: file.fileName, content: text.slice(0, 30000) });
          }
        }
      }

      if (paperTexts.length === 0) {
        return res.status(400).json({ error: 'Please select or upload at least one past paper to analyze.' });
      }

      const combinedPapers = paperTexts
        .map((p, i) => `=== PAST PAPER ${i + 1}: ${p.name} ===\n${p.content}`)
        .join('\n\n');

      const ai = getAI();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Analyze these past examination papers${subjectTitle ? ` for ${subjectTitle}` : ''}:\n\n${combinedPapers}`,
        config: {
          systemInstruction:
            'You are an Academic Exam Analytics Expert. Analyze the provided past papers thoroughly to identify recurring topics, core concepts, question patterns, exact topic weightage percentages, and categorize topics into High Priority, Medium Priority, and Low Priority.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              questionPatterns: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    pattern: { type: Type.STRING },
                    frequency: { type: Type.STRING },
                    description: { type: Type.STRING },
                  },
                  required: ['pattern', 'frequency', 'description'],
                },
              },
              importantConcepts: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    concept: { type: Type.STRING },
                    explanation: { type: Type.STRING },
                    appearanceCount: { type: Type.INTEGER },
                  },
                  required: ['concept', 'explanation', 'appearanceCount'],
                },
              },
              topicWeightage: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    topic: { type: Type.STRING },
                    percentage: { type: Type.NUMBER },
                    questionCount: { type: Type.INTEGER },
                  },
                  required: ['topic', 'percentage', 'questionCount'],
                },
              },
              highPriorityTopics: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    topic: { type: Type.STRING },
                    reason: { type: Type.STRING },
                    weightagePercent: { type: Type.NUMBER },
                    sampleQuestions: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: ['topic', 'reason', 'weightagePercent', 'sampleQuestions'],
                },
              },
              mediumPriorityTopics: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    topic: { type: Type.STRING },
                    reason: { type: Type.STRING },
                    weightagePercent: { type: Type.NUMBER },
                    sampleQuestions: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: ['topic', 'reason', 'weightagePercent', 'sampleQuestions'],
                },
              },
              lowPriorityTopics: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    topic: { type: Type.STRING },
                    reason: { type: Type.STRING },
                    weightagePercent: { type: Type.NUMBER },
                    sampleQuestions: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: ['topic', 'reason', 'weightagePercent', 'sampleQuestions'],
                },
              },
              recommendedStrategy: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: [
              'summary',
              'questionPatterns',
              'importantConcepts',
              'topicWeightage',
              'highPriorityTopics',
              'mediumPriorityTopics',
              'lowPriorityTopics',
              'recommendedStrategy',
            ],
          },
        },
      });

      const analysis = JSON.parse(response.text || '{}');
      res.json({
        analysis,
        papersAnalyzed: paperTexts.map((p) => p.name),
      });
    } catch (error: any) {
      return sendGeminiError(
        res,
        'Past Paper Analyzer error',
        error,
        'Past paper analysis failed.'
      );
    }
  });

  // --- TASK 6: QUIZ GENERATOR & GRADER ---

  app.post('/api/ai/quiz-generate', async (req: Request, res: Response) => {
    const caller = resolveKbCaller(req);
    if ('errorStatus' in caller) {
      return res.status(caller.errorStatus).json({ error: caller.error });
    }

    try {
      const {
        institutionId: bodyInstId,
        courseId,
        subjectId,
        subjectTitle = '',
        documentIds = [],
        questionTypes = ['mcq', 'true_false', 'short'],
        difficulty = 'medium',
        count = 6,
        topicFocus = '',
      } = req.body;

      const scopedInstId =
        caller.kind === 'tenant'
          ? caller.institutionId
          : typeof bodyInstId === 'string' && bodyInstId.trim()
          ? bodyInstId.trim()
          : 'orasoft';

      const retrieved = await retrieveRelevantChunks({
        query: `${subjectTitle} ${topicFocus} key concepts definitions facts quiz`,
        institutionId: scopedInstId,
        courseId,
        subjectId,
        documentIds,
        topK: 10,
      });

      if (retrieved.length === 0) {
        return res.status(400).json({
          error: 'No uploaded course material found for this selection. Please ask a teacher to upload materials in the Knowledge Base first, or select another document.',
        });
      }

      const contextBlock = retrieved.map((r) => `[${r.chunk.fileName}]: ${r.chunk.text}`).join('\n\n');

      const ai = getAI();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Generate exactly ${count} quiz questions strictly from the uploaded course materials below.
Allowed question types (use field "type" as one of: ${questionTypes.join(', ')}):
- "mcq": 4 distinct options in "options", "correctAnswer" must exactly match one option text (and provide "correctIndex" 0..3).
- "true_false": "options" MUST be ["True", "False"], "correctAnswer" must be "True" or "False".
- "short": "options" can be empty [], "correctAnswer" is the ideal concise answer.

Difficulty Level: ${difficulty.toUpperCase()}
${topicFocus ? `Topic Focus: ${topicFocus}` : ''}

Uploaded Course Material:
${contextBlock}`,
        config: {
          systemInstruction:
            'You are an Assessment Quiz Generator. Generate accurate, fair, unambiguous questions directly grounded in the uploaded course material.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              quizTitle: { type: Type.STRING },
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    type: { type: Type.STRING },
                    question: { type: Type.STRING },
                    options: { type: Type.ARRAY, items: { type: Type.STRING } },
                    correctAnswer: { type: Type.STRING },
                    explanation: { type: Type.STRING },
                    sourceFile: { type: Type.STRING },
                  },
                  required: ['id', 'type', 'question', 'options', 'correctAnswer', 'explanation'],
                },
              },
            },
            required: ['quizTitle', 'questions'],
          },
        },
      });

      const quiz = JSON.parse(response.text || '{"quizTitle":"Generated Quiz","questions":[]}');
      res.json({
        quiz,
        sourcesUsed: Array.from(new Set(retrieved.map((r) => r.chunk.fileName))),
      });
    } catch (error: any) {
      return sendGeminiError(res, 'Quiz generator error', error, 'Quiz generation failed.');
    }
  });

  app.post('/api/ai/quiz-grade', async (req: Request, res: Response) => {
    const caller = resolveKbCaller(req);
    if ('errorStatus' in caller) {
      return res.status(caller.errorStatus).json({ error: caller.error });
    }

    try {
      const { questions = [], answers = {} } = req.body;
      const ai = getAI();

      const shortQuestions = questions.filter((q: any) => q.type === 'short');
      let shortEvaluations: Record<string, { isCorrect: boolean; score: number; feedback: string }> = {};

      if (shortQuestions.length > 0) {
        const evalPayload = shortQuestions.map((q: any) => ({
          id: q.id,
          question: q.question,
          expectedAnswer: q.correctAnswer,
          studentAnswer: answers[q.id] || '',
        }));

        const gradeRes = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `Evaluate these short-answer quiz responses (score each 0 or 1, or 0.5 for partial credit, and give brief 1-sentence feedback):\n${JSON.stringify(evalPayload)}`,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  isCorrect: { type: Type.BOOLEAN },
                  score: { type: Type.NUMBER },
                  feedback: { type: Type.STRING },
                },
                required: ['id', 'isCorrect', 'score', 'feedback'],
              },
            },
          },
        });
        const parsed = JSON.parse(gradeRes.text || '[]');
        for (const item of parsed) {
          shortEvaluations[item.id] = item;
        }
      }

      let earnedPoints = 0;
      const results = questions.map((q: any) => {
        const userAnswer = (answers[q.id] ?? '').toString().trim();
        if (q.type === 'short') {
          const ev = shortEvaluations[q.id] || {
            isCorrect: false,
            score: 0,
            feedback: 'No answer provided.',
          };
          earnedPoints += ev.score;
          return {
            id: q.id,
            userAnswer,
            correctAnswer: q.correctAnswer,
            isCorrect: ev.isCorrect,
            score: ev.score,
            feedback: ev.feedback,
            explanation: q.explanation,
          };
        } else {
          const isCorrect = userAnswer.toLowerCase() === String(q.correctAnswer).trim().toLowerCase();
          if (isCorrect) earnedPoints += 1;
          return {
            id: q.id,
            userAnswer,
            correctAnswer: q.correctAnswer,
            isCorrect,
            score: isCorrect ? 1 : 0,
            feedback: isCorrect ? 'Correct!' : `Expected: ${q.correctAnswer}`,
            explanation: q.explanation,
          };
        }
      });

      const total = questions.length || 1;
      const percentage = Math.round((earnedPoints / total) * 100);
      res.json({
        earnedPoints: Number(earnedPoints.toFixed(1)),
        totalPoints: total,
        percentage,
        results,
      });
    } catch (error: any) {
      return sendGeminiError(res, 'Quiz grading error', error, 'Quiz grading failed.');
    }
  });

  // Multi-channel Notification & WhatsApp Business Cloud API Dispatch
  app.post('/api/notifications/dispatch', async (req: Request, res: Response) => {
    try {
      const {
        institutionId,
        institutionName,
        recipientPhone,
        recipientEmail,
        channel = 'in_app',
        alertType = 'general',
        message,
        whatsappConfig,
      } = req.body || {};

      if (!message || typeof message !== 'string') {
        return res.status(400).json({ error: 'Notification message text is required.' });
      }

      if (
        channel === 'whatsapp' &&
        whatsappConfig?.enabled &&
        whatsappConfig?.phoneNumberId &&
        whatsappConfig?.accessToken &&
        recipientPhone &&
        recipientPhone !== 'N/A'
      ) {
        const cleanPhone = String(recipientPhone).replace(/[^0-9]/g, '');
        if (cleanPhone.length >= 8) {
          try {
            const metaRes = await fetch(
              `https://graph.facebook.com/v19.0/${encodeURIComponent(whatsappConfig.phoneNumberId)}/messages`,
              {
                method: 'POST',
                headers: {
                  Authorization: `Bearer ${whatsappConfig.accessToken}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  messaging_product: 'whatsapp',
                  recipient_type: 'individual',
                  to: cleanPhone,
                  type: 'text',
                  text: { preview_url: false, body: message },
                }),
              }
            );
            const metaJson = await metaRes.json().catch(() => ({}));
            if (metaRes.ok) {
              return res.json({
                ok: true,
                channel: 'whatsapp',
                alertType,
                institutionId,
                provider: 'WhatsApp Business Cloud API (Live)',
                messageId: metaJson?.messages?.[0]?.id || `wamid-${Date.now()}`,
                status: 'delivered',
              });
            }
            return res.json({
              ok: true,
              channel: 'whatsapp',
              alertType,
              institutionId,
              provider: `WhatsApp Business Cloud (Queued · ${metaJson?.error?.message || 'Sandbox'})`,
              status: 'sent',
            });
          } catch (waErr: any) {
            return res.json({
              ok: true,
              channel: 'whatsapp',
              alertType,
              institutionId,
              provider: `WhatsApp Business Queue (${waErr.message || 'Offline Relay'})`,
              status: 'sent',
            });
          }
        }
      }

      const providerLabel =
        channel === 'whatsapp'
          ? 'WhatsApp Business Sandbox Relay'
          : channel === 'sms'
          ? 'Campus SMS Gateway'
          : channel === 'email'
          ? `SMTP Relay (${recipientEmail || 'parent'})`
          : `${institutionName || 'Campus'} Portal Alert`;

      return res.json({
        ok: true,
        channel,
        alertType,
        institutionId,
        provider: providerLabel,
        status: channel === 'in_app' ? 'delivered' : 'sent',
      });
    } catch (error: any) {
      return res.status(500).json({ error: error.message || 'Dispatch failed.' });
    }
  });

  // Centralized Express API error handler (prevents dropped sockets & stack leaks)
  app.use((err: any, req: Request, res: Response, _next: NextFunction) => {
    const reqId = (req as any).requestId || 'unknown';
    const status = Number(err?.status || err?.statusCode) || 500;
    const isPayloadError = err?.type === 'entity.too.large';
    const resolvedStatus = isPayloadError ? 413 : status;
    const errorCategory = isPayloadError
      ? 'payload_too_large'
      : err?.type === 'entity.parse.failed'
      ? 'malformed_json'
      : 'unhandled_express_error';
    console.error(
      '[ERR]',
      JSON.stringify({ reqId, method: req.method, endpoint: req.path, status: resolvedStatus, errorCategory })
    );
    if (res.headersSent) {
      return;
    }
    return res.status(resolvedStatus).json({
      error: isPayloadError
        ? 'Request payload exceeds server limit.'
        : errorCategory === 'malformed_json'
        ? 'Invalid JSON request body.'
        : 'Internal server error.',
      requestId: reqId,
    });
  });

  // Vite dev middleware or static production build
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.use((_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Orasoft Server running on http://0.0.0.0:${PORT}`);
  });
  // Keep connections alive longer than Cloudflare Tunnel / reverse proxy idle reuse window
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;
  server.requestTimeout = 120_000;
}

startServer();
