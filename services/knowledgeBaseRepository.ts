import fs from 'fs';
import path from 'path';
import { SupabaseClient } from '@supabase/supabase-js';
import { eduosRepository } from './eduosRepository';
import type { SeedKbDocInput } from '../constants/enterpriseDemoUniversity';

export type KbMaterialCategory =
  | 'notes'
  | 'pdf'
  | 'docx'
  | 'assignment'
  | 'course_material'
  | 'lecture_notes'
  | 'past_paper'
  | 'syllabus'
  | 'study_guide';

export interface StoredKbDocument {
  id: string;
  institutionId: string;
  fileName: string;
  fileType: string;
  materialCategory: KbMaterialCategory;
  courseId: string;
  subjectId?: string;
  uploadedBy: string;
  uploadedByName: string;
  uploadDate: string;
  chunkCount: number;
  textPreview: string;
  fullText: string;
}

export type KbDocumentMeta = Omit<StoredKbDocument, 'fullText'>;

export interface StoredKbChunk {
  id: string;
  institutionId: string;
  documentId: string;
  fileName: string;
  courseId: string;
  subjectId?: string;
  materialCategory: string;
  chunkIndex: number;
  text: string;
  embedding: number[];
}

export interface KbSearchHit {
  chunk: Omit<StoredKbChunk, 'embedding'>;
  score: number;
}

interface LegacyKnowledgeBaseStore {
  documents: StoredKbDocument[];
  chunks: StoredKbChunk[];
}

export const KB_EMBEDDING_DIMENSIONS = 768;

