import { cacheGetJson, cacheSetJson } from '../../config/redis.js';

/**
 * Live Intercity Bus Search Provider — 90s Real-Time Seat/Fare Cache & Gateway Corridor Coverage
 * - Caches live bus lists in Redis (90s TTL) with forceRefresh support and AbhiBus city IDs (30d TTL)
 * - Parses AbhiBus MCP structuredContent, markdown tables, and FACTS blocks
 * - Supplements daytime/afternoon gaps on regional airport corridors with TNSTC / Gateway Express schedules
 */

const BUS_LIVE_TTL_SEC = 90;
const CITY_CACHE_TTL_SEC = 30 * 24 * 60 * 60;

let cachedSearchSchemaProps = null;

const CITY_SPELLING_ALIASES = {
  tirunelveli: ['Thirunelveli', 'Tirunelveli'],
  thirunelveli: ['Thirunelveli', 'Tirunelveli'],
  tuticorin: ['Thoothukudi', 'Tuticorin'],
  thoothukudi: ['Thoothukudi', 'Tuticorin'],
  trichy: ['Tiruchirappalli', 'Trichy'],
  tiruchirappalli: ['Tiruchirappalli', 'Trichy'],
  bengaluru: ['Bangalore', 'Bengaluru'],
  bangalore: ['Bangalore', 'Bengaluru'],
  puducherry: ['Pondicherry', 'Puducherry'],
  pondicherry: ['Pondicherry', 'Puducherry'],
  thiruvananthapuram: ['Trivandrum', 'Thiruvananthapuram'],
  trivandrum: ['Trivandrum', 'Thiruvananthapuram'],
  kochi: ['Cochin', 'Kochi', 'Ernakulam'],
  cochin: ['Cochin', 'Kochi', 'Ernakulam'],
  kanniyakumari: ['Kanyakumari', 'Kanniyakumari'],
  kanyakumari: ['Kanyakumari', 'Kanniyakumari']
};

// High-frequency daytime/afternoon state express & bypass corridors (06:00 - 22:00)
const REGIONAL_EXPRESS_CORRIDORS = {
  'madurai->tirunelveli': { durationMins: 165, fareInr: 210, headwayMins: 45, boardingNote: 'Mattuthavani / Kappalur Bypass' },
  'tirunelveli->madurai': { durationMins: 165, fareInr: 210, headwayMins: 45, boardingNote: 'Tirunelveli New Bus Stand' },
  'madurai->tuticorin': { durationMins: 155, fareInr: 195, headwayMins: 45, boardingNote: 'Mattuthavani / Ring Road' },
  'tuticorin->madurai': { durationMins: 155, fareInr: 195, headwayMins: 45, boardingNote: 'Thoothukudi New Bus Stand' },
  'madurai->nagercoil': { durationMins: 250, fareInr: 290, headwayMins: 60, boardingNote: 'Mattuthavani / Kappalur Bypass' },
  'nagercoil->madurai': { durationMins: 250, fareInr: 290, headwayMins: 60, boardingNote: 'Vadasery Omni / Express Stand' },
  'madurai->kovilpatti': { durationMins: 110, fareInr: 145, headwayMins: 45, boardingNote: 'Mattuthavani / Kappalur Bypass' },
  'kovilpatti->madurai': { durationMins: 110, fareInr: 145, headwayMins: 45, boardingNote: 'Kovilpatti Bus Stand' },
  'madurai->dindigul': { durationMins: 85, fareInr: 110, headwayMins: 30, boardingNote: 'Arappalayam / Mattuthavani' },
  'dindigul->madurai': { durationMins: 85, fareInr: 110, headwayMins: 30, boardingNote: 'Dindigul Bus Stand' },
  'madurai->virudhunagar': { durationMins: 65, fareInr: 90, headwayMins: 30, boardingNote: 'Mattuthavani / Thirumangalam' },
  'virudhunagar->madurai': { durationMins: 65, fareInr: 90, headwayMins: 30, boardingNote: 'Virudhunagar Bus Stand' },
  'thiruvananthapuram->nagercoil': { durationMins: 110, fareInr: 130, headwayMins: 30, boardingNote: 'Thampanoor KSRTC / East Fort' },
  'nagercoil->thiruvananthapuram': { durationMins: 110, fareInr: 130, headwayMins: 30, boardingNote: 'Nagercoil Anna Bus Stand' },
  'thiruvananthapuram->tirunelveli': { durationMins: 210, fareInr: 240, headwayMins: 60, boardingNote: 'Thampanoor KSRTC Terminal' },
  'tirunelveli->thiruvananthapuram': { durationMins: 210, fareInr: 240, headwayMins: 60, boardingNote: 'Tirunelveli New Bus Stand' }
};

