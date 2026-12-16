import React, { useState } from 'react';
import { Institution, Role, User } from '../../types';
import { EduOSLogo } from '../EduOSLogo';
import {
  GraduationCap,
  BookOpenCheck,
  Briefcase,
  ShieldCheck,
  ArrowLeft,
  Lock,
  Eye,
} from 'lucide-react';

interface GatewayLoginProps {
  institutions: Institution[];
  onNavigate: (path: string) => void;
  onAuthenticateUser: (user: User, targetDashboard: string, token?: string | null) => void;
}

async function submitPortalLogin(payload: {
  institutionId: string;
  role: Role;
  mode?: 'password' | 'quick';
  identifier?: string;
  password?: string;
  name?: string;
  uniqueId?: string;
}): Promise<{ user: User; token: string | null }> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'EduOS-Platform',
    },
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.user) {
    throw new Error(data?.error || 'Authentication failed.');
  }
  return { user: data.user as User, token: data.token || null };
}

/* ==================== 1. STUDENT PORTAL ENTRY (/student) ==================== */
export const StudentGateway: React.FC<GatewayLoginProps> = ({
  institutions,
  onNavigate,
  onAuthenticateUser,
}) => {
  const [selectedInstId, setSelectedInstId] = useState(institutions[0]?.id || 'orasoft');
  const [mode, setMode] = useState<'login' | 'quick'>('login');
  const [studentId, setStudentId] = useState('');
  const [password, setPassword] = useState('');
  const [quickName, setQuickName] = useState('');
  const [uniqueId, setUniqueId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedInst = institutions.find((i) => i.id === selectedInstId) || institutions[0];
  const isSuspended = selectedInst?.status === 'suspended';

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (isSuspended) {
      setError(`${selectedInst?.name} tenant is currently suspended by Platform Governance.`);
      return;
    }
    const idTrim = studentId.trim();
    if (!idTrim || !password) {
      setError('Enter your institution-issued Student ID and Password.');
      return;
    }
    setIsSubmitting(true);
    try {
      const { user, token } = await submitPortalLogin({
        institutionId: selectedInst?.id || selectedInstId,
        role: 'student',
        mode: 'password',
        identifier: idTrim,
        password,
      });
      onAuthenticateUser(user, '/student/dashboard', token);
    } catch (err: any) {
      setError(err?.message || 'Student authentication failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickContinue = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (isSuspended) {
      setError(`${selectedInst?.name} tenant is currently suspended by Platform Governance.`);
      return;
    }
    const nameTrim = quickName.trim();
    const uidTrim = uniqueId.trim();
    if (!nameTrim || !uidTrim) {
      setError('Enter both Student Name and Student Unique ID.');
      return;
    }
    setIsSubmitting(true);
    try {
      const { user, token } = await submitPortalLogin({
        institutionId: selectedInst?.id || selectedInstId,
        role: 'student',
        mode: 'quick',
        name: nameTrim,
        uniqueId: uidTrim,
      });
      onAuthenticateUser(user, '/student/dashboard', token);
    } catch (err: any) {
      setError(err?.message || 'Student verification failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F7FA] text-[#0B2239] flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-lg space-y-6">
        <button
          onClick={() => onNavigate('/portals')}
          className="inline-flex items-center gap-2 text-xs font-semibold text-[#0B2239] hover:text-[#0D9488] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Portal Selection
        </button>

        <div className="bg-white border border-slate-200 rounded-2xl p-8 space-y-6 shadow-sm">
          <div className="pb-2 border-b border-slate-100">
            <EduOSLogo variant="gateway" subtitle="Student Academic & AI Learning Workspace" />
          </div>

          <div className="flex items-center gap-3.5 border-b border-slate-100 pb-4">
            <div className="w-11 h-11 rounded-xl bg-[#0B2239] text-[#2DD4BF] flex items-center justify-center shrink-0">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display text-xl font-extrabold text-[#0B2239] tracking-tight">
                Student Portal Sign In
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Institution-Controlled Campus &amp; Classroom Workspace
              </p>
            </div>
          </div>

          {error && (
            <div className="p-3.5 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs font-semibold">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Verified Institution
            </label>
            <select
              value={selectedInstId}
              onChange={(e) => {
                setSelectedInstId(e.target.value);
                setError(null);
              }}
              className="w-full px-3.5 py-2.5 bg-[#F4F7FA] border border-slate-200 rounded-xl text-sm font-medium outline-none focus:border-[#0D9488]"
            >
              {institutions.map((inst) => (
                <option key={inst.id} value={inst.id}>
                  {inst.name} ({inst.type})
                </option>
              ))}
            </select>
          </div>

          {mode === 'login' ? (
            <form onSubmit={handlePasswordLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Student ID / Roll No / Institutional Email
                </label>
                <input
                  type="text"
                  placeholder="Issued by your University Admin"
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#F4F7FA] border border-slate-200 rounded-xl text-sm outline-none focus:border-[#0D9488]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
                <input
                  type="password"
                  placeholder="Enter institution-issued password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#F4F7FA] border border-slate-200 rounded-xl text-sm outline-none focus:border-[#0D9488]"
                />
              </div>
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3 bg-[#0B2239] hover:bg-[#13406C] disabled:opacity-60 text-white rounded-xl text-sm font-semibold transition-colors"
              >
                {isSubmitting ? 'Verifying Credentials...' : 'Access Student Portal'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleQuickContinue} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Enrolled Student Name
                </label>
                <input
                  type="text"
                  placeholder="Full registered name"
                  value={quickName}
                  onChange={(e) => setQuickName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#F4F7FA] border border-slate-200 rounded-xl text-sm outline-none focus:border-[#0D9488]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Student Unique ID
                </label>
                <input
                  type="text"
                  placeholder="e.g. OR-1024"
                  value={uniqueId}
                  onChange={(e) => setUniqueId(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#F4F7FA] border border-slate-200 rounded-xl text-sm font-mono outline-none focus:border-[#0D9488]"
                />
              </div>
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3 bg-[#0D9488] hover:bg-[#0F766E] disabled:opacity-60 text-white rounded-xl text-sm font-semibold transition-colors"
              >
                {isSubmitting ? 'Verifying Student Record...' : 'Continue to Student Portal'}
              </button>
            </form>
          )}

          <div className="pt-4 border-t border-slate-100 space-y-3">
            <div className="flex items-center justify-between text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  setMode(mode === 'login' ? 'quick' : 'login');
                  setError(null);
                }}
                className="text-[#0D9488] hover:underline"
              >
                {mode === 'login'
                  ? 'Verify with Name + Student Unique ID'
                  : 'Sign in with Student ID & Password'}
              </button>
            </div>
            <div className="flex items-start gap-2 text-xs text-slate-500 bg-[#F4F7FA] p-3 rounded-xl border border-slate-200/70">
              <Lock className="w-3.5 h-3.5 text-[#0D9488] shrink-0 mt-0.5" />
              <span>
                Self-registration is disabled. Student accounts are provisioned solely by your University Administrator.
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ==================== 2. TEACHER PORTAL ENTRY (/teacher) ==================== */
export const TeacherGateway: React.FC<GatewayLoginProps> = ({
  institutions,
  onNavigate,
  onAuthenticateUser,
}) => {
  const [selectedInstId, setSelectedInstId] = useState(institutions[0]?.id || 'orasoft');
  const [teacherId, setTeacherId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedInst = institutions.find((i) => i.id === selectedInstId) || institutions[0];
  const isSuspended = selectedInst?.status === 'suspended';

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (isSuspended) {
      setError(`${selectedInst?.name} tenant is currently suspended by Platform Governance.`);
      return;
    }
    const idTrim = teacherId.trim();
    if (!idTrim || !password) {
      setError('Enter your institution-issued Teacher ID and Password.');
      return;
    }
    setIsSubmitting(true);
    try {
      const { user, token } = await submitPortalLogin({
        institutionId: selectedInst?.id || selectedInstId,
        role: 'teacher',
        identifier: idTrim,
        password,
      });
      onAuthenticateUser(user, '/teacher/dashboard', token);
    } catch (err: any) {
      setError(err?.message || 'Teacher authentication failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B2239] text-slate-100 flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <button
          onClick={() => onNavigate('/portals')}
          className="inline-flex items-center gap-2 text-xs font-semibold text-teal-300 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Portal Selection
        </button>

        <div className="bg-[#0F2C4A] border border-white/10 rounded-2xl p-8 space-y-6 shadow-xl">
          <div className="pb-2 border-b border-white/10">
            <EduOSLogo
              variant="gateway"
              darkSurface={true}
              subtitle="Classroom Snap & Faculty Instruction Hub"
            />
          </div>

          <div className="flex items-center gap-3.5 border-b border-white/10 pb-4">
            <div className="w-11 h-11 rounded-xl bg-[#0D9488]/20 text-[#2DD4BF] flex items-center justify-center shrink-0">
              <BookOpenCheck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display text-xl font-extrabold text-white tracking-tight">
                Teacher Portal Sign In
              </h1>
              <p className="text-xs text-slate-300 mt-0.5">
                Subject Attendance &amp; Academic Knowledge Workspace
              </p>
            </div>
          </div>

          {error && (
            <div className="p-3.5 bg-red-950/70 border border-red-800 text-red-200 rounded-xl text-xs font-semibold">
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-200 mb-1">
                Verified Institution
              </label>
              <select
                value={selectedInstId}
                onChange={(e) => {
                  setSelectedInstId(e.target.value);
                  setError(null);
                }}
                className="w-full px-3.5 py-2.5 bg-[#0B2239] border border-white/15 rounded-xl text-sm text-white outline-none focus:border-[#14B8A6]"
              >
                {institutions.map((inst) => (
                  <option key={inst.id} value={inst.id}>
                    {inst.name} ({inst.type})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-200 mb-1">
                Teacher ID / Faculty Email
              </label>
              <input
                type="text"
                required
                placeholder="Issued by University Admin"
                value={teacherId}
                onChange={(e) => setTeacherId(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#0B2239] border border-white/15 rounded-xl text-sm font-mono text-white outline-none focus:border-[#14B8A6]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-200 mb-1">Password</label>
              <input
                type="password"
                required
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#0B2239] border border-white/15 rounded-xl text-sm text-white outline-none focus:border-[#14B8A6]"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 bg-[#0D9488] hover:bg-[#14B8A6] disabled:opacity-60 text-white rounded-xl text-sm font-semibold transition-colors"
            >
              {isSubmitting ? 'Signing In...' : 'Access Teacher Portal'}
            </button>
          </form>

          <div className="pt-3 border-t border-white/10 flex items-start gap-2 text-xs text-slate-300">
            <Lock className="w-3.5 h-3.5 text-[#2DD4BF] shrink-0 mt-0.5" />
            <span>
              Faculty accounts cannot be self-created. Contact your University Administrator to provision credentials.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ==================== 3. STAFF PORTAL ENTRY (/staff) ==================== */
export const StaffGateway: React.FC<GatewayLoginProps> = ({
  institutions,
  onNavigate,
  onAuthenticateUser,
}) => {
  const [selectedInstId, setSelectedInstId] = useState(institutions[0]?.id || 'orasoft');
  const [staffId, setStaffId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedInst = institutions.find((i) => i.id === selectedInstId) || institutions[0];
  const isSuspended = selectedInst?.status === 'suspended';

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (isSuspended) {
      setError(`${selectedInst?.name} tenant is currently suspended by Platform Governance.`);
      return;
    }
    const idTrim = staffId.trim();
    if (!idTrim || !password) {
      setError('Enter your institution-issued Staff ID and Password.');
      return;
    }
    setIsSubmitting(true);
    try {
      const { user, token } = await submitPortalLogin({
        institutionId: selectedInst?.id || selectedInstId,
        role: 'staff',
        identifier: idTrim,
        password,
      });
      onAuthenticateUser(user, '/staff/dashboard', token);
    } catch (err: any) {
      setError(err?.message || 'Staff authentication failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F7FA] text-[#0B2239] flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <button
          onClick={() => onNavigate('/portals')}
          className="inline-flex items-center gap-2 text-xs font-semibold text-[#0B2239] hover:text-[#0D9488] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Portal Selection
        </button>

        <div className="bg-white border border-slate-200 rounded-2xl p-8 space-y-6 shadow-sm">
          <div className="pb-2 border-b border-slate-100">
            <EduOSLogo variant="gateway" subtitle="Campus Operations & Gate Scanner Desk" />
          </div>

          <div className="flex items-center gap-3.5 border-b border-slate-100 pb-4">
            <div className="w-11 h-11 rounded-xl bg-[#0B2239] text-[#2DD4BF] flex items-center justify-center shrink-0">
              <Briefcase className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display text-xl font-extrabold text-[#0B2239] tracking-tight">
                Staff Portal Sign In
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Campus Entry Gate &amp; Office Administration
              </p>
            </div>
          </div>

          {error && (
            <div className="p-3.5 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs font-semibold">
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Verified Institution
              </label>
              <select
                value={selectedInstId}
                onChange={(e) => {
                  setSelectedInstId(e.target.value);
                  setError(null);
                }}
                className="w-full px-3.5 py-2.5 bg-[#F4F7FA] border border-slate-200 rounded-xl text-sm font-medium outline-none focus:border-[#0D9488]"
              >
                {institutions.map((inst) => (
                  <option key={inst.id} value={inst.id}>
                    {inst.name} ({inst.type})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Staff ID / Institutional Email
              </label>
              <input
                type="text"
                required
                placeholder="Issued by University Admin"
                value={staffId}
                onChange={(e) => setStaffId(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#F4F7FA] border border-slate-200 rounded-xl text-sm font-mono outline-none focus:border-[#0D9488]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
              <input
                type="password"
                required
                placeholder="Enter staff password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#F4F7FA] border border-slate-200 rounded-xl text-sm outline-none focus:border-[#0D9488]"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 bg-[#0B2239] hover:bg-[#13406C] disabled:opacity-60 text-white rounded-xl text-sm font-semibold transition-colors"
            >
              {isSubmitting ? 'Signing In...' : 'Access Staff Portal'}
            </button>
          </form>

          <div className="pt-3 border-t border-slate-100 flex items-start gap-2 text-xs text-slate-500">
            <Lock className="w-3.5 h-3.5 text-[#0D9488] shrink-0 mt-0.5" />
            <span>
              Office staff credentials are issued exclusively by your University Administrator.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ==================== 4. UNIVERSITY ADMIN PORTAL ENTRY (/admin) ==================== */
interface AdminGatewayProps {
  institutions: Institution[];
  onNavigate: (path: string) => void;
  onAuthenticateAdmin: (adminUser: User, token?: string | null) => void;
}

export const AdminGateway: React.FC<AdminGatewayProps> = ({
  institutions,
  onNavigate,
  onAuthenticateAdmin,
}) => {
  const [selectedOrgId, setSelectedOrgId] = useState(institutions[0]?.id || 'orasoft');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedOrg = institutions.find((i) => i.id === selectedOrgId) || institutions[0];
  const isSuspended = selectedOrg?.status === 'suspended';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (isSuspended) {
      setError(`${selectedOrg?.name} tenant is currently suspended. Contact EduOS Support.`);
      return;
    }
    const uname = username.trim();
    if (!uname || !password) {
      setError('Enter Username and Password.');
      return;
    }
    setIsSubmitting(true);
    try {
      const { user, token } = await submitPortalLogin({
        institutionId: selectedOrg?.id || selectedOrgId,
        role: 'admin',
        identifier: uname,
        password,
      });
      onAuthenticateAdmin(user, token);
    } catch (err: any) {
      setError(err?.message || `Invalid credentials for ${selectedOrg?.name || 'Organization'}.`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B2239] text-slate-100 flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <button
          onClick={() => onNavigate('/portals')}
          className="inline-flex items-center gap-2 text-xs font-semibold text-teal-300 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Portal Selection
        </button>

        <div className="bg-[#0F2C4A] border border-white/10 rounded-2xl p-8 space-y-6 shadow-xl">
          <div className="pb-2 border-b border-white/10">
            <EduOSLogo
              variant="gateway"
              darkSurface={true}
              subtitle="Authorized University Control Center"
            />
          </div>

          <div className="flex items-center gap-3.5 border-b border-white/10 pb-4">
            <div className="w-11 h-11 rounded-xl bg-[#0D9488]/20 text-[#2DD4BF] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display text-xl font-extrabold text-white tracking-tight">
                University Admin Portal
              </h1>
              <p className="text-xs text-slate-300 mt-0.5">
                Multi-Campus Governance &amp; Institutional Operations
              </p>
            </div>
          </div>

          {error && (
            <div className="p-3.5 bg-red-950/70 border border-red-800 text-red-200 rounded-xl text-xs font-semibold">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-200 mb-1">
                Verified Organization
              </label>
              <select
                value={selectedOrgId}
                onChange={(e) => {
                  setSelectedOrgId(e.target.value);
                  setError(null);
                }}
                className="w-full px-3.5 py-2.5 bg-[#0B2239] border border-white/15 rounded-xl text-sm text-white outline-none focus:border-[#14B8A6]"
              >
                {institutions.map((inst) => (
                  <option key={inst.id} value={inst.id}>
                    {inst.name} ({inst.type})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-200 mb-1">
                University Admin Username or Email
              </label>
              <input
                type="text"
                required
                placeholder="admin"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#0B2239] border border-white/15 rounded-xl text-sm text-white outline-none focus:border-[#14B8A6]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-200 mb-1">Password</label>
              <input
                type="password"
                required
                placeholder="Enter administrator password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#0B2239] border border-white/15 rounded-xl text-sm text-white outline-none focus:border-[#14B8A6]"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 bg-[#0D9488] hover:bg-[#14B8A6] disabled:opacity-60 text-white rounded-xl text-sm font-bold transition-colors"
            >
              {isSubmitting ? 'Authenticating...' : 'Access Control Center'}
            </button>
          </form>

          <div className="pt-4 border-t border-white/10 space-y-2.5 text-center">
            <p className="text-xs text-slate-300">
              University not provisioned yet? Institutions require accreditation verification before tenant activation.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4 text-xs font-semibold">
              <button
                type="button"
                onClick={() => onNavigate('/request-access')}
                className="text-teal-300 hover:underline"
              >
                Request Institution Access
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/book-demo')}
                className="text-slate-200 hover:underline"
              >
                Book Demo
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ==================== 5. PARENT MONITORING PORTAL ENTRY (/parent) ==================== */
interface ParentGatewayProps {
  institutions: Institution[];
  currentUser?: User | null;
  onNavigate: (path: string) => void;
  onAuthenticateParent: (parentSession: User, token?: string | null) => void;
}

export const ParentGateway: React.FC<ParentGatewayProps> = ({
  institutions,
  currentUser,
  onNavigate,
  onAuthenticateParent,
}) => {
  const [selectedInstId, setSelectedInstId] = useState(
    currentUser?.role === 'parent' && currentUser.institutionId
      ? currentUser.institutionId
      : institutions[0]?.id || 'orasoft'
  );
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedInst = institutions.find((i) => i.id === selectedInstId) || institutions[0];
  const isSuspended = selectedInst?.status === 'suspended';

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (isSuspended) {
      setError(`${selectedInst?.name} tenant is currently suspended.`);
      return;
    }
    const q = identifier.trim();
    if (!q || !password) {
      setError('Enter your Parent ID or Registered Phone Number and Password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const { user, token } = await submitPortalLogin({
        institutionId: selectedInst?.id || selectedInstId,
        role: 'parent',
        identifier: q,
        password,
      });
      onAuthenticateParent(user, token);
    } catch (err: any) {
      setError(
        err?.message ||
          `Invalid Parent ID / Registered Phone or Password for ${selectedInst?.name || 'selected institution'}.`
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F7FA] text-[#0B2239] flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <button
          onClick={() => onNavigate('/portals')}
          className="inline-flex items-center gap-2 text-xs font-semibold text-[#0B2239] hover:text-[#0D9488] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Portal Selection
        </button>

        {currentUser?.role === 'parent' && (
          <div className="bg-teal-50 border border-teal-200 rounded-2xl p-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#0B2239] truncate">
                Active Parent Session: {currentUser.name}
              </p>
              <p className="text-[11px] text-[#0D9488] truncate">
                Continue directly to your Parent Dashboard.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/parent/dashboard')}
              className="px-3.5 py-2 bg-[#0D9488] hover:bg-[#0F766E] text-white rounded-xl text-xs font-semibold whitespace-nowrap shrink-0"
            >
              Open Dashboard
            </button>
          </div>
        )}

        <div className="bg-white border border-slate-200 rounded-2xl p-8 space-y-6 shadow-sm">
          <div className="pb-2 border-b border-slate-100">
            <EduOSLogo variant="gateway" subtitle="Parent & Guardian Transparency Portal" />
          </div>

          <div className="flex items-center gap-3.5 border-b border-slate-100 pb-4">
            <div className="w-11 h-11 rounded-xl bg-[#0B2239] text-[#2DD4BF] flex items-center justify-center shrink-0">
              <Eye className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display text-xl font-extrabold text-[#0B2239] tracking-tight">
                Parent Portal Sign In
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Read-Only Child Attendance &amp; Academic Progress Monitor
              </p>
            </div>
          </div>

          {error && (
            <div className="p-3.5 bg-red-50 border border-red-200 text-red-700 rounded-xl text-xs font-semibold">
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Verified Institution
              </label>
              <select
                value={selectedInstId}
                onChange={(e) => {
                  setSelectedInstId(e.target.value);
                  setError(null);
                }}
                className="w-full px-3.5 py-2.5 bg-[#F4F7FA] border border-slate-200 rounded-xl text-sm font-medium outline-none focus:border-[#0D9488]"
              >
                {institutions.map((inst) => (
                  <option key={inst.id} value={inst.id}>
                    {inst.name} ({inst.type})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Parent ID or Registered Phone Number
              </label>
              <input
                type="text"
                required
                placeholder="e.g. PAR-ORA-101 or +923001112201"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#F4F7FA] border border-slate-200 rounded-xl text-sm font-mono outline-none focus:border-[#0D9488]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Password
              </label>
              <input
                type="password"
                required
                placeholder="Issued by University Admin"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#F4F7FA] border border-slate-200 rounded-xl text-sm outline-none focus:border-[#0D9488]"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 bg-[#0B2239] hover:bg-[#13406C] disabled:opacity-60 text-white rounded-xl text-sm font-semibold transition-colors"
            >
              {isSubmitting ? 'Verifying Parent Session...' : 'Login'}
            </button>
          </form>

          <div className="pt-3 border-t border-slate-100 flex items-start gap-2 text-xs text-slate-500">
            <Lock className="w-3.5 h-3.5 text-[#0D9488] shrink-0 mt-0.5" />
            <span>
              Strictly read-only access provisioned by your University Administrator. Only parents linked to an active student record may access this portal. Self-registration is disabled.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};


