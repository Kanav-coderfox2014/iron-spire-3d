import React, { useMemo, useState } from 'react';
import { Copy, Gift, Search, Star, Swords, UserPlus, X } from 'lucide-react';
import { STRATA } from '../game/catalog';
import { encodeFightMeDna } from '../game/rules';
import { FighterLoadout, FriendRecord, GiftBundle, PlayerProfile } from '../game/types';
import { FighterAvatar } from './FighterAvatar';

interface OnlinePlayer {
  playerId: string;
  friendCode: string;
  callsign: string;
  spireRank: number;
  stratum: number;
  loadout: FighterLoadout;
  online: boolean;
  inMatch?: boolean;
}

interface FriendsModalProps {
  profile: PlayerProfile;
  onlinePlayers: OnlinePlayer[];
  onAddFriendByCode: (code: string) => Promise<string | null>;
  onChallengeFriend: (targetPlayerId: string, stratumId: number) => void;
  onToggleFavoriteArena: (stratumId: number) => void;
  onClose: () => void;
}

export const FriendsModal: React.FC<FriendsModalProps> = ({
  profile,
  onlinePlayers,
  onAddFriendByCode,
  onChallengeFriend,
  onToggleFavoriteArena,
  onClose,
}) => {
  const [friendCodeInput, setFriendCodeInput] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [copiedUrl, setCopiedUrl] = useState(false);

  const [challengeTarget, setChallengeTarget] = useState<FriendRecord | OnlinePlayer | null>(null);
  const [arenaSearch, setArenaSearch] = useState('');

  const fightMeUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const dna = encodeFightMeDna(profile);
    return `${window.location.origin}/?fightme=${dna}`;
  }, [profile]);

  const filteredArenas = useMemo(() => {
    const q = arenaSearch.trim().toLowerCase();
    if (!q) return STRATA;
    return STRATA.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        String(s.id).includes(q) ||
        s.bossName.toLowerCase().includes(q),
    );
  }, [arenaSearch]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!friendCodeInput.trim()) return;
    const err = await onAddFriendByCode(friendCodeInput.trim());
    if (err) setStatusMsg(err);
    else {
      setStatusMsg('Friend added to your Spire roster.');
      setFriendCodeInput('');
    }
  };

  const handleCopyFightMe = () => {
    navigator.clipboard?.writeText(fightMeUrl).catch(() => {});
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Friends, Online Fighters, and Fight Me Link"
    >
      <div className="animate-modal-enter w-full max-w-4xl max-h-[88vh] flex flex-col rounded-xl border border-white/15 bg-[#12161F] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-[#0E1118]">
          <div>
            <h2 className="font-display text-3xl font-extrabold text-white">
              FRIENDS &amp; ONLINE FIGHTERS
            </h2>
            <p className="text-xs font-mono-tabular text-slate-400">
              Your Friend Code: <span className="text-amber-400 font-bold">{profile.friendCode}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Friends Modal"
            className="rounded-lg border border-white/15 p-2 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Fight Me Shareable URL */}
          <div className="rounded-xl border border-sky-500/30 bg-[#0B0D11] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-xl font-bold text-sky-400">
                  &ldquo;FIGHT ME&rdquo; SHAREABLE CHALLENGE LINK
                </h3>
                <p className="text-xs text-slate-400">
                  Encodes your build, armor, skins, and combat heuristics into URL DNA so rivals can duel your Shadow AI.
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopyFightMe}
                className="rounded-lg bg-sky-500 hover:bg-sky-400 text-[#0B0D11] px-3.5 py-2 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                {copiedUrl ? 'Copied Link!' : 'Copy Fight Me URL'}
              </button>
            </div>
            <div className="mt-2.5 rounded border border-white/10 bg-[#12161F] px-3 py-1.5 text-[11px] font-mono-tabular text-slate-400 truncate">
              {fightMeUrl}
            </div>
          </div>

          {/* Add Friend by Code */}
          <form onSubmit={handleAdd} className="flex flex-wrap items-center gap-2.5">
            <input
              type="text"
              value={friendCodeInput}
              onChange={(e) => setFriendCodeInput(e.target.value)}
              placeholder="Enter Friend Code (e.g. IRON-4921)"
              className="flex-1 min-w-[220px] rounded-lg border border-white/15 bg-[#0B0D11] px-3.5 py-2.5 text-sm font-mono-tabular text-white focus:border-amber-500 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0D11] px-4 py-2.5 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              Add Friend
            </button>
            {statusMsg && <span className="text-xs text-emerald-400">{statusMsg}</span>}
          </form>

          {/* Saved Friends + Live Online Fighters */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Saved Friends */}
            <div>
              <h3 className="font-display text-lg font-bold text-white mb-2">
                Saved Friends ({profile.friends.length})
              </h3>
              {profile.friends.length === 0 ? (
                <div className="rounded-lg border border-dashed border-white/10 bg-[#0B0D11] p-4 text-xs text-slate-400">
                  No saved friends yet. Add a friend code or click + Add Friend after a match.
                </div>
              ) : (
                <div className="space-y-2">
                  {profile.friends.map((fr) => {
                    const isOnline = onlinePlayers.some((op) => op.playerId === fr.playerId);
                    return (
                      <div
                        key={fr.playerId}
                        className="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#0B0D11] p-3"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <FighterAvatar loadout={fr.loadout} size={38} />
                          <div className="min-w-0">
                            <div className="font-display text-base font-bold text-white truncate flex items-center gap-1.5">
                              {fr.callsign}
                              {isOnline && (
                                <span
                                  className="w-2 h-2 rounded-full bg-emerald-400 inline-block"
                                  title="Live WebSocket Online"
                                />
                              )}
                            </div>
                            <div className="text-[11px] font-mono-tabular text-slate-400">
                              {fr.friendCode} · Rank #{fr.spireRank}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!isOnline}
                          onClick={() => setChallengeTarget(fr)}
                          className={`rounded-lg px-3 py-1.5 text-xs font-bold flex items-center gap-1 shrink-0 ${
                            isOnline
                              ? 'bg-amber-500 hover:bg-amber-400 text-[#0B0D11] cursor-pointer'
                              : 'bg-[#171B24] text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          <Swords className="w-3.5 h-3.5" />
                          {isOnline ? '1v1 Duel' : 'Offline'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Live Online Fighters */}
            <div>
              <h3 className="font-display text-lg font-bold text-white mb-2">
                Online Fighters ({onlinePlayers.filter((p) => p.playerId !== profile.playerId).length})
              </h3>
              {onlinePlayers.filter((p) => p.playerId !== profile.playerId).length === 0 ? (
                <div className="rounded-lg border border-dashed border-white/10 bg-[#0B0D11] p-4 text-xs text-slate-400">
                  No other live players connected on the relay right now. Open another browser tab or use Online 1v1 Quick Match.
                </div>
              ) : (
                <div className="space-y-2">
                  {onlinePlayers
                    .filter((p) => p.playerId !== profile.playerId)
                    .map((op) => (
                      <div
                        key={op.playerId}
                        className="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#0B0D11] p-3"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <FighterAvatar loadout={op.loadout} size={38} />
                          <div className="min-w-0">
                            <div className="font-display text-base font-bold text-white truncate">
                              {op.callsign}
                            </div>
                            <div className="text-[11px] font-mono-tabular text-slate-400">
                              Rank #{op.spireRank} · Stratum {op.stratum}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setChallengeTarget(op)}
                          className="rounded-lg bg-sky-500 hover:bg-sky-400 text-[#0B0D11] px-3 py-1.5 text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Swords className="w-3.5 h-3.5" />
                          Challenge
                        </button>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 50-Arena Map Picker Modal for 1v1 Friend Challenge */}
      {challengeTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="50-Arena Map Picker"
        >
          <div className="animate-modal-enter w-full max-w-2xl max-h-[82vh] flex flex-col rounded-xl border border-amber-500/40 bg-[#12161F] shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10 bg-[#0E1118]">
              <div>
                <h3 className="font-display text-2xl font-bold text-white">
                  CHALLENGE {challengeTarget.callsign} · PICK ARENA
                </h3>
                <p className="text-xs text-slate-400">
                  Choose any of the 50 Spire arenas or roll a Random Arena 1–50.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setChallengeTarget(null)}
                className="p-1.5 rounded border border-white/15 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 border-b border-white/10 flex flex-wrap items-center gap-2.5 bg-[#0B0D11]">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={arenaSearch}
                  onChange={(e) => setArenaSearch(e.target.value)}
                  placeholder="Filter 50 arenas..."
                  className="w-full rounded-lg border border-white/15 bg-[#12161F] pl-9 pr-3 py-2 text-xs text-white focus:border-amber-500 focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  const randId = 1 + Math.floor(Math.random() * 50);
                  onChallengeFriend(challengeTarget.playerId, randId);
                  setChallengeTarget(null);
                  onClose();
                }}
                className="rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0D11] px-3.5 py-2 text-xs font-extrabold cursor-pointer"
              >
                Random Arena 1–50
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 sm:grid-cols-2 gap-2">
              {filteredArenas.map((s) => {
                const isFav = profile.favoriteArenas.includes(s.id);
                return (
                  <div
                    key={s.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#0B0D11] p-2.5"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">
                        #{s.id} {s.name}
                      </div>
                      <div className="text-[11px] font-mono-tabular text-slate-400">
                        {s.floors} Floors · {s.hazardLabel}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        aria-label={`Favorite Arena ${s.id}`}
                        onClick={() => onToggleFavoriteArena(s.id)}
                        className={`p-1.5 rounded border cursor-pointer ${
                          isFav
                            ? 'border-amber-500 text-amber-400 bg-amber-500/10'
                            : 'border-white/10 text-slate-500 hover:text-white'
                        }`}
                      >
                        <Star className="w-3.5 h-3.5" fill={isFav ? 'currentColor' : 'none'} />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onChallengeFriend(challengeTarget.playerId, s.id);
                          setChallengeTarget(null);
                          onClose();
                        }}
                        className="px-2.5 py-1.5 rounded bg-sky-500 hover:bg-sky-400 text-[#0B0D11] text-xs font-bold cursor-pointer"
                      >
                        Invite
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

interface PresentRevealModalProps {
  bundles: GiftBundle[];
  onUnwrapAll: () => void;
}

export const PresentRevealModal: React.FC<PresentRevealModalProps> = ({
  bundles,
  onUnwrapAll,
}) => {
  const [opened, setOpened] = useState(false);
  const allItems = bundles.flatMap((b) => b.items);
  const senders = Array.from(new Set(bundles.map((b) => b.fromCallsign))).join(', ');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Gift Delivery"
    >
      <div className="animate-modal-enter w-full max-w-md rounded-2xl border border-amber-500/50 bg-[#12161F] p-6 text-center shadow-2xl">
        {!opened ? (
          <div className="space-y-4">
            <p className="text-xs font-mono-tabular uppercase tracking-widest text-amber-400">
              Incoming Supply Drop From {senders}
            </p>
            <h2 className="font-display text-3xl font-extrabold text-white">
              YOU RECEIVED A GIFT BUNDLE!
            </h2>
            <button
              type="button"
              onClick={() => setOpened(true)}
              className="mx-auto my-2 flex flex-col items-center justify-center w-44 h-44 rounded-2xl border-2 border-amber-400 bg-amber-500/15 hover:bg-amber-500/25 transition-transform hover:scale-105 cursor-pointer"
            >
              <Gift className="w-20 h-20 text-amber-400" />
              <span className="font-display text-lg font-bold text-white mt-2">
                CLICK TO UNWRAP ({allItems.length})
              </span>
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <h2 className="font-display text-3xl font-extrabold text-emerald-400">
              GIFTS UNLOCKED!
            </h2>
            <div className="max-h-52 overflow-y-auto space-y-2 text-left">
              {allItems.map((item, idx) => (
                <div
                  key={`${item.itemId}_${idx}`}
                  className="flex items-center justify-between rounded-lg border border-white/10 bg-[#0B0D11] px-3.5 py-2"
                >
                  <span className="font-semibold text-sm text-white">{item.name}</span>
                  <span className="text-xs font-mono-tabular text-amber-400 uppercase">
                    {item.category}
                  </span>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={onUnwrapAll}
              className="w-full rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#0B0D11] py-3 font-display text-xl font-extrabold cursor-pointer"
            >
              Equip &amp; Claim All Items
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
