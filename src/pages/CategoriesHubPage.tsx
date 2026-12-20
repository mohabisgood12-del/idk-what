import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeftRight,
  ArrowRight,
  AudioWaveform,
  BookOpen,
  Building2,
  Camera,
  Clock,
  Compass,
  Crown,
  Frame,
  Gamepad2,
  Globe,
  GraduationCap,
  Hourglass,
  Landmark,
  Layers,
  Lightbulb,
  Map as MapIcon,
  MapPin,
  Newspaper,
  Orbit,
  Palette,
  Radar,
  Route,
  ScrollText,
  Search,
  Sparkles,
  Stamp,
  Swords,
  Users,
} from 'lucide-react';
import { api, type ChronosSummaryDTO } from '../lib/api.ts';
import { useApp } from '../context/AuthContext.tsx';
import { UI_COPY, formatNumber } from '../lib/i18n.ts';
import { EXTRA_COPY, TOPIC_SLUGS, type TopicSlug } from '../lib/extraCopy.ts';
import { getProductCopy } from '../lib/productCopy.ts';
import { EntityImage, type DomainArtKind } from '../lib/domainArt.ts';

const TOPIC_ART: Record<TopicSlug, DomainArtKind> = {
  architecture: 'monument',
  battles: 'civilization',
  inventions: 'figure',
  mythology: 'era',
  capitals: 'district',
  unesco: 'monument',
  'trade-routes': 'district',
  philosophy: 'figure',
  'art-movements': 'monument',
  archaeology: 'civilization',
};

const TOPIC_ICONS: Record<TopicSlug, React.ComponentType<{ className?: string }>> = {
  architecture: Building2,
  battles: Swords,
  inventions: Lightbulb,
  mythology: Sparkles,
  capitals: Crown,
  unesco: Globe,
  'trade-routes': Route,
  philosophy: BookOpen,
  'art-movements': Palette,
  archaeology: Compass,
};

const TOPIC_TONES: Record<TopicSlug, string> = {
  architecture: 'text-[#1D4ED8]',
  battles: 'text-rose-700',
  inventions: 'text-amber-700',
  mythology: 'text-violet-300',
  capitals: 'text-emerald-700',
  unesco: 'text-cyan-300',
  'trade-routes': 'text-orange-300',
  philosophy: 'text-indigo-700',
  'art-movements': 'text-pink-300',
  archaeology: 'text-teal-300',
};

