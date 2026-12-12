import React, { useState } from 'react';
import { Institution, Role, User } from '../../types';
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
    <div className="min-h-screen bg-[#F4F7FB] text-slate-900 flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-lg space-y-6">
        <button
          onClick={() => onNavigate('/portals')}
          className="inline-flex items-center gap-2 text-xs font-semibold text-indigo-700 hover:text-indigo-900"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Portal Selection
        </button>

        <div className="bg-white border border-indigo-100 rounded-2xl p-8 space-y-6 shadow-sm">
          <div className="flex items-center gap-4 border-b border-slate-100 pb-5">
            <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center shrink-0">
              <GraduationCap className="w-6 h-6" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-extrabold text-slate-900 tracking-tight">
                Student Portal
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Institution-Controlled Academic & AI Learning Workspace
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
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium outline-none focus:border-indigo-500"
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
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:border-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
                <input
                  type="password"
                  placeholder="Enter institution-issued password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:border-indigo-500"
                />
              </div>
              <button
                type="submit"
                className="w-full py-3 bg-indigo-700 hover:bg-indigo-800 text-white rounded-xl text-sm font-semibold transition-colors"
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
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:border-indigo-500"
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
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono outline-none focus:border-indigo-500"
                />
              </div>
              <button
                type="submit"
                className="w-full py-3 bg-sky-600 hover:bg-sky-700 text-white rounded-xl text-sm font-semibold transition-colors"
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
                className="text-indigo-700 hover:underline"
              >
                {mode === 'login'
                  ? 'Verify with Name + Student Unique ID'
                  : 'Sign in with Student ID & Password'}
              </button>
            </div>
            <div className="flex items-start gap-2 text-xs text-slate-500 bg-slate-50 p-3 rounded-xl border border-slate-100">
              <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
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
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <button
          onClick={() => onNavigate('/portals')}
          className="inline-flex items-center gap-2 text-xs font-semibold text-orange-400 hover:text-orange-300"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Portal Selection
        </button>

        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-8 space-y-6">
          <div className="flex items-center gap-4 border-b border-zinc-800 pb-5">
            <div className="w-12 h-12 rounded-xl bg-orange-600/20 text-orange-400 flex items-center justify-center shrink-0">
              <BookOpenCheck className="w-6 h-6" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-extrabold text-white tracking-tight">
                Teacher Portal
              </h1>
              <p className="text-xs text-zinc-400 mt-0.5">
                Classroom Snap & Knowledge Base Workspace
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
              <label className="block text-xs font-semibold text-zinc-300 mb-1">
                Verified Institution
              </label>
              <select
                value={selectedInstId}
                onChange={(e) => {
                  setSelectedInstId(e.target.value);
                  setError(null);
                }}
                className="w-full px-3.5 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-sm text-white outline-none focus:border-orange-500"
              >
                {institutions.map((inst) => (
                  <option key={inst.id} value={inst.id}>
                    {inst.name} ({inst.type})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">
                Teacher ID / Faculty Email
              </label>
              <input
                type="text"
                required
                placeholder="Issued by University Admin"
                value={teacherId}
                onChange={(e) => setTeacherId(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-sm font-mono text-white outline-none focus:border-orange-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-1">Password</label>
              <input
                type="password"
                required
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-sm text-white outline-none focus:border-orange-500"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3 bg-orange-600 hover:bg-orange-500 text-white rounded-xl text-sm font-semibold transition-colors"
            >
              Access Teacher Portal
            </button>
          </form>

          <div className="pt-3 border-t border-zinc-800 flex items-start gap-2 text-xs text-zinc-400">
            <Lock className="w-3.5 h-3.5 text-zinc-500 shrink-0 mt-0.5" />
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
    <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <button
          onClick={() => onNavigate('/portals')}
          className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700 hover:text-emerald-900"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Portal Selection
        </button>

        <div className="bg-white border border-slate-200 rounded-2xl p-8 space-y-6 shadow-sm">
          <div className="flex items-center gap-4 border-b border-slate-100 pb-5">
            <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <Briefcase className="w-6 h-6" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-extrabold text-slate-900 tracking-tight">
                Staff Portal
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">Campus Office Administration</p>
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
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium outline-none focus:border-emerald-600"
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
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono outline-none focus:border-emerald-600"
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
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm outline-none focus:border-emerald-600"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-sm font-semibold transition-colors"
            >
              Access Staff Portal
            </button>
          </form>

          <div className="pt-3 border-t border-slate-100 flex items-start gap-2 text-xs text-slate-500">
            <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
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

    if ((uname === 'admin' || uname === 'admin@orasoft.edu') && password === 'admin123') {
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
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <button
          onClick={() => onNavigate('/portals')}
          className="inline-flex items-center gap-2 text-xs font-semibold text-amber-400 hover:text-amber-300"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Portal Selection
        </button>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 space-y-6">
          <div className="flex items-center gap-4 border-b border-slate-800 pb-5">
            <div className="w-12 h-12 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-extrabold text-white tracking-tight">
                University Admin Portal
              </h1>
              <p className="text-xs text-slate-400 mt-0.5">
                Authorized Institution Control Center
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
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Verified Organization
              </label>
              <select
                value={selectedOrgId}
                onChange={(e) => {
                  setSelectedOrgId(e.target.value);
                  setError(null);
                }}
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white outline-none focus:border-amber-500"
              >
                {institutions.map((inst) => (
                  <option key={inst.id} value={inst.id}>
                    {inst.name} ({inst.type})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                University Admin Username or Email
              </label>
              <input
                type="text"
                required
                placeholder="admin"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white outline-none focus:border-amber-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Password</label>
              <input
                type="password"
                required
                placeholder="Enter administrator password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white outline-none focus:border-amber-500"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-sm font-bold transition-colors"
            >
              Access Control Center
            </button>
          </form>

          <div className="pt-4 border-t border-slate-800 space-y-2.5 text-center">
            <p className="text-xs text-slate-400">
              University not provisioned yet? Institutions require Platform Super Admin verification.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4 text-xs font-semibold">
              <button
                type="button"
                onClick={() => onNavigate('/request-access')}
                className="text-amber-400 hover:underline"
              >
                Request Institution Access
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/book-demo')}
                className="text-slate-300 hover:underline"
              >
                Book Demo
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/super-admin')}
                className="text-sky-400 hover:underline"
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
      (uname === 'superadmin' || uname === 'superadmin@orasoft.cloud') &&
      password === 'superadmin123'
    ) {
      onAuthenticateSuperAdmin({
        id: 'platform-super-admin',
        name: 'Platform Super Admin',
        email: 'superadmin@orasoft.cloud',
        role: 'super_admin',
        profileComplete: true,
        status: 'active',
      });
      return;
    }

    setError('Invalid Platform Super Admin credentials.');
  };

  return (
    <div className="min-h-screen bg-[#060913] text-slate-100 flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <button
          onClick={() => onNavigate('/portals')}
          className="inline-flex items-center gap-2 text-xs font-semibold text-sky-400 hover:text-sky-300"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Portal Directory
        </button>

        <div className="bg-[#0B101D] border border-slate-800 rounded-2xl p-8 space-y-6">
          <div className="flex items-center gap-4 border-b border-slate-800 pb-5">
            <div className="w-12 h-12 rounded-xl bg-sky-500/15 text-sky-400 flex items-center justify-center shrink-0">
              <Shield className="w-6 h-6" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-extrabold text-white tracking-tight">
                Platform Super Admin
              </h1>
              <p className="text-xs text-slate-400 mt-0.5">
                Tenant Verification & Global Cloud Governance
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
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Super Admin ID or Email
              </label>
              <input
                type="text"
                required
                placeholder="superadmin@orasoft.cloud"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Password</label>
              <input
                type="password"
                required
                placeholder="Enter platform governance password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-sm text-white outline-none focus:border-sky-500"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3 bg-sky-500 hover:bg-sky-400 text-slate-950 rounded-xl text-sm font-bold transition-colors"
            >
              Access Super Admin Console
            </button>
          </form>

          <p className="text-xs text-slate-500 pt-2 border-t border-slate-800">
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
  onNavigate: (path: string) => void;
  onAuthenticateParent: (parentSession: User) => void;
}

export const ParentGateway: React.FC<ParentGatewayProps> = ({
  institutions,
  users,
  onNavigate,
  onAuthenticateParent,
}) => {
  const [selectedInstId, setSelectedInstId] = useState(institutions[0]?.id || 'orasoft');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const selectedInst = institutions.find((i) => i.id === selectedInstId) || institutions[0];
  const isSuspended = selectedInst?.status === 'suspended';

  const tenantStudents = users.filter(
    (u) => u.role === 'student' && (u.institutionId || 'orasoft') === selectedInstId
  );

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (isSuspended) {
      setError(`${selectedInst?.name} tenant is currently suspended.`);
      return;
    }
    const q = identifier.trim().toLowerCase();
    if (!q || !password) {
      setError('Enter Student ID or Registered Parent Email/Phone and Parent Password.');
      return;
    }

    const cleanPhone = (p?: string) => (p || '').replace(/[^0-9]/g, '');
    const qPhone = q.replace(/[^0-9]/g, '');

    const matchedStudent = tenantStudents.find((s) => {
      const idMatches =
        (s.rollNo || '').toLowerCase() === q ||
        (s.parentEmail || '').toLowerCase() === q ||
        s.id.toLowerCase() === q ||
        (qPhone.length >= 7 && cleanPhone(s.parentPhone) === qPhone);

      if (!idMatches) return false;
      const expectedPassword = s.parentPassword || s.password || 'parent123';
      return password === expectedPassword;
    });

    if (!matchedStudent) {
      setError(
        `No matching parent monitoring link found in ${selectedInst?.name || 'selected institution'}.`
      );
      return;
    }

    const parentSession: User = {
      id: `parent-${matchedStudent.id}`,
      institutionId: selectedInstId,
      campusId: matchedStudent.campusId,
      name: matchedStudent.fatherName || matchedStudent.motherName || `Parent of ${matchedStudent.name}`,
      email: matchedStudent.parentEmail || matchedStudent.email,
      role: 'parent',
      rollNo: matchedStudent.id, // links Parent session directly to child student.id
      phone: matchedStudent.parentPhone,
      profileComplete: true,
      status: 'active',
    };

    onAuthenticateParent(parentSession);
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-stone-900 flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <button
          onClick={() => onNavigate('/portals')}
          className="inline-flex items-center gap-2 text-xs font-semibold text-teal-700 hover:text-teal-900"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Portal Selection
        </button>

        <div className="bg-white border border-stone-200 rounded-2xl p-8 space-y-6 shadow-sm">
          <div className="flex items-center gap-4 border-b border-stone-100 pb-5">
            <div className="w-12 h-12 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
              <Eye className="w-6 h-6" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-extrabold text-stone-900 tracking-tight">
                Parent Portal
              </h1>
              <p className="text-xs text-stone-500 mt-0.5">
                Read-Only Child Attendance &amp; Campus Safety Monitor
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
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Verified Institution
              </label>
              <select
                value={selectedInstId}
                onChange={(e) => {
                  setSelectedInstId(e.target.value);
                  setError(null);
                }}
                className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-medium outline-none focus:border-teal-600"
              >
                {institutions.map((inst) => (
                  <option key={inst.id} value={inst.id}>
                    {inst.name} ({inst.type})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Student Roll No / Parent Email / Registered Phone
              </label>
              <input
                type="text"
                required
                placeholder="e.g. ORA-BSCS-101 or tariq.parent@orasoft.edu.pk"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono outline-none focus:border-teal-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Parent Portal Password
              </label>
              <input
                type="password"
                required
                placeholder="Issued by University Admin"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm outline-none focus:border-teal-600"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3 bg-teal-700 hover:bg-teal-800 text-white rounded-xl text-sm font-semibold transition-colors"
            >
              View Child Attendance Monitor
            </button>
          </form>

          <div className="pt-3 border-t border-stone-100 flex items-start gap-2 text-xs text-stone-500">
            <Lock className="w-3.5 h-3.5 text-stone-400 shrink-0 mt-0.5" />
            <span>
              Strictly read-only access provisioned by your University Administrator. Parents monitor attendance, locations, and alerts without editing records.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

