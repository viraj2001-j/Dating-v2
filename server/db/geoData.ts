export interface ProvinceSeed {
  id: number;
  code: string;
  name_en: string;
  name_si: string;
  name_ta: string;
}

export interface DistrictSeed {
  id: number;
  province_id: number;
  code: string;
  name_en: string;
  name_si: string;
  name_ta: string;
}

export const SRI_LANKA_PROVINCES: ProvinceSeed[] = [
  { id: 1, code: 'WP', name_en: 'Western Province', name_si: 'බස්නාහිර පළාත', name_ta: 'மேல் மாகாணம்' },
  { id: 2, code: 'CP', name_en: 'Central Province', name_si: 'මධ්‍යම පළාත', name_ta: 'மத்திய மாகாணம்' },
  { id: 3, code: 'SP', name_en: 'Southern Province', name_si: 'දකුණු පළාත', name_ta: 'தென் மாகாணம்' },
  { id: 4, code: 'NP', name_en: 'Northern Province', name_si: 'උතුරු පළාත', name_ta: 'வடக்கு மாகாணம்' },
  { id: 5, code: 'EP', name_en: 'Eastern Province', name_si: 'නැගෙනහිර පළාත', name_ta: 'கிழக்கு மாகாணம்' },
  { id: 6, code: 'NWP', name_en: 'North Western Province', name_si: 'වයඹ පළාත', name_ta: 'வடமேல் மாகாணம்' },
  { id: 7, code: 'NCP', name_en: 'North Central Province', name_si: 'උතුරු මැද පළාත', name_ta: 'வடமத்திய மாகாணம்' },
  { id: 8, code: 'UP', name_en: 'Uva Province', name_si: 'ඌව පළාත', name_ta: 'ஊவா மாகாணம்' },
  { id: 9, code: 'SGP', name_en: 'Sabaragamuwa Province', name_si: 'සබරගමුව පළාත', name_ta: 'சபரகமுவ மாகாணம்' },
];

