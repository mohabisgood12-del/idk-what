import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  AudioWaveform,
  Camera,
  Check,
  ChevronDown,
  Clock,
  Compass,
  Frame,
  Gamepad2,
  Globe,
  GraduationCap,
  Hourglass,
  Landmark,
  Layers,
  Map as MapIcon,
  MapPin,
  Menu,
  Moon,
  Newspaper,
  Orbit,
  PlusCircle,
  Radar,
  Route,
  ScrollText,
  Search,
  Shield,
  Smartphone,
  Sparkles,
  Stamp,
  Sun,
  User,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AuthContext.tsx';
import { useTheme } from '../context/ThemeContext.tsx';
import { CommandSearchModal } from './CommandSearchModal.tsx';
import { DeepExplorationRail } from './DeepExplorationRail.tsx';
import { LANGUAGE_LIST, LANGUAGE_META, UI_COPY } from '../lib/i18n.ts';
import { EXTRA_COPY } from '../lib/extraCopy.ts';
import { getProductCopy } from '../lib/productCopy.ts';
import type { Language } from '../../shared/contracts.ts';
import { OfflineIndicator, PWAInstallButton } from './PWAInstallButton.tsx';
import { XpToast } from './XpToast.tsx';
import { AiChatDrawer } from './AiChatDrawer.tsx';
import { PageTransition, ScrollProgressBar } from './MotionPrimitives.tsx';
import {
  GlassDialog,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogTitle,
  GlassDropdown,
  GlassDropdownContent,
  GlassDropdownItem,
  GlassDropdownTrigger,
  GlassTooltipProvider,
} from './ui/GlassUI.tsx';
import { PHOTOREALISTIC_MONUMENTS } from '../data/photorealisticMonuments.ts';
import heritageLogo from '../assets/images/heritagear_logo_1797743040108.jpg';

const SURPRISE_PROMPTS = [
  'What hidden engineering secret makes the Hagia Sophia dome survive massive earthquakes?',
  'Compare how Roman concrete underwater harbors outlast modern concrete.',
  'How did Nabataean engineers carve Petra’s Treasury top-down without scaffolding?',
  'What ancient pigments were worth more than their weight in gold?',
  'Explain the optical illusions intentionally carved into the Parthenon.',
  'How did medieval Baghdad’s House of Wisdom preserve and invent algebra?',
];

