import { useState, useEffect } from 'react';
import { Train, Bus, AirplaneTilt, Sparkle } from '@phosphor-icons/react';

const SPLASH_STORAGE_KEY = 'railroad_splash_shown_v1';

export default function SplashScreen({ authLoading = false }) {
  const [shouldRender, setShouldRender] = useState(() => {
    try {
      return sessionStorage.getItem(SPLASH_STORAGE_KEY) !== '1';
    } catch {
      return true;
    }
  });
  const [minDelayDone, setMinDelayDone] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [progress, setProgress] = useState(18);

  // Smooth progress ramp
  useEffect(() => {
    if (!shouldRender) return;

    const t1 = setTimeout(() => setProgress(54), 180);
    const t2 = setTimeout(() => setProgress(86), 620);
    const minTimer = setTimeout(() => setMinDelayDone(true), 1250);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(minTimer);
    };
  }, [shouldRender]);

  // Exit once minimum brand reveal finishes AND Firebase auth state resolves (or 3.2s safety cap)
  useEffect(() => {
    if (!shouldRender) return;

    const triggerExit = () => {
      setProgress(100);
      setExiting(true);
      try {
        sessionStorage.setItem(SPLASH_STORAGE_KEY, '1');
      } catch {
        // Ignore storage errors in restricted browsing modes
      }
      const unmountTimer = setTimeout(() => {
        setShouldRender(false);
      }, 520);
      return () => clearTimeout(unmountTimer);
    };

    if (minDelayDone && !authLoading) {
      return triggerExit();
    }

    const hardCapTimer = setTimeout(triggerExit, 3200);
    return () => clearTimeout(hardCapTimer);
  }, [shouldRender, minDelayDone, authLoading]);

  if (!shouldRender) return null;

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-between bg-white px-4 py-8 sm:py-10 overflow-hidden transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        exiting ? '-translate-y-full opacity-0 pointer-events-none' : 'translate-y-0 opacity-100'
      }`}
      style={{ fontFamily: '"Instrument Sans", sans-serif' }}
    >
      {/* Subtle Ambient Corner Glows */}
      <div className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 sm:w-96 sm:h-96 rounded-full bg-[#F97316]/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-28 -left-28 w-72 h-72 sm:w-96 sm:h-96 rounded-full bg-[#111827]/8 blur-3xl" />

      {/* Top Corridor Status Pill */}
      <div className="relative z-10 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FFF7ED] border border-[#FED7AA] text-[11px] sm:text-xs font-bold text-[#C2410C] shadow-2xs">
        <Sparkle weight="fill" className="w-3.5 h-3.5 text-[#F97316] shrink-0" />
        <span>Pan-India Multi-Modal Rescue Engine</span>
      </div>

      {/* Center Brand Showcase */}
      <div className="relative z-10 flex flex-col items-center text-center max-w-sm w-full space-y-5">
        {/* Floating Logo Card */}
        <div className="relative flex items-center justify-center p-5 sm:p-6 rounded-3xl bg-white border border-zinc-200/90 shadow-[0_20px_45px_-15px_rgba(17,24,39,0.16),0_8px_20px_-6px_rgba(249,115,22,0.18)] animate-float-slow">
          <img
            src="/logo.png"
            alt="RailRoad"
            className="h-14 min-[380px]:h-16 sm:h-20 w-auto object-contain select-none"
          />
        </div>

        {/* Brand Wordmark & Tagline */}
        <div className="space-y-1.5">
          <h1
            className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111827]"
            style={{ fontFamily: '"Red Hat Display", sans-serif' }}
          >
            Rail<span className="text-[#F97316]">Road</span>
          </h1>
          <p className="text-xs sm:text-sm font-medium text-zinc-500">
            Stitching IRCTC Trains, AC Sleeper Buses &amp; Regional Flights
          </p>
        </div>

        {/* Mode Badges */}
        <div className="flex items-center justify-center gap-2 pt-1">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#111827] text-white text-[11px] font-bold">
            <Train weight="fill" className="w-3.5 h-3.5 text-[#F97316]" />
            <span>IRCTC PRS</span>
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFF7ED] text-[#C2410C] border border-[#FED7AA] text-[11px] font-bold">
            <Bus weight="fill" className="w-3.5 h-3.5 text-[#F97316]" />
            <span>AbhiBus</span>
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-zinc-100 text-[#111827] border border-zinc-200 text-[11px] font-bold">
            <AirplaneTilt weight="fill" className="w-3.5 h-3.5 text-[#F97316]" />
            <span>Flights</span>
          </span>
        </div>

        {/* Transit Track Progress Bar */}
        <div className="w-full max-w-[260px] space-y-2 pt-2">
          <div className="h-1.5 w-full rounded-full bg-zinc-100 border border-zinc-200/80 overflow-hidden">
            <div
              className="h-full rounded-full transit-progress-bar transition-all duration-500 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div
            className="text-[11px] font-bold text-zinc-400 tracking-wide uppercase tabular-nums"
            style={{ fontFamily: '"Spline Sans Mono", monospace' }}
          >
            {authLoading ? 'Restoring session...' : 'Initializing live corridors...'}
          </div>
        </div>
      </div>

      {/* Bottom Footer Note */}
      <div
        className="relative z-10 text-[11px] font-semibold text-zinc-400 tracking-wider uppercase"
        style={{ fontFamily: '"Spline Sans Mono", monospace' }}
      >
        8,500+ Stations · 42 Transfer Hubs
      </div>
    </div>
  );
}