export function CategoriesHubPage() {
  const { lang } = useApp();
  const t = UI_COPY[lang];
  const extra = EXTRA_COPY[lang];
  const pc = getProductCopy(lang);

  const [summary, setSummary] = useState<ChronosSummaryDTO | null>(null);
  const [filter, setFilter] = useState('');

  useEffect(() => {
    let alive = true;
    api
      .chronosSummary()
      .then((res) => {
        if (alive) setSummary(res);
      })
      .catch(() => {
        if (alive) setSummary(null);
      });
    return () => {
      alive = false;
    };
  }, []);

  const coreCategories = useMemo(
    () => [
      {
        to: '/learn',
        label: pc.navLearn,
        meta: 'Labs',
        icon: GraduationCap,
        tone: 'text-[#1D4ED8]',
        kind: 'monument' as DomainArtKind,
      },
      {
        to: '/games',
        label: pc.navGames,
        meta: 'Arcade',
        icon: Gamepad2,
        tone: 'text-amber-700',
        kind: 'era' as DomainArtKind,
      },
      {
        to: '/topics',
        label: pc.navWebsites,
        meta: 'Studios',
        icon: Globe,
        tone: 'text-emerald-700',
        kind: 'monument' as DomainArtKind,
      },
      {
        to: '/voyages',
        label: pc.navVoyages,
        meta: 'Routes',
        icon: Route,
        tone: 'text-cyan-300',
        kind: 'district' as DomainArtKind,
      },
      {
        to: '/curate',
        label: pc.navCurate,
        meta: 'Hall',
        icon: Frame,
        tone: 'text-indigo-700',
        kind: 'monument' as DomainArtKind,
      },
      {
        to: '/soundscape',
        label: pc.navSoundscape,
        meta: 'WebAudio',
        icon: AudioWaveform,
        tone: 'text-teal-300',
        kind: 'camera' as DomainArtKind,
      },
      {
        to: '/chronicle',
        label: pc.navChronicle,
        meta: 'Almanac',
        icon: ScrollText,
        tone: 'text-orange-300',
        kind: 'era' as DomainArtKind,
      },
      {
        to: '/studio',
        label: pc.navStudio,
        meta: 'A vs B',
        icon: ArrowLeftRight,
        tone: 'text-emerald-700',
        kind: 'civilization' as DomainArtKind,
      },
      {
        to: '/passport',
        label: pc.navPassport,
        meta: 'Stamps',
        icon: Stamp,
        tone: 'text-rose-700',
        kind: 'figure' as DomainArtKind,
      },
      {
        to: '/figures',
        label: t.navFigures,
        meta: `${formatNumber(summary?.figures ?? 15000, lang)}+`,
        icon: Users,
        tone: 'text-amber-700',
        kind: 'figure' as DomainArtKind,
      },
      {
        to: '/civilizations',
        label: t.navCivilizations,
        meta: formatNumber(summary?.civilizations ?? 2338, lang),
        icon: Landmark,
        tone: 'text-emerald-700',
        kind: 'civilization' as DomainArtKind,
      },
      {
        to: '/provinces',
        label: extra.navProvinces,
        meta: formatNumber(summary?.states ?? 4963, lang),
        icon: MapPin,
        tone: 'text-[#1D4ED8]',
        kind: 'district' as DomainArtKind,
      },
      {
        to: '/scan',
        label: t.navDistricts,
        meta: formatNumber(summary?.districts ?? 145884, lang),
        icon: Radar,
        tone: 'text-cyan-300',
        kind: 'district' as DomainArtKind,
      },
      {
        to: '/eras',
        label: extra.navEras,
        meta: formatNumber(summary?.epochs ?? 6, lang),
        icon: Hourglass,
        tone: 'text-violet-300',
        kind: 'era' as DomainArtKind,
      },
      {
        to: '/#collection',
        label: t.monuments,
        meta: formatNumber(summary?.monuments ?? 120, lang),
        icon: Compass,
        tone: 'text-teal-300',
        kind: 'monument' as DomainArtKind,
      },
      {
        to: '/cameras',
        label: t.navCameras,
        meta: formatNumber(summary?.cameras ?? 150, lang),
        icon: Camera,
        tone: 'text-rose-700',
        kind: 'camera' as DomainArtKind,
      },
      {
        to: '/map',
        label: t.navMap,
        meta: `${formatNumber(summary?.countries ?? 250, lang)}`,
        icon: MapIcon,
        tone: 'text-indigo-700',
        kind: 'district' as DomainArtKind,
      },
      {
        to: '/timeline',
        label: t.navTimeline,
        meta: `3500 ${t.bce}`,
        icon: Clock,
        tone: 'text-orange-300',
        kind: 'era' as DomainArtKind,
      },
      {
        to: '/solar-system',
        label: t.navSolar,
        meta: '3D',
        icon: Orbit,
        tone: 'text-blue-700',
        kind: 'era' as DomainArtKind,
      },
      {
        to: '/monitor',
        label: t.navNews,
        meta: 'RSS',
        icon: Newspaper,
        tone: 'text-pink-300',
        kind: 'camera' as DomainArtKind,
      },
      {
        to: '/quests',
        label: t.navQuests,
        meta: t.explore,
        icon: Route,
        tone: 'text-lime-300',
        kind: 'monument' as DomainArtKind,
      },
    ],
    [lang, summary, t, extra, pc],
  );

  const topicCards = useMemo(
    () =>
      TOPIC_SLUGS.map((slug) => ({
        slug,
        label: extra.topics[slug],
        icon: TOPIC_ICONS[slug],
        tone: TOPIC_TONES[slug],
      })),
    [extra],
  );

  const q = filter.trim().toLowerCase();
  const visibleCore = useMemo(
    () => (q ? coreCategories.filter((c) => c.label.toLowerCase().includes(q)) : coreCategories),
    [coreCategories, q],
  );
  const visibleTopics = useMemo(
    () => (q ? topicCards.filter((c) => c.label.toLowerCase().includes(q) || c.slug.includes(q)) : topicCards),
    [topicCards, q],
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 space-y-10">
      <header className="glass-panel rounded-[2rem] p-6 sm:p-9 space-y-5">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#1D4ED8] inline-flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5" />
              {extra.navCategories}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#0B1020] tracking-tight">
              {extra.categoriesTitle}
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">{extra.categoriesDeck}</p>
          </div>
          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 text-slate-500 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
            <input
              type="search"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder={extra.categoriesSearchPlaceholder}
              className="w-full h-11 ps-10 pe-4 glass-input rounded-2xl text-sm placeholder:text-slate-500"
            />
          </div>
        </div>
      </header>

      <section className="space-y-4">
        <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#0B1020]">
          {extra.coreCategoriesHeading}
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {visibleCore.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className="group glass-card rounded-3xl overflow-hidden flex flex-col justify-between"
              >
                <div className="aspect-[16/9] w-full overflow-hidden bg-white/75 border-b border-slate-200/85 relative">
                  <EntityImage
                    src={summary?.categoryThumbs?.[item.to]}
                    kind={item.kind}
                    alt={item.label}
                    seed={`cat-${item.to}`}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.05]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0B1220]/70 via-transparent to-transparent" />
                  <Icon className={`w-4 h-4 ${item.tone} absolute bottom-2.5 start-3.5 drop-shadow`} />
                  <span className="font-mono text-[11px] text-white bg-black/45 px-2 py-0.5 rounded-full tabular-nums absolute bottom-2 end-3 backdrop-blur-sm">
                    {item.meta}
                  </span>
                </div>
                <div className="p-4 flex items-center justify-between gap-2">
                  <span className="font-display text-base font-semibold text-[#0B1020] group-hover:text-blue-700 transition-colors truncate">
                    {item.label}
                  </span>
                  <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-[#1D4ED8] shrink-0 transition-transform group-hover:translate-x-0.5" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="space-y-4 pb-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#0B1020]">
              {extra.topicCollectionsHeading}
            </h2>
            <p className="text-xs text-slate-500 mt-1">{extra.liveTopicSource}</p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {visibleTopics.map((topic) => {
            const Icon = topic.icon;
            return (
              <Link
                key={topic.slug}
                to={`/collections/${topic.slug}`}
                className="group glass-card rounded-3xl overflow-hidden flex flex-col justify-between"
              >
                <div className="aspect-[16/9] w-full overflow-hidden bg-white/75 border-b border-slate-200/85 relative">
                  <EntityImage
                    src={summary?.topicThumbs?.[topic.slug]}
                    kind={TOPIC_ART[topic.slug]}
                    alt={topic.label}
                    seed={`topic-${topic.slug}`}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.05]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0B1220]/70 via-transparent to-transparent" />
                  <Icon className={`w-4 h-4 ${topic.tone} absolute bottom-2.5 start-3.5 drop-shadow`} />
                </div>
                <div className="p-4 space-y-1">
                  <h3 className="font-display text-sm font-semibold text-[#0B1020] group-hover:text-blue-700 transition-colors leading-snug">
                    {topic.label}
                  </h3>
                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 group-hover:text-[#1D4ED8]">
                    {extra.exploreCategory}
                    <ArrowRight className="w-3 h-3" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
