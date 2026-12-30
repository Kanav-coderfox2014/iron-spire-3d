import React from 'react';
import { BuildShape, GunId, HealItemId, HotbarItem, RarityTier } from '../game/types';

export function getRarityTileGradient(rarity: RarityTier, empty = false): string {
  if (empty) return 'linear-gradient(135deg, rgba(12, 24, 54, 0.72) 0%, rgba(7, 16, 38, 0.85) 100%)';
  switch (rarity) {
    case 'mythic':
      return 'linear-gradient(145deg, #FEF08A 0%, #F59E0B 48%, #B45309 100%)';
    case 'legendary':
      return 'linear-gradient(145deg, #E8D570 0%, #C7A440 55%, #9B7A23 100%)';
    case 'epic':
      return 'linear-gradient(145deg, #D8B4FE 0%, #9333EA 55%, #581C87 100%)';
    case 'rare':
      return 'linear-gradient(145deg, #BAE6FD 0%, #38BDF8 45%, #1D4ED8 100%)';
    case 'uncommon':
      return 'linear-gradient(145deg, #BBF7D0 0%, #22C55E 52%, #15803D 100%)';
    case 'common':
    default:
      return 'linear-gradient(145deg, #CBD5E1 0%, #64748B 55%, #334155 100%)';
  }
}

export function getAmmoTickKind(gunId?: GunId): 'rifle' | 'shotgun' | 'none' {
  if (!gunId) return 'none';
  if (gunId === 'foundry_shotgun') return 'shotgun';
  if (gunId === 'pulse_carbine' || gunId === 'viper_smg' || gunId === 'compact_smg' || gunId === 'rust_pistol' || gunId === 'marksman_rifle' || gunId === 'apex_railgun') {
    return 'rifle';
  }
  return 'none';
}

export const HammerWrenchIcon: React.FC<{ active?: boolean; className?: string }> = ({
  active = false,
  className = 'w-6 h-6',
}) => (
  <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
    <g filter={active ? 'url(#bwGlow)' : undefined}>
      {/* Hammer */}
      <rect x="11" y="7" width="14" height="5" rx="1.4" fill={active ? '#FEF08A' : '#FFFFFF'} />
      <rect x="16" y="11" width="4" height="17" rx="1.5" fill={active ? '#FEF08A' : '#FFFFFF'} />
      {/* Crossed Wrench */}
      <rect
        x="7"
        y="16.5"
        width="22"
        height="3.4"
        rx="1.5"
        fill={active ? '#FEF08A' : '#FFFFFF'}
      />
      <circle cx="8" cy="18.2" r="3.4" fill={active ? '#FEF08A' : '#FFFFFF'} />
      <rect x="4.5" y="17.1" width="3.2" height="2.2" fill="#09132B" />
      <circle cx="28" cy="18.2" r="2.8" fill={active ? '#FEF08A' : '#FFFFFF'} />
      <circle cx="28" cy="18.2" r="1.2" fill="#09132B" />
    </g>
    <defs>
      <filter id="bwGlow" x="-4" y="-4" width="44" height="44">
        <feDropShadow dx="0" dy="0" stdDeviation="2.2" floodColor="#FACC15" floodOpacity="0.9" />
      </filter>
    </defs>
  </svg>
);

