export type Locale = 'en' | 'si' | 'ta';

export const LOCALE_LABELS: Record<Locale, string> = {
  en: 'English',
  si: 'සිංහල',
  ta: 'தமிழ்',
};

export interface Dictionary {
  brand: string;
  nav: {
    features: string;
    communities: string;
    safety: string;
    signIn: string;
    join: string;
    discover: string;
    likes: string;
    matches: string;
    messages: string;
    randomChat: string;
    chatrooms: string;
    groups: string;
    notifications: string;
    profile: string;
    settings: string;
    admin: string;
    signOut: string;
  };
  landing: {
    kicker: string;
    heroTitle: string;
    heroSubtitle: string;
    primaryCta: string;
    secondaryCta: string;
    principlesTitle: string;
    p1Title: string;
    p1Body: string;
    p2Title: string;
    p2Body: string;
    p3Title: string;
    p3Body: string;
    p4Title: string;
    p4Body: string;
    realMembersNote: string;
    communitiesTitle: string;
    communitiesBody: string;
    safetyTitle: string;
    safetyBody: string;
    footerPrivacy: string;
    footerTerms: string;
    footerGuidelines: string;
  };
  auth: {
    loginTitle: string;
    loginSubtitle: string;
    registerTitle: string;
    registerSubtitle: string;
    displayName: string;
    email: string;
    password: string;
    confirmPassword: string;
    dateOfBirth: string;
    acceptTerms: string;
    acceptPrivacy: string;
    adultNote: string;
    submitLogin: string;
    submitRegister: string;
    noAccount: string;
    haveAccount: string;
    backHome: string;
  };
  intentions: Record<string, string>;
  discovery: {
    title: string;
    subtitle: string;
    filters: string;
    resetFilters: string;
    minAge: string;
    maxAge: string;
    province: string;
    district: string;
    language: string;
    intention: string;
    all: string;
    like: string;
    pass: string;
    viewProfile: string;
    report: string;
    block: string;
    emptyTitle: string;
    emptyBody: string;
    matchedBanner: string;
    sharedLabel: string;
  };
  common: {
    save: string;
    saving: string;
    cancel: string;
    delete: string;
    send: string;
    loading: string;
    close: string;
    edit: string;
    create: string;
    join: string;
    leave: string;
    online: string;
    offline: string;
    report: string;
    block: string;
    unblock: string;
    back: string;
    noData: string;
  };
  empty: {
    likesReceived: string;
    likesSent: string;
    matches: string;
    conversations: string;
    roomMessages: string;
    groups: string;
    notifications: string;
    blocks: string;
  };
  random: {
    title: string;
    subtitle: string;
    languageLabel: string;
    rulesAck: string;
    startBtn: string;
    waitingTitle: string;
    waitingBody: string;
    cancelBtn: string;
    skipBtn: string;
    partnerLeft: string;
    noteRealOnly: string;
  };
  safety: {
    title: string;
    subtitle: string;
    reportTitle: string;
    reportSubmitted: string;
  };
}

