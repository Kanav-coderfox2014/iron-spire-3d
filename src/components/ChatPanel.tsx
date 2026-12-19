import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Globe, MessageSquare, Send, Users, X } from 'lucide-react';
import { sanitizeChatText } from '../game/rules';
import { ChatChannel, ChatMessage } from '../game/types';

interface ChatPanelProps {
  messages: ChatMessage[];
  currentPlayerId: string;
  currentBasePlayerId: string;
  onlineCount: number;
  squadCount: number;
  onlineConnected: boolean;
  defaultChannel?: ChatChannel;
  compact?: boolean;
  title?: string;
  onSendMessage: (channel: ChatChannel, text: string) => void;
  onClose?: () => void;
}

function formatChatTime(ts: number): string {
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export const ChatPanel: React.FC<ChatPanelProps> = ({
  messages,
  currentPlayerId,
  currentBasePlayerId,
  onlineCount,
  squadCount,
  onlineConnected,
  defaultChannel = 'global',
  compact = false,
  title = 'Island Chat',
  onSendMessage,
  onClose,
}) => {
  const [channel, setChannel] = useState<ChatChannel>(defaultChannel);
  const [draft, setDraft] = useState('');
  const listRef = useRef<HTMLDivElement | null>(null);

  const visibleMessages = useMemo(
    () => messages.filter((m) => m.channel === channel),
    [messages, channel],
  );

  useEffect(() => {
    const el = listRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [visibleMessages.length, channel]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = sanitizeChatText(draft, 220);
    if (!clean) return;
    onSendMessage(channel, clean);
    setDraft('');
  };

  return (
    <div
      data-testid="chat-panel"
      onPointerDown={(e) => e.stopPropagation()}
      className={`animate-panel-enter rounded-xl border border-sky-400/40 bg-[#081538]/96 shadow-2xl flex flex-col overflow-hidden ${
        compact ? 'text-xs' : 'text-sm'
      }`}
    >
      {/* Header + Channel Switcher */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-sky-400/20 bg-[#0B1E4E]">
        <div className="flex items-center gap-2 min-w-0">
          <MessageSquare className="w-3.5 h-3.5 text-[#FACC15] shrink-0" />
          <span className="font-display text-sm font-black italic uppercase tracking-wide text-white truncate">
            {title}
          </span>
          <span
            className={`h-2 w-2 rounded-full shrink-0 ${
              onlineConnected ? 'bg-emerald-400' : 'bg-amber-400'
            }`}
            title={onlineConnected ? 'Live WebSocket connected' : 'Connecting...'}
          />
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            data-testid="chat-tab-global"
            onClick={() => setChannel('global')}
            className={`rounded-md px-2 py-0.5 text-[10px] font-mono-tabular font-bold flex items-center gap-1 cursor-pointer transition-colors ${
              channel === 'global'
                ? 'bg-[#38BDF8] text-[#09132B]'
                : 'bg-[#081433] text-sky-200 hover:text-white'
            }`}
          >
            <Globe className="w-3 h-3" />
            Online ({onlineCount})
          </button>
          <button
            type="button"
            data-testid="chat-tab-squad"
            onClick={() => setChannel('squad')}
            className={`rounded-md px-2 py-0.5 text-[10px] font-mono-tabular font-bold flex items-center gap-1 cursor-pointer transition-colors ${
              channel === 'squad'
                ? 'bg-[#FACC15] text-[#09132B]'
                : 'bg-[#081433] text-sky-200 hover:text-white'
            }`}
          >
            <Users className="w-3 h-3" />
            Squad ({squadCount})
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Chat"
              className="rounded-md p-1 text-sky-300 hover:text-white hover:bg-[#132C6D] cursor-pointer transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Messages Feed */}
      <div
        ref={listRef}
        data-testid="chat-messages-list"
        className={`overflow-y-auto px-3 py-2 space-y-1.5 bg-[#061029]/95 ${
          compact ? 'h-32' : 'h-40'
        }`}
      >
        {visibleMessages.length === 0 ? (
          <div className="h-full flex items-center justify-center text-center text-[11px] text-sky-300/75 px-3">
            {channel === 'squad'
              ? 'No Squad messages yet. Message your added friends between matches!'
              : 'No online chat messages yet. Say hello to players on the island!'}
          </div>
        ) : (
          visibleMessages.map((m) => {
            const isSelf =
              m.senderId === currentPlayerId ||
              (m.senderBaseId && m.senderBaseId === currentBasePlayerId);
            return (
              <div
                key={m.id}
                className={`rounded-lg px-2.5 py-1.5 text-[11px] leading-snug ${
                  isSelf
                    ? 'bg-[#123078]/85 border border-sky-400/35 text-white'
                    : 'bg-[#0B193D] border border-sky-400/15 text-slate-100'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[10px] font-mono-tabular">
                  <span className={isSelf ? 'text-[#FACC15] font-bold' : 'text-sky-300 font-bold'}>
                    {m.senderCallsign}
                    {m.channel === 'squad' ? ' · SQUAD' : ''}
                  </span>
                  <span className="text-slate-400">{formatChatTime(m.createdAt)}</span>
                </div>
                <div className="mt-0.5 break-words text-slate-100">{m.text}</div>
              </div>
            );
          })
        )}
      </div>

      {/* Input Composer */}
      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-1.5 p-2 border-t border-sky-400/20 bg-[#081538]"
      >
        <input
          type="text"
          data-testid="chat-input"
          value={draft}
          maxLength={220}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.stopPropagation()}
          placeholder={
            channel === 'squad'
              ? 'Message your Squad between matches...'
              : 'Chat with players online...'
          }
          className="flex-1 min-w-0 rounded-lg border border-sky-400/30 bg-[#061029] px-2.5 py-1.5 text-xs text-white placeholder:text-sky-300/45 focus:border-[#FACC15] focus:outline-none"
        />
        <button
          type="submit"
          data-testid="chat-send-btn"
          disabled={!sanitizeChatText(draft, 220) || !onlineConnected}
          className="rounded-lg bg-[#FACC15] hover:bg-[#FDE047] disabled:opacity-45 text-[#09132B] px-3 py-1.5 font-display text-xs font-black uppercase flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
        >
          <Send className="w-3 h-3" />
          Send
        </button>
      </form>
    </div>
  );
};
