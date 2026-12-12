import React, { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  ExternalLink,
  FileText,
  GraduationCap,
  Link2,
  Megaphone,
  Plus,
  RefreshCw,
} from 'lucide-react';
import {
  AcademicTask,
  ClassroomAnnouncement,
  ClassroomGradeEntry,
  ClassroomMaterialItem,
  Course,
  GoogleWorkspaceTenantConfig,
  Subject,
  User,
  WorkspaceSyncLog,
} from '../../types';
import {
  createGoogleClassroomAnnouncement,
  GoogleClassroomCourse,
  listGoogleClassroomAnnouncements,
  listGoogleClassroomCourses,
  listGoogleClassroomCourseWork,
  listGoogleClassroomMaterials,
} from '../../services/googleWorkspaceApis';
import { getWorkspaceAccessToken } from '../../services/googleWorkspaceAuth';
import { ConfirmMutationModal, ConfirmMutationRequest } from './ConfirmMutationModal';
import { WorkspaceConnectBanner } from './WorkspaceConnectBanner';

interface GoogleClassroomHubProps {
  institutionId: string;
  institutionName: string;
  currentUser: User;
  users: User[];
  courses: Course[];
  subjects: Subject[];
  announcements: ClassroomAnnouncement[];
  materials: ClassroomMaterialItem[];
  tasks: AcademicTask[];
  grades: ClassroomGradeEntry[];
  workspaceConfig: GoogleWorkspaceTenantConfig;
  onLinkCourseClassroom: (courseId: string, gc: { id: string; name: string; link?: string }) => void;
  onAddAnnouncement: (ann: ClassroomAnnouncement) => void;
  onAddMaterial: (mat: ClassroomMaterialItem) => void;
  onAddGradeEntry: (grade: ClassroomGradeEntry) => void;
  onImportClassroomTasks: (tasks: AcademicTask[]) => void;
  onAppendSyncLog: (log: Omit<WorkspaceSyncLog, 'id' | 'timestamp'>) => void;
  onWorkspaceConnected: (email: string) => void;
  onWorkspaceDisconnected: () => void;
}

