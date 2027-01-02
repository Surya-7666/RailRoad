import { env } from '../../config/env.js';
import {
  cacheGetJson,
  cacheSetJson,
  acquireSlidingWindowSlot
} from '../../config/redis.js';

/**
 * Live Indian Railways Provider — A-to-Z Full Class Enrichment, PNR Radar & Real-Time Streaming
 * - Caches station lookups (24h), fares (24h), train master (12h), schedules (7d),
 *   cancelled trains (30m), PNR status (5m), live running/coach position (60s),
 *   and live PRS class seat availability (90s) in Redis
 */

const CLASS_CACHE_TTL_SEC = 90;
const PNR_CACHE_TTL_SEC = 5 * 60;
const LIVE_TRACK_CACHE_TTL_SEC = 60;
const STATION_CACHE_TTL_SEC = 24 * 60 * 60;
const TRAIN_MASTER_TTL_SEC = 12 * 60 * 60;
const SCHEDULE_CACHE_TTL_SEC = 7 * 24 * 60 * 60;
const CANCELLED_TTL_SEC = 30 * 60;

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON_FIRST_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const CLASS_DISPLAY_NAMES = {
  '1A': 'First AC (1A)',
  '2A': 'Second AC (2A)',
  '3A': 'Third AC (3A)',
  '3E': 'AC 3 Economy (3E)',
  SL: 'Sleeper (SL)',
  '2S': 'Second Sitting (2S)',
  CC: 'AC Chair Car (CC)',
  EC: 'Exec. Chair Car (EC)',
  EA: 'Anubhuti Class (EA)',
  FC: 'First Class (FC)',
  UR: 'Unreserved / General (UR)',
  GN: 'General (GN)'
};

const BERTH_SHORT_CODES = {
  LB: 'LB',
  LOWER: 'LB',
  'LOWER BERTH': 'LB',
  MB: 'MB',
  MIDDLE: 'MB',
  'MIDDLE BERTH': 'MB',
  UB: 'UB',
  UPPER: 'UB',
  'UPPER BERTH': 'UB',
  SL: 'SL',
  'SIDE LOWER': 'SL',
  'SIDE LOWER BERTH': 'SL',
  SU: 'SU',
  'SIDE UPPER': 'SU',
  'SIDE UPPER BERTH': 'SU',
  WS: 'WS',
  WINDOW: 'WS',
  'WINDOW SIDE': 'WS',
  AS: 'AS',
  AISLE: 'AS',
  SM: 'SM',
  'SIDE MIDDLE': 'SM',
  CABIN: 'CABIN',
  COUPE: 'COUPE'
};

function cleanPrsField(val) {
  const s = String(val ?? '').trim();
  if (!s || /^(n\.?a\.?|none|null|undefined|-|--|0)$/i.test(s)) return '';
  return s;
}

function normalizeBerthCode(rawBerth) {
  const clean = cleanPrsField(rawBerth).toUpperCase().replace(/\s+/g, ' ');
  if (!clean || clean === 'NC' || clean === 'NO CHOICE') return '';
  return BERTH_SHORT_CODES[clean] || clean;
}

function extractPassengerSeatDetails(p, currentStatus, bookingStatus) {
  let coach = cleanPrsField(p.coach || p.coachPosition || p.coachNo || p.coach_no).toUpperCase();
  let berthNumber = cleanPrsField(
    p.seat ||
      p.seatNumber ||
      p.seatNo ||
      p.seat_no ||
      p.berthNumber ||
      p.berthNo ||
      p.berth_no
  ).toUpperCase();
  let berth = normalizeBerthCode(p.berth || p.berthType || p.berth_type || p.seatType);

  // Also parse combined PRS strings like p.raw ("CNF/S4/65/LB" or "CNF B2 45 LB")
  for (const statusStr of [
    p.raw,
    p.rawStatus,
    p.currentStatusDetails,
    currentStatus,
    bookingStatus
  ]) {
    if (coach && berthNumber && berth) break;
    const inlineMatch = String(statusStr || '')
      .toUpperCase()
      .match(
        /(?:(?:CNF|CONFIRM|RAC)\s*[/,\s-]+\s*)?([A-Z]{1,3}\d{0,2})\s*[/,\s-]+\s*(\d{1,3})(?:\s*[/,\s-]+\s*([A-Z]{2,12}))?/
      );
    if (inlineMatch) {
      const candidateCoach = inlineMatch[1];
      if (!/^(CNF|RAC|WL|RLWL|PQWL|TQWL|GNWL|RSWL|REG)$/.test(candidateCoach)) {
        if (!coach) coach = candidateCoach;
        if (!berthNumber) berthNumber = inlineMatch[2];
        if (!berth && inlineMatch[3]) {
          berth = normalizeBerthCode(inlineMatch[3]);
        }
      }
    }
  }

  let seatLabel = '';
  if (coach && berthNumber) {
    seatLabel = berth ? `${coach} / ${berthNumber} (${berth})` : `${coach} / ${berthNumber}`;
  } else if (coach) {
    seatLabel = `Coach ${coach}`;
  } else if (berthNumber) {
    seatLabel = berth ? `Seat ${berthNumber} (${berth})` : `Seat ${berthNumber}`;
  }

  return { coach, berthNumber, berth, seatLabel };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

let pacerChain = Promise.resolve();

function scheduleRateSafeRequest(taskFn) {
  const next = pacerChain.then(async () => {
    await acquireSlidingWindowSlot({
      bucketKey: 'railroad:irctc:rate_window',
      maxPerWindow: 28,
      windowMs: 61 * 1000
    });
    await sleep(140);
    return taskFn();
  });

  pacerChain = next.catch(() => {});
  return next;
}

async function fetchIrctcJson(urlString, retries = 1) {
  return scheduleRateSafeRequest(async () => {
    let lastError = null;

    for (let attempt = 0; attempt <= retries; attempt += 1) {
      try {
        const res = await fetch(urlString, {
          method: 'GET',
          headers: {
            'x-api-key': env.IRCTC_API_KEY,
            accept: 'application/json'
          }
        });

        const text = await res.text();
        let json = null;
        try {
          json = text ? JSON.parse(text) : null;
        } catch {
          json = null;
        }

        if (res.ok && json && json.success !== false) {
          return json;
        }

        const apiMsg =
          json?.error || json?.message || `HTTP ${res.status} (${urlString.split('?')[0]})`;
        lastError = new Error(apiMsg);

        const doNotRetry =
          res.status === 404 ||
          /unreserved|does not have prs|invalid train|not running|does not stop|invalid class|not found|invalid pnr|flushed/i.test(
            String(apiMsg)
          );

        if (/rate limit|too many requests/i.test(String(apiMsg)) && attempt < retries) {
          await sleep(10000);
          continue;
        }

        if (!doNotRetry && attempt < retries) {
          await sleep(450);
          continue;
        }

        throw lastError;
      } catch (err) {
        lastError = err;
        if (attempt >= retries) break;
      }
    }

    throw lastError || new Error('IRCTC API request failed');
  });
}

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

function parseAnyDateToIso(rawDateStr) {
  const s = String(rawDateStr || '').trim();
  if (!s) return getTodayIstIso();

  // 1. YYYY-MM-DD (also handles YYYY-MM-DDTHH:mm:ss without timezone day-shift)
  const isoMatch = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2].padStart(2, '0')}-${isoMatch[3].padStart(2, '0')}`;
  }

  // 2. DD-MM-YYYY or DD/MM/YYYY
  const dmyMatch = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (dmyMatch) {
    return `${dmyMatch[3]}-${dmyMatch[2].padStart(2, '0')}-${dmyMatch[1].padStart(2, '0')}`;
  }

  const monthMap = {
    jan: '01',
    feb: '02',
    mar: '03',
    apr: '04',
    may: '05',
    jun: '06',
    jul: '07',
    aug: '08',
    sep: '09',
    oct: '10',
    nov: '11',
    dec: '12'
  };

  // 3. DD-MMM-YYYY or DD MMM YYYY (e.g., "02-Jan-2027" or "02 Jan, 2027")
  const dMonYMatch = s.match(/(\d{1,2})[\s-]+([A-Za-z]{3})[a-z]*[\s,-]+(\d{4})/);
  if (dMonYMatch) {
    const mm = monthMap[dMonYMatch[2].toLowerCase()];
    if (mm) {
      return `${dMonYMatch[3]}-${mm}-${dMonYMatch[1].padStart(2, '0')}`;
    }
  }

  // 4. MMM DD, YYYY (e.g., "Jan 02, 2027")
  const monDYMatch = s.match(/([A-Za-z]{3})[a-z]*[\s-]+(\d{1,2})[\s,-]+(\d{4})/);
  if (monDYMatch) {
    const mm = monthMap[monDYMatch[1].toLowerCase()];
    if (mm) {
      return `${monDYMatch[3]}-${mm}-${monDYMatch[2].padStart(2, '0')}`;
    }
  }

  return getTodayIstIso();
}

function formatIsoToDdmmyyyy(isoDate) {
  const parts = String(isoDate || '').trim().split('-');
  if (parts.length === 3 && parts[0].length === 4) {
    return `${parts[2]}-${parts[1]}-${parts[0]}`;
  }
  return isoDate;
}

function normalizeDateKey(rawDateStr) {
  const s = String(rawDateStr || '').trim();
  const isoMatch = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (isoMatch) {
    return `${isoMatch[3].padStart(2, '0')}-${isoMatch[2].padStart(2, '0')}-${isoMatch[1]}`;
  }
  const dmyMatch = s.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
  if (dmyMatch) {
    return `${dmyMatch[1].padStart(2, '0')}-${dmyMatch[2].padStart(2, '0')}-${dmyMatch[3]}`;
  }
  return s;
}

function formatIrctcShortDate(ddmmyyyyOrIso) {
  const dmy = normalizeDateKey(ddmmyyyyOrIso);
  const parts = dmy.split('-').map(Number);
  if (parts.length !== 3) return ddmmyyyyOrIso;
  const [dd, mm, yyyy] = parts;
  const dt = new Date(Date.UTC(yyyy, (mm || 1) - 1, dd || 1));
  const weekday = DAY_NAMES[dt.getUTCDay()];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${weekday}, ${String(dd).padStart(2, '0')} ${months[(mm || 1) - 1]}`;
}

