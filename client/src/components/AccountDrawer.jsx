import { useState, useEffect } from 'react';
import {
  X,
  ListBullets,
  User,
  CaretRight,
  SignOut,
  Train,
  AirplaneTilt,
  ShieldCheck,
  CheckCircle,
  Clock,
  Calendar,
  WhatsappLogo,
  CopySimple,
  Sparkle,
  Ticket,
  MapPin
} from '@phosphor-icons/react';

const PASSENGER_STORAGE_KEY = 'railroad_quick_passenger_v1';
const PICKUP_STORAGE_KEY = 'railroad_pickup_contact_v1';
const OFFLINE_TRIPS_KEY = 'railroad_offline_saved_trips_v1';

const BERTH_PREFERENCES = [
  'Side Lower (SL)',
  'Lower Berth (LB)',
  'Window Seat',
  'Upper Berth (UB)',
  'No Preference'
];

function formatMemberSince(creationTime) {
  if (!creationTime) return 'Member since 2026';
  const dt = new Date(creationTime);
  if (Number.isNaN(dt.getTime())) return 'Member since 2026';
  const month = dt.toLocaleString('en-US', { month: 'short' });
  return `Member since ${month} ${dt.getFullYear()}`;
}

function getNextTatkalCountdownIst(nowMs) {
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  const istNow = new Date(nowMs + istOffsetMs);
  const year = istNow.getUTCFullYear();
  const month = istNow.getUTCMonth();
  const day = istNow.getUTCDate();

  const acTodayMs = Date.UTC(year, month, day, 10, 0, 0) - istOffsetMs;
  const nonAcTodayMs = Date.UTC(year, month, day, 11, 0, 0) - istOffsetMs;

  let targetMs = acTodayMs;
  let label = 'AC Tatkal (10:00 AM IST)';

  if (nowMs >= acTodayMs && nowMs < nonAcTodayMs) {
    targetMs = nonAcTodayMs;
    label = 'Non-AC Tatkal (11:00 AM IST)';
  } else if (nowMs >= nonAcTodayMs) {
    targetMs = Date.UTC(year, month, day + 1, 10, 0, 0) - istOffsetMs;
    label = 'Next AC Tatkal (10:00 AM IST)';
  }

  const diffSec = Math.max(0, Math.floor((targetMs - nowMs) / 1000));
  const hrs = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;

  return {
    label,
    targetMs,
    countdownText: `${String(hrs).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`
  };
}

