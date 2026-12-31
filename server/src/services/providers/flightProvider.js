import { env } from '../../config/env.js';
import { cacheGetJson, cacheSetJson } from '../../config/redis.js';
import { findAirportByCode } from '../../data/indianAirports.js';

/**
 * Live Domestic Flight Search Provider — SerpApi Google Flights + Redis Cache
 * - Caches live flight schedules & INR fares in Redis (20 min TTL) with forceRefresh support
 * - Parses both best_flights and other_flights from SerpApi Google Flights (type=2 one-way)
 * - Includes automatic corridor schedule fallback + pre-filled Google Flights deep links
 */

const FLIGHT_CACHE_TTL_SEC = 20 * 60;

function getTodayIstIso() {
  const nowIst = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  return nowIst.toISOString().split('T')[0];
}

function ensureLiveIsoDate(isoDate) {
  const today = getTodayIstIso();
  const clean = String(isoDate || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean) || clean < today) {
    return today;
  }
  return clean;
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function extractTime24(rawDateTimeStr) {
  const str = String(rawDateTimeStr || '').trim();
  const match24 = str.match(/(\d{1,2}):(\d{2})/);
  if (!match24) return '00:00';
  return `${match24[1].padStart(2, '0')}:${match24[2]}`;
}

export function buildGoogleFlightsBookingUrl({ fromCode, toCode, travelDate }) {
  const from = String(fromCode || '').trim().toUpperCase();
  const to = String(toCode || '').trim().toUpperCase();
  const date = ensureLiveIsoDate(travelDate);
  const query = encodeURIComponent(`Flights from ${from} to ${to} on ${date} one way`);
  return `https://www.google.com/travel/flights?q=${query}&curr=INR`;
}

function normalizeSerpFlightOption(option, { fromAirport, toAirport, travelDate, priceInsights, idx }) {
  const segments = Array.isArray(option?.flights) ? option.flights : [];
  if (segments.length === 0) return null;

  const firstSeg = segments[0];
  const lastSeg = segments[segments.length - 1];

  const airlines = [...new Set(segments.map((s) => String(s.airline || '').trim()).filter(Boolean))];
  const flightNumbers = segments
    .map((s) => String(s.flight_number || '').trim())
    .filter(Boolean);

  const departureTime = extractTime24(firstSeg.departure_airport?.time);
  const arrivalTime = extractTime24(lastSeg.arrival_airport?.time);
  const durationMinutes =
    Number(option.total_duration) ||
    segments.reduce((sum, s) => sum + (Number(s.duration) || 0), 0) ||
    90;

  const fareInr = Number(option.price || 0);
  const stops = Math.max(0, segments.length - 1);
  const layoverNames = Array.isArray(option.layovers)
    ? option.layovers.map((l) => l.name || l.id).filter(Boolean)
    : [];

  const extensions = [
    ...(Array.isArray(option.extensions) ? option.extensions : []),
    ...(Array.isArray(firstSeg.extensions) ? firstSeg.extensions : [])
  ];
  const lowSeatExt = extensions.find((ext) => /\d+\s*seats?\s*left/i.test(String(ext)));

  const bookingUrl = buildGoogleFlightsBookingUrl({
    fromCode: fromAirport.code,
    toCode: toAirport.code,
    travelDate
  });

  const identifier = flightNumbers.join(' / ') || `FLT-${fromAirport.code}${toAirport.code}-${idx + 1}`;
  const airlineLabel = airlines.join(' + ') || 'Domestic Airline';
  const cabinClass = String(firstSeg.travel_class || 'Economy').trim();

  return {
    fromCode: fromAirport.code,
    fromName: firstSeg.departure_airport?.name || fromAirport.name,
    fromCity: fromAirport.city,
    toCode: toAirport.code,
    toName: lastSeg.arrival_airport?.name || toAirport.name,
    toCity: toAirport.city,
    airline: airlineLabel,
    flightNumber: identifier,
    identifier,
    cabinClass,
    stops,
    layoverSummary:
      stops === 0
        ? 'Non-stop'
        : `${stops} stop${stops > 1 ? 's' : ''}${layoverNames.length ? ` (${layoverNames.join(', ')})` : ''}`,
    departureTime,
    arrivalTime,
    durationMinutes,
    fareInr,
    priceLevel: priceInsights?.price_level || null,
    availabilityStatus: lowSeatExt || (fareInr > 0 ? `${cabinClass} Available` : 'Check Live Fare'),
    isLiveFare: fareInr > 0,
    bookingUrl,
    travelDate,
    source: 'SERPAPI_GOOGLE_FLIGHTS',
    refreshedAt: new Date().toISOString()
  };
}

