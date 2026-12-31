import { useState, useEffect, useRef } from 'react';
import {
  ArrowLeft,
  Train,
  Flag,
  MapPin,
  SpinnerGap,
  WarningCircle,
  ArrowsClockwise
} from '@phosphor-icons/react';
import { fetchTrainSchedule } from '../services/api';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function addDaysIso(isoDate, daysToAdd) {
  const parts = String(isoDate || '').split('-').map(Number);
  if (parts.length !== 3) return isoDate;
  const dt = new Date(Date.UTC(parts[0], (parts[1] || 1) - 1, (parts[2] || 1) + daysToAdd));
  return dt.toISOString().split('T')[0];
}

function formatDayPillDate(isoDate) {
  const parts = String(isoDate || '').split('-').map(Number);
  if (parts.length !== 3) return isoDate || '';
  const [y, m, d] = parts;
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  return `${SHORT_DAYS[dt.getUTCDay()]}, ${String(d).padStart(2, '0')} ${SHORT_MONTHS[(m || 1) - 1]}`;
}

function normalizeRunningDays(runsOnDays) {
  if (!runsOnDays) return new Set(WEEKDAYS);
  if (typeof runsOnDays === 'string') {
    if (runsOnDays.toLowerCase().includes('daily')) return new Set(WEEKDAYS);
    return new Set(
      WEEKDAYS.filter((d) => runsOnDays.toLowerCase().includes(d.toLowerCase()))
    );
  }
  if (Array.isArray(runsOnDays)) {
    return new Set(
      WEEKDAYS.filter((d) =>
        runsOnDays.some((item) => String(item).toLowerCase().startsWith(d.toLowerCase()))
      )
    );
  }
  if (typeof runsOnDays === 'object') {
    return new Set(
      WEEKDAYS.filter((day) => {
        const val = runsOnDays[day];
        if (typeof val === 'boolean') return val;
        if (typeof val === 'number') return val > 0;
        if (typeof val === 'string') {
          const upper = val.trim().toUpperCase();
          return upper === 'Y' || upper === 'YES' || upper === 'TRUE' || upper === '1';
        }
        return false;
      })
    );
  }
  return new Set(WEEKDAYS);
}

function formatAvgDelayBadge(delayMinutes) {
  if (delayMinutes === null || delayMinutes === undefined || delayMinutes === '') {
    return null;
  }
  const num = Number(delayMinutes);
  if (Number.isNaN(num)) {
    const str = String(delayMinutes).trim();
    const isZero = str === '0' || str.toLowerCase().includes('no delay');
    return {
      text: isZero ? 'No Delay' : str,
      isClean: isZero
    };
  }
  if (num <= 1) {
    return { text: 'No Delay', isClean: true };
  }
  return {
    text: `${String(Math.round(num)).padStart(2, '0')} Min`,
    isClean: false
  };
}

