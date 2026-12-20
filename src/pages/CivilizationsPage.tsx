import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Globe2, Landmark, MapPin, Search, X } from 'lucide-react';
import { api, type ChronosCivilizationDTO, type ChronosWikiDTO, type WikiSearchHitDTO } from '../lib/api.ts';
import { useApp } from '../context/AuthContext.tsx';
import {
  UI_COPY,
  formatNumber,
  formatRegionLabel,
  formatYear,
  isSupportedLanguage,
} from '../lib/i18n.ts';
import { SearchLoadingScreen } from '../components/SearchLoadingScreen.tsx';
import { EntityImage, dedupeMediaUrls } from '../lib/domainArt.ts';

const PAGE_SIZE = 120;

export function CivilizationsPage() {
  const { lang } = useApp();
  const isTr = lang === 'tr';
  const t = UI_COPY[lang];

  const [items, setItems] = useState<ChronosCivilizationDTO[]>([]);
  const [total, setTotal] = useState(0);
  const [regions, setRegions] = useState<string[]>([]);
  const [q, setQ] = useState('');
  const [region, setRegion] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const [selected, setSelected] = useState<ChronosCivilizationDTO | null>(null);
  const [wiki, setWiki] = useState<ChronosWikiDTO | null>(null);
  const [wikiLoading, setWikiLoading] = useState(false);
  const [wikiHits, setWikiHits] = useState<WikiSearchHitDTO[]>([]);
  const [wikiSearching, setWikiSearching] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    const timer = window.setTimeout(() => {
      api
        .chronosCivilizations({
          q: q.trim() || undefined,
          region: region === 'ALL' ? undefined : region,
          limit: PAGE_SIZE,
          offset: 0,
        })
        .then((res) => {
          if (!alive) return;
          setItems(dedupeMediaUrls(res.items));
          setTotal(res.total);
          if (regions.length === 0) setRegions(res.regions);
        })
        .catch(() => {
          if (alive) setItems([]);
        })
        .finally(() => {
          if (alive) setLoading(false);
        });
    }, 140);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [q, region, regions.length]);

  const loadMore = () => {
    if (loadingMore || items.length >= total) return;
    setLoadingMore(true);
    api
      .chronosCivilizations({
        q: q.trim() || undefined,
        region: region === 'ALL' ? undefined : region,
        limit: PAGE_SIZE,
        offset: items.length,
      })
      .then((res) => {
        setItems((prev) => dedupeMediaUrls([...prev, ...res.items]));
      })
      .finally(() => setLoadingMore(false));
  };

  useEffect(() => {
    const trimmed = q.trim();
    if (trimmed.length < 2 || loading || items.length >= 3) {
      setWikiHits([]);
      setWikiSearching(false);
      return;
    }
    let alive = true;
    setWikiSearching(true);
    api
      .wikiSearch(trimmed, lang, 6)
      .then((res) => {
        if (alive) setWikiHits(dedupeMediaUrls(res.items));
      })
      .catch(() => {
        if (alive) setWikiHits([]);
      })
      .finally(() => {
        if (alive) setWikiSearching(false);
      });
    return () => {
      alive = false;
    };
  }, [q, lang, loading, items.length]);

  const openDetail = (civ: ChronosCivilizationDTO) => {
    setSelected(civ);
    setWiki(null);
    setWikiLoading(true);
    api
      .chronosWiki(civ.wikiTitle, lang)
      .then((res) => setWiki(res.article))
      .catch(() => setWiki(null))
      .finally(() => setWikiLoading(false));
  };

  const openWikiHit = (hit: WikiSearchHitDTO) => {
    setSelected({
      id: `wiki-${hit.title}`,
      name: hit.title,
      region: 'Wikipedia',
      startYear: 0,
      endYear: 0,
      capital: hit.title,
      summary: hit.snippet,
      wikiTitle: hit.title,
      thumbnailUrl: hit.thumbnailUrl ?? null,
    });
    setWiki(null);
    setWikiLoading(true);
    const articleLang = isSupportedLanguage(hit.lang) ? hit.lang : lang;
    api
      .chronosWiki(hit.title, articleLang)
      .then((res) => setWiki(res.article))
      .catch(() => setWiki(null))
      .finally(() => setWikiLoading(false));
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 pb-14 space-y-6">
      <section className="glass-panel rounded-[2rem] px-6 sm:px-8 py-8 space-y-2.5">
        <p className="font-mono text-xs uppercase tracking-[0.14em] text-amber-700 flex items-center gap-2">
          <Landmark className="w-3.5 h-3.5" />
          {formatNumber(total, lang)} {t.civsCountLabel}
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#0B1020]">
          {t.civsTitle}
        </h1>
        <p className="text-sm text-slate-600 max-w-2xl leading-relaxed">
          {t.civsDeck}
        </p>
      </section>

      <div className="glass-panel rounded-3xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-500 absolute start-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t.civsPlaceholder}
            className="w-full h-10 ps-9 pe-3 glass-input rounded-2xl text-xs placeholder:text-slate-500"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto">
          {['ALL', ...regions].map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRegion(r)}
              className={`px-3 py-1.5 rounded-2xl text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                region === r
                  ? 'bg-white text-[#0B1220] border-white'
                  : 'bg-slate-900/[0.05] text-slate-600 border-slate-200/85 hover:bg-slate-900/[0.05]'
              }`}
            >
              {r === 'ALL' ? t.allRegions : formatRegionLabel(r, lang)}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <SearchLoadingScreen query={q} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((civ) => (
            <article
              key={civ.id}
              className="group glass-card rounded-3xl overflow-hidden flex flex-col justify-between hover:border-amber-300/50 transition-colors"
            >
              <div>
                <div className="aspect-[16/10] w-full overflow-hidden bg-white/75 border-b border-slate-200/85">
                  <EntityImage
                    src={civ.thumbnailUrl}
                    kind="civilization"
                    alt={civ.name}
                    seed={`civ-${civ.id}`}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                  />
                </div>
                <div className="p-5 pb-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                    <span className="text-amber-700">{formatRegionLabel(civ.region, lang)}</span>
                    <span className="text-slate-500 tabular-nums">
                      {formatYear(civ.startYear, lang)} – {formatYear(civ.endYear, lang)}
                    </span>
                  </div>
                  <h2 className="font-display text-lg font-semibold text-[#0B1020]">{civ.name}</h2>
                  <p className="text-[11px] text-slate-500 flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-[#1D4ED8]" />
                    {civ.capital}
                  </p>
                  <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">{civ.summary}</p>
                </div>
              </div>
              <div className="flex items-center justify-between gap-3 mx-5 mb-5 pt-3 border-t border-slate-200/85 text-xs">
                <button
                  type="button"
                  onClick={() => openDetail(civ)}
                  className="font-medium text-[#1D4ED8] hover:text-blue-700 cursor-pointer"
                >
                  {t.openDossier} →
                </button>
                <Link
                  to={`/places/explore?q=${encodeURIComponent(civ.capital)}`}
                  className="text-slate-600 hover:text-[#0B1020]"
                >
                  {t.tab3D}
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}

      {!loading && items.length > 0 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
          <p className="font-mono text-xs text-slate-500 tabular-nums">
            {formatNumber(items.length, lang)} / {formatNumber(total, lang)}
          </p>
          {items.length < total && (
            <button
              type="button"
              disabled={loadingMore}
              onClick={loadMore}
              className="glass-button px-5 py-2.5 rounded-2xl text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {loadingMore ? t.searching : `${t.loadMore} (+120)`}
            </button>
          )}
        </div>
      )}

      {!loading && q.trim().length >= 2 && items.length < 3 && (wikiSearching || wikiHits.length > 0) && (
        <section className="glass-panel rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg font-semibold text-[#0B1020] flex items-center gap-2">
              <Globe2 className="w-4 h-4 text-[#1D4ED8]" />
              {isTr ? 'Wikipedia Canlı Sonuçları' : 'Live Wikipedia Results'}
            </h2>
            <Link
              to={`/research?q=${encodeURIComponent(q.trim())}`}
              className="text-xs font-medium text-[#1D4ED8] hover:underline"
            >
              {isTr ? 'Prime Araştır →' : 'Prime Research →'}
            </Link>
          </div>
          {wikiSearching ? (
            <p className="text-xs text-slate-500">{isTr ? 'Wikipedia aranıyor…' : 'Searching Wikipedia…'}</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {wikiHits.map((hit) => (
                <button
                  key={`${hit.lang}-${hit.title}`}
                  type="button"
                  onClick={() => openWikiHit(hit)}
                  className="text-left glass-card rounded-2xl p-3.5 flex items-center gap-3 cursor-pointer hover:border-sky-400/50 transition-colors"
                >
                  <EntityImage
                    src={hit.thumbnailUrl}
                    kind="civilization"
                    alt={hit.title}
                    seed={`wciv-${hit.lang}-${hit.title}`}
                    className="w-16 h-16 rounded-xl object-cover shrink-0 border border-slate-200/85"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="font-mono text-[10px] uppercase text-[#1D4ED8]">{hit.lang.toUpperCase()} · Wikipedia</p>
                    <p className="font-display text-sm font-semibold text-[#0B1020] truncate">{hit.title}</p>
                    <p className="text-xs text-slate-600 line-clamp-2">{hit.snippet}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {selected && (
        <div
          className="fixed inset-0 z-50 bg-white/85 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setSelected(null)}
        >
          <div
            className="glass-panel rounded-[2rem] max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 sm:p-8 space-y-5 border border-slate-200/85 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-mono text-xs text-amber-700">
                  {formatRegionLabel(selected.region, lang)} · {formatYear(selected.startYear, lang)}–{formatYear(selected.endYear, lang)}
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0B1020] mt-1">
                  {selected.name}
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  {isTr ? 'Başkent:' : 'Capital:'} {selected.capital}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-2 rounded-2xl bg-slate-900/[0.05] hover:bg-slate-900/[0.08] text-[#0B1020] cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="w-full max-h-72 aspect-[16/9] overflow-hidden rounded-2xl border border-slate-200/85 bg-white/75">
              <EntityImage
                src={wiki?.thumbnailUrl ?? selected.thumbnailUrl}
                kind="civilization"
                alt={selected.name}
                seed={`mciv-${selected.id}`}
                className="w-full h-full object-cover"
              />
            </div>

            <p className="text-sm text-slate-800 leading-relaxed">{selected.summary}</p>

            {wikiLoading ? (
              <p className="text-xs text-slate-500">{isTr ? 'Wikipedia özeti yükleniyor…' : 'Loading Wikipedia summary…'}</p>
            ) : wiki ? (
              <div className="bg-slate-900/[0.05] border border-slate-200/85 rounded-2xl p-4 space-y-2.5">
                <p className="text-[11px] font-mono uppercase tracking-wider text-[#1D4ED8]">Wikipedia</p>
                <p className="text-xs sm:text-sm text-slate-800 leading-relaxed">{wiki.extract}</p>
                {wiki.url && (
                  <a
                    href={wiki.url}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:underline"
                  >
                    {t.sourceArticle} <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            ) : null}

            <div className="flex justify-end">
              <Link
                to={`/places/explore?q=${encodeURIComponent(selected.capital)}`}
                className="glass-button-primary px-5 py-2.5 rounded-2xl text-xs font-semibold"
              >
                {isTr ? `${selected.capital} 3B Şehir Sayfasını Aç →` : `Open ${selected.capital} in 3D →`}
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