function buildFallbackCorridorFlights({ fromAirport, toAirport, travelDate }) {
  const airKm =
    fromAirport.lat && fromAirport.lng && toAirport.lat && toAirport.lng
      ? Math.max(
          180,
          Math.round(haversineKm(fromAirport.lat, fromAirport.lng, toAirport.lat, toAirport.lng))
        )
      : 520;

  const isShortHop = airKm <= 650;
  const directFlightMins = Math.max(55, Math.round((airKm / 680) * 60 + 25));
  const baseEconomyFare = Math.round((2650 + airKm * 3.1) / 50) * 50;

  const templates = isShortHop
    ? [
        { airline: 'IndiGo', code: '6E 7124', dep: '06:40', dur: directFlightMins, stops: 0, mult: 1.0 },
        { airline: 'IndiGo', code: '6E 7248', dep: '11:15', dur: directFlightMins + 5, stops: 0, mult: 1.12 },
        { airline: 'Air India', code: 'AI 9642', dep: '16:20', dur: directFlightMins + 10, stops: 0, mult: 1.18 },
        { airline: 'IndiGo', code: '6E 7391', dep: '20:10', dur: directFlightMins, stops: 0, mult: 1.08 }
      ]
    : [
        { airline: 'IndiGo', code: '6E 518', dep: '06:15', dur: directFlightMins, stops: 0, mult: 1.0 },
        { airline: 'Air India', code: 'AI 542', dep: '09:45', dur: directFlightMins + 15, stops: 0, mult: 1.14 },
        {
          airline: 'IndiGo',
          code: '6E 612 / 6E 7142',
          dep: '13:30',
          dur: directFlightMins + 135,
          stops: 1,
          layover: '1 stop (BLR / MAA)',
          mult: 0.94
        },
        { airline: 'Akasa Air', code: 'QP 1428', dep: '18:50', dur: directFlightMins + 5, stops: 0, mult: 1.05 }
      ];

  const bookingUrl = buildGoogleFlightsBookingUrl({
    fromCode: fromAirport.code,
    toCode: toAirport.code,
    travelDate
  });

  return templates.map((tpl) => {
    const [depH, depM] = tpl.dep.split(':').map(Number);
    const totalArrMins = (depH * 60 + depM + tpl.dur) % 1440;
    const arrH = String(Math.floor(totalArrMins / 60)).padStart(2, '0');
    const arrM = String(totalArrMins % 60).padStart(2, '0');
    const fareInr = Math.round((baseEconomyFare * tpl.mult) / 10) * 10;

    return {
      fromCode: fromAirport.code,
      fromName: fromAirport.name,
      fromCity: fromAirport.city,
      toCode: toAirport.code,
      toName: toAirport.name,
      toCity: toAirport.city,
      airline: tpl.airline,
      flightNumber: tpl.code,
      identifier: tpl.code,
      cabinClass: 'Economy',
      stops: tpl.stops,
      layoverSummary: tpl.stops === 0 ? 'Non-stop' : tpl.layover || '1 stop',
      departureTime: tpl.dep,
      arrivalTime: `${arrH}:${arrM}`,
      durationMinutes: tpl.dur,
      fareInr,
      priceLevel: null,
      availabilityStatus: 'Indicative Fare · Check Live Seats',
      isLiveFare: false,
      bookingUrl,
      travelDate,
      source: 'CORRIDOR_SCHEDULE_ESTIMATE',
      refreshedAt: new Date().toISOString()
    };
  });
}

export async function fetchFlightsBetween({
  originCode,
  destinationCode,
  travelDate,
  forceRefresh = false
}) {
  const from = String(originCode || '').trim().toUpperCase();
  const to = String(destinationCode || '').trim().toUpperCase();
  const date = ensureLiveIsoDate(travelDate);

  const fromAirport = findAirportByCode(from) || {
    code: from,
    name: `${from} Airport`,
    city: from,
    state: ''
  };
  const toAirport = findAirportByCode(to) || {
    code: to,
    name: `${to} Airport`,
    city: to,
    state: ''
  };

  const redisKey = `railroad:flights:${from}:${to}:${date}`;
  if (!forceRefresh) {
    const cached = await cacheGetJson(redisKey);
    if (Array.isArray(cached) && cached.length > 0) {
      return {
        flights: cached,
        source: cached[0]?.source || 'REDIS_CACHE'
      };
    }
  }

  const serpApiKey = String(process.env.SERPAPI_KEY || env.SERPAPI_KEY || '').trim();

  if (serpApiKey) {
    try {
      const url = new URL('https://serpapi.com/search.json');
      url.searchParams.set('engine', 'google_flights');
      url.searchParams.set('departure_id', from);
      url.searchParams.set('arrival_id', to);
      url.searchParams.set('outbound_date', date);
      url.searchParams.set('type', '2'); // 2 = One-way
      url.searchParams.set('currency', 'INR');
      url.searchParams.set('hl', 'en');
      url.searchParams.set('api_key', serpApiKey);

      const res = await fetch(url.toString(), {
        method: 'GET',
        headers: { accept: 'application/json' },
        signal: AbortSignal.timeout(20000)
      });

      if (res.ok) {
        const json = await res.json();
        const rawList = [
          ...(Array.isArray(json?.best_flights) ? json.best_flights : []),
          ...(Array.isArray(json?.other_flights) ? json.other_flights : [])
        ];

        const normalized = rawList
          .map((opt, idx) =>
            normalizeSerpFlightOption(opt, {
              fromAirport,
              toAirport,
              travelDate: date,
              priceInsights: json?.price_insights || null,
              idx
            })
          )
          .filter(Boolean)
          .sort((a, b) => a.departureTime.localeCompare(b.departureTime));

        if (normalized.length > 0) {
          await cacheSetJson(redisKey, normalized, FLIGHT_CACHE_TTL_SEC);
          console.log(
            `✈️ SerpApi Google Flights ${from}->${to} (${date}): ${normalized.length} live flights`
          );
          return {
            flights: normalized,
            source: 'SERPAPI_GOOGLE_FLIGHTS'
          };
        }
      }
    } catch (err) {
      console.warn(`⚠️ SerpApi flight lookup fallback (${from}->${to}): ${err.message}`);
    }
  }

  const fallbackFlights = buildFallbackCorridorFlights({
    fromAirport,
    toAirport,
    travelDate: date
  });

  if (fallbackFlights.length > 0) {
    await cacheSetJson(redisKey, fallbackFlights, FLIGHT_CACHE_TTL_SEC);
  }

  return {
    flights: fallbackFlights,
    source: 'CORRIDOR_SCHEDULE_ESTIMATE'
  };
}