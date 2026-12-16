import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  AttendanceHubDevice,
  AttendanceHubTokenRecord,
  AttendanceHubTokenScope,
  AttendanceRecord,
  Institution,
  InstitutionRequest,
  InstitutionSubscription,
  KnowledgeDocument,
  PlatformAuditEntry,
  PlatformAuthAuditEntry,
  PlatformFailedAttempt,
  PlatformGlobalSettings,
  PlatformRecoveryCodeInfo,
  QuizHistoryRecord,
  SalesInquiry,
  SubscriptionPlanTier,
  SubscriptionStatus,
  User,
} from '../../types';
import { EduOSLogo } from '../EduOSLogo';
import {
  Shield,
  Building2,
  ClipboardCheck,
  CalendarClock,
  ScrollText,
  LogOut,
  Check,
  X,
  PauseCircle,
  PlayCircle,
  Menu,
  Globe2,
  Users,
  CreditCard,
  Key,
  BarChart3,
  Activity,
  AlertTriangle,
  Copy,
  RefreshCw,
  Smartphone,
  Ban,
  Settings,
  LifeBuoy,
  Download,
  Cpu,
} from 'lucide-react';

export type PlatformAdminNavTab =
  | 'overview'
  | 'verification_queue'
  | 'tenants'
  | 'subscriptions'
  | 'hub_tokens'
  | 'analytics'
  | 'monitoring'
  | 'global_settings'
  | 'inquiries';

interface SecurityTelemetryState {
  loginAudits: PlatformAuthAuditEntry[];
  failedAttempts: PlatformFailedAttempt[];
  activeLockouts: { ip: string; failures: number; remainingSeconds: number }[];
  attendanceHubTokens: AttendanceHubTokenRecord[];
  attendanceHubs?: AttendanceHubDevice[];
  recoveryCodes?: PlatformRecoveryCodeInfo[];
  globalSettings?: PlatformGlobalSettings;
  totpEnrolledAt: string | null;
  totpEncryptedAlgorithm: string;
  envOverridesActive: boolean;
  runtimeMetrics: {
    uptimeSeconds: number;
    memoryRssMb: number;
    nodeVersion: string;
    geminiConfigured: boolean;
    facePlusConfigured?: boolean;
    supabaseConfigured?: boolean;
    supabaseActive?: boolean;
  };
}

interface PlatformAdminLayoutProps {
  adminUsername: string;
  authToken: string | null;
  institutions: Institution[];
  requests: InstitutionRequest[];
  inquiries: SalesInquiry[];
  users: User[];
  attendance: AttendanceRecord[];
  knowledgeDocs: KnowledgeDocument[];
  quizHistory: QuizHistoryRecord[];
  auditLogs: PlatformAuditEntry[];
  onApproveRequest: (req: InstitutionRequest) => void;
  onRejectRequest: (reqId: string, reason: string) => void;
  onToggleInstitutionStatus: (instId: string) => void;
  onUpdateInstitutionSubscription: (instId: string, sub: InstitutionSubscription) => void;
  onUpdateInquiryStatus: (id: string, status: SalesInquiry['status']) => void;
  onAppendAudit: (action: string, target: string) => void;
  onLogout: () => void;
}

const DEFAULT_SUBSCRIPTION: InstitutionSubscription = {
  plan: 'Institutional',
  billingCycle: 'Annual',
  status: 'active',
  maxStudents: 5000,
  maxCampuses: 5,
  monthlyFeeUsd: 499,
  renewalDate: '2027-01-01',
  aiSuiteEnabled: true,
  biometricsEnabled: true,
};

const PLATFORM_NAV: { id: PlatformAdminNavTab; label: string; icon: React.ReactNode }[] = [
  { id: 'overview', label: 'Platform Overview', icon: <Shield className="w-4 h-4 shrink-0" /> },
  {
    id: 'verification_queue',
    label: 'University Verification',
    icon: <ClipboardCheck className="w-4 h-4 shrink-0" />,
  },
  { id: 'tenants', label: 'Tenant Management', icon: <Building2 className="w-4 h-4 shrink-0" /> },
  {
    id: 'subscriptions',
    label: 'Subscriptions',
    icon: <CreditCard className="w-4 h-4 shrink-0" />,
  },
  {
    id: 'hub_tokens',
    label: 'Attendance Hub Tokens',
    icon: <Key className="w-4 h-4 shrink-0" />,
  },
  { id: 'analytics', label: 'Global Analytics', icon: <BarChart3 className="w-4 h-4 shrink-0" /> },
  {
    id: 'monitoring',
    label: 'Security & Monitoring',
    icon: <Activity className="w-4 h-4 shrink-0" />,
  },
  {
    id: 'global_settings',
    label: 'Global Settings',
    icon: <Settings className="w-4 h-4 shrink-0" />,
  },
  { id: 'inquiries', label: 'Demos & Sales', icon: <CalendarClock className="w-4 h-4 shrink-0" /> },
];

