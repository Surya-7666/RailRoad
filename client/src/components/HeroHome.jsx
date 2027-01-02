import { useState, useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  Path,
  Train,
  Bus,
  AirplaneTilt,
  ArrowsLeftRight,
  MagnifyingGlass,
  ShieldCheck,
  PersonSimpleWalk,
  CaretLeft,
  CaretRight,
  CaretDown,
  ArrowRight,
  CheckCircle,
  ClockCountdown,
  WhatsappLogo,
  ArrowsClockwise,
  Sparkle,
  Ticket
} from '@phosphor-icons/react';
import StationInput from './StationInput';
import ThemeDatePicker from './ThemeDatePicker';
import PnrRescueRadar from './PnrRescueRadar';

gsap.registerPlugin(ScrollTrigger);

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec'
];

function getTodayIso() {
  return new Date().toISOString().split('T')[0];
}

function formatStitchDate(isoDate) {
  const parts = String(isoDate || '').split('-').map(Number);
  if (parts.length !== 3) return isoDate || '';
  const [y, m, d] = parts;
  return `${String(d).padStart(2, '0')} ${SHORT_MONTHS[(m || 1) - 1]}, ${y}`;
}

// Dedicated Mobile Hero Photo (4:3 / Portrait-friendly framing)
const HERO_MOBILE_IMAGE_URL =
  'https://commons.wikimedia.org/wiki/Special:FilePath/Journey_from_indian_railways.jpg?width=900';

// Dedicated Widescreen 21:9 Laptop & Desktop Hero Banner
const HERO_LAPTOP_IMAGE_URL = '/hero-laptop.png';

const TRENDING_CORRIDORS = [
  {
    id: 'chennai-marina',
    tag: 'South TN Rescue',
    tagStyle: 'bg-[#F97316] text-white',
    fallbackGradient: 'from-[#111827] via-[#27272A] to-[#EA580C]',
    title: 'Tirunelveli → Chennai',
    routeSummary: 'TEN → TPJ → MS · 11h 40m',
    fare: '₹1,140',
    image:
      'https://commons.wikimedia.org/wiki/Special:FilePath/Sunrise,_Marina_Beach.jpg?width=900',
    alt: 'Chennai Marina Coast at sunrise',
    origin: { code: 'TEN', name: 'Tirunelveli Jn', city: 'Tirunelveli' },
    destination: { code: 'MS', name: 'Chennai Egmore', city: 'Chennai' }
  },
  {
    id: 'madurai-bengaluru',
    tag: 'Overnight Stitch',
    tagStyle: 'bg-[#111827] text-white',
    fallbackGradient: 'from-[#18181B] via-[#3F3F46] to-[#F97316]',
    title: 'Kovilpatti → Bengaluru',
    routeSummary: 'CVP → MDU → SBC · 9h 15m',
    fare: '₹920',
    image:
      'https://commons.wikimedia.org/wiki/Special:FilePath/Madurai_Meenakshi_Amman_Temple_Gopuram.jpg?width=900',
    alt: 'Madurai Temple City gopurams',
    origin: { code: 'CVP', name: 'Kovilpatti', city: 'Kovilpatti' },
    destination: { code: 'SBC', name: 'KSR Bengaluru City Jn', city: 'Bengaluru' }
  },
  {
    id: 'mumbai-goa',
    tag: 'Konkan + Bus',
    tagStyle: 'bg-[#F97316] text-white',
    fallbackGradient: 'from-[#111827] via-[#065F46] to-[#EA580C]',
    title: 'Mumbai → Goa',
    routeSummary: 'CSMT → MAO · 10h 20m',
    fare: '₹1,490',
    image:
      'https://commons.wikimedia.org/wiki/Special:FilePath/Vagator,_Goa,_India,_Palm_trees.jpg?width=900',
    alt: 'Goa palm-fringed coastline',
    origin: { code: 'CSMT', name: 'Chhatrapati Shivaji Maharaj Terminus', city: 'Mumbai' },
    destination: { code: 'MAO', name: 'Madgaon Jn', city: 'Margao' }
  },
  {
    id: 'delhi-chandigarh',
    tag: 'Himalayan Gateway',
    tagStyle: 'bg-[#111827] text-white',
    fallbackGradient: 'from-[#09090B] via-[#27272A] to-[#EA580C]',
    title: 'New Delhi → Chandigarh',
    routeSummary: 'NDLS → CDG · 3h 45m',
    fare: '₹780',
    image:
      'https://commons.wikimedia.org/wiki/Special:FilePath/Shimla,_India,_Panoramic_view_of_Shimla_hills.jpg?width=900',
    alt: 'Himalayan foothills near Chandigarh',
    origin: { code: 'NDLS', name: 'New Delhi', city: 'New Delhi' },
    destination: { code: 'CDG', name: 'Chandigarh Jn', city: 'Chandigarh' }
  },
  {
    id: 'howrah-siliguri',
    tag: 'East Express',
    tagStyle: 'bg-[#F97316] text-white',
    fallbackGradient: 'from-[#111827] via-[#27272A] to-[#EA580C]',
    title: 'Howrah → New Jalpaiguri',
    routeSummary: 'HWH → MLDT → NJP · 9h 50m',
    fare: '₹1,080',
    image:
      'https://commons.wikimedia.org/wiki/Special:FilePath/Howrah_Bridge,_Kolkata,_West_Bengal.jpg?width=900',
    alt: 'Howrah Bridge over Hooghly River',
    origin: { code: 'HWH', name: 'Howrah Jn', city: 'Kolkata' },
    destination: { code: 'NJP', name: 'New Jalpaiguri Jn', city: 'Siliguri' }
  },
  {
    id: 'coimbatore-chennai',
    tag: 'Kongu Express',
    tagStyle: 'bg-[#111827] text-white',
    fallbackGradient: 'from-[#18181B] via-[#27272A] to-[#F97316]',
    title: 'Coimbatore → Chennai',
    routeSummary: 'CBE → SA → MAS · 7h 30m',
    fare: '₹890',
    image:
      'https://commons.wikimedia.org/wiki/Special:FilePath/View_of_Western_Ghats.jpg?width=900',
    alt: 'Western Ghats near Coimbatore',
    origin: { code: 'CBE', name: 'Coimbatore Jn', city: 'Coimbatore' },
    destination: { code: 'MAS', name: 'MGR Chennai Central', city: 'Chennai' }
  },
  {
    id: 'madurai-rameswaram',
    tag: 'Pilgrim Link',
    tagStyle: 'bg-[#F97316] text-white',
    fallbackGradient: 'from-[#111827] via-[#27272A] to-[#EA580C]',
    title: 'Madurai → Rameswaram',
    routeSummary: 'MDU → RMM · 3h 15m',
    fare: '₹420',
    image:
      'https://commons.wikimedia.org/wiki/Special:FilePath/Pamban_Rail_Bridge,_Rameshwaram.jpg?width=900',
    alt: 'Pamban Rail Bridge at Rameswaram',
    origin: { code: 'MDU', name: 'Madurai Jn', city: 'Madurai' },
    destination: { code: 'RMM', name: 'Rameswaram', city: 'Rameswaram' }
  },
  {
    id: 'secunderabad-vijayawada',
    tag: 'Deccan Hub',
    tagStyle: 'bg-[#111827] text-white',
    fallbackGradient: 'from-[#111827] via-[#27272A] to-[#F97316]',
    title: 'Hyderabad → Vijayawada',
    routeSummary: 'SC → BZA · 5h 10m',
    fare: '₹690',
    image:
      'https://commons.wikimedia.org/wiki/Special:FilePath/Charminar_of_Hyderabad_Telangana.jpg?width=900',
    alt: 'Charminar in Hyderabad',
    origin: { code: 'SC', name: 'Secunderabad Jn', city: 'Hyderabad' },
    destination: { code: 'BZA', name: 'Vijayawada Jn', city: 'Vijayawada' }
  }
];

const COACH_TYPES_LEFT = [
  '1A / 2A / 3A / 3E AC Rail',
  'Sleeper (SL) & Second Sitting (2S)',
  'Vande Bharat & Shatabdi Chair Car',
  'Tatkal (TQ) & Ladies (LD) Quotas',
  'Pareto-Optimal Junction Transfers'
];

