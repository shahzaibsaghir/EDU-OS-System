import React, { useState, useRef } from 'react';
import { Course, KnowledgeDocument, MaterialCategory, Subject, User } from '../types';
import { uploadKnowledgeDocument, deleteKnowledgeDocument } from '../services/geminiService';
import { Upload, FileText, Trash2, BookOpen, CheckCircle2, Loader2, Sparkles, Search, PlusCircle } from 'lucide-react';

interface TeacherKnowledgeBaseProps {
  user: User;
  courses: Course[];
  subjects: Subject[];
  documents: KnowledgeDocument[];
  onDocumentsChange: (docs: KnowledgeDocument[]) => void;
}

const CATEGORY_LABELS: Record<MaterialCategory, string> = {
  pdf: 'PDF Document',
  docx: 'DOCX Document',
  notes: 'Teacher Notes',
  assignment: 'Assignment',
  course_material: 'Course Material',
  past_paper: 'Past Paper',
};

export const TeacherKnowledgeBase: React.FC<TeacherKnowledgeBaseProps> = ({
  user,
  courses,
  subjects,
  documents,
  onDocumentsChange,
}) => {
  const [uploadMode, setUploadMode] = useState<'file' | 'text'>('file');
  const [selectedCourseId, setSelectedCourseId] = useState<string>(user.course || courses[0]?.id || 'BSCS');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('');
  const [category, setCategory] = useState<MaterialCategory>('course_material');
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCourse, setFilterCourse] = useState<string>('ALL');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const courseSubjects = subjects.filter((s) => s.courseId === selectedCourseId);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFile(file);
    setErrorMsg(null);
    const lower = file.name.toLowerCase();
    if (lower.endsWith('.pdf')) setCategory('pdf');
    else if (lower.endsWith('.docx')) setCategory('docx');
  };

  const fileToBase64 = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed to read file.'));
      reader.readAsDataURL(file);
    });

  const handleUpload = async () => {
    setErrorMsg(null);
    setStatusMsg(null);

    if (uploadMode === 'file' && !selectedFile) {
      setErrorMsg('Please select a file (PDF, DOCX, TXT, MD, or Image) to upload.');
      return;
    }
    if (uploadMode === 'text' && (!noteTitle.trim() || !noteContent.trim())) {
      setErrorMsg('Please enter both a title and content for your notes.');
      return;
    }

    setIsUploading(true);
    try {
      let payload: Parameters<typeof uploadKnowledgeDocument>[0];

      if (uploadMode === 'file' && selectedFile) {
        const base64Data = await fileToBase64(selectedFile);
        const ext = selectedFile.name.split('.').pop()?.toUpperCase() || 'FILE';
        payload = {
          institutionId: user.institutionId || 'orasoft',
          fileName: selectedFile.name,
          fileType: ext,
          mimeType: selectedFile.type,
          base64Data,
          materialCategory: category,
          courseId: selectedCourseId,
          subjectId: selectedSubjectId || undefined,
          uploadedBy: user.id,
          uploadedByName: user.name,
        };
      } else {
        payload = {
          institutionId: user.institutionId || 'orasoft',
          fileName: noteTitle.trim().endsWith('.txt') ? noteTitle.trim() : `${noteTitle.trim()}.txt`,
          fileType: 'NOTE',
          materialCategory: category === 'pdf' || category === 'docx' ? 'notes' : category,
          rawText: noteContent.trim(),
          courseId: selectedCourseId,
          subjectId: selectedSubjectId || undefined,
          uploadedBy: user.id,
          uploadedByName: user.name,
        };
      }

      const result = await uploadKnowledgeDocument(payload);
      onDocumentsChange([result.document, ...documents]);
      setStatusMsg(
        `Indexed "${result.document.fileName}" into ${result.chunkCount} vector chunks! Now live in AI Study Assistant.`
      );
      setSelectedFile(null);
      setNoteTitle('');
      setNoteContent('');
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err: any) {
      setErrorMsg(err.message || 'Upload failed. Please verify your file and try again.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleDelete = async (doc: KnowledgeDocument) => {
    if (!window.confirm(`Delete "${doc.fileName}" from the Knowledge Base and Vector Store?`)) return;
    setDeletingId(doc.id);
    try {
      await deleteKnowledgeDocument(doc.id);
      onDocumentsChange(documents.filter((d) => d.id !== doc.id));
    } catch (err: any) {
      alert(err.message || 'Could not delete document.');
    } finally {
      setDeletingId(null);
    }
  };

  const filteredDocs = documents.filter((doc) => {
    const matchesSearch =
      doc.fileName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      doc.courseId.toLowerCase().includes(searchTerm.toLowerCase()) ||
      doc.materialCategory.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCourse = filterCourse === 'ALL' || doc.courseId === filterCourse;
    return matchesSearch && matchesCourse;
  });

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Header Banner */}
      <div className="bg-white p-8 rounded-[40px] border border-gray-100 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <span className="px-3 py-1 bg-orange-100 text-orange-600 rounded-full text-[10px] font-black uppercase tracking-widest">
              RAG Vector Knowledge Base
            </span>
            <span className="px-3 py-1 bg-emerald-100 text-emerald-700 rounded-full text-[10px] font-black uppercase tracking-widest flex items-center gap-1">
              <Sparkles className="w-3 h-3" /> Auto-Synced to Student AI
            </span>
          </div>
          <h2 className="text-3xl font-black text-blue-900 tracking-tighter">Knowledge Base 📚</h2>
          <p className="text-sm text-gray-500 mt-1">
            Upload PDFs, DOCX, lecture notes, assignments, course materials, and past papers. Everything is chunked, embedded, and indexed automatically.
          </p>
        </div>
        <div className="flex gap-4">
          <div className="bg-blue-50 px-6 py-4 rounded-3xl border border-blue-100 text-center">
            <p className="text-2xl font-black text-blue-900">{documents.length}</p>
            <p className="text-[10px] font-black text-blue-500 uppercase tracking-widest">Documents</p>
          </div>
          <div className="bg-orange-50 px-6 py-4 rounded-3xl border border-orange-100 text-center">
            <p className="text-2xl font-black text-orange-600">
              {documents.reduce((acc, d) => acc + (d.chunkCount || 0), 0)}
            </p>
            <p className="text-[10px] font-black text-orange-500 uppercase tracking-widest">Vector Chunks</p>
          </div>
        </div>
      </div>

      {/* Upload Form */}
      <div className="bg-white p-8 rounded-[40px] border border-gray-100 shadow-sm space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-100 pb-4">
          <h3 className="text-xl font-black text-blue-900 flex items-center gap-2">
            <PlusCircle className="w-5 h-5 text-orange-500" /> Upload Study Material
          </h3>
          <div className="flex bg-gray-100 p-1 rounded-2xl">
            <button
              onClick={() => setUploadMode('file')}
              className={`px-5 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${
                uploadMode === 'file' ? 'bg-white text-orange-600 shadow-sm' : 'text-gray-500'
              }`}
            >
              Upload File (PDF / DOCX / Img)
            </button>
            <button
              onClick={() => setUploadMode('text')}
              className={`px-5 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${
                uploadMode === 'text' ? 'bg-white text-orange-600 shadow-sm' : 'text-gray-500'
              }`}
            >
              Write / Paste Notes
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-[10px] font-black uppercase text-gray-400 tracking-widest mb-2">
              Course
            </label>
            <select
              value={selectedCourseId}
              onChange={(e) => {
                setSelectedCourseId(e.target.value);
                setSelectedSubjectId('');
              }}
              className="w-full p-4 bg-gray-50 border border-gray-200 rounded-2xl text-sm font-bold text-gray-800 outline-none focus:border-orange-500"
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title} ({c.code})
                </option>
              ))}
              <option value="GENERAL">General / All Courses</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-black uppercase text-gray-400 tracking-widest mb-2">
              Subject (Optional)
            </label>
            <select
              value={selectedSubjectId}
              onChange={(e) => setSelectedSubjectId(e.target.value)}
              className="w-full p-4 bg-gray-50 border border-gray-200 rounded-2xl text-sm font-bold text-gray-800 outline-none focus:border-orange-500"
            >
              <option value="">All Subjects in Course</option>
              {courseSubjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title} ({s.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-black uppercase text-gray-400 tracking-widest mb-2">
              Material Type
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as MaterialCategory)}
              className="w-full p-4 bg-gray-50 border border-gray-200 rounded-2xl text-sm font-bold text-gray-800 outline-none focus:border-orange-500"
            >
              <option value="course_material">Course Material / Book / Outline</option>
              <option value="pdf">PDF Document</option>
              <option value="docx">DOCX Document</option>
              <option value="notes">Teacher Notes</option>
              <option value="assignment">Assignment</option>
              <option value="past_paper">Past Paper</option>
            </select>
          </div>
        </div>

        {uploadMode === 'file' ? (
          <div
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-gray-300 hover:border-orange-400 bg-gray-50/70 rounded-3xl p-10 text-center cursor-pointer transition-all"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.txt,.md,.csv,.png,.jpg,.jpeg"
              className="hidden"
              onChange={handleFileChange}
            />
            <div className="w-16 h-16 bg-orange-100 text-orange-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Upload className="w-8 h-8" />
            </div>
            {selectedFile ? (
              <div>
                <p className="font-black text-blue-900 text-lg">{selectedFile.name}</p>
                <p className="text-xs font-bold text-gray-400 uppercase mt-1">
                  {(selectedFile.size / 1024).toFixed(1)} KB • Ready to extract & embed
                </p>
              </div>
            ) : (
              <div>
                <p className="font-black text-gray-700">Click to choose PDF, DOCX, TXT, or Past Paper image</p>
                <p className="text-xs text-gray-400 mt-1">
                  Automatically parsed into semantic chunks and indexed with Gemini Embeddings
                </p>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <input
              type="text"
              placeholder="Document / Note Title (e.g., Week 4 - Relational Algebra Notes)"
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              className="w-full p-4 bg-gray-50 border border-gray-200 rounded-2xl text-sm font-bold outline-none focus:border-orange-500"
            />
            <textarea
              placeholder="Paste lecture notes, course outline, assignment prompt, or past paper questions here..."
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              className="w-full h-44 p-4 bg-gray-50 border border-gray-200 rounded-2xl text-sm font-medium outline-none focus:border-orange-500"
            />
          </div>
        )}

        {errorMsg && (
          <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-2xl text-xs font-bold">
            {errorMsg}
          </div>
        )}

        {statusMsg && (
          <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-2xl text-xs font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
            <span>{statusMsg}</span>
          </div>
        )}

        <div className="flex justify-end">
          <button
            onClick={handleUpload}
            disabled={isUploading}
            className="px-8 py-4 bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-lg shadow-orange-100 flex items-center gap-2 transition-all"
          >
            {isUploading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Processing & Generating Embeddings...
              </>
            ) : (
              <>
                <Upload className="w-4 h-4" /> Process & Add to Knowledge Base
              </>
            )}
          </button>
        </div>
      </div>

      {/* Document Repository Table */}
      <div className="bg-white p-8 rounded-[40px] border border-gray-100 shadow-sm space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <h3 className="text-xl font-black text-blue-900 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-blue-600" /> Indexed Course Documents
          </h3>
          <div className="flex flex-wrap gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-3.5" />
              <input
                type="text"
                placeholder="Search documents..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold outline-none focus:border-blue-500"
              />
            </div>
            <select
              value={filterCourse}
              onChange={(e) => setFilterCourse(e.target.value)}
              className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold outline-none"
            >
              <option value="ALL">All Courses</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code}
                </option>
              ))}
              <option value="GENERAL">General</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-gray-50 text-[10px] font-black uppercase text-gray-400 border-b">
              <tr>
                <th className="p-4">File Name</th>
                <th className="p-4">Category</th>
                <th className="p-4">Course</th>
                <th className="p-4">Upload Date</th>
                <th className="p-4">Chunks</th>
                <th className="p-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-sm">
              {filteredDocs.map((doc) => {
                const courseObj = courses.find((c) => c.id === doc.courseId);
                return (
                  <tr key={doc.id} className="hover:bg-gray-50/70 transition-colors">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center flex-shrink-0">
                          <FileText className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="font-black text-gray-900">{doc.fileName}</p>
                          <p className="text-[11px] text-gray-400 line-clamp-1 max-w-xs">{doc.textPreview}</p>
                        </div>
                      </div>
                    </td>
                    <td className="p-4">
                      <span className="px-3 py-1 bg-orange-50 text-orange-600 rounded-full text-[10px] font-black uppercase">
                        {CATEGORY_LABELS[doc.materialCategory] || doc.materialCategory}
                      </span>
                    </td>
                    <td className="p-4 font-bold text-blue-900 text-xs">
                      {courseObj ? `${courseObj.title} (${courseObj.code})` : doc.courseId}
                    </td>
                    <td className="p-4 text-xs text-gray-500 font-medium">
                      {new Date(doc.uploadDate).toLocaleDateString()}
                    </td>
                    <td className="p-4">
                      <span className="px-2.5 py-1 bg-emerald-50 text-emerald-700 rounded-lg text-[10px] font-black">
                        {doc.chunkCount} vectors
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      <button
                        onClick={() => handleDelete(doc)}
                        disabled={deletingId === doc.id}
                        className="inline-flex items-center gap-1 px-3 py-2 text-red-500 hover:bg-red-50 rounded-xl text-[10px] font-black uppercase transition-colors"
                      >
                        {deletingId === doc.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="w-3.5 h-3.5" />
                        )}
                        Delete
                      </button>
                    </td>
                  </tr>
                );
              })}
              {filteredDocs.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-12 text-center text-gray-400 text-xs font-bold uppercase tracking-widest">
                    No documents uploaded yet. Upload PDFs, DOCX, notes, or past papers above to power the Student AI Study Assistant!
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