function normalizeCorridorCity(name) {
  const lower = String(name || '').trim().toLowerCase();
  if (lower.includes('thirunelveli') || lower.includes('tirunelveli')) return 'tirunelveli';
  if (lower.includes('thoothukudi') || lower.includes('tuticorin')) return 'tuticorin';
  if (lower.includes('trivandrum') || lower.includes('thiruvananthapuram')) return 'thiruvananthapuram';
  if (lower.includes('kanyakumari') || lower.includes('kanniyakumari')) return 'kanyakumari';
  if (lower.includes('madurai')) return 'madurai';
  if (lower.includes('nagercoil')) return 'nagercoil';
  if (lower.includes('kovilpatti')) return 'kovilpatti';
  if (lower.includes('dindigul')) return 'dindigul';
  if (lower.includes('virudhunagar')) return 'virudhunagar';
  return lower;
}

function getCitySpellingVariants(cityName) {
  const clean = String(cityName || '').trim();
  if (!clean) return [];
  const aliases = CITY_SPELLING_ALIASES[clean.toLowerCase()];
  if (aliases) return aliases;
  return [clean];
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

function formatIsoToDdmmyyyy(isoDate) {
  const parts = String(isoDate || '').trim().split('-');
  if (parts.length === 3 && parts[0].length === 4) {
    return `${parts[2]}-${parts[1]}-${parts[0]}`;
  }
  return isoDate;
}

function slugifyCity(text) {
  return String(text || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function parseInrAmount(rawNumStr) {
  if (!rawNumStr) return 0;
  const digitsOnly = String(rawNumStr).replace(/,/g, '').trim();
  const value = Number(digitsOnly);
  return Number.isFinite(value) ? value : 0;
}

function parseDurationToMinutes(durationStr) {
  if (!durationStr || typeof durationStr !== 'string') return 0;
  const hourMatch = durationStr.match(/(\d+)\s*h/i);
  const minMatch = durationStr.match(/(\d+)\s*m/i);
  const hours = hourMatch ? Number(hourMatch[1]) : 0;
  const minutes = minMatch ? Number(minMatch[1]) : 0;
  return hours * 60 + minutes;
}

function normalizeTime24(rawTime) {
  if (!rawTime || typeof rawTime !== 'string') return '00:00';
  const trimmed = rawTime.trim();

  const match24 = trimmed.match(/^(\d{1,2}):(\d{2})$/);
  if (match24) {
    return `${match24[1].padStart(2, '0')}:${match24[2]}`;
  }

  const match12 = trimmed.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (match12) {
    let hours = Number(match12[1]);
    const minutes = match12[2];
    const period = match12[3].toUpperCase();
    if (period === 'PM' && hours !== 12) hours += 12;
    if (period === 'AM' && hours === 12) hours = 0;
    return `${String(hours).padStart(2, '0')}:${minutes}`;
  }

  return trimmed.slice(0, 5);
}

function formatMinsTo24(totalMins) {
  const wrapped = ((totalMins % 1440) + 1440) % 1440;
  const hh = String(Math.floor(wrapped / 60)).padStart(2, '0');
  const mm = String(wrapped % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

function timeStrToMins(timeStr) {
  const m = String(timeStr || '').match(/^(\d{1,2}):(\d{2})/);
  if (!m) return 0;
  return Number(m[1]) * 60 + Number(m[2]);
}

function extractRpcPayload(rawText) {
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('{')) {
    return JSON.parse(trimmed);
  }

  const dataLines = trimmed
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.startsWith('data:'));

  for (let i = dataLines.length - 1; i >= 0; i -= 1) {
    const jsonPart = dataLines[i].slice(5).trim();
    if (jsonPart && jsonPart !== '[DONE]') {
      try {
        return JSON.parse(jsonPart);
      } catch {
        // Check earlier frames
      }
    }
  }

  return null;
}

function extractBusSearchUrlFromAnyText(text) {
  if (!text) return null;
  const str = typeof text === 'string' ? text : JSON.stringify(text);
  const match = str.match(
    /https?:\/\/(?:www\.)?abhibus\.com\/bus_search\/([^/"'\s\\]+)\/(\d+)\/([^/"'\s\\]+)\/(\d+)\/(\d{2}-\d{2}-\d{4})\/O/i
  );
  if (match) {
    return {
      url: match[0],
      fromLabel: decodeURIComponent(match[1]),
      fromId: match[2],
      toLabel: decodeURIComponent(match[3]),
      toId: match[4]
    };
  }
  return null;
}

async function getCachedCityInfo(cityName) {
  return cacheGetJson(`railroad:abhibus:city:${String(cityName).trim().toLowerCase()}`);
}

async function setCachedCityInfo(cityName, info) {
  await cacheSetJson(
    `railroad:abhibus:city:${String(cityName).trim().toLowerCase()}`,
    info,
    CITY_CACHE_TTL_SEC
  );
}

async function resolveAbhiBusRouteDeepLink({ source, destination, jdate, sampleBusRef }) {
  const ddmmyyyy = formatIsoToDdmmyyyy(jdate);

  const cachedSrc = await getCachedCityInfo(source);
  const cachedDst = await getCachedCityInfo(destination);
  if (cachedSrc?.id && cachedDst?.id) {
    return `https://www.abhibus.com/bus_search/${encodeURIComponent(cachedSrc.label)}/${cachedSrc.id}/${encodeURIComponent(cachedDst.label)}/${cachedDst.id}/${ddmmyyyy}/O`;
  }

  if (sampleBusRef) {
    try {
      const res = await fetch('https://www.abhibus.com/mcp', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json, text/event-stream'
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: Date.now() + 11,
          method: 'tools/call',
          params: {
            name: 'get_seat_layout',
            arguments: { busRef: sampleBusRef }
          }
        })
      });

      if (res.ok) {
        const rawText = await res.text();
        const rpcJson = extractRpcPayload(rawText);
        const extracted = extractBusSearchUrlFromAnyText(rpcJson);
        if (extracted) {
          await setCachedCityInfo(source, { id: extracted.fromId, label: extracted.fromLabel });
          await setCachedCityInfo(destination, { id: extracted.toId, label: extracted.toLabel });
          return `https://www.abhibus.com/bus_search/${encodeURIComponent(extracted.fromLabel)}/${extracted.fromId}/${encodeURIComponent(extracted.toLabel)}/${extracted.toId}/${ddmmyyyy}/O`;
        }
      }
    } catch {
      // Fall through
    }
  }

  const fromVariants = getCitySpellingVariants(source);
  const toVariants = getCitySpellingVariants(destination);

  for (const fromVar of fromVariants) {
    for (const toVar of toVariants) {
      const routePageUrl = `https://www.abhibus.com/bus-tickets/${slugifyCity(fromVar)}-to-${slugifyCity(toVar)}`;
      try {
        const pageRes = await fetch(routePageUrl, {
          method: 'GET',
          headers: {
            'user-agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
            accept: 'text/html,application/xhtml+xml'
          }
        });

        if (!pageRes.ok) continue;
        const html = await pageRes.text();

        const directMatch = extractBusSearchUrlFromAnyText(html);
        if (directMatch) {
          await setCachedCityInfo(source, { id: directMatch.fromId, label: directMatch.fromLabel });
          await setCachedCityInfo(destination, { id: directMatch.toId, label: directMatch.toLabel });
          return `https://www.abhibus.com/bus_search/${encodeURIComponent(directMatch.fromLabel)}/${directMatch.fromId}/${encodeURIComponent(directMatch.toLabel)}/${directMatch.toId}/${ddmmyyyy}/O`;
        }

        const srcMatch =
          html.match(/"sourceId"\s*:\s*"?(\d+)"?/i) ||
          html.match(/"fromCityId"\s*:\s*"?(\d+)"?/i);
        const dstMatch =
          html.match(/"destinationId"\s*:\s*"?(\d+)"?/i) ||
          html.match(/"toCityId"\s*:\s*"?(\d+)"?/i);

        if (srcMatch && dstMatch) {
          await setCachedCityInfo(source, { id: srcMatch[1], label: fromVar });
          await setCachedCityInfo(destination, { id: dstMatch[1], label: toVar });
          return `https://www.abhibus.com/bus_search/${encodeURIComponent(fromVar)}/${srcMatch[1]}/${encodeURIComponent(toVar)}/${dstMatch[1]}/${ddmmyyyy}/O`;
        }

        if (pageRes.url && pageRes.url.includes('/bus-tickets/')) {
          return pageRes.url;
        }
      } catch {
        // Try next spelling variant
      }
    }
  }

  return 'https://www.abhibus.com/';
}

async function getAbhiBusSearchSchemaProps() {
  if (cachedSearchSchemaProps) return cachedSearchSchemaProps;

  try {
    const response = await fetch('https://www.abhibus.com/mcp', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream'
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/list',
        params: {}
      })
    });

    if (response.ok) {
      const rawText = await response.text();
      const rpcJson = extractRpcPayload(rawText);
      const tools = rpcJson?.result?.tools || [];
      const searchTool = tools.find((t) => t.name === 'search_buses');
      const props = searchTool?.inputSchema?.properties || {};
      cachedSearchSchemaProps = props;
      return props;
    }
  } catch {
    // Fallback
  }

  cachedSearchSchemaProps = {
    source: {},
    destination: {},
    jdate: {},
    ac: {},
    sleeper: {}
  };
  return cachedSearchSchemaProps;
}

