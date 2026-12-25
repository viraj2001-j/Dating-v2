import { useCallback, useEffect, useRef, useState } from 'react';
import { Ban, Flag, Send, Trash2 } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { AuthImage } from './AuthImage';
import type { Dictionary } from '../i18n/translations';
import type { ChatMessage, ConversationItem } from '../types';

interface MessagingViewProps {
  t: Dictionary;
  currentUserId: string;
  initialConversationId: string | null;
  onOpenReport: (userId: string, contextType: 'MESSAGE', contextId?: string) => void;
  onRefreshMe: () => void;
}

export function MessagingView({
  t,
  currentUserId,
  initialConversationId,
  onOpenReport,
  onRefreshMe,
}: MessagingViewProps) {
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [activeId, setActiveId] = useState<string | null>(initialConversationId);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [partnerTyping, setPartnerTyping] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);
  const lastCursorRef = useRef<string | null>(null);

  const loadConversations = useCallback(async () => {
    try {
      const res = await apiFetch<{ conversations: ConversationItem[] }>('/api/conversations');
      setConversations(res.conversations);
      if (!activeId && res.conversations[0]) {
        setActiveId(res.conversations[0].conversation_id);
      }
    } catch (err) {
      setError((err as Error).message);
    }
  }, [activeId]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  // Initial message fetch when switching active conversation
  useEffect(() => {
    if (!activeId) return;
    lastCursorRef.current = null;
    setMessages([]);
    apiFetch<{ messages: ChatMessage[]; partnerTyping: boolean }>(
      `/api/conversations/${activeId}/messages`
    )
      .then((res) => {
        setMessages(res.messages);
        setPartnerTyping(res.partnerTyping);
        if (res.messages.length > 0) {
          lastCursorRef.current = res.messages[res.messages.length - 1].created_at;
        }
        onRefreshMe();
      })
      .catch((err) => setError((err as Error).message));
  }, [activeId, onRefreshMe]);

  // Controlled cursor-based polling (stops when document tab is hidden)
  useEffect(() => {
    if (!activeId) return;
    const interval = window.setInterval(() => {
      if (document.hidden) return;
      const cursor = lastCursorRef.current;
      const qs = cursor ? `?after=${encodeURIComponent(cursor)}` : '';
      apiFetch<{ messages: ChatMessage[]; partnerTyping: boolean }>(
        `/api/conversations/${activeId}/messages${qs}`
      )
        .then((res) => {
          setPartnerTyping(res.partnerTyping);
          if (res.messages.length > 0) {
            setMessages((prev) => {
              const existingIds = new Set(prev.map((m) => m.id));
              const merged = [...prev];
              for (const m of res.messages) {
                if (!existingIds.has(m.id)) merged.push(m);
              }
              return merged;
            });
            lastCursorRef.current = res.messages[res.messages.length - 1].created_at;
            onRefreshMe();
          }
        })
        .catch(() => {});
    }, 3500);

    return () => window.clearInterval(interval);
  }, [activeId, onRefreshMe]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const activeConv = conversations.find((c) => c.conversation_id === activeId) || null;

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!activeId || !draft.trim() || sending) return;
    setSending(true);
    setError('');
    try {
      const res = await apiFetch<{ message: ChatMessage }>(
        `/api/conversations/${activeId}/messages`,
        {
          method: 'POST',
          body: JSON.stringify({ content: draft.trim() }),
        }
      );
      setMessages((prev) => [...prev, res.message]);
      lastCursorRef.current = res.message.created_at;
      setDraft('');
      loadConversations();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSending(false);
    }
  }

  async function handleDelete(messageId: string) {
    if (!activeId) return;
    await apiFetch(`/api/conversations/${activeId}/messages/${messageId}`, { method: 'DELETE' });
    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, is_deleted: true, content: '' } : m))
    );
  }

  async function handleBlockPartner() {
    if (!activeConv) return;
    await apiFetch('/api/blocks', {
      method: 'POST',
      body: JSON.stringify({ blockedId: activeConv.partner.id }),
    });
    setActiveId(null);
    loadConversations();
  }

  return (
    <div className="space-y-4">
      <div className="flex items-baseline justify-between gap-4">
        <h1 className="font-display text-2xl sm:text-3xl font-medium text-[#18181B]">{t.nav.messages}</h1>
        <p className="text-xs text-[#52525B]">PostgreSQL-backed · polled every 3.5s when active</p>
      </div>

      {error && <div className="p-3 rounded-lg bg-[#F9ECEE] text-sm text-[#9F3A42]">{error}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-12 bg-white border border-[#E4E4DE] rounded-xl overflow-hidden min-h-[540px]">
        {/* Conversation list */}
        <aside className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-[#E4E4DE] divide-y divide-[#E4E4DE]">
          {conversations.length === 0 ? (
            <div className="p-6 text-sm text-[#52525B]">{t.empty.conversations}</div>
          ) : (
            conversations.map((c) => (
              <button
                key={c.conversation_id}
                type="button"
                onClick={() => setActiveId(c.conversation_id)}
                className={`w-full p-4 flex items-center gap-3 text-left transition-colors cursor-pointer ${
                  c.conversation_id === activeId ? 'bg-[#E9F0ED]/60' : 'hover:bg-[#F8F8F6]'
                }`}
              >
                <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0 bg-[#E9F0ED]">
                  <AuthImage
                    photoId={c.partner.primary_photo_id}
                    alt={c.partner.display_name}
                    fallbackLabel={c.partner.display_name}
                    className="w-full h-full"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-[#18181B] truncate">{c.partner.display_name}</p>
                    {c.unread_count > 0 && (
                      <span className="text-xs font-medium text-[#1E4A3E] tabular-nums shrink-0">
                        {c.unread_count} new
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#52525B] truncate mt-0.5">
                    {c.last_message || 'Say hello'}
                  </p>
                </div>
              </button>
            ))
          )}
        </aside>

        {/* Active thread */}
        <section className="lg:col-span-8 flex flex-col">
          {!activeConv ? (
            <div className="flex-1 flex items-center justify-center p-8 text-sm text-[#52525B]">
              {t.empty.conversations}
            </div>
          ) : (
            <>
              <div className="px-5 py-3.5 border-b border-[#E4E4DE] flex items-center justify-between gap-4">
                <div>
                  <p className="font-semibold text-sm text-[#18181B]">{activeConv.partner.display_name}</p>
                  <p className="text-xs text-[#52525B]">
                    {partnerTyping
                      ? 'Typing...'
                      : activeConv.partner.is_online
                      ? t.common.online
                      : t.common.offline}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenReport(activeConv.partner.id, 'MESSAGE', activeConv.conversation_id)}
                    className="inline-flex items-center gap-1 text-xs text-[#52525B] hover:text-[#9F3A42] cursor-pointer"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    <span>{t.common.report}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleBlockPartner}
                    className="inline-flex items-center gap-1 text-xs text-[#52525B] hover:text-[#9F3A42] cursor-pointer"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    <span>{t.common.block}</span>
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-3 max-h-[420px]">
                {messages.length === 0 ? (
                  <p className="text-sm text-[#52525B] text-center py-8">Start the conversation respectfully.</p>
                ) : (
                  messages.map((m) => {
                    const isMine = m.sender_id === currentUserId;
                    return (
                      <div key={m.id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                        <div
                          className={`group max-w-[78%] px-4 py-2.5 rounded-xl text-sm leading-relaxed ${
                            m.is_deleted
                              ? 'bg-[#F1F1ED] text-[#52525B] italic'
                              : isMine
                              ? 'bg-[#1E4A3E] text-white'
                              : 'bg-[#F1F1ED] text-[#18181B]'
                          }`}
                        >
                          {m.is_deleted ? 'Message deleted' : m.content}
                        </div>
                        <div className="flex items-center gap-2 mt-1 text-[11px] text-[#52525B]">
                          <span className="tabular-nums">
                            {new Date(m.created_at).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                          {isMine && !m.is_deleted && (
                            <button
                              type="button"
                              onClick={() => handleDelete(m.id)}
                              className="hover:text-[#9F3A42] cursor-pointer"
                              aria-label="Delete message"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={bottomRef} />
              </div>

              <form onSubmit={handleSend} className="p-4 border-t border-[#E4E4DE] flex items-center gap-2">
                <input
                  type="text"
                  value={draft}
                  onChange={(e) => {
                    setDraft(e.target.value);
                    if (activeId && e.target.value.length === 1) {
                      apiFetch(`/api/conversations/${activeId}/typing`, { method: 'POST' }).catch(() => {});
                    }
                  }}
                  placeholder="Write a message in English, සිංහල, or தமிழ்..."
                  className="flex-1 px-4 py-2.5 text-sm border border-[#E4E4DE] rounded-lg focus:border-[#1E4A3E] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!draft.trim() || sending}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-white bg-[#1E4A3E] hover:bg-[#163930] disabled:opacity-50 rounded-lg cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>{t.common.send}</span>
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
