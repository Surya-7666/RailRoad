import {
  ArrowsLeftRight,
  MagnifyingGlass,
  Bus,
  AirplaneTilt,
  Sparkle,
  SpinnerGap,
  WarningCircle,
  X,
  ArrowsClockwise,
  Plus,
  Repeat,
  WhatsappLogo,
  FilePdf,
  CopySimple
} from '@phosphor-icons/react';
import AirportInput from './AirportInput';
import ThemeDatePicker from './ThemeDatePicker';
import FlightBusCard from './FlightBusCard';
import {
  copyWhatsAppItinerary,
  openWhatsAppShare,
  exportBoardingPlanPdf
} from '../utils/itineraryShare';

const IXM_GATEWAYS = [
  { city: 'Tirunelveli', distanceKm: 160, estBusMinutes: 165 },
  { city: 'Tuticorin', distanceKm: 145, estBusMinutes: 155 },
  { city: 'Nagercoil', distanceKm: 240, estBusMinutes: 255 },
  { city: 'Kovilpatti', distanceKm: 100, estBusMinutes: 110 },
  { city: 'Dindigul', distanceKm: 75, estBusMinutes: 90 },
  { city: 'Virudhunagar', distanceKm: 50, estBusMinutes: 65 }
];

const POPULAR_FLIGHT_BUS_CORRIDORS = [
  {
    label: 'Tirunelveli + Madurai (IXM) → Chennai (MAA)',
    originAirport: {
      code: 'IXM',
      name: 'Madurai Airport',
      city: 'Madurai',
      state: 'Tamil Nadu',
      busHubCity: 'Madurai',
      busStandName: 'Mattuthavani (MGR) Integrated Bus Terminus',
      gatewayDestinations: IXM_GATEWAYS
    },
    destinationAirport: {
      code: 'MAA',
      name: 'Chennai International Airport',
      city: 'Chennai',
      state: 'Tamil Nadu'
    },
    startCity: 'Tirunelveli',
    finalCity: ''
  },
  {
    label: 'Chennai (MAA) → Madurai (IXM) + Tirunelveli',
    originAirport: {
      code: 'MAA',
      name: 'Chennai International Airport',
      city: 'Chennai',
      state: 'Tamil Nadu'
    },
    destinationAirport: {
      code: 'IXM',
      name: 'Madurai Airport',
      city: 'Madurai',
      state: 'Tamil Nadu',
      busHubCity: 'Madurai',
      busStandName: 'Mattuthavani (MGR) Integrated Bus Terminus',
      gatewayDestinations: IXM_GATEWAYS
    },
    startCity: '',
    finalCity: 'Tirunelveli'
  },
  {
    label: 'Tuticorin + Madurai (IXM) → Bengaluru (BLR)',
    originAirport: {
      code: 'IXM',
      name: 'Madurai Airport',
      city: 'Madurai',
      state: 'Tamil Nadu',
      busHubCity: 'Madurai',
      busStandName: 'Mattuthavani (MGR) Integrated Bus Terminus',
      gatewayDestinations: IXM_GATEWAYS
    },
    destinationAirport: {
      code: 'BLR',
      name: 'Kempegowda International Airport',
      city: 'Bengaluru',
      state: 'Karnataka'
    },
    startCity: 'Tuticorin',
    finalCity: ''
  },
  {
    label: 'Mumbai (BOM) → Trivandrum (TRV) + Nagercoil',
    originAirport: {
      code: 'BOM',
      name: 'Chhatrapati Shivaji Maharaj International Airport',
      city: 'Mumbai',
      state: 'Maharashtra'
    },
    destinationAirport: {
      code: 'TRV',
      name: 'Thiruvananthapuram International Airport',
      city: 'Thiruvananthapuram',
      state: 'Kerala',
      busHubCity: 'Thiruvananthapuram',
      busStandName: 'Thampanoor KSRTC Central Bus Terminal',
      gatewayDestinations: [
        { city: 'Nagercoil', distanceKm: 72, estBusMinutes: 110 },
        { city: 'Kanyakumari', distanceKm: 90, estBusMinutes: 135 },
        { city: 'Tirunelveli', distanceKm: 155, estBusMinutes: 210 }
      ]
    },
    startCity: '',
    finalCity: 'Nagercoil'
  }
];

function formatCompactDuration(mins) {
  const total = Number(mins) || 0;
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (m === 0) return `${String(h).padStart(2, '0')}h`;
  return `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m`;
}

function getFlightStopsCount(route) {
  const flightLeg = (route?.legs || []).find((l) => l.mode === 'FLIGHT');
  return Number(flightLeg?.stops ?? 0);
}

function computeFlightPreferenceScore(route, minFare, minDur) {
  const stops = getFlightStopsCount(route);
  const fare = Number(route?.totalFareInr) || minFare || 1;
  const dur = Number(route?.totalDurationMinutes) || minDur || 1;
  const fareRatio = minFare > 0 ? minFare / fare : 1;
  const durRatio = minDur > 0 ? minDur / dur : 1;
  const nonStopBonus = stops === 0 ? 0.35 : 0;
  return nonStopBonus + durRatio * 0.4 + fareRatio * 0.25;
}

