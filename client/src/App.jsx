import { useState, useEffect, useRef } from 'react';
import { X } from '@phosphor-icons/react';
import SplashScreen from './components/SplashScreen';
import Navbar from './components/Navbar';
import HeroHome from './components/HeroHome';
import TrainBusSearchPage from './components/TrainBusSearchPage';
import FlightBusSearchPage from './components/FlightBusSearchPage';
import AccountDrawer from './components/AccountDrawer';
import BookingsDrawer from './components/BookingsDrawer';
import HelpModal from './components/HelpModal';
import PnrRadarModal from './components/PnrRadarModal';
import Footer from './components/Footer';
import {
  searchLiveRoutes,
  streamMultiModalSearch,
  refreshLiveRoutes,
  searchFlightBusRoutes,
  fetchSavedJourneys,
  deleteSavedJourney
} from './services/api';
import {
  loginWithGoogle,
  logoutUser,
  subscribeToAuth,
  touchSessionActivity,
  isSessionExpired
} from './config/firebase';

function getTomorrowIsoDate() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().split('T')[0];
}

function addDaysIso(isoDate, days) {
  const parts = String(isoDate || '').split('-').map(Number);
  if (parts.length !== 3) return isoDate;
  const dt = new Date(Date.UTC(parts[0], (parts[1] || 1) - 1, (parts[2] || 1) + days));
  return dt.toISOString().split('T')[0];
}

const IXM_GATEWAYS = [
  { city: 'Tirunelveli', distanceKm: 160, estBusMinutes: 165 },
  { city: 'Tuticorin', distanceKm: 145, estBusMinutes: 155 },
  { city: 'Nagercoil', distanceKm: 240, estBusMinutes: 255 },
  { city: 'Kovilpatti', distanceKm: 100, estBusMinutes: 110 },
  { city: 'Dindigul', distanceKm: 75, estBusMinutes: 90 },
  { city: 'Virudhunagar', distanceKm: 50, estBusMinutes: 65 }
];

const DEFAULT_ORIGIN_AIRPORT = {
  code: 'IXM',
  name: 'Madurai Airport',
  city: 'Madurai',
  state: 'Tamil Nadu',
  busHubCity: 'Madurai',
  busStandName: 'Mattuthavani (MGR) Integrated Bus Terminus',
  gatewayDestinations: IXM_GATEWAYS
};

const DEFAULT_DEST_AIRPORT = {
  code: 'MAA',
  name: 'Chennai International Airport',
  city: 'Chennai',
  state: 'Tamil Nadu',
  busHubCity: 'Chennai',
  busStandName: 'Koyambedu / Kilambakkam Bus Terminus',
  gatewayDestinations: []
};

