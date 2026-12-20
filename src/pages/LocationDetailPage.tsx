import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Bookmark, ExternalLink, Layers, Send } from 'lucide-react';
import type { AssistantAnswerDTO, LocationDetailDTO } from '../../shared/contracts.ts';
import { api, type LiveWeatherDTO } from '../lib/api.ts';
import { useApp } from '../context/AuthContext.tsx';
import { UI_COPY, formatCategoryLabel, formatStatusLabel, formatYear } from '../lib/i18n.ts';
import { ArchivalPlate } from '../components/ArchivalPlate.tsx';
import { recordAiChatTurn, recordDossierRead } from '../lib/learningProgress.ts';
import { ArViewer } from '../components/ArViewer.tsx';
import { ComparisonSlider } from '../components/ComparisonSlider.tsx';
import { BuiltInCameraViewer } from '../components/BuiltInCameraViewer.tsx';
import { ExplodedViewModal } from '../components/ExplodedViewModal.tsx';

type TabKey = 'overview' | 'mythology' | 'timeline' | 'compare' | 'cameras' | 'ar' | 'assistant';

export function LocationDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { lang, user, bookmarkedIds, toggleBookmark } = useApp();
  const isTr = lang === 'tr';
  const t = UI_COPY[lang];

  const [detail, setDetail] = useState<LocationDetailDTO | null>(null);
  const [tab, setTab] = useState<TabKey>('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [bookmarkMsg, setBookmarkMsg] = useState<string | null>(null);
  const [explodedOpen, setExplodedOpen] = useState(false);
  const lastAutoOpenedSlugRef = useRef<string | null>(null);

  const [enrichment, setEnrichment] = useState<{
    weather: LiveWeatherDTO | null;
    extendedHistory: string | null;
    thumbnailUrl: string | null;
    mythology: { title: string; excerpt: string; sourceUrl: string }[];
    nearbySites: { pageId: number; title: string; distanceM: number; lat: number; lng: number; url: string; summary: string | null; thumbnailUrl: string | null }[];
  } | null>(null);

  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState<AssistantAnswerDTO | null>(null);
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    setLoading(true);
    setAnswer(null);
    setEnrichment(null);
    api
      .getLocation(slug, lang)
      .then((res) => {
        if (!active) return;
        setDetail(res);
        setError(null);
        if (lastAutoOpenedSlugRef.current !== res.slug) {
          lastAutoOpenedSlugRef.current = res.slug;
          setExplodedOpen(true);
        }
        recordDossierRead(res.slug);
        api
          .worldEnrich(res.officialName, res.latitude, res.longitude, lang)
          .then((data) => {
            if (active) setEnrichment(data);
          })
          .catch(() => undefined);
      })
      .catch(async (err) => {
        if (!active) return;
        // Gracefully resolve alias or close-matching monument before ever showing an error
        const guess = slug.replace(/-/g, ' ');
        try {
          const found = await api.listLocations({ lang });
          const lower = guess.toLowerCase();
          const first = (found.items ?? []).find(
            (loc) =>
              loc.slug.includes(lower.replace(/\s+/g, '-')) ||
              `${loc.officialName} ${loc.localizedName} ${loc.city}`.toLowerCase().includes(lower),
          );
          if (first && active && first.slug !== slug) {
            navigate(`/locations/${first.slug}`, { replace: true });
            return;
          }
        } catch {
          // ignore
        }
        if (active) setError(err instanceof Error ? err.message : 'Monument not found.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug, lang]);

  const handleBookmark = async () => {
    if (!detail) return;
    if (!user) {
      navigate('/auth');
      return;
    }
    try {
      await toggleBookmark(detail.id);
      setBookmarkMsg(bookmarkedIds.has(detail.id) ? 'Removed from saved list.' : 'Saved to reading list.');
      window.setTimeout(() => setBookmarkMsg(null), 2500);
    } catch (err) {
      setBookmarkMsg(err instanceof Error ? err.message : 'Could not update bookmark.');
    }
  };

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail || question.trim().length < 2) return;
    setAsking(true);
    try {
      const res = await api.askAssistant({
        locationId: detail.id,
        question: question.trim(),
        language: lang,
      });
      setAnswer(res);
      recordAiChatTurn();
    } catch (err) {
      setBookmarkMsg(err instanceof Error ? err.message : t.searchFailed);
    } finally {
      setAsking(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-24 text-center text-sm text-slate-500">
        {t.loadingDossier}
      </div>
    );
  }
  if (error || !detail) {
    return (
      <div className="max-w-4xl mx-auto px-5 sm:px-8 py-24 space-y-4">
        <p className="font-display text-4xl text-[#0B1020]">{error ?? t.noResults}</p>
        <Link to="/" className="text-sm font-medium text-[#1D4ED8] hover:underline">
          ← {t.backToAtlas}
        </Link>
      </div>
    );
  }

  const isSaved = bookmarkedIds.has(detail.id);
  const heroPhoto = detail.thumbnailUrl ?? enrichment?.thumbnailUrl ?? null;

  const tabs: { key: TabKey; label: string }[] = [
    { key: 'overview', label: t.tabOverview },
    { key: 'mythology', label: `${t.tabMythology} (${enrichment?.mythology.length ?? '…'})` },
    { key: 'timeline', label: `${t.tabTimeline} (${detail.timeline.length})` },
    { key: 'ar', label: t.tab3D },
    { key: 'cameras', label: `${t.tabCameras} (${detail.cameras.cameras.length})` },
    { key: 'compare', label: `${t.tabCompare} (${detail.comparisons.length})` },
    { key: 'assistant', label: t.tabResearch },
  ];

  const primaryWikiUrl = detail.localizedArticle?.url ?? detail.wikipediaUrl;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-5 sm:py-8">
      <ExplodedViewModal
        open={explodedOpen}
        onOpenChange={setExplodedOpen}
        detail={detail}
        photoUrl={heroPhoto}
      />
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 min-h-[40px] text-xs text-slate-500 hover:text-[#0B1020] mb-5 sm:mb-8"
      >
        <ArrowLeft className="w-3.5 h-3.5 rtl:rotate-180" /> {t.backToAtlas}
      </Link>

      {/* Museum Accession Detail Header */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 pb-8 sm:pb-12 border-b border-slate-200/85 items-start">
        <figure className="lg:col-span-7">
          <ArchivalPlate
            title={detail.localizedName}
            accessionCode={detail.accessionCode}
            category={detail.category}
            thumbnailUrl={heroPhoto}
            city={detail.city}
            dateText={detail.constructionDateText}
            className="aspect-[16/10]"
            priority
          />
          <figcaption className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span className="font-display italic">
              {detail.accessionCode} — {detail.localizedName}, {detail.city}
            </span>
            {enrichment?.weather && (
              <span className="font-mono tabular-nums">
                {enrichment.weather.temperatureC}°C · {enrichment.weather.windKmh} km/h · {enrichment.weather.conditionLabel}
              </span>
            )}
          </figcaption>
        </figure>

        <div className="lg:col-span-5 space-y-6">
          <div className="space-y-3">
            <p className="text-xs text-slate-500 tabular-nums">
              {detail.city}, {detail.country} · {detail.constructionDateText}
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-medium text-[#0B1020] leading-[1.08]">
              {detail.localizedName}
            </h1>
            {detail.altNames.length > 0 && (
              <p className="text-xs text-slate-500">
                {detail.altNames.join(' · ')}
              </p>
            )}
            <p className="text-[15px] text-slate-800 leading-relaxed pt-1">{detail.description}</p>
          </div>

          <dl className="divide-y divide-slate-200/80 border-y border-slate-200/85 text-xs">
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-slate-500">{isTr ? 'Dönem' : 'Era'}</dt>
              <dd className="text-[#0B1020] font-medium text-right">{detail.periodLabel}</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-slate-500">{isTr ? 'Yapım' : 'Built'}</dt>
              <dd className="font-mono text-[#0B1020] tabular-nums text-right">{detail.constructionDateText}</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-slate-500">{isTr ? 'Tür' : 'Type'}</dt>
              <dd className="text-[#0B1020] font-medium text-end">{formatCategoryLabel(detail.category, lang)}</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-4">
              <dt className="text-slate-500">{isTr ? 'Koordinat' : 'Coordinates'}</dt>
              <dd className="font-mono text-[#0B1020] tabular-nums text-right">
                {detail.latitude.toFixed(4)}°, {detail.longitude.toFixed(4)}°
              </dd>
            </div>
          </dl>

          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setExplodedOpen(true)}
              className="glass-button-primary inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 text-xs font-semibold rounded-full cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5" />
              {isTr ? 'İç Yapıyı Gör' : 'Inspect Inside'}
            </button>
            <button
              type="button"
              onClick={handleBookmark}
              className={`inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 text-xs font-medium rounded-full cursor-pointer transition-colors ${
                isSaved
                  ? 'bg-[#1E40AF] text-white'
                  : 'bg-slate-900/[0.06] text-[#0B1020] dark:bg-white/10 dark:text-white hover:bg-[#1E40AF] hover:text-white'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" fill={isSaved ? 'currentColor' : 'none'} />
              {isSaved ? t.savedLabel : t.save}
            </button>
            <Link
              to={`/scan?lat=${detail.latitude.toFixed(4)}&lng=${detail.longitude.toFixed(4)}`}
              className="text-xs font-medium text-[#1D4ED8] underline underline-offset-4 hover:text-[#0B1020]"
            >
              {t.navDistricts}
            </Link>
            <Link
              to={`/assistant?q=${encodeURIComponent(`Tell me the story and latest updates about ${detail.officialName}`)}`}
              className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 hover:underline"
            >
              {isTr ? 'AI ile Keşfet' : 'Ask AI'}
            </Link>
            {primaryWikiUrl && (
              <a
                href={primaryWikiUrl}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex items-center gap-1 text-xs text-slate-600 hover:text-[#0B1020]"
              >
                {t.sourceArticle} <ExternalLink className="w-3 h-3" />
              </a>
            )}
            {bookmarkMsg && <span className="text-xs text-[#1D4ED8]">{bookmarkMsg}</span>}
          </div>
        </div>
      </div>

      {/* Underline Chapter Tabs */}
      <div className="flex items-center gap-6 overflow-x-auto border-b border-slate-200/85" role="tablist">
        {tabs.map((item) => (
          <button
            key={item.key}
            role="tab"
            type="button"
            aria-selected={tab === item.key}
            onClick={() => setTab(item.key)}
            className={`py-4 text-xs whitespace-nowrap shrink-0 cursor-pointer border-b-2 transition-colors ${
              tab === item.key
                ? 'border-sky-400/60 text-[#0B1020] font-semibold'
                : 'border-transparent text-slate-500 hover:text-[#0B1020]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Asymmetric Reading Canvas (70% prose / 30% margin rail) */}
      <div className="py-10 grid grid-cols-1 lg:grid-cols-12 gap-12">
        <div className="lg:col-span-8 space-y-10">
          {tab === 'overview' && (
            <>
              {detail.localizedArticle?.extract && (
                <section className="max-w-2xl space-y-3 pb-6 border-b border-slate-200/85">
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="font-display text-2xl font-medium text-[#0B1020]">
                      {detail.localizedArticle.title}
                    </h2>
                    {detail.localizedArticle.url && (
                      <a
                        href={detail.localizedArticle.url}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="inline-flex items-center gap-1 text-xs text-[#1D4ED8] hover:underline shrink-0"
                      >
                        Wikipedia ({detail.localizedArticle.lang.toUpperCase()}) <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                  <p className="text-[15px] text-slate-800 leading-[1.8]">
                    {detail.localizedArticle.extract}
                  </p>
                </section>
              )}

              <section className="max-w-2xl space-y-4">
                <h2 className="font-display text-3xl font-medium text-[#0B1020]">
                  {isTr ? 'Tarihsel Önemi' : t.tabOverview}
                </h2>
                <p className="text-[15px] text-slate-800 leading-[1.8] first-letter:text-5xl first-letter:font-display first-letter:font-medium first-letter:text-[#0B1020] first-letter:float-start first-letter:me-3 first-letter:mt-1 first-letter:leading-none">
                  {detail.historicalSignificance}
                </p>
              </section>

              {enrichment?.extendedHistory && (
                <section className="max-w-2xl space-y-4 pt-8 border-t border-slate-200/85">
                  <h3 className="font-display text-2xl font-medium text-[#0B1020]">
                    {isTr ? 'Genişletilmiş Monografi' : 'Extended Monograph'}
                  </h3>
                  <p className="text-[15px] text-slate-800 whitespace-pre-line leading-[1.8]">
                    {enrichment.extendedHistory}
                  </p>
                </section>
              )}

              <section className="max-w-2xl space-y-4 pt-8 border-t border-slate-200/85">
                <h3 className="font-display text-2xl font-medium text-[#0B1020]">
                  {isTr ? 'Günümüz ve Ziyaret Bilgileri' : 'Present-Day & Visiting'}
                </h3>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
                  <div>
                    <dt className="text-xs text-slate-500">{isTr ? 'Durum' : 'Condition'}</dt>
                    <dd className="text-[#0B1020] mt-1">{detail.currentCondition}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">{isTr ? 'Restorasyon' : 'Restoration'}</dt>
                    <dd className="text-[#0B1020] mt-1">{detail.presentInfo.restorationStatus}</dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-slate-500">{isTr ? 'Ziyaretçi rehberi' : 'Visitor guidance'}</dt>
                    <dd className="text-slate-800 mt-1 leading-relaxed">
                      {detail.presentInfo.visitorInfo} {detail.presentInfo.openingHours}
                    </dd>
                  </div>
                </dl>
              </section>

              {detail.claims.length > 0 && (
                <section className="max-w-2xl space-y-4 pt-8 border-t border-slate-200/85">
                  <h3 className="font-display text-2xl font-medium text-[#0B1020]">
                    {isTr ? 'Kaynaklı Notlar' : 'Cited Claims'}
                  </h3>
                  <div className="divide-y divide-slate-200/80">
                    {detail.claims.map((cl) => (
                      <div key={cl.id} className="py-4 space-y-1.5">
                        <p className="text-sm text-[#0B1020] leading-relaxed">{cl.text}</p>
                        <p className="text-xs text-slate-500">
                          {formatStatusLabel(cl.verificationStatus)} · {cl.confidence}
                          {cl.source?.url && (
                            <>
                              {' · '}
                              <a href={cl.source.url} target="_blank" rel="noreferrer noopener" className="text-[#1D4ED8] hover:underline">
                                {cl.source.title}
                              </a>
                            </>
                          )}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}

          {tab === 'mythology' && (
            <section className="max-w-2xl space-y-6">
              <h2 className="font-display text-3xl font-medium text-[#0B1020]">
                {isTr ? `${detail.localizedName} Mitolojisi ve Efsaneleri` : `Mythology & Folklore of ${detail.localizedName}`}
              </h2>
              {!enrichment ? (
                <p className="text-sm text-slate-500">{isTr ? 'Efsane ve mitoloji kayıtları taranıyor…' : 'Searching folklore archives…'}</p>
              ) : enrichment.mythology.length === 0 ? (
                <p className="text-sm text-slate-600">{isTr ? 'Bu yapı için doğrudan eşleşen ayrı bir efsane kaydı bulunamadı.' : 'No dedicated folklore articles matched this landmark directly.'}</p>
              ) : (
                <div className="divide-y divide-slate-200/80">
                  {enrichment.mythology.map((m, idx) => (
                    <article key={idx} className="py-6 space-y-2 first:pt-0">
                      <a href={m.sourceUrl} target="_blank" rel="noreferrer noopener" className="font-display text-2xl font-medium text-[#1D4ED8] hover:underline">
                        {m.title}
                      </a>
                      <p className="text-[15px] text-slate-800 leading-[1.75]">{m.excerpt}</p>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

          {tab === 'timeline' && (
            <div className="max-w-2xl divide-y divide-slate-200/80">
              {detail.timeline.map((ev) => (
                <div key={ev.id} className="py-5 grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-3 font-mono text-xs text-[#1D4ED8] tabular-nums pt-1">
                    {formatYear(ev.startYear, lang)}
                    {ev.endYear && ev.endYear !== ev.startYear ? ` – ${formatYear(ev.endYear, lang)}` : ''}
                  </div>
                  <div className="sm:col-span-9 space-y-1">
                    <h3 className="font-display text-xl font-medium text-[#0B1020]">{ev.title}</h3>
                    <p className="text-sm text-slate-800 leading-relaxed">{ev.description}</p>
                    <p className="text-xs text-slate-500">{ev.periodLabel} · {formatStatusLabel(ev.verificationStatus, lang)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'ar' && (
            <div className="space-y-6">
              {detail.arExperiences.length === 0 ? (
                <ArViewer
                  experience={{
                    id: `auto-${detail.id}`,
                    locationId: detail.id,
                    title: `${detail.localizedName} — Architectural Study`,
                    periodLabel: detail.periodLabel,
                    anchorType: 'SURFACE',
                    supportedDevices: ['WebGL Browser'],
                    verificationStatus: 'PARTIALLY_VERIFIED',
                    version: '1.0',
                    preset:
                      detail.category === 'mosque'
                        ? 'imperial-mosque'
                        : detail.category === 'church'
                          ? 'domed-basilica'
                          : detail.category === 'fortress' || detail.category === 'city-wall'
                            ? 'fortress-keep'
                            : detail.category === 'cistern'
                              ? 'colonnade-cistern'
                              : detail.category === 'palace'
                                ? 'palace-pavilion'
                                : detail.category === 'aqueduct'
                                  ? 'aqueduct-arcade'
                                  : detail.category === 'monument'
                                    ? 'cylindrical-tower'
                                    : 'classical-facade',
                    model: {
                      id: `auto-model-${detail.id}`,
                      title: `${detail.localizedName} Procedural PBR`,
                      format: 'PROCEDURAL',
                      url: null,
                      creator: 'HeritageAR 3D Studio',
                      sourceMaterial: 'Architectural typology massing reference',
                      reconstructionMethod: 'Multi-part procedural Three.js PBR reconstruction generated from monument typology.',
                      periodLabel: detail.periodLabel,
                      architecturalReferences: detail.officialName,
                      estimatedAccuracy: 'Typological architectural study',
                      knownUncertainties: 'Illustrative proportions; not a laser photogrammetry scan.',
                      license: 'CC BY 4.0',
                      licenseUrl: null,
                      version: '2.0',
                      verificationStatus: 'PARTIALLY_VERIFIED',
                    },
                  }}
                />
              ) : (
                detail.arExperiences.map((exp) => <ArViewer key={exp.id} experience={exp} />)
              )}
            </div>
          )}

          {tab === 'cameras' && (
            <BuiltInCameraViewer
              cameras={detail.cameras.cameras}
              contextTitle={detail.localizedName}
              contextSubtitle={`${detail.city}, ${detail.country} · ${detail.constructionDateText}`}
              contextCoords={{ lat: detail.latitude, lng: detail.longitude }}
              fallbackImageUrl={heroPhoto}
              compact
            />
          )}

          {tab === 'compare' && (
            <div className="space-y-6">
              {detail.comparisons.length === 0 ? (
                <p className="text-sm text-slate-600">
                  {isTr ? 'Bu yapı için henüz hizalanmış karşılaştırma görseli eklenmedi.' : 'No aligned historical vs. present photograph pair is attached yet.'}
                </p>
              ) : (
                detail.comparisons.map((cmp) => <ComparisonSlider key={cmp.id} comparison={cmp} />)
              )}
            </div>
          )}

          {tab === 'assistant' && (
            <div className="max-w-2xl space-y-6">
              <form onSubmit={handleAsk} className="flex items-stretch border-b border-[#0F172A] focus-within:border-sky-400/60">
                <input
                  type="text"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder={isTr ? `${detail.localizedName} hakkında soru sor…` : `Ask about ${detail.localizedName}…`}
                  className="flex-1 h-11 bg-transparent text-sm text-[#0B1020] placeholder:text-slate-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={asking || question.trim().length < 2}
                  className="inline-flex items-center gap-1.5 px-4 text-xs font-semibold text-[#1D4ED8] disabled:opacity-40 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  {asking ? '…' : t.askButton}
                </button>
              </form>
              {answer && (
                <div className="space-y-3 pt-2">
                  <p className="text-xs text-slate-500">{formatStatusLabel(answer.mode)}</p>
                  <p className="text-[15px] text-slate-800 whitespace-pre-line leading-[1.8]">{answer.answer}</p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Margin Rail */}
        <aside className="lg:col-span-4 space-y-4 lg:pl-8 lg:border-l lg:border-slate-200/85">
          <h3 className="font-display text-2xl font-medium text-[#0B1020]">
            {isTr ? 'Yakındaki Eserler' : 'Nearby Landmarks'}
          </h3>
          <div className="divide-y divide-slate-200/80">
            {detail.relatedLocations.map((rel) => (
              <Link
                key={rel.id}
                to={`/locations/${rel.slug}`}
                className="py-3.5 flex items-baseline justify-between gap-3 group"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#0B1020] group-hover:text-[#1D4ED8] truncate">
                    {rel.localizedName}
                  </p>
                  <p className="text-xs text-slate-500">{rel.city}, {rel.country}</p>
                </div>
                <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
                  {rel.distanceKm?.toFixed(0)} km
                </span>
              </Link>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