function getWeekdayShort(isoDate) {
  const [y, m, d] = String(isoDate).split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  return DAY_NAMES[dt.getUTCDay()];
}

function buildRunsOnMap(runningDays) {
  const defaultAll = {
    Mon: true,
    Tue: true,
    Wed: true,
    Thu: true,
    Fri: true,
    Sat: true,
    Sun: true
  };
  if (!runningDays) return defaultAll;

  if (Array.isArray(runningDays)) {
    if (runningDays.length === 0) return defaultAll;
    if (runningDays.length === 7 && typeof runningDays[0] === 'boolean') {
      const map = {};
      MON_FIRST_DAYS.forEach((day, idx) => {
        map[day] = Boolean(runningDays[idx]);
      });
      return map;
    }
    const normalized = runningDays.map((d) => String(d).trim().toLowerCase().slice(0, 3));
    if (normalized.includes('all') || normalized.includes('dai')) return defaultAll;
    const map = {};
    MON_FIRST_DAYS.forEach((day) => {
      map[day] = normalized.includes(day.toLowerCase());
    });
    return map;
  }

  if (typeof runningDays === 'string') {
    const clean = runningDays.trim();
    if (/daily|all/i.test(clean)) return defaultAll;
    if (/^[YN01]{7}$/i.test(clean)) {
      const map = {};
      MON_FIRST_DAYS.forEach((day, idx) => {
        const ch = clean[idx].toUpperCase();
        map[day] = ch === 'Y' || ch === '1';
      });
      return map;
    }
    const tokens = clean
      .split(/[\s,|/-]+/)
      .map((t) => t.trim().toLowerCase().slice(0, 3))
      .filter(Boolean);
    if (tokens.length > 0) {
      const map = {};
      MON_FIRST_DAYS.forEach((day) => {
        map[day] = tokens.includes(day.toLowerCase());
      });
      return map;
    }
  }

  if (typeof runningDays === 'object') {
    const map = { ...defaultAll };
    for (const [k, v] of Object.entries(runningDays)) {
      const short = k.trim().slice(0, 3).toLowerCase();
      const matchedDay = MON_FIRST_DAYS.find((d) => d.toLowerCase() === short);
      if (matchedDay) {
        map[matchedDay] = Boolean(v) && String(v).toUpperCase() !== 'N' && v !== 0;
      }
    }
    return map;
  }

  return defaultAll;
}

function doesTrainRunOnDate(runningDays, isoDate) {
  if (!runningDays) return true;
  const runsOnMap = buildRunsOnMap(runningDays);
  const targetShort = getWeekdayShort(isoDate);
  return Boolean(runsOnMap[targetShort]);
}

function parseDurationToMinutes(durationStr) {
  if (!durationStr || typeof durationStr !== 'string') return 0;
  if (durationStr.includes(':')) {
    const [hours, minutes] = durationStr.split(':').map(Number);
    return (hours || 0) * 60 + (minutes || 0);
  }
  const hourMatch = durationStr.match(/(\d+)\s*h/i);
  const minMatch = durationStr.match(/(\d+)\s*m/i);
  const hours = hourMatch ? Number(hourMatch[1]) : 0;
  const minutes = minMatch ? Number(minMatch[1]) : 0;
  return hours * 60 + minutes;
}

