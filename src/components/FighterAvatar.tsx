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
  const uid = skin.id.replace(/[^a-z0-9]/gi, '');
  const isFemale = skin.bodyType === 'female';
  const hairStyle = skin.hairStyle ?? (isFemale ? 'ponytail' : 'short_swept');
  const headwear = skin.headwear ?? 'none';
  const accessory = skin.accessory ?? 'none';
  const outfitStyle = skin.outfitStyle ?? 'tactical';
  const isPeely = skin.id === 'peely' || skin.id === 'shop_banana_split';
  const isBeefBoss = skin.id === 'shop_beef_boss';
  const isYule = skin.id === 'shop_yule_trooper';
  const isFishstick = skin.id === 'shop_fishstick';
  const isSkull = skin.id === 'shop_skull_trooper' || isYule;
  const isBunny = skin.id === 'shop_bunny_brawler';
  const isFullHelmet =
    headwear === 'helmet_knight' || headwear === 'helmet_mech' || headwear === 'fish_head';

  const faceFill = isSkull ? '#F1F5F9' : isFullHelmet ? skin.primary : skin.skinTone;
  const jawPath = isFemale
    ? 'M42 54 C42 36, 78 36, 78 54 C78 69, 69 78, 60 79 C51 78, 42 69, 42 54 Z'
    : 'M40 53 C40 34, 80 34, 80 53 C80 68, 72 78, 60 80 C48 78, 40 68, 40 53 Z';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 132"
      className={`shrink-0 ${transparentBg ? '' : 'rounded-lg border border-sky-300/35 bg-[#0A193C] shadow-inner'} ${className}`}
      aria-label={skin.name}
    >
      <defs>
        {!transparentBg && (
          <linearGradient id={`bg-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={skin.accent} stopOpacity="0.45" />
            <stop offset="100%" stopColor="#071126" stopOpacity="0.96" />
          </linearGradient>
        )}
        <linearGradient id={`face-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={faceFill} />
          <stop offset="100%" stopColor={faceFill} stopOpacity="0.86" />
        </linearGradient>
        <linearGradient id={`torso-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={skin.id === 'midas' ? '#F8FAFC' : skin.primary} />
          <stop offset="100%" stopColor={skin.secondary} />
        </linearGradient>
        <linearGradient id={`rim-${uid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.32" />
          <stop offset="45%" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="100%" stopColor={skin.accent} stopOpacity="0.35" />
        </linearGradient>
        <linearGradient id={`hair-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={skin.hairColor} />
          <stop offset="100%" stopColor="#0F172A" stopOpacity="0.38" />
        </linearGradient>
      </defs>

      {!transparentBg && (
        <rect x="2" y="2" width="116" height="128" rx="14" fill={`url(#bg-${uid})`} />
      )}

      {/* Subtle hero aura glow behind head/shoulders */}
      <ellipse cx="60" cy="68" rx="46" ry="50" fill={skin.accent} opacity="0.14" />

      {/* Cape behind shoulders */}
      {(outfitStyle === 'cape_hero' || skin.id === 'paragon_cape' || skin.id === 'shop_dread_fate' || skin.id === 'shop_ice_king') && (
        <path d="M16 90 L26 130 L94 130 L104 90 Z" fill={skin.secondary} stroke={skin.accent} strokeWidth="1.5" opacity="0.95" />
      )}

      {/* Back Hair Layer (long waves / twin tails / ponytail / afro / bun) */}
      {!isFullHelmet && !isPeely && !isBeefBoss && (
        <>
          {hairStyle === 'long_waves' && (
            <path
              d="M32 42 C24 68, 24 96, 36 112 L84 112 C96 96, 96 68, 88 42 Z"
              fill={skin.hairColor}
              stroke="#0F172A"
              strokeWidth="2"
            />
          )}
          {hairStyle === 'ponytail' && (
            <path
              d="M72 28 C96 34, 102 68, 88 94 L76 88 C82 68, 78 48, 68 38 Z"
              fill={skin.hairColor}
              stroke="#0F172A"
              strokeWidth="2"
            />
          )}
          {hairStyle === 'twin_tails' && (
            <>
              <path d="M40 38 C18 44, 16 74, 24 102 L38 98 C32 76, 34 56, 44 44 Z" fill={skin.hairColor} stroke="#0F172A" strokeWidth="2" />
              <path d="M80 38 C102 44, 104 74, 96 102 L82 98 C88 76, 86 56, 76 44 Z" fill={skin.hairColor} stroke="#0F172A" strokeWidth="2" />
              <circle cx="38" cy="40" r="5" fill={skin.accent} stroke="#0F172A" strokeWidth="1.5" />
              <circle cx="82" cy="40" r="5" fill={skin.accent} stroke="#0F172A" strokeWidth="1.5" />
            </>
          )}
          {hairStyle === 'afro' && (
            <circle cx="60" cy="42" r="31" fill={skin.hairColor} stroke="#0F172A" strokeWidth="2" />
          )}
          {hairStyle === 'bun' && (
            <>
              <circle cx="60" cy="20" r="12.5" fill={skin.hairColor} stroke="#0F172A" strokeWidth="2" />
              <line x1="42" y1="18" x2="78" y2="22" stroke={skin.accent} strokeWidth="3" strokeLinecap="round" />
            </>
          )}
        </>
      )}

      {/* Shoulders & Torso (distinct slim female vs broad heroic male) */}
      <path
        d={
          isFemale
            ? 'M26 130 C28 98, 39 86, 60 86 C81 86, 92 98, 94 130 Z'
            : 'M14 130 C16 94, 34 84, 60 84 C86 84, 104 94, 106 130 Z'
        }
        fill={`url(#torso-${uid})`}
        stroke="#0B1120"
        strokeWidth="2.5"
      />
      <path
        d={
          isFemale
            ? 'M26 130 C28 98, 39 86, 60 86 C81 86, 92 98, 94 130 Z'
            : 'M14 130 C16 94, 34 84, 60 84 C86 84, 104 94, 106 130 Z'
        }
        fill={`url(#rim-${uid})`}
      />

      {/* Character-Specific Chest & Outfit Silhouette Details */}
      {isYule && (
        <g stroke="#F8FAFC" strokeWidth="3.5" strokeLinecap="round" opacity="0.92">
          <line x1="60" y1="90" x2="60" y2="128" />
          <path d="M40 98 Q60 104 80 98" fill="none" />
          <path d="M36 109 Q60 116 84 109" fill="none" />
          <path d="M38 120 Q60 126 82 120" fill="none" />
        </g>
      )}
      {isBeefBoss && (
        <>
          {/* Purple chef jacket + orange Durrr apron + bowtie */}
          <path d="M36 86 L84 86 L86 130 L34 130 Z" fill="#F97316" stroke="#7C2D12" strokeWidth="2" />
          <polygon points="48,88 60,94 48,100" fill="#FB923C" stroke="#0F172A" strokeWidth="1.5" />
          <polygon points="72,88 60,94 72,100" fill="#FB923C" stroke="#0F172A" strokeWidth="1.5" />
          <circle cx="60" cy="94" r="3" fill="#FACC15" />
        </>
      )}
      {outfitStyle === 'tank_cargo' && !isPeely && !isBeefBoss && (
        <>
          <path d={isFemale ? 'M26 130 C28 104, 34 95, 42 96 L39 130 Z' : 'M14 130 C17 100, 25 90, 35 92 L32 130 Z'} fill={skin.skinTone} stroke="#0B1120" strokeWidth="2" />
          <path d={isFemale ? 'M94 130 C92 104, 86 95, 78 96 L81 130 Z' : 'M106 130 C103 100, 95 90, 85 92 L88 130 Z'} fill={skin.skinTone} stroke="#0B1120" strokeWidth="2" />
          {skin.id === 'jonesy_default' && (
            <>
              <rect x="19" y="109" width="14" height="5" fill="#DC2626" rx="1.5" stroke="#0F172A" strokeWidth="1.2" />
              <path d="M40 84 L60 100 L80 84 L74 78 L46 78 Z" fill="#8FA079" stroke="#0F172A" strokeWidth="1.5" />
            </>
          )}
        </>
      )}
      {outfitStyle === 'suit' && !isPeely && (
        <>
          <path d="M42 84 L78 84 L72 130 L48 130 Z" fill="#18181B" />
          <polygon points="48,84 60,112 72,84" fill="#F8FAFC" />
          <polygon points="57,86 63,86 62,115 60,120 58,115" fill={skin.accent} />
        </>
      )}
      {outfitStyle === 'armor' && !isYule && (
        <>
          <path d="M22 92 L42 84 L40 104 L18 112 Z" fill={skin.secondary} stroke={skin.accent} strokeWidth="2" />
          <path d="M98 92 L78 84 L80 104 L102 112 Z" fill={skin.secondary} stroke={skin.accent} strokeWidth="2" />
          <path d="M42 90 L78 90 L72 122 L48 122 Z" fill="#0F172A" opacity="0.55" />
          <polygon points="60,96 70,106 60,116 50,106" fill={skin.accent} stroke="#FFFFFF" strokeWidth="1.2" />
        </>
      )}
      {outfitStyle === 'dress_skirt' && (
        <>
          <path d="M39 87 L81 87 L88 130 L32 130 Z" fill={skin.secondary} stroke={skin.accent} strokeWidth="2" />
          <path d="M44 87 L60 104 L76 87" fill="none" stroke="#FACC15" strokeWidth="2.8" />
        </>
      )}
      {outfitStyle === 'coat' && (
        <>
          <path d="M43 84 L60 112 L77 84" stroke={skin.accent} strokeWidth="4" fill="none" />
          <line x1="60" y1="112" x2="60" y2="130" stroke="#0B1120" strokeWidth="2.5" />
        </>
      )}
      {outfitStyle === 'ninja' && (
        <>
          <path d="M36 86 L84 86 L60 106 Z" fill="#18181B" stroke={skin.accent} strokeWidth="2" />
          <path d="M44 114 L76 114" stroke={skin.accent} strokeWidth="4" />
        </>
      )}
      {isPeely && (
        <>
          <path d="M44 88 L76 88 L60 114 Z" fill="#F8FAFC" />
          <polygon points="50,92 60,98 50,104" fill="#09090B" />
          <polygon points="70,92 60,98 70,104" fill="#09090B" />
        </>
      )}

      {/* Neck with shadow */}
      {!isPeely && (
        <>
          <rect x={isFemale ? '52' : '50'} y="68" width={isFemale ? '16' : '20'} height="22" rx="6" fill={isSkull ? '#CBD5E1' : skin.skinTone} stroke="#0B1120" strokeWidth="2" />
          <ellipse cx="60" cy="76" rx={isFemale ? '7' : '9'} ry="4" fill="#0B1120" opacity="0.22" />
        </>
      )}

      {/* === HEAD SHAPE (Iconic Mascots & Detailed Male/Female Heads) === */}
      {isPeely ? (
        <>
          <rect x="56" y="10" width="8" height="12" rx="2" fill="#713F12" stroke="#0F172A" strokeWidth="1.5" />
          <path
            d="M42 26 C48 14, 72 14, 78 27 L82 82 C82 88, 38 88, 38 82 Z"
            fill={skin.skinTone}
            stroke={skin.accent}
            strokeWidth="2.5"
          />
          <circle cx="52" cy="52" r="4.5" fill="#0F172A" />
          <circle cx="68" cy="52" r="4.5" fill="#0F172A" />
          <circle cx="53.5" cy="50.5" r="1.4" fill="#FFFFFF" />
          <circle cx="69.5" cy="50.5" r="1.4" fill="#FFFFFF" />
          <path d="M48 64 Q60 72 72 64" stroke="#0F172A" strokeWidth="3" fill="none" strokeLinecap="round" />
        </>
      ) : isBeefBoss ? (
        <>
          {/* Olive on toothpick */}
          <line x1="60" y1="8" x2="60" y2="26" stroke="#FEF3C7" strokeWidth="3" />
          <circle cx="60" cy="12" r="6" fill="#65A30D" stroke="#365314" strokeWidth="1.5" />
          <circle cx="60" cy="12" r="2.2" fill="#DC2626" />
          {/* Sesame-seed burger bun top */}
          <path d="M28 48 C28 18, 92 18, 92 48 Z" fill="#D97706" stroke="#451A03" strokeWidth="2.5" />
          <ellipse cx="44" cy="30" rx="2.5" ry="1.4" fill="#FEF3C7" transform="rotate(-15 44 30)" />
          <ellipse cx="62" cy="24" rx="2.5" ry="1.4" fill="#FEF3C7" />
          <ellipse cx="78" cy="33" rx="2.5" ry="1.4" fill="#FEF3C7" transform="rotate(18 78 33)" />
          {/* Lettuce, tomato, melted cheese */}
          <path d="M26 49 Q36 55 46 49 Q58 56 70 49 Q82 55 94 49 L92 56 L28 56 Z" fill="#22C55E" stroke="#14532D" strokeWidth="1.5" />
          <rect x="29" y="54" width="62" height="6" rx="2" fill="#EF4444" />
          <polygon points="28,59 92,59 88,67 74,73 60,64 44,72 32,65" fill="#FACC15" stroke="#A16207" strokeWidth="1.5" />
          {/* Beef patty & bottom bun */}
          <rect x="30" y="62" width="60" height="10" rx="4" fill="#5C2D12" />
          <path d="M32 70 C32 82, 88 82, 88 70 Z" fill="#D97706" stroke="#451A03" strokeWidth="2" />
          {/* Googly eyes */}
          <circle cx="44" cy="29" r="6" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2" />
          <circle cx="45" cy="30" r="2.6" fill="#0F172A" />
          <circle cx="76" cy="29" r="6" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2" />
          <circle cx="75" cy="28" r="2.6" fill="#0F172A" />
          {/* Iconic sticking-out pink tongue */}
          <path d="M52 57 C52 78, 68 82, 72 64 C74 58, 66 56, 52 57 Z" fill="#FB7185" stroke="#881337" strokeWidth="2" />
          <line x1="62" y1="60" x2="62" y2="73" stroke="#BE123C" strokeWidth="1.5" strokeLinecap="round" />
        </>
      ) : (
        <>
          <path d={jawPath} fill={`url(#face-${uid})`} stroke="#0B1120" strokeWidth="2.4" />
          {/* Subtle ears */}
          {!isFullHelmet && !isFishstick && (
            <>
              <ellipse cx={isFemale ? '41' : '39'} cy="55" rx="3.2" ry="5.5" fill={faceFill} stroke="#0B1120" strokeWidth="1.6" />
              <ellipse cx={isFemale ? '79' : '81'} cy="55" rx="3.2" ry="5.5" fill={faceFill} stroke="#0B1120" strokeWidth="1.6" />
            </>
          )}
          {/* Subtle cheek blush for female skins */}
          {isFemale && !isFullHelmet && !isSkull && (
            <>
              <ellipse cx="48" cy="63" rx="4.5" ry="2.2" fill="#FB7185" opacity="0.28" />
              <ellipse cx="72" cy="63" rx="4.5" ry="2.2" fill="#FB7185" opacity="0.28" />
            </>
          )}
          {/* Subtle nose shadow */}
          {!isFullHelmet && (
            <path d={isSkull ? 'M57 59 L60 54 L63 59 Z' : 'M60 52 L58 61 L62 62'} fill={isSkull ? '#0F172A' : 'none'} stroke={isSkull ? 'none' : '#0B1120'} strokeWidth="1.5" opacity={isSkull ? 1 : 0.35} strokeLinecap="round" />
          )}
        </>
      )}

      {/* Front Braids */}
      {!isFullHelmet && !isPeely && !isBeefBoss && hairStyle === 'braids' && (
        <>
          <path d="M40 42 L34 94" stroke={skin.hairColor} strokeWidth="7" strokeLinecap="round" />
          <path d="M80 42 L86 94" stroke={skin.hairColor} strokeWidth="7" strokeLinecap="round" />
          <circle cx="34" cy="94" r="3.6" fill={skin.accent} />
          <circle cx="86" cy="94" r="3.6" fill={skin.accent} />
        </>
      )}

      {/* Hair Crown / Bangs */}
      {!isFullHelmet && !isPeely && !isBeefBoss && hairStyle !== 'none' && hairStyle !== 'afro' && (
        <path
          d={
            hairStyle === 'spiky'
              ? 'M37 48 L40 21 L52 34 L60 15 L69 32 L80 18 L83 48 C72 36, 48 36, 37 48 Z'
              : hairStyle === 'mohawk'
              ? 'M52 36 L55 12 L65 12 L68 36 Z'
              : hairStyle === 'bob'
              ? 'M35 64 C32 24, 88 24, 85 64 C78 44, 42 44, 35 64 Z'
              : 'M37 48 C36 22, 84 22, 83 48 C72 34, 48 34, 37 48 Z'
          }
          fill={skin.hairColor}
          stroke="#0B1120"
          strokeWidth="2"
        />
      )}

      {/* === HEADWEAR === */}
      {headwear === 'cap' && !isBeefBoss && (
        <>
          <path d="M38 41 C40 21, 80 21, 82 41 Z" fill={skin.accent} stroke="#0B1120" strokeWidth="2" />
          <path d="M39 40 L90 40 L84 46 L39 46 Z" fill={skin.secondary} stroke="#0B1120" strokeWidth="1.8" />
        </>
      )}
      {headwear === 'beanie' && (
        <>
          <path d="M36 42 C36 18, 84 18, 84 42 Z" fill={skin.accent} stroke="#0B1120" strokeWidth="2" />
          <rect x="36" y="36" width="48" height="9" rx="4" fill="#111827" stroke="#0B1120" strokeWidth="1.5" />
        </>
      )}
      {headwear === 'crown' && (
        <path d="M40 38 L44 17 L53 31 L60 12 L67 31 L76 17 L80 38 Z" fill="#FACC15" stroke="#92400E" strokeWidth="2" />
      )}
      {headwear === 'halo' && (
        <ellipse cx="60" cy="18" rx="22" ry="5.5" fill="none" stroke={skin.accent} strokeWidth="4" />
      )}
      {headwear === 'cat_ears' && (
        <>
          <polygon points="39,38 44,16 55,31" fill={skin.accent} stroke="#0B1120" strokeWidth="2" />
          <polygon points="81,38 76,16 65,31" fill={skin.accent} stroke="#0B1120" strokeWidth="2" />
        </>
      )}
      {headwear === 'bear_ears' && (
        isBunny ? (
          <>
            <ellipse cx="46" cy="20" rx="6.5" ry="18" fill="#F8FAFC" stroke="#EC4899" strokeWidth="2.5" transform="rotate(-8 46 20)" />
            <ellipse cx="74" cy="20" rx="6.5" ry="18" fill="#F8FAFC" stroke="#EC4899" strokeWidth="2.5" transform="rotate(8 74 20)" />
          </>
        ) : (
          <>
            <circle cx="40" cy="30" r="10" fill={skin.primary} stroke={skin.accent} strokeWidth="2" />
            <circle cx="80" cy="30" r="10" fill={skin.primary} stroke={skin.accent} strokeWidth="2" />
          </>
        )
      )}
      {headwear === 'fox_mask' && (
        <>
          <polygon points="40,38 45,14 56,31" fill="#F8FAFC" stroke={skin.accent} strokeWidth="2" />
          <polygon points="80,38 75,14 64,31" fill="#F8FAFC" stroke={skin.accent} strokeWidth="2" />
          <path d="M41 44 L79 44 L72 64 L60 70 L48 64 Z" fill="#F8FAFC" opacity="0.92" stroke={skin.accent} strokeWidth="1.5" />
        </>
      )}
      {headwear === 'horns' && (
        <>
          <path d="M43 35 Q26 22 32 10 Q42 22 49 30 Z" fill={skin.accent} stroke="#0B1120" strokeWidth="1.8" />
          <path d="M77 35 Q94 22 88 10 Q78 22 71 30 Z" fill={skin.accent} stroke="#0B1120" strokeWidth="1.8" />
        </>
      )}
      {headwear === 'valkyrie' && (
        <>
          <path d="M40 42 L20 20 L44 32 Z" fill={skin.accent} stroke="#0B1120" strokeWidth="1.8" />
          <path d="M80 42 L100 20 L76 32 Z" fill={skin.accent} stroke="#0B1120" strokeWidth="1.8" />
        </>
      )}
      {headwear === 'headphones' && (
        <>
          <path d="M36 46 C36 20, 84 20, 84 46" fill="none" stroke={skin.accent} strokeWidth="5" />
          <rect x="30" y="42" width="10" height="18" rx="4" fill={skin.accent} stroke="#0B1120" strokeWidth="2" />
          <rect x="80" y="42" width="10" height="18" rx="4" fill={skin.accent} stroke="#0B1120" strokeWidth="2" />
        </>
      )}
      {headwear === 'samurai_crest' && (
        <path d="M32 24 Q60 40 88 24 Q60 50 32 24 Z" fill="#FACC15" stroke="#92400E" strokeWidth="1.8" />
      )}
      {headwear === 'bandana' && (
        <rect x="40" y="34" width="40" height="8" rx="3" fill={skin.accent} stroke="#0B1120" strokeWidth="1.5" />
      )}
      {(headwear === 'goggles' || headwear === 'aviator') && (
        <>
          {headwear === 'aviator' && (
            <path d="M38 42 C38 22, 82 22, 82 42 Z" fill="#451A03" stroke="#0B1120" strokeWidth="2" />
          )}
          <rect x="39" y="29" width="42" height="11" rx="4" fill="#F59E0B" stroke="#18181B" strokeWidth="2" />
          <line x1="60" y1="29" x2="60" y2="40" stroke="#18181B" strokeWidth="2" />
        </>
      )}
      {headwear === 'hood' && (
        <path
          d="M28 68 C26 18, 94 18, 92 68 L82 52 C78 34, 42 34, 38 52 Z"
          fill={skin.primary}
          stroke={skin.accent}
          strokeWidth="2.5"
        />
      )}
      {isYule && (
        <>
          {/* Santa Hat */}
          <path d="M36 38 L70 8 L88 38 Z" fill="#DC2626" stroke="#7F1D1D" strokeWidth="2" />
          <rect x="34" y="32" width="52" height="11" rx="5.5" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.5" />
          <circle cx="84" cy="14" r="6.5" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.5" />
          {/* Fluffy Santa Beard */}
          <path d="M40 60 C34 84, 52 96, 60 96 C68 96, 86 84, 80 60 C72 68, 48 68, 40 60 Z" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.8" />
        </>
      )}

      {/* Helmet Visor Plate */}
      {isFullHelmet && (
        <rect x="42" y="44" width="36" height="11" rx="5" fill="#090D16" stroke={skin.accent} strokeWidth="1.5" />
      )}

      {/* === EYES, BROWS & LASHES === */}
      {!isPeely && !isBeefBoss && (
        accessory === 'visor' || isFullHelmet ? (
          <>
            <rect x="46" y="47" width="11" height="4.5" rx="2" fill={skin.eyeColor} />
            <rect x="63" y="47" width="11" height="4.5" rx="2" fill={skin.eyeColor} />
          </>
        ) : (
          <>
            {/* Brows */}
            <path d={isFemale ? 'M45 45 Q51 42 56 45' : 'M44 45 L56 47'} stroke="#0F172A" strokeWidth={isFemale ? '2' : '3'} fill="none" strokeLinecap="round" />
            <path d={isFemale ? 'M64 45 Q69 42 75 45' : 'M76 45 L64 47'} stroke="#0F172A" strokeWidth={isFemale ? '2' : '3'} fill="none" strokeLinecap="round" />
            {/* Eyes with sclera, iris, pupil, glint */}
            <ellipse cx="51" cy="51.5" rx="4.4" ry={isFemale ? '4.2' : '3.6'} fill={isSkull ? '#0F172A' : '#FFFFFF'} stroke="#0F172A" strokeWidth="1.3" />
            <ellipse cx="69" cy="51.5" rx="4.4" ry={isFemale ? '4.2' : '3.6'} fill={isSkull ? '#0F172A' : '#FFFFFF'} stroke="#0F172A" strokeWidth="1.3" />
            <circle cx="51.5" cy="51.5" r={isSkull ? '2.2' : '2.6'} fill={isSkull ? '#38BDF8' : skin.eyeColor} />
            <circle cx="69.5" cy="51.5" r={isSkull ? '2.2' : '2.6'} fill={isSkull ? '#38BDF8' : skin.eyeColor} />
            <circle cx="52.6" cy="50.3" r="1.1" fill="#FFFFFF" />
            <circle cx="70.6" cy="50.3" r="1.1" fill="#FFFFFF" />
            {isFemale && (
              <>
                <line x1="45" y1="48" x2="49" y2="49.5" stroke="#0F172A" strokeWidth="2.2" strokeLinecap="round" />
                <line x1="75" y1="48" x2="71" y2="49.5" stroke="#0F172A" strokeWidth="2.2" strokeLinecap="round" />
              </>
            )}
          </>
        )
      )}

      {/* Face Accessories */}
      {accessory === 'shades' && !isPeely && !isBeefBoss && (
        <rect x="41" y="46" width="38" height="10" rx="3" fill="#090D16" stroke={skin.accent} strokeWidth="1.8" />
      )}
      {accessory === 'glasses' && !isPeely && !isBeefBoss && (
        <>
          <circle cx="51" cy="51.5" r="7" fill="none" stroke="#0F172A" strokeWidth="2.2" />
          <circle cx="69" cy="51.5" r="7" fill="none" stroke="#0F172A" strokeWidth="2.2" />
          <line x1="58" y1="51.5" x2="62" y2="51.5" stroke="#0F172A" strokeWidth="2" />
        </>
      )}
      {accessory === 'eyepatch' && !isPeely && (
        <>
          <line x1="40" y1="42" x2="80" y2="56" stroke="#090D16" strokeWidth="2.8" />
          <rect x="63" y="46" width="13" height="11" rx="3" fill="#090D16" />
        </>
      )}
      {accessory === 'scar' && !isPeely && (
        <line x1="68" y1="40" x2="72" y2="62" stroke="#991B1B" strokeWidth="2.5" strokeLinecap="round" />
      )}
      {accessory === 'forehead_gem' && !isPeely && (
        <polygon points="60,36 64,41 60,46 56,41" fill="#FACC15" stroke="#B45309" strokeWidth="1.2" />
      )}
      {accessory === 'beard' && !isPeely && !isYule && (
        <path d="M41 59 C41 78, 79 78, 79 59 C71 65, 49 65, 41 59 Z" fill={skin.hairColor} stroke="#0B1120" strokeWidth="1.8" />
      )}

      {/* Mouth / Lips */}
      {!isFullHelmet && !isPeely && !isBeefBoss && accessory !== 'beard' && !isYule && (
        isSkull ? (
          <path d="M49 67 L71 67 M53 64 L53 70 M60 64 L60 70 M67 64 L67 70" stroke="#0F172A" strokeWidth="2.2" strokeLinecap="round" />
        ) : (
          <path
            d={isFemale ? 'M53 65.5 Q60 70.5 67 65.5' : 'M53 66 Q60 68.5 67 66'}
            stroke={isFemale ? '#E11D48' : '#7C2D12'}
            strokeWidth={isFemale ? '3.4' : '2.4'}
            fill="none"
            strokeLinecap="round"
          />
        )
      )}
    </svg>
  );
};
