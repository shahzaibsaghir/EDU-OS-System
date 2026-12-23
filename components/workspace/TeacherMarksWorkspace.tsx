import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardEdit,
  Lock,
  RefreshCw,
  Save,
  Send,
} from 'lucide-react';
import {
  Examination,
  Semester,
  SemesterCourseOffering,
  Subject,
} from '../../types';
import { apiFetch } from '../../services/apiClient';

interface RosterRow {
  studentId: string;
  studentName: string;
  rollNo: string;
  enrollmentType: string;
  mark: {
    marksObtained: number;
    totalMarks: number;
    isAbsent: boolean;
    remarks?: string;
    status: string;
    rejectionReason?: string;
  } | null;
}

interface TeacherMarksWorkspaceProps {
  subjects: Subject[];
  onNotify?: (msg: string) => void;
}

const humanize = (s: string) => s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

export const TeacherMarksWorkspace: React.FC<TeacherMarksWorkspaceProps> = ({
  subjects,
  onNotify,
}) => {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [offerings, setOfferings] = useState<SemesterCourseOffering[]>([]);
  const [examinations, setExaminations] = useState<Examination[]>([]);
  const [selectedExamId, setSelectedExamId] = useState<string>('');
  const [selectedExam, setSelectedExam] = useState<Examination | null>(null);
  const [roster, setRoster] = useState<RosterRow[]>([]);
  const [draftScores, setDraftScores] = useState<
    Record<string, { score: string; isAbsent: boolean; remarks: string }>
  >({});

  const subjectMap = useMemo(() => new Map(subjects.map((s) => [s.id, s])), [subjects]);
  const semesterMap = useMemo(() => new Map(semesters.map((s) => [s.id, s])), [semesters]);

  const loadBootstrap = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch('/api/tenant/academics/bootstrap');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load assigned exams.');
      setSemesters(data.semesters || []);
      setOfferings(data.offerings || []);
      const exams: Examination[] = data.examinations || [];
      setExaminations(exams);
      if (!selectedExamId && exams.length > 0) {
        const editable = exams.find((ex) => ex.status !== 'published') || exams[0];
        setSelectedExamId(editable.id);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to load teacher examinations.');
    } finally {
      setLoading(false);
    }
  }, [selectedExamId]);

  const loadRoster = useCallback(async (examId: string) => {
    if (!examId) return;
    setLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await apiFetch(`/api/tenant/academics/examinations/${examId}/marks`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load exam roster.');
      setSelectedExam(data.examination);
      const rows: RosterRow[] = data.roster || [];
      setRoster(rows);
      const initial: Record<string, { score: string; isAbsent: boolean; remarks: string }> = {};
      for (const r of rows) {
        initial[r.studentId] = {
          score: r.mark ? String(r.mark.marksObtained) : '',
          isAbsent: r.mark ? Boolean(r.mark.isAbsent) : false,
          remarks: r.mark?.remarks || '',
        };
      }
      setDraftScores(initial);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to load marks roster.');
      setRoster([]);
      setSelectedExam(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBootstrap();
  }, []);

  useEffect(() => {
    if (selectedExamId) {
      loadRoster(selectedExamId);
    }
  }, [selectedExamId, loadRoster]);

  const handleSaveMarks = async (action: 'draft' | 'submit') => {
    if (!selectedExam) return;
    setSaving(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const entries = roster.map((r) => {
        const entry = draftScores[r.studentId] || { score: '0', isAbsent: false, remarks: '' };
        const parsed = entry.isAbsent ? 0 : Number(entry.score || 0);
        return {
          studentId: r.studentId,
          marksObtained: parsed,
          isAbsent: entry.isAbsent,
          remarks: entry.remarks,
        };
      });

      for (const e of entries) {
        if (!e.isAbsent && (!Number.isFinite(e.marksObtained) || e.marksObtained < 0 || e.marksObtained > selectedExam.totalMarks)) {
          throw new Error(`Scores must be between 0 and ${selectedExam.totalMarks}.`);
        }
      }

      const res = await apiFetch(`/api/tenant/academics/examinations/${selectedExam.id}/marks`, {
        method: 'POST',
        body: JSON.stringify({ action, entries }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save marks.');

      const msg =
        action === 'submit'
          ? `Submitted ${data.marksCount} marks for University Admin approval.`
          : `Saved ${data.marksCount} marks as draft.`;
      setSuccessMsg(msg);
      onNotify?.(msg);
      await loadBootstrap();
      await loadRoster(selectedExam.id);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Error saving marks.');
    } finally {
      setSaving(false);
    }
  };

  const isLocked = selectedExam?.status === 'published' || selectedExam?.status === 'approved';
  const rejectionNote = roster.find((r) => r.mark?.rejectionReason)?.mark?.rejectionReason;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Marks Entry & Examinations</h1>
          <p className="text-sm text-slate-500">
            Submit marks strictly for your assigned subjects. University Admins approve and publish final results.
          </p>
        </div>
        <button
          onClick={loadBootstrap}
          disabled={loading}
          className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 self-start"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {errorMsg && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl px-4 py-3 text-sm flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl px-4 py-3 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Assigned Exams List */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <ClipboardEdit className="w-4 h-4 text-orange-600" />
            Assigned Examinations ({examinations.length})
          </h2>
          <p className="text-xs text-slate-500">
            Showing {offerings.length} subject offering(s) assigned to you.
          </p>
          <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
            {examinations.map((ex) => {
              const active = ex.id === selectedExamId;
              const sub = subjectMap.get(ex.subjectId);
              const sem = semesterMap.get(ex.semesterId);
              return (
                <button
                  key={ex.id}
                  onClick={() => setSelectedExamId(ex.id)}
                  className={`w-full text-left p-3 rounded-xl border transition-colors ${
                    active
                      ? 'border-orange-500 bg-orange-50'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <p className="text-xs font-bold text-slate-900 line-clamp-1">{ex.title}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {sub?.code || ex.subjectId} · {sem?.name || ''} · {humanize(ex.examType)}
                  </p>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] font-mono">
                    <span className="text-slate-600">{ex.examDate}</span>
                    <span
                      className={`font-semibold ${
                        ex.status === 'published'
                          ? 'text-emerald-700'
                          : ex.status === 'submitted'
                          ? 'text-amber-700'
                          : 'text-slate-600'
                      }`}
                    >
                      {humanize(ex.status)}
                    </span>
                  </div>
                </button>
              );
            })}
            {examinations.length === 0 && (
              <p className="text-xs text-slate-400 py-6 text-center">
                No examinations are currently assigned to your teacher account.
              </p>
            )}
          </div>
        </div>

        {/* Marks Spreadsheet */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          {selectedExam ? (
            <>
              <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-slate-900">{selectedExam.title}</h2>
                  <p className="text-xs text-slate-500 capitalize">
                    {selectedExam.examType} · Max Marks: {selectedExam.totalMarks} · Passing:{' '}
                    {selectedExam.passingMarks} · Status: <strong>{humanize(selectedExam.status)}</strong>
                  </p>
                </div>
                {isLocked && (
                  <span className="px-2.5 py-1 bg-slate-100 border border-slate-200 text-slate-700 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 self-start">
                    <Lock className="w-3.5 h-3.5" /> Locked ({humanize(selectedExam.status)})
                  </span>
                )}
              </div>

              {rejectionNote && (
                <div className="mx-5 mt-4 p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
                  <strong>Returned by Admin:</strong> {rejectionNote}
                </div>
              )}

              <div className="overflow-x-auto flex-1">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 text-slate-500 uppercase">
                    <tr>
                      <th className="text-left px-4 py-2.5">Student</th>
                      <th className="text-left px-4 py-2.5">Type</th>
                      <th className="text-left px-4 py-2.5">Marks (/{selectedExam.totalMarks})</th>
                      <th className="text-center px-3 py-2.5">Absent</th>
                      <th className="text-left px-4 py-2.5">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {roster.map((r) => {
                      const d = draftScores[r.studentId] || { score: '', isAbsent: false, remarks: '' };
                      return (
                        <tr key={r.studentId}>
                          <td className="px-4 py-2.5">
                            <p className="font-semibold text-slate-900">{r.studentName}</p>
                            <p className="text-[11px] font-mono text-slate-500">{r.rollNo}</p>
                          </td>
                          <td className="px-4 py-2.5 capitalize text-slate-600">{r.enrollmentType}</td>
                          <td className="px-4 py-2.5">
                            <input
                              type="number"
                              min={0}
                              max={selectedExam.totalMarks}
                              step={0.5}
                              disabled={isLocked || d.isAbsent}
                              value={d.isAbsent ? '0' : d.score}
                              onChange={(e) =>
                                setDraftScores((prev) => ({
                                  ...prev,
                                  [r.studentId]: { ...d, score: e.target.value },
                                }))
                              }
                              className="w-24 px-2.5 py-1.5 border border-slate-300 rounded-lg font-mono disabled:bg-slate-100"
                            />
                          </td>
                          <td className="px-3 py-2.5 text-center">
                            <input
                              type="checkbox"
                              disabled={isLocked}
                              checked={d.isAbsent}
                              onChange={(e) =>
                                setDraftScores((prev) => ({
                                  ...prev,
                                  [r.studentId]: { ...d, isAbsent: e.target.checked },
                                }))
                              }
                            />
                          </td>
                          <td className="px-4 py-2.5">
                            <input
                              disabled={isLocked}
                              placeholder="Optional note"
                              value={d.remarks}
                              onChange={(e) =>
                                setDraftScores((prev) => ({
                                  ...prev,
                                  [r.studentId]: { ...d, remarks: e.target.value },
                                }))
                              }
                              className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg disabled:bg-slate-100"
                            />
                          </td>
                        </tr>
                      );
                    })}
                    {roster.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                          No students enrolled in this offering yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {!isLocked && roster.length > 0 && (
                <div className="px-5 py-3.5 border-t border-slate-200 flex items-center justify-end gap-2 bg-slate-50">
                  <button
                    disabled={saving}
                    onClick={() => handleSaveMarks('draft')}
                    className="px-3.5 py-2 bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 rounded-lg text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Save className="w-3.5 h-3.5" /> Save Draft
                  </button>
                  <button
                    disabled={saving}
                    onClick={() => handleSaveMarks('submit')}
                    className="px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" /> Submit for Admin Approval
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="p-10 text-center text-sm text-slate-400">
              Select an assigned examination from the list to enter or review marks.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
