import {
  ArrowsLeftRight,
  MagnifyingGlass,
  Train,
  Bus,
  Sparkle,
  MapPin,
  SpinnerGap,
  SlidersHorizontal,
  WarningCircle,
  ArrowsClockwise
} from '@phosphor-icons/react';
import StationInput from './StationInput';
import ThemeDatePicker from './ThemeDatePicker';
import RouteCard from './RouteCard';

const POPULAR_CORRIDORS = [
  {
    label: 'Tirunelveli → Chennai',
    origin: { code: 'TEN', name: 'Tirunelveli Jn', city: 'Tirunelveli' },
    destination: { code: 'MS', name: 'Chennai Egmore', city: 'Chennai' }
  },
  {
    label: 'Kovilpatti → Bengaluru',
    origin: { code: 'CVP', name: 'Kovilpatti', city: 'Kovilpatti' },
    destination: { code: 'SBC', name: 'KSR Bengaluru City Jn', city: 'Bengaluru' }
  },
  {
    label: 'New Delhi → Chandigarh',
    origin: { code: 'NDLS', name: 'New Delhi', city: 'New Delhi' },
    destination: { code: 'CDG', name: 'Chandigarh Jn', city: 'Chandigarh' }
  },
  {
    label: 'Mumbai → Goa (Madgaon)',
    origin: { code: 'CSMT', name: 'Chhatrapati Shivaji Maharaj Terminus', city: 'Mumbai' },
    destination: { code: 'MAO', name: 'Madgaon Jn', city: 'Margao' }
  },
  {
    label: 'Howrah → New Jalpaiguri',
    origin: { code: 'HWH', name: 'Howrah Jn', city: 'Kolkata' },
    destination: { code: 'NJP', name: 'New Jalpaiguri Jn', city: 'Siliguri' }
  }
];

