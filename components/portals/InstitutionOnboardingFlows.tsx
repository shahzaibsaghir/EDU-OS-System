import React, { useState } from 'react';
import { InstitutionRequest, InstitutionType, SalesInquiry } from '../../types';
import { PublicTopBar } from './HomePage';
import { EduOSLogo } from '../EduOSLogo';
import { ArrowLeft, Building2, CalendarClock, CheckCircle2, Mail } from 'lucide-react';

const INSTITUTION_TYPES: InstitutionType[] = [
  'Public University',
  'Private University',
  'Affiliated College',
  'Institute',
  'Training Center',
];

const SCALE_OPTIONS = [
  'Under 1,000 students',
  '1,000 - 5,000 students',
  '5,000 - 15,000 students',
  '15,000+ students (Multi-Campus)',
];

/* ==================== 1. REQUEST INSTITUTION ACCESS (/request-access) ==================== */
interface RequestInstitutionAccessPageProps {
  onNavigate: (path: string) => void;
  onSubmitRequest: (req: InstitutionRequest) => void;
}

export const RequestInstitutionAccessPage: React.FC<RequestInstitutionAccessPageProps> = ({
  onNavigate,
  onSubmitRequest,
}) => {
  const [institutionName, setInstitutionName] = useState('');
  const [shortCode, setShortCode] = useState('');
  const [type, setType] = useState<InstitutionType>('Public University');
  const [officialDomain, setOfficialDomain] = useState('');
  const [accreditationRef, setAccreditationRef] = useState('');
  const [city, setCity] = useState('');
  const [campusCount, setCampusCount] = useState(1);
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPhone, setAdminPhone] = useState('');
  const [proposedUsername, setProposedUsername] = useState('');
  const [proposedPassword, setProposedPassword] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<InstitutionRequest | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (
      !institutionName.trim() ||
      !shortCode.trim() ||
      !officialDomain.trim() ||
      !accreditationRef.trim() ||
      !city.trim() ||
      !adminName.trim() ||
      !adminEmail.trim() ||
      !proposedUsername.trim() ||
      !proposedPassword
    ) {
      setError('Please complete all required institutional verification fields.');
      return;
    }

    const request: InstitutionRequest = {
      id: `req-${Date.now().toString().slice(-6)}`,
      institutionName: institutionName.trim(),
      shortCode: shortCode.trim().toUpperCase(),
      type,
      officialDomain: officialDomain.trim().toLowerCase(),
      accreditationRef: accreditationRef.trim().toUpperCase(),
      city: city.trim(),
      campusCount: Math.max(1, Number(campusCount) || 1),
      adminName: adminName.trim(),
      adminEmail: adminEmail.trim(),
      adminPhone: adminPhone.trim() || 'N/A',
      proposedUsername: proposedUsername.trim(),
      proposedPassword,
      notes: notes.trim() || undefined,
      status: 'pending',
      submittedAt: new Date().toISOString(),
    };

    onSubmitRequest(request);
    setSubmittedRef(request);
  };

  return (
    <div className="min-h-screen bg-[#F4F7FA] text-[#0B2239] flex flex-col">
      <PublicTopBar onNavigate={onNavigate} currentPath="/request-access" />

      <main className="flex-1 w-full max-w-4xl mx-auto px-6 py-12 space-y-8">
        <button
          onClick={() => onNavigate('/')}
          className="inline-flex items-center gap-2 text-xs font-semibold text-[#0B2239] hover:text-[#0D9488]"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Platform Overview
        </button>

        {submittedRef ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 sm:p-10 space-y-6">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-xl bg-teal-50 text-[#0D9488] flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <p className="text-xs font-semibold text-[#0D9488]">
                  EduOS Verification Request Recorded
                </p>
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B2239] tracking-tight">
                  {submittedRef.institutionName} is Queued for Platform Review
                </h1>
                <p className="text-sm text-slate-600 leading-relaxed pt-1">
                  Tenants are never auto-provisioned. Your charter reference{' '}
                  <span className="font-mono font-semibold text-[#0B2239]">
                    {submittedRef.accreditationRef}
                  </span>{' '}
                  and domain{' '}
                  <span className="font-mono font-semibold text-[#0B2239]">
                    {submittedRef.officialDomain}
                  </span>{' '}
                  have been routed to the EduOS Platform Super Admin for manual verification.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-5 bg-[#F4F7FA] border border-slate-200 rounded-xl text-xs">
              <div>
                <p className="text-slate-500">Request Tracking ID</p>
                <p className="font-mono font-bold text-[#0B2239] mt-1">{submittedRef.id}</p>
              </div>
              <div>
                <p className="text-slate-500">Current Governance State</p>
                <p className="font-semibold text-[#0D9488] mt-1">
                  Pending Platform Super Admin Approval
                </p>
              </div>
              <div>
                <p className="text-slate-500">Designated University Admin</p>
                <p className="font-semibold text-[#0B2239] mt-1">{submittedRef.adminEmail}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                onClick={() => onNavigate('/')}
                className="px-5 py-2.5 bg-[#0B2239] hover:bg-[#13406C] text-white rounded-xl text-xs font-semibold"
              >
                Return to Homepage
              </button>
              <button
                onClick={() => onNavigate('/book-demo')}
                className="px-5 py-2.5 border border-slate-200 hover:border-[#0D9488] text-[#0B2239] rounded-xl text-xs font-semibold"
              >
                Book Guided Implementation Demo
              </button>
            </div>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 sm:p-10 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-6">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-xl bg-[#0B2239] text-white flex items-center justify-center shrink-0">
                  <Building2 className="w-6 h-6 text-teal-300" />
                </div>
                <div>
                  <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B2239] tracking-tight">
                    Request Institution Access
                  </h1>
                  <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                    Submit institutional accreditation details for EduOS Platform Super Admin verification. Once approved, your University Admin portal is provisioned so your registrar can issue Student, Teacher, Staff, and Parent credentials.
                  </p>
                </div>
              </div>
              <EduOSLogo variant="compact" className="shrink-0" />
            </div>

            {error && (
              <div className="p-3.5 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs font-semibold">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-4">
                <h2 className="text-sm font-bold text-slate-900">01. Institution Details</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Official Institution Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Horizon Public University"
                      value={institutionName}
                      onChange={(e) => setInstitutionName(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:border-sky-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Short Code *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. HPU"
                      value={shortCode}
                      onChange={(e) => setShortCode(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono uppercase outline-none focus:border-sky-600"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Institution Category *
                    </label>
                    <select
                      value={type}
                      onChange={(e) => setType(e.target.value as InstitutionType)}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:border-sky-600"
                    >
                      {INSTITUTION_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Official Web Domain *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="university.edu"
                      value={officialDomain}
                      onChange={(e) => setOfficialDomain(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono outline-none focus:border-sky-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Accreditation / Charter ID *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="HEC-2026-841"
                      value={accreditationRef}
                      onChange={(e) => setAccreditationRef(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono outline-none focus:border-sky-600"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Headquarters City *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Islamabad"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:border-sky-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Number of Campuses
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={campusCount}
                      onChange={(e) => setCampusCount(parseInt(e.target.value, 10) || 1)}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono outline-none focus:border-sky-600"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-6 border-t border-slate-100 space-y-4">
                <h2 className="text-sm font-bold text-slate-900">
                  02. Designated University Administrator & Initial Credentials
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Authorized Officer Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Dr. / Registrar Name"
                      value={adminName}
                      onChange={(e) => setAdminName(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:border-sky-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Official Work Email *
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="registrar@university.edu"
                      value={adminEmail}
                      onChange={(e) => setAdminEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:border-sky-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Direct Phone
                    </label>
                    <input
                      type="tel"
                      placeholder="+92-300-0000000"
                      value={adminPhone}
                      onChange={(e) => setAdminPhone(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:border-sky-600"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Requested University Admin Username *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="admin.hpu"
                      value={proposedUsername}
                      onChange={(e) => setProposedUsername(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono outline-none focus:border-sky-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Initial University Admin Password *
                    </label>
                    <input
                      type="password"
                      required
                      placeholder="Activated only after Super Admin approval"
                      value={proposedPassword}
                      onChange={(e) => setProposedPassword(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:border-sky-600"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Verification Notes / Campus Breakdown
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Optional notes on campus wings, degree programs, or enrollment timelines..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:border-sky-600"
                  />
                </div>
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-between gap-4">
                <p className="text-xs text-slate-500">
                  Reviewed directly by Platform Super Admin within governance SLA.
                </p>
                <button
                  type="submit"
                  className="px-6 py-3 bg-[#0B2239] hover:bg-[#13406C] text-white rounded-xl text-sm font-semibold transition-colors whitespace-nowrap"
                >
                  Submit Verification Request
                </button>
              </div>
            </form>
          </div>
        )}
      </main>
    </div>
  );
};

/* ==================== 2. BOOK DEMO & CONTACT SALES (/book-demo, /contact-sales) ==================== */
interface CommercialInquiryPageProps {
  kind: 'demo' | 'sales';
  onNavigate: (path: string) => void;
  onSubmitInquiry: (inquiry: SalesInquiry) => void;
}

export const CommercialInquiryPage: React.FC<CommercialInquiryPageProps> = ({
  kind,
  onNavigate,
  onSubmitInquiry,
}) => {
  const [fullName, setFullName] = useState('');
  const [workEmail, setWorkEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [institutionName, setInstitutionName] = useState('');
  const [institutionType, setInstitutionType] = useState<InstitutionType>('Public University');
  const [estimatedStudents, setEstimatedStudents] = useState(SCALE_OPTIONS[1]);
  const [preferredDate, setPreferredDate] = useState('');
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState<SalesInquiry | null>(null);

  const isDemo = kind === 'demo';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !workEmail.trim() || !institutionName.trim()) return;
    const inquiry: SalesInquiry = {
      id: `inq-${Date.now().toString().slice(-6)}`,
      kind,
      fullName: fullName.trim(),
      workEmail: workEmail.trim(),
      phone: phone.trim() || 'N/A',
      institutionName: institutionName.trim(),
      institutionType,
      estimatedStudents,
      preferredDate: isDemo ? preferredDate || undefined : undefined,
      message:
        message.trim() ||
        (isDemo
          ? 'Requested a guided campus ERP & AI education platform walkthrough.'
          : 'Requested enterprise licensing & multi-campus deployment pricing.'),
      status: 'new',
      submittedAt: new Date().toISOString(),
    };
    onSubmitInquiry(inquiry);
    setSubmitted(inquiry);
  };

  return (
    <div className="min-h-screen bg-[#F4F7FA] text-[#0B2239] flex flex-col">
      <PublicTopBar
        onNavigate={onNavigate}
        currentPath={isDemo ? '/book-demo' : '/contact-sales'}
      />

      <main className="flex-1 w-full max-w-3xl mx-auto px-6 py-12 space-y-8">
        <button
          onClick={() => onNavigate('/')}
          className="inline-flex items-center gap-2 text-xs font-semibold text-[#0B2239] hover:text-[#0D9488]"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Homepage
        </button>

        {submitted ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 sm:p-10 space-y-6">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-xl bg-teal-50 text-[#0D9488] flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-semibold text-[#0D9488]">
                  {isDemo ? 'EduOS Demo Request Logged' : 'EduOS Enterprise Sales Inquiry Logged'}
                </p>
                <h1 className="font-display text-2xl font-extrabold text-[#0B2239] mt-1">
                  Thank you, {submitted.fullName}
                </h1>
                <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                  Our EduOS institutional onboarding specialists have received your inquiry for{' '}
                  <span className="font-semibold text-[#0B2239]">{submitted.institutionName}</span>{' '}
                  and will follow up at <span className="font-mono">{submitted.workEmail}</span>.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                onClick={() => onNavigate('/request-access')}
                className="px-5 py-2.5 bg-[#0B2239] hover:bg-[#13406C] text-white rounded-xl text-xs font-semibold"
              >
                Submit Institution Verification Request
              </button>
              <button
                onClick={() => onNavigate('/')}
                className="px-5 py-2.5 border border-slate-200 text-slate-700 rounded-xl text-xs font-semibold"
              >
                Return to Homepage
              </button>
            </div>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 sm:p-10 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-6">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-xl bg-[#0B2239] text-white flex items-center justify-center shrink-0">
                  {isDemo ? <CalendarClock className="w-6 h-6 text-teal-300" /> : <Mail className="w-6 h-6 text-teal-300" />}
                </div>
                <div>
                  <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B2239] tracking-tight">
                    {isDemo ? 'Book an Institutional Demo' : 'Contact Enterprise Sales'}
                  </h1>
                  <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                    {isDemo
                      ? 'Schedule a live walkthrough of EduOS multi-campus governance, Classroom Snap biometrics, and RAG curriculum intelligence.'
                      : 'Discuss annual EduOS institutional licensing, dedicated campus deployments, and SLA onboarding with our solutions team.'}
                  </p>
                </div>
              </div>
              <EduOSLogo variant="compact" className="shrink-0" />
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Full Name & Title *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Prof. / Director Name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Official Work Email *
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="name@university.edu"
                    value={workEmail}
                    onChange={(e) => setWorkEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Institution Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="University or Institute Name"
                    value={institutionName}
                    onChange={(e) => setInstitutionName(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    placeholder="+92-300-0000000"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Institution Type
                  </label>
                  <select
                    value={institutionType}
                    onChange={(e) => setInstitutionType(e.target.value as InstitutionType)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm"
                  >
                    {INSTITUTION_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Student Enrollment Scale
                  </label>
                  <select
                    value={estimatedStudents}
                    onChange={(e) => setEstimatedStudents(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm"
                  >
                    {SCALE_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {isDemo && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Preferred Demo Date
                  </label>
                  <input
                    type="date"
                    value={preferredDate}
                    onChange={(e) => setPreferredDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {isDemo ? 'Focus Modules / Questions' : 'Licensing & Deployment Requirements'}
                </label>
                <textarea
                  rows={4}
                  placeholder="Share campus count, biometric attendance goals, SIS migration needs, or AI tutor rollout scope..."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm"
                />
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate('/request-access')}
                  className="text-xs font-semibold text-[#0D9488] hover:underline"
                >
                  Ready to verify accreditation? Request Institution Access
                </button>
                <button
                  type="submit"
                  className="px-6 py-3 bg-[#0B2239] hover:bg-[#13406C] text-white rounded-xl text-sm font-semibold transition-colors whitespace-nowrap"
                >
                  {isDemo ? 'Schedule Live Demo' : 'Send Sales Inquiry'}
                </button>
              </div>
            </form>
          </div>
        )}
      </main>
    </div>
  );
};
