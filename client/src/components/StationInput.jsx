import { useState, useEffect, useRef } from 'react';
import { Train, MapPin, SpinnerGap } from '@phosphor-icons/react';
import { fetchStationSuggestions } from '../services/api';

const sessionStationCache = new Map();

function matchesQueryLocally(station, qLower) {
  if (!qLower) return true;
  return (
    String(station.code || '').toLowerCase().includes(qLower) ||
    String(station.name || '').toLowerCase().includes(qLower) ||
    String(station.city || '').toLowerCase().includes(qLower) ||
    String(station.state || '').toLowerCase().includes(qLower)
  );
}

export default function StationInput({ label, value, onSelect, placeholder }) {
  const [query, setQuery] = useState(value ? `${value.name} (${value.code})` : '');
  const [suggestions, setSuggestions] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef(null);
  const abortRef = useRef(null);

  useEffect(() => {
    if (value) {
      setQuery(`${value.name} (${value.code})`);
    }
  }, [value]);

  useEffect(() => {
    function handleOutsideClick(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    const cleanText = query.replace(/\([A-Z0-9]+\)$/, '').trim();
    const cacheKey = cleanText.toLowerCase();

    if (sessionStationCache.has(cacheKey)) {
      setSuggestions(sessionStationCache.get(cacheKey));
      setLoading(false);
      return;
    }

    // Immediately prune stale suggestions that do not match the current query
    setSuggestions((prev) => prev.filter((st) => matchesQueryLocally(st, cacheKey)));

    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    let cancelled = false;
    setLoading(true);

    // Stage 1: Instant local backend lookup (0-5ms)
    const fastTimer = setTimeout(async () => {
      try {
        const fastList = await fetchStationSuggestions(cleanText, {
          localOnly: true,
          signal: controller.signal
        });
        if (cancelled) return;

        setSuggestions(fastList);

        if (cleanText.length < 2 || fastList.length >= 6) {
          sessionStationCache.set(cacheKey, fastList);
          setLoading(false);
          return;
        }

        // Stage 2: Supplement with live IRCTC station directory if local matches < 6
        const liveList = await fetchStationSuggestions(cleanText, {
          localOnly: false,
          signal: controller.signal
        });
        if (cancelled) return;

        const merged = new Map();
        for (const st of [...fastList, ...liveList]) {
          if (st?.code && !merged.has(st.code)) {
            merged.set(st.code, st);
          }
        }
        const finalStations = Array.from(merged.values()).slice(0, 30);
        sessionStationCache.set(cacheKey, finalStations);
        setSuggestions(finalStations);
      } catch (err) {
        if (err?.name !== 'AbortError' && !cancelled) {
          setSuggestions((prev) => prev.filter((st) => matchesQueryLocally(st, cacheKey)));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }, 80);

    return () => {
      cancelled = true;
      clearTimeout(fastTimer);
      controller.abort();
    };
  }, [query, isOpen]);

  function handleSelect(station) {
    onSelect(station);
    setQuery(`${station.name} (${station.code})`);
    setIsOpen(false);
  }

  return (
    <div ref={containerRef} className="relative flex-1 w-full">
      <label className="block text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-zinc-500 mb-1.5">
        {label}
      </label>
      <div className="relative">
        <Train
          weight="duotone"
          className="w-4 h-4 text-[#F97316] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
        />
        <input
          type="text"
          value={query}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          placeholder={placeholder}
          className="w-full min-h-[48px] pl-10 pr-9 py-2.5 bg-white border border-zinc-200 hover:border-[#F97316] rounded-xl text-xs sm:text-sm font-semibold text-[#111827] placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#F97316]/25 focus:border-[#F97316] transition shadow-2xs"
        />
        {loading && (
          <SpinnerGap
            weight="bold"
            className="w-4 h-4 text-[#F97316] animate-spin absolute right-3 top-1/2 -translate-y-1/2"
          />
        )}
      </div>

      {isOpen && suggestions.length > 0 && (
        <ul className="absolute z-50 mt-1.5 w-full max-h-72 overflow-y-auto bg-white border border-zinc-200 rounded-2xl shadow-2xl divide-y divide-zinc-100 animate-slide-in">
          {suggestions.map((st) => (
            <li key={st.code}>
              <button
                type="button"
                onClick={() => handleSelect(st)}
                className="w-full px-3.5 py-2.5 text-left hover:bg-[#FFF7ED] transition flex items-center justify-between gap-3 cursor-pointer group"
              >
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-bold text-[#111827] group-hover:text-[#EA580C] transition truncate">
                    {st.name}
                  </div>
                  <div className="text-[11px] sm:text-xs text-zinc-500 flex items-center gap-1 truncate mt-0.5">
                    <MapPin weight="fill" className="w-3 h-3 text-[#F97316] shrink-0" />
                    <span>
                      {st.city}
                      {st.state ? `, ${st.state}` : ''}
                    </span>
                  </div>
                </div>
                <span
                  className="shrink-0 px-2.5 py-1 text-xs font-bold rounded-lg bg-[#111827] group-hover:bg-[#F97316] text-white transition"
                  style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                >
                  {st.code}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}