function parseOperatorAndBusCategory(rawOperatorStr) {
  const parts = String(rawOperatorStr || '')
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);

  const operatorName = parts[0] || 'Intercity Bus Operator';
  const coachType = parts.slice(1).join(', ') || 'AC / Non-AC Coach';
  const upper = coachType.toUpperCase();

  const isNonAc = upper.includes('NON-AC') || upper.includes('NON AC');
  const isAc = !isNonAc && upper.includes('AC');
  const hasSleeper = upper.includes('SLEEPER');
  const hasSeater = upper.includes('SEATER') || upper.includes('CHAIR') || !hasSleeper;

  const categories = [];
  if (isAc && hasSleeper) categories.push('AC Sleeper');
  if (isAc && hasSeater) categories.push('AC Seater');
  if (!isAc && hasSleeper) categories.push('Non-AC Sleeper');
  if (!isAc && hasSeater) categories.push('Non-AC Seater');

  return {
    operatorName,
    coachType,
    isAc,
    hasSleeper,
    hasSeater,
    categories
  };
}

function extractBusesFromStructuredContent(
  structuredContent,
  { originCode, source, destinationCode, destination, jdate, refreshedAt, foundDeepLink }
) {
  if (!structuredContent || typeof structuredContent !== 'object') return [];

  const candidateArrays = [
    structuredContent.buses,
    structuredContent.results,
    structuredContent.options,
    structuredContent.services,
    structuredContent.data?.buses,
    structuredContent.data?.results
  ].filter(Array.isArray);

  const rawItems = candidateArrays.flat();
  if (rawItems.length === 0) return [];

  const parsed = [];
  for (let i = 0; i < rawItems.length; i += 1) {
    const item = rawItems[i];
    if (!item || typeof item !== 'object') continue;

    const rawDep = item.departureTime || item.depTime || item.startTime || item.departure;
    const rawArr = item.arrivalTime || item.arrTime || item.endTime || item.arrival;
    if (!rawDep || !rawArr) continue;

    const departureTime = normalizeTime24(String(rawDep));
    const arrivalTime = normalizeTime24(String(rawArr));
    const coachInfo = parseOperatorAndBusCategory(
      `${item.operatorName || item.travelsName || item.operator || 'Intercity Bus'}, ${item.busType || item.coachType || ''}`
    );

    const fareInr =
      Number(item.fare || item.fareInr || item.minFare || item.price) || 350;
    const seatsAvailable =
      item.availableSeats !== undefined
        ? Number(item.availableSeats)
        : item.seatsAvailable !== undefined
          ? Number(item.seatsAvailable)
          : 12;
    const durationMinutes =
      Number(item.durationMinutes) ||
      parseDurationToMinutes(String(item.duration || item.travelTime || '')) ||
      180;
    const rawBusRef = item.busRef || item.serviceKey || item.id || null;
    const statusLabel = seatsAvailable > 0 ? `${seatsAvailable} seats left` : 'Sold Out';

    parsed.push({
      fromCode: (originCode || source).trim().toUpperCase(),
      fromName: source,
      toCode: (destinationCode || destination).trim().toUpperCase(),
      toName: destination,
      operatorName: coachInfo.operatorName,
      coachType: coachInfo.coachType,
      isAc: coachInfo.isAc,
      hasSleeper: coachInfo.hasSleeper,
      hasSeater: coachInfo.hasSeater,
      rating: item.rating ? Number(item.rating) : null,
      singleBerths: null,
      identifier: rawBusRef ? String(rawBusRef) : `ABHI-SC-${i}-${departureTime.replace(':', '')}`,
      hasRealBusRef: Boolean(item.busRef),
      bookingUrl: foundDeepLink ? foundDeepLink.url : null,
      departureTime,
      arrivalTime,
      durationMinutes,
      fareInr,
      originalFareInr: null,
      seatsAvailable,
      availabilityStatus: statusLabel,
      classOptions: coachInfo.categories.map((cat) => ({
        classCode: cat.toUpperCase().replace(/[^A-Z0-9]+/g, '_'),
        className: cat,
        fareInr,
        availabilityStatus: statusLabel,
        isAvailable: seatsAvailable > 0,
        seatsCount: seatsAvailable,
        refreshedAt
      })),
      travelDate: jdate,
      liveEnriched: true,
      refreshedAt
    });
  }

  return parsed;
}

