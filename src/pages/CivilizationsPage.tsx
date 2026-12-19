import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Globe2, Landmark, MapPin, Search, X } from 'lucide-react';
import { api, type ChronosCivilizationDTO, type ChronosWikiDTO, type WikiSearchHitDTO } from '../lib/api.ts';
import { useApp } from '../context/AuthContext.tsx';

function formatYear(y: number, isTr: boolean): string {
  if (y < 0) return isTr ? `MÖ ${Math.abs(y)}` : `${Math.abs(y)} BCE`;
  return isTr ? `${y}` : `${y} CE`;
}

const PAGE_SIZE = 120;

export function CivilizationsPage() {
  const { lang } = useApp();
  const isTr = lang === 'tr';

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
          setItems(res.items);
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
        setItems((prev) => [...prev, ...res.items]);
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
        if (alive) setWikiHits(res.items);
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
    });
    setWiki(null);
    setWikiLoading(true);
    const articleLang = hit.lang === 'en' || hit.lang === 'ar' || hit.lang === 'tr' ? hit.lang : lang;
    api
      .chronosWiki(hit.title, articleLang)
      .then((res) => setWiki(res.article))
      .catch(() => setWiki(null))
      .finally(() => setWikiLoading(false));
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 pb-14 space-y-6">
      <section className="glass-panel rounded-[2rem] px-6 sm:px-8 py-8 space-y-2.5">
        <p className="font-mono text-xs uppercase tracking-[0.14em] text-amber-300 flex items-center gap-2">
          <Landmark className="w-3.5 h-3.5" />
          {total.toLocaleString(isTr ? 'tr-TR' : 'en-US')} {isTr ? 'Medeniyet & İmparatorluk' : 'Civilizations & Empires'}
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-white">
          {isTr ? 'Dünya Medeniyetleri Arşivi' : 'World Civilizations Archive'}
        </h1>
        <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
          {isTr
            ? 'Anadolu’dan Mezopotamya’ya, Antik Yunan ve Roma’dan İnka, Maya, Çin, Mali ve Polinezya’ya kadar 2.300’den fazla imparatorluk, hanedanlık ve uygarlık. Başkentlerini doğrudan 3B şehir görünümünde açabilir veya eksik kayıtlar için canlı Wikipedia araması yapabilirsiniz.'
            : 'Over 2,300 empires, dynasties, and civilizations from Anatolia and Mesopotamia to Rome, China, Mali, Inca, Maya, and Polynesia. Jump directly to any historic capital in 3D or search live Wikipedia.'}
        </p>
      </section>

      <div className="glass-panel rounded-3xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={isTr ? 'Medeniyet veya başkent ara…' : 'Search civilization or capital…'}
            className="w-full h-10 pl-9 pr-3 glass-input rounded-2xl text-xs placeholder:text-slate-400"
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
                  : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/12'
              }`}
            >
              {r === 'ALL' ? (isTr ? 'Tüm Bölgeler' : 'All Regions') : r}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="glass-card rounded-3xl h-40 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((civ) => (
            <article
              key={civ.id}
              className="glass-card rounded-3xl p-5 flex flex-col justify-between gap-4 hover:border-amber-300/50 transition-colors"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                  <span className="text-amber-300">{civ.region}</span>
                  <span className="text-slate-400 tabular-nums">
                    {formatYear(civ.startYear, isTr)} – {formatYear(civ.endYear, isTr)}
                  </span>
                </div>
                <h2 className="font-display text-lg font-semibold text-white">{civ.name}</h2>
                <p className="text-[11px] text-slate-400 flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-sky-300" />
                  {civ.capital}
                </p>
                <p className="text-xs text-slate-300/90 leading-relaxed line-clamp-3">{civ.summary}</p>
              </div>
              <div className="flex items-center justify-between gap-3 pt-3 border-t border-white/10 text-xs">
                <button
                  type="button"
                  onClick={() => openDetail(civ)}
                  className="font-medium text-sky-300 hover:text-sky-200 cursor-pointer"
                >
                  {isTr ? 'Detay & Wikipedia →' : 'Details & Wikipedia →'}
                </button>
                <Link
                  to={`/places/explore?q=${encodeURIComponent(civ.capital)}`}
                  className="text-slate-300 hover:text-white"
                >
                  {isTr ? 'Başkenti 3B Aç' : 'Capital 3D'}
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}

      {!loading && items.length > 0 && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
          <p className="font-mono text-xs text-slate-400 tabular-nums">
            {isTr
              ? `Gösterilen: ${items.length.toLocaleString('tr-TR')} / ${total.toLocaleString('tr-TR')}`
              : `Showing ${items.length.toLocaleString('en-US')} of ${total.toLocaleString('en-US')}`}
          </p>
          {items.length < total && (
            <button
              type="button"
              disabled={loadingMore}
              onClick={loadMore}
              className="glass-btn-secondary px-5 py-2.5 rounded-2xl text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {loadingMore
                ? (isTr ? 'Yükleniyor…' : 'Loading…')
                : (isTr ? 'Daha fazla göster (+120)' : 'Load more (+120)')}
            </button>
          )}
        </div>
      )}

      {!loading && q.trim().length >= 2 && items.length < 3 && (wikiSearching || wikiHits.length > 0) && (
        <section className="glass-panel rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg font-semibold text-white flex items-center gap-2">
              <Globe2 className="w-4 h-4 text-sky-300" />
              {isTr ? 'Wikipedia Canlı Sonuçları' : 'Live Wikipedia Results'}
            </h2>
            <Link
              to={`/research?q=${encodeURIComponent(q.trim())}`}
              className="text-xs font-medium text-sky-300 hover:underline"
            >
              {isTr ? 'Prime Araştır →' : 'Prime Research →'}
            </Link>
          </div>
          {wikiSearching ? (
            <p className="text-xs text-slate-400">{isTr ? 'Wikipedia aranıyor…' : 'Searching Wikipedia…'}</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {wikiHits.map((hit) => (
                <button
                  key={`${hit.lang}-${hit.title}`}
                  type="button"
                  onClick={() => openWikiHit(hit)}
                  className="text-left glass-card rounded-2xl p-4 space-y-1.5 cursor-pointer hover:border-sky-400/50 transition-colors"
                >
                  <p className="font-mono text-[10px] uppercase text-sky-300">{hit.lang.toUpperCase()} · Wikipedia</p>
                  <p className="font-display text-sm font-semibold text-white">{hit.title}</p>
                  <p className="text-xs text-slate-300 line-clamp-2">{hit.snippet}</p>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {selected && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setSelected(null)}
        >
          <div
            className="glass-panel rounded-[2rem] max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 sm:p-8 space-y-5 border border-white/20 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-mono text-xs text-amber-300">
                  {selected.region} · {formatYear(selected.startYear, isTr)}–{formatYear(selected.endYear, isTr)}
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white mt-1">
                  {selected.name}
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  {isTr ? 'Başkent:' : 'Capital:'} {selected.capital}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-2 rounded-2xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {wiki?.thumbnailUrl && (
              <img
                src={wiki.thumbnailUrl}
                alt={selected.name}
                referrerPolicy="no-referrer"
                className="w-full max-h-72 object-cover rounded-2xl border border-white/10"
              />
            )}

            <p className="text-sm text-slate-200 leading-relaxed">{selected.summary}</p>

            {wikiLoading ? (
              <p className="text-xs text-slate-400">{isTr ? 'Wikipedia özeti yükleniyor…' : 'Loading Wikipedia summary…'}</p>
            ) : wiki ? (
              <div className="bg-white/5 border border-white/10 rounded-2xl p-4 space-y-2.5">
                <p className="text-[11px] font-mono uppercase tracking-wider text-sky-300">Wikipedia</p>
                <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">{wiki.extract}</p>
                {wiki.url && (
                  <a
                    href={wiki.url}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex items-center gap-1 text-xs font-medium text-sky-300 hover:underline"
                  >
                    {isTr ? 'Tam makaleyi oku' : 'Read full article'} <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            ) : null}

            <div className="flex justify-end">
              <Link
                to={`/places/explore?q=${encodeURIComponent(selected.capital)}`}
                className="glass-btn-primary px-5 py-2.5 rounded-2xl text-xs font-semibold"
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
