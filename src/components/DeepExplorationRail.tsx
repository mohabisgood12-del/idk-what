import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, Check, Compass, Layers } from 'lucide-react';
import { PHOTOREALISTIC_MONUMENTS } from '../data/photorealisticMonuments.ts';
import { WEBSITE_CATEGORY_LABELS, WEBSITES_CATALOG, type WebsiteCategory } from '../data/websitesCatalog.ts';
import { useApp } from '../context/AuthContext.tsx';

interface TrailStop {
  path: string;
  label: string;
}

interface AtlasDirectoryPage {
  path: string;
  titleEn: string;
  titleTr: string;
  group: 'explore' | 'learn' | 'topics' | 'tools';
  descEn: string;
  descTr: string;
}

const ALL_ATLAS_PAGES: AtlasDirectoryPage[] = [
  { path: '/', titleEn: 'Home Atlas', titleTr: 'Ana Atlas', group: 'explore', descEn: 'Featured filmstrip & 3D stage', descTr: 'Öne çıkan anıtlar ve 3B sahne' },
  { path: '/structures', titleEn: '3D Structures Lab', titleTr: '3B Yapı Laboratuvarı', group: 'explore', descEn: 'Exploded views & photorealistic orbits', descTr: 'Patlatılmış görünüm ve 3B sahne' },
  { path: '/map', titleEn: 'Interactive World Map', titleTr: 'Dünya Haritası', group: 'explore', descEn: 'Global sites & live stations', descTr: 'Küresel anıtlar ve canlı kameralar' },
  { path: '/cameras', titleEn: 'Live Cameras', titleTr: 'Canlı Kameralar', group: 'explore', descEn: 'Verified heritage views', descTr: 'Doğrulanmış canlı görünümler' },
  { path: '/scan', titleEn: 'District Scanner', titleTr: 'Bölge Tarayıcı', group: 'explore', descEn: 'Explore districts & 3D relief', descTr: 'İlçeleri ve 3B kabartmaları keşfet' },
  { path: '/provinces', titleEn: 'Provinces & States', titleTr: 'İl ve Eyaletler', group: 'explore', descEn: 'Global regional directory', descTr: 'Küresel bölge rehberi' },
  { path: '/figures', titleEn: 'Historical Figures', titleTr: 'Tarihî Şahsiyetler', group: 'learn', descEn: 'Architects, scholars & leaders', descTr: 'Mimarlar, bilginler ve liderler' },
  { path: '/civilizations', titleEn: 'Civilizations', titleTr: 'Uygarlıklar', group: 'learn', descEn: 'Empires across world history', descTr: 'Tarih boyunca imparatorluklar' },
  { path: '/eras', titleEn: 'Historical Eras', titleTr: 'Tarihî Çağlar', group: 'learn', descEn: 'Six epochs of human craft', descTr: 'İnsanlık tarihinin altı çağı' },
  { path: '/timeline', titleEn: 'Global Timeline', titleTr: 'Zaman Çizelgesi', group: 'learn', descEn: 'Chronological milestones', descTr: 'Kronolojik dönüm noktaları' },
  { path: '/learn', titleEn: 'Academy', titleTr: 'Akademi', group: 'learn', descEn: 'Lessons, audio & flashcards', descTr: 'Dersler, sesli anlatım ve kartlar' },
  { path: '/games', titleEn: 'Arcade', titleTr: 'Oyun Salonu', group: 'learn', descEn: 'Play games & earn XP', descTr: 'Oyun oyna ve XP kazan' },
  { path: '/quests', titleEn: 'Quests & Quizzes', titleTr: 'Görev ve Testler', group: 'learn', descEn: 'Guided routes & challenges', descTr: 'Rehberli rotalar ve testler' },
  { path: '/voyages', titleEn: 'Voyages', titleTr: 'Keşif Rotaları', group: 'learn', descEn: 'Maritime & overland trails', descTr: 'Deniz ve kara rotaları' },
  { path: '/chronicle', titleEn: 'Time Chronicle', titleTr: 'Zaman Gazetesi', group: 'tools', descEn: 'Dispatches across centuries', descTr: 'Yüzyıllardan haberler' },
  { path: '/topics', titleEn: 'All Atlas Topics', titleTr: 'Tüm Konular', group: 'topics', descEn: 'Unified subject library', descTr: 'Birleşik konu kütüphanesi' },
  { path: '/topics/architecture', titleEn: 'Engineering & Vaults', titleTr: 'Mühendislik ve Kubbeler', group: 'topics', descEn: 'Domes, dams & arches', descTr: 'Kubbeler, kemerler ve barajlar' },
  { path: '/topics/scholars', titleEn: 'Scholar Salons', titleTr: 'Bilgin Meclisleri', group: 'topics', descEn: 'Libraries & debate halls', descTr: 'Kütüphaneler ve akademiler' },
  { path: '/topics/pigments', titleEn: 'Pigments & Atelier', titleTr: 'Renk ve Atölye', group: 'topics', descEn: 'Lapis, kilns & botanical dyes', descTr: 'Doğal boyalar ve seramik' },
  { path: '/topics/scripts', titleEn: 'Scripts & Ciphers', titleTr: 'Yazıt ve Şifreler', group: 'topics', descEn: 'Runes, quipu & numerals', descTr: 'Runikler ve kadim sayılar' },
  { path: '/topics/trade', titleEn: 'Trade & Voyages', titleTr: 'Ticaret ve Rotalar', group: 'topics', descEn: 'Caravans & monsoon fleets', descTr: 'Kervanlar ve deniz ticareti' },
  { path: '/topics/acoustics-skies', titleEn: 'Acoustics & Skies', titleTr: 'Akustik ve Gökyüzü', group: 'topics', descEn: 'Scales & solar observatories', descTr: 'Makamlar ve gözlemevleri' },
  { path: '/studio', titleEn: 'Compare Studio', titleTr: 'Karşılaştırma Stüdyosu', group: 'tools', descEn: 'Side-by-side monument duel', descTr: 'Yan yana anıt karşılaştırması' },
  { path: '/curate', titleEn: 'Curator Gallery', titleTr: 'Sergi Küratörü', group: 'tools', descEn: 'Build your own exhibition', descTr: 'Kendi sergini oluştur' },
  { path: '/soundscape', titleEn: 'Acoustic Lab', titleTr: 'Akustik Lab', group: 'tools', descEn: 'Ambient heritage audio', descTr: 'Tarihî ses atmosferi' },
  { path: '/solar-system', titleEn: 'Solar System', titleTr: 'Güneş Sistemi', group: 'tools', descEn: 'Ancient astronomy orbits', descTr: 'Kadim astronomi yörüngeleri' },
  { path: '/monitor', titleEn: 'World Monitor', titleTr: 'Dünya Gündemi', group: 'tools', descEn: 'Live heritage news feed', descTr: 'Canlı kültür haberleri' },
  { path: '/research', titleEn: 'Deep Research', titleTr: 'Derin Araştırma', group: 'tools', descEn: 'Encyclopedia & atlas search', descTr: 'Ansiklopedi ve atlas arama' },
  { path: '/assistant', titleEn: 'AI Historian Guide', titleTr: 'AI Tarih Rehberi', group: 'tools', descEn: 'Keyless AI + live web search', descTr: 'Canlı web destekli rehber' },
  { path: '/passport', titleEn: 'Field Passport', titleTr: 'Saha Pasaportu', group: 'tools', descEn: 'XP, level & earned stamps', descTr: 'XP, seviye ve damgalar' },
];