function sortFlightRoutesByMode(routes, sortMode) {
  const list = Array.isArray(routes) ? [...routes] : [];
  if (list.length <= 1) return list;

  if (sortMode === 'CHEAPEST') {
    return list.sort((a, b) => {
      const fareA = Number(a.totalFareInr) || Number.MAX_SAFE_INTEGER;
      const fareB = Number(b.totalFareInr) || Number.MAX_SAFE_INTEGER;
      if (fareA !== fareB) return fareA - fareB;
      return (Number(a.totalDurationMinutes) || 0) - (Number(b.totalDurationMinutes) || 0);
    });
  }

  if (sortMode === 'NON_STOP_FIRST') {
    return list.sort((a, b) => {
      const stopsA = getFlightStopsCount(a);
      const stopsB = getFlightStopsCount(b);
      if (stopsA !== stopsB) return stopsA - stopsB;
      const fareA = Number(a.totalFareInr) || Number.MAX_SAFE_INTEGER;
      const fareB = Number(b.totalFareInr) || Number.MAX_SAFE_INTEGER;
      if (fareA !== fareB) return fareA - fareB;
      return (Number(a.totalDurationMinutes) || 0) - (Number(b.totalDurationMinutes) || 0);
    });
  }

  const validFares = list.map((r) => Number(r.totalFareInr)).filter((f) => f > 0);
  const validDurs = list.map((r) => Number(r.totalDurationMinutes)).filter((d) => d > 0);
  const minFare = validFares.length > 0 ? Math.min(...validFares) : 0;
  const minDur = validDurs.length > 0 ? Math.min(...validDurs) : 0;

  return list.sort(
    (a, b) =>
      computeFlightPreferenceScore(b, minFare, minDur) -
      computeFlightPreferenceScore(a, minFare, minDur)
  );
}