function parseClockMinutes(timeStr) {
  const match = String(timeStr || '').trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

function parseHaltMinutes(rawHalt) {
  if (typeof rawHalt === 'number' && Number.isFinite(rawHalt)) {
    return Math.max(0, Math.round(rawHalt));
  }
  const s = String(rawHalt || '').trim();
  if (!s || s === '-' || s === '--') return 0;
  if (s.includes(':')) {
    const [h, m] = s.split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
  }
  const numMatch = s.match(/(\d+)/);
  return numMatch ? Number(numMatch[1]) : 0;
}

function isUnreservedTrain(trainName = '', trainType = '') {
  return /\b(MEMU|DEMU|PASSENGER|LOCAL|UNRESERVED|EMU)\b/i.test(`${trainName} ${trainType}`);
}

function inferCandidateClasses(trainName = '', trainType = '', rawClasses = []) {
  if (Array.isArray(rawClasses) && rawClasses.length > 0) {
    const cleaned = rawClasses
      .map((c) =>
        String(typeof c === 'object' ? c.classCode || c.code || c.class : c)
          .trim()
          .toUpperCase()
      )
      .filter((c) => c && c !== 'ALL');
    if (cleaned.length > 0) return [...new Set(cleaned)];
  }

  const label = `${trainName} ${trainType}`.toUpperCase();
  if (/VANDE|VB|TEJAS|SHATABDI|DOUBLE DECKER|UDAY/.test(label)) return ['CC', 'EC'];
  if (/JANSHATABDI|JAN SHATABDI|INTERCITY/.test(label)) return ['2S', 'CC'];
  if (/GARIB RATH|GARIBRATH/.test(label)) return ['3A', 'CC'];
  if (/RAJDHANI|DURONTO|HUMSAFAR/.test(label)) return ['3A', '2A', '1A'];
  return ['SL', '3E', '3A', '2A', '1A'];
}

function cleanCityFromStationName(stationName, fallbackCode) {
  if (!stationName) return fallbackCode;
  return (
    stationName
      .replace(
        /\b(JN|JUNCTION|TERMINUS|TERMINAL|CENTRAL|CANTT|CANTONMENT|TOWN|CITY|ROAD|HALT|PH|MG|BG)\b/gi,
        ''
      )
      .replace(/\s+/g, ' ')
      .trim() || stationName.trim()
  );
}

async function fetchCancelledTrainNumbers() {
  const redisKey = 'railroad:irctc:cancelled_trains';
  const cached = await cacheGetJson(redisKey);
  if (Array.isArray(cached)) {
    return new Set(cached);
  }

  try {
    const json = await fetchIrctcJson('https://api.irctc.dev/api/v1/trains/cancelled', 0);
    const list = Array.isArray(json?.data)
      ? json.data
      : Array.isArray(json?.cancelledTrains)
        ? json.cancelledTrains
        : Array.isArray(json?.trains)
          ? json.trains
          : [];
    const arr = list
      .map((item) => String(item.trainNo || item.trainNumber || item).trim())
      .filter(Boolean);
    await cacheSetJson(redisKey, arr, CANCELLED_TTL_SEC);
    return new Set(arr);
  } catch {
    return new Set();
  }
}

async function fetchTrainMasterInfo(trainNo) {
  const num = String(trainNo || '').trim();
  if (!num) return null;

  const redisKey = `railroad:irctc:train_master:${num}`;
  const cached = await cacheGetJson(redisKey);
  if (cached) return cached;

  try {
    const json = await fetchIrctcJson(
      `https://api.irctc.dev/api/v1/trains/${encodeURIComponent(num)}`,
      0
    );
    const data = json?.data || json?.train || json;
    if (!data) return null;

    const info = {
      trainNo: num,
      trainName: String(data.trainName || data.name || '').trim(),
      runningDays: data.runningDays || data.runsOn || data.daysOfRun || null,
      classes: Array.isArray(data.classes)
        ? data.classes
        : Array.isArray(data.availableClasses)
          ? data.availableClasses
          : []
    };
    await cacheSetJson(redisKey, info, TRAIN_MASTER_TTL_SEC);
    return info;
  } catch {
    return null;
  }
}

export async function fetchPnrStatus({ pnr, forceRefresh = false }) {
  const cleanPnr = String(pnr || '').replace(/\D/g, '');
  if (!/^\d{10}$/.test(cleanPnr)) {
    throw new Error('Please enter a valid 10-digit Indian Railways PNR number.');
  }
  if (!env.IRCTC_API_KEY) {
    throw new Error('IRCTC_API_KEY is missing in server/.env');
  }

  const redisKey = `railroad:irctc:pnr:${cleanPnr}`;
  if (!forceRefresh) {
    const cached = await cacheGetJson(redisKey);
    if (cached && cached.pnr === cleanPnr) {
      return { ...cached, cacheStatus: 'REDIS_HIT' };
    }
  }

  const json = await fetchIrctcJson(
    `https://api.irctc.dev/api/v1/pnr/${encodeURIComponent(cleanPnr)}`,
    1
  );
  const data = json?.data || json;
  if (!data || (!data.trainNumber && !data.trainNo && !Array.isArray(data.passengers))) {
    throw new Error(`No active PNR record found for ${cleanPnr}. Check the digits or verify if the journey has passed.`);
  }

  const rawFrom = data.from || data.boardingPoint || data.source || {};
  const rawTo = data.to || data.destination || data.reservationUpto || {};

  const fromCode = String(
    typeof rawFrom === 'object'
      ? rawFrom.code || rawFrom.stationCode || ''
      : data.fromCode || data.boardingStation || rawFrom || ''
  )
    .trim()
    .toUpperCase();

  const toCode = String(
    typeof rawTo === 'object'
      ? rawTo.code || rawTo.stationCode || ''
      : data.toCode || data.destinationStation || rawTo || ''
  )
    .trim()
    .toUpperCase();

  const [fromMeta, toMeta] = await Promise.all([
    fromCode ? fetchStationMetadata(fromCode) : Promise.resolve(null),
    toCode ? fetchStationMetadata(toCode) : Promise.resolve(null)
  ]);

  const fromName = String(
    (typeof rawFrom === 'object' && (rawFrom.name || rawFrom.stationName)) ||
      fromMeta?.name ||
      fromCode
  ).trim();
  const fromCity = String(fromMeta?.city || cleanCityFromStationName(fromName, fromCode)).trim();

  const toName = String(
    (typeof rawTo === 'object' && (rawTo.name || rawTo.stationName)) ||
      toMeta?.name ||
      toCode
  ).trim();
  const toCity = String(toMeta?.city || cleanCityFromStationName(toName, toCode)).trim();

  const rawJourneyDate =
    data.dateOfJourney ||
    data.boardingDate ||
    data.journeyDate ||
    (typeof rawFrom === 'object' ? rawFrom.date || rawFrom.departureDate : '') ||
    data.doj ||
    (typeof rawFrom === 'object' ? rawFrom.time : '') ||
    '';
  const travelDate = parseAnyDateToIso(rawJourneyDate);

  const rawPassengers = Array.isArray(data.passengers)
    ? data.passengers
    : Array.isArray(data.passengerList)
      ? data.passengerList
      : [];

  const passengers = rawPassengers.map((p, idx) => {
    const currentStatus = String(
      p.currentStatus || p.current_status || p.status || 'UNKNOWN'
    ).trim();
    const bookingStatus = String(
      p.bookingStatus || p.booking_status || currentStatus
    ).trim();
    const upper = currentStatus.toUpperCase();

    const isWaitlisted =
      upper.includes('WL') || upper.includes('WAITLIST') || upper.includes('REGRET');
    const isRac = upper.includes('RAC');
    const isConfirmed =
      !isWaitlisted &&
      !isRac &&
      (upper.includes('CNF') ||
        upper.includes('CONFIRM') ||
        /^[A-Z]{1,3}\d*\s*\/\s*\d+/.test(upper));

    const { coach, berthNumber, berth, seatLabel } = extractPassengerSeatDetails(
      p,
      currentStatus,
      bookingStatus
    );

    return {
      number: Number(p.number || p.passengerNo || idx + 1),
      bookingStatus,
      currentStatus,
      coach,
      berthNumber,
      berth,
      seatLabel,
      isConfirmed,
      isWaitlisted,
      isRac
    };
  });

  const hasWaitlist = passengers.some((p) => p.isWaitlisted);
  const hasRac = passengers.some((p) => p.isRac);
  const hasSeatDetails = passengers.some((p) => Boolean(p.seatLabel));
  const chartStatus = String(
    data.chartStatus || (data.chartPrepared ? 'Chart Prepared' : 'Chart Not Prepared')
  ).trim();
  const chartPrepared =
    Boolean(data.chartPrepared) || /prepared/i.test(chartStatus) && !/not\s+prepared/i.test(chartStatus);

  const needsRescue = hasWaitlist || hasRac;
  const rescueReason = hasWaitlist
    ? chartPrepared
      ? 'Final chart prepared with Waitlisted passengers — book a backup Rail + Bus route immediately.'
      : 'Passenger(s) currently Waitlisted — launch a backup Rail + Bus rescue plan before seats sell out.'
    : hasRac
      ? 'Ticket is in RAC — check confirmed Rail + Bus alternatives if you need a full berth.'
      : 'All passengers confirmed — you can still compare faster multi-modal options if needed.';

  const normalizedPnr = {
    pnr: cleanPnr,
    trainNo: String(data.trainNumber || data.trainNo || '').trim(),
    trainName: String(data.trainName || data.name || 'Indian Railways Express').trim(),
    classCode: String(data.class || data.classCode || data.journeyClass || '').trim().toUpperCase(),
    quota: String(data.quota || 'GN').trim().toUpperCase(),
    from: {
      code: fromCode,
      name: fromName,
      city: fromCity
    },
    to: {
      code: toCode,
      name: toName,
      city: toCity
    },
    travelDate,
    displayDate: formatIrctcShortDate(travelDate),
    chartStatus,
    chartPrepared,
    passengers,
    hasSeatDetails,
    hasWaitlist,
    hasRac,
    needsRescue,
    rescueReason,
    refreshedAt: new Date().toISOString()
  };

  await cacheSetJson(redisKey, normalizedPnr, PNR_CACHE_TTL_SEC);
  return { ...normalizedPnr, cacheStatus: 'LIVE_FETCH' };
}

export async function fetchTrainLiveAndCoachPosition({
  trainNo,
  boardingStation = '',
  travelDate = '',
  coaches = [],
  forceRefresh = false
}) {
  const num = String(trainNo || '').trim();
  if (!num) {
    throw new Error('Train number is required for live tracking.');
  }
  if (!env.IRCTC_API_KEY) {
    throw new Error('IRCTC_API_KEY is missing in server/.env');
  }

  const from = String(boardingStation || '').trim().toUpperCase();
  const dateIso = /^\d{4}-\d{2}-\d{2}$/.test(String(travelDate || '').trim())
    ? String(travelDate).trim()
    : getTodayIstIso();
  const targetCoaches = [
    ...new Set(
      (Array.isArray(coaches) ? coaches : [coaches])
        .map((c) => cleanPrsField(c).toUpperCase())
        .filter(Boolean)
    )
  ];

  const redisKey = `railroad:irctc:live_coach:${num}:${from || 'ALL'}:${dateIso}`;
  let cachedPayload = !forceRefresh ? await cacheGetJson(redisKey) : null;

  if (!cachedPayload) {
    const liveUrl = new URL(`https://api.irctc.dev/api/v1/live/${encodeURIComponent(num)}`);
    liveUrl.searchParams.set('date', dateIso);

    const chartUrl = from
      ? new URL(`https://api.irctc.dev/api/v1/trains/${encodeURIComponent(num)}/chart-vacant`)
      : null;
    if (chartUrl) {
      chartUrl.searchParams.set('boardingStation', from);
      chartUrl.searchParams.set('date', dateIso);
      chartUrl.searchParams.set('class', 'ALL');
    }

    const [liveRes, chartRes] = await Promise.allSettled([
      fetchIrctcJson(liveUrl.toString(), 0),
      chartUrl ? fetchIrctcJson(chartUrl.toString(), 0) : Promise.resolve(null)
    ]);

    const liveData =
      liveRes.status === 'fulfilled' ? liveRes.value?.data || liveRes.value : null;
    const chartData =
      chartRes.status === 'fulfilled' ? chartRes.value?.data || chartRes.value : null;

    let liveStatus = null;
    if (liveData) {
      const stops = Array.isArray(liveData.stops) ? liveData.stops : [];
      const currentStop =
        stops.find((s) => String(s.status || '').toLowerCase() === 'current') ||
        [...stops].reverse().find((s) => String(s.status || '').toLowerCase() === 'passed') ||
        null;
      const boardingStop = from
        ? stops.find(
            (s) => String(s.stationCode || s.code || '').trim().toUpperCase() === from
          ) || null
        : null;

      const delayMinRaw = Number(
        liveData.currentDelayMin ?? liveData.delayMin ?? currentStop?.delayMin ?? 0
      );
      const delayMin = Number.isFinite(delayMinRaw) ? Math.max(0, Math.round(delayMinRaw)) : 0;
      const delayStr = String(
        liveData.currentDelayStr ||
          (delayMin > 0 ? `+${delayMin} min` : 'On Time')
      ).trim();

      const currentStation = String(
        liveData.currentLocation ||
          liveData.currentStation ||
          currentStop?.stationName ||
          ''
      ).trim();
      const locationStatus = String(liveData.locationStatus || '').trim();

      if (currentStation || stops.length > 0) {
        liveStatus = {
          available: true,
          locationStatus,
          currentStation,
          delayMin,
          delayStr,
          isDelayed: delayMin >= 10,
          boardingExpectedTime: String(
            boardingStop?.departs || boardingStop?.arrives || ''
          ).trim(),
          boardingDelayMin: Number.isFinite(Number(boardingStop?.delayMin))
            ? Number(boardingStop.delayMin)
            : delayMin,
          lastUpdated: String(liveData.lastUpdated || '').trim()
        };
      }
    }

    const rawCoaches = Array.isArray(chartData?.coaches)
      ? chartData.coaches
      : Array.isArray(chartData?.coachPositions)
        ? chartData.coachPositions
        : Array.isArray(chartData?.vacantByCoach)
          ? chartData.vacantByCoach
          : Array.isArray(chartData)
            ? chartData
            : [];

    const rakeComposition = rawCoaches
      .map((item, idx) => {
        const coachCode = cleanPrsField(item.coach || item.coachName || item.code).toUpperCase();
        if (!coachCode) return null;
        const pos = Number(item.position ?? item.pos ?? item.sequence ?? idx + 1);
        return {
          coach: coachCode,
          classCode: cleanPrsField(item.class || item.classCode).toUpperCase(),
          position: Number.isFinite(pos) && pos > 0 ? pos : idx + 1
        };
      })
      .filter(Boolean)
      .sort((a, b) => a.position - b.position);

    cachedPayload = {
      trainNo: num,
      boardingStation: from,
      travelDate: dateIso,
      liveStatus: liveStatus || {
        available: false,
        delayMin: 0,
        delayStr: 'Live GPS telemetry starts on travel day'
      },
      rakeComposition,
      totalCoaches: rakeComposition.length,
      fetchedAt: new Date().toISOString()
    };

    await cacheSetJson(redisKey, cachedPayload, LIVE_TRACK_CACHE_TTL_SEC);
  }

  const coachPositions = targetCoaches.map((coachCode) => {
    const match = (cachedPayload.rakeComposition || []).find((c) => c.coach === coachCode);
    return {
      coach: coachCode,
      position: match ? match.position : null,
      totalCoaches: cachedPayload.totalCoaches || null,
      label: match
        ? cachedPayload.totalCoaches
          ? `${coachCode}: Coach #${match.position} of ${cachedPayload.totalCoaches} from engine`
          : `${coachCode}: Coach #${match.position} from engine`
        : `${coachCode}: Position available after charting`
    };
  });

  return {
    ...cachedPayload,
    coachPositions
  };
}

export async function fetchTrainFullSchedule({
  trainNo,
  forceRefresh = false
}) {
  const num = String(trainNo || '').trim();
  if (!num) {
    throw new Error('Train number is required');
  }
  if (!env.IRCTC_API_KEY) {
    throw new Error('IRCTC_API_KEY is missing in server/.env');
  }

  const redisKey = `railroad:irctc:train_schedule:${num}`;
  if (!forceRefresh) {
    const cached = await cacheGetJson(redisKey);
    if (cached && Array.isArray(cached.stops) && cached.stops.length > 0) {
      return cached;
    }
  }

  const json = await fetchIrctcJson(
    `https://api.irctc.dev/api/v1/trains/${encodeURIComponent(num)}`,
    1
  );
  const data = json?.data || json?.train || json;
  if (!data) {
    throw new Error(`No route timetable returned for train ${num}`);
  }

  const rawStops = Array.isArray(data.stations)
    ? data.stations
    : Array.isArray(data.route)
      ? data.route
      : Array.isArray(data.stops)
        ? data.stops
        : Array.isArray(data.schedule)
          ? data.schedule
          : [];

  if (rawStops.length === 0) {
    throw new Error(`No intermediate station halts available for train ${num}`);
  }

  let inferredDay = 1;
  let prevClockMins = null;

  const stops = rawStops
    .map((st, idx) => {
      const stationCode = String(st.code || st.stationCode || st.station_code || '')
        .trim()
        .toUpperCase();
      if (!stationCode) return null;

      const stationName = String(
        st.name || st.stationName || st.station_name || stationCode
      ).trim();

      const rawArr = String(st.arrival || st.arrivalTime || st.arr || '').trim();
      const rawDep = String(st.departure || st.departureTime || st.dep || '').trim();
      const arrivalTime =
        rawArr && !/^(source|start|--|00:00:00)$/i.test(rawArr) ? rawArr.slice(0, 5) : '';
      const departureTime =
        rawDep && !/^(dest|destination|end|--|00:00:00)$/i.test(rawDep) ? rawDep.slice(0, 5) : '';

      const explicitDay = Number(st.day ?? st.dayCount ?? st.dayOffset);
      if (Number.isFinite(explicitDay) && explicitDay >= 1) {
        inferredDay = explicitDay;
      } else {
        const arrMins = parseClockMinutes(arrivalTime);
        const depMins = parseClockMinutes(departureTime);
        if (arrMins !== null && prevClockMins !== null && arrMins < prevClockMins) {
          inferredDay += 1;
        }
        if (depMins !== null && arrMins !== null && depMins < arrMins) {
          inferredDay += 1;
        }
        prevClockMins = depMins ?? arrMins ?? prevClockMins;
      }

      const rawDelay =
        st.avgDelayMinutes ?? st.avgDelay ?? st.averageDelay ?? st.delayMinutes ?? null;
      const avgDelayMinutes =
        rawDelay !== null && rawDelay !== undefined && rawDelay !== ''
          ? Number.isNaN(Number(rawDelay))
            ? String(rawDelay)
            : Number(rawDelay)
          : null;

      return {
        serialNo: Number(st.seq || st.serialNo || st.sNo || idx + 1),
        stationCode,
        stationName,
        arrivalTime,
        departureTime,
        haltMinutes: parseHaltMinutes(st.haltMinutes ?? st.halt ?? st.haltTime),
        day: inferredDay,
        distanceKm: Number(st.distanceKm ?? st.distance ?? 0),
        avgDelayMinutes,
        lat: Number(st.lat ?? st.latitude ?? 0) || null,
        lng: Number(st.lng ?? st.lon ?? st.longitude ?? 0) || null
      };
    })
    .filter(Boolean);

  const schedulePayload = {
    trainNo: num,
    trainName: String(data.trainName || data.name || `Train ${num}`).trim(),
    trainType: String(data.trainType || data.type || '').trim(),
    runsOnDays: buildRunsOnMap(data.runningDays || data.runsOn || data.daysOfRun || null),
    stops
  };

  await cacheSetJson(redisKey, schedulePayload, SCHEDULE_CACHE_TTL_SEC);
  return schedulePayload;
}

async function geocodeIndianStation(stationName, city) {
  const queryText = `${city || stationName} railway station India`;
  try {
    const url = new URL('https://nominatim.openstreetmap.org/search');
    url.searchParams.set('q', queryText);
    url.searchParams.set('format', 'json');
    url.searchParams.set('limit', '1');
    url.searchParams.set('countrycodes', 'in');

    const res = await fetch(url.toString(), {
      headers: { 'User-Agent': 'RailRoad-MultiModal-India/1.0' }
    });

    if (!res.ok) return null;
    const results = await res.json();
    if (Array.isArray(results) && results.length > 0) {
      const lat = Number(results[0].lat);
      const lng = Number(results[0].lon);
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        return { lat, lng };
      }
    }
  } catch {
    // Ignore geocoding network failures
  }
  return null;
}