export default function TrainBusSearchPage({
  origin,
  setOrigin,
  destination,
  setDestination,
  travelDate,
  setTravelDate,
  onSwapStations,
  onSubmit,
  onQuickCorridor,
  loading,
  streamingProgress,
  syncingLive,
  onSyncLive,
  error,
  results,
  activeTab,
  onSelectTab,
  coachFilter,
  setCoachFilter,
  stitchedList,
  directRailList,
  directBusList,
  visibleRoutes,
  user,
  onRequireAuth,
  onTripSaved
}) {
  const todayIso = new Date().toISOString().split('T')[0];

  return (
    <main className="flex-1 animate-slide-in">
      {/* Jet-Black & Twilight Orange Header + Floating Search Card */}
      <section className="bg-gradient-to-b from-[#09090B] via-[#111827] to-[#F8F9FA] pt-5 sm:pt-7 pb-7 sm:pb-9 px-3 sm:px-6 lg:px-8">
        <div className="max-w-7xl 2xl:max-w-[1440px] mx-auto">
          <form
            onSubmit={onSubmit}
            className="bg-white rounded-2xl sm:rounded-3xl shadow-xl border border-zinc-200 p-4 sm:p-6 space-y-4"
          >
            {/* Responsive 12-Col Grid: Stacked on Mobile/Fold Cover, 2-Row on Tablet, Single-Row on xl Laptop/Monitor */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div className="md:col-span-12 xl:col-span-6 grid grid-cols-1 sm:grid-cols-11 gap-2 items-end">
                <div className="sm:col-span-5">
                  <StationInput
                    label="From Station (Any Town or Junction)"
                    value={origin}
                    onSelect={setOrigin}
                    placeholder="Station name or code (TEN, CVP, NDLS)..."
                  />
                </div>

                <div className="sm:col-span-1 flex justify-center py-0.5 sm:pb-1">
                  <button
                    type="button"
                    onClick={onSwapStations}
                    title="Swap Origin and Destination"
                    aria-label="Swap Origin and Destination"
                    className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#F97316] hover:bg-[#EA580C] text-white shadow-sm active:scale-95 transition cursor-pointer"
                  >
                    <ArrowsLeftRight weight="bold" className="w-4 h-4 rotate-90 sm:rotate-0" />
                  </button>
                </div>

                <div className="sm:col-span-5">
                  <StationInput
                    label="To Station (Any Destination in India)"
                    value={destination}
                    onSelect={setDestination}
                    placeholder="Destination station or city..."
                  />
                </div>
              </div>

              <div className="md:col-span-7 xl:col-span-3">
                <ThemeDatePicker
                  value={travelDate}
                  minDate={todayIso}
                  onChange={setTravelDate}
                  label="Journey Date"
                  showQuickChips={false}
                />
              </div>

              <div className="md:col-span-5 xl:col-span-3">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#F97316] hover:bg-[#EA580C] disabled:opacity-60 text-white font-bold text-sm shadow-sm active:scale-[0.98] transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  {loading ? (
                    <>
                      <SpinnerGap weight="bold" className="w-4 h-4 animate-spin" />
                      <span>Stitching Live Routes...</span>
                    </>
                  ) : (
                    <>
                      <MagnifyingGlass weight="bold" className="w-4 h-4" />
                      <span>Find Rescue Routes</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Quick Corridors */}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-zinc-100 text-xs">
              <span className="font-bold text-zinc-500">Quick Corridors:</span>
              {POPULAR_CORRIDORS.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => onQuickCorridor(item)}
                  className="px-3 py-1 rounded-full bg-[#FFF7ED] hover:bg-[#F97316] text-[#C2410C] hover:text-white border border-[#FED7AA] font-semibold transition cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </form>
        </div>
      </section>

      {/* Results & Filters */}
      <div className="max-w-7xl 2xl:max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 pb-16 space-y-5 sm:space-y-6">
        {error && (
          <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs sm:text-sm flex items-center gap-2.5">
            <WarningCircle weight="fill" className="w-5 h-5 text-red-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {results && (
          <>
            {/* Corridor Telemetry & Live Sync Bar */}
            <div className="bg-white rounded-2xl border border-zinc-200 p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3 text-xs shadow-2xs">
              <div className="flex flex-wrap items-center gap-2 text-zinc-600">
                <MapPin weight="fill" className="w-4 h-4 text-[#F97316] shrink-0" />
                <span>
                  <strong className="text-[#111827]">
                    {results.origin?.name} ({results.origin?.code})
                  </strong>{' '}
                  →{' '}
                  <strong className="text-[#111827]">
                    {results.destination?.name} ({results.destination?.code})
                  </strong>
                </span>
                <span className="text-zinc-300 hidden sm:inline">|</span>
                <span>
                  Corridor Junctions:{' '}
                  <strong
                    className="text-[#EA580C]"
                    style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                  >
                    {(results.meta?.corridorHubCodes || []).join(', ') || 'None'}
                  </strong>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#ECFDF5] border border-emerald-200 font-bold text-[#059669]">
                  <span className="w-2 h-2 rounded-full bg-[#059669] animate-pulse" />
                  <span>
                    {streamingProgress
                      ? 'Streaming A–Z Live...'
                      : syncingLive
                        ? 'Syncing Live Seats...'
                        : 'Live Auto-Sync (45s)'}
                  </span>
                </span>

                <span
                  className="px-2.5 py-1 rounded-full bg-zinc-100 font-bold text-zinc-600"
                  style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                >
                  Cache: {results.cacheStatus}
                </span>

                <span className="px-2.5 py-1 rounded-full bg-[#FFF7ED] border border-[#FED7AA] font-bold text-[#C2410C]">
                  {results.meta?.rawStitchedCount || 0} combinations →{' '}
                  {results.meta?.paretoCount || 0} Pareto-optimal
                </span>

                <button
                  type="button"
                  disabled={syncingLive || streamingProgress}
                  onClick={onSyncLive}
                  title="Refresh live fares and seat counts across all visible trains & buses"
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#111827] hover:bg-black text-white font-bold transition cursor-pointer disabled:opacity-60"
                >
                  <ArrowsClockwise
                    weight="bold"
                    className={`w-3.5 h-3.5 text-[#F97316] ${syncingLive ? 'animate-spin' : ''}`}
                  />
                  <span>{syncingLive ? 'Refreshing...' : 'Refresh Live'}</span>
                </button>
              </div>
            </div>

            {/* Mode Tabs & Class Filter Pills */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => onSelectTab('STITCHED_RESCUE')}
                  className={`px-4 py-2.5 rounded-full text-xs sm:text-sm font-bold flex items-center gap-2 whitespace-nowrap transition cursor-pointer shrink-0 ${
                    activeTab === 'STITCHED_RESCUE'
                      ? 'bg-[#F97316] text-white shadow-sm'
                      : 'bg-white text-[#111827] border border-zinc-200 hover:border-[#F97316]'
                  }`}
                >
                  <Sparkle weight="fill" className="w-4 h-4" />
                  <span>Rail + Bus Rescue</span>
                  <span
                    className={`px-2 py-0.5 text-xs rounded-full ${
                      activeTab === 'STITCHED_RESCUE'
                        ? 'bg-black/20 text-white'
                        : 'bg-zinc-100 text-[#111827]'
                    }`}
                    style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                  >
                    {stitchedList.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onSelectTab('DIRECT_RAIL')}
                  className={`px-4 py-2.5 rounded-full text-xs sm:text-sm font-bold flex items-center gap-2 whitespace-nowrap transition cursor-pointer shrink-0 ${
                    activeTab === 'DIRECT_RAIL'
                      ? 'bg-[#111827] text-white shadow-sm'
                      : 'bg-white text-[#111827] border border-zinc-200 hover:border-[#111827]'
                  }`}
                >
                  <Train
                    weight="duotone"
                    className={`w-4 h-4 ${
                      activeTab === 'DIRECT_RAIL' ? 'text-[#F97316]' : 'text-zinc-600'
                    }`}
                  />
                  <span>Direct Trains</span>
                  <span
                    className={`px-2 py-0.5 text-xs rounded-full ${
                      activeTab === 'DIRECT_RAIL'
                        ? 'bg-white/15 text-white'
                        : 'bg-zinc-100 text-[#111827]'
                    }`}
                    style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                  >
                    {directRailList.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onSelectTab('DIRECT_BUS')}
                  className={`px-4 py-2.5 rounded-full text-xs sm:text-sm font-bold flex items-center gap-2 whitespace-nowrap transition cursor-pointer shrink-0 ${
                    activeTab === 'DIRECT_BUS'
                      ? 'bg-[#111827] text-white shadow-sm'
                      : 'bg-white text-[#111827] border border-zinc-200 hover:border-[#F97316]'
                  }`}
                >
                  <Bus weight="duotone" className="w-4 h-4 text-[#F97316]" />
                  <span>Direct Buses</span>
                  <span
                    className={`px-2 py-0.5 text-xs rounded-full ${
                      activeTab === 'DIRECT_BUS'
                        ? 'bg-white/15 text-white'
                        : 'bg-zinc-100 text-[#111827]'
                    }`}
                    style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                  >
                    {directBusList.length}
                  </span>
                </button>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                <SlidersHorizontal weight="bold" className="w-4 h-4 text-[#F97316] mr-1 shrink-0" />
                {[
                  { id: 'ALL', label: 'All Classes' },
                  { id: 'AC', label: 'AC (1A/2A/3A/CC/AC Bus)' },
                  { id: 'SLEEPER', label: 'Sleeper' },
                  { id: 'SEATER', label: 'Seater' },
                  { id: 'NON_AC', label: 'Non-AC Bus' }
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setCoachFilter(f.id)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition cursor-pointer shrink-0 ${
                      coachFilter === f.id
                        ? 'bg-[#111827] text-white'
                        : 'bg-white text-zinc-600 border border-zinc-200 hover:border-[#F97316] hover:text-[#111827]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Route Cards List */}
            {visibleRoutes.length > 0 ? (
              <div className="space-y-4">
                {visibleRoutes.map((route, idx) => (
                  <RouteCard
                    key={route.id}
                    route={route}
                    origin={results.origin}
                    destination={results.destination}
                    travelDate={results.travelDate}
                    user={user}
                    onRequireAuth={onRequireAuth}
                    onTripSaved={onTripSaved}
                    isTopPick={activeTab === 'STITCHED_RESCUE' && idx === 0}
                  />
                ))}
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-zinc-200 p-8 sm:p-10 text-center space-y-2">
                <p className="text-base font-bold text-[#111827]">
                  {streamingProgress
                    ? 'Streaming live train & bus inventory...'
                    : 'No routes match this tab or class filter'}
                </p>
                <p className="text-xs sm:text-sm text-zinc-500">
                  Switch between <strong>Rail + Bus Rescue</strong>,{' '}
                  <strong>Direct Trains</strong>, or <strong>Direct Buses</strong>, or reset the
                  filter to <strong>All Classes</strong>.
                </p>
              </div>
            )}
          </>
        )}

        {!results && !loading && (
          <div className="bg-white rounded-2xl border border-zinc-200 p-8 sm:p-10 text-center space-y-2">
            <h2
              className="text-lg font-bold text-[#111827]"
              style={{ fontFamily: '"Red Hat Display", sans-serif' }}
            >
              Search Any Corridor Across India
            </h2>
            <p className="text-xs sm:text-sm text-zinc-500 max-w-xl mx-auto">
              Enter any origin and destination station above and click{' '}
              <strong className="text-[#F97316]">Find Rescue Routes</strong> to check live IRCTC
              PRS availability and stitched bus connections.
            </p>
          </div>
        )}
      </div>
    </main>
  );
}