export default function FlightBusSearchPage({
  originAirport,
  setOriginAirport,
  destinationAirport,
  setDestinationAirport,
  flightDate,
  setFlightDate,
  hasReturnDate,
  setHasReturnDate,
  returnFlightDate,
  setReturnFlightDate,
  addDaysIso,
  showStartBusChip,
  setShowStartBusChip,
  startingBusCity,
  setStartingBusCity,
  showFinalBusChip,
  setShowFinalBusChip,
  finalBusCity,
  setFinalBusCity,
  onSwapAirports,
  onSubmit,
  onRunSearch,
  flightLoading,
  flightError,
  flightResults,
  returnFlightResults,
  setReturnFlightResults,
  selectedReturnRouteId,
  setSelectedReturnRouteId,
  roundTripNotice,
  setRoundTripNotice,
  flightActiveTab,
  setFlightActiveTab,
  flightSortMode,
  setFlightSortMode,
  user,
  onRequireAuth,
  onTripSaved
}) {
  const todayIso = new Date().toISOString().split('T')[0];

  const originGatewayOptions = originAirport?.gatewayDestinations || [];
  const destGatewayOptions = destinationAirport?.gatewayDestinations || [];
  const flightStitchedList = flightResults?.stitchedFlightBus || [];
  const flightDirectList = flightResults?.directFlights || [];
  const activeFlightPool =
    flightActiveTab === 'FLIGHT_BUS_RESCUE' ? flightStitchedList : flightDirectList;

  const cheapestSortedFlights = sortFlightRoutesByMode(activeFlightPool, 'CHEAPEST');
  const nonStopSortedFlights = sortFlightRoutesByMode(activeFlightPool, 'NON_STOP_FIRST');
  const preferredSortedFlights = sortFlightRoutesByMode(activeFlightPool, 'YOU_MAY_PREFER');

  const visibleFlightRoutes =
    flightSortMode === 'CHEAPEST'
      ? cheapestSortedFlights
      : flightSortMode === 'NON_STOP_FIRST'
        ? nonStopSortedFlights
        : preferredSortedFlights;

  const returnPool = returnFlightResults
    ? (returnFlightResults.stitchedFlightBus?.length || 0) > 0
      ? returnFlightResults.stitchedFlightBus
      : returnFlightResults.directFlights || []
    : [];
  const activeReturnRoute =
    returnPool.find((r) => r.id === selectedReturnRouteId) || returnPool[0] || null;
  const leadOutboundRoute = visibleFlightRoutes[0] || null;
  const combinedRoundTripFare =
    (Number(leadOutboundRoute?.totalFareInr) || 0) +
    (Number(activeReturnRoute?.totalFareInr) || 0);

  function buildRoundTripSharePayload() {
    if (!leadOutboundRoute || !activeReturnRoute) return null;
    const outFirst = leadOutboundRoute.legs[0];
    const outLast = leadOutboundRoute.legs[leadOutboundRoute.legs.length - 1];
    const retFirst = activeReturnRoute.legs[0];
    const retLast = activeReturnRoute.legs[activeReturnRoute.legs.length - 1];

    return {
      badge: 'RailRoad Round-Trip Rescue Bundle',
      originLabel: `${leadOutboundRoute.startingBusCity || outFirst.fromCity || outFirst.fromName} (${outFirst.fromCode})`,
      destinationLabel: `${leadOutboundRoute.finalDestinationCity || outLast.toCity || outLast.toName} (${outLast.toCode})`,
      travelDate: flightResults.travelDate,
      totalDurationMinutes: leadOutboundRoute.totalDurationMinutes,
      totalFareInr: leadOutboundRoute.totalFareInr,
      legs: leadOutboundRoute.legs,
      returnBundle: {
        travelDate: returnFlightResults.travelDate,
        originLabel: `${activeReturnRoute.startingBusCity || retFirst.fromCity || retFirst.fromName} (${retFirst.fromCode})`,
        destinationLabel: `${activeReturnRoute.finalDestinationCity || retLast.toCity || retLast.toName} (${retLast.toCode})`,
        totalDurationMinutes: activeReturnRoute.totalDurationMinutes,
        legs: activeReturnRoute.legs,
        combinedRoundTripFare
      }
    };
  }

  const buildSortPreview = (leadRoute) => {
    if (!leadRoute) return '—';
    const fareLabel =
      Number(leadRoute.totalFareInr) > 0
        ? `₹${Number(leadRoute.totalFareInr).toLocaleString('en-IN')}`
        : 'Live';
    const durLabel = formatCompactDuration(leadRoute.totalDurationMinutes);
    return `${fareLabel} | ${durLabel}`;
  };

  return (
    <main className="flex-1 animate-slide-in">
      {/* Jet-Black & Twilight Orange Header + Bidirectional Search Card */}
      <section className="bg-gradient-to-b from-[#09090B] via-[#111827] to-[#F8F9FA] pt-3.5 sm:pt-7 pb-5 sm:pb-9 px-3 sm:px-6 lg:px-8">
        <div className="max-w-7xl 2xl:max-w-[1440px] mx-auto">
          <form
            onSubmit={onSubmit}
            className="bg-white rounded-2xl sm:rounded-3xl shadow-xl border border-zinc-200 p-3.5 sm:p-6 space-y-3 sm:space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-0.5 sm:pb-1">
              <div className="inline-flex items-center gap-1.5 sm:gap-2 text-xs font-bold text-[#111827]">
                <AirplaneTilt weight="fill" className="w-4 h-4 text-[#F97316] shrink-0" />
                <span className="sm:hidden">Flight + Bus Rescue Connector</span>
                <span className="hidden sm:inline">
                  Bidirectional Flight + Bus Connector (One-Way or Round-Trip Rescue Bundle)
                </span>
              </div>

              {/* Round-Trip Toggle Pill */}
              <div className="flex items-center gap-1 bg-zinc-100 p-1 rounded-full border border-zinc-200">
                <button
                  type="button"
                  onClick={() => setHasReturnDate(false)}
                  className={`px-2.5 sm:px-3 py-1 rounded-full text-[11px] sm:text-xs font-bold transition cursor-pointer ${
                    !hasReturnDate
                      ? 'bg-white text-[#111827] shadow-2xs'
                      : 'text-zinc-600 hover:text-[#111827]'
                  }`}
                >
                  One-Way
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setHasReturnDate(true);
                    if (!returnFlightDate || returnFlightDate < flightDate) {
                      setReturnFlightDate(addDaysIso(flightDate, 3));
                    }
                  }}
                  className={`px-2.5 sm:px-3 py-1 rounded-full text-[11px] sm:text-xs font-bold flex items-center gap-1 transition cursor-pointer ${
                    hasReturnDate
                      ? 'bg-[#111827] text-white shadow-2xs'
                      : 'text-zinc-600 hover:text-[#111827]'
                  }`}
                >
                  <Repeat weight="bold" className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#F97316]" />
                  <span>Round-Trip</span>
                </button>
              </div>
            </div>

            {/* Responsive Multi-Screen Search Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 sm:gap-3 items-end">
              <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-11 gap-1.5 sm:gap-2 items-end">
                <div className="sm:col-span-5">
                  <AirportInput
                    label="From Gateway Airport (IATA)"
                    value={originAirport}
                    onSelect={(ap) => {
                      setOriginAirport(ap);
                      if (ap?.gatewayDestinations?.length > 0 && !finalBusCity) {
                        setShowStartBusChip(true);
                      }
                    }}
                    placeholder="Departure airport (IXM, MAA)..."
                  />
                </div>

                <div className="sm:col-span-1 flex justify-center -my-1 sm:my-0 sm:pb-1 relative z-10">
                  <button
                    type="button"
                    onClick={onSwapAirports}
                    title="Swap Airports & Bus Leg"
                    aria-label="Swap Airports & Bus Leg"
                    className="inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#F97316] hover:bg-[#EA580C] text-white shadow-sm active:scale-95 transition cursor-pointer"
                  >
                    <ArrowsLeftRight weight="bold" className="w-3.5 h-3.5 sm:w-4 sm:h-4 rotate-90 sm:rotate-0" />
                  </button>
                </div>

                <div className="sm:col-span-5">
                  <AirportInput
                    label="To Gateway Airport (IATA)"
                    value={destinationAirport}
                    onSelect={(ap) => {
                      setDestinationAirport(ap);
                      if (ap?.gatewayDestinations?.length > 0 && !startingBusCity) {
                        setShowFinalBusChip(true);
                      }
                    }}
                    placeholder="Arrival airport (MAA, IXM)..."
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-1 lg:col-span-4 lg:grid-cols-2 gap-2 sm:gap-3 items-end">
                <div>
                  <ThemeDatePicker
                    value={flightDate}
                    minDate={todayIso}
                    onChange={(nextDep) => {
                      setFlightDate(nextDep);
                      if (hasReturnDate && returnFlightDate < nextDep) {
                        setReturnFlightDate(addDaysIso(nextDep, 2));
                      }
                    }}
                    label="Departure"
                    showQuickChips={false}
                  />
                </div>

                {hasReturnDate ? (
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#EA580C]">
                        Return Date
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setHasReturnDate(false);
                          setReturnFlightResults(null);
                        }}
                        className="text-[10px] font-bold text-zinc-500 hover:text-red-600 cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                    <ThemeDatePicker
                      value={returnFlightDate}
                      minDate={flightDate}
                      onChange={setReturnFlightDate}
                      label="Return"
                      showQuickChips={false}
                    />
                  </div>
                ) : (
                  <div>
                    <button
                      type="button"
                      onClick={() => {
                        setHasReturnDate(true);
                        if (!returnFlightDate || returnFlightDate < flightDate) {
                          setReturnFlightDate(addDaysIso(flightDate, 3));
                        }
                      }}
                      className="w-full min-h-[46px] sm:min-h-[48px] px-2.5 sm:px-3 py-2.5 rounded-xl border border-dashed border-[#FDBA74] bg-[#FFF7ED] hover:bg-[#FFEDD5] text-[#C2410C] text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 sm:gap-1.5 transition cursor-pointer"
                    >
                      <Plus weight="bold" className="w-3.5 h-3.5 shrink-0" />
                      <span>Add Return</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="lg:col-span-2">
                <button
                  type="submit"
                  disabled={flightLoading}
                  className="w-full min-h-[46px] sm:min-h-[48px] px-4 py-2.5 sm:py-3 rounded-xl bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-60 text-white font-bold text-sm shadow-sm active:scale-[0.98] transition flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {flightLoading ? (
                    <>
                      <SpinnerGap weight="bold" className="w-4 h-4 animate-spin" />
                      <span>Matching...</span>
                    </>
                  ) : (
                    <>
                      <MagnifyingGlass weight="bold" className="w-4 h-4" />
                      <span>{hasReturnDate ? 'Search Round-Trip' : 'Search Flights & Bus'}</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Bidirectional Feeder / Onward Bus Chips */}
            <div className="pt-0.5 space-y-2 sm:space-y-2.5">
              {(!showStartBusChip && !startingBusCity) ||
              (!showFinalBusChip && !finalBusCity) ? (
                <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-1.5 sm:gap-2">
                  {!showStartBusChip && !startingBusCity && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowStartBusChip(true);
                        setFinalBusCity('');
                        setShowFinalBusChip(false);
                      }}
                      className="inline-flex items-center justify-center sm:justify-start gap-1.5 px-3 sm:px-3.5 py-2 sm:py-1.5 rounded-xl sm:rounded-full text-[11px] sm:text-xs font-bold bg-[#FFF7ED] hover:bg-[#F97316] text-[#C2410C] hover:text-white border border-[#FED7AA] transition cursor-pointer"
                    >
                      <Plus weight="bold" className="w-3.5 h-3.5 shrink-0" />
                      <span className="sm:hidden">
                        + Feeder Bus to {originAirport?.code || 'Airport'} (e.g. Tirunelveli)
                      </span>
                      <span className="hidden sm:inline">
                        Add Starting Bus City to reach {originAirport?.city || 'Airport'} (e.g.,
                        Tirunelveli → {originAirport?.code || 'IXM'})
                      </span>
                    </button>
                  )}

                  {!showFinalBusChip && !finalBusCity && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowFinalBusChip(true);
                        setStartingBusCity('');
                        setShowStartBusChip(false);
                      }}
                      className="inline-flex items-center justify-center sm:justify-start gap-1.5 px-3 sm:px-3.5 py-2 sm:py-1.5 rounded-xl sm:rounded-full text-[11px] sm:text-xs font-bold bg-zinc-100 hover:bg-[#111827] text-[#111827] hover:text-white border border-zinc-200 transition cursor-pointer"
                    >
                      <Plus weight="bold" className="w-3.5 h-3.5 shrink-0" />
                      <span className="sm:hidden">
                        + Onward Bus from {destinationAirport?.code || 'Airport'}
                      </span>
                      <span className="hidden sm:inline">
                        Add Final Bus Destination after landing at{' '}
                        {destinationAirport?.city || 'Airport'} (e.g.,{' '}
                        {destinationAirport?.code || 'IXM'} → Tirunelveli)
                      </span>
                    </button>
                  )}
                </div>
              ) : null}

              {(showStartBusChip || startingBusCity) && (
                <div className="p-3 sm:p-3.5 rounded-2xl bg-[#FFF7ED]/75 border border-[#FED7AA] space-y-2 sm:space-y-2.5">
                  <div className="flex items-start sm:items-center justify-between gap-2">
                    <div className="flex items-start sm:items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-bold text-[#111827]">
                      <Bus weight="fill" className="w-4 h-4 text-[#F97316] shrink-0 mt-0.5 sm:mt-0" />
                      <span>
                        Pickup City by AbhiBus (to catch flight at{' '}
                        {originAirport?.code}):
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setStartingBusCity('');
                        setShowStartBusChip(false);
                      }}
                      className="text-[11px] sm:text-xs font-bold text-zinc-600 hover:text-red-600 inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <X weight="bold" className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Remove feeder bus</span>
                      <span className="sm:hidden">Remove</span>
                    </button>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-2.5">
                    <input
                      type="text"
                      value={startingBusCity}
                      onChange={(e) => {
                        setStartingBusCity(e.target.value);
                        if (e.target.value && finalBusCity) {
                          setFinalBusCity('');
                          setShowFinalBusChip(false);
                        }
                      }}
                      placeholder="Type starting city (Tirunelveli, Tuticorin, Kovilpatti)..."
                      className="sm:w-72 px-3 sm:px-3.5 py-2 rounded-xl bg-white border border-zinc-200 text-xs font-semibold text-[#111827] placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                    />

                    {originGatewayOptions.length > 0 && (
                      <div className="flex items-center sm:flex-wrap gap-1.5 text-xs overflow-x-auto pb-0.5 sm:pb-0">
                        <span className="text-[11px] font-semibold text-zinc-500 shrink-0">
                          Towns:
                        </span>
                        {originGatewayOptions.map((gw) => {
                          const isChosen =
                            startingBusCity.trim().toLowerCase() === gw.city.toLowerCase();
                          return (
                            <button
                              key={gw.city}
                              type="button"
                              onClick={() => {
                                setStartingBusCity(gw.city);
                                setFinalBusCity('');
                                setShowFinalBusChip(false);
                              }}
                              className={`px-2.5 py-1 rounded-full text-[11px] sm:text-xs font-semibold transition shrink-0 cursor-pointer ${
                                isChosen
                                  ? 'bg-[#111827] text-white shadow-2xs'
                                  : 'bg-white text-[#111827] border border-zinc-200 hover:border-[#F97316]'
                              }`}
                            >
                              {gw.city} ({gw.distanceKm} km)
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {(showFinalBusChip || finalBusCity) && (
                <div className="p-3 sm:p-3.5 rounded-2xl bg-zinc-50 border border-zinc-200 space-y-2 sm:space-y-2.5">
                  <div className="flex items-start sm:items-center justify-between gap-2">
                    <div className="flex items-start sm:items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-bold text-[#111827]">
                      <Bus weight="fill" className="w-4 h-4 text-[#F97316] shrink-0 mt-0.5 sm:mt-0" />
                      <span>
                        Final Drop City by AbhiBus (after landing at{' '}
                        {destinationAirport?.code}):
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setFinalBusCity('');
                        setShowFinalBusChip(false);
                      }}
                      className="text-[11px] sm:text-xs font-bold text-zinc-600 hover:text-red-600 inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <X weight="bold" className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Remove onward bus</span>
                      <span className="sm:hidden">Remove</span>
                    </button>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-2.5">
                    <input
                      type="text"
                      value={finalBusCity}
                      onChange={(e) => {
                        setFinalBusCity(e.target.value);
                        if (e.target.value && startingBusCity) {
                          setStartingBusCity('');
                          setShowStartBusChip(false);
                        }
                      }}
                      placeholder="Type final drop city (Tirunelveli, Tuticorin, Nagercoil)..."
                      className="sm:w-72 px-3 sm:px-3.5 py-2 rounded-xl bg-white border border-zinc-200 text-xs font-semibold text-[#111827] placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#F97316]"
                    />

                    {destGatewayOptions.length > 0 && (
                      <div className="flex items-center sm:flex-wrap gap-1.5 text-xs overflow-x-auto pb-0.5 sm:pb-0">
                        <span className="text-[11px] font-semibold text-zinc-500 shrink-0">
                          Towns:
                        </span>
                        {destGatewayOptions.map((gw) => {
                          const isChosen =
                            finalBusCity.trim().toLowerCase() === gw.city.toLowerCase();
                          return (
                            <button
                              key={gw.city}
                              type="button"
                              onClick={() => {
                                setFinalBusCity(gw.city);
                                setStartingBusCity('');
                                setShowStartBusChip(false);
                              }}
                              className={`px-2.5 py-1 rounded-full text-[11px] sm:text-xs font-semibold transition shrink-0 cursor-pointer ${
                                isChosen
                                  ? 'bg-[#111827] text-white shadow-2xs'
                                  : 'bg-white text-[#111827] border border-zinc-200 hover:border-[#F97316]'
                              }`}
                            >
                              {gw.city} ({gw.distanceKm} km)
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Quick Bidirectional Flight + Bus Corridors: Horizontal Scroll on Mobile */}
            <div className="flex items-center sm:flex-wrap gap-1.5 sm:gap-2 pt-2 text-xs border-t border-zinc-100 overflow-x-auto pb-0.5 sm:pb-0">
              <span className="font-bold text-zinc-500 shrink-0">Popular:</span>
              {POPULAR_FLIGHT_BUS_CORRIDORS.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => {
                    setOriginAirport(item.originAirport);
                    setDestinationAirport(item.destinationAirport);
                    setStartingBusCity(item.startCity);
                    setShowStartBusChip(Boolean(item.startCity));
                    setFinalBusCity(item.finalCity);
                    setShowFinalBusChip(Boolean(item.finalCity));
                    onRunSearch(
                      item.originAirport,
                      item.destinationAirport,
                      item.startCity,
                      item.finalCity
                    );
                  }}
                  className="px-2.5 sm:px-3 py-1 rounded-full bg-[#FFF7ED] hover:bg-[#F97316] text-[#C2410C] hover:text-white border border-[#FED7AA] text-[11px] sm:text-xs font-semibold transition shrink-0 cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </form>
        </div>
      </section>

      {/* Flight + Bus Results */}
      <div className="max-w-7xl 2xl:max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 pb-24 sm:pb-16 space-y-3.5 sm:space-y-6">
        {flightError && (
          <div className="p-3.5 sm:p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs sm:text-sm flex items-center gap-2.5">
            <WarningCircle weight="fill" className="w-5 h-5 text-red-600 shrink-0" />
            <span>{flightError}</span>
          </div>
        )}

        {flightResults && (
          <>
            {/* Jet-Black & Orange Round-Trip Rescue Bundle Banner */}
            {returnFlightResults && leadOutboundRoute && activeReturnRoute && (
              <div className="rounded-2xl sm:rounded-3xl bg-gradient-to-r from-[#09090B] via-[#111827] to-[#EA580C] text-white p-4 sm:p-6 shadow-xl space-y-3 sm:space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-[11px] font-bold uppercase tracking-wider bg-[#F97316]/25 border border-[#F97316]/50 text-[#FDBA74]">
                      <Repeat weight="bold" className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#F97316]" />
                      <span>Round-Trip Rescue Bundle</span>
                    </div>
                    <h3
                      className="text-base sm:text-xl font-bold"
                      style={{ fontFamily: '"Red Hat Display", sans-serif' }}
                    >
                      {flightResults.startingBusCity || flightResults.originAirport?.city} ⇄{' '}
                      {flightResults.finalDestinationCity ||
                        flightResults.destinationAirport?.city}
                    </h3>
                    <p className="text-[11px] sm:text-xs text-zinc-300">
                      Out: <strong className="text-white">{flightResults.travelDate}</strong> ·
                      Ret: <strong className="text-white">{returnFlightResults.travelDate}</strong>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full sm:w-auto justify-between sm:justify-end">
                    <div className="text-left sm:text-right mr-1">
                      <div className="text-[10px] uppercase tracking-wider text-zinc-300 font-semibold">
                        Round-Trip Total
                      </div>
                      <div
                        className="text-lg sm:text-2xl font-bold text-[#FDBA74] tabular-nums"
                        style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                      >
                        {combinedRoundTripFare > 0
                          ? `₹${combinedRoundTripFare.toLocaleString('en-IN')}`
                          : 'Check Live'}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 sm:gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const payload = buildRoundTripSharePayload();
                          if (payload) openWhatsAppShare(payload);
                        }}
                        className="px-3 sm:px-3.5 py-2 sm:py-2.5 rounded-xl bg-[#059669] hover:bg-emerald-500 text-white text-[11px] sm:text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <WhatsappLogo weight="fill" className="w-4 h-4" />
                        <span>Share</span>
                      </button>

                      <button
                        type="button"
                        onClick={async () => {
                          const payload = buildRoundTripSharePayload();
                          if (payload) {
                            await copyWhatsAppItinerary(payload);
                            setRoundTripNotice('Copied full Round-Trip WhatsApp itinerary!');
                            setTimeout(() => setRoundTripNotice(''), 3500);
                          }
                        }}
                        className="px-2.5 sm:px-3 py-2 sm:py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-[11px] sm:text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <CopySimple weight="bold" className="w-4 h-4" />
                        <span>Copy</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const payload = buildRoundTripSharePayload();
                          if (payload) exportBoardingPlanPdf(payload);
                        }}
                        className="px-3 sm:px-3.5 py-2 sm:py-2.5 rounded-xl bg-white text-[#111827] hover:bg-zinc-100 text-[11px] sm:text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                      >
                        <FilePdf weight="bold" className="w-4 h-4 text-[#F97316]" />
                        <span>PDF</span>
                      </button>
                    </div>
                  </div>
                </div>

                {roundTripNotice && (
                  <div className="px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl bg-[#059669]/25 border border-emerald-300/40 text-xs font-bold text-emerald-100">
                    {roundTripNotice}
                  </div>
                )}

                {returnPool.length > 0 && (
                  <div className="pt-2.5 sm:pt-3 border-t border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
                    <div className="text-[11px] sm:text-xs text-zinc-200 leading-relaxed">
                      <span className="font-bold text-white">Return:</span>{' '}
                      {activeReturnRoute.legs
                        .filter((l) => l.mode !== 'TRANSFER')
                        .map((l) => `${l.operatorOrTrainName} (${l.departureTime}→${l.arrivalTime})`)
                        .join(' + ')}{' '}
                      ·{' '}
                      <strong className="text-[#FDBA74]">
                        ₹{Number(activeReturnRoute.totalFareInr || 0).toLocaleString('en-IN')}
                      </strong>
                    </div>

                    {returnPool.length > 1 && (
                      <select
                        value={activeReturnRoute.id}
                        onChange={(e) => setSelectedReturnRouteId(e.target.value)}
                        className="px-3 py-1.5 rounded-xl bg-[#111827] text-white border border-white/25 text-xs font-bold focus:outline-none"
                      >
                        {returnPool.map((ret) => {
                          const flt = ret.legs.find((l) => l.mode === 'FLIGHT');
                          return (
                            <option key={ret.id} value={ret.id}>
                              Return: {flt?.operatorOrTrainName} {flt?.departureTime} (₹
                              {Number(ret.totalFareInr || 0).toLocaleString('en-IN')})
                            </option>
                          );
                        })}
                      </select>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Gateway Feeder Suggestions */}
            {!flightResults.startingBusCity &&
              !flightResults.finalDestinationCity &&
              (flightResults.originAirport?.gatewayDestinations?.length || 0) > 0 && (
                <div className="rounded-2xl bg-white border border-zinc-200 p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
                  <div className="flex items-start sm:items-center gap-2 text-[11px] sm:text-xs text-zinc-600">
                    <Bus weight="fill" className="w-4 h-4 sm:w-5 sm:h-5 text-[#F97316] shrink-0 mt-0.5 sm:mt-0" />
                    <span>
                      Starting outside{' '}
                      <strong className="text-[#111827]">
                        {flightResults.originAirport.city} ({flightResults.originAirport.code})
                      </strong>
                      ? Add a timed feeder AbhiBus:
                    </span>
                  </div>

                  <div className="flex items-center sm:flex-wrap gap-1.5 overflow-x-auto pb-0.5 sm:pb-0">
                    {flightResults.originAirport.gatewayDestinations.map((gw) => (
                      <button
                        key={gw.city}
                        type="button"
                        onClick={() => {
                          setStartingBusCity(gw.city);
                          setShowStartBusChip(true);
                          onRunSearch(originAirport, destinationAirport, gw.city, '');
                        }}
                        className="px-2.5 sm:px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-bold bg-[#FFF7ED] hover:bg-[#F97316] text-[#C2410C] hover:text-white border border-[#FED7AA] transition shrink-0 cursor-pointer"
                      >
                        From {gw.city} ({gw.distanceKm} km)
                      </button>
                    ))}
                  </div>
                </div>
              )}

            {!flightResults.startingBusCity &&
              !flightResults.finalDestinationCity &&
              (flightResults.destinationAirport?.gatewayDestinations?.length || 0) > 0 && (
                <div className="rounded-2xl bg-white border border-zinc-200 p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
                  <div className="flex items-start sm:items-center gap-2 text-[11px] sm:text-xs text-zinc-600">
                    <Bus weight="fill" className="w-4 h-4 sm:w-5 sm:h-5 text-[#111827] shrink-0 mt-0.5 sm:mt-0" />
                    <span>
                      Landing at{' '}
                      <strong className="text-[#111827]">
                        {flightResults.destinationAirport.code}
                      </strong>
                      ? Continue by live AbhiBus to:
                    </span>
                  </div>

                  <div className="flex items-center sm:flex-wrap gap-1.5 overflow-x-auto pb-0.5 sm:pb-0">
                    {flightResults.destinationAirport.gatewayDestinations.map((gw) => (
                      <button
                        key={gw.city}
                        type="button"
                        onClick={() => {
                          setFinalBusCity(gw.city);
                          setShowFinalBusChip(true);
                          onRunSearch(originAirport, destinationAirport, '', gw.city);
                        }}
                        className="px-2.5 sm:px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-bold bg-zinc-100 hover:bg-[#111827] text-[#111827] hover:text-white transition shrink-0 cursor-pointer"
                      >
                        To {gw.city} ({gw.distanceKm} km)
                      </button>
                    ))}
                  </div>
                </div>
              )}

            {/* ================= MOBILE LIVE FEED STRIP (< 640px) ================= */}
            <div className="sm:hidden bg-white rounded-2xl border border-zinc-200 p-3 space-y-2 text-xs shadow-2xs">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-1.5 min-w-0">
                  <AirplaneTilt weight="fill" className="w-4 h-4 text-[#F97316] shrink-0 mt-0.5" />
                  <div className="font-bold text-[#111827] leading-snug">
                    {flightResults.startingBusCity && (
                      <span className="text-[#EA580C]">
                        {flightResults.startingBusCity} (Bus) →{' '}
                      </span>
                    )}
                    <span>
                      {flightResults.originAirport?.code} → {flightResults.destinationAirport?.code}
                    </span>
                    {flightResults.finalDestinationCity && (
                      <span className="text-[#EA580C]">
                        {' '}
                        → {flightResults.finalDestinationCity} (Bus)
                      </span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={flightLoading}
                  onClick={() =>
                    onRunSearch(
                      originAirport,
                      destinationAirport,
                      startingBusCity,
                      finalBusCity,
                      true
                    )
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#111827] active:bg-black text-white text-[11px] font-bold shrink-0 cursor-pointer disabled:opacity-60"
                >
                  <ArrowsClockwise
                    weight="bold"
                    className={`w-3.5 h-3.5 text-[#F97316] ${flightLoading ? 'animate-spin' : ''}`}
                  />
                  <span>Sync</span>
                </button>
              </div>

              <div className="pt-1.5 border-t border-zinc-100 flex items-center gap-1.5">
                <span
                  className="px-2 py-0.5 rounded-full bg-zinc-100 text-[10px] font-bold text-zinc-600 truncate"
                  style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                >
                  {flightResults.flightSource === 'SERPAPI_GOOGLE_FLIGHTS'
                    ? 'Google Flights Live'
                    : 'Corridor Schedule + Live AbhiBus'}
                </span>
              </div>
            </div>

            {/* ================= DESKTOP LIVE FEED STRIP (>= 640px) ================= */}
            <div className="hidden sm:flex bg-white rounded-2xl border border-zinc-200 p-4 flex-wrap items-center justify-between gap-3 text-xs shadow-2xs">
              <div className="flex flex-wrap items-center gap-2 text-zinc-600">
                <AirplaneTilt weight="fill" className="w-4 h-4 text-[#F97316] shrink-0" />
                <span>
                  {flightResults.startingBusCity && (
                    <>
                      <strong className="text-[#EA580C]">
                        {flightResults.startingBusCity} (by Bus)
                      </strong>{' '}
                      →{' '}
                    </>
                  )}
                  <strong className="text-[#111827]">
                    {flightResults.originAirport?.city} ({flightResults.originAirport?.code})
                  </strong>{' '}
                  →{' '}
                  <strong className="text-[#111827]">
                    {flightResults.destinationAirport?.city} (
                    {flightResults.destinationAirport?.code})
                  </strong>
                  {flightResults.finalDestinationCity && (
                    <>
                      {' '}
                      →{' '}
                      <strong className="text-[#EA580C]">
                        {flightResults.finalDestinationCity} (by Bus)
                      </strong>
                    </>
                  )}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="px-2.5 py-1 rounded-full bg-zinc-100 font-bold text-zinc-600"
                  style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                >
                  Feed:{' '}
                  {flightResults.flightSource === 'SERPAPI_GOOGLE_FLIGHTS'
                    ? 'Google Flights Live'
                    : 'Corridor Schedule + Live AbhiBus'}
                </span>

                <button
                  type="button"
                  disabled={flightLoading}
                  onClick={() =>
                    onRunSearch(
                      originAirport,
                      destinationAirport,
                      startingBusCity,
                      finalBusCity,
                      true
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#111827] hover:bg-black text-white font-bold transition cursor-pointer disabled:opacity-60"
                >
                  <ArrowsClockwise
                    weight="bold"
                    className={`w-3.5 h-3.5 text-[#F97316] ${flightLoading ? 'animate-spin' : ''}`}
                  />
                  <span>Refresh Live</span>
                </button>
              </div>
            </div>

            {/* Mode Tabs */}
            <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-0.5 sm:pb-1">
              <button
                type="button"
                onClick={() => setFlightActiveTab('FLIGHT_BUS_RESCUE')}
                className={`px-3 sm:px-4 py-2 sm:py-2.5 rounded-full text-xs sm:text-sm font-bold flex items-center gap-1.5 sm:gap-2 whitespace-nowrap transition cursor-pointer shrink-0 ${
                  flightActiveTab === 'FLIGHT_BUS_RESCUE'
                    ? 'bg-[#F97316] text-white shadow-sm'
                    : 'bg-white text-[#111827] border border-zinc-200 hover:border-[#F97316]'
                }`}
              >
                <Sparkle weight="fill" className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span>
                  {flightResults.startingBusCity
                    ? 'Feeder Bus + Flight'
                    : 'Flight + Onward Bus'}
                </span>
                <span
                  className={`px-1.5 sm:px-2 py-0.5 text-[11px] sm:text-xs rounded-full ${
                    flightActiveTab === 'FLIGHT_BUS_RESCUE'
                      ? 'bg-black/20 text-white'
                      : 'bg-zinc-100 text-[#111827]'
                  }`}
                  style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                >
                  {flightStitchedList.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setFlightActiveTab('DIRECT_FLIGHT')}
                className={`px-3 sm:px-4 py-2 sm:py-2.5 rounded-full text-xs sm:text-sm font-bold flex items-center gap-1.5 sm:gap-2 whitespace-nowrap transition cursor-pointer shrink-0 ${
                  flightActiveTab === 'DIRECT_FLIGHT'
                    ? 'bg-[#111827] text-white shadow-sm'
                    : 'bg-white text-[#111827] border border-zinc-200 hover:border-[#111827]'
                }`}
              >
                <AirplaneTilt
                  weight="duotone"
                  className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${
                    flightActiveTab === 'DIRECT_FLIGHT' ? 'text-[#F97316]' : 'text-zinc-600'
                  }`}
                />
                <span>
                  Flights Only ({flightResults.originAirport?.code} →{' '}
                  {flightResults.destinationAirport?.code})
                </span>
                <span
                  className={`px-1.5 sm:px-2 py-0.5 text-[11px] sm:text-xs rounded-full ${
                    flightActiveTab === 'DIRECT_FLIGHT'
                      ? 'bg-white/15 text-white'
                      : 'bg-zinc-100 text-[#111827]'
                  }`}
                  style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                >
                  {flightDirectList.length}
                </span>
              </button>
            </div>

            {/* 3-Column Sort Bar (Side-by-side on both Mobile and Desktop) */}
            {activeFlightPool.length > 0 && (
              <div className="bg-zinc-100 p-1 sm:p-1.5 rounded-2xl border border-zinc-200 grid grid-cols-3 gap-1 sm:gap-1.5 shadow-2xs">
                {[
                  {
                    id: 'CHEAPEST',
                    label: 'Cheapest',
                    mobileLabel: 'Cheapest',
                    preview: buildSortPreview(cheapestSortedFlights[0])
                  },
                  {
                    id: 'NON_STOP_FIRST',
                    label: 'Non Stop First',
                    mobileLabel: 'Non-Stop',
                    preview: buildSortPreview(nonStopSortedFlights[0])
                  },
                  {
                    id: 'YOU_MAY_PREFER',
                    label: 'You May Prefer',
                    mobileLabel: 'Preferred',
                    preview: buildSortPreview(preferredSortedFlights[0])
                  }
                ].map((tab) => {
                  const isActive = flightSortMode === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setFlightSortMode(tab.id)}
                      className={`py-2 sm:py-2.5 px-1.5 sm:px-4 rounded-xl text-center transition cursor-pointer ${
                        isActive
                          ? 'bg-white text-[#111827] shadow-sm ring-1 ring-zinc-300'
                          : 'text-zinc-600 hover:text-[#111827] hover:bg-white/60'
                      }`}
                    >
                      <div className="text-[11px] sm:text-sm font-bold truncate">
                        <span className="sm:hidden">{tab.mobileLabel}</span>
                        <span className="hidden sm:inline">{tab.label}</span>
                      </div>
                      <div
                        className={`text-[10px] sm:text-xs mt-0.5 tabular-nums truncate ${
                          isActive ? 'font-bold text-[#F97316]' : 'font-medium text-zinc-500'
                        }`}
                        style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                      >
                        {tab.preview}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Flight + Bus Cards */}
            {visibleFlightRoutes.length > 0 ? (
              <div className="space-y-3 sm:space-y-4">
                {visibleFlightRoutes.map((route, idx) => (
                  <FlightBusCard
                    key={route.id}
                    route={route}
                    travelDate={flightResults.travelDate}
                    user={user}
                    onRequireAuth={onRequireAuth}
                    onTripSaved={onTripSaved}
                    isTopPick={idx === 0}
                    returnBundle={
                      activeReturnRoute && returnFlightResults
                        ? {
                            travelDate: returnFlightResults.travelDate,
                            originLabel: `${
                              activeReturnRoute.startingBusCity ||
                              activeReturnRoute.legs[0]?.fromCity ||
                              activeReturnRoute.legs[0]?.fromName
                            } (${activeReturnRoute.legs[0]?.fromCode})`,
                            destinationLabel: `${
                              activeReturnRoute.finalDestinationCity ||
                              activeReturnRoute.legs[activeReturnRoute.legs.length - 1]?.toCity ||
                              activeReturnRoute.legs[activeReturnRoute.legs.length - 1]?.toName
                            } (${activeReturnRoute.legs[activeReturnRoute.legs.length - 1]?.toCode})`,
                            totalDurationMinutes: activeReturnRoute.totalDurationMinutes,
                            legs: activeReturnRoute.legs,
                            combinedRoundTripFare:
                              (Number(route.totalFareInr) || 0) +
                              (Number(activeReturnRoute.totalFareInr) || 0)
                          }
                        : null
                    }
                  />
                ))}
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-zinc-200 p-6 sm:p-10 text-center space-y-2">
                <p className="text-sm sm:text-base font-bold text-[#111827]">
                  {flightActiveTab === 'FLIGHT_BUS_RESCUE' &&
                  !flightResults.startingBusCity &&
                  !flightResults.finalDestinationCity
                    ? 'Add a Starting Pickup City or Final Destination City above to stitch AbhiBus connections'
                    : 'No matching Bus + Flight connections found for this date'}
                </p>
                <p className="text-xs sm:text-sm text-zinc-500">
                  Click <strong>+ Add Starting Bus City</strong> (e.g.,{' '}
                  <strong>Tirunelveli → Madurai IXM</strong>) or{' '}
                  <strong>+ Add Final Bus Destination</strong>, or switch to the{' '}
                  <strong>Flights Only</strong> tab.
                </p>
              </div>
            )}

            {/* Return Journey Cards */}
            {returnFlightResults && returnPool.length > 0 && (
              <div className="pt-3 sm:pt-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3
                    className="text-sm sm:text-base font-bold text-[#111827] flex items-center gap-2"
                    style={{ fontFamily: '"Red Hat Display", sans-serif' }}
                  >
                    <Repeat weight="bold" className="w-4 h-4 text-[#F97316]" />
                    <span>Return Journey Options ({returnFlightResults.travelDate})</span>
                  </h3>
                  <span className="text-[11px] sm:text-xs font-semibold text-zinc-500">
                    Save or Share any return option below
                  </span>
                </div>

                <div className="space-y-3 sm:space-y-4">
                  {returnPool.slice(0, 4).map((retRoute, idx) => (
                    <FlightBusCard
                      key={`ret_${retRoute.id}`}
                      route={retRoute}
                      travelDate={returnFlightResults.travelDate}
                      user={user}
                      onRequireAuth={onRequireAuth}
                      onTripSaved={onTripSaved}
                      isTopPick={idx === 0}
                    />
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {!flightResults && !flightLoading && (
          <div className="bg-white rounded-2xl border border-zinc-200 p-6 sm:p-10 text-center space-y-2">
            <h2
              className="text-base sm:text-lg font-bold text-[#111827]"
              style={{ fontFamily: '"Red Hat Display", sans-serif' }}
            >
              Bidirectional &amp; Round-Trip Airport Travel
            </h2>
            <p className="text-xs sm:text-sm text-zinc-500 max-w-xl mx-auto">
              Start from <strong className="text-[#111827]">Tirunelveli</strong> with a timed
              AbhiBus feeder to <strong className="text-[#111827]">Madurai Airport (IXM)</strong>{' '}
              for your <strong className="text-[#F97316]">Chennai (MAA)</strong> flight—and toggle{' '}
              <strong>Round-Trip Rescue</strong> to pair your return trip in one bundle.
            </p>
          </div>
        )}
      </div>
    </main>
  );
}