import React from 'react';
import { EMERALD_VAULT_ITEMS, PREMADE_SKINS } from '../game/catalog';
import { FighterLoadout } from '../game/types';

interface FighterAvatarProps {
  loadout: FighterLoadout;
  size?: number;
  className?: string;
}

export const FighterAvatar: React.FC<FighterAvatarProps> = ({
  loadout,
  size = 40,
  className = '',
}) => {
  const isGirl = loadout.frame === 'girl';
  const premade = PREMADE_SKINS.find((s) => s.id === loadout.skinId);
  const armorSkin = EMERALD_VAULT_ITEMS.find((i) => i.id === loadout.armorSkinId);

  let chassis = loadout.chassisColor || '#3B5998';
  let core = loadout.coreColor || '#F59E0B';
  let eye = core;

  if (premade) {
    chassis = premade.primary;
    core = premade.accent;
    eye = premade.eyeColor;
  } else if (loadout.skinId === 'custom_studio' && loadout.customSkin) {
    chassis = loadout.customSkin.frontPrimary;
    core = loadout.customSkin.frontSecondary;
    eye = loadout.customSkin.eyeColor;
  } else if (armorSkin && armorSkin.id !== 'as_standard' && armorSkin.color) {
    chassis = armorSkin.color;
  }

  const hairItem = EMERALD_VAULT_ITEMS.find((i) => i.id === loadout.hairId);
  const hasCustomHair = Boolean(hairItem && hairItem.id !== 'hair_none');
  const hairColor = hasCustomHair ? hairItem?.color || '#F59E0B' : isGirl ? '#2B1F1A' : '#1E1A18';
  const skinColor = isGirl ? '#E6B796' : '#DDA67E';
  const hasArmor = loadout.armorId !== 'unplated';

  return (
    <div
      style={{ width: size, height: size }}
      className={`relative rounded-full overflow-hidden border border-white/15 bg-[#12161F] shrink-0 ${className}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <defs>
          <radialGradient id={`bg_${loadout.frame}_${core.replace('#', '')}`} cx="50%" cy="35%" r="65%">
            <stop offset="0%" stopColor={core} stopOpacity="0.32" />
            <stop offset="100%" stopColor="#0B0D11" stopOpacity="1" />
          </radialGradient>
        </defs>
        <rect width="64" height="64" fill={`url(#bg_${loadout.frame}_${core.replace('#', '')})`} />

        {/* Back Hair */}
        {isGirl && (
          <path d="M18 22 C16 32, 16 42, 21 44 L43 44 C48 42, 48 32, 46 22 Z" fill={hairColor} />
        )}
        {hairItem && hairItem.id === 'hair_twin_tails' && (
          <path d="M18 22 L10 44 L20 42 Z M46 22 L54 44 L44 42 Z" fill={hairColor} />
        )}

        {/* Shoulders & Jacket */}
        {isGirl ? (
          <path
            d="M15 64 L19 42 L25 38 L39 38 L45 42 L49 64 Z"
            fill={chassis}
            stroke="#0B0D11"
            strokeWidth="1.4"
          />
        ) : (
          <path
            d="M10 64 L14 39 L22 36 L42 36 L50 39 L54 64 Z"
            fill={chassis}
            stroke="#0B0D11"
            strokeWidth="1.4"
          />
        )}

        {/* Armor Chest Cutout / Core */}
        {hasArmor && (
          <path
            d={
              isGirl
                ? 'M21 41 L32 49 L43 41 L45 64 L19 64 Z'
                : 'M16 39 L32 45 L48 39 L48 64 L16 64 Z'
            }
            fill="#202736"
            opacity="0.88"
          />
        )}
        <polygon points="32,46 35.5,51 32,56 28.5,51" fill={core} />

        {/* Neck */}
        <rect x="28" y="31" width="8" height="9" rx="2.5" fill={skinColor} />

        {/* Headgear */}
        {loadout.headgearId === 'hg_oni_horns' && (
          <>
            <path d="M22 15 L15 5 L25 13 Z" fill={core} />
            <path d="M42 15 L49 5 L39 13 Z" fill={core} />
          </>
        )}
        {(loadout.headgearId === 'hg_winged' || loadout.headgearId === 'hg_kitsune_ears') && (
          <>
            <path d="M20 18 L12 8 L24 14 Z" fill={chassis} stroke={core} strokeWidth="1" />
            <path d="M44 18 L52 8 L40 14 Z" fill={chassis} stroke={core} strokeWidth="1" />
          </>
        )}
        {loadout.headgearId === 'hg_halo_ring' && (
          <ellipse cx="32" cy="8.5" rx="12.5" ry="2.8" fill="none" stroke={core} strokeWidth="2" />
        )}

        {/* Human Head & Jaw */}
        <path
          d={
            isGirl
              ? 'M22 20 C22 13, 42 13, 42 20 L41 28 C39 33, 35 34.5, 32 34.5 C29 34.5, 25 33, 23 28 Z'
              : 'M21 20 C21 13, 43 13, 43 20 L42 29 C40 33.5, 36 35, 32 35 C28 35, 24 33.5, 22 29 Z'
          }
          fill={skinColor}
        />

        {/* Eyes & Eyebrows */}
        <ellipse cx="27.5" cy="23.5" rx="2.2" ry="1.6" fill="#F8FAFC" />
        <ellipse cx="36.5" cy="23.5" rx="2.2" ry="1.6" fill="#F8FAFC" />
        <circle cx="27.5" cy="23.5" r="1.2" fill={eye} />
        <circle cx="36.5" cy="23.5" r="1.2" fill={eye} />
        <circle cx="27.5" cy="23.5" r="0.6" fill="#111318" />
        <circle cx="36.5" cy="23.5" r="0.6" fill="#111318" />
        <path d="M24.5 21 L30 21.6" stroke="#1E1A18" strokeWidth="1.2" strokeLinecap="round" />
        <path d="M39.5 21 L34 21.6" stroke="#1E1A18" strokeWidth="1.2" strokeLinecap="round" />

        {/* Nose & Mouth */}
        <path d="M32 23.5 L31.2 27 L32.6 27.2" fill="none" stroke="#B67A59" strokeWidth="1" strokeLinecap="round" />
        <path d="M29.2 30 Q32 31 34.8 30" fill="none" stroke={isGirl ? '#B86968' : '#9E614E'} strokeWidth="1.2" strokeLinecap="round" />

        {/* Front Hair & Tactical Brow-Band */}
        <path
          d={
            isGirl
              ? 'M21 20 C21 11, 43 11, 43 20 C39 16.5, 33 16, 28 19 C25 17.5, 22 19, 21 20 Z'
              : 'M20.5 19.5 C21 10.5, 43 10.5, 43.5 19.5 C39 16, 25 16, 20.5 19.5 Z'
          }
          fill={hairColor}
        />
        <rect x="21.5" y="16" width="21" height="2" rx="1" fill={chassis} opacity="0.85" />
      </svg>
    </div>
  );
};
