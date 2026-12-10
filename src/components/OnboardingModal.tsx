import React, { useState } from 'react';
import { DEFAULT_LOADOUT } from '../game/catalog';
import { BodyFrame, FighterLoadout } from '../game/types';
import { FighterPreview3D } from './FighterPreview3D';

interface OnboardingModalProps {
  initialCallsign: string;
  initialBirthYear: number;
  initialFrame: BodyFrame;
  onSubmit: (data: { callsign: string; birthYear: number; frame: BodyFrame }) => void;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  initialCallsign,
  initialBirthYear,
  initialFrame,
  onSubmit,
}) => {
  const [callsign, setCallsign] = useState(initialCallsign || 'STRIKER_01');
  const [birthYear, setBirthYear] = useState(String(initialBirthYear || 2002));
  const [frame, setFrame] = useState<BodyFrame>(initialFrame);
  const [error, setError] = useState('');

  const previewLoadout: FighterLoadout = {
    ...DEFAULT_LOADOUT,
    frame,
    armorId: 'valkyrie_titanium',
    chassisColor: frame === 'girl' ? '#1D4ED8' : '#3B4252',
    coreColor: frame === 'girl' ? '#38BDF8' : '#F59E0B',
  };

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = callsign.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '');
    const yr = Number(birthYear);
    if (trimmed.length < 2) {
      setError('Enter a callsign with at least 2 alphanumeric characters.');
      return;
    }
    if (!Number.isFinite(yr) || yr < 1930 || yr > 2022) {
      setError('Enter a valid Year of Birth between 1930 and 2022.');
      return;
    }
    onSubmit({ callsign: trimmed.slice(0, 16), birthYear: yr, frame });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboard-heading"
    >
      <div className="animate-modal-enter w-full max-w-3xl rounded-xl border border-amber-500/30 bg-[#12161F] shadow-2xl overflow-hidden">
        <div className="grid grid-cols-1 md:grid-cols-12">
          {/* Left: Live 3D Frame Preview */}
          <div className="md:col-span-5 bg-[#0D1017] p-5 flex flex-col justify-between border-b md:border-b-0 md:border-r border-white/10">
            <div>
              <p className="text-xs font-mono-tabular uppercase tracking-widest text-amber-400">
                Rig Chassis Preview
              </p>
              <h3 className="font-display text-2xl font-bold text-white mt-0.5">
                {frame === 'boy' ? 'Boy Frame · Heavy Chassis' : 'Girl Frame · Valkyrie Chassis'}
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                {frame === 'boy'
                  ? 'Broader squared chest, heavy shoulder pauldrons, and reinforced greaves.'
                  : 'Tapered hourglass waist, V-collar cutout, flared hip tasset, winged visor, and angled pauldrons.'}
              </p>
            </div>

            <div className="my-3">
              <FighterPreview3D loadout={previewLoadout} view="front" pose="idle" height={250} />
            </div>

            <div className="flex items-center justify-between text-xs text-slate-400 border-t border-white/10 pt-3">
              <span>Live Tag Preview</span>
              <span className="font-mono-tabular font-semibold text-amber-400">
                [{callsign.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '') || 'STRIKER_01'}]
              </span>
            </div>
          </div>

          {/* Right: Registration Form */}
          <form onSubmit={handleConfirm} className="md:col-span-7 p-6 flex flex-col justify-between gap-4">
            <div>
              <h2 id="onboard-heading" className="font-display text-3xl font-extrabold text-white tracking-wide">
                CREATE YOUR IRON SPIRE ACCOUNT
              </h2>
              <p className="text-sm text-slate-400 mt-1">
                Register your combatant callsign and choose your 3D frame. You can switch Boy/Girl frames anytime in the Rig Workshop.
              </p>

              <div className="mt-5 space-y-4">
                <div>
                  <label htmlFor="onboard-callsign" className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                    1. Account Name / Callsign
                  </label>
                  <input
                    id="onboard-callsign"
                    type="text"
                    maxLength={16}
                    value={callsign}
                    onChange={(e) => {
                      setCallsign(e.target.value);
                      setError('');
                    }}
                    placeholder="STRIKER_01"
                    className="w-full rounded-lg border border-white/15 bg-[#0B0D11] px-3.5 py-2.5 text-sm font-mono-tabular text-white focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="onboard-birthyear" className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                    2. Year of Birth
                  </label>
                  <input
                    id="onboard-birthyear"
                    type="number"
                    min={1930}
                    max={2022}
                    value={birthYear}
                    onChange={(e) => {
                      setBirthYear(e.target.value);
                      setError('');
                    }}
                    className="w-full rounded-lg border border-white/15 bg-[#0B0D11] px-3.5 py-2.5 text-sm font-mono-tabular text-white focus:border-amber-500 focus:outline-none"
                  />
                </div>

                <div>
                  <span className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                    3. Body Shape / Frame
                  </span>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setFrame('boy')}
                      className={`rounded-lg border px-3.5 py-3 text-left transition-colors ${
                        frame === 'boy'
                          ? 'border-amber-500 bg-amber-500/15 text-white'
                          : 'border-white/10 bg-[#0B0D11] text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <div className="font-display text-lg font-bold">Boy Frame</div>
                      <div className="text-xs text-slate-400">Squared chest &amp; pauldrons</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setFrame('girl')}
                      className={`rounded-lg border px-3.5 py-3 text-left transition-colors ${
                        frame === 'girl'
                          ? 'border-sky-400 bg-sky-400/15 text-white'
                          : 'border-white/10 bg-[#0B0D11] text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <div className="font-display text-lg font-bold">Girl Frame</div>
                      <div className="text-xs text-slate-400">Tapered waist &amp; winged visor</div>
                    </button>
                  </div>
                </div>
              </div>

              {error && (
                <p className="mt-3 text-xs font-medium text-red-400" role="alert">
                  {error}
                </p>
              )}
            </div>

            <button
              type="submit"
              className="w-full rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0D11] font-display text-xl font-extrabold py-3 tracking-wide transition-colors cursor-pointer"
            >
              DEPLOY &amp; START AI TUTORIAL
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
