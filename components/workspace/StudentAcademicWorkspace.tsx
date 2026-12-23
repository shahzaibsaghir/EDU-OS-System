import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  History,
  Printer,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { GradingPolicy, StudentProgressionSummary } from '../../types';
import { apiFetch } from '../../services/apiClient';

export type StudentAcademicView =
  | 'my_semester'
  | 'semester_results'
  | 'failed_supplementary'
  | 'academic_history';

interface StudentAcademicWorkspaceProps {
  initialView?: StudentAcademicView;
}

const STATUS_STYLE: Record<string, string> = {
  passed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  repeat_passed: 'bg-teal-50 text-teal-700 border-teal-200',
  failed: 'bg-rose-50 text-rose-700 border-rose-200',
  supplementary_pending: 'bg-amber-50 text-amber-800 border-amber-200',
  pending: 'bg-slate-100 text-slate-600 border-slate-200',
  eligible: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  conditional: 'bg-amber-50 text-amber-800 border-amber-200',
  not_eligible: 'bg-rose-50 text-rose-700 border-rose-200',
  registered: 'bg-blue-50 text-blue-700 border-blue-200',
  scheduled: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  promoted: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  conditional_promoted: 'bg-amber-50 text-amber-800 border-amber-200',
  probation: 'bg-orange-50 text-orange-700 border-orange-200',
  retained: 'bg-rose-50 text-rose-700 border-rose-200',
};

const humanize = (s: string) => s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

