import { useState, useEffect, useRef } from 'react';
import {
  Train,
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
  ArrowSquareOut,
  CopySimple,
  ShareNetwork,
  WhatsappLogo,
  FilePdf,
  CaretDown,
  Path,
  MapTrifold
} from '@phosphor-icons/react';
import {
  fetchTrainClassesByQuota,
  refreshLiveRoutes,
  saveUserJourney
} from '../services/api';
import {
  copyWhatsAppItinerary,
  openWhatsAppShare,
  exportBoardingPlanPdf
} from '../utils/itineraryShare';
import TrainRouteDrawer from './TrainRouteDrawer';

const QUOTAS = [
  { code: 'GN', label: 'General (GN)', shortLabel: 'GN' },
  { code: 'TQ', label: 'Tatkal (TQ)', shortLabel: 'TQ' },
  { code: 'LD', label: 'Ladies (LD)', shortLabel: 'LD' },
  { code: 'SS', label: 'Senior Citizen (SS)', shortLabel: 'SS' }
];

const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const ORDERED_WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function formatRunsOnDays(runsOnDays) {
  if (!runsOnDays) return '';
  if (typeof runsOnDays === 'string') return runsOnDays;
  if (Array.isArray(runsOnDays)) return runsOnDays.join(', ');
  if (typeof runsOnDays === 'object') {
    const activeDays = ORDERED_WEEKDAYS.filter((day) => {
      const val = runsOnDays[day];
      if (typeof val === 'boolean') return val;
      if (typeof val === 'number') return val > 0;
      if (typeof val === 'string') {
        const upper = val.trim().toUpperCase();
        return upper === 'Y' || upper === 'YES' || upper === 'TRUE' || upper === '1';
      }
      return false;
    });
    if (activeDays.length === 7) return 'Daily';
    if (activeDays.length > 0) return activeDays.join(', ');
  }
  return '';
}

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

function formatIsoToRedBusOnward(isoDate) {
  const parts = String(isoDate || '').split('-');
  if (parts.length === 3 && parts[0].length === 4) {
    const monthName = SHORT_MONTHS[Number(parts[1]) - 1];
    if (monthName) {
      return `${parts[2]}-${monthName}-${parts[0]}`;
    }
  }
  return '';
}