export function Layout({ children }: { children: React.ReactNode }) {
  const { user, lang, setLang } = useApp();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const t = UI_COPY[lang];
  const extra = EXTRA_COPY[lang];
  const pc = getProductCopy(lang);
  const currentLangMeta = LANGUAGE_META[lang];
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [langSearch, setLangSearch] = useState('');

  // Dynamic self-fitting floating bar measurement (prevents overflow at any size/language)
  const barRef = useRef<HTMLDivElement | null>(null);
  const brandRef = useRef<HTMLAnchorElement | null>(null);
  const actionsRef = useRef<HTMLDivElement | null>(null);
  const measureRef = useRef<HTMLDivElement | null>(null);
  const [barWidth, setBarWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? Math.min(window.innerWidth - 32, 1440) : 1280,
  );
  const [visibleNavCount, setVisibleNavCount] = useState<number>(0);

  const handleSurpriseMe = () => {
    const pick = SURPRISE_PROMPTS[Math.floor(Math.random() * SURPRISE_PROMPTS.length)];
    setMenuOpen(false);
    navigate(`/assistant?q=${encodeURIComponent(pick)}`);
  };

  const navLinks = useMemo(
    () => [
      { to: '/structures', label: lang === 'tr' ? 'Anıtlar' : 'Structures' },
      { to: '/map', label: t.navMap },
      { to: '/topics', label: lang === 'tr' ? 'Konular' : 'Topics' },
      { to: '/figures', label: t.navFigures },
      { to: '/learn', label: pc.navLearn },
      { to: '/games', label: pc.navGames },
      { to: '/assistant', label: lang === 'tr' ? 'Rehber' : 'Assistant' },
    ],
    [lang, t.navMap, t.navFigures, pc.navLearn, pc.navGames],
  );

  // Proportional sizing tiers derived strictly from the bar's own width (no layout feedback loop)
  const isRoomy = barWidth >= 1320;
  const isTight = barWidth < 920;
  const showBrandText = barWidth >= 380;
  const showSearchText = barWidth >= 660;
  const showSearchKbd = barWidth >= 1180;
  const showCamerasPassport = barWidth >= 1040;
  const showSurpriseButton = barWidth >= 470;
  const showSurpriseLabel = barWidth >= 880;
  const navGapPx = isRoomy ? 18 : barWidth >= 1080 ? 14 : 10;
  const navTextClass = isRoomy ? 'text-[13px]' : 'text-[12px]';
  const controlHeightClass = isRoomy ? 'h-10' : isTight ? 'h-8' : 'h-9';
  const iconBtnClass = isRoomy
    ? 'w-10 h-10'
    : isTight
      ? 'w-8 h-8'
      : 'w-9 h-9';
  const iconSizeClass = isTight ? 'w-3.5 h-3.5' : 'w-4 h-4';
  const searchWidthClass =
    barWidth >= 1380
      ? 'w-[220px]'
      : barWidth >= 1180
        ? 'w-[186px]'
        : barWidth >= 920
          ? 'w-[152px]'
          : barWidth >= 660
            ? 'w-[128px]'
            : isTight
              ? 'w-8 px-0 justify-center'
              : 'w-9 px-0 justify-center';

  const recomputeNavFit = useCallback(() => {
    const barEl = barRef.current;
    if (!barEl) return;
    const width = barEl.clientWidth;
    setBarWidth((prev) => (Math.abs(prev - width) >= 1 ? width : prev));

    const style = window.getComputedStyle(barEl);
    const padL = parseFloat(style.paddingLeft) || 0;
    const padR = parseFloat(style.paddingRight) || 0;
    const innerWidth = width - padL - padR;

    const brandW = brandRef.current?.getBoundingClientRect().width ?? 140;
    const actionsW = actionsRef.current?.getBoundingClientRect().width ?? 280;
    const safetyGap = width >= 1320 ? 52 : width >= 920 ? 40 : 28;
    const available = innerWidth - brandW - actionsW - safetyGap;

    const measureEl = measureRef.current;
    if (!measureEl || available < 40) {
      setVisibleNavCount(0);
      return;
    }

    const items = Array.from(measureEl.children) as HTMLElement[];
    let used = 0;
    let count = 0;
    for (let i = 0; i < items.length; i++) {
      const itemW = items[i].getBoundingClientRect().width;
      const needed = used + (count > 0 ? navGapPx : 0) + itemW;
      if (needed <= available) {
        used = needed;
        count++;
      } else {
        break;
      }
    }
    setVisibleNavCount((prev) => (prev !== count ? count : prev));
  }, [navGapPx]);

  useLayoutEffect(() => {
    recomputeNavFit();
  }, [
    recomputeNavFit,
    lang,
    navLinks,
    barWidth,
    showBrandText,
    showSearchText,
    showSearchKbd,
    showCamerasPassport,
    showSurpriseButton,
    showSurpriseLabel,
  ]);

  useEffect(() => {
    const barEl = barRef.current;
    if (!barEl || typeof ResizeObserver === 'undefined') {
      const onResize = () => recomputeNavFit();
      window.addEventListener('resize', onResize);
      return () => window.removeEventListener('resize', onResize);
    }

    const ro = new ResizeObserver(() => {
      recomputeNavFit();
    });
    ro.observe(barEl);
    if (brandRef.current) ro.observe(brandRef.current);
    if (actionsRef.current) ro.observe(actionsRef.current);
    if (measureRef.current) ro.observe(measureRef.current);

    let cancelled = false;
    if (document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) recomputeNavFit();
      });
    }

    return () => {
      cancelled = true;
      ro.disconnect();
    };
  }, [recomputeNavFit]);

  const visibleNavLinks = navLinks.slice(0, visibleNavCount);

  const menuGroups = [
    {
      heading: extra.menuGroupCategories,
      items: [
        { to: '/topics', label: lang === 'tr' ? 'Konular' : 'Topics', icon: Layers },
        { to: '/topics/architecture', label: lang === 'tr' ? 'Mühendislik ve Kubbeler' : 'Engineering & Vaults', icon: Landmark },
        { to: '/topics/scholars', label: lang === 'tr' ? 'Bilgin Meclisleri' : 'Scholar Salons', icon: Users },
        { to: '/topics/pigments', label: lang === 'tr' ? 'Renk ve Atölye' : 'Pigments & Atelier', icon: Sparkles },
        { to: '/topics/scripts', label: lang === 'tr' ? 'Yazıt ve Şifreler' : 'Scripts & Ciphers', icon: ScrollText },
        { to: '/topics/trade', label: lang === 'tr' ? 'Ticaret ve Rotalar' : 'Trade & Voyages', icon: Route },
        { to: '/topics/acoustics-skies', label: lang === 'tr' ? 'Akustik ve Gökyüzü' : 'Acoustics & Skies', icon: AudioWaveform },
        { to: '/figures', label: t.navFigures, icon: Users },
        { to: '/civilizations', label: t.navCivilizations, icon: Landmark },
        { to: '/provinces', label: extra.navProvinces, icon: MapPin },
        { to: '/eras', label: extra.navEras, icon: Hourglass },
      ],
    },
    {
      heading: extra.menuGroupWorld,
      items: [
        { to: '/', label: t.navAtlas, icon: Compass },
        { to: '/structures', label: lang === 'tr' ? '3B Anıt Sahnesi' : 'Structures 3D', icon: Layers },
        { to: '/map', label: t.navMap, icon: MapIcon },
        { to: '/cameras', label: t.navCameras, icon: Camera },
        { to: '/voyages', label: pc.navVoyages, icon: Route },
        { to: '/chronicle', label: pc.navChronicle, icon: ScrollText },
        { to: '/timeline', label: t.navTimeline, icon: Clock },
        { to: '/solar-system', label: t.navSolar, icon: Orbit },
        { to: '/monitor', label: t.navNews, icon: Newspaper },
        { to: '/scan', label: t.navDistricts, icon: Radar },
      ],
    },
    {
      heading: extra.menuGroupTools,
      items: [
        { to: '/research', label: t.navResearch, icon: Search },
        { to: '/assistant', label: lang === 'tr' ? 'Yapay Zekâ Rehberi' : 'AI Guide', icon: Sparkles },
        { to: '/learn', label: pc.navLearn, icon: GraduationCap },
        { to: '/games', label: pc.navGames, icon: Gamepad2 },
        { to: '/studio', label: pc.navStudio, icon: ArrowLeftRight },
        { to: '/curate', label: pc.navCurate, icon: Frame },
        { to: '/soundscape', label: pc.navSoundscape, icon: AudioWaveform },
        { to: '/passport', label: pc.navPassport, icon: Stamp },
        { to: '/quests', label: t.navQuests, icon: Route },
        { to: '/submit', label: t.contribute, icon: PlusCircle },
        { to: '/privacy', label: t.privacy, icon: Shield },
        { to: user ? '/profile' : '/auth', label: user ? user.displayName : t.signIn, icon: User },
        ...(user && user.role !== 'USER'
          ? [{ to: '/admin', label: t.adminConsole, icon: Landmark }]
          : []),
      ],
    },
  ];

  const filteredLanguages = useMemo(() => {
    const q = langSearch.trim().toLowerCase();
    if (!q) return LANGUAGE_LIST;
    return LANGUAGE_LIST.filter(
      (l) =>
        l.nativeName.toLowerCase().includes(q) ||
        l.englishName.toLowerCase().includes(q) ||
        l.code.toLowerCase().includes(q),
    );
  }, [langSearch]);

  const handleSelectLang = (code: Language) => {
    setLang(code);
    setLangSearch('');
  };

  return (
    <GlassTooltipProvider>
      <div className="min-h-screen flex flex-col text-[#0B1020] relative" dir={t.dir}>
        <ScrollProgressBar />

        {/* Soft harmonized ambient orbs behind glass */}
        <div aria-hidden="true" className="fixed inset-0 -z-10 pointer-events-none overflow-hidden">
          <div className="daylight-orb-a absolute -top-28 -start-24 w-[620px] h-[620px] rounded-full bg-[radial-gradient(circle,rgba(30,64,175,0.14)_0%,transparent_70%)] dark:bg-[radial-gradient(circle,rgba(96,165,250,0.18)_0%,transparent_70%)] blur-3xl" />
          <div className="daylight-orb-b absolute top-12 -end-20 w-[540px] h-[540px] rounded-full bg-[radial-gradient(circle,rgba(180,83,9,0.08)_0%,transparent_70%)] dark:bg-[radial-gradient(circle,rgba(251,191,36,0.08)_0%,transparent_70%)] blur-3xl" />
          <div className="daylight-orb-a absolute bottom-0 start-1/3 w-[580px] h-[460px] rounded-full bg-[radial-gradient(circle,rgba(59,130,246,0.10)_0%,transparent_70%)] dark:bg-[radial-gradient(circle,rgba(59,130,246,0.14)_0%,transparent_70%)] blur-3xl" />
        </div>

        {/* Clean 3-Zone Self-Fitting Luminous Frosted Glass Top Bar */}
        <header className="sticky top-0 z-40 px-2 sm:px-5 lg:px-6 pt-2.5 sm:pt-3 pb-2 pointer-events-none">
          {/* Hidden single-line measurement row so exact translated widths never overflow */}
          <div
            ref={measureRef}
            aria-hidden="true"
            className={`invisible pointer-events-none fixed -top-[9999px] left-0 flex items-center whitespace-nowrap font-semibold ${navTextClass}`}
            style={{ gap: `${navGapPx}px` }}
          >
            {navLinks.map((item) => (
              <span key={item.to} className="whitespace-nowrap">
                {item.label}
              </span>
            ))}
          </div>

          <div
            ref={barRef}
            className={`pointer-events-auto max-w-[1440px] mx-auto w-full glass-nav rounded-full flex items-center justify-between transition-[height,padding] duration-200 ${
              isRoomy
                ? 'h-16 px-5 gap-4'
                : isTight
                  ? 'h-[52px] px-2.5 gap-2'
                  : 'h-14 px-3.5 gap-3'
            }`}
          >
            {/* Zone 1: Brand wordmark */}
            <Link
              ref={brandRef}
              to="/"
              translate="no"
              data-no-translate="true"
              className={`flex items-center font-display font-extrabold tracking-tight text-[#111318] dark:text-[#F5F3EF] whitespace-nowrap shrink-0 ${
                isTight ? 'gap-2 text-[15px]' : 'gap-2.5 text-[17px]'
              }`}
            >
              <img
                src={heritageLogo}
                alt="HeritageAR"
                referrerPolicy="no-referrer"
                className={`rounded-full object-cover shadow-sm border border-stone-900/10 dark:border-white/20 shrink-0 ${
                  isTight ? 'w-7 h-7' : 'w-8 h-8'
                }`}
              />
              {showBrandText && (
                <span translate="no" data-no-translate="true">
                  HeritageAR
                </span>
              )}
            </Link>

            {/* Zone 2: Auto-fitted single-line navigation links */}
            {visibleNavLinks.length > 0 && (
              <nav
                aria-label="Primary navigation"
                className="flex-1 min-w-0 flex items-center justify-center overflow-hidden"
                style={{ gap: `${navGapPx}px` }}
              >
                {visibleNavLinks.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      `${navTextClass} font-semibold whitespace-nowrap shrink-0 transition-colors ${
                        isActive
                          ? 'text-[#9A6324] dark:text-[#E2B46A]'
                          : 'text-stone-600 dark:text-stone-300 hover:text-[#111318] dark:hover:text-white'
                      }`
                    }
                  >
                    {item.label}
                  </NavLink>
                ))}
              </nav>
            )}

            {/* Zone 3: Fluid Spotlight Search + adaptive quick actions + Theme + Surprise Me + Language + Menu */}
            <div
              ref={actionsRef}
              className={`flex items-center shrink-0 ${isTight ? 'gap-1' : 'gap-1.5'}`}
            >
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label="Open Spotlight Search"
                className={`inline-flex items-center rounded-full bg-stone-900/[0.06] dark:bg-white/[0.09] border border-stone-900/12 dark:border-white/15 font-medium text-stone-600 dark:text-stone-300 hover:bg-stone-900/[0.1] dark:hover:bg-white/[0.14] hover:border-[#9A6324]/40 dark:hover:border-[#E2B46A]/45 transition-all cursor-pointer shrink-0 ${controlHeightClass} ${searchWidthClass} ${
                  showSearchText ? 'justify-between gap-2 px-3 text-[12px] lg:text-[13px]' : ''
                }`}
              >
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <Search className={`${iconSizeClass} text-[#9A6324] dark:text-[#E2B46A] shrink-0`} />
                  {showSearchText && (
                    <span className="truncate">
                      {lang === 'tr' ? (barWidth >= 1180 ? 'Anıt, konu, kişi ara…' : 'Atlas ara…') : barWidth >= 1180 ? 'Search atlas…' : 'Search…'}
                    </span>
                  )}
                </span>
                {showSearchKbd && (
                  <kbd
                    translate="no"
                    data-no-translate="true"
                    className="inline-flex items-center h-5 px-1.5 rounded-md bg-white/75 dark:bg-white/10 border border-stone-900/10 dark:border-white/15 text-[10px] font-mono text-stone-500 dark:text-stone-300 shrink-0"
                  >
                    ⌘K
                  </kbd>
                )}
              </button>

              {showCamerasPassport && (
                <>
                  <Link
                    to="/cameras"
                    aria-label={t.navCameras}
                    title={t.navCameras}
                    className={`inline-flex items-center justify-center rounded-full bg-stone-900/[0.05] dark:bg-white/[0.08] border border-stone-900/10 dark:border-white/15 text-[#111318] dark:text-[#F5F3EF] hover:bg-stone-900/[0.1] dark:hover:bg-white/[0.14] transition-colors shrink-0 ${iconBtnClass}`}
                  >
                    <Camera className={iconSizeClass} />
                  </Link>

                  <Link
                    to="/passport"
                    aria-label={pc.navPassport}
                    title={pc.navPassport}
                    className={`inline-flex items-center justify-center rounded-full bg-stone-900/[0.05] dark:bg-white/[0.08] border border-stone-900/10 dark:border-white/15 text-[#111318] dark:text-[#F5F3EF] hover:bg-stone-900/[0.1] dark:hover:bg-white/[0.14] transition-colors shrink-0 ${iconBtnClass}`}
                  >
                    <Stamp className={iconSizeClass} />
                  </Link>
                </>
              )}

              <button
                type="button"
                onClick={toggleTheme}
                aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
                className={`inline-flex items-center justify-center rounded-full bg-stone-900/[0.05] dark:bg-white/[0.08] border border-stone-900/10 dark:border-white/15 text-[#111318] dark:text-[#E2B46A] hover:bg-stone-900/[0.1] dark:hover:bg-white/[0.14] transition-colors cursor-pointer shrink-0 ${iconBtnClass}`}
              >
                {theme === 'dark' ? <Sun className={iconSizeClass} /> : <Moon className={iconSizeClass} />}
              </button>

              {showSurpriseButton && (
                <button
                  type="button"
                  onClick={handleSurpriseMe}
                  title={lang === 'tr' ? 'Beni Şaşırt' : 'Surprise Me'}
                  aria-label={lang === 'tr' ? 'Beni Şaşırt' : 'Surprise Me'}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-full bg-[#111318] dark:bg-[#F5F3EF] text-[#FAF8F4] dark:text-[#111318] text-xs font-semibold hover:bg-[#262933] dark:hover:bg-white shadow-[0_6px_18px_rgba(15,17,22,0.18)] transition-all cursor-pointer whitespace-nowrap shrink-0 ${controlHeightClass} ${
                    showSurpriseLabel ? (isRoomy ? 'px-4' : 'px-3') : iconBtnClass
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#E2B46A] dark:text-[#9A6324] shrink-0" />
                  {showSurpriseLabel && <span>{lang === 'tr' ? 'Beni Şaşırt' : 'Surprise Me'}</span>}
                </button>
              )}

              {/* Radix Language Dropdown */}
              <GlassDropdown>
                <GlassDropdownTrigger asChild>
                  <button
                    type="button"
                    aria-label="Language"
                    className={`inline-flex items-center gap-1 rounded-full bg-stone-900/[0.05] dark:bg-white/[0.08] border border-stone-900/10 dark:border-white/15 font-semibold text-[#111318] dark:text-[#F5F3EF] hover:bg-stone-900/[0.1] dark:hover:bg-white/[0.14] transition-colors cursor-pointer shrink-0 ${controlHeightClass} ${
                      isTight ? 'px-2 text-[11px]' : 'px-2.5 text-xs'
                    }`}
                  >
                    <Globe className="w-3.5 h-3.5 text-[#9A6324] dark:text-[#E2B46A] shrink-0" />
                    <span className="uppercase">{currentLangMeta.code}</span>
                    <ChevronDown className="w-3 h-3 text-stone-500 dark:text-stone-300 shrink-0" />
                  </button>
                </GlassDropdownTrigger>
                <GlassDropdownContent align="end" className="w-60 p-2 dark:bg-[#111318]/95 dark:border-white/15 dark:text-[#F5F3EF]">
                  <input
                    type="search"
                    value={langSearch}
                    onChange={(e) => setLangSearch(e.target.value)}
                    placeholder="Filter languages..."
                    className="w-full h-8 px-3 mb-1.5 rounded-xl bg-stone-900/[0.06] dark:bg-white/10 text-xs text-[#111318] dark:text-white placeholder:text-stone-400 focus:outline-none"
                  />
                  <div className="max-h-60 overflow-y-auto space-y-0.5">
                    {filteredLanguages.map((l) => (
                      <GlassDropdownItem
                        key={l.code}
                        onSelect={() => handleSelectLang(l.code)}
                        className="justify-between text-xs dark:focus:bg-white/10"
                      >
                        <span translate="no" data-no-translate="true">
                          {l.nativeName}{' '}
                          <span className="text-stone-400">({l.code.toUpperCase()})</span>
                        </span>
                        {l.code === lang && <Check className="w-3.5 h-3.5 text-[#9A6324] dark:text-[#E2B46A]" />}
                      </GlassDropdownItem>
                    ))}
                  </div>
                </GlassDropdownContent>
              </GlassDropdown>

              <button
                type="button"
                onClick={() => setMenuOpen(true)}
                aria-label="Open directory menu"
                className={`inline-flex items-center justify-center rounded-full bg-stone-900/[0.05] dark:bg-white/[0.08] border border-stone-900/10 dark:border-white/15 text-[#111318] dark:text-[#F5F3EF] hover:bg-stone-900/[0.1] dark:hover:bg-white/[0.14] transition-colors cursor-pointer shrink-0 ${iconBtnClass}`}
              >
                <Menu className={iconSizeClass} />
              </button>
            </div>
          </div>
        </header>

        {/* Full Directory Radix Dialog */}
        <GlassDialog open={menuOpen} onOpenChange={setMenuOpen}>
          <GlassDialogContent className="max-w-4xl">
            <div className="flex flex-wrap items-center justify-between gap-3 pr-10">
              <div>
                <GlassDialogTitle>{lang === 'tr' ? 'Tüm Atlas Sayfaları' : 'Atlas Directory'}</GlassDialogTitle>
                <GlassDialogDescription>
                  {lang === 'tr'
                    ? 'Tüm konular, anıtlar, haritalar ve etkileşimli araçlara doğrudan ulaşın.'
                    : 'Jump directly to any topic, monument showcase, map, or interactive tool.'}
                </GlassDialogDescription>
              </div>
              <PWAInstallButton compact />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-6">
              {menuGroups.map((group) => (
                <div key={group.heading} className="space-y-2">
                  <h3 className="text-xs font-semibold text-slate-500 px-2">
                    {group.heading}
                  </h3>
                  <div className="space-y-0.5">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      return (
                        <Link
                          key={`${group.heading}-${item.to}`}
                          to={item.to}
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-sm font-medium text-[#0B1020] hover:bg-slate-900/[0.06] transition-colors"
                        >
                          <Icon className="w-4 h-4 text-[#1D4ED8] shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 pt-5 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <PWAInstallButton />
                <OfflineIndicator />
              </div>
              <div className="flex items-center gap-2">
                {PHOTOREALISTIC_MONUMENTS.slice(0, 3).map((m) => (
                  <Link
                    key={m.id}
                    to={`/locations/${m.slug}`}
                    onClick={() => setMenuOpen(false)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#1D4ED8]"
                  >
                    <img
                      src={m.photo}
                      alt={m.name}
                      referrerPolicy="no-referrer"
                      className="w-6 h-6 rounded-full object-cover"
                    />
                    <span>{lang === 'tr' ? m.nameTr : m.name}</span>
                  </Link>
                ))}
              </div>
            </div>
          </GlassDialogContent>
        </GlassDialog>

        {/* Main Content */}
        <main className="flex-1 w-full">
          <PageTransition routeKey={location.pathname}>{children}</PageTransition>
        </main>

        {/* Global Relevant Pages & 12-Step Exploration Trail on EVERY page */}
        <DeepExplorationRail />

        {/* Clean Frosted Glass Footer */}
        <footer className="mt-10 border-t border-stone-900/10 dark:border-white/10 bg-[#FAF8F4]/65 dark:bg-[#0D0E13]/80 backdrop-blur-xl pb-24 md:pb-10">
          <div className="max-w-[1440px] mx-auto px-5 sm:px-6 py-8 sm:py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div>
              <div translate="no" data-no-translate="true" className="font-display text-lg font-extrabold text-[#111318] dark:text-[#F5F3EF]">HeritageAR</div>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                {lang === 'tr'
                  ? 'Küresel tarih, mimari ve canlı kültür atlası.'
                  : 'Global cultural atlas, architectural photography, and live historical discovery.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-stone-600 dark:text-stone-300">
              <Link to="/structures" className="hover:text-[#111318] dark:hover:text-white">
                {lang === 'tr' ? 'Anıtlar' : 'Structures'}
              </Link>
              <Link to="/topics" className="hover:text-[#111318] dark:hover:text-white">
                {lang === 'tr' ? 'Konular' : 'Topics'}
              </Link>
              <Link to="/learn" className="hover:text-[#111318] dark:hover:text-white">
                {pc.navLearn}
              </Link>
              <Link to="/games" className="hover:text-[#111318] dark:hover:text-white">
                {pc.navGames}
              </Link>
              <Link to="/assistant" className="hover:text-[#111318] dark:hover:text-white">
                {lang === 'tr' ? 'AI Rehberi' : 'AI Guide'}
              </Link>
              <Link to="/privacy" className="hover:text-[#111318] dark:hover:text-white">
                {t.privacy}
              </Link>
              <a
                href="/downloads/HeritageAR.apk"
                download="HeritageAR.apk"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-stone-900/[0.06] dark:bg-white/10 text-[#9A6324] dark:text-[#E2B46A] hover:bg-stone-900/[0.12] transition-colors"
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>Android APK</span>
              </a>
            </div>
          </div>
        </footer>

        {/* Mobile Thumb-Zone Bottom Navigation Bar (stays within 15% sticky height cap) */}
        <nav
          aria-label="Mobile navigation"
          className="md:hidden fixed bottom-0 inset-x-0 z-40 px-2 pb-safe pointer-events-none"
        >
          <div className="pointer-events-auto mb-2 glass-nav rounded-[24px] h-[58px] px-1.5 grid grid-cols-5 items-center">
            {[
              { to: '/', label: t.navAtlas, icon: Compass, end: true },
              { to: '/structures', label: lang === 'tr' ? 'Anıtlar' : 'Structures', icon: Layers, end: false },
              { to: '/map', label: t.navMap, icon: MapIcon, end: false },
              { to: '/topics', label: lang === 'tr' ? 'Konular' : 'Topics', icon: Landmark, end: false },
              { to: '/assistant', label: lang === 'tr' ? 'Rehber' : 'Guide', icon: Sparkles, end: false },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-2xl transition-colors ${
                      isActive
                        ? 'text-[#9A6324] dark:text-[#E2B46A] bg-stone-900/[0.06] dark:bg-white/10 font-bold'
                        : 'text-stone-600 dark:text-stone-300 font-medium'
                    }`
                  }
                >
                  <Icon className="w-[18px] h-[18px] shrink-0" />
                  <span className="text-[10px] leading-tight truncate max-w-[64px]">{item.label}</span>
                </NavLink>
              );
            })}
          </div>
        </nav>

        <XpToast />
        <AiChatDrawer />
        <CommandSearchModal open={searchOpen} onOpenChange={setSearchOpen} />
      </div>
    </GlassTooltipProvider>
  );
}
