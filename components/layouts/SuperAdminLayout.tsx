import React, { useState, useMemo } from 'react';
import {
  Institution,
  InstitutionRequest,
  PlatformAuditEntry,
  SalesInquiry,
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
} from 'lucide-react';

export type SuperAdminNavTab =
  | 'overview'
  | 'verification_queue'
  | 'tenants'
  | 'inquiries'
  | 'audit';

interface SuperAdminLayoutProps {
  superAdmin: User;
  institutions: Institution[];
  requests: InstitutionRequest[];
  inquiries: SalesInquiry[];
  users: User[];
  auditLogs: PlatformAuditEntry[];
  onApproveRequest: (req: InstitutionRequest) => void;
  onRejectRequest: (reqId: string, reason: string) => void;
  onToggleInstitutionStatus: (instId: string) => void;
  onUpdateInquiryStatus: (id: string, status: SalesInquiry['status']) => void;
  onLogout: () => void;
}

const SUPER_ADMIN_NAV: { id: SuperAdminNavTab; label: string; icon: React.ReactNode }[] = [
  { id: 'overview', label: 'Platform Overview', icon: <Shield className="w-4 h-4 shrink-0" /> },
  {
    id: 'verification_queue',
    label: 'Verification Queue',
    icon: <ClipboardCheck className="w-4 h-4 shrink-0" />,
  },
  { id: 'tenants', label: 'Active Tenants', icon: <Building2 className="w-4 h-4 shrink-0" /> },
  { id: 'inquiries', label: 'Demos & Sales', icon: <CalendarClock className="w-4 h-4 shrink-0" /> },
  { id: 'audit', label: 'Audit Trail', icon: <ScrollText className="w-4 h-4 shrink-0" /> },
];

