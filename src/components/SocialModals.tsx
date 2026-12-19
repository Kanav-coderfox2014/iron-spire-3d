import React, { useState } from 'react';
import {
  Check,
  Copy,
  Gift,
  Plus,
  Settings,
  Swords,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { encodeFightMeDna } from '../game/rules';
import { ChatChannel, ChatMessage, LootPickupMode, PlayerProfile } from '../game/types';
import { ChatPanel } from './ChatPanel';
import { FighterAvatar } from './FighterAvatar';
import { OnlinePlayerEntry } from './TitleScreen';

interface FriendsModalProps {
  profile: PlayerProfile;
  onlinePlayers: OnlinePlayerEntry[];
  onlineConnected: boolean;
  chatMessages: ChatMessage[];
  wsPlayerId: string;
  onSendChat: (channel: ChatChannel, text: string) => void;
  onClearUnreadChat: () => void;
  onAddFriend: (codeOrId: string) => Promise<{ ok: boolean; error?: string }>;
  onRemoveFriend: (friendPlayerId: string) => void;
  onChallengeFriend: (friendPlayerId: string) => void;
  onGiftFriend: (friendPlayerId: string) => void;
  onClose: () => void;
}

export const FriendsModal: React.FC<FriendsModalProps> = ({
  profile,
  onlinePlayers,
  onlineConnected,
  chatMessages,
  wsPlayerId,
  onSendChat,
  onClearUnreadChat,
  onAddFriend,
  onRemoveFriend,
  onChallengeFriend,
  onGiftFriend,
  onClose,
}) => {
  const [friendCodeInput, setFriendCodeInput] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedDuel, setCopiedDuel] = useState(false);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = friendCodeInput.trim();
    if (!q) return;
    const res = await onAddFriend(q);
    if (res.ok) {
      setFriendCodeInput('');
      setStatusMsg('Squad friend added!');
    } else {
      setStatusMsg(res.error || 'Could not find that Friend Code.');
    }
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(profile.friendCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleCopyDuelLink = async () => {
    const dna = encodeFightMeDna(profile);
    const url = `${window.location.origin}${window.location.pathname}?fight=${encodeURIComponent(dna)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedDuel(true);
      setTimeout(() => setCopiedDuel(false), 1800);
    } catch {
      setStatusMsg(url);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Squad and Friends"
    >
      <div className="animate-modal-enter w-full max-w-2xl rounded-2xl border-2 border-sky-400/50 bg-gradient-to-b from-[#0E245E] to-[#081229] p-6 shadow-2xl my-auto">
        <div className="flex items-center justify-between pb-4 border-b border-sky-400/25">
          <div>
            <div className="text-xs font-mono-tabular uppercase tracking-widest text-[#FACC15] font-bold flex items-center gap-1.5">
              <Users className="w-4 h-4" />
              Squad &amp; Creative 1v1
            </div>
            <h2 className="font-display text-3xl font-black italic uppercase text-white">
              Friends List
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-sky-400/30 bg-[#0D2154] p-2 text-sky-200 hover:text-white cursor-pointer"
            aria-label="Close Squad Modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Friend Code & Duel Share */}
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-xl border border-sky-400/25 bg-[#061029] p-3 flex items-center justify-between">
            <div>
              <div className="text-[10px] font-mono-tabular uppercase text-sky-300">
                Your Epic Code
              </div>
              <div className="font-mono-tabular text-base font-bold text-[#FACC15]">
                {profile.friendCode}
              </div>
            </div>
            <button
              type="button"
              onClick={handleCopyCode}
              className="rounded-lg border border-sky-400/35 bg-[#0D2154] hover:border-[#FACC15] px-2.5 py-1.5 text-xs font-semibold text-white flex items-center gap-1 cursor-pointer"
            >
              {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedCode ? 'Copied' : 'Copy'}
            </button>
          </div>

          <div className="rounded-xl border border-sky-400/25 bg-[#061029] p-3 flex items-center justify-between">
            <div>
              <div className="text-[10px] font-mono-tabular uppercase text-sky-300">
                1v1 Challenge Link
              </div>
              <div className="text-xs text-sky-100">Share your Locker fighter</div>
            </div>
            <button
              type="button"
              onClick={handleCopyDuelLink}
              className="rounded-lg bg-[#1D4ED8] hover:bg-[#FACC15] hover:text-[#09132B] px-2.5 py-1.5 text-xs font-bold text-white cursor-pointer"
            >
              {copiedDuel ? 'Link Copied!' : 'Copy 1v1 Link'}
            </button>
          </div>
        </div>

        {/* Add Friend Form */}
        <form onSubmit={handleAdd} className="mt-4 flex gap-2">
          <input
            type="text"
            value={friendCodeInput}
            onChange={(e) => setFriendCodeInput(e.target.value)}
            placeholder="Enter Friend Code (e.g. FN-4821)"
            className="flex-1 rounded-xl border border-sky-400/35 bg-[#061029] px-3.5 py-2 text-sm text-white placeholder:text-sky-400/45 focus:border-[#FACC15] focus:outline-none"
          />
          <button
            type="submit"
            className="rounded-xl bg-[#FACC15] hover:bg-[#FDE047] text-[#09132B] px-4 py-2 font-display text-lg font-black uppercase flex items-center gap-1.5 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            Add
          </button>
        </form>

        {statusMsg && (
          <div className="mt-2 text-xs text-sky-200 font-semibold">{statusMsg}</div>
        )}

        {/* Friends List */}
        <div className="mt-4 space-y-2 max-h-60 overflow-y-auto">
          {profile.friends.length === 0 ? (
            <div className="rounded-xl border border-sky-400/20 bg-[#061029] p-4 text-center text-xs text-sky-300">
              No Squad friends yet. Share your Friend Code or add players from the online list below.
            </div>
          ) : (
            profile.friends.map((fr) => {
              const onlineEntry = onlinePlayers.find(
                (op) => op.playerId === fr.playerId || op.basePlayerId === fr.playerId,
              );
              return (
                <div
                  key={fr.playerId}
                  className="rounded-xl border border-sky-400/25 bg-[#09183F] p-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <FighterAvatar loadout={fr.loadout} size={42} />
                    <div className="min-w-0">
                      <div className="font-display text-lg font-bold text-white truncate flex items-center gap-2">
                        {fr.callsign}
                        <span
                          className={`h-2 w-2 rounded-full ${
                            onlineEntry ? 'bg-emerald-400' : 'bg-slate-500'
                          }`}
                        />
                      </div>
                      <div className="text-[11px] font-mono-tabular text-sky-300">
                        LVL {fr.accountLevel} · {fr.friendCode}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onGiftFriend(fr.playerId)}
                      className="rounded-lg border border-sky-400/35 bg-[#0D2154] hover:border-[#FACC15] px-2.5 py-1.5 text-xs font-bold text-white flex items-center gap-1 cursor-pointer"
                    >
                      <Gift className="w-3.5 h-3.5 text-[#FACC15]" />
                      Gift
                    </button>
                    <button
                      type="button"
                      disabled={!onlineEntry}
                      onClick={() => onChallengeFriend(onlineEntry?.playerId ?? fr.playerId)}
                      className="rounded-lg bg-[#1D4ED8] hover:bg-[#FACC15] hover:text-[#09132B] px-2.5 py-1.5 text-xs font-bold text-white flex items-center gap-1 cursor-pointer disabled:opacity-45"
                    >
                      <Swords className="w-3.5 h-3.5" />
                      1v1
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveFriend(fr.playerId)}
                      className="rounded-lg border border-red-400/30 p-1.5 text-red-300 hover:bg-red-500/20 cursor-pointer"
                      aria-label={`Remove ${fr.callsign}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Live Online Island Players */}
        {onlinePlayers.filter((op) => op.playerId !== profile.playerId).length > 0 && (
          <div className="mt-4 pt-3 border-t border-sky-400/20">
            <div className="text-[11px] font-mono-tabular uppercase tracking-widest text-sky-300 mb-2">
              Players Online Right Now
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {onlinePlayers
                .filter((op) => op.playerId !== profile.playerId)
                .slice(0, 6)
                .map((op) => {
                  const alreadyFriend = profile.friends.some((f) => f.playerId === op.playerId);
                  return (
                    <div
                      key={op.playerId}
                      className="rounded-lg border border-sky-400/20 bg-[#061029] p-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-display text-sm font-bold text-white truncate">
                          {op.callsign}
                        </div>
                        <div className="text-[10px] font-mono-tabular text-sky-300">
                          LVL {op.accountLevel} · {op.friendCode}
                        </div>
                      </div>
                      {!alreadyFriend && (
                        <button
                          type="button"
                          onClick={() => onAddFriend(op.friendCode)}
                          className="rounded bg-[#1D4ED8] hover:bg-[#FACC15] hover:text-[#09132B] px-2 py-1 text-[10px] font-bold text-white flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          <Plus className="w-3 h-3" />
                          Add
                        </button>
                      )}
                    </div>
                  );
                })}
            </div>
          </div>
        )}

        {/* Squad & Online Chat inside Squad Modal */}
        <div className="mt-4 pt-3 border-t border-sky-400/20">
          <ChatPanel
            messages={chatMessages}
            currentPlayerId={wsPlayerId}
            currentBasePlayerId={profile.playerId}
            onlineCount={Math.max(1, onlinePlayers.length)}
            squadCount={profile.friends.length}
            onlineConnected={onlineConnected}
            defaultChannel="squad"
            compact
            title="Squad Comms"
            onSendMessage={(ch, text) => {
              onClearUnreadChat();
              onSendChat(ch, text);
            }}
          />
        </div>
      </div>
    </div>
  );
};

