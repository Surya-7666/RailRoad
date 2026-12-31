import { useState, useEffect } from 'react';
import {
  Train,
  Bus,
  Path,
  CaretLeft,
  CaretRight,
  CheckCircle,
  ShieldCheck,
  Sparkle,
  Clock
} from '@phosphor-icons/react';

const SLIDES = [
  {
    id: 'rail',
    badge: 'Mode 01 · Indian Railways PRS',
    title: 'Live Express & Vande Bharat Seat Scan',
    subtitle:
      'Real-time PRS seat counts and exact IRCTC fare breakups across 1A, 2A, 3A, 3E, SL, 2S, and CC for 8,500+ stations across India.',
    stats: [
      { label: 'Stations Covered', value: '8,500+' },
      { label: 'Quotas Supported', value: 'GN · TQ · LD' }
    ],
    visual: (
      <div className="space-y-3">
        <div className="relative rounded-2xl bg-gradient-to-br from-[#09090B] via-[#111827] to-[#27272A] border border-zinc-800 p-4 sm:p-5 text-white overflow-hidden shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <span
              className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-white/10 border border-white/15 text-zinc-100"
              style={{ fontFamily: '"Spline Sans Mono", monospace' }}
            >
              #20666 · MS VANDE BHARAT
            </span>
            <span
              className="inline-flex items-center gap-1 text-xs font-bold text-[#FDBA74] tabular-nums"
              style={{ fontFamily: '"Spline Sans Mono", monospace' }}
            >
              <Clock weight="bold" className="w-3.5 h-3.5 text-[#F97316]" /> 8h 00m
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 my-3">
            <div>
              <div
                className="text-xl sm:text-2xl font-bold tracking-tight"
                style={{ fontFamily: '"Spline Sans Mono", monospace' }}
              >
                TEN
              </div>
              <div className="text-[11px] sm:text-xs text-zinc-300">Tirunelveli · 06:00</div>
            </div>

            <div className="flex-1 flex flex-col items-center px-2">
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-[#F97316] text-white flex items-center justify-center shadow-md animate-float-slow">
                <Train weight="fill" className="w-5 h-5 sm:w-6 sm:h-6" />
              </div>
              <div className="w-full h-1 rounded-full bg-gradient-to-r from-zinc-700 via-[#F97316] to-zinc-700 mt-2.5" />
            </div>

            <div className="text-right">
              <div
                className="text-xl sm:text-2xl font-bold tracking-tight"
                style={{ fontFamily: '"Spline Sans Mono", monospace' }}
              >
                MS
              </div>
              <div className="text-[11px] sm:text-xs text-zinc-300">Chennai Egmore · 14:00</div>
            </div>
          </div>

          <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2 pt-3 border-t border-white/15 text-xs">
            <div className="bg-white/10 rounded-xl px-3 py-2 flex items-center justify-between">
              <span
                className="font-bold text-zinc-200"
                style={{ fontFamily: '"Spline Sans Mono", monospace' }}
              >
                CC · Chair Car
              </span>
              <span
                className="font-bold text-[#FDBA74] tabular-nums"
                style={{ fontFamily: '"Spline Sans Mono", monospace' }}
              >
                ₹1,690
              </span>
            </div>
            <div className="bg-white/10 rounded-xl px-3 py-2 flex items-center justify-between">
              <span
                className="font-bold text-zinc-200"
                style={{ fontFamily: '"Spline Sans Mono", monospace' }}
              >
                EC · Executive
              </span>
              <span
                className="font-bold text-[#FDBA74] tabular-nums"
                style={{ fontFamily: '"Spline Sans Mono", monospace' }}
              >
                ₹3,080
              </span>
            </div>
          </div>
        </div>
      </div>
    )
  },
  {
    id: 'bus',
    badge: 'Mode 02 · Intercity Highway Fleet',
    title: 'Verified AC Sleeper & Seater Buses',
    subtitle:
      'Direct live coach inventory from AbhiBus with operator ratings, berth layouts, and real-time remaining seat counts when trains are full.',
    stats: [
      { label: 'Coach Categories', value: 'AC / Non-AC' },
      { label: 'Seat Layouts', value: 'Sleeper · 2+1' }
    ],
    visual: (
      <div className="space-y-3">
        <div className="relative rounded-2xl bg-gradient-to-br from-[#F97316] via-[#EA580C] to-[#111827] p-4 sm:p-5 text-white overflow-hidden shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#111827]/75 border border-white/20">
              AC SLEEPER (2 + 1) · ★ 4.7
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-bold text-white bg-white/15 px-2.5 py-0.5 rounded-full">
              <CheckCircle weight="fill" className="w-3.5 h-3.5" /> 28 Seats Left
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 my-3">
            <div>
              <div
                className="text-xl sm:text-2xl font-bold tracking-tight"
                style={{ fontFamily: '"Spline Sans Mono", monospace' }}
              >
                MDU
              </div>
              <div className="text-[11px] sm:text-xs text-orange-100">Mattuthavani · 22:00</div>
            </div>

            <div className="flex-1 flex flex-col items-center px-2">
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-[#111827] text-[#F97316] flex items-center justify-center shadow-md animate-float-slow">
                <Bus weight="fill" className="w-5 h-5 sm:w-6 sm:h-6" />
              </div>
              <div className="w-full h-1 rounded-full bg-white/40 mt-2.5" />
            </div>

            <div className="text-right">
              <div
                className="text-xl sm:text-2xl font-bold tracking-tight"
                style={{ fontFamily: '"Spline Sans Mono", monospace' }}
              >
                MS
              </div>
              <div className="text-[11px] sm:text-xs text-orange-100">Chennai · 05:40</div>
            </div>
          </div>

          <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2 pt-3 border-t border-white/20 text-xs">
            <div className="bg-[#111827]/45 rounded-xl px-3 py-2 flex items-center justify-between">
              <span className="font-semibold text-orange-100">Operator</span>
              <span className="font-bold">Egloo / VRL</span>
            </div>
            <div className="bg-[#111827]/45 rounded-xl px-3 py-2 flex items-center justify-between">
              <span className="font-semibold text-orange-100">Live Fare</span>
              <span
                className="font-bold tabular-nums"
                style={{ fontFamily: '"Spline Sans Mono", monospace' }}
              >
                ₹600
              </span>
            </div>
          </div>
        </div>
      </div>
    )
  },
  {
    id: 'combined',
    badge: 'Mode 03 · RailRoad Rescue Engine',
    title: 'Train + Bus Multi-Modal Junction Stitch',
    subtitle:
      'Waitlisted on direct trains? RailRoad pairs a feeder train to a major junction with a guaranteed onward bus—complete with a verified transfer cushion.',
    stats: [
      { label: 'Transfer Hubs', value: '42 Junctions' },
      { label: 'Ranking Engine', value: 'Pareto + TOPSIS' }
    ],
    visual: (
      <div className="space-y-2.5">
        <div className="rounded-2xl bg-white border border-zinc-200 p-3.5 sm:p-4 shadow-sm space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#F97316] text-white">
              <Sparkle weight="fill" className="w-3 h-3" /> Combined Rescue Match
            </span>
            <span
              className="text-xs font-bold text-[#111827] tabular-nums"
              style={{ fontFamily: '"Spline Sans Mono", monospace' }}
            >
              TOPSIS 94%
            </span>
          </div>

          {/* Leg 1: Train */}
          <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-[#111827] text-white flex items-center justify-center shrink-0">
                <Train weight="fill" className="w-4 h-4 text-[#F97316]" />
              </div>
              <div className="min-w-0">
                <div className="font-bold text-[#111827]">Leg 1 · Feeder Train</div>
                <div className="text-zinc-500 truncate">Kovilpatti (CVP) → Madurai (MDU)</div>
              </div>
            </div>
            <span
              className="font-bold text-[#111827] tabular-nums shrink-0"
              style={{ fontFamily: '"Spline Sans Mono", monospace' }}
            >
              ₹156
            </span>
          </div>

          {/* Transfer Cushion */}
          <div className="px-3 py-2 rounded-xl bg-[#FFF7ED] border border-dashed border-[#FDBA74] flex flex-wrap items-center justify-between gap-1.5 text-[11px] font-bold text-[#C2410C]">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck weight="fill" className="w-4 h-4 text-[#F97316] shrink-0" />
              <span>Madurai Jn → Mattuthavani Terminus</span>
            </span>
            <span className="text-[#059669]">+40m Safety Cushion</span>
          </div>

          {/* Leg 2: Bus */}
          <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-[#F97316] text-white flex items-center justify-center shrink-0">
                <Bus weight="fill" className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="font-bold text-[#111827]">Leg 2 · Onward AC Bus</div>
                <div className="text-zinc-500 truncate">Madurai → Chennai (MS)</div>
              </div>
            </div>
            <span
              className="font-bold text-[#059669] tabular-nums shrink-0"
              style={{ fontFamily: '"Spline Sans Mono", monospace' }}
            >
              28 Seats
            </span>
          </div>
        </div>
      </div>
    )
  }
];

export default function TransitModeSlider() {
  const [activeIndex, setActiveIndex] = useState(2);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % SLIDES.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [paused]);

  const current = SLIDES[activeIndex];

  function handlePrev() {
    setActiveIndex((prev) => (prev - 1 + SLIDES.length) % SLIDES.length);
  }

  function handleNext() {
    setActiveIndex((prev) => (prev + 1) % SLIDES.length);
  }

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="bg-white rounded-3xl border border-zinc-200 p-4 sm:p-6 shadow-lg space-y-5"
    >
      {/* Mode Selector Pill Track */}
      <div className="grid grid-cols-3 gap-1.5 bg-zinc-100 p-1.5 rounded-full border border-zinc-200/80">
        {[
          { idx: 0, label: 'Train', icon: Train },
          { idx: 1, label: 'Bus', icon: Bus },
          { idx: 2, label: 'Train + Bus', icon: Path }
        ].map((tab) => {
          const IconComponent = tab.icon;
          const isSelected = activeIndex === tab.idx;
          return (
            <button
              key={tab.label}
              type="button"
              onClick={() => setActiveIndex(tab.idx)}
              className={`py-2 px-2 sm:px-3 rounded-full text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                isSelected
                  ? tab.idx === 1
                    ? 'bg-[#F97316] text-white shadow-xs'
                    : 'bg-[#111827] text-white shadow-xs'
                  : 'text-zinc-600 hover:text-[#111827]'
              }`}
            >
              <IconComponent
                weight={isSelected ? 'fill' : 'duotone'}
                className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${
                  isSelected && tab.idx !== 1 ? 'text-[#F97316]' : ''
                }`}
              />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Active Slide Content */}
      <div key={current.id} className="space-y-4 animate-slide-in">
        <div className="space-y-1.5">
          <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-[#F97316]">
            {current.badge}
          </span>
          <h3
            className="text-lg sm:text-xl font-bold text-[#111827] leading-snug"
            style={{ fontFamily: '"Red Hat Display", sans-serif' }}
          >
            {current.title}
          </h3>
          <p className="text-xs sm:text-sm text-zinc-600 leading-relaxed">{current.subtitle}</p>
        </div>

        {/* Visual Card */}
        <div>{current.visual}</div>

        {/* Slide Telemetry & Controls */}
        <div className="flex items-center justify-between gap-2 pt-3 border-t border-zinc-100">
          <div className="flex items-center gap-4">
            {current.stats.map((st) => (
              <div key={st.label}>
                <div
                  className="text-xs font-bold text-[#111827]"
                  style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                >
                  {st.value}
                </div>
                <div className="text-[10px] font-semibold text-zinc-500">{st.label}</div>
              </div>
            ))}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous mode"
              className="p-2 rounded-full border border-zinc-200 bg-white hover:border-[#F97316] hover:bg-[#FFF7ED] text-[#111827] transition cursor-pointer"
            >
              <CaretLeft weight="bold" className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next mode"
              className="p-2 rounded-full border border-zinc-200 bg-white hover:border-[#F97316] hover:bg-[#FFF7ED] text-[#111827] transition cursor-pointer"
            >
              <CaretRight weight="bold" className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}