export const BuildBlueprintIcon: React.FC<{
  shape: BuildShape;
  active?: boolean;
  className?: string;
}> = ({ shape, active = false, className = 'w-8 h-8' }) => {
  const stroke = active ? '#FFFFFF' : '#BAE6FD';
  const fill = active ? 'rgba(56, 189, 248, 0.58)' : 'rgba(14, 165, 233, 0.34)';
  const fillDark = active ? 'rgba(2, 132, 199, 0.65)' : 'rgba(3, 105, 161, 0.42)';
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      className={className}
      style={{
        filter: active
          ? 'drop-shadow(0 0 6px rgba(186,230,253,0.95)) drop-shadow(0 0 12px rgba(56,189,248,0.85))'
          : 'drop-shadow(0 0 4px rgba(56,189,248,0.65))',
      }}
      aria-hidden="true"
    >
      {shape === 'wall' && (
        <>
          <polygon points="10,12 29,8 31,29 12,34" fill={fill} stroke={stroke} strokeWidth="2.1" strokeLinejoin="round" />
          <polygon points="8,14 10,12 12,34 10,33" fill={fillDark} stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
          <line x1="15" y1="11" x2="17" y2="32.5" stroke={stroke} strokeOpacity="0.5" strokeWidth="1.1" />
          <line x1="23" y1="9.3" x2="25" y2="30.5" stroke={stroke} strokeOpacity="0.5" strokeWidth="1.1" />
        </>
      )}
      {shape === 'floor' && (
        <>
          <polygon points="20,12 34,20 20,28 6,20" fill={fill} stroke={stroke} strokeWidth="2.1" strokeLinejoin="round" />
          <polygon points="6,20 20,28 20,31 6,23" fill={fillDark} stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
          <polygon points="34,20 20,28 20,31 34,23" fill={fillDark} stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
          <line x1="13" y1="16" x2="27" y2="24" stroke={stroke} strokeOpacity="0.45" strokeWidth="1.1" />
        </>
      )}
      {shape === 'stairs' && (
        <>
          {/* Isometric 3-step ramp matching reference screenshot */}
          <polygon
            points="8,14 15,10 19,12 19,16 24,18 24,22 29,24 29,28 20,33 8,26"
            fill={fillDark}
            stroke={stroke}
            strokeWidth="2.0"
            strokeLinejoin="round"
          />
          <polygon points="8,14 15,10 21,13.5 14,17.5" fill={fill} stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
          <polygon points="14,20 20,16.5 26,20 20,23.5" fill={fill} stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
          <polygon points="20,26 26,22.5 32,26 26,29.5" fill={fill} stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
          <line x1="20" y1="29.5" x2="20" y2="33" stroke={stroke} strokeWidth="1.6" />
        </>
      )}
      {shape === 'cone' && (
        <>
          <polygon points="20,8 34,26 20,31" fill={fill} stroke={stroke} strokeWidth="2.0" strokeLinejoin="round" />
          <polygon points="20,8 6,26 20,31" fill={fillDark} stroke={stroke} strokeWidth="2.0" strokeLinejoin="round" />
          <line x1="20" y1="8" x2="20" y2="31" stroke={stroke} strokeWidth="1.6" />
        </>
      )}
    </svg>
  );
};

