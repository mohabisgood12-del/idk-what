import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  BookOpen,
  Camera,
  Compass,
  ExternalLink,
  Landmark,
  Loader2,
  MapPin,
  Search,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  api,
  type ChronosCivilizationDTO,
  type ChronosFigureDTO,
  type ChronosWikiDTO,
  type GlobalCityDTO,
} from '../lib/api.ts';
import type { CameraDTO, LocationSummaryDTO } from '../../shared/contracts.ts';
import { useApp } from '../context/AuthContext.tsx';
import { UI_COPY, formatNumber, formatYear, isSupportedLanguage } from '../lib/i18n.ts';
import { SearchLoadingScreen } from '../components/SearchLoadingScreen.tsx';
import { EntityImage, type DomainArtKind } from '../lib/domainArt.ts';
import { recordResearchSearch } from '../lib/learningProgress.ts';

interface ResearchData {
  query: string;
  lang: string;
  tookMs: number;
  wikiPrimary: (ChronosWikiDTO & { lang?: string }) | null;
  wikiRelated: { title: string; snippet: string; url: string; lang: string; thumbnailUrl?: string | null }[];
  figures: ChronosFigureDTO[];
  figuresTotal: number;
  civilizations: ChronosCivilizationDTO[];
  civilizationsTotal: number;
  monuments: LocationSummaryDTO[];
  districts: GlobalCityDTO[];
  districtsTotal: number;
  cameras: CameraDTO[];
}

const SUGGESTIONS = [
  'Mustafa Kemal Atatürk',
  'Mimar Sinan',
  'İstanbul',
  'Roma İmparatorluğu',
  'Nikola Tesla',
  'Leonardo da Vinci',
  'Göbeklitepe',
  'Osmanlı',
  'Cleopatra',
  'Kara Delik',
];