export const StudentAcademicWorkspace: React.FC<StudentAcademicWorkspaceProps> = ({
  initialView = 'my_semester',
}) => {
  const [view, setView] = useState<StudentAcademicView>(initialView);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [record, setRecord] = useState<StudentProgressionSummary | null>(null);
  const [policy, setPolicy] = useState<GradingPolicy | null>(null);

  useEffect(() => {
    setView(initialView);
  }, [initialView]);

  const loadRecord = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await apiFetch('/api/tenant/academics/my-academic-record');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load academic record.');
      setRecord(data.record || null);
      setPolicy(data.policy || null);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to load academic record.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRecord();
  }, [loadRecord]);

  const latestSem = record?.semesterHistory?.[record.semesterHistory.length - 1];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Academic Record & Progression</h1>
          <p className="text-sm text-slate-500">
            Official semester enrollment, published examination results, GPA/CGPA, and supplementary status.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => window.print()}
            className="px-3.5 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-lg text-xs font-semibold flex items-center gap-1.5"
          >
            <Printer className="w-3.5 h-3.5" /> Print Transcript
          </button>
          <button
            onClick={loadRecord}
            disabled={loading}
            className="px-3.5 py-2 bg-indigo-950 hover:bg-indigo-900 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl px-4 py-3 text-sm flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* KPI Strip */}
      {record && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs text-slate-500">Cumulative CGPA</p>
            <p className="text-2xl font-extrabold font-mono tabular-nums text-indigo-900 mt-1">
              {record.cgpa.toFixed(2)}{' '}
              <span className="text-xs font-normal text-slate-400">
                / {(policy?.scaleMax ?? 4).toFixed(1)}
              </span>
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs text-slate-500">Latest Semester GPA</p>
            <p className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 mt-1">
              {record.latestSemesterGpa.toFixed(2)}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs text-slate-500">Earned Credit Hours</p>
            <p className="text-2xl font-extrabold font-mono tabular-nums text-emerald-700 mt-1">
              {record.totalEarnedCredits}
              <span className="text-xs font-normal text-slate-400">
                {' '}/ {record.totalAttemptedCredits}
              </span>
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs text-slate-500">Promotion Eligibility</p>
            <div className="mt-1.5">
              <span
                className={`px-2.5 py-1 rounded-lg border text-xs font-bold inline-block ${
                  STATUS_STYLE[record.promotionEligibility] || ''
                }`}
              >
                {humanize(record.promotionEligibility)}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Sub-tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-200 print:hidden">
        {[
          { id: 'my_semester' as StudentAcademicView, label: 'My Semester', icon: <CalendarDays className="w-4 h-4" /> },
          { id: 'semester_results' as StudentAcademicView, label: 'Semester Results', icon: <Award className="w-4 h-4" /> },
          {
            id: 'failed_supplementary' as StudentAcademicView,
            label: `Failed & Supplementary (${(record?.failedSubjects.length || 0) + (record?.pendingSupplementary.length || 0)})`,
            icon: <RotateCcw className="w-4 h-4" />,
          },
          { id: 'academic_history' as StudentAcademicView, label: 'Academic History', icon: <History className="w-4 h-4" /> },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setView(t.id)}
            className={`px-3.5 py-2 text-xs font-semibold border-b-2 flex items-center gap-2 whitespace-nowrap transition-colors ${
              view === t.id
                ? 'border-indigo-700 text-indigo-900 bg-white'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      {!record && !loading && (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
          No semester academic records are available for your account yet.
        </div>
      )}

      {/* ==================== 1. MY SEMESTER ==================== */}
      {record && view === 'my_semester' && (
        <div className="space-y-4">
          <div className="bg-indigo-950 text-white rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold">
                  {latestSem ? latestSem.semesterName : 'No Active Semester'} · Policy Check:{' '}
                  {humanize(record.promotionEligibility)}
                </p>
                <p className="text-xs text-indigo-200 mt-0.5">
                  {record.eligibilityReasons.join(' ')}
                </p>
              </div>
            </div>
            <span className="text-xs font-mono text-indigo-200 shrink-0">
              {record.policyName}
            </span>
          </div>

          {latestSem && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-indigo-700" />
                  Enrolled Subjects — {latestSem.semesterName}
                </h2>
                <span className="text-xs font-mono text-slate-500">
                  {latestSem.startDate} → {latestSem.endDate}
                </span>
              </div>
              <div className="divide-y divide-slate-100">
                {latestSem.subjects.map((sub) => (
                  <div key={sub.offeringId} className="px-5 py-3 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {sub.subjectCode} — {sub.subjectTitle}
                      </p>
                      <p className="text-xs text-slate-500 capitalize">
                        {sub.creditHours} Credit Hrs · {sub.enrollmentType} enrollment
                      </p>
                    </div>
                    <span className={`px-2 py-0.5 rounded border text-xs font-semibold ${STATUS_STYLE[sub.status] || ''}`}>
                      {humanize(sub.status)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== 2. SEMESTER RESULTS ==================== */}
      {record && view === 'semester_results' && (
        <div className="space-y-4">
          {record.semesterHistory.map((sem) => (
            <div key={sem.semesterId} className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">{sem.semesterName}</h2>
                  <p className="text-xs text-slate-500">
                    GPA: <strong className="font-mono text-slate-900">{sem.gpa.toFixed(2)}</strong> · Credits Earned:{' '}
                    <span className="font-mono">
                      {sem.earnedCreditHours}/{sem.attemptedCreditHours}
                    </span>
                  </p>
                </div>
                {sem.decision && (
                  <span className={`px-2.5 py-0.5 rounded border text-xs font-bold ${STATUS_STYLE[sem.decision.decision] || ''}`}>
                    {humanize(sem.decision.decision)}
                  </span>
                )}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 text-slate-500 uppercase">
                    <tr>
                      <th className="text-left px-4 py-2.5">Subject</th>
                      <th className="text-right px-3 py-2.5">Mid</th>
                      <th className="text-right px-3 py-2.5">Final</th>
                      <th className="text-right px-3 py-2.5">Lab</th>
                      <th className="text-right px-3 py-2.5">%</th>
                      <th className="text-center px-3 py-2.5">Grade</th>
                      <th className="text-right px-3 py-2.5">GP</th>
                      <th className="text-left px-4 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {sem.subjects.map((s) => (
                      <tr key={s.offeringId}>
                        <td className="px-4 py-2.5">
                          <p className="font-semibold text-slate-900">
                            {s.subjectCode} — {s.subjectTitle}
                          </p>
                          <p className="text-[11px] text-slate-500">{s.creditHours} Cr</p>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono">
                          {s.midtermObtained != null ? `${s.midtermObtained}/${s.midtermTotal}` : '—'}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono">
                          {s.finalObtained != null ? `${s.finalObtained}/${s.finalTotal}` : '—'}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono">
                          {s.practicalObtained != null ? `${s.practicalObtained}/${s.practicalTotal}` : '—'}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono">
                          {s.hasPublishedResult || s.midtermObtained != null ? `${s.percentage.toFixed(1)}%` : '—'}
                        </td>
                        <td className="px-3 py-2.5 text-center font-bold text-slate-900">{s.letterGrade}</td>
                        <td className="px-3 py-2.5 text-right font-mono">{s.gradePoints.toFixed(2)}</td>
                        <td className="px-4 py-2.5">
                          <span className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${STATUS_STYLE[s.status] || ''}`}>
                            {humanize(s.status)}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ==================== 3. FAILED SUBJECTS & SUPPLEMENTARY ==================== */}
      {record && view === 'failed_supplementary' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900">
              Failed Subjects ({record.failedSubjects.length})
            </h2>
            {record.failedSubjects.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {record.failedSubjects.map((fs) => (
                  <div key={fs.offeringId} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {fs.subjectCode} — {fs.subjectTitle}
                      </p>
                      <p className="text-xs text-slate-500">
                        {fs.semesterName} · {fs.percentage.toFixed(1)}% ({fs.letterGrade})
                      </p>
                    </div>
                    <span className={`px-2 py-0.5 rounded border text-xs font-semibold ${STATUS_STYLE[fs.status] || ''}`}>
                      {humanize(fs.status)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-6 text-center text-xs text-emerald-700 flex items-center justify-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> All completed subjects passed.
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900">
              Supplementary Exam Status ({record.pendingSupplementary.length})
            </h2>
            {record.pendingSupplementary.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {record.pendingSupplementary.map((sp) => (
                  <div key={sp.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{sp.subjectId}</p>
                      <p className="text-xs text-slate-500">
                        Attempt #{sp.attemptNumber} · {sp.notes || 'Registered for supplementary exam'}
                      </p>
                    </div>
                    <span className={`px-2 py-0.5 rounded border text-xs font-semibold ${STATUS_STYLE[sp.status] || ''}`}>
                      {humanize(sp.status)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="py-6 text-center text-xs text-slate-400">
                No pending supplementary examinations.
              </p>
            )}
          </div>
        </div>
      )}

      {/* ==================== 4. ACADEMIC HISTORY ==================== */}
      {record && view === 'academic_history' && (
        <div className="space-y-4">
          {record.semesterHistory.map((sem) => (
            <div key={sem.semesterId} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">{sem.semesterName}</h3>
                <p className="text-xs text-slate-500 font-mono mt-0.5">
                  {sem.startDate} to {sem.endDate} · {sem.subjects.length} Subject(s)
                </p>
                <p className="text-xs text-slate-600 mt-1">
                  Passed: <strong className="text-emerald-700">{sem.passedSubjectsCount}</strong> · Failed:{' '}
                  <strong className="text-rose-700">{sem.failedSubjectsCount}</strong> · Pending:{' '}
                  <strong>{sem.pendingSubjectsCount}</strong>
                </p>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-right">
                  <p className="text-[11px] text-slate-500">Term GPA</p>
                  <p className="text-xl font-extrabold font-mono text-indigo-900">{sem.gpa.toFixed(2)}</p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] text-slate-500">Credits</p>
                  <p className="text-base font-bold font-mono text-slate-800">
                    {sem.earnedCreditHours}/{sem.attemptedCreditHours}
                  </p>
                </div>
                {sem.decision && (
                  <span className={`px-2.5 py-1 rounded border text-xs font-bold ${STATUS_STYLE[sem.decision.decision] || ''}`}>
                    {humanize(sem.decision.decision)}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
