import { useEffect } from 'react';
import { X } from '@phosphor-icons/react';
import PnrRescueRadar from './PnrRescueRadar';

export default function PnrRadarModal({ isOpen, onClose, onRescuePnr }) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="PNR Waitlist Rescue Radar"
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#09090B]/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 animate-fade-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl relative"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close PNR Radar"
          className="absolute -top-3 -right-2 sm:-top-3.5 sm:-right-3.5 z-10 w-8 h-8 rounded-full bg-[#111827] hover:bg-black text-white border border-zinc-700 shadow-md flex items-center justify-center cursor-pointer transition"
        >
          <X weight="bold" className="w-4 h-4" />
        </button>

        <PnrRescueRadar
          onRescuePnr={(payload) => {
            onClose();
            onRescuePnr?.(payload);
          }}
        />
      </div>
    </div>
  );
}