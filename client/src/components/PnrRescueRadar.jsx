import { useState } from 'react';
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
  X
} from '@phosphor-icons/react';
import { fetchPnrStatus } from '../services/api';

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

export default function PnrRescueRadar({ onRescuePnr }) {
  const [pnrInput, setPnrInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [pnrResult, setPnrResult] = useState(null);

  async function handleCheckPnr(e, forceRefresh = false) {
    if (e) e.preventDefault();
    const digits = pnrInput.replace(/\D/g, '');
    if (digits.length !== 10) {
      setError('Enter a 10-digit Indian Railways PNR number.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const data = await fetchPnrStatus(digits, { forceRefresh });
      setPnrResult(data);
    } catch (err) {
      setError(err.message || 'Could not fetch PNR status.');
      setPnrResult(null);
    } finally {
      setLoading(false);
    }
  }

  function handleTriggerRescue() {
    if (!pnrResult || !onRescuePnr) return;
    onRescuePnr({
      origin: pnrResult.from,
      destination: pnrResult.to,
      travelDate: pnrResult.travelDate,
      preferredTab: 'STITCHED_RESCUE'
    });
  }

  const shownDate = pnrResult
    ? formatSafeDisplayDate(pnrResult.travelDate, pnrResult.displayDate)
    : '';

  const showMaskedSeatHint =
    pnrResult &&
    pnrResult.chartPrepared &&
    pnrResult.passengers.some((p) => p.isConfirmed) &&
    !pnrResult.passengers.some((p) => Boolean(formatPassengerSeatLabel(p)));

  return (
    <div className="bg-white/95 backdrop-blur-xs rounded-2xl sm:rounded-3xl border border-zinc-200 shadow-sm p-3.5 sm:p-5 space-y-3">
      {/* Compact Header + Inline PNR Form */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#111827] text-[#F97316] flex items-center justify-center shrink-0">
            <Ticket weight="duotone" className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3
                className="text-sm sm:text-base font-extrabold text-[#111827]"
                style={{ fontFamily: '"Red Hat Display", sans-serif' }}
              >
                PNR Waitlist Rescue Radar
              </h3>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FFF7ED] text-[#C2410C] border border-[#FED7AA]">
                1-Tap Backup
              </span>
            </div>
            <p className="text-xs text-zinc-500">
              Paste a 10-digit PNR to check live charting, coach/berth status &amp; auto-build a backup Rail + Bus route if Waitlisted.
            </p>
          </div>
        </div>

        <form onSubmit={(e) => handleCheckPnr(e, false)} className="flex items-center gap-2 w-full lg:w-auto">
          <div className="relative flex-1 lg:w-56">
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
              className="w-full h-10 pl-3.5 pr-8 rounded-xl border border-zinc-300 focus:border-[#F97316] focus:ring-2 focus:ring-[#F97316]/20 outline-none text-xs sm:text-sm font-bold text-[#111827] tracking-wider"
              style={{ fontFamily: '"Spline Sans Mono", monospace' }}
            />
            {pnrInput && (
              <button
                type="button"
                onClick={() => {
                  setPnrInput('');
                  setPnrResult(null);
                  setError('');
                }}
                aria-label="Clear PNR"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 cursor-pointer"
              >
                <X weight="bold" className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={loading || pnrInput.length !== 10}
            className="h-10 px-4 rounded-xl bg-[#111827] hover:bg-black disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 transition cursor-pointer"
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

      {/* Live PNR Result Card */}
      {pnrResult && (
        <div
          className={`rounded-2xl border p-3.5 sm:p-4 space-y-3 animate-slide-in ${
            pnrResult.needsRescue
              ? 'bg-gradient-to-r from-[#FFF7ED] via-white to-red-50/40 border-[#FDBA74]'
              : 'bg-zinc-50 border-zinc-200'
          }`}
        >
          {/* Train & Corridor Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-zinc-200/80">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold bg-[#111827] text-white"
                  style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                >
                  <Train weight="fill" className="w-3 h-3 text-[#F97316]" />
                  {pnrResult.trainNo}
                </span>
                <span className="text-sm font-extrabold text-[#111827]">
                  {pnrResult.trainName}
                </span>
                {pnrResult.classCode && (
                  <span
                    className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-white border border-zinc-200 text-zinc-700"
                    style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                  >
                    {pnrResult.classCode} • {pnrResult.quota}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-600">
                <strong className="text-[#111827]">
                  {pnrResult.from?.name} ({pnrResult.from?.code})
                </strong>
                <ArrowRight weight="bold" className="w-3 h-3 text-[#F97316]" />
                <strong className="text-[#111827]">
                  {pnrResult.to?.name} ({pnrResult.to?.code})
                </strong>
                <span className="text-zinc-300">|</span>
                <span className="font-bold text-[#EA580C]">{shownDate}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto">
              <span
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                  pnrResult.chartPrepared
                    ? 'bg-[#111827] text-white border-[#111827]'
                    : 'bg-white text-zinc-700 border-zinc-200'
                }`}
              >
                {pnrResult.chartStatus}
              </span>

              <button
                type="button"
                disabled={loading}
                onClick={() => handleCheckPnr(null, true)}
                title="Refresh live PNR status"
                className="p-1.5 rounded-full bg-white border border-zinc-200 hover:border-[#F97316] text-[#111827] cursor-pointer disabled:opacity-50"
              >
                <ArrowsClockwise
                  weight="bold"
                  className={`w-3.5 h-3.5 text-[#F97316] ${loading ? 'animate-spin' : ''}`}
                />
              </button>
            </div>
          </div>

          {/* Passenger Status + Coach/Seat Pills */}
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              {pnrResult.passengers.map((p) => {
                const seatText = formatPassengerSeatLabel(p);
                return (
                  <div
                    key={p.number}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold ${getPassengerBadgeStyle(
                      p
                    )}`}
                  >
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
                    {seatText && (
                      <span
                        className="ml-0.5 px-1.5 py-0.5 rounded-md bg-white/80 text-[#111827] border border-emerald-200/80 text-[11px]"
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

          {/* Rescue Trigger Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-zinc-200/80">
            <p className="text-xs font-semibold text-[#111827]">{pnrResult.rescueReason}</p>

            <button
              type="button"
              onClick={handleTriggerRescue}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shrink-0 transition cursor-pointer ${
                pnrResult.needsRescue
                  ? 'bg-[#F97316] hover:bg-[#EA580C] text-white shadow-xs'
                  : 'bg-[#111827] hover:bg-black text-white'
              }`}
            >
              <Sparkle weight="fill" className="w-4 h-4" />
              <span>
                {pnrResult.needsRescue
                  ? `Launch Backup Rail + Bus Plan (${pnrResult.from?.code} → ${pnrResult.to?.code})`
                  : `Compare Routes (${pnrResult.from?.code} → ${pnrResult.to?.code})`}
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}