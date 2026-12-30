import React from 'react';
import { getSkinDef } from '../game/catalog';
import { FighterLoadout } from '../game/types';

interface FighterAvatarProps {
  loadout: FighterLoadout;
  size?: number;
  className?: string;
  transparentBg?: boolean;
}

export const FighterAvatar: React.FC<FighterAvatarProps> = ({
  loadout,
  size = 56,
  className = '',
  transparentBg = false,
}) => {
  const skin = getSkinDef(loadout.skinId);
  const helmeted =
    skin.id === 'blue_squire' ||
    skin.id === 'black_knight' ||
    skin.id === 'omega' ||
    skin.id === 'drift' ||
    skin.id === 'raven' ||
    skin.id === 'crimson_vanguard';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={`shrink-0 ${transparentBg ? '' : 'rounded-lg border border-sky-300/35 bg-[#0A193C] shadow-inner'} ${className}`}
      aria-label={skin.name}
    >
      {!transparentBg && (
        <>
          <defs>
            <linearGradient id={`fn-bg-${skin.id}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={skin.accent} stopOpacity="0.34" />
              <stop offset="100%" stopColor="#081229" stopOpacity="0.96" />
            </linearGradient>
          </defs>
          <rect x="2" y="2" width="60" height="60" rx="8" fill={`url(#fn-bg-${skin.id})`} />
        </>
      )}

      {/* Crimson Hero Cape behind Paragon Sentinel */}
      {skin.id === 'paragon_cape' && (
        <path d="M10 42 L18 59 L46 59 L54 42 Z" fill="#DC2626" />
      )}

      {/* Shoulders & outfit collar */}
      <path
        d="M11 59 C13 43, 21 39, 32 39 C43 39, 51 43, 53 59 Z"
        fill={skin.id === 'midas' ? '#F8FAFC' : skin.primary}
        stroke={skin.accent}
        strokeWidth="1.6"
      />
      {/* Outfit chest details */}
      {skin.id === 'jonesy_default' && (
        <>
          {/* Muscular sleeveless arms + red bicep ribbon */}
          <path d="M11 59 C12 46, 16 42, 20 43 L19 59 Z" fill={skin.skinTone} />
          <path d="M53 59 C52 46, 48 42, 44 43 L45 59 Z" fill={skin.skinTone} />
          <rect x="12" y="51" width="7" height="2.4" fill="#DC2626" rx="1" />
          {/* Sage neck scarf */}
          <path d="M22 39 L32 48 L42 39 L38 35 L26 35 Z" fill="#8FA079" />
        </>
      )}
      {skin.id === 'midas' && (
        <>
          {/* Vest & tie over crisp white shirt */}
          <path d="M23 39 L41 39 L39 59 L25 59 Z" fill="#18181B" />
          <path d="M30 40 L34 40 L33 54 L31 54 Z" fill="#111827" />
          <path d="M11 59 C12 48, 16 45, 20 46 L20 59 Z" fill="#F59E0B" />
          <path d="M53 59 C52 48, 48 45, 44 46 L44 59 Z" fill="#F59E0B" />
        </>
      )}
      {skin.id === 'crimson_vanguard' && (
        <>
          <circle cx="32" cy="49" r="4.2" fill="#38BDF8" stroke="#EAB308" strokeWidth="1.2" />
          <path d="M18 41 L25 46 L21 52 Z" fill="#EAB308" />
          <path d="M46 41 L39 46 L43 52 Z" fill="#EAB308" />
        </>
      )}
      {skin.id === 'paragon_cape' && (
        <path d="M25 44 L39 44 L32 54 Z" fill="#DC2626" stroke="#FACC15" strokeWidth="1.2" />
      )}
      {skin.id === 'azure_mystic' && (
        <>
          <path d="M20 20 C17 28, 17 42, 22 47 L42 47 C47 42, 47 28, 44 20 Z" fill="#DC2626" />
          <rect x="22" y="53" width="20" height="4" rx="1.5" fill="#F59E0B" />
        </>
      )}
      {skin.id === 'peely' && (
        <>
          <path d="M11 59 C13 43, 21 39, 32 39 C43 39, 51 43, 53 59 Z" fill="#111827" stroke="#030712" strokeWidth="1.2" />
          <path d="M24 39 L40 39 L32 54 Z" fill="#F8FAFC" />
          <polygon points="27,41 32,44 27,47" fill="#09090B" />
          <polygon points="37,41 32,44 37,47" fill="#09090B" />
          <rect x="41" y="49" width="6" height="2.4" rx="0.6" fill="#F59E0B" />
        </>
      )}
      {skin.id !== 'jonesy_default' && skin.id !== 'midas' && skin.id !== 'crimson_vanguard' && skin.id !== 'peely' && (
        <path d="M23 40 L32 51 L41 40 Z" fill={skin.secondary} />
      )}

      {/* Head / Agent Peely / Helmet */}
      {skin.id === 'peely' ? (
        <>
          <rect x="30" y="5" width="4" height="6" rx="1" fill="#713F12" />
          <path
            d="M24 12 C27 7, 37 7, 40 13 L42 39 C42 41, 22 41, 22 39 Z"
            fill="#FACC15"
            stroke="#CA8A04"
            strokeWidth="1.5"
          />
          <circle cx="28" cy="25" r="2.2" fill="#0F172A" />
          <circle cx="36" cy="25" r="2.2" fill="#0F172A" />
          <path d="M27 31 Q32 35 37 31" stroke="#0F172A" strokeWidth="1.6" fill="none" strokeLinecap="round" />
        </>
      ) : (
        <ellipse
          cx="32"
          cy="24"
          rx="11"
          ry="12"
          fill={helmeted ? skin.primary : skin.skinTone}
          stroke={helmeted ? skin.accent : '#1E293B'}
          strokeWidth="1.4"
        />
      )}

      {/* Hair or helmet crown */}
      {!helmeted && skin.id !== 'peely' && (
        <path
          d={
            skin.id === 'jonesy_default'
              ? 'M20 22 C19 11, 44 10, 44 20 C39 14, 29 14, 20 22 Z'
              : 'M20 22 C20 12, 44 11, 44 21 C39 16, 25 16, 20 22 Z'
          }
          fill={skin.hairColor}
        />
      )}

      {/* Superman signature spit-curl forehead lock */}
      {skin.id === 'paragon_cape' && (
        <path d="M31 15 Q34 19 30 21" stroke="#18181B" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      )}

      {/* Mystique golden forehead skull ornament */}
      {skin.id === 'azure_mystic' && (
        <circle cx="32" cy="17.5" r="1.7" fill="#FACC15" />
      )}

      {/* Helsie Pink Cap */}
      {skin.id === 'citadel_warden' && (
        <path d="M20 19 C22 10, 42 10, 44 19 Z" fill="#E2E8F0" />
      )}

      {/* Ramirez Goggles */}
      {skin.id === 'stw_commando' && (
        <rect x="22" y="13" width="20" height="4.5" rx="2" fill="#F59E0B" />
      )}

      {helmeted && (
        <rect
          x="22"
          y="21"
          width="20"
          height="5"
          rx="2.5"
          fill={
            skin.id === 'omega' || skin.id === 'black_knight' || skin.id === 'raven'
              ? '#090D16'
              : skin.id === 'crimson_vanguard'
              ? '#EAB308'
              : '#1E293B'
          }
        />
      )}

      {/* Midas facial scar */}
      {skin.id === 'midas' && (
        <line x1="36" y1="18" x2="38" y2="29" stroke="#991B1B" strokeWidth="1.3" />
      )}

      {/* Eyes */}
      {skin.id === 'crimson_vanguard' ? (
        <>
          <rect x="25.5" y="22.3" width="4.8" height="1.9" rx="0.8" fill={skin.eyeColor} />
          <rect x="33.7" y="22.3" width="4.8" height="1.9" rx="0.8" fill={skin.eyeColor} />
        </>
      ) : (
        <>
          <circle cx="28" cy="23.5" r="2" fill={skin.eyeColor} />
          <circle cx="36" cy="23.5" r="2" fill={skin.eyeColor} />
        </>
      )}
      {skin.id === 'peely' && (
        <path d="M29 29 Q32 32 35 29" stroke="#18181B" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      )}
    </svg>
  );
};