export const PlatformAdminLayout: React.FC<PlatformAdminLayoutProps> = ({
  adminUsername,
  authToken,
  institutions,
  requests,
  inquiries,
  users,
  attendance,
  knowledgeDocs,
  quizHistory,
  auditLogs,
  onApproveRequest,
  onRejectRequest,
  onToggleInstitutionStatus,
  onUpdateInstitutionSubscription,
  onUpdateInquiryStatus,
  onAppendAudit,
  onLogout,
}) => {
  const [tab, setTab] = useState<PlatformAdminNavTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [requestFilter, setRequestFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>(
    'pending'
  );
  const [inquiryFilter, setInquiryFilter] = useState<'all' | 'demo' | 'sales'>('all');
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  // Server Security Telemetry & Hub Tokens
  const [telemetry, setTelemetry] = useState<SecurityTelemetryState | null>(null);
  const [telemetryLoading, setTelemetryLoading] = useState(false);

  // Subscription editor modal/drawer state
  const [editingSubInstId, setEditingSubInstId] = useState<string | null>(null);
  const [subDraft, setSubDraft] = useState<InstitutionSubscription>(DEFAULT_SUBSCRIPTION);

  // Attendance Hub Token generator state
  const [tokenInstId, setTokenInstId] = useState<string>(institutions[0]?.id || 'orasoft');
  const [tokenCampusId, setTokenCampusId] = useState<string>(
    institutions[0]?.campuses[0]?.id || 'main'
  );
  const [tokenHubName, setTokenHubName] = useState('');
  const [tokenScope, setTokenScope] = useState<AttendanceHubTokenScope>('all_checkpoints');
  const [tokenValidDays, setTokenValidDays] = useState(365);
  const [generatedPlaintextToken, setGeneratedPlaintextToken] = useState<string | null>(null);
  const [copiedToken, setCopiedToken] = useState(false);

  // TOTP Rotation state
  const [rotateCurrentCode, setRotateCurrentCode] = useState('');
  const [rotateQrDataUrl, setRotateQrDataUrl] = useState<string | null>(null);
  const [rotateManualSecret, setRotateManualSecret] = useState<string | null>(null);
  const [rotateVerifyCode, setRotateVerifyCode] = useState('');
  const [rotateError, setRotateError] = useState<string | null>(null);

  // Recovery Codes regeneration state
  const [regenCode, setRegenCode] = useState('');
  const [regenPlaintextCodes, setRegenPlaintextCodes] = useState<string[]>([]);
  const [regenError, setRegenError] = useState<string | null>(null);
  const [copiedRegenCodes, setCopiedRegenCodes] = useState(false);

  // Global Settings state
  const [globalSettingsDraft, setGlobalSettingsDraft] = useState<PlatformGlobalSettings>({
    platformName: 'EduOS · AI-Powered Education OS',
    supportEmail: 'governance@eduos.edu',
    maintenanceMode: false,
    maintenanceBanner: '',
    allowPublicInstitutionRequests: true,
    requireAccreditationVerification: true,
    defaultExpectedArrivalTime: '08:30',
    defaultGracePeriodMinutes: 15,
    maxFailedLoginAttempts: 5,
    lockoutDurationMinutes: 15,
    enforceBiometricGateConfidence: 80,
    globalAiAssistantEnabled: true,
    globalBiometricsEnabled: true,
  });
  const [savingGlobalSettings, setSavingGlobalSettings] = useState(false);

  const authHeaders = useCallback(() => {
    const h: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Requested-With': 'EduOS-Platform',
    };
    if (authToken) {
      h.Authorization = `Bearer ${authToken}`;
    }
    return h;
  }, [authToken]);

  const notify = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 4500);
  };

  const fetchTelemetry = useCallback(async () => {
    setTelemetryLoading(true);
    try {
      const res = await fetch('/api/platform-admin/security-telemetry', {
        headers: authHeaders(),
        credentials: 'include',
      });
      if (res.status === 401) {
        onLogout();
        return;
      }
      if (res.ok) {
        const data = (await res.json()) as SecurityTelemetryState;
        setTelemetry(data);
        if (data.globalSettings) {
          setGlobalSettingsDraft(data.globalSettings);
        }
      }
    } catch {
      // Ignore transient telemetry fetch failure
    } finally {
      setTelemetryLoading(false);
    }
  }, [authHeaders, onLogout]);

  useEffect(() => {
    fetchTelemetry();
  }, [fetchTelemetry]);

  const pendingRequestsCount = useMemo(
    () => requests.filter((r) => r.status === 'pending').length,
    [requests]
  );
  const openInquiriesCount = useMemo(
    () => inquiries.filter((i) => i.status === 'new').length,
    [inquiries]
  );
  const activeTenantsCount = useMemo(
    () => institutions.filter((i) => i.status !== 'suspended').length,
    [institutions]
  );
  const filteredRequests = useMemo(() => {
    if (requestFilter === 'all') return requests;
    return requests.filter((r) => r.status === requestFilter);
  }, [requests, requestFilter]);
  const filteredInquiries = useMemo(() => {
    if (inquiryFilter === 'all') return inquiries;
    return inquiries.filter((i) => i.kind === inquiryFilter);
  }, [inquiries, inquiryFilter]);

  const globalMetrics = useMemo(() => {
    const totalStudents = users.filter((u) => u.role === 'student').length;
    const totalTeachers = users.filter((u) => u.role === 'teacher').length;
    const totalStaff = users.filter((u) => u.role === 'staff').length;
    const totalParents = users.filter((u) => u.role === 'parent').length;
    const totalCampuses = institutions.reduce((sum, i) => sum + i.campuses.length, 0);
    const gateEntries = attendance.filter((a) => a.type === 'gate').length;
    const classLogs = attendance.filter((a) => a.type === 'class').length;
    const gateExits = attendance.filter((a) => a.type === 'gate_exit').length;
    const mrr = institutions.reduce((sum, inst) => {
      const sub = inst.subscription || DEFAULT_SUBSCRIPTION;
      return sub.status === 'suspended' ? sum : sum + (sub.monthlyFeeUsd || 0);
    }, 0);
    return {
      totalStudents,
      totalTeachers,
      totalStaff,
      totalParents,
      totalCampuses,
      gateEntries,
      classLogs,
      gateExits,
      mrr,
    };
  }, [users, institutions, attendance]);

  const selectedTokenInst =
    institutions.find((i) => i.id === tokenInstId) || institutions[0];

  const handleGenerateToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTokenInst || !tokenHubName.trim()) return;
    const selectedCampus =
      selectedTokenInst.campuses.find((c) => c.id === tokenCampusId) ||
      selectedTokenInst.campuses[0];
    const res = await fetch('/api/platform-admin/attendance-tokens', {
      method: 'POST',
      headers: authHeaders(),
      credentials: 'include',
      body: JSON.stringify({
        institutionId: selectedTokenInst.id,
        institutionName: selectedTokenInst.name,
        campusId: selectedCampus?.id || 'main',
        campusName: selectedCampus?.name || 'Main Campus',
        hubName: tokenHubName.trim(),
        scope: tokenScope,
        validDays: tokenValidDays,
      }),
    });
    const data = await res.json();
    if (res.ok && data.plaintextToken) {
      setGeneratedPlaintextToken(data.plaintextToken);
      setTokenHubName('');
      onAppendAudit(
        'Generated Attendance Hub Token',
        `${selectedTokenInst.shortCode} · ${data.record?.hubName}`
      );
      await fetchTelemetry();
      notify(`Attendance Hub token provisioned for ${selectedTokenInst.shortCode}.`);
    } else {
      notify(data.error || 'Failed to issue Attendance Hub token.');
    }
  };

  const handleRevokeToken = async (tok: AttendanceHubTokenRecord) => {
    const res = await fetch(`/api/platform-admin/attendance-tokens/${encodeURIComponent(tok.id)}/revoke`, {
      method: 'POST',
      headers: authHeaders(),
      credentials: 'include',
    });
    if (res.ok) {
      onAppendAudit('Revoked Attendance Hub Token', `${tok.institutionName} · ${tok.hubName}`);
      await fetchTelemetry();
      notify(`Token "${tok.hubName}" revoked immediately.`);
    }
  };

  const handleClearLockout = async (ip: string) => {
    const res = await fetch('/api/platform-admin/security/clear-lockout', {
      method: 'POST',
      headers: authHeaders(),
      credentials: 'include',
      body: JSON.stringify({ ip }),
    });
    if (res.ok) {
      await fetchTelemetry();
      notify(`Cleared rate-limit lockout for ${ip}.`);
    }
  };

  const handleStartTotpRotation = async (e: React.FormEvent) => {
    e.preventDefault();
    setRotateError(null);
    const res = await fetch('/api/platform-admin/security/rotate-totp', {
      method: 'POST',
      headers: authHeaders(),
      credentials: 'include',
      body: JSON.stringify({ currentCode: rotateCurrentCode.trim() }),
    });
    const data = await res.json();
    if (!res.ok) {
      setRotateError(data.error || 'Unable to initiate TOTP rotation.');
      return;
    }
    setRotateQrDataUrl(data.qrCodeDataUrl);
    setRotateManualSecret(data.manualSecret);
    setRotateCurrentCode('');
  };

  const handleConfirmTotpRotation = async (e: React.FormEvent) => {
    e.preventDefault();
    setRotateError(null);
    const res = await fetch('/api/platform-admin/security/confirm-totp', {
      method: 'POST',
      headers: authHeaders(),
      credentials: 'include',
      body: JSON.stringify({ code: rotateVerifyCode.trim() }),
    });
    const data = await res.json();
    if (!res.ok) {
      setRotateError(data.error || 'Invalid 6-digit verification code.');
      return;
    }
    setRotateQrDataUrl(null);
    setRotateManualSecret(null);
    setRotateVerifyCode('');
    onAppendAudit('Rotated Authenticator TOTP Secret', adminUsername);
    await fetchTelemetry();
    notify('Authenticator secret rotated and encrypted.');
  };

  const handleRegenerateRecoveryCodes = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegenError(null);
    const res = await fetch('/api/platform-admin/security/regenerate-recovery-codes', {
      method: 'POST',
      headers: authHeaders(),
      credentials: 'include',
      body: JSON.stringify({ currentCode: regenCode.trim() }),
    });
    const data = await res.json();
    if (!res.ok) {
      setRegenError(data.error || 'Unable to regenerate recovery codes.');
      return;
    }
    setRegenCode('');
    setRegenPlaintextCodes(Array.isArray(data.plaintextCodes) ? data.plaintextCodes : []);
    await fetchTelemetry();
    notify('Generated 5 fresh single-use recovery codes.');
  };

  const handleSaveGlobalSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingGlobalSettings(true);
    try {
      const res = await fetch('/api/platform-admin/global-settings', {
        method: 'PUT',
        headers: authHeaders(),
        credentials: 'include',
        body: JSON.stringify(globalSettingsDraft),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || 'Failed to save Global Settings.');
        return;
      }
      if (data.globalSettings) {
        setGlobalSettingsDraft(data.globalSettings);
      }
      await fetchTelemetry();
      notify('Platform Global Settings saved.');
    } finally {
      setSavingGlobalSettings(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F7FA] text-[#0B2239] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 bg-[#0B2239] text-slate-200 flex-col justify-between border-r border-white/10 sticky top-0 h-screen">
        <div className="p-6 space-y-6 overflow-y-auto">
          <div className="pb-5 border-b border-white/10">
            <EduOSLogo variant="compact" darkSurface={true} subtitle="Platform Control Center" />
          </div>

          <nav className="space-y-1">
            {PLATFORM_NAV.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#0D9488] text-white font-semibold shadow-sm'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    {item.icon}
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.id === 'verification_queue' && pendingRequestsCount > 0 && (
                    <span
                      className={`font-mono text-xs tabular-nums ${
                        active ? 'text-white font-bold' : 'text-[#2DD4BF] font-semibold'
                      }`}
                    >
                      {pendingRequestsCount}
                    </span>
                  )}
                  {item.id === 'monitoring' &&
                    telemetry &&
                    telemetry.failedAttempts.length > 0 && (
                      <span
                        className={`font-mono text-xs tabular-nums ${
                          active ? 'text-white font-bold' : 'text-amber-300 font-semibold'
                        }`}
                      >
                        {telemetry.failedAttempts.length}
                      </span>
                    )}
                  {item.id === 'inquiries' && openInquiriesCount > 0 && (
                    <span
                      className={`font-mono text-xs tabular-nums ${
                        active ? 'text-white font-bold' : 'text-[#2DD4BF] font-semibold'
                      }`}
                    >
                      {openInquiriesCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-6 border-t border-white/10 space-y-3">
          <div className="text-xs">
            <p className="font-semibold text-white truncate">{adminUsername}</p>
            <p className="text-teal-300/80 truncate">TOTP Verified Session</p>
          </div>
          <button
            onClick={onLogout}
            className="w-full py-2 px-3 rounded-lg border border-white/15 hover:bg-white/10 text-slate-200 text-xs font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span>Lock &amp; Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-white border-b border-slate-200 px-6 h-16 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-[#0B2239]"
              aria-label="Toggle navigation"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
            <div className="lg:hidden">
              <EduOSLogo variant="compact" subtitle="Platform Control" />
            </div>
            <span className="hidden lg:inline font-display text-base font-bold text-[#0B2239] whitespace-nowrap">
              EduOS Private Platform Administration &amp; Security Control Center
            </span>
          </div>

          <div className="flex items-center gap-4 text-xs font-mono tabular-nums text-slate-600 shrink-0">
            <span className="text-[#0D9488] font-semibold">{activeTenantsCount} Active Tenants</span>
            <span aria-hidden="true">·</span>
            <span>{pendingRequestsCount} Pending Review</span>
          </div>
        </header>

        {mobileMenuOpen && (
          <div className="lg:hidden bg-[#0B2239] text-white p-4 space-y-1 border-b border-white/10">
            {PLATFORM_NAV.map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  setTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-lg text-sm font-medium ${
                  tab === item.id ? 'bg-[#0D9488] text-white font-semibold' : 'text-slate-300'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
              </button>
            ))}
            <button
              onClick={onLogout}
              className="w-full mt-2 py-2 px-3 rounded-lg border border-white/15 text-xs font-semibold flex items-center justify-center gap-2"
            >
              <LogOut className="w-3.5 h-3.5" /> Lock &amp; Sign Out
            </button>
          </div>
        )}

        <main className="flex-1 p-6 lg:p-10 max-w-6xl w-full mx-auto space-y-8">
          {feedback && (
            <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl text-sm font-semibold">
              {feedback}
            </div>
          )}

          {/* ==================== 1. PLATFORM OVERVIEW ==================== */}
          {tab === 'overview' && (
            <div className="space-y-8">
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                  Platform Admin Overview
                </h1>
                <p className="text-sm text-slate-600 mt-1">
                  Approve verified institutions, govern multi-tenant subscriptions, issue Attendance Hub tokens, and monitor platform security.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <button
                  onClick={() => setTab('verification_queue')}
                  className="bg-white border border-slate-200 hover:border-[#0D9488] rounded-xl p-5 text-left transition-colors"
                >
                  <p className="text-xs font-medium text-slate-500">University Verification</p>
                  <p className="font-display text-3xl font-extrabold font-mono tabular-nums text-[#0D9488] mt-2">
                    {pendingRequestsCount}
                  </p>
                  <p className="text-xs text-slate-500 mt-2">Pending accreditation approval</p>
                </button>

                <button
                  onClick={() => setTab('tenants')}
                  className="bg-white border border-slate-200 hover:border-[#0D9488] rounded-xl p-5 text-left transition-colors"
                >
                  <p className="text-xs font-medium text-slate-500">Managed Tenants</p>
                  <p className="font-display text-3xl font-extrabold font-mono tabular-nums text-[#0B2239] mt-2">
                    {institutions.length}
                  </p>
                  <p className="text-xs text-slate-500 mt-2">
                    {activeTenantsCount} Active · {institutions.length - activeTenantsCount} Suspended
                  </p>
                </button>

                <button
                  onClick={() => setTab('subscriptions')}
                  className="bg-white border border-slate-200 hover:border-[#0D9488] rounded-xl p-5 text-left transition-colors"
                >
                  <p className="text-xs font-medium text-slate-500">Monthly Licensing MRR</p>
                  <p className="font-display text-3xl font-extrabold font-mono tabular-nums text-[#0B2239] mt-2">
                    ${globalMetrics.mrr.toLocaleString()}
                  </p>
                  <p className="text-xs text-slate-500 mt-2">Across active institutional plans</p>
                </button>

                <button
                  onClick={() => setTab('monitoring')}
                  className="bg-white border border-slate-200 hover:border-[#0D9488] rounded-xl p-5 text-left transition-colors"
                >
                  <p className="text-xs font-medium text-slate-500">Failed Auth Alerts</p>
                  <p className="font-display text-3xl font-extrabold font-mono tabular-nums text-amber-700 mt-2">
                    {telemetry?.failedAttempts.length ?? 0}
                  </p>
                  <p className="text-xs text-slate-500 mt-2">
                    {telemetry?.activeLockouts.length ?? 0} Active IP lockout(s)
                  </p>
                </button>
              </div>

              {/* Actionable Pending Requests Preview */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <h2 className="font-display text-lg font-bold text-[#0B2239]">
                    Pending University Verification Requests
                  </h2>
                  <button
                    onClick={() => setTab('verification_queue')}
                    className="text-xs font-semibold text-[#0D9488] hover:underline whitespace-nowrap"
                  >
                    Open Full Queue
                  </button>
                </div>

                {requests.filter((r) => r.status === 'pending').length === 0 ? (
                  <p className="text-sm text-slate-500 py-4">
                    All submitted university onboarding applications have been reviewed.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {requests
                      .filter((r) => r.status === 'pending')
                      .map((req) => (
                        <div
                          key={req.id}
                          className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                        >
                          <div className="space-y-1">
                            <p className="font-bold text-slate-900">
                              {req.institutionName}{' '}
                              <span className="font-mono text-xs text-slate-500">
                                ({req.shortCode})
                              </span>
                            </p>
                            <p className="text-xs text-slate-600">
                              {req.type} · {req.city} · Domain: {req.officialDomain} · Charter:{' '}
                              <span className="font-mono">{req.accreditationRef}</span>
                            </p>
                            <p className="text-xs text-slate-500">
                              Proposed University Admin: {req.adminName} ({req.adminEmail})
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              onClick={() => {
                                onApproveRequest(req);
                                notify(
                                  `Verified & provisioned tenant for ${req.institutionName}.`
                                );
                              }}
                              className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                            >
                              <Check className="w-3.5 h-3.5" /> Approve &amp; Provision
                            </button>
                            <button
                              onClick={() => {
                                setTab('verification_queue');
                                setRejectingId(req.id);
                              }}
                              className="px-3.5 py-2 border border-slate-200 hover:border-red-300 text-red-700 rounded-lg text-xs font-semibold whitespace-nowrap"
                            >
                              Reject
                            </button>
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ==================== 2. UNIVERSITY VERIFICATION & APPROVAL ==================== */}
          {tab === 'verification_queue' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl font-extrabold text-slate-900 tracking-tight">
                    University Verification &amp; Approval
                  </h1>
                  <p className="text-sm text-slate-600 mt-1">
                    Institutions remain unprovisioned until accreditation charters and official domains are approved here.
                  </p>
                </div>

                <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg">
                  {(['pending', 'approved', 'rejected', 'all'] as const).map((status) => (
                    <button
                      key={status}
                      onClick={() => setRequestFilter(status)}
                      className={`px-3 py-1.5 rounded-md text-xs font-semibold capitalize transition-colors whitespace-nowrap ${
                        requestFilter === status
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>
              </div>

              {filteredRequests.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
                  No verification requests match this filter.
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredRequests.map((req) => (
                    <div
                      key={req.id}
                      className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
                    >
                      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <span className="font-mono font-semibold text-slate-700">{req.id}</span>
                            <span aria-hidden="true">·</span>
                            <span>{req.type}</span>
                            <span aria-hidden="true">·</span>
                            <span>Submitted {new Date(req.submittedAt).toLocaleDateString()}</span>
                            <span aria-hidden="true">·</span>
                            <span
                              className={`font-semibold capitalize ${
                                req.status === 'approved'
                                  ? 'text-emerald-700'
                                  : req.status === 'rejected'
                                  ? 'text-red-700'
                                  : 'text-amber-700'
                              }`}
                            >
                              {req.status === 'pending' ? 'Pending Verification' : req.status}
                            </span>
                          </div>
                          <h3 className="font-display text-xl font-bold text-slate-900">
                            {req.institutionName} ({req.shortCode})
                          </h3>
                          <p className="text-sm text-slate-600">
                            City: {req.city} · Campuses Requested: {req.campusCount} · Official Domain:{' '}
                            <span className="font-mono text-slate-900">{req.officialDomain}</span>
                          </p>
                        </div>

                        {req.status === 'pending' && (
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              onClick={() => {
                                onApproveRequest(req);
                                notify(
                                  `Tenant provisioned for ${req.institutionName}. Admin login ready for "${req.proposedUsername}".`
                                );
                              }}
                              className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                            >
                              <Check className="w-3.5 h-3.5" /> Verify &amp; Provision Tenant
                            </button>
                            <button
                              onClick={() => {
                                setRejectingId(rejectingId === req.id ? null : req.id);
                                setRejectReason('');
                              }}
                              className="px-3.5 py-2 border border-slate-200 hover:border-red-300 text-red-700 rounded-lg text-xs font-semibold whitespace-nowrap"
                            >
                              Reject
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-slate-100 text-xs">
                        <div>
                          <p className="text-slate-500">Accreditation / Charter ID</p>
                          <p className="font-mono font-semibold text-slate-900 mt-0.5">
                            {req.accreditationRef}
                          </p>
                        </div>
                        <div>
                          <p className="text-slate-500">Designated University Admin</p>
                          <p className="font-semibold text-slate-900 mt-0.5">
                            {req.adminName} · {req.adminEmail}
                          </p>
                        </div>
                        <div>
                          <p className="text-slate-500">Requested Admin Username &amp; Contact</p>
                          <p className="font-mono text-slate-900 mt-0.5">
                            {req.proposedUsername} · {req.adminPhone}
                          </p>
                        </div>
                      </div>

                      {req.notes && (
                        <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-100">
                          {req.notes}
                        </p>
                      )}

                      {req.status === 'rejected' && req.rejectionReason && (
                        <p className="text-xs text-red-700 bg-red-50 p-3 rounded-lg border border-red-100">
                          Rejection Reason: {req.rejectionReason}
                        </p>
                      )}

                      {rejectingId === req.id && (
                        <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row gap-3">
                          <input
                            type="text"
                            placeholder="Enter verification rejection reason..."
                            value={rejectReason}
                            onChange={(e) => setRejectReason(e.target.value)}
                            className="flex-1 px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                          />
                          <button
                            onClick={() => {
                              onRejectRequest(
                                req.id,
                                rejectReason.trim() || 'Accreditation verification unsuccessful.'
                              );
                              setRejectingId(null);
                              setRejectReason('');
                              notify(`Verification request rejected for ${req.institutionName}.`);
                            }}
                            className="px-4 py-2 bg-red-700 hover:bg-red-800 text-white rounded-lg text-xs font-semibold whitespace-nowrap"
                          >
                            Confirm Rejection
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ==================== 3. TENANT MANAGEMENT & UNIVERSITY SUSPENSION ==================== */}
          {tab === 'tenants' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-2xl font-extrabold text-slate-900 tracking-tight">
                  Tenant Management &amp; Suspension
                </h1>
                <p className="text-sm text-slate-600 mt-1">
                  Inspect verified organizations, multi-campus partitions, and suspend or reactivate institution access.
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Organization</th>
                      <th className="px-5 py-3">Type &amp; Domain</th>
                      <th className="px-5 py-3">Campuses</th>
                      <th className="px-5 py-3">Provisioned Users</th>
                      <th className="px-5 py-3">Plan</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Suspension Control</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {institutions.map((inst) => {
                      const instUsers = users.filter(
                        (u) => (u.institutionId || 'orasoft') === inst.id
                      );
                      const isSuspended = inst.status === 'suspended';
                      const plan = inst.subscription?.plan || DEFAULT_SUBSCRIPTION.plan;
                      return (
                        <tr key={inst.id} className="hover:bg-slate-50">
                          <td className="px-5 py-3.5">
                            <p className="font-semibold text-slate-900">{inst.name}</p>
                            <p className="text-xs font-mono text-slate-500">
                              {inst.shortCode} · {inst.id}
                            </p>
                          </td>
                          <td className="px-5 py-3.5 text-slate-600">
                            <p>{inst.type}</p>
                            <p className="text-xs font-mono text-slate-400 flex items-center gap-1">
                              <Globe2 className="w-3 h-3" />
                              {inst.officialDomain || `${inst.id}.edu`}
                            </p>
                          </td>
                          <td className="px-5 py-3.5 font-mono tabular-nums text-slate-700">
                            {inst.campuses.length}
                          </td>
                          <td className="px-5 py-3.5 font-mono tabular-nums text-slate-700">
                            <span className="inline-flex items-center gap-1.5">
                              <Users className="w-3.5 h-3.5 text-slate-400" />
                              {instUsers.length}
                            </span>
                          </td>
                          <td className="px-5 py-3.5 text-xs font-semibold text-slate-700">
                            {plan}
                          </td>
                          <td className="px-5 py-3.5 text-xs font-semibold">
                            <span className={isSuspended ? 'text-red-700' : 'text-emerald-700'}>
                              {isSuspended ? 'Suspended' : 'Active'}
                            </span>
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <button
                              onClick={() => {
                                onToggleInstitutionStatus(inst.id);
                                notify(
                                  `${inst.name} status changed to ${
                                    isSuspended ? 'Active' : 'Suspended'
                                  }.`
                                );
                              }}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap ${
                                isSuspended
                                  ? 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                                  : 'border-slate-200 text-slate-700 hover:border-red-300 hover:text-red-700'
                              }`}
                            >
                              {isSuspended ? (
                                <>
                                  <PlayCircle className="w-3.5 h-3.5" /> Reactivate
                                </>
                              ) : (
                                <>
                                  <PauseCircle className="w-3.5 h-3.5" /> Suspend
                                </>
                              )}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ==================== 4. SUBSCRIPTION MANAGEMENT ==================== */}
          {tab === 'subscriptions' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-2xl font-extrabold text-slate-900 tracking-tight">
                  Subscription &amp; Entitlement Management
                </h1>
                <p className="text-sm text-slate-600 mt-1">
                  Configure institutional licensing tiers, seat quotas, billing statuses, and platform module entitlements.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {institutions.map((inst) => {
                  const sub = inst.subscription || DEFAULT_SUBSCRIPTION;
                  const studentCount = users.filter(
                    (u) => (u.institutionId || 'orasoft') === inst.id && u.role === 'student'
                  ).length;
                  const isEditing = editingSubInstId === inst.id;

                  return (
                    <div
                      key={inst.id}
                      className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="text-xs font-mono text-[#0D9488] font-semibold">
                            {inst.shortCode} · {sub.billingCycle}
                          </p>
                          <h3 className="font-display text-lg font-bold text-[#0B2239]">
                            {inst.name}
                          </h3>
                        </div>
                        <span
                          className={`px-2.5 py-1 rounded-md text-xs font-semibold capitalize ${
                            sub.status === 'active'
                              ? 'bg-emerald-50 text-emerald-700'
                              : sub.status === 'trial'
                              ? 'bg-sky-50 text-sky-700'
                              : 'bg-red-50 text-red-700'
                          }`}
                        >
                          {sub.status.replace('_', ' ')}
                        </span>
                      </div>

                      {!isEditing ? (
                        <>
                          <div className="grid grid-cols-3 gap-3 p-3.5 bg-[#F4F7FA] rounded-xl text-xs">
                            <div>
                              <p className="text-slate-500">Tier</p>
                              <p className="font-semibold text-slate-900 mt-0.5">{sub.plan}</p>
                            </div>
                            <div>
                              <p className="text-slate-500">Monthly Fee</p>
                              <p className="font-mono font-bold text-slate-900 mt-0.5">
                                ${sub.monthlyFeeUsd}/mo
                              </p>
                            </div>
                            <div>
                              <p className="text-slate-500">Renewal</p>
                              <p className="font-mono text-slate-900 mt-0.5">{sub.renewalDate}</p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                            <span>
                              Seats:{' '}
                              <strong className="font-mono">
                                {studentCount} / {sub.maxStudents.toLocaleString()}
                              </strong>
                            </span>
                            <span>
                              Campuses:{' '}
                              <strong className="font-mono">
                                {inst.campuses.length} / {sub.maxCampuses}
                              </strong>
                            </span>
                            <span>
                              AI Suite: <strong>{sub.aiSuiteEnabled ? 'On' : 'Off'}</strong> ·
                              Biometrics: <strong>{sub.biometricsEnabled ? 'On' : 'Off'}</strong>
                            </span>
                          </div>

                          <button
                            onClick={() => {
                              setEditingSubInstId(inst.id);
                              setSubDraft({ ...sub });
                            }}
                            className="w-full py-2 border border-slate-200 hover:border-[#0D9488] rounded-lg text-xs font-semibold text-[#0B2239] transition-colors"
                          >
                            Modify Plan &amp; Quotas
                          </button>
                        </>
                      ) : (
                        <div className="space-y-3 pt-2 border-t border-slate-100 text-xs">
                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label className="block font-semibold text-slate-600 mb-1">
                                Plan Tier
                              </label>
                              <select
                                value={subDraft.plan}
                                onChange={(e) =>
                                  setSubDraft({
                                    ...subDraft,
                                    plan: e.target.value as SubscriptionPlanTier,
                                  })
                                }
                                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                              >
                                <option value="Starter">Starter</option>
                                <option value="Institutional">Institutional</option>
                                <option value="Enterprise Multi-Campus">
                                  Enterprise Multi-Campus
                                </option>
                                <option value="National Network">National Network</option>
                              </select>
                            </div>
                            <div>
                              <label className="block font-semibold text-slate-600 mb-1">
                                Billing Status
                              </label>
                              <select
                                value={subDraft.status}
                                onChange={(e) =>
                                  setSubDraft({
                                    ...subDraft,
                                    status: e.target.value as SubscriptionStatus,
                                  })
                                }
                                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
                              >
                                <option value="active">Active</option>
                                <option value="trial">Trial</option>
                                <option value="past_due">Past Due</option>
                                <option value="suspended">Suspended</option>
                              </select>
                            </div>
                          </div>

                          <div className="grid grid-cols-3 gap-3">
                            <div>
                              <label className="block font-semibold text-slate-600 mb-1">
                                Monthly ($)
                              </label>
                              <input
                                type="number"
                                min={0}
                                value={subDraft.monthlyFeeUsd}
                                onChange={(e) =>
                                  setSubDraft({
                                    ...subDraft,
                                    monthlyFeeUsd: Number(e.target.value) || 0,
                                  })
                                }
                                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono"
                              />
                            </div>
                            <div>
                              <label className="block font-semibold text-slate-600 mb-1">
                                Max Students
                              </label>
                              <input
                                type="number"
                                min={50}
                                value={subDraft.maxStudents}
                                onChange={(e) =>
                                  setSubDraft({
                                    ...subDraft,
                                    maxStudents: Number(e.target.value) || 500,
                                  })
                                }
                                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono"
                              />
                            </div>
                            <div>
                              <label className="block font-semibold text-slate-600 mb-1">
                                Renewal Date
                              </label>
                              <input
                                type="date"
                                value={subDraft.renewalDate}
                                onChange={(e) =>
                                  setSubDraft({ ...subDraft, renewalDate: e.target.value })
                                }
                                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg font-mono"
                              />
                            </div>
                          </div>

                          <div className="flex items-center gap-4 pt-1">
                            <label className="inline-flex items-center gap-2 font-semibold text-slate-700">
                              <input
                                type="checkbox"
                                checked={subDraft.aiSuiteEnabled}
                                onChange={(e) =>
                                  setSubDraft({ ...subDraft, aiSuiteEnabled: e.target.checked })
                                }
                              />
                              AI Learning Suite
                            </label>
                            <label className="inline-flex items-center gap-2 font-semibold text-slate-700">
                              <input
                                type="checkbox"
                                checked={subDraft.biometricsEnabled}
                                onChange={(e) =>
                                  setSubDraft({
                                    ...subDraft,
                                    biometricsEnabled: e.target.checked,
                                  })
                                }
                              />
                              Facial Biometrics
                            </label>
                          </div>

                          <div className="flex items-center gap-2 pt-2">
                            <button
                              onClick={() => {
                                onUpdateInstitutionSubscription(inst.id, subDraft);
                                setEditingSubInstId(null);
                                notify(
                                  `Updated subscription for ${inst.name} (${subDraft.plan}).`
                                );
                              }}
                              className="px-4 py-2 bg-[#0D9488] hover:bg-[#0F766E] text-white rounded-lg font-semibold"
                            >
                              Save Plan
                            </button>
                            <button
                              onClick={() => setEditingSubInstId(null)}
                              className="px-4 py-2 border border-slate-200 rounded-lg font-semibold text-slate-600"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ==================== 5. ATTENDANCE HUB TOKEN GENERATION ==================== */}
          {tab === 'hub_tokens' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-2xl font-extrabold text-slate-900 tracking-tight">
                  Attendance Hub Token Generation
                </h1>
                <p className="text-sm text-slate-600 mt-1">
                  Provision and revoke cryptographic hardware tokens for university gate turnstiles and biometric classroom kiosks. University Admins cannot access this vault.
                </p>
              </div>

              {generatedPlaintextToken && (
                <div className="bg-[#0B2239] text-white rounded-xl p-5 border border-[#14B8A6] space-y-3">
                  <div className="flex items-center justify-between gap-4">
                    <p className="text-xs font-bold text-[#2DD4BF] uppercase tracking-wider">
                      New Attendance Hub Token Generated (Shown Once)
                    </p>
                    <button
                      onClick={() => setGeneratedPlaintextToken(null)}
                      className="text-xs text-slate-300 hover:text-white"
                    >
                      Dismiss
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-3 bg-[#071729] p-3 rounded-lg border border-white/10">
                    <code className="font-mono text-xs text-emerald-300 break-all">
                      {generatedPlaintextToken}
                    </code>
                    <button
                      onClick={() => {
                        navigator.clipboard?.writeText(generatedPlaintextToken).catch(() => {});
                        setCopiedToken(true);
                        setTimeout(() => setCopiedToken(false), 2000);
                      }}
                      className="px-3 py-1.5 bg-[#0D9488] hover:bg-[#14B8A6] text-white rounded-md text-xs font-semibold flex items-center gap-1.5 shrink-0"
                    >
                      {copiedToken ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedToken ? 'Copied' : 'Copy Token'}</span>
                    </button>
                  </div>
                </div>
              )}

              <form
                onSubmit={handleGenerateToken}
                className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
              >
                <h2 className="font-display text-base font-bold text-[#0B2239]">
                  Issue New Biometric Hub Token
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Target Institution
                    </label>
                    <select
                      value={tokenInstId}
                      onChange={(e) => {
                        const nextId = e.target.value;
                        setTokenInstId(nextId);
                        const found = institutions.find((i) => i.id === nextId);
                        setTokenCampusId(found?.campuses[0]?.id || 'main');
                      }}
                      className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                    >
                      {institutions.map((inst) => (
                        <option key={inst.id} value={inst.id}>
                          {inst.name} ({inst.shortCode})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Campus Node</label>
                    <select
                      value={tokenCampusId}
                      onChange={(e) => setTokenCampusId(e.target.value)}
                      className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                    >
                      {(selectedTokenInst?.campuses || []).map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Hub / Terminal Name
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Main Gate Turnstile #1"
                      value={tokenHubName}
                      onChange={(e) => setTokenHubName(e.target.value)}
                      className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Checkpoint Scope
                    </label>
                    <select
                      value={tokenScope}
                      onChange={(e) => setTokenScope(e.target.value as AttendanceHubTokenScope)}
                      className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                    >
                      <option value="all_checkpoints">All Checkpoints</option>
                      <option value="gate_entry">Campus Gate Entry Only</option>
                      <option value="gate_exit">Campus Gate Exit Only</option>
                      <option value="classroom_kiosk">Classroom Snap Kiosk</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Validity (Days)
                    </label>
                    <input
                      type="number"
                      min={7}
                      max={1095}
                      value={tokenValidDays}
                      onChange={(e) => setTokenValidDays(Number(e.target.value) || 365)}
                      className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm font-mono"
                    />
                  </div>

                  <div className="flex items-end">
                    <button
                      type="submit"
                      className="w-full py-2.5 px-4 bg-[#0B2239] hover:bg-[#13406C] text-white rounded-lg text-sm font-semibold transition-colors"
                    >
                      Generate Cryptographic Token
                    </button>
                  </div>
                </div>
              </form>

              <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Institution &amp; Campus</th>
                      <th className="px-5 py-3">Hub Name</th>
                      <th className="px-5 py-3">Token Prefix</th>
                      <th className="px-5 py-3">Scope</th>
                      <th className="px-5 py-3">Expires</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {!telemetry || telemetry.attendanceHubTokens.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-5 py-8 text-center text-slate-500">
                          No Attendance Hub tokens provisioned yet.
                        </td>
                      </tr>
                    ) : (
                      telemetry.attendanceHubTokens.map((tok) => (
                        <tr key={tok.id} className="hover:bg-slate-50">
                          <td className="px-5 py-3">
                            <p className="font-semibold text-slate-900">{tok.institutionName}</p>
                            <p className="text-xs text-slate-500">{tok.campusName}</p>
                          </td>
                          <td className="px-5 py-3 font-medium text-slate-800">{tok.hubName}</td>
                          <td className="px-5 py-3 font-mono text-xs text-slate-600">
                            {tok.tokenPrefix}
                          </td>
                          <td className="px-5 py-3 text-xs font-semibold text-slate-700 capitalize">
                            {tok.scope.replace(/_/g, ' ')}
                          </td>
                          <td className="px-5 py-3 font-mono text-xs text-slate-500">
                            {new Date(tok.expiresAt).toLocaleDateString()}
                          </td>
                          <td className="px-5 py-3 text-xs font-semibold">
                            <span
                              className={
                                tok.status === 'active' ? 'text-emerald-700' : 'text-red-700'
                              }
                            >
                              {tok.status}
                            </span>
                          </td>
                          <td className="px-5 py-3 text-right">
                            {tok.status === 'active' && (
                              <button
                                onClick={() => handleRevokeToken(tok)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 border border-red-200 text-red-700 hover:bg-red-50 rounded-lg text-xs font-semibold"
                              >
                                <Ban className="w-3.5 h-3.5" /> Revoke
                              </button>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Registered Attendance Hub Hardware Terminals */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2">
                    <Cpu className="w-4 h-4 text-[#0D9488]" />
                    <h2 className="font-display text-base font-bold text-[#0B2239]">
                      Connected Attendance Hub Devices
                    </h2>
                  </div>
                  <span className="text-xs font-mono text-slate-500">
                    {telemetry?.attendanceHubs?.length ?? 0} hub(s)
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500">
                      <tr>
                        <th className="px-5 py-3">Hub &amp; Serial</th>
                        <th className="px-5 py-3">Location</th>
                        <th className="px-5 py-3">Scope</th>
                        <th className="px-5 py-3">Scans Processed</th>
                        <th className="px-5 py-3">Last Sync / Scan</th>
                        <th className="px-5 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {!telemetry?.attendanceHubs || telemetry.attendanceHubs.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-5 py-8 text-center text-slate-500">
                            No Attendance Hub hardware terminals have registered yet via /api/attendance-hub/register.
                          </td>
                        </tr>
                      ) : (
                        telemetry.attendanceHubs.map((hub) => (
                          <tr key={hub.id} className="hover:bg-slate-50">
                            <td className="px-5 py-3">
                              <p className="font-semibold text-slate-900">{hub.hubName}</p>
                              <p className="font-mono text-[11px] text-slate-500">
                                {hub.deviceSerial} · {hub.institutionId}
                              </p>
                            </td>
                            <td className="px-5 py-3 text-slate-700">{hub.locationName}</td>
                            <td className="px-5 py-3 font-semibold text-slate-700 capitalize">
                              {hub.checkpointType.replace(/_/g, ' ')}
                            </td>
                            <td className="px-5 py-3 font-mono font-bold text-[#0B2239]">
                              {hub.totalScansProcessed}
                            </td>
                            <td className="px-5 py-3 font-mono text-slate-500">
                              {hub.lastScanAt
                                ? `Scan ${new Date(hub.lastScanAt).toLocaleString()}`
                                : hub.lastSyncAt
                                ? `Sync ${new Date(hub.lastSyncAt).toLocaleString()}`
                                : 'Registered'}
                            </td>
                            <td className="px-5 py-3 font-semibold capitalize text-emerald-700">
                              {hub.status}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ==================== 6. GLOBAL ANALYTICS ==================== */}
          {tab === 'analytics' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-2xl font-extrabold text-slate-900 tracking-tight">
                  Global Multi-Tenant Analytics
                </h1>
                <p className="text-sm text-slate-600 mt-1">
                  Aggregated attendance intelligence, enrollment density, and AI usage across all verified university tenants.
                </p>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">Total Enrolled Students</p>
                  <p className="font-display text-3xl font-extrabold font-mono text-[#0B2239] mt-2">
                    {globalMetrics.totalStudents}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    {globalMetrics.totalTeachers} Faculty · {globalMetrics.totalStaff} Staff ·{' '}
                    {globalMetrics.totalParents} Parents
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">Global Campus Checkpoints</p>
                  <p className="font-display text-3xl font-extrabold font-mono text-[#0D9488] mt-2">
                    {attendance.length}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    {globalMetrics.gateEntries} Gate · {globalMetrics.classLogs} Class ·{' '}
                    {globalMetrics.gateExits} Exit
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">Active Campus Nodes</p>
                  <p className="font-display text-3xl font-extrabold font-mono text-[#0B2239] mt-2">
                    {globalMetrics.totalCampuses}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Across {institutions.length} organizations
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">AI Knowledge &amp; Quizzes</p>
                  <p className="font-display text-3xl font-extrabold font-mono text-[#0B2239] mt-2">
                    {knowledgeDocs.length + quizHistory.length}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    {knowledgeDocs.length} Vector Docs · {quizHistory.length} Quizzes
                  </p>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Institution</th>
                      <th className="px-5 py-3">Students</th>
                      <th className="px-5 py-3">Faculty &amp; Staff</th>
                      <th className="px-5 py-3">Attendance Logs</th>
                      <th className="px-5 py-3">Campuses</th>
                      <th className="px-5 py-3">Licensing MRR</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {institutions.map((inst) => {
                      const instUsers = users.filter(
                        (u) => (u.institutionId || 'orasoft') === inst.id
                      );
                      const instAtt = attendance.filter(
                        (a) => (a.institutionId || 'orasoft') === inst.id
                      );
                      const sub = inst.subscription || DEFAULT_SUBSCRIPTION;
                      return (
                        <tr key={inst.id} className="hover:bg-slate-50">
                          <td className="px-5 py-3 font-semibold text-slate-900">
                            {inst.name}{' '}
                            <span className="font-mono text-xs text-slate-500">
                              ({inst.shortCode})
                            </span>
                          </td>
                          <td className="px-5 py-3 font-mono">
                            {instUsers.filter((u) => u.role === 'student').length}
                          </td>
                          <td className="px-5 py-3 font-mono">
                            {
                              instUsers.filter(
                                (u) => u.role === 'teacher' || u.role === 'staff'
                              ).length
                            }
                          </td>
                          <td className="px-5 py-3 font-mono">{instAtt.length}</td>
                          <td className="px-5 py-3 font-mono">{inst.campuses.length}</td>
                          <td className="px-5 py-3 font-mono font-semibold text-[#0D9488]">
                            ${sub.monthlyFeeUsd}/mo
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ==================== 7. PLATFORM MONITORING, LOGIN AUDITING & TOTP SECURITY ==================== */}
          {tab === 'monitoring' && (
            <div className="space-y-8">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl font-extrabold text-slate-900 tracking-tight">
                    Platform Monitoring &amp; Security Auditing
                  </h1>
                  <p className="text-sm text-slate-600 mt-1">
                    Real-time failed-login detection, login audit logs, encrypted TOTP status, and runtime telemetry.
                  </p>
                </div>
                <button
                  onClick={fetchTelemetry}
                  disabled={telemetryLoading}
                  className="px-4 py-2 bg-white border border-slate-200 hover:border-[#0D9488] rounded-lg text-xs font-semibold flex items-center gap-2"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${telemetryLoading ? 'animate-spin' : ''}`} />
                  <span>Refresh Telemetry</span>
                </button>
              </div>

              {/* Runtime & Security Posture */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">TOTP Secret Protection</p>
                  <p className="font-display text-lg font-extrabold text-emerald-700 mt-2">
                    {telemetry?.totpEncryptedAlgorithm || 'AES-256-GCM'}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    {telemetry?.totpEnrolledAt
                      ? `Enrolled ${new Date(telemetry.totpEnrolledAt).toLocaleDateString()}`
                      : 'Active'}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">Server Uptime</p>
                  <p className="font-display text-2xl font-extrabold font-mono text-[#0B2239] mt-2">
                    {telemetry ? `${Math.floor(telemetry.runtimeMetrics.uptimeSeconds / 60)}m` : '—'}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Memory: {telemetry?.runtimeMetrics.memoryRssMb ?? '—'} MB RSS
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">Successful Logins</p>
                  <p className="font-display text-2xl font-extrabold font-mono text-[#0D9488] mt-2">
                    {telemetry?.loginAudits.filter(
                      (a) => a.event === 'LOGIN_SUCCESS' || a.event === 'RECOVERY_CODE_USED'
                    ).length ?? 0}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">2-step PIN + Authenticator verified</p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">Database &amp; Services</p>
                  <p className="font-display text-lg font-extrabold text-[#0B2239] mt-2">
                    {telemetry?.runtimeMetrics.supabaseActive
                      ? 'Supabase PostgreSQL'
                      : telemetry?.runtimeMetrics.supabaseConfigured
                      ? 'Supabase Fallback'
                      : 'Local JSON Store'}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Face++ Proxy:{' '}
                    {telemetry?.runtimeMetrics.facePlusConfigured ? 'Configured' : 'Local Fallback'}
                  </p>
                </div>
              </div>

              {/* Active IP Lockouts */}
              {telemetry && telemetry.activeLockouts.length > 0 && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-5 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-bold text-red-900">
                    <AlertTriangle className="w-4 h-4" />
                    <span>Active Brute-Force Lockouts</span>
                  </div>
                  <div className="space-y-2">
                    {telemetry.activeLockouts.map((lk) => (
                      <div
                        key={lk.ip}
                        className="bg-white border border-red-100 rounded-lg px-4 py-2.5 flex items-center justify-between gap-4 text-xs"
                      >
                        <div>
                          <span className="font-mono font-bold text-slate-900">{lk.ip}</span> ·{' '}
                          {lk.failures} failed attempts · {lk.remainingSeconds}s remaining
                        </div>
                        <button
                          onClick={() => handleClearLockout(lk.ip)}
                          className="px-3 py-1 bg-red-700 text-white rounded-md font-semibold"
                        >
                          Clear Lockout
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Failed-Login Monitoring Table */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                  <h2 className="font-display text-base font-bold text-[#0B2239]">
                    Failed-Login Monitoring
                  </h2>
                  <span className="text-xs font-mono text-slate-500">
                    {telemetry?.failedAttempts.length ?? 0} event(s)
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500">
                      <tr>
                        <th className="px-5 py-3">Timestamp</th>
                        <th className="px-5 py-3">Failed Step</th>
                        <th className="px-5 py-3">IP Address</th>
                        <th className="px-5 py-3">Username Attempted</th>
                        <th className="px-5 py-3">Reason</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {!telemetry || telemetry.failedAttempts.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-5 py-6 text-center text-slate-500">
                            No failed authentication attempts recorded.
                          </td>
                        </tr>
                      ) : (
                        telemetry.failedAttempts.slice(0, 40).map((f) => (
                          <tr key={f.id} className="hover:bg-slate-50">
                            <td className="px-5 py-3 font-mono text-slate-500">
                              {new Date(f.timestamp).toLocaleString()}
                            </td>
                            <td className="px-5 py-3 font-mono font-bold text-red-700">{f.step}</td>
                            <td className="px-5 py-3 font-mono text-slate-800">{f.ip}</td>
                            <td className="px-5 py-3 font-mono text-slate-600">
                              {f.usernameAttempted || '—'}
                            </td>
                            <td className="px-5 py-3 text-slate-700">{f.reason}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Login Auditing Table */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                  <h2 className="font-display text-base font-bold text-[#0B2239]">
                    Platform Admin Login Auditing
                  </h2>
                  <span className="text-xs font-mono text-slate-500">
                    {telemetry?.loginAudits.length ?? 0} record(s)
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500">
                      <tr>
                        <th className="px-5 py-3">Timestamp</th>
                        <th className="px-5 py-3">Event</th>
                        <th className="px-5 py-3">Operator</th>
                        <th className="px-5 py-3">IP Address</th>
                        <th className="px-5 py-3">Client</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {!telemetry || telemetry.loginAudits.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-5 py-6 text-center text-slate-500">
                            No authentication audit logs yet.
                          </td>
                        </tr>
                      ) : (
                        telemetry.loginAudits.slice(0, 40).map((a) => (
                          <tr key={a.id} className="hover:bg-slate-50">
                            <td className="px-5 py-3 font-mono text-slate-500">
                              {new Date(a.timestamp).toLocaleString()}
                            </td>
                            <td className="px-5 py-3 font-mono font-semibold text-[#0D9488]">
                              {a.event}
                            </td>
                            <td className="px-5 py-3 font-semibold text-slate-900">{a.username}</td>
                            <td className="px-5 py-3 font-mono text-slate-700">{a.ip}</td>
                            <td className="px-5 py-3 text-slate-500 truncate max-w-xs">
                              {a.userAgent}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Rotate Authenticator TOTP Secret */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <div className="flex items-center gap-2.5">
                  <Smartphone className="w-5 h-5 text-[#0D9488]" />
                  <div>
                    <h2 className="font-display text-base font-bold text-[#0B2239]">
                      Authenticator (TOTP) Key Rotation
                    </h2>
                    <p className="text-xs text-slate-500">
                      Compatible with Google Authenticator, Microsoft Authenticator, and Authy; encrypted at rest with AES-256-GCM.
                    </p>
                  </div>
                </div>

                {rotateError && (
                  <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs font-semibold">
                    {rotateError}
                  </div>
                )}

                {!rotateQrDataUrl ? (
                  <form
                    onSubmit={handleStartTotpRotation}
                    className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end"
                  >
                    <div className="flex-1">
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Current 6-Digit Authenticator Code
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        required
                        placeholder="Enter current 6-digit code"
                        value={rotateCurrentCode}
                        onChange={(e) =>
                          setRotateCurrentCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                        }
                        className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-mono"
                      />
                    </div>
                    <button
                      type="submit"
                      className="px-4 py-2 bg-[#0B2239] hover:bg-[#13406C] text-white rounded-lg text-xs font-semibold whitespace-nowrap"
                    >
                      Generate New QR Secret
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleConfirmTotpRotation} className="space-y-4">
                    <div className="flex flex-col sm:flex-row items-center gap-5 p-4 bg-[#F4F7FA] rounded-xl border border-slate-200">
                      <img
                        src={rotateQrDataUrl}
                        alt="New TOTP QR Code"
                        className="w-36 h-36 bg-white p-2 rounded-lg border border-slate-200 shrink-0"
                      />
                      <div className="space-y-2 text-xs min-w-0">
                        <p className="font-semibold text-slate-900">
                          Scan with Google Authenticator, Microsoft Authenticator, or Authy, then enter the 6-digit code to confirm replacement:
                        </p>
                        {rotateManualSecret && (
                          <p className="font-mono text-[#0D9488] break-all">
                            Secret: {rotateManualSecret}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-3">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        required
                        placeholder="New 6-digit code"
                        value={rotateVerifyCode}
                        onChange={(e) =>
                          setRotateVerifyCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                        }
                        className="flex-1 px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-mono"
                      />
                      <button
                        type="submit"
                        className="px-4 py-2 bg-[#0D9488] text-white rounded-lg text-xs font-semibold"
                      >
                        Activate New TOTP Secret
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRotateQrDataUrl(null);
                          setRotateManualSecret(null);
                        }}
                        className="px-4 py-2 border border-slate-200 rounded-lg text-xs font-semibold text-slate-600"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Single-Use Recovery Codes Vault */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2.5">
                    <LifeBuoy className="w-5 h-5 text-[#0D9488]" />
                    <div>
                      <h2 className="font-display text-base font-bold text-[#0B2239]">
                        Single-Use Recovery Codes Vault
                      </h2>
                      <p className="text-xs text-slate-500">
                        Emergency fallback access codes hashed with scrypt. Each code works once.
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-mono font-semibold text-[#0D9488]">
                    {telemetry?.recoveryCodes?.filter((c) => !c.used).length ?? 0} /{' '}
                    {telemetry?.recoveryCodes?.length ?? 0} Unused
                  </span>
                </div>

                {telemetry?.recoveryCodes && telemetry.recoveryCodes.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                    {telemetry.recoveryCodes.map((rc) => (
                      <div
                        key={rc.id}
                        className={`p-3 rounded-lg border text-xs ${
                          rc.used
                            ? 'bg-slate-50 border-slate-200 text-slate-400'
                            : 'bg-emerald-50/40 border-emerald-200 text-slate-800'
                        }`}
                      >
                        <p className="font-semibold">{rc.label}</p>
                        <p className="font-mono text-[11px] mt-0.5">{rc.hint}</p>
                        <p
                          className={`text-[10px] font-semibold uppercase mt-1 ${
                            rc.used ? 'text-slate-400' : 'text-emerald-700'
                          }`}
                        >
                          {rc.used ? 'Used' : 'Ready'}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {regenError && (
                  <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs font-semibold">
                    {regenError}
                  </div>
                )}

                {regenPlaintextCodes.length > 0 && (
                  <div className="p-4 bg-[#0B2239] text-white rounded-xl space-y-3 border border-[#14B8A6]">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-xs font-bold text-amber-300">
                        Fresh Recovery Codes Generated (Shown Once)
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(regenPlaintextCodes.join('\n')).catch(() => {});
                            setCopiedRegenCodes(true);
                            setTimeout(() => setCopiedRegenCodes(false), 2000);
                          }}
                          className="px-2.5 py-1 bg-[#0D9488] rounded text-xs font-semibold flex items-center gap-1"
                        >
                          {copiedRegenCodes ? (
                            <Check className="w-3 h-3" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>{copiedRegenCodes ? 'Copied' : 'Copy All'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const blob = new Blob([regenPlaintextCodes.join('\n')], {
                              type: 'text/plain;charset=utf-8',
                            });
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = url;
                            a.download = 'eduos-recovery-codes.txt';
                            a.click();
                            URL.revokeObjectURL(url);
                          }}
                          className="px-2.5 py-1 bg-white/10 rounded text-xs font-semibold flex items-center gap-1"
                        >
                          <Download className="w-3 h-3" />
                          <span>.txt</span>
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                      {regenPlaintextCodes.map((code) => (
                        <code
                          key={code}
                          className="bg-[#071729] px-2.5 py-2 rounded font-mono text-xs text-emerald-300 text-center"
                        >
                          {code}
                        </code>
                      ))}
                    </div>
                  </div>
                )}

                <form
                  onSubmit={handleRegenerateRecoveryCodes}
                  className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end pt-2 border-t border-slate-100"
                >
                  <div className="flex-1">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Current 6-Digit Authenticator Code to Regenerate All 5 Codes
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      placeholder="Enter current 6-digit code"
                      value={regenCode}
                      onChange={(e) => setRegenCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-mono"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-[#0B2239] hover:bg-[#13406C] text-white rounded-lg text-xs font-semibold whitespace-nowrap"
                  >
                    Regenerate Recovery Codes
                  </button>
                </form>
              </div>

              {/* Governance Audit Trail */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
                  <ScrollText className="w-4 h-4 text-[#0D9488]" />
                  <h2 className="font-display text-base font-bold text-[#0B2239]">
                    Tenant Governance Audit Trail
                  </h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500">
                      <tr>
                        <th className="px-5 py-3">Timestamp</th>
                        <th className="px-5 py-3">Actor</th>
                        <th className="px-5 py-3">Action</th>
                        <th className="px-5 py-3">Target</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {auditLogs.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="px-5 py-8 text-center text-slate-500">
                            No platform governance events recorded yet.
                          </td>
                        </tr>
                      ) : (
                        auditLogs.map((log) => (
                          <tr key={log.id} className="hover:bg-slate-50">
                            <td className="px-5 py-3 font-mono text-xs tabular-nums text-slate-500">
                              {new Date(log.timestamp).toLocaleString()}
                            </td>
                            <td className="px-5 py-3 font-semibold text-slate-900">{log.actor}</td>
                            <td className="px-5 py-3 text-slate-700">{log.action}</td>
                            <td className="px-5 py-3 font-mono text-xs text-slate-600">
                              {log.target}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ==================== 8. GLOBAL SETTINGS ==================== */}
          {tab === 'global_settings' && (
            <form onSubmit={handleSaveGlobalSettings} className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl font-extrabold text-slate-900 tracking-tight">
                    Platform Global Settings
                  </h1>
                  <p className="text-sm text-slate-600 mt-1">
                    Govern system-wide maintenance controls, onboarding policies, security thresholds, and default attendance intelligence baselines.
                  </p>
                </div>
                <button
                  type="submit"
                  disabled={savingGlobalSettings}
                  className="px-5 py-2.5 bg-[#0D9488] hover:bg-[#0F766E] disabled:opacity-60 text-white rounded-lg text-sm font-semibold"
                >
                  {savingGlobalSettings ? 'Saving...' : 'Save Global Settings'}
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <h2 className="font-display text-base font-bold text-[#0B2239]">
                    Platform Identity &amp; Maintenance
                  </h2>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Platform Display Name
                    </label>
                    <input
                      type="text"
                      value={globalSettingsDraft.platformName}
                      onChange={(e) =>
                        setGlobalSettingsDraft({
                          ...globalSettingsDraft,
                          platformName: e.target.value,
                        })
                      }
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Governance Support Email
                    </label>
                    <input
                      type="email"
                      value={globalSettingsDraft.supportEmail}
                      onChange={(e) =>
                        setGlobalSettingsDraft({
                          ...globalSettingsDraft,
                          supportEmail: e.target.value,
                        })
                      }
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                    />
                  </div>
                  <label className="flex items-center justify-between p-3.5 bg-slate-50 border border-slate-200 rounded-lg cursor-pointer">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">Maintenance Mode</p>
                      <p className="text-xs text-slate-500">
                        Restricts student, teacher, staff &amp; parent logins while keeping Admin access active.
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={globalSettingsDraft.maintenanceMode}
                      onChange={(e) =>
                        setGlobalSettingsDraft({
                          ...globalSettingsDraft,
                          maintenanceMode: e.target.checked,
                        })
                      }
                      className="w-4 h-4 accent-[#0D9488]"
                    />
                  </label>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Maintenance Banner Message
                    </label>
                    <input
                      type="text"
                      placeholder="Scheduled platform maintenance in progress..."
                      value={globalSettingsDraft.maintenanceBanner}
                      onChange={(e) =>
                        setGlobalSettingsDraft({
                          ...globalSettingsDraft,
                          maintenanceBanner: e.target.value,
                        })
                      }
                      className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                    />
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                  <h2 className="font-display text-base font-bold text-[#0B2239]">
                    Onboarding, Security &amp; Module Policy
                  </h2>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Max Failed Logins (Lockout)
                      </label>
                      <input
                        type="number"
                        min={3}
                        max={20}
                        value={globalSettingsDraft.maxFailedLoginAttempts}
                        onChange={(e) =>
                          setGlobalSettingsDraft({
                            ...globalSettingsDraft,
                            maxFailedLoginAttempts: Number(e.target.value) || 5,
                          })
                        }
                        className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Lockout Duration (Minutes)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={120}
                        value={globalSettingsDraft.lockoutDurationMinutes}
                        onChange={(e) =>
                          setGlobalSettingsDraft({
                            ...globalSettingsDraft,
                            lockoutDurationMinutes: Number(e.target.value) || 15,
                          })
                        }
                        className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Default Gate Arrival Time
                      </label>
                      <input
                        type="time"
                        value={globalSettingsDraft.defaultExpectedArrivalTime}
                        onChange={(e) =>
                          setGlobalSettingsDraft({
                            ...globalSettingsDraft,
                            defaultExpectedArrivalTime: e.target.value,
                          })
                        }
                        className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Min Biometric Confidence (%)
                      </label>
                      <input
                        type="number"
                        min={50}
                        max={99}
                        value={globalSettingsDraft.enforceBiometricGateConfidence}
                        onChange={(e) =>
                          setGlobalSettingsDraft({
                            ...globalSettingsDraft,
                            enforceBiometricGateConfidence: Number(e.target.value) || 80,
                          })
                        }
                        className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-mono"
                      />
                    </div>
                  </div>

                  <div className="space-y-2.5 pt-1">
                    <label className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-lg cursor-pointer text-xs font-semibold text-slate-800">
                      <span>Allow Public Institution Onboarding Requests</span>
                      <input
                        type="checkbox"
                        checked={globalSettingsDraft.allowPublicInstitutionRequests}
                        onChange={(e) =>
                          setGlobalSettingsDraft({
                            ...globalSettingsDraft,
                            allowPublicInstitutionRequests: e.target.checked,
                          })
                        }
                        className="w-4 h-4 accent-[#0D9488]"
                      />
                    </label>
                    <label className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-lg cursor-pointer text-xs font-semibold text-slate-800">
                      <span>Require Accreditation Verification Before Activation</span>
                      <input
                        type="checkbox"
                        checked={globalSettingsDraft.requireAccreditationVerification}
                        onChange={(e) =>
                          setGlobalSettingsDraft({
                            ...globalSettingsDraft,
                            requireAccreditationVerification: e.target.checked,
                          })
                        }
                        className="w-4 h-4 accent-[#0D9488]"
                      />
                    </label>
                    <label className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-lg cursor-pointer text-xs font-semibold text-slate-800">
                      <span>Enable AI Study &amp; RAG Suite Globally</span>
                      <input
                        type="checkbox"
                        checked={globalSettingsDraft.globalAiAssistantEnabled}
                        onChange={(e) =>
                          setGlobalSettingsDraft({
                            ...globalSettingsDraft,
                            globalAiAssistantEnabled: e.target.checked,
                          })
                        }
                        className="w-4 h-4 accent-[#0D9488]"
                      />
                    </label>
                    <label className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-lg cursor-pointer text-xs font-semibold text-slate-800">
                      <span>Enable Facial Biometrics &amp; Attendance Hubs Globally</span>
                      <input
                        type="checkbox"
                        checked={globalSettingsDraft.globalBiometricsEnabled}
                        onChange={(e) =>
                          setGlobalSettingsDraft({
                            ...globalSettingsDraft,
                            globalBiometricsEnabled: e.target.checked,
                          })
                        }
                        className="w-4 h-4 accent-[#0D9488]"
                      />
                    </label>
                  </div>
                </div>
              </div>
            </form>
          )}

          {/* ==================== 9. DEMOS & SALES INQUIRIES ==================== */}
          {tab === 'inquiries' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl font-extrabold text-slate-900 tracking-tight">
                    Demo Bookings &amp; Enterprise Sales Inquiries
                  </h1>
                  <p className="text-sm text-slate-600 mt-1">
                    Track prospective universities requesting platform demonstrations or institutional licensing.
                  </p>
                </div>

                <div className="flex items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg">
                  {(['all', 'demo', 'sales'] as const).map((k) => (
                    <button
                      key={k}
                      onClick={() => setInquiryFilter(k)}
                      className={`px-3 py-1.5 rounded-md text-xs font-semibold capitalize transition-colors whitespace-nowrap ${
                        inquiryFilter === k
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {k === 'all'
                        ? 'All Inquiries'
                        : k === 'demo'
                        ? 'Demo Requests'
                        : 'Sales Inquiries'}
                    </button>
                  ))}
                </div>
              </div>

              {filteredInquiries.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
                  No demo or sales inquiries yet.
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredInquiries.map((inq) => (
                    <div
                      key={inq.id}
                      className="bg-white border border-slate-200 rounded-xl p-6 space-y-3"
                    >
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                          <div className="flex items-center gap-2 text-xs text-slate-500">
                            <span className="font-semibold text-[#0D9488] uppercase">
                              {inq.kind === 'demo' ? 'Demo Request' : 'Sales Inquiry'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{inq.institutionType}</span>
                            <span aria-hidden="true">·</span>
                            <span>Scale: {inq.estimatedStudents}</span>
                            <span aria-hidden="true">·</span>
                            <span className="capitalize font-semibold text-slate-700">
                              Status: {inq.status}
                            </span>
                          </div>
                          <h3 className="font-display text-lg font-bold text-[#0B2239] mt-1">
                            {inq.institutionName}
                          </h3>
                          <p className="text-xs text-slate-600">
                            {inq.fullName} · {inq.workEmail} · {inq.phone}
                            {inq.preferredDate ? ` · Preferred Demo: ${inq.preferredDate}` : ''}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {inq.kind === 'demo' && inq.status !== 'scheduled' && (
                            <button
                              onClick={() => onUpdateInquiryStatus(inq.id, 'scheduled')}
                              className="px-3.5 py-1.5 bg-[#0D9488] hover:bg-[#0F766E] text-white rounded-lg text-xs font-semibold whitespace-nowrap"
                            >
                              Mark Demo Scheduled
                            </button>
                          )}
                          {inq.status !== 'contacted' && (
                            <button
                              onClick={() => onUpdateInquiryStatus(inq.id, 'contacted')}
                              className="px-3.5 py-1.5 border border-slate-200 hover:border-slate-400 text-slate-800 rounded-lg text-xs font-semibold whitespace-nowrap"
                            >
                              Mark Contacted
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="text-sm text-slate-700 bg-slate-50 p-3 rounded-lg border border-slate-100">
                        {inq.message}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
