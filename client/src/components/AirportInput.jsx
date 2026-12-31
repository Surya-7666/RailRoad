import { useState, useEffect, useRef } from 'react';
import { AirplaneTilt, MapPin, SpinnerGap, Bus } from '@phosphor-icons/react';
import { fetchAirportSuggestions } from '../services/api';

const sessionAirportCache = new Map();

function matchesAirportLocally(airport, qLower) {
  if (!qLower) return true;
  return (
    String(airport.code || '').toLowerCase().includes(qLower) ||
    String(airport.name || '').toLowerCase().includes(qLower) ||
    String(airport.city || '').toLowerCase().includes(qLower) ||
    String(airport.state || '').toLowerCase().includes(qLower)
  );
}

export default function AirportInput({ label, value, onSelect, placeholder }) {
  const [query, setQuery] = useState(value ? `${value.city} — ${value.name} (${value.code})` : '');
  const [suggestions, setSuggestions] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef(null);
  const abortRef = useRef(null);

  useEffect(() => {
    if (value) {
      setQuery(`${value.city} — ${value.name} (${value.code})`);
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

    const cleanText = query
      .replace(/\([A-Z0-9]{2,5}\)$/, '')
      .replace(/^[^—]+—\s*/, '')
      .trim();
    const cacheKey = cleanText.toLowerCase();

    if (sessionAirportCache.has(cacheKey)) {
      setSuggestions(sessionAirportCache.get(cacheKey));
      setLoading(false);
      return;
    }

    setSuggestions((prev) => prev.filter((ap) => matchesAirportLocally(ap, cacheKey)));

    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    let cancelled = false;
    setLoading(true);

    const timer = setTimeout(async () => {
      try {
        const list = await fetchAirportSuggestions(cleanText, {
          signal: controller.signal
        });
        if (cancelled) return;

        sessionAirportCache.set(cacheKey, list);
        setSuggestions(list);
      } catch (err) {
        if (err?.name !== 'AbortError' && !cancelled) {
          setSuggestions((prev) => prev.filter((ap) => matchesAirportLocally(ap, cacheKey)));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }, 80);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, isOpen]);

  function handleSelect(airport) {
    onSelect(airport);
    setQuery(`${airport.city} — ${airport.name} (${airport.code})`);
    setIsOpen(false);
  }

  return (
    <div ref={containerRef} className="relative flex-1 w-full">
      <label className="block text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-zinc-500 mb-1.5">
        {label}
      </label>
      <div className="relative">
        <AirplaneTilt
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
          {suggestions.map((ap) => {
            const gatewayCount = Array.isArray(ap.gatewayDestinations)
              ? ap.gatewayDestinations.length
              : 0;

            return (
              <li key={ap.code}>
                <button
                  type="button"
                  onClick={() => handleSelect(ap)}
                  className="w-full px-3.5 py-2.5 text-left hover:bg-[#FFF7ED] transition flex items-center justify-between gap-3 cursor-pointer group"
                >
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-bold text-[#111827] group-hover:text-[#EA580C] transition truncate">
                      {ap.city} — {ap.name}
                    </div>
                    <div className="text-[11px] sm:text-xs text-zinc-500 flex flex-wrap items-center gap-1.5 mt-0.5">
                      <span className="inline-flex items-center gap-1 truncate">
                        <MapPin weight="fill" className="w-3 h-3 text-[#F97316] shrink-0" />
                        <span>{ap.state}</span>
                      </span>
                      {gatewayCount > 0 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFF7ED] text-[#C2410C] border border-[#FED7AA] text-[10px] font-bold">
                          <Bus weight="fill" className="w-2.5 h-2.5 text-[#F97316]" />
                          <span>{gatewayCount} Onward Bus Cities</span>
                        </span>
                      )}
                    </div>
                  </div>
                  <span
                    className="shrink-0 px-2.5 py-1 text-xs font-bold rounded-lg bg-[#111827] group-hover:bg-[#F97316] text-white transition"
                    style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                  >
                    {ap.code}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}