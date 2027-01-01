import { Hub } from '../models/Hub.js';
import { findStationByCode } from '../data/indianStations.js';
import { findAirportByCode } from '../data/indianAirports.js';
import {
  fetchTrainsBetween,
  fetchStationMetadata,
  fetchTrainClassFaresAndAvailability,
  enrichSingleTrainLive
} from './providers/railProvider.js';
import {
  fetchBusesBetween,
  refreshSingleBusLive
} from './providers/busProvider.js';
import { fetchFlightsBetween } from './providers/flightProvider.js';
import { buildStitchedCandidates } from '../algorithms/teCspGraph.js';
import { filterParetoOptimal } from '../algorithms/paretoFilter.js';
import { rankWithTopsis } from '../algorithms/topsisRanker.js';
import { getWithSwrCache } from './cache/swrCacheService.js';

// 12-hour in-memory cache for major railway junction hubs
const HUB_CACHE_TTL_MS = 12 * 60 * 60 * 1000;
let cachedMajorHubs = null;
let cachedMajorHubsAt = 0;
let inFlightHubLoad = null;

async function getAllMajorHubs() {
  const now = Date.now();
  if (cachedMajorHubs && now - cachedMajorHubsAt < HUB_CACHE_TTL_MS) {
    return cachedMajorHubs;
  }

  if (inFlightHubLoad) {
    return inFlightHubLoad;
  }

  inFlightHubLoad = (async () => {
    try {
      const hubs = await Hub.find({ isMajorJunction: true }).lean();
      cachedMajorHubs = hubs;
      cachedMajorHubsAt = Date.now();
      return hubs;
    } finally {
      inFlightHubLoad = null;
    }
  })();

  return inFlightHubLoad;
}

// Global semaphore to cap simultaneous upstream provider calls (protects 512 MB RAM & API quotas)
const MAX_CONCURRENT_OUTBOUND = 10;
let activeOutboundCalls = 0;
const outboundWaitQueue = [];

function runWithOutboundSlot(taskFn) {
  return new Promise((resolve, reject) => {
    const execute = async () => {
      activeOutboundCalls += 1;
      try {
        const result = await taskFn();
        resolve(result);
      } catch (err) {
        reject(err);
      } finally {
        activeOutboundCalls = Math.max(0, activeOutboundCalls - 1);
        if (outboundWaitQueue.length > 0) {
          const next = outboundWaitQueue.shift();
          next();
        }
      }
    };

    if (activeOutboundCalls < MAX_CONCURRENT_OUTBOUND) {
      execute();
    } else {
      outboundWaitQueue.push(execute);
    }
  });
}

function getTodayIstIso() {
  const nowIst = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  return nowIst.toISOString().split('T')[0];
}

function ensureLiveTravelDate(travelDate) {
  const today = getTodayIstIso();
  const clean = String(travelDate || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean) || clean < today) {
    return today;
  }
  return clean;
}

function addDaysToIso(isoDate, daysToAdd) {
  const parts = String(isoDate || '').split('-').map(Number);
  if (parts.length !== 3 || !daysToAdd) return isoDate;
  const dt = new Date(Date.UTC(parts[0], (parts[1] || 1) - 1, (parts[2] || 1) + daysToAdd));
  return dt.toISOString().split('T')[0];
}