export const TRANSLATIONS: Record<Locale, Dictionary> = {
  en: {
    brand: 'Serendib Connect',
    nav: {
      features: 'How It Works',
      communities: 'Communities',
      safety: 'Safety',
      signIn: 'Sign In',
      join: 'Create Account',
      discover: 'Discover',
      likes: 'Likes',
      matches: 'Matches',
      messages: 'Messages',
      randomChat: 'Random Chat',
      chatrooms: 'Chatrooms',
      groups: 'Groups',
      notifications: 'Alerts',
      profile: 'Profile',
      settings: 'Settings',
      admin: 'Admin',
      signOut: 'Sign Out',
    },
    landing: {
      kicker: 'For Sri Lankan adults & the global community',
      heroTitle: 'Meaningful connections across the island, in your language.',
      heroSubtitle:
        'A calm, privacy-first platform for dating, genuine friendships, and moderated communities — built in English, Sinhala, and Tamil with real accounts only.',
      primaryCta: 'Create Account',
      secondaryCta: 'Sign In',
      principlesTitle: 'Designed around trust, not noise',
      p1Title: '01. Real people only',
      p1Body:
        'Every profile, like, match, and room message comes directly from PostgreSQL. We never add fake members, artificial online counts, or scripted chats.',
      p2Title: '02. Trilingual from day one',
      p2Body:
        'Move naturally between English, Sinhala, and Tamil. Write in the language that feels like home, whether you live in Colombo, Jaffna, Galle, or overseas.',
      p3Title: '03. Privacy-first discovery',
      p3Body:
        'We never collect caste or expose exact GPS coordinates. Choose your province or district, control who sees your online status, and pause visibility anytime.',
      p4Title: '04. Beyond swiping',
      p4Body:
        'Join moderated public chatrooms, create interest-based groups, or connect one-on-one through live PostgreSQL-backed Random Chat when another real member is waiting.',
      realMembersNote: 'Current registered active members',
      communitiesTitle: 'Warm spaces for shared conversation',
      communitiesBody:
        'From Sinhala, Tamil, and English lounges to diaspora groups and weekend hiking circles — start conversations at your own pace before matching.',
      safetyTitle: 'Safety controls built into every route',
      safetyBody:
        'Blocking takes effect immediately across discovery, messaging, chatrooms, and Random Chat. Reports go straight to a dedicated moderation console with audit logs.',
      footerPrivacy: 'Privacy Policy',
      footerTerms: 'Terms of Service',
      footerGuidelines: 'Community Guidelines',
    },
    auth: {
      loginTitle: 'Welcome back',
      loginSubtitle: 'Sign in with your email and password to continue.',
      registerTitle: 'Join Serendib Connect',
      registerSubtitle: 'For genuine adults aged 18 and older.',
      displayName: 'Display name',
      email: 'Email address',
      password: 'Password',
      confirmPassword: 'Confirm password',
      dateOfBirth: 'Date of birth (kept private)',
      acceptTerms: 'I accept the Terms of Service',
      acceptPrivacy: 'I accept the Privacy Policy',
      adultNote: 'Your date of birth is never shown publicly; only your age is displayed.',
      submitLogin: 'Sign In',
      submitRegister: 'Create Account',
      noAccount: 'New to Serendib Connect?',
      haveAccount: 'Already have an account?',
      backHome: 'Back to home',
    },
    intentions: {
      DATING: 'Dating',
      FRIENDSHIP: 'Friendship',
      SERIOUS: 'Serious relationship',
      LONG_TERM: 'Long-term relationship',
      MARRIAGE: 'Marriage-minded',
      OPEN: 'Open to seeing where things go',
    },
    discovery: {
      title: 'Discover members',
      subtitle: 'Real adult profiles filtered by your preferences and region.',
      filters: 'Filters',
      resetFilters: 'Reset',
      minAge: 'Min age',
      maxAge: 'Max age',
      province: 'Province',
      district: 'District',
      language: 'Language',
      intention: 'Intention',
      all: 'All',
      like: 'Like',
      pass: 'Pass',
      viewProfile: 'View profile',
      report: 'Report',
      block: 'Block',
      emptyTitle: 'No matching profiles right now',
      emptyBody:
        'We only display real registered adults who match your filters and have discovery enabled. Try broadening your filters or check back as new members join.',
      matchedBanner: 'It is a mutual match — you can now message privately.',
      sharedLabel: 'In common',
    },
    common: {
      save: 'Save changes',
      saving: 'Saving...',
      cancel: 'Cancel',
      delete: 'Delete',
      send: 'Send',
      loading: 'Loading...',
      close: 'Close',
      edit: 'Edit',
      create: 'Create',
      join: 'Join',
      leave: 'Leave',
      online: 'Online',
      offline: 'Offline',
      report: 'Report',
      block: 'Block',
      unblock: 'Unblock',
      back: 'Back',
      noData: 'Nothing here yet.',
    },
    empty: {
      likesReceived: 'No one has liked your profile yet. Complete your profile and bio to stand out honestly.',
      likesSent: 'You have not liked anyone yet. Visit Discover to browse real members.',
      matches: 'No mutual matches yet. When you and another member like each other, they appear here.',
      conversations: 'No conversations yet. Private messaging opens after a mutual match.',
      roomMessages: 'This room has no messages yet. Say hello to start the conversation.',
      groups: 'No community groups created yet. Start the first interest-based group.',
      notifications: 'You are all caught up. No notifications yet.',
      blocks: 'You have not blocked any accounts.',
    },
    random: {
      title: 'Random Chat',
      subtitle: 'Get paired one-on-one with another real registered adult currently waiting to chat.',
      languageLabel: 'Preferred language',
      rulesAck: 'I agree to follow the community guidelines and treat my chat partner respectfully.',
      startBtn: 'Find a real person',
      waitingTitle: 'Waiting for another real member',
      waitingBody:
        'You are in the live matchmaking queue. We never pair you with bots or simulated users. Leave this open or cancel anytime.',
      cancelBtn: 'Leave queue',
      skipBtn: 'Skip & end chat',
      partnerLeft: 'The previous chat session ended. Ready when you are.',
      noteRealOnly: 'Powered by an atomic PostgreSQL queue — text only, real accounts only.',
    },
    safety: {
      title: 'Safety Centre',
      subtitle: 'Your privacy, consent, and wellbeing come first.',
      reportTitle: 'Submit a safety report',
      reportSubmitted: 'Your report has been saved for moderation review.',
    },
  },
  si: {
    brand: 'Serendib Connect',
    nav: {
      features: 'ක්‍රියා කරන ආකාරය',
      communities: 'ප්‍රජාවන්',
      safety: 'ආරක්ෂාව',
      signIn: 'පිවිසෙන්න',
      join: 'ගිණුමක් සාදන්න',
      discover: 'සොයන්න',
      likes: 'කැමැත්ත',
      matches: 'ගැළපීම්',
      messages: 'පණිවිඩ',
      randomChat: 'සසම්භාවී කතාබහ',
      chatrooms: 'කතාබහ කාමර',
      groups: 'කණ්ඩායම්',
      notifications: 'දැනුම්දීම්',
      profile: 'පැතිකඩ',
      settings: 'සැකසුම්',
      admin: 'පරිපාලක',
      signOut: 'ඉවත් වන්න',
    },
    landing: {
      kicker: 'ශ්‍රී ලාංකික වැඩිහිටියන් සහ විදේශගත ප්‍රජාව සඳහා',
      heroTitle: 'ඔබේම භාෂාවෙන් අර්ථවත් සැබෑ සබඳතා ගොඩනගන්න.',
      heroSubtitle:
        'සිංහල, දෙමළ සහ ඉංග්‍රීසි භාෂා තුනෙන්ම ක්‍රියාත්මක වන, පෞද්ගලිකත්වයට මුල්තැන දෙන සැබෑ ආදර සහ මිත්‍රත්ව සමාජ වේදිකාව.',
      primaryCta: 'ගිණුමක් සාදන්න',
      secondaryCta: 'පිවිසෙන්න',
      principlesTitle: 'විශ්වාසය මත ගොඩනැගුණු වේදිකාවක්',
      p1Title: '01. සැබෑ සාමාජිකයින් පමණි',
      p1Body:
        'සියලුම පැතිකඩ, ගැළපීම් සහ පණිවිඩ PostgreSQL දත්ත සමුදායෙන් ලබාගනී. ව්‍යාජ ගිණුම් හෝ ව්‍යාජ සංඛ්‍යා කිසිවිටෙක නොපෙන්වයි.',
      p2Title: '02. භාෂා තුනෙන්ම සහාය',
      p2Body:
        'සිංහල, දෙමළ සහ ඉංග්‍රීසි අතර පහසුවෙන් මාරු වන්න. ඔබ කොළඹ, යාපනය, ගාල්ල හෝ විදේශයක සිටියත් නිදහසේ කතා කරන්න.',
      p3Title: '03. පෞද්ගලිකත්වයට මුල්තැන',
      p3Body:
        'කුලය එකතු නොකරයි, නිවැරදි GPS පිහිටීම ප්‍රසිද්ධ නොකරයි. පළාත සහ දිස්ත්‍රික්කය පමණක් තෝරා ඔබේ දෘශ්‍යතාව පාලනය කරන්න.',
      p4Title: '04. කතාබහ කාමර සහ කණ්ඩායම්',
      p4Body:
        'පොදු කතාබහ කාමරවලට එක්වන්න, කණ්ඩායම් සාදන්න, හෝ තවත් සැබෑ සාමාජිකයෙකු සමඟ සසම්භාවී කතාබහකට සම්බන්ධ වන්න.',
      realMembersNote: 'දැනට ලියාපදිංචි සක්‍රීය සාමාජිකයින්',
      communitiesTitle: 'සමාන රුචිකත්ව ඇති අය සඳහා කණ්ඩායම්',
      communitiesBody:
        'සිංහල, දෙමළ සහ ඉංග්‍රීසි කාමරවල සිට විදේශගත ශ්‍රී ලාංකික ප්‍රජාව දක්වා ගෞරවනීයව කතාබහ කරන්න.',
      safetyTitle: 'සෑම පියවරකදීම ආරක්ෂාව',
      safetyBody:
        'අවහිර කිරීම් (Block) සියලුම සේවාවන් තුළ ක්ෂණිකව ක්‍රියාත්මක වේ. පැමිණිලි පරිපාලක පුවරුව මගින් පරීක්ෂා කරනු ලැබේ.',
      footerPrivacy: 'පෞද්ගලිකත්ව ප්‍රතිපත්තිය',
      footerTerms: 'සේවා කොන්දේසි',
      footerGuidelines: 'ප්‍රජා මාර්ගෝපදේශ',
    },
    auth: {
      loginTitle: 'නැවත සාදරයෙන් පිළිගනිමු',
      loginSubtitle: 'ඔබේ විද්‍යුත් තැපෑල සහ මුරපදය ඇතුළත් කර පිවිසෙන්න.',
      registerTitle: 'Serendib Connect වෙත එක්වන්න',
      registerSubtitle: 'වයස අවුරුදු 18 හෝ ඊට වැඩි වැඩිහිටියන් සඳහා පමණි.',
      displayName: 'පෙන්වන නම',
      email: 'විද්‍යුත් තැපැල් ලිපිනය',
      password: 'මුරපදය',
      confirmPassword: 'මුරපදය තහවුරු කරන්න',
      dateOfBirth: 'උපන් දිනය (රහස්‍යයි)',
      acceptTerms: 'මම සේවා කොන්දේසි පිළිගනිමි',
      acceptPrivacy: 'මම පෞද්ගලිකත්ව ප්‍රතිපත්තිය පිළිගනිමි',
      adultNote: 'ඔබේ උපන් දිනය ප්‍රසිද්ධ නොකරයි; වයස පමණක් පෙන්වයි.',
      submitLogin: 'පිවිසෙන්න',
      submitRegister: 'ගිණුමක් සාදන්න',
      noAccount: 'තවමත් ගිණුමක් නැද්ද?',
      haveAccount: 'දැනටමත් ගිණුමක් තිබේද?',
      backHome: 'මුල් පිටුවට',
    },
    intentions: {
      DATING: 'ආදර සබඳතා',
      FRIENDSHIP: 'මිත්‍රත්වය',
      SERIOUS: 'බැරෑරුම් සබඳතාවක්',
      LONG_TERM: 'දිගුකාලීන සබඳතාවක්',
      MARRIAGE: 'විවාහය අරමුණු කරගත්',
      OPEN: 'කාලයත් සමඟ තීරණය කිරීමට',
    },
    discovery: {
      title: 'සාමාජිකයින් සොයන්න',
      subtitle: 'ඔබේ රුචිකත්වයන් සහ ප්‍රදේශය අනුව සැබෑ වැඩිහිටි පැතිකඩ.',
      filters: 'පෙරහන්',
      resetFilters: 'නැවත සකසන්න',
      minAge: 'අවම වයස',
      maxAge: 'උපරිම වයස',
      province: 'පළාත',
      district: 'දිස්ත්‍රික්කය',
      language: 'භාෂාව',
      intention: 'අරමුණ',
      all: 'සියල්ල',
      like: 'කැමතියි',
      pass: 'මඟ හරින්න',
      viewProfile: 'පැතිකඩ බලන්න',
      report: 'වාර්තා කරන්න',
      block: 'අවහිර කරන්න',
      emptyTitle: 'දැනට ගැළපෙන පැතිකඩ නොමැත',
      emptyBody:
        'අපි පෙන්වන්නේ සැබෑ ලියාපදිංචි සාමාජිකයින් පමණි. පෙරහන් වෙනස් කර හෝ පසුව නැවත පරීක්ෂා කරන්න.',
      matchedBanner: 'දෙදෙනාම කැමැත්ත පළ කළා — දැන් පෞද්ගලිකව කතා කරන්න.',
      sharedLabel: 'පොදු කරුණු',
    },
    common: {
      save: 'සුරකින්න',
      saving: 'සුරකිමින්...',
      cancel: 'අවලංගු කරන්න',
      delete: 'මකන්න',
      send: 'යවන්න',
      loading: 'පූරණය වෙමින්...',
      close: 'වසන්න',
      edit: 'සංස්කරණය',
      create: 'සාදන්න',
      join: 'එක්වන්න',
      leave: 'ඉවත් වන්න',
      online: 'සබැඳි',
      offline: 'නොබැඳි',
      report: 'වාර්තා කරන්න',
      block: 'අවහිර කරන්න',
      unblock: 'අවහිර ඉවත් කරන්න',
      back: 'ආපසු',
      noData: 'තවමත් දත්ත නොමැත.',
    },
    empty: {
      likesReceived: 'තවමත් කිසිවෙකු කැමැත්ත පළ කර නැත.',
      likesSent: 'ඔබ තවමත් කිසිවෙකුට කැමැත්ත පළ කර නැත.',
      matches: 'තවමත් ගැළපීම් නොමැත.',
      conversations: 'තවමත් පෞද්ගලික සංවාද නොමැත.',
      roomMessages: 'මෙම කාමරයේ තවමත් පණිවිඩ නොමැත. පළමු පණිවිඩය යවන්න.',
      groups: 'තවමත් කණ්ඩායම් නිර්මාණය කර නොමැත.',
      notifications: 'අලුත් දැනුම්දීම් නොමැත.',
      blocks: 'ඔබ කිසිදු ගිණුමක් අවහිර කර නැත.',
    },
    random: {
      title: 'සසම්භාවී කතාබහ',
      subtitle: 'දැනට රැඳී සිටින තවත් සැබෑ වැඩිහිටි සාමාජිකයෙකු සමඟ කතා කරන්න.',
      languageLabel: 'කැමති භාෂාව',
      rulesAck: 'ප්‍රජා මාර්ගෝපදේශවලට අනුව ගෞරවනීයව හැසිරීමට මම එකඟ වෙමි.',
      startBtn: 'සැබෑ පුද්ගලයෙකු සොයන්න',
      waitingTitle: 'තවත් සැබෑ සාමාජිකයෙකු එනතුරු රැඳී සිටී',
      waitingBody: 'අපි කිසිවිටෙක ව්‍යාජ පරිශීලකයින් සමඟ සම්බන්ධ නොකරමු. ඔබට ඕනෑම වේලාවක ඉවත් විය හැක.',
      cancelBtn: 'පෝලිමෙන් ඉවත් වන්න',
      skipBtn: 'මඟ හැර අවසන් කරන්න',
      partnerLeft: 'පෙර කතාබහ අවසන් විය.',
      noteRealOnly: 'PostgreSQL මත පදනම් වූ සැබෑ ගැළපීම් පෝලිමක් — පෙළ පණිවිඩ පමණි.',
    },
    safety: {
      title: 'ආරක්ෂක මධ්‍යස්ථානය',
      subtitle: 'ඔබේ පෞද්ගලිකත්වය සහ ආරක්ෂාව අපගේ ප්‍රමුඛතාවයයි.',
      reportTitle: 'ආරක්ෂක වාර්තාවක් යොමු කරන්න',
      reportSubmitted: 'ඔබේ වාර්තාව පරීක්ෂාව සඳහා සුරකින ලදී.',
    },
  },
  ta: {
    brand: 'Serendib Connect',
    nav: {
      features: 'எப்படி இயங்குகிறது',
      communities: 'சமூகங்கள்',
      safety: 'பாதுகாப்பு',
      signIn: 'உள்நுழைக',
      join: 'கணக்கை உருவாக்கு',
      discover: 'கண்டறிய',
      likes: 'விருப்பங்கள்',
      matches: 'பொருத்தங்கள்',
      messages: 'செய்திகள்',
      randomChat: 'சீரற்ற அரட்டை',
      chatrooms: 'அரட்டை அறைகள்',
      groups: 'குழுக்கள்',
      notifications: 'அறிவிப்புகள்',
      profile: 'சுயவிவரம்',
      settings: 'அமைப்புகள்',
      admin: 'நிர்வாகம்',
      signOut: 'வெளியேறு',
    },
    landing: {
      kicker: 'இலங்கை பெரியவர்கள் மற்றும் உலகளாவிய சமூகத்திற்காக',
      heroTitle: 'உங்கள் மொழியிலேயே அர்த்தமுள்ள உண்மையான இணைப்புகள்.',
      heroSubtitle:
        'தமிழ், சிங்களம் மற்றும் ஆங்கிலம் ஆகிய மூன்று மொழிகளிலும் இயங்கும், தனியுரிமைக்கு முன்னுரிமை அளிக்கும் உண்மையான காதல் மற்றும் நட்பு தளம்.',
      primaryCta: 'கணக்கை உருவாக்கு',
      secondaryCta: 'உள்நுழைக',
      principlesTitle: 'நம்பிக்கையின் அடிப்படையில் உருவாக்கப்பட்டது',
      p1Title: '01. உண்மையான உறுப்பினர்கள் மட்டுமே',
      p1Body:
        'அனைத்து சுயவிவரங்களும், பொருத்தங்களும், செய்திகளும் PostgreSQL தரவுத்தளத்திலிருந்து மட்டுமே வருகின்றன. போலி கணக்குகள் எதுவும் இல்லை.',
      p2Title: '02. மூன்று மொழி ஆதரவு',
      p2Body:
        'தமிழ், சிங்களம் மற்றும் ஆங்கிலத்தில் இயல்பாக உரையாடுங்கள். நீங்கள் கொழும்பு, யாழ்ப்பாணம், காலி அல்லது வெளிநாட்டில் இருந்தாலும் இணையுங்கள்.',
      p3Title: '03. தனியுரிமை முதலில்',
      p3Body:
        'சாதி விவரம் சேகரிக்கப்படுவதில்லை, துல்லியமான GPS இருப்பிடம் காட்டப்படுவதில்லை. மாகாணம் மற்றும் மாவட்டத்தை மட்டும் தேர்ந்தெடுத்து கட்டுப்படுத்தலாம்.',
      p4Title: '04. அரட்டை அறைகள் & சமூகங்கள்',
      p4Body:
        'பொது அரட்டை அறைகளில் சேரவும், விருப்பக் குழுக்களை உருவாக்கவும், அல்லது காத்திருக்கும் உண்மையான உறுப்பினருடன் சீரற்ற அரட்டையில் இணையவும்.',
      realMembersNote: 'தற்போது பதிவு செய்த செயலில் உள்ள உறுப்பினர்கள்',
      communitiesTitle: 'பகிரப்பட்ட உரையாடலுக்கான அமைதியான இடங்கள்',
      communitiesBody:
        'தமிழ், சிங்களம் மற்றும் ஆங்கில அறைகளிலிருந்து புலம்பெயர்ந்தோர் குழுக்கள் வரை மரியாதையுடன் உரையாடுங்கள்.',
      safetyTitle: 'ஒவ்வொரு நிலையிலும் பாதுகாப்பு',
      safetyBody:
        'தடைசெய்தல் (Block) உடனடியாக அனைத்து பகுதிகளிலும் செயல்படும். புகார்கள் தணிக்கை பதிவுகளுடன் நிர்வாக குழுவிற்கு அனுப்பப்படும்.',
      footerPrivacy: 'தனியுரிமைக் கொள்கை',
      footerTerms: 'சேவை விதிமுறைகள்',
      footerGuidelines: 'சமூக வழிகாட்டுதல்கள்',
    },
    auth: {
      loginTitle: 'மீண்டும் வருக',
      loginSubtitle: 'தொடர உங்கள் மின்னஞ்சல் மற்றும் கடவுச்சொல்லை உள்ளிடவும்.',
      registerTitle: 'Serendib Connect இல் சேருங்கள்',
      registerSubtitle: '18 வயது மற்றும் அதற்கு மேற்பட்ட பெரியவர்களுக்கு மட்டுமே.',
      displayName: 'காட்சிப் பெயர்',
      email: 'மின்னஞ்சல் முகவரி',
      password: 'கடவுச்சொல்',
      confirmPassword: 'கடவுச்சொல்லை உறுதிப்படுத்தவும்',
      dateOfBirth: 'பிறந்த தேதி (ரகசியம்)',
      acceptTerms: 'சேவை விதிமுறைகளை ஏற்கிறேன்',
      acceptPrivacy: 'தனியுரிமைக் கொள்கையை ஏற்கிறேன்',
      adultNote: 'உங்கள் பிறந்த தேதி பொதுவில் காட்டப்படாது; வயது மட்டுமே காட்டப்படும்.',
      submitLogin: 'உள்நுழைக',
      submitRegister: 'கணக்கை உருவாக்கு',
      noAccount: 'புதிய உறுப்பினரா?',
      haveAccount: 'ஏற்கனவே கணக்கு உள்ளதா?',
      backHome: 'முகப்புக்குத் திரும்பு',
    },
    intentions: {
      DATING: 'டேட்டிங்',
      FRIENDSHIP: 'நட்பு',
      SERIOUS: 'தீவிரமான உறவு',
      LONG_TERM: 'நீண்ட கால உறவு',
      MARRIAGE: 'திருமண நோக்கம்',
      OPEN: 'நேரத்துடன் தீர்மானிக்கலாம்',
    },
    discovery: {
      title: 'உறுப்பினர்களைக் கண்டறிய',
      subtitle: 'உங்கள் விருப்பம் மற்றும் பகுதிக்கேற்ப உண்மையான பெரியவர் சுயவிவரங்கள்.',
      filters: 'வடிகட்டிகள்',
      resetFilters: 'மீட்டமை',
      minAge: 'குறைந்த வயது',
      maxAge: 'அதிக வயது',
      province: 'மாகாணம்',
      district: 'மாவட்டம்',
      language: 'மொழி',
      intention: 'நோக்கம்',
      all: 'அனைத்தும்',
      like: 'விருப்பம்',
      pass: 'கடந்து செல்',
      viewProfile: 'சுயவிவரம் பார்',
      report: 'புகார் அளி',
      block: 'தடை செய்',
      emptyTitle: 'தற்போது பொருந்தும் சுயவிவரங்கள் இல்லை',
      emptyBody:
        'உண்மையான பதிவு செய்த உறுப்பினர்கள் மட்டுமே காட்டப்படுவார்கள். வடிகட்டிகளை மாற்றி மீண்டும் முயற்சிக்கவும்.',
      matchedBanner: 'இருவரும் விருப்பம் தெரிவித்துள்ளனர் — இப்போது தனிப்பட்ட செய்தி அனுப்பலாம்.',
      sharedLabel: 'பொதுவானவை',
    },
    common: {
      save: 'சேமி',
      saving: 'சேமிக்கிறது...',
      cancel: 'ரத்து செய்',
      delete: 'நீக்கு',
      send: 'அனுப்பு',
      loading: 'ஏற்றுகிறது...',
      close: 'மூடு',
      edit: 'திருத்து',
      create: 'உருவாக்கு',
      join: 'சேர்',
      leave: 'வெளியேறு',
      online: 'இணைப்பில்',
      offline: 'இணைப்பில் இல்லை',
      report: 'புகார் அளி',
      block: 'தடை செய்',
      unblock: 'தடையை நீக்கு',
      back: 'பின்னால்',
      noData: 'இன்னும் எதுவும் இல்லை.',
    },
    empty: {
      likesReceived: 'இதுவரை யாரும் உங்கள் சுயவிவரத்தை விரும்பவில்லை.',
      likesSent: 'நீங்கள் இன்னும் யாரையும் விரும்பவில்லை.',
      matches: 'இதுவரை பொருத்தங்கள் இல்லை.',
      conversations: 'இதுவரை உரையாடல்கள் இல்லை.',
      roomMessages: 'இந்த அறையில் இன்னும் செய்திகள் இல்லை. முதல் செய்தியை அனுப்புங்கள்.',
      groups: 'இதுவரை குழுக்கள் எதுவும் உருவாக்கப்படவில்லை.',
      notifications: 'புதிய அறிவிப்புகள் இல்லை.',
      blocks: 'நீங்கள் எந்த கணக்கையும் தடை செய்யவில்லை.',
    },
    random: {
      title: 'சீரற்ற அரட்டை',
      subtitle: 'தற்போது காத்திருக்கும் மற்றொரு உண்மையான உறுப்பினருடன் தனிப்பட்ட முறையில் இணையுங்கள்.',
      languageLabel: 'விருப்பமான மொழி',
      rulesAck: 'சமூக வழிகாட்டுதல்களை பின்பற்றி மரியாதையாக நடந்து கொள்வதாக ஒப்புக்கொள்கிறேன்.',
      startBtn: 'உண்மையான நபரைக் கண்டறிய',
      waitingTitle: 'மற்றொரு உண்மையான உறுப்பினருக்காக காத்திருக்கிறது',
      waitingBody: 'போலி கணக்குகளுடன் ஒருபோதும் இணைக்க மாட்டோம். எப்போது வேண்டுமானாலும் வெளியேறலாம்.',
      cancelBtn: 'வரிசையிலிருந்து வெளியேறு',
      skipBtn: 'தவிர்த்து முடி',
      partnerLeft: 'முந்தைய அரட்டை முடிவடைந்தது.',
      noteRealOnly: 'PostgreSQL வரிசையில் இயங்குகிறது — உரை மட்டும், உண்மையான கணக்குகள் மட்டும்.',
    },
    safety: {
      title: 'பாதுகாப்பு மையம்',
      subtitle: 'உங்கள் தனியுரிமையும் பாதுகாப்பும் எப்போதும் முதன்மையானது.',
      reportTitle: 'பாதுகாப்பு புகாரை அனுப்பவும்',
      reportSubmitted: 'உங்கள் புகார் பரிசீலனைக்காக சேமிக்கப்பட்டது.',
    },
  },
};
