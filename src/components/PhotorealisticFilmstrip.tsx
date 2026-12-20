import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play, Sparkles } from 'lucide-react';
import { PHOTOREALISTIC_MONUMENTS } from '../data/photorealisticMonuments.ts';
import { api } from '../lib/api.ts';
import { useApp } from '../context/AuthContext.tsx';

const SLIDE_DURATION_MS = 5600;
const TOTAL_SLIDES = 20;

interface HeroSlide {
  id: string;
  slug: string;
  name: string;
  city: string;
  country: string;
  year: string;
  era: string;
  headline: string;
  summary: string;
  photo: string;
  surprisePrompt: string;
}

export function PhotorealisticFilmstrip({
  onSurprise,
}: {
  onSurprise?: (prompt: string) => void;
}) {
  const { lang } = useApp();
  const isTr = lang === 'tr';

  const baseSlides: HeroSlide[] = PHOTOREALISTIC_MONUMENTS.map((m) => ({
    id: m.id,
    slug: m.slug,
    name: isTr ? m.nameTr : m.name,
    city: m.city,
    country: m.country,
    year: m.year,
    era: m.era,
    headline: isTr ? m.headlineTr : m.headline,
    summary: isTr ? m.summaryTr : m.summary,
    photo: m.photo,
    surprisePrompt: isTr ? m.surprisePromptTr : m.surprisePrompt,
  }));

  const [slides, setSlides] = useState<HeroSlide[]>(baseSlides);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    let alive = true;
    const heroSlugs = new Set(PHOTOREALISTIC_MONUMENTS.map((m) => m.slug));
    const usedUrls = new Set<string>(PHOTOREALISTIC_MONUMENTS.map((m) => m.photo));

    api
      .listLocations({ lang })
      .then((res) => {
        if (!alive) return;
        const extras: HeroSlide[] = [];
        for (const loc of res.items ?? []) {
          if (heroSlugs.has(loc.slug)) continue;
          const url = loc.thumbnailUrl;
          if (!url || usedUrls.has(url) || url.toLowerCase().includes('.svg')) continue;
          usedUrls.add(url);
          extras.push({
            id: `atlas-${loc.slug}`,
            slug: loc.slug,
            name: loc.localizedName || loc.officialName,
            city: loc.city,
            country: loc.country,
            year: loc.constructionDateText || 'Historic',
            era: loc.periodLabel || 'Heritage Monument',
            headline: `${loc.city}, ${loc.country}`,
            summary:
              loc.excerpt ||
              (isTr
                ? `${loc.localizedName}, ${loc.city} (${loc.country}) iç yapısını ve mimari katmanlarını inceleyin.`
                : `Explore the architectural layers and interior structure of ${loc.localizedName}.`),
            photo: url,
            surprisePrompt: `Tell me the engineering secrets and interior structure of ${loc.officialName} in ${loc.city}.`,
          });
          if (extras.length >= TOTAL_SLIDES - PHOTOREALISTIC_MONUMENTS.length) break;
        }
        const merged = [
          ...PHOTOREALISTIC_MONUMENTS.map((m) => ({
            id: m.id,
            slug: m.slug,
            name: isTr ? m.nameTr : m.name,
            city: m.city,
            country: m.country,
            year: m.year,
            era: m.era,
            headline: isTr ? m.headlineTr : m.headline,
            summary: isTr ? m.summaryTr : m.summary,
            photo: m.photo,
            surprisePrompt: isTr ? m.surprisePromptTr : m.surprisePrompt,
          })),
          ...extras,
        ];
        setSlides(merged.slice(0, TOTAL_SLIDES));
      })
      .catch(() => {
        // Keep base curated slides if offline
      });
    return () => {
      alive = false;
    };
  }, [lang, isTr]);

  useEffect(() => {
    if (!playing || slides.length <= 1) return;
    const id = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % slides.length);
    }, SLIDE_DURATION_MS);
    return () => window.clearInterval(id);
  }, [playing, slides.length]);

  const safeIndex = slides.length > 0 ? index % slides.length : 0;
  const active = slides[safeIndex];
  const goPrev = () => setIndex((prev) => (prev - 1 + slides.length) % slides.length);
  const goNext = () => setIndex((prev) => (prev + 1) % slides.length);

  if (!active) return null;

  return (
    <section
      aria-label="Featured monuments"
      className="relative w-full min-h-[490px] sm:min-h-[560px] lg:min-h-[650px] rounded-[28px] sm:rounded-[32px] overflow-hidden shadow-[0_26px_72px_rgba(15,17,22,0.18)] border border-stone-900/10 dark:border-white/12 bg-[#14161C]"
    >
      {/* Cross-fading Ken Burns photorealistic plates */}
      <AnimatePresence mode="sync">
        <motion.div
          key={active.id}
          initial={{ opacity: 0, scale: 1.06 }}
          animate={{ opacity: 1, scale: playing ? 1.0 : 1.03 }}
          exit={{ opacity: 0 }}
          transition={{
            opacity: { duration: 0.95, ease: [0.22, 1, 0.36, 1] },
            scale: { duration: 6.4, ease: 'easeOut' },
          }}
          className="absolute inset-0"
        >
          <img
            src={active.photo}
            alt={`${active.name} — ${active.city}, ${active.country}`}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </motion.div>
      </AnimatePresence>

      {/* Warm Obsidian editorial scrim harmonized with floating top bar */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-[#0D0E13]/88 via-[#0D0E13]/30 to-[#0D0E13]/18"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-[#0D0E13]/68 via-[#0D0E13]/16 to-transparent"
      />

      {/* Top right slide controls matching the floating bar */}
      <div className="absolute top-3.5 left-3.5 right-3.5 sm:left-auto sm:top-5 sm:right-5 z-20 flex items-center justify-between sm:justify-end gap-2">
        <span className="h-9 px-3 rounded-full bg-[#0E0F14]/55 backdrop-blur-xl border border-[#F5F3EF]/18 text-[#F5F3EF] text-xs font-mono tabular-nums inline-flex items-center">
          {String(safeIndex + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
        </span>
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous slide"
            className="w-10 h-10 sm:w-9 sm:h-9 rounded-full bg-[#0E0F14]/55 backdrop-blur-xl border border-[#F5F3EF]/18 text-[#F5F3EF] inline-flex items-center justify-center hover:bg-[#0E0F14]/80 transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label="Next slide"
            className="w-10 h-10 sm:w-9 sm:h-9 rounded-full bg-[#0E0F14]/55 backdrop-blur-xl border border-[#F5F3EF]/18 text-[#F5F3EF] inline-flex items-center justify-center hover:bg-[#0E0F14]/80 transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? 'Pause filmstrip' : 'Play filmstrip'}
            className="inline-flex items-center gap-1.5 h-10 sm:h-9 px-3.5 rounded-full bg-[#FAF8F4]/90 backdrop-blur-xl text-[#111318] text-xs font-semibold shadow-lg hover:bg-white transition-colors cursor-pointer"
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{playing ? (isTr ? 'Duraklat' : 'Pause') : (isTr ? 'Oynat' : 'Play')}</span>
          </button>
        </div>
      </div>

      {/* Foreground narrative content */}
      <div className="relative z-10 flex flex-col justify-end h-full min-h-[490px] sm:min-h-[560px] lg:min-h-[650px] pt-16 p-4 sm:p-10 lg:p-12">
        <AnimatePresence mode="wait">
          <motion.div
            key={active.id}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-2xl"
          >
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-[#E2B46A] mb-2.5">
              <span>{active.era}</span>
              <span aria-hidden="true" className="text-[#F5F3EF]/35">·</span>
              <span className="text-[#F5F3EF]/85">{active.city}, {active.country}</span>
              <span aria-hidden="true" className="text-[#F5F3EF]/35">·</span>
              <span className="font-mono tabular-nums text-[#F5F3EF]/85">{active.year}</span>
            </div>

            <h1 className="font-display text-[clamp(2.25rem,5vw,4.35rem)] font-extrabold leading-[0.98] tracking-[-0.032em] text-[#FBF9F5]">
              {active.name}
            </h1>
            <p className="font-display text-lg sm:text-xl font-semibold text-[#F5F3EF]/88 mt-2">
              {active.headline}
            </p>
            <p className="text-sm sm:text-base text-[#F5F3EF]/78 leading-relaxed mt-2.5 max-w-xl line-clamp-2">
              {active.summary}
            </p>

            <div className="flex flex-wrap items-center gap-3 mt-6">
              <Link
                to={`/locations/${active.slug}`}
                className="inline-flex items-center gap-2 h-11 px-6 rounded-full bg-[#FAF8F4] text-[#111318] font-semibold text-sm shadow-xl hover:bg-white transition-colors"
              >
                <span>{isTr ? 'İçini İncele' : 'Inspect Structure'}</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <button
                type="button"
                onClick={() => onSurprise?.(active.surprisePrompt)}
                className="inline-flex items-center gap-2 h-11 px-5 rounded-full bg-[#0E0F14]/50 backdrop-blur-xl border border-[#F5F3EF]/26 text-[#F5F3EF] font-semibold text-sm hover:bg-[#0E0F14]/75 transition-colors cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-[#E2B46A]" />
                <span>{isTr ? 'Beni Şaşırt' : 'Surprise Me'}</span>
              </button>
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Scrollable 20-slide warm obsidian thumbnail strip */}
        <div className="mt-6 sm:mt-8 flex items-center gap-2 sm:gap-2.5 overflow-x-auto no-scrollbar pb-1.5 snap-x">
          {slides.map((m, i) => {
            const isCurrent = i === safeIndex;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setIndex(i)}
                className={`group relative shrink-0 w-[146px] sm:w-[168px] text-left rounded-2xl p-2 transition-all cursor-pointer backdrop-blur-xl border snap-start ${
                  isCurrent
                    ? 'bg-[#FAF8F4]/18 border-[#E2B46A]/85 shadow-lg'
                    : 'bg-[#0E0F14]/45 border-[#F5F3EF]/14 hover:bg-[#0E0F14]/70'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <img
                    src={m.photo}
                    alt={m.name}
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-xl object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-[11px] font-mono tabular-nums text-[#E2B46A]">
                      {String(i + 1).padStart(2, '0')}
                    </div>
                    <div className="text-xs font-semibold text-[#F5F3EF] truncate">
                      {m.name}
                    </div>
                  </div>
                </div>
                {isCurrent && playing && (
                  <motion.div
                    key={`${m.id}-bar`}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: SLIDE_DURATION_MS / 1000, ease: 'linear' }}
                    className="absolute bottom-0 left-2 right-2 h-[2px] origin-left rounded-full bg-[#E2B46A]"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
