import React, { useMemo, useState } from 'react';
import {
  Download,
  ExternalLink,
  FileSpreadsheet,
  FolderPlus,
  RefreshCw,
  Settings2,
  Table,
  UploadCloud,
} from 'lucide-react';
import {
  AttendanceRecord,
  ClassroomGradeEntry,
  Course,
  GoogleWorkspaceTenantConfig,
  SheetsReportTemplate,
  SheetsSyncFrequency,
  Subject,
  User,
  WorkspaceSyncLog,
} from '../../types';
import {
  createGoogleSpreadsheet,
  getGoogleSpreadsheetMetadata,
  writeGoogleSheetValues,
} from '../../services/googleWorkspaceApis';
import { getWorkspaceAccessToken } from '../../services/googleWorkspaceAuth';
import { ConfirmMutationModal, ConfirmMutationRequest } from './ConfirmMutationModal';
import { WorkspaceConnectBanner } from './WorkspaceConnectBanner';

interface GoogleSheetsHubProps {
  institutionId: string;
  institutionName: string;
  config: GoogleWorkspaceTenantConfig;
  users: User[];
  courses: Course[];
  subjects: Subject[];
  attendance: AttendanceRecord[];
  grades: ClassroomGradeEntry[];
  canManageSyncConfig?: boolean;
  onUpdateConfig: (patch: Partial<GoogleWorkspaceTenantConfig>) => void;
  onAppendSyncLog: (log: Omit<WorkspaceSyncLog, 'id' | 'timestamp'>) => void;
  onWorkspaceConnected: (email: string) => void;
  onWorkspaceDisconnected: () => void;
}

const TEMPLATE_LABELS: Record<SheetsReportTemplate, { label: string; tabName: string; desc: string }> = {
  attendance_full: {
    label: 'Attendance Records & Gate Logs',
    tabName: 'Attendance',
    desc: 'Campus entry, classroom attendance, exit timestamps, and verification confidence.',
  },
  student_records: {
    label: 'Student Directory & Enrollment',
    tabName: 'Students',
    desc: 'Enrolled student roster, roll numbers, program tracks, and parent contacts.',
  },
  academic_reports: {
    label: 'Academic Course & Subject Summary',
    tabName: 'Academic_Reports',
    desc: 'Course enrollments, lecture coverage, and subject attendance totals.',
  },
  grade_sheets: {
    label: 'Assessment & Grade Sheets',
    tabName: 'Results',
    desc: 'Classroom assessment scores, max marks, percentages, and grading dates.',
  },
  daily_analytics: {
    label: 'Daily Campus Attendance Analytics',
    tabName: 'Daily_Analytics',
    desc: 'Date-by-date gate check-ins, classroom marks, late arrivals, and exits.',
  },
};

