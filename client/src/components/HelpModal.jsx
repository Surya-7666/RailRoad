import { useEffect } from 'react';
import {
  Question,
  ShieldCheck,
  X,
  Sparkle,
  Repeat,
  FilePdf
} from '@phosphor-icons/react';

export default function HelpModal({ isOpen, onClose }) {
  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(e) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/55 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="railroad-help-title"
        className="w-full max-w-lg max-h-[90dvh] flex flex-col rounded-2xl sm:rounded-3xl bg-white border border-zinc-200 shadow-2xl overflow-hidden animate-slide-in"
      >
        {/* Jet-Black & Orange Header */}
        <div className="px-4 sm:px-5 py-4 border-b border-zinc-800 flex items-center justify-between bg-[#111827] text-white shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-[#F97316]/15 border border-[#F97316]/40 flex items-center justify-center shrink-0">
              <Question weight="fill" className="w-4 h-4 text-[#F97316]" />
            </span>
            <h3
              id="railroad-help-title"
              className="text-sm sm:text-base font-bold truncate"
              style={{ fontFamily: '"Red Hat Display", sans-serif' }}
            >
              RailRoad Travel &amp; Account Guide
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close help modal"
            className="p-1.5 rounded-full text-zinc-300 hover:text-white hover:bg-white/10 transition cursor-pointer shrink-0"
          >
            <X weight="bold" className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto text-xs text-zinc-600 leading-relaxed">
          <div className="p-3.5 rounded-2xl bg-[#FFF7ED] border border-[#FED7AA] space-y-1.5">
            <div className="font-bold text-[#C2410C] flex items-center gap-1.5">
              <ShieldCheck weight="fill" className="w-4 h-4 text-[#059669] shrink-0" />
              <span>Tab-Scoped Session Security</span>
            </div>
            <p className="text-[#111827]">
              Your Google login is isolated to your active browser tab and automatically clears when
              you close the tab or leave it inactive.
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-zinc-50 border border-zinc-200/80 space-y-1.5">
            <div className="font-bold text-[#111827] flex items-center gap-1.5">
              <Sparkle weight="fill" className="w-4 h-4 text-[#F97316] shrink-0" />
              <span>1. Rail + Bus Junction Rescue</span>
            </div>
            <p>
              When direct IRCTC trains are waitlisted, RailRoad pairs a confirmed feeder train to a
              major corridor hub with a live AbhiBus connection—verified with a minimum transfer
              safety buffer.
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-zinc-50 border border-zinc-200/80 space-y-1.5">
            <div className="font-bold text-[#111827] flex items-center gap-1.5">
              <Repeat weight="bold" className="w-4 h-4 text-[#F97316] shrink-0" />
              <span>2. Round-Trip Flight + Bus Bundle</span>
            </div>
            <p>
              Toggle <strong>Round-Trip Rescue</strong> in Flight + Bus to pair your outbound
              feeder or onward bus + flight with the mirrored return journey and view the combined
              round-trip fare.
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-zinc-50 border border-zinc-200/80 space-y-1.5">
            <div className="font-bold text-[#111827] flex items-center gap-1.5">
              <FilePdf weight="fill" className="w-4 h-4 text-[#F97316] shrink-0" />
              <span>3. Share Plan (WhatsApp &amp; PDF Boarding Card)</span>
            </div>
            <p>
              Click <strong>Share Plan</strong> on any route card to send an emoji-formatted
              itinerary on WhatsApp or export a printable A4 PDF Boarding Card.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}