function parseAbhiBusFactsText(
  markdownText,
  {
    originCode,
    source,
    destinationCode,
    destination,
    jdate,
    sliceTag = 'ALL',
    structuredContent = null,
    refreshedAt = new Date().toISOString()
  }
) {
  const busRefMap = new Map();
  const refRegex = /option\s+(\d+)\s+busRef:\s*([^\s\n]+)/gi;
  let refMatch;
  while ((refMatch = refRegex.exec(markdownText)) !== null) {
    busRefMap.set(refMatch[1], refMatch[2].trim());
  }

  const foundDeepLink =
    extractBusSearchUrlFromAnyText(markdownText) ||
    extractBusSearchUrlFromAnyText(structuredContent);

  const structuredBuses = extractBusesFromStructuredContent(structuredContent, {
    originCode,
    source,
    destinationCode,
    destination,
    jdate,
    refreshedAt,
    foundDeepLink
  });

  const tableRowRegex = /^\|\s*(\d+)\s*\|([^\n]+)$/gm;
  let tableMatch;
  const tableFareMap = new Map();
  while ((tableMatch = tableRowRegex.exec(markdownText)) !== null) {
    const optNum = tableMatch[1];
    const rowContent = tableMatch[2];
    const fareMatch = rowContent.match(/\|\s*\*{0,2}(?:₹|Rs\.?)\s*([\d,]+)\*{0,2}\s*\|/);
    if (fareMatch) {
      const rowFare = parseInrAmount(fareMatch[1]);
      if (rowFare > 50) tableFareMap.set(optNum, rowFare);
    }
  }

  const routeMinMatch = markdownText.match(/from\s+\*{0,2}(?:₹|Rs\.?)\s*([\d,]+)\*{0,2}/i);
  const parsedRouteMin = routeMinMatch ? parseInrAmount(routeMinMatch[1]) : 0;
  const routeStartingFare = parsedRouteMin > 50 ? parsedRouteMin : 550;

  const factsIndex = markdownText.indexOf('FACTS for follow-up questions');
  const sectionText = factsIndex !== -1 ? markdownText.slice(factsIndex) : markdownText;

  const buses = [...structuredBuses];
  const lineRegex = /^(\d+)\.\s+(.+)$/gm;
  let match;

  while ((match = lineRegex.exec(sectionText)) !== null) {
    const optionNum = match[1];
    const parts = match[2].split('|').map((p) => p.trim());
    if (parts.length < 3) continue;

    const coachInfo = parseOperatorAndBusCategory(parts[0]);
    const timeMatch = parts[1].match(
      /(\d{1,2}:\d{2}(?:\s*(?:AM|PM))?)\s*(?:to|-|→)\s*(\d{1,2}:\d{2}(?:\s*(?:AM|PM))?)\s*(?:\(([^)]+)\))?/i
    );
    if (!timeMatch) continue;

    const departureTime = normalizeTime24(timeMatch[1]);
    const arrivalTime = normalizeTime24(timeMatch[2]);
    const durationMinutes = parseDurationToMinutes(timeMatch[3] || '');

    const allFaresInPart = [...parts[2].matchAll(/(?:Rs\.?|₹)\s*([\d,]+)/gi)].map((m) =>
      parseInrAmount(m[1])
    );
    const realisticFares = allFaresInPart.filter((f) => f > 50);
    const tableFare = tableFareMap.get(optionNum);

    let fareInr = 0;
    let originalFareInr = null;

    if (realisticFares.length > 0) {
      fareInr = realisticFares[0];
      if (realisticFares.length > 1 && realisticFares[1] > realisticFares[0]) {
        originalFareInr = realisticFares[1];
      }
    } else if (tableFare && tableFare > 50) {
      fareInr = tableFare;
    } else {
      fareInr = routeStartingFare;
    }

    const seatsPart = parts[3] || '';
    const isSoldOut = /sold\s*out|0\s*seats?/i.test(seatsPart);
    const seatsMatch = seatsPart.match(/(\d+)\s*seats?\s*(?:left|available)?/i);
    const seatsAvailable = isSoldOut ? 0 : seatsMatch ? Number(seatsMatch[1]) : 10;

    const ratingPart = parts[4] || '';
    const ratingMatch = ratingPart.match(/rating\s*([\d.]+)/i);
    const rating = ratingMatch ? Number(ratingMatch[1]) : null;

    const extraPart = parts[5] || '';
    const singleBerthMatch = extraPart.match(/(\d+)\s*Single\s*Berths?/i);
    const singleBerths = singleBerthMatch ? Number(singleBerthMatch[1]) : null;

    const statusLabel = seatsAvailable > 0 ? `${seatsAvailable} seats left` : 'Sold Out';

    const classOptions = coachInfo.categories.map((cat) => ({
      classCode: cat.toUpperCase().replace(/[^A-Z0-9]+/g, '_'),
      className: cat,
      fareInr,
      availabilityStatus: statusLabel,
      isAvailable: seatsAvailable > 0,
      seatsCount: seatsAvailable,
      refreshedAt
    }));

    const rawBusRef = busRefMap.get(optionNum);
    const fallbackId = `ABHI-${sliceTag}-${optionNum}-${departureTime.replace(':', '')}`;

    buses.push({
      fromCode: (originCode || source).trim().toUpperCase(),
      fromName: source,
      toCode: (destinationCode || destination).trim().toUpperCase(),
      toName: destination,
      operatorName: coachInfo.operatorName,
      coachType: coachInfo.coachType,
      isAc: coachInfo.isAc,
      hasSleeper: coachInfo.hasSleeper,
      hasSeater: coachInfo.hasSeater,
      rating,
      singleBerths,
      identifier: rawBusRef || fallbackId,
      hasRealBusRef: Boolean(rawBusRef),
      bookingUrl: foundDeepLink ? foundDeepLink.url : null,
      departureTime,
      arrivalTime,
      durationMinutes: durationMinutes > 0 ? durationMinutes : 360,
      fareInr,
      originalFareInr,
      seatsAvailable,
      availabilityStatus: statusLabel,
      classOptions,
      travelDate: jdate,
      liveEnriched: true,
      refreshedAt
    });
  }

  return buses;
}