export default function TrainRouteDrawer({
  isOpen,
  onClose,
  trainNo,
  trainName,
  runsOnDays,
  boardingCode,
  alightingCode,
  travelDate
}) {
  const [schedule, setSchedule] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const alightingRowRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(e) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen || !trainNo) return;
    loadSchedule(false);
  }, [isOpen, trainNo, travelDate]);

  useEffect(() => {
    if (schedule?.stops?.length && alightingRowRef.current) {
      const t = setTimeout(() => {
        alightingRowRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 220);
      return () => clearTimeout(t);
    }
  }, [schedule]);

  async function loadSchedule(forceRefresh = false) {
    setLoading(true);
    setError('');
    try {
      const data = await fetchTrainSchedule({
        trainNo,
        travelDate,
        forceRefresh
      });
      setSchedule(data);
    } catch (err) {
      setError(err.message || 'Unable to fetch full route schedule for this train.');
    } finally {
      setLoading(false);
    }
  }

  if (!isOpen) return null;

  const stops = schedule?.stops || [];
  const activeRunSet = normalizeRunningDays(schedule?.runsOnDays || runsOnDays);
  const hasDelayColumn = stops.some(
    (s) => s.avgDelayMinutes !== undefined && s.avgDelayMinutes !== null
  );

  // Compute train origin start date from boarding stop's day offset
  const boardingStop = stops.find(
    (s) => String(s.stationCode || '').toUpperCase() === String(boardingCode || '').toUpperCase()
  );
  const boardingDayOffset = Math.max(0, (Number(boardingStop?.day) || 1) - 1);
  const trainStartDateIso = travelDate ? addDaysIso(travelDate, -boardingDayOffset) : '';

  const boardingIdx = stops.findIndex(
    (s) => String(s.stationCode || '').toUpperCase() === String(boardingCode || '').toUpperCase()
  );
  const alightingIdx = stops.findIndex(
    (s) => String(s.stationCode || '').toUpperCase() === String(alightingCode || '').toUpperCase()
  );

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        className="w-full max-w-2xl bg-white h-full shadow-2xl border-l border-zinc-200 flex flex-col overflow-hidden animate-slide-in"
      >
        {/* Top Header matching Reference Layout in Jet-Black & Orange */}
        <div className="bg-[#111827] text-white px-4 sm:px-6 pt-4 pb-3.5 border-b border-zinc-800 shrink-0 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={onClose}
                aria-label="Back to routes"
                className="p-2 rounded-full bg-white/10 hover:bg-[#F97316] text-white transition cursor-pointer shrink-0"
              >
                <ArrowLeft weight="bold" className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <h3
                  className="text-base sm:text-lg font-bold text-white truncate"
                  style={{ fontFamily: '"Red Hat Display", sans-serif' }}
                >
                  <span
                    className="text-[#F97316]"
                    style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                  >
                    {trainNo}
                  </span>{' '}
                  - {schedule?.trainName || trainName}
                </h3>
                {stops.length >= 2 && (
                  <p className="text-[11px] sm:text-xs text-zinc-400 truncate">
                    {stops[0].stationName} ({stops[0].stationCode}) →{' '}
                    {stops[stops.length - 1].stationName} (
                    {stops[stops.length - 1].stationCode})
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={() => loadSchedule(true)}
              title="Refresh route timetable"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold text-zinc-200 transition cursor-pointer disabled:opacity-50 shrink-0"
            >
              <ArrowsClockwise
                weight="bold"
                className={`w-3.5 h-3.5 text-[#F97316] ${loading ? 'animate-spin' : ''}`}
              />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          </div>

          {/* Running Days Strip */}
          <div className="flex flex-wrap items-center gap-1.5 text-xs pt-1 border-t border-white/10">
            <span className="text-zinc-400 font-semibold mr-1">Running Days :</span>
            {WEEKDAYS.map((day) => {
              const runs = activeRunSet.has(day);
              return (
                <span
                  key={day}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                    runs
                      ? 'bg-[#F97316]/20 text-[#FDBA74] border border-[#F97316]/40'
                      : 'text-zinc-600 line-through'
                  }`}
                >
                  {day}
                </span>
              );
            })}
          </div>
        </div>

        {/* Sticky Column Header */}
        <div className="grid grid-cols-12 items-center px-3 sm:px-6 py-2.5 bg-zinc-100 border-b border-zinc-200 text-[11px] sm:text-xs font-bold text-[#111827] shrink-0">
          <div className="col-span-1">S.no</div>
          <div className="col-span-5 sm:col-span-5 pl-2">Station</div>
          <div className="col-span-3 sm:col-span-2 text-center">Arr. / Dep.</div>
          <div className="col-span-1 sm:col-span-2 text-center">Halt</div>
          <div className="col-span-2 text-right">
            {hasDelayColumn ? 'Avg Delay' : 'Distance'}
          </div>
        </div>

        {/* Vertical Timeline Body */}
        <div className="flex-1 overflow-y-auto relative">
          {loading && !schedule && (
            <div className="py-16 flex flex-col items-center justify-center gap-2.5 text-xs text-zinc-500">
              <SpinnerGap weight="bold" className="w-7 h-7 text-[#F97316] animate-spin" />
              <span>Loading complete origin-to-destination route map...</span>
            </div>
          )}

          {error && (
            <div className="m-4 p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-center gap-2.5">
              <WarningCircle weight="fill" className="w-5 h-5 text-red-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {stops.length > 0 && (
            <div className="divide-y divide-zinc-100">
              {stops.map((stop, idx) => {
                const dayNum = Number(stop.day) || 1;
                const prevDayNum = idx > 0 ? Number(stops[idx - 1].day) || 1 : null;
                const showDayHeader = idx === 0 || dayNum !== prevDayNum;

                const stopDateIso = trainStartDateIso
                  ? addDaysIso(trainStartDateIso, dayNum - 1)
                  : '';
                const dayBannerText = stopDateIso
                  ? formatDayPillDate(stopDateIso)
                  : `Day ${dayNum}`;

                const codeUpper = String(stop.stationCode || '').toUpperCase();
                const isFirstStop = idx === 0;
                const isLastStop = idx === stops.length - 1;
                const isBoarding = codeUpper === String(boardingCode || '').toUpperCase();
                const isAlighting = codeUpper === String(alightingCode || '').toUpperCase();
                const isInUserSegment =
                  boardingIdx >= 0 &&
                  alightingIdx >= 0 &&
                  idx >= boardingIdx &&
                  idx <= alightingIdx;

                const delayBadge = formatAvgDelayBadge(stop.avgDelayMinutes);

                return (
                  <div
                    key={`${stop.stationCode}_${idx}`}
                    ref={isAlighting ? alightingRowRef : null}
                  >
                    {/* Day Rollover Divider Pill (e.g. Mon, 04 Jan / Tue, 05 Jan) */}
                    {showDayHeader && (
                      <div className="px-3 sm:px-6 py-2 bg-zinc-50/80 border-b border-zinc-100 flex items-center gap-3">
                        <div className="w-8 sm:w-10 flex justify-center">
                          <span className="w-0.5 h-4 bg-zinc-300" />
                        </div>
                        <span className="px-3 py-1 rounded-lg bg-[#FFF7ED] border border-[#FED7AA] text-xs font-bold text-[#111827]">
                          {dayBannerText}
                        </span>
                      </div>
                    )}

                    {/* Stop Row */}
                    <div
                      className={`grid grid-cols-12 items-center px-3 sm:px-6 py-3 transition ${
                        isAlighting
                          ? 'bg-[#FFF7ED] border-l-4 border-l-[#F97316]'
                          : isBoarding
                            ? 'bg-[#ECFDF5]/80 border-l-4 border-l-[#059669]'
                            : isInUserSegment
                              ? 'bg-orange-50/30'
                              : 'bg-white hover:bg-zinc-50'
                      }`}
                    >
                      {/* S.no + Timeline Node */}
                      <div className="col-span-1 flex items-center gap-1.5 sm:gap-2">
                        <span
                          className="text-xs font-semibold text-zinc-500 w-4 tabular-nums"
                          style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                        >
                          {stop.serialNo || idx + 1}
                        </span>
                      </div>

                      {/* Station Name, Code & Timeline Rail */}
                      <div className="col-span-5 flex items-center gap-2.5 pl-2 min-w-0">
                        <div className="relative flex flex-col items-center justify-center shrink-0 w-7">
                          {isFirstStop ? (
                            <span className="w-7 h-7 rounded-full bg-[#ECFDF5] border border-emerald-200 text-[#059669] flex items-center justify-center">
                              <Flag weight="fill" className="w-3.5 h-3.5" />
                            </span>
                          ) : isAlighting || isBoarding ? (
                            <span className="w-7 h-7 rounded-full bg-[#F97316] text-white shadow-xs flex items-center justify-center">
                              <Train weight="fill" className="w-3.5 h-3.5" />
                            </span>
                          ) : isLastStop ? (
                            <span className="w-7 h-7 rounded-full bg-[#111827] text-[#F97316] flex items-center justify-center">
                              <MapPin weight="fill" className="w-3.5 h-3.5" />
                            </span>
                          ) : (
                            <span
                              className={`w-2.5 h-2.5 rounded-full ${
                                isInUserSegment
                                  ? 'bg-[#F97316] ring-4 ring-[#F97316]/15'
                                  : 'bg-zinc-300'
                              }`}
                            />
                          )}
                        </div>

                        <div className="min-w-0">
                          <div
                            className={`text-xs sm:text-sm font-bold truncate ${
                              isAlighting
                                ? 'text-[#EA580C]'
                                : isBoarding
                                  ? 'text-[#059669]'
                                  : 'text-[#111827]'
                            }`}
                          >
                            {stop.stationName}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                            <span
                              className="text-[11px] font-semibold text-zinc-500"
                              style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                            >
                              ({stop.stationCode})
                            </span>
                            {isBoarding && (
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-bold uppercase bg-[#059669] text-white">
                                Board Here
                              </span>
                            )}
                            {isAlighting && (
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-bold uppercase bg-[#F97316] text-white">
                                Alight / Hub
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Arrival & Departure */}
                      <div
                        className="col-span-3 sm:col-span-2 text-center text-xs tabular-nums"
                        style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                      >
                        <div
                          className={`font-bold ${
                            isFirstStop ? 'text-[#059669]' : 'text-[#111827]'
                          }`}
                        >
                          {isFirstStop ? 'Start' : stop.arrivalTime || '--:--'}
                        </div>
                        <div
                          className={`mt-0.5 ${
                            isLastStop ? 'font-bold text-[#EA580C]' : 'text-zinc-500'
                          }`}
                        >
                          {isLastStop ? 'End' : stop.departureTime || '--:--'}
                        </div>
                      </div>

                      {/* Halt Duration */}
                      <div
                        className="col-span-1 sm:col-span-2 text-center text-xs font-semibold text-zinc-600 tabular-nums"
                        style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                      >
                        {isFirstStop || isLastStop ? '-' : stop.haltMinutes ? `${stop.haltMinutes}m` : '-'}
                      </div>

                      {/* Avg Delay or Distance */}
                      <div className="col-span-2 text-right">
                        {hasDelayColumn && delayBadge ? (
                          <span
                            className={`text-xs font-bold tabular-nums ${
                              delayBadge.isClean ? 'text-[#059669]' : 'text-[#F97316]'
                            }`}
                          >
                            {delayBadge.text}
                          </span>
                        ) : (
                          <span
                            className="text-xs font-semibold text-zinc-500 tabular-nums"
                            style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                          >
                            {Number(stop.distanceKm) >= 0 ? `${stop.distanceKm} km` : '-'}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}