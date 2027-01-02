import { Hub } from '../models/Hub.js';
import { SavedJourney } from '../models/SavedJourney.js';
import { searchStations } from '../data/indianStations.js';
import { searchAirports } from '../data/indianAirports.js';
import {
  searchAllIndianStations,
  fetchTrainClassFaresAndAvailability,
  fetchTrainFullSchedule,
  fetchPnrStatus,
  fetchTrainLiveAndCoachPosition
} from '../services/providers/railProvider.js';
import {
  searchMultiModalRoutes,
  streamMultiModalRoutes,
  refreshLiveRouteTargets,
  searchFlightAndBusRoutes
} from '../services/routeOrchestrator.js';

export async function searchRoutesHandler(req, res, next) {
  try {
    const {
      originCode,
      originName,
      originCity,
      destinationCode,
      destinationName,
      destinationCity,
      travelDate,
      forceRefresh
    } = req.validatedBody || req.body;

    const result = await searchMultiModalRoutes({
      originCode,
      originName,
      originCity,
      destinationCode,
      destinationName,
      destinationCity,
      travelDate,
      forceRefresh: Boolean(forceRefresh)
    });

    const routePayload =
      result?.data || result?.payload || result?.value || result || {};
    const { cacheStatus, ...cleanPayload } = routePayload;

    return res.status(200).json({
      success: true,
      cacheStatus: result?.cacheStatus || cacheStatus || 'LIVE_FETCH',
      ...cleanPayload
    });
  } catch (error) {
    return next(error);
  }
}

export async function streamSearchRoutesHandler(req, res) {
  const originCode = String(req.query.originCode || '').trim().toUpperCase();
  const destinationCode = String(req.query.destinationCode || '').trim().toUpperCase();
  const travelDate = String(req.query.travelDate || '').trim();
  const originName = typeof req.query.originName === 'string' ? req.query.originName.trim() : '';
  const originCity = typeof req.query.originCity === 'string' ? req.query.originCity.trim() : '';
  const destinationName =
    typeof req.query.destinationName === 'string' ? req.query.destinationName.trim() : '';
  const destinationCity =
    typeof req.query.destinationCity === 'string' ? req.query.destinationCity.trim() : '';
  const forceRefresh = String(req.query.forceRefresh || '').toLowerCase() === 'true';

  if (!originCode || !destinationCode || !/^\d{4}-\d{2}-\d{2}$/.test(travelDate)) {
    return res.status(400).json({
      success: false,
      message: 'originCode, destinationCode, and travelDate (YYYY-MM-DD) are required'
    });
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  if (typeof res.flushHeaders === 'function') {
    res.flushHeaders();
  }

  let closed = false;
  req.on('close', () => {
    closed = true;
  });

  const sendEvent = (eventName, payload) => {
    if (closed || res.writableEnded) return;
    res.write(`event: ${eventName}\n`);
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  };

  const heartbeat = setInterval(() => {
    if (!closed && !res.writableEnded) {
      res.write(': ping\n\n');
    }
  }, 15000);

  try {
    await streamMultiModalRoutes(
      {
        originCode,
        originName,
        originCity,
        destinationCode,
        destinationName,
        destinationCity,
        travelDate,
        forceRefresh
      },
      sendEvent
    );
  } catch (error) {
    sendEvent('stream_error', {
      success: false,
      message: error?.message || 'Real-time route stream failed'
    });
  } finally {
    clearInterval(heartbeat);
    if (!closed && !res.writableEnded) {
      res.end();
    }
  }
}

export async function refreshLiveRoutesHandler(req, res, next) {
  try {
    const {
      travelDate,
      quota = 'GN',
      trains = [],
      buses = []
    } = req.validatedBody || req.body;

    const refreshed = await refreshLiveRouteTargets({
      travelDate,
      quota,
      trains,
      buses
    });

    return res.status(200).json({
      success: true,
      refreshedAt: new Date().toISOString(),
      ...refreshed
    });
  } catch (error) {
    return next(error);
  }
}

export async function searchFlightBusHandler(req, res, next) {
  try {
    const {
      originAirportCode,
      destinationAirportCode,
      travelDate,
      startingBusCity = '',
      finalDestinationCity = '',
      forceRefresh = false
    } = req.validatedBody || req.body;

    const result = await searchFlightAndBusRoutes({
      originAirportCode,
      destinationAirportCode,
      travelDate,
      startingBusCity,
      finalDestinationCity,
      forceRefresh: Boolean(forceRefresh)
    });

    return res.status(200).json({
      success: true,
      ...result
    });
  } catch (error) {
    return next(error);
  }
}

export async function getAirportsHandler(req, res, next) {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const airports = searchAirports(q, 25);

    return res.status(200).json({
      success: true,
      count: airports.length,
      airports
    });
  } catch (error) {
    return next(error);
  }
}

