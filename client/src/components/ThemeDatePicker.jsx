import { useState, useEffect, useRef } from 'react';
import {
  CalendarBlank,
  CaretLeft,
  CaretRight,
  CheckCircle,
  X
} from '@phosphor-icons/react';

const FULL_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December'
];

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec'
];

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function parseIsoParts(isoDate) {
  const parts = String(isoDate || '').split('-').map(Number);
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
    const now = new Date();
    return {
      year: now.getFullYear(),
      month: now.getMonth() + 1,
      day: now.getDate()
    };
  }
  return { year: parts[0], month: parts[1], day: parts[2] };
}

function toIsoString(year, month, day) {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function formatDisplayDate(isoDate) {
  const { year, month, day } = parseIsoParts(isoDate);
  return `${String(day).padStart(2, '0')} ${SHORT_MONTHS[month - 1]}, ${year}`;
}

function getTodayIso() {
  return new Date().toISOString().split('T')[0];
}

function getTomorrowIso() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().split('T')[0];
}

export default function ThemeDatePicker({
  value,
  minDate,
  onChange,
  label = 'DATE OF JOURNEY',
  showQuickChips = true
}) {
  const todayIso = getTodayIso();
  const tomorrowIso = getTomorrowIso();
  const effectiveMin = minDate || todayIso;

  const [open, setOpen] = useState(false);
  const initial = parseIsoParts(value || todayIso);
  const [viewYear, setViewYear] = useState(initial.year);
  const [viewMonth, setViewMonth] = useState(initial.month);

  const containerRef = useRef(null);

  useEffect(() => {
    const parsed = parseIsoParts(value || todayIso);
    setViewYear(parsed.year);
    setViewMonth(parsed.month);
  }, [value, todayIso]);

  useEffect(() => {
    function handleOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    function handleEscape(e) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const minParts = parseIsoParts(effectiveMin);
  const canGoPrevMonth =
    viewYear > minParts.year || (viewYear === minParts.year && viewMonth > minParts.month);

  function handlePrevMonth() {
    if (!canGoPrevMonth) return;
    if (viewMonth === 1) {
      setViewYear((y) => y - 1);
      setViewMonth(12);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function handleNextMonth() {
    if (viewMonth === 12) {
      setViewYear((y) => y + 1);
      setViewMonth(1);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  function handleSelectIso(nextIso) {
    if (nextIso < effectiveMin) return;
    onChange(nextIso);
    setOpen(false);
  }

  const firstWeekday = new Date(Date.UTC(viewYear, viewMonth - 1, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(viewYear, viewMonth, 0)).getUTCDate();
  const prevMonthYear = viewMonth === 1 ? viewYear - 1 : viewYear;
  const prevMonthNum = viewMonth === 1 ? 12 : viewMonth - 1;
  const daysInPrevMonth = new Date(Date.UTC(prevMonthYear, prevMonthNum, 0)).getUTCDate();

  const cells = [];

  for (let i = firstWeekday - 1; i >= 0; i -= 1) {
    const dayNum = daysInPrevMonth - i;
    const iso = toIsoString(prevMonthYear, prevMonthNum, dayNum);
    cells.push({
      iso,
      dayNum,
      inCurrentMonth: false,
      disabled: iso < effectiveMin
    });
  }

  for (let d = 1; d <= daysInMonth; d += 1) {
    const iso = toIsoString(viewYear, viewMonth, d);
    cells.push({
      iso,
      dayNum: d,
      inCurrentMonth: true,
      disabled: iso < effectiveMin
    });
  }

  const nextMonthYear = viewMonth === 12 ? viewYear + 1 : viewYear;
  const nextMonthNum = viewMonth === 12 ? 1 : viewMonth + 1;
  let nextDay = 1;
  while (cells.length < 42) {
    const iso = toIsoString(nextMonthYear, nextMonthNum, nextDay);
    cells.push({
      iso,
      dayNum: nextDay,
      inCurrentMonth: false,
      disabled: iso < effectiveMin
    });
    nextDay += 1;
  }

  return (
    <div ref={containerRef} className="relative w-full">
      {/* Trigger Pill */}
      <div
        onClick={() => setOpen((prev) => !prev)}
        className={`flex items-center justify-between gap-2 bg-white border rounded-xl px-3 sm:px-3.5 py-2 min-h-[48px] transition cursor-pointer ${
          open
            ? 'border-[#F97316] ring-2 ring-[#F97316]/20'
            : 'border-zinc-200 hover:border-[#F97316]'
        }`}
      >
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
          <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#FFF7ED] text-[#F97316] shrink-0">
            <CalendarBlank weight="duotone" className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-zinc-500">
              {label}
            </span>
            <span
              className="block text-xs sm:text-[13px] font-semibold text-[#111827] tabular-nums truncate"
              style={{ fontFamily: '"Spline Sans Mono", monospace' }}
            >
              {formatDisplayDate(value || todayIso)}
            </span>
          </div>
        </div>

        {showQuickChips && (
          <div
            className="flex items-center gap-1 shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => handleSelectIso(todayIso)}
              className={`px-2 sm:px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-semibold transition cursor-pointer ${
                value === todayIso
                  ? 'bg-[#F97316] text-white shadow-2xs'
                  : 'bg-white border border-zinc-200 text-zinc-600 hover:border-[#F97316] hover:text-[#EA580C]'
              }`}
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => handleSelectIso(tomorrowIso)}
              className={`px-2 sm:px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-semibold transition cursor-pointer ${
                value === tomorrowIso
                  ? 'bg-[#F97316] text-white shadow-2xs'
                  : 'bg-white border border-zinc-200 text-zinc-600 hover:border-[#F97316] hover:text-[#EA580C]'
              }`}
            >
              Tomorrow
            </button>
          </div>
        )}
      </div>

      {/* Mobile & Foldable Backdrop */}
      {open && (
        <div
          onClick={() => setOpen(false)}
          className="fixed inset-0 bg-black/35 backdrop-blur-2xs z-40 sm:hidden"
        />
      )}

      {/* Jet-Black & Vibrant Orange Calendar Popover (Centered Modal on Narrow Foldables, Anchored Popover on sm+) */}
      {open && (
        <div className="fixed inset-x-3 top-1/2 -translate-y-1/2 sm:translate-y-0 sm:inset-auto sm:absolute sm:right-0 sm:mt-2 mx-auto w-auto max-w-[330px] sm:w-[310px] rounded-2xl bg-white border border-zinc-200 shadow-2xl z-50 overflow-hidden animate-slide-in">
          <div className="px-4 py-3 bg-[#111827] text-white flex items-center justify-between">
            <button
              type="button"
              disabled={!canGoPrevMonth}
              onClick={handlePrevMonth}
              aria-label="Previous month"
              className="w-8 h-8 rounded-lg bg-white/10 hover:bg-[#F97316] disabled:opacity-35 disabled:pointer-events-none flex items-center justify-center transition cursor-pointer"
            >
              <CaretLeft weight="bold" className="w-4 h-4" />
            </button>

            <div className="text-center">
              <div
                className="text-sm font-bold tracking-tight"
                style={{ fontFamily: '"Red Hat Display", sans-serif' }}
              >
                {FULL_MONTHS[viewMonth - 1]} {viewYear}
              </div>
              <div className="text-[10px] text-orange-300 font-medium">
                Select journey date
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleNextMonth}
                aria-label="Next month"
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-[#F97316] flex items-center justify-center transition cursor-pointer"
              >
                <CaretRight weight="bold" className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close calendar"
                className="sm:hidden w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center transition cursor-pointer"
              >
                <X weight="bold" className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 px-3 pt-3 pb-1 text-center">
            {WEEKDAYS.map((day) => (
              <span key={day} className="text-[11px] font-bold uppercase text-zinc-400">
                {day}
              </span>
            ))}
          </div>

          <div
            className="grid grid-cols-7 gap-1 px-3 pb-3 text-center tabular-nums"
            style={{ fontFamily: '"Spline Sans Mono", monospace' }}
          >
            {cells.map((cell) => {
              const isSelected = cell.iso === value;
              const isToday = cell.iso === todayIso;

              return (
                <button
                  key={cell.iso}
                  type="button"
                  disabled={cell.disabled}
                  onClick={() => handleSelectIso(cell.iso)}
                  className={`relative h-9 w-full rounded-xl text-xs font-semibold flex flex-col items-center justify-center transition ${
                    isSelected
                      ? 'bg-[#F97316] text-white font-bold shadow-sm'
                      : cell.disabled
                        ? 'text-zinc-300 cursor-not-allowed'
                        : cell.inCurrentMonth
                          ? 'text-[#111827] hover:bg-[#FFF7ED] hover:text-[#EA580C] cursor-pointer'
                          : 'text-zinc-400 hover:bg-[#FFF7ED]/60 hover:text-[#EA580C] cursor-pointer'
                  }`}
                >
                  <span>{cell.dayNum}</span>
                  {isToday && (
                    <span
                      className={`w-1 h-1 rounded-full mt-0.5 ${
                        isSelected ? 'bg-[#111827]' : 'bg-[#059669]'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="px-3.5 py-2.5 bg-zinc-50 border-t border-zinc-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleSelectIso(todayIso)}
                className="px-2.5 py-1 rounded-lg bg-[#FFF7ED] hover:bg-[#F97316] text-[#C2410C] hover:text-white text-[11px] font-bold transition cursor-pointer"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => handleSelectIso(tomorrowIso)}
                className="px-2.5 py-1 rounded-lg bg-white border border-zinc-200 hover:border-[#F97316] text-zinc-700 hover:text-[#EA580C] text-[11px] font-bold transition cursor-pointer"
              >
                Tomorrow
              </button>
            </div>

            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#059669]">
              <CheckCircle weight="fill" className="w-3.5 h-3.5" />
              <span>Live PRS</span>
            </span>
          </div>
        </div>
      )}
    </div>
  );
}