interface SettingsModalProps {
  profile: PlayerProfile;
  onChangeLootPickupMode: (mode: LootPickupMode) => void;
  onResetTutorial: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  profile,
  onChangeLootPickupMode,
  onResetTutorial,
  onClose,
}) => {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Game Settings"
    >
      <div className="animate-modal-enter w-full max-w-md rounded-2xl border-2 border-sky-400/50 bg-gradient-to-b from-[#0E245E] to-[#081229] p-6 shadow-2xl">
        <div className="flex items-center justify-between pb-3 border-b border-sky-400/25">
          <h2 className="font-display text-2xl font-black italic uppercase text-white flex items-center gap-2">
            <Settings className="w-5 h-5 text-[#FACC15]" />
            Fortnite Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-sky-400/30 bg-[#0D2154] p-1.5 text-sky-200 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div className="rounded-xl border border-sky-400/25 bg-[#061029] p-3.5">
            <div className="text-xs font-bold uppercase text-white mb-2">
              Loot Pickup Mode
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(['manual', 'auto'] as LootPickupMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onChangeLootPickupMode(m)}
                  className={`rounded-lg py-2 text-xs font-bold uppercase cursor-pointer ${
                    profile.lootPickupMode === m
                      ? 'bg-[#FACC15] text-[#09132B]'
                      : 'bg-[#0D2154] text-sky-200'
                  }`}
                >
                  {m === 'manual' ? 'Manual [F] Pickup' : 'Auto Pickup'}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              onResetTutorial();
              onClose();
            }}
            className="w-full rounded-xl border border-sky-400/30 bg-[#09183F] hover:border-[#FACC15] py-2.5 text-xs font-bold uppercase text-sky-100 cursor-pointer"
          >
            Replay Training Island Drills
          </button>
        </div>
      </div>
    </div>
  );
};
