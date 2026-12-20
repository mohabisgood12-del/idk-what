import React, { useEffect, useState } from 'react';
import { BookOpen, ExternalLink, Search, Users, X } from 'lucide-react';
import { api, type ChronosFigureDTO, type ChronosWikiDTO } from '../lib/api.ts';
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

export function FiguresPage() {
  const { lang } = useApp();
  const isTr = lang === 'tr';
  const t = UI_COPY[lang];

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

  const [wikiFallback, setWikiFallback] = useState<{ title: string; snippet: string; url: string; lang: string; thumbnailUrl?: string | null }[]>([]);
  const [wikiSearching, setWikiSearching] = useState(false);

  const [selectedTitle, setSelectedTitle] = useState<string | null>(null);
  const [selectedMeta, setSelectedMeta] = useState<string>('');
  const [selectedSummary, setSelectedSummary] = useState<string>('');
  const [selectedThumb, setSelectedThumb] = useState<string | null>(null);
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
          setItems(dedupeMediaUrls(res.items));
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
                if (alive) setWikiFallback(dedupeMediaUrls(wr.items));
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
        setItems((prev) => dedupeMediaUrls([...prev, ...res.items]));
        setOffset((prev) => prev + res.items.length);
      })
      .finally(() => setLoadingMore(false));
  };

  const openDetail = (fig: ChronosFigureDTO) => {
    setSelectedTitle(fig.name);
    setSelectedMeta(`${fig.role} · ${fig.civilization} · ${formatYear(fig.birthYear, lang)}–${formatYear(fig.deathYear, lang, fig.isLiving)}`);
    setSelectedSummary(fig.summary);
    setSelectedThumb(fig.thumbnailUrl ?? null);
    setWiki(null);
    setWikiLoading(true);
    api
      .chronosWiki(fig.wikiTitle, lang)
      .then((res) => setWiki(res.article))
      .catch(() => setWiki(null))
      .finally(() => setWikiLoading(false));
  };

  const openWikiHit = (hit: { title: string; snippet: string; lang: string; thumbnailUrl?: string | null }) => {
    setSelectedTitle(hit.title);
    setSelectedMeta(`Wikipedia (${hit.lang.toUpperCase()})`);
    setSelectedSummary(hit.snippet);
    setSelectedThumb(hit.thumbnailUrl ?? null);
    setWiki(null);
    setWikiLoading(true);
    api
      .chronosWiki(hit.title, isSupportedLanguage(hit.lang) ? hit.lang : lang)
      .then((res) => setWiki(res.article))
      .catch(() => setWiki(null))
      .finally(() => setWikiLoading(false));
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 pb-14 space-y-6">
      <section className="glass-panel rounded-[2rem] px-6 sm:px-8 py-8 space-y-2.5">
        <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#1D4ED8] flex items-center gap-2">
          <Users className="w-3.5 h-3.5" />
          {formatNumber(total, lang)} {t.figuresCountLabel}
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#0B1020]">
          {t.figuresTitle}
        </h1>
        <p className="text-sm text-slate-600 max-w-2xl leading-relaxed">
          {t.figuresDeck}
        </p>
      </section>

      <div className="glass-panel rounded-3xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-500 absolute start-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t.figuresPlaceholder}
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

        <div className="flex items-center gap-1.5 overflow-x-auto pt-2 border-t border-slate-200/85">
          {['ALL', ...roles].map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRole(r)}
              className={`px-3 py-1 rounded-xl text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                role === r ? 'bg-sky-400/25 text-blue-800 border border-sky-300/40' : 'text-slate-500 hover:text-white'
              }`}
            >
              {r === 'ALL' ? t.all : r}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-slate-500 px-1">
        <span className="font-mono tabular-nums">
          {formatNumber(items.length, lang)} / {formatNumber(total, lang)}
        </span>
      </div>

      {loading ? (
        <SearchLoadingScreen query={q} />
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {items.map((fig) => (
              <button
                key={fig.id}
                type="button"
                onClick={() => openDetail(fig)}
                className="group text-start glass-card rounded-3xl overflow-hidden flex flex-col justify-between hover:border-sky-400/60 transition-colors cursor-pointer"
              >
                <div>
                  <div className="aspect-[16/10] w-full overflow-hidden bg-white/75 border-b border-slate-200/85">
                    <EntityImage
                      src={fig.thumbnailUrl}
                      kind="figure"
                      alt={fig.name}
                      seed={`fig-${fig.id}`}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                    />
                  </div>
                  <div className="p-5 pb-2 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                      <span className="text-[#1D4ED8]">{fig.role}</span>
                      <span className="text-slate-500 tabular-nums">
                        {formatYear(fig.birthYear, lang)} – {formatYear(fig.deathYear, lang, fig.isLiving)}
                      </span>
                    </div>
                    <h2 className="font-display text-lg font-semibold text-[#0B1020]">{fig.name}</h2>
                    <p className="text-[11px] text-slate-500">{fig.civilization} · {formatRegionLabel(fig.region, lang)}</p>
                    <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">{fig.summary}</p>
                  </div>
                </div>
                <span className="px-5 pb-5 pt-2 text-xs font-medium text-[#1D4ED8]">
                  {t.openDossier} →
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
                className="glass-button-primary px-6 py-3 rounded-2xl text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {loadingMore ? t.searching : `${t.loadMore} (${formatNumber(total - items.length, lang)})`}
              </button>
            </div>
          )}

          {/* Automatic Live Wikipedia Fallback Section */}
          {(wikiSearching || wikiFallback.length > 0) && (
            <section className="glass-panel rounded-[2rem] p-6 space-y-4 border border-sky-300/20">
              <p className="font-mono text-xs uppercase tracking-wider text-[#1D4ED8] flex items-center gap-2">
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
                    className="text-left glass-card rounded-2xl p-3.5 flex items-center gap-3.5 hover:border-sky-400/50 cursor-pointer"
                  >
                    <EntityImage
                      src={hit.thumbnailUrl}
                      kind="figure"
                      alt={hit.title}
                      seed={`wfig-${hit.lang}-${hit.title}`}
                      className="w-16 h-16 rounded-xl object-cover shrink-0 border border-slate-200/85"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-base font-semibold text-[#0B1020] truncate">{hit.title}</span>
                        <span className="font-mono text-[10px] uppercase text-[#1D4ED8] shrink-0">{hit.lang}</span>
                      </div>
                      <p className="text-xs text-slate-600 line-clamp-2">{hit.snippet}</p>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {selectedTitle && (
        <div
          className="fixed inset-0 z-50 bg-white/85 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setSelectedTitle(null)}
        >
          <div
            className="glass-panel rounded-[2rem] max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 sm:p-8 space-y-5 border border-slate-200/85 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-mono text-xs text-[#1D4ED8]">{selectedMeta}</p>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0B1020] mt-1">
                  {selectedTitle}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTitle(null)}
                className="p-2 rounded-2xl bg-slate-900/[0.05] hover:bg-slate-900/[0.08] text-[#0B1020] cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="w-full max-h-72 aspect-[16/9] overflow-hidden rounded-2xl border border-slate-200/85 bg-white/75">
              <EntityImage
                src={wiki?.thumbnailUrl ?? selectedThumb}
                kind="figure"
                alt={selectedTitle}
                seed={`mfig-${selectedTitle}`}
                className="w-full h-full object-cover"
              />
            </div>

            <p className="text-sm text-slate-800 leading-relaxed">{selectedSummary}</p>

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
          </div>
        </div>
      )}
    </div>
  );
}
