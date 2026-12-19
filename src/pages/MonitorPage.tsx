import React, { useEffect, useState } from 'react';
import { Bookmark, ExternalLink, Newspaper, RefreshCw, Search } from 'lucide-react';
import { api, type WorldNewsItemDTO } from '../lib/api.ts';
import { useApp } from '../context/AuthContext.tsx';

const REGION_TABS = ['ALL', 'Global', 'Europe', 'MENA', 'Asia', 'Americas', 'Africa'];
const SAVED_KEY = 'heritagear_saved_news_v1';

export function MonitorPage() {
  const { lang } = useApp();
  const isTr = lang === 'tr';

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
      })
      .then((res) => {
        setItems(res.items);
        setSources(res.sources);
      })
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    const timer = window.setTimeout(loadNews, 180);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [region, q]);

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
          <p className="font-mono text-xs uppercase tracking-[0.14em] text-emerald-300 flex items-center gap-2">
            <Newspaper className="w-3.5 h-3.5" />
            {isTr ? 'Canlı Dünya Monitörü · Anahtarsız RSS' : 'Live World Monitor · Keyless RSS'}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-white">
            {isTr ? 'Küresel Gelişmeler' : 'Global News Desk'}
          </h1>
          <p className="text-sm text-slate-300 max-w-2xl">
            {sources.length > 0 ? sources.join(' · ') : 'BBC World · Al Jazeera · DW World'}
          </p>
        </div>

        <button
          type="button"
          onClick={loadNews}
          className="glass-btn-secondary inline-flex items-center gap-2 px-4 py-2 rounded-2xl text-xs font-medium cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          {isTr ? 'Yenile' : 'Refresh'}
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
                  : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/12'
              }`}
            >
              {r === 'ALL' ? (isTr ? 'Tümü' : 'All') : r}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setSavedOnly((v) => !v)}
            className={`px-3 py-1.5 rounded-2xl text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer border transition-colors inline-flex items-center gap-1 ${
              savedOnly
                ? 'bg-sky-400/25 text-sky-100 border-sky-300/40'
                : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/12'
            }`}
          >
            <Bookmark className="w-3 h-3" />
            {isTr ? `Kayıtlı (${savedIds.length})` : `Saved (${savedIds.length})`}
          </button>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={isTr ? 'Haber ara…' : 'Search headlines…'}
            className="w-full h-9 pl-9 pr-3 glass-input rounded-2xl text-xs placeholder:text-slate-400"
          />
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="glass-card rounded-3xl h-36 animate-pulse" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <div className="glass-panel rounded-3xl p-8 text-center text-sm text-slate-300">
          {isTr ? 'Bu filtrede haber bulunamadı.' : 'No stories match this filter.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {visible.map((item) => {
            const isSaved = savedIds.includes(item.id);
            return (
              <article
                key={item.id}
                className="glass-card rounded-3xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                    <span className="text-emerald-300">{item.source}</span>
                    <span className="text-slate-400">{item.region}</span>
                  </div>
                  <h2 className="font-display text-base font-semibold text-white leading-snug">
                    {item.title}
                  </h2>
                  {item.summary && (
                    <p className="text-xs text-slate-300/90 leading-relaxed line-clamp-3">
                      {item.summary}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/10 text-xs">
                  <button
                    type="button"
                    onClick={() => toggleSave(item.id)}
                    className={`inline-flex items-center gap-1 cursor-pointer ${
                      isSaved ? 'text-sky-300' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                    {isSaved ? (isTr ? 'Kaydedildi' : 'Saved') : (isTr ? 'Kaydet' : 'Save')}
                  </button>
                  <a
                    href={item.link}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="text-sky-300 inline-flex items-center gap-1 hover:underline"
                  >
                    {isTr ? 'Haberi Oku' : 'Read Story'} <ExternalLink className="w-3 h-3" />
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
