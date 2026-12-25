import { useCallback, useEffect, useState } from 'react';
import { Ban, Flag, Heart, MessageCircle, SlidersHorizontal, X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { AuthImage } from './AuthImage';
import type { Dictionary, Locale } from '../i18n/translations';
import type { DiscoveryMember, District, LikeItem, MatchItem, Province } from '../types';

interface DiscoverProps {
  t: Dictionary;
  locale: Locale;
  provinces: Province[];
  districts: District[];
  onOpenReport: (userId: string, contextType: 'PROFILE' | 'MESSAGE' | 'CHATROOM' | 'GROUP' | 'RANDOM_CHAT') => void;
  onOpenConversation: (conversationId: string) => void;
  onRefreshMe: () => void;
}

export function DiscoverView({
  t,
  locale,
  provinces,
  districts,
  onOpenReport,
  onOpenConversation,
  onRefreshMe,
}: DiscoverProps) {
  const [members, setMembers] = useState<DiscoveryMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [showFilters, setShowFilters] = useState(false);
  const [minAge, setMinAge] = useState(18);
  const [maxAge, setMaxAge] = useState(65);
  const [provinceId, setProvinceId] = useState('');
  const [districtId, setDistrictId] = useState('');
  const [language, setLanguage] = useState('');
  const [intention, setIntention] = useState('');
  const [selected, setSelected] = useState<DiscoveryMember | null>(null);
  const [matchNotice, setMatchNotice] = useState<{ conversationId: string; name: string } | null>(null);
  const [error, setError] = useState('');

  const loadFeed = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams();
      qs.set('minAge', String(minAge));
      qs.set('maxAge', String(maxAge));
      if (provinceId) qs.set('provinceId', provinceId);
      if (districtId) qs.set('districtId', districtId);
      if (language) qs.set('language', language);
      if (intention) qs.set('intention', intention);
      const data = await apiFetch<{ profiles: DiscoveryMember[] }>(`/api/discovery?${qs.toString()}`);
      setMembers(data.profiles);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [minAge, maxAge, provinceId, districtId, language, intention]);

  useEffect(() => {
    loadFeed();
  }, [loadFeed]);

  async function handleSwipe(member: DiscoveryMember, action: 'LIKE' | 'PASS') {
    try {
      const res = await apiFetch<{ matched: boolean; conversationId?: string }>('/api/discovery/swipe', {
        method: 'POST',
        body: JSON.stringify({ targetId: member.id, action }),
      });
      setMembers((prev) => prev.filter((m) => m.id !== member.id));
      if (selected?.id === member.id) setSelected(null);
      if (res.matched && res.conversationId) {
        setMatchNotice({ conversationId: res.conversationId, name: member.display_name });
      }
      onRefreshMe();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function handleBlock(member: DiscoveryMember) {
    try {
      await apiFetch('/api/blocks', {
        method: 'POST',
        body: JSON.stringify({ blockedId: member.id }),
      });
      setMembers((prev) => prev.filter((m) => m.id !== member.id));
      if (selected?.id === member.id) setSelected(null);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  const localizedName = (row: { name_en: string; name_si: string; name_ta: string }) =>
    locale === 'si' ? row.name_si : locale === 'ta' ? row.name_ta : row.name_en;

  const filteredDistricts = provinceId
    ? districts.filter((d) => String(d.province_id) === provinceId)
    : districts;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-medium text-[#18181B]">
            {t.discovery.title}
          </h1>
          <p className="text-sm text-[#52525B] mt-1">{t.discovery.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => setShowFilters((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-white border border-[#E4E4DE] hover:border-[#18181B]/30 rounded-lg cursor-pointer"
        >
          <SlidersHorizontal className="w-4 h-4" />
          <span>{t.discovery.filters}</span>
        </button>
      </div>

      {matchNotice && (
        <div className="p-4 rounded-xl bg-[#E9F0ED] border border-[#1E4A3E]/20 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[#1E4A3E]">{t.discovery.matchedBanner}</p>
            <p className="text-sm text-[#18181B] mt-0.5">{matchNotice.name}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenConversation(matchNotice.conversationId)}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1E4A3E] hover:bg-[#163930] rounded-lg cursor-pointer"
            >
              <MessageCircle className="w-4 h-4" />
              <span>{t.nav.messages}</span>
            </button>
            <button
              type="button"
              onClick={() => setMatchNotice(null)}
              className="p-2 text-[#52525B] hover:text-[#18181B] cursor-pointer"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {showFilters && (
        <div className="p-5 bg-white border border-[#E4E4DE] rounded-xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="flex items-center gap-2">
            <div className="flex-1">
              <label className="block text-xs text-[#52525B] mb-1">{t.discovery.minAge}</label>
              <input
                type="number"
                min={18}
                max={99}
                value={minAge}
                onChange={(e) => setMinAge(Math.max(18, Number(e.target.value) || 18))}
                className="w-full px-3 py-2 text-sm border border-[#E4E4DE] rounded-lg tabular-nums"
              />
            </div>
            <div className="flex-1">
              <label className="block text-xs text-[#52525B] mb-1">{t.discovery.maxAge}</label>
              <input
                type="number"
                min={18}
                max={99}
                value={maxAge}
                onChange={(e) => setMaxAge(Math.min(99, Number(e.target.value) || 65))}
                className="w-full px-3 py-2 text-sm border border-[#E4E4DE] rounded-lg tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#52525B] mb-1">{t.discovery.province}</label>
            <select
              value={provinceId}
              onChange={(e) => {
                setProvinceId(e.target.value);
                setDistrictId('');
              }}
              className="w-full px-3 py-2 text-sm border border-[#E4E4DE] rounded-lg bg-white"
            >
              <option value="">{t.discovery.all}</option>
              {provinces.map((p) => (
                <option key={p.id} value={p.id}>
                  {localizedName(p)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs text-[#52525B] mb-1">{t.discovery.district}</label>
            <select
              value={districtId}
              onChange={(e) => setDistrictId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E4E4DE] rounded-lg bg-white"
            >
              <option value="">{t.discovery.all}</option>
              {filteredDistricts.map((d) => (
                <option key={d.id} value={d.id}>
                  {localizedName(d)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs text-[#52525B] mb-1">{t.discovery.language}</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E4E4DE] rounded-lg bg-white"
            >
              <option value="">{t.discovery.all}</option>
              <option value="en">English</option>
              <option value="si">Sinhala (සිංහල)</option>
              <option value="ta">Tamil (தமிழ்)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-[#52525B] mb-1">{t.discovery.intention}</label>
            <select
              value={intention}
              onChange={(e) => setIntention(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-[#E4E4DE] rounded-lg bg-white"
            >
              <option value="">{t.discovery.all}</option>
              {Object.entries(t.intentions).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end">
            <button
              type="button"
              onClick={() => {
                setMinAge(18);
                setMaxAge(65);
                setProvinceId('');
                setDistrictId('');
                setLanguage('');
                setIntention('');
              }}
              className="px-4 py-2 text-sm text-[#52525B] hover:text-[#18181B] border border-[#E4E4DE] rounded-lg cursor-pointer"
            >
              {t.discovery.resetFilters}
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-lg bg-[#F9ECEE] text-sm text-[#9F3A42]">{error}</div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-96 bg-white border border-[#E4E4DE] rounded-xl animate-pulse" />
          ))}
        </div>
      ) : members.length === 0 ? (
        <div className="bg-white border border-[#E4E4DE] rounded-xl p-12 text-center">
          <h2 className="font-display text-xl font-medium text-[#18181B]">{t.discovery.emptyTitle}</h2>
          <p className="text-sm text-[#52525B] max-w-md mx-auto mt-2 leading-relaxed">
            {t.discovery.emptyBody}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {members.map((member) => {
            const primaryPhoto = member.photos?.find((p) => p.is_primary) || member.photos?.[0];
            const locationParts = [member.district_name, member.country_name].filter(Boolean);
            return (
              <article
                key={member.id}
                className="bg-white border border-[#E4E4DE] rounded-xl overflow-hidden flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => setSelected(member)}
                  className="block w-full aspect-[4/3] bg-[#E9F0ED] cursor-pointer text-left"
                >
                  <AuthImage
                    photoId={primaryPhoto?.id}
                    alt={member.display_name}
                    fallbackLabel={member.display_name}
                    className="w-full h-full"
                  />
                </button>
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="text-lg font-semibold text-[#18181B] truncate">
                        {member.display_name}, <span className="tabular-nums font-normal">{member.age}</span>
                      </h3>
                      {member.is_online && (
                        <span className="text-xs text-[#1E4A3E] font-medium shrink-0">{t.common.online}</span>
                      )}
                    </div>
                    <p className="text-xs text-[#52525B]">
                      {t.intentions[member.relationship_intention] || member.relationship_intention}
                      {locationParts.length > 0 ? ` · ${locationParts.join(', ')}` : ''}
                    </p>
                    {member.bio && (
                      <p className="text-sm text-[#52525B] line-clamp-2 leading-relaxed">{member.bio}</p>
                    )}
                    {member.sharedSignals &&
                      (member.sharedSignals.sharedInterests.length > 0 ||
                        member.sharedSignals.sharedLanguages.length > 0) && (
                        <p className="text-xs text-[#1E4A3E]">
                          {t.discovery.sharedLabel}:{' '}
                          {[
                            ...member.sharedSignals.sharedLanguages.map((l) => l.toUpperCase()),
                            ...member.sharedSignals.sharedInterests.slice(0, 3),
                          ].join(' · ')}
                        </p>
                      )}
                  </div>

                  <div className="flex items-center gap-2 pt-3 border-t border-[#E4E4DE]">
                    <button
                      type="button"
                      onClick={() => handleSwipe(member, 'PASS')}
                      className="flex-1 py-2 px-3 text-sm font-medium text-[#52525B] bg-[#F8F8F6] hover:bg-[#F1F1ED] rounded-lg transition-colors cursor-pointer"
                    >
                      {t.discovery.pass}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSwipe(member, 'LIKE')}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 text-sm font-medium text-white bg-[#1E4A3E] hover:bg-[#163930] rounded-lg transition-colors cursor-pointer"
                    >
                      <Heart className="w-4 h-4" />
                      <span>{t.discovery.like}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Member detail modal */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white rounded-xl border border-[#E4E4DE]">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E4E4DE]">
              <h2 className="font-display text-xl font-medium">
                {selected.display_name}, <span className="tabular-nums">{selected.age}</span>
              </h2>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-1.5 text-[#52525B] hover:text-[#18181B] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="aspect-[16/10] bg-[#E9F0ED]">
              <AuthImage
                photoId={selected.photos?.[0]?.id}
                alt={selected.display_name}
                fallbackLabel={selected.display_name}
                className="w-full h-full"
              />
            </div>
            <div className="p-6 space-y-4">
              <div className="text-sm text-[#52525B]">
                {t.intentions[selected.relationship_intention]}
                {selected.district_name ? ` · ${selected.district_name}` : ''}
                {selected.profession ? ` · ${selected.profession}` : ''}
              </div>
              {selected.bio && <p className="text-[15px] text-[#18181B] leading-relaxed">{selected.bio}</p>}
              {selected.languages.length > 0 && (
                <p className="text-sm text-[#52525B]">
                  <span className="font-medium text-[#18181B]">Languages:</span>{' '}
                  {selected.languages.join(' · ')}
                </p>
              )}
              {selected.interests.length > 0 && (
                <p className="text-sm text-[#52525B]">
                  <span className="font-medium text-[#18181B]">Interests:</span>{' '}
                  {selected.interests.join(' · ')}
                </p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#E4E4DE]">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      onOpenReport(selected.id, 'PROFILE');
                      setSelected(null);
                    }}
                    className="inline-flex items-center gap-1.5 text-xs text-[#52525B] hover:text-[#9F3A42] cursor-pointer"
                  >
                    <Flag className="w-3.5 h-3.5" />
                    <span>{t.discovery.report}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleBlock(selected)}
                    className="inline-flex items-center gap-1.5 text-xs text-[#52525B] hover:text-[#9F3A42] cursor-pointer"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    <span>{t.discovery.block}</span>
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleSwipe(selected, 'PASS')}
                    className="px-4 py-2 text-sm font-medium text-[#52525B] bg-[#F8F8F6] rounded-lg cursor-pointer"
                  >
                    {t.discovery.pass}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwipe(selected, 'LIKE')}
                    className="px-4 py-2 text-sm font-medium text-white bg-[#1E4A3E] rounded-lg cursor-pointer"
                  >
                    {t.discovery.like}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function LikesView({
  t,
  onLikeBack,
}: {
  t: Dictionary;
  onLikeBack: (targetId: string) => void;
}) {
  const [tab, setTab] = useState<'received' | 'sent'>('received');
  const [received, setReceived] = useState<LikeItem[]>([]);
  const [sent, setSent] = useState<LikeItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ received: LikeItem[]; sent: LikeItem[] }>('/api/likes');
      setReceived(res.received);
      setSent(res.sent);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const list = tab === 'received' ? received : sent;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-2xl sm:text-3xl font-medium text-[#18181B]">{t.nav.likes}</h1>
        <div className="inline-flex items-center p-1 bg-[#F1F1ED] rounded-lg">
          <button
            type="button"
            onClick={() => setTab('received')}
            className={`px-3.5 py-1.5 text-sm font-medium rounded-md cursor-pointer ${
              tab === 'received' ? 'bg-white text-[#18181B] shadow-sm' : 'text-[#52525B]'
            }`}
          >
            Received ({received.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('sent')}
            className={`px-3.5 py-1.5 text-sm font-medium rounded-md cursor-pointer ${
              tab === 'sent' ? 'bg-white text-[#18181B] shadow-sm' : 'text-[#52525B]'
            }`}
          >
            Sent ({sent.length})
          </button>
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-[#52525B]">{t.common.loading}</p>
      ) : list.length === 0 ? (
        <div className="bg-white border border-[#E4E4DE] rounded-xl p-10 text-center text-sm text-[#52525B]">
          {tab === 'received' ? t.empty.likesReceived : t.empty.likesSent}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {list.map((item) => (
            <div key={item.id} className="bg-white border border-[#E4E4DE] rounded-xl overflow-hidden">
              <div className="aspect-[4/3] bg-[#E9F0ED]">
                <AuthImage
                  photoId={item.primary_photo_id}
                  alt={item.display_name}
                  fallbackLabel={item.display_name}
                  className="w-full h-full"
                />
              </div>
              <div className="p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-[#18181B] truncate">
                    {item.display_name}, <span className="font-normal tabular-nums">{item.age}</span>
                  </p>
                  <p className="text-xs text-[#52525B] truncate">
                    {t.intentions[item.relationship_intention]}
                    {item.district_name ? ` · ${item.district_name}` : ''}
                  </p>
                </div>
                {tab === 'received' && (
                  <button
                    type="button"
                    onClick={async () => {
                      await onLikeBack(item.id);
                      load();
                    }}
                    className="px-3 py-1.5 text-xs font-medium text-white bg-[#1E4A3E] rounded-lg shrink-0 cursor-pointer"
                  >
                    {t.discovery.like}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function MatchesView({
  t,
  onOpenConversation,
}: {
  t: Dictionary;
  onOpenConversation: (conversationId: string) => void;
}) {
  const [matches, setMatches] = useState<MatchItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ matches: MatchItem[] }>('/api/matches');
      setMatches(res.matches);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleUnmatch(matchId: string) {
    await apiFetch(`/api/matches/${matchId}/unmatch`, { method: 'POST' });
    load();
  }

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl sm:text-3xl font-medium text-[#18181B]">{t.nav.matches}</h1>
      {loading ? (
        <p className="text-sm text-[#52525B]">{t.common.loading}</p>
      ) : matches.length === 0 ? (
        <div className="bg-white border border-[#E4E4DE] rounded-xl p-10 text-center text-sm text-[#52525B]">
          {t.empty.matches}
        </div>
      ) : (
        <div className="divide-y divide-[#E4E4DE] bg-white border border-[#E4E4DE] rounded-xl">
          {matches.map((m) => (
            <div key={m.match_id} className="p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                <div className="w-12 h-12 rounded-lg overflow-hidden shrink-0 bg-[#E9F0ED]">
                  <AuthImage
                    photoId={m.member.primary_photo_id}
                    alt={m.member.display_name}
                    fallbackLabel={m.member.display_name}
                    className="w-full h-full"
                  />
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-[#18181B] truncate">
                    {m.member.display_name}, <span className="font-normal tabular-nums">{m.member.age}</span>
                  </p>
                  <p className="text-xs text-[#52525B] truncate">
                    {m.last_message || t.intentions[m.member.relationship_intention]}
                    {m.member.district_name ? ` · ${m.member.district_name}` : ''}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleUnmatch(m.match_id)}
                  className="px-3 py-1.5 text-xs text-[#52525B] hover:text-[#9F3A42] border border-[#E4E4DE] rounded-lg cursor-pointer"
                >
                  Unmatch
                </button>
                <button
                  type="button"
                  onClick={() => onOpenConversation(m.conversation_id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#1E4A3E] rounded-lg cursor-pointer"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Message</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