export function ResearchPage() {
  const { lang } = useApp();
  const isTr = lang === 'tr';
  const t = UI_COPY[lang];
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQ = searchParams.get('q') ?? '';

  const [input, setInput] = useState(initialQ);
  const [data, setData] = useState<ResearchData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'all' | 'wiki' | 'figures' | 'civs' | 'places' | 'monuments' | 'cameras'>('all');

  const [modalTitle, setModalTitle] = useState<string | null>(null);
  const [modalSub, setModalSub] = useState<string>('');
  const [modalSummary, setModalSummary] = useState<string>('');
  const [modalThumb, setModalThumb] = useState<string | null>(null);
  const [modalKind, setModalKind] = useState<DomainArtKind>('monument');
  const [modalWiki, setModalWiki] = useState<ChronosWikiDTO | null>(null);
  const [modalLoading, setModalLoading] = useState(false);

  const runSearch = async (term: string, updateUrl = true) => {
    const clean = term.trim();
    if (clean.length < 2) return;
    setLoading(true);
    setError(null);
    if (updateUrl) setSearchParams({ q: clean });
    try {
      const res = await api.primeResearch(clean, lang);
      setData(res as unknown as ResearchData);
      recordResearchSearch(clean);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.searchFailed);
    } finally {
      setLoading(false);
    }
  };

  const urlQ = searchParams.get('q') ?? '';
  useEffect(() => {
    if (urlQ.trim().length >= 2) {
      setInput(urlQ);
      void runSearch(urlQ, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlQ, lang]);

  const openWikiModal = (
    title: string,
    sub = '',
    summary = '',
    articleLang?: string,
    fallbackThumb?: string | null,
    kind: DomainArtKind = 'monument',
  ) => {
    setModalTitle(title);
    setModalSub(sub);
    setModalSummary(summary);
    setModalThumb(fallbackThumb ?? null);
    setModalKind(kind);
    setModalWiki(null);
    setModalLoading(true);
    api
      .chronosWiki(title, isSupportedLanguage(articleLang) ? articleLang : lang)
      .then((res) => setModalWiki(res.article))
      .catch(() => setModalWiki(null))
      .finally(() => setModalLoading(false));
  };

  const totalMatches = data
    ? data.figuresTotal +
      data.civilizationsTotal +
      data.monuments.length +
      data.districtsTotal +
      data.cameras.length +
      data.wikiRelated.length +
      (data.wikiPrimary ? 1 : 0)
    : 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 pb-16 space-y-6">
      {/* Prime Research Hero */}
      <section className="glass-panel rounded-[2.75rem] p-6 sm:p-10 space-y-5">
        <div className="space-y-2">
          <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#1D4ED8] flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5" />
            {t.researchKicker}
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-semibold text-[#0B1020] tracking-tight">
            {t.researchTitle}
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl leading-relaxed">
            {t.researchDeck}
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runSearch(input);
          }}
          className="flex items-center gap-2 glass-input rounded-full p-2 max-w-3xl"
        >
          <div className="relative flex-1 min-w-0">
            <Search className="w-5 h-5 text-slate-500 absolute start-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t.researchPlaceholder}
              className="w-full h-11 ps-12 pe-3 bg-transparent text-sm sm:text-base text-[#0B1020] placeholder:text-slate-500 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading || input.trim().length < 2}
            className="glass-button-primary h-11 px-6 rounded-full text-xs sm:text-sm font-semibold cursor-pointer disabled:opacity-45 shrink-0"
          >
            {loading ? t.searching : t.search}
          </button>
          {input.trim().length >= 2 && (
            <Link
              to={`/assistant?q=${encodeURIComponent(input.trim())}`}
              className="glass-button hidden sm:inline-flex items-center gap-1.5 h-11 px-4 rounded-full text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#1D4ED8]" />
              {isTr ? 'AI’ye Sor' : 'Ask AI'}
            </Link>
          )}
        </form>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-500">{t.tryLabel}</span>
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setInput(s);
                void runSearch(s);
              }}
              className="px-3.5 py-1.5 rounded-full bg-slate-900/[0.05] hover:bg-slate-900/[0.05] border border-slate-200/85 text-slate-800 transition-colors cursor-pointer"
            >
              {s}
            </button>
          ))}
        </div>
      </section>

      {error && (
        <div className="glass-panel rounded-[2.25rem] p-4 border-red-400/30 text-sm text-red-200">{error}</div>
      )}

      {loading && <SearchLoadingScreen query={input || urlQ} />}

      {!loading && data && (
        <div className="space-y-6">
          {/* Summary + Category Filter Tabs */}
          <div className="glass-panel rounded-full px-5 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto">
              {(
                [
                  ['all', `${t.all} (${formatNumber(totalMatches, lang)})`],
                  ['wiki', `Wikipedia (${data.wikiRelated.length + (data.wikiPrimary ? 1 : 0)})`],
                  ['figures', `${t.figures} (${formatNumber(data.figuresTotal, lang)})`],
                  ['civs', `${t.civilizations} (${formatNumber(data.civilizationsTotal, lang)})`],
                  ['places', `${t.districts} (${formatNumber(data.districtsTotal, lang)})`],
                  ['monuments', `${t.monuments} (${data.monuments.length})`],
                  ['cameras', `${t.cameras} (${data.cameras.length})`],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                    activeTab === id
                      ? 'bg-white text-[#0B1220] border-white'
                      : 'bg-slate-900/[0.05] text-slate-600 border-slate-200/85 hover:bg-slate-900/[0.05]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <span className="font-mono text-[11px] text-[#1D4ED8] tabular-nums">{data.tookMs} ms</span>
          </div>

          {/* Primary Live Wikipedia Feature Card */}
          {(activeTab === 'all' || activeTab === 'wiki') && data.wikiPrimary && (
            <article className="glass-panel rounded-[2.75rem] overflow-hidden grid grid-cols-1 lg:grid-cols-12">
              <div className="lg:col-span-4 bg-white/75 min-h-[220px]">
                <EntityImage
                  src={data.wikiPrimary.thumbnailUrl}
                  kind="monument"
                  alt={data.wikiPrimary.title}
                  seed={`res-primary-${data.wikiPrimary.title}`}
                  className="w-full h-full object-cover"
                  priority
                />
              </div>
              <div className="lg:col-span-8 p-6 sm:p-8 space-y-3">
                <p className="font-mono text-[11px] uppercase tracking-wider text-[#1D4ED8] flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5" />
                  Wikipedia ({(data.wikiPrimary.lang || lang).toUpperCase()})
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0B1020]">
                  {data.wikiPrimary.title}
                </h2>
                <p className="text-sm text-slate-800 leading-relaxed">{data.wikiPrimary.extract}</p>
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  {data.wikiPrimary.url && (
                    <a
                      href={data.wikiPrimary.url}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="glass-button-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl text-xs font-semibold"
                    >
                      {t.sourceArticle} <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  {data.monuments.length > 0 ? (
                    <Link
                      to={`/locations/${data.monuments[0].slug}`}
                      className="glass-button inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl text-xs font-medium"
                    >
                      <Compass className="w-3.5 h-3.5 text-[#1D4ED8]" />
                      {t.openDossier}
                    </Link>
                  ) : data.districts.length > 0 ? (
                    <Link
                      to={`/places/${encodeURIComponent(data.districts[0].id)}`}
                      className="glass-button inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl text-xs font-medium"
                    >
                      <MapPin className="w-3.5 h-3.5 text-[#1D4ED8]" />
                      {isTr ? '3B Görünümde Aç' : 'Open in 3D'}
                    </Link>
                  ) : null}
                  <Link
                    to={`/assistant?q=${encodeURIComponent(`Tell me more and share recent updates about ${data.wikiPrimary.title}`)}`}
                    className="glass-button inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl text-xs font-medium"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-700" />
                    {isTr ? 'AI ile Derinleş (+10 XP)' : 'Ask AI & Earn XP'}
                  </Link>
                </div>
              </div>
            </article>
          )}

          {/* Historical Figures */}
          {(activeTab === 'all' || activeTab === 'figures') && data.figures.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-semibold text-[#0B1020] flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#1D4ED8]" />
                  {isTr ? `Tarihi Figürler (${data.figuresTotal})` : `Historical Figures (${data.figuresTotal})`}
                </h2>
                <Link to="/figures" className="text-xs text-[#1D4ED8] hover:underline">
                  {isTr ? '15.000+ tüm figürler →' : 'Browse all 15,000+ →'}
                </Link>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {data.figures.map((fig) => (
                  <button
                    key={fig.id}
                    type="button"
                    onClick={() =>
                      openWikiModal(
                        fig.wikiTitle,
                        `${fig.role} · ${fig.civilization} · ${formatYear(fig.birthYear, lang)}–${formatYear(fig.deathYear, lang, fig.isLiving)}`,
                        fig.summary,
                        undefined,
                        fig.thumbnailUrl,
                        'figure',
                      )
                    }
                    className="group text-start glass-card rounded-3xl overflow-hidden flex flex-col hover:border-sky-400/50 transition-colors cursor-pointer"
                  >
                    <div className="aspect-[16/9] w-full overflow-hidden bg-white/75 border-b border-slate-200/85">
                      <EntityImage
                        src={fig.thumbnailUrl}
                        kind="figure"
                        alt={fig.name}
                        seed={`res-fig-${fig.id}`}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                      />
                    </div>
                    <div className="p-5 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-mono">
                        <span className="text-[#1D4ED8]">{fig.role}</span>
                        <span className="text-slate-500 tabular-nums">
                          {formatYear(fig.birthYear, lang)} – {formatYear(fig.deathYear, lang, fig.isLiving)}
                        </span>
                      </div>
                      <h3 className="font-display text-base font-semibold text-[#0B1020]">{fig.name}</h3>
                      <p className="text-[11px] text-slate-500">{fig.civilization} · {fig.region}</p>
                      <p className="text-xs text-slate-600 line-clamp-2">{fig.summary}</p>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Civilizations */}
          {(activeTab === 'all' || activeTab === 'civs') && data.civilizations.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-xl font-semibold text-[#0B1020] flex items-center gap-2">
                <Landmark className="w-4 h-4 text-amber-700" />
                {isTr ? `Medeniyetler (${data.civilizationsTotal})` : `Civilizations (${data.civilizationsTotal})`}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {data.civilizations.map((civ) => (
                  <div key={civ.id} className="group glass-card rounded-3xl overflow-hidden flex flex-col justify-between">
                    <div>
                      <div className="aspect-[16/9] w-full overflow-hidden bg-white/75 border-b border-slate-200/85">
                        <EntityImage
                          src={civ.thumbnailUrl}
                          kind="civilization"
                          alt={civ.name}
                          seed={`res-civ-${civ.id}`}
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                        />
                      </div>
                      <div className="p-5 pb-3 space-y-1">
                        <div className="flex items-center justify-between text-[11px] font-mono">
                          <span className="text-amber-700">{civ.region}</span>
                          <span className="text-slate-500 tabular-nums">
                            {formatYear(civ.startYear, lang)} – {formatYear(civ.endYear, lang)}
                          </span>
                        </div>
                        <h3 className="font-display text-base font-semibold text-[#0B1020]">{civ.name}</h3>
                        <p className="text-xs text-slate-600 line-clamp-2">{civ.summary}</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between mx-5 mb-5 pt-2.5 border-t border-slate-200/85 text-xs">
                      <button
                        type="button"
                        onClick={() => openWikiModal(civ.wikiTitle, `${civ.region} · ${civ.capital}`, civ.summary, undefined, civ.thumbnailUrl, 'civilization')}
                        className="text-[#1D4ED8] hover:underline cursor-pointer"
                      >
                        {isTr ? 'Wikipedia Özeti' : 'Wikipedia Summary'}
                      </button>
                      <Link to={`/places/explore?q=${encodeURIComponent(civ.capital)}`} className="text-slate-600 hover:text-[#0B1020]">
                        {civ.capital} 3B →
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Curated Monuments */}
          {(activeTab === 'all' || activeTab === 'monuments') && data.monuments.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-xl font-semibold text-[#0B1020] flex items-center gap-2">
                <Compass className="w-4 h-4 text-[#1D4ED8]" />
                {isTr ? `Kayıtlı Anıtlar (${data.monuments.length})` : `Curated Monuments (${data.monuments.length})`}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {data.monuments.map((m) => (
                  <Link key={m.id} to={`/locations/${m.slug}`} className="glass-card rounded-3xl p-4 flex items-center gap-3.5 group">
                    <EntityImage
                      src={m.thumbnailUrl}
                      kind="monument"
                      alt={m.localizedName}
                      seed={`res-mon-${m.id}`}
                      className="w-16 h-16 rounded-2xl object-cover shrink-0 border border-slate-200/85"
                    />
                    <div className="min-w-0">
                      <p className="font-display text-base font-semibold text-[#0B1020] truncate group-hover:text-blue-700">{m.localizedName}</p>
                      <p className="text-xs text-slate-500 truncate">{m.city}, {m.country}</p>
                      <p className="text-[11px] font-mono text-[#1D4ED8]">{m.constructionDateText}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Districts & Cities */}
          {(activeTab === 'all' || activeTab === 'places') && data.districts.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-xl font-semibold text-[#0B1020] flex items-center gap-2">
                <MapPin className="w-4 h-4 text-cyan-300" />
                {isTr ? `İlçeler ve Şehirler (${data.districtsTotal})` : `Districts & Cities (${data.districtsTotal})`}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {data.districts.map((c) => (
                  <Link
                    key={c.id}
                    to={`/places/${encodeURIComponent(c.id)}`}
                    className="glass-card rounded-2xl p-3 flex items-center gap-3 hover:border-sky-400/50 transition-colors"
                  >
                    <EntityImage
                      kind="district"
                      alt={c.name}
                      seed={`res-city-${c.id}`}
                      className="w-12 h-12 rounded-xl object-cover shrink-0 border border-slate-200/85"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#0B1020] truncate">
                        {c.countryFlag ? `${c.countryFlag} ` : ''}{c.name}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {[c.stateName, c.countryName].filter(Boolean).join(', ')}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Cameras */}
          {(activeTab === 'all' || activeTab === 'cameras') && data.cameras.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-xl font-semibold text-[#0B1020] flex items-center gap-2">
                <Camera className="w-4 h-4 text-emerald-700" />
                {isTr ? `Kamera İstasyonları (${data.cameras.length})` : `Camera Stations (${data.cameras.length})`}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {data.cameras.map((cam) => (
                  <Link
                    key={cam.id}
                    to={`/cameras?cam=${encodeURIComponent(cam.id)}`}
                    className="glass-card rounded-2xl p-3.5 flex items-center gap-3 hover:border-emerald-400/40 transition-colors"
                  >
                    <EntityImage
                      src={cam.thumbnailUrl}
                      kind="camera"
                      alt={cam.name}
                      seed={`res-cam-${cam.id}`}
                      className="w-14 h-14 rounded-xl object-cover shrink-0 border border-slate-200/85"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#0B1020] truncate">{cam.name}</p>
                      <p className="text-xs text-slate-500 truncate">{cam.publisher}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Related Live Wikipedia Articles */}
          {(activeTab === 'all' || activeTab === 'wiki') && data.wikiRelated.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-xl font-semibold text-[#0B1020] flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-violet-300" />
                {isTr ? `İlgili Wikipedia Makaleleri (${data.wikiRelated.length})` : `Related Wikipedia Articles (${data.wikiRelated.length})`}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {data.wikiRelated.map((hit) => (
                  <div
                    key={`${hit.lang}-${hit.title}`}
                    className="glass-card rounded-3xl p-4 flex items-center gap-3.5 justify-between"
                  >
                    <EntityImage
                      src={hit.thumbnailUrl}
                      kind="monument"
                      alt={hit.title}
                      seed={`res-wiki-${hit.lang}-${hit.title}`}
                      className="w-20 h-20 rounded-2xl object-cover shrink-0 border border-slate-200/85"
                    />
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-display text-base font-semibold text-[#0B1020] truncate">{hit.title}</h3>
                        <span className="font-mono text-[10px] uppercase text-[#1D4ED8] shrink-0">{hit.lang}</span>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">{hit.snippet}</p>
                      <div className="flex items-center justify-between pt-1 text-xs">
                        <button
                          type="button"
                          onClick={() => openWikiModal(hit.title, `Wikipedia (${hit.lang.toUpperCase()})`, hit.snippet, hit.lang, hit.thumbnailUrl, 'monument')}
                          className="text-[#1D4ED8] hover:underline cursor-pointer"
                        >
                          {isTr ? 'Burada Oku →' : 'Read Here →'}
                        </button>
                        <a href={hit.url} target="_blank" rel="noreferrer noopener" className="text-slate-500 hover:text-[#0B1020] inline-flex items-center gap-1">
                          Wikipedia <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Modal for quick reading */}
      {modalTitle && (
        <div
          className="fixed inset-0 z-50 bg-white/85 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setModalTitle(null)}
        >
          <div
            className="glass-panel rounded-[2rem] max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 sm:p-8 space-y-4 border border-slate-200/85 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                {modalSub && <p className="font-mono text-xs text-[#1D4ED8]">{modalSub}</p>}
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0B1020] mt-1">{modalTitle}</h2>
              </div>
              <button
                type="button"
                onClick={() => setModalTitle(null)}
                className="p-2 rounded-2xl bg-slate-900/[0.05] hover:bg-slate-900/[0.08] text-[#0B1020] cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="w-full max-h-72 aspect-[16/9] overflow-hidden rounded-2xl border border-slate-200/85 bg-white/75">
              <EntityImage
                src={modalWiki?.thumbnailUrl ?? modalThumb}
                kind={modalKind}
                alt={modalTitle}
                seed={`res-modal-${modalTitle}`}
                className="w-full h-full object-cover"
              />
            </div>
            {modalLoading ? (
              <div className="flex items-center gap-2.5 py-6 text-sm text-slate-600">
                <Loader2 className="w-4 h-4 text-[#1D4ED8] animate-spin shrink-0" />
                <span>{isTr ? 'Wikipedia makalesi yükleniyor…' : 'Loading Wikipedia article…'}</span>
              </div>
            ) : (
              <p className="text-sm text-slate-800 leading-relaxed">{modalWiki?.extract || modalSummary}</p>
            )}
            {modalWiki?.url && (
              <a href={modalWiki.url} target="_blank" rel="noreferrer noopener" className="glass-button-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl text-xs font-semibold">
                {t.sourceArticle} <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
