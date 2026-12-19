import React, { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import {
  Camera,
  Compass,
  Landmark,
  LogIn,
  Map as MapIcon,
  Menu,
  Radar,
  Search,
  User,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AuthContext.tsx';
import { UI_COPY } from '../lib/i18n.ts';
import type { Language } from '../../shared/contracts.ts';
import { OfflineIndicator } from './PWAInstallButton.tsx';

export function Layout({ children }: { children: React.ReactNode }) {
  const { user, lang, setLang } = useApp();
  const isTr = lang === 'tr';
  const t = UI_COPY[lang];
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { to: '/', label: t.navAtlas, icon: Compass },
    { to: '/research', label: isTr ? 'Araştır' : 'Research', icon: Search },
    { to: '/figures', label: isTr ? 'Figürler' : 'Figures', icon: Users },
    { to: '/civilizations', label: isTr ? 'Medeniyetler' : 'Civilizations', icon: Landmark },
    { to: '/map', label: t.navMap, icon: MapIcon },
    { to: '/scan', label: isTr ? 'İlçeler' : 'Districts', icon: Radar },
    { to: '/cameras', label: t.navCameras, icon: Camera },
  ];

  return (
    <div className="min-h-screen flex flex-col text-slate-100" dir={t.dir}>
      {/* Frosted Glass Top Navigation */}
      <header className="sticky top-0 z-40 px-3 sm:px-6 pt-3 pb-2 pointer-events-none">
        <div className="pointer-events-auto max-w-7xl mx-auto h-15 px-4 sm:px-6 glass-nav rounded-3xl flex items-center justify-between gap-3">
          <Link
            to="/"
            className="flex items-center gap-2.5 font-display text-lg font-semibold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            <img src="/icon.svg" alt="" className="w-7 h-7 rounded-xl opacity-95" />
            HeritageAR
          </Link>

          <nav className="hidden lg:flex items-center gap-1" aria-label="Main navigation">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `px-3 py-1.5 rounded-2xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-white/15 text-white border border-white/15'
                      : 'text-slate-300 border border-transparent hover:text-white hover:bg-white/8'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden xl:flex items-center bg-white/8 border border-white/10 rounded-2xl p-0.5">
              {(['tr', 'en', 'ar'] as Language[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  className={`px-2 py-1 text-[11px] font-medium uppercase rounded-xl cursor-pointer transition-colors ${
                    lang === code ? 'bg-white/18 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>

            <Link
              to={user ? '/profile' : '/auth'}
              className="glass-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-2xl whitespace-nowrap shrink-0"
            >
              {user ? <User className="w-3.5 h-3.5" /> : <LogIn className="w-3.5 h-3.5" />}
              <span className="max-w-[110px] truncate">
                {user ? user.displayName : (isTr ? 'Giriş Yap' : t.signIn)}
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle menu"
              className="lg:hidden p-2 text-slate-100 bg-white/10 border border-white/12 rounded-2xl cursor-pointer"
            >
              {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="pointer-events-auto lg:hidden mt-2 glass-nav rounded-3xl p-4 space-y-3">
            <nav className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[
                ...navItems,
                { to: '/timeline', label: isTr ? 'Zaman Çizelgesi' : 'Timeline', icon: Compass },
                { to: '/solar-system', label: isTr ? 'Güneş Sistemi' : 'Solar System', icon: Compass },
                { to: '/monitor', label: isTr ? 'Haberler' : 'World News', icon: Compass },
                { to: '/assistant', label: isTr ? 'Arşiv' : 'Archive', icon: Compass },
                { to: '/quests', label: t.navQuests, icon: Compass },
                { to: user ? '/profile' : '/auth', label: user ? user.displayName : (isTr ? 'Giriş Yap' : t.signIn), icon: User },
              ].map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `px-3 py-2 rounded-2xl text-xs font-medium text-center border ${
                      isActive
                        ? 'bg-white/16 text-white border-white/20'
                        : 'bg-white/5 text-slate-300 border-white/8'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
            <div className="flex items-center justify-center gap-2 pt-2 border-t border-white/10">
              {(['tr', 'en', 'ar'] as Language[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  className={`px-3 py-1 text-xs font-medium uppercase rounded-xl cursor-pointer ${
                    lang === code ? 'bg-white/18 text-white' : 'text-slate-400'
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1 pb-24 md:pb-12">{children}</main>

      {/* Quiet Glass Footer */}
      <footer className="hidden md:block px-6 pb-8">
        <div className="max-w-7xl mx-auto glass-panel rounded-3xl px-8 py-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-1">
            <p className="font-display text-lg font-semibold text-white">HeritageAR</p>
            <p className="text-xs text-slate-400 max-w-md">
              {isTr
                ? '145.000+ ilçe 3B maketi, 150 kamera istasyonu, 15.000+ tarihi figür, 218 medeniyet, 17.000 yıllık zaman çizelgesi, 3B Güneş Sistemi ve canlı Wikipedia araştırması.'
                : '145,000+ 3D districts, 150 camera stations, 15,000+ historical figures, 218 civilizations, 17,000-year timeline, 3D Solar System, and live Wikipedia research.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-300">
            <Link to="/research" className="text-sky-300 hover:text-sky-200">{isTr ? 'Araştır' : 'Research'}</Link>
            <Link to="/figures" className="hover:text-white">{isTr ? 'Figürler' : 'Figures'}</Link>
            <Link to="/civilizations" className="hover:text-white">{isTr ? 'Medeniyetler' : 'Civilizations'}</Link>
            <Link to="/timeline" className="hover:text-white">{isTr ? 'Zaman' : 'Timeline'}</Link>
            <Link to="/solar-system" className="hover:text-white">{isTr ? 'Güneş Sis.' : 'Solar'}</Link>
            <Link to="/monitor" className="hover:text-white">{isTr ? 'Haberler' : 'News'}</Link>
            <Link to="/assistant" className="hover:text-white">{isTr ? 'Arşiv' : 'Archive'}</Link>
            <Link to="/quests" className="hover:text-white">{t.navQuests}</Link>
            <Link to="/submit" className="hover:text-white">{t.contribute}</Link>
            <Link to="/privacy" className="hover:text-white">{t.privacy}</Link>
            <Link to={user ? '/profile' : '/auth'} className="hover:text-white">
              {user ? user.displayName : (isTr ? 'Giriş Yap' : t.signIn)}
            </Link>
            {user && user.role !== 'USER' && (
              <Link to="/admin" className="text-sky-300 hover:underline">
                {t.adminConsole}
              </Link>
            )}
          </div>
        </div>
      </footer>

      {/* Mobile Glass Bottom Navigation */}
      <nav
        className="md:hidden fixed bottom-2 inset-x-3 z-40 h-15 glass-nav rounded-3xl grid grid-cols-5 px-1"
        aria-label="Mobile navigation"
      >
        {[
          { to: '/', label: t.navAtlas, icon: Compass },
          { to: '/research', label: isTr ? 'Araştır' : 'Search', icon: Search },
          { to: '/map', label: t.navMap, icon: MapIcon },
          { to: '/scan', label: isTr ? 'İlçeler' : 'Places', icon: Radar },
          { to: user ? '/profile' : '/auth', label: user ? (isTr ? 'Profil' : 'Profile') : (isTr ? 'Giriş' : 'Sign in'), icon: user ? User : LogIn },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 my-1.5 rounded-2xl text-[10px] font-medium transition-colors ${
                  isActive ? 'bg-white/15 text-white' : 'text-slate-400'
                }`
              }
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <OfflineIndicator />
    </div>
  );
}
