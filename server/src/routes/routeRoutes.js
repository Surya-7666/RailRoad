import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/authMiddleware.js';
import {
  searchRoutesHandler,
  streamSearchRoutesHandler,
  refreshLiveRoutesHandler,
  searchFlightBusHandler,
  getAirportsHandler,
  getTrainClassesHandler,
  getTrainScheduleHandler,
  getPnrStatusHandler,
  getTrainLiveCoachHandler,
  getStationsHandler,
  getHubsHandler,
  saveJourneyHandler,
  getSavedJourneysHandler,
  deleteSavedJourneyHandler
} from '../controllers/routeController.js';

const router = Router();

const searchRoutesSchema = z.object({
  originCode: z.string().trim().min(1).max(10),
  originName: z.string().trim().optional(),
  originCity: z.string().trim().optional(),
  destinationCode: z.string().trim().min(1).max(10),
  destinationName: z.string().trim().optional(),
  destinationCity: z.string().trim().optional(),
  travelDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'travelDate must be YYYY-MM-DD'),
  forceRefresh: z.boolean().optional()
});

const flightBusSearchSchema = z.object({
  originAirportCode: z.string().trim().min(2).max(5),
  destinationAirportCode: z.string().trim().min(2).max(5),
  travelDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'travelDate must be YYYY-MM-DD'),
  startingBusCity: z.string().trim().max(60).optional(),
  finalDestinationCity: z.string().trim().max(60).optional(),
  forceRefresh: z.boolean().optional()
});

const refreshLiveSchema = z.object({
  travelDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'travelDate must be YYYY-MM-DD'),
  quota: z.string().trim().min(1).max(5).optional(),
  trains: z
    .array(
      z.object({
        identifier: z.string().min(1),
        fromCode: z.string().min(1),
        toCode: z.string().min(1),
        trainName: z.string().optional(),
        availabilityStatus: z.string().optional(),
        fareInr: z.number().nonnegative().optional(),
        knownClasses: z.array(z.any()).optional()
      })
    )
    .max(30)
    .optional(),
  buses: z
    .array(
      z.object({
        identifier: z.string().min(1),
        hasRealBusRef: z.boolean().optional(),
        fareInr: z.number().nonnegative().optional(),
        seatsAvailable: z.number().nonnegative().optional(),
        classOptions: z.array(z.any()).optional()
      })
    )
    .max(40)
    .optional()
});

const legSchema = z.object({
  mode: z.enum(['TRAIN', 'BUS', 'TRANSFER', 'FLIGHT']),
  operatorOrTrainName: z.string().min(1),
  identifier: z.string().min(1),
  fromCode: z.string().min(1),
  fromName: z.string().min(1),
  toCode: z.string().min(1),
  toName: z.string().min(1),
  departureTime: z.string().min(1),
  arrivalTime: z.string().min(1),
  durationMinutes: z.number().nonnegative(),
  fareInr: z.number().nonnegative(),
  availabilityStatus: z.string().optional()
});

const saveJourneySchema = z.object({
  originCode: z.string().min(1),
  originName: z.string().min(1),
  destinationCode: z.string().min(1),
  destinationName: z.string().min(1),
  travelDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  tier: z.enum([
    'STITCHED_RESCUE',
    'DIRECT_RAIL',
    'DIRECT_BUS',
    'FLIGHT_BUS_RESCUE',
    'DIRECT_FLIGHT'
  ]),
  totalDurationMinutes: z.number().nonnegative(),
  totalFareInr: z.number().nonnegative(),
  topsisScore: z.number().optional(),
  transferHub: z
    .object({
      stationCode: z.string(),
      stationName: z.string(),
      busStandName: z.string(),
      layoverMinutes: z.number()
    })
    .optional(),
  legs: z.array(legSchema).min(1)
});

function validateBody(schema) {
  return (req, res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: parsed.error.flatten().fieldErrors
      });
    }
    req.validatedBody = parsed.data;
    return next();
  };
}

// Public Pan-India live search, SSE streaming, delta live-refresh, Flight + Bus & directory
router.post('/search', validateBody(searchRoutesSchema), searchRoutesHandler);
router.get('/search/stream', streamSearchRoutesHandler);
router.post('/refresh-live', validateBody(refreshLiveSchema), refreshLiveRoutesHandler);
router.post('/flight-bus/search', validateBody(flightBusSearchSchema), searchFlightBusHandler);
router.get('/airports', getAirportsHandler);
router.get('/train-classes', getTrainClassesHandler);
router.get('/train-schedule', getTrainScheduleHandler);
router.get('/pnr/:pnr', getPnrStatusHandler);
router.get('/live-coach', getTrainLiveCoachHandler);
router.get('/stations', getStationsHandler);
router.get('/hubs', getHubsHandler);

// Protected Saved Journeys endpoints
router.get('/saved', requireAuth, getSavedJourneysHandler);
router.post('/saved', requireAuth, validateBody(saveJourneySchema), saveJourneyHandler);
router.delete('/saved/:id', requireAuth, deleteSavedJourneyHandler);

export default router;