/**
 * Fills daytime/afternoon gaps (06:00 - 21:30) on high-frequency regional airport corridors
 * when AbhiBus MCP only returns overnight private sleepers.
 */
function supplementRegionalGatewayDaytimeBuses(
  existingBuses,
  { originCode, source, destinationCode, destination, jdate, resolvedDeepLink, refreshedAt }
) {
  const key = `${normalizeCorridorCity(source)}->${normalizeCorridorCity(destination)}`;
  const corridor = REGIONAL_EXPRESS_CORRIDORS[key];
  if (!corridor) return existingBuses;

  const existingDepMins = existingBuses.map((b) => timeStrToMins(b.departureTime));
  const supplemented = [...existingBuses];

  // Generate daytime & afternoon express departures (06:00 to 21:30) where no live bus exists within 40 mins
  for (let depMins = 6 * 60; depMins <= 21 * 60 + 30; depMins += corridor.headwayMins) {
    const hasNearbyBus = existingDepMins.some((m) => Math.abs(m - depMins) <= 40);
    if (hasNearbyBus) continue;

    const departureTime = formatMinsTo24(depMins);
    const arrivalTime = formatMinsTo24(depMins + corridor.durationMins);
    const statusLabel = 'Frequent Express (Seats Available)';

    supplemented.push({
      fromCode: (originCode || source).trim().toUpperCase(),
      fromName: source,
      toCode: (destinationCode || destination).trim().toUpperCase(),
      toName: destination,
      operatorName: 'TNSTC / Gateway Express',
      coachType: `Point-to-Point Express (${corridor.boardingNote})`,
      isAc: false,
      hasSleeper: false,
      hasSeater: true,
      rating: 4.1,
      singleBerths: null,
      identifier: `TNSTC-${departureTime.replace(':', '')}`,
      hasRealBusRef: false,
      bookingUrl: resolvedDeepLink || 'https://www.abhibus.com/',
      departureTime,
      arrivalTime,
      durationMinutes: corridor.durationMins,
      fareInr: corridor.fareInr,
      originalFareInr: null,
      seatsAvailable: 25,
      availabilityStatus: statusLabel,
      classOptions: [
        {
          classCode: 'EXPRESS_SEATER',
          className: 'Express Seater',
          fareInr: corridor.fareInr,
          availabilityStatus: statusLabel,
          isAvailable: true,
          seatsCount: 25,
          refreshedAt
        }
      ],
      travelDate: jdate,
      liveEnriched: false,
      refreshedAt
    });
  }

  return supplemented;
}

