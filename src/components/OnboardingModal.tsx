import React, { useState } from 'react';
import { Crosshair, Play } from 'lucide-react';
import { DEFAULT_LOADOUT, getSkinDef } from '../game/catalog';
import { FighterPreview3D } from './FighterPreview3D';

interface OnboardingModalProps {
  initialCallsign: string;
  onSubmit: (data: { callsign: string }) => void;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  initialCallsign,
  onSubmit,
}) => {
  const [callsign, setCallsign] = useState(
    initialCallsign || `JONESY_${Math.floor(10 + Math.random() * 89)}`,
  );

  const defaultSkin = getSkinDef('jonesy_default');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      callsign: callsign.trim().toUpperCase().slice(0, 16) || 'JONESY_01',
    });
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#061029]/92 p-2.5 sm:p-4 overflow-y-auto overscroll-contain touch-pan-y"
      role="dialog"
      aria-modal="true"
      aria-label="Enter Fortnite Island"
    >
      <form
        onSubmit={handleSubmit}
        className="animate-modal-enter w-full max-w-2xl max-h-[95vh] overflow-y-auto my-auto rounded-2xl border-2 border-sky-400/50 bg-gradient-to-br from-[#0E245E] to-[#081229] shadow-[0_24px_80px_rgba(0,0,0,0.85)]"
      >
        <div className="grid grid-cols-1 md:grid-cols-12">
          {/* Left: Default Jonesy 3D Pedestal */}
          <div className="md:col-span-5 bg-[#09183F] border-b md:border-b-0 md:border-r border-sky-400/25 p-3 sm:p-5 flex flex-col items-center justify-between">
            <div className="w-full flex items-center justify-between">
              <span className="text-[11px] font-mono-tabular uppercase tracking-widest text-[#FACC15] font-bold">
                Default Recruit
              </span>
              <span className="rounded bg-sky-500/20 border border-sky-400/35 px-2 py-0.5 text-[10px] font-bold uppercase text-sky-200">
                Standard Issue
              </span>
            </div>

            <div className="scale-75 sm:scale-100 origin-center -my-6 sm:my-0">
              <FighterPreview3D loadout={DEFAULT_LOADOUT} width={220} height={240} />
            </div>

            <div className="w-full text-center pt-1.5 sm:pt-2 border-t border-sky-400/20">
              <div className="font-display text-xl sm:text-2xl font-black italic text-white uppercase">
                {defaultSkin.name}
              </div>
              <p className="text-[10px] sm:text-[11px] text-sky-200/85 mt-0.5">{defaultSkin.desc}</p>
            </div>
          </div>

          {/* Right: Player Name Input */}
          <div className="md:col-span-7 p-4 sm:p-7 flex flex-col justify-between space-y-3 sm:space-y-5">
            <div>
              <div className="inline-flex items-center gap-2 rounded bg-[#FACC15] px-2.5 py-0.5 text-[#09132B] font-display text-xs font-black uppercase tracking-wider mb-1.5 sm:mb-2">
                <Crosshair className="w-3.5 h-3.5" />
                Fortnite · Battle Royale
              </div>
              <h2 className="font-display text-2xl sm:text-4xl font-black italic uppercase tracking-wide text-white leading-none">
                Choose Your Display Name
              </h2>
              <p className="mt-1.5 sm:mt-2 text-xs sm:text-sm text-sky-200/90 leading-relaxed">
                Every player drops onto the Island as Jonesy with a Pickaxe. Unlock full Skins and Pickaxes in the Battle Pass or Item Shop.
              </p>

              <div className="mt-3 sm:mt-5">
                <label className="block text-xs font-mono-tabular uppercase tracking-widest text-sky-200 font-bold mb-1">
                  Player Name
                </label>
                <input
                  type="text"
                  maxLength={16}
                  required
                  value={callsign}
                  onChange={(e) => setCallsign(e.target.value)}
                  placeholder="JONESY_01"
                  className="w-full rounded-xl border-2 border-sky-400/40 bg-[#07122D] px-3.5 py-2.5 sm:px-4 sm:py-3 font-display text-xl sm:text-2xl font-bold uppercase tracking-wider text-white placeholder:text-sky-400/40 focus:border-[#FACC15] focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full rounded-xl bg-[#FACC15] hover:bg-[#FDE047] text-[#09132B] font-display text-xl sm:text-2xl font-black italic uppercase tracking-wider py-3 sm:py-3.5 shadow-[0_8px_24px_rgba(250,204,21,0.35)] flex items-center justify-center gap-2.5 cursor-pointer transition-colors touch-manipulation"
            >
              <Play className="w-5 h-5 fill-current" />
              Drop Into The Lobby
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