export async function searchAllIndianStations(query) {
  const q = String(query || '').trim();
  if (q.length < 2) return [];

  const redisKey = `railroad:irctc:station_q:${q.toLowerCase()}`;
  const cached = await cacheGetJson(redisKey);
  if (Array.isArray(cached)) {
    return cached;
  }

  if (!env.IRCTC_API_KEY) {
    return [];
  }

  try {
    const url = new URL('https://api.irctc.dev/api/v1/trains/stations');
    url.searchParams.set('q', q);

    const res = await fetch(url.toString(), {
      method: 'GET',
      headers: {
        'x-api-key': env.IRCTC_API_KEY,
        accept: 'application/json'
      },
      signal: AbortSignal.timeout(2000)
    });

    if (!res.ok) return [];
    const json = await res.json();
    const rawList = Array.isArray(json?.data)
      ? json.data
      : Array.isArray(json?.stations)
        ? json.stations
        : Array.isArray(json)
          ? json
          : [];

    const normalized = rawList
      .map((st) => {
        const code = String(st.code || st.stationCode || st.station_code || '')
          .trim()
          .toUpperCase();
        const name = String(st.name || st.stationName || st.station_name || code).trim();
        const state = String(st.state || st.stateName || '').trim();
        const city = String(st.city || cleanCityFromStationName(name, code)).trim();
        const lat = Number(st.lat ?? st.latitude ?? st.coordinates?.lat ?? 0) || null;
        const lng = Number(st.lng ?? st.lon ?? st.longitude ?? st.coordinates?.lng ?? 0) || null;

        return { code, name, city, state, lat, lng };
      })
      .filter((st) => st.code.length > 0);

    await cacheSetJson(redisKey, normalized, STATION_CACHE_TTL_SEC);
    for (const st of normalized) {
      if (st.lat && st.lng) {
        await cacheSetJson(`railroad:irctc:station_meta:${st.code}`, st, STATION_CACHE_TTL_SEC);
      }
    }

    return normalized;
  } catch {
    return [];
  }
}