function parseTimeToMinutes(timeStr) {
  const match = String(timeStr || '').trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return 0;
  return Number(match[1]) * 60 + Number(match[2]);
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

function selectCorridorHubs(allHubs, originCoords, destCoords, maxHubs = 2) {
  if (!originCoords || !destCoords) {
    return allHubs.slice(0, maxHubs);
  }

  const directKm = haversineKm(
    originCoords.lat,
    originCoords.lng,
    destCoords.lat,
    destCoords.lng
  );

  if (directKm < 180) {
    return [];
  }

  const scoredHubs = allHubs
    .filter((hub) => hub.coordinates?.lat && hub.coordinates?.lng)
    .map((hub) => {
      const leg1Km = haversineKm(
        originCoords.lat,
        originCoords.lng,
        hub.coordinates.lat,
        hub.coordinates.lng
      );
      const leg2Km = haversineKm(
        hub.coordinates.lat,
        hub.coordinates.lng,
        destCoords.lat,
        destCoords.lng
      );

      const detourRatio = (leg1Km + leg2Km) / directKm;
      return { hub, leg1Km, leg2Km, detourRatio };
    })
    .filter(
      (item) =>
        item.leg1Km >= 25 &&
        item.leg2Km >= 35 &&
        item.leg1Km < directKm * 0.9 &&
        item.leg2Km < directKm * 0.9 &&
        item.detourRatio <= 1.45
    )
    .sort((a, b) => a.detourRatio - b.detourRatio);

  return scoredHubs.slice(0, maxHubs).map((item) => item.hub);
}

function formatDirectRailOption(train, fallbackDistanceKm = 0) {
  const hasConfirmed = Array.isArray(train.classOptions)
    ? train.classOptions.some((c) => c.isAvailable)
    : false;

  return {
    id: `rail_${train.identifier}_${train.fromCode}_${train.toCode}`,
    tier: 'DIRECT_RAIL',
    totalDurationMinutes: train.durationMinutes,
    distanceKm: train.distanceKm > 0 ? train.distanceKm : fallbackDistanceKm,
    totalFareInr: train.fareInr,
    seatCertainty: hasConfirmed ? 1.0 : 0.45,
    liveEnriched: Boolean(train.liveEnriched),
    refreshedAt: train.refreshedAt || new Date().toISOString(),
    legs: [
      {
        mode: 'TRAIN',
        operatorOrTrainName: train.trainName,
        identifier: train.identifier,
        fromCode: train.fromCode,
        fromName: train.fromName,
        toCode: train.toCode,
        toName: train.toName,
        departureTime: train.departureTime,
        arrivalTime: train.arrivalTime,
        durationMinutes: train.durationMinutes,
        distanceKm: train.distanceKm > 0 ? train.distanceKm : fallbackDistanceKm,
        runsOnDays: train.runsOnDays || null,
        fareInr: train.fareInr,
        availabilityStatus: train.availabilityStatus,
        classOptions: train.classOptions || [],
        refreshedAt: train.refreshedAt || new Date().toISOString()
      }
    ]
  };
}

function formatDirectBusOption(bus, fallbackDistanceKm = 0) {
  return {
    id: `bus_${bus.identifier}_${bus.fromCode}_${bus.toCode}`,
    tier: 'DIRECT_BUS',
    totalDurationMinutes: bus.durationMinutes,
    distanceKm: fallbackDistanceKm,
    totalFareInr: bus.fareInr,
    seatCertainty: (bus.seatsAvailable || 0) >= 5 ? 1.0 : (bus.seatsAvailable || 0) > 0 ? 0.75 : 0.1,
    liveEnriched: true,
    refreshedAt: bus.refreshedAt || new Date().toISOString(),
    legs: [
      {
        mode: 'BUS',
        operatorOrTrainName: bus.operatorName,
        coachType: bus.coachType || '',
        isAc: Boolean(bus.isAc),
        hasSleeper: Boolean(bus.hasSleeper),
        hasSeater: Boolean(bus.hasSeater),
        rating: bus.rating || null,
        identifier: bus.identifier,
        hasRealBusRef: Boolean(bus.hasRealBusRef),
        bookingUrl: bus.bookingUrl || 'https://www.abhibus.com/',
        fromCode: bus.fromCode,
        fromName: bus.fromName,
        toCode: bus.toCode,
        toName: bus.toName,
        departureTime: bus.departureTime,
        arrivalTime: bus.arrivalTime,
        durationMinutes: bus.durationMinutes,
        distanceKm: fallbackDistanceKm,
        fareInr: bus.fareInr,
        originalFareInr: bus.originalFareInr || null,
        seatsAvailable: bus.seatsAvailable,
        availabilityStatus: bus.availabilityStatus || `${bus.seatsAvailable} seats left`,
        classOptions: bus.classOptions || [],
        refreshedAt: bus.refreshedAt || new Date().toISOString()
      }
    ]
  };
}

async function resolveStationInfo(code, providedName, providedCity, allHubs) {
  const localMatch = findStationByCode(code);
  const hubMatch = allHubs.find((h) => h.stationCode === code);

  if (localMatch) {
    return {
      code,
      name: (providedName || localMatch.name).trim(),
      city: (providedCity || localMatch.city).trim(),
      coords: { lat: localMatch.lat, lng: localMatch.lng }
    };
  }

  if (hubMatch) {
    return {
      code,
      name: (providedName || hubMatch.stationName).trim(),
      city: (providedCity || hubMatch.city).trim(),
      coords: hubMatch.coordinates || null
    };
  }

  const liveMeta = await runWithOutboundSlot(() => fetchStationMetadata(code));
  return {
    code,
    name: (providedName || liveMeta?.name || code).trim(),
    city: (providedCity || liveMeta?.city || providedName || code).trim(),
    coords: liveMeta?.lat && liveMeta?.lng ? { lat: liveMeta.lat, lng: liveMeta.lng } : null
  };
}

async function enrichStitchedRoutesAll(routes, liveDate, forceRefresh = false) {
  return Promise.all(
    routes.map(async (route) => {
      const trainLeg = route.legs?.[0];
      const busLeg = route.legs?.find((l) => l.mode === 'BUS');
      if (!trainLeg || trainLeg.mode !== 'TRAIN') return route;

      const classOptions = await runWithOutboundSlot(() =>
        fetchTrainClassFaresAndAvailability({
          trainNo: trainLeg.identifier,
          fromCode: trainLeg.fromCode,
          toCode: trainLeg.toCode,
          travelDate: liveDate,
          quota: 'GN',
          fallbackFare: trainLeg.fareInr,
          trainName: trainLeg.operatorOrTrainName,
          trainType: trainLeg.availabilityStatus,
          checkAllClasses: true,
          forceRefresh
        })
      );

      const pricedClasses = classOptions.filter((c) => c.fareInr > 0);
      const bestClass =
        pricedClasses.find((c) => c.isAvailable) ||
        (pricedClasses.length > 0
          ? pricedClasses.reduce((min, cur) => (cur.fareInr < min.fareInr ? cur : min))
          : classOptions.find((c) => c.isAvailable) || classOptions[0]);

      if (!bestClass) return route;

      const updatedTrainFare = bestClass.fareInr > 0 ? bestClass.fareInr : trainLeg.fareInr;
      const updatedStatus = `${bestClass.classCode}: ${bestClass.availabilityStatus}`;
      const refreshedAt = new Date().toISOString();

      const updatedLegs = route.legs.map((leg, legIdx) =>
        legIdx === 0
          ? {
              ...leg,
              fareInr: updatedTrainFare,
              availabilityStatus: updatedStatus,
              classOptions,
              refreshedAt
            }
          : leg
      );

      return {
        ...route,
        totalFareInr: updatedTrainFare + (busLeg?.fareInr || 0),
        seatCertainty: bestClass.isAvailable ? 0.92 : route.seatCertainty,
        liveEnriched: true,
        refreshedAt,
        legs: updatedLegs
      };
    })
  );
}

async function computeLiveMultiModalRoutes(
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
  onEvent = null
) {
  const fromCode = originCode.trim().toUpperCase();
  const toCode = destinationCode.trim().toUpperCase();
  const liveDate = ensureLiveTravelDate(travelDate);

  const majorHubs = await getAllMajorHubs();
  const allHubs = majorHubs.filter(
    (h) => h.stationCode !== fromCode && h.stationCode !== toCode
  );

  const [originInfo, destInfo] = await Promise.all([
    resolveStationInfo(fromCode, originName, originCity, allHubs),
    resolveStationInfo(toCode, destinationName, destinationCity, allHubs)
  ]);

  const approxRailKm =
    originInfo.coords && destInfo.coords
      ? Math.round(
          haversineKm(
            originInfo.coords.lat,
            originInfo.coords.lng,
            destInfo.coords.lat,
            destInfo.coords.lng
          ) * 1.18
        )
      : 0;

  const candidateHubs = selectCorridorHubs(allHubs, originInfo.coords, destInfo.coords, 2);

  if (typeof onEvent === 'function') {
    onEvent('init', {
      origin: { code: originInfo.code, name: originInfo.name, city: originInfo.city },
      destination: { code: destInfo.code, name: destInfo.name, city: destInfo.city },
      travelDate: liveDate,
      corridorHubCodes: candidateHubs.map((h) => h.stationCode)
    });
  }

  // Run junction stitching IN PARALLEL with direct trains & direct buses
  const stitchedTask = (async () => {
    const hubCandidateBatches = await Promise.all(
      candidateHubs.map(async (hub) => {
        const [feederTrainsRes, onwardBusesRes] = await Promise.allSettled([
          runWithOutboundSlot(() =>
            fetchTrainsBetween({
              originCode: fromCode,
              originName: originInfo.name,
              destinationCode: hub.stationCode,
              destinationName: hub.stationName,
              travelDate: liveDate,
              enrichClasses: false,
              forceRefresh
            })
          ),
          runWithOutboundSlot(() =>
            fetchBusesBetween({
              originCity: hub.city,
              originCode: hub.stationCode,
              destinationCity: destInfo.city,
              destinationCode: toCode,
              travelDate: liveDate,
              forceRefresh
            })
          )
        ]);

        const trainLegs =
          feederTrainsRes.status === 'fulfilled' ? feederTrainsRes.value : [];
        const busLegs =
          onwardBusesRes.status === 'fulfilled' ? onwardBusesRes.value : [];

        if (trainLegs.length === 0 || busLegs.length === 0) {
          return [];
        }

        const busUrlById = new Map(busLegs.map((b) => [b.identifier, b.bookingUrl]));
        const stitched = buildStitchedCandidates({ hub, trainLegs, busLegs });
        return stitched.map((route) => ({
          ...route,
          legs: route.legs.map((leg) =>
            leg.mode === 'BUS'
              ? { ...leg, bookingUrl: busUrlById.get(leg.identifier) || leg.bookingUrl }
              : leg
          )
        }));
      })
    );

    const allStitchedCandidates = hubCandidateBatches.flat();
    const paretoOptimal = filterParetoOptimal(allStitchedCandidates);
    const topStitched = rankWithTopsis(paretoOptimal).slice(0, 6);
    const rankedStitched = await enrichStitchedRoutesAll(topStitched, liveDate, forceRefresh);

    const meta = {
      hubsEvaluated: candidateHubs.length,
      corridorHubCodes: candidateHubs.map((h) => h.stationCode),
      rawStitchedCount: allStitchedCandidates.length,
      paretoCount: paretoOptimal.length
    };

    if (typeof onEvent === 'function') {
      onEvent('stitched_ready', {
        stitchedRescue: rankedStitched,
        meta
      });
    }

    return { rankedStitched, meta };
  })();

  const [directTrainsResult, directBusesResult, stitchedResult] = await Promise.allSettled([
    runWithOutboundSlot(() =>
      fetchTrainsBetween({
        originCode: fromCode,
        originName: originInfo.name,
        destinationCode: toCode,
        destinationName: destInfo.name,
        travelDate: liveDate,
        enrichClasses: true,
        forceRefresh,
        onTrainEnriched: (train) => {
          if (typeof onEvent === 'function') {
            onEvent('train_enriched', {
              route: formatDirectRailOption(train, approxRailKm)
            });
          }
        }
      })
    ),
    runWithOutboundSlot(() =>
      fetchBusesBetween({
        originCity: originInfo.city,
        originCode: fromCode,
        destinationCity: destInfo.city,
        destinationCode: toCode,
        travelDate: liveDate,
        forceRefresh,
        onBusesReady: (buses) => {
          if (typeof onEvent === 'function') {
            onEvent('buses_ready', {
              directBus: buses.map((b) => formatDirectBusOption(b, approxRailKm))
            });
          }
        }
      })
    ),
    stitchedTask
  ]);

  const directTrains =
    directTrainsResult.status === 'fulfilled'
      ? directTrainsResult.value.map((t) => formatDirectRailOption(t, approxRailKm))
      : [];

  const directBuses =
    directBusesResult.status === 'fulfilled'
      ? directBusesResult.value.map((b) => formatDirectBusOption(b, approxRailKm))
      : [];

  const rankedStitched =
    stitchedResult.status === 'fulfilled' ? stitchedResult.value.rankedStitched : [];
  const meta =
    stitchedResult.status === 'fulfilled'
      ? stitchedResult.value.meta
      : {
          hubsEvaluated: candidateHubs.length,
          corridorHubCodes: candidateHubs.map((h) => h.stationCode),
          rawStitchedCount: 0,
          paretoCount: 0
        };

  return {
    origin: { code: originInfo.code, name: originInfo.name, city: originInfo.city },
    destination: { code: destInfo.code, name: destInfo.name, city: destInfo.city },
    travelDate: liveDate,
    refreshedAt: new Date().toISOString(),
    tiers: {
      stitchedRescue: rankedStitched,
      directRail: directTrains,
      directBus: directBuses
    },
    meta
  };
}

export async function searchMultiModalRoutes(params) {
  const liveDate = ensureLiveTravelDate(params.travelDate);
  if (params.forceRefresh) {
    const data = await computeLiveMultiModalRoutes({ ...params, travelDate: liveDate });
    return { data, cacheStatus: 'LIVE_REFRESH' };
  }

  return getWithSwrCache({
    origin: params.originCode,
    destination: params.destinationCode,
    travelDate: liveDate,
    fetcher: () => computeLiveMultiModalRoutes({ ...params, travelDate: liveDate })
  });
}

export async function streamMultiModalRoutes(params, sendEvent) {
  const liveDate = ensureLiveTravelDate(params.travelDate);
  const payload = await computeLiveMultiModalRoutes(
    { ...params, travelDate: liveDate },
    sendEvent
  );
  sendEvent('done', {
    success: true,
    cacheStatus: params.forceRefresh ? 'LIVE_REFRESH' : 'STREAM_LIVE',
    ...payload
  });
  return payload;
}

export async function refreshLiveRouteTargets({
  travelDate,
  quota = 'GN',
  trains = [],
  buses = []
}) {
  const liveDate = ensureLiveTravelDate(travelDate);

  const [updatedTrains, updatedBuses] = await Promise.all([
    Promise.all(
      trains.map((t) =>
        runWithOutboundSlot(() =>
          enrichSingleTrainLive(
            { ...t, travelDate: liveDate },
            { travelDate: liveDate, quota, forceRefresh: true }
          )
        )
      )
    ),
    Promise.all(
      buses.map((b) =>
        runWithOutboundSlot(() => refreshSingleBusLive(b, { forceRefresh: true }))
      )
    )
  ]);

  return {
    travelDate: liveDate,
    trains: updatedTrains,
    buses: updatedBuses
  };
}

function buildFlightLegPayload(flt, liveDate) {
  return {
    mode: 'FLIGHT',
    operatorOrTrainName: flt.airline,
    identifier: flt.flightNumber,
    cabinClass: flt.cabinClass,
    stops: flt.stops,
    layoverSummary: flt.layoverSummary,
    fromCode: flt.fromCode,
    fromName: flt.fromName,
    fromCity: flt.fromCity,
    toCode: flt.toCode,
    toName: flt.toName,
    toCity: flt.toCity,
    departureTime: flt.departureTime,
    arrivalTime: flt.arrivalTime,
    durationMinutes: flt.durationMinutes,
    fareInr: flt.fareInr,
    isLiveFare: Boolean(flt.isLiveFare),
    availabilityStatus: flt.availabilityStatus,
    bookingUrl: flt.bookingUrl,
    travelDate: liveDate,
    refreshedAt: flt.refreshedAt
  };
}

export async function searchFlightAndBusRoutes({
  originAirportCode,
  destinationAirportCode,
  travelDate,
  startingBusCity = '',
  finalDestinationCity = '',
  forceRefresh = false
}) {
  const fromCode = String(originAirportCode || '').trim().toUpperCase();
  const toCode = String(destinationAirportCode || '').trim().toUpperCase();
  const todayIst = getTodayIstIso();
  const liveDate = ensureLiveTravelDate(travelDate);
  const prevDate = addDaysToIso(liveDate, -1);
  const nextDate = addDaysToIso(liveDate, 1);

  const originAirport = findAirportByCode(fromCode) || {
    code: fromCode,
    name: `${fromCode} Airport`,
    city: fromCode,
    state: '',
    busHubCity: fromCode,
    busStandName: `${fromCode} Central Bus Stand`,
    airportToBusBufferMins: 90,
    gatewayDestinations: []
  };
  const destAirport = findAirportByCode(toCode) || {
    code: toCode,
    name: `${toCode} Airport`,
    city: toCode,
    state: '',
    busHubCity: toCode,
    busStandName: `${toCode} Central Bus Stand`,
    airportToBusBufferMins: 60,
    gatewayDestinations: []
  };

  const cleanStartCity = String(startingBusCity || '').trim();
  const hasFeederCity =
    cleanStartCity.length >= 2 &&
    cleanStartCity.toLowerCase() !== String(originAirport.city || '').toLowerCase();

  const cleanFinalCity = String(finalDestinationCity || '').trim();
  const hasOnwardCity =
    cleanFinalCity.length >= 2 &&
    cleanFinalCity.toLowerCase() !== String(destAirport.city || '').toLowerCase();

  const originBusHubCity = originAirport.busHubCity || originAirport.city;
  const destBusHubCity = destAirport.busHubCity || destAirport.city;

  const minOriginBufferMins = Math.max(
    105,
    (Number(originAirport.airportToBusBufferMins) || 90) + 15
  );
  const standardDestBufferMins = Math.min(
    60,
    Math.max(50, Number(destAirport.airportToBusBufferMins) || 60)
  );
  const tightDestBufferMins = 45;

  const [
    flightRes,
    prevDayFeederBusRes,
    sameDayFeederBusRes,
    sameDayOnwardBusRes,
    nextDayOnwardBusRes
  ] = await Promise.allSettled([
    runWithOutboundSlot(() =>
      fetchFlightsBetween({
        originCode: fromCode,
        destinationCode: toCode,
        travelDate: liveDate,
        forceRefresh
      })
    ),
    hasFeederCity && prevDate >= todayIst
      ? runWithOutboundSlot(() =>
          fetchBusesBetween({
            originCity: cleanStartCity,
            originCode: cleanStartCity.slice(0, 4).toUpperCase(),
            destinationCity: originBusHubCity,
            destinationCode: fromCode,
            travelDate: prevDate,
            forceRefresh
          })
        )
      : Promise.resolve([]),
    hasFeederCity
      ? runWithOutboundSlot(() =>
          fetchBusesBetween({
            originCity: cleanStartCity,
            originCode: cleanStartCity.slice(0, 4).toUpperCase(),
            destinationCity: originBusHubCity,
            destinationCode: fromCode,
            travelDate: liveDate,
            forceRefresh
          })
        )
      : Promise.resolve([]),
    hasOnwardCity
      ? runWithOutboundSlot(() =>
          fetchBusesBetween({
            originCity: destBusHubCity,
            originCode: toCode,
            destinationCity: cleanFinalCity,
            destinationCode: cleanFinalCity.slice(0, 4).toUpperCase(),
            travelDate: liveDate,
            forceRefresh
          })
        )
      : Promise.resolve([]),
    hasOnwardCity
      ? runWithOutboundSlot(() =>
          fetchBusesBetween({
            originCity: destBusHubCity,
            originCode: toCode,
            destinationCity: cleanFinalCity,
            destinationCode: cleanFinalCity.slice(0, 4).toUpperCase(),
            travelDate: nextDate,
            forceRefresh
          })
        )
      : Promise.resolve([])
  ]);

  const flights =
    flightRes.status === 'fulfilled' ? flightRes.value.flights || [] : [];
  const flightSource =
    flightRes.status === 'fulfilled' ? flightRes.value.source : 'UNAVAILABLE';

  const prevDayFeederBuses =
    prevDayFeederBusRes.status === 'fulfilled'
      ? prevDayFeederBusRes.value.map((b) => ({ ...b, busDateIso: prevDate, dayOffset: -1 }))
      : [];
  const sameDayFeederBuses =
    sameDayFeederBusRes.status === 'fulfilled'
      ? sameDayFeederBusRes.value.map((b) => ({ ...b, busDateIso: liveDate, dayOffset: 0 }))
      : [];
  const allFeederBuses = [...prevDayFeederBuses, ...sameDayFeederBuses];

  const sameDayOnwardBuses =
    sameDayOnwardBusRes.status === 'fulfilled'
      ? sameDayOnwardBusRes.value.map((b) => ({ ...b, busDateIso: liveDate, dayOffset: 0 }))
      : [];
  const nextDayOnwardBuses =
    nextDayOnwardBusRes.status === 'fulfilled'
      ? nextDayOnwardBusRes.value.map((b) => ({ ...b, busDateIso: nextDate, dayOffset: 1 }))
      : [];
  const allOnwardBuses = [...sameDayOnwardBuses, ...nextDayOnwardBuses];

  const directFlights = flights.map((flt, idx) => ({
    id: `flt_${flt.identifier.replace(/\s+/g, '')}_${fromCode}_${toCode}_${idx}`,
    tier: 'DIRECT_FLIGHT',
    totalDurationMinutes: flt.durationMinutes,
    totalFareInr: flt.fareInr,
    isLiveFare: Boolean(flt.isLiveFare),
    flightSource,
    refreshedAt: flt.refreshedAt || new Date().toISOString(),
    legs: [buildFlightLegPayload(flt, liveDate)]
  }));

  const stitchedFlightBus = [];

  if (hasFeederCity && !hasOnwardCity && flights.length > 0 && allFeederBuses.length > 0) {
    const gatewayMeta = (originAirport.gatewayDestinations || []).find(
      (g) => g.city.toLowerCase() === cleanStartCity.toLowerCase()
    );

    for (let fIdx = 0; fIdx < flights.length; fIdx += 1) {
      const flt = flights[fIdx];
      const flightAbsDepMins = parseTimeToMinutes(flt.departureTime);

      const compatibleFeeders = allFeederBuses
        .map((bus) => {
          const busDepMins = parseTimeToMinutes(bus.departureTime);
          const busArrMins = parseTimeToMinutes(bus.arrivalTime);
          const busArrDayOffset =
            Number(bus.durationMinutes) >= 1440
              ? bus.dayOffset + Math.floor((busDepMins + Number(bus.durationMinutes)) / 1440)
              : busArrMins < busDepMins
                ? bus.dayOffset + 1
                : bus.dayOffset;

          const busAbsArrMins = busArrDayOffset * 1440 + busArrMins;
          const layoverMinutes = flightAbsDepMins - busAbsArrMins;
          return { bus, layoverMinutes };
        })
        .filter(
          ({ bus, layoverMinutes }) =>
            (bus.seatsAvailable || 0) > 0 &&
            layoverMinutes >= minOriginBufferMins &&
            layoverMinutes <= 8 * 60
        )
        .sort((a, b) => a.layoverMinutes - b.layoverMinutes)
        .slice(0, 2);

      for (const { bus, layoverMinutes } of compatibleFeeders) {
        const totalDurationMinutes =
          Number(bus.durationMinutes || 0) + layoverMinutes + Number(flt.durationMinutes);
        const totalFareInr = (Number(bus.fareInr) || 0) + (Number(flt.fareInr) || 0);

        stitchedFlightBus.push({
          id: `busflt_${bus.identifier}_${flt.identifier.replace(/\s+/g, '')}_${fIdx}`,
          tier: 'FLIGHT_BUS_RESCUE',
          stitchDirection: 'BUS_TO_FLIGHT',
          airportCode: originAirport.code,
          airportName: originAirport.name,
          busStandName: originAirport.busStandName || `${originBusHubCity} Central Bus Stand`,
          startingBusCity: cleanStartCity,
          roadDistanceKm: gatewayMeta?.distanceKm || 0,
          layoverMinutes,
          netSlackMinutes: layoverMinutes - minOriginBufferMins,
          totalDurationMinutes,
          totalFareInr,
          isLiveFare: Boolean(flt.isLiveFare),
          flightSource,
          refreshedAt: new Date().toISOString(),
          legs: [
            {
              mode: 'BUS',
              operatorOrTrainName: bus.operatorName,
              coachType: bus.coachType || '',
              isAc: Boolean(bus.isAc),
              hasSleeper: Boolean(bus.hasSleeper),
              hasSeater: Boolean(bus.hasSeater),
              rating: bus.rating || null,
              identifier: bus.identifier,
              hasRealBusRef: Boolean(bus.hasRealBusRef),
              bookingUrl: bus.bookingUrl || 'https://www.abhibus.com/',
              fromCode: cleanStartCity.slice(0, 4).toUpperCase(),
              fromName: cleanStartCity,
              toCode: originBusHubCity.toUpperCase(),
              toName: originAirport.busStandName || originBusHubCity,
              departureTime: bus.departureTime,
              arrivalTime: bus.arrivalTime,
              durationMinutes: bus.durationMinutes,
              distanceKm: gatewayMeta?.distanceKm || 0,
              fareInr: bus.fareInr,
              originalFareInr: bus.originalFareInr || null,
              seatsAvailable: bus.seatsAvailable,
              availabilityStatus: bus.availabilityStatus || `${bus.seatsAvailable} seats left`,
              classOptions: bus.classOptions || [],
              travelDate: bus.busDateIso,
              refreshedAt: bus.refreshedAt
            },
            {
              mode: 'TRANSFER',
              operatorOrTrainName: `Cab / Auto from ${
                originAirport.busStandName || `${originBusHubCity} Bus Stand`
              } to ${originAirport.name} & Check-In`,
              identifier: `XFER_BUS_${originAirport.code}`,
              fromCode: originBusHubCity.toUpperCase(),
              fromName: originAirport.busStandName || `${originBusHubCity} Bus Stand`,
              toCode: originAirport.code,
              toName: originAirport.name,
              departureTime: bus.arrivalTime,
              arrivalTime: flt.departureTime,
              durationMinutes: layoverMinutes,
              fareInr: 0,
              availabilityStatus: `${layoverMinutes - minOriginBufferMins}m check-in cushion`
            },
            buildFlightLegPayload(flt, liveDate)
          ]
        });
      }
    }
  }

  if (hasOnwardCity && flights.length > 0 && allOnwardBuses.length > 0) {
    const gatewayMeta = (destAirport.gatewayDestinations || []).find(
      (g) => g.city.toLowerCase() === cleanFinalCity.toLowerCase()
    );

    for (let fIdx = 0; fIdx < flights.length; fIdx += 1) {
      const flt = flights[fIdx];
      const depMins = parseTimeToMinutes(flt.departureTime);
      const arrMins = parseTimeToMinutes(flt.arrivalTime);
      const flightArrDayOffset =
        flt.durationMinutes >= 1440
          ? Math.floor((depMins + flt.durationMinutes) / 1440)
          : arrMins < depMins
            ? 1
            : 0;

      const flightAbsArrMins = flightArrDayOffset * 1440 + arrMins;

      const allCandidateBuses = allOnwardBuses
        .map((bus) => {
          const busDepMins = parseTimeToMinutes(bus.departureTime);
          const busAbsDepMins = bus.dayOffset * 1440 + busDepMins;
          const layoverMinutes = busAbsDepMins - flightAbsArrMins;
          const isTightTransfer =
            layoverMinutes >= tightDestBufferMins && layoverMinutes < standardDestBufferMins;
          return { bus, layoverMinutes, isTightTransfer };
        })
        .filter(
          ({ bus, layoverMinutes }) =>
            (bus.seatsAvailable || 0) > 0 &&
            layoverMinutes >= tightDestBufferMins &&
            layoverMinutes <= 210
        )
        .sort((a, b) => {
          const aGoodWindow = a.layoverMinutes <= 105 ? 0 : 1;
          const bGoodWindow = b.layoverMinutes <= 105 ? 0 : 1;
          if (aGoodWindow !== bGoodWindow) return aGoodWindow - bGoodWindow;
          return a.layoverMinutes - b.layoverMinutes;
        });

      const tightWindowBuses = allCandidateBuses.filter((c) => c.layoverMinutes <= 150);
      const compatibleBuses = (tightWindowBuses.length > 0 ? tightWindowBuses : allCandidateBuses).slice(0, 3);

      for (const { bus, layoverMinutes, isTightTransfer } of compatibleBuses) {
        const totalDurationMinutes =
          Number(flt.durationMinutes) + layoverMinutes + Number(bus.durationMinutes || 0);
        const totalFareInr = (Number(flt.fareInr) || 0) + (Number(bus.fareInr) || 0);
        const netSlackMinutes = Math.max(0, layoverMinutes - standardDestBufferMins);
        const transferStatusLabel = isTightTransfer
          ? 'Tight transfer (cabin bag)'
          : `${netSlackMinutes}m transfer cushion`;

        stitchedFlightBus.push({
          id: `fltbus_${flt.identifier.replace(/\s+/g, '')}_${bus.identifier}_${fIdx}`,
          tier: 'FLIGHT_BUS_RESCUE',
          stitchDirection: 'FLIGHT_TO_BUS',
          airportCode: destAirport.code,
          airportName: destAirport.name,
          busStandName: destAirport.busStandName || `${destBusHubCity} Central Bus Stand`,
          finalDestinationCity: cleanFinalCity,
          roadDistanceKm: gatewayMeta?.distanceKm || 0,
          layoverMinutes,
          netSlackMinutes,
          isTightTransfer,
          totalDurationMinutes,
          totalFareInr,
          isLiveFare: Boolean(flt.isLiveFare),
          flightSource,
          refreshedAt: new Date().toISOString(),
          legs: [
            buildFlightLegPayload(flt, liveDate),
            {
              mode: 'TRANSFER',
              operatorOrTrainName: `Cab / Auto from ${destAirport.name} to ${
                destAirport.busStandName || `${destBusHubCity} Bus Stand`
              }`,
              identifier: `XFER_${destAirport.code}_BUS`,
              fromCode: destAirport.code,
              fromName: destAirport.name,
              toCode: destBusHubCity.toUpperCase(),
              toName: destAirport.busStandName || `${destBusHubCity} Bus Stand`,
              departureTime: flt.arrivalTime,
              arrivalTime: bus.departureTime,
              durationMinutes: layoverMinutes,
              fareInr: 0,
              availabilityStatus: transferStatusLabel
            },
            {
              mode: 'BUS',
              operatorOrTrainName: bus.operatorName,
              coachType: bus.coachType || '',
              isAc: Boolean(bus.isAc),
              hasSleeper: Boolean(bus.hasSleeper),
              hasSeater: Boolean(bus.hasSeater),
              rating: bus.rating || null,
              identifier: bus.identifier,
              hasRealBusRef: Boolean(bus.hasRealBusRef),
              bookingUrl: bus.bookingUrl || 'https://www.abhibus.com/',
              fromCode: destBusHubCity.toUpperCase(),
              fromName: destAirport.busStandName || destBusHubCity,
              toCode: cleanFinalCity.slice(0, 4).toUpperCase(),
              toName: cleanFinalCity,
              departureTime: bus.departureTime,
              arrivalTime: bus.arrivalTime,
              durationMinutes: bus.durationMinutes,
              distanceKm: gatewayMeta?.distanceKm || 0,
              fareInr: bus.fareInr,
              originalFareInr: bus.originalFareInr || null,
              seatsAvailable: bus.seatsAvailable,
              availabilityStatus: bus.availabilityStatus || `${bus.seatsAvailable} seats left`,
              classOptions: bus.classOptions || [],
              travelDate: bus.busDateIso,
              refreshedAt: bus.refreshedAt
            }
          ]
        });
      }
    }
  }

  stitchedFlightBus.sort((a, b) => a.totalDurationMinutes - b.totalDurationMinutes);

  return {
    originAirport: {
      code: originAirport.code,
      name: originAirport.name,
      city: originAirport.city,
      busHubCity: originBusHubCity,
      busStandName: originAirport.busStandName || `${originBusHubCity} Bus Stand`,
      gatewayDestinations: originAirport.gatewayDestinations || []
    },
    destinationAirport: {
      code: destAirport.code,
      name: destAirport.name,
      city: destAirport.city,
      busHubCity: destBusHubCity,
      busStandName: destAirport.busStandName || `${destBusHubCity} Bus Stand`,
      gatewayDestinations: destAirport.gatewayDestinations || []
    },
    startingBusCity: hasFeederCity ? cleanStartCity : null,
    finalDestinationCity: hasOnwardCity ? cleanFinalCity : null,
    travelDate: liveDate,
    flightSource,
    refreshedAt: new Date().toISOString(),
    stitchedFlightBus: stitchedFlightBus.slice(0, 12),
    directFlights,
    feederBusesCount: allFeederBuses.length,
    onwardBusesCount: allOnwardBuses.length
  };
}