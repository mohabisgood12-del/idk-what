import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Compass, ExternalLink, Sparkles } from 'lucide-react';
import { WEBSITE_CATEGORY_LABELS, WEBSITES_CATALOG } from '../data/websitesCatalog.ts';
import { WebsiteEngineWidget } from '../components/WebsiteEngines.tsx';
import { api } from '../lib/api.ts';
import { useApp } from '../context/AuthContext.tsx';
import { EntityImage, dedupeMediaUrls } from '../lib/domainArt.ts';
import { formatYear } from '../lib/i18n.ts';
import { recordWebsiteVisit } from '../lib/learningProgress.ts';
import { useTranslatedText } from '../lib/autoTranslate.ts';

type ResearchData = Awaited<ReturnType<typeof api.primeResearch>>;

export function TopicSubjectPage() {
  const { slug } = useParams<{ slug: string }>();
  const { lang } = useApp();
  const isTr = lang === 'tr';

  const index = WEBSITES_CATALOG.findIndex((w) => w.slug === slug);
  const item = index >= 0 ? WEBSITES_CATALOG[index] : WEBSITES_CATALOG[0];
  const prevItem = WEBSITES_CATALOG[(index - 1 + WEBSITES_CATALOG.length) % WEBSITES_CATALOG.length];
  const nextItem = WEBSITES_CATALOG[(index + 1) % WEBSITES_CATALOG.length];

  const [research, setResearch] = useState<ResearchData | null>(null);
  const [nativeEssay, setNativeEssay] = useState<{ title: string; extract: string; url: string | null } | null>(null);

  useEffect(() => {
    recordWebsiteVisit(item.slug);
    let alive = true;
    setNativeEssay(null);
    api
      .primeResearch(item.atlasQuery, lang)
      .then((res) => {
        if (!alive) return;
        setResearch({
          ...res,
          monuments: dedupeMediaUrls(res.monuments),
          figures: dedupeMediaUrls(res.figures),
          civilizations: dedupeMediaUrls(res.civilizations),
        });
      })
      .catch(() => {
        if (alive) setResearch(null);
      });

    if (lang !== 'en') {
      api
        .getSubjectEssay(item.atlasQuery, lang)
        .then((res) => {
          if (alive && res.article?.extract) {
            setNativeEssay({
              title: res.article.title,
              extract: res.article.extract,
              url: res.article.url,
            });
          }
        })
        .catch(() => {
          // graceful fallback to auto-translated static essay
        });
    }
    return () => {
      alive = false;
    };
  }, [item.slug, item.atlasQuery, lang]);

  const catMeta = WEBSITE_CATEGORY_LABELS[item.category];
  const rawCatLabel = isTr ? catMeta.tr : catMeta.en;
  const catLabel = useTranslatedText(rawCatLabel, lang);
  const displayTitle = useTranslatedText(item.title, lang);
  const displayTagline = useTranslatedText(item.tagline, lang);
  const displayEssay = useTranslatedText(item.essay, lang);
  const displayYearRange = useTranslatedText(item.yearRange, lang);
  const translatedFallbackExtract = useTranslatedText(
    nativeEssay?.extract ? '' : (research?.wikiPrimary?.extract ?? ''),
    lang,
  );
  const displayExtract = nativeEssay?.extract || translatedFallbackExtract;
  const translatedFallbackHeading = useTranslatedText(
    nativeEssay?.title ? '' : (research?.wikiPrimary?.title ?? item.atlasQuery),
    lang,
  );
  const displayRecordHeading = nativeEssay?.title || translatedFallbackHeading;

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
      {/* Normal atlas breadcrumb & sibling nav */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={`/topics/${item.category}`}
          className="glass-button h-9 px-4 rounded-full text-xs font-semibold inline-flex items-center gap-1.5"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{catLabel}</span>
        </Link>

        <div className="flex items-center gap-2">
          <Link
            to={`/assistant?q=${encodeURIComponent(`Tell me deeply about ${item.title} (${item.atlasQuery})`)}`}
            className="glass-button-primary h-9 px-4 rounded-full text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isTr ? 'AI’a Sor' : 'Ask Guide'}</span>
          </Link>
          <Link
            to={`/subject/${prevItem.slug}`}
            className="glass-button h-9 px-3.5 rounded-full text-xs font-semibold inline-flex items-center gap-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{isTr ? 'Önceki' : 'Prev'}</span>
          </Link>
          <Link
            to={`/subject/${nextItem.slug}`}
            className="glass-button h-9 px-3.5 rounded-full text-xs font-semibold inline-flex items-center gap-1"
          >
            <span>{isTr ? 'Sonraki' : 'Next'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Luminous Frosted Subject Masthead */}
      <header className="glass-panel rounded-[32px] p-6 sm:p-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-3">
            <div className="flex flex-wrap items-center gap-x-2 text-xs font-semibold text-[#1E40AF] dark:text-[#60A5FA]">
              <span>{catLabel}</span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
              <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">{displayYearRange}</span>
            </div>
            <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-[#0B1020] leading-[1.03]">
              {displayTitle}
            </h1>
            <p className="text-base sm:text-lg font-medium text-slate-700 dark:text-slate-200 leading-relaxed">
              {displayTagline}
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
              {displayEssay}
            </p>
          </div>

          <div className="lg:col-span-5 aspect-[16/10] rounded-[24px] overflow-hidden border border-slate-200/80 shadow-lg bg-slate-200">
            <EntityImage
              src={research?.wikiPrimary?.thumbnailUrl ?? null}
              kind={item.artKind}
              alt={item.title}
              seed={`subject-${item.slug}`}
              className="w-full h-full object-cover animate-ken-burns"
            />
          </div>
        </div>
      </header>

      {/* Interactive Study Widget (wrapped smoothly in light glass container) */}
      <div className="subject-lab-light">
        <WebsiteEngineWidget key={item.slug} site={item} isTr={isTr} />
      </div>

      {/* Connected Atlas Records */}
      <section className="glass-panel rounded-[28px] p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#1D4ED8] mb-1">
              {isTr ? 'Bağlantılı Atlas Kayıtları' : 'Related Atlas Records'}
            </p>
            <h2 className="font-display text-2xl font-bold text-[#0B1020]">
              {displayRecordHeading}
            </h2>
          </div>
          <Link
            to={`/research?q=${encodeURIComponent(item.atlasQuery)}`}
            className="glass-button h-9 px-4 rounded-full text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <span>{isTr ? 'Araştırmada Aç' : 'Full Research'}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </div>

        {(displayExtract || research?.wikiPrimary?.extract) && (
          <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed max-w-4xl">
            {displayExtract || research?.wikiPrimary?.extract}
          </p>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(research?.monuments ?? []).slice(0, 3).map((m) => (
            <Link
              key={m.id}
              to={`/locations/${m.slug}`}
              className="glass-card rounded-2xl p-3.5 flex items-center gap-3.5"
            >
              <EntityImage
                src={m.thumbnailUrl}
                kind="monument"
                alt={m.localizedName}
                seed={`slink-m-${item.slug}-${m.id}`}
                className="w-16 h-12 rounded-xl object-cover shrink-0"
              />
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-[#0B1020] truncate">{m.localizedName}</p>
                <p className="text-xs text-slate-500 truncate">{m.city}, {m.country}</p>
              </div>
            </Link>
          ))}

          {(research?.figures ?? []).slice(0, 3).map((f) => (
            <Link
              key={f.id}
              to={`/research?q=${encodeURIComponent(f.name)}`}
              className="glass-card rounded-2xl p-3.5 flex items-center gap-3.5"
            >
              <EntityImage
                src={f.thumbnailUrl}
                kind="figure"
                alt={f.name}
                seed={`slink-f-${item.slug}-${f.id}`}
                className="w-16 h-12 rounded-xl object-cover shrink-0"
              />
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-[#0B1020] truncate">{f.name}</p>
                <p className="text-xs text-slate-500 truncate">
                  {f.role} · {formatYear(f.birthYear, lang)}
                </p>
              </div>
            </Link>
          ))}

          {(research?.civilizations ?? []).slice(0, 3).map((c) => (
            <Link
              key={c.id}
              to={`/research?q=${encodeURIComponent(c.name)}`}
              className="glass-card rounded-2xl p-3.5 flex items-center gap-3.5"
            >
              <EntityImage
                src={c.thumbnailUrl}
                kind="civilization"
                alt={c.name}
                seed={`slink-c-${item.slug}-${c.id}`}
                className="w-16 h-12 rounded-xl object-cover shrink-0"
              />
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-[#0B1020] truncate">{c.name}</p>
                <p className="text-xs text-slate-500 truncate">{c.capital} · {c.region}</p>
              </div>
            </Link>
          ))}
        </div>

        {!research && (
          <p className="text-xs text-slate-500 inline-flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5 animate-spin text-[#1D4ED8]" />
            <span>{isTr ? 'Kaynaklar yükleniyor...' : `Loading references for ${item.atlasQuery}...`}</span>
          </p>
        )}
      </section>
    </div>
  );
}