const COACH_TYPES_RIGHT = [
  'Volvo & Scania Multi-Axle AC',
  'AC Sleeper & Semi-Sleeper Buses',
  'State RTC Express (SETC / KSRTC)',
  'Electric Intercity Coaches',
  'Airport Feeder & Onward Shuttles'
];

const FAQ_ITEMS = [
  {
    category: 'General',
    q: 'How does RailRoad rescue a waitlisted IRCTC train journey?',
    a: 'When direct trains between your origin and destination are waitlisted, RailRoad scans intermediate corridor junctions (such as Tiruchirappalli, Villupuram, or Madurai), pairs an available feeder train leg with a confirmed AbhiBus departure, and enforces a safe transfer cushion between the station and bus terminus.'
  },
  {
    category: 'General',
    q: 'Does RailRoad charge any extra convenience or markup fees?',
    a: 'No. RailRoad is a real-time multi-modal discovery and itinerary stitching engine. Clicking Book on any leg copies your exact journey details and redirects you directly to official IRCTC, AbhiBus, or Google Flights checkout portals.'
  },
  {
    category: 'Waitlist Rescue',
    q: 'How much buffer time is kept between the train arrival and bus departure?',
    a: 'Every stitched Rail + Bus connection enforces a minimum +40 minute station-to-bus-stand transfer cushion so minor rail delays or auto/cab transfers do not cause missed onward connections.'
  },
  {
    category: 'Waitlist Rescue',
    q: 'Can I check General, Tatkal, and Ladies quotas before choosing a route?',
    a: 'Yes. Each train card includes one-click quota tabs for General (GN), Tatkal (TQ), Ladies (LD), and Senior Citizen (SS) along with live seat counts and fares across all available classes.'
  },
  {
    category: 'Flight + Bus',
    q: 'How does the Bidirectional Flight + Bus connector help smaller towns?',
    a: 'If your town does not have a commercial airport—such as Tirunelveli, Tuticorin, Kovilpatti, or Nagercoil—RailRoad stitches a timed AbhiBus feeder to Madurai (IXM) or Trivandrum (TRV) before takeoff, or an onward bus after landing, including overnight schedules.'
  },
  {
    category: 'Sharing & Accounts',
    q: 'How can I share a multi-leg itinerary with family or friends?',
    a: 'Click Share Plan on any route card to send an emoji-structured WhatsApp message with exact departure/arrival dates, transfer points, and fares—or download a print-ready A4 PDF Boarding Card.'
  }
];

const ROUTE_DIRECTORY_TABS = [
  {
    id: 'rescue',
    label: 'Top Rescue Corridors',
    routes: [
      { label: 'Tirunelveli to Chennai Rail + Bus', origin: { code: 'TEN', name: 'Tirunelveli Jn', city: 'Tirunelveli' }, destination: { code: 'MS', name: 'Chennai Egmore', city: 'Chennai' } },
      { label: 'Kovilpatti to Bengaluru Rail + Bus', origin: { code: 'CVP', name: 'Kovilpatti', city: 'Kovilpatti' }, destination: { code: 'SBC', name: 'KSR Bengaluru City Jn', city: 'Bengaluru' } },
      { label: 'Nagercoil to Chennai Rescue', origin: { code: 'NCJ', name: 'Nagercoil Jn', city: 'Nagercoil' }, destination: { code: 'MS', name: 'Chennai Egmore', city: 'Chennai' } },
      { label: 'Tuticorin to Chennai Rescue', origin: { code: 'TN', name: 'Tuticorin', city: 'Thoothukudi' }, destination: { code: 'MS', name: 'Chennai Egmore', city: 'Chennai' } },
      { label: 'Mumbai to Goa (Madgaon) Rescue', origin: { code: 'CSMT', name: 'Chhatrapati Shivaji Maharaj Terminus', city: 'Mumbai' }, destination: { code: 'MAO', name: 'Madgaon Jn', city: 'Margao' } },
      { label: 'New Delhi to Chandigarh Express', origin: { code: 'NDLS', name: 'New Delhi', city: 'New Delhi' }, destination: { code: 'CDG', name: 'Chandigarh Jn', city: 'Chandigarh' } },
      { label: 'Howrah to New Jalpaiguri Link', origin: { code: 'HWH', name: 'Howrah Jn', city: 'Kolkata' }, destination: { code: 'NJP', name: 'New Jalpaiguri Jn', city: 'Siliguri' } },
      { label: 'Coimbatore to Chennai Express', origin: { code: 'CBE', name: 'Coimbatore Jn', city: 'Coimbatore' }, destination: { code: 'MAS', name: 'MGR Chennai Central', city: 'Chennai' } }
    ]
  },
  {
    id: 'south-hubs',
    label: 'South TN & Kerala Hubs',
    routes: [
      { label: 'Madurai to Chennai Egmore', origin: { code: 'MDU', name: 'Madurai Jn', city: 'Madurai' }, destination: { code: 'MS', name: 'Chennai Egmore', city: 'Chennai' } },
      { label: 'Tirunelveli to Bengaluru', origin: { code: 'TEN', name: 'Tirunelveli Jn', city: 'Tirunelveli' }, destination: { code: 'SBC', name: 'KSR Bengaluru City Jn', city: 'Bengaluru' } },
      { label: 'Tiruchirappalli to Chennai', origin: { code: 'TPJ', name: 'Tiruchirappalli Jn', city: 'Tiruchirappalli' }, destination: { code: 'MS', name: 'Chennai Egmore', city: 'Chennai' } },
      { label: 'Madurai to Coimbatore', origin: { code: 'MDU', name: 'Madurai Jn', city: 'Madurai' }, destination: { code: 'CBE', name: 'Coimbatore Jn', city: 'Coimbatore' } },
      { label: 'Thiruvananthapuram to Chennai', origin: { code: 'TVC', name: 'Thiruvananthapuram Central', city: 'Thiruvananthapuram' }, destination: { code: 'MAS', name: 'MGR Chennai Central', city: 'Chennai' } },
      { label: 'Ernakulam to Bengaluru', origin: { code: 'ERS', name: 'Ernakulam Jn', city: 'Kochi' }, destination: { code: 'SBC', name: 'KSR Bengaluru City Jn', city: 'Bengaluru' } },
      { label: 'Salem to Chennai Central', origin: { code: 'SA', name: 'Salem Jn', city: 'Salem' }, destination: { code: 'MAS', name: 'MGR Chennai Central', city: 'Chennai' } },
      { label: 'Tirunelveli to Nagercoil', origin: { code: 'TEN', name: 'Tirunelveli Jn', city: 'Tirunelveli' }, destination: { code: 'NCJ', name: 'Nagercoil Jn', city: 'Nagercoil' } }
    ]
  },
  {
    id: 'metro-links',
    label: 'Metro Express Corridors',
    routes: [
      { label: 'Bengaluru to Chennai Express', origin: { code: 'SBC', name: 'KSR Bengaluru City Jn', city: 'Bengaluru' }, destination: { code: 'MAS', name: 'MGR Chennai Central', city: 'Chennai' } },
      { label: 'Hyderabad to Bengaluru', origin: { code: 'SC', name: 'Secunderabad Jn', city: 'Hyderabad' }, destination: { code: 'SBC', name: 'KSR Bengaluru City Jn', city: 'Bengaluru' } },
      { label: 'Hyderabad to Vijayawada', origin: { code: 'SC', name: 'Secunderabad Jn', city: 'Hyderabad' }, destination: { code: 'BZA', name: 'Vijayawada Jn', city: 'Vijayawada' } },
      { label: 'Mumbai to Pune Intercity', origin: { code: 'CSMT', name: 'Chhatrapati Shivaji Maharaj Terminus', city: 'Mumbai' }, destination: { code: 'PUNE', name: 'Pune Jn', city: 'Pune' } },
      { label: 'New Delhi to Jaipur', origin: { code: 'NDLS', name: 'New Delhi', city: 'New Delhi' }, destination: { code: 'JP', name: 'Jaipur Jn', city: 'Jaipur' } },
      { label: 'New Delhi to Lucknow', origin: { code: 'NDLS', name: 'New Delhi', city: 'New Delhi' }, destination: { code: 'LKO', name: 'Lucknow Charbagh', city: 'Lucknow' } },
      { label: 'Ahmedabad to Mumbai Central', origin: { code: 'ADI', name: 'Ahmedabad Jn', city: 'Ahmedabad' }, destination: { code: 'MMCT', name: 'Mumbai Central', city: 'Mumbai' } },
      { label: 'Chennai to Vijayawada', origin: { code: 'MAS', name: 'MGR Chennai Central', city: 'Chennai' }, destination: { code: 'BZA', name: 'Vijayawada Jn', city: 'Vijayawada' } }
    ]
  }
];