export const SRI_LANKA_DISTRICTS: DistrictSeed[] = [
  { id: 1, province_id: 1, code: 'CMB', name_en: 'Colombo', name_si: 'කොළඹ', name_ta: 'கொழும்பு' },
  { id: 2, province_id: 1, code: 'GMP', name_en: 'Gampaha', name_si: 'ගම්පහ', name_ta: 'கம்பஹா' },
  { id: 3, province_id: 1, code: 'KLT', name_en: 'Kalutara', name_si: 'කළුතර', name_ta: 'களுத்துறை' },
  { id: 4, province_id: 2, code: 'KDY', name_en: 'Kandy', name_si: 'මහනුවර', name_ta: 'கண்டி' },
  { id: 5, province_id: 2, code: 'MTL', name_en: 'Matale', name_si: 'මාතලේ', name_ta: 'மாத்தளை' },
  { id: 6, province_id: 2, code: 'NWE', name_en: 'Nuwara Eliya', name_si: 'නුවරඑළිය', name_ta: 'நுவரெலியா' },
  { id: 7, province_id: 3, code: 'GLL', name_en: 'Galle', name_si: 'ගාල්ල', name_ta: 'காலி' },
  { id: 8, province_id: 3, code: 'MTR', name_en: 'Matara', name_si: 'මාතර', name_ta: 'மாத்தறை' },
  { id: 9, province_id: 3, code: 'HBT', name_en: 'Hambantota', name_si: 'හම්බන්තොට', name_ta: 'அம்பாந்தோட்டை' },
  { id: 10, province_id: 4, code: 'JFN', name_en: 'Jaffna', name_si: 'යාපනය', name_ta: 'யாழ்ப்பாணம்' },
  { id: 11, province_id: 4, code: 'KLN', name_en: 'Kilinochchi', name_si: 'කිලිනොච්චි', name_ta: 'கிளிநொச்சி' },
  { id: 12, province_id: 4, code: 'MNR', name_en: 'Mannar', name_si: 'මන්නාරම', name_ta: 'மன்னார்' },
  { id: 13, province_id: 4, code: 'MLT', name_en: 'Mullaitivu', name_si: 'මුලතිව්', name_ta: 'முல்லைத்தீவு' },
  { id: 14, province_id: 4, code: 'VVN', name_en: 'Vavuniya', name_si: 'වවුනියාව', name_ta: 'வவுனியா' },
  { id: 15, province_id: 5, code: 'BTL', name_en: 'Batticaloa', name_si: 'මඩකලපුව', name_ta: 'மட்டக்களப்பு' },
  { id: 16, province_id: 5, code: 'AMP', name_en: 'Ampara', name_si: 'අම්පාර', name_ta: 'அம்பாறை' },
  { id: 17, province_id: 5, code: 'TRC', name_en: 'Trincomalee', name_si: 'ත්‍රිකුණාමලය', name_ta: 'திருகோணமலை' },
  { id: 18, province_id: 6, code: 'KRN', name_en: 'Kurunegala', name_si: 'කුරුණෑගල', name_ta: 'குருநாகல்' },
  { id: 19, province_id: 6, code: 'PTL', name_en: 'Puttalam', name_si: 'පුත්තලම', name_ta: 'புத்தளம்' },
  { id: 20, province_id: 7, code: 'ANP', name_en: 'Anuradhapura', name_si: 'අනුරාධපුරය', name_ta: 'அனுராதபுரம்' },
  { id: 21, province_id: 7, code: 'PLN', name_en: 'Polonnaruwa', name_si: 'පොළොන්නරුව', name_ta: 'பொலன்னறுவை' },
  { id: 22, province_id: 8, code: 'BDL', name_en: 'Badulla', name_si: 'බදුල්ල', name_ta: 'பதுளை' },
  { id: 23, province_id: 8, code: 'MNG', name_en: 'Monaragala', name_si: 'මොණරාගල', name_ta: 'மொணராகலை' },
  { id: 24, province_id: 9, code: 'RTP', name_en: 'Ratnapura', name_si: 'රත්නපුර', name_ta: 'இரத்தினபுரி' },
  { id: 25, province_id: 9, code: 'KGL', name_en: 'Kegalle', name_si: 'කෑගල්ල', name_ta: 'கேகாலை' },
];

