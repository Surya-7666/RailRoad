import { getIdToken } from '../config/firebase';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api/routes').replace(/\/+$/, '');
const sessionScheduleCache = new Map();

function buildApiUrl(path) {
  const base = API_BASE.startsWith('http')
    ? API_BASE
    : `${window.location.origin}${API_BASE}`;
  return new URL(`${base}${path}`);
}

async function getAuthHeaders() {
  const token = await getIdToken();
  return token
    ? {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      }
    : { 'Content-Type': 'application/json' };
}

export async function fetchPnrStatus(pnr, { forceRefresh = false } = {}) {
  const cleanPnr = String(pnr || '').replace(/\D/g, '');
  if (!/^\d{10}$/.test(cleanPnr)) {
    throw new Error('Please enter a valid 10-digit PNR number');
  }

  const url = buildApiUrl(`/pnr/${encodeURIComponent(cleanPnr)}`);
  if (forceRefresh) {
    url.searchParams.set('forceRefresh', 'true');
  }

  const res = await fetch(url.toString());
  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Unable to fetch live PNR status');
  }
  return data;
}

export async function fetchTrainLiveAndCoachPosition({
  trainNo,
  boardingStation = '',
  travelDate = '',
  coaches = [],
  forceRefresh = false
}) {
  const cleanTrain = String(trainNo || '').trim();
  if (!cleanTrain) {
    throw new Error('Train number is required');
  }

  const url = buildApiUrl('/live-coach');
  url.searchParams.set('trainNo', cleanTrain);
  if (boardingStation) url.searchParams.set('boardingStation', boardingStation);
  if (travelDate) url.searchParams.set('date', travelDate);
  if (Array.isArray(coaches) && coaches.length > 0) {
    url.searchParams.set('coaches', coaches.join(','));
  }
  if (forceRefresh) {
    url.searchParams.set('forceRefresh', 'true');
  }

  const res = await fetch(url.toString());
  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Unable to fetch live delay & coach position');
  }
  return data;
}

export async function fetchStationSuggestions(
  query,
  { localOnly = false, signal = undefined } = {}
) {
  const url = buildApiUrl('/stations');
  if (query && query.trim()) {
    url.searchParams.set('q', query.trim());
  }
  if (localOnly) {
    url.searchParams.set('localOnly', 'true');
  }

  const res = await fetch(url.toString(), { signal });
  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Failed to fetch stations');
  }
  return data.stations || [];
}

export async function fetchAirportSuggestions(query, { signal = undefined } = {}) {
  const url = buildApiUrl('/airports');
  if (query && query.trim()) {
    url.searchParams.set('q', query.trim());
  }

  const res = await fetch(url.toString(), { signal });
  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Failed to fetch airports');
  }
  return data.airports || [];
}

export async function searchFlightBusRoutes({
  originAirportCode,
  destinationAirportCode,
  travelDate,
  startingBusCity = '',
  finalDestinationCity = '',
  forceRefresh = false
}) {
  const res = await fetch(`${API_BASE}/flight-bus/search`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      originAirportCode,
      destinationAirportCode,
      travelDate,
      ...(startingBusCity ? { startingBusCity } : {}),
      ...(finalDestinationCity ? { finalDestinationCity } : {}),
      ...(forceRefresh ? { forceRefresh: true } : {})
    })
  });

  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Failed to search live Flight + Bus routes');
  }
  return data;
}

export async function searchLiveRoutes(payload) {
  const res = await fetch(`${API_BASE}/search`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Failed to search live multi-modal routes');
  }
  return data;
}

