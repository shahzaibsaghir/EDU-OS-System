import React from 'react';
import { EduOSLogo } from './EduOSLogo';

interface EduOSReportHeaderProps {
  institutionName?: string;
  reportTitle: string;
  reportSubtitle?: string;
  generatedBy?: string;
  dateLabel?: string;
}

export const EduOSReportHeader: React.FC<EduOSReportHeaderProps> = ({
  institutionName,
  reportTitle,
  reportSubtitle,
  generatedBy,
  dateLabel,
}) => {
  return (
    <div className="border-b-2 border-[#0B2239] pb-5 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-center gap-4">
        <EduOSLogo variant="report" subtitle="AI-Powered Education OS" />
        <div className="border-l border-slate-200 pl-4">
          <p className="text-xs font-bold text-[#0D9488]">
            {institutionName || 'EduOS Accredited Institution'}
          </p>
          <h2 className="font-display text-xl font-extrabold text-[#0B2239] tracking-tight">
            {reportTitle}
          </h2>
          {reportSubtitle && (
            <p className="text-xs text-slate-600 mt-0.5">{reportSubtitle}</p>
          )}
        </div>
      </div>

      <div className="text-left sm:text-right text-xs text-slate-500 font-mono tabular-nums space-y-0.5">
        <p className="font-semibold text-[#0B2239]">
          Generated: {dateLabel || new Date().toLocaleDateString()}
        </p>
        {generatedBy && <p>Issued By: {generatedBy}</p>}
        <p className="text-[#0D9488]">Official EduOS Record</p>
      </div>
    </div>
  );
};

export const EduOSReportFooter: React.FC<{ institutionName?: string }> = ({
  institutionName,
}) => (
  <div className="mt-8 pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
    <span className="font-semibold text-[#0B2239]">
      EduOS · AI-Powered Education OS
    </span>
    <span>
      Verified Institutional Export · {institutionName || 'Multi-Tenant Campus Platform'}
    </span>
  </div>
);