function cosineSimilarity(a: number[], b: number[]): number {
  if (!a.length || !b.length || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

export function keywordOverlapScore(query: string, text: string): number {
  const qWords = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2);
  if (qWords.length === 0) return 0;
  const tLower = text.toLowerCase();
  let hits = 0;
  for (const w of qWords) {
    if (tLower.includes(w)) hits++;
  }
  return hits / qWords.length;
}

function toPgVectorLiteral(vec: number[]): string | null {
  if (!Array.isArray(vec) || vec.length !== KB_EMBEDDING_DIMENSIONS) {
    return null;
  }
  const clean = vec.map((v) => (Number.isFinite(v) ? Number(v) : 0));
  return `[${clean.join(',')}]`;
}

function mapDocRowMeta(r: any): KbDocumentMeta {
  return {
    id: r.id,
    institutionId: r.institution_id,
    fileName: r.file_name,
    fileType: r.file_type,
    materialCategory: (r.material_category || 'course_material') as KbMaterialCategory,
    courseId: r.course_id || 'GENERAL',
    subjectId: r.subject_id || undefined,
    uploadedBy: r.uploaded_by,
    uploadedByName: r.uploaded_by_name,
    uploadDate: r.upload_date,
    chunkCount: Number(r.chunk_count || 0),
    textPreview: r.text_preview || '',
  };
}

function mapDocRowFull(r: any): StoredKbDocument {
  return {
    ...mapDocRowMeta(r),
    fullText: r.full_text || '',
  };
}

class KnowledgeBaseRepository {
  private dataDir = path.join(process.cwd(), 'data');
  private kbFile = path.join(this.dataDir, 'knowledge_base.json');
  private pgReady = false;
  private lastProbeAt = 0;
  private reembedBatchFn?: (texts: string[]) => Promise<number[][]>;

  isPostgresActive(): boolean {
    return this.pgReady;
  }

  async init(
    dataDir: string,
    reembedBatchFn?: (texts: string[]) => Promise<number[][]>
  ): Promise<void> {
    this.dataDir = dataDir;
    this.kbFile = path.join(dataDir, 'knowledge_base.json');
    this.reembedBatchFn = reembedBatchFn;

    const ready = await this.probeAndMigrateIfReady(true);
    if (ready) {
      console.log('EduOS Knowledge Base: Connected to Supabase PostgreSQL (pgvector).');
    } else if (eduosRepository.isSupabaseActive()) {
      console.warn(
        'EduOS Knowledge Base: knowledge_documents/knowledge_chunks tables not found yet in Supabase; using local JSON fallback until schema SQL is executed.'
      );
    }
  }

  private getClient(): SupabaseClient | null {
    return eduosRepository.isSupabaseActive() ? eduosRepository.getSupabaseClient() : null;
  }

  private async probeAndMigrateIfReady(force = false): Promise<boolean> {
    if (this.pgReady) return true;
    const supabase = this.getClient();
    if (!supabase) return false;

    const now = Date.now();
    if (!force && now - this.lastProbeAt < 10_000) {
      return false;
    }
    this.lastProbeAt = now;

    try {
      const [{ data: docSample, error: docErr }, { error: chunkErr }] = await Promise.all([
        supabase.from('knowledge_documents').select('id').limit(1),
        supabase.from('knowledge_chunks').select('id').limit(1),
      ]);

      if (docErr || chunkErr) {
        return false;
      }

      this.pgReady = true;

      if ((!docSample || docSample.length === 0) && fs.existsSync(this.kbFile)) {
        await this.autoMigrateFromLocalJson(supabase);
      }
      return true;
    } catch {
      return false;
    }
  }

  private loadLocalStore(): LegacyKnowledgeBaseStore {
    try {
      if (fs.existsSync(this.kbFile)) {
        const parsed = JSON.parse(fs.readFileSync(this.kbFile, 'utf8'));
        return {
          documents: Array.isArray(parsed.documents) ? parsed.documents : [],
          chunks: Array.isArray(parsed.chunks) ? parsed.chunks : [],
        };
      }
    } catch (err) {
      console.error('Failed to read local knowledge_base.json:', err);
    }
    return { documents: [], chunks: [] };
  }

  private saveLocalStore(store: LegacyKnowledgeBaseStore): void {
    if (!fs.existsSync(this.dataDir)) {
      fs.mkdirSync(this.dataDir, { recursive: true });
    }
    const tmp = `${this.kbFile}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(store), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmp, this.kbFile);
  }

  private async autoMigrateFromLocalJson(supabase: SupabaseClient): Promise<void> {
    const local = this.loadLocalStore();
    if (local.documents.length === 0) {
      return;
    }

    console.log(
      `EduOS Knowledge Base: Auto-migrating ${local.documents.length} documents and ${local.chunks.length} chunks from knowledge_base.json into Supabase PostgreSQL...`
    );

    try {
      const docRows = local.documents.map((d) => ({
        id: d.id,
        institution_id: d.institutionId || 'orasoft',
        file_name: d.fileName,
        file_type: d.fileType || 'DOC',
        material_category: d.materialCategory || 'course_material',
        course_id: d.courseId || 'GENERAL',
        subject_id: d.subjectId || null,
        uploaded_by: d.uploadedBy || 'teacher',
        uploaded_by_name: d.uploadedByName || 'Faculty Member',
        upload_date: d.uploadDate || new Date().toISOString(),
        chunk_count: d.chunkCount || 0,
        text_preview: d.textPreview || '',
        full_text: d.fullText || '',
      }));

      const { error: docErr } = await supabase.from('knowledge_documents').upsert(docRows);
      if (docErr) {
        console.error('KB migration failed inserting documents:', docErr.message);
        return;
      }

      // Normalize / re-embed any legacy chunks whose vector length !== 768
      const chunksToInsert = [...local.chunks];
      const needReembedIndices: number[] = [];
      for (let i = 0; i < chunksToInsert.length; i++) {
        if (!Array.isArray(chunksToInsert[i].embedding) || chunksToInsert[i].embedding.length !== KB_EMBEDDING_DIMENSIONS) {
          needReembedIndices.push(i);
        }
      }

      if (needReembedIndices.length > 0 && this.reembedBatchFn) {
        try {
          const texts = needReembedIndices.map((idx) => chunksToInsert[idx].text);
          const freshVectors = await this.reembedBatchFn(texts);
          for (let j = 0; j < needReembedIndices.length; j++) {
            const idx = needReembedIndices[j];
            if (Array.isArray(freshVectors[j]) && freshVectors[j].length === KB_EMBEDDING_DIMENSIONS) {
              chunksToInsert[idx] = { ...chunksToInsert[idx], embedding: freshVectors[j] };
            }
          }
        } catch (embedErr) {
          console.warn('KB migration re-embedding warning (chunks will still migrate with keyword support):', embedErr);
        }
      }

      const batchSize = 50;
      for (let i = 0; i < chunksToInsert.length; i += batchSize) {
        const batch = chunksToInsert.slice(i, i + batchSize).map((c) => ({
          id: c.id,
          institution_id: c.institutionId || 'orasoft',
          document_id: c.documentId,
          file_name: c.fileName,
          course_id: c.courseId || 'GENERAL',
          subject_id: c.subjectId || null,
          material_category: c.materialCategory || 'course_material',
          chunk_index: Number(c.chunkIndex || 0),
          text: c.text,
          embedding: toPgVectorLiteral(c.embedding),
        }));
        const { error: chunkErr } = await supabase.from('knowledge_chunks').upsert(batch);
        if (chunkErr) {
          console.error('KB migration failed inserting chunks batch:', chunkErr.message);
          return;
        }
      }

      const archivedPath = `${this.kbFile}.migrated.${Date.now()}.bak`;
      fs.renameSync(this.kbFile, archivedPath);
      console.log(
        `EduOS Knowledge Base: Migration complete. Local JSON archived to ${path.basename(archivedPath)}.`
      );
    } catch (err) {
      console.error('KB migration error:', err);
    }
  }

  async listDocuments(filters: {
    institutionId?: string;
    courseId?: string;
    category?: string;
  }): Promise<KbDocumentMeta[]> {
    await this.probeAndMigrateIfReady();
    const supabase = this.getClient();

    if (this.pgReady && supabase) {
      let q = supabase
        .from('knowledge_documents')
        .select(
          'id, institution_id, file_name, file_type, material_category, course_id, subject_id, uploaded_by, uploaded_by_name, upload_date, chunk_count, text_preview'
        )
        .order('upload_date', { ascending: false });

      if (filters.institutionId) {
        q = q.eq('institution_id', filters.institutionId);
      }
      if (filters.courseId) {
        q = q.eq('course_id', filters.courseId);
      }
      if (filters.category) {
        q = q.eq('material_category', filters.category);
      }

      const { data, error } = await q;
      if (error) {
        throw new Error(`Failed to load knowledge documents: ${error.message}`);
      }
      return (data || []).map(mapDocRowMeta);
    }

    const store = this.loadLocalStore();
    let docs = store.documents.map(({ fullText: _omit, ...meta }) => meta);
    if (filters.institutionId) {
      docs = docs.filter((d) => (d.institutionId || 'orasoft') === filters.institutionId);
    }
    if (filters.courseId) {
      docs = docs.filter((d) => d.courseId === filters.courseId);
    }
    if (filters.category) {
      docs = docs.filter((d) => d.materialCategory === filters.category);
    }
    return docs;
  }

  async getDocumentsByIds(
    documentIds: string[],
    institutionId?: string
  ): Promise<StoredKbDocument[]> {
    if (!documentIds.length) return [];
    await this.probeAndMigrateIfReady();
    const supabase = this.getClient();

    if (this.pgReady && supabase) {
      let q = supabase.from('knowledge_documents').select('*').in('id', documentIds);
      if (institutionId) {
        q = q.eq('institution_id', institutionId);
      }
      const { data, error } = await q;
      if (error) {
        throw new Error(`Failed to fetch selected documents: ${error.message}`);
      }
      return (data || []).map(mapDocRowFull);
    }

    const store = this.loadLocalStore();
    return store.documents.filter(
      (d) =>
        documentIds.includes(d.id) &&
        (!institutionId || (d.institutionId || 'orasoft') === institutionId)
    );
  }

  async insertDocumentWithChunks(doc: StoredKbDocument, chunks: StoredKbChunk[]): Promise<void> {
    await this.probeAndMigrateIfReady();
    const supabase = this.getClient();

    if (this.pgReady && supabase) {
      const { error: docErr } = await supabase.from('knowledge_documents').insert({
        id: doc.id,
        institution_id: doc.institutionId,
        file_name: doc.fileName,
        file_type: doc.fileType,
        material_category: doc.materialCategory,
        course_id: doc.courseId,
        subject_id: doc.subjectId || null,
        uploaded_by: doc.uploadedBy,
        uploaded_by_name: doc.uploadedByName,
        upload_date: doc.uploadDate,
        chunk_count: doc.chunkCount,
        text_preview: doc.textPreview,
        full_text: doc.fullText,
      });

      if (docErr) {
        throw new Error(`Failed to persist document metadata: ${docErr.message}`);
      }

      const batchSize = 50;
      try {
        for (let i = 0; i < chunks.length; i += batchSize) {
          const batch = chunks.slice(i, i + batchSize).map((c) => ({
            id: c.id,
            institution_id: c.institutionId,
            document_id: c.documentId,
            file_name: c.fileName,
            course_id: c.courseId,
            subject_id: c.subjectId || null,
            material_category: c.materialCategory,
            chunk_index: c.chunkIndex,
            text: c.text,
            embedding: toPgVectorLiteral(c.embedding),
          }));
          const { error: chunkErr } = await supabase.from('knowledge_chunks').insert(batch);
          if (chunkErr) {
            throw new Error(chunkErr.message);
          }
        }
      } catch (err: any) {
        await supabase.from('knowledge_documents').delete().eq('id', doc.id);
        throw new Error(`Failed to persist indexed chunks: ${err?.message || err}`);
      }
      return;
    }

    const store = this.loadLocalStore();
    store.documents.unshift(doc);
    store.chunks.push(...chunks);
    this.saveLocalStore(store);
  }

  async seedDemoDocumentsIfEmpty(
    institutionId: string,
    docs: SeedKbDocInput[]
  ): Promise<{ seeded: number }> {
    if (!docs || docs.length === 0) return { seeded: 0 };
    await this.probeAndMigrateIfReady();
    const supabase = this.getClient();

    if (this.pgReady && supabase) {
      const { data: existing, error } = await supabase
        .from('knowledge_documents')
        .select('id')
        .eq('institution_id', institutionId)
        .limit(1);

      if (error || (existing && existing.length > 0)) {
        return { seeded: 0 };
      }

      let seededCount = 0;
      for (const docInput of docs) {
        const storedDoc: StoredKbDocument = {
          id: docInput.id,
          institutionId,
          fileName: docInput.fileName,
          fileType: docInput.fileType,
          materialCategory: docInput.materialCategory,
          courseId: docInput.courseId,
          subjectId: docInput.subjectId,
          uploadedBy: docInput.uploadedBy,
          uploadedByName: docInput.uploadedByName,
          uploadDate: docInput.uploadDate,
          chunkCount: docInput.chunks.length,
          textPreview: docInput.textPreview,
          fullText: docInput.fullText,
        };
        const storedChunks: StoredKbChunk[] = docInput.chunks.map((c) => ({
          id: c.id,
          institutionId,
          documentId: docInput.id,
          fileName: docInput.fileName,
          courseId: docInput.courseId,
          subjectId: docInput.subjectId,
          materialCategory: docInput.materialCategory,
          chunkIndex: c.chunkIndex,
          text: c.text,
          embedding: [],
        }));
        try {
          await this.insertDocumentWithChunks(storedDoc, storedChunks);
          seededCount++;
        } catch (err: any) {
          console.warn(
            `KB demo seed skipped ${docInput.fileName} (${institutionId}):`,
            err?.message || err
          );
        }
      }
      if (seededCount > 0) {
        console.log(
          `EduOS Knowledge Base: Seeded ${seededCount} AI Knowledge Documents for ${institutionId} in PostgreSQL.`
        );
      }
      return { seeded: seededCount };
    }

    const store = this.loadLocalStore();
    if (store.documents.some((d) => (d.institutionId || 'orasoft') === institutionId)) {
      return { seeded: 0 };
    }

    for (const docInput of docs) {
      store.documents.push({
        id: docInput.id,
        institutionId,
        fileName: docInput.fileName,
        fileType: docInput.fileType,
        materialCategory: docInput.materialCategory,
        courseId: docInput.courseId,
        subjectId: docInput.subjectId,
        uploadedBy: docInput.uploadedBy,
        uploadedByName: docInput.uploadedByName,
        uploadDate: docInput.uploadDate,
        chunkCount: docInput.chunks.length,
        textPreview: docInput.textPreview,
        fullText: docInput.fullText,
      });
      for (const c of docInput.chunks) {
        store.chunks.push({
          id: c.id,
          institutionId,
          documentId: docInput.id,
          fileName: docInput.fileName,
          courseId: docInput.courseId,
          subjectId: docInput.subjectId,
          materialCategory: docInput.materialCategory,
          chunkIndex: c.chunkIndex,
          text: c.text,
          embedding: [],
        });
      }
    }
    this.saveLocalStore(store);
    return { seeded: docs.length };
  }

  async deleteDocument(id: string, institutionId?: string): Promise<boolean> {
    await this.probeAndMigrateIfReady();
    const supabase = this.getClient();

    if (this.pgReady && supabase) {
      let q = supabase.from('knowledge_documents').delete().eq('id', id);
      if (institutionId) {
        q = q.eq('institution_id', institutionId);
      }
      const { data, error } = await q.select('id');
      if (error) {
        throw new Error(`Failed to delete document: ${error.message}`);
      }
      return (data?.length ?? 0) > 0;
    }

    const store = this.loadLocalStore();
    const target = store.documents.find(
      (d) => d.id === id && (!institutionId || (d.institutionId || 'orasoft') === institutionId)
    );
    if (!target) return false;
    store.documents = store.documents.filter((d) => d.id !== id);
    store.chunks = store.chunks.filter((c) => c.documentId !== id);
    this.saveLocalStore(store);
    return true;
  }

  async searchRelevantChunks(params: {
    query: string;
    queryVector: number[];
    institutionId: string;
    courseId?: string;
    subjectId?: string;
    documentIds?: string[];
    topK?: number;
  }): Promise<KbSearchHit[]> {
    const {
      query,
      queryVector,
      institutionId,
      courseId,
      subjectId,
      documentIds,
      topK = 6,
    } = params;

    await this.probeAndMigrateIfReady();
    const supabase = this.getClient();

    if (this.pgReady && supabase) {
      const vecLiteral = toPgVectorLiteral(queryVector);
      const matchCount = Math.max(topK * 3, 18);

      const runVectorRpc = async (
        cId: string | null,
        sId: string | null,
        dIds: string[] | null
      ) => {
        if (!vecLiteral) return [];
        const { data, error } = await supabase.rpc('match_knowledge_chunks', {
          p_institution_id: institutionId,
          p_query_embedding: vecLiteral,
          p_course_id: cId,
          p_subject_id: sId,
          p_document_ids: dIds,
          p_match_count: matchCount,
        });
        if (error) {
          console.warn('match_knowledge_chunks RPC error, falling back to keyword query:', error.message);
          return [];
        }
        return Array.isArray(data) ? data : [];
      };

      let rows: any[] = [];
      if (vecLiteral) {
        if (documentIds && documentIds.length > 0) {
          rows = await runVectorRpc(null, null, documentIds);
        } else if (courseId && subjectId) {
          rows = await runVectorRpc(courseId, subjectId, null);
          if (rows.length === 0) rows = await runVectorRpc(courseId, null, null);
          if (rows.length === 0) rows = await runVectorRpc(null, null, null);
        } else if (courseId) {
          rows = await runVectorRpc(courseId, null, null);
          if (rows.length === 0) rows = await runVectorRpc(null, null, null);
        } else if (subjectId) {
          rows = await runVectorRpc(null, subjectId, null);
          if (rows.length === 0) rows = await runVectorRpc(null, null, null);
        } else {
          rows = await runVectorRpc(null, null, null);
        }
      }

      if (rows.length > 0) {
        const hits: KbSearchHit[] = rows.map((r) => {
          const vecScore = Number(r.similarity || 0);
          const kwScore = keywordOverlapScore(query, r.text || '');
          const combined = vecScore * 0.8 + kwScore * 0.2;
          return {
            chunk: {
              id: r.id,
              institutionId: r.institution_id,
              documentId: r.document_id,
              fileName: r.file_name,
              courseId: r.course_id,
              subjectId: r.subject_id || undefined,
              materialCategory: r.material_category,
              chunkIndex: Number(r.chunk_index || 0),
              text: r.text,
            },
            score: combined,
          };
        });
        hits.sort((a, b) => b.score - a.score);
        return hits.slice(0, topK);
      }

      // Keyword SQL fallback if embedding generation failed or vector RPC yielded nothing
      const runKeywordQuery = async (
        cId: string | null,
        sId: string | null,
        dIds: string[] | null
      ) => {
        let q = supabase
          .from('knowledge_chunks')
          .select(
            'id, institution_id, document_id, file_name, course_id, subject_id, material_category, chunk_index, text'
          )
          .eq('institution_id', institutionId)
          .limit(250);
        if (dIds && dIds.length > 0) q = q.in('document_id', dIds);
        if (cId) q = q.eq('course_id', cId);
        if (sId) q = q.eq('subject_id', sId);
        const { data, error } = await q;
        if (error) return [];
        return data || [];
      };

      let kwRows: any[] = [];
      if (documentIds && documentIds.length > 0) {
        kwRows = await runKeywordQuery(null, null, documentIds);
      } else if (courseId && subjectId) {
        kwRows = await runKeywordQuery(courseId, subjectId, null);
        if (kwRows.length === 0) kwRows = await runKeywordQuery(courseId, null, null);
        if (kwRows.length === 0) kwRows = await runKeywordQuery(null, null, null);
      } else if (courseId) {
        kwRows = await runKeywordQuery(courseId, null, null);
        if (kwRows.length === 0) kwRows = await runKeywordQuery(null, null, null);
      } else if (subjectId) {
        kwRows = await runKeywordQuery(null, subjectId, null);
        if (kwRows.length === 0) kwRows = await runKeywordQuery(null, null, null);
      } else {
        kwRows = await runKeywordQuery(null, null, null);
      }

      const kwHits: KbSearchHit[] = kwRows.map((r) => ({
        chunk: {
          id: r.id,
          institutionId: r.institution_id,
          documentId: r.document_id,
          fileName: r.file_name,
          courseId: r.course_id,
          subjectId: r.subject_id || undefined,
          materialCategory: r.material_category,
          chunkIndex: Number(r.chunk_index || 0),
          text: r.text,
        },
        score: keywordOverlapScore(query, r.text || ''),
      }));
      kwHits.sort((a, b) => b.score - a.score);
      return kwHits.slice(0, topK);
    }

    // Local JSON fallback (only when Supabase KB tables are unavailable)
    const store = this.loadLocalStore();
    let candidates = store.chunks.filter(
      (c) => (c.institutionId || 'orasoft') === institutionId
    );
    if (documentIds && documentIds.length > 0) {
      candidates = candidates.filter((c) => documentIds.includes(c.documentId));
    } else {
      if (courseId) {
        const courseMatches = candidates.filter((c) => c.courseId === courseId);
        if (courseMatches.length > 0) candidates = courseMatches;
      }
      if (subjectId) {
        const subjectMatches = candidates.filter((c) => c.subjectId === subjectId);
        if (subjectMatches.length > 0) candidates = subjectMatches;
      }
    }
    if (candidates.length === 0) return [];

    const scored: KbSearchHit[] = candidates.map((c) => {
      const vecScore =
        queryVector.length > 0 ? cosineSimilarity(queryVector, c.embedding || []) : 0;
      const kwScore = keywordOverlapScore(query, c.text);
      const combined = queryVector.length > 0 ? vecScore * 0.8 + kwScore * 0.2 : kwScore;
      const { embedding: _omit, ...rest } = c;
      return { chunk: rest, score: combined };
    });
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, topK);
  }
}

export const knowledgeBaseRepository = new KnowledgeBaseRepository();
