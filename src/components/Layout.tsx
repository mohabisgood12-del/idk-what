import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Archive,
  Camera,
  Check,
  ChevronDown,
  Clock,
  Compass,
  Globe,
  Hourglass,
  Landmark,
  Layers,
  LogIn,
  Map as MapIcon,
  MapPin,
  Menu,
  Newspaper,
  Orbit,
  PlusCircle,
  Radar,
  Route,
  Search,
  Shield,
  Sparkles,
  User,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AuthContext.tsx';
import { LANGUAGE_LIST, LANGUAGE_META, UI_COPY } from '../lib/i18n.ts';
import { EXTRA_COPY } from '../lib/extraCopy.ts';
import type { Language } from '../../shared/contracts.ts';
import { OfflineIndicator, PWAInstallButton } from './PWAInstallButton.tsx';

export function Layout({ children }: { children: React.ReactNode }) {
  const { user, lang, setLang } = useApp();
  const navigate = useNavigate();
  const t = UI_COPY[lang];
  const extra = EXTRA_COPY[lang];
  const currentLangMeta = LANGUAGE_META[lang];
  const [menuOpen, setMenuOpen] = useState(false);
  const [langOpen, setLangOpen] = useState(false);
  const [langSearch, setLangSearch] = useState('');
  const [headerQuery, setHeaderQuery] = useState('');
  const langPopoverRef = useRef<HTMLDivElement | null>(null);

  const handleHeaderSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = headerQuery.trim();
    if (q.length >= 2) {
      setMenuOpen(false);
      setLangOpen(false);
      navigate(`/research?q=${encodeURIComponent(q)}`);
      setHeaderQuery('');
    } else {
      navigate('/research');
    }
  };

  useEffect(() => {
    const onOutside = (ev: MouseEvent) => {
      if (langPopoverRef.current && !langPopoverRef.current.contains(ev.target as Node)) {
        setLangOpen(false);
      }
    };
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setLangOpen(false);
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  // Exactly 4 crisp page buttons promoted onto the floating bar alongside the Menu button
  const floatingBarItems = [
    { to: '/research', label: t.navResearch, icon: Search },
    { to: '/categories', label: extra.navCategories, icon: Layers },
    { to: '/figures', label: t.navFigures, icon: Users },
    { to: '/provinces', label: extra.navProvinces, icon: MapPin },
  ];

  const menuGroups = [
    {
      heading: extra.menuGroupCategories,
      items: [
        { to: '/categories', label: extra.navCategories, icon: Layers },
        { to: '/figures', label: t.navFigures, icon: Users },
        { to: '/civilizations', label: t.navCivilizations, icon: Landmark },
        { to: '/provinces', label: extra.navProvinces, icon: MapPin },
        { to: '/eras', label: extra.navEras, icon: Hourglass },
        { to: '/scan', label: t.navDistricts, icon: Radar },
        { to: '/collections/architecture', label: extra.topics.architecture, icon: Sparkles },
        { to: '/collections/unesco', label: extra.topics.unesco, icon: Globe },
      ],
    },
    {
      heading: extra.menuGroupWorld,
      items: [
        { to: '/', label: t.navAtlas, icon: Compass },
        { to: '/map', label: t.navMap, icon: MapIcon },
        { to: '/cameras', label: t.navCameras, icon: Camera },
        { to: '/timeline', label: t.navTimeline, icon: Clock },
        { to: '/solar-system', label: t.navSolar, icon: Orbit },
        { to: '/monitor', label: t.navNews, icon: Newspaper },
      ],
    },
    {
      heading: extra.menuGroupTools,
      items: [
        { to: '/research', label: t.navResearch, icon: Search },
        { to: '/quests', label: t.navQuests, icon: Route },
        { to: '/assistant', label: t.navArchive, icon: Archive },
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
    setLangOpen(false);
    setLangSearch('');
  };

  return (
    <div className="min-h-screen flex flex-col text-slate-100" dir={t.dir}>
      {/* Clean Frosted Glass Floating Top Bar */}
      <header className="sticky top-0 z-40 px-3 sm:px-5 pt-3 pb-2 pointer-events-none">
        <div className="pointer-events-auto max-w-[1600px] w-full mx-auto h-15 px-3.5 sm:px-5 glass-nav rounded-3xl flex items-center justify-between gap-3 xl:gap-4">
          {/* Logo text is strictly immutable across all languages */}
          <Link
            to="/"
            translate="no"
            data-no-translate="true"
            className="flex items-center gap-2 font-display text-lg font-semibold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            <img src="/icon.svg" alt="" className="w-7 h-7 rounded-xl opacity-95 shrink-0" />
            <span translate="no" data-no-translate="true">HeritageAR</span>
          </Link>

          {/* Research button stays visible even on smaller/non-fullscreen windows */}
          <NavLink
            to="/research"
            className={({ isActive }) =>
              `hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-white/16 text-white border border-white/20'
                  : 'text-slate-200 bg-white/6 border border-white/10 hover:text-white hover:bg-white/12'
              }`
            }
          >
            <Search className="w-3.5 h-3.5 text-sky-300 shrink-0" />
            <span>{t.navResearch}</span>
          </NavLink>

          {/* Remaining 3 floating buttons + quick search only appear on wide/full-screen windows (xl+) */}
          <div className="hidden xl:flex items-center flex-1 min-w-0 gap-3 px-1">
            <nav
              className="flex items-center gap-1.5 shrink-0"
              aria-label="Main navigation"
            >
              {floatingBarItems
                .filter((item) => item.to !== '/research')
                .map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      className={({ isActive }) =>
                        `inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          isActive
                            ? 'bg-white/16 text-white border border-white/20'
                            : 'text-slate-300 border border-transparent hover:text-white hover:bg-white/10'
                        }`
                      }
                    >
                      <Icon className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}
            </nav>

            {/* Quick global search expands cleanly to fill wide/full-screen space */}
            <form
              onSubmit={handleHeaderSearch}
              className="flex items-center flex-1 min-w-[200px] relative"
              role="search"
            >
              <Search className="w-3.5 h-3.5 text-slate-400 absolute start-3.5 pointer-events-none" />
              <input
                type="search"
                value={headerQuery}
                onChange={(e) => setHeaderQuery(e.target.value)}
                placeholder={t.researchPlaceholder}
                className="w-full h-9 ps-9 pe-3 glass-input rounded-2xl text-xs text-white placeholder:text-slate-400"
              />
            </form>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Searchable 24-language switcher */}
            <div className="relative" ref={langPopoverRef}>
              <button
                type="button"
                onClick={() => setLangOpen((v) => !v)}
                aria-haspopup="listbox"
                aria-expanded={langOpen}
                aria-label={t.language}
                className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-2xl bg-white/8 hover:bg-white/14 border border-white/12 text-xs font-medium text-slate-100 cursor-pointer transition-colors whitespace-nowrap"
              >
                <Globe className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                <span className="hidden sm:inline text-xs leading-none">{currentLangMeta.flag}</span>
                <span className="uppercase font-mono text-[11px]">{lang}</span>
                <ChevronDown className={`w-3 h-3 text-slate-400 transition-transform ${langOpen ? 'rotate-180' : ''}`} />
              </button>

              {langOpen && (
                <div
                  className="absolute top-full mt-2 w-72 max-h-[70vh] flex flex-col glass-nav rounded-3xl p-3 z-50 end-0"
                >
                  <div className="relative mb-2">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
                    <input
                      type="search"
                      value={langSearch}
                      onChange={(e) => setLangSearch(e.target.value)}
                      placeholder={t.searchLanguage}
                      autoFocus
                      className="w-full h-9 ps-8 pe-3 glass-input rounded-2xl text-xs placeholder:text-slate-400"
                    />
                  </div>
                  <div className="overflow-y-auto grid grid-cols-1 gap-0.5 pe-0.5" role="listbox">
                    {filteredLanguages.map((l) => {
                      const active = l.code === lang;
                      return (
                        <button
                          key={l.code}
                          type="button"
                          role="option"
                          aria-selected={active}
                          onClick={() => handleSelectLang(l.code)}
                          className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-2xl text-xs cursor-pointer transition-colors ${
                            active
                              ? 'bg-sky-400/20 text-white border border-sky-300/35'
                              : 'text-slate-200 hover:bg-white/10 border border-transparent'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <span className="text-sm leading-none shrink-0">{l.flag}</span>
                            <span className="font-medium truncate">{l.nativeName}</span>
                            <span className="text-[10px] text-slate-400 truncate">({l.englishName})</span>
                          </span>
                          <span className="flex items-center gap-1 shrink-0">
                            {l.dir === 'rtl' && (
                              <span className="text-[9px] font-mono px-1 rounded bg-white/10 text-slate-300">RTL</span>
                            )}
                            {active && <Check className="w-3.5 h-3.5 text-sky-300" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <Link
              to={user ? '/profile' : '/auth'}
              className="glass-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-2xl whitespace-nowrap shrink-0"
            >
              {user ? <User className="w-3.5 h-3.5 text-sky-300" /> : <LogIn className="w-3.5 h-3.5 text-sky-300" />}
              <span className="max-w-[96px] truncate hidden sm:inline">
                {user ? user.displayName : t.signIn}
              </span>
            </Link>

            {/* Menu button visible on both desktop and mobile */}
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label={t.menu}
              aria-expanded={menuOpen}
              className="glass-btn-primary inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-2xl cursor-pointer shrink-0 whitespace-nowrap"
            >
              {menuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              <span className="hidden sm:inline">{t.menu}</span>
            </button>
          </div>
        </div>

        {/* Full Frosted-Glass Menu Panel with Android Install Button */}
        {menuOpen && (
          <div className="pointer-events-auto max-w-[1600px] mx-auto mt-2 glass-nav rounded-3xl p-4 sm:p-6 space-y-5 max-h-[82vh] overflow-y-auto">
            {/* Android / App Direct Install Strip inside Menu */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/10">
              <div className="space-y-0.5 min-w-0">
                <p className="font-display text-sm font-semibold text-white">
                  {extra.installModalTitle}
                </p>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {extra.installModalDesc}
                </p>
              </div>
              <PWAInstallButton variant="menu" />
            </div>

            {/* Grouped Navigation Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {menuGroups.map((group) => (
                <div key={group.heading} className="space-y-2.5">
                  <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                    {group.heading}
                  </p>
                  <nav className="grid grid-cols-2 gap-2" aria-label={group.heading}>
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      return (
                        <NavLink
                          key={item.to}
                          to={item.to}
                          end={item.to === '/'}
                          onClick={() => setMenuOpen(false)}
                          className={({ isActive }) =>
                            `flex items-center gap-2 px-3 py-2.5 rounded-2xl text-xs font-medium border transition-colors ${
                              isActive
                                ? 'bg-white/16 text-white border-white/24'
                                : 'bg-white/5 text-slate-200 border-white/10 hover:bg-white/12 hover:text-white'
                            }`
                          }
                        >
                          <Icon className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </NavLink>
                      );
                    })}
                  </nav>
                </div>
              ))}
            </div>

            {/* Quick 24-language grid inside menu */}
            <div className="pt-4 border-t border-white/10 space-y-2.5">
              <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-sky-300" />
                {t.language} ({LANGUAGE_LIST.length})
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-1.5">
                {LANGUAGE_LIST.map((l) => (
                  <button
                    key={l.code}
                    type="button"
                    onClick={() => {
                      handleSelectLang(l.code);
                      setMenuOpen(false);
                    }}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-medium cursor-pointer border transition-colors ${
                      lang === l.code
                        ? 'bg-sky-400/22 text-white border-sky-300/40'
                        : 'bg-white/5 text-slate-300 border-white/8 hover:bg-white/12 hover:text-white'
                    }`}
                  >
                    <span className="leading-none">{l.flag}</span>
                    <span className="truncate">{l.nativeName}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1 pb-24 md:pb-12">{children}</main>

      {/* Quiet Glass Footer */}
      <footer className="hidden md:block px-6 pb-8">
        <div className="max-w-7xl mx-auto glass-panel rounded-3xl px-8 py-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-1">
            <p className="font-display text-lg font-semibold text-white" translate="no" data-no-translate="true">
              HeritageAR
            </p>
            <p className="text-xs text-slate-400 max-w-md">{t.footerDesc}</p>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-300">
            <Link to="/categories" className="text-sky-300 hover:text-sky-200">{extra.navCategories}</Link>
            <Link to="/provinces" className="hover:text-white">{extra.navProvinces}</Link>
            <Link to="/eras" className="hover:text-white">{extra.navEras}</Link>
            <Link to="/research" className="hover:text-white">{t.navResearch}</Link>
            <Link to="/figures" className="hover:text-white">{t.navFigures}</Link>
            <Link to="/civilizations" className="hover:text-white">{t.navCivilizations}</Link>
            <Link to="/timeline" className="hover:text-white">{t.navTimeline}</Link>
            <Link to="/solar-system" className="hover:text-white">{t.navSolar}</Link>
            <Link to="/monitor" className="hover:text-white">{t.navNews}</Link>
            <Link to="/assistant" className="hover:text-white">{t.navArchive}</Link>
            <Link to="/quests" className="hover:text-white">{t.navQuests}</Link>
            <Link to="/submit" className="hover:text-white">{t.contribute}</Link>
            <Link to="/privacy" className="hover:text-white">{t.privacy}</Link>
            <Link to={user ? '/profile' : '/auth'} className="hover:text-white">
              {user ? user.displayName : t.signIn}
            </Link>
            {user && user.role !== 'USER' && (
              <Link to="/admin" className="text-sky-300 hover:underline">
                {t.adminConsole}
              </Link>
            )}
          </div>
        </div>
      </footer>

      {/* Mobile Glass Bottom Navigation — exactly 4 pages + Menu toggle */}
      <nav
        className="md:hidden fixed bottom-2 inset-x-3 z-40 h-15 glass-nav rounded-3xl grid grid-cols-5 px-1"
        aria-label="Mobile navigation"
      >
        {floatingBarItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 my-1.5 rounded-2xl text-[10px] font-medium transition-colors ${
                  isActive ? 'bg-white/15 text-white' : 'text-slate-400'
                }`
              }
            >
              <Icon className="w-4 h-4" />
              <span className="truncate max-w-full px-0.5">{item.label}</span>
            </NavLink>
          );
        })}
        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          className={`flex flex-col items-center justify-center gap-0.5 my-1.5 rounded-2xl text-[10px] font-medium transition-colors cursor-pointer ${
            menuOpen ? 'bg-white/15 text-white' : 'text-slate-400'
          }`}
        >
          {menuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          <span className="truncate max-w-full px-0.5">{t.menu}</span>
        </button>
      </nav>

      <OfflineIndicator />
    </div>
  );
}