export const DEFAULT_CHAT_ROOMS = [
  {
    slug: 'sinhala-chat',
    category: 'LANGUAGE',
    name_en: 'Sinhala Chat',
    name_si: 'සිංහල කතාබහ',
    name_ta: 'சிங்கள உரையாடல்',
    description_en: 'Friendly everyday conversation in Sinhala (and Singlish).',
    description_si: 'සිංහලෙන් සහ සිංග්ලිෂ් භාෂාවෙන් මිත්‍රශීලී සාකච්ඡා.',
    description_ta: 'சிங்கள மொழியில் நட்பான தினசரி உரையாடல்.',
    rules_en: 'Be respectful. No harassment, spam, or sharing private contact numbers publicly.',
    slow_mode_seconds: 3,
  },
  {
    slug: 'tamil-chat',
    category: 'LANGUAGE',
    name_en: 'Tamil Chat',
    name_si: 'දෙමළ කතාබහ',
    name_ta: 'தமிழ் உரையாடல்',
    description_en: 'Friendly everyday conversation in Tamil (and Tanglish).',
    description_si: 'දෙමළ භාෂාවෙන් මිත්‍රශීලී සාකච්ඡා.',
    description_ta: 'தமிழ் மொழியில் நட்பான தினசரி உரையாடல்.',
    rules_en: 'Be respectful. No harassment, spam, or sharing private contact numbers publicly.',
    slow_mode_seconds: 3,
  },
  {
    slug: 'english-chat',
    category: 'LANGUAGE',
    name_en: 'English Chat',
    name_si: 'ඉංග්‍රීසි කතාබහ',
    name_ta: 'ஆங்கில உரையாடல்',
    description_en: 'Open conversations in English for locals and diaspora members.',
    description_si: 'දේශීය හා විදේශීය සාමාජිකයින් සඳහා ඉංග්‍රීසි සාකච්ඡා.',
    description_ta: 'உள்ளூர் மற்றும் புலம்பெயர்ந்த உறுப்பினர்களுக்கான ஆங்கில உரையாடல்.',
    rules_en: 'Keep discussion welcoming. Zero tolerance for hate speech or scams.',
    slow_mode_seconds: 3,
  },
  {
    slug: 'general-lounge',
    category: 'GENERAL',
    name_en: 'General Chat',
    name_si: 'පොදු කතාබහ',
    name_ta: 'பொது உரையாடல்',
    description_en: 'Island life, daily highlights, tea, food, and casual hellos.',
    description_si: 'දෛනික ජීවිතය, ආහාර, සංස්කෘතිය සහ මිත්‍රශීලී හමුවීම්.',
    description_ta: 'தினசரி வாழ்க்கை, உணவு, கலாச்சாரம் மற்றும் சாதாரண உரையாடல்கள்.',
    rules_en: 'All languages welcome. Treat everyone with kindness.',
    slow_mode_seconds: 2,
  },
  {
    slug: 'international-diaspora',
    category: 'INTERNATIONAL',
    name_en: 'International & Diaspora',
    name_si: 'විදේශගත ශ්‍රී ලාංකිකයන්',
    name_ta: 'சர்வதேசம் & புலம்பெயர்ந்தோர்',
    description_en: 'Connect with Sri Lankans overseas and international friends.',
    description_si: 'විදේශගත ශ්‍රී ලාංකිකයින් සහ ජාත්‍යන්තර මිතුරන් සමඟ සම්බන්ධ වන්න.',
    description_ta: 'வெளிநாட்டு இலங்கையர்கள் மற்றும் சர்வதேச நண்பர்களுடன் இணையுங்கள்.',
    rules_en: 'Respect different time zones and cultures.',
    slow_mode_seconds: 3,
  },
  {
    slug: 'friendship-discussions',
    category: 'FRIENDSHIP',
    name_en: 'Friendship Discussions',
    name_si: 'මිත්‍රත්ව සාකච්ඡා',
    name_ta: 'நட்பு விவாதங்கள்',
    description_en: 'For people looking to build genuine friendships and social circles.',
    description_si: 'සැබෑ මිත්‍රත්වයන් ගොඩනගා ගැනීමට කැමති අය සඳහා.',
    description_ta: 'உண்மையான நட்பை வளர்க்க விரும்பும் நபர்களுக்கான இடம்.',
    rules_en: 'Keep it strictly friendly and respectful of boundaries.',
    slow_mode_seconds: 3,
  },
  {
    slug: 'dating-discussions',
    category: 'DATING',
    name_en: 'Dating Discussions',
    name_si: 'ආදර සබඳතා සාකච්ඡා',
    name_ta: 'டேட்டிங் விவாதங்கள்',
    description_en: 'Thoughtful advice, expectations, and conversations on modern dating.',
    description_si: 'නවීන සබඳතා සහ ආදරය පිළිබඳ ගෞරවනීය සාකච්ඡා.',
    description_ta: 'நவீன உறவுகள் குறித்த மரியாதையான ஆலோசனைகளும் உரையாடல்களும்.',
    rules_en: 'Consent and respect come first. No unwanted explicit content.',
    slow_mode_seconds: 5,
  },
  {
    slug: 'music-travel-culture',
    category: 'INTEREST',
    name_en: 'Travel, Tea & Music',
    name_si: 'සංචාර, තේ සහ සංගීතය',
    name_ta: 'பயணம், தேநீர் & இசை',
    description_en: 'Share favorite hikes, coastal spots, playlists, and book picks.',
    description_si: 'සංචාරක ස්ථාන, සංගීතය සහ පොත් ගැන කතා කරමු.',
    description_ta: 'பயண இடங்கள், இசை மற்றும் புத்தகங்கள் பற்றி பகிர்ந்து கொள்ளுங்கள்.',
    rules_en: 'Stay on topic and share responsibly.',
    slow_mode_seconds: 3,
  },
];
