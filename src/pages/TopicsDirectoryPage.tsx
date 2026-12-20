import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';
import {
  WEBSITE_CATEGORY_LABELS,
  WEBSITES_CATALOG,
  type WebsiteCategory,
} from '../data/websitesCatalog.ts';
import { api } from '../lib/api.ts';
import { EntityImage } from '../lib/domainArt.ts';
import { useApp } from '../context/AuthContext.tsx';
import { RevealOnScroll, TiltGlassCard } from '../components/MotionPrimitives.tsx';

const CATEGORIES = Object.keys(WEBSITE_CATEGORY_LABELS) as WebsiteCategory[];

export function TopicsDirectoryPage() {
  const { category: paramCategory } = useParams<{ category?: string }>();
  const navigate = useNavigate();
  const { lang } = useApp();
  const isTr = lang === 'tr';

  const activeCategory: WebsiteCategory | 'all' =
    paramCategory && (CATEGORIES as string[]).includes(paramCategory)
      ? (paramCategory as WebsiteCategory)
      : 'all';

  const [query, setQuery] = useState('');
  const [thumbs, setThumbs] = useState<Record<string, string>>({});

  useEffect(() => {
    let alive = true;
    api
      .websiteThumbs()
      .then((res) => {
        if (alive) setThumbs(res.thumbs ?? {});
      })
      .catch(() => {
        if (alive) setThumbs({});
      });
    return () => {
      alive = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return WEBSITES_CATALOG.filter((item) => {
      if (activeCategory !== 'all' && item.category !== activeCategory) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.tagline.toLowerCase().includes(q) ||
        item.atlasQuery.toLowerCase().includes(q)
      );
    });
  }, [activeCategory, query]);

  const activeMeta = activeCategory === 'all' ? null : WEBSITE_CATEGORY_LABELS[activeCategory];

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-10">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold text-[#1D4ED8] tracking-wide mb-2">
            {isTr ? 'Tarih ve Kültür Konuları' : 'Atlas Topics'}
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-extrabold text-[#0B1020] leading-[1.03]">
            {activeMeta ? (isTr ? activeMeta.tr : activeMeta.en) : (isTr ? 'Tüm Konu Sayfaları' : 'Explore Every Subject')}
          </h1>
          <p className="text-base text-slate-600 leading-relaxed mt-3">
            {activeMeta
              ? isTr
                ? activeMeta.descTr
                : activeMeta.descEn
              : isTr
                ? 'Mühendislik, bilgin meclisleri, renk atölyeleri, yazıtlar, ticaret yolları ve kadim akustik için doğrudan atlas sayfaları.'
                : 'Dedicated atlas pages for engineering, scholar salons, pigments, ancient scripts, trade routes, and acoustics.'}
          </p>
        </div>

        <div className="relative w-full lg:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={isTr ? 'Konu ara...' : 'Search topics...'}
            className="w-full h-11 pl-11 pr-4 rounded-full glass-input text-sm placeholder:text-slate-400"
          />
        </div>
      </div>

      {/* Category segmented filter tabs */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => navigate('/topics')}
          className={`h-9 px-4 rounded-full text-xs font-semibold transition-all cursor-pointer ${
            activeCategory === 'all'
              ? 'bg-[#0B1020] text-white shadow-md'
              : 'bg-white/75 text-slate-700 border border-slate-200/80 hover:bg-white'
          }`}
        >
          {isTr ? 'Tümü' : 'All Topics'}
        </button>
        {CATEGORIES.map((cat) => {
          const meta = WEBSITE_CATEGORY_LABELS[cat];
          const isAct = activeCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => navigate(`/topics/${cat}`)}
              className={`h-9 px-4 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                isAct
                  ? 'bg-[#0B1020] text-white shadow-md'
                  : 'bg-white/75 text-slate-700 border border-slate-200/80 hover:bg-white'
              }`}
            >
              {isTr ? meta.tr : meta.en}
            </button>
          );
        })}
      </div>

      {/* Unified Photorealistic Subject Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filtered.map((item, idx) => {
          const catMeta = WEBSITE_CATEGORY_LABELS[item.category];
          return (
            <RevealOnScroll key={item.slug} delay={Math.min(0.25, (idx % 6) * 0.04)}>
              <Link to={`/subject/${item.slug}`} className="block h-full group">
                <TiltGlassCard className="h-full overflow-hidden flex flex-col">
                  <div className="relative aspect-[16/10] overflow-hidden bg-slate-200">
                    <EntityImage
                      src={thumbs[item.slug] ?? null}
                      kind={item.artKind}
                      alt={item.title}
                      seed={`topic-${item.slug}`}
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-slate-950/55 via-transparent to-transparent"
                    />
                    <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-xs text-white font-medium">
                      <span>{isTr ? catMeta.tr : catMeta.en}</span>
                      <span className="font-mono tabular-nums">{item.yearRange}</span>
                    </div>
                  </div>
                  <div className="p-5 flex-1 flex flex-col">
                    <h2 className="font-display text-xl font-bold text-[#0B1020] leading-snug group-hover:text-[#1D4ED8] transition-colors">
                      {item.title}
                    </h2>
                    <p className="text-sm text-slate-600 leading-relaxed mt-2 flex-1">
                      {item.tagline}
                    </p>
                    <div className="mt-4 pt-3.5 border-t border-slate-200/70 flex items-center justify-between text-xs font-semibold text-[#1D4ED8]">
                      <span>{isTr ? 'Sayfayı Aç' : 'Read Page'}</span>
                      <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                    </div>
                  </div>
                </TiltGlassCard>
              </Link>
            </RevealOnScroll>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="glass-panel rounded-3xl p-12 text-center">
          <p className="font-display text-xl font-bold text-[#0B1020]">
            {isTr ? 'Eşleşen konu bulunamadı' : 'No matching topics found'}
          </p>
          <p className="text-sm text-slate-600 mt-1">
            {isTr ? 'Farklı bir anahtar kelime deneyin.' : 'Try searching for a monument, scholar, material, or era.'}
          </p>
        </div>
      )}
    </div>
  );
}
