import { useCallback, useEffect, useState } from 'react';
import { apiFetch, setAuthToken } from '../lib/api';
import type { UserAccount } from '../types';

interface AdminMetrics {
  registeredMembers: number;
  activeMembers: number;
  suspendedMembers: number;
  bannedMembers: number;
  newRegistrations7d: number;
  totalMatches: number;
  totalPrivateMessages: number;
  totalRoomMessages: number;
  communityMemberships: number;
  pendingReports: number;
  resolvedReports: number;
}

const STAFF_ROLES = ['SUPER_ADMIN', 'ADMIN', 'MODERATOR', 'SUPPORT'];

export function AdminDashboard({
  currentUser,
  onAuthenticated,
  onBack,
}: {
  currentUser: UserAccount | null;
  onAuthenticated: () => void;
  onBack: () => void;
}) {
  const [adminExists, setAdminExists] = useState<boolean | null>(null);
  const [tab, setTab] = useState<'overview' | 'members' | 'reports' | 'settings' | 'audit'>('overview');
  const [metrics, setMetrics] = useState<AdminMetrics | null>(null);
  const [members, setMembers] = useState<Array<{ id: string; email: string; display_name: string; status: string; report_count: number; created_at: string }>>([]);
  const [reports, setReports] = useState<Array<{ id: string; reporter_name: string; reported_name: string; category: string; description: string; status: string; internal_notes: string; resolution: string; created_at: string }>>([]);
  const [logs, setLogs] = useState<Array<{ id: string; actor_name: string; action: string; entity_type: string; created_at: string }>>([]);
  const [settings, setSettings] = useState<Record<string, unknown>>({});
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // First-run claim form state
  const [claimEmail, setClaimEmail] = useState('');
  const [claimName, setClaimName] = useState('Platform Administrator');
  const [claimPassword, setClaimPassword] = useState('');
  const [claimConfirm, setClaimConfirm] = useState('');

  const isStaff = currentUser && STAFF_ROLES.includes(currentUser.role);

  useEffect(() => {
    apiFetch<{ adminExists: boolean }>('/api/admin/status')
      .then((res) => setAdminExists(res.adminExists))
      .catch(() => setAdminExists(true));
  }, []);

  const loadData = useCallback(async () => {
    if (!isStaff) return;
    setError('');
    try {
      const [ov, mem, rep] = await Promise.all([
        apiFetch<{ metrics: AdminMetrics }>('/api/admin/overview'),
        apiFetch<{ members: typeof members }>(`/api/admin/members?search=${encodeURIComponent(search)}`),
        apiFetch<{ reports: typeof reports }>('/api/admin/reports'),
      ]);
      setMetrics(ov.metrics);
      setMembers(mem.members);
      setReports(rep.reports);

      if (['SUPER_ADMIN', 'ADMIN'].includes(currentUser.role)) {
        const [st, au] = await Promise.all([
          apiFetch<{ settings: Record<string, unknown> }>('/api/admin/settings'),
          apiFetch<{ logs: typeof logs }>('/api/admin/audit-logs'),
        ]);
        setSettings(st.settings);
        setLogs(au.logs);
      }
    } catch (err) {
      setError((err as Error).message);
    }
  }, [isStaff, currentUser, search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleClaim(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    try {
      const res = await apiFetch<{ token: string }>('/api/admin/claim', {
        method: 'POST',
        body: JSON.stringify({
          email: claimEmail,
          displayName: claimName,
          password: claimPassword,
          confirmPassword: claimConfirm,
        }),
      });
      setAuthToken(res.token);
      setAdminExists(true);
      onAuthenticated();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  if (adminExists === false && !isStaff) {
    return (
      <div className="max-w-md mx-auto py-12 px-4">
        <div className="bg-white border border-[#E4E4DE] rounded-xl p-8 space-y-5">
          <h1 className="font-display text-2xl font-medium">First-Run Admin Setup</h1>
          <p className="text-sm text-[#52525B]">
            No administrator account exists yet. Create the initial SUPER_ADMIN account now; this setup route locks permanently once claimed.
          </p>
          {error && <div className="p-3 rounded-lg bg-[#F9ECEE] text-sm text-[#9F3A42]">{error}</div>}
          <form onSubmit={handleClaim} className="space-y-3">
            <input
              type="text"
              required
              value={claimName}
              onChange={(e) => setClaimName(e.target.value)}
              placeholder="Display name"
              className="w-full px-3.5 py-2 text-sm border border-[#E4E4DE] rounded-lg"
            />
            <input
              type="email"
              required
              value={claimEmail}
              onChange={(e) => setClaimEmail(e.target.value)}
              placeholder="Admin email"
              className="w-full px-3.5 py-2 text-sm border border-[#E4E4DE] rounded-lg"
            />
            <input
              type="password"
              required
              minLength={10}
              value={claimPassword}
              onChange={(e) => setClaimPassword(e.target.value)}
              placeholder="Strong password (10+ chars, letters & numbers)"
              className="w-full px-3.5 py-2 text-sm border border-[#E4E4DE] rounded-lg"
            />
            <input
              type="password"
              required
              value={claimConfirm}
              onChange={(e) => setClaimConfirm(e.target.value)}
              placeholder="Confirm password"
              className="w-full px-3.5 py-2 text-sm border border-[#E4E4DE] rounded-lg"
            />
            <button type="submit" className="w-full py-2.5 text-sm font-medium text-white bg-[#1E4A3E] rounded-lg cursor-pointer">
              Claim administrator account
            </button>
            <button type="button" onClick={onBack} className="w-full py-2 text-xs text-[#52525B] cursor-pointer">
              Back
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (!isStaff) {
    return (
      <div className="max-w-md mx-auto py-16 px-4 text-center space-y-4">
        <h1 className="font-display text-2xl font-medium">Administration Console</h1>
        <p className="text-sm text-[#52525B]">
          Sign in with an authorized administrator or moderator account to access this console.
        </p>
        <button type="button" onClick={onBack} className="px-4 py-2 text-sm border border-[#E4E4DE] rounded-lg cursor-pointer">
          Return
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-medium text-[#18181B]">Admin Console</h1>
          <p className="text-xs text-[#52525B] mt-1">
            Role: {currentUser.role} · All metrics queried live from Neon PostgreSQL
          </p>
        </div>
        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F1F1ED] rounded-lg">
          {(['overview', 'members', 'reports', 'settings', 'audit'] as const).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`px-3 py-1.5 text-xs font-medium capitalize rounded-md cursor-pointer ${
                tab === key ? 'bg-white text-[#18181B] shadow-sm' : 'text-[#52525B]'
              }`}
            >
              {key}
            </button>
          ))}
        </div>
      </div>

      {notice && <div className="p-3 rounded-lg bg-[#E9F0ED] text-sm text-[#1E4A3E]">{notice}</div>}
      {error && <div className="p-3 rounded-lg bg-[#F9ECEE] text-sm text-[#9F3A42]">{error}</div>}

      {tab === 'overview' && metrics && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            ['Registered members', metrics.registeredMembers],
            ['Active members', metrics.activeMembers],
            ['New (7 days)', metrics.newRegistrations7d],
            ['Suspended / Banned', `${metrics.suspendedMembers} / ${metrics.bannedMembers}`],
            ['Total active matches', metrics.totalMatches],
            ['Private messages', metrics.totalPrivateMessages],
            ['Room messages', metrics.totalRoomMessages],
            ['Pending reports', metrics.pendingReports],
          ].map(([label, val]) => (
            <div key={String(label)} className="bg-white border border-[#E4E4DE] rounded-xl p-5">
              <p className="text-xs text-[#52525B]">{label}</p>
              <p className="text-2xl font-display font-medium text-[#18181B] tabular-nums mt-1">{val}</p>
            </div>
          ))}
        </div>
      )}

      {tab === 'members' && (
        <div className="space-y-4">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by display name or email..."
            className="w-full max-w-sm px-3.5 py-2 text-sm bg-white border border-[#E4E4DE] rounded-lg"
          />
          <div className="bg-white border border-[#E4E4DE] rounded-xl overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="border-b border-[#E4E4DE] text-xs text-[#52525B]">
                <tr>
                  <th className="px-4 py-3 font-medium">Member</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium text-right">Reports</th>
                  <th className="px-4 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E4DE]">
                {members.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-6 text-center text-[#52525B]">No registered members yet.</td>
                  </tr>
                ) : (
                  members.map((m) => (
                    <tr key={m.id}>
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#18181B]">{m.display_name || '—'}</p>
                        <p className="text-xs text-[#52525B]">{m.email}</p>
                      </td>
                      <td className="px-4 py-3 text-xs">{m.status}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{m.report_count}</td>
                      <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                        {m.status === 'ACTIVE' ? (
                          <>
                            <button
                              type="button"
                              onClick={async () => {
                                await apiFetch(`/api/admin/members/${m.id}/action`, {
                                  method: 'POST',
                                  body: JSON.stringify({ action: 'SUSPEND', days: 7, reason: 'Temporary moderation review' }),
                                });
                                setNotice('Member suspended.');
                                loadData();
                              }}
                              className="text-xs text-[#52525B] hover:text-[#18181B] cursor-pointer"
                            >
                              Suspend 7d
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await apiFetch(`/api/admin/members/${m.id}/action`, {
                                  method: 'POST',
                                  body: JSON.stringify({ action: 'BAN', reason: 'Violation of guidelines' }),
                                });
                                setNotice('Member banned.');
                                loadData();
                              }}
                              className="text-xs text-[#9F3A42] cursor-pointer"
                            >
                              Ban
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={async () => {
                              await apiFetch(`/api/admin/members/${m.id}/action`, {
                                method: 'POST',
                                body: JSON.stringify({ action: 'REINSTATE', reason: 'Reinstated by admin' }),
                              });
                              setNotice('Member reinstated.');
                              loadData();
                            }}
                            className="text-xs text-[#1E4A3E] cursor-pointer"
                          >
                            Reinstate
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'reports' && (
        <div className="bg-white border border-[#E4E4DE] rounded-xl divide-y divide-[#E4E4DE]">
          {reports.length === 0 ? (
            <p className="p-8 text-center text-sm text-[#52525B]">No safety reports submitted yet.</p>
          ) : (
            reports.map((r) => (
              <div key={r.id} className="p-5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#52525B]">
                  <span>
                    <strong className="text-[#18181B]">{r.category}</strong> · {r.reporter_name} reported {r.reported_name}
                  </span>
                  <span>{r.status}</span>
                </div>
                <p className="text-sm text-[#18181B]">{r.description}</p>
                <div className="flex gap-3 pt-1">
                  {['IN_REVIEW', 'RESOLVED', 'DISMISSED'].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/api/admin/reports/${r.id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ status: st, resolution: `Marked ${st}` }),
                        });
                        setNotice(`Report marked ${st}.`);
                        loadData();
                      }}
                      className="text-xs text-[#1E4A3E] hover:underline cursor-pointer"
                    >
                      Mark {st.replace('_', ' ')}
                    </button>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'settings' && (
        <div className="bg-white border border-[#E4E4DE] rounded-xl p-6 space-y-4 max-w-xl">
          <h2 className="font-semibold text-[#18181B]">Platform feature flags</h2>
          {['registration_enabled', 'discovery_enabled', 'random_chat_enabled', 'chatrooms_enabled', 'maintenance_mode'].map((key) => (
            <label key={key} className="flex items-center justify-between text-sm cursor-pointer">
              <span>{key.replace(/_/g, ' ')}</span>
              <input
                type="checkbox"
                checked={Boolean(settings[key])}
                onChange={(e) => setSettings((s) => ({ ...s, [key]: e.target.checked }))}
                className="accent-[#1E4A3E]"
              />
            </label>
          ))}
          <button
            type="button"
            onClick={async () => {
              await apiFetch('/api/admin/settings', {
                method: 'PUT',
                body: JSON.stringify(settings),
              });
              setNotice('Platform settings saved and logged.');
              loadData();
            }}
            className="px-4 py-2 text-sm font-medium text-white bg-[#1E4A3E] rounded-lg cursor-pointer"
          >
            Save settings
          </button>
        </div>
      )}

      {tab === 'audit' && (
        <div className="bg-white border border-[#E4E4DE] rounded-xl divide-y divide-[#E4E4DE]">
          {logs.length === 0 ? (
            <p className="p-8 text-center text-sm text-[#52525B]">No audit events logged yet.</p>
          ) : (
            logs.map((l) => (
              <div key={l.id} className="px-5 py-3 flex items-center justify-between text-xs gap-4">
                <div>
                  <span className="font-medium text-[#18181B]">{l.action}</span> ·{' '}
                  <span className="text-[#52525B]">{l.actor_name}</span>
                </div>
                <span className="text-[#52525B] tabular-nums shrink-0">
                  {new Date(l.created_at).toLocaleString()}
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
