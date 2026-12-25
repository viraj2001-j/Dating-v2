import type { Locale } from './i18n/translations';

export interface Province {
  id: number;
  code: string;
  name_en: string;
  name_si: string;
  name_ta: string;
}

export interface District {
  id: number;
  province_id: number;
  code: string;
  name_en: string;
  name_si: string;
  name_ta: string;
}

export interface UserAccount {
  id: string;
  email: string;
  role: 'USER' | 'SUPER_ADMIN' | 'ADMIN' | 'MODERATOR' | 'SUPPORT' | 'VERIFICATION_REVIEWER';
  status: string;
  preferred_locale: Locale;
  age?: number;
  display_name?: string;
}

export interface UserProfile {
  user_id: string;
  display_name: string;
  gender: string;
  bio: string;
  profession: string;
  education: string;
  lifestyle: string;
  relationship_intention: string;
  preferred_connections: string[];
  languages: string[];
  interests: string[];
  hobbies: string[];
  country_code: string;
  country_name: string;
  province_id: number | null;
  district_id: number | null;
  province_name?: string | null;
  district_name?: string | null;
  city: string;
  profile_completed: boolean;
  profile_completion_score: number;
  is_paused: boolean;
  show_in_discovery: boolean;
  show_location: boolean;
  show_online_status: boolean;
  show_read_receipts: boolean;
  show_profile_publicly: boolean;
}

export interface UserPreferences {
  min_age: number;
  max_age: number;
  preferred_genders: string[];
  preferred_intentions: string[];
  preferred_languages: string[];
  preferred_country: string;
  preferred_province_id: number | null;
  preferred_district_id: number | null;
  notify_matches: boolean;
  notify_messages: boolean;
  notify_groups: boolean;
  notify_announcements: boolean;
}

export interface UserPhoto {
  id: string;
  mime_type?: string;
  size_bytes?: number;
  sort_order: number;
  is_primary: boolean;
  created_at?: string;
}

export interface SharedSignals {
  sharedLanguages: string[];
  sharedInterests: string[];
  sameIntention: boolean;
  sameDistrict: boolean;
  sameProvince: boolean;
  sameCountry: boolean;
}

export interface DiscoveryMember {
  id: string;
  display_name: string;
  age: number;
  gender: string;
  bio: string;
  profession: string;
  relationship_intention: string;
  preferred_connections: string[];
  languages: string[];
  interests: string[];
  country_name: string | null;
  province_name: string | null;
  district_name: string | null;
  city: string | null;
  is_online: boolean;
  photos: Array<{ id: string; is_primary: boolean }>;
  sharedSignals: SharedSignals | null;
}

export interface LikeItem {
  id: string;
  display_name: string;
  age: number;
  relationship_intention: string;
  province_name: string | null;
  district_name: string | null;
  primary_photo_id: string | null;
  liked_at: string;
}

export interface MatchItem {
  match_id: string;
  conversation_id: string;
  matched_at: string;
  member: {
    id: string;
    display_name: string;
    age: number;
    relationship_intention: string;
    district_name: string | null;
    primary_photo_id: string | null;
    is_online: boolean;
  };
  last_message: string | null;
  last_message_at: string | null;
}

export interface ConversationItem {
  conversation_id: string;
  match_id: string;
  partner: {
    id: string;
    display_name: string;
    primary_photo_id: string | null;
    is_online: boolean;
  };
  last_message: string | null;
  last_message_at: string | null;
  unread_count: number;
}

export interface ChatMessage {
  id: string;
  conversation_id?: string;
  room_id?: string;
  sender_id: string;
  sender_name?: string;
  sender_role?: string;
  content: string;
  is_deleted?: boolean;
  is_removed?: boolean;
  created_at: string;
}

export interface ChatRoom {
  id: string;
  slug: string;
  category: string;
  name_en: string;
  name_si: string;
  name_ta: string;
  description_en: string;
  description_si: string;
  description_ta: string;
  rules_en: string;
  slow_mode_seconds: number;
  member_count: number;
  online_count: number;
  is_joined: boolean;
  my_role: string | null;
}

export interface GroupItem {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  privacy: 'PUBLIC' | 'PRIVATE';
  status: string;
  owner_id: string;
  owner_name: string;
  member_count: number;
  post_count: number;
  my_status: string | null;
  my_role: string | null;
  created_at: string;
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  metadata: Record<string, unknown>;
  is_read: boolean;
  created_at: string;
}

export type AppRoute =
  | 'landing'
  | 'login'
  | 'register'
  | 'onboarding'
  | 'discover'
  | 'likes'
  | 'matches'
  | 'messages'
  | 'chatrooms'
  | 'groups'
  | 'random'
  | 'notifications'
  | 'profile'
  | 'settings'
  | 'safety'
  | 'legal'
  | 'admin';

export const INTEREST_OPTIONS = [
  'Travel',
  'Tea & Cafes',
  'Hiking',
  'Photography',
  'Cooking',
  'Cricket',
  'Reading',
  'Cinema',
  'Music',
  'Technology',
  'Art & Design',
  'Volunteering',
  'Fitness',
  'Beach',
  'History',
  'Languages',
];

export const LANGUAGE_OPTIONS = [
  { code: 'en', label: 'English' },
  { code: 'si', label: 'Sinhala (සිංහල)' },
  { code: 'ta', label: 'Tamil (தமிழ்)' },
];
