import React, { useEffect, useState } from 'react';

const STATUS_MESSAGES = [
  'Initializing EDU-OS...',
  'Loading Modules...',
  'Welcome Back',
] as const;

export const CinematicPreloader: React.FC = () => {
  const [statusIndex, setStatusIndex] = useState(0);
  const [progress, setProgress] = useState(6);
  const [isFading, setIsFading] = useState(false);
  const [isRemoved, setIsRemoved] = useState(false);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Drive smooth, cinematic progress pacing over ~2.25s
    const p1 = window.setTimeout(() => setProgress(38), 120);
    const p2 = window.setTimeout(() => {
      setStatusIndex(1);
      setProgress(74);
    }, 850);
    const p3 = window.setTimeout(() => {
      setStatusIndex(2);
      setProgress(100);
    }, 1680);

    let fadeTimer: number | undefined;
    let removeTimer: number | undefined;
    let loadHandler: (() => void) | undefined;

    const triggerExit = () => {
      setProgress(100);
      setIsFading(true);
      document.body.style.overflow = prevOverflow;
      removeTimer = window.setTimeout(() => {
        setIsRemoved(true);
      }, 720);
    };

    const minDurationTimer = window.setTimeout(() => {
      if (document.readyState === 'complete') {
        triggerExit();
      } else {
        loadHandler = () => triggerExit();
        window.addEventListener('load', loadHandler, { once: true });
        // Safety fallback so slow external assets never trap the user
        fadeTimer = window.setTimeout(triggerExit, 1200);
      }
    }, 2300);

    return () => {
      window.clearTimeout(p1);
      window.clearTimeout(p2);
      window.clearTimeout(p3);
      window.clearTimeout(minDurationTimer);
      if (fadeTimer) window.clearTimeout(fadeTimer);
      if (removeTimer) window.clearTimeout(removeTimer);
      if (loadHandler) window.removeEventListener('load', loadHandler);
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  if (isRemoved) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading EDU-OS"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0b0b0f] select-none transition-opacity duration-700 ease-out ${
        isFading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Subtle ambient teal glow centered behind the wordmark */}
      <div
        aria-hidden="true"
        className="absolute w-[420px] h-[220px] rounded-full bg-[#0D9488]/15 blur-[90px] pointer-events-none eduos-glow-anim"
      />

      <div className="relative z-10 flex flex-col items-center">
        {/* Minimalist EDU-OS Wordmark */}
        <h1 className="eduos-wordmark-anim font-display text-4xl sm:text-5xl font-extrabold tracking-[0.28em] text-white pl-[0.28em] leading-none">
          <span>EDU</span>
          <span className="text-[#14B8A6] mx-1 font-light">-</span>
          <span className="bg-gradient-to-r from-white via-teal-200 to-[#14B8A6] bg-clip-text text-transparent">
            OS
          </span>
        </h1>

        {/* Sleek thin gradient progress bar */}
        <div className="mt-8 w-60 sm:w-72 h-[2px] rounded-full bg-white/10 overflow-hidden relative">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#13406C] via-[#0D9488] to-[#14B8A6] transition-[width] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] relative overflow-hidden"
            style={{ width: `${progress}%` }}
          >
            <div className="absolute inset-y-0 w-16 bg-gradient-to-r from-transparent via-white/60 to-transparent eduos-sheen-anim" />
          </div>
        </div>

        {/* Cycling loading status message */}
        <p
          key={statusIndex}
          className="eduos-status-anim mt-4 font-mono text-[11px] uppercase tracking-[0.24em] text-slate-400 h-4"
        >
          {STATUS_MESSAGES[statusIndex]}
        </p>
      </div>
    </div>
  );
};
