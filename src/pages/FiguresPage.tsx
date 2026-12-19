import React, { useEffect, useState } from 'react';
import { BookOpen, ExternalLink, Search, Users, X } from 'lucide-react';
import { api, type ChronosFigureDTO, type ChronosWikiDTO } from '../lib/api.ts';
import { useApp } from '../context/AuthContext.tsx';

function formatYear(y: number, isTr: boolean, isLiving?: boolean): string {
  if (isLiving || y >= 2026) return isTr ? 'Günümüz' : 'Present';
  if (y < 0) return isTr ? `MÖ ${Math.abs(y)}` : `${Math.abs(y)} BCE`;
  return String(y);
}

const PAGE_SIZE = 120;

export function FiguresPage() {
  const { lang } = useApp();
  const isTr = lang === 'tr';

  const [items, setItems] = useState<ChronosFigureDTO[]>([]);
  const [total, setTotal] = useState(0);
  const [roles, setRoles] = useState<string[]>([]);
  const [regions, setRegions] = useState<string[]>([]);
  const [q, setQ] = useState('');
  const [region, setRegion] = useState('ALL');
  const [role, setRole] = useState('ALL');
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const [wikiFallback, setWikiFallback] = useState<{ title: string; snippet: string; url: string; lang: string }[]>([]);
  const [wikiSearching, setWikiSearching] = useState(false);

  const [selectedTitle, setSelectedTitle] = useState<string | null>(null);
  const [selectedMeta, setSelectedMeta] = useState<string>('');
  const [selectedSummary, setSelectedSummary] = useState<string>('');
  const [wiki, setWiki] = useState<ChronosWikiDTO | null>(null);
  const [wikiLoading, setWikiLoading] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setOffset(0);
    setWikiFallback([]);
    const timer = window.setTimeout(() => {
      const cleanQ = q.trim();
      api
        .chronosFigures({
          q: cleanQ || undefined,
          region: region === 'ALL' ? undefined : region,
          role: role === 'ALL' ? undefined : role,
          limit: PAGE_SIZE,
          offset: 0,
        })
        .then((res) => {
          if (!alive) return;
          setItems(res.items);
          setTotal(res.total);
          setOffset(res.items.length);
          if (roles.length === 0) setRoles(res.roles);
          if (regions.length === 0) setRegions(res.regions);

          // Automatic Wikipedia live fallback if user searches and local index returns few hits
          if (cleanQ.length >= 2 && res.total < 6) {
            setWikiSearching(true);
            api
              .wikiSearch(cleanQ, lang, 8)
              .then((wr) => {
                if (alive) setWikiFallback(wr.items);
              })
              .catch(() => {
                if (alive) setWikiFallback([]);
              })
              .finally(() => {
                if (alive) setWikiSearching(false);
              });
          }
        })
        .catch(() => {
          if (alive) setItems([]);
        })
        .finally(() => {
          if (alive) setLoading(false);
        });
    }, 150);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [q, region, role, lang, roles.length, regions.length]);

  const loadMore = () => {
    if (loadingMore || items.length >= total) return;
    setLoadingMore(true);
    api
      .chronosFigures({
        q: q.trim() || undefined,
        region: region === 'ALL' ? undefined : region,
        role: role === 'ALL' ? undefined : role,
        limit: PAGE_SIZE,
        offset,
      })
      .then((res) => {
        setItems((prev) => [...prev, ...res.items]);
        setOffset((prev) => prev + res.items.length);
      })
      .finally(() => setLoadingMore(false));
  };

  const openDetail = (fig: ChronosFigureDTO) => {
    setSelectedTitle(fig.name);
    setSelectedMeta(`${fig.role} · ${fig.civilization} · ${formatYear(fig.birthYear, isTr)}–${formatYear(fig.deathYear, isTr, fig.isLiving)}`);
    setSelectedSummary(fig.summary);
    setWiki(null);
    setWikiLoading(true);
    api
      .chronosWiki(fig.wikiTitle, lang)
      .then((res) => setWiki(res.article))
      .catch(() => setWiki(null))
      .finally(() => setWikiLoading(false));
  };

  const openWikiHit = (hit: { title: string; snippet: string; lang: string }) => {
    setSelectedTitle(hit.title);
    setSelectedMeta(`Wikipedia (${hit.lang.toUpperCase()})`);
    setSelectedSummary(hit.snippet);
    setWiki(null);
    setWikiLoading(true);
    api
      .chronosWiki(hit.title, hit.lang === 'en' || hit.lang === 'ar' || hit.lang === 'tr' ? hit.lang : lang)
      .then((res) => setWiki(res.article))
      .catch(() => setWiki(null))
      .finally(() => setWikiLoading(false));
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 pb-14 space-y-6">
      <section className="glass-panel rounded-[2rem] px-6 sm:px-8 py-8 space-y-2.5">
        <p className="font-mono text-xs uppercase tracking-[0.14em] text-sky-300 flex items-center gap-2">
          <Users className="w-3.5 h-3.5" />
          {total.toLocaleString(isTr ? 'tr-TR' : 'en-US')} {isTr ? 'Tarihi Figür' : 'Historical Figures'}
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-white">
          {isTr ? 'Tarihe Yön Veren Figürler' : 'Figures Who Shaped History'}
        </h1>
        <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
          {isTr
            ? '15.000’den fazla gerçek tarihi kişi (MIT Pantheon & HeritageAR arşivi). Arşivde bulunmayan herhangi bir ismi yazdığınızda otomatik olarak Wikipedia’dan getirilir.'
            : 'Over 15,000 verified historical figures (MIT Pantheon & HeritageAR archive). Any name missing locally is fetched automatically from live Wikipedia.'}
        </p>
      </section>

      <div className="glass-panel rounded-3xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={isTr ? '15.000+ kişi içinde ara (yoksa Wiki’den gelir)…' : 'Search 15,000+ figures (auto Wiki fallback)…'}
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

        <div className="flex items-center gap-1.5 overflow-x-auto pt-2 border-t border-white/10">
          {['ALL', ...roles].map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRole(r)}
              className={`px-3 py-1 rounded-xl text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                role === r ? 'bg-sky-400/25 text-sky-100 border border-sky-300/40' : 'text-slate-400 hover:text-white'
              }`}
            >
              {r === 'ALL' ? (isTr ? 'Tüm Alanlar' : 'All Roles') : r}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-slate-400 px-1">
        <span className="font-mono tabular-nums">
          {isTr
            ? `${items.length.toLocaleString('tr-TR')} / ${total.toLocaleString('tr-TR')} figür gösteriliyor`
            : `Showing ${items.length.toLocaleString('en-US')} / ${total.toLocaleString('en-US')} figures`}
        </span>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="glass-card rounded-3xl h-36 animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {items.map((fig) => (
              <button
                key={fig.id}
                type="button"
                onClick={() => openDetail(fig)}
                className="text-left glass-card rounded-3xl p-5 flex flex-col justify-between gap-3 hover:border-sky-400/60 transition-colors cursor-pointer"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                    <span className="text-sky-300">{fig.role}</span>
                    <span className="text-slate-400 tabular-nums">
                      {formatYear(fig.birthYear, isTr)} – {formatYear(fig.deathYear, isTr, fig.isLiving)}
                    </span>
                  </div>
                  <h2 className="font-display text-lg font-semibold text-white">{fig.name}</h2>
                  <p className="text-[11px] text-slate-400">{fig.civilization} · {fig.region}</p>
                  <p className="text-xs text-slate-300/90 leading-relaxed line-clamp-3">{fig.summary}</p>
                </div>
                <span className="text-xs font-medium text-sky-300">
                  {isTr ? 'Detay & Wikipedia →' : 'Details & Wikipedia →'}
                </span>
              </button>
            ))}
          </div>

          {items.length < total && (
            <div className="flex justify-center pt-4">
              <button
                type="button"
                disabled={loadingMore}
                onClick={loadMore}
                className="glass-btn-primary px-6 py-3 rounded-2xl text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {loadingMore
                  ? (isTr ? 'Yükleniyor…' : 'Loading…')
                  : (isTr
                    ? `Daha fazla figür yükle (${(total - items.length).toLocaleString('tr-TR')} kaldı)`
                    : `Load more figures (${(total - items.length).toLocaleString('en-US')} remaining)`)}
              </button>
            </div>
          )}

          {/* Automatic Live Wikipedia Fallback Section */}
          {(wikiSearching || wikiFallback.length > 0) && (
            <section className="glass-panel rounded-[2rem] p-6 space-y-4 border border-sky-300/20">
              <p className="font-mono text-xs uppercase tracking-wider text-sky-300 flex items-center gap-2">
                <BookOpen className="w-3.5 h-3.5" />
                {wikiSearching
                  ? (isTr ? 'Wikipedia canlı aranıyor…' : 'Searching live Wikipedia…')
                  : (isTr ? `Wikipedia Canlı Sonuçları (${wikiFallback.length})` : `Live Wikipedia Results (${wikiFallback.length})`)}
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {wikiFallback.map((hit) => (
                  <button
                    key={`${hit.lang}-${hit.title}`}
                    type="button"
                    onClick={() => openWikiHit(hit)}
                    className="text-left glass-card rounded-2xl p-4 space-y-1 hover:border-sky-400/50 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-base font-semibold text-white">{hit.title}</span>
                      <span className="font-mono text-[10px] uppercase text-sky-300">{hit.lang}</span>
                    </div>
                    <p className="text-xs text-slate-300 line-clamp-2">{hit.snippet}</p>
                  </button>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {selectedTitle && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setSelectedTitle(null)}
        >
          <div
            className="glass-panel rounded-[2rem] max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 sm:p-8 space-y-5 border border-white/20 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-mono text-xs text-sky-300">{selectedMeta}</p>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white mt-1">
                  {selectedTitle}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTitle(null)}
                className="p-2 rounded-2xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {wiki?.thumbnailUrl && (
              <img
                src={wiki.thumbnailUrl}
                alt={selectedTitle}
                referrerPolicy="no-referrer"
                className="w-full max-h-72 object-cover rounded-2xl border border-white/10"
              />
            )}

            <p className="text-sm text-slate-200 leading-relaxed">{selectedSummary}</p>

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
          </div>
        </div>
      )}
    </div>
  );
}