export const GoogleClassroomHub: React.FC<GoogleClassroomHubProps> = ({
  institutionId,
  institutionName,
  currentUser,
  users,
  courses,
  subjects,
  announcements,
  materials,
  tasks,
  grades,
  workspaceConfig,
  onLinkCourseClassroom,
  onAddAnnouncement,
  onAddMaterial,
  onAddGradeEntry,
  onImportClassroomTasks,
  onAppendSyncLog,
  onWorkspaceConnected,
  onWorkspaceDisconnected,
}) => {
  const isInstructor =
    currentUser.role === 'teacher' || currentUser.role === 'admin';

  const visibleCourses = useMemo(() => {
    if (currentUser.role === 'student' && currentUser.course) {
      const matched = courses.filter((c) => c.id === currentUser.course);
      return matched.length > 0 ? matched : courses;
    }
    return courses;
  }, [courses, currentUser.course, currentUser.role]);

  const [selectedCourseId, setSelectedCourseId] = useState<string>(
    visibleCourses[0]?.id || ''
  );
  const [activeTab, setActiveTab] = useState<
    'stream' | 'materials' | 'assignments' | 'grades'
  >('stream');

  // Google Classroom remote list
  const [remoteCourses, setRemoteCourses] = useState<GoogleClassroomCourse[]>([]);
  const [selectedRemoteId, setSelectedRemoteId] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmReq, setConfirmReq] = useState<ConfirmMutationRequest | null>(null);

  // Announcement form
  const [annText, setAnnText] = useState('');
  const [pushAnnToGoogle, setPushAnnToGoogle] = useState(false);

  // Material form
  const [matTitle, setMatTitle] = useState('');
  const [matDesc, setMatDesc] = useState('');
  const [matType, setMatType] = useState<'notes' | 'slides' | 'lab' | 'link' | 'assignment'>('notes');
  const [matUrl, setMatUrl] = useState('');

  // Grade form
  const students = useMemo(
    () =>
      users.filter(
        (u) =>
          u.role === 'student' &&
          (!selectedCourseId || !u.course || u.course === selectedCourseId)
      ),
    [selectedCourseId, users]
  );
  const [gradeStudentId, setGradeStudentId] = useState<string>(students[0]?.id || '');
  const [gradeTaskTitle, setGradeTaskTitle] = useState('');
  const [gradeScore, setGradeScore] = useState(18);
  const [gradeMaxScore, setGradeMaxScore] = useState(20);

  const selectedCourse =
    visibleCourses.find((c) => c.id === selectedCourseId) || visibleCourses[0] || null;

  const courseAnnouncements = useMemo(
    () =>
      announcements
        .filter((a) => !selectedCourse || a.courseId === selectedCourse.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [announcements, selectedCourse]
  );

  const courseMaterials = useMemo(
    () =>
      materials
        .filter((m) => !selectedCourse || m.courseId === selectedCourse.id)
        .sort((a, b) => b.postedAt.localeCompare(a.postedAt)),
    [materials, selectedCourse]
  );

  const courseTasks = useMemo(
    () => tasks.filter((t) => !selectedCourse || t.courseId === selectedCourse.id),
    [selectedCourse, tasks]
  );

  const courseGrades = useMemo(() => {
    return grades.filter((g) => {
      if (selectedCourse && g.courseId !== selectedCourse.id) return false;
      if (currentUser.role === 'student') return g.studentId === currentUser.id;
      return true;
    });
  }, [currentUser.id, currentUser.role, grades, selectedCourse]);

  const handleLoadGoogleCourses = async () => {
    setStatusMsg(null);
    const token = getWorkspaceAccessToken(institutionId);
    if (!token) {
      setStatusMsg({
        type: 'err',
        text: 'Connect Google Workspace above to browse Google Classroom courses.',
      });
      return;
    }
    setBusy(true);
    const res = await listGoogleClassroomCourses(token);
    setBusy(false);
    if (!res.ok) {
      setStatusMsg({ type: 'err', text: res.error });
      return;
    }
    setRemoteCourses(res.data);
    if (res.data.length > 0 && !selectedRemoteId) {
      setSelectedRemoteId(res.data[0].id);
    }
    setStatusMsg({
      type: 'ok',
      text: `Discovered ${res.data.length} Google Classroom course(s).`,
    });
  };

  const handleLinkSelectedRemoteCourse = () => {
    if (!selectedCourse || !selectedRemoteId) return;
    const found = remoteCourses.find((rc) => rc.id === selectedRemoteId);
    if (!found) return;
    onLinkCourseClassroom(selectedCourse.id, {
      id: found.id,
      name: found.name,
      link: found.alternateLink,
    });
    onAppendSyncLog({
      service: 'classroom',
      summary: `Linked ${selectedCourse.code} -> ${found.name}`,
      status: 'synced',
      externalUrl: found.alternateLink,
    });
    setStatusMsg({
      type: 'ok',
      text: `Linked ${selectedCourse.code} to Google Classroom "${found.name}".`,
    });
  };

  const handleSyncCourseDetailsFromGoogle = async () => {
    if (!selectedCourse?.googleClassroomId) {
      setStatusMsg({
        type: 'err',
        text: 'Link this EduOS course to a Google Classroom course first.',
      });
      return;
    }
    const token = getWorkspaceAccessToken(institutionId);
    if (!token) {
      setStatusMsg({ type: 'err', text: 'Connect Google Workspace first to pull Classroom data.' });
      return;
    }
    setBusy(true);
    const [annRes, matRes, workRes] = await Promise.all([
      listGoogleClassroomAnnouncements(token, selectedCourse.googleClassroomId),
      listGoogleClassroomMaterials(token, selectedCourse.googleClassroomId),
      listGoogleClassroomCourseWork(token, selectedCourse.googleClassroomId),
    ]);
    setBusy(false);

    let importedCount = 0;
    if (annRes.ok) {
      const existingIds = new Set(announcements.map((a) => a.googleClassroomId).filter(Boolean));
      annRes.data.forEach((a) => {
        if (!existingIds.has(a.id)) {
          onAddAnnouncement({
            id: `gc-ann-${a.id}`,
            institutionId,
            courseId: selectedCourse.id,
            authorName: 'Google Classroom Sync',
            authorRole: 'teacher',
            text: a.text,
            createdAt: a.creationTime || new Date().toISOString(),
            googleClassroomId: a.id,
          });
          importedCount += 1;
        }
      });
    }

    if (matRes.ok) {
      const existingMatIds = new Set(materials.map((m) => m.googleMaterialId).filter(Boolean));
      matRes.data.forEach((m) => {
        if (!existingMatIds.has(m.id)) {
          onAddMaterial({
            id: `gc-mat-${m.id}`,
            institutionId,
            courseId: selectedCourse.id,
            title: m.title,
            description: m.description || 'Imported Google Classroom course material',
            linkUrl: m.alternateLink,
            attachmentType: 'notes',
            postedBy: 'Google Classroom',
            postedAt: new Date().toISOString(),
            googleMaterialId: m.id,
          });
          importedCount += 1;
        }
      });
    }

    if (workRes.ok) {
      const newTasks: AcademicTask[] = workRes.data.map((w) => {
        const due = w.dueDate
          ? `${w.dueDate.year}-${String(w.dueDate.month).padStart(2, '0')}-${String(
              w.dueDate.day
            ).padStart(2, '0')}`
          : new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0];
        return {
          id: `gc-work-${w.id}`,
          institutionId,
          courseId: selectedCourse.id,
          teacherId: currentUser.id,
          teacherName: currentUser.name,
          title: w.title,
          description: w.description || 'Synced from Google Classroom coursework',
          category: 'assignment',
          dueDate: due,
          maxMarks: w.maxPoints || 100,
          statusByStudent: {},
          createdAt: new Date().toISOString(),
        };
      });
      if (newTasks.length > 0) {
        onImportClassroomTasks(newTasks);
        importedCount += newTasks.length;
      }
    }

    onAppendSyncLog({
      service: 'classroom',
      summary: `Synced ${importedCount} items for ${selectedCourse.code}`,
      status: 'synced',
      externalUrl: selectedCourse.googleClassroomLink,
    });
    setStatusMsg({
      type: 'ok',
      text: `Synced ${importedCount} new stream/material/coursework item(s) from Google Classroom.`,
    });
  };

  const handlePostAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourse || !annText.trim()) return;
    const text = annText.trim();
    const token = getWorkspaceAccessToken(institutionId);

    if (pushAnnToGoogle && selectedCourse.googleClassroomId && token) {
      setConfirmReq({
        title: 'Publish Announcement to Google Classroom',
        description: `Post this announcement to "${selectedCourse.googleClassroomName || selectedCourse.title}" in Google Classroom as well as EduOS?`,
        affectedSummary: text,
        confirmLabel: 'Post Announcement',
        onConfirm: async () => {
          setBusy(true);
          const res = await createGoogleClassroomAnnouncement(
            token,
            selectedCourse.googleClassroomId!,
            text
          );
          setBusy(false);
          setConfirmReq(null);
          onAddAnnouncement({
            id: `ann-${Date.now()}`,
            institutionId,
            courseId: selectedCourse.id,
            authorName: currentUser.name,
            authorRole: currentUser.role,
            text,
            createdAt: new Date().toISOString(),
            googleClassroomId: res.ok ? res.data.id : undefined,
          });
          if (!res.ok) {
            setStatusMsg({
              type: 'err',
              text: `Posted locally, but Google Classroom API returned: ${res.error}`,
            });
          } else {
            onAppendSyncLog({
              service: 'classroom',
              summary: `Posted announcement to ${selectedCourse.code}`,
              status: 'synced',
            });
            setStatusMsg({ type: 'ok', text: 'Announcement posted to EduOS & Google Classroom.' });
          }
          setAnnText('');
        },
      });
      return;
    }

    onAddAnnouncement({
      id: `ann-${Date.now()}`,
      institutionId,
      courseId: selectedCourse.id,
      authorName: currentUser.name,
      authorRole: currentUser.role,
      text,
      createdAt: new Date().toISOString(),
    });
    setAnnText('');
  };

  const handleAddMaterialSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourse || !matTitle.trim()) return;
    onAddMaterial({
      id: `mat-${Date.now()}`,
      institutionId,
      courseId: selectedCourse.id,
      title: matTitle.trim(),
      description: matDesc.trim() || 'Uploaded course material',
      attachmentType: matType,
      linkUrl: matUrl.trim() || undefined,
      postedBy: currentUser.name,
      postedAt: new Date().toISOString(),
    });
    setMatTitle('');
    setMatDesc('');
    setMatUrl('');
  };

  const handleRecordGrade = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourse || !gradeStudentId || !gradeTaskTitle.trim()) return;
    onAddGradeEntry({
      id: `grd-${Date.now()}`,
      institutionId,
      courseId: selectedCourse.id,
      studentId: gradeStudentId,
      taskTitle: gradeTaskTitle.trim(),
      score: Number(gradeScore) || 0,
      maxScore: Math.max(1, Number(gradeMaxScore) || 100),
      gradedAt: new Date().toISOString(),
    });
    setGradeTaskTitle('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Classroom Hub · Google Classroom Integration
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Link academic programs to Google Classroom courses, synchronize coursework, publish
            stream announcements, distribute notes, and manage grade sheets.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleLoadGoogleCourses}
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
            Load Google Courses
          </button>
          {selectedCourse?.googleClassroomId && (
            <button
              type="button"
              onClick={handleSyncCourseDetailsFromGoogle}
              disabled={busy}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold whitespace-nowrap shrink-0"
            >
              Sync Course Content
            </button>
          )}
        </div>
      </div>

      <WorkspaceConnectBanner
        institutionId={institutionId}
        institutionName={institutionName}
        config={workspaceConfig}
        canManageConnection={isInstructor}
        compact
        onConnected={onWorkspaceConnected}
        onDisconnected={onWorkspaceDisconnected}
      />

      {statusMsg && (
        <div
          className={`p-3 rounded-lg border text-xs font-medium ${
            statusMsg.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Course Selector Sidebar */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Institutional Courses
          </p>
          <div className="space-y-2">
            {visibleCourses.map((c) => {
              const active = selectedCourse?.id === c.id;
              const subCount = subjects.filter((s) => s.courseId === c.id).length;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedCourseId(c.id)}
                  className={`w-full text-left p-3 rounded-lg border transition-colors ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono font-bold">{c.code}</span>
                    <span
                      className={`text-[10px] font-mono ${
                        active ? 'text-slate-300' : 'text-slate-500'
                      }`}
                    >
                      {subCount} subjects
                    </span>
                  </div>
                  <p className="text-sm font-bold mt-0.5 truncate">{c.title}</p>
                  {c.googleClassroomName ? (
                    <p
                      className={`text-[11px] mt-1 flex items-center gap-1 ${
                        active ? 'text-emerald-300' : 'text-emerald-700'
                      }`}
                    >
                      <Link2 className="w-3 h-3" />
                      {c.googleClassroomName}
                    </p>
                  ) : (
                    <p
                      className={`text-[11px] mt-1 ${
                        active ? 'text-slate-400' : 'text-slate-400'
                      }`}
                    >
                      Not linked to Google Classroom
                    </p>
                  )}
                </button>
              );
            })}
          </div>

          {isInstructor && remoteCourses.length > 0 && selectedCourse && (
            <div className="pt-3 border-t border-slate-200 space-y-2">
              <label className="block text-xs font-semibold text-slate-700">
                Link {selectedCourse.code} → Google Classroom
              </label>
              <select
                value={selectedRemoteId}
                onChange={(e) => setSelectedRemoteId(e.target.value)}
                className="w-full px-2.5 py-2 border border-slate-200 rounded-lg text-xs bg-white"
              >
                {remoteCourses.map((rc) => (
                  <option key={rc.id} value={rc.id}>
                    {rc.name} {rc.section ? `(${rc.section})` : ''}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleLinkSelectedRemoteCourse}
                className="w-full px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold"
              >
                Link Selected Classroom
              </button>
            </div>
          )}
        </div>

        {/* Course Workspace */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-5 space-y-5">
          {selectedCourse ? (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <GraduationCap className="w-5 h-5 text-slate-700" />
                    <h3 className="text-base font-bold text-slate-900">
                      {selectedCourse.code} · {selectedCourse.title}
                    </h3>
                  </div>
                  {selectedCourse.syllabusOutline && (
                    <p className="text-xs text-slate-600 mt-1">
                      {selectedCourse.syllabusOutline}
                    </p>
                  )}
                </div>

                {selectedCourse.googleClassroomLink && (
                  <a
                    href={selectedCourse.googleClassroomLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                  >
                    Open in Classroom
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>

              <div className="flex items-center gap-2 border-b border-slate-200 pb-3 overflow-x-auto">
                {(
                  [
                    ['stream', 'Classroom Stream'],
                    ['materials', 'Course Materials'],
                    ['assignments', 'Coursework'],
                    ['grades', 'Grade Sheet'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setActiveTab(key)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 ${
                      activeTab === key
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {activeTab === 'stream' && (
                <div className="space-y-4">
                  {isInstructor && (
                    <form
                      onSubmit={handlePostAnnouncement}
                      className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5"
                    >
                      <textarea
                        rows={2}
                        value={annText}
                        onChange={(e) => setAnnText(e.target.value)}
                        placeholder={`Announce something to ${selectedCourse.code} students...`}
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs"
                      />
                      <div className="flex items-center justify-between gap-3">
                        {selectedCourse.googleClassroomId ? (
                          <label className="flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={pushAnnToGoogle}
                              onChange={(e) => setPushAnnToGoogle(e.target.checked)}
                            />
                            Also post to Google Classroom Stream
                          </label>
                        ) : (
                          <span className="text-[11px] text-slate-500">
                            Course stream visible to all enrolled {selectedCourse.code} students.
                          </span>
                        )}
                        <button
                          type="submit"
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold whitespace-nowrap"
                        >
                          <Megaphone className="w-3.5 h-3.5" />
                          Post Announcement
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="space-y-3">
                    {courseAnnouncements.map((a) => (
                      <div
                        key={a.id}
                        className="p-4 border border-slate-200 rounded-xl space-y-1.5"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-slate-900">{a.authorName}</span>
                          <span className="font-mono text-slate-500">
                            {new Date(a.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                        <p className="text-xs text-slate-700 whitespace-pre-wrap">{a.text}</p>
                      </div>
                    ))}
                    {courseAnnouncements.length === 0 && (
                      <p className="py-8 text-center text-xs text-slate-500">
                        No announcements posted for {selectedCourse.code} yet.
                      </p>
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'materials' && (
                <div className="space-y-4">
                  {isInstructor && (
                    <form
                      onSubmit={handleAddMaterialSubmit}
                      className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl grid grid-cols-1 md:grid-cols-4 gap-2.5"
                    >
                      <input
                        type="text"
                        required
                        value={matTitle}
                        onChange={(e) => setMatTitle(e.target.value)}
                        placeholder="Material title (e.g. Week 4 Slides)"
                        className="md:col-span-2 px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs"
                      />
                      <select
                        value={matType}
                        onChange={(e) => setMatType(e.target.value as any)}
                        className="px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs"
                      >
                        <option value="notes">Lecture Notes</option>
                        <option value="slides">Slides</option>
                        <option value="lab">Lab Guide</option>
                        <option value="link">Reference Link</option>
                      </select>
                      <input
                        type="url"
                        value={matUrl}
                        onChange={(e) => setMatUrl(e.target.value)}
                        placeholder="Resource URL (optional)"
                        className="px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs"
                      />
                      <input
                        type="text"
                        value={matDesc}
                        onChange={(e) => setMatDesc(e.target.value)}
                        placeholder="Summary notes..."
                        className="md:col-span-3 px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs"
                      />
                      <button
                        type="submit"
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add Material
                      </button>
                    </form>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {courseMaterials.map((m) => (
                      <div
                        key={m.id}
                        className="p-4 border border-slate-200 rounded-xl flex flex-col justify-between gap-2"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-slate-500">
                            <span className="uppercase font-semibold">{m.attachmentType}</span>
                            <span>{m.postedAt.split('T')[0]}</span>
                          </div>
                          <p className="text-sm font-bold text-slate-900 mt-1 flex items-center gap-1.5">
                            <FileText className="w-4 h-4 text-slate-600 shrink-0" />
                            {m.title}
                          </p>
                          <p className="text-xs text-slate-600 mt-1">{m.description}</p>
                        </div>
                        <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                          <span>By {m.postedBy}</span>
                          {m.linkUrl && (
                            <a
                              href={m.linkUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-slate-900 hover:underline"
                            >
                              Open
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      </div>
                    ))}
                    {courseMaterials.length === 0 && (
                      <p className="col-span-2 py-8 text-center text-xs text-slate-500">
                        No course materials uploaded for {selectedCourse.code} yet.
                      </p>
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'assignments' && (
                <div className="divide-y divide-slate-100">
                  {courseTasks.map((t) => (
                    <div key={t.id} className="py-3 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold text-slate-900">{t.title}</p>
                        <p className="text-xs text-slate-600">{t.description}</p>
                      </div>
                      <div className="text-right font-mono text-xs shrink-0">
                        <p className="font-semibold text-slate-800">Due {t.dueDate}</p>
                        {t.maxMarks && <p className="text-slate-500">{t.maxMarks} pts</p>}
                      </div>
                    </div>
                  ))}
                  {courseTasks.length === 0 && (
                    <p className="py-8 text-center text-xs text-slate-500">
                      No assignments linked to {selectedCourse.code}. Create tasks in the Tasks
                      &amp; Assignments hub.
                    </p>
                  )}
                </div>
              )}

              {activeTab === 'grades' && (
                <div className="space-y-4">
                  {isInstructor && (
                    <form
                      onSubmit={handleRecordGrade}
                      className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl grid grid-cols-1 md:grid-cols-5 gap-2.5 items-end"
                    >
                      <div className="md:col-span-1">
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Student
                        </label>
                        <select
                          value={gradeStudentId}
                          onChange={(e) => setGradeStudentId(e.target.value)}
                          className="w-full px-2.5 py-2 bg-white border border-slate-200 rounded-lg text-xs"
                        >
                          {students.map((st) => (
                            <option key={st.id} value={st.id}>
                              {st.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Assessment Title
                        </label>
                        <input
                          type="text"
                          required
                          value={gradeTaskTitle}
                          onChange={(e) => setGradeTaskTitle(e.target.value)}
                          placeholder="e.g. Midterm Quiz 1"
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs"
                        />
                      </div>
                      <div className="flex gap-2">
                        <div className="flex-1">
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Score
                          </label>
                          <input
                            type="number"
                            value={gradeScore}
                            onChange={(e) => setGradeScore(Number(e.target.value))}
                            className="w-full px-2.5 py-2 bg-white border border-slate-200 rounded-lg text-xs font-mono"
                          />
                        </div>
                        <div className="flex-1">
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Max
                          </label>
                          <input
                            type="number"
                            min={1}
                            value={gradeMaxScore}
                            onChange={(e) => setGradeMaxScore(Number(e.target.value))}
                            className="w-full px-2.5 py-2 bg-white border border-slate-200 rounded-lg text-xs font-mono"
                          />
                        </div>
                      </div>
                      <button
                        type="submit"
                        className="px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold"
                      >
                        Record Grade
                      </button>
                    </form>
                  )}

                  <div className="overflow-x-auto border border-slate-200 rounded-lg">
                    <table className="w-full text-left border-collapse">
                      <thead className="bg-slate-50 border-b border-slate-200">
                        <tr>
                          <th className="px-3 py-2.5 text-[11px] font-semibold uppercase text-slate-600">
                            Student
                          </th>
                          <th className="px-3 py-2.5 text-[11px] font-semibold uppercase text-slate-600">
                            Assessment
                          </th>
                          <th className="px-3 py-2.5 text-[11px] font-semibold uppercase text-slate-600">
                            Score
                          </th>
                          <th className="px-3 py-2.5 text-[11px] font-semibold uppercase text-slate-600">
                            Percentage
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {courseGrades.map((g) => {
                          const st = users.find((u) => u.id === g.studentId);
                          const pct = Math.round((g.score / g.maxScore) * 100);
                          return (
                            <tr key={g.id}>
                              <td className="px-3 py-2.5 text-xs font-semibold text-slate-900">
                                {st?.name || g.studentId}
                              </td>
                              <td className="px-3 py-2.5 text-xs text-slate-700">
                                {g.taskTitle}
                              </td>
                              <td className="px-3 py-2.5 text-xs font-mono tabular-nums text-slate-800">
                                {g.score} / {g.maxScore}
                              </td>
                              <td className="px-3 py-2.5 text-xs font-mono tabular-nums font-bold text-slate-900">
                                <span className="inline-flex items-center gap-1">
                                  <Award className="w-3.5 h-3.5 text-emerald-600" />
                                  {pct}%
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                        {courseGrades.length === 0 && (
                          <tr>
                            <td
                              colSpan={4}
                              className="px-4 py-8 text-center text-xs text-slate-500"
                            >
                              No grades published yet for {selectedCourse.code}.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="py-16 text-center text-xs text-slate-500">
              <BookOpen className="w-7 h-7 mx-auto mb-2 text-slate-300" />
              No courses configured for {institutionName}.
            </div>
          )}
        </div>
      </div>

      <ConfirmMutationModal
        request={confirmReq}
        busy={busy}
        onClose={() => setConfirmReq(null)}
      />
    </div>
  );
};
