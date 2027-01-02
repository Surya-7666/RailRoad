import { useState, useEffect, useCallback } from 'react';
import {
  Ticket,
  MagnifyingGlass,
  Sparkle,
  CheckCircle,
  WarningCircle,
  Clock,
  ArrowsClockwise,
  ArrowRight,
  Train,
  X,
  Trash,
  BookmarkSimple,
  CalendarBlank,
  NavigationArrow,
  MapPin
} from '@phosphor-icons/react';
import { fetchPnrStatus, fetchTrainLiveAndCoachPosition } from '../services/api';

const SAVED_PASSES_KEY = 'railroad_active_pnr_passes_v1';
const PASS_SYNC_EVENT = 'railroad:pnr-passes-updated';
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
// Keep pass active until 8:00 PM IST the day after travelDate so overnight trains stay visible through arrival
const PASS_RETENTION_AFTER_START_MS = 44 * 60 * 60 * 1000;

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatSafeDisplayDate(isoDate, fallbackText = '') {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoDate || '').trim());
  if (!match) return fallbackText || isoDate || '';
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const utcDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${WEEKDAYS[utcDay]}, ${String(d).padStart(2, '0')} ${MONTHS[m - 1]}`;
}

function getPassExpiryTimestampMs(travelDateIso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(travelDateIso || '').trim());
  if (!match) return Date.now() + 24 * 60 * 60 * 1000;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const journeyMidnightIstInUtcMs = Date.UTC(y, m - 1, d, 0, 0, 0) - IST_OFFSET_MS;
  return journeyMidnightIstInUtcMs + PASS_RETENTION_AFTER_START_MS;
}

function isPassExpired(pass) {
  if (!pass || !pass.pnr) return true;
  const expiryMs = getPassExpiryTimestampMs(pass.travelDate);
  return Date.now() > expiryMs;
}

function readActivePassesFromStorage() {
  try {
    const raw = window.localStorage.getItem(SAVED_PASSES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid = parsed.filter((item) => !isPassExpired(item));
    if (valid.length !== parsed.length) {
      window.localStorage.setItem(SAVED_PASSES_KEY, JSON.stringify(valid));
    }
    return valid;
  } catch {
    return [];
  }
}

function writeActivePassesToStorage(passes) {
  try {
    const valid = passes.filter((item) => !isPassExpired(item)).slice(0, 6);
    window.localStorage.setItem(SAVED_PASSES_KEY, JSON.stringify(valid));
    window.dispatchEvent(new Event(PASS_SYNC_EVENT));
    return valid;
  } catch {
    return passes;
  }
}

function getPassengerBadgeStyle(passenger) {
  if (passenger.isConfirmed) {
    return 'bg-[#ECFDF5] text-[#059669] border-emerald-200';
  }
  if (passenger.isRac) {
    return 'bg-[#FFF7ED] text-[#C2410C] border-[#FED7AA]';
  }
  return 'bg-red-50 text-red-700 border-red-200';
}

function formatPassengerSeatLabel(p) {
  if (p.seatLabel) return p.seatLabel;
  if (p.coach && p.berthNumber) {
    return p.berth ? `${p.coach} / ${p.berthNumber} (${p.berth})` : `${p.coach} / ${p.berthNumber}`;
  }
  if (p.coach) return `Coach ${p.coach}`;
  if (p.berthNumber) return p.berth ? `Seat ${p.berthNumber} (${p.berth})` : `Seat ${p.berthNumber}`;
  return '';
}

function PnrTicketCard({
  pnrData,
  isSavedPass = false,
  refreshing = false,
  liveCoachInfo = null,
  loadingLiveCoach = false,
  liveCoachError = '',
  onRefresh,
  onRemove,
  onRescue,
  onTrackLiveCoach
}) {
  const shownDate = formatSafeDisplayDate(pnrData.travelDate, pnrData.displayDate);

  const showMaskedSeatHint =
    pnrData.chartPrepared &&
    Array.isArray(pnrData.passengers) &&
    pnrData.passengers.some((p) => p.isConfirmed) &&
    !pnrData.passengers.some((p) => Boolean(formatPassengerSeatLabel(p)));

  const uniqueCoaches = [
    ...new Set((pnrData.passengers || []).map((p) => p.coach).filter(Boolean))
  ];

  return (
    <div
      className={`rounded-2xl border p-3 sm:p-4 space-y-3 animate-slide-in ${
        pnrData.needsRescue
          ? 'bg-gradient-to-r from-[#FFF7ED] via-white to-red-50/40 border-[#FDBA74]'
          : 'bg-zinc-50/90 border-zinc-200'
      }`}
    >
      {/* Top Boarding Pass Strip: Single aligned row on mobile & desktop */}
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-dashed border-zinc-300">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className="px-2 py-1 rounded-lg text-[11px] font-bold bg-white border border-zinc-200 text-[#111827] tracking-wider whitespace-nowrap"
            style={{ fontFamily: '"Spline Sans Mono", monospace' }}
          >
            PNR {pnrData.pnr}
          </span>
          {isSavedPass && (
            <span
              title="Saved locally — auto-clears after trip"
              className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap"
            >
              <BookmarkSimple weight="fill" className="w-3 h-3" />
              Saved Pass
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span
            className={`px-2.5 py-1 rounded-full text-[10px] sm:text-[11px] font-bold border whitespace-nowrap ${
              pnrData.chartPrepared
                ? 'bg-[#111827] text-white border-[#111827]'
                : 'bg-white text-zinc-700 border-zinc-200'
            }`}
          >
            {pnrData.chartStatus}
          </span>

          <button
            type="button"
            disabled={refreshing}
            onClick={() => onRefresh(pnrData.pnr)}
            title="Refresh live PNR status"
            aria-label="Refresh live PNR status"
            className="w-7 h-7 rounded-full bg-white border border-zinc-200 hover:border-[#F97316] text-[#111827] flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-50"
          >
            <ArrowsClockwise
              weight="bold"
              className={`w-3.5 h-3.5 text-[#F97316] ${refreshing ? 'animate-spin' : ''}`}
            />
          </button>

          {isSavedPass && onRemove && (
            <button
              type="button"
              onClick={() => onRemove(pnrData.pnr)}
              title="Remove saved pass"
              aria-label={`Remove saved PNR ${pnrData.pnr}`}
              className="w-7 h-7 rounded-full bg-white border border-zinc-200 hover:border-red-300 hover:bg-red-50 text-zinc-500 hover:text-red-600 flex items-center justify-center shrink-0 cursor-pointer transition"
            >
              <Trash weight="bold" className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Train, Corridor & Date Block */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <span
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold bg-[#111827] text-white whitespace-nowrap"
            style={{ fontFamily: '"Spline Sans Mono", monospace' }}
          >
            <Train weight="fill" className="w-3 h-3 text-[#F97316]" />
            {pnrData.trainNo}
          </span>
          <span className="text-xs sm:text-sm font-extrabold text-[#111827] leading-tight">
            {pnrData.trainName}
          </span>
          {pnrData.classCode && (
            <span
              className="px-2 py-0.5 rounded-md text-[10px] sm:text-[11px] font-bold bg-white border border-zinc-200 text-zinc-700 whitespace-nowrap"
              style={{ fontFamily: '"Spline Sans Mono", monospace' }}
            >
              {pnrData.classCode} • {pnrData.quota}
            </span>
          )}
        </div>

        {/* Route line */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-600 leading-snug">
          <strong className="text-[#111827]">
            {pnrData.from?.name} ({pnrData.from?.code})
          </strong>
          <ArrowRight weight="bold" className="w-3 h-3 text-[#F97316] shrink-0" />
          <strong className="text-[#111827]">
            {pnrData.to?.name} ({pnrData.to?.code})
          </strong>
        </div>

        {/* Date + Mobile Saved Pass Tag + Live Delay & Coach Position Trigger */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-[#FFF7ED] text-[#EA580C] border border-[#FED7AA]">
              <CalendarBlank weight="bold" className="w-3 h-3" />
              {shownDate}
            </span>
            {isSavedPass && (
              <span className="inline-flex sm:hidden items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <BookmarkSimple weight="fill" className="w-2.5 h-2.5" />
                Auto-clears
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={loadingLiveCoach}
            onClick={() => onTrackLiveCoach(pnrData, uniqueCoaches, Boolean(liveCoachInfo))}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white hover:bg-zinc-100 border border-zinc-200 hover:border-[#F97316] text-[11px] font-bold text-[#111827] transition cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <NavigationArrow
              weight="fill"
              className={`w-3 h-3 text-[#F97316] ${loadingLiveCoach ? 'animate-pulse' : ''}`}
            />
            <span>
              {loadingLiveCoach
                ? 'Checking Live...'
                : liveCoachInfo
                  ? 'Refresh Live & Coach Pos'
                  : 'Live Delay & Coach Pos'}
            </span>
          </button>
        </div>
      </div>

      {/* Live Running Delay & Coach Position Strip */}
      {liveCoachError && (
        <div className="p-2 rounded-xl bg-red-50 border border-red-200 text-[11px] font-semibold text-red-700">
          {liveCoachError}
        </div>
      )}

      {liveCoachInfo && (
        <div className="rounded-xl bg-white border border-zinc-200 p-2.5 sm:p-3 space-y-2">
          {/* Live GPS Delay Row */}
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#111827]">
              <MapPin weight="fill" className="w-3.5 h-3.5 text-[#F97316] shrink-0" />
              <span>
                {liveCoachInfo.liveStatus?.available
                  ? liveCoachInfo.liveStatus.currentStation || 'Live Running Status'
                  : 'Live GPS Status'}
              </span>
            </div>

            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                !liveCoachInfo.liveStatus?.available
                  ? 'bg-zinc-100 text-zinc-600 border-zinc-200'
                  : liveCoachInfo.liveStatus.isDelayed
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200'
              }`}
              style={{ fontFamily: '"Spline Sans Mono", monospace' }}
            >
              {liveCoachInfo.liveStatus?.delayStr || 'Status Unavailable'}
            </span>
          </div>

          {liveCoachInfo.liveStatus?.available &&
            liveCoachInfo.liveStatus.boardingExpectedTime && (
              <p className="text-[11px] text-zinc-600">
                Expected at <strong className="text-[#111827]">{pnrData.from?.code}</strong>:{' '}
                <strong
                  className="text-[#111827]"
                  style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                >
                  {liveCoachInfo.liveStatus.boardingExpectedTime}
                </strong>
              </p>
            )}

          {/* Coach Position Badges */}
          {Array.isArray(liveCoachInfo.coachPositions) &&
            liveCoachInfo.coachPositions.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-dashed border-zinc-200">
                {liveCoachInfo.coachPositions.map((cp) => (
                  <span
                    key={cp.coach}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                      cp.position
                        ? 'bg-[#FFF7ED] text-[#C2410C] border-[#FED7AA]'
                        : 'bg-zinc-50 text-zinc-600 border-zinc-200'
                    }`}
                    style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                  >
                    {cp.label}
                  </span>
                ))}
              </div>
            )}
        </div>
      )}

      {/* Passenger Status + Coach/Seat Pills: Full-width aligned rows on mobile, inline pills on desktop */}
      <div className="space-y-1.5">
        <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2">
          {(pnrData.passengers || []).map((p) => {
            const seatText = formatPassengerSeatLabel(p);
            return (
              <div
                key={p.number}
                className={`w-full sm:w-auto flex sm:inline-flex items-center justify-between sm:justify-start gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold ${getPassengerBadgeStyle(
                  p
                )}`}
              >
                <div className="inline-flex items-center gap-1.5">
                  {p.isConfirmed ? (
                    <CheckCircle weight="fill" className="w-3.5 h-3.5 shrink-0" />
                  ) : p.isRac ? (
                    <Clock weight="fill" className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <WarningCircle weight="fill" className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>P{p.number}:</span>
                  <span style={{ fontFamily: '"Spline Sans Mono", monospace' }}>
                    {p.currentStatus}
                  </span>
                </div>

                {seatText && (
                  <span
                    className="px-2 py-0.5 rounded-md bg-white text-[#111827] border border-emerald-200 text-[11px] whitespace-nowrap"
                    style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                  >
                    {seatText}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {showMaskedSeatHint && (
          <p className="text-[11px] text-zinc-500">
            Coach &amp; berth numbers are masked by Indian Railways public PRS — check your IRCTC SMS or ticket PDF for exact seat numbers.
          </p>
        )}
      </div>

      {/* Rescue Trigger Bar — shown only when Waitlisted or RAC */}
      {pnrData.needsRescue && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2.5 border-t border-zinc-200/80">
          <p className="text-xs font-semibold text-[#111827]">{pnrData.rescueReason}</p>

          <button
            type="button"
            onClick={() => onRescue(pnrData)}
            className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shrink-0 transition cursor-pointer bg-[#F97316] hover:bg-[#EA580C] text-white shadow-xs"
          >
            <Sparkle weight="fill" className="w-4 h-4 shrink-0" />
            <span>
              Launch Backup Rail + Bus Plan ({pnrData.from?.code} → {pnrData.to?.code})
            </span>
          </button>
        </div>
      )}
    </div>
  );
}

export default function PnrRescueRadar({ onRescuePnr }) {
  const [pnrInput, setPnrInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [refreshingPnr, setRefreshingPnr] = useState('');
  const [error, setError] = useState('');
  const [activePnrResult, setActivePnrResult] = useState(null);
  const [savedPasses, setSavedPasses] = useState(() => readActivePassesFromStorage());
  const [liveCoachByPnr, setLiveCoachByPnr] = useState({});
  const [loadingLivePnr, setLoadingLivePnr] = useState('');
  const [liveCoachErrorByPnr, setLiveCoachErrorByPnr] = useState({});

  const syncSavedPasses = useCallback(() => {
    setSavedPasses(readActivePassesFromStorage());
  }, []);

  useEffect(() => {
    window.addEventListener(PASS_SYNC_EVENT, syncSavedPasses);
    window.addEventListener('storage', syncSavedPasses);
    const cleanupTimer = window.setInterval(syncSavedPasses, 60 * 1000);
    return () => {
      window.removeEventListener(PASS_SYNC_EVENT, syncSavedPasses);
      window.removeEventListener('storage', syncSavedPasses);
      window.clearInterval(cleanupTimer);
    };
  }, [syncSavedPasses]);

  const upsertSavedPass = useCallback((pnrData) => {
    if (!pnrData || !pnrData.pnr || isPassExpired(pnrData)) return;
    const current = readActivePassesFromStorage();
    const filtered = current.filter((item) => item.pnr !== pnrData.pnr);
    const next = writeActivePassesToStorage([
      { ...pnrData, savedAt: new Date().toISOString() },
      ...filtered
    ]);
    setSavedPasses(next);
  }, []);

  const handleRemovePass = useCallback((pnrToRemove) => {
    const current = readActivePassesFromStorage();
    const next = writeActivePassesToStorage(
      current.filter((item) => item.pnr !== pnrToRemove)
    );
    setSavedPasses(next);
    setActivePnrResult((prev) => (prev?.pnr === pnrToRemove ? null : prev));
  }, []);

  const handleTrackLiveCoach = useCallback(
    async (pnrData, coaches = [], forceRefresh = false) => {
      if (!pnrData?.pnr || !pnrData?.trainNo) return;
      const pnrKey = pnrData.pnr;
      setLoadingLivePnr(pnrKey);
      setLiveCoachErrorByPnr((prev) => ({ ...prev, [pnrKey]: '' }));

      try {
        const result = await fetchTrainLiveAndCoachPosition({
          trainNo: pnrData.trainNo,
          boardingStation: pnrData.from?.code || '',
          travelDate: pnrData.travelDate || '',
          coaches,
          forceRefresh
        });
        setLiveCoachByPnr((prev) => ({ ...prev, [pnrKey]: result }));
      } catch (err) {
        setLiveCoachErrorByPnr((prev) => ({
          ...prev,
          [pnrKey]: err.message || 'Could not load live train & coach position.'
        }));
      } finally {
        setLoadingLivePnr('');
      }
    },
    []
  );

  async function handleCheckPnr(e, forceRefresh = false, overrideDigits = '') {
    if (e) e.preventDefault();
    const digits = (overrideDigits || pnrInput).replace(/\D/g, '');
    if (digits.length !== 10) {
      setError('Enter a 10-digit Indian Railways PNR number.');
      return;
    }

    if (overrideDigits) {
      setRefreshingPnr(digits);
    } else {
      setLoading(true);
    }
    setError('');

    try {
      const data = await fetchPnrStatus(digits, { forceRefresh });
      setActivePnrResult(data);
      upsertSavedPass(data);
      if (liveCoachByPnr[digits]) {
        const coaches = [
          ...new Set((data.passengers || []).map((p) => p.coach).filter(Boolean))
        ];
        handleTrackLiveCoach(data, coaches, forceRefresh);
      }
    } catch (err) {
      setError(err.message || 'Could not fetch PNR status.');
      if (!overrideDigits) {
        setActivePnrResult(null);
      }
    } finally {
      setLoading(false);
      setRefreshingPnr('');
    }
  }

  function handleTriggerRescue(pnrData) {
    if (!pnrData || !onRescuePnr) return;
    onRescuePnr({
      origin: pnrData.from,
      destination: pnrData.to,
      travelDate: pnrData.travelDate,
      preferredTab: 'STITCHED_RESCUE'
    });
  }

  // Merge active result with saved passes without duplicating the same PNR card
  const displayedPasses = (() => {
    const list = [];
    const seen = new Set();
    if (activePnrResult && !isPassExpired(activePnrResult)) {
      list.push(activePnrResult);
      seen.add(activePnrResult.pnr);
    }
    for (const saved of savedPasses) {
      if (!seen.has(saved.pnr) && !isPassExpired(saved)) {
        list.push(saved);
        seen.add(saved.pnr);
      }
    }
    return list;
  })();

  return (
    <div className="bg-white/95 backdrop-blur-xs rounded-2xl sm:rounded-3xl border border-zinc-200 shadow-sm p-3.5 sm:p-5 space-y-3.5">
      {/* Compact Header + Inline PNR Form */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-2.5 pr-6 sm:pr-0">
          <div className="w-9 h-9 rounded-xl bg-[#111827] text-[#F97316] flex items-center justify-center shrink-0">
            <Ticket weight="duotone" className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <h3
                className="text-sm sm:text-base font-extrabold text-[#111827]"
                style={{ fontFamily: '"Red Hat Display", sans-serif' }}
              >
                PNR Waitlist Rescue Radar
              </h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FFF7ED] text-[#C2410C] border border-[#FED7AA] whitespace-nowrap">
                Auto-Saves Pass
              </span>
            </div>
            <p className="text-[11px] sm:text-xs text-zinc-500 mt-0.5 leading-relaxed">
              Check any 10-digit PNR — it saves as a quick boarding pass until your journey finishes, and builds a backup Rail + Bus route if Waitlisted.
            </p>
          </div>
        </div>

        <form onSubmit={(e) => handleCheckPnr(e, false)} className="flex items-center gap-2 w-full lg:w-auto">
          <div className="relative flex-1 min-w-0 lg:w-56">
            <input
              type="text"
              inputMode="numeric"
              maxLength={10}
              value={pnrInput}
              onChange={(e) => {
                setPnrInput(e.target.value.replace(/\D/g, '').slice(0, 10));
                if (error) setError('');
              }}
              placeholder="Enter 10-digit PNR..."
              className="w-full h-10 pl-3 pr-8 rounded-xl border border-zinc-300 focus:border-[#F97316] focus:ring-2 focus:ring-[#F97316]/20 outline-none text-xs sm:text-sm font-bold text-[#111827] tracking-wider"
              style={{ fontFamily: '"Spline Sans Mono", monospace' }}
            />
            {pnrInput && (
              <button
                type="button"
                onClick={() => {
                  setPnrInput('');
                  setError('');
                }}
                aria-label="Clear PNR input"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 cursor-pointer"
              >
                <X weight="bold" className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={loading || pnrInput.length !== 10}
            className="h-10 px-3.5 sm:px-4 rounded-xl bg-[#111827] hover:bg-black disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 whitespace-nowrap transition cursor-pointer"
          >
            <MagnifyingGlass weight="bold" className="w-3.5 h-3.5 text-[#F97316]" />
            <span>{loading ? 'Checking...' : 'Check PNR'}</span>
          </button>
        </form>
      </div>

      {error && (
        <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700 flex items-center gap-2">
          <WarningCircle weight="fill" className="w-4 h-4 text-red-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Saved / Active PNR Boarding Pass Cards */}
      {displayedPasses.length > 0 && (
        <div className="space-y-3">
          {displayedPasses.map((pass) => (
            <PnrTicketCard
              key={pass.pnr}
              pnrData={pass}
              isSavedPass={savedPasses.some((s) => s.pnr === pass.pnr)}
              refreshing={refreshingPnr === pass.pnr || (loading && activePnrResult?.pnr === pass.pnr)}
              liveCoachInfo={liveCoachByPnr[pass.pnr] || null}
              loadingLiveCoach={loadingLivePnr === pass.pnr}
              liveCoachError={liveCoachErrorByPnr[pass.pnr] || ''}
              onRefresh={(pnrDigits) => handleCheckPnr(null, true, pnrDigits)}
              onRemove={handleRemovePass}
              onRescue={handleTriggerRescue}
              onTrackLiveCoach={handleTrackLiveCoach}
            />
          ))}
        </div>
      )}
    </div>
  );
}