function CorridorPhotoCard({ card, onSelect }) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <article
      onClick={onSelect}
      className="gsap-corridor-card bg-white border border-zinc-200 rounded-2xl overflow-hidden shadow-xs hover:border-[#F97316] hover:shadow-md transition-colors flex flex-col h-full cursor-pointer group"
    >
      <div className={`relative h-28 sm:h-32 2xl:h-36 overflow-hidden bg-gradient-to-br ${card.fallbackGradient}`}>
        {!imgFailed && (
          <img
            src={card.image}
            alt={card.alt}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
        <span
          className={`absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold shadow-2xs ${card.tagStyle}`}
        >
          {card.tag}
        </span>
      </div>

      <div className="p-3 flex flex-col justify-between flex-1 bg-white">
        <h3
          className="text-xs sm:text-[13px] font-bold text-[#111827] group-hover:text-[#F97316] transition truncate"
          style={{ fontFamily: '"Red Hat Display", sans-serif' }}
        >
          {card.title}
        </h3>
        <div className="flex items-center justify-between gap-1 mt-1">
          <span
            className="text-[11px] font-bold text-[#F97316] tabular-nums"
            style={{ fontFamily: '"Spline Sans Mono", monospace' }}
          >
            {card.fare}
          </span>
          <span className="text-[10px] text-zinc-500 truncate">{card.routeSummary}</span>
        </div>
      </div>
    </article>
  );
}