export async function fetchStationMetadata(stationCode) {
  const code = String(stationCode || '').trim().toUpperCase();
  if (!code) return null;

  const redisKey = `railroad:irctc:station_meta:${code}`;
  const cached = await cacheGetJson(redisKey);
  if (cached) return cached;

  if (!env.IRCTC_API_KEY) return null;

  try {
    let name = code;
    let city = code;
    let state = '';
    let lat = null;
    let lng = null;

    const matches = await searchAllIndianStations(code);
    const exact = matches.find((m) => m.code === code);
    if (exact) {
      name = exact.name;
      city = exact.city;
      state = exact.state;
      lat = exact.lat;
      lng = exact.lng;
    }

    if (!lat || !lng) {
      const geo = await geocodeIndianStation(name, city);
      if (geo) {
        lat = geo.lat;
        lng = geo.lng;
      }
    }

    const metadata = { code, name, city, state, lat, lng };
    await cacheSetJson(redisKey, metadata, STATION_CACHE_TTL_SEC);
    return metadata;
  } catch {
    return null;
  }
}

function classifySeatStatus(statusText) {
  const upper = String(statusText || '').toUpperCase();
  if (
    upper.includes('AVAILABLE') ||
    upper.includes('CURR_AVBL') ||
    upper.includes('CURR AVBL') ||
    upper.includes('CNF') ||
    upper.includes('UNRESERVED')
  ) {
    const countMatch = upper.match(/(\d+)/);
    return {
      isAvailable: true,
      category: 'AVAILABLE',
      seatsCount: countMatch ? Number(countMatch[1]) : null
    };
  }
  if (upper.includes('RAC')) {
    const countMatch = upper.match(/(\d+)/);
    return {
      isAvailable: true,
      category: 'RAC',
      seatsCount: countMatch ? Number(countMatch[1]) : null
    };
  }
  if (upper.includes('WL') || upper.includes('WAITLIST')) {
    return {
      isAvailable: false,
      category: 'WAITLIST',
      seatsCount: 0
    };
  }
  if (
    upper.includes('REGRET') ||
    upper.includes('NOT AVAILABLE') ||
    upper.includes('CANCELLED') ||
    upper.includes('CHART PREPARED') ||
    upper.includes('DEPARTED') ||
    upper.includes('TRAIN DOES NOT RUN')
  ) {
    return {
      isAvailable: false,
      category: 'UNAVAILABLE',
      seatsCount: 0
    };
  }
  return {
    isAvailable: false,
    category: 'UNKNOWN',
    seatsCount: null
  };
}