const TRAIL_KEY = 'heritagear_deep_trail_v2';
const VISITED_KEY = 'heritagear_visited_pages_v1';
const MAX_DEPTH = 12;

function loadJson<T>(storage: Storage, key: string, fallback: T): T {
  try {
    const raw = storage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function resolvePageTitle(pathname: string, isTr: boolean): string {
  const exact = ALL_ATLAS_PAGES.find((p) => p.path === pathname);
  if (exact) return isTr ? exact.titleTr : exact.titleEn;
  if (pathname.startsWith('/locations/')) {
    const slug = pathname.replace('/locations/', '');
    const m = PHOTOREALISTIC_MONUMENTS.find((x) => x.slug === slug);
    if (m) return isTr ? m.nameTr : m.name;
    return slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  }
  if (pathname.startsWith('/subject/')) {
    const slug = pathname.replace('/subject/', '');
    const w = WEBSITES_CATALOG.find((x) => x.slug === slug);
    if (w) return w.title;
  }
  return isTr ? 'HeritageAR Sayfası' : 'HeritageAR Page';
}

export function DeepExplorationRail() {
  const location = useLocation();
  const { lang } = useApp();
  const isTr = lang === 'tr';
  const pathname = location.pathname;

  const [trail, setTrail] = useState<TrailStop[]>(() =>
    loadJson<TrailStop[]>(window.sessionStorage, TRAIL_KEY, []).slice(-MAX_DEPTH),
  );
  const [visited, setVisited] = useState<string[]>(() =>
    loadJson<string[]>(window.localStorage, VISITED_KEY, []),
  );
  const [showAllPages, setShowAllPages] = useState(false);

  const currentTitle = useMemo(() => resolvePageTitle(pathname, isTr), [pathname, isTr]);

  useEffect(() => {
    setTrail((prev) => {
      const idx = prev.findIndex((t) => t.path === pathname);
      const next =
        idx >= 0
          ? prev.slice(0, idx + 1)
          : [...prev, { path: pathname, label: currentTitle }].slice(-MAX_DEPTH);
      try {
        window.sessionStorage.setItem(TRAIL_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });

    const isKnown = ALL_ATLAS_PAGES.some((p) => p.path === pathname);
    if (isKnown) {
      setVisited((prev) => {
        if (prev.includes(pathname)) return prev;
        const next = [...prev, pathname];
        try {
          window.localStorage.setItem(VISITED_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    }
  }, [pathname, currentTitle]);

  // Smart context-aware 12 relevant links for the current page, prioritizing unvisited pages!
  const relevantLinks = useMemo(() => {
    const hash = [...pathname].reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) >>> 0, 17);
    const candidates = ALL_ATLAS_PAGES.filter((p) => p.path !== pathname);
    const unvisited = candidates.filter((p) => !visited.includes(p.path));
    const alreadySeen = candidates.filter((p) => visited.includes(p.path));

    // Rotate deterministically so every page feels tailored & keeps nudging unseen pages
    const rotate = (arr: AtlasDirectoryPage[], offset: number) =>
      arr.length === 0 ? [] : [...arr.slice(offset % arr.length), ...arr.slice(0, offset % arr.length)];

    const ordered = [...rotate(unvisited, hash), ...rotate(alreadySeen, hash)].slice(0, 8);

    // Add 4 rich deep monument/topic links tailored to the current page
    const categories = Object.keys(WEBSITE_CATEGORY_LABELS) as WebsiteCategory[];
    const deepExtras = [
      {
        path: `/locations/${PHOTOREALISTIC_MONUMENTS[hash % PHOTOREALISTIC_MONUMENTS.length].slug}`,
        title: isTr
          ? PHOTOREALISTIC_MONUMENTS[hash % PHOTOREALISTIC_MONUMENTS.length].nameTr
          : PHOTOREALISTIC_MONUMENTS[hash % PHOTOREALISTIC_MONUMENTS.length].name,
        subtitle: isTr ? 'Anıt Dosyası' : 'Monument Dossier',
        isNew: !visited.includes(`/locations/${PHOTOREALISTIC_MONUMENTS[hash % PHOTOREALISTIC_MONUMENTS.length].slug}`),
      },
      {
        path: `/subject/${WEBSITES_CATALOG[hash % WEBSITES_CATALOG.length].slug}`,
        title: WEBSITES_CATALOG[hash % WEBSITES_CATALOG.length].title,
        subtitle: isTr ? 'Konu Sayfası' : 'Topic Page',
        isNew: !visited.includes(`/subject/${WEBSITES_CATALOG[hash % WEBSITES_CATALOG.length].slug}`),
      },
      {
        path: `/topics/${categories[hash % categories.length]}`,
        title: WEBSITE_CATEGORY_LABELS[categories[hash % categories.length]][isTr ? 'tr' : 'en'],
        subtitle: isTr ? 'Koleksiyon' : 'Collection',
        isNew: !visited.includes(`/topics/${categories[hash % categories.length]}`),
      },
      {
        path: `/assistant?q=${encodeURIComponent(`Explain surprising historical connections behind ${currentTitle}`)}`,
        title: isTr ? 'Rehbere Sor' : 'Ask AI Guide',
        subtitle: isTr ? 'Canlı Bağlantı' : 'Deep Question',
        isNew: false,
      },
    ];

    const primary = ordered.map((p) => ({
      path: p.path,
      title: isTr ? p.titleTr : p.titleEn,
      subtitle: isTr ? p.descTr : p.descEn,
      isNew: !visited.includes(p.path),
    }));

    return [...primary, ...deepExtras]
      .filter((item, idx, arr) => item.path !== pathname && arr.findIndex((x) => x.path === item.path) === idx)
      .slice(0, 12);
  }, [pathname, visited, isTr, currentTitle]);

  const discoveredCount = visited.length;
  const totalPages = ALL_ATLAS_PAGES.length;
  const discoveredPct = Math.round((discoveredCount / totalPages) * 100);

  return (
    <section
      aria-label="Related pages and atlas explorer"
      className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 mt-14 mb-4"
    >
      <div className="glass-panel rounded-[28px] p-6 sm:p-8 space-y-6">
        {/* Top Row: Live 12-Step Breadcrumb + Atlas Discovery Progress */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-200/80 dark:border-white/10">
          <div className="space-y-2 min-w-0 flex-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#1E40AF] dark:text-blue-400">
              <Compass className="w-4 h-4 shrink-0" />
              <span>
                {isTr
                  ? `Keşif Zinciri · Derinlik ${trail.length} / ${MAX_DEPTH}`
                  : `Exploration Trail · Depth ${trail.length} of ${MAX_DEPTH}`}
              </span>
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {trail.map((stop, idx) => (
                <React.Fragment key={`${stop.path}-${idx}`}>
                  {idx > 0 && <ArrowRight className="w-3 h-3 text-slate-400 shrink-0" />}
                  <Link
                    to={stop.path}
                    className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                      idx === trail.length - 1
                        ? 'bg-[#0F172A] dark:bg-blue-400 text-white dark:text-[#070B14] font-semibold'
                        : 'bg-slate-900/[0.06] dark:bg-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-900/[0.12] dark:hover:bg-white/20'
                    }`}
                  >
                    {idx + 1}. {stop.label.slice(0, 24)}
                  </Link>
                </React.Fragment>
              ))}
            </div>
          </div>

          <div className="shrink-0 w-full lg:w-64 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-semibold text-[#0F172A] dark:text-slate-100">
              <span>{isTr ? 'Keşfedilen Sayfalar' : 'Atlas Explored'}</span>
              <span className="font-mono tabular-nums text-[#1E40AF] dark:text-blue-400">
                {discoveredCount}/{totalPages} ({discoveredPct}%)
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-900/[0.08] dark:bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#1E40AF] dark:bg-blue-400 transition-all duration-500"
                style={{ width: `${Math.max(4, discoveredPct)}%` }}
              />
            </div>
          </div>
        </div>

        {/* 12 Relevant Next Pages */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#1E40AF] dark:text-blue-400" />
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0F172A] dark:text-white">
                {isTr ? 'İlgili Sayfalarla Devam Et' : 'Relevant Pages to Explore Next'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setShowAllPages((v) => !v)}
              className="glass-button h-8 px-3.5 rounded-full text-xs font-semibold cursor-pointer"
            >
              {showAllPages
                ? isTr
                  ? 'Daralt'
                  : 'Show Suggested'
                : isTr
                  ? `Tüm Atlas Sayfalarını Gör (${totalPages})`
                  : `View Every Atlas Page (${totalPages})`}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {(showAllPages
              ? ALL_ATLAS_PAGES.map((p) => ({
                  path: p.path,
                  title: isTr ? p.titleTr : p.titleEn,
                  subtitle: isTr ? p.descTr : p.descEn,
                  isNew: !visited.includes(p.path),
                }))
              : relevantLinks
            ).map((link) => {
              const isCurrent = link.path === pathname;
              const isSeen = visited.includes(link.path);
              return (
                <Link
                  key={link.path}
                  to={link.path}
                  className={`group rounded-2xl p-3.5 border transition-all flex items-start justify-between gap-2 ${
                    isCurrent
                      ? 'bg-[#1E40AF]/10 dark:bg-blue-500/20 border-[#1E40AF]/40 dark:border-blue-400/50'
                      : 'bg-white/75 dark:bg-slate-900/60 border-slate-200/80 dark:border-white/10 hover:border-[#1E40AF]/45 dark:hover:border-blue-400/50 hover:bg-white dark:hover:bg-slate-800/80'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      <span className="truncate">{link.subtitle}</span>
                      {isSeen ? (
                        <Check className="w-3 h-3 text-[#1E40AF] dark:text-blue-400 shrink-0" />
                      ) : link.isNew ? (
                        <span className="text-[#B45309] dark:text-amber-400 font-semibold shrink-0">
                          · {isTr ? 'Yeni' : 'New'}
                        </span>
                      ) : null}
                    </div>
                    <div className="font-display text-sm font-bold text-[#0F172A] dark:text-white group-hover:text-[#1E40AF] dark:group-hover:text-blue-300 truncate mt-0.5">
                      {link.title}
                    </div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#1E40AF] dark:group-hover:text-blue-400 shrink-0 mt-1 transition-transform group-hover:translate-x-0.5" />
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