function computeLegTimelineDates(legs, baseTravelDate) {
  let currentDateIso = baseTravelDate;
  let prevArrMins = null;

  return legs.map((leg, idx) => {
    const depMins = parseTimeToMinutes(leg.departureTime);
    const arrMins = parseTimeToMinutes(leg.arrivalTime);

    if (idx > 0 && prevArrMins !== null && depMins < prevArrMins) {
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
      arriveDateIso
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

function getAvailabilityBadgeStyle(cls) {
  const status = String(cls.availabilityStatus || cls.status || '').toUpperCase();
  if (cls.isAvailable || status.includes('AVAILABLE') || status.includes('CURR_AVBL')) {
    return 'bg-[#ECFDF5] text-[#059669] border-emerald-200';
  }
  if (status.includes('RAC')) {
    return 'bg-[#FFF7ED] text-[#C2410C] border-[#FED7AA]';
  }
  if (status.includes('WL') || status.includes('REGRET') || status.includes('NOT')) {
    return 'bg-red-50 text-red-700 border-red-200';
  }
  return 'bg-zinc-100 text-[#111827] border-zinc-200';
}

function toCitySlug(cityName) {
  return String(cityName || '')
    .toLowerCase()
    .replace(/\b(jn|junction|central|egmore|bus stand|bus terminus|bypass|airport)\b/g, '')
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function getConfirmTktRedirectUrl(leg, legDepartDateIso) {
  const fromCode = String(leg.fromCode || '').trim().toUpperCase();
  const toCode = String(leg.toCode || '').trim().toUpperCase();
  const targetDmy = formatIsoToDdmmyyyy(legDepartDateIso);

  if (fromCode && toCode && targetDmy) {
    return `https://www.confirmtkt.com/rbooking/trains/from/${encodeURIComponent(fromCode)}/to/${encodeURIComponent(toCode)}/${targetDmy}`;
  }
  return 'https://www.confirmtkt.com/';
}

function getBusRedirectTarget(leg, legDepartDateIso) {
  if (
    leg.bookingUrl &&
    /^https?:\/\/(www\.)?abhibus\.com\/bus_search\/.+\/\d{2}-\d{2}-\d{4}\/O/i.test(leg.bookingUrl)
  ) {
    const url = legDepartDateIso
      ? leg.bookingUrl.replace(/\/\d{2}-\d{2}-\d{4}\/O/i, `/${formatIsoToDdmmyyyy(legDepartDateIso)}/O`)
      : leg.bookingUrl;
    return { url, provider: 'AbhiBus' };
  }

  const fromSlug = toCitySlug(leg.fromName);
  const toSlug = toCitySlug(leg.toName);
  if (fromSlug && toSlug) {
    const params = new URLSearchParams();
    const onwardParam = formatIsoToRedBusOnward(legDepartDateIso);
    if (onwardParam) {
      params.set('onward', onwardParam);
    }
    if (legDepartDateIso && /^\d{4}-\d{2}-\d{2}$/.test(legDepartDateIso)) {
      params.set('doj', legDepartDateIso);
    }
    params.set('ref', 'search');

    return {
      url: `https://www.redbus.in/bus-tickets/${fromSlug}-to-${toSlug}?${params.toString()}`,
      provider: 'redBus'
    };
  }

  return { url: 'https://www.redbus.in/', provider: 'redBus' };
}

export default function RouteCard({
  route,
  origin,
  destination,
  travelDate,
  user,
  onRequireAuth,
  onTripSaved,
  isTopPick = false
}) {
  const [selectedQuotas, setSelectedQuotas] = useState({});
  const [selectedClasses, setSelectedClasses] = useState({});
  const [liveClassOverrides, setLiveClassOverrides] = useState({});
  const [liveLegOverrides, setLiveLegOverrides] = useState({});
  const [loadingLegIdx, setLoadingLegIdx] = useState(null);
  const [routeMapLeg, setRouteMapLeg] = useState(null);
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
  const isStitched = route.tier === 'STITCHED_RESCUE';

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
      setDeltaFlash('Live seats & fares updated');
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

  const dynamicTotalFare = mergedLegs.reduce((sum, leg, idx) => {
    if (leg.mode === 'TRANSFER') return sum;
    const classes = liveClassOverrides[idx] || leg.classOptions || [];
    const chosenCode = selectedClasses[idx];
    const chosenObj = classes.find((c) => c.classCode === chosenCode);
    const legFare = chosenObj && chosenObj.fareInr > 0 ? chosenObj.fareInr : leg.fareInr;
    return sum + (Number(legFare) || 0);
  }, 0);

  function buildSharePayload() {
    const firstLeg = mergedLegs[0];
    const lastLeg = mergedLegs[mergedLegs.length - 1];
    const originLabel = `${origin?.name || firstLeg.fromName} (${origin?.code || firstLeg.fromCode})`;
    const destinationLabel = `${destination?.name || lastLeg.toName} (${
      destination?.code || lastLeg.toCode
    })`;

    const resolvedLegs = mergedLegs.map((leg, idx) => {
      if (leg.mode === 'TRANSFER') return leg;
      const classes = liveClassOverrides[idx] || leg.classOptions || [];
      const chosenCode = selectedClasses[idx];
      const chosenObj = classes.find((c) => c.classCode === chosenCode);
      const resolvedFare =
        chosenObj && chosenObj.fareInr > 0 ? chosenObj.fareInr : Number(leg.fareInr) || 0;
      const resolvedName =
        chosenObj && leg.mode === 'TRAIN'
          ? `${leg.operatorOrTrainName} (${chosenObj.classCode})`
          : leg.operatorOrTrainName;

      return {
        ...leg,
        operatorOrTrainName: resolvedName,
        fareInr: resolvedFare
      };
    });

    return {
      badge: isStitched
        ? 'RailRoad Multi-Modal Rescue Plan'
        : route.tier === 'DIRECT_RAIL'
          ? 'Direct Indian Railways Plan'
          : 'Direct Intercity Bus Plan',
      originLabel,
      destinationLabel,
      travelDate,
      totalDurationMinutes: route.totalDurationMinutes,
      totalFareInr: dynamicTotalFare,
      legs: resolvedLegs,
      legDates
    };
  }

  async function handleCopyWhatsApp() {
    setShareMenuOpen(false);
    await copyWhatsAppItinerary(buildSharePayload());
    setCopiedNotice('Copied formatted WhatsApp itinerary to clipboard!');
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

  async function handleQuotaOrRefreshTrain(legIdx, leg, nextQuota, forceRefresh = false) {
    const legDateIso = legDates[legIdx]?.departDateIso || travelDate;
    setSelectedQuotas((prev) => ({ ...prev, [legIdx]: nextQuota }));
    setLoadingLegIdx(legIdx);
    try {
      const freshClasses = await fetchTrainClassesByQuota({
        trainNo: leg.identifier,
        from: leg.fromCode,
        to: leg.toCode,
        date: legDateIso,
        quota: nextQuota,
        forceRefresh
      });
      if (Array.isArray(freshClasses) && freshClasses.length > 0) {
        setLiveClassOverrides((prev) => ({ ...prev, [legIdx]: freshClasses }));
        const preferred =
          freshClasses.find((c) => c.isAvailable) || freshClasses[0];
        if (preferred) {
          setSelectedClasses((prev) => ({ ...prev, [legIdx]: preferred.classCode }));
        }
        setLastUpdatedIso(new Date().toISOString());
        setDeltaFlash(`${leg.operatorOrTrainName} (${nextQuota}) refreshed`);
        setTimeout(() => setDeltaFlash(''), 3000);
      }
    } catch {
      // Keep existing classes if live quota fetch fails
    } finally {
      setLoadingLegIdx(null);
    }
  }

  async function handleRefreshBusLeg(legIdx, leg) {
    const legDateIso = legDates[legIdx]?.departDateIso || travelDate;
    setLoadingLegIdx(legIdx);
    try {
      const res = await refreshLiveRoutes({
        travelDate: legDateIso,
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
      // Keep existing bus details if refresh fails
    } finally {
      setLoadingLegIdx(null);
    }
  }

  function handleBookLeg(leg, idx, overrideProvider = null) {
    const legDateIso = legDates[idx]?.departDateIso || travelDate;
    const legDateLabel = formatShortCalendarDate(legDateIso);
    const classes = liveClassOverrides[idx] || leg.classOptions || [];
    const chosenCode = selectedClasses[idx];
    const chosenObj = classes.find((c) => c.classCode === chosenCode);

    if (leg.mode === 'TRAIN') {
      const classLabel = chosenObj ? `${chosenObj.classCode} (₹${chosenObj.fareInr})` : '';
      const summary = `${leg.operatorOrTrainName} (${leg.identifier}) | ${leg.fromCode} -> ${leg.toCode} | Date: ${legDateLabel} | ${classLabel}`;
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(summary).catch(() => {});
      }

      if (overrideProvider === 'IRCTC') {
        setCopiedNotice(`Copied "${summary}" — opening IRCTC NGet`);
        setTimeout(() => setCopiedNotice(''), 4000);
        window.open('https://www.irctc.co.in/nget/train-search', '_blank', 'noopener,noreferrer');
        return;
      }

      setCopiedNotice(`Copied "${summary}" — opening ConfirmTkt`);
      setTimeout(() => setCopiedNotice(''), 4000);
      window.open(getConfirmTktRedirectUrl(leg, legDateIso), '_blank', 'noopener,noreferrer');
      return;
    }

    if (leg.mode === 'BUS') {
      const { url, provider } = getBusRedirectTarget(leg, legDateIso);
      const summary = `${leg.operatorOrTrainName} | ${leg.fromName} -> ${leg.toName} | Date: ${legDateLabel} | Departs: ${leg.departureTime} | Fare: ₹${leg.fareInr}`;
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(summary).catch(() => {});
      }
      setCopiedNotice(`Copied "${summary}" — opening ${provider}`);
      setTimeout(() => setCopiedNotice(''), 4000);
      window.open(url, '_blank', 'noopener,noreferrer');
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
      const transferLeg = mergedLegs.find((l) => l.mode === 'TRANSFER');

      const formattedLegs = mergedLegs.map((leg, idx) => {
        if (leg.mode === 'TRANSFER') {
          return {
            mode: 'TRANSFER',
            operatorOrTrainName: leg.operatorOrTrainName,
            identifier: String(leg.identifier),
            fromCode: leg.fromCode,
            fromName: leg.fromName,
            toCode: leg.toCode,
            toName: leg.toName,
            departureTime: leg.departureTime,
            arrivalTime: leg.arrivalTime,
            durationMinutes: Number(leg.durationMinutes) || 0,
            fareInr: 0,
            availabilityStatus: leg.availabilityStatus || 'TRANSFER'
          };
        }

        const classes = liveClassOverrides[idx] || leg.classOptions || [];
        const chosenCode = selectedClasses[idx];
        const chosenObj = classes.find((c) => c.classCode === chosenCode);
        const resolvedFare =
          chosenObj && chosenObj.fareInr > 0 ? chosenObj.fareInr : Number(leg.fareInr) || 0;
        const resolvedStatus = chosenObj
          ? `${chosenObj.classCode || chosenObj.className}: ${chosenObj.availabilityStatus}`
          : leg.availabilityStatus || 'AVAILABLE';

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
          fareInr: resolvedFare,
          availabilityStatus: resolvedStatus
        };
      });

      const payload = {
        originCode: origin?.code || firstLeg.fromCode,
        originName: origin?.name || firstLeg.fromName,
        destinationCode: destination?.code || lastLeg.toCode,
        destinationName: destination?.name || lastLeg.toName,
        travelDate,
        tier: route.tier,
        totalDurationMinutes: Number(route.totalDurationMinutes) || 0,
        totalFareInr: dynamicTotalFare,
        ...(typeof route.topsisScore === 'number' ? { topsisScore: route.topsisScore } : {}),
        ...(transferLeg
          ? {
              transferHub: {
                stationCode: transferLeg.fromCode,
                stationName: transferLeg.fromName,
                busStandName: transferLeg.toName,
                layoverMinutes: Number(transferLeg.durationMinutes) || 0
              }
            }
          : {}),
        legs: formattedLegs
      };

      const savedDoc = await saveUserJourney(payload);
      setSaved(true);
      if (onTripSaved) onTripSaved(savedDoc);
    } catch (err) {
      setSaveError(err.message || 'Could not save journey');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div
        className={`bg-white rounded-2xl sm:rounded-3xl border transition-all duration-300 shadow-xs hover:shadow-lg overflow-visible animate-slide-in ${
          isStitched
            ? 'border-[#FDBA74] ring-1 ring-[#F97316]/15'
            : 'border-zinc-200 hover:border-zinc-300'
        }`}
      >
        {/* ================= MOBILE CARD HEADER (< 640px) ================= */}
        <div
          className={`sm:hidden px-3.5 py-3 border-b border-zinc-200/90 rounded-t-2xl space-y-2.5 ${
            isStitched
              ? 'bg-gradient-to-r from-[#FFF7ED] via-white to-zinc-50'
              : 'bg-zinc-50/80'
          }`}
        >
          {/* Mobile Row 1: Mode Badge + Total Fare & Duration */}
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1">
              {isStitched ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#F97316] text-white shadow-2xs">
                  <Sparkle weight="fill" className="w-3 h-3" />
                  Rail + Bus Rescue
                </span>
              ) : route.tier === 'DIRECT_RAIL' ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#111827] text-white">
                  <Train weight="duotone" className="w-3 h-3 text-[#F97316]" />
                  Direct Train
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#111827] text-white">
                  <Bus weight="duotone" className="w-3 h-3 text-[#F97316]" />
                  Direct Bus
                </span>
              )}

              {isTopPick && isStitched && (
                <div className="inline-block ml-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#111827] text-[#FDBA74]">
                  Top Pareto Match
                </div>
              )}
            </div>

            <div className="text-right shrink-0">
              <div
                className="text-lg font-extrabold text-[#F97316] leading-tight tabular-nums"
                style={{ fontFamily: '"Spline Sans Mono", monospace' }}
              >
                {dynamicTotalFare > 0 ? `₹${dynamicTotalFare.toLocaleString('en-IN')}` : 'Check Live'}
              </div>
              <div
                className="text-[11px] font-bold text-zinc-600 tabular-nums"
                style={{ fontFamily: '"Spline Sans Mono", monospace' }}
              >
                {formatMinutes(route.totalDurationMinutes)}
                {Number(route.distanceKm) > 0 ? ` • ${route.distanceKm} km` : ''}
              </div>
            </div>
          </div>

          {/* Mobile Row 2: Live Freshness + Share & Save Actions */}
          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-zinc-200/70">
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#ECFDF5] text-[#059669] border border-emerald-200">
              <span className="w-1.5 h-1.5 rounded-full bg-[#059669] animate-pulse" />
              <span>{formatRelativeAge(lastUpdatedIso, nowMs)}</span>
            </span>

            <div className="flex items-center gap-1.5">
              {/* Mobile Share Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShareMenuOpen((prev) => !prev)}
                  className="px-2.5 py-1.5 rounded-full text-[11px] font-bold bg-white text-[#111827] border border-zinc-200 active:bg-zinc-100 flex items-center gap-1 cursor-pointer"
                >
                  <ShareNetwork weight="bold" className="w-3.5 h-3.5 text-[#F97316]" />
                  <span>Share</span>
                  <CaretDown weight="bold" className="w-2.5 h-2.5 text-zinc-500" />
                </button>

                {shareMenuOpen && (
                  <div className="absolute right-0 mt-1.5 w-52 rounded-2xl bg-white border border-zinc-200 shadow-2xl py-1.5 z-30 animate-slide-in">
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
                className={`px-2.5 py-1.5 rounded-full text-[11px] font-bold flex items-center gap-1 transition cursor-pointer ${
                  saved
                    ? 'bg-[#111827] text-white'
                    : 'bg-white text-[#111827] border border-zinc-200 active:bg-zinc-100'
                }`}
              >
                <BookmarkSimple
                  weight={saved ? 'fill' : 'duotone'}
                  className="w-3.5 h-3.5 text-[#F97316]"
                />
                <span>{saved ? 'Saved' : saving ? '...' : 'Save'}</span>
              </button>
            </div>
          </div>

          {deltaFlash && (
            <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#FFF7ED] text-[#C2410C] border border-[#FED7AA]">
              {deltaFlash}
            </div>
          )}
        </div>

        {/* ================= DESKTOP CARD HEADER (>= 640px) ================= */}
        <div
          className={`hidden sm:flex px-5 py-3.5 border-b border-zinc-200/90 rounded-t-3xl flex-wrap items-center justify-between gap-3 ${
            isStitched
              ? 'bg-gradient-to-r from-[#FFF7ED] via-white to-zinc-50'
              : 'bg-zinc-50/70'
          }`}
        >
          <div className="flex flex-wrap items-center gap-2">
            {isStitched ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#F97316] text-white shadow-2xs">
                <Sparkle weight="fill" className="w-3.5 h-3.5" />
                Rail + Bus Rescue
              </span>
            ) : route.tier === 'DIRECT_RAIL' ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#111827] text-white">
                <Train weight="duotone" className="w-3.5 h-3.5 text-[#F97316]" />
                Direct Indian Railways
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#111827] text-white">
                <Bus weight="duotone" className="w-3.5 h-3.5 text-[#F97316]" />
                Direct Intercity Bus
              </span>
            )}

            {isTopPick && isStitched && (
              <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-[#111827] text-[#FDBA74]">
                Top Pareto Rescue Match
              </span>
            )}

            {Number(route.distanceKm) > 0 && (
              <span
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-white text-[#111827] border border-zinc-200 tabular-nums"
                style={{ fontFamily: '"Spline Sans Mono", monospace' }}
              >
                <Path weight="duotone" className="w-3.5 h-3.5 text-[#F97316]" />
                {route.distanceKm} km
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
          <div className="flex flex-wrap items-center gap-3">
            <div className="text-right">
              <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 flex items-center justify-end gap-1">
                <Clock weight="bold" className="w-3 h-3 text-[#F97316]" />
                <span>Total Time</span>
              </div>
              <div
                className="text-sm font-bold text-[#111827] tabular-nums"
                style={{ fontFamily: '"Spline Sans Mono", monospace' }}
              >
                {formatMinutes(route.totalDurationMinutes)}
              </div>
            </div>

            <div className="h-7 w-px bg-zinc-200" />

            <div className="text-right">
              <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                {isStitched ? 'Combined Fare' : 'Ticket Fare'}
              </div>
              <div
                className="text-lg font-bold text-[#F97316] tabular-nums"
                style={{ fontFamily: '"Spline Sans Mono", monospace' }}
              >
                {dynamicTotalFare > 0 ? `₹${dynamicTotalFare.toLocaleString('en-IN')}` : 'Check Live'}
              </div>
            </div>

            {/* One-Click Share Plan Dropdown */}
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
          <div className="px-3.5 sm:px-5 py-2 bg-[#FFF7ED] border-b border-[#FED7AA] text-xs font-bold text-[#C2410C] flex items-center gap-2">
            <CopySimple weight="duotone" className="w-4 h-4 text-[#F97316] shrink-0" />
            <span>{copiedNotice}</span>
          </div>
        )}

        {saveError && (
          <div className="px-3.5 sm:px-5 py-2 bg-red-50 border-b border-red-100 text-xs font-semibold text-red-700">
            {saveError}
          </div>
        )}

        {/* ================= LEGS BREAKDOWN ================= */}
        <div className="p-3 sm:p-5 space-y-3 sm:space-y-4">
          {mergedLegs.map((leg, idx) => {
            const dateInfo = legDates[idx] || {
              departDateIso: travelDate,
              arriveDateIso: travelDate
            };

            if (leg.mode === 'TRANSFER') {
              return (
                <div
                  key={`${leg.identifier}_${idx}`}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3.5 sm:px-4 py-2.5 rounded-xl bg-[#FFF7ED]/70 border border-dashed border-[#FDBA74] text-xs text-[#111827]"
                >
                  <div className="flex items-start sm:items-center gap-2 font-medium">
                    <ShieldCheck weight="fill" className="w-4 h-4 text-[#F97316] shrink-0 mt-0.5 sm:mt-0" />
                    <span>
                      <strong>Junction Transfer ({formatShortCalendarDate(dateInfo.departDateIso)}):</strong>{' '}
                      {leg.operatorOrTrainName}
                    </span>
                  </div>
                  <span className="self-start sm:self-auto px-2.5 py-0.5 rounded-full bg-[#ECFDF5] border border-emerald-200 font-bold text-[#059669] shrink-0">
                    {formatMinutes(leg.durationMinutes)} layover ({leg.availabilityStatus})
                  </span>
                </div>
              );
            }

            const isTrain = leg.mode === 'TRAIN';
            const busTarget = !isTrain ? getBusRedirectTarget(leg, dateInfo.departDateIso) : null;
            const bookingProviderLabel = isTrain ? 'ConfirmTkt' : busTarget.provider;
            const runsOnText = isTrain ? formatRunsOnDays(leg.runsOnDays) : '';
            const classes = liveClassOverrides[idx] || leg.classOptions || [];
            const activeClassCode =
              selectedClasses[idx] ||
              (classes.find((c) => c.isAvailable)?.classCode || classes[0]?.classCode);
            const activeQuota = selectedQuotas[idx] || 'GN';

            return (
              <div
                key={`${leg.identifier}_${idx}`}
                className="rounded-xl sm:rounded-2xl border border-zinc-200 bg-zinc-50/70 p-3 sm:p-4 space-y-3 sm:space-y-3.5"
              >
                {/* ---------- MOBILE LEG LAYOUT (< 640px) ---------- */}
                <div className="sm:hidden space-y-3">
                  {/* 1. Train/Bus Identity + Route Map Trigger */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold shrink-0 ${
                            isTrain ? 'bg-[#111827] text-white' : 'bg-[#F97316] text-white'
                          }`}
                          style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                        >
                          {isTrain ? (
                            <Train weight="fill" className="w-3 h-3 text-[#F97316]" />
                          ) : (
                            <Bus weight="fill" className="w-3 h-3" />
                          )}
                          {isTrain ? leg.identifier : 'BUS'}
                        </span>

                        <h4
                          className="text-sm font-extrabold text-[#111827] truncate"
                          style={{ fontFamily: '"Red Hat Display", sans-serif' }}
                        >
                          {leg.operatorOrTrainName}
                        </h4>
                      </div>

                      {isTrain && (
                        <button
                          type="button"
                          onClick={() =>
                            setRouteMapLeg({
                              trainNo: leg.identifier,
                              trainName: leg.operatorOrTrainName,
                              runsOnDays: leg.runsOnDays,
                              boardingCode: leg.fromCode,
                              alightingCode: leg.toCode,
                              travelDate: dateInfo.departDateIso
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#FFF7ED] active:bg-[#F97316] text-[#C2410C] active:text-white border border-[#FED7AA] shrink-0 cursor-pointer"
                        >
                          <MapTrifold weight="bold" className="w-3 h-3" />
                          <span>Route</span>
                        </button>
                      )}
                    </div>

                    {/* Sub-badges: Runs On / Coach / Rating */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      {runsOnText && (
                        <span
                          className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white border border-zinc-200 text-zinc-600"
                          style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                        >
                          Runs: {runsOnText}
                        </span>
                      )}
                      {!isTrain && leg.coachType && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-white border border-zinc-200 text-zinc-600">
                          {leg.coachType}
                        </span>
                      )}
                      {!isTrain && leg.rating && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#FFF7ED] text-[#C2410C] border border-[#FED7AA]">
                          <Star weight="fill" className="w-2.5 h-2.5 text-[#F97316]" />
                          {leg.rating}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* 2. Clean Visual Timeline Card */}
                  <div className="bg-white rounded-xl border border-zinc-200/90 p-3 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div
                          className="text-base font-extrabold text-[#111827] tabular-nums"
                          style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                        >
                          {leg.departureTime}
                        </div>
                        <div className="text-[11px] font-semibold text-zinc-500">
                          {formatShortCalendarDate(dateInfo.departDateIso)}
                        </div>
                      </div>

                      <div className="flex-1 flex flex-col items-center px-2">
                        <span
                          className="text-[11px] font-bold text-[#F97316] tabular-nums"
                          style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                        >
                          {formatMinutes(leg.durationMinutes)}
                        </span>
                        <div className="w-full flex items-center gap-1 my-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-zinc-400 shrink-0" />
                          <div className="h-px flex-1 bg-zinc-300" />
                          <span className="w-1.5 h-1.5 rounded-full bg-[#F97316] shrink-0" />
                        </div>
                        <span
                          className="text-[10px] font-bold text-zinc-500"
                          style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                        >
                          {Number(leg.distanceKm) > 0
                            ? `${leg.distanceKm} km`
                            : isTrain
                              ? 'IRCTC'
                              : 'AbhiBus'}
                        </span>
                      </div>

                      <div className="text-right">
                        <div
                          className="text-base font-extrabold text-[#111827] tabular-nums"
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
                      </div>
                    </div>

                    {/* Station / Stop Names */}
                    <div className="pt-2 border-t border-zinc-100 flex items-center justify-between gap-2 text-[11px]">
                      <div className="font-bold text-[#111827] truncate">
                        {leg.fromName}{' '}
                        <span className="text-zinc-500 font-semibold">({leg.fromCode})</span>
                      </div>
                      <ArrowRight weight="bold" className="w-3 h-3 text-[#F97316] shrink-0" />
                      <div className="font-bold text-[#111827] truncate text-right">
                        {leg.toName}{' '}
                        <span className="text-zinc-500 font-semibold">({leg.toCode})</span>
                      </div>
                    </div>
                  </div>

                  {/* 3. Mobile Train Quota + Single-Line Refresh */}
                  {isTrain && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1 overflow-x-auto">
                          {QUOTAS.map((q) => (
                            <button
                              key={q.code}
                              type="button"
                              disabled={loadingLegIdx === idx}
                              onClick={() => handleQuotaOrRefreshTrain(idx, leg, q.code, false)}
                              className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition shrink-0 cursor-pointer ${
                                activeQuota === q.code
                                  ? 'bg-[#111827] text-white'
                                  : 'bg-white text-zinc-600 border border-zinc-200'
                              }`}
                            >
                              {q.shortLabel}
                            </button>
                          ))}
                        </div>

                        <button
                          type="button"
                          disabled={loadingLegIdx === idx}
                          onClick={() => handleQuotaOrRefreshTrain(idx, leg, activeQuota, true)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-white text-[#111827] border border-zinc-200 active:border-[#F97316] shrink-0 cursor-pointer disabled:opacity-60"
                        >
                          <ArrowsClockwise
                            weight="bold"
                            className={`w-3.5 h-3.5 text-[#F97316] ${
                              loadingLegIdx === idx ? 'animate-spin' : ''
                            }`}
                          />
                          <span>{loadingLegIdx === idx ? '...' : 'Refresh'}</span>
                        </button>
                      </div>

                      {/* Full-Width Selectable Seat Class Rows (Zero Truncation) */}
                      {classes.length > 0 ? (
                        <div className="space-y-1.5">
                          {classes.map((cls) => {
                            const isSelected = activeClassCode === cls.classCode;
                            return (
                              <button
                                key={cls.classCode}
                                type="button"
                                onClick={() =>
                                  setSelectedClasses((prev) => ({
                                    ...prev,
                                    [idx]: cls.classCode
                                  }))
                                }
                                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border transition cursor-pointer ${
                                  isSelected
                                    ? 'bg-[#FFF7ED] border-[#F97316] ring-1 ring-[#F97316]'
                                    : 'bg-white border-zinc-200'
                                }`}
                              >
                                <div className="flex items-center gap-2.5">
                                  <span
                                    className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                                      isSelected
                                        ? 'border-[#F97316] bg-[#F97316]'
                                        : 'border-zinc-300 bg-white'
                                    }`}
                                  >
                                    {isSelected && (
                                      <span className="w-1.5 h-1.5 rounded-full bg-white" />
                                    )}
                                  </span>

                                  <span
                                    className="text-xs font-extrabold text-[#111827] min-w-[28px] text-left"
                                    style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                                  >
                                    {cls.classCode}
                                  </span>

                                  <span
                                    className="text-xs font-extrabold text-[#F97316] tabular-nums"
                                    style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                                  >
                                    {cls.fareInr > 0 ? `₹${cls.fareInr}` : '—'}
                                  </span>
                                </div>

                                <div
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold border ${getAvailabilityBadgeStyle(
                                    cls
                                  )}`}
                                >
                                  {cls.isAvailable ? (
                                    <CheckCircle weight="fill" className="w-3 h-3 shrink-0" />
                                  ) : (
                                    <WarningCircle weight="fill" className="w-3 h-3 shrink-0" />
                                  )}
                                  <span>{cls.availabilityStatus}</span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="flex items-center justify-between text-xs bg-white px-3 py-2.5 rounded-xl border border-zinc-200">
                          <span className="font-semibold text-[#111827]">
                            {leg.availabilityStatus}
                          </span>
                          <span
                            className="font-bold text-[#F97316] tabular-nums"
                            style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                          >
                            {leg.fareInr > 0 ? `₹${leg.fareInr}` : 'Check IRCTC'}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* 3b. Mobile Bus Seat Categories */}
                  {!isTrain && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-zinc-600">
                          Seat Categories ({formatShortCalendarDate(dateInfo.departDateIso)})
                        </span>

                        <button
                          type="button"
                          disabled={loadingLegIdx === idx}
                          onClick={() => handleRefreshBusLeg(idx, leg)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-white text-[#111827] border border-zinc-200 shrink-0 cursor-pointer disabled:opacity-60"
                        >
                          <ArrowsClockwise
                            weight="bold"
                            className={`w-3.5 h-3.5 text-[#F97316] ${
                              loadingLegIdx === idx ? 'animate-spin' : ''
                            }`}
                          />
                          <span>{loadingLegIdx === idx ? '...' : 'Refresh'}</span>
                        </button>
                      </div>

                      {classes.length > 0 ? (
                        <div className="space-y-1.5">
                          {classes.map((cls) => {
                            const isSelected = activeClassCode === cls.classCode;
                            return (
                              <button
                                key={cls.classCode}
                                type="button"
                                onClick={() =>
                                  setSelectedCategoriesAndClasses(idx, cls.classCode)
                                }
                                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border transition cursor-pointer ${
                                  isSelected
                                    ? 'bg-[#FFF7ED] border-[#F97316] ring-1 ring-[#F97316]'
                                    : 'bg-white border-zinc-200'
                                }`}
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="text-xs font-bold text-[#111827] truncate">
                                    {cls.className}
                                  </span>
                                  <span
                                    className="text-xs font-extrabold text-[#F97316] tabular-nums shrink-0"
                                    style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                                  >
                                    {cls.fareInr > 0 ? `₹${cls.fareInr}` : `₹${leg.fareInr}`}
                                  </span>
                                </div>

                                <div
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold border shrink-0 ${getAvailabilityBadgeStyle(
                                    cls
                                  )}`}
                                >
                                  {cls.isAvailable ? (
                                    <CheckCircle weight="fill" className="w-3 h-3 shrink-0" />
                                  ) : (
                                    <WarningCircle weight="fill" className="w-3 h-3 shrink-0" />
                                  )}
                                  <span>{cls.availabilityStatus}</span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="flex items-center justify-between text-xs bg-white px-3 py-2.5 rounded-xl border border-zinc-200">
                          <span className="font-semibold text-[#111827]">
                            {leg.availabilityStatus}
                          </span>
                          <span
                            className="font-bold text-[#F97316] tabular-nums"
                            style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                          >
                            ₹{leg.fareInr}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* 4. Bottom Primary Booking Action */}
                  <div className="space-y-1.5">
                    <button
                      type="button"
                      onClick={() => handleBookLeg(leg, idx)}
                      className={`w-full py-3 px-4 rounded-xl text-xs font-bold text-white shadow-xs flex items-center justify-center gap-1.5 active:scale-[0.98] transition cursor-pointer ${
                        isTrain ? 'bg-[#111827]' : 'bg-[#F97316]'
                      }`}
                    >
                      <span>
                        {isStitched
                          ? `${idx === 0 ? '1.' : '2.'} Book on ${bookingProviderLabel}`
                          : `Book on ${bookingProviderLabel}`}
                      </span>
                      <ArrowSquareOut
                        weight="bold"
                        className={`w-4 h-4 ${isTrain ? 'text-[#F97316]' : 'text-white'}`}
                      />
                    </button>

                    {isTrain && (
                      <button
                        type="button"
                        onClick={() => handleBookLeg(leg, idx, 'IRCTC')}
                        className="w-full py-1 text-center text-[11px] font-semibold text-zinc-500 hover:text-[#111827] cursor-pointer"
                      >
                        Prefer official login? Open IRCTC NGet ↗
                      </button>
                    )}
                  </div>
                </div>

                {/* ---------- DESKTOP LEG LAYOUT (>= 640px) ---------- */}
                <div className="hidden sm:block space-y-3.5">
                  {/* Top Row */}
                  <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-3.5">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-bold ${
                            isTrain ? 'bg-[#111827] text-white' : 'bg-[#F97316] text-white'
                          }`}
                          style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                        >
                          {isTrain ? (
                            <Train weight="fill" className="w-3.5 h-3.5 text-[#F97316]" />
                          ) : (
                            <Bus weight="fill" className="w-3.5 h-3.5" />
                          )}
                          {isTrain ? leg.identifier : 'BUS'}
                        </span>

                        <h4
                          className="text-base font-bold text-[#111827]"
                          style={{ fontFamily: '"Red Hat Display", sans-serif' }}
                        >
                          {leg.operatorOrTrainName}
                        </h4>

                        {runsOnText && (
                          <span
                            className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-white border border-zinc-200 text-zinc-600"
                            style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                          >
                            Runs: {runsOnText}
                          </span>
                        )}

                        {isTrain && (
                          <button
                            type="button"
                            onClick={() =>
                              setRouteMapLeg({
                                trainNo: leg.identifier,
                                trainName: leg.operatorOrTrainName,
                                runsOnDays: leg.runsOnDays,
                                boardingCode: leg.fromCode,
                                alightingCode: leg.toCode,
                                travelDate: dateInfo.departDateIso
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#FFF7ED] hover:bg-[#F97316] text-[#C2410C] hover:text-white border border-[#FED7AA] transition cursor-pointer"
                          >
                            <MapTrifold weight="bold" className="w-3.5 h-3.5" />
                            <span>Train Route</span>
                          </button>
                        )}

                        {!isTrain && leg.coachType && (
                          <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-white border border-zinc-200 text-zinc-600">
                            {leg.coachType}
                          </span>
                        )}

                        {!isTrain && leg.rating && (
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

                    {/* Timings + Direct Booking Button */}
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="flex items-center justify-start gap-3 bg-white px-3.5 py-2 rounded-xl border border-zinc-200 shadow-2xs w-auto">
                        <div>
                          <div
                            className="text-base font-bold text-[#111827] tabular-nums"
                            style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                          >
                            {leg.departureTime}
                          </div>
                          <div className="text-[11px] font-semibold text-zinc-500">
                            {formatShortCalendarDate(dateInfo.departDateIso)}
                          </div>
                        </div>

                        <div className="text-center px-2">
                          <div
                            className="text-[11px] font-bold text-[#F97316] tabular-nums"
                            style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                          >
                            {formatMinutes(leg.durationMinutes)}
                          </div>
                          <div className="w-16 h-px bg-zinc-200 my-1 mx-auto" />
                          <div
                            className="text-[10px] font-bold text-zinc-500"
                            style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                          >
                            {Number(leg.distanceKm) > 0 ? `${leg.distanceKm} km` : isTrain ? 'IRCTC' : 'AbhiBus'}
                          </div>
                        </div>

                        <div className="text-right">
                          <div
                            className="text-base font-bold text-[#111827] tabular-nums"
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
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-1">
                        <button
                          type="button"
                          onClick={() => handleBookLeg(leg, idx)}
                          className={`w-auto px-4 py-2.5 rounded-xl text-xs font-bold text-white shadow-xs flex items-center justify-center gap-1.5 active:scale-[0.98] transition cursor-pointer ${
                            isTrain
                              ? 'bg-[#111827] hover:bg-black'
                              : 'bg-[#F97316] hover:bg-[#EA580C]'
                          }`}
                        >
                          <span>
                            {isStitched
                              ? `${idx === 0 ? '1.' : '2.'} Book on ${bookingProviderLabel}`
                              : `Book on ${bookingProviderLabel}`}
                          </span>
                          <ArrowSquareOut
                            weight="bold"
                            className={`w-4 h-4 ${isTrain ? 'text-[#F97316]' : 'text-white'}`}
                          />
                        </button>

                        {isTrain && (
                          <button
                            type="button"
                            onClick={() => handleBookLeg(leg, idx, 'IRCTC')}
                            className="text-[11px] font-semibold text-zinc-500 hover:text-[#111827] transition cursor-pointer"
                          >
                            or open IRCTC NGet ↗
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Train Quota Bar + Live Class Cards */}
                  {isTrain && (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-200/80">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-bold text-zinc-500 mr-1">Quota:</span>
                          {QUOTAS.map((q) => (
                            <button
                              key={q.code}
                              type="button"
                              disabled={loadingLegIdx === idx}
                              onClick={() => handleQuotaOrRefreshTrain(idx, leg, q.code, false)}
                              className={`px-2.5 py-1 rounded-full text-xs font-bold transition cursor-pointer ${
                                activeQuota === q.code
                                  ? 'bg-[#111827] text-white'
                                  : 'bg-white text-zinc-600 border border-zinc-200 hover:border-[#F97316] hover:text-[#111827]'
                              }`}
                            >
                              {q.label}
                            </button>
                          ))}
                        </div>

                        <button
                          type="button"
                          disabled={loadingLegIdx === idx}
                          onClick={() => handleQuotaOrRefreshTrain(idx, leg, activeQuota, true)}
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
                        <div className="grid grid-cols-4 lg:grid-cols-6 gap-2.5">
                          {classes.map((cls) => {
                            const isSelected = activeClassCode === cls.classCode;
                            return (
                              <button
                                key={cls.classCode}
                                type="button"
                                onClick={() =>
                                  setSelectedClasses((prev) => ({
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
                                  <span
                                    className="text-xs font-bold text-[#111827]"
                                    style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                                  >
                                    {cls.classCode}
                                  </span>
                                  <span
                                    className="text-xs font-bold text-[#F97316] tabular-nums"
                                    style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                                  >
                                    {cls.fareInr > 0 ? `₹${cls.fareInr}` : '—'}
                                  </span>
                                </div>
                                <div
                                  className={`mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold border max-w-full ${getAvailabilityBadgeStyle(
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
                            {leg.fareInr > 0 ? `₹${leg.fareInr}` : 'Check IRCTC'}
                          </span>
                        </div>
                      )}
                    </>
                  )}

                  {/* Bus Seat Categories & Manual Refresh */}
                  {!isTrain && (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-200/80">
                        <span className="text-xs font-bold text-zinc-600">
                          Live Bus Seat Categories ({formatShortCalendarDate(dateInfo.departDateIso)}):
                        </span>

                        <button
                          type="button"
                          disabled={loadingLegIdx === idx}
                          onClick={() => handleRefreshBusLeg(idx, leg)}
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
                        <div className="grid grid-cols-3 md:grid-cols-4 gap-2.5">
                          {classes.map((cls) => {
                            const isSelected = activeClassCode === cls.classCode;
                            return (
                              <button
                                key={cls.classCode}
                                type="button"
                                onClick={() =>
                                  setSelectedCategoriesAndClasses(idx, cls.classCode)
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
                                  className={`mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold border ${getAvailabilityBadgeStyle(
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
              </div>
            );
          })}
        </div>
      </div>

      {/* Full Train Route Map Drawer */}
      <TrainRouteDrawer
        isOpen={Boolean(routeMapLeg)}
        onClose={() => setRouteMapLeg(null)}
        trainNo={routeMapLeg?.trainNo}
        trainName={routeMapLeg?.trainName}
        runsOnDays={routeMapLeg?.runsOnDays}
        boardingCode={routeMapLeg?.boardingCode}
        alightingCode={routeMapLeg?.alightingCode}
        travelDate={routeMapLeg?.travelDate}
      />
    </>
  );

  function setSelectedCategoriesAndClasses(idx, classCode) {
    setSelectedClasses((prev) => ({ ...prev, [idx]: classCode }));
  }
}