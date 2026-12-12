import React from 'react';
import { ArrowRight } from 'lucide-react';

export type PortalRoute = '/student' | '/teacher' | '/staff' | '/parent' | '/admin';

interface PortalDefinition {
  id: 'student' | 'teacher' | 'staff' | 'parent' | 'admin';
  route: PortalRoute;
  title: string;
  description: string;
  accentBorder: string;
  buttonStyle: string;
  illustration: React.ReactNode;
}

const PORTALS: PortalDefinition[] = [
  {
    id: 'student',
    route: '/student',
    title: 'Student Portal',
    description:
      'Academic attendance records, timetables, assignments, results, AI Study Assistant, and Exam Preparation agent.',
    accentBorder: 'hover:border-[#0D9488]',
    buttonStyle: 'bg-[#0B2239] hover:bg-[#13406C] text-white',
    illustration: (
      <svg viewBox="0 0 180 88" className="w-full h-24 rounded-lg bg-[#F4F7FA] border border-slate-200" aria-hidden="true">
        <rect x="12" y="14" width="44" height="60" rx="6" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
        <rect x="18" y="22" width="24" height="5" rx="2" fill="#0B2239" />
        <rect x="18" y="33" width="30" height="4" rx="2" fill="#0D9488" fillOpacity="0.35" />
        <rect x="18" y="42" width="26" height="4" rx="2" fill="#E2E8F0" />
        <rect x="18" y="51" width="28" height="4" rx="2" fill="#E2E8F0" />
        <rect x="64" y="14" width="104" height="28" rx="6" fill="#0B2239" />
        <rect x="72" y="22" width="48" height="5" rx="2" fill="#FFFFFF" />
        <rect x="72" y="31" width="30" height="4" rx="2" fill="#14B8A6" />
        <rect x="64" y="48" width="48" height="26" rx="6" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
        <rect x="72" y="56" width="18" height="8" rx="2" fill="#0D9488" />
        <rect x="120" y="48" width="48" height="26" rx="6" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
        <circle cx="144" cy="61" r="7" fill="#0D9488" fillOpacity="0.18" stroke="#0D9488" strokeWidth="1.5" />
      </svg>
    ),
  },
  {
    id: 'teacher',
    route: '/teacher',
    title: 'Teacher Portal',
    description:
      'Classroom Snap multi-face attendance, QR passes, live classes, student progress tracking, and Knowledge Base RAG indexing.',
    accentBorder: 'hover:border-[#0D9488]',
    buttonStyle: 'bg-[#0B2239] hover:bg-[#13406C] text-white',
    illustration: (
      <svg viewBox="0 0 180 88" className="w-full h-24 rounded-lg bg-[#0B2239] border border-[#163A5E]" aria-hidden="true">
        <rect x="12" y="12" width="156" height="14" rx="4" fill="#123354" />
        <circle cx="22" cy="19" r="3" fill="#14B8A6" />
        <rect x="30" y="17" width="38" height="4" rx="2" fill="#E2E8F0" />
        <rect x="12" y="32" width="96" height="44" rx="6" fill="#0F2C4A" stroke="#1E4B78" strokeWidth="1.2" />
        <circle cx="36" cy="54" r="11" fill="none" stroke="#14B8A6" strokeWidth="1.5" strokeDasharray="4 2" />
        <circle cx="62" cy="54" r="11" fill="none" stroke="#2DD4BF" strokeWidth="1.5" />
        <circle cx="88" cy="54" r="11" fill="none" stroke="#38BDF8" strokeWidth="1.5" />
        <rect x="114" y="32" width="54" height="20" rx="5" fill="#123354" />
        <rect x="122" y="40" width="32" height="4" rx="2" fill="#2DD4BF" />
        <rect x="114" y="56" width="54" height="20" rx="5" fill="#123354" />
        <rect x="122" y="64" width="26" height="4" rx="2" fill="#CBD5E1" />
      </svg>
    ),
  },
  {
    id: 'staff',
    route: '/staff',
    title: 'Staff Portal',
    description:
      'Campus office administration, gate entry and exit scanners, leave request approvals, and student last-seen checkpoints.',
    accentBorder: 'hover:border-[#0D9488]',
    buttonStyle: 'bg-[#0B2239] hover:bg-[#13406C] text-white',
    illustration: (
      <svg viewBox="0 0 180 88" className="w-full h-24 rounded-lg bg-[#F4F7FA] border border-slate-200" aria-hidden="true">
        <rect x="12" y="12" width="156" height="14" rx="4" fill="#0B2239" />
        <rect x="20" y="17" width="44" height="4" rx="2" fill="#2DD4BF" />
        <rect x="12" y="32" width="40" height="44" rx="5" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
        <rect x="18" y="40" width="28" height="5" rx="2" fill="#0D9488" />
        <rect x="18" y="50" width="24" height="4" rx="2" fill="#CBD5E1" />
        <rect x="18" y="59" width="26" height="4" rx="2" fill="#CBD5E1" />
        <rect x="58" y="32" width="110" height="44" rx="5" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
        <rect x="66" y="40" width="60" height="5" rx="2" fill="#0B2239" />
        <rect x="134" y="39" width="26" height="8" rx="3" fill="#0D9488" />
        <rect x="66" y="54" width="52" height="5" rx="2" fill="#475569" />
        <rect x="134" y="53" width="26" height="8" rx="3" fill="#0D9488" />
      </svg>
    ),
  },
  {
    id: 'parent',
    route: '/parent',
    title: 'Parent Portal',
    description:
      'Read-only family transparency portal for monitoring gate entry/exit logs, academic progress, notifications, and alerts.',
    accentBorder: 'hover:border-[#0D9488]',
    buttonStyle: 'bg-[#0D9488] hover:bg-[#0F766E] text-white',
    illustration: (
      <svg viewBox="0 0 180 88" className="w-full h-24 rounded-lg bg-[#F4F7FA] border border-slate-200" aria-hidden="true">
        <rect x="12" y="12" width="156" height="16" rx="4" fill="#0D9488" />
        <rect x="20" y="18" width="52" height="4" rx="2" fill="#FFFFFF" />
        <rect x="12" y="34" width="74" height="42" rx="6" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
        <circle cx="30" cy="50" r="7" fill="#0D9488" fillOpacity="0.18" stroke="#0D9488" strokeWidth="1.5" />
        <rect x="44" y="46" width="32" height="4" rx="2" fill="#0B2239" />
        <rect x="22" y="63" width="54" height="4" rx="2" fill="#94A3B8" />
        <rect x="94" y="34" width="74" height="42" rx="6" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.2" />
        <rect x="102" y="42" width="44" height="5" rx="2" fill="#0B2239" />
        <rect x="102" y="53" width="56" height="4" rx="2" fill="#CBD5E1" />
        <rect x="102" y="62" width="48" height="4" rx="2" fill="#14B8A6" />
      </svg>
    ),
  },
  {
    id: 'admin',
    route: '/admin',
    title: 'University Admin Portal',
    description:
      'Authorized institution control center for provisioning accounts, Attendance Intelligence, Google Workspace, and analytics.',
    accentBorder: 'hover:border-[#0D9488]',
    buttonStyle: 'bg-[#0B2239] hover:bg-[#13406C] text-white',
    illustration: (
      <svg viewBox="0 0 180 88" className="w-full h-24 rounded-lg bg-[#0B2239] border border-[#163A5E]" aria-hidden="true">
        <rect x="12" y="12" width="38" height="64" rx="5" fill="#0F2C4A" stroke="#1E4B78" strokeWidth="1.2" />
        <rect x="18" y="20" width="26" height="6" rx="2" fill="#14B8A6" />
        <rect x="18" y="32" width="22" height="4" rx="2" fill="#475569" />
        <rect x="18" y="41" width="24" height="4" rx="2" fill="#475569" />
        <rect x="56" y="12" width="54" height="28" rx="5" fill="#123354" />
        <rect x="64" y="20" width="22" height="8" rx="2" fill="#FFFFFF" />
        <rect x="114" y="12" width="54" height="28" rx="5" fill="#123354" />
        <rect x="122" y="20" width="26" height="8" rx="2" fill="#14B8A6" />
        <rect x="56" y="46" width="112" height="30" rx="5" fill="#0F2C4A" stroke="#1E4B78" strokeWidth="1.2" />
        <path d="M66 68 L84 58 L104 63 L126 52 L156 59" fill="none" stroke="#14B8A6" strokeWidth="2" />
      </svg>
    ),
  },
];

interface PortalAccessGridProps {
  onNavigate: (path: PortalRoute) => void;
}

export const PortalAccessGrid: React.FC<PortalAccessGridProps> = ({ onNavigate }) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-5 w-full">
      {PORTALS.map((portal) => (
        <div
          key={portal.id}
          className={`bg-white border border-slate-200 ${portal.accentBorder} rounded-2xl p-5 flex flex-col justify-between gap-5 transition-colors`}
        >
          <div className="space-y-4">
            {portal.illustration}
            <div>
              <h3 className="text-lg font-display font-bold text-[#0B2239] tracking-tight">{portal.title}</h3>
              <p className="text-xs text-slate-600 mt-2 leading-relaxed">{portal.description}</p>
            </div>
          </div>

          <button
            onClick={() => onNavigate(portal.route)}
            className={`w-full py-2.5 px-4 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${portal.buttonStyle}`}
          >
            <span>Enter Portal</span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>
        </div>
      ))}
    </div>
  );
};