async function fetchChartVacantFallback({ trainNo, fromCode, dateIso, classCode }) {
  try {
    const url = new URL(
      `https://api.irctc.dev/api/v1/trains/${encodeURIComponent(trainNo)}/chart-vacant`
    );
    url.searchParams.set('boardingStation', fromCode);
    url.searchParams.set('date', dateIso);
    url.searchParams.set('class', classCode);

    const json = await fetchIrctcJson(url.toString(), 0);
    const totalVacant = Number(
      json?.totalVacant ?? json?.data?.totalVacant ?? json?.vacantBerths?.length ?? 0
    );
    if (totalVacant > 0) {
      return {
        status: `CURR_AVBL-${totalVacant}`,
        type: 'AVAILABLE',
        isAvailable: true,
        seatsCount: totalVacant
      };
    }
  } catch {
    // Ignore if chart-vacant isn't applicable
  }
  return null;
}

async function fetchSingleClassAvailability({
  trainNo,
  fromCode,
  toCode,
  dateIso,
  ddmmyyyy,
  classCode,
  quota
}) {
  try {
    const url = new URL(
      `https://api.irctc.dev/api/v1/trains/${encodeURIComponent(trainNo)}/availability`
    );
    url.searchParams.set('from', fromCode);
    url.searchParams.set('to', toCode);
    url.searchParams.set('date', ddmmyyyy);
    url.searchParams.set('class', classCode);
    url.searchParams.set('quota', quota);

    const json = await fetchIrctcJson(url.toString(), 1);
    const list = Array.isArray(json?.availability)
      ? json.availability
      : Array.isArray(json?.data?.availability)
        ? json.data.availability
        : Array.isArray(json?.data)
          ? json.data
          : [];

    const targetDateKey = normalizeDateKey(ddmmyyyy);
    const exactIndex = list.findIndex(
      (entry) => normalizeDateKey(entry.date || entry.journeyDate) === targetDateKey
    );
    const startIdx = exactIndex >= 0 ? exactIndex : 0;
    const exactDay = list[startIdx];

    const upcomingDates = list
      .slice(startIdx, startIdx + 6)
      .map((entry) => {
        const rawD = String(entry.date || entry.journeyDate || '').trim();
        const st = String(
          entry.status ||
            entry.availability ||
            entry.availablityStatus ||
            entry.currentStatus ||
            ''
        ).trim();
        if (!rawD || !st) return null;
        const parsedEntry = classifySeatStatus(st);
        return {
          date: normalizeDateKey(rawD),
          displayDate: formatIrctcShortDate(rawD),
          status: st,
          category: parsedEntry.category,
          isAvailable: parsedEntry.isAvailable,
          seatsCount: parsedEntry.seatsCount
        };
      })
      .filter(Boolean);

    const rawStatus = String(
      exactDay?.status ||
        exactDay?.availability ||
        exactDay?.availablityStatus ||
        exactDay?.currentStatus ||
        exactDay?.current_status ||
        json?.status ||
        json?.data?.status ||
        ''
    ).trim();

    if (!rawStatus) {
      return {
        status: 'Not Running in Class',
        type: 'UNAVAILABLE',
        isAvailable: false,
        seatsCount: 0,
        fareInr: 0,
        upcomingDates: []
      };
    }

    if (/CHART PREPARED/i.test(rawStatus) && dateIso === getTodayIstIso()) {
      const chartVacant = await fetchChartVacantFallback({
        trainNo,
        fromCode,
        dateIso,
        classCode
      });
      if (chartVacant) {
        return { ...chartVacant, fareInr: 0, upcomingDates };
      }
    }

    const parsed = classifySeatStatus(rawStatus);
    const inlineFare = Number(exactDay?.fare || exactDay?.totalFare || json?.fare || 0);

    return {
      status: rawStatus,
      type: exactDay?.type || parsed.category,
      isAvailable: parsed.isAvailable,
      seatsCount: parsed.seatsCount,
      fareInr: inlineFare,
      upcomingDates
    };
  } catch (err) {
    if (/invalid class|not running|does not run/i.test(String(err.message))) {
      return {
        status: 'Not Running in Class',
        type: 'UNAVAILABLE',
        isAvailable: false,
        seatsCount: 0,
        fareInr: 0,
        upcomingDates: []
      };
    }
    return {
      status: 'Check IRCTC',
      type: 'UNKNOWN',
      isAvailable: false,
      seatsCount: null,
      fareInr: 0,
      upcomingDates: []
    };
  }
}