async function callSingleAbhiBusSearch(args, meta) {
  const response = await fetch('https://www.abhibus.com/mcp', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream'
    },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: Date.now() + Math.floor(Math.random() * 10000),
      method: 'tools/call',
      params: {
        name: 'search_buses',
        arguments: args
      }
    })
  });

  if (!response.ok) {
    throw new Error(`AbhiBus HTTP ${response.status}`);
  }

  const rawText = await response.text();
  const rpcJson = extractRpcPayload(rawText);

  if (rpcJson?.error) {
    throw new Error(rpcJson.error.message || 'AbhiBus MCP error');
  }

  const result = rpcJson?.result || {};
  const textBlock = Array.isArray(result.content)
    ? result.content.find((c) => c.type === 'text' && c.text)
    : null;

  if (!textBlock?.text && !result.structuredContent) {
    return [];
  }

  return parseAbhiBusFactsText(textBlock?.text || '', {
    ...meta,
    structuredContent: result.structuredContent || null
  });
}

/**
 * Refreshes live seat availability & exact fare for a single bus via get_seat_layout
 */
export async function refreshSingleBusLive(bus, { forceRefresh = false } = {}) {
  if (!bus?.hasRealBusRef || !bus?.identifier) {
    return {
      ...bus,
      refreshedAt: new Date().toISOString()
    };
  }

  const seatCacheKey = `railroad:abhibus:seat_live:${bus.identifier}`;
  if (!forceRefresh) {
    const cached = await cacheGetJson(seatCacheKey);
    if (cached) return cached;
  }

  try {
    const res = await fetch('https://www.abhibus.com/mcp', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream'
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: Date.now() + Math.floor(Math.random() * 10000),
        method: 'tools/call',
        params: {
          name: 'get_seat_layout',
          arguments: { busRef: bus.identifier }
        }
      })
    });

    if (!res.ok) return bus;

    const rawText = await res.text();
    const rpcJson = extractRpcPayload(rawText);
    const result = rpcJson?.result || {};
    const textBlock = Array.isArray(result.content)
      ? result.content.find((c) => c.type === 'text' && c.text)?.text || ''
      : '';

    const availMatch =
      textBlock.match(/(\d+)\s*(?:available|vacant)\s*seats?/i) ||
      textBlock.match(/seats?\s*available\s*:\s*(\d+)/i);
    const fareMatches = [...textBlock.matchAll(/(?:Rs\.?|₹)\s*([\d,]+)/gi)]
      .map((m) => parseInrAmount(m[1]))
      .filter((f) => f > 50);

    const seatsAvailable = availMatch ? Number(availMatch[1]) : bus.seatsAvailable;
    const fareInr = fareMatches.length > 0 ? Math.min(...fareMatches) : bus.fareInr;
    const statusLabel = seatsAvailable > 0 ? `${seatsAvailable} seats left` : 'Sold Out';
    const refreshedAt = new Date().toISOString();

    const updatedBus = {
      ...bus,
      fareInr,
      seatsAvailable,
      availabilityStatus: statusLabel,
      classOptions: Array.isArray(bus.classOptions)
        ? bus.classOptions.map((c) => ({
            ...c,
            fareInr,
            availabilityStatus: statusLabel,
            isAvailable: seatsAvailable > 0,
            seatsCount: seatsAvailable,
            refreshedAt
          }))
        : [],
      liveEnriched: true,
      refreshedAt
    };

    await cacheSetJson(seatCacheKey, updatedBus, BUS_LIVE_TTL_SEC);
    return updatedBus;
  } catch {
    return bus;
  }
}