function downloadTatkalIcsReminder(targetMs, nextTrip) {
  const alertStart = new Date(targetMs - 5 * 60 * 1000);
  const alertEnd = new Date(targetMs + 10 * 60 * 1000);
  const toIcsUtc = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');

  const routeNote = nextTrip
    ? `${nextTrip.originName} (${nextTrip.originCode}) to ${nextTrip.destinationName} (${nextTrip.destinationCode}) on ${nextTrip.travelDate}`
    : 'IRCTC Tatkal Booking Window';

  const icsContent = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//RailRoad Rescue//Tatkal Watchdog//EN',
    'BEGIN:VEVENT',
    `UID:railroad-tatkal-${Date.now()}@railroad.app`,
    `DTSTAMP:${toIcsUtc(new Date())}`,
    `DTSTART:${toIcsUtc(alertStart)}`,
    `DTEND:${toIcsUtc(alertEnd)}`,
    `SUMMARY:IRCTC Tatkal Opens Soon - ${routeNote}`,
    `DESCRIPTION:Log in to IRCTC 5 minutes early. Corridor: ${routeNote}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT2M',
    'ACTION:DISPLAY',
    'DESCRIPTION:IRCTC Tatkal opens in 2 minutes!',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n');

  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'RailRoad-Tatkal-Alert.ics';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function AccountDrawer({
  isOpen,
  onClose,
  user,
  savedTrips = [],
  onOpenBookings,
  onNavigateSearch,
  onNavigateFlightBus,
  onSignOut
}) {
  const [showPersonalInfo, setShowPersonalInfo] = useState(false);
  const [activeToolPanel, setActiveToolPanel] = useState(null); // 'PASSENGER' | 'PICKUP' | null
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [statusToast, setStatusToast] = useState('');

  const [passenger, setPassenger] = useState(() => {
    try {
      const raw = localStorage.getItem(PASSENGER_STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // Ignore storage errors
    }
    return {
      fullName: user?.displayName || '',
      age: '',
      gender: 'Male',
      berth: 'Side Lower (SL)'
    };
  });

  const [pickupContact, setPickupContact] = useState(() => {
    try {
      const raw = localStorage.getItem(PICKUP_STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // Ignore storage errors
    }
    return {
      name: '',
      phone: ''
    };
  });

  useEffect(() => {
    if (!isOpen) return undefined;
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [isOpen]);

  useEffect(() => {
    if (Array.isArray(savedTrips) && savedTrips.length > 0) {
      try {
        localStorage.setItem(OFFLINE_TRIPS_KEY, JSON.stringify(savedTrips));
      } catch {
        // Ignore storage quota errors
      }
    }
  }, [savedTrips]);

  if (!isOpen || !user) return null;

  const totalTrips = savedTrips.length;
  const totalKm = savedTrips.reduce((sum, trip) => {
    const explicitKm = Number(trip.distanceKm) || 0;
    if (explicitKm > 0) return sum + explicitKm;
    const estKm = Math.round(((Number(trip.totalDurationMinutes) || 0) / 60) * 54);
    return sum + estKm;
  }, 0);
  const carbonSavingKg = (totalKm * 0.106).toFixed(2);

  const tatkalInfo = getNextTatkalCountdownIst(nowMs);
  const nextSavedTrip = savedTrips[0] || null;

  function triggerToast(msg) {
    setStatusToast(msg);
    setTimeout(() => setStatusToast(''), 3200);
  }

  function handleSavePassenger(e) {
    e.preventDefault();
    try {
      localStorage.setItem(PASSENGER_STORAGE_KEY, JSON.stringify(passenger));
      triggerToast('Quick-checkout passenger details saved');
    } catch {
      triggerToast('Could not save to browser storage');
    }
  }

  async function handleCopyPassenger() {
    const summary = [
      `Passenger: ${passenger.fullName || user.displayName || 'Traveler'}`,
      passenger.age ? `Age: ${passenger.age}` : null,
      `Gender: ${passenger.gender}`,
      `Preference: ${passenger.berth}`
    ]
      .filter(Boolean)
      .join(' | ');

    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(summary).catch(() => {});
    }
    triggerToast('Copied passenger & berth preference!');
  }

  function handleSavePickup(e) {
    e.preventDefault();
    try {
      localStorage.setItem(PICKUP_STORAGE_KEY, JSON.stringify(pickupContact));
      triggerToast('Pickup contact saved');
    } catch {
      triggerToast('Could not save pickup contact');
    }
  }

  function handleSendPickupWhatsApp() {
    const cleanDigits = String(pickupContact.phone || '').replace(/\D/g, '');
    const formattedPhone =
      cleanDigits.length === 10 ? `91${cleanDigits}` : cleanDigits;

    const tripLine = nextSavedTrip
      ? (() => {
          const legs = (nextSavedTrip.legs || []).filter((l) => l.mode !== 'TRANSFER');
          const lastLeg = legs[legs.length - 1];
          return `Hi ${pickupContact.name || 'there'}, sharing my RailRoad arrival plan:\n• Route: ${nextSavedTrip.originName} → ${nextSavedTrip.destinationName} (${nextSavedTrip.travelDate})\n• Final Leg: ${lastLeg?.operatorOrTrainName || 'Transit'} (${lastLeg?.identifier || ''})\n• Arrival: ${lastLeg?.arrivalTime || 'Scheduled'} at ${lastLeg?.toName || nextSavedTrip.destinationName}`;
        })()
      : `Hi ${pickupContact.name || 'there'}, I'll share my live RailRoad arrival ETA here once my route is locked in!`;

    const waUrl = formattedPhone
      ? `https://wa.me/${formattedPhone}?text=${encodeURIComponent(tripLine)}`
      : `https://wa.me/?text=${encodeURIComponent(tripLine)}`;

    window.open(waUrl, '_blank', 'noopener,noreferrer');
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs">
      <div className="w-full max-w-md bg-white h-full shadow-2xl border-l border-zinc-200 flex flex-col overflow-hidden animate-slide-in">
        {/* Top Drawer Header */}
        <div className="px-4 sm:px-5 py-4 flex items-center justify-between border-b border-zinc-200 bg-white">
          <div className="flex items-center gap-2">
            <h2
              className="text-lg font-bold text-[#111827]"
              style={{ fontFamily: '"Red Hat Display", sans-serif' }}
            >
              Account
            </h2>
            {totalTrips > 0 && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#ECFDF5] text-[#059669] border border-emerald-200">
                <CheckCircle weight="fill" className="w-3 h-3" />
                <span>Offline Vault Ready</span>
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Account Drawer"
            className="p-1.5 rounded-full text-zinc-600 hover:text-[#111827] hover:bg-zinc-100 transition cursor-pointer"
          >
            <X weight="bold" className="w-5 h-5" />
          </button>
        </div>

        {statusToast && (
          <div className="px-4 py-2 bg-[#FFF7ED] border-b border-[#FED7AA] text-xs font-bold text-[#C2410C] flex items-center gap-2">
            <CheckCircle weight="fill" className="w-4 h-4 text-[#F97316] shrink-0" />
            <span>{statusToast}</span>
          </div>
        )}

        <div className="flex-1 overflow-y-auto">
          {/* Jet-Black & Vibrant Orange Profile Banner Card */}
          <div className="relative overflow-hidden bg-gradient-to-r from-[#09090B] via-[#111827] to-[#EA580C] px-4 sm:px-5 pt-6 pb-5 text-white">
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

          {/* Live IRCTC Tatkal Window Watchdog */}
          <div className="px-4 sm:px-5 py-3.5 border-b border-zinc-200 bg-gradient-to-r from-[#FFF7ED] via-white to-[#FFF7ED]/70">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#C2410C]">
                  <Clock weight="fill" className="w-3.5 h-3.5 text-[#F97316] shrink-0" />
                  <span className="truncate">{tatkalInfo.label}</span>
                </div>
                <div
                  className="text-base sm:text-lg font-extrabold text-[#111827] tabular-nums mt-0.5"
                  style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                >
                  {tatkalInfo.countdownText}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  downloadTatkalIcsReminder(tatkalInfo.targetMs, nextSavedTrip);
                  triggerToast('Downloaded Tatkal calendar reminder (.ics)');
                }}
                className="px-3 py-2 rounded-xl bg-[#111827] hover:bg-black text-white text-xs font-bold flex items-center gap-1.5 shadow-2xs shrink-0 cursor-pointer"
              >
                <Calendar weight="bold" className="w-3.5 h-3.5 text-[#F97316]" />
                <span>Add Alert</span>
              </button>
            </div>
          </div>

          {/* My Details & Travel Rescue Toolkit */}
          <div className="px-4 sm:px-5 pt-4 pb-3">
            <h3
              className="text-base sm:text-lg font-bold text-[#111827] mb-1.5"
              style={{ fontFamily: '"Red Hat Display", sans-serif' }}
            >
              My details &amp; rescue toolkit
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

              {/* Row 2: Quick-Checkout Passenger & Berth Preference */}
              <div>
                <button
                  type="button"
                  onClick={() =>
                    setActiveToolPanel((prev) => (prev === 'PASSENGER' ? null : 'PASSENGER'))
                  }
                  className="w-full py-3.5 flex items-center justify-between text-left hover:bg-zinc-50 rounded-xl px-2 -mx-2 transition cursor-pointer group"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-zinc-100 group-hover:bg-[#FFF7ED] text-[#111827] group-hover:text-[#F97316] flex items-center justify-center shrink-0 transition">
                      <Ticket weight="duotone" className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#111827] group-hover:text-[#F97316] transition">
                        Quick-Checkout Passenger Card
                      </div>
                      <div className="text-xs text-zinc-500 truncate">
                        {passenger.fullName || 'Save name, age & berth'} · {passenger.berth}
                      </div>
                    </div>
                  </div>
                  <CaretRight
                    weight="bold"
                    className={`w-4 h-4 text-zinc-400 group-hover:text-[#F97316] shrink-0 transition-transform ${
                      activeToolPanel === 'PASSENGER' ? 'rotate-90 text-[#F97316]' : ''
                    }`}
                  />
                </button>

                {activeToolPanel === 'PASSENGER' && (
                  <form
                    onSubmit={handleSavePassenger}
                    className="mb-3.5 p-3.5 rounded-2xl bg-zinc-50 border border-zinc-200 space-y-2.5 text-xs"
                  >
                    <div className="grid grid-cols-12 gap-2">
                      <input
                        type="text"
                        value={passenger.fullName}
                        onChange={(e) =>
                          setPassenger((p) => ({ ...p, fullName: e.target.value }))
                        }
                        placeholder="Full Name (as on ID)"
                        className="col-span-8 px-3 py-2 rounded-xl bg-white border border-zinc-200 font-semibold text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                      />
                      <input
                        type="number"
                        min="1"
                        max="120"
                        value={passenger.age}
                        onChange={(e) =>
                          setPassenger((p) => ({ ...p, age: e.target.value }))
                        }
                        placeholder="Age"
                        className="col-span-4 px-3 py-2 rounded-xl bg-white border border-zinc-200 font-semibold text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={passenger.gender}
                        onChange={(e) =>
                          setPassenger((p) => ({ ...p, gender: e.target.value }))
                        }
                        className="px-3 py-2 rounded-xl bg-white border border-zinc-200 font-semibold text-[#111827] focus:outline-none"
                      >
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other</option>
                      </select>

                      <select
                        value={passenger.berth}
                        onChange={(e) =>
                          setPassenger((p) => ({ ...p, berth: e.target.value }))
                        }
                        className="px-3 py-2 rounded-xl bg-white border border-zinc-200 font-semibold text-[#111827] focus:outline-none"
                      >
                        {BERTH_PREFERENCES.map((b) => (
                          <option key={b} value={b}>
                            {b}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="submit"
                        className="flex-1 py-2 px-3 rounded-xl bg-[#F97316] hover:bg-[#EA580C] text-white font-bold transition cursor-pointer"
                      >
                        Save Details
                      </button>
                      <button
                        type="button"
                        onClick={handleCopyPassenger}
                        className="py-2 px-3 rounded-xl bg-white hover:bg-zinc-100 text-[#111827] border border-zinc-200 font-bold flex items-center gap-1 transition cursor-pointer"
                      >
                        <CopySimple weight="bold" className="w-3.5 h-3.5 text-[#F97316]" />
                        <span>Copy</span>
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Row 3: Trusted Pickup Contact & 1-Tap WhatsApp ETA */}
              <div>
                <button
                  type="button"
                  onClick={() =>
                    setActiveToolPanel((prev) => (prev === 'PICKUP' ? null : 'PICKUP'))
                  }
                  className="w-full py-3.5 flex items-center justify-between text-left hover:bg-zinc-50 rounded-xl px-2 -mx-2 transition cursor-pointer group"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-zinc-100 group-hover:bg-[#ECFDF5] text-[#111827] group-hover:text-[#059669] flex items-center justify-center shrink-0 transition">
                      <MapPin weight="duotone" className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#111827] group-hover:text-[#059669] transition">
                        Station / Airport Pickup Alert
                      </div>
                      <div className="text-xs text-zinc-500 truncate">
                        {pickupContact.name
                          ? `1-tap WhatsApp ETA to ${pickupContact.name}`
                          : 'Save family or driver contact for arrival ETA'}
                      </div>
                    </div>
                  </div>
                  <CaretRight
                    weight="bold"
                    className={`w-4 h-4 text-zinc-400 group-hover:text-[#059669] shrink-0 transition-transform ${
                      activeToolPanel === 'PICKUP' ? 'rotate-90 text-[#059669]' : ''
                    }`}
                  />
                </button>

                {activeToolPanel === 'PICKUP' && (
                  <form
                    onSubmit={handleSavePickup}
                    className="mb-3.5 p-3.5 rounded-2xl bg-zinc-50 border border-zinc-200 space-y-2.5 text-xs"
                  >
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={pickupContact.name}
                        onChange={(e) =>
                          setPickupContact((p) => ({ ...p, name: e.target.value }))
                        }
                        placeholder="Contact Name (e.g. Dad)"
                        className="px-3 py-2 rounded-xl bg-white border border-zinc-200 font-semibold text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#059669]"
                      />
                      <input
                        type="tel"
                        value={pickupContact.phone}
                        onChange={(e) =>
                          setPickupContact((p) => ({ ...p, phone: e.target.value }))
                        }
                        placeholder="WhatsApp No. (10 digits)"
                        className="px-3 py-2 rounded-xl bg-white border border-zinc-200 font-semibold text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#059669]"
                      />
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="submit"
                        className="px-3.5 py-2 rounded-xl bg-[#111827] hover:bg-black text-white font-bold transition cursor-pointer"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={handleSendPickupWhatsApp}
                        className="flex-1 py-2 px-3 rounded-xl bg-[#059669] hover:bg-emerald-500 text-white font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
                      >
                        <WhatsappLogo weight="fill" className="w-4 h-4" />
                        <span>Send Pickup ETA</span>
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Row 4: Personal Information */}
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

              {/* Row 5: Train & Bus Rescue */}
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

              {/* Row 6: Bidirectional Flight + Bus */}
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