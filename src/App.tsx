import { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  Compass,
  Heart,
  LogOut,
  MessageCircle,
  MessageSquare,
  Settings,
  Shield,
  Shuffle,
  User,
  Users,
} from 'lucide-react';
import { LOCALE_LABELS, TRANSLATIONS, type Locale } from './i18n/translations';
import { apiFetch, getAuthToken, setAuthToken } from './lib/api';
import { LandingPage } from './components/LandingPage';
import { AuthViews } from './components/AuthViews';
import { DiscoverView, LikesView, MatchesView } from './components/DiscoverAndLikes';
import { MessagingView } from './components/MessagingView';
import { ChatroomsView, GroupsView, RandomChatView } from './components/CommunitiesAndRandom';
import {
  LegalView,
  NotificationsView,
  ProfileEditorView,
  ReportModal,
  SettingsView,
} from './components/ProfileAndSettings';
import { AdminDashboard } from './components/AdminDashboard';
import type {
  AppRoute,
  District,
  Province,
  UserAccount,
  UserPhoto,
  UserProfile,
} from './types';

export default function App() {
  const [route, setRoute] = useState<AppRoute>('landing');
  const [locale, setLocale] = useState<Locale>(() => {
    const saved = localStorage.getItem('sc_locale');
    return saved === 'si' || saved === 'ta' ? saved : 'en';
  });
  const [provinces, setProvinces] = useState<Province[]>([]);
  const [districts, setDistricts] = useState<District[]>([]);
  const [activeMemberCount, setActiveMemberCount] = useState(0);

  const [user, setUser] = useState<UserAccount | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [photos, setPhotos] = useState<UserPhoto[]>([]);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);

  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [reportTarget, setReportTarget] = useState<{
    userId: string;
    contextType: 'PROFILE' | 'MESSAGE' | 'CHATROOM' | 'GROUP' | 'RANDOM_CHAT';
    contextId?: string;
  } | null>(null);

  const t = TRANSLATIONS[locale];

  const handleLocaleChange = useCallback((next: Locale) => {
    setLocale(next);
    localStorage.setItem('sc_locale', next);
    document.documentElement.lang = next;
  }, []);

  // Load verified Sri Lankan geography and real active member count
  useEffect(() => {
    apiFetch<{
      provinces: Province[];
      districts: District[];
      activeMemberCount: number;
    }>('/api/meta/geography')
      .then((data) => {
        setProvinces(data.provinces);
        setDistricts(data.districts);
        setActiveMemberCount(data.activeMemberCount);
      })
      .catch(() => {});
  }, [route]);

  const refreshMe = useCallback(async () => {
    if (!getAuthToken()) return;
    try {
      const data = await apiFetch<{
        user: UserAccount;
        profile: UserProfile;
        photos: UserPhoto[];
        unreadNotifications: number;
        unreadMessages: number;
      }>('/api/auth/me');
      setUser(data.user);
      setProfile(data.profile);
      setPhotos(data.photos);
      setUnreadNotifications(data.unreadNotifications);
      setUnreadMessages(data.unreadMessages);
    } catch {
      setAuthToken(null);
      setUser(null);
      setProfile(null);
      setPhotos([]);
    }
  }, []);

  // Gentle background polling for unread counts while signed in
  useEffect(() => {
    if (!user) return;
    const interval = window.setInterval(() => {
      if (!document.hidden) refreshMe();
    }, 20_000);
    return () => window.clearInterval(interval);
  }, [user, refreshMe]);

  async function handleSignOut() {
    await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setAuthToken(null);
    setUser(null);
    setProfile(null);
    setPhotos([]);
    setUnreadMessages(0);
    setUnreadNotifications(0);
    setRoute('landing');
  }

  // Public views
  if (route === 'legal') {
    return (
      <div className="min-h-screen bg-[#F8F8F6] text-[#18181B]">
        <LegalView onBack={() => setRoute(user ? 'discover' : 'landing')} />
      </div>
    );
  }

  if (route === 'admin' && !user) {
    return (
      <div className="min-h-screen bg-[#F8F8F6] text-[#18181B]">
        <AdminDashboard
          currentUser={null}
          onAuthenticated={async () => {
            await refreshMe();
            setRoute('admin');
          }}
          onBack={() => setRoute('landing')}
        />
      </div>
    );
  }

  if (route === 'login' || route === 'register') {
    return (
      <AuthViews
        mode={route}
        t={t}
        locale={locale}
        onLocaleChange={handleLocaleChange}
        onNavigate={setRoute}
        onAuthenticated={async (isNew) => {
          await refreshMe();
          setRoute(isNew ? 'profile' : 'discover');
        }}
      />
    );
  }

  if (!user || !profile || route === 'landing') {
    return (
      <LandingPage
        t={t}
        locale={locale}
        onLocaleChange={handleLocaleChange}
        onNavigate={(next) => {
          if (user && (next === 'login' || next === 'register')) {
            setRoute('discover');
          } else {
            setRoute(next);
          }
        }}
        activeMemberCount={activeMemberCount}
      />
    );
  }

  const isStaff = ['SUPER_ADMIN', 'ADMIN', 'MODERATOR', 'SUPPORT'].includes(user.role);

  const navItems: Array<{ id: AppRoute; label: string; icon: typeof Compass; badge?: number }> = [
    { id: 'discover', label: t.nav.discover, icon: Compass },
    { id: 'likes', label: t.nav.likes, icon: Heart },
    { id: 'matches', label: t.nav.matches, icon: Users },
    { id: 'messages', label: t.nav.messages, icon: MessageCircle, badge: unreadMessages },
    { id: 'chatrooms', label: t.nav.chatrooms, icon: MessageSquare },
    { id: 'groups', label: t.nav.groups, icon: Users },
    { id: 'random', label: t.nav.randomChat, icon: Shuffle },
    { id: 'notifications', label: t.nav.notifications, icon: Bell, badge: unreadNotifications },
    { id: 'profile', label: t.nav.profile, icon: User },
    { id: 'settings', label: t.nav.settings, icon: Settings },
  ];

  const mobileNavItems = navItems.slice(0, 5);

  return (
    <div className="min-h-screen bg-[#F8F8F6] text-[#18181B] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-60 shrink-0 flex-col bg-white border-r border-[#E4E4DE] sticky top-0 h-screen">
        <div className="h-16 px-6 flex items-center border-b border-[#E4E4DE]">
          <button
            type="button"
            onClick={() => setRoute('discover')}
            className="font-display text-lg font-semibold text-[#18181B] cursor-pointer whitespace-nowrap"
          >
            {t.brand}
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setRoute(item.id)}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#E9F0ED] text-[#1E4A3E]'
                    : 'text-[#52525B] hover:bg-[#F8F8F6] hover:text-[#18181B]'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge && item.badge > 0 ? (
                  <span className="text-xs font-semibold text-[#1E4A3E] tabular-nums">{item.badge}</span>
                ) : null}
              </button>
            );
          })}
          {isStaff && (
            <button
              type="button"
              onClick={() => setRoute('admin')}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium cursor-pointer ${
                route === 'admin'
                  ? 'bg-[#E9F0ED] text-[#1E4A3E]'
                  : 'text-[#52525B] hover:bg-[#F8F8F6] hover:text-[#18181B]'
              }`}
            >
              <Shield className="w-4 h-4 shrink-0" />
              <span>{t.nav.admin}</span>
            </button>
          )}
        </nav>

        <div className="p-4 border-t border-[#E4E4DE] space-y-3">
          <div className="flex items-center justify-between text-xs text-[#52525B]">
            <span className="truncate font-medium text-[#18181B]">{profile.display_name}</span>
            <select
              aria-label="Language"
              value={locale}
              onChange={(e) => {
                const next = e.target.value as Locale;
                handleLocaleChange(next);
                apiFetch('/api/auth/locale', {
                  method: 'PATCH',
                  body: JSON.stringify({ locale: next }),
                }).catch(() => {});
              }}
              className="bg-transparent text-xs cursor-pointer focus:outline-none"
            >
              {(Object.keys(LOCALE_LABELS) as Locale[]).map((code) => (
                <option key={code} value={code}>
                  {LOCALE_LABELS[code]}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center gap-2 text-xs text-[#52525B] hover:text-[#9F3A42] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{t.nav.signOut}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Compact Mobile Top Bar */}
        <header className="lg:hidden sticky top-0 z-30 h-14 px-4 bg-white border-b border-[#E4E4DE] flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setRoute('discover')}
            className="font-display text-base font-semibold whitespace-nowrap cursor-pointer"
          >
            {t.brand}
          </button>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setRoute('random')}
              className="text-xs font-medium text-[#52525B] cursor-pointer"
            >
              Random
            </button>
            <button
              type="button"
              onClick={() => setRoute('profile')}
              className="text-xs font-medium text-[#1E4A3E] cursor-pointer"
            >
              {t.nav.profile}
            </button>
            <button
              type="button"
              onClick={() => setRoute('settings')}
              className="text-[#52525B] cursor-pointer"
              aria-label="Settings"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-12">
          {route === 'discover' && (
            <DiscoverView
              t={t}
              locale={locale}
              provinces={provinces}
              districts={districts}
              onOpenReport={(userId, contextType) => setReportTarget({ userId, contextType })}
              onOpenConversation={(convId) => {
                setActiveConversationId(convId);
                setRoute('messages');
              }}
              onRefreshMe={refreshMe}
            />
          )}

          {route === 'likes' && (
            <LikesView
              t={t}
              onLikeBack={async (targetId) => {
                const res = await apiFetch<{ matched: boolean; conversationId?: string }>('/api/discovery/swipe', {
                  method: 'POST',
                  body: JSON.stringify({ targetId, action: 'LIKE' }),
                });
                refreshMe();
                if (res.matched && res.conversationId) {
                  setActiveConversationId(res.conversationId);
                  setRoute('messages');
                }
              }}
            />
          )}

          {route === 'matches' && (
            <MatchesView
              t={t}
              onOpenConversation={(convId) => {
                setActiveConversationId(convId);
                setRoute('messages');
              }}
            />
          )}

          {route === 'messages' && (
            <MessagingView
              t={t}
              currentUserId={user.id}
              initialConversationId={activeConversationId}
              onOpenReport={(userId, contextType, contextId) =>
                setReportTarget({ userId, contextType, contextId })
              }
              onRefreshMe={refreshMe}
            />
          )}

          {route === 'chatrooms' && (
            <ChatroomsView
              t={t}
              locale={locale}
              currentUserId={user.id}
              isStaff={isStaff}
              onOpenReport={(userId, contextType, contextId) =>
                setReportTarget({ userId, contextType, contextId })
              }
            />
          )}

          {route === 'groups' && <GroupsView t={t} currentUserId={user.id} />}

          {route === 'random' && (
            <RandomChatView
              t={t}
              currentUserId={user.id}
              onOpenReport={(userId, contextType, contextId) =>
                setReportTarget({ userId, contextType, contextId })
              }
            />
          )}

          {route === 'notifications' && (
            <NotificationsView t={t} onRefreshMe={refreshMe} />
          )}

          {route === 'profile' && (
            <ProfileEditorView
              t={t}
              locale={locale}
              profile={profile}
              photos={photos}
              provinces={provinces}
              districts={districts}
              onSaved={refreshMe}
            />
          )}

          {route === 'settings' && (
            <SettingsView
              t={t}
              locale={locale}
              profile={profile}
              onLocaleChange={handleLocaleChange}
              onSaved={refreshMe}
              onSignedOut={handleSignOut}
            />
          )}

          {route === 'admin' && (
            <AdminDashboard
              currentUser={user}
              onAuthenticated={refreshMe}
              onBack={() => setRoute('discover')}
            />
          )}
        </main>

        {/* Compact Mobile Bottom Navigation */}
        <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-white border-t border-[#E4E4DE] grid grid-cols-5">
          {mobileNavItems.map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setRoute(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer ${
                  active ? 'text-[#1E4A3E]' : 'text-[#52525B]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="truncate max-w-[64px]">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {reportTarget && (
        <ReportModal
          target={reportTarget}
          t={t}
          onClose={() => setReportTarget(null)}
        />
      )}
    </div>
  );
}
