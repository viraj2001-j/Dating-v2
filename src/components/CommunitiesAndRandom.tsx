import { useCallback, useEffect, useRef, useState } from 'react';
import { Flag, Lock, Plus, Send, Trash2, Users } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { Dictionary, Locale } from '../i18n/translations';
import type { ChatMessage, ChatRoom, GroupItem } from '../types';

// --- PUBLIC CHATROOMS ---

export function ChatroomsView({
  t,
  locale,
  currentUserId,
  isStaff,
  onOpenReport,
}: {
  t: Dictionary;
  locale: Locale;
  currentUserId: string;
  isStaff: boolean;
  onOpenReport: (userId: string, contextType: 'CHATROOM', contextId?: string) => void;
}) {
  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [activeRoom, setActiveRoom] = useState<ChatRoom | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [members, setMembers] = useState<Array<{ user_id: string; display_name: string; role: string; is_online: boolean }>>([]);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const lastCursorRef = useRef<string | null>(null);

  const loadRooms = useCallback(async () => {
    const res = await apiFetch<{ rooms: ChatRoom[] }>('/api/chatrooms');
    setRooms(res.rooms);
    if (activeRoom) {
      const updated = res.rooms.find((r) => r.id === activeRoom.id);
      if (updated) setActiveRoom(updated);
    }
  }, [activeRoom]);

  useEffect(() => {
    loadRooms().catch((err) => setError((err as Error).message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!activeRoom) return;
    lastCursorRef.current = null;
    setMessages([]);
    const fetchMsgs = (after?: string | null) => {
      const qs = after ? `?after=${encodeURIComponent(after)}` : '';
      apiFetch<{
        messages: ChatMessage[];
        members: Array<{ user_id: string; display_name: string; role: string; is_online: boolean }>;
      }>(`/api/chatrooms/${activeRoom.id}/messages${qs}`)
        .then((res) => {
          setMembers(res.members);
          if (res.messages.length > 0) {
            setMessages((prev) => {
              const seen = new Set(prev.map((m) => m.id));
              const next = after ? [...prev] : [];
              for (const m of res.messages) {
                if (!after || !seen.has(m.id)) next.push(m);
              }
              return next;
            });
            lastCursorRef.current = res.messages[res.messages.length - 1].created_at;
          }
        })
        .catch(() => {});
    };

    fetchMsgs(null);
    const interval = window.setInterval(() => {
      if (!document.hidden) fetchMsgs(lastCursorRef.current);
    }, 4000);
    return () => window.clearInterval(interval);
  }, [activeRoom?.id]);

  const roomName = (r: ChatRoom) => (locale === 'si' ? r.name_si : locale === 'ta' ? r.name_ta : r.name_en);
  const roomDesc = (r: ChatRoom) =>
    locale === 'si' ? r.description_si : locale === 'ta' ? r.description_ta : r.description_en;

  async function joinRoom(room: ChatRoom) {
    setError('');
    try {
      await apiFetch(`/api/chatrooms/${room.id}/join`, { method: 'POST' });
      const updated = { ...room, is_joined: true };
      setActiveRoom(updated);
      loadRooms();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function leaveRoom(room: ChatRoom) {
    await apiFetch(`/api/chatrooms/${room.id}/leave`, { method: 'POST' });
    setActiveRoom(null);
    loadRooms();
  }

  async function sendRoomMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!activeRoom || !draft.trim()) return;
    setError('');
    try {
      const res = await apiFetch<{ message: ChatMessage }>(`/api/chatrooms/${activeRoom.id}/messages`, {
        method: 'POST',
        body: JSON.stringify({ content: draft.trim() }),
      });
      setMessages((prev) => [...prev, res.message]);
      lastCursorRef.current = res.message.created_at;
      setDraft('');
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function removeMsg(msgId: string) {
    if (!activeRoom) return;
    await apiFetch(`/api/chatrooms/${activeRoom.id}/messages/${msgId}/remove`, { method: 'POST' });
    setMessages((prev) => prev.map((m) => (m.id === msgId ? { ...m, is_removed: true, content: '' } : m)));
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-medium text-[#18181B]">{t.nav.chatrooms}</h1>
        <p className="text-sm text-[#52525B] mt-1">
          Public rooms backed by PostgreSQL. Empty rooms honestly show 0 members online.
        </p>
      </div>

      {error && <div className="p-3 rounded-lg bg-[#F9ECEE] text-sm text-[#9F3A42]">{error}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 space-y-3">
          {rooms.map((room) => (
            <button
              key={room.id}
              type="button"
              onClick={() => setActiveRoom(room)}
              className={`w-full p-4 text-left bg-white border rounded-xl transition-colors cursor-pointer ${
                activeRoom?.id === room.id ? 'border-[#1E4A3E]' : 'border-[#E4E4DE] hover:border-[#18181B]/30'
              }`}
            >
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-semibold text-sm text-[#18181B]">{roomName(room)}</h3>
                <span className="text-xs text-[#52525B] tabular-nums shrink-0">
                  {room.online_count} online
                </span>
              </div>
              <p className="text-xs text-[#52525B] mt-1 line-clamp-2">{roomDesc(room)}</p>
              <p className="text-[11px] text-[#52525B] mt-2 tabular-nums">
                {room.member_count} joined · {room.slow_mode_seconds}s slow mode
                {room.is_joined ? ' · Joined' : ''}
              </p>
            </button>
          ))}
        </div>

        <div className="lg:col-span-8 bg-white border border-[#E4E4DE] rounded-xl flex flex-col min-h-[520px]">
          {!activeRoom ? (
            <div className="flex-1 flex items-center justify-center p-8 text-sm text-[#52525B]">
              Select a public chatroom to read rules and participate.
            </div>
          ) : (
            <>
              <div className="p-4 border-b border-[#E4E4DE] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-semibold text-[#18181B]">{roomName(activeRoom)}</h2>
                  <p className="text-xs text-[#52525B] mt-0.5">{activeRoom.rules_en}</p>
                </div>
                {activeRoom.is_joined ? (
                  <button
                    type="button"
                    onClick={() => leaveRoom(activeRoom)}
                    className="px-3 py-1.5 text-xs border border-[#E4E4DE] rounded-lg text-[#52525B] hover:text-[#9F3A42] cursor-pointer"
                  >
                    {t.common.leave}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => joinRoom(activeRoom)}
                    className="px-4 py-1.5 text-xs font-medium text-white bg-[#1E4A3E] rounded-lg cursor-pointer"
                  >
                    {t.common.join}
                  </button>
                )}
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-3 max-h-[380px]">
                {messages.length === 0 ? (
                  <p className="text-sm text-[#52525B] text-center py-8">{t.empty.roomMessages}</p>
                ) : (
                  messages.map((m) => (
                    <div key={m.id} className="flex items-start justify-between gap-3 text-sm">
                      <div className="min-w-0">
                        <span className="font-semibold text-[#18181B] mr-2">{m.sender_name}</span>
                        <span className="text-[11px] text-[#52525B] tabular-nums">
                          {new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                        <p className={`mt-0.5 ${m.is_removed ? 'italic text-[#52525B]' : 'text-[#18181B]'}`}>
                          {m.is_removed ? 'Message removed' : m.content}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 text-[#52525B]">
                        {m.sender_id !== currentUserId && !m.is_removed && (
                          <button
                            type="button"
                            onClick={() => onOpenReport(m.sender_id, 'CHATROOM', activeRoom.id)}
                            className="hover:text-[#9F3A42] cursor-pointer"
                            aria-label="Report"
                          >
                            <Flag className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {(m.sender_id === currentUserId || isStaff || activeRoom.my_role === 'MODERATOR') &&
                          !m.is_removed && (
                            <button
                              type="button"
                              onClick={() => removeMsg(m.id)}
                              className="hover:text-[#9F3A42] cursor-pointer"
                              aria-label="Remove message"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="px-4 py-2 border-t border-[#E4E4DE] text-xs text-[#52525B] bg-[#F8F8F6]">
                Active members in room: {members.length}
                {members.length > 0 && ` · ${members.map((x) => x.display_name).slice(0, 6).join(', ')}`}
              </div>

              {activeRoom.is_joined ? (
                <form onSubmit={sendRoomMessage} className="p-4 border-t border-[#E4E4DE] flex gap-2">
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Write in Sinhala, Tamil, or English..."
                    className="flex-1 px-3.5 py-2 text-sm border border-[#E4E4DE] rounded-lg focus:border-[#1E4A3E] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!draft.trim()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#1E4A3E] rounded-lg cursor-pointer disabled:opacity-50"
                  >
                    <Send className="w-4 h-4" />
                    <span>{t.common.send}</span>
                  </button>
                </form>
              ) : (
                <div className="p-4 border-t border-[#E4E4DE] text-center text-sm text-[#52525B]">
                  Join this room to send messages.
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// --- INTEREST-BASED GROUPS ---

export function GroupsView({ t, currentUserId }: { t: Dictionary; currentUserId: string }) {
  const [groups, setGroups] = useState<GroupItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<{
    group: GroupItem;
    myMembership: { role: string; status: string } | null;
    canViewContent: boolean;
    posts: Array<{ id: string; title: string; content: string; author_name: string; is_announcement: boolean; created_at: string }>;
    pendingRequests: Array<{ user_id: string; display_name: string }>;
  } | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Travel & Outdoors');
  const [privacy, setPrivacy] = useState<'PUBLIC' | 'PRIVATE'>('PUBLIC');
  const [postContent, setPostContent] = useState('');
  const [error, setError] = useState('');

  const loadGroups = useCallback(async () => {
    const res = await apiFetch<{ groups: GroupItem[] }>('/api/groups');
    setGroups(res.groups);
  }, []);

  const loadDetail = useCallback(async (id: string) => {
    const res = await apiFetch<typeof detail>(`/api/groups/${id}`);
    setDetail(res);
  }, []);

  useEffect(() => {
    loadGroups().catch((err) => setError((err as Error).message));
  }, [loadGroups]);

  useEffect(() => {
    if (selectedId) loadDetail(selectedId).catch((err) => setError((err as Error).message));
  }, [selectedId, loadDetail]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      const res = await apiFetch<{ group: GroupItem }>('/api/groups', {
        method: 'POST',
        body: JSON.stringify({ name, description, category, privacy }),
      });
      setShowCreate(false);
      setName('');
      setDescription('');
      await loadGroups();
      setSelectedId(res.group.id);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function handleJoin(id: string) {
    await apiFetch(`/api/groups/${id}/join`, { method: 'POST' });
    loadGroups();
    if (selectedId === id) loadDetail(id);
  }

  async function handlePost(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedId || !postContent.trim()) return;
    await apiFetch(`/api/groups/${selectedId}/posts`, {
      method: 'POST',
      body: JSON.stringify({ content: postContent.trim() }),
    });
    setPostContent('');
    loadDetail(selectedId);
  }

  async function handleDecide(userId: string, decision: 'APPROVE' | 'REJECT') {
    if (!selectedId) return;
    await apiFetch(`/api/groups/${selectedId}/members/${userId}/decide`, {
      method: 'POST',
      body: JSON.stringify({ decision }),
    });
    loadDetail(selectedId);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-medium text-[#18181B]">{t.nav.groups}</h1>
          <p className="text-sm text-[#52525B] mt-1">Create or join public and private interest communities.</p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#1E4A3E] rounded-lg cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{t.common.create}</span>
        </button>
      </div>

      {error && <div className="p-3 rounded-lg bg-[#F9ECEE] text-sm text-[#9F3A42]">{error}</div>}

      {showCreate && (
        <form onSubmit={handleCreate} className="bg-white border border-[#E4E4DE] rounded-xl p-6 space-y-4">
          <h2 className="font-semibold text-[#18181B]">Create community group</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              type="text"
              required
              minLength={3}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Group name"
              className="px-3.5 py-2 text-sm border border-[#E4E4DE] rounded-lg"
            />
            <select
              value={privacy}
              onChange={(e) => setPrivacy(e.target.value as 'PUBLIC' | 'PRIVATE')}
              className="px-3.5 py-2 text-sm border border-[#E4E4DE] rounded-lg bg-white"
            >
              <option value="PUBLIC">Public (anyone can read)</option>
              <option value="PRIVATE">Private (approval required)</option>
            </select>
          </div>
          <input
            type="text"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="Category (e.g. Hiking, Books, Diaspora)"
            className="w-full px-3.5 py-2 text-sm border border-[#E4E4DE] rounded-lg"
          />
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            placeholder="What is this group about?"
            className="w-full px-3.5 py-2 text-sm border border-[#E4E4DE] rounded-lg"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 text-sm border border-[#E4E4DE] rounded-lg cursor-pointer"
            >
              {t.common.cancel}
            </button>
            <button type="submit" className="px-4 py-2 text-sm font-medium text-white bg-[#1E4A3E] rounded-lg cursor-pointer">
              {t.common.create}
            </button>
          </div>
        </form>
      )}

      {selectedId && detail ? (
        <div className="bg-white border border-[#E4E4DE] rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E4E4DE] pb-4">
            <div>
              <button
                type="button"
                onClick={() => {
                  setSelectedId(null);
                  setDetail(null);
                }}
                className="text-xs text-[#1E4A3E] hover:underline mb-2 cursor-pointer"
              >
                ← Back to all groups
              </button>
              <h2 className="font-display text-2xl font-medium text-[#18181B] flex items-center gap-2">
                {detail.group.privacy === 'PRIVATE' && <Lock className="w-4 h-4 text-[#52525B]" />}
                <span>{detail.group.name}</span>
              </h2>
              <p className="text-sm text-[#52525B] mt-1">{detail.group.description}</p>
            </div>
            <div className="flex items-center gap-2">
              {!detail.myMembership && (
                <button
                  type="button"
                  onClick={() => handleJoin(detail.group.id)}
                  className="px-4 py-2 text-sm font-medium text-white bg-[#1E4A3E] rounded-lg cursor-pointer"
                >
                  {detail.group.privacy === 'PRIVATE' ? 'Request to join' : t.common.join}
                </button>
              )}
              {detail.myMembership?.status === 'PENDING' && (
                <span className="text-xs text-[#52525B]">Join request pending</span>
              )}
              {detail.group.owner_id === currentUserId && (
                <button
                  type="button"
                  onClick={async () => {
                    await apiFetch(`/api/groups/${detail.group.id}`, { method: 'DELETE' });
                    setSelectedId(null);
                    setDetail(null);
                    loadGroups();
                  }}
                  className="px-3 py-2 text-xs text-[#9F3A42] border border-[#E4E4DE] rounded-lg cursor-pointer"
                >
                  {t.common.delete}
                </button>
              )}
            </div>
          </div>

          {detail.pendingRequests.length > 0 && (
            <div className="p-4 bg-[#F8F8F6] rounded-lg space-y-2">
              <p className="text-xs font-semibold text-[#18181B]">Pending join requests</p>
              {detail.pendingRequests.map((req) => (
                <div key={req.user_id} className="flex items-center justify-between text-sm">
                  <span>{req.display_name}</span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleDecide(req.user_id, 'APPROVE')}
                      className="text-xs font-medium text-[#1E4A3E] cursor-pointer"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDecide(req.user_id, 'REJECT')}
                      className="text-xs text-[#9F3A42] cursor-pointer"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {!detail.canViewContent ? (
            <p className="text-sm text-[#52525B] py-6">
              This is a private group. Join approval is required to view discussions.
            </p>
          ) : (
            <div className="space-y-4">
              {detail.myMembership?.status === 'ACTIVE' && (
                <form onSubmit={handlePost} className="flex gap-2">
                  <input
                    type="text"
                    value={postContent}
                    onChange={(e) => setPostContent(e.target.value)}
                    placeholder="Share a discussion update..."
                    className="flex-1 px-3.5 py-2 text-sm border border-[#E4E4DE] rounded-lg"
                  />
                  <button
                    type="submit"
                    disabled={!postContent.trim()}
                    className="px-4 py-2 text-sm font-medium text-white bg-[#1E4A3E] rounded-lg cursor-pointer disabled:opacity-50"
                  >
                    Post
                  </button>
                </form>
              )}
              <div className="divide-y divide-[#E4E4DE]">
                {detail.posts.length === 0 ? (
                  <p className="text-sm text-[#52525B] py-6">No posts yet.</p>
                ) : (
                  detail.posts.map((p) => (
                    <article key={p.id} className="py-4">
                      <p className="text-xs text-[#52525B]">
                        <span className="font-semibold text-[#18181B]">{p.author_name}</span> ·{' '}
                        {new Date(p.created_at).toLocaleDateString()}
                      </p>
                      <p className="text-sm text-[#18181B] mt-1 leading-relaxed">{p.content}</p>
                    </article>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      ) : groups.length === 0 ? (
        <div className="bg-white border border-[#E4E4DE] rounded-xl p-10 text-center text-sm text-[#52525B]">
          {t.empty.groups}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {groups.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setSelectedId(g.id)}
              className="p-5 text-left bg-white border border-[#E4E4DE] hover:border-[#1E4A3E] rounded-xl transition-colors cursor-pointer flex flex-col justify-between gap-4"
            >
              <div>
                <p className="text-xs text-[#52525B]">
                  {g.category} · {g.privacy === 'PRIVATE' ? 'Private' : 'Public'}
                </p>
                <h3 className="font-semibold text-[#18181B] mt-1">{g.name}</h3>
                {g.description && <p className="text-sm text-[#52525B] mt-1.5 line-clamp-2">{g.description}</p>}
              </div>
              <div className="flex items-center gap-1.5 text-xs text-[#52525B] tabular-nums">
                <Users className="w-3.5 h-3.5" />
                <span>{g.member_count} members · {g.post_count} posts</span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// --- RANDOM CHAT (ATOMIC POSTGRESQL QUEUE) ---

export function RandomChatView({
  t,
  currentUserId,
  onOpenReport,
}: {
  t: Dictionary;
  currentUserId: string;
  onOpenReport: (userId: string, contextType: 'RANDOM_CHAT', contextId?: string) => void;
}) {
  const [state, setState] = useState<'IDLE' | 'WAITING' | 'ACTIVE'>('IDLE');
  const [language, setLanguage] = useState('any');
  const [rulesAccepted, setRulesAccepted] = useState(false);
  const [session, setSession] = useState<{ id: string; partnerId: string; partnerName: string; language: string } | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const syncState = useCallback(async () => {
    try {
      const res = await apiFetch<{
        state: 'IDLE' | 'WAITING' | 'ACTIVE';
        session?: { id: string; partnerId: string; partnerName: string; language: string };
        messages: ChatMessage[];
        lastEnded?: { status: string } | null;
      }>('/api/random/state');
      if (state === 'ACTIVE' && res.state === 'IDLE') {
        setNotice(t.random.partnerLeft);
      }
      setState(res.state);
      setSession(res.session || null);
      setMessages(res.messages || []);
    } catch {
      // ignore transient polling error
    }
  }, [state, t.random.partnerLeft]);

  useEffect(() => {
    syncState();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (state === 'IDLE') return;
    const interval = window.setInterval(() => {
      if (!document.hidden) syncState();
    }, 2500);
    return () => window.clearInterval(interval);
  }, [state, syncState]);

  async function handleJoin() {
    setError('');
    setNotice('');
    try {
      await apiFetch('/api/random/join', {
        method: 'POST',
        body: JSON.stringify({ language }),
      });
      await syncState();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function handleCancel() {
    await apiFetch('/api/random/cancel', { method: 'POST' });
    setState('IDLE');
  }

  async function handleSkip() {
    await apiFetch('/api/random/skip', { method: 'POST' });
    setSession(null);
    setMessages([]);
    setState('IDLE');
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.trim()) return;
    setError('');
    try {
      const res = await apiFetch<{ message: ChatMessage }>('/api/random/messages', {
        method: 'POST',
        body: JSON.stringify({ content: draft.trim() }),
      });
      setMessages((prev) => [...prev, res.message]);
      setDraft('');
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-medium text-[#18181B]">{t.random.title}</h1>
        <p className="text-sm text-[#52525B] mt-1">{t.random.subtitle}</p>
        <p className="text-xs text-[#52525B] mt-1">{t.random.noteRealOnly}</p>
      </div>

      {notice && <div className="p-3 rounded-lg bg-[#E9F0ED] text-sm text-[#1E4A3E]">{notice}</div>}
      {error && <div className="p-3 rounded-lg bg-[#F9ECEE] text-sm text-[#9F3A42]">{error}</div>}

      {state === 'IDLE' && (
        <div className="bg-white border border-[#E4E4DE] rounded-xl p-6 space-y-5">
          <div>
            <label className="block text-sm font-medium text-[#18181B] mb-1.5">{t.random.languageLabel}</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full max-w-xs px-3.5 py-2.5 text-sm border border-[#E4E4DE] rounded-lg bg-white"
            >
              <option value="any">Any language</option>
              <option value="en">English</option>
              <option value="si">Sinhala (සිංහල)</option>
              <option value="ta">Tamil (தமிழ்)</option>
            </select>
          </div>
          <label className="flex items-start gap-2.5 text-sm text-[#52525B] cursor-pointer">
            <input
              type="checkbox"
              checked={rulesAccepted}
              onChange={(e) => setRulesAccepted(e.target.checked)}
              className="mt-1 accent-[#1E4A3E]"
            />
            <span>{t.random.rulesAck}</span>
          </label>
          <button
            type="button"
            disabled={!rulesAccepted}
            onClick={handleJoin}
            className="px-6 py-2.5 text-sm font-medium text-white bg-[#1E4A3E] hover:bg-[#163930] disabled:opacity-50 rounded-lg cursor-pointer"
          >
            {t.random.startBtn}
          </button>
        </div>
      )}

      {state === 'WAITING' && (
        <div className="bg-white border border-[#E4E4DE] rounded-xl p-10 text-center space-y-4">
          <h2 className="font-display text-xl font-medium text-[#18181B]">{t.random.waitingTitle}</h2>
          <p className="text-sm text-[#52525B] max-w-md mx-auto leading-relaxed">{t.random.waitingBody}</p>
          <button
            type="button"
            onClick={handleCancel}
            className="px-5 py-2 text-sm border border-[#E4E4DE] rounded-lg hover:text-[#9F3A42] cursor-pointer"
          >
            {t.random.cancelBtn}
          </button>
        </div>
      )}

      {state === 'ACTIVE' && session && (
        <div className="bg-white border border-[#E4E4DE] rounded-xl overflow-hidden flex flex-col min-h-[460px]">
          <div className="px-5 py-3.5 border-b border-[#E4E4DE] flex items-center justify-between gap-4">
            <div>
              <p className="font-semibold text-sm text-[#18181B]">Connected with {session.partnerName}</p>
              <p className="text-xs text-[#52525B]">Language: {session.language.toUpperCase()}</p>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onOpenReport(session.partnerId, 'RANDOM_CHAT', session.id)}
                className="text-xs text-[#52525B] hover:text-[#9F3A42] inline-flex items-center gap-1 cursor-pointer"
              >
                <Flag className="w-3.5 h-3.5" />
                <span>{t.common.report}</span>
              </button>
              <button
                type="button"
                onClick={handleSkip}
                className="px-3 py-1.5 text-xs border border-[#E4E4DE] rounded-lg hover:text-[#9F3A42] cursor-pointer"
              >
                {t.random.skipBtn}
              </button>
            </div>
          </div>

          <div className="flex-1 p-5 space-y-3 overflow-y-auto max-h-[340px]">
            {messages.length === 0 ? (
              <p className="text-sm text-[#52525B] text-center py-8">Say hello to start your conversation.</p>
            ) : (
              messages.map((m) => {
                const mine = m.sender_id === currentUserId;
                return (
                  <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                    <div
                      className={`max-w-[78%] px-4 py-2 rounded-xl text-sm ${
                        mine ? 'bg-[#1E4A3E] text-white' : 'bg-[#F1F1ED] text-[#18181B]'
                      }`}
                    >
                      {m.content}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <form onSubmit={handleSend} className="p-4 border-t border-[#E4E4DE] flex gap-2">
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Write a respectful message..."
              className="flex-1 px-3.5 py-2 text-sm border border-[#E4E4DE] rounded-lg focus:border-[#1E4A3E] focus:outline-none"
            />
            <button
              type="submit"
              disabled={!draft.trim()}
              className="px-4 py-2 text-sm font-medium text-white bg-[#1E4A3E] rounded-lg cursor-pointer disabled:opacity-50"
            >
              {t.common.send}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
