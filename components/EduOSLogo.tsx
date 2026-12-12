import React from 'react';

export const EDUOS_LOGO_SRC = '/assets/aistudio/image_5821b7d4.png';

interface EduOSLogoProps {
  /**
   * - `compact`: Compact framed logo for top navigation bars and sidebars
   * - `gateway`: Centered prominent brand card for /student, /teacher, /staff, /parent, /admin, /super-admin login pages
   * - `hero`: Large showcase lockup for the landing page hero
   * - `report`: Clean header lockup for PDF exports, certificates, and printed reports
   */
  variant?: 'compact' | 'gateway' | 'hero' | 'report';
  darkSurface?: boolean;
  subtitle?: string;
  className?: string;
}

export const EduOSLogo: React.FC<EduOSLogoProps> = ({
  variant = 'compact',
  darkSurface = false,
  subtitle,
  className = '',
}) => {
  if (variant === 'hero') {
    return (
      <div
        className={`inline-flex items-center gap-4 bg-white rounded-2xl p-3 pr-5 border border-slate-200/80 shadow-sm ${className}`}
      >
        <img
          src={EDUOS_LOGO_SRC}
          alt="EduOS — AI-Powered Education OS"
          referrerPolicy="no-referrer"
          className="w-20 h-20 sm:w-24 sm:h-24 object-contain rounded-xl shrink-0"
        />
        <div className="text-left">
          <p className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-[#0B2239] leading-none">
            EduOS
          </p>
          <p className="text-xs sm:text-sm font-semibold text-[#0D9488] mt-1">
            AI-Powered Education OS
          </p>
          {subtitle && (
            <p className="text-[11px] text-slate-500 mt-1 max-w-[220px] leading-snug">
              {subtitle}
            </p>
          )}
        </div>
      </div>
    );
  }

  if (variant === 'gateway') {
    return (
      <div className={`flex flex-col items-center text-center gap-2 ${className}`}>
        <div className="bg-white rounded-2xl p-2.5 border border-slate-200 shadow-sm inline-flex items-center justify-center">
          <img
            src={EDUOS_LOGO_SRC}
            alt="EduOS — AI-Powered Education OS"
            referrerPolicy="no-referrer"
            className="w-24 h-24 object-contain"
          />
        </div>
        {subtitle && (
          <p
            className={`text-xs font-medium ${
              darkSurface ? 'text-teal-300' : 'text-[#0D9488]'
            }`}
          >
            {subtitle}
          </p>
        )}
      </div>
    );
  }

  if (variant === 'report') {
    return (
      <div className={`inline-flex items-center gap-3 ${className}`}>
        <div className="bg-white rounded-xl p-1 border border-slate-200 shrink-0">
          <img
            src={EDUOS_LOGO_SRC}
            alt="EduOS — AI-Powered Education OS"
            referrerPolicy="no-referrer"
            className="w-14 h-14 object-contain"
          />
        </div>
        <div className="text-left">
          <p className="font-display text-lg font-extrabold tracking-tight text-[#0B2239] leading-tight">
            EduOS
          </p>
          <p className="text-[11px] font-semibold text-[#0D9488]">
            {subtitle || 'AI-Powered Education OS'}
          </p>
        </div>
      </div>
    );
  }

  // compact (default for topbars & sidebars)
  return (
    <div className={`inline-flex items-center gap-2.5 min-w-0 ${className}`}>
      <div className="bg-white rounded-xl p-0.5 border border-slate-200/80 shadow-xs shrink-0">
        <img
          src={EDUOS_LOGO_SRC}
          alt="EduOS — AI-Powered Education OS"
          referrerPolicy="no-referrer"
          className="w-9 h-9 object-contain rounded-lg"
        />
      </div>
      <div className="min-w-0 text-left">
        <p
          className={`font-display text-base font-extrabold tracking-tight leading-none whitespace-nowrap truncate ${
            darkSurface ? 'text-white' : 'text-[#0B2239]'
          }`}
        >
          EduOS
        </p>
        {subtitle && (
          <p
            className={`text-[11px] font-medium truncate mt-0.5 ${
              darkSurface ? 'text-teal-300' : 'text-[#0D9488]'
            }`}
          >
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
};