export function streamMultiModalSearch(
  {
    originCode,
    originName,
    originCity,
    destinationCode,
    destinationName,
    destinationCity,
    travelDate,
    forceRefresh = false
  },
  handlers = {}
) {
  const url = buildApiUrl('/search/stream');
  url.searchParams.set('originCode', originCode);
  url.searchParams.set('destinationCode', destinationCode);
  url.searchParams.set('travelDate', travelDate);
  if (originName) url.searchParams.set('originName', originName);
  if (originCity) url.searchParams.set('originCity', originCity);
  if (destinationName) url.searchParams.set('destinationName', destinationName);
  if (destinationCity) url.searchParams.set('destinationCity', destinationCity);
  if (forceRefresh) url.searchParams.set('forceRefresh', 'true');

  const es = new EventSource(url.toString());

  es.addEventListener('init', (e) => {
    try {
      handlers.onInit?.(JSON.parse(e.data));
    } catch {
      // Ignore malformed frame
    }
  });

  es.addEventListener('buses_ready', (e) => {
    try {
      handlers.onBusesReady?.(JSON.parse(e.data));
    } catch {
      // Ignore malformed frame
    }
  });

  es.addEventListener('train_enriched', (e) => {
    try {
      handlers.onTrainEnriched?.(JSON.parse(e.data));
    } catch {
      // Ignore malformed frame
    }
  });

  es.addEventListener('stitched_ready', (e) => {
    try {
      handlers.onStitchedReady?.(JSON.parse(e.data));
    } catch {
      // Ignore malformed frame
    }
  });

  es.addEventListener('done', (e) => {
    try {
      handlers.onDone?.(JSON.parse(e.data));
    } finally {
      es.close();
    }
  });

  es.addEventListener('stream_error', (e) => {
    try {
      const parsed = JSON.parse(e.data);
      handlers.onError?.(new Error(parsed.message || 'Real-time route stream failed'));
    } catch {
      handlers.onError?.(new Error('Real-time route stream failed'));
    } finally {
      es.close();
    }
  });

  es.onerror = () => {
    es.close();
    handlers.onError?.(new Error('Connection lost while streaming live routes'));
  };

  return () => es.close();
}

export async function refreshLiveRoutes({
  travelDate,
  quota = 'GN',
  trains = [],
  buses = []
}) {
  const res = await fetch(`${API_BASE}/refresh-live`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ travelDate, quota, trains, buses })
  });

  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Failed to refresh live seats');
  }
  return data;
}

export async function fetchTrainClassesByQuota({
  trainNo,
  from,
  to,
  date,
  quota = 'GN',
  forceRefresh = false
}) {
  const url = buildApiUrl('/train-classes');
  url.searchParams.set('trainNo', trainNo);
  url.searchParams.set('from', from);
  url.searchParams.set('to', to);
  url.searchParams.set('date', date);
  url.searchParams.set('quota', quota);
  if (forceRefresh) {
    url.searchParams.set('forceRefresh', 'true');
  }

  const res = await fetch(url.toString());
  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Failed to fetch train quota availability');
  }
  return data.classes || [];
}

export async function fetchTrainSchedule({
  trainNo,
  travelDate = '',
  forceRefresh = false
}) {
  const cleanNo = String(trainNo || '').trim();
  const cacheKey = `${cleanNo}:${travelDate}`;
  if (!forceRefresh && sessionScheduleCache.has(cacheKey)) {
    return sessionScheduleCache.get(cacheKey);
  }

  const url = buildApiUrl('/train-schedule');
  url.searchParams.set('trainNo', cleanNo);
  if (travelDate) {
    url.searchParams.set('date', travelDate);
  }
  if (forceRefresh) {
    url.searchParams.set('forceRefresh', 'true');
  }

  const res = await fetch(url.toString());
  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Failed to load full train route map');
  }

  sessionScheduleCache.set(cacheKey, data.schedule);
  return data.schedule;
}

export async function saveUserJourney(journeyPayload) {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE}/saved`, {
    method: 'POST',
    headers,
    body: JSON.stringify(journeyPayload)
  });

  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Failed to save journey');
  }
  return data.journey;
}

export async function fetchSavedJourneys() {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE}/saved`, {
    method: 'GET',
    headers
  });

  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Failed to load saved journeys');
  }
  return data.journeys || [];
}

export async function deleteSavedJourney(id) {
  const headers = await getAuthHeaders();
  const res = await fetch(`${API_BASE}/saved/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers
  });

  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Failed to remove saved journey');
  }
  return true;
}