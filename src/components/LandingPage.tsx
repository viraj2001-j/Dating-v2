import { ArrowRight, Globe, ShieldCheck } from 'lucide-react';
import { LOCALE_LABELS, type Dictionary, type Locale } from '../i18n/translations';
import type { AppRoute } from '../types';

const HERO_IMG = '/src/assets/images/hero_colombo_courtyard_1798174692245.jpg';
const VERANDA_IMG = '/src/assets/images/community_galle_veranda_1798174695448.jpg';
const HILLS_IMG = '/src/assets/images/island_hill_country_1798174694855.jpg';

interface LandingPageProps {
  t: Dictionary;
  locale: Locale;
  onLocaleChange: (next: Locale) => void;
  onNavigate: (route: AppRoute) => void;
  activeMemberCount: number;
}

export function LandingPage({
  t,
  locale,
  onLocaleChange,
  onNavigate,
  activeMemberCount,
}: LandingPageProps) {
  return (
    <div className="min-h-screen bg-[#F8F8F6] text-[#18181B]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-[#F8F8F6]/95 backdrop-blur-sm border-b border-[#E4E4DE]">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => onNavigate('landing')}
            className="font-display text-xl font-semibold tracking-tight text-[#18181B] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.brand}
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#52525B]">
            <a href="#principles" className="hover:text-[#18181B] transition-colors whitespace-nowrap shrink-0">
              {t.nav.features}
            </a>
            <a href="#communities" className="hover:text-[#18181B] transition-colors whitespace-nowrap shrink-0">
              {t.nav.communities}
            </a>
            <a href="#safety" className="hover:text-[#18181B] transition-colors whitespace-nowrap shrink-0">
              {t.nav.safety}
            </a>
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="hover:text-[#18181B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.nav.signIn}
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('register')}
              className="px-4 py-2 text-sm font-medium text-white bg-[#1E4A3E] hover:bg-[#163930] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.landing.primaryCta}
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* Hero Split */}
        <section className="max-w-6xl mx-auto px-6 pt-12 pb-16 lg:pt-16 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-between gap-8">
              <div className="space-y-6">
                <div className="flex items-center gap-4 text-xs text-[#52525B]">
                  <span>{t.landing.kicker}</span>
                  <span aria-hidden="true">·</span>
                  <div className="inline-flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-[#1E4A3E]" />
                    <select
                      aria-label="Language"
                      value={locale}
                      onChange={(e) => onLocaleChange(e.target.value as Locale)}
                      className="bg-transparent text-[#18181B] font-medium focus:outline-none cursor-pointer"
                    >
                      {(Object.keys(LOCALE_LABELS) as Locale[]).map((code) => (
                        <option key={code} value={code}>
                          {LOCALE_LABELS[code]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <h1 className="font-display text-[clamp(2.25rem,4vw,3.5rem)] leading-[1.1] tracking-tight font-medium text-[#18181B]">
                  {t.landing.heroTitle}
                </h1>

                <p className="text-base lg:text-lg text-[#52525B] leading-relaxed max-w-xl">
                  {t.landing.heroSubtitle}
                </p>

                <div className="flex flex-wrap items-center gap-4 pt-2">
                  <button
                    type="button"
                    onClick={() => onNavigate('register')}
                    className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium text-white bg-[#1E4A3E] hover:bg-[#163930] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>{t.landing.primaryCta}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('login')}
                    className="px-6 py-3 text-sm font-medium text-[#18181B] bg-white border border-[#E4E4DE] hover:border-[#18181B]/30 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {t.landing.secondaryCta}
                  </button>
                </div>
              </div>

              {/* Honest Database Metric */}
              <div className="pt-6 border-t border-[#E4E4DE] flex flex-wrap items-baseline justify-between gap-4">
                <div>
                  <p className="text-xs text-[#52525B]">{t.landing.realMembersNote}</p>
                  <p className="text-2xl font-display font-medium text-[#18181B] tabular-nums mt-0.5">
                    {activeMemberCount}
                  </p>
                </div>
                <p className="text-xs text-[#52525B] max-w-xs">
                  9 provinces · 25 districts · English, සිංහල, தமிழ்
                </p>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[320px] lg:min-h-[460px] rounded-xl overflow-hidden bg-[#E9F0ED] border border-[#E4E4DE]">
                <img
                  src={HERO_IMG}
                  alt="Sunlit Sri Lankan courtyard in Colombo with teak shutters and tropical greenery"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Principles Grid */}
        <section id="principles" className="border-t border-[#E4E4DE] bg-white">
          <div className="max-w-6xl mx-auto px-6 py-20">
            <h2 className="font-display text-3xl font-medium tracking-tight text-[#18181B] mb-12">
              {t.landing.principlesTitle}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-14 gap-y-12">
              {[
                { title: t.landing.p1Title, body: t.landing.p1Body },
                { title: t.landing.p2Title, body: t.landing.p2Body },
                { title: t.landing.p3Title, body: t.landing.p3Body },
                { title: t.landing.p4Title, body: t.landing.p4Body },
              ].map((item) => (
                <div key={item.title} className="pt-6 border-t border-[#E4E4DE]">
                  <h3 className="text-lg font-semibold text-[#18181B] mb-2">{item.title}</h3>
                  <p className="text-[15px] text-[#52525B] leading-relaxed max-w-lg">{item.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Communities Showcase */}
        <section id="communities" className="border-t border-[#E4E4DE]">
          <div className="max-w-6xl mx-auto px-6 py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
              <div className="lg:col-span-6 rounded-xl overflow-hidden border border-[#E4E4DE] bg-[#E9F0ED] min-h-[280px]">
                <img
                  src={VERANDA_IMG}
                  alt="Quiet veranda in Galle Fort with warm lanterns and Ceylon tea"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="lg:col-span-6 flex flex-col justify-center gap-5 lg:pl-6">
                <p className="text-xs text-[#1E4A3E] font-medium">Public chatrooms · Interest groups · Random Chat</p>
                <h2 className="font-display text-3xl font-medium tracking-tight text-[#18181B]">
                  {t.landing.communitiesTitle}
                </h2>
                <p className="text-[15px] text-[#52525B] leading-relaxed max-w-lg">
                  {t.landing.communitiesBody}
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => onNavigate('register')}
                    className="inline-flex items-center gap-2 text-sm font-medium text-[#1E4A3E] hover:text-[#163930] cursor-pointer"
                  >
                    <span>{t.landing.primaryCta}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Safety Section */}
        <section id="safety" className="border-t border-[#E4E4DE] bg-white">
          <div className="max-w-6xl mx-auto px-6 py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center gap-5 lg:pr-6">
                <div className="flex items-center gap-2 text-xs font-medium text-[#1E4A3E]">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Privacy &amp; Safety</span>
                </div>
                <h2 className="font-display text-3xl font-medium tracking-tight text-[#18181B]">
                  {t.landing.safetyTitle}
                </h2>
                <p className="text-[15px] text-[#52525B] leading-relaxed max-w-lg">
                  {t.landing.safetyBody}
                </p>
                <div className="text-sm text-[#52525B] space-y-1.5 pt-2">
                  <p>No caste fields · No public GPS coordinates</p>
                  <p>Private date of birth · EXIF metadata stripped on JPEG uploads</p>
                  <p>Instant blocking &amp; auditable moderation workflows</p>
                </div>
              </div>
              <div className="lg:col-span-6 rounded-xl overflow-hidden border border-[#E4E4DE] bg-[#E9F0ED] min-h-[280px]">
                <img
                  src={HILLS_IMG}
                  alt="Misty emerald tea hills in Sri Lanka at sunrise"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E4E4DE] bg-[#F8F8F6]">
        <div className="max-w-6xl mx-auto px-6 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 text-sm text-[#52525B]">
          <div>
            <p className="font-display font-medium text-[#18181B]">{t.brand}</p>
            <p className="text-xs mt-1">18+ adults only · English, Sinhala &amp; Tamil</p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs">
            <button type="button" onClick={() => onNavigate('legal')} className="hover:text-[#18181B] cursor-pointer">
              {t.landing.footerPrivacy}
            </button>
            <button type="button" onClick={() => onNavigate('legal')} className="hover:text-[#18181B] cursor-pointer">
              {t.landing.footerTerms}
            </button>
            <button type="button" onClick={() => onNavigate('legal')} className="hover:text-[#18181B] cursor-pointer">
              {t.landing.footerGuidelines}
            </button>
            <button type="button" onClick={() => onNavigate('admin')} className="hover:text-[#18181B] cursor-pointer">
              {t.nav.admin}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
