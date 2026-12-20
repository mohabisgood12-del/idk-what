import React, { useEffect, useState } from 'react';
import { Bookmark, ExternalLink, Newspaper, RefreshCw, Search } from 'lucide-react';
import { api, type WorldNewsItemDTO } from '../lib/api.ts';
import { useApp } from '../context/AuthContext.tsx';
import { UI_COPY, formatRegionLabel } from '../lib/i18n.ts';
import { SearchLoadingScreen } from '../components/SearchLoadingScreen.tsx';
import { EntityImage, dedupeMediaUrls } from '../lib/domainArt.ts';

const REGION_TABS = ['ALL', 'Global', 'Europe', 'MENA', 'Asia', 'Americas', 'Africa'];
const SAVED_KEY = 'heritagear_saved_news_v1';

export function MonitorPage() {
  const { lang } = useApp();
  const t = UI_COPY[lang];

  const [items, setItems] = useState<WorldNewsItemDTO[]>([]);
  const [sources, setSources] = useState<string[]>([]);
  const [region, setRegion] = useState('ALL');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [savedOnly, setSavedOnly] = useState(false);
  const [savedIds, setSavedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(SAVED_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const loadNews = () => {
    setLoading(true);
    api
      .monitorNews({
        q: q.trim() || undefined,
        region: region === 'ALL' ? undefined : region,
        lang,
      })
      .then((res) => {
        setItems(dedupeMediaUrls(res.items));
        setSources(res.sources);
      })
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    const timer = window.setTimeout(loadNews, 180);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [region, q, lang]);

  const toggleSave = (id: string) => {
    setSavedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem(SAVED_KEY, JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
      return next;
    });
  };

  const visible = savedOnly ? items.filter((i) => savedIds.includes(i.id)) : items;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 pb-14 space-y-6">
      <section className="glass-panel rounded-[2rem] px-6 sm:px-8 py-8 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
          <p className="font-mono text-xs uppercase tracking-[0.14em] text-emerald-700 flex items-center gap-2">
            <Newspaper className="w-3.5 h-3.5" />
            {t.newsKicker}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#0B1020]">
            {t.newsTitle}
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            {sources.length > 0 ? sources.join(' · ') : 'BBC World · Al Jazeera · DW World'}
          </p>
        </div>

        <button
          type="button"
          onClick={loadNews}
          className="glass-button inline-flex items-center gap-2 px-4 py-2 rounded-2xl text-xs font-medium cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          {t.refresh}
        </button>
      </section>

      <div className="glass-panel rounded-3xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {REGION_TABS.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => {
                setSavedOnly(false);
                setRegion(r);
              }}
              className={`px-3 py-1.5 rounded-2xl text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                region === r && !savedOnly
                  ? 'bg-white text-[#0B1220] border-white'
                  : 'bg-slate-900/[0.05] text-slate-600 border-slate-200/85 hover:bg-slate-900/[0.05]'
              }`}
            >
              {r === 'ALL' ? t.all : formatRegionLabel(r, lang)}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setSavedOnly((v) => !v)}
            className={`px-3 py-1.5 rounded-2xl text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer border transition-colors inline-flex items-center gap-1 ${
              savedOnly
                ? 'bg-sky-400/25 text-blue-800 border-sky-300/40'
                : 'bg-slate-900/[0.05] text-slate-600 border-slate-200/85 hover:bg-slate-900/[0.05]'
            }`}
          >
            <Bookmark className="w-3 h-3" />
            {`${t.saved} (${savedIds.length})`}
          </button>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-500 absolute start-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t.newsSearchPlaceholder}
            className="w-full h-9 ps-9 pe-3 glass-input rounded-2xl text-xs placeholder:text-slate-500"
          />
        </div>
      </div>

      {loading ? (
        <SearchLoadingScreen query={q} compact />
      ) : visible.length === 0 ? (
        <div className="glass-panel rounded-3xl p-8 text-center text-sm text-slate-600">
          {t.noNews}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {visible.map((item) => {
            const isSaved = savedIds.includes(item.id);
            return (
              <article
                key={item.id}
                className="group glass-card rounded-3xl overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="aspect-[16/8] w-full overflow-hidden bg-white/75 border-b border-slate-200/85">
                    <EntityImage
                      src={item.thumbnailUrl}
                      kind="era"
                      alt={item.title}
                      seed={`news-${item.id}`}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                    />
                  </div>
                  <div className="p-5 pb-3 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                      <span className="text-emerald-700">{item.source}</span>
                      <span className="text-slate-500">{formatRegionLabel(item.region, lang)}</span>
                    </div>
                    <h2 className="font-display text-base font-semibold text-[#0B1020] leading-snug">
                      {item.title}
                    </h2>
                    {item.summary && (
                      <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                        {item.summary}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 mx-5 mb-5 pt-3 border-t border-slate-200/85 text-xs">
                  <button
                    type="button"
                    onClick={() => toggleSave(item.id)}
                    className={`inline-flex items-center gap-1 cursor-pointer ${
                      isSaved ? 'text-[#1D4ED8]' : 'text-slate-500 hover:text-[#0B1020]'
                    }`}
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                    {isSaved ? t.savedLabel : t.save}
                  </button>
                  <a
                    href={item.link}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="text-[#1D4ED8] inline-flex items-center gap-1 hover:underline"
                  >
                    {t.readStory} <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