export async function fetchTrainClassFaresAndAvailability({
  trainNo,
  fromCode,
  toCode,
  travelDate,
  quota = 'GN',
  fallbackFare = 0,
  trainName = '',
  trainType = '',
  knownClasses = [],
  checkAllClasses = true,
  skipLiveAvailability = false,
  forceRefresh = false
}) {
  const num = String(trainNo || '').trim();
  const from = String(fromCode || '').trim().toUpperCase();
  const to = String(toCode || '').trim().toUpperCase();
  const dateIso = ensureLiveIsoDate(travelDate);
  const q = String(quota || 'GN').trim().toUpperCase();

  if (!num || !env.IRCTC_API_KEY) {
    return [];
  }

  const fullRedisKey = `railroad:prs:${num}:${from}:${to}:${dateIso}:${q}:FULL`;
  if (!forceRefresh) {
    const cachedFull = await cacheGetJson(fullRedisKey);
    if (Array.isArray(cachedFull) && cachedFull.length > 0) {
      return cachedFull;
    }

    if (!checkAllClasses) {
      const primaryRedisKey = `railroad:prs:${num}:${from}:${to}:${dateIso}:${q}:PRIMARY`;
      const cachedPrimary = await cacheGetJson(primaryRedisKey);
      if (Array.isArray(cachedPrimary) && cachedPrimary.length > 0) {
        return cachedPrimary;
      }
    }
  }

  if (isUnreservedTrain(trainName, trainType)) {
    const urData = [
      {
        classCode: 'UR',
        className: CLASS_DISPLAY_NAMES.UR,
        quota: 'GN',
        fareInr: Number(fallbackFare || 45),
        breakup: null,
        availabilityStatus: 'Unreserved (UTS / Counter)',
        availabilityType: 'AVAILABLE',
        isAvailable: true,
        seatsCount: null,
        upcomingDates: [],
        refreshedAt: new Date().toISOString()
      }
    ];
    await cacheSetJson(fullRedisKey, urData, CLASS_CACHE_TTL_SEC);
    return urData;
  }

  const fareRedisKey = `railroad:irctc:fare:${num}:${from}:${to}:${q}`;
  let fareClasses = await cacheGetJson(fareRedisKey);

  if (!Array.isArray(fareClasses) || fareClasses.length === 0) {
    try {
      const fareUrl = new URL(
        `https://api.irctc.dev/api/v1/trains/${encodeURIComponent(num)}/fare`
      );
      fareUrl.searchParams.set('from', from);
      fareUrl.searchParams.set('to', to);
      fareUrl.searchParams.set('class', 'all');
      fareUrl.searchParams.set('quota', q);

      const fareJson = await fetchIrctcJson(fareUrl.toString(), 1);
      const rawFares = Array.isArray(fareJson?.fares)
        ? fareJson.fares
        : Array.isArray(fareJson?.data?.fares)
          ? fareJson.data.fares
          : Array.isArray(fareJson?.data)
            ? fareJson.data
            : [];

      fareClasses = rawFares
        .map((item) => {
          const code = String(item.class || item.classCode || '').trim().toUpperCase();
          if (!code) return null;
          return {
            classCode: code,
            className: item.className || CLASS_DISPLAY_NAMES[code] || code,
            fareInr: Number(item.totalFare || item.fare || 0),
            breakup: item.breakup || null
          };
        })
        .filter(Boolean);

      if (fareClasses.length > 0) {
        await cacheSetJson(fareRedisKey, fareClasses, STATION_CACHE_TTL_SEC);
      }
    } catch (err) {
      if (/unreserved|does not have prs/i.test(String(err.message))) {
        const urData = [
          {
            classCode: 'UR',
            className: CLASS_DISPLAY_NAMES.UR,
            quota: 'GN',
            fareInr: Number(fallbackFare || 45),
            breakup: null,
            availabilityStatus: 'Unreserved (UTS / Counter)',
            availabilityType: 'AVAILABLE',
            isAvailable: true,
            seatsCount: null,
            upcomingDates: [],
            refreshedAt: new Date().toISOString()
          }
        ];
        await cacheSetJson(fullRedisKey, urData, CLASS_CACHE_TTL_SEC);
        return urData;
      }

      const candidateCodes = inferCandidateClasses(trainName, trainType, knownClasses);
      fareClasses = candidateCodes.map((code) => ({
        classCode: code,
        className: CLASS_DISPLAY_NAMES[code] || code,
        fareInr: Number(fallbackFare || 0),
        breakup: null
      }));
    }
  }

  if (skipLiveAvailability) {
    return fareClasses.map((cls) => ({
      classCode: cls.classCode,
      className: cls.className,
      quota: q,
      fareInr: cls.fareInr,
      breakup: cls.breakup,
      availabilityStatus: 'Fetching live seats...',
      availabilityType: 'PENDING',
      isAvailable: false,
      seatsCount: null,
      upcomingDates: []
    }));
  }

  const ddmmyyyy = formatIsoToDdmmyyyy(dateIso);
  const refreshedAt = new Date().toISOString();

  const enrichedClasses = await Promise.all(
    fareClasses.map(async (cls, i) => {
      const shouldQueryLive = checkAllClasses || i === 0;
      if (!shouldQueryLive) {
        return {
          classCode: cls.classCode,
          className: cls.className,
          quota: q,
          fareInr: cls.fareInr,
          breakup: cls.breakup,
          availabilityStatus: 'Fetching live seats...',
          availabilityType: 'PENDING',
          isAvailable: false,
          seatsCount: null,
          upcomingDates: []
        };
      }

      const avail = await fetchSingleClassAvailability({
        trainNo: num,
        fromCode: from,
        toCode: to,
        dateIso,
        ddmmyyyy,
        classCode: cls.classCode,
        quota: q
      });

      return {
        classCode: cls.classCode,
        className: cls.className,
        quota: q,
        fareInr: cls.fareInr > 0 ? cls.fareInr : avail.fareInr,
        breakup: cls.breakup,
        availabilityStatus: avail.status,
        availabilityType: avail.type,
        isAvailable: avail.isAvailable,
        seatsCount: avail.seatsCount,
        upcomingDates: avail.upcomingDates || [],
        refreshedAt
      };
    })
  );

  const validClasses = enrichedClasses.filter(
    (c) =>
      c.availabilityStatus !== 'Not Running in Class' &&
      !/TRAIN DOES NOT RUN/i.test(c.availabilityStatus)
  );

  const finalClasses = validClasses.length > 0 ? validClasses : enrichedClasses;

  if (finalClasses.some((c) => c.fareInr > 0 || c.availabilityStatus !== 'Check IRCTC')) {
    const targetKey = checkAllClasses
      ? fullRedisKey
      : `railroad:prs:${num}:${from}:${to}:${dateIso}:${q}:PRIMARY`;
    await cacheSetJson(targetKey, finalClasses, CLASS_CACHE_TTL_SEC);
  }

  return finalClasses;
}