export const SuperAdminLayout: React.FC<SuperAdminLayoutProps> = ({
  superAdmin,
  institutions,
  requests,
  inquiries,
  users,
  auditLogs,
  onApproveRequest,
  onRejectRequest,
  onToggleInstitutionStatus,
  onUpdateInquiryStatus,
  onLogout,
}) => {
  const [tab, setTab] = useState<SuperAdminNavTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [requestFilter, setRequestFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>(
    'pending'
  );
  const [inquiryFilter, setInquiryFilter] = useState<'all' | 'demo' | 'sales'>('all');
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const notify = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 4000);
  };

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

  return (
    <div className="min-h-screen bg-[#F4F7FA] text-[#0B2239] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 bg-[#0B2239] text-slate-200 flex-col justify-between border-r border-white/10 sticky top-0 h-screen">
        <div className="p-6 space-y-6">
          <div className="pb-5 border-b border-white/10">
            <EduOSLogo variant="compact" darkSurface={true} subtitle="Platform Super Admin" />
          </div>

          <nav className="space-y-1">
            {SUPER_ADMIN_NAV.map((item) => {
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
            <p className="font-semibold text-white truncate">{superAdmin.name}</p>
            <p className="text-teal-300/80 truncate">{superAdmin.email}</p>
          </div>
          <button
            onClick={onLogout}
            className="w-full py-2 px-3 rounded-lg border border-white/15 hover:bg-white/10 text-slate-200 text-xs font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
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
              <EduOSLogo variant="compact" subtitle="Super Admin" />
            </div>
            <span className="hidden lg:inline font-display text-base font-bold text-[#0B2239] whitespace-nowrap">
              EduOS Multi-Tenant Governance &amp; Verification Console
            </span>
          </div>

          <div className="flex items-center gap-4 text-xs font-mono tabular-nums text-slate-600 shrink-0">
            <span className="text-[#0D9488] font-semibold">{activeTenantsCount} Active Tenants</span>
            <span aria-hidden="true">·</span>
            <span>{pendingRequestsCount} Pending Review</span>
          </div>
        </header>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-[#0B2239] text-white p-4 space-y-1 border-b border-white/10">
            {SUPER_ADMIN_NAV.map((item) => (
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
              <LogOut className="w-3.5 h-3.5" /> Sign Out
            </button>
          </div>
        )}

        <main className="flex-1 p-6 lg:p-10 max-w-6xl w-full mx-auto space-y-8">
          {feedback && (
            <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl text-sm font-semibold">
              {feedback}
            </div>
          )}

          {/* ==================== 1. OVERVIEW ==================== */}
          {tab === 'overview' && (
            <div className="space-y-8">
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                  Platform Super Admin Overview
                </h1>
                <p className="text-sm text-slate-600 mt-1">
                  Approve verified educational institutions, govern active tenants, and review enterprise onboarding inquiries.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <button
                  onClick={() => setTab('verification_queue')}
                  className="bg-white border border-slate-200 hover:border-[#0D9488] rounded-xl p-5 text-left transition-colors"
                >
                  <p className="text-xs font-medium text-slate-500">Pending Verifications</p>
                  <p className="font-display text-3xl font-extrabold font-mono tabular-nums text-[#0D9488] mt-2">
                    {pendingRequestsCount}
                  </p>
                  <p className="text-xs text-slate-500 mt-2">Awaiting tenant provisioning</p>
                </button>

                <button
                  onClick={() => setTab('tenants')}
                  className="bg-white border border-slate-200 hover:border-[#0D9488] rounded-xl p-5 text-left transition-colors"
                >
                  <p className="text-xs font-medium text-slate-500">Verified Organizations</p>
                  <p className="font-display text-3xl font-extrabold font-mono tabular-nums text-[#0B2239] mt-2">
                    {institutions.length}
                  </p>
                  <p className="text-xs text-slate-500 mt-2">
                    {activeTenantsCount} Active · {institutions.length - activeTenantsCount} Suspended
                  </p>
                </button>

                <button
                  onClick={() => setTab('inquiries')}
                  className="bg-white border border-slate-200 hover:border-[#0D9488] rounded-xl p-5 text-left transition-colors"
                >
                  <p className="text-xs font-medium text-slate-500">Demo & Sales Pipeline</p>
                  <p className="font-display text-3xl font-extrabold font-mono tabular-nums text-[#0B2239] mt-2">
                    {inquiries.length}
                  </p>
                  <p className="text-xs text-slate-500 mt-2">{openInquiriesCount} Open requests</p>
                </button>

                <div className="bg-white border border-slate-200 rounded-xl p-5 text-left">
                  <p className="text-xs font-medium text-slate-500">Managed Accounts</p>
                  <p className="font-display text-3xl font-extrabold font-mono tabular-nums text-[#0B2239] mt-2">
                    {users.length}
                  </p>
                  <p className="text-xs text-slate-500 mt-2">Provisioned across all tenants</p>
                </div>
              </div>

              {/* Actionable Pending Requests Preview */}
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <h2 className="font-display text-lg font-bold text-[#0B2239]">
                    Pending Institution Verification Requests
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
                                  `Verified & provisioned tenant for ${req.institutionName}. University Admin credentials activated.`
                                );
                              }}
                              className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                            >
                              <Check className="w-3.5 h-3.5" /> Approve & Provision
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

          {/* ==================== 2. VERIFICATION QUEUE ==================== */}
          {tab === 'verification_queue' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl font-extrabold text-slate-900 tracking-tight">
                    Institution Verification Queue
                  </h1>
                  <p className="text-sm text-slate-600 mt-1">
                    Universities and training institutes remain inactive until accredited credentials are verified and approved here.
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
                            <span>
                              Submitted {new Date(req.submittedAt).toLocaleDateString()}
                            </span>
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
                              <Check className="w-3.5 h-3.5" /> Verify & Provision Tenant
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
                          <p className="text-slate-500">Requested Admin Username & Contact</p>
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
                            placeholder="Enter verification rejection reason (e.g. unverified charter domain)..."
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

          {/* ==================== 3. ACTIVE TENANTS ==================== */}
          {tab === 'tenants' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-2xl font-extrabold text-slate-900 tracking-tight">
                  Verified University & Institute Tenants
                </h1>
                <p className="text-sm text-slate-600 mt-1">
                  Manage verified organizations, inspect campus partitions, and control tenant access status.
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Organization</th>
                      <th className="px-5 py-3">Type & Domain</th>
                      <th className="px-5 py-3">Campuses</th>
                      <th className="px-5 py-3">Provisioned Users</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Governance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {institutions.map((inst) => {
                      const instUsers = users.filter(
                        (u) => (u.institutionId || 'orasoft') === inst.id
                      );
                      const isSuspended = inst.status === 'suspended';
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

          {/* ==================== 4. DEMOS & SALES INQUIRIES ==================== */}
          {tab === 'inquiries' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl font-extrabold text-slate-900 tracking-tight">
                    Demo Bookings & Enterprise Sales Inquiries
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
                      {k === 'all' ? 'All Inquiries' : k === 'demo' ? 'Demo Requests' : 'Sales Inquiries'}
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

          {/* ==================== 5. PLATFORM AUDIT TRAIL ==================== */}
          {tab === 'audit' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-2xl font-extrabold text-slate-900 tracking-tight">
                  Platform Governance Audit Trail
                </h1>
                <p className="text-sm text-slate-600 mt-1">
                  Immutable log of tenant approvals, rejections, suspensions, and platform operations.
                </p>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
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
          )}
        </main>
      </div>
    </div>
  );
};