export async function getTrainClassesHandler(req, res, next) {
  try {
    const trainNo = String(req.query.trainNo || '').trim();
    const fromCode = String(req.query.from || '').trim().toUpperCase();
    const toCode = String(req.query.to || '').trim().toUpperCase();
    const travelDate = String(req.query.date || '').trim();
    const quota = String(req.query.quota || 'GN').trim().toUpperCase();
    const forceRefresh = String(req.query.forceRefresh || '').toLowerCase() === 'true';

    if (!trainNo || !fromCode || !toCode || !travelDate) {
      return res.status(400).json({
        success: false,
        message: 'trainNo, from, to, and date (YYYY-MM-DD) are required'
      });
    }

    const classes = await fetchTrainClassFaresAndAvailability({
      trainNo,
      fromCode,
      toCode,
      travelDate,
      quota,
      forceRefresh
    });

    return res.status(200).json({
      success: true,
      trainNo,
      fromCode,
      toCode,
      travelDate,
      quota,
      refreshedAt: new Date().toISOString(),
      classes
    });
  } catch (error) {
    return next(error);
  }
}

export async function getTrainScheduleHandler(req, res, next) {
  try {
    const trainNo = String(req.query.trainNo || '').trim();
    const travelDate = String(req.query.date || '').trim();
    const forceRefresh = String(req.query.forceRefresh || '').toLowerCase() === 'true';

    if (!trainNo) {
      return res.status(400).json({
        success: false,
        message: 'trainNo is required'
      });
    }

    const schedule = await fetchTrainFullSchedule({
      trainNo,
      travelDate,
      forceRefresh
    });

    return res.status(200).json({
      success: true,
      trainNo,
      refreshedAt: new Date().toISOString(),
      schedule
    });
  } catch (error) {
    return next(error);
  }
}

export async function getStationsHandler(req, res, next) {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const localOnly = String(req.query.localOnly || '').toLowerCase() === 'true';
    const localMatches = searchStations(q, 25);

    if (q.length < 2 || localOnly || localMatches.length >= 6) {
      return res.status(200).json({
        success: true,
        source: 'LOCAL_FAST',
        count: localMatches.length,
        stations: localMatches
      });
    }

    const liveMatches = await searchAllIndianStations(q);
    const mergedMap = new Map();

    for (const st of [...localMatches, ...liveMatches]) {
      if (!mergedMap.has(st.code)) {
        mergedMap.set(st.code, st);
      }
    }

    const stations = Array.from(mergedMap.values()).slice(0, 30);

    return res.status(200).json({
      success: true,
      source: 'LOCAL_PLUS_LIVE',
      count: stations.length,
      stations
    });
  } catch (error) {
    return next(error);
  }
}

export async function getHubsHandler(req, res, next) {
  try {
    const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const filter = search
      ? {
          $or: [
            { stationCode: new RegExp(search, 'i') },
            { stationName: new RegExp(search, 'i') },
            { city: new RegExp(search, 'i') },
            { state: new RegExp(search, 'i') },
            { busStandName: new RegExp(search, 'i') }
          ]
        }
      : {};

    const hubs = await Hub.find(filter).sort({ state: 1, city: 1 }).lean();

    return res.status(200).json({
      success: true,
      count: hubs.length,
      hubs
    });
  } catch (error) {
    return next(error);
  }
}

export async function saveJourneyHandler(req, res, next) {
  try {
    const userId = req.user?.uid;
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required to save journeys'
      });
    }

    const journeyData = req.validatedBody || req.body;
    const saved = await SavedJourney.create({
      ...journeyData,
      userId
    });

    return res.status(201).json({
      success: true,
      journey: saved
    });
  } catch (error) {
    return next(error);
  }
}

export async function getSavedJourneysHandler(req, res, next) {
  try {
    const userId = req.user?.uid;
    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required to view saved journeys'
      });
    }

    const journeys = await SavedJourney.find({ userId })
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();

    return res.status(200).json({
      success: true,
      count: journeys.length,
      journeys
    });
  } catch (error) {
    return next(error);
  }
}

export async function deleteSavedJourneyHandler(req, res, next) {
  try {
    const userId = req.user?.uid;
    const { id } = req.params;

    const deleted = await SavedJourney.findOneAndDelete({ _id: id, userId });
    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: 'Saved journey not found'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Saved journey removed'
    });
  } catch (error) {
    return next(error);
  }
}

export async function getPnrStatusHandler(req, res, next) {
  try {
    const pnr = String(req.params.pnr || '').replace(/\D/g, '');
    const forceRefresh = String(req.query.forceRefresh || '').toLowerCase() === 'true';

    if (!/^\d{10}$/.test(pnr)) {
      return res.status(400).json({
        success: false,
        message: 'A valid 10-digit Indian Railways PNR number is required'
      });
    }

    const pnrData = await fetchPnrStatus({ pnr, forceRefresh });

    return res.status(200).json({
      success: true,
      ...pnrData
    });
  } catch (error) {
    return next(error);
  }
}

export async function getTrainLiveCoachHandler(req, res, next) {
  try {
    const trainNo = String(req.query.trainNo || '').trim();
    const boardingStation = String(req.query.boardingStation || '').trim().toUpperCase();
    const travelDate = String(req.query.date || '').trim();
    const coaches = String(req.query.coaches || '')
      .split(',')
      .map((c) => c.trim().toUpperCase())
      .filter(Boolean);
    const forceRefresh = String(req.query.forceRefresh || '').toLowerCase() === 'true';

    if (!trainNo) {
      return res.status(400).json({
        success: false,
        message: 'trainNo is required'
      });
    }

    const liveCoachData = await fetchTrainLiveAndCoachPosition({
      trainNo,
      boardingStation,
      travelDate,
      coaches,
      forceRefresh
    });

    return res.status(200).json({
      success: true,
      ...liveCoachData
    });
  } catch (error) {
    return next(error);
  }
}