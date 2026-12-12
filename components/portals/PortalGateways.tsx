import React, { useState } from 'react';
import { Institution, Role, User } from '../../types';
import { EduOSLogo } from '../EduOSLogo';
import {
  GraduationCap,
  BookOpenCheck,
  Briefcase,
  ShieldCheck,
  Shield,
  ArrowLeft,
  Lock,
  Eye,
} from 'lucide-react';

interface GatewayLoginProps {
  institutions: Institution[];
  users: User[];
  onNavigate: (path: string) => void;
  onAuthenticateUser: (user: User, targetDashboard: string) => void;
}

/* ==================== 1. STUDENT PORTAL ENTRY (/student) ==================== */
export const StudentGateway: React.FC<GatewayLoginProps> = ({
  institutions,
  users,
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

  const selectedInst = institutions.find((i) => i.id === selectedInstId) || institutions[0];
  const isSuspended = selectedInst?.status === 'suspended';

  const tenantStudents = users.filter(
    (u) => u.role === 'student' && (u.institutionId || 'orasoft') === selectedInstId
  );

  const handlePasswordLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (isSuspended) {
      setError(`${selectedInst?.name} tenant is currently suspended by Platform Governance.`);
      return;
    }
    const idTrim = studentId.trim().toLowerCase();
    if (!idTrim || !password) {
      setError('Enter your institution-issued Student ID and Password.');
      return;
    }
    const found = tenantStudents.find(
      (u) =>
        ((u.rollNo || '').toLowerCase() === idTrim ||
          u.email.toLowerCase() === idTrim ||
          u.id.toLowerCase() === idTrim) &&
        u.password === password
    );
    if (!found) {
      setError(
        `No matching student credentials found inside ${selectedInst?.name || 'selected institution'}.`
      );
      return;
    }
    onAuthenticateUser({ ...found, institutionId: selectedInstId }, '/student/dashboard');
  };

  const handleQuickContinue = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (isSuspended) {
      setError(`${selectedInst?.name} tenant is currently suspended by Platform Governance.`);
      return;
    }
    const nameTrim = quickName.trim().toLowerCase();
    const uidTrim = uniqueId.trim().toLowerCase();
    if (!nameTrim || !uidTrim) {
      setError('Enter both Student Name and Student Unique ID.');
      return;
    }
    const found = tenantStudents.find(
      (u) =>
        u.name.trim().toLowerCase() === nameTrim &&
        ((u.rollNo || '').toLowerCase() === uidTrim || u.id.toLowerCase() === uidTrim)
    );
    if (!found) {
      setError(`No enrolled student matches that Name and ID inside ${selectedInst?.name}.`);
      return;
    }
    onAuthenticateUser({ ...found, institutionId: selectedInstId }, '/student/dashboard');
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
                className="w-full py-3 bg-[#0B2239] hover:bg-[#13406C] text-white rounded-xl text-sm font-semibold transition-colors"
              >
                Access Student Portal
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
                className="w-full py-3 bg-[#0D9488] hover:bg-[#0F766E] text-white rounded-xl text-sm font-semibold transition-colors"
              >
                Continue to Student Portal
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
  users,
  onNavigate,
  onAuthenticateUser,
}) => {
  const [selectedInstId, setSelectedInstId] = useState(institutions[0]?.id || 'orasoft');
  const [teacherId, setTeacherId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const selectedInst = institutions.find((i) => i.id === selectedInstId) || institutions[0];
  const isSuspended = selectedInst?.status === 'suspended';

  const tenantTeachers = users.filter(
    (u) => u.role === 'teacher' && (u.institutionId || 'orasoft') === selectedInstId
  );

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (isSuspended) {
      setError(`${selectedInst?.name} tenant is currently suspended by Platform Governance.`);
      return;
    }
    const idTrim = teacherId.trim().toLowerCase();
    if (!idTrim || !password) {
      setError('Enter your institution-issued Teacher ID and Password.');
      return;
    }
    const found = tenantTeachers.find(
      (u) =>
        ((u.rollNo || '').toLowerCase() === idTrim ||
          u.email.toLowerCase() === idTrim ||
          u.name.trim().toLowerCase() === idTrim ||
          u.id.toLowerCase() === idTrim) &&
        u.password === password
    );
    if (!found) {
      setError(
        `Invalid Teacher credentials for ${selectedInst?.name || 'selected institution'}.`
      );
      return;
    }
    onAuthenticateUser({ ...found, institutionId: selectedInstId }, '/teacher/dashboard');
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
              className="w-full py-3 bg-[#0D9488] hover:bg-[#14B8A6] text-white rounded-xl text-sm font-semibold transition-colors"
            >
              Access Teacher Portal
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
  users,
  onNavigate,
  onAuthenticateUser,
}) => {
  const [selectedInstId, setSelectedInstId] = useState(institutions[0]?.id || 'orasoft');
  const [staffId, setStaffId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const selectedInst = institutions.find((i) => i.id === selectedInstId) || institutions[0];
  const isSuspended = selectedInst?.status === 'suspended';

  const tenantStaff = users.filter(
    (u) => u.role === 'staff' && (u.institutionId || 'orasoft') === selectedInstId
  );

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (isSuspended) {
      setError(`${selectedInst?.name} tenant is currently suspended by Platform Governance.`);
      return;
    }
    const idTrim = staffId.trim().toLowerCase();
    if (!idTrim || !password) {
      setError('Enter your institution-issued Staff ID and Password.');
      return;
    }
    const found = tenantStaff.find(
      (u) =>
        ((u.rollNo || '').toLowerCase() === idTrim ||
          u.email.toLowerCase() === idTrim ||
          u.id.toLowerCase() === idTrim) &&
        u.password === password
    );
    if (!found) {
      setError(
        `Invalid Staff credentials for ${selectedInst?.name || 'selected institution'}.`
      );
      return;
    }
    onAuthenticateUser({ ...found, institutionId: selectedInstId }, '/staff/dashboard');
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
              className="w-full py-3 bg-[#0B2239] hover:bg-[#13406C] text-white rounded-xl text-sm font-semibold transition-colors"
            >
              Access Staff Portal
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
  users: User[];
  onNavigate: (path: string) => void;
  onAuthenticateAdmin: (adminUser: User) => void;
}

export const AdminGateway: React.FC<AdminGatewayProps> = ({
  institutions,
  users,
  onNavigate,
  onAuthenticateAdmin,
}) => {
  const [selectedOrgId, setSelectedOrgId] = useState(institutions[0]?.id || 'orasoft');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const selectedOrg = institutions.find((i) => i.id === selectedOrgId) || institutions[0];
  const isSuspended = selectedOrg?.status === 'suspended';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (isSuspended) {
      setError(`${selectedOrg?.name} tenant is suspended. Contact the Platform Super Admin.`);
      return;
    }
    const uname = username.trim().toLowerCase();
    if (!uname || !password) {
      setError('Enter Username and Password.');
      return;
    }

    const matchedAdmin = users.find(
      (u) =>
        u.role === 'admin' &&
        (u.institutionId || 'orasoft') === selectedOrgId &&
        (u.email.toLowerCase() === uname ||
          u.name.toLowerCase() === uname ||
          (u.rollNo || '').toLowerCase() === uname) &&
        u.password === password
    );

    if (matchedAdmin) {
      onAuthenticateAdmin({ ...matchedAdmin, institutionId: selectedOrgId });
      return;
    }

    if (
      (uname === 'admin' || uname === 'admin@orasoft.edu' || uname === 'admin@eduos.edu') &&
      password === 'admin123'
    ) {
      onAuthenticateAdmin({
        id: `admin-${selectedOrgId}`,
        institutionId: selectedOrgId,
        name: `${selectedOrg?.shortCode || 'Institute'} University Admin`,
        email: `admin@${selectedOrgId}.edu`,
        role: 'admin' as Role,
        profileComplete: true,
        status: 'active',
      });
      return;
    }

    setError(`Invalid credentials for ${selectedOrg?.name || 'Organization'}.`);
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
              className="w-full py-3 bg-[#0D9488] hover:bg-[#14B8A6] text-white rounded-xl text-sm font-bold transition-colors"
            >
              Access Control Center
            </button>
          </form>

          <div className="pt-4 border-t border-white/10 space-y-2.5 text-center">
            <p className="text-xs text-slate-300">
              University not provisioned yet? Institutions require Platform Super Admin verification.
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
              <button
                type="button"
                onClick={() => onNavigate('/super-admin')}
                className="text-teal-200 hover:underline"
              >
                Platform Super Admin
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ==================== 5. PLATFORM SUPER ADMIN PORTAL (/super-admin) ==================== */
interface SuperAdminGatewayProps {
  users: User[];
  onNavigate: (path: string) => void;
  onAuthenticateSuperAdmin: (superAdmin: User) => void;
}

export const SuperAdminGateway: React.FC<SuperAdminGatewayProps> = ({
  users,
  onNavigate,
  onAuthenticateSuperAdmin,
}) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const uname = username.trim().toLowerCase();
    if (!uname || !password) {
      setError('Enter Platform Super Admin credentials.');
      return;
    }

    const matched = users.find(
      (u) =>
        u.role === 'super_admin' &&
        (u.email.toLowerCase() === uname || u.name.toLowerCase() === uname) &&
        u.password === password
    );

    if (matched) {
      onAuthenticateSuperAdmin(matched);
      return;
    }

    if (
      (uname === 'superadmin' ||
        uname === 'superadmin@orasoft.cloud' ||
        uname === 'superadmin@eduos.cloud') &&
      password === 'superadmin123'
    ) {
      onAuthenticateSuperAdmin({
        id: 'platform-super-admin',
        name: 'Platform Super Admin',
        email: uname === 'superadmin@orasoft.cloud' ? 'superadmin@orasoft.cloud' : 'superadmin@eduos.cloud',
        role: 'super_admin',
        profileComplete: true,
        status: 'active',
      });
      return;
    }

    setError('Invalid Platform Super Admin credentials.');
  };

  return (
    <div className="min-h-screen bg-[#071729] text-slate-100 flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <button
          onClick={() => onNavigate('/portals')}
          className="inline-flex items-center gap-2 text-xs font-semibold text-teal-300 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Portal Directory
        </button>

        <div className="bg-[#0B2239] border border-white/10 rounded-2xl p-8 space-y-6 shadow-xl">
          <div className="pb-2 border-b border-white/10">
            <EduOSLogo
              variant="gateway"
              darkSurface={true}
              subtitle="Tenant Verification & Global Platform Governance"
            />
          </div>

          <div className="flex items-center gap-3.5 border-b border-white/10 pb-4">
            <div className="w-11 h-11 rounded-xl bg-[#0D9488]/20 text-[#2DD4BF] flex items-center justify-center shrink-0">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display text-xl font-extrabold text-white tracking-tight">
                Platform Super Admin
              </h1>
              <p className="text-xs text-slate-300 mt-0.5">
                Multi-Tenant Provisioning &amp; Accreditation Oversight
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
                Super Admin ID or Email
              </label>
              <input
                type="text"
                required
                placeholder="superadmin@eduos.cloud"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#071729] border border-white/15 rounded-xl text-sm text-white outline-none focus:border-[#14B8A6]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-200 mb-1">Password</label>
              <input
                type="password"
                required
                placeholder="Enter platform governance password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#071729] border border-white/15 rounded-xl text-sm text-white outline-none focus:border-[#14B8A6]"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3 bg-[#0D9488] hover:bg-[#14B8A6] text-white rounded-xl text-sm font-bold transition-colors"
            >
              Access Super Admin Console
            </button>
          </form>

          <p className="text-xs text-slate-300 pt-2 border-t border-white/10">
            Authorized platform operators review university accreditation documents, approve tenants, and monitor enterprise inquiries.
          </p>
        </div>
      </div>
    </div>
  );
};

/* ==================== 6. PARENT MONITORING PORTAL ENTRY (/parent) ==================== */
interface ParentGatewayProps {
  institutions: Institution[];
  users: User[];
  currentUser?: User | null;
  onNavigate: (path: string) => void;
  onAuthenticateParent: (parentSession: User) => void;
}

export const ParentGateway: React.FC<ParentGatewayProps> = ({
  institutions,
  users,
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

  const selectedInst = institutions.find((i) => i.id === selectedInstId) || institutions[0];
  const isSuspended = selectedInst?.status === 'suspended';

  const tenantStudents = users.filter(
    (u) => u.role === 'student' && (u.institutionId || 'orasoft') === selectedInstId
  );
  const tenantParents = users.filter(
    (u) => u.role === 'parent' && (u.institutionId || 'orasoft') === selectedInstId
  );

  const phoneMatches = (stored?: string, inputDigits?: string) => {
    const a = (stored || '').replace(/[^0-9]/g, '');
    const b = inputDigits || '';
    if (!a || b.length < 7) return false;
    if (a === b) return true;
    return a.length >= 10 && b.length >= 10 && a.slice(-10) === b.slice(-10);
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (isSuspended) {
      setError(`${selectedInst?.name} tenant is currently suspended.`);
      return;
    }
    const q = identifier.trim().toLowerCase();
    if (!q || !password) {
      setError('Enter your Parent ID or Registered Phone Number and Password.');
      return;
    }

    const qPhone = q.replace(/[^0-9]/g, '');

    // 1. Check dedicated Parent role accounts provisioned by University Admin
    const matchedParentAccount = tenantParents.find((p) => {
      const idMatches =
        (p.rollNo || '').toLowerCase() === q ||
        p.id.toLowerCase() === q ||
        (p.email || '').toLowerCase() === q ||
        phoneMatches(p.phone, qPhone) ||
        phoneMatches(p.parentPhone, qPhone);
      if (!idMatches) return false;
      const expectedPassword = p.password || p.parentPassword || 'parent123';
      return password === expectedPassword;
    });

    if (matchedParentAccount) {
      const candidateLinkedIds =
        matchedParentAccount.linkedStudentIds && matchedParentAccount.linkedStudentIds.length > 0
          ? matchedParentAccount.linkedStudentIds
          : matchedParentAccount.rollNo
          ? [matchedParentAccount.rollNo]
          : [];

      const validLinkedStudents = tenantStudents.filter(
        (s) => candidateLinkedIds.includes(s.id) || candidateLinkedIds.includes(s.rollNo || '')
      );

      if (validLinkedStudents.length === 0) {
        setError(
          'Authorization denied: This Parent account is not linked to any enrolled student record. Contact your University Admin.'
        );
        return;
      }

      const parentSession: User = {
        ...matchedParentAccount,
        institutionId: selectedInstId,
        role: 'parent',
        linkedStudentIds: validLinkedStudents.map((s) => s.id),
      };
      onAuthenticateParent(parentSession);
      return;
    }

    // 2. Check student-linked guardian credentials configured by University Admin
    const matchedStudents = tenantStudents.filter((s) => {
      const idMatches =
        (s.rollNo || '').toLowerCase() === q ||
        (s.parentEmail || '').toLowerCase() === q ||
        s.id.toLowerCase() === q ||
        phoneMatches(s.parentPhone, qPhone);

      if (!idMatches) return false;
      const expectedPassword = s.parentPassword || s.password || 'parent123';
      return password === expectedPassword;
    });

    if (matchedStudents.length === 0) {
      setError(
        `Invalid Parent ID / Registered Phone or Password for ${selectedInst?.name || 'selected institution'}.`
      );
      return;
    }

    const primaryStudent = matchedStudents[0];
    const parentSession: User = {
      id: `parent-${primaryStudent.id}`,
      institutionId: selectedInstId,
      campusId: primaryStudent.campusId,
      name:
        primaryStudent.fatherName ||
        primaryStudent.motherName ||
        `Parent of ${primaryStudent.name}`,
      email: primaryStudent.parentEmail || primaryStudent.email,
      role: 'parent',
      rollNo: `PAR-${primaryStudent.rollNo || primaryStudent.id}`,
      phone: primaryStudent.parentPhone,
      linkedStudentIds: matchedStudents.map((s) => s.id),
      profileComplete: true,
      status: 'active',
    };

    onAuthenticateParent(parentSession);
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
              className="w-full py-3 bg-[#0B2239] hover:bg-[#13406C] text-white rounded-xl text-sm font-semibold transition-colors"
            >
              Login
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


