import { useCallback, useEffect, useState } from 'react';
import { Trash2, Upload, X } from 'lucide-react';
import { apiFetch, uploadProfilePhoto } from '../lib/api';
import { AuthImage } from './AuthImage';
import { LOCALE_LABELS, type Dictionary, type Locale } from '../i18n/translations';
import {
  INTEREST_OPTIONS,
  LANGUAGE_OPTIONS,
  type District,
  type NotificationItem,
  type Province,
  type UserPhoto,
  type UserProfile,
} from '../types';

export function ProfileEditorView({
  t,
  locale,
  profile,
  photos,
  provinces,
  districts,
  onSaved,
}: {
  t: Dictionary;
  locale: Locale;
  profile: UserProfile;
  photos: UserPhoto[];
  provinces: Province[];
  districts: District[];
  onSaved: () => void;
}) {
  const [form, setForm] = useState({
    display_name: profile.display_name || '',
    gender: profile.gender || '',
    bio: profile.bio || '',
    profession: profile.profession || '',
    education: profile.education || '',
    lifestyle: profile.lifestyle || '',
    relationship_intention: profile.relationship_intention || 'OPEN',
    preferred_connections: profile.preferred_connections?.length ? profile.preferred_connections : ['FRIENDSHIP', 'DATING'],
    languages: profile.languages?.length ? profile.languages : ['en'],
    interests: profile.interests || [],
    hobbies: profile.hobbies || [],
    country_code: profile.country_code || 'LK',
    country_name: profile.country_name || 'Sri Lanka',
    province_id: profile.province_id ?? null,
    district_id: profile.district_id ?? null,
    city: profile.city || '',
    is_paused: profile.is_paused,
    show_in_discovery: profile.show_in_discovery,
    show_location: profile.show_location,
    show_online_status: profile.show_online_status,
    show_read_receipts: profile.show_read_receipts,
    show_profile_publicly: profile.show_profile_publicly,
  });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const localizedName = (row: { name_en: string; name_si: string; name_ta: string }) =>
    locale === 'si' ? row.name_si : locale === 'ta' ? row.name_ta : row.name_en;

  function toggleArray(field: 'languages' | 'interests' | 'preferred_connections', value: string) {
    setForm((prev) => {
      const exists = prev[field].includes(value);
      const next = exists ? prev[field].filter((x) => x !== value) : [...prev[field], value];
      return { ...prev, [field]: next };
    });
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    setError('');
    try {
      await apiFetch('/api/profile', {
        method: 'PUT',
        body: JSON.stringify(form),
      });
      setMessage('Profile saved to PostgreSQL.');
      onSaved();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      await uploadProfilePhoto(file);
      onSaved();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  const filteredDistricts = form.province_id
    ? districts.filter((d) => d.province_id === form.province_id)
    : districts;

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-medium text-[#18181B]">{t.nav.profile}</h1>
          <p className="text-sm text-[#52525B] mt-1">
            No caste collected. Exact date of birth and GPS are never shown publicly.
          </p>
        </div>
        <span className="text-sm font-medium text-[#1E4A3E] tabular-nums">
          {profile.profile_completion_score}% complete
        </span>
      </div>

      {message && <div className="p-3 rounded-lg bg-[#E9F0ED] text-sm text-[#1E4A3E]">{message}</div>}
      {error && <div className="p-3 rounded-lg bg-[#F9ECEE] text-sm text-[#9F3A42]">{error}</div>}

      {/* Photo Manager */}
      <section className="bg-white border border-[#E4E4DE] rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-semibold text-[#18181B]">Profile photos ({photos.length}/6)</h2>
            <p className="text-xs text-[#52525B]">
              JPEG, PNG, or WebP up to 5 MB. EXIF GPS metadata is stripped on JPEG upload. Stored in local dev disk behind an auth route.
            </p>
          </div>
          {photos.length < 6 && (
            <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#1E4A3E] rounded-lg cursor-pointer shrink-0">
              <Upload className="w-3.5 h-3.5" />
              <span>{uploading ? 'Uploading...' : 'Upload photo'}</span>
              <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handlePhotoUpload} />
            </label>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          {photos.map((photo) => (
            <div key={photo.id} className="border border-[#E4E4DE] rounded-lg overflow-hidden bg-[#F8F8F6]">
              <div className="aspect-square">
                <AuthImage photoId={photo.id} alt="Profile photo" className="w-full h-full" />
              </div>
              <div className="p-2 flex items-center justify-between gap-2 text-xs">
                {photo.is_primary ? (
                  <span className="font-medium text-[#1E4A3E]">Primary</span>
                ) : (
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch(`/api/profile/photos/${photo.id}/primary`, { method: 'POST' });
                      onSaved();
                    }}
                    className="text-[#52525B] hover:text-[#18181B] cursor-pointer"
                  >
                    Make primary
                  </button>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    await apiFetch(`/api/profile/photos/${photo.id}`, { method: 'DELETE' });
                    onSaved();
                  }}
                  className="text-[#52525B] hover:text-[#9F3A42] cursor-pointer"
                  aria-label="Delete photo"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <form onSubmit={handleSave} className="bg-white border border-[#E4E4DE] rounded-xl p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-[#18181B] mb-1">Display name</label>
            <input
              type="text"
              required
              value={form.display_name}
              onChange={(e) => setForm({ ...form, display_name: e.target.value })}
              className="w-full px-3.5 py-2 text-sm border border-[#E4E4DE] rounded-lg"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-[#18181B] mb-1">Gender / self-description (optional)</label>
            <input
              type="text"
              value={form.gender}
              onChange={(e) => setForm({ ...form, gender: e.target.value })}
              placeholder="e.g. Woman, Man, Non-binary"
              className="w-full px-3.5 py-2 text-sm border border-[#E4E4DE] rounded-lg"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-[#18181B] mb-1">Personal introduction</label>
          <textarea
            rows={4}
            maxLength={800}
            value={form.bio}
            onChange={(e) => setForm({ ...form, bio: e.target.value })}
            placeholder="Write a genuine introduction in English, සිංහල, or தமிழ்..."
            className="w-full px-3.5 py-2 text-sm border border-[#E4E4DE] rounded-lg"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-[#18181B] mb-1">Relationship intention</label>
            <select
              value={form.relationship_intention}
              onChange={(e) => setForm({ ...form, relationship_intention: e.target.value })}
              className="w-full px-3.5 py-2 text-sm border border-[#E4E4DE] rounded-lg bg-white"
            >
              {Object.entries(t.intentions).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-[#18181B] mb-1">Profession (optional)</label>
            <input
              type="text"
              value={form.profession}
              onChange={(e) => setForm({ ...form, profession: e.target.value })}
              className="w-full px-3.5 py-2 text-sm border border-[#E4E4DE] rounded-lg"
            />
          </div>
        </div>

        {/* Region-level Location */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-[#18181B] mb-1">Country</label>
            <select
              value={form.country_code}
              onChange={(e) => {
                const code = e.target.value;
                const names: Record<string, string> = {
                  LK: 'Sri Lanka',
                  GB: 'United Kingdom',
                  AU: 'Australia',
                  CA: 'Canada',
                  US: 'United States',
                  SG: 'Singapore',
                  AE: 'UAE',
                  OTHER: 'International',
                };
                setForm({
                  ...form,
                  country_code: code,
                  country_name: names[code] || 'International',
                  province_id: code === 'LK' ? form.province_id : null,
                  district_id: code === 'LK' ? form.district_id : null,
                });
              }}
              className="w-full px-3.5 py-2 text-sm border border-[#E4E4DE] rounded-lg bg-white"
            >
              <option value="LK">Sri Lanka</option>
              <option value="GB">United Kingdom</option>
              <option value="AU">Australia</option>
              <option value="CA">Canada</option>
              <option value="US">United States</option>
              <option value="SG">Singapore</option>
              <option value="AE">UAE</option>
              <option value="OTHER">Other country</option>
            </select>
          </div>
          {form.country_code === 'LK' && (
            <>
              <div>
                <label className="block text-sm font-medium text-[#18181B] mb-1">Province</label>
                <select
                  value={form.province_id ?? ''}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      province_id: e.target.value ? Number(e.target.value) : null,
                      district_id: null,
                    })
                  }
                  className="w-full px-3.5 py-2 text-sm border border-[#E4E4DE] rounded-lg bg-white"
                >
                  <option value="">Select province</option>
                  {provinces.map((p) => (
                    <option key={p.id} value={p.id}>
                      {localizedName(p)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-[#18181B] mb-1">District</label>
                <select
                  value={form.district_id ?? ''}
                  onChange={(e) =>
                    setForm({ ...form, district_id: e.target.value ? Number(e.target.value) : null })
                  }
                  className="w-full px-3.5 py-2 text-sm border border-[#E4E4DE] rounded-lg bg-white"
                >
                  <option value="">Select district</option>
                  {filteredDistricts.map((d) => (
                    <option key={d.id} value={d.id}>
                      {localizedName(d)}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-[#18181B] mb-2">Languages you speak</label>
          <div className="flex flex-wrap gap-2">
            {LANGUAGE_OPTIONS.map((l) => {
              const active = form.languages.includes(l.code);
              return (
                <button
                  key={l.code}
                  type="button"
                  onClick={() => toggleArray('languages', l.code)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                    active
                      ? 'bg-[#1E4A3E] text-white border-[#1E4A3E]'
                      : 'bg-white text-[#52525B] border-[#E4E4DE]'
                  }`}
                >
                  {l.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-[#18181B] mb-2">Interests</label>
          <div className="flex flex-wrap gap-2">
            {INTEREST_OPTIONS.map((item) => {
              const active = form.interests.includes(item);
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => toggleArray('interests', item)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                    active
                      ? 'bg-[#1E4A3E] text-white border-[#1E4A3E]'
                      : 'bg-white text-[#52525B] border-[#E4E4DE]'
                  }`}
                >
                  {item}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="submit"
          disabled={saving || form.languages.length === 0}
          className="px-6 py-2.5 text-sm font-medium text-white bg-[#1E4A3E] hover:bg-[#163930] disabled:opacity-50 rounded-lg cursor-pointer"
        >
          {saving ? t.common.saving : t.common.save}
        </button>
      </form>
    </div>
  );
}

export function SettingsView({
  t,
  locale,
  profile,
  onLocaleChange,
  onSaved,
  onSignedOut,
}: {
  t: Dictionary;
  locale: Locale;
  profile: UserProfile;
  onLocaleChange: (next: Locale) => void;
  onSaved: () => void;
  onSignedOut: () => void;
}) {
  const [blocks, setBlocks] = useState<Array<{ id: string; display_name: string; created_at: string }>>([]);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [privacy, setPrivacy] = useState({
    show_in_discovery: profile.show_in_discovery,
    is_paused: profile.is_paused,
    show_location: profile.show_location,
    show_online_status: profile.show_online_status,
    show_read_receipts: profile.show_read_receipts,
    show_profile_publicly: profile.show_profile_publicly,
  });
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const loadBlocks = useCallback(async () => {
    const res = await apiFetch<{ blocks: typeof blocks }>('/api/blocks');
    setBlocks(res.blocks);
  }, []);

  useEffect(() => {
    loadBlocks().catch(() => {});
  }, [loadBlocks]);

  async function savePrivacy() {
    setNotice('');
    setError('');
    try {
      await apiFetch('/api/profile', {
        method: 'PUT',
        body: JSON.stringify({
          display_name: profile.display_name,
          relationship_intention: profile.relationship_intention,
          preferred_connections: profile.preferred_connections?.length ? profile.preferred_connections : ['FRIENDSHIP'],
          languages: profile.languages?.length ? profile.languages : ['en'],
          interests: profile.interests || [],
          country_code: profile.country_code || 'LK',
          country_name: profile.country_name || 'Sri Lanka',
          ...privacy,
        }),
      });
      setNotice('Privacy settings updated.');
      onSaved();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function handlePassword(e: React.FormEvent) {
    e.preventDefault();
    setNotice('');
    setError('');
    try {
      await apiFetch('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setNotice('Password changed and other active sessions signed out.');
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="font-display text-2xl sm:text-3xl font-medium text-[#18181B]">{t.nav.settings}</h1>
      {notice && <div className="p-3 rounded-lg bg-[#E9F0ED] text-sm text-[#1E4A3E]">{notice}</div>}
      {error && <div className="p-3 rounded-lg bg-[#F9ECEE] text-sm text-[#9F3A42]">{error}</div>}

      <section className="bg-white border border-[#E4E4DE] rounded-xl p-6 space-y-4">
        <h2 className="font-semibold text-[#18181B]">Language</h2>
        <select
          value={locale}
          onChange={async (e) => {
            const next = e.target.value as Locale;
            onLocaleChange(next);
            await apiFetch('/api/auth/locale', {
              method: 'PATCH',
              body: JSON.stringify({ locale: next }),
            }).catch(() => {});
          }}
          className="px-3.5 py-2 text-sm border border-[#E4E4DE] rounded-lg bg-white"
        >
          {(Object.keys(LOCALE_LABELS) as Locale[]).map((k) => (
            <option key={k} value={k}>
              {LOCALE_LABELS[k]}
            </option>
          ))}
        </select>
      </section>

      <section className="bg-white border border-[#E4E4DE] rounded-xl p-6 space-y-3">
        <h2 className="font-semibold text-[#18181B]">Privacy controls</h2>
        {[
          ['show_in_discovery', 'Show my profile in Discovery'],
          ['is_paused', 'Pause profile visibility'],
          ['show_location', 'Display approximate region (province/district)'],
          ['show_online_status', 'Show online status to other members'],
          ['show_read_receipts', 'Share message read receipts'],
          ['show_profile_publicly', 'Allow signed-in members to view my profile'],
        ].map(([key, label]) => (
          <label key={key} className="flex items-center justify-between gap-4 text-sm text-[#18181B] cursor-pointer">
            <span>{label}</span>
            <input
              type="checkbox"
              checked={privacy[key as keyof typeof privacy]}
              onChange={(e) => setPrivacy((p) => ({ ...p, [key]: e.target.checked }))}
              className="accent-[#1E4A3E]"
            />
          </label>
        ))}
        <button
          type="button"
          onClick={savePrivacy}
          className="mt-2 px-4 py-2 text-sm font-medium text-white bg-[#1E4A3E] rounded-lg cursor-pointer"
        >
          Save privacy settings
        </button>
      </section>

      <form onSubmit={handlePassword} className="bg-white border border-[#E4E4DE] rounded-xl p-6 space-y-3">
        <h2 className="font-semibold text-[#18181B]">Change password</h2>
        <input
          type="password"
          required
          placeholder="Current password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          className="w-full px-3.5 py-2 text-sm border border-[#E4E4DE] rounded-lg"
        />
        <input
          type="password"
          required
          minLength={8}
          placeholder="New password (8+ chars, letters & numbers)"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          className="w-full px-3.5 py-2 text-sm border border-[#E4E4DE] rounded-lg"
        />
        <input
          type="password"
          required
          placeholder="Confirm new password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          className="w-full px-3.5 py-2 text-sm border border-[#E4E4DE] rounded-lg"
        />
        <button type="submit" className="px-4 py-2 text-sm font-medium text-white bg-[#1E4A3E] rounded-lg cursor-pointer">
          Update password
        </button>
      </form>

      <section className="bg-white border border-[#E4E4DE] rounded-xl p-6 space-y-3">
        <h2 className="font-semibold text-[#18181B]">Blocked accounts</h2>
        {blocks.length === 0 ? (
          <p className="text-sm text-[#52525B]">{t.empty.blocks}</p>
        ) : (
          <div className="divide-y divide-[#E4E4DE]">
            {blocks.map((b) => (
              <div key={b.id} className="py-2 flex items-center justify-between text-sm">
                <span>{b.display_name}</span>
                <button
                  type="button"
                  onClick={async () => {
                    await apiFetch(`/api/blocks/${b.id}`, { method: 'DELETE' });
                    loadBlocks();
                  }}
                  className="text-xs text-[#1E4A3E] hover:underline cursor-pointer"
                >
                  {t.common.unblock}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="bg-white border border-[#E4E4DE] rounded-xl p-6 space-y-3">
        <h2 className="font-semibold text-[#9F3A42]">Account lifecycle</h2>
        <p className="text-xs text-[#52525B]">
          Deactivating pauses your profile and signs you out. Deleting anonymizes your personal details while retaining required moderation audit records.
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={async () => {
              await apiFetch('/api/auth/deactivate', { method: 'POST' });
              onSignedOut();
            }}
            className="px-4 py-2 text-sm border border-[#E4E4DE] rounded-lg cursor-pointer"
          >
            Deactivate account
          </button>
          <button
            type="button"
            onClick={async () => {
              await apiFetch('/api/auth/account', { method: 'DELETE' });
              onSignedOut();
            }}
            className="px-4 py-2 text-sm text-white bg-[#9F3A42] rounded-lg cursor-pointer"
          >
            Delete account permanently
          </button>
        </div>
      </section>
    </div>
  );
}

export function NotificationsView({ t, onRefreshMe }: { t: Dictionary; onRefreshMe: () => void }) {
  const [items, setItems] = useState<NotificationItem[]>([]);

  const load = useCallback(async () => {
    const res = await apiFetch<{ notifications: NotificationItem[] }>('/api/notifications');
    setItems(res.notifications);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="font-display text-2xl sm:text-3xl font-medium text-[#18181B]">{t.nav.notifications}</h1>
        {items.some((i) => !i.is_read) && (
          <button
            type="button"
            onClick={async () => {
              await apiFetch('/api/notifications/read-all', { method: 'POST' });
              load();
              onRefreshMe();
            }}
            className="text-xs font-medium text-[#1E4A3E] hover:underline cursor-pointer"
          >
            Mark all as read
          </button>
        )}
      </div>
      {items.length === 0 ? (
        <div className="bg-white border border-[#E4E4DE] rounded-xl p-10 text-center text-sm text-[#52525B]">
          {t.empty.notifications}
        </div>
      ) : (
        <div className="bg-white border border-[#E4E4DE] rounded-xl divide-y divide-[#E4E4DE]">
          {items.map((n) => (
            <div key={n.id} className={`p-4 flex items-start justify-between gap-4 ${n.is_read ? '' : 'bg-[#E9F0ED]/40'}`}>
              <div>
                <p className="text-sm font-semibold text-[#18181B]">{n.title}</p>
                {n.body && <p className="text-sm text-[#52525B] mt-0.5">{n.body}</p>}
                <p className="text-xs text-[#52525B] mt-1 tabular-nums">
                  {new Date(n.created_at).toLocaleString()}
                </p>
              </div>
              {!n.is_read && (
                <button
                  type="button"
                  onClick={async () => {
                    await apiFetch(`/api/notifications/${n.id}/read`, { method: 'POST' });
                    load();
                    onRefreshMe();
                  }}
                  className="text-xs text-[#1E4A3E] shrink-0 cursor-pointer"
                >
                  Mark read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function ReportModal({
  target,
  t,
  onClose,
}: {
  target: { userId: string; contextType: 'PROFILE' | 'MESSAGE' | 'CHATROOM' | 'GROUP' | 'RANDOM_CHAT'; contextId?: string };
  t: Dictionary;
  onClose: () => void;
}) {
  const [category, setCategory] = useState('HARASSMENT');
  const [description, setDescription] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      await apiFetch('/api/reports', {
        method: 'POST',
        body: JSON.stringify({
          reportedUserId: target.userId,
          category,
          description,
          contextType: target.contextType,
          contextId: target.contextId,
        }),
      });
      setSubmitted(true);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-xl border border-[#E4E4DE] p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-medium">{t.safety.reportTitle}</h2>
          <button type="button" onClick={onClose} className="cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>
        {submitted ? (
          <div className="space-y-4">
            <p className="text-sm text-[#1E4A3E]">{t.safety.reportSubmitted}</p>
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-white bg-[#1E4A3E] rounded-lg cursor-pointer">
              {t.common.close}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && <p className="text-xs text-[#9F3A42]">{error}</p>}
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-[#E4E4DE] rounded-lg bg-white"
            >
              {[
                ['HARASSMENT', 'Harassment'],
                ['FAKE_PROFILE', 'Fake profile'],
                ['IMPERSONATION', 'Impersonation'],
                ['THREATS', 'Threats'],
                ['UNWANTED_SEXUAL_CONTENT', 'Unwanted sexual content'],
                ['SPAM', 'Spam'],
                ['SCAM', 'Scam'],
                ['FINANCIAL_REQUEST', 'Suspicious financial request'],
                ['UNDERAGE_ACCOUNT', 'Underage account'],
                ['INAPPROPRIATE_IMAGE', 'Inappropriate image'],
                ['HATE_SPEECH', 'Hate or discrimination'],
              ].map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <textarea
              required
              minLength={10}
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what happened..."
              className="w-full px-3.5 py-2 text-sm border border-[#E4E4DE] rounded-lg"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={onClose} className="px-4 py-2 text-sm border border-[#E4E4DE] rounded-lg cursor-pointer">
                {t.common.cancel}
              </button>
              <button type="submit" className="px-4 py-2 text-sm font-medium text-white bg-[#9F3A42] rounded-lg cursor-pointer">
                Submit report
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export function LegalView({ onBack }: { onBack: () => void }) {
  return (
    <div className="max-w-3xl mx-auto px-6 py-12 space-y-8">
      <button type="button" onClick={onBack} className="text-sm text-[#1E4A3E] hover:underline cursor-pointer">
        ← Back
      </button>
      <h1 className="font-display text-3xl font-medium">Privacy Policy, Terms &amp; Community Guidelines</h1>
      <section className="space-y-2 text-sm text-[#52525B] leading-relaxed">
        <h2 className="text-lg font-semibold text-[#18181B]">Privacy &amp; Data Protection</h2>
        <p>
          Serendib Connect collects only the personal data needed to operate adult social discovery and community messaging.
          We never collect caste, never require phone numbers, keep your exact date of birth private, and do not publish exact GPS coordinates.
          Before public launch, these policies should undergo qualified Sri Lankan legal review covering the Personal Data Protection Act (PDPA) and applicable online-safety regulations and amendments.
        </p>
      </section>
      <section className="space-y-2 text-sm text-[#52525B] leading-relaxed">
        <h2 className="text-lg font-semibold text-[#18181B]">Terms &amp; Adult Eligibility</h2>
        <p>
          Only adults aged 18 and over may register. Harassment, threats, impersonation, scams, financial solicitation,
          and unlawful content are strictly prohibited and may result in immediate suspension or permanent ban.
        </p>
      </section>
      <section className="space-y-2 text-sm text-[#52525B] leading-relaxed">
        <h2 className="text-lg font-semibold text-[#18181B]">Data Retention &amp; Deletion</h2>
        <p>
          Profile photos uploaded in development are stored on local server disk behind an authorization route with JPEG EXIF metadata stripped.
          When you delete your account, personal profile details and active sessions are removed immediately while legally relevant moderation and audit records are retained securely.
        </p>
      </section>
    </div>
  );
}
