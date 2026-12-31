import { useState, useEffect, useRef } from 'react';
import {
  AirplaneTilt,
  Bus,
  ArrowRight,
  Clock,
  ShieldCheck,
  Sparkle,
  Star,
  ArrowsClockwise,
  CheckCircle,
  WarningCircle,
  BookmarkSimple,
  Calendar,
  MapPin,
  ArrowSquareOut,
  CopySimple,
  ShareNetwork,
  WhatsappLogo,
  FilePdf,
  CaretDown
} from '@phosphor-icons/react';
import { refreshLiveRoutes, saveUserJourney } from '../services/api';
import {
  copyWhatsAppItinerary,
  openWhatsAppShare,
  exportBoardingPlanPdf
} from '../utils/itineraryShare';

const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatMinutes(mins) {
  const total = Number(mins) || 0;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

function parseTimeToMinutes(timeStr) {
  const match = String(timeStr || '').trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return 0;
  return Number(match[1]) * 60 + Number(match[2]);
}

function addDaysToIso(isoDate, daysToAdd) {
  const parts = String(isoDate || '').split('-').map(Number);
  if (parts.length !== 3 || !daysToAdd) return isoDate;
  const dt = new Date(Date.UTC(parts[0], (parts[1] || 1) - 1, (parts[2] || 1) + daysToAdd));
  return dt.toISOString().split('T')[0];
}

function diffDaysIso(startIso, endIso) {
  const a = String(startIso || '').split('-').map(Number);
  const b = String(endIso || '').split('-').map(Number);
  if (a.length !== 3 || b.length !== 3) return 0;
  const msA = Date.UTC(a[0], a[1] - 1, a[2]);
  const msB = Date.UTC(b[0], b[1] - 1, b[2]);
  return Math.round((msB - msA) / 86400000);
}

function formatShortCalendarDate(isoDate) {
  const parts = String(isoDate || '').split('-').map(Number);
  if (parts.length !== 3) return isoDate || '';
  const [y, m, d] = parts;
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  return `${SHORT_DAYS[dt.getUTCDay()]}, ${String(d).padStart(2, '0')} ${SHORT_MONTHS[(m || 1) - 1]}`;
}

function formatIsoToDdmmyyyy(isoDate) {
  const parts = String(isoDate || '').split('-');
  if (parts.length === 3 && parts[0].length === 4) {
    return `${parts[2]}-${parts[1]}-${parts[0]}`;
  }
  return isoDate;
}

function computeLegTimelineDates(legs, baseTravelDate) {
  let currentDateIso = baseTravelDate;
  let prevArrMins = null;

  return legs.map((leg, idx) => {
    const depMins = parseTimeToMinutes(leg.departureTime);
    const arrMins = parseTimeToMinutes(leg.arrivalTime);

    if (leg.travelDate && /^\d{4}-\d{2}-\d{2}$/.test(leg.travelDate)) {
      currentDateIso = leg.travelDate;
    } else if (idx > 0 && prevArrMins !== null && depMins < prevArrMins) {
      currentDateIso = addDaysToIso(currentDateIso, 1);
    }

    const departDateIso = currentDateIso;
    const durationMins = Number(leg.durationMinutes) || 0;
    const daySpan =
      durationMins >= 1440
        ? Math.floor((depMins + durationMins) / 1440)
        : arrMins < depMins
          ? 1
          : 0;

    const arriveDateIso = addDaysToIso(departDateIso, daySpan);
    prevArrMins = arrMins;
    currentDateIso = arriveDateIso;

    return {
      departDateIso,
      arriveDateIso,
      departDayOffset: diffDaysIso(baseTravelDate, departDateIso),
      arriveDayOffset: diffDaysIso(baseTravelDate, arriveDateIso)
    };
  });
}

function formatRelativeAge(isoTimestamp, nowMs) {
  if (!isoTimestamp) return 'Live';
  const parsed = Date.parse(isoTimestamp);
  if (Number.isNaN(parsed)) return 'Live';
  const diffSec = Math.max(0, Math.floor((nowMs - parsed) / 1000));
  if (diffSec < 5) return 'Updated just now';
  if (diffSec < 60) return `Updated ${diffSec}s ago`;
  const mins = Math.floor(diffSec / 60);
  return `Updated ${mins}m ago`;
}

function getGoogleFlightsRedirectUrl(leg, legDepartDateIso) {
  if (leg.bookingUrl && /^https?:\/\/(www\.)?google\.com\/travel\/flights/i.test(leg.bookingUrl)) {
    return leg.bookingUrl;
  }
  const from = String(leg.fromCode || '').trim().toUpperCase();
  const to = String(leg.toCode || '').trim().toUpperCase();
  const query = encodeURIComponent(`Flights from ${from} to ${to} on ${legDepartDateIso} one way`);
  return `https://www.google.com/travel/flights?q=${query}&curr=INR`;
}

function getAbhiBusRedirectUrl(leg, legDepartDateIso) {
  if (
    leg.bookingUrl &&
    /^https?:\/\/(www\.)?abhibus\.com\/(bus_search|bus-tickets)\//i.test(leg.bookingUrl)
  ) {
    if (legDepartDateIso) {
      const targetDmy = formatIsoToDdmmyyyy(legDepartDateIso);
      return leg.bookingUrl.replace(/\/\d{2}-\d{2}-\d{4}\/O/i, `/${targetDmy}/O`);
    }
    return leg.bookingUrl;
  }
  return 'https://www.abhibus.com/';
}

function getBusBadgeStyle(cls) {
  const status = String(cls.availabilityStatus || cls.status || '').toUpperCase();
  if (cls.isAvailable && !status.includes('SOLD')) {
    return 'bg-[#ECFDF5] text-[#059669] border-emerald-200';
  }
  return 'bg-red-50 text-red-700 border-red-200';
}

export default function FlightBusCard({
  route,
  travelDate,
  user,
  onRequireAuth,
  onTripSaved,
  isTopPick = false,
  returnBundle = null
}) {
  const [selectedCategories, setSelectedCategories] = useState({});
  const [liveClassOverrides, setLiveClassOverrides] = useState({});
  const [liveLegOverrides, setLiveLegOverrides] = useState({});
  const [loadingLegIdx, setLoadingLegIdx] = useState(null);
  const [lastUpdatedIso, setLastUpdatedIso] = useState(
    () => route.refreshedAt || new Date().toISOString()
  );
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [deltaFlash, setDeltaFlash] = useState('');
  const [copiedNotice, setCopiedNotice] = useState('');
  const [shareMenuOpen, setShareMenuOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState('');

  const prevSnapshotRef = useRef(null);
  const shareMenuRef = useRef(null);
  const isStitched = route.tier === 'FLIGHT_BUS_RESCUE';
  const isBusToFlight = route.stitchDirection === 'BUS_TO_FLIGHT';

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 5000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    function handleOutsideClick(e) {
      if (shareMenuRef.current && !shareMenuRef.current.contains(e.target)) {
        setShareMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  useEffect(() => {
    if (route.refreshedAt) {
      setLastUpdatedIso(route.refreshedAt);
    }
    setLiveLegOverrides({});
    setLiveClassOverrides({});

    const currentSignature = route.legs
      .filter((l) => l.mode !== 'TRANSFER')
      .map((l) => `${l.identifier}:${l.fareInr}:${l.availabilityStatus}`)
      .join('|');

    if (prevSnapshotRef.current && prevSnapshotRef.current !== currentSignature) {
      setDeltaFlash('Live fares & seats updated');
      const t = setTimeout(() => setDeltaFlash(''), 4000);
      prevSnapshotRef.current = currentSignature;
      return () => clearTimeout(t);
    }

    prevSnapshotRef.current = currentSignature;
  }, [route]);

  const mergedLegs = route.legs.map((leg, idx) =>
    liveLegOverrides[idx] ? { ...leg, ...liveLegOverrides[idx] } : leg
  );

  const legDates = computeLegTimelineDates(mergedLegs, travelDate);
  const firstDepartDateInfo = legDates[0];
  const finalArriveDateInfo = legDates[legDates.length - 1];

  const dynamicTotalFare = mergedLegs.reduce((sum, leg, idx) => {
    if (leg.mode === 'TRANSFER') return sum;
    if (leg.mode === 'BUS') {
      const classes = liveClassOverrides[idx] || leg.classOptions || [];
      const chosenCode = selectedCategories[idx];
      const chosenObj = classes.find((c) => c.classCode === chosenCode);
      const legFare = chosenObj && chosenObj.fareInr > 0 ? chosenObj.fareInr : leg.fareInr;
      return sum + (Number(legFare) || 0);
    }
    return sum + (Number(leg.fareInr) || 0);
  }, 0);

  function buildSharePayload() {
    const firstLeg = mergedLegs[0];
    const lastLeg = mergedLegs[mergedLegs.length - 1];
    const originLabel = `${route.startingBusCity || firstLeg.fromCity || firstLeg.fromName} (${firstLeg.fromCode})`;
    const destinationLabel = `${route.finalDestinationCity || lastLeg.toCity || lastLeg.toName} (${lastLeg.toCode})`;

    const resolvedLegs = mergedLegs.map((leg, idx) => {
      if (leg.mode === 'BUS') {
        const classes = liveClassOverrides[idx] || leg.classOptions || [];
        const chosenCode = selectedCategories[idx];
        const chosenObj = classes.find((c) => c.classCode === chosenCode);
        const resolvedFare =
          chosenObj && chosenObj.fareInr > 0 ? chosenObj.fareInr : Number(leg.fareInr) || 0;
        return { ...leg, fareInr: resolvedFare };
      }
      return leg;
    });

    return {
      badge: isStitched
        ? isBusToFlight
          ? 'Feeder Bus + Flight Rescue Plan'
          : 'Flight + Onward Bus Rescue Plan'
        : 'Direct Flight Boarding Plan',
      originLabel,
      destinationLabel,
      travelDate,
      totalDurationMinutes: route.totalDurationMinutes,
      totalFareInr: dynamicTotalFare,
      legs: resolvedLegs,
      legDates,
      returnBundle
    };
  }

  async function handleCopyWhatsApp() {
    setShareMenuOpen(false);
    await copyWhatsAppItinerary(buildSharePayload());
    setCopiedNotice('Copied formatted WhatsApp boarding plan to clipboard!');
    setTimeout(() => setCopiedNotice(''), 4000);
  }

  function handleSendWhatsApp() {
    setShareMenuOpen(false);
    openWhatsAppShare(buildSharePayload());
  }

  function handleExportPdf() {
    setShareMenuOpen(false);
    exportBoardingPlanPdf(buildSharePayload());
  }

  async function refreshBusLegLive(legIdx, leg) {
    if (leg.mode !== 'BUS') return;
    const legTravelDate = legDates[legIdx]?.departDateIso || travelDate;
    setLoadingLegIdx(legIdx);
    try {
      const res = await refreshLiveRoutes({
        travelDate: legTravelDate,
        buses: [
          {
            identifier: leg.identifier,
            hasRealBusRef: Boolean(leg.hasRealBusRef),
            fareInr: Number(leg.fareInr) || 0,
            seatsAvailable: Number(leg.seatsAvailable) || 0,
            classOptions: leg.classOptions || []
          }
        ]
      });
      const updatedBus = res?.buses?.[0];
      if (updatedBus) {
        setLiveLegOverrides((prev) => ({
          ...prev,
          [legIdx]: {
            fareInr: updatedBus.fareInr,
            seatsAvailable: updatedBus.seatsAvailable,
            availabilityStatus: updatedBus.availabilityStatus,
            classOptions: updatedBus.classOptions || leg.classOptions
          }
        }));
        if (Array.isArray(updatedBus.classOptions) && updatedBus.classOptions.length > 0) {
          setLiveClassOverrides((prev) => ({
            ...prev,
            [legIdx]: updatedBus.classOptions
          }));
        }
        setLastUpdatedIso(updatedBus.refreshedAt || new Date().toISOString());
        setDeltaFlash(`${leg.operatorOrTrainName} seats refreshed`);
        setTimeout(() => setDeltaFlash(''), 3000);
      }
    } catch {
      // Keep existing bus seats if upstream refresh fails
    } finally {
      setLoadingLegIdx(null);
    }
  }

  function handleRedirectToBooking(leg, idx) {
    const legDateIso = legDates[idx]?.departDateIso || travelDate;
    const legDateLabel = formatShortCalendarDate(legDateIso);

    if (leg.mode === 'FLIGHT') {
      const summary = `${leg.operatorOrTrainName} (${leg.identifier}) | ${leg.fromCode} -> ${leg.toCode} | Date: ${legDateLabel} (${legDateIso}) | Departs: ${leg.departureTime} | Fare: ₹${leg.fareInr}`;
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(summary).catch(() => {});
      }
      setCopiedNotice(`Copied "${summary}" — opening Google Flights`);
      setTimeout(() => setCopiedNotice(''), 4000);
      window.open(getGoogleFlightsRedirectUrl(leg, legDateIso), '_blank', 'noopener,noreferrer');
      return;
    }

    if (leg.mode === 'BUS') {
      const summary = `${leg.operatorOrTrainName} | ${leg.fromName} -> ${leg.toName} | Date: ${legDateLabel} (${legDateIso}) | Departs: ${leg.departureTime} | Fare: ₹${leg.fareInr}`;
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(summary).catch(() => {});
      }
      setCopiedNotice(`Copied "${summary}" — opening AbhiBus for ${legDateLabel}`);
      setTimeout(() => setCopiedNotice(''), 4000);
      window.open(getAbhiBusRedirectUrl(leg, legDateIso), '_blank', 'noopener,noreferrer');
    }
  }

  async function handleSaveTrip() {
    if (!user) {
      if (onRequireAuth) onRequireAuth();
      return;
    }
    if (saving || saved) return;

    setSaving(true);
    setSaveError('');

    try {
      const firstLeg = mergedLegs[0];
      const lastLeg = mergedLegs[mergedLegs.length - 1];

      const formattedLegs = mergedLegs.map((leg, idx) => {
        if (leg.mode === 'BUS') {
          const classes = liveClassOverrides[idx] || leg.classOptions || [];
          const chosenCode = selectedCategories[idx];
          const chosenObj = classes.find((c) => c.classCode === chosenCode);
          const resolvedFare =
            chosenObj && chosenObj.fareInr > 0 ? chosenObj.fareInr : Number(leg.fareInr) || 0;
          const resolvedStatus = chosenObj
            ? `${chosenObj.className}: ${chosenObj.availabilityStatus}`
            : leg.availabilityStatus || 'AVAILABLE';

          return {
            mode: 'BUS',
            operatorOrTrainName: leg.operatorOrTrainName,
            identifier: String(leg.identifier),
            fromCode: leg.fromCode,
            fromName: leg.fromName,
            toCode: leg.toCode,
            toName: leg.toName,
            departureTime: leg.departureTime,
            arrivalTime: leg.arrivalTime,
            durationMinutes: Number(leg.durationMinutes) || 0,
            fareInr: resolvedFare,
            availabilityStatus: resolvedStatus
          };
        }

        return {
          mode: leg.mode,
          operatorOrTrainName: leg.operatorOrTrainName,
          identifier: String(leg.identifier),
          fromCode: leg.fromCode,
          fromName: leg.fromName,
          toCode: leg.toCode,
          toName: leg.toName,
          departureTime: leg.departureTime,
          arrivalTime: leg.arrivalTime,
          durationMinutes: Number(leg.durationMinutes) || 0,
          fareInr: Number(leg.fareInr) || 0,
          availabilityStatus: leg.availabilityStatus || 'AVAILABLE'
        };
      });

      const payload = {
        originCode: firstLeg.fromCode,
        originName: route.startingBusCity || firstLeg.fromCity || firstLeg.fromName,
        destinationCode: lastLeg.toCode,
        destinationName: route.finalDestinationCity || lastLeg.toCity || lastLeg.toName,
        travelDate,
        tier: route.tier,
        totalDurationMinutes: Number(route.totalDurationMinutes) || 0,
        totalFareInr: dynamicTotalFare,
        ...(isStitched && route.airportCode
          ? {
              transferHub: {
                stationCode: route.airportCode,
                stationName: route.airportName || route.airportCode,
                busStandName: route.busStandName || 'City Bus Terminus',
                layoverMinutes: Number(route.layoverMinutes) || 0
              }
            }
          : {}),
        legs: formattedLegs
      };

      const savedDoc = await saveUserJourney(payload);
      setSaved(true);
      if (onTripSaved) onTripSaved(savedDoc);
    } catch (err) {
      setSaveError(err.message || 'Could not save Flight + Bus trip');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className={`bg-white rounded-2xl sm:rounded-3xl border transition-all duration-300 shadow-xs hover:shadow-lg overflow-visible animate-slide-in ${
        isStitched
          ? 'border-[#FDBA74] ring-1 ring-[#F97316]/15'
          : 'border-zinc-200 hover:border-zinc-300'
      }`}
    >
      {/* Card Header */}
      <div
        className={`px-4 sm:px-5 py-3.5 border-b border-zinc-200/90 rounded-t-2xl sm:rounded-t-3xl flex flex-wrap items-center justify-between gap-3 ${
          isStitched
            ? 'bg-gradient-to-r from-[#FFF7ED] via-white to-zinc-50'
            : 'bg-zinc-50/70'
        }`}
      >
        <div className="flex flex-wrap items-center gap-2">
          {isStitched ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#F97316] text-white shadow-2xs">
              <Sparkle weight="fill" className="w-3.5 h-3.5" />
              {isBusToFlight ? 'Feeder Bus + Flight Rescue' : 'Flight + Onward Bus Rescue'}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#111827] text-white">
              <AirplaneTilt weight="duotone" className="w-3.5 h-3.5 text-[#F97316]" />
              Direct / Connecting Flight
            </span>
          )}

          {isTopPick && isStitched && (
            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-[#111827] text-[#FDBA74]">
              {isBusToFlight ? 'Best Feeder-to-Takeoff Match' : 'Fastest Airport-to-Door Match'}
            </span>
          )}

          {Number(route.roadDistanceKm) > 0 && (
            <span
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-white text-[#111827] border border-zinc-200 tabular-nums"
              style={{ fontFamily: '"Spline Sans Mono", monospace' }}
            >
              <MapPin weight="duotone" className="w-3.5 h-3.5 text-[#F97316]" />
              {route.roadDistanceKm} km {isBusToFlight ? 'feeder road' : 'onward road'}
            </span>
          )}

          {isStitched && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-white text-[#111827] border border-zinc-200">
              <ShieldCheck weight="duotone" className="w-3.5 h-3.5 text-[#059669]" />
              Gateway: {route.airportCode} · {route.netSlackMinutes}m extra cushion
            </span>
          )}

          {firstDepartDateInfo && firstDepartDateInfo.departDayOffset < 0 && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#FFF7ED] text-[#C2410C] border border-[#FED7AA]">
              <Calendar weight="duotone" className="w-3 h-3 text-[#F97316]" />
              Bus Starts {formatShortCalendarDate(firstDepartDateInfo.departDateIso)} (
              {firstDepartDateInfo.departDayOffset}d)
            </span>
          )}

          {finalArriveDateInfo && finalArriveDateInfo.arriveDayOffset > 0 && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-zinc-100 text-[#111827] border border-zinc-300">
              <Calendar weight="duotone" className="w-3 h-3 text-[#F97316]" />
              Arrives {formatShortCalendarDate(finalArriveDateInfo.arriveDateIso)} (+
              {finalArriveDateInfo.arriveDayOffset}d)
            </span>
          )}

          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#ECFDF5] text-[#059669] border border-emerald-200">
            <span className="w-2 h-2 rounded-full bg-[#059669] animate-pulse" />
            <span>{formatRelativeAge(lastUpdatedIso, nowMs)}</span>
          </span>

          {deltaFlash && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#FFF7ED] text-[#C2410C] border border-[#FED7AA]">
              {deltaFlash}
            </span>
          )}
        </div>

        {/* Duration, Fare & Action Pills */}
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 ml-auto sm:ml-0">
          <div className="text-left sm:text-right">
            <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 flex items-center sm:justify-end gap-1">
              <Clock weight="bold" className="w-3 h-3 text-[#F97316]" />
              <span>Total Time</span>
            </div>
            <div
              className="text-xs sm:text-sm font-bold text-[#111827] tabular-nums"
              style={{ fontFamily: '"Spline Sans Mono", monospace' }}
            >
              {formatMinutes(route.totalDurationMinutes)}
            </div>
          </div>

          <div className="h-7 w-px bg-zinc-200" />

          <div className="text-left sm:text-right">
            <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
              {route.isLiveFare ? 'Combined Fare' : 'Est. Combined Fare'}
            </div>
            <div
              className="text-base sm:text-lg font-bold text-[#F97316] tabular-nums"
              style={{ fontFamily: '"Spline Sans Mono", monospace' }}
            >
              {dynamicTotalFare > 0 ? `₹${dynamicTotalFare.toLocaleString('en-IN')}` : 'Check Live'}
            </div>
          </div>

          {/* One-Click Share Plan Dropdown (WhatsApp + PDF Boarding Card) */}
          <div ref={shareMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setShareMenuOpen((prev) => !prev)}
              className="px-3 py-2 rounded-full text-xs font-bold bg-white text-[#111827] border border-zinc-200 hover:border-[#F97316] hover:bg-[#FFF7ED] transition flex items-center gap-1.5 cursor-pointer"
            >
              <ShareNetwork weight="bold" className="w-3.5 h-3.5 text-[#F97316]" />
              <span>Share Plan</span>
              <CaretDown weight="bold" className="w-3 h-3 text-zinc-500" />
            </button>

            {shareMenuOpen && (
              <div className="absolute right-0 mt-1.5 w-56 rounded-2xl bg-white border border-zinc-200 shadow-2xl py-1.5 z-30 animate-slide-in">
                <button
                  type="button"
                  onClick={handleSendWhatsApp}
                  className="w-full px-3.5 py-2 text-left text-xs font-bold text-[#111827] hover:bg-[#ECFDF5] hover:text-[#059669] flex items-center gap-2.5 transition cursor-pointer"
                >
                  <WhatsappLogo weight="fill" className="w-4 h-4 text-[#059669] shrink-0" />
                  <span>Send via WhatsApp</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyWhatsApp}
                  className="w-full px-3.5 py-2 text-left text-xs font-bold text-[#111827] hover:bg-zinc-100 flex items-center gap-2.5 transition cursor-pointer"
                >
                  <CopySimple weight="duotone" className="w-4 h-4 text-zinc-700 shrink-0" />
                  <span>Copy WhatsApp Summary</span>
                </button>

                <div className="my-1 border-t border-zinc-100" />

                <button
                  type="button"
                  onClick={handleExportPdf}
                  className="w-full px-3.5 py-2 text-left text-xs font-bold text-[#111827] hover:bg-[#FFF7ED] hover:text-[#C2410C] flex items-center gap-2.5 transition cursor-pointer"
                >
                  <FilePdf weight="duotone" className="w-4 h-4 text-[#F97316] shrink-0" />
                  <span>Save PDF Boarding Card</span>
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleSaveTrip}
            disabled={saving || saved}
            className={`px-3.5 py-2 rounded-full text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
              saved
                ? 'bg-[#111827] text-white'
                : 'bg-white text-[#111827] border border-zinc-200 hover:border-[#111827] hover:bg-zinc-50'
            }`}
          >
            <BookmarkSimple
              weight={saved ? 'fill' : 'duotone'}
              className="w-3.5 h-3.5 text-[#F97316]"
            />
            <span>{saved ? 'Saved' : saving ? 'Saving...' : 'Save'}</span>
          </button>
        </div>
      </div>

      {copiedNotice && (
        <div className="px-4 sm:px-5 py-2 bg-[#FFF7ED] border-b border-[#FED7AA] text-xs font-bold text-[#C2410C] flex items-center gap-2">
          <CopySimple weight="duotone" className="w-4 h-4 text-[#F97316] shrink-0" />
          <span>{copiedNotice}</span>
        </div>
      )}

      {saveError && (
        <div className="px-4 sm:px-5 py-2 bg-red-50 border-b border-red-100 text-xs font-semibold text-red-700">
          {saveError}
        </div>
      )}

      {/* Legs Breakdown */}
      <div className="p-4 sm:p-5 space-y-4">
        {mergedLegs.map((leg, idx) => {
          const dateInfo = legDates[idx] || {
            departDateIso: travelDate,
            arriveDateIso: travelDate,
            departDayOffset: 0,
            arriveDayOffset: 0
          };

          if (leg.mode === 'TRANSFER') {
            return (
              <div
                key={`${leg.identifier}_${idx}`}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-[#FFF7ED]/70 border border-dashed border-[#FDBA74] text-xs text-[#111827]"
              >
                <div className="flex items-center gap-2 font-medium">
                  <ShieldCheck weight="fill" className="w-4 h-4 text-[#F97316] shrink-0" />
                  <span>
                    <strong>
                      {isBusToFlight
                        ? `Airport Transfer & Check-In (${formatShortCalendarDate(dateInfo.departDateIso)}):`
                        : `Airport Exit & Transfer (${formatShortCalendarDate(dateInfo.departDateIso)}):`}
                    </strong>{' '}
                    {leg.operatorOrTrainName}
                  </span>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-[#ECFDF5] border border-emerald-200 font-bold text-[#059669] shrink-0">
                  {formatMinutes(leg.durationMinutes)} buffer ({leg.availabilityStatus})
                </span>
              </div>
            );
          }

          const isFlight = leg.mode === 'FLIGHT';
          const classes = liveClassOverrides[idx] || leg.classOptions || [];
          const activeCategoryCode =
            selectedCategories[idx] ||
            (classes.find((c) => c.isAvailable)?.classCode || classes[0]?.classCode);

          return (
            <div
              key={`${leg.identifier}_${idx}`}
              className="rounded-2xl border border-zinc-200 bg-zinc-50/70 p-3.5 sm:p-4 space-y-3.5"
            >
              {/* Top Row: Airline / Bus Operator + Badges + Times with Exact Dates + Direct Booking */}
              <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-3.5">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-bold ${
                        isFlight
                          ? 'bg-[#111827] text-white'
                          : 'bg-[#F97316] text-white'
                      }`}
                      style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                    >
                      {isFlight ? (
                        <AirplaneTilt weight="fill" className="w-3.5 h-3.5 text-[#F97316]" />
                      ) : (
                        <Bus weight="fill" className="w-3.5 h-3.5" />
                      )}
                      {isFlight ? leg.identifier : 'BUS'}
                    </span>

                    <h4
                      className="text-sm sm:text-base font-bold text-[#111827]"
                      style={{ fontFamily: '"Red Hat Display", sans-serif' }}
                    >
                      {leg.operatorOrTrainName}
                    </h4>

                    {dateInfo.departDayOffset < 0 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-[#FFF7ED] text-[#C2410C] border border-[#FED7AA]">
                        <Calendar weight="bold" className="w-3 h-3 text-[#F97316]" />
                        Previous Night · {formatShortCalendarDate(dateInfo.departDateIso)}
                      </span>
                    )}

                    {dateInfo.departDayOffset > 0 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-[#FFF7ED] text-[#C2410C] border border-[#FED7AA]">
                        <Calendar weight="bold" className="w-3 h-3 text-[#F97316]" />
                        Next Day · {formatShortCalendarDate(dateInfo.departDateIso)}
                      </span>
                    )}

                    {isFlight && leg.layoverSummary && (
                      <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-zinc-100 text-[#111827] border border-zinc-200">
                        {leg.layoverSummary}
                      </span>
                    )}

                    {isFlight && leg.cabinClass && (
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-white border border-zinc-200 text-zinc-600">
                        {leg.cabinClass}
                      </span>
                    )}

                    {!isFlight && leg.coachType && (
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-white border border-zinc-200 text-zinc-600">
                        {leg.coachType}
                      </span>
                    )}

                    {!isFlight && leg.rating && (
                      <span className="inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-md bg-[#FFF7ED] text-[#C2410C] border border-[#FED7AA]">
                        <Star weight="fill" className="w-3 h-3 text-[#F97316]" />
                        {leg.rating}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-600">
                    <span className="font-bold text-[#111827]">
                      {leg.fromName} ({leg.fromCode})
                    </span>
                    <ArrowRight weight="bold" className="w-3.5 h-3.5 text-[#F97316]" />
                    <span className="font-bold text-[#111827]">
                      {leg.toName} ({leg.toCode})
                    </span>
                    {Number(leg.distanceKm) > 0 && (
                      <span
                        className="text-[11px] font-bold text-zinc-700 bg-white px-2 py-0.5 rounded-md border border-zinc-200 tabular-nums"
                        style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                      >
                        {leg.distanceKm} km
                      </span>
                    )}
                  </div>
                </div>

                {/* Departure (with Date) -> Duration -> Arrival (with Date) + Book CTA */}
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center justify-between sm:justify-start gap-3 bg-white px-3.5 py-2 rounded-xl border border-zinc-200 shadow-2xs w-full sm:w-auto">
                    <div>
                      <div
                        className="text-sm sm:text-base font-bold text-[#111827] tabular-nums"
                        style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                      >
                        {leg.departureTime}
                      </div>
                      <div className="text-[11px] font-semibold text-zinc-500">
                        {formatShortCalendarDate(dateInfo.departDateIso)}
                      </div>
                      <div className="text-[10px] font-semibold text-zinc-400">
                        {isFlight ? 'Takeoff' : 'Depart'}
                      </div>
                    </div>

                    <div className="text-center px-1.5 sm:px-2">
                      <div
                        className="text-[11px] font-bold text-[#F97316] tabular-nums"
                        style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                      >
                        {formatMinutes(leg.durationMinutes)}
                      </div>
                      <div className="w-12 sm:w-16 h-px bg-zinc-200 my-1 mx-auto" />
                      <div
                        className="text-[10px] font-bold text-zinc-500 tabular-nums"
                        style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                      >
                        {isFlight
                          ? leg.fareInr > 0
                            ? `₹${leg.fareInr.toLocaleString('en-IN')}`
                            : 'Live Fare'
                          : Number(leg.distanceKm) > 0
                            ? `${leg.distanceKm} km`
                            : 'AbhiBus'}
                      </div>
                    </div>

                    <div className="text-right">
                      <div
                        className="text-sm sm:text-base font-bold text-[#111827] tabular-nums"
                        style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                      >
                        {leg.arrivalTime}
                      </div>
                      <div
                        className={`text-[11px] font-semibold ${
                          dateInfo.arriveDateIso !== dateInfo.departDateIso
                            ? 'text-[#EA580C] font-bold'
                            : 'text-zinc-500'
                        }`}
                      >
                        {formatShortCalendarDate(dateInfo.arriveDateIso)}
                        {dateInfo.arriveDateIso !== dateInfo.departDateIso ? ' (+1d)' : ''}
                      </div>
                      <div className="text-[10px] font-semibold text-zinc-400">
                        {isFlight ? 'Touchdown' : 'Arrive'}
                      </div>
                    </div>
                  </div>

                  {/* Direct Booking Button */}
                  <button
                    type="button"
                    onClick={() => handleRedirectToBooking(leg, idx)}
                    className={`w-full sm:w-auto px-4 py-2.5 rounded-xl text-xs font-bold text-white shadow-xs flex items-center justify-center gap-1.5 active:scale-[0.98] transition cursor-pointer ${
                      isFlight
                        ? 'bg-[#111827] hover:bg-black'
                        : 'bg-[#F97316] hover:bg-[#EA580C]'
                    }`}
                  >
                    <span>
                      {isStitched
                        ? `${idx === 0 ? '1.' : '2.'} Book on ${
                            isFlight ? 'Google Flights' : 'AbhiBus'
                          }`
                        : 'Book on Google Flights'}
                    </span>
                    <ArrowSquareOut
                      weight="bold"
                      className={`w-4 h-4 ${isFlight ? 'text-[#F97316]' : 'text-white'}`}
                    />
                  </button>
                </div>
              </div>

              {/* Flight Status Strip */}
              {isFlight && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-200/80 text-xs">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md font-bold border ${
                        leg.isLiveFare
                          ? 'bg-[#ECFDF5] text-[#059669] border-emerald-200'
                          : 'bg-[#FFF7ED] text-[#C2410C] border-[#FED7AA]'
                      }`}
                    >
                      {leg.isLiveFare ? (
                        <CheckCircle weight="fill" className="w-3.5 h-3.5" />
                      ) : (
                        <WarningCircle weight="fill" className="w-3.5 h-3.5" />
                      )}
                      <span>{leg.availabilityStatus}</span>
                    </span>
                  </div>
                  <div
                    className="font-bold text-[#F97316] text-sm tabular-nums"
                    style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                  >
                    {leg.fareInr > 0
                      ? `${leg.isLiveFare ? 'Live Ticket Fare' : 'Indicative Fare'}: ₹${leg.fareInr.toLocaleString('en-IN')}`
                      : 'Check Live Fare on Google Flights'}
                  </div>
                </div>
              )}

              {/* Live Bus Seat Categories & Manual Refresh */}
              {!isFlight && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-200/80">
                    <span className="text-xs font-bold text-zinc-600">
                      {isBusToFlight
                        ? `Live Feeder Bus Coach Categories (${formatShortCalendarDate(dateInfo.departDateIso)}):`
                        : `Live Onward Bus Coach Categories (${formatShortCalendarDate(dateInfo.departDateIso)}):`}
                    </span>

                    <button
                      type="button"
                      disabled={loadingLegIdx === idx}
                      onClick={() => refreshBusLegLive(idx, leg)}
                      title="Fetch latest live bus seat availability & fare"
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-white text-[#111827] border border-zinc-200 hover:border-[#F97316] hover:text-[#EA580C] transition cursor-pointer disabled:opacity-60"
                    >
                      <ArrowsClockwise
                        weight="bold"
                        className={`w-3.5 h-3.5 text-[#F97316] ${
                          loadingLegIdx === idx ? 'animate-spin' : ''
                        }`}
                      />
                      <span>{loadingLegIdx === idx ? 'Refreshing...' : 'Refresh Seats'}</span>
                    </button>
                  </div>

                  {classes.length > 0 ? (
                    <div className="grid grid-cols-1 min-[420px]:grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                      {classes.map((cls) => {
                        const isSelected = activeCategoryCode === cls.classCode;
                        return (
                          <button
                            key={cls.classCode}
                            type="button"
                            onClick={() =>
                              setSelectedCategories((prev) => ({
                                ...prev,
                                [idx]: cls.classCode
                              }))
                            }
                            className={`text-left p-2.5 rounded-xl border transition cursor-pointer ${
                              isSelected
                                ? 'bg-[#FFF7ED] border-[#F97316] ring-1 ring-[#F97316]'
                                : 'bg-white border-zinc-200 hover:border-[#F97316]/60'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-xs font-bold text-[#111827]">
                                {cls.className}
                              </span>
                              <span
                                className="text-xs font-bold text-[#F97316] tabular-nums"
                                style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                              >
                                {cls.fareInr > 0 ? `₹${cls.fareInr}` : `₹${leg.fareInr}`}
                              </span>
                            </div>
                            <div
                              className={`mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold border ${getBusBadgeStyle(
                                cls
                              )}`}
                            >
                              {cls.isAvailable ? (
                                <CheckCircle weight="fill" className="w-3 h-3 shrink-0" />
                              ) : (
                                <WarningCircle weight="fill" className="w-3 h-3 shrink-0" />
                              )}
                              <span className="truncate">{cls.availabilityStatus}</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="flex items-center justify-between text-xs bg-white px-3.5 py-2.5 rounded-xl border border-zinc-200">
                      <span className="font-semibold text-[#111827]">{leg.availabilityStatus}</span>
                      <span
                        className="font-bold text-[#F97316] tabular-nums"
                        style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                      >
                        ₹{leg.fareInr}
                      </span>
                    </div>
                  )}
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}