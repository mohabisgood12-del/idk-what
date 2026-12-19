import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  BookOpen,
  Camera,
  Compass,
  ExternalLink,
  Landmark,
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

interface ResearchData {
  query: string;
  lang: string;
  tookMs: number;
  wikiPrimary: (ChronosWikiDTO & { lang?: string }) | null;
  wikiRelated: { title: string; snippet: string; url: string; lang: string }[];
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

function formatYear(y: number, isTr: boolean, isLiving?: boolean): string {
  if (isLiving || y >= 2026) return isTr ? 'Günümüz' : 'Present';
  if (y < 0) return isTr ? `MÖ ${Math.abs(y)}` : `${Math.abs(y)} BCE`;
  return String(y);
}

export function ResearchPage() {
  const { lang } = useApp();
  const isTr = lang === 'tr';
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
    } catch (err) {
      setError(err instanceof Error ? err.message : isTr ? 'Arama başarısız oldu.' : 'Search failed.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const qParam = searchParams.get('q');
    if (qParam && qParam.trim().length >= 2) {
      setInput(qParam);
      void runSearch(qParam, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  const openWikiModal = (title: string, sub = '', summary = '', articleLang?: string) => {
    setModalTitle(title);
    setModalSub(sub);
    setModalSummary(summary);
    setModalWiki(null);
    setModalLoading(true);
    api
      .chronosWiki(title, (articleLang === 'en' || articleLang === 'ar' || articleLang === 'tr' ? articleLang : lang))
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
      <section className="glass-panel rounded-[2rem] p-6 sm:p-10 space-y-5">
        <div className="space-y-2">
          <p className="font-mono text-xs uppercase tracking-[0.14em] text-sky-300 flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5" />
            {isTr ? 'Birleşik Araştırma Merkezi · Yerel Arşiv + Canlı Wikipedia' : 'Unified Research Engine · Local Archive + Live Wikipedia'}
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-semibold text-white tracking-tight">
            {isTr ? 'Ne ararsan hepsi tek ekranda.' : 'Search anything across history & the world.'}
          </h1>
          <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
            {isTr
              ? '15.000+ tarihi figür, 218 medeniyet, 145.000+ ilçe, 72 anıt, 150 kamera ve canlı Wikipedia makalelerini aynı anda paralel tarar; arşivde olmayan her konuyu doğrudan Wikipedia’dan getirir.'
              : 'Simultaneously searches 15,000+ historical figures, 218 civilizations, 145,000+ districts, 72 monuments, 150 cameras, and live Wikipedia articles with automatic fallback.'}
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runSearch(input);
          }}
          className="flex items-center gap-2 glass-input rounded-3xl p-2 max-w-3xl"
        >
          <div className="relative flex-1 min-w-0">
            <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                isTr
                  ? 'Kişi, şehir, medeniyet, savaş, bilim konusu veya anıt yazın…'
                  : 'Type any person, city, empire, event, science topic, or monument…'
              }
              className="w-full h-11 pl-11 pr-3 bg-transparent text-sm sm:text-base text-white placeholder:text-slate-400 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading || input.trim().length < 2}
            className="glass-btn-primary h-11 px-6 rounded-2xl text-xs sm:text-sm font-semibold cursor-pointer disabled:opacity-45 shrink-0"
          >
            {loading ? (isTr ? 'Aranıyor…' : 'Searching…') : (isTr ? 'Araştır' : 'Search')}
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-400">{isTr ? 'Örnek:' : 'Try:'}</span>
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setInput(s);
                void runSearch(s);
              }}
              className="px-3 py-1 rounded-xl bg-white/6 hover:bg-white/14 border border-white/10 text-slate-200 transition-colors cursor-pointer"
            >
              {s}
            </button>
          ))}
        </div>
      </section>

      {error && (
        <div className="glass-panel rounded-3xl p-4 border-red-400/30 text-sm text-red-200">{error}</div>
      )}

      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="glass-card rounded-3xl h-36 animate-pulse" />
          ))}
        </div>
      )}

      {!loading && data && (
        <div className="space-y-6">
          {/* Summary + Category Filter Tabs */}
          <div className="glass-panel rounded-3xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto">
              {(
                [
                  ['all', isTr ? `Tümü (${totalMatches})` : `All (${totalMatches})`],
                  ['wiki', `Wikipedia (${data.wikiRelated.length + (data.wikiPrimary ? 1 : 0)})`],
                  ['figures', isTr ? `Figürler (${data.figuresTotal})` : `Figures (${data.figuresTotal})`],
                  ['civs', isTr ? `Medeniyetler (${data.civilizationsTotal})` : `Civilizations (${data.civilizationsTotal})`],
                  ['places', isTr ? `İlçe/Şehir (${data.districtsTotal})` : `Districts (${data.districtsTotal})`],
                  ['monuments', isTr ? `Anıtlar (${data.monuments.length})` : `Monuments (${data.monuments.length})`],
                  ['cameras', isTr ? `Kameralar (${data.cameras.length})` : `Cameras (${data.cameras.length})`],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`px-3 py-1.5 rounded-2xl text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                    activeTab === id
                      ? 'bg-white text-[#0B1220] border-white'
                      : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/12'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <span className="font-mono text-[11px] text-sky-300 tabular-nums">{data.tookMs} ms</span>
          </div>

          {/* Primary Live Wikipedia Feature Card */}
          {(activeTab === 'all' || activeTab === 'wiki') && data.wikiPrimary && (
            <article className="glass-panel rounded-[2rem] overflow-hidden grid grid-cols-1 lg:grid-cols-12">
              {data.wikiPrimary.thumbnailUrl && (
                <div className="lg:col-span-4 bg-slate-900/60 min-h-[220px]">
                  <img
                    src={data.wikiPrimary.thumbnailUrl}
                    alt={data.wikiPrimary.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
              <div className={`${data.wikiPrimary.thumbnailUrl ? 'lg:col-span-8' : 'lg:col-span-12'} p-6 sm:p-8 space-y-3`}>
                <p className="font-mono text-[11px] uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5" />
                  Wikipedia ({(data.wikiPrimary.lang || lang).toUpperCase()})
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white">
                  {data.wikiPrimary.title}
                </h2>
                <p className="text-sm text-slate-200 leading-relaxed">{data.wikiPrimary.extract}</p>
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  {data.wikiPrimary.url && (
                    <a
                      href={data.wikiPrimary.url}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="glass-btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl text-xs font-semibold"
                    >
                      {isTr ? 'Tam Makaleyi Oku' : 'Read Full Article'} <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  <Link
                    to={`/places/explore?q=${encodeURIComponent(data.query)}`}
                    className="glass-btn-secondary inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl text-xs font-medium"
                  >
                    <MapPin className="w-3.5 h-3.5 text-sky-300" />
                    {isTr ? 'Haritada / 3B Görünümde Ara' : 'Explore in 3D'}
                  </Link>
                </div>
              </div>
            </article>
          )}

          {/* Historical Figures */}
          {(activeTab === 'all' || activeTab === 'figures') && data.figures.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-semibold text-white flex items-center gap-2">
                  <Users className="w-4 h-4 text-sky-300" />
                  {isTr ? `Tarihi Figürler (${data.figuresTotal})` : `Historical Figures (${data.figuresTotal})`}
                </h2>
                <Link to="/figures" className="text-xs text-sky-300 hover:underline">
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
                        `${fig.role} · ${fig.civilization} · ${formatYear(fig.birthYear, isTr)}–${formatYear(fig.deathYear, isTr, fig.isLiving)}`,
                        fig.summary,
                      )
                    }
                    className="text-left glass-card rounded-3xl p-5 space-y-1.5 hover:border-sky-400/50 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono">
                      <span className="text-sky-300">{fig.role}</span>
                      <span className="text-slate-400 tabular-nums">
                        {formatYear(fig.birthYear, isTr)} – {formatYear(fig.deathYear, isTr, fig.isLiving)}
                      </span>
                    </div>
                    <h3 className="font-display text-base font-semibold text-white">{fig.name}</h3>
                    <p className="text-[11px] text-slate-400">{fig.civilization} · {fig.region}</p>
                    <p className="text-xs text-slate-300 line-clamp-2">{fig.summary}</p>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Civilizations */}
          {(activeTab === 'all' || activeTab === 'civs') && data.civilizations.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-xl font-semibold text-white flex items-center gap-2">
                <Landmark className="w-4 h-4 text-amber-300" />
                {isTr ? `Medeniyetler (${data.civilizationsTotal})` : `Civilizations (${data.civilizationsTotal})`}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {data.civilizations.map((civ) => (
                  <div key={civ.id} className="glass-card rounded-3xl p-5 space-y-2 flex flex-col justify-between">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-mono">
                        <span className="text-amber-300">{civ.region}</span>
                        <span className="text-slate-400 tabular-nums">
                          {formatYear(civ.startYear, isTr)} – {formatYear(civ.endYear, isTr)}
                        </span>
                      </div>
                      <h3 className="font-display text-base font-semibold text-white">{civ.name}</h3>
                      <p className="text-xs text-slate-300 line-clamp-2">{civ.summary}</p>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-white/10 text-xs">
                      <button
                        type="button"
                        onClick={() => openWikiModal(civ.wikiTitle, `${civ.region} · ${civ.capital}`, civ.summary)}
                        className="text-sky-300 hover:underline cursor-pointer"
                      >
                        {isTr ? 'Wikipedia Özeti' : 'Wikipedia Summary'}
                      </button>
                      <Link to={`/places/explore?q=${encodeURIComponent(civ.capital)}`} className="text-slate-300 hover:text-white">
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
              <h2 className="font-display text-xl font-semibold text-white flex items-center gap-2">
                <Compass className="w-4 h-4 text-sky-300" />
                {isTr ? `Kayıtlı Anıtlar (${data.monuments.length})` : `Curated Monuments (${data.monuments.length})`}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {data.monuments.map((m) => (
                  <Link key={m.id} to={`/locations/${m.slug}`} className="glass-card rounded-3xl p-4 flex items-center gap-3.5 group">
                    {m.thumbnailUrl ? (
                      <img src={m.thumbnailUrl} alt={m.localizedName} referrerPolicy="no-referrer" className="w-16 h-16 rounded-2xl object-cover shrink-0" />
                    ) : (
                      <div className="w-16 h-16 rounded-2xl bg-white/8 flex items-center justify-center shrink-0">
                        <Compass className="w-5 h-5 text-sky-300" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="font-display text-base font-semibold text-white truncate group-hover:text-sky-200">{m.localizedName}</p>
                      <p className="text-xs text-slate-400 truncate">{m.city}, {m.country}</p>
                      <p className="text-[11px] font-mono text-sky-300">{m.constructionDateText}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Districts & Cities */}
          {(activeTab === 'all' || activeTab === 'places') && data.districts.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-xl font-semibold text-white flex items-center gap-2">
                <MapPin className="w-4 h-4 text-cyan-300" />
                {isTr ? `İlçeler ve Şehirler (${data.districtsTotal})` : `Districts & Cities (${data.districtsTotal})`}
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {data.districts.map((c) => (
                  <Link
                    key={c.id}
                    to={`/places/${encodeURIComponent(c.id)}`}
                    className="glass-card rounded-2xl p-4 hover:border-sky-400/50 transition-colors"
                  >
                    <p className="text-sm font-semibold text-white truncate">
                      {c.countryFlag ? `${c.countryFlag} ` : ''}{c.name}
                    </p>
                    <p className="text-[11px] text-slate-400 truncate">
                      {[c.stateName, c.countryName].filter(Boolean).join(', ')}
                    </p>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Cameras */}
          {(activeTab === 'all' || activeTab === 'cameras') && data.cameras.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-xl font-semibold text-white flex items-center gap-2">
                <Camera className="w-4 h-4 text-emerald-300" />
                {isTr ? `Kamera İstasyonları (${data.cameras.length})` : `Camera Stations (${data.cameras.length})`}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {data.cameras.map((cam) => (
                  <Link
                    key={cam.id}
                    to={`/cameras?cam=${encodeURIComponent(cam.id)}`}
                    className="glass-card rounded-2xl p-4 hover:border-emerald-400/40 transition-colors"
                  >
                    <p className="text-sm font-semibold text-white truncate">{cam.name}</p>
                    <p className="text-xs text-slate-400 truncate">{cam.publisher}</p>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Related Live Wikipedia Articles */}
          {(activeTab === 'all' || activeTab === 'wiki') && data.wikiRelated.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-xl font-semibold text-white flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-violet-300" />
                {isTr ? `İlgili Wikipedia Makaleleri (${data.wikiRelated.length})` : `Related Wikipedia Articles (${data.wikiRelated.length})`}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {data.wikiRelated.map((hit) => (
                  <div
                    key={`${hit.lang}-${hit.title}`}
                    className="glass-card rounded-3xl p-4 space-y-1.5 flex flex-col justify-between"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-display text-base font-semibold text-white">{hit.title}</h3>
                        <span className="font-mono text-[10px] uppercase text-sky-300 shrink-0">{hit.lang}</span>
                      </div>
                      <p className="text-xs text-slate-300/90 leading-relaxed">{hit.snippet}</p>
                    </div>
                    <div className="flex items-center justify-between pt-2 text-xs">
                      <button
                        type="button"
                        onClick={() => openWikiModal(hit.title, `Wikipedia (${hit.lang.toUpperCase()})`, hit.snippet, hit.lang)}
                        className="text-sky-300 hover:underline cursor-pointer"
                      >
                        {isTr ? 'Burada Oku →' : 'Read Here →'}
                      </button>
                      <a href={hit.url} target="_blank" rel="noreferrer noopener" className="text-slate-400 hover:text-white inline-flex items-center gap-1">
                        Wikipedia <ExternalLink className="w-3 h-3" />
                      </a>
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
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setModalTitle(null)}
        >
          <div
            className="glass-panel rounded-[2rem] max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 sm:p-8 space-y-4 border border-white/20 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                {modalSub && <p className="font-mono text-xs text-sky-300">{modalSub}</p>}
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white mt-1">{modalTitle}</h2>
              </div>
              <button
                type="button"
                onClick={() => setModalTitle(null)}
                className="p-2 rounded-2xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {modalWiki?.thumbnailUrl && (
              <img src={modalWiki.thumbnailUrl} alt={modalTitle} referrerPolicy="no-referrer" className="w-full max-h-72 object-cover rounded-2xl border border-white/10" />
            )}
            {modalLoading ? (
              <p className="text-xs text-slate-400">{isTr ? 'Wikipedia makalesi yükleniyor…' : 'Loading Wikipedia article…'}</p>
            ) : (
              <p className="text-sm text-slate-200 leading-relaxed">{modalWiki?.extract || modalSummary}</p>
            )}
            {modalWiki?.url && (
              <a href={modalWiki.url} target="_blank" rel="noreferrer noopener" className="glass-btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl text-xs font-semibold">
                {isTr ? 'Tam Makaleyi Aç' : 'Open Full Article'} <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