export const GoogleSheetsHub: React.FC<GoogleSheetsHubProps> = ({
  institutionId,
  institutionName,
  config,
  users,
  courses,
  subjects,
  attendance,
  grades,
  canManageSyncConfig = true,
  onUpdateConfig,
  onAppendSyncLog,
  onWorkspaceConnected,
  onWorkspaceDisconnected,
}) => {
  const [selectedTemplate, setSelectedTemplate] = useState<SheetsReportTemplate>(
    config.sheetsTemplate || 'attendance_full'
  );
  const [spreadsheetIdInput, setSpreadsheetIdInput] = useState(config.sheetsSpreadsheetId || '');
  const [discoveredTabs, setDiscoveredTabs] = useState<string[]>([]);
  const [selectedTab, setSelectedTab] = useState<string>('');
  const [newSheetTitle, setNewSheetTitle] = useState(
    `${institutionName} — EduOS Secondary Ledger`
  );
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [confirmReq, setConfirmReq] = useState<ConfirmMutationRequest | null>(null);

  const students = useMemo(() => users.filter((u) => u.role === 'student'), [users]);
  const userById = useMemo(() => {
    const map: Record<string, User> = {};
    users.forEach((u) => {
      map[u.id] = u;
    });
    return map;
  }, [users]);

  const datasetRows = useMemo<(string | number)[][]>(() => {
    if (selectedTemplate === 'attendance_full') {
      const header = [
        'Date',
        'Student ID',
        'Student Name',
        'Roll No',
        'Record Type',
        'Course',
        'Location / Gate',
        'Timestamp',
        'Status',
        'Verification',
        'Confidence %',
      ];
      const rows = attendance.slice(0, 250).map((r) => {
        const st = userById[r.userId];
        const sub = subjects.find((s) => s.id === r.subjectId);
        return [
          r.date,
          r.userId,
          st?.name || 'Student',
          st?.rollNo || '-',
          r.type,
          sub?.code || r.courseId || st?.course || '-',
          r.locationName || r.gateName || r.exitGate || r.classroom || '-',
          r.checkInTime || r.entryTime || r.exitTime || '-',
          r.status,
          r.verificationMethod || 'system',
          r.verificationConfidence ?? 100,
        ];
      });
      return [header, ...rows];
    }

    if (selectedTemplate === 'student_records') {
      const header = [
        'Student ID',
        'Full Name',
        'Roll No',
        'Email',
        'Program',
        'Semester',
        'Parent Email',
        'Parent Phone',
        'Status',
      ];
      const rows = students.map((s) => [
        s.id,
        s.name,
        s.rollNo || '-',
        s.email,
        s.course || '-',
        s.semester || '-',
        s.parentEmail || '-',
        s.parentPhone || '-',
        s.status || 'active',
      ]);
      return [header, ...rows];
    }

    if (selectedTemplate === 'grade_sheets') {
      const header = ['Grade ID', 'Course', 'Student Name', 'Roll No', 'Assessment', 'Score', 'Max Score', 'Percentage %', 'Graded Date'];
      const rows = grades.map((g) => {
        const st = userById[g.studentId];
        const pct = g.maxScore > 0 ? Math.round((g.score / g.maxScore) * 100) : 0;
        return [
          g.id,
          g.courseId,
          st?.name || g.studentId,
          st?.rollNo || '-',
          g.taskTitle,
          g.score,
          g.maxScore,
          pct,
          g.gradedAt.split('T')[0],
        ];
      });
      return [header, ...rows];
    }

    if (selectedTemplate === 'academic_reports') {
      const header = ['Course Code', 'Program Title', 'Level', 'Enrolled Students', 'Subjects', 'Classroom Linked', 'Attendance Marks'];
      const rows = courses.map((c) => {
        const enrolled = students.filter((s) => s.course === c.id).length;
        const subCount = subjects.filter((s) => s.courseId === c.id).length;
        const attCount = attendance.filter((a) => a.courseId === c.id).length;
        return [
          c.code,
          c.title,
          c.programLevel || 'Degree',
          enrolled,
          subCount,
          c.googleClassroomName || 'Not Linked',
          attCount,
        ];
      });
      return [header, ...rows];
    }

    // daily_analytics
    const byDate: Record<string, { gate: number; classMarks: number; exits: number; late: number }> = {};
    attendance.forEach((a) => {
      if (!byDate[a.date]) byDate[a.date] = { gate: 0, classMarks: 0, exits: 0, late: 0 };
      if (a.type === 'gate') byDate[a.date].gate += 1;
      else if (a.type === 'gate_exit') byDate[a.date].exits += 1;
      else byDate[a.date].classMarks += 1;
      if (a.status === 'late') byDate[a.date].late += 1;
    });
    const header = ['Date', 'Campus Entries', 'Subject Marks', 'Late Arrivals', 'Campus Exits'];
    const rows = Object.entries(byDate)
      .sort(([d1], [d2]) => d2.localeCompare(d1))
      .map(([d, v]) => [d, v.gate, v.classMarks, v.late, v.exits]);
    return [header, ...rows];
  }, [attendance, courses, grades, selectedTemplate, students, subjects, userById]);

  const handleLoadTabs = async () => {
    setStatusMsg(null);
    const token = getWorkspaceAccessToken(institutionId);
    if (!token) {
      setStatusMsg({ type: 'err', text: 'Connect Google Workspace above to inspect spreadsheet tabs.' });
      return;
    }
    const targetId = spreadsheetIdInput.trim();
    if (!targetId) {
      setStatusMsg({ type: 'err', text: 'Enter a Spreadsheet ID or create a new spreadsheet first.' });
      return;
    }
    setBusy(true);
    const res = await getGoogleSpreadsheetMetadata(token, targetId);
    setBusy(false);
    if (!res.ok) {
      setStatusMsg({ type: 'err', text: res.error });
      return;
    }
    setDiscoveredTabs(res.data.sheetNames);
    if (res.data.sheetNames.length > 0 && !res.data.sheetNames.includes(selectedTab)) {
      setSelectedTab(res.data.sheetNames[0]);
    }
    onUpdateConfig({
      sheetsSpreadsheetId: res.data.spreadsheetId,
      sheetsSpreadsheetUrl: res.data.spreadsheetUrl,
    });
    setStatusMsg({
      type: 'ok',
      text: `Loaded "${res.data.title}" (${res.data.sheetNames.length} tabs discovered).`,
    });
  };

  const requestCreateSpreadsheet = () => {
    const token = getWorkspaceAccessToken(institutionId);
    if (!token) {
      setStatusMsg({ type: 'err', text: 'Connect Google Workspace before creating a spreadsheet.' });
      return;
    }
    setConfirmReq({
      title: 'Create Institutional Google Spreadsheet',
      description:
        'This will create a new multi-tab Google Spreadsheet in your connected Google Drive with dedicated tabs for Attendance, Students, Academic Reports, Results, and Daily Analytics.',
      affectedSummary: `Title: ${newSheetTitle}\nTabs: Attendance, Students, Academic_Reports, Results, Daily_Analytics`,
      confirmLabel: 'Create Spreadsheet',
      onConfirm: async () => {
        setBusy(true);
        const res = await createGoogleSpreadsheet(token, newSheetTitle.trim() || 'EduOS Ledger', [
          'Attendance',
          'Students',
          'Academic_Reports',
          'Results',
          'Daily_Analytics',
        ]);
        setBusy(false);
        setConfirmReq(null);
        if (!res.ok) {
          setStatusMsg({ type: 'err', text: res.error });
          return;
        }
        setSpreadsheetIdInput(res.data.spreadsheetId);
        setDiscoveredTabs(res.data.sheetNames);
        setSelectedTab(TEMPLATE_LABELS[selectedTemplate].tabName);
        onUpdateConfig({
          sheetsSpreadsheetId: res.data.spreadsheetId,
          sheetsSpreadsheetUrl: res.data.spreadsheetUrl,
        });
        onAppendSyncLog({
          service: 'sheets',
          summary: `Created spreadsheet "${res.data.title}"`,
          status: 'synced',
          externalUrl: res.data.spreadsheetUrl,
        });
        setStatusMsg({
          type: 'ok',
          text: `Spreadsheet created and linked (${res.data.spreadsheetId}).`,
        });
      },
    });
  };

  const requestPushToSheet = () => {
    const token = getWorkspaceAccessToken(institutionId);
    if (!token) {
      setStatusMsg({ type: 'err', text: 'Connect Google Workspace to write rows to Google Sheets.' });
      return;
    }
    const targetId = spreadsheetIdInput.trim();
    if (!targetId) {
      setStatusMsg({ type: 'err', text: 'Specify a Spreadsheet ID or create a new spreadsheet first.' });
      return;
    }
    const tabToWrite = selectedTab || discoveredTabs[0];
    if (!tabToWrite) {
      setStatusMsg({
        type: 'err',
        text: 'Click "Discover Sheet Tabs" first so we write to a verified tab name (no hardcoded defaults).',
      });
      return;
    }

    setConfirmReq({
      title: 'Sync Dataset to Google Sheets',
      description: `Write ${datasetRows.length} rows (${TEMPLATE_LABELS[selectedTemplate].label}) into tab "${tabToWrite}" of spreadsheet ${targetId}. Existing cells starting at A1 on that tab will be updated.`,
      affectedSummary: `Spreadsheet: ${targetId}\nTarget Tab: ${tabToWrite}\nRows: ${datasetRows.length}`,
      confirmLabel: 'Sync to Google Sheets',
      onConfirm: async () => {
        setBusy(true);
        const res = await writeGoogleSheetValues(token, targetId, tabToWrite, datasetRows);
        setBusy(false);
        setConfirmReq(null);
        if (!res.ok) {
          setStatusMsg({ type: 'err', text: res.error });
          return;
        }
        onUpdateConfig({
          sheetsSpreadsheetId: targetId,
          sheetsSpreadsheetUrl: res.data.spreadsheetUrl,
          sheetsTemplate: selectedTemplate,
        });
        onAppendSyncLog({
          service: 'sheets',
          summary: `Synced ${res.data.updatedRows} rows to ${tabToWrite}`,
          status: 'synced',
          externalUrl: res.data.spreadsheetUrl,
        });
        setStatusMsg({
          type: 'ok',
          text: `Successfully synced ${res.data.updatedRows} rows to "${tabToWrite}".`,
        });
      },
    });
  };

  const handleDownloadCsv = () => {
    const csvContent = datasetRows
      .map((row) =>
        row
          .map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`)
          .join(',')
      )
      .join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${institutionId}-${selectedTemplate}-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Google Sheets Storage &amp; Reporting
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Institutional secondary data ledger for attendance exports, student directories,
            grade sheets, and daily analytics.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV Snapshot
          </button>
          {config.sheetsSpreadsheetUrl && (
            <a
              href={config.sheetsSpreadsheetUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open Google Sheet
            </a>
          )}
        </div>
      </div>

      <WorkspaceConnectBanner
        institutionId={institutionId}
        institutionName={institutionName}
        config={config}
        canManageConnection={canManageSyncConfig}
        onConnected={onWorkspaceConnected}
        onDisconnected={onWorkspaceDisconnected}
      />

      {statusMsg && (
        <div
          className={`p-3.5 rounded-lg border text-xs font-medium ${
            statusMsg.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      {/* Configuration & Provisioning Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Settings2 className="w-4 h-4 text-slate-600" />
            <h3 className="text-sm font-bold text-slate-900">Sync Policy &amp; Target Sheet</h3>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Dataset Report Template
              </label>
              <select
                value={selectedTemplate}
                onChange={(e) => {
                  const next = e.target.value as SheetsReportTemplate;
                  setSelectedTemplate(next);
                  const expectedTab = TEMPLATE_LABELS[next].tabName;
                  if (discoveredTabs.includes(expectedTab)) {
                    setSelectedTab(expectedTab);
                  }
                  if (canManageSyncConfig) {
                    onUpdateConfig({ sheetsTemplate: next });
                  }
                }}
                className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-800"
              >
                {(Object.keys(TEMPLATE_LABELS) as SheetsReportTemplate[]).map((key) => (
                  <option key={key} value={key}>
                    {TEMPLATE_LABELS[key].label}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-slate-500 mt-1">
                {TEMPLATE_LABELS[selectedTemplate].desc}
              </p>
            </div>

            {canManageSyncConfig && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Sync Frequency
                  </label>
                  <select
                    value={config.sheetsSyncFrequency || 'manual'}
                    onChange={(e) =>
                      onUpdateConfig({
                        sheetsSyncFrequency: e.target.value as SheetsSyncFrequency,
                      })
                    }
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-800"
                  >
                    <option value="manual">Manual Only</option>
                    <option value="hourly">Every Hour</option>
                    <option value="daily">Daily End-of-Day</option>
                  </select>
                </div>
                <div className="flex items-end">
                  <label className="flex items-center gap-2 px-3 py-2 w-full bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(config.sheetsAutoSyncEnabled)}
                      onChange={(e) =>
                        onUpdateConfig({ sheetsAutoSyncEnabled: e.target.checked })
                      }
                      className="rounded border-slate-300"
                    />
                    Auto-sync active
                  </label>
                </div>
              </div>
            )}

            <div className="pt-2 border-t border-slate-100 space-y-2">
              <label className="block text-xs font-semibold text-slate-700">
                Existing Google Spreadsheet ID
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={spreadsheetIdInput}
                  onChange={(e) => setSpreadsheetIdInput(e.target.value)}
                  placeholder="Paste Google Spreadsheet ID..."
                  className="flex-1 min-w-0 px-3 py-2 border border-slate-200 rounded-lg text-xs font-mono text-slate-800"
                />
                <button
                  type="button"
                  onClick={handleLoadTabs}
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
                  Discover Tabs
                </button>
              </div>

              {discoveredTabs.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Verified Sheet Tab
                  </label>
                  <select
                    value={selectedTab}
                    onChange={(e) => setSelectedTab(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-mono text-slate-800"
                  >
                    {discoveredTabs.map((tab) => (
                      <option key={tab} value={tab}>
                        {tab}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="pt-2 border-t border-slate-100 space-y-2">
              <label className="block text-xs font-semibold text-slate-700">
                Or Provision a New Institutional Spreadsheet
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newSheetTitle}
                  onChange={(e) => setNewSheetTitle(e.target.value)}
                  className="flex-1 min-w-0 px-3 py-2 border border-slate-200 rounded-lg text-xs text-slate-800"
                />
                <button
                  type="button"
                  onClick={requestCreateSpreadsheet}
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg text-xs font-semibold text-slate-800 whitespace-nowrap shrink-0"
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                  Create Sheet
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={requestPushToSheet}
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold whitespace-nowrap disabled:opacity-50"
            >
              <UploadCloud className="w-4 h-4" />
              Sync {datasetRows.length - 1} Records to Google Sheets
            </button>
          </div>
        </div>

        {/* Tabular Data Preview */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl flex flex-col overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Table className="w-4 h-4 text-slate-600" />
              <h3 className="text-sm font-bold text-slate-900">
                Live Dataset Preview · {TEMPLATE_LABELS[selectedTemplate].label}
              </h3>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {datasetRows.length - 1} rows
            </span>
          </div>

          <div className="overflow-x-auto flex-1 max-h-[420px]">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50 border-b border-slate-200 sticky top-0">
                <tr>
                  {(datasetRows[0] || []).map((col, idx) => (
                    <th
                      key={idx}
                      className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-600 whitespace-nowrap"
                    >
                      {String(col)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {datasetRows.slice(1, 25).map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-slate-50">
                    {row.map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className="px-3 py-2 text-xs text-slate-700 font-mono tabular-nums whitespace-nowrap max-w-[180px] truncate"
                      >
                        {String(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
                {datasetRows.length <= 1 && (
                  <tr>
                    <td
                      colSpan={Math.max(1, (datasetRows[0] || []).length)}
                      className="px-4 py-10 text-center text-xs text-slate-500"
                    >
                      <FileSpreadsheet className="w-6 h-6 mx-auto mb-2 text-slate-300" />
                      No records found for this dataset template in {institutionName}.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {datasetRows.length > 25 && (
            <div className="px-4 py-2 bg-slate-50 border-t border-slate-200 text-[11px] font-mono text-slate-500">
              Showing first 24 of {datasetRows.length - 1} records in preview. All{' '}
              {datasetRows.length - 1} records are included in Google Sheets sync &amp; CSV export.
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