export default function HeroHome({
  user,
  signingIn,
  onGoogleSignIn,
  onLaunchSearch,
  onLaunchFlightBus
}) {
  const todayIso = getTodayIso();
  const pageRef = useRef(null);

  const [mobileHeroFailed, setMobileHeroFailed] = useState(false);
  const [laptopHeroFailed, setLaptopHeroFailed] = useState(false);
  const [searchMode, setSearchMode] = useState('STITCHED_RESCUE');
  const [heroOrigin, setHeroOrigin] = useState({
    code: 'CVP',
    name: 'Kovilpatti',
    city: 'Kovilpatti'
  });
  const [heroDest, setHeroDest] = useState({
    code: 'SBC',
    name: 'KSR Bengaluru City Jn',
    city: 'Bengaluru'
  });
  const [selectedDateIso, setSelectedDateIso] = useState(todayIso);
  const [previewMode, setPreviewMode] = useState('combined');
  const [carouselOffset, setCarouselOffset] = useState(0);
  const [showAllCorridors, setShowAllCorridors] = useState(false);
  const [faqCategory, setFaqCategory] = useState('All');
  const [openFaqIdx, setOpenFaqIdx] = useState(0);
  const [directoryTab, setDirectoryTab] = useState('rescue');

  // GSAP Parallax, Scroll Reveals, Kinetic Text Marquee & Counters
  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from('.gsap-hero-stagger', {
        y: 26,
        opacity: 0,
        duration: 0.85,
        stagger: 0.11,
        ease: 'power3.out',
        clearProps: 'transform'
      });

      gsap.fromTo(
        '.gsap-hero-parallax',
        { yPercent: -4, scale: 1.08 },
        {
          yPercent: 10,
          scale: 1.02,
          ease: 'none',
          scrollTrigger: {
            trigger: '.gsap-hero-section',
            start: 'top top',
            end: 'bottom top',
            scrub: true
          }
        }
      );

      gsap.from('.gsap-search-dock', {
        y: 32,
        opacity: 0,
        duration: 0.9,
        delay: 0.25,
        ease: 'power3.out',
        clearProps: 'transform'
      });

      gsap.fromTo(
        '.gsap-marquee-left',
        { xPercent: 4 },
        {
          xPercent: -24,
          ease: 'none',
          scrollTrigger: {
            trigger: '.gsap-marquee-wrap',
            start: 'top bottom',
            end: 'bottom top',
            scrub: 0.8
          }
        }
      );

      gsap.fromTo(
        '.gsap-marquee-right',
        { xPercent: -24 },
        {
          xPercent: 4,
          ease: 'none',
          scrollTrigger: {
            trigger: '.gsap-marquee-wrap',
            start: 'top bottom',
            end: 'bottom top',
            scrub: 0.8
          }
        }
      );

      gsap.from('.gsap-bento-item', {
        y: 34,
        opacity: 0,
        duration: 0.75,
        stagger: 0.12,
        ease: 'power2.out',
        clearProps: 'transform',
        scrollTrigger: {
          trigger: '.gsap-bento-section',
          start: 'top 84%',
          once: true
        }
      });

      gsap.utils.toArray('.gsap-reveal-block').forEach((el) => {
        gsap.from(el, {
          y: 36,
          opacity: 0,
          duration: 0.75,
          ease: 'power2.out',
          clearProps: 'transform',
          scrollTrigger: {
            trigger: el,
            start: 'top 85%',
            once: true
          }
        });
      });

      gsap.from('.gsap-corridor-grid-item', {
        y: 28,
        opacity: 0,
        duration: 0.65,
        stagger: 0.08,
        ease: 'power2.out',
        clearProps: 'transform',
        scrollTrigger: {
          trigger: '.gsap-corridor-grid',
          start: 'top 85%',
          once: true
        }
      });

      gsap.utils.toArray('.gsap-stat-counter').forEach((el) => {
        const target = Number(el.getAttribute('data-target')) || 0;
        const suffix = el.getAttribute('data-suffix') || '';
        const obj = { val: 0 };

        gsap.to(obj, {
          val: target,
          duration: 1.6,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: '.gsap-stats-banner',
            start: 'top 85%',
            once: true
          },
          onUpdate: () => {
            el.textContent = `${Math.round(obj.val).toLocaleString('en-IN')}${suffix}`;
          }
        });
      });
    }, pageRef);

    return () => ctx.revert();
  }, []);

  function handleSwapHeroStations() {
    const prev = heroOrigin;
    setHeroOrigin(heroDest);
    setHeroDest(prev);
  }

  function handleHeroSubmit(e) {
    e.preventDefault();
    if (searchMode === 'FLIGHT_BUS') {
      onLaunchFlightBus();
      return;
    }
    onLaunchSearch({
      origin: heroOrigin,
      destination: heroDest,
      travelDate: selectedDateIso,
      preferredTab: searchMode
    });
  }

  function handlePrevCorridors() {
    setCarouselOffset((prev) => (prev === 0 ? TRENDING_CORRIDORS.length - 4 : prev - 1));
  }

  function handleNextCorridors() {
    setCarouselOffset((prev) => (prev + 1 >= TRENDING_CORRIDORS.length - 3 ? 0 : prev + 1));
  }

  const displayedCorridors = showAllCorridors
    ? TRENDING_CORRIDORS
    : TRENDING_CORRIDORS.slice(carouselOffset, carouselOffset + 4);

  const filteredFaqs =
    faqCategory === 'All'
      ? FAQ_ITEMS
      : FAQ_ITEMS.filter((item) => item.category === faqCategory);

  const activeDirectory =
    ROUTE_DIRECTORY_TABS.find((t) => t.id === directoryTab) || ROUTE_DIRECTORY_TABS[0];

  return (
    <div ref={pageRef} className="flex-1 flex flex-col bg-[#F8F9FA] overflow-x-clip">
      {/* 1. Dual-Aspect Hero Banner (Dedicated Mobile Photo + Dedicated Widescreen Laptop/Monitor Banner) */}
      <section
        aria-label="Hero banner"
        className="gsap-hero-section relative w-full min-h-[320px] sm:min-h-[370px] lg:min-h-[420px] 2xl:min-h-[470px] overflow-hidden bg-[#111827] flex items-center"
      >
        {/* Mobile & Foldable Cover Image (< 768px) */}
        {!mobileHeroFailed && (
          <img
            src={HERO_MOBILE_IMAGE_URL}
            alt="Indian express train journey at twilight"
            referrerPolicy="no-referrer"
            onError={() => setMobileHeroFailed(true)}
            className="gsap-hero-parallax md:hidden absolute inset-0 w-full h-[116%] -top-[8%] object-cover object-center opacity-80 will-change-transform"
          />
        )}

        {/* Laptop, Tablet & Ultrawide Monitor 21:9 Panoramic Image (>= 768px) */}
        {!laptopHeroFailed ? (
          <img
            src={HERO_LAPTOP_IMAGE_URL}
            alt="Panoramic twilight Indian Railways express train"
            onError={() => setLaptopHeroFailed(true)}
            className="gsap-hero-parallax hidden md:block absolute inset-0 w-full h-[116%] -top-[8%] object-cover object-right opacity-95 will-change-transform"
          />
        ) : (
          !mobileHeroFailed && (
            <img
              src={HERO_MOBILE_IMAGE_URL}
              alt="Indian express train journey at twilight"
              referrerPolicy="no-referrer"
              className="gsap-hero-parallax hidden md:block absolute inset-0 w-full h-[116%] -top-[8%] object-cover object-center opacity-75 will-change-transform"
            />
          )
        )}

        {/* Scrim: Dark Jet-Black on Left for Text Readability, Clear on Right so Laptop Train Glows */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#09090B]/95 via-[#111827]/72 md:via-[#111827]/55 to-[#111827]/15" />

        <div className="relative z-10 max-w-7xl 2xl:max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-20 sm:pb-24 lg:pb-28">
          <div className="max-w-xl lg:max-w-2xl flex flex-col gap-2.5 sm:gap-3.5 items-start">
            <span className="gsap-hero-stagger inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-zinc-200 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider">
              <span className="w-2 h-2 rounded-full bg-[#F97316] shrink-0" />
              <span>Pan-India Multi-Modal Travel Rescue</span>
            </span>

            <h1
              className="gsap-hero-stagger font-bold text-white tracking-[-0.6px] leading-[1.14]"
              style={{
                fontFamily: '"Red Hat Display", sans-serif',
                fontSize: 'clamp(1.625rem, 3.5vw, 2.85rem)'
              }}
            >
              Where Indian Railways Meets Intercity Buses &amp; Flights
            </h1>

            <p className="gsap-hero-stagger text-xs sm:text-sm lg:text-base leading-relaxed text-zinc-200 max-w-lg lg:max-w-xl">
              Skip the IRCTC waitlist gamble across 8,500+ stations with confirmed train + bus
              stitches and +40m safety buffers.
            </p>
          </div>
        </div>
      </section>

      {/* 2. Floating White Search Card + Public PNR Rescue Radar Overlapping Hero */}
      <div className="gsap-search-dock max-w-7xl 2xl:max-w-[1440px] w-full mx-auto px-3 sm:px-6 lg:px-8 -mt-14 sm:-mt-20 relative z-20 space-y-3 sm:space-y-4">
        <section
          aria-label="Multi-modal rescue search"
          className="bg-white border border-zinc-200 rounded-2xl sm:rounded-3xl shadow-xl p-3.5 sm:p-5 lg:p-6 flex flex-col gap-3.5"
        >
          {/* Mode Tabs Row */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-zinc-200 pb-2.5">
            <div
              role="tablist"
              aria-label="Search modes"
              className="flex items-center gap-3 sm:gap-5 overflow-x-auto max-w-full pb-0.5"
            >
              {[
                { id: 'STITCHED_RESCUE', label: 'Rail + Bus Rescue', Icon: Path },
                { id: 'DIRECT_RAIL', label: 'Trains', Icon: Train },
                { id: 'DIRECT_BUS', label: 'Buses', Icon: Bus },
                { id: 'FLIGHT_BUS', label: 'Flight + Bus', Icon: AirplaneTilt }
              ].map((tab) => {
                const isActive = searchMode === tab.id;
                const TabIcon = tab.Icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setSearchMode(tab.id)}
                    className={`inline-flex items-center gap-1.5 pb-1.5 border-b-2 text-xs font-bold whitespace-nowrap transition cursor-pointer shrink-0 ${
                      isActive
                        ? 'border-[#F97316] text-[#F97316]'
                        : 'border-transparent text-zinc-500 hover:text-[#111827]'
                    }`}
                  >
                    <TabIcon weight={isActive ? 'fill' : 'regular'} className="w-4 h-4 shrink-0" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <span className="text-xs text-zinc-500 font-medium hidden lg:inline">
              India&apos;s Fastest Multi-Modal Rescue Engine
            </span>
          </div>

          {/* Horizontal Search Bar */}
          <form
            onSubmit={handleHeroSubmit}
            className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
          >
            <div className="md:col-span-12 xl:col-span-6 grid grid-cols-1 sm:grid-cols-11 gap-2 items-end">
              <div className="sm:col-span-5">
                <StationInput
                  label="Leaving From"
                  value={heroOrigin}
                  onSelect={setHeroOrigin}
                  placeholder="Station or code (CVP, TEN)..."
                />
              </div>

              <div className="sm:col-span-1 flex justify-center py-0.5 sm:pb-1">
                <button
                  type="button"
                  onClick={handleSwapHeroStations}
                  aria-label="Swap origin and destination"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#F97316] hover:bg-[#EA580C] text-white shadow-sm active:scale-95 transition cursor-pointer"
                >
                  <ArrowsLeftRight weight="bold" className="w-4 h-4 rotate-90 sm:rotate-0" />
                </button>
              </div>

              <div className="sm:col-span-5">
                <StationInput
                  label="Going To"
                  value={heroDest}
                  onSelect={setHeroDest}
                  placeholder="Destination (SBC, MS)..."
                />
              </div>
            </div>

            <div className="md:col-span-8 xl:col-span-4">
              <ThemeDatePicker
                value={selectedDateIso}
                minDate={todayIso}
                onChange={setSelectedDateIso}
                label="Date of Journey"
                showQuickChips
              />
            </div>

            <div className="md:col-span-4 xl:col-span-2">
              <button
                type="submit"
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-1.5 bg-[#F97316] hover:bg-[#EA580C] text-white px-4 py-3 rounded-xl text-sm font-bold shadow-sm active:scale-[0.98] transition cursor-pointer"
              >
                <MagnifyingGlass weight="bold" className="w-4 h-4" />
                <span>Search</span>
              </button>
            </div>
          </form>
        </section>

        {/* Public PNR Waitlist Rescue Radar — works with zero sign-in */}
        <PnrRescueRadar onRescuePnr={onLaunchSearch} />
      </div>

      {/* Kinetic Scroll-Scrubbed Text Marquee Strip */}
      <div
        aria-hidden="true"
        className="gsap-marquee-wrap mt-7 sm:mt-8 py-3 sm:py-3.5 bg-[#111827] border-y border-zinc-800 overflow-hidden select-none space-y-1.5"
      >
        <div
          className="gsap-marquee-left flex items-center gap-6 sm:gap-8 whitespace-nowrap text-[11px] sm:text-sm font-bold tracking-wider uppercase text-white will-change-transform"
          style={{ fontFamily: '"Red Hat Display", sans-serif' }}
        >
          <span>IRCTC LIVE PRS AVAILABILITY</span>
          <span className="text-[#F97316]">✦</span>
          <span>ABHIBUS CONFIRMED SLEEPER &amp; SEATER</span>
          <span className="text-[#F97316]">✦</span>
          <span>+40 MIN TRANSFER SAFETY CUSHION</span>
          <span className="text-[#F97316]">✦</span>
          <span>BIDIRECTIONAL FLIGHT + FEEDER BUS</span>
          <span className="text-[#F97316]">✦</span>
          <span>ONE-CLICK WHATSAPP &amp; PDF BOARDING CARD</span>
          <span className="text-[#F97316]">✦</span>
          <span>IRCTC LIVE PRS AVAILABILITY</span>
          <span className="text-[#F97316]">✦</span>
          <span>ABHIBUS CONFIRMED SLEEPER &amp; SEATER</span>
        </div>

        <div
          className="gsap-marquee-right flex items-center gap-6 sm:gap-8 whitespace-nowrap text-[10px] sm:text-[11px] font-semibold tracking-widest uppercase text-zinc-400 will-change-transform"
          style={{ fontFamily: '"Spline Sans Mono", monospace' }}
        >
          <span>TIRUNELVELI ⇄ CHENNAI</span>
          <span className="text-[#F97316]">•</span>
          <span>KOVILPATTI ⇄ BENGALURU</span>
          <span className="text-[#F97316]">•</span>
          <span>MADURAI (IXM) ⇄ CHENNAI (MAA)</span>
          <span className="text-[#F97316]">•</span>
          <span>MUMBAI ⇄ GOA MADGAON</span>
          <span className="text-[#F97316]">•</span>
          <span>NEW DELHI ⇄ CHANDIGARH</span>
          <span className="text-[#F97316]">•</span>
          <span>HOWRAH ⇄ NEW JALPAIGURI</span>
          <span className="text-[#F97316]">•</span>
          <span>TIRUNELVELI ⇄ CHENNAI</span>
        </div>
      </div>

      {/* Main Content Below Search Card */}
      <main className="flex-1 max-w-7xl 2xl:max-w-[1440px] w-full mx-auto px-3 sm:px-6 lg:px-8 py-7 sm:py-9 flex flex-col gap-8 sm:gap-10">
        {/* 3. Asymmetric 6 + 6 Bento Row: Live Rescue Preview + Stats & Trending Corridors */}
        <section
          aria-label="Live rescue preview and trending corridors"
          className="gsap-bento-section grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-stretch"
        >
          {/* Left (6 cols): Interactive Combined Rescue Timeline Card */}
          <div className="gsap-bento-item lg:col-span-6 bg-white border border-zinc-200 rounded-2xl p-4 sm:p-6 shadow-xs flex flex-col justify-between gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <h2
                  className="text-sm sm:text-lg font-bold text-[#111827] leading-snug"
                  style={{ fontFamily: '"Red Hat Display", sans-serif' }}
                >
                  CVP → MDU → SBC · Train + AC Sleeper Stitch
                </h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Live multi-modal junction preview
                </p>
              </div>

              <span
                className="px-3 py-1 rounded-lg bg-[#FFF7ED] border border-[#FED7AA] text-sm font-bold text-[#EA580C] tabular-nums shrink-0"
                style={{ fontFamily: '"Spline Sans Mono", monospace' }}
              >
                ₹920
              </span>
            </div>

            <div className="inline-flex self-start items-center gap-1 bg-zinc-100 p-1 rounded-xl border border-zinc-200 max-w-full overflow-x-auto">
              {[
                { id: 'combined', label: 'Combined Rescue' },
                { id: 'train', label: 'Train' },
                { id: 'bus', label: 'Bus' }
              ].map((tab) => {
                const isActive = previewMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setPreviewMode(tab.id)}
                    className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                      isActive
                        ? 'bg-[#111827] text-white shadow-2xs'
                        : 'text-zinc-600 hover:text-[#111827]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {previewMode === 'combined' && (
              <div className="space-y-3 pt-1">
                <div className="flex items-start gap-3 p-3 sm:p-3.5 rounded-xl bg-zinc-50 border border-zinc-200">
                  <span className="w-8 h-8 rounded-lg bg-[#111827] text-white flex items-center justify-center shrink-0 mt-0.5">
                    <Train weight="fill" className="w-4 h-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[#111827]">12632 Nellai Exp</span>
                      <span className="px-2 py-0.5 rounded-md bg-[#111827] text-white text-[10px] font-bold">
                        Train
                      </span>
                    </div>
                    <div
                      className="text-xs font-bold text-[#EA580C] mt-0.5"
                      style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                    >
                      3A AVL 9
                    </div>
                    <div
                      className="text-xs text-zinc-600 mt-0.5 tabular-nums"
                      style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                    >
                      19:22 CVP → 20:45 MDU
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 pl-3 sm:pl-4">
                  <PersonSimpleWalk weight="bold" className="w-4 h-4 text-zinc-500 shrink-0" />
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#ECFDF5] border border-emerald-200 text-xs font-bold text-[#059669]">
                    +40m Transfer Cushion
                  </span>
                </div>

                <div className="flex items-start gap-3 p-3 sm:p-3.5 rounded-xl bg-zinc-50 border border-zinc-200">
                  <span className="w-8 h-8 rounded-lg bg-[#FFF7ED] text-[#F97316] border border-[#FED7AA] flex items-center justify-center shrink-0 mt-0.5">
                    <Bus weight="fill" className="w-4 h-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[#111827]">KPN AC Sleeper</span>
                      <span className="px-2 py-0.5 rounded-md bg-[#F97316] text-white text-[10px] font-bold">
                        Bus
                      </span>
                    </div>
                    <div
                      className="text-xs font-bold text-[#059669] mt-0.5"
                      style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                    >
                      AVL 11
                    </div>
                    <div
                      className="text-xs text-zinc-600 mt-0.5 tabular-nums"
                      style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                    >
                      21:25 MDU → 05:30 BLR
                    </div>
                  </div>
                </div>
              </div>
            )}

            {previewMode === 'train' && (
              <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-4 flex flex-wrap sm:flex-nowrap items-center justify-between gap-4">
                <div>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-[#111827] text-white text-xs font-bold mb-1.5">
                    IRCTC Live PRS
                  </span>
                  <h3 className="text-base font-bold text-[#111827]">
                    12632 Nellai Superfast Express
                  </h3>
                  <p
                    className="text-xs text-zinc-600 tabular-nums mt-0.5"
                    style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                  >
                    19:22 Kovilpatti (CVP) → 20:45 Madurai Jn (MDU)
                  </p>
                </div>
                <div className="text-left sm:text-right shrink-0">
                  <span className="inline-block px-3 py-1 rounded-full bg-[#ECFDF5] text-[#059669] text-xs font-bold mb-1">
                    3A AVL 9
                  </span>
                  <p
                    className="text-lg font-bold text-[#111827] tabular-nums"
                    style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                  >
                    ₹340
                  </p>
                </div>
              </div>
            )}

            {previewMode === 'bus' && (
              <div className="bg-zinc-50 border border-zinc-200 rounded-xl p-4 flex flex-wrap sm:flex-nowrap items-center justify-between gap-4">
                <div>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-[#F97316] text-white text-xs font-bold mb-1.5">
                    AbhiBus Verified
                  </span>
                  <h3 className="text-base font-bold text-[#111827]">
                    KPN Travels Volvo AC Sleeper
                  </h3>
                  <p
                    className="text-xs text-zinc-600 tabular-nums mt-0.5"
                    style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                  >
                    21:25 Madurai Mattuthavani → 05:30 (+1d) BLR
                  </p>
                </div>
                <div className="text-left sm:text-right shrink-0">
                  <span className="inline-block px-3 py-1 rounded-full bg-[#ECFDF5] text-[#059669] text-xs font-bold mb-1">
                    AVL 11 Berths
                  </span>
                  <p
                    className="text-lg font-bold text-[#111827] tabular-nums"
                    style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                  >
                    ₹580
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Right (6 cols): 3 Bento Stat Cards + Compact Trending Corridors Grid */}
          <div className="gsap-bento-item lg:col-span-6 flex flex-col justify-between gap-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
              <div className="bg-white border border-zinc-200 rounded-2xl p-3.5 sm:p-4 shadow-xs flex items-center sm:flex-col sm:items-start xl:flex-row xl:items-center gap-3">
                <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#FFF7ED] text-[#F97316] border border-[#FED7AA] shrink-0">
                  <Train weight="duotone" className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <div
                    className="text-base sm:text-lg font-bold text-[#111827] tabular-nums leading-tight"
                    style={{ fontFamily: '"Red Hat Display", sans-serif' }}
                  >
                    8,500+
                  </div>
                  <div className="text-xs font-medium text-zinc-500 mt-0.5 leading-snug">
                    Indian Railways Stations
                  </div>
                </div>
              </div>

              <div className="bg-white border border-zinc-200 rounded-2xl p-3.5 sm:p-4 shadow-xs flex items-center sm:flex-col sm:items-start xl:flex-row xl:items-center gap-3">
                <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#FFF7ED] text-[#F97316] border border-[#FED7AA] shrink-0">
                  <AirplaneTilt weight="duotone" className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <div
                    className="text-base sm:text-lg font-bold text-[#111827] tabular-nums leading-tight"
                    style={{ fontFamily: '"Red Hat Display", sans-serif' }}
                  >
                    25+
                  </div>
                  <div className="text-xs font-medium text-zinc-500 mt-0.5 leading-snug">
                    Gateway Airports
                  </div>
                </div>
              </div>

              <div className="bg-white border border-zinc-200 rounded-2xl p-3.5 sm:p-4 shadow-xs flex items-center sm:flex-col sm:items-start xl:flex-row xl:items-center gap-3">
                <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#FFF7ED] text-[#F97316] border border-[#FED7AA] shrink-0">
                  <ArrowsClockwise weight="bold" className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <div
                    className="text-base sm:text-lg font-bold text-[#111827] tabular-nums leading-tight"
                    style={{ fontFamily: '"Red Hat Display", sans-serif' }}
                  >
                    100%
                  </div>
                  <div className="text-xs font-medium text-zinc-500 mt-0.5 leading-snug">
                    Live PRS &amp; Bus Sync
                  </div>
                </div>
              </div>
            </div>

            {/* Trending Rescue Corridors Mini-Slider */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2
                  className="text-base font-bold text-[#111827]"
                  style={{ fontFamily: '"Red Hat Display", sans-serif' }}
                >
                  Trending Rescue Corridors
                </h2>

                {!showAllCorridors && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handlePrevCorridors}
                      aria-label="Previous corridors"
                      className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-white border border-zinc-200 text-[#111827] hover:border-[#F97316] transition cursor-pointer"
                    >
                      <CaretLeft weight="bold" className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={handleNextCorridors}
                      aria-label="Next corridors"
                      className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-white border border-zinc-200 text-[#111827] hover:border-[#F97316] transition cursor-pointer"
                    >
                      <CaretRight weight="bold" className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 min-[360px]:grid-cols-2 sm:grid-cols-4 gap-2.5 items-stretch">
                {displayedCorridors.slice(0, 4).map((card) => (
                  <CorridorPhotoCard
                    key={card.id}
                    card={card}
                    onSelect={() =>
                      onLaunchSearch({
                        origin: card.origin,
                        destination: card.destination,
                        travelDate: selectedDateIso,
                        preferredTab: 'STITCHED_RESCUE'
                      })
                    }
                  />
                ))}
              </div>
            </div>

            {/* Google Sign-In / Quick Launch Strip */}
            <div className="bg-white border border-zinc-200 rounded-2xl p-3.5 shadow-xs flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
              <div className="flex flex-col min-w-0">
                <span className="text-xs font-bold text-[#111827]">
                  {user
                    ? `Welcome back, ${user.displayName?.split(' ')[0] || 'Traveler'}`
                    : 'Unlock Live IRCTC, AbhiBus & Flight Search'}
                </span>
                <span className="text-[11px] text-zinc-500">
                  {user
                    ? 'Tab-scoped session active · Saved journeys synced'
                    : 'One-click Google sign-in with automatic tab-close logout'}
                </span>
              </div>

              {user ? (
                <button
                  type="button"
                  onClick={() =>
                    onLaunchSearch({
                      origin: heroOrigin,
                      destination: heroDest,
                      travelDate: selectedDateIso,
                      preferredTab: 'STITCHED_RESCUE'
                    })
                  }
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 bg-[#111827] hover:bg-black text-white px-3.5 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer shrink-0"
                >
                  <CheckCircle weight="fill" className="w-4 h-4 text-[#F97316]" />
                  <span>Open Rescue Search</span>
                  <ArrowRight weight="bold" className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={signingIn}
                  onClick={onGoogleSignIn}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-[#111827] hover:bg-black text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-xs transition cursor-pointer shrink-0 disabled:opacity-60"
                >
                  <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#EA4335"
                      d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.7 14.8 1 12 1 7.4 1 3.5 3.6 1.6 7.4l3.7 2.8C6.2 7.2 8.9 5 12 5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.6l3.7 2.9c2.2-2 3.7-5 3.7-8.7z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.3 14.8c-.2-.8-.4-1.6-.4-2.8s.2-2 .4-2.8L1.6 6.4C.6 8.2 0 10.1 0 12s.6 3.8 1.6 5.6l3.7-2.8z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3.1 0-5.8-2.1-6.7-5l-3.7 2.8C3.5 20.4 7.4 23 12 23z"
                    />
                  </svg>
                  <span>{signingIn ? 'Signing in...' : 'Continue with Google'}</span>
                </button>
              )}
            </div>
          </div>
        </section>

        {/* 4. Jet-Black & Orange RailRoad Assured Strip */}
        <section
          aria-label="RailRoad Travel Assurance"
          className="gsap-reveal-block rounded-2xl sm:rounded-3xl bg-gradient-to-r from-[#09090B] via-[#18181B] to-[#EA580C] p-5 sm:p-7 text-white shadow-lg space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4">
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
              <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-[#F97316]/20 border border-[#F97316]/50 text-[#FDBA74] text-xs font-extrabold tracking-wide">
                <ShieldCheck weight="fill" className="w-4 h-4 text-[#F97316]" />
                <span>RailRoad Assured</span>
              </span>
              <h2
                className="text-lg sm:text-2xl font-bold text-white"
                style={{ fontFamily: '"Red Hat Display", sans-serif' }}
              >
                Travel without waitlist anxiety.
              </h2>
            </div>

            <button
              type="button"
              onClick={() =>
                onLaunchSearch({
                  origin: heroOrigin,
                  destination: heroDest,
                  travelDate: selectedDateIso,
                  preferredTab: 'STITCHED_RESCUE'
                })
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white text-[#111827] hover:bg-zinc-100 text-xs font-bold transition cursor-pointer"
            >
              <span>Explore Rescue Routes</span>
              <ArrowRight weight="bold" className="w-3.5 h-3.5 text-[#F97316]" />
            </button>
          </div>

          <div className="rounded-2xl bg-white text-[#111827] overflow-hidden shadow-inner">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-zinc-200 p-4 sm:p-5">
              <div className="flex flex-col items-center text-center px-3 py-3 sm:py-2 gap-1.5">
                <span className="w-10 h-10 rounded-xl bg-[#FFF7ED] text-[#F97316] flex items-center justify-center">
                  <Sparkle weight="duotone" className="w-5 h-5" />
                </span>
                <span className="text-xs text-zinc-500">Train WL / Regret?</span>
                <span className="text-sm font-extrabold text-[#111827]">
                  Instant Junction Stitch
                </span>
              </div>

              <div className="flex flex-col items-center text-center px-3 py-3 sm:py-2 gap-1.5">
                <span className="w-10 h-10 rounded-xl bg-[#ECFDF5] text-[#059669] flex items-center justify-center">
                  <ClockCountdown weight="duotone" className="w-5 h-5" />
                </span>
                <span className="text-xs text-zinc-500">Tight transfer connection?</span>
                <span className="text-sm font-extrabold text-[#111827]">
                  +40m Verified Cushion
                </span>
              </div>

              <div className="flex flex-col items-center text-center px-3 py-3 sm:py-2 gap-1.5">
                <span className="w-10 h-10 rounded-xl bg-zinc-100 text-[#111827] flex items-center justify-center">
                  <ArrowsClockwise weight="duotone" className="w-5 h-5" />
                </span>
                <span className="text-xs text-zinc-500">Changing seat counts?</span>
                <span className="text-sm font-extrabold text-[#111827]">
                  45s Live PRS &amp; Bus Sync
                </span>
              </div>

              <div className="flex flex-col items-center text-center px-3 py-3 sm:py-2 gap-1.5">
                <span className="w-10 h-10 rounded-xl bg-[#FFF7ED] text-[#EA580C] flex items-center justify-center">
                  <WhatsappLogo weight="duotone" className="w-5 h-5" />
                </span>
                <span className="text-xs text-zinc-500">Coordinating family pickup?</span>
                <span className="text-sm font-extrabold text-[#111827]">
                  1-Click WhatsApp &amp; PDF
                </span>
              </div>
            </div>

            <div className="bg-zinc-100 border-t border-zinc-200 px-4 sm:px-5 py-2.5 text-center text-xs text-zinc-600">
              Direct official handoff to <strong className="text-[#111827]">IRCTC NGet</strong>,{' '}
              <strong className="text-[#111827]">AbhiBus</strong>, and{' '}
              <strong className="text-[#111827]">Google Flights</strong> with zero platform markup.
            </div>
          </div>
        </section>

        {/* 5. Expandable All-Corridors Photo Grid */}
        <section aria-label="All rescue corridors" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2
                className="text-lg sm:text-2xl font-bold text-[#111827]"
                style={{ fontFamily: '"Red Hat Display", sans-serif' }}
              >
                Popular Multi-Modal Rescue Corridors
              </h2>
              <p className="text-xs sm:text-sm text-zinc-500">
                Click any destination card to launch live trains, buses &amp; stitches for{' '}
                <strong className="text-[#111827]">{formatStitchDate(selectedDateIso)}</strong>
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowAllCorridors((prev) => !prev)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-zinc-200 hover:border-[#F97316] text-xs font-bold text-[#111827] hover:text-[#F97316] shadow-2xs transition cursor-pointer"
            >
              <span>{showAllCorridors ? 'Show compact view' : 'View all 8 corridors'}</span>
              <CaretDown
                weight="bold"
                className={`w-3.5 h-3.5 transition-transform ${showAllCorridors ? 'rotate-180' : ''}`}
              />
            </button>
          </div>

          <div className="gsap-corridor-grid grid grid-cols-1 min-[380px]:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4 items-stretch">
            {(showAllCorridors ? TRENDING_CORRIDORS : TRENDING_CORRIDORS.slice(0, 4)).map(
              (card) => (
                <div key={`grid_${card.id}`} className="gsap-corridor-grid-item">
                  <CorridorPhotoCard
                    card={card}
                    onSelect={() =>
                      onLaunchSearch({
                        origin: card.origin,
                        destination: card.destination,
                        travelDate: selectedDateIso,
                        preferredTab: 'STITCHED_RESCUE'
                      })
                    }
                  />
                </div>
              )
            )}
          </div>
        </section>

        {/* 6. Alternating Travel Guides & Multi-Modal Class Directory */}
        <section aria-label="How RailRoad works" className="space-y-5 sm:space-y-6">
          <div className="gsap-reveal-block bg-white border border-zinc-200 rounded-2xl sm:rounded-3xl p-5 sm:p-8 shadow-xs grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-7 space-y-3">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFF7ED] text-[#C2410C] border border-[#FED7AA] text-xs font-bold">
                Smart Multi-Modal Stitching
              </span>
              <h2
                className="text-lg sm:text-2xl font-bold text-[#111827]"
                style={{ fontFamily: '"Red Hat Display", sans-serif' }}
              >
                Unified Indian Railways, Intercity Bus &amp; Airport Connections
              </h2>
              <p className="text-xs sm:text-sm text-zinc-600 leading-relaxed">
                Checking IRCTC, AbhiBus, and flight portals separately wastes valuable minutes when
                seats are selling out. RailRoad evaluates live PRS availability across{' '}
                <strong className="text-[#111827]">8,500+ stations</strong> and pairs short feeder
                trains or gateway flights with confirmed intercity buses in a single timeline.
              </p>
              <p className="text-xs sm:text-sm text-zinc-600 leading-relaxed">
                Every stitched option displays exact station-to-bus-stand transfer cushions,
                overnight date rollovers, and one-click boarding cards ready for WhatsApp or PDF
                export.
              </p>
            </div>

            <div className="lg:col-span-5 bg-zinc-50 border border-zinc-200 rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between text-xs font-bold text-[#111827]">
                <span>3-Step Rescue Pipeline</span>
                <span className="px-2 py-0.5 rounded bg-[#ECFDF5] text-[#059669]">Pareto Ranked</span>
              </div>
              {[
                {
                  step: '01',
                  title: 'Scan Direct Trains & Buses',
                  desc: 'Checks live 1A–2S classes and AC/Sleeper bus seats simultaneously.'
                },
                {
                  step: '02',
                  title: 'Stitch Regional Junction Hubs',
                  desc: 'Pairs feeder trains or gateway airports with onward buses (+40m buffer).'
                },
                {
                  step: '03',
                  title: 'Share & Book Directly',
                  desc: 'Export PDF/WhatsApp itinerary and jump straight to official checkout.'
                }
              ].map((item) => (
                <div
                  key={item.step}
                  className="flex items-start gap-3 p-3 rounded-xl bg-white border border-zinc-200"
                >
                  <span
                    className="px-2 py-1 rounded-lg bg-[#111827] text-[#F97316] text-xs font-bold shrink-0"
                    style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                  >
                    {item.step}
                  </span>
                  <div>
                    <div className="text-xs font-bold text-[#111827]">{item.title}</div>
                    <div className="text-[11px] text-zinc-500 mt-0.5">{item.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="gsap-reveal-block bg-white border border-zinc-200 rounded-2xl sm:rounded-3xl p-5 sm:p-8 shadow-xs grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-5 order-2 lg:order-1 bg-gradient-to-br from-[#FFF7ED] via-zinc-50 to-white border border-zinc-200 rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-[#111827]">
                <Ticket weight="duotone" className="w-4 h-4 text-[#F97316]" />
                <span>Supported Quotas &amp; Coach Categories</span>
              </div>
              <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-2.5 text-xs">
                <div className="p-3 rounded-xl bg-white border border-zinc-200">
                  <div className="font-bold text-[#111827]">General &amp; Tatkal</div>
                  <div className="text-[11px] text-zinc-500 mt-0.5">
                    Live GN, TQ, LD &amp; SS seat status checks
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-white border border-zinc-200">
                  <div className="font-bold text-[#111827]">AC &amp; Sleeper Coaches</div>
                  <div className="text-[11px] text-zinc-500 mt-0.5">
                    1A, 2A, 3A, 3E, CC, SL &amp; 2S fares
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-white border border-zinc-200">
                  <div className="font-bold text-[#111827]">Private &amp; State Buses</div>
                  <div className="text-[11px] text-zinc-500 mt-0.5">
                    Volvo Multi-Axle, AC Sleeper &amp; RTC
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-white border border-zinc-200">
                  <div className="font-bold text-[#111827]">Airport Feeder Links</div>
                  <div className="text-[11px] text-zinc-500 mt-0.5">
                    IXM, MAA, BLR, TRV &amp; 20+ hubs
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 order-1 lg:order-2 space-y-4">
              <h2
                className="text-lg sm:text-2xl font-bold text-[#111827]"
                style={{ fontFamily: '"Red Hat Display", sans-serif' }}
              >
                Every Coach Class &amp; Intercity Fleet in One View
              </h2>
              <p className="text-xs sm:text-sm text-zinc-600 leading-relaxed">
                Whether you prefer an overnight 3-Tier AC berth, an Executive Chair Car, or a Volvo
                Multi-Axle Sleeper bus for the final leg home, filter across every supported travel
                category:
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#111827]">
                <ul className="space-y-2">
                  {COACH_TYPES_LEFT.map((item) => (
                    <li key={item} className="flex items-center gap-2 font-medium">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#F97316] shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
                <ul className="space-y-2">
                  {COACH_TYPES_RIGHT.map((item) => (
                    <li key={item} className="flex items-center gap-2 font-medium">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#111827] shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <div className="gsap-reveal-block bg-white border border-zinc-200 rounded-2xl sm:rounded-3xl p-5 sm:p-8 shadow-xs grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-7 space-y-3">
              <h2
                className="text-lg sm:text-2xl font-bold text-[#111827]"
                style={{ fontFamily: '"Red Hat Display", sans-serif' }}
              >
                Built for Last-Hour Bookings &amp; Weekend Homecomings
              </h2>
              <ul className="space-y-2 text-xs sm:text-sm text-zinc-600">
                <li className="flex items-start gap-2">
                  <CheckCircle weight="fill" className="w-4 h-4 text-[#F97316] shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-[#111827]">Beat Festive &amp; Weekend Rush:</strong>{' '}
                    Automatically discover split-leg alternatives when direct trains hit Regret or
                    heavy WL.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle weight="fill" className="w-4 h-4 text-[#F97316] shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-[#111827]">Round-Trip Flight + Bus Bundles:</strong>{' '}
                    Pair outbound feeder buses with return airport drop-offs in a single combined
                    fare view.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle weight="fill" className="w-4 h-4 text-[#F97316] shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-[#111827]">Tab-Isolated Privacy:</strong> Your Google
                    account session stays strictly scoped to your active browser tab.
                  </span>
                </li>
              </ul>
            </div>

            <div className="lg:col-span-5 bg-zinc-50 border border-zinc-200 rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4">
              <div className="space-y-1">
                <span className="text-xs font-bold uppercase tracking-wider text-[#F97316]">
                  Airport-to-Hometown Connector
                </span>
                <h3
                  className="text-base sm:text-lg font-bold text-[#111827]"
                  style={{ fontFamily: '"Red Hat Display", sans-serif' }}
                >
                  Tirunelveli ⇄ Madurai (IXM) ⇄ Chennai
                </h3>
                <p className="text-xs text-zinc-500">
                  Catch early morning flights from Madurai or Trivandrum with timed overnight
                  AbhiBus feeders.
                </p>
              </div>
              <button
                type="button"
                onClick={onLaunchFlightBus}
                className="w-full py-2.5 px-4 rounded-xl bg-[#111827] hover:bg-black text-white text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <AirplaneTilt weight="fill" className="w-4 h-4 text-[#F97316]" />
                <span>Launch Flight + Bus Connector</span>
              </button>
            </div>
          </div>
        </section>

        {/* 7. Categorized Interactive FAQ Accordion */}
        <section aria-label="Frequently Asked Questions" className="gsap-reveal-block space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2
              className="text-lg sm:text-2xl font-bold text-[#111827]"
              style={{ fontFamily: '"Red Hat Display", sans-serif' }}
            >
              Multi-Modal Travel Rescue FAQ&apos;s
            </h2>

            <div className="flex items-center gap-2 overflow-x-auto max-w-full pb-1">
              {['All', 'General', 'Waitlist Rescue', 'Flight + Bus', 'Sharing & Accounts'].map(
                (cat) => {
                  const isActive = faqCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        setFaqCategory(cat);
                        setOpenFaqIdx(0);
                      }}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition cursor-pointer shrink-0 ${
                        isActive
                          ? 'bg-[#111827] text-white'
                          : 'bg-white text-zinc-600 border border-zinc-200 hover:border-[#F97316] hover:text-[#111827]'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                }
              )}
            </div>
          </div>

          <div className="bg-white border border-zinc-200 rounded-2xl divide-y divide-zinc-200 overflow-hidden shadow-2xs">
            {filteredFaqs.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div key={item.q} className="p-4 sm:p-5">
                  <button
                    type="button"
                    onClick={() => setOpenFaqIdx(isOpen ? -1 : idx)}
                    className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
                  >
                    <span className="text-xs sm:text-sm font-bold text-[#111827]">{item.q}</span>
                    <CaretDown
                      weight="bold"
                      className={`w-4 h-4 text-[#F97316] shrink-0 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <p className="mt-2.5 text-xs sm:text-sm text-zinc-600 leading-relaxed">
                      {item.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* 8. High-Contrast Jet-Black & Orange Network Metrics Banner */}
        <section
          aria-label="RailRoad network scale"
          className="gsap-stats-banner rounded-2xl sm:rounded-3xl bg-[#111827] text-white px-5 sm:px-6 py-7 sm:py-8 shadow-md relative overflow-hidden"
        >
          <div className="pointer-events-none absolute -left-8 -top-8 w-28 h-28 rounded-full bg-[#F97316]/35 blur-xl" />
          <div className="pointer-events-none absolute -right-8 -bottom-8 w-28 h-28 rounded-full bg-[#F97316]/25 blur-xl" />

          <div className="relative grid grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6 text-center">
            <div>
              <div className="text-[11px] sm:text-xs text-zinc-400 font-medium">
                Railway stations covered
              </div>
              <div
                data-target="8500"
                data-suffix="+"
                className="gsap-stat-counter text-xl sm:text-3xl font-bold text-white mt-1 tabular-nums"
                style={{ fontFamily: '"Red Hat Display", sans-serif' }}
              >
                8,500+
              </div>
            </div>
            <div>
              <div className="text-[11px] sm:text-xs text-zinc-400 font-medium">
                Intercity bus corridors
              </div>
              <div
                data-target="1200"
                data-suffix="+"
                className="gsap-stat-counter text-xl sm:text-3xl font-bold text-white mt-1 tabular-nums"
                style={{ fontFamily: '"Red Hat Display", sans-serif' }}
              >
                1,200+
              </div>
            </div>
            <div>
              <div className="text-[11px] sm:text-xs text-zinc-400 font-medium">
                Gateway airport hubs
              </div>
              <div
                data-target="25"
                data-suffix="+"
                className="gsap-stat-counter text-xl sm:text-3xl font-bold text-white mt-1 tabular-nums"
                style={{ fontFamily: '"Red Hat Display", sans-serif' }}
              >
                25+
              </div>
            </div>
            <div>
              <div className="text-[11px] sm:text-xs text-zinc-400 font-medium">
                Live seat &amp; fare refresh
              </div>
              <div
                data-target="45"
                data-suffix=" sec"
                className="gsap-stat-counter text-xl sm:text-3xl font-bold text-[#F97316] mt-1 tabular-nums"
                style={{ fontFamily: '"Red Hat Display", sans-serif' }}
              >
                45 sec
              </div>
            </div>
          </div>
        </section>

        {/* 9. Tabbed Quick-Launch Route Directory */}
        <section
          aria-label="Quick launch route directory"
          className="gsap-reveal-block bg-white border border-zinc-200 rounded-2xl p-4 sm:p-6 shadow-2xs space-y-4"
        >
          <div className="flex items-center gap-2 border-b border-zinc-200 pb-3 overflow-x-auto">
            {ROUTE_DIRECTORY_TABS.map((tab) => {
              const isActive = directoryTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setDirectoryTab(tab.id)}
                  className={`px-3.5 sm:px-4 py-2 rounded-lg text-xs font-bold whitespace-nowrap transition cursor-pointer shrink-0 ${
                    isActive
                      ? 'bg-[#FFF7ED] text-[#C2410C] border-b-2 border-[#F97316]'
                      : 'text-zinc-600 hover:text-[#111827] hover:bg-zinc-100'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-2.5 text-xs">
            {activeDirectory.routes.map((rt) => (
              <button
                key={rt.label}
                type="button"
                onClick={() =>
                  onLaunchSearch({
                    origin: rt.origin,
                    destination: rt.destination,
                    travelDate: selectedDateIso,
                    preferredTab: 'STITCHED_RESCUE'
                  })
                }
                className="text-left py-2 px-2.5 rounded-lg text-zinc-600 hover:text-[#F97316] hover:bg-[#FFF7ED] font-medium transition cursor-pointer truncate"
              >
                {rt.label}
              </button>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}