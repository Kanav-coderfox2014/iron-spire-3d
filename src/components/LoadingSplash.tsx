import React, { useEffect, useState } from 'react';
import { LOADING_TIPS, LOCKER_EXTRAS } from '../game/catalog';

interface LoadingSplashProps {
  visible: boolean;
  loadingScreenId?: string;
}

export const LoadingSplash: React.FC<LoadingSplashProps> = ({ visible, loadingScreenId }) => {
  const [progress, setProgress] = useState(14);
  const [tipIndex, setTipIndex] = useState(0);

  const screenDef =
    LOCKER_EXTRAS.find((i) => i.id === loadingScreenId && i.category === 'loading_screen') ??
    null;

  useEffect(() => {
    if (!visible) return;
    setProgress(16);
    setTipIndex(Math.floor(Math.random() * LOADING_TIPS.length));
    const timer = window.setInterval(() => {
      setProgress((prev) => (prev >= 98 ? 98 : prev + Math.max(4, Math.round((100 - prev) * 0.28))));
    }, 110);
    return () => window.clearInterval(timer);
  }, [visible]);

  if (!visible) return null;

  const primaryTint = screenDef?.color ?? '#38BDF8';
  const secondaryTint = screenDef?.secondaryColor ?? '#A855F7';

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col justify-between bg-[#081229] text-white overflow-hidden select-none"
      role="status"
      aria-label="Loading Fortnite Battle Royale"
    >
      {/* Epic sunlit Battle Royale sky & equipped Loading Screen backdrop */}
      <div className="absolute inset-0 pointer-events-none">
        <div
          className="absolute inset-0"
          style={{
            background: `radial-gradient(circle at 75% 24%, ${primaryTint}66, transparent 48%), radial-gradient(circle at 22% 80%, ${secondaryTint}55, transparent 54%), linear-gradient(155deg, #061332 0%, #0F2B6B 52%, #07122B 100%)`,
          }}
        />
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'repeating-linear-gradient(115deg, rgba(255,255,255,0.08) 0px, rgba(255,255,255,0.08) 2px, transparent 2px, transparent 36px)',
          }}
        />
      </div>

      {/* Top Tag */}
      <div className="relative z-10 flex items-center justify-between px-6 sm:px-10 pt-6">
        <div className="inline-flex items-center gap-2.5 bg-[#0D1E47]/90 border border-sky-400/35 px-3.5 py-1.5 rounded-lg">
          <span className="h-2.5 w-2.5 rounded-full bg-[#FACC15] animate-pulse" />
          <span className="font-mono-tabular text-[11px] font-bold tracking-widest uppercase text-sky-200">
            Battle Bus · Connecting To Island
          </span>
        </div>
        <span className="font-mono-tabular text-xs text-sky-200/80 uppercase tracking-widest">
          Zero Build · Battle Royale · Reload
        </span>
      </div>

      {/* Center Fortnite Title */}
      <div className="relative z-10 px-6 sm:px-12 my-auto">
        <div className="max-w-3xl">
          <div className="inline-block bg-[#FACC15] text-[#09132B] px-3.5 py-0.5 rounded fn-skew font-display text-sm sm:text-base font-extrabold tracking-widest uppercase mb-3">
            <span className="inline-block fn-unskew">Battle Royale</span>
          </div>
          <h1 className="font-display text-6xl sm:text-8xl font-black italic tracking-wider uppercase leading-[0.9] drop-shadow-[0_12px_28px_rgba(0,0,0,0.65)]">
            <span className="text-white">FORT</span>
            <span className="text-[#FACC15]">NITE</span>
          </h1>
          <p className="mt-3 text-sm sm:text-base text-sky-100/90 max-w-xl font-medium">
            Drop from the Battle Bus, crack open Gold Chests, build cover in mid-air, and outlast every rival inside the closing Storm.
          </p>
        </div>
      </div>

      {/* Bottom Tip & Progress Bar */}
      <div className="relative z-10 px-6 sm:px-10 pb-8 space-y-3">
        <div className="rounded-xl border border-sky-400/30 bg-[#0A193C]/90 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <span className="text-[11px] font-mono-tabular uppercase tracking-widest text-[#FACC15] font-bold block">
              Island Tip
            </span>
            <p className="text-xs sm:text-sm text-sky-100 mt-0.5">{LOADING_TIPS[tipIndex]}</p>
          </div>
          <span className="font-mono-tabular text-sm font-bold text-[#FACC15] shrink-0">
            {progress}%
          </span>
        </div>

        <div className="h-2.5 w-full rounded-full bg-[#061029] border border-sky-400/30 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#38BDF8] via-[#60A5FA] to-[#FACC15] transition-all duration-150"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </div>
  );
};
