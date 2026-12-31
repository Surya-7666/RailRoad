export default function Footer() {
  return (
    <footer className="border-t border-zinc-200 bg-white py-5 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl 2xl:max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-500">
        <div className="flex items-center gap-3">
          <img src="/logo.png" alt="RailRoad" className="h-7 w-auto object-contain" />
          <span>· Pan-India Multi-Modal Travel Rescue Engine</span>
        </div>
        <div className="font-medium text-zinc-600">
          Live Indian Railways PRS, Flights &amp; Intercity Bus Inventory
        </div>
      </div>
    </footer>
  );
}