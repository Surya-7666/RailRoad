import {
  BookmarkSimple,
  Trash,
  X,
  Clock,
  SpinnerGap
} from '@phosphor-icons/react';

function formatMinutes(mins) {
  const total = Number(mins) || 0;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

export default function BookingsDrawer({
  isOpen,
  onClose,
  loadingSaved,
  savedTrips,
  onRemoveSavedTrip
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs">
      <div className="w-full max-w-md bg-white h-full shadow-2xl border-l border-zinc-200 flex flex-col animate-slide-in">
        <div className="px-5 py-4 border-b border-zinc-200 flex items-center justify-between bg-gradient-to-r from-[#09090B] via-[#111827] to-[#EA580C] text-white">
          <div className="flex items-center gap-2">
            <BookmarkSimple weight="fill" className="w-4 h-4 text-[#F97316]" />
            <h3
              className="text-sm font-bold"
              style={{ fontFamily: '"Red Hat Display", sans-serif' }}
            >
              My Saved Rescue Bookings
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bookings drawer"
            className="p-1.5 rounded-lg hover:bg-white/15 transition cursor-pointer"
          >
            <X weight="bold" className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {loadingSaved ? (
            <div className="py-12 flex justify-center">
              <SpinnerGap weight="bold" className="w-6 h-6 text-[#F97316] animate-spin" />
            </div>
          ) : savedTrips.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-sm font-bold text-[#111827]">No saved bookings yet</p>
              <p className="text-xs text-zinc-500">
                Click <strong>Save</strong> on any route card to bookmark it here.
              </p>
            </div>
          ) : (
            savedTrips.map((trip) => (
              <div
                key={trip._id}
                className="p-4 rounded-2xl border border-zinc-200 bg-zinc-50 hover:border-[#F97316] transition space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-[#111827] text-white">
                      {trip.tier.replace(/_/g, ' ')}
                    </span>
                    <div className="text-sm font-bold text-[#111827] mt-1.5">
                      {trip.originName} ({trip.originCode}) → {trip.destinationName} (
                      {trip.destinationCode})
                    </div>
                    <div className="text-xs text-zinc-500 flex items-center gap-2 mt-0.5">
                      <span>Date: {trip.travelDate}</span>
                      <span>•</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock weight="bold" className="w-3 h-3 text-[#F97316]" />
                        {formatMinutes(trip.totalDurationMinutes)}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onRemoveSavedTrip(trip._id)}
                    title="Delete Saved Trip"
                    className="p-1.5 rounded-lg text-zinc-500 hover:text-red-600 hover:bg-red-50 transition cursor-pointer"
                  >
                    <Trash weight="bold" className="w-4 h-4" />
                  </button>
                </div>

                <div className="pt-2 border-t border-zinc-200 flex items-center justify-between text-xs">
                  <span className="font-semibold text-zinc-600">
                    {trip.transferHub?.stationName
                      ? `Via ${trip.transferHub.stationName}`
                      : `${trip.legs?.length || 1} leg(s)`}
                  </span>
                  <span
                    className="text-sm font-bold text-[#F97316] tabular-nums"
                    style={{ fontFamily: '"Spline Sans Mono", monospace' }}
                  >
                    ₹{Number(trip.totalFareInr || 0).toLocaleString('en-IN')}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}