export async function enrichSingleTrainLive(
  train,
  { travelDate, quota = 'GN', forceRefresh = false } = {}
) {
  const date = ensureLiveIsoDate(travelDate || train.travelDate);
  const classOptions = await fetchTrainClassFaresAndAvailability({
    trainNo: train.identifier,
    fromCode: train.fromCode,
    toCode: train.toCode,
    travelDate: date,
    quota,
    fallbackFare: train.fareInr,
    trainName: train.trainName,
    trainType: train.availabilityStatus,
    knownClasses: train.knownClasses || [],
    checkAllClasses: true,
    skipLiveAvailability: false,
    forceRefresh
  });

  const pricedClasses = classOptions.filter((c) => c.fareInr > 0);
  const primaryClass =
    pricedClasses.find((c) => c.isAvailable) ||
    (pricedClasses.length > 0
      ? pricedClasses.reduce((min, cur) => (cur.fareInr < min.fareInr ? cur : min))
      : classOptions.find((c) => c.isAvailable) || classOptions[0]);

  const summaryStatus = primaryClass
    ? `${primaryClass.classCode}: ${primaryClass.availabilityStatus}`
    : train.availabilityStatus;

  const resolvedFare =
    primaryClass && primaryClass.fareInr > 0 ? primaryClass.fareInr : train.fareInr;

  return {
    ...train,
    fareInr: resolvedFare,
    availabilityStatus: summaryStatus,
    classOptions,
    liveEnriched: true,
    refreshedAt: new Date().toISOString()
  };
}

export async function fetchTrainsBetween({
  originCode,
  originName,
  destinationCode,
  destinationName,
  travelDate,
  enrichClasses = true,
  forceRefresh = false,
  onTrainEnriched = null
}) {
  if (!env.IRCTC_API_KEY) {
    throw new Error('IRCTC_API_KEY is missing in server/.env. Paste your key from irctc.dev.');
  }

  const from = originCode.trim().toUpperCase();
  const to = destinationCode.trim().toUpperCase();
  const date = ensureLiveIsoDate(travelDate);

  const searchRedisKey = `railroad:irctc:trains_between:${from}:${to}:${date}`;
  let rawTrains = await cacheGetJson(searchRedisKey);

  const cancelledSet = await fetchCancelledTrainNumbers();

  if (!Array.isArray(rawTrains)) {
    const url = new URL('https://api.irctc.dev/api/v1/trains/search');
    url.searchParams.set('from', from);
    url.searchParams.set('to', to);
    url.searchParams.set('date', date);

    const json = await fetchIrctcJson(url.toString(), 1);
    rawTrains = Array.isArray(json?.data)
      ? json.data
      : Array.isArray(json?.trains)
        ? json.trains
        : [];

    if (rawTrains.length > 0) {
      await cacheSetJson(searchRedisKey, rawTrains, TRAIN_MASTER_TTL_SEC);
    }
  }

  const runningTrains = [];
  for (const train of rawTrains) {
    const trainNumber = String(train.trainNo || train.trainNumber || '').trim();
    if (!trainNumber || cancelledSet.has(trainNumber)) continue;

    let runningDays = train.runningDays || train.runsOn || train.daysOfRun || null;
    let knownClasses = Array.isArray(train.classes)
      ? train.classes
      : Array.isArray(train.availableClasses)
        ? train.availableClasses
        : [];

    if (!runningDays && enrichClasses) {
      const master = await fetchTrainMasterInfo(trainNumber);
      if (master) {
        runningDays = master.runningDays;
        if (knownClasses.length === 0) knownClasses = master.classes;
      }
    }

    if (runningDays && !doesTrainRunOnDate(runningDays, date)) {
      continue;
    }

    const trainName = String(train.trainName || 'Indian Railways Express').trim();
    const departureTime = String(train.departure || train.departureTime || '00:00').slice(0, 5);
    const arrivalTime = String(train.arrival || train.arrivalTime || '00:00').slice(0, 5);
    const durationMinutes =
      Number(train.durationMin) || parseDurationToMinutes(String(train.durationStr || ''));
    const distanceKm = Number(train.distance || train.distanceKm || train.totalDistance || 0);
    const baseFareInr = Number(train.estimatedFare || train.fare || 0);
    const trainType = String(train.trainType || 'EXPRESS').trim();
    const runsOnDays = buildRunsOnMap(runningDays);

    runningTrains.push({
      fromCode: from,
      fromName: String(train.fromStationName || originName || from).trim(),
      toCode: to,
      toName: String(train.toStationName || destinationName || to).trim(),
      trainName,
      identifier: trainNumber,
      departureTime,
      arrivalTime,
      durationMinutes,
      distanceKm,
      fareInr: baseFareInr,
      availabilityStatus: trainType,
      runsOnDays,
      knownClasses,
      classOptions: [],
      travelDate: date,
      liveEnriched: false
    });
  }

  if (!enrichClasses || runningTrains.length === 0) {
    return runningTrains;
  }

  const enrichedTrains = await Promise.all(
    runningTrains.map(async (t) => {
      const enriched = await enrichSingleTrainLive(t, {
        travelDate: date,
        quota: 'GN',
        forceRefresh
      });
      if (typeof onTrainEnriched === 'function') {
        onTrainEnriched(enriched);
      }
      return enriched;
    })
  );

  console.log(
    `🚂 IRCTC ${from}->${to} (${date}): ${enrichedTrains.length}/${enrichedTrains.length} trains enriched A-Z`
  );

  return enrichedTrains;
}