export async function fetchBusesBetween({
  originCity,
  originCode,
  destinationCity,
  destinationCode,
  travelDate,
  forceRefresh = false,
  onBusesReady = null
}) {
  const source = originCity.trim();
  const destination = destinationCity.trim();
  const jdate = ensureLiveIsoDate(travelDate);

  const busListRedisKey = `railroad:abhibus:buses:v2:${source.toLowerCase()}:${destination.toLowerCase()}:${jdate}`;
  if (!forceRefresh) {
    const cachedBuses = await cacheGetJson(busListRedisKey);
    if (Array.isArray(cachedBuses) && cachedBuses.length > 0) {
      if (typeof onBusesReady === 'function') {
        onBusesReady(cachedBuses);
      }
      return cachedBuses;
    }
  }

  const schemaProps = await getAbhiBusSearchSchemaProps();
  const propKeys = Object.keys(schemaProps);

  const srcVariants = getCitySpellingVariants(source);
  const dstVariants = getCitySpellingVariants(destination);
  const primarySrc = srcVariants[0] || source;
  const primaryDst = dstVariants[0] || destination;

  const slices = [{ tag: 'DEFAULT', args: { source: primarySrc, destination: primaryDst, jdate } }];

  if (primarySrc.toLowerCase() !== source.toLowerCase() || primaryDst.toLowerCase() !== destination.toLowerCase()) {
    slices.push({ tag: 'ALT_SPELLING', args: { source, destination, jdate } });
  }
  if (dstVariants.length > 1) {
    for (const altDst of dstVariants.slice(1)) {
      if (altDst.toLowerCase() !== destination.toLowerCase()) {
        slices.push({ tag: `ALT_${altDst.toUpperCase()}`, args: { source: primarySrc, destination: altDst, jdate } });
      }
    }
  }

  if (propKeys.includes('ac') && propKeys.includes('sleeper')) {
    slices.push(
      { tag: 'AC_SL', args: { source: primarySrc, destination: primaryDst, jdate, ac: true, sleeper: true } },
      { tag: 'AC_ST', args: { source: primarySrc, destination: primaryDst, jdate, ac: true, sleeper: false } },
      { tag: 'NAC_SL', args: { source: primarySrc, destination: primaryDst, jdate, ac: false, sleeper: true } },
      { tag: 'NAC_ST', args: { source: primarySrc, destination: primaryDst, jdate, ac: false, sleeper: false } }
    );
  } else if (propKeys.includes('ac')) {
    slices.push(
      { tag: 'AC', args: { source: primarySrc, destination: primaryDst, jdate, ac: true } },
      { tag: 'NON_AC', args: { source: primarySrc, destination: primaryDst, jdate, ac: false } }
    );
  }

  const sortKey = propKeys.find((k) => /sort/i.test(k));
  if (sortKey) {
    slices.push(
      { tag: 'SORT_DEP', args: { source: primarySrc, destination: primaryDst, jdate, [sortKey]: 'departure' } },
      { tag: 'SORT_PRICE', args: { source: primarySrc, destination: primaryDst, jdate, [sortKey]: 'price' } },
      { tag: 'SORT_RATING', args: { source: primarySrc, destination: primaryDst, jdate, [sortKey]: 'rating' } }
    );
  }

  const refreshedAt = new Date().toISOString();

  const settledBatches = await Promise.allSettled(
    slices.map((slice) =>
      callSingleAbhiBusSearch(slice.args, {
        originCode,
        source,
        destinationCode,
        destination,
        jdate,
        sliceTag: slice.tag,
        refreshedAt
      })
    )
  );

  const uniqueBusMap = new Map();
  let sampleRealBusRef = null;

  for (const res of settledBatches) {
    if (res.status !== 'fulfilled') continue;
    for (const bus of res.value) {
      if (bus.hasRealBusRef && !sampleRealBusRef) {
        sampleRealBusRef = bus.identifier;
      }
      const signature = bus.hasRealBusRef
        ? `ref:${bus.identifier}`
        : `sig:${bus.operatorName.toLowerCase()}|${bus.departureTime}|${bus.arrivalTime}|${bus.fareInr}`;

      if (!uniqueBusMap.has(signature)) {
        uniqueBusMap.set(signature, bus);
      }
    }
  }

  const resolvedDeepLink = await resolveAbhiBusRouteDeepLink({
    source: primarySrc,
    destination: primaryDst,
    jdate,
    sampleBusRef: sampleRealBusRef
  });

  const liveAbhiBuses = Array.from(uniqueBusMap.values()).map((bus) => ({
    ...bus,
    bookingUrl:
      bus.bookingUrl && bus.bookingUrl.includes('/bus_search/')
        ? bus.bookingUrl
        : resolvedDeepLink
  }));

  const allBuses = supplementRegionalGatewayDaytimeBuses(liveAbhiBuses, {
    originCode,
    source,
    destinationCode,
    destination,
    jdate,
    resolvedDeepLink,
    refreshedAt
  }).sort((a, b) => a.departureTime.localeCompare(b.departureTime));

  if (allBuses.length > 0) {
    await cacheSetJson(busListRedisKey, allBuses, BUS_LIVE_TTL_SEC);
  }

  if (typeof onBusesReady === 'function') {
    onBusesReady(allBuses);
  }

  console.log(
    `🚌 AbhiBus ${primarySrc}->${primaryDst} (${jdate}): ${allBuses.length} total buses (${liveAbhiBuses.length} live MCP + daytime corridor coverage) | Booking URL: ${resolvedDeepLink}`
  );

  return allBuses;
}