export default function App() {
  const [view, setView] = useState('WELCOME'); // 'WELCOME' | 'SEARCH' | 'FLIGHT_BUS'
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');

  // Drawers & Modals
  const [accountDrawerOpen, setAccountDrawerOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [pnrModalOpen, setPnrModalOpen] = useState(false);
  const [bookingsDrawerOpen, setBookingsDrawerOpen] = useState(false);
  const [savedTrips, setSavedTrips] = useState([]);
  const [loadingSaved, setLoadingSaved] = useState(false);

  // Train & Bus Search State
  const [origin, setOrigin] = useState({
    code: 'TEN',
    name: 'Tirunelveli Jn',
    city: 'Tirunelveli'
  });
  const [destination, setDestination] = useState({
    code: 'MS',
    name: 'Chennai Egmore',
    city: 'Chennai'
  });
  const [travelDate, setTravelDate] = useState(getTomorrowIsoDate());
  const [activeTab, setActiveTab] = useState('STITCHED_RESCUE');
  const [coachFilter, setCoachFilter] = useState('ALL');
  const [loading, setLoading] = useState(false);
  const [streamingProgress, setStreamingProgress] = useState(false);
  const [syncingLive, setSyncingLive] = useState(false);
  const [error, setError] = useState('');
  const [results, setResults] = useState(null);

  // Bidirectional Flight + Bus + Round-Trip Rescue State
  const [originAirport, setOriginAirport] = useState(DEFAULT_ORIGIN_AIRPORT);
  const [destinationAirport, setDestinationAirport] = useState(DEFAULT_DEST_AIRPORT);
  const [flightDate, setFlightDate] = useState(getTomorrowIsoDate());
  const [hasReturnDate, setHasReturnDate] = useState(false);
  const [returnFlightDate, setReturnFlightDate] = useState(() =>
    addDaysIso(getTomorrowIsoDate(), 3)
  );
  const [showStartBusChip, setShowStartBusChip] = useState(true);
  const [startingBusCity, setStartingBusCity] = useState('Tirunelveli');
  const [showFinalBusChip, setShowFinalBusChip] = useState(false);
  const [finalBusCity, setFinalBusCity] = useState('');
  const [flightLoading, setFlightLoading] = useState(false);
  const [flightError, setFlightError] = useState('');
  const [flightResults, setFlightResults] = useState(null);
  const [returnFlightResults, setReturnFlightResults] = useState(null);
  const [selectedReturnRouteId, setSelectedReturnRouteId] = useState('');
  const [roundTripNotice, setRoundTripNotice] = useState('');
  const [flightActiveTab, setFlightActiveTab] = useState('FLIGHT_BUS_RESCUE');
  const [flightSortMode, setFlightSortMode] = useState('CHEAPEST');

  const resultsRef = useRef(null);
  const streamCloseRef = useRef(null);
  const userSelectedTabRef = useRef(false);
  const lastLiveSyncAtRef = useRef(0);
  const syncFnRef = useRef(null);

  useEffect(() => {
    resultsRef.current = results;
  }, [results]);

  useEffect(() => {
    return () => {
      if (streamCloseRef.current) streamCloseRef.current();
    };
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeToAuth((firebaseUser) => {
      setUser(firebaseUser);
      setAuthLoading(false);
      if (!firebaseUser) {
        setView('WELCOME');
        setAccountDrawerOpen(false);
        setBookingsDrawerOpen(false);
      }
    });
    return () => unsubscribe();
  }, []);

  // Silent background session guard
  useEffect(() => {
    if (!user) return;

    touchSessionActivity();

    let lastTouch = 0;
    const handleActivity = () => {
      const now = Date.now();
      if (now - lastTouch > 5000) {
        lastTouch = now;
        touchSessionActivity();
      }
    };

    const events = ['mousedown', 'keydown', 'scroll', 'touchstart'];
    events.forEach((evt) => window.addEventListener(evt, handleActivity, { passive: true }));

    const interval = setInterval(async () => {
      if (isSessionExpired()) {
        if (streamCloseRef.current) streamCloseRef.current();
        await logoutUser();
        setAccountDrawerOpen(false);
        setBookingsDrawerOpen(false);
        setView('WELCOME');
      }
    }, 10000);

    return () => {
      events.forEach((evt) => window.removeEventListener(evt, handleActivity));
      clearInterval(interval);
    };
  }, [user]);

  useEffect(() => {
    if (!user) {
      setSavedTrips([]);
      return;
    }
    loadSavedTrips();
  }, [user]);

  async function syncVisibleRoutesLive() {
    const current = resultsRef.current;
    if (!current?.tiers || !current?.travelDate || syncingLive) return;

    const trainMapInput = new Map();
    const collectTrainLeg = (leg) => {
      if (!leg || leg.mode !== 'TRAIN' || trainMapInput.has(leg.identifier)) return;
      trainMapInput.set(leg.identifier, {
        identifier: leg.identifier,
        fromCode: leg.fromCode,
        toCode: leg.toCode,
        trainName: leg.operatorOrTrainName,
        availabilityStatus: leg.availabilityStatus,
        fareInr: Number(leg.fareInr) || 0
      });
    };

    (current.tiers.directRail || []).slice(0, 15).forEach((r) => collectTrainLeg(r.legs?.[0]));
    (current.tiers.stitchedRescue || []).slice(0, 6).forEach((r) => collectTrainLeg(r.legs?.[0]));

    const busMapInput = new Map();
    const collectBusLeg = (leg) => {
      if (!leg || leg.mode !== 'BUS' || !leg.hasRealBusRef || busMapInput.has(leg.identifier)) return;
      busMapInput.set(leg.identifier, {
        identifier: leg.identifier,
        hasRealBusRef: true,
        fareInr: Number(leg.fareInr) || 0,
        seatsAvailable: Number(leg.seatsAvailable) || 0,
        classOptions: leg.classOptions || []
      });
    };

    (current.tiers.directBus || []).slice(0, 15).forEach((r) => collectBusLeg(r.legs?.[0]));
    (current.tiers.stitchedRescue || [])
      .slice(0, 6)
      .forEach((r) => collectBusLeg(r.legs?.find((l) => l.mode === 'BUS')));

    const trainsPayload = Array.from(trainMapInput.values());
    const busesPayload = Array.from(busMapInput.values());
    if (trainsPayload.length === 0 && busesPayload.length === 0) return;

    lastLiveSyncAtRef.current = Date.now();
    setSyncingLive(true);
    try {
      const updated = await refreshLiveRoutes({
        travelDate: current.travelDate,
        trains: trainsPayload,
        buses: busesPayload
      });

      const freshTrains = new Map((updated.trains || []).map((t) => [t.identifier, t]));
      const freshBuses = new Map((updated.buses || []).map((b) => [b.identifier, b]));
      const nowIso = updated.refreshedAt || new Date().toISOString();

      setResults((prev) => {
        if (!prev?.tiers) return prev;

        const patchTrainRoute = (route) => {
          const leg = route.legs?.[0];
          const fresh = leg ? freshTrains.get(leg.identifier) : null;
          if (!fresh) return route;
          return {
            ...route,
            totalFareInr: fresh.fareInr,
            refreshedAt: fresh.refreshedAt || nowIso,
            legs: [
              {
                ...leg,
                fareInr: fresh.fareInr,
                availabilityStatus: fresh.availabilityStatus,
                classOptions: fresh.classOptions,
                refreshedAt: fresh.refreshedAt || nowIso
              }
            ]
          };
        };

        const patchBusRoute = (route) => {
          const leg = route.legs?.[0];
          const fresh = leg ? freshBuses.get(leg.identifier) : null;
          if (!fresh) return route;
          return {
            ...route,
            totalFareInr: fresh.fareInr,
            refreshedAt: fresh.refreshedAt || nowIso,
            legs: [
              {
                ...leg,
                fareInr: fresh.fareInr,
                seatsAvailable: fresh.seatsAvailable,
                availabilityStatus: fresh.availabilityStatus,
                classOptions: fresh.classOptions,
                refreshedAt: fresh.refreshedAt || nowIso
              }
            ]
          };
        };

        const patchStitchedRoute = (route) => {
          let changed = false;
          const nextLegs = route.legs.map((leg) => {
            if (leg.mode === 'TRAIN' && freshTrains.has(leg.identifier)) {
              const fresh = freshTrains.get(leg.identifier);
              changed = true;
              return {
                ...leg,
                fareInr: fresh.fareInr,
                availabilityStatus: fresh.availabilityStatus,
                classOptions: fresh.classOptions,
                refreshedAt: fresh.refreshedAt || nowIso
              };
            }
            if (leg.mode === 'BUS' && freshBuses.has(leg.identifier)) {
              const fresh = freshBuses.get(leg.identifier);
              changed = true;
              return {
                ...leg,
                fareInr: fresh.fareInr,
                seatsAvailable: fresh.seatsAvailable,
                availabilityStatus: fresh.availabilityStatus,
                classOptions: fresh.classOptions,
                refreshedAt: fresh.refreshedAt || nowIso
              };
            }
            return leg;
          });

          if (!changed) return route;
          const newTotalFare = nextLegs.reduce(
            (sum, l) => (l.mode === 'TRANSFER' ? sum : sum + (Number(l.fareInr) || 0)),
            0
          );
          return {
            ...route,
            totalFareInr: newTotalFare,
            refreshedAt: nowIso,
            legs: nextLegs
          };
        };

        return {
          ...prev,
          cacheStatus: 'LIVE_AUTO_SYNC',
          refreshedAt: nowIso,
          tiers: {
            stitchedRescue: (prev.tiers.stitchedRescue || []).map(patchStitchedRoute),
            directRail: (prev.tiers.directRail || []).map(patchTrainRoute),
            directBus: (prev.tiers.directBus || []).map(patchBusRoute)
          }
        };
      });
    } catch {
      // Keep current results if silent sync fails
    } finally {
      setSyncingLive(false);
    }
  }

  syncFnRef.current = syncVisibleRoutesLive;

  // Jittered (45–55s) visibility-aware auto-sync so 100+ open tabs never spike simultaneously
  useEffect(() => {
    if (view !== 'SEARCH' || !user || !results?.travelDate) return;

    let timeoutId = null;
    let cancelled = false;

    const scheduleNextSync = () => {
      const jitterMs = 45000 + Math.floor(Math.random() * 10000);
      timeoutId = setTimeout(() => {
        if (cancelled) return;
        if (document.visibilityState === 'visible' && !loading && !streamingProgress) {
          syncFnRef.current?.();
        }
        scheduleNextSync();
      }, jitterMs);
    };

    const handleVisibilityChange = () => {
      if (
        document.visibilityState === 'visible' &&
        !loading &&
        !streamingProgress &&
        Date.now() - lastLiveSyncAtRef.current >= 45000
      ) {
        syncFnRef.current?.();
      }
    };

    scheduleNextSync();
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      cancelled = true;
      if (timeoutId) clearTimeout(timeoutId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [
    view,
    user,
    results?.travelDate,
    results?.origin?.code,
    results?.destination?.code,
    loading,
    streamingProgress
  ]);

  async function loadSavedTrips() {
    setLoadingSaved(true);
    try {
      const list = await fetchSavedJourneys();
      setSavedTrips(list);
    } catch {
      // Ignore silent fetch error until drawer opens
    } finally {
      setLoadingSaved(false);
    }
  }

  async function handleGoogleSignIn(targetView = 'SEARCH', autoSearchPayload = null) {
    setAuthError('');
    setSigningIn(true);
    try {
      const signedInUser = await loginWithGoogle();
      if (signedInUser && targetView) {
        setView(targetView);
        if (autoSearchPayload && targetView === 'SEARCH') {
          const nextOrigin = autoSearchPayload.origin || origin;
          const nextDest = autoSearchPayload.destination || destination;
          const nextDate = autoSearchPayload.travelDate || travelDate;
          setOrigin(nextOrigin);
          setDestination(nextDest);
          setTravelDate(nextDate);
          runSearch(
            nextOrigin,
            nextDest,
            true,
            false,
            nextDate,
            autoSearchPayload.preferredTab || null
          );
        }
      }
    } catch (err) {
      setAuthError(err.message || 'Google Sign-In failed. Check Firebase Console settings.');
    } finally {
      setSigningIn(false);
    }
  }

  async function handleEnterSearch(payload = null) {
    if (!user) {
      await handleGoogleSignIn('SEARCH', payload);
      return;
    }
    setView('SEARCH');
    if (payload) {
      const nextOrigin = payload.origin || origin;
      const nextDest = payload.destination || destination;
      const nextDate = payload.travelDate || travelDate;
      setOrigin(nextOrigin);
      setDestination(nextDest);
      setTravelDate(nextDate);
      runSearch(
        nextOrigin,
        nextDest,
        true,
        false,
        nextDate,
        payload.preferredTab || null
      );
    }
  }

  async function handleEnterFlightBus() {
    if (!user) {
      await handleGoogleSignIn('FLIGHT_BUS');
      return;
    }
    setView('FLIGHT_BUS');
  }

  async function handleOpenBookings() {
    if (!user) {
      await handleGoogleSignIn('SEARCH');
      return;
    }
    setBookingsDrawerOpen(true);
    loadSavedTrips();
  }

  async function handleSignOut() {
    if (streamCloseRef.current) streamCloseRef.current();
    await logoutUser();
    setBookingsDrawerOpen(false);
    setAccountDrawerOpen(false);
    setView('WELCOME');
  }

  async function handleRemoveSavedTrip(id) {
    try {
      await deleteSavedJourney(id);
      setSavedTrips((prev) => prev.filter((item) => item._id !== id));
    } catch {
      // Ignore error
    }
  }

  function handleSwapStations() {
    const prevOrigin = origin;
    setOrigin(destination);
    setDestination(prevOrigin);
  }

  function handleSwapAirports() {
    const prevOrigin = originAirport;
    const prevDest = destinationAirport;
    const prevStartCity = startingBusCity;
    const prevFinalCity = finalBusCity;

    setOriginAirport(prevDest);
    setDestinationAirport(prevOrigin);
    setStartingBusCity(prevFinalCity);
    setShowStartBusChip(Boolean(prevFinalCity));
    setFinalBusCity(prevStartCity);
    setShowFinalBusChip(Boolean(prevStartCity));
  }

  async function fallbackStandardSearch(
    customOrigin,
    customDest,
    forceRefresh = false,
    customDate = travelDate
  ) {
    const data = await searchLiveRoutes({
      originCode: customOrigin.code,
      originName: customOrigin.name,
      originCity: customOrigin.city,
      destinationCode: customDest.code,
      destinationName: customDest.name,
      destinationCity: customDest.city,
      travelDate: customDate,
      forceRefresh
    });

    lastLiveSyncAtRef.current = Date.now();
    setResults(data);

    if (!userSelectedTabRef.current) {
      if ((data.tiers?.stitchedRescue?.length || 0) > 0) {
        setActiveTab('STITCHED_RESCUE');
      } else if ((data.tiers?.directRail?.length || 0) > 0) {
        setActiveTab('DIRECT_RAIL');
      } else {
        setActiveTab('DIRECT_BUS');
      }
    }
  }

  async function runSearch(
    customOrigin = origin,
    customDest = destination,
    bypassGate = false,
    forceRefresh = false,
    customDate = travelDate,
    preferredTab = null
  ) {
    if (!user && !bypassGate) {
      await handleGoogleSignIn('SEARCH');
      return;
    }
    if (!customOrigin?.code || !customDest?.code) {
      setError('Please select both an origin and a destination station.');
      return;
    }
    if (customOrigin.code === customDest.code) {
      setError('Origin and destination stations cannot be the same.');
      return;
    }

    if (streamCloseRef.current) {
      streamCloseRef.current();
      streamCloseRef.current = null;
    }

    if (preferredTab) {
      userSelectedTabRef.current = true;
      setActiveTab(preferredTab);
    } else {
      userSelectedTabRef.current = false;
    }

    setView('SEARCH');
    setLoading(true);
    setStreamingProgress(true);
    setError('');

    let receivedAnyStreamData = false;

    const closeStream = streamMultiModalSearch(
      {
        originCode: customOrigin.code,
        originName: customOrigin.name,
        originCity: customOrigin.city,
        destinationCode: customDest.code,
        destinationName: customDest.name,
        destinationCity: customDest.city,
        travelDate: customDate,
        forceRefresh
      },
      {
        onInit: (initPayload) => {
          receivedAnyStreamData = true;
          setResults({
            success: true,
            cacheStatus: forceRefresh ? 'STREAM_REFRESH' : 'STREAMING_LIVE',
            origin: initPayload.origin,
            destination: initPayload.destination,
            travelDate: initPayload.travelDate,
            refreshedAt: new Date().toISOString(),
            tiers: {
              stitchedRescue: [],
              directRail: [],
              directBus: []
            },
            meta: {
              hubsEvaluated: (initPayload.corridorHubCodes || []).length,
              corridorHubCodes: initPayload.corridorHubCodes || [],
              rawStitchedCount: 0,
              paretoCount: 0
            }
          });
        },
        onBusesReady: ({ directBus }) => {
          receivedAnyStreamData = true;
          setLoading(false);
          setResults((prev) => {
            if (!prev) return prev;
            return {
              ...prev,
              tiers: {
                ...prev.tiers,
                directBus: directBus || []
              }
            };
          });
          if (!userSelectedTabRef.current && (directBus?.length || 0) > 0) {
            setActiveTab('DIRECT_BUS');
          }
        },
        onTrainEnriched: ({ route }) => {
          receivedAnyStreamData = true;
          setLoading(false);
          setResults((prev) => {
            if (!prev || !route) return prev;
            const existing = prev.tiers.directRail || [];
            const idx = existing.findIndex((r) => r.id === route.id);
            const nextTrains =
              idx >= 0
                ? existing.map((r, i) => (i === idx ? route : r))
                : [...existing, route].sort((a, b) =>
                    (a.legs?.[0]?.departureTime || '').localeCompare(
                      b.legs?.[0]?.departureTime || ''
                    )
                  );
            return {
              ...prev,
              tiers: {
                ...prev.tiers,
                directRail: nextTrains
              }
            };
          });
          if (!userSelectedTabRef.current) {
            setActiveTab('DIRECT_RAIL');
          }
        },
        onStitchedReady: ({ stitchedRescue, meta }) => {
          receivedAnyStreamData = true;
          setLoading(false);
          setResults((prev) => {
            if (!prev) return prev;
            return {
              ...prev,
              tiers: {
                ...prev.tiers,
                stitchedRescue: stitchedRescue || []
              },
              meta: meta || prev.meta
            };
          });
          if (!userSelectedTabRef.current && (stitchedRescue?.length || 0) > 0) {
            setActiveTab('STITCHED_RESCUE');
          }
        },
        onDone: (finalPayload) => {
          lastLiveSyncAtRef.current = Date.now();
          setLoading(false);
          setStreamingProgress(false);
          streamCloseRef.current = null;
          setResults(finalPayload);
          if (!userSelectedTabRef.current) {
            if ((finalPayload.tiers?.stitchedRescue?.length || 0) > 0) {
              setActiveTab('STITCHED_RESCUE');
            } else if ((finalPayload.tiers?.directRail?.length || 0) > 0) {
              setActiveTab('DIRECT_RAIL');
            } else {
              setActiveTab('DIRECT_BUS');
            }
          }
        },
        onError: async (streamErr) => {
          streamCloseRef.current = null;
          setStreamingProgress(false);
          if (!receivedAnyStreamData) {
            try {
              await fallbackStandardSearch(customOrigin, customDest, forceRefresh, customDate);
            } catch (fallbackErr) {
              setError(
                fallbackErr.message ||
                  streamErr.message ||
                  'Unable to fetch live Pan-India routes right now.'
              );
            } finally {
              setLoading(false);
            }
          } else {
            setLoading(false);
          }
        }
      }
    );

    streamCloseRef.current = closeStream;
  }

  async function runFlightBusSearch(
    customOriginAirport = originAirport,
    customDestAirport = destinationAirport,
    customStartCity = startingBusCity,
    customFinalCity = finalBusCity,
    forceRefresh = false,
    customHasReturn = hasReturnDate,
    customReturnDate = returnFlightDate
  ) {
    if (!user) {
      await handleGoogleSignIn('FLIGHT_BUS');
      return;
    }
    if (!customOriginAirport?.code || !customDestAirport?.code) {
      setFlightError('Please select both a departure airport and an arrival airport.');
      return;
    }
    if (customOriginAirport.code === customDestAirport.code) {
      setFlightError('Departure and arrival airports cannot be the same.');
      return;
    }
    if (customHasReturn && customReturnDate && customReturnDate < flightDate) {
      setFlightError('Return date cannot be earlier than your outbound departure date.');
      return;
    }

    setView('FLIGHT_BUS');
    setFlightLoading(true);
    setFlightError('');

    try {
      const outboundPromise = searchFlightBusRoutes({
        originAirportCode: customOriginAirport.code,
        destinationAirportCode: customDestAirport.code,
        travelDate: flightDate,
        startingBusCity: customStartCity,
        finalDestinationCity: customFinalCity,
        forceRefresh
      });

      const returnPromise =
        customHasReturn && customReturnDate
          ? searchFlightBusRoutes({
              originAirportCode: customDestAirport.code,
              destinationAirportCode: customOriginAirport.code,
              travelDate: customReturnDate,
              startingBusCity: customFinalCity,
              finalDestinationCity: customStartCity,
              forceRefresh
            })
          : Promise.resolve(null);

      const [outboundData, returnData] = await Promise.all([outboundPromise, returnPromise]);

      setFlightResults(outboundData);
      setReturnFlightResults(returnData);

      if (returnData) {
        const returnPool =
          (returnData.stitchedFlightBus?.length || 0) > 0
            ? returnData.stitchedFlightBus
            : returnData.directFlights || [];
        setSelectedReturnRouteId(returnPool[0]?.id || '');
      } else {
        setSelectedReturnRouteId('');
      }

      if ((outboundData.stitchedFlightBus?.length || 0) > 0) {
        setFlightActiveTab('FLIGHT_BUS_RESCUE');
      } else {
        setFlightActiveTab('DIRECT_FLIGHT');
      }
    } catch (err) {
      setFlightError(err.message || 'Unable to fetch live Flight + Bus routes right now.');
    } finally {
      setFlightLoading(false);
    }
  }

  function applyCoachFilter(routesList) {
    if (!Array.isArray(routesList) || coachFilter === 'ALL') return routesList || [];

    return routesList.filter((route) =>
      route.legs.some((leg) => {
        if (leg.mode === 'TRAIN') {
          const codes = (leg.classOptions || []).map((c) => c.classCode);
          if (coachFilter === 'AC') {
            return codes.some((c) => ['1A', '2A', '3A', '3E', 'CC', 'EC'].includes(c));
          }
          if (coachFilter === 'SLEEPER') {
            return codes.some((c) => ['SL', '1A', '2A', '3A', '3E'].includes(c));
          }
          if (coachFilter === 'SEATER') {
            return codes.some((c) => ['2S', 'CC', 'EC'].includes(c));
          }
        }
        if (leg.mode === 'BUS') {
          if (coachFilter === 'AC') return Boolean(leg.isAc);
          if (coachFilter === 'NON_AC') return !leg.isAc;
          if (coachFilter === 'SLEEPER') return Boolean(leg.hasSleeper);
          if (coachFilter === 'SEATER') return Boolean(leg.hasSeater);
        }
        return false;
      })
    );
  }

  const stitchedList = applyCoachFilter(results?.tiers?.stitchedRescue);
  const directRailList = applyCoachFilter(results?.tiers?.directRail);
  const directBusList = applyCoachFilter(results?.tiers?.directBus);

  const visibleRoutes =
    activeTab === 'STITCHED_RESCUE'
      ? stitchedList
      : activeTab === 'DIRECT_RAIL'
        ? directRailList
        : directBusList;

  return (
    <div
      className="min-h-screen bg-[#F8F9FA] text-[#111827] relative overflow-x-clip flex flex-col"
      style={{ fontFamily: '"Instrument Sans", sans-serif' }}
    >
      <SplashScreen authLoading={authLoading} />

      <Navbar
        view={view}
        onNavigateWelcome={() => setView('WELCOME')}
        onNavigateSearch={() => handleEnterSearch()}
        onNavigateFlightBus={() => handleEnterFlightBus()}
        onOpenPnrModal={() => setPnrModalOpen(true)}
        onOpenBookings={handleOpenBookings}
        onOpenHelp={() => setHelpOpen(true)}
        onOpenAccount={() => {
          setAccountDrawerOpen(true);
          loadSavedTrips();
        }}
        onSignIn={() => handleGoogleSignIn('SEARCH')}
        user={user}
        authLoading={authLoading}
        signingIn={signingIn}
        savedCount={savedTrips.length}
      />

      {authError && (
        <div className="max-w-7xl 2xl:max-w-[1440px] mx-auto w-full px-3 sm:px-6 lg:px-8 pt-4">
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700 flex items-center justify-between">
            <span>{authError}</span>
            <button type="button" onClick={() => setAuthError('')} className="cursor-pointer">
              <X weight="bold" className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {view === 'WELCOME' && (
        <HeroHome
          user={user}
          signingIn={signingIn}
          onGoogleSignIn={() => handleGoogleSignIn('SEARCH')}
          onLaunchSearch={(payload) => handleEnterSearch(payload)}
          onLaunchFlightBus={() => handleEnterFlightBus()}
        />
      )}

      {view === 'SEARCH' && user && (
        <TrainBusSearchPage
          origin={origin}
          setOrigin={setOrigin}
          destination={destination}
          setDestination={setDestination}
          travelDate={travelDate}
          setTravelDate={setTravelDate}
          onSwapStations={handleSwapStations}
          onSubmit={(e) => {
            e.preventDefault();
            runSearch();
          }}
          onQuickCorridor={(item) => {
            setOrigin(item.origin);
            setDestination(item.destination);
            runSearch(item.origin, item.destination);
          }}
          loading={loading}
          streamingProgress={streamingProgress}
          syncingLive={syncingLive}
          onSyncLive={syncVisibleRoutesLive}
          error={error}
          results={results}
          activeTab={activeTab}
          onSelectTab={(tabId) => {
            userSelectedTabRef.current = true;
            setActiveTab(tabId);
          }}
          coachFilter={coachFilter}
          setCoachFilter={setCoachFilter}
          stitchedList={stitchedList}
          directRailList={directRailList}
          directBusList={directBusList}
          visibleRoutes={visibleRoutes}
          user={user}
          onRequireAuth={() => handleGoogleSignIn('SEARCH')}
          onTripSaved={(newTrip) => setSavedTrips((prev) => [newTrip, ...prev])}
        />
      )}

      {view === 'FLIGHT_BUS' && user && (
        <FlightBusSearchPage
          originAirport={originAirport}
          setOriginAirport={setOriginAirport}
          destinationAirport={destinationAirport}
          setDestinationAirport={setDestinationAirport}
          flightDate={flightDate}
          setFlightDate={setFlightDate}
          hasReturnDate={hasReturnDate}
          setHasReturnDate={setHasReturnDate}
          returnFlightDate={returnFlightDate}
          setReturnFlightDate={setReturnFlightDate}
          addDaysIso={addDaysIso}
          showStartBusChip={showStartBusChip}
          setShowStartBusChip={setShowStartBusChip}
          startingBusCity={startingBusCity}
          setStartingBusCity={setStartingBusCity}
          showFinalBusChip={showFinalBusChip}
          setShowFinalBusChip={setShowFinalBusChip}
          finalBusCity={finalBusCity}
          setFinalBusCity={setFinalBusCity}
          onSwapAirports={handleSwapAirports}
          onSubmit={(e) => {
            e.preventDefault();
            runFlightBusSearch();
          }}
          onRunSearch={runFlightBusSearch}
          flightLoading={flightLoading}
          flightError={flightError}
          flightResults={flightResults}
          returnFlightResults={returnFlightResults}
          setReturnFlightResults={setReturnFlightResults}
          selectedReturnRouteId={selectedReturnRouteId}
          setSelectedReturnRouteId={setSelectedReturnRouteId}
          roundTripNotice={roundTripNotice}
          setRoundTripNotice={setRoundTripNotice}
          flightActiveTab={flightActiveTab}
          setFlightActiveTab={setFlightActiveTab}
          flightSortMode={flightSortMode}
          setFlightSortMode={setFlightSortMode}
          user={user}
          onRequireAuth={() => handleGoogleSignIn('FLIGHT_BUS')}
          onTripSaved={(newTrip) => setSavedTrips((prev) => [newTrip, ...prev])}
        />
      )}

      <AccountDrawer
        isOpen={accountDrawerOpen}
        onClose={() => setAccountDrawerOpen(false)}
        user={user}
        savedTrips={savedTrips}
        onOpenBookings={() => {
          setBookingsDrawerOpen(true);
          loadSavedTrips();
        }}
        onNavigateSearch={() => handleEnterSearch()}
        onNavigateFlightBus={() => handleEnterFlightBus()}
        onSignOut={handleSignOut}
      />

      <HelpModal isOpen={helpOpen} onClose={() => setHelpOpen(false)} />

      <PnrRadarModal
        isOpen={pnrModalOpen}
        onClose={() => setPnrModalOpen(false)}
        onRescuePnr={(payload) => handleEnterSearch(payload)}
      />

      <BookingsDrawer
        isOpen={bookingsDrawerOpen}
        onClose={() => setBookingsDrawerOpen(false)}
        loadingSaved={loadingSaved}
        savedTrips={savedTrips}
        onRemoveSavedTrip={handleRemoveSavedTrip}
      />

      <Footer />
    </div>
  );
}