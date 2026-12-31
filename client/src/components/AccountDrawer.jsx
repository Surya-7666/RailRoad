import { useState } from 'react';
import {
  X,
  ListBullets,
  User,
  CaretRight,
  SignOut,
  Train,
  AirplaneTilt,
  ShieldCheck,
  CheckCircle
} from '@phosphor-icons/react';

const LANGUAGES = [
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिंदी (Hindi)' },
  { id: 'ta', label: 'தமிழ் (Tamil)' }
];

function formatMemberSince(creationTime) {
  if (!creationTime) return 'Member since 2026';
  const dt = new Date(creationTime);
  if (Number.isNaN(dt.getTime())) return 'Member since 2026';
  const month = dt.toLocaleString('en-US', { month: 'short' });
  return `Member since ${month} ${dt.getFullYear()}`;
}

export default function AccountDrawer({
  isOpen,
  onClose,
  user,
  savedTrips = [],
  onOpenBookings,
  onNavigateSearch,
  onNavigateFlightBus,
  onSignOut,
  selectedLanguage = 'en',
  onSelectLanguage
}) {
  const [localLang, setLocalLang] = useState(selectedLanguage);
  const [showPersonalInfo, setShowPersonalInfo] = useState(false);

  if (!isOpen || !user) return null;

  const activeLang = selectedLanguage || localLang;

  const totalTrips = savedTrips.length;
  const totalKm = savedTrips.reduce((sum, trip) => {
    const explicitKm = Number(trip.distanceKm) || 0;
    if (explicitKm > 0) return sum + explicitKm;
    const estKm = Math.round(((Number(trip.totalDurationMinutes) || 0) / 60) * 54);
    return sum + estKm;
  }, 0);
  const carbonSavingKg = (totalKm * 0.106).toFixed(2);

  function handleLanguageChange(langId) {
    setLocalLang(langId);
    if (typeof onSelectLanguage === 'function') {
      onSelectLanguage(langId);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs">
      <div className="w-full max-w-md bg-white h-full shadow-2xl border-l border-zinc-200 flex flex-col overflow-hidden animate-slide-in">
        {/* Top Drawer Header */}
        <div className="px-4 sm:px-5 py-4 flex items-center justify-between border-b border-zinc-200 bg-white">
          <h2
            className="text-lg font-bold text-[#111827]"
            style={{ fontFamily: '"Red Hat Display", sans-serif' }}
          >
            Account
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Account Drawer"
            className="p-1.5 rounded-full text-zinc-600 hover:text-[#111827] hover:bg-zinc-100 transition cursor-pointer"
          >
            <X weight="bold" className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {/* Jet-Black & Vibrant Orange Profile Banner Card */}
          <div className="relative overflow-hidden bg-gradient-to-r from-[#09090B] via-[#111827] to-[#EA580C] px-4 sm:px-5 pt-6 pb-5 text-white">
            {/* Soft Ambient Orange Glow Orbs */}
            <div className="pointer-events-none absolute -right-8 -top-8 w-36 h-36 rounded-full bg-[#F97316]/35 blur-xl" />
            <div className="pointer-events-none absolute right-6 bottom-1 w-20 h-20 rounded-full bg-[#FDBA74]/20 blur-lg" />

            <div className="relative flex items-center gap-3.5">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Traveler'}
                  className="w-14 h-14 rounded-full object-cover ring-2 ring-[#F97316] shadow-md shrink-0"
                />
              ) : (
                <div className="w-14 h-14 rounded-full bg-[#F97316] text-white flex items-center justify-center text-xl font-bold ring-2 ring-white/80 shrink-0">
                  {(user.displayName || user.email || 'R')[0].toUpperCase()}
                </div>
              )}

              <div className="min-w-0">
                <div
                  className="text-base font-bold text-white truncate"
                  style={{ fontFamily: '"Red Hat Display", sans-serif' }}
                >
                  {user.displayName || 'RailRoad Traveler'}
                </div>
                <div className="text-xs text-zinc-300 truncate mt-0.5">{user.email}</div>
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#FDBA74] mt-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#F97316]" />
                  <span>{formatMemberSince(user.metadata?.creationTime)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* 3-Column Travel Stats Strip */}
          <div className="grid grid-cols-3 divide-x divide-zinc-200 border-b border-zinc-200 bg-white py-4 px-2 text-center">
            <div>
              <div
                className="text-sm sm:text-base font-bold text-[#111827] tabular-nums"
                style={{ fontFamily: '"Spline Sans Mono", monospace' }}
              >
                {totalTrips}
              </div>
              <div className="text-[11px] sm:text-xs text-zinc-500 mt-0.5">Total trips</div>
            </div>
            <div>
              <div
                className="text-sm sm:text-base font-bold text-[#111827] tabular-nums"
                style={{ fontFamily: '"Spline Sans Mono", monospace' }}
              >
                {totalKm.toLocaleString('en-IN')} km
              </div>
              <div className="text-[11px] sm:text-xs text-zinc-500 mt-0.5">Travelled</div>
            </div>
            <div>
              <div
                className="text-sm sm:text-base font-bold text-[#059669] tabular-nums"
                style={{ fontFamily: '"Spline Sans Mono", monospace' }}
              >
                {carbonSavingKg} kg
              </div>
              <div className="text-[11px] sm:text-xs text-zinc-500 mt-0.5">Carbon saving</div>
            </div>
          </div>

          {/* Language Selector Section */}
          <div className="px-4 sm:px-5 py-4 border-b border-zinc-200 space-y-3 bg-zinc-50/50">
            <div className="text-xs sm:text-sm font-bold text-[#111827]">
              Try RailRoad in your language
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {LANGUAGES.map((lang) => {
                const isActive = activeLang === lang.id;
                return (
                  <button
                    key={lang.id}
                    type="button"
                    onClick={() => handleLanguageChange(lang.id)}
                    className={`px-3.5 py-2 rounded-full text-xs font-bold transition cursor-pointer ${
                      isActive
                        ? 'bg-[#111827] text-white shadow-2xs ring-1 ring-[#F97316]'
                        : 'bg-white text-[#111827] border border-zinc-200 hover:border-[#F97316] hover:bg-[#FFF7ED]'
                    }`}
                  >
                    {lang.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* My Details Menu List */}
          <div className="px-4 sm:px-5 pt-5 pb-3">
            <h3
              className="text-base sm:text-lg font-bold text-[#111827] mb-2"
              style={{ fontFamily: '"Red Hat Display", sans-serif' }}
            >
              My details
            </h3>

            <div className="divide-y divide-zinc-200/80">
              {/* Row 1: Bookings */}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenBookings();
                }}
                className="w-full py-3.5 flex items-center justify-between text-left hover:bg-zinc-50 rounded-xl px-2 -mx-2 transition cursor-pointer group"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <span className="w-9 h-9 rounded-xl bg-zinc-100 group-hover:bg-[#FFF7ED] text-[#111827] group-hover:text-[#F97316] flex items-center justify-center shrink-0 transition">
                    <ListBullets weight="bold" className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#111827] group-hover:text-[#F97316] transition">
                      Bookings
                    </div>
                    <div className="text-xs text-zinc-500 truncate">
                      {totalTrips} saved multi-modal rescue{' '}
                      {totalTrips === 1 ? 'journey' : 'journeys'}
                    </div>
                  </div>
                </div>
                <CaretRight
                  weight="bold"
                  className="w-4 h-4 text-zinc-400 group-hover:text-[#F97316] shrink-0 transition"
                />
              </button>

              {/* Row 2: Personal Information */}
              <div>
                <button
                  type="button"
                  onClick={() => setShowPersonalInfo((prev) => !prev)}
                  className="w-full py-3.5 flex items-center justify-between text-left hover:bg-zinc-50 rounded-xl px-2 -mx-2 transition cursor-pointer group"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-zinc-100 group-hover:bg-[#FFF7ED] text-[#111827] group-hover:text-[#F97316] flex items-center justify-center shrink-0 transition">
                      <User weight="bold" className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#111827] group-hover:text-[#F97316] transition">
                        Personal information
                      </div>
                      <div className="text-xs text-zinc-500 truncate">
                        Verified Google account &amp; session protection
                      </div>
                    </div>
                  </div>
                  <CaretRight
                    weight="bold"
                    className={`w-4 h-4 text-zinc-400 group-hover:text-[#F97316] shrink-0 transition-transform ${
                      showPersonalInfo ? 'rotate-90 text-[#F97316]' : ''
                    }`}
                  />
                </button>

                {showPersonalInfo && (
                  <div className="mb-3.5 p-3.5 rounded-2xl bg-zinc-50 border border-zinc-200 space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-zinc-500">Name</span>
                      <span className="font-bold text-[#111827] truncate">
                        {user.displayName || 'RailRoad Traveler'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-zinc-500">Email</span>
                      <span className="font-bold text-[#111827] truncate">{user.email}</span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-200">
                      <span className="inline-flex items-center gap-1 font-bold text-[#059669]">
                        <ShieldCheck weight="fill" className="w-4 h-4" />
                        <span>Tab-Scoped Session</span>
                      </span>
                      <span className="inline-flex items-center gap-1 text-zinc-600 font-semibold">
                        <CheckCircle weight="fill" className="w-3.5 h-3.5 text-[#059669]" />
                        <span>Auto-clears on tab close</span>
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Row 3: Train & Bus Rescue */}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigateSearch();
                }}
                className="w-full py-3.5 flex items-center justify-between text-left hover:bg-zinc-50 rounded-xl px-2 -mx-2 transition cursor-pointer group"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <span className="w-9 h-9 rounded-xl bg-zinc-100 group-hover:bg-[#FFF7ED] text-[#111827] group-hover:text-[#F97316] flex items-center justify-center shrink-0 transition">
                    <Train weight="duotone" className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#111827] group-hover:text-[#F97316] transition">
                      Train &amp; Bus Rescue Search
                    </div>
                    <div className="text-xs text-zinc-500 truncate">
                      Live IRCTC PRS + junction bus stitching
                    </div>
                  </div>
                </div>
                <CaretRight
                  weight="bold"
                  className="w-4 h-4 text-zinc-400 group-hover:text-[#F97316] shrink-0 transition"
                />
              </button>

              {/* Row 4: Bidirectional Flight + Bus */}
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigateFlightBus();
                }}
                className="w-full py-3.5 flex items-center justify-between text-left hover:bg-zinc-50 rounded-xl px-2 -mx-2 transition cursor-pointer group"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <span className="w-9 h-9 rounded-xl bg-zinc-100 group-hover:bg-[#FFF7ED] text-[#111827] group-hover:text-[#F97316] flex items-center justify-center shrink-0 transition">
                    <AirplaneTilt weight="duotone" className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#111827] group-hover:text-[#F97316] transition">
                      Bidirectional Flight + Bus
                    </div>
                    <div className="text-xs text-zinc-500 truncate">
                      Feeder bus to airport &amp; post-landing bus routes
                    </div>
                  </div>
                </div>
                <CaretRight
                  weight="bold"
                  className="w-4 h-4 text-zinc-400 group-hover:text-[#F97316] shrink-0 transition"
                />
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Sign-Out Footer */}
        <div className="p-4 border-t border-zinc-200 bg-zinc-50">
          <button
            type="button"
            onClick={onSignOut}
            className="w-full py-3 px-4 rounded-xl bg-[#111827] hover:bg-black text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition cursor-pointer"
          >
            <SignOut weight="bold" className="w-4 h-4 text-[#F97316]" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  );
}