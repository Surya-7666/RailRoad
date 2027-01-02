import { useState, useEffect, useRef, useCallback } from 'react';
import {
  House,
  Train,
  AirplaneTilt,
  Ticket,
  MagnifyingGlass,
  Question,
  Lightning,
  X,
  LockKey,
  UserCircle
} from '@phosphor-icons/react';

function getUserInitials(user) {
  if (!user) return 'RR';
  const name = String(user.displayName || user.email || 'RR').trim();
  const parts = name.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

export default function Navbar({
  view,
  onNavigateWelcome,
  onNavigateSearch,
  onNavigateFlightBus,
  onOpenPnrModal,
  onOpenBookings,
  onOpenHelp,
  onOpenAccount,
  onSignIn,
  user,
  authLoading,
  signingIn,
  savedCount = 0
}) {
  const [promoVisible, setPromoVisible] = useState(true);
  const [scrolled, setScrolled] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const [indicatorStyle, setIndicatorStyle] = useState({ left: 0, width: 0, opacity: 0 });

  const trackRef = useRef(null);
  const tabRefs = useRef({});

  useEffect(() => {
    setAvatarError(false);
  }, [user?.photoURL]);

  const navItems = [
    {
      id: 'WELCOME',
      label: 'Overview',
      Icon: House,
      locked: false,
      onClick: onNavigateWelcome
    },
    {
      id: 'SEARCH',
      label: 'Train & Bus',
      Icon: Train,
      locked: !user,
      onClick: onNavigateSearch
    },
    {
      id: 'FLIGHT_BUS',
      label: 'Flight + Bus',
      Icon: AirplaneTilt,
      locked: !user,
      onClick: onNavigateFlightBus
    }
  ];

  const syncIndicator = useCallback(() => {
    const activeEl = tabRefs.current[view];
    const trackEl = trackRef.current;
    if (!activeEl || !trackEl || trackEl.offsetParent === null) {
      setIndicatorStyle((prev) => ({ ...prev, opacity: 0 }));
      return;
    }
    setIndicatorStyle({
      left: activeEl.offsetLeft,
      width: activeEl.offsetWidth,
      opacity: 1
    });
  }, [view]);

  useEffect(() => {
    syncIndicator();
    const ro = new ResizeObserver(() => syncIndicator());
    if (trackRef.current) ro.observe(trackRef.current);
    window.addEventListener('resize', syncIndicator);
    window.addEventListener('orientationchange', syncIndicator);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', syncIndicator);
      window.removeEventListener('orientationchange', syncIndicator);
    };
  }, [syncIndicator, user, savedCount]);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 18);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <>
      {/* Top Alert Strip with Safe-Area Support */}
      {promoVisible && (
        <div className="bg-gradient-to-r from-[#FFF7ED] via-white to-[#FFF7ED] border-b border-[#FED7AA]/80 pt-[env(safe-area-inset-top)]">
          <div className="max-w-7xl 2xl:max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 py-1.5 sm:py-2 flex items-center justify-between gap-2 sm:gap-3">
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
              <span className="inline-flex items-center justify-center w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-[#F97316] text-white shadow-xs shrink-0">
                <Lightning weight="fill" className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              </span>
              <p className="text-[11px] sm:text-xs text-[#111827] truncate sm:whitespace-normal">
                <strong className="font-semibold">Instant Waitlist Rescue:</strong>{' '}
                <span className="hidden min-[380px]:inline">
                  Pair IRCTC trains with confirmed AC Sleeper buses &amp; regional flights
                </span>
                <span className="min-[380px]:hidden">Train + Bus &amp; Flight rescue</span>
              </p>
              <button
                type="button"
                onClick={user ? onNavigateSearch : onSignIn}
                className="hidden sm:inline-flex ml-1 px-3 py-0.5 rounded-full bg-white border border-[#FDBA74] text-xs font-semibold text-[#C2410C] hover:bg-[#F97316] hover:text-white hover:border-[#F97316] transition-all duration-200 cursor-pointer shrink-0"
              >
                Try Rescue
              </button>
            </div>

            <button
              type="button"
              onClick={() => setPromoVisible(false)}
              aria-label="Dismiss banner"
              className="text-zinc-500 hover:text-[#111827] hover:bg-orange-100/60 rounded-full p-1 sm:p-1.5 transition cursor-pointer shrink-0"
            >
              <X weight="bold" className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Top Navigation Bar: Slim Single-Row on Mobile (<640px), Floating Dock on Tablet/Desktop (sm+) */}
      <header
        className={`sticky top-0 z-40 pointer-events-none px-0 sm:px-5 lg:px-8 pb-0 sm:pb-2 ${
          promoVisible ? 'pt-0 sm:pt-3' : 'pt-0 sm:pt-[max(0.625rem,env(safe-area-inset-top))]'
        }`}
      >
        <div
          className={`pointer-events-auto max-w-7xl 2xl:max-w-[1440px] mx-auto rounded-none sm:rounded-3xl lg:rounded-full border-b sm:border transition-all duration-300 ${
            scrolled
              ? 'bg-white/95 backdrop-blur-xl border-zinc-200/90 py-1.5 sm:py-2 px-2.5 sm:px-5 lg:px-6 shadow-sm sm:shadow-[0_18px_38px_-12px_rgba(17,24,39,0.18),0_6px_16px_-4px_rgba(249,115,22,0.12),inset_0_1px_0_rgba(255,255,255,1)]'
              : 'bg-white/95 sm:bg-white/92 backdrop-blur-lg border-zinc-200/80 py-1.5 sm:py-2.5 px-2.5 sm:px-5 lg:px-6 shadow-2xs sm:shadow-[0_12px_30px_-10px_rgba(17,24,39,0.12),0_4px_12px_-3px_rgba(249,115,22,0.08),inset_0_1px_0_rgba(255,255,255,0.95)]'
          }`}
        >
          <div className="flex items-center justify-between gap-1.5 sm:gap-3">
            {/* Left: Borderless Transparent RailRoad Logo */}
            <button
              type="button"
              onClick={onNavigateWelcome}
              className="inline-flex items-center bg-transparent p-0 border-0 shadow-none hover:scale-[1.02] active:scale-[0.98] transition-transform duration-200 cursor-pointer shrink-0 focus:outline-none h-9 sm:min-h-[40px]"
            >
              <img
                src="/logo.png"
                alt="RailRoad Pan-India Rescue"
                className="h-7 min-[400px]:h-8 sm:h-10 xl:h-11 w-auto object-contain select-none"
              />
            </button>

            {/* Center: Recessed Curvy Pill Track (Laptop & Ultrawide: lg+) */}
            <nav
              aria-label="Primary navigation"
              ref={trackRef}
              className="hidden lg:flex items-center relative bg-zinc-100/90 p-1.5 rounded-full border border-zinc-200/80 shadow-[inset_0_1px_3px_rgba(17,24,39,0.07)]"
            >
              <span
                aria-hidden="true"
                style={{
                  transform: `translateX(${indicatorStyle.left}px)`,
                  width: `${indicatorStyle.width}px`,
                  opacity: indicatorStyle.opacity
                }}
                className="absolute top-1.5 bottom-1.5 left-0 rounded-full bg-[#111827] shadow-[0_6px_14px_-3px_rgba(17,24,39,0.35),0_2px_6px_-1px_rgba(249,115,22,0.25)] transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] pointer-events-none"
              />

              {navItems.map(({ id, label, Icon, locked, onClick }) => {
                const isActive = view === id;
                return (
                  <button
                    key={id}
                    ref={(el) => {
                      tabRefs.current[id] = el;
                    }}
                    type="button"
                    onClick={onClick}
                    className={`relative z-10 inline-flex items-center gap-2 px-4 xl:px-5 py-2 rounded-full text-xs xl:text-sm font-semibold transition-colors duration-200 cursor-pointer ${
                      isActive ? 'text-white' : 'text-zinc-600 hover:text-[#111827]'
                    }`}
                  >
                    <Icon
                      weight={isActive ? 'fill' : 'regular'}
                      className={`w-4 h-4 transition-colors ${
                        isActive ? 'text-[#F97316]' : 'text-zinc-500'
                      }`}
                    />
                    <span className="whitespace-nowrap">{label}</span>
                    {locked && (
                      <LockKey
                        weight="fill"
                        className={`w-3 h-3 ${isActive ? 'text-[#F97316]' : 'text-[#F97316]/85'}`}
                      />
                    )}
                    {isActive && (
                      <span className="w-1.5 h-1.5 rounded-full bg-[#F97316] ml-0.5" />
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Right: Uniform-Height Controls (36px on Mobile, 40px on Desktop) */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={onOpenPnrModal}
                aria-label="Check PNR Status"
                className="inline-flex items-center justify-center gap-1 sm:gap-1.5 h-9 sm:h-10 px-2.5 sm:px-3.5 rounded-full bg-[#FFF7ED] hover:bg-[#F97316] text-[#C2410C] hover:text-white border border-[#FDBA74] hover:border-[#F97316] text-xs font-bold whitespace-nowrap shadow-2xs hover:-translate-y-0.5 active:scale-95 transition-all duration-200 cursor-pointer shrink-0 group"
              >
                <MagnifyingGlass
                  weight="bold"
                  className="w-3.5 h-3.5 text-[#F97316] group-hover:text-white shrink-0 transition-colors"
                />
                <span className="sm:hidden">PNR</span>
                <span className="hidden sm:inline">PNR Status</span>
              </button>

              <button
                type="button"
                onClick={onOpenBookings}
                aria-label="Saved Bookings"
                className="relative inline-flex items-center justify-center gap-1.5 w-9 h-9 sm:w-auto sm:h-10 sm:px-3.5 rounded-full bg-zinc-50 hover:bg-[#FFF7ED] text-zinc-700 hover:text-[#C2410C] border border-zinc-200/90 hover:border-[#FDBA74] text-xs font-semibold whitespace-nowrap shadow-2xs hover:-translate-y-0.5 active:scale-95 transition-all duration-200 cursor-pointer shrink-0"
              >
                <Ticket weight="duotone" className="w-4 h-4 text-[#F97316] shrink-0" />
                <span className="hidden sm:inline">Bookings</span>
                {user && savedCount > 0 && (
                  <span
                    className="absolute -top-1 -right-1 sm:static inline-flex items-center justify-center min-w-[16px] sm:min-w-[20px] h-4 sm:h-5 px-1 sm:px-1.5 rounded-full bg-[#F97316] text-white text-[10px] sm:text-[11px] font-bold tabular-nums shadow-2xs"
                    style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                  >
                    {savedCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={onOpenHelp}
                aria-label="Help"
                className="inline-flex items-center justify-center gap-1.5 w-9 h-9 md:w-auto md:h-10 md:px-3 rounded-full bg-zinc-50 hover:bg-zinc-100 text-zinc-600 hover:text-[#111827] border border-zinc-200/90 text-xs font-semibold whitespace-nowrap shadow-2xs hover:-translate-y-0.5 active:scale-95 transition-all duration-200 cursor-pointer shrink-0"
              >
                <Question weight="duotone" className="w-4 h-4 text-zinc-500 shrink-0" />
                <span className="hidden md:inline">Help</span>
              </button>

              {!authLoading &&
                (user ? (
                  <button
                    type="button"
                    onClick={onOpenAccount}
                    aria-label="Account"
                    className="inline-flex items-center justify-center gap-1.5 h-9 sm:h-10 p-1 min-[420px]:pl-1.5 min-[420px]:pr-3 sm:pr-4 rounded-full bg-[#111827] hover:bg-black text-white border border-zinc-800 shadow-[0_6px_14px_-4px_rgba(17,24,39,0.4)] hover:shadow-[0_10px_22px_-4px_rgba(249,115,22,0.35)] hover:-translate-y-0.5 active:scale-95 transition-all duration-200 cursor-pointer shrink-0"
                  >
                    {user.photoURL && !avatarError ? (
                      <img
                        src={user.photoURL}
                        alt={user.displayName || 'Account'}
                        referrerPolicy="no-referrer"
                        onError={() => setAvatarError(true)}
                        className="w-7 h-7 rounded-full object-cover ring-2 ring-[#F97316] shrink-0"
                      />
                    ) : (
                      <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-[#F97316] text-white text-xs font-bold shrink-0">
                        {getUserInitials(user)}
                      </span>
                    )}
                    <span className="text-xs font-semibold hidden min-[420px]:inline max-w-[84px] truncate">
                      {user.displayName?.split(' ')[0] || 'Account'}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={signingIn}
                    onClick={onSignIn}
                    className="inline-flex items-center gap-1.5 sm:gap-2 h-9 sm:h-10 px-3 sm:px-4 rounded-full bg-[#111827] hover:bg-black text-white text-xs font-semibold border border-zinc-800 shadow-[0_6px_14px_-4px_rgba(17,24,39,0.4)] hover:shadow-[0_10px_22px_-4px_rgba(249,115,22,0.35)] hover:-translate-y-0.5 active:scale-95 transition-all duration-200 cursor-pointer disabled:opacity-60 shrink-0"
                  >
                    <UserCircle weight="fill" className="w-4 h-4 text-[#F97316] shrink-0" />
                    <span className="whitespace-nowrap">
                      {signingIn ? 'Signing in...' : 'Sign In'}
                    </span>
                  </button>
                ))}
            </div>
          </div>

          {/* Tablet Mode Pill Strip (sm to lg only: 640px - 1023px) */}
          <nav
            aria-label="Tablet navigation"
            className="hidden sm:flex lg:hidden items-center justify-between gap-2 mt-2 pt-2 border-t border-zinc-100 bg-zinc-100/70 p-1 rounded-full"
          >
            {navItems.map(({ id, label, Icon, locked, onClick }) => {
              const isActive = view === id;
              return (
                <button
                  key={`tablet_${id}`}
                  type="button"
                  onClick={onClick}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 min-h-[36px] rounded-full text-xs font-semibold transition-all duration-200 cursor-pointer ${
                    isActive
                      ? 'bg-[#111827] text-white shadow-sm'
                      : 'text-zinc-600 hover:text-[#111827]'
                  }`}
                >
                  <Icon
                    weight={isActive ? 'fill' : 'regular'}
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isActive ? 'text-[#F97316]' : 'text-zinc-500'
                    }`}
                  />
                  <span className="truncate">{label}</span>
                  {locked && (
                    <LockKey weight="fill" className="w-3 h-3 text-[#F97316] shrink-0" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Mobile Bottom Floating Thumb-Dock (< 640px Only) */}
      <nav
        aria-label="Mobile bottom navigation"
        className="sm:hidden fixed bottom-0 inset-x-0 z-40 px-3 pb-[max(0.625rem,env(safe-area-inset-bottom))] pt-2 bg-gradient-to-t from-white via-white/90 to-transparent pointer-events-none"
      >
        <div className="pointer-events-auto max-w-md mx-auto flex items-center justify-between gap-1 bg-white/95 backdrop-blur-xl border border-zinc-200/90 p-1 rounded-full shadow-[0_10px_28px_-6px_rgba(17,24,39,0.22),0_4px_12px_-2px_rgba(249,115,22,0.12)]">
          {navItems.map(({ id, label, Icon, locked, onClick }) => {
            const isActive = view === id;
            return (
              <button
                key={`mobile_${id}`}
                type="button"
                onClick={onClick}
                className={`flex-1 inline-flex items-center justify-center gap-1 py-2 px-2 min-h-[38px] rounded-full text-[11px] font-bold transition-all duration-200 cursor-pointer ${
                  isActive
                    ? 'bg-[#111827] text-white shadow-xs'
                    : 'text-zinc-600 active:bg-zinc-100'
                }`}
              >
                <Icon
                  weight={isActive ? 'fill' : 'regular'}
                  className={`w-3.5 h-3.5 shrink-0 ${
                    isActive ? 'text-[#F97316]' : 'text-zinc-500'
                  }`}
                />
                <span className="truncate">{label}</span>
                {locked && (
                  <LockKey weight="fill" className="w-3 h-3 text-[#F97316] shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}