export const AmmoTicksIcon: React.FC<{ kind: 'rifle' | 'shotgun' }> = ({ kind }) => {
  if (kind === 'shotgun') {
    return (
      <svg viewBox="0 0 14 14" className="w-3 h-3 shrink-0" fill="#FFFFFF" aria-hidden="true">
        <rect x="2" y="2" width="3.5" height="9.5" rx="1" transform="rotate(-18 3.5 6.5)" />
        <rect x="7.5" y="1.8" width="3.5" height="9.5" rx="1" transform="rotate(-18 9 6.5)" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 16 14" className="w-3.5 h-3 shrink-0" fill="#FFFFFF" aria-hidden="true">
      <path d="M2 12 L4 3.5 Q4.5 1.8 5.2 3.5 L6 12 Z" transform="rotate(14 4 8)" />
      <path d="M6.5 12 L8.5 3.5 Q9 1.8 9.7 3.5 L10.5 12 Z" transform="rotate(14 8.5 8)" />
      <path d="M11 12 L13 3.5 Q13.5 1.8 14.2 3.5 L15 12 Z" transform="rotate(14 13 8)" />
    </svg>
  );
};

const renderGunSvg = (gunId?: GunId) => {
  if (gunId === 'foundry_shotgun') {
    return (
      <g transform="rotate(-32 32 32)">
        <rect x="4" y="29" width="12" height="7" rx="1.5" fill="#1F2937" stroke="#0B1120" strokeWidth="1.5" />
        <path d="M15 28 L23 28 L22 39 L17 39 L15 35 Z" fill="#374151" stroke="#0B1120" strokeWidth="1.4" />
        <rect x="18" y="24" width="28" height="10" rx="1.5" fill="#334155" stroke="#0B1120" strokeWidth="1.6" />
        <rect x="26" y="27" width="15" height="4.5" rx="1" fill="#DC2626" />
        <rect x="46" y="25" width="11" height="5" rx="1" fill="#0F172A" />
        <rect x="33" y="34" width="11" height="4" rx="1" fill="#1E293B" stroke="#0B1120" strokeWidth="1.2" />
        <rect x="36" y="38" width="4" height="7" rx="1" fill="#1F2937" />
        <rect x="23" y="21.5" width="7" height="2.6" rx="1" fill="#94A3B8" />
      </g>
    );
  }
  if (gunId === 'marksman_rifle' || gunId === 'apex_railgun') {
    const isRail = gunId === 'apex_railgun';
    return (
      <g transform="rotate(-34 32 32)">
        <rect x="2" y="29" width="13" height="6" rx="1.5" fill={isRail ? '#1E293B' : '#334155'} stroke="#0B1120" strokeWidth="1.4" />
        <rect x="15" y="27" width="22" height="7.5" rx="1.2" fill={isRail ? '#0F172A' : '#475569'} stroke="#0B1120" strokeWidth="1.5" />
        <rect x="37" y="28.6" width="24" height="3.2" rx="1" fill={isRail ? '#38BDF8' : '#1E293B'} stroke="#0B1120" strokeWidth="1.2" />
        <rect x="20" y="21.5" width="15" height="4.8" rx="2" fill={isRail ? '#0284C7' : '#111827'} stroke="#0B1120" strokeWidth="1.4" />
        <circle cx="34.5" cy="23.9" r="1.7" fill="#38BDF8" />
        <rect x="22" y="34.5" width="4.5" height="8" rx="1" fill="#1F2937" />
        <path d="M16 34.5 L19 42 L14 42 L12.5 35 Z" fill="#1F2937" />
      </g>
    );
  }
  if (gunId === 'viper_smg' || gunId === 'compact_smg') {
    const compact = gunId === 'compact_smg';
    return (
      <g transform="rotate(-32 32 32)">
        <rect x="10" y="28" width="9" height="6" rx="1.5" fill="#1F2937" stroke="#0B1120" strokeWidth="1.4" />
        <rect x="18" y="24" width={compact ? '22' : '24'} height="9.5" rx="2" fill={compact ? '#3F3F46' : '#334155'} stroke="#0B1120" strokeWidth="1.6" />
        <rect x="22" y="26.2" width="12" height="3.2" rx="0.8" fill={compact ? '#38BDF8' : '#F59E0B'} />
        <rect x="40" y="26.5" width="11" height="4" rx="1" fill="#0F172A" />
        <rect x="25" y="33.5" width="4.5" height="12" rx="1" fill="#1E293B" stroke="#0B1120" strokeWidth="1.3" />
        <rect x="17" y="33.5" width="4.5" height="9" rx="1" fill="#475569" stroke="#0B1120" strokeWidth="1.2" />
      </g>
    );
  }
  if (gunId === 'rust_pistol') {
    return (
      <g transform="rotate(-24 32 32)">
        <rect x="16" y="22" width="28" height="10" rx="2" fill="#334155" stroke="#0B1120" strokeWidth="1.6" />
        <rect x="18" y="24" width="18" height="3.5" rx="0.8" fill="#94A3B8" />
        <path d="M20 32 L28 32 L24 47 L15 47 Z" fill="#1F2937" stroke="#0B1120" strokeWidth="1.6" />
        <rect x="44" y="24.5" width="7" height="4.5" rx="1" fill="#0F172A" />
      </g>
    );
  }
  // Assault Rifle (pulse_carbine default)
  return (
    <g transform="rotate(-34 32 32)">
      <path d="M4 31 L14 28 L14 36 L4 37 Z" fill="#78350F" stroke="#0B1120" strokeWidth="1.5" />
      <rect x="14" y="25" width="24" height="8.5" rx="1.6" fill="#334155" stroke="#0B1120" strokeWidth="1.6" />
      <rect x="20" y="22" width="7" height="3.5" rx="1" fill="#DC2626" stroke="#0B1120" strokeWidth="1.2" />
      <rect x="38" y="27.2" width="18" height="3.5" rx="1" fill="#1E293B" stroke="#0B1120" strokeWidth="1.2" />
      <path d="M55 25 L60 24 L60 31.5 L55 30.5 Z" fill="#0F172A" />
      <path d="M26 33.5 L31 33.5 L28 45 L22.5 44 Z" fill="#111827" stroke="#0B1120" strokeWidth="1.4" />
      <path d="M16 33.5 L20 33.5 L18 42 L13.5 41 Z" fill="#7C2D12" stroke="#0B1120" strokeWidth="1.3" />
      <rect x="33" y="33.5" width="3.5" height="6.5" rx="1" fill="#7C2D12" />
    </g>
  );
};

const renderHealSvg = (healId?: HealItemId) => {
  if (healId === 'big_shield' || healId === 'mini_shield') {
    const isBig = healId === 'big_shield';
    return (
      <g transform="rotate(-14 32 32)">
        {/* Glass Jar matching Fortnite Shield Potion */}
        <rect
          x={isBig ? '17' : '21'}
          y={isBig ? '17' : '23'}
          width={isBig ? '30' : '22'}
          height={isBig ? '35' : '28'}
          rx={isBig ? '8' : '6'}
          fill="rgba(224,242,254,0.85)"
          stroke="#FFFFFF"
          strokeWidth="2"
        />
        <rect
          x={isBig ? '20' : '23.5'}
          y={isBig ? '29' : '32'}
          width={isBig ? '24' : '17'}
          height={isBig ? '20' : '16.5'}
          rx={isBig ? '6' : '4.5'}
          fill="#38BDF8"
        />
        <rect
          x={isBig ? '20' : '23.5'}
          y={isBig ? '27' : '30'}
          width={isBig ? '24' : '17'}
          height="5"
          rx="2.5"
          fill="#7DD3FC"
        />
        <rect
          x={isBig ? '19' : '22.5'}
          y={isBig ? '12' : '18.5'}
          width={isBig ? '26' : '19'}
          height={isBig ? '6' : '5.2'}
          rx="2"
          fill="#0284C7"
          stroke="#BAE6FD"
          strokeWidth="1.2"
        />
        <line x1={isBig ? '23' : '26'} y1={isBig ? '23' : '28'} x2={isBig ? '23' : '26'} y2={isBig ? '44' : '43'} stroke="#FFFFFF" strokeOpacity="0.65" strokeWidth="2.4" strokeLinecap="round" />
      </g>
    );
  }
  if (healId === 'medkit') {
    return (
      <g transform="rotate(-10 32 32)">
        <rect x="12" y="19" width="40" height="30" rx="5" fill="#F8FAFC" stroke="#0F172A" strokeWidth="2" />
        <rect x="24" y="13" width="16" height="6" rx="2" fill="#EF4444" stroke="#0F172A" strokeWidth="1.8" />
        <rect x="28" y="25" width="8" height="18" rx="1.5" fill="#EF4444" />
        <rect x="23" y="30" width="18" height="8" rx="1.5" fill="#EF4444" />
      </g>
    );
  }
  if (healId === 'chug_splash') {
    return (
      <g transform="rotate(-18 32 32)">
        <rect x="21" y="15" width="22" height="35" rx="6" fill="#06B6D4" stroke="#ECFEFF" strokeWidth="2" />
        <rect x="24" y="25" width="16" height="14" rx="3" fill="#67E8F9" />
        <rect x="24" y="10" width="16" height="6" rx="2" fill="#1D4ED8" />
        <circle cx="48" cy="18" r="3" fill="#67E8F9" />
        <circle cx="15" cy="24" r="2.5" fill="#A5F3FC" />
      </g>
    );
  }
  // Bandage / Heal Rock
  if (healId === 'heal_rock') {
    return (
      <polygon points="32,12 50,24 46,47 22,50 13,31" fill="#34D399" stroke="#ECFDF5" strokeWidth="2.2" />
    );
  }
  return (
    <g transform="rotate(-24 32 32)">
      <ellipse cx="32" cy="32" rx="17" ry="12" fill="#F8FAFC" stroke="#0F172A" strokeWidth="2" />
      <rect x="19" y="28" width="26" height="8" rx="2" fill="#EF4444" />
      <ellipse cx="32" cy="32" rx="6" ry="4" fill="#E2E8F0" stroke="#94A3B8" strokeWidth="1.5" />
    </g>
  );
};

export const HotbarItemIcon: React.FC<{ item: HotbarItem; className?: string }> = ({
  item,
  className = 'w-full h-full',
}) => {
  if (item.kind === 'empty') return null;

  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      {item.kind === 'pickaxe' && (
        <g transform="rotate(-38 32 32)">
          <rect x="29.5" y="14" width="5.5" height="39" rx="2" fill="#78350F" stroke="#0B1120" strokeWidth="1.8" />
          <path
            d="M12 19 Q32 8 52 19 L49 24 Q32 16 15 24 Z"
            fill="#94A3B8"
            stroke="#0B1120"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <rect x="28" y="12" width="8.5" height="8" rx="1.5" fill="#38BDF8" stroke="#0B1120" strokeWidth="1.5" />
        </g>
      )}
      {item.kind === 'gun' && renderGunSvg(item.gunId)}
      {item.kind === 'mobility' && item.movementId === 'bunker' && (
        <g>
          <path d="M18 38 L22 18 L42 18 L46 38 Z" fill="#1D4ED8" stroke="#0B1120" strokeWidth="2" />
          <rect x="14" y="38" width="36" height="10" rx="2" fill="#60A5FA" stroke="#0B1120" strokeWidth="2" />
          <circle cx="32" cy="28" r="5" fill="#FACC15" />
        </g>
      )}
      {item.kind === 'mobility' && item.movementId !== 'bunker' && (
        <g transform="rotate(-30 32 32)">
          {/* Grappler Cannon */}
          <rect x="12" y="22" width="22" height="18" rx="3" fill="#2563EB" stroke="#0B1120" strokeWidth="1.8" />
          <rect x="34" y="19" width="14" height="24" rx="2" fill="#CBD5E1" stroke="#0B1120" strokeWidth="1.8" />
          <rect x="46" y="16" width="8" height="30" rx="2" fill="#94A3B8" stroke="#DC2626" strokeWidth="2.4" />
          <rect x="16" y="40" width="8" height="10" rx="1.5" fill="#1F2937" />
        </g>
      )}
      {item.kind === 'heal' && renderHealSvg(item.healId)}
    </svg>
  );
};
