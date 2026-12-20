import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, BookOpen, ExternalLink, Search, Sparkles, X } from 'lucide-react';
import { api, type ChronosWikiDTO, type WikiSearchHitDTO } from '../lib/api.ts';
import { useApp } from '../context/AuthContext.tsx';
import { UI_COPY } from '../lib/i18n.ts';
import { EXTRA_COPY, TOPIC_SLUGS, type TopicSlug } from '../lib/extraCopy.ts';
import { SearchLoadingScreen } from '../components/SearchLoadingScreen.tsx';

function isValidTopicSlug(value: string | undefined): value is TopicSlug {
  return Boolean(value && (TOPIC_SLUGS as readonly string[]).includes(value));
}

export function TopicCategoryPage() {
  const { slug: rawSlug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { lang } = useApp();
  const t = UI_COPY[lang];
  const extra = EXTRA_COPY[lang];

  const slug: TopicSlug = isValidTopicSlug(rawSlug) ? rawSlug : 'architecture';

  const [items, setItems] = useState<WikiSearchHitDTO[]>([]);
  const [query, setQuery] = useState('');
  const [activeQuery, setActiveQuery] = useState('');
  const [loading, setLoading] = useState(true);

  const [selectedTitle, setSelectedTitle] = useState<string | null>(null);
  const [article, setArticle] = useState<ChronosWikiDTO | null>(null);
  const [articleLoading, setArticleLoading] = useState(false);

  useEffect(() => {
    setQuery('');
    setActiveQuery('');
  }, [slug]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    api
      .exploreTopicCategory(slug, lang, activeQuery || undefined)
      .then((res) => {
        if (alive) setItems(res.items);
      })
      .catch(() => {
        if (alive) setItems([]);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [slug, lang, activeQuery]);

  const openArticle = async (title: string) => {
    setSelectedTitle(title);
    setArticle(null);
    setArticleLoading(true);
    try {
      const res = await api.chronosWiki(title, lang);
      setArticle(res.article);
    } catch {
      setArticle(null);
    } finally {
      setArticleLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setActiveQuery(query.trim());
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 space-y-6 pb-8">
      <header className="glass-panel rounded-[2rem] p-6 sm:p-9 space-y-5">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2">
            <Link
              to="/categories"
              className="font-mono text-xs uppercase tracking-[0.14em] text-sky-300 hover:text-white inline-flex items-center gap-1"
            >
              {extra.navCategories} / {extra.topics[slug]}
            </Link>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-white tracking-tight">
              {extra.topics[slug]}
            </h1>
            <p className="text-xs text-slate-400">{extra.liveTopicSource}</p>
          </div>

          <form onSubmit={handleSubmit} className="flex items-center gap-2 glass-input rounded-2xl p-1.5 w-full md:w-96">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={extra.topicSearchPlaceholder}
                className="w-full h-9 ps-9 pe-2 bg-transparent text-sm text-white placeholder:text-slate-400 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="glass-btn-primary px-4 h-9 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
            >
              {t.search}
            </button>
          </form>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {TOPIC_SLUGS.map((itemSlug) => (
            <button
              key={itemSlug}
              type="button"
              onClick={() => navigate(`/collections/${itemSlug}`)}
              className={`px-3.5 py-1.5 rounded-2xl text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                itemSlug === slug
                  ? 'bg-white text-[#0B1220] border-white'
                  : 'bg-white/5 text-slate-300 border-white/12 hover:bg-white/10'
              }`}
            >
              {extra.topics[itemSlug]}
            </button>
          ))}
        </div>
      </header>

      {loading && <SearchLoadingScreen query={activeQuery || extra.topics[slug]} />}

      {!loading && items.length === 0 && (
        <div className="glass-panel rounded-3xl p-12 text-center text-sm text-slate-300 space-y-3">
          <p>{extra.noTopicResults}</p>
          <Link
            to={`/research?q=${encodeURIComponent(activeQuery || extra.topics[slug])}`}
            className="glass-btn-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl text-xs font-semibold"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {t.navResearch}
          </Link>
        </div>
      )}

      {!loading && items.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((hit) => (
            <article
              key={`${hit.lang}-${hit.title}`}
              className="glass-card rounded-3xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <h2 className="font-display text-lg font-semibold text-white leading-snug">
                  {hit.title}
                </h2>
                <p className="text-xs text-slate-300/90 leading-relaxed line-clamp-3">
                  {hit.snippet}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => void openArticle(hit.title)}
                  className="glass-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  {extra.readArticle}
                </button>
                <a
                  href={hit.url}
                  target="_blank"
                  rel="noreferrer"
                  className="glass-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  {extra.openWikipedia}
                </a>
                <Link
                  to={`/research?q=${encodeURIComponent(hit.title)}`}
                  className="ms-auto text-xs text-sky-300 hover:text-white inline-flex items-center gap-1"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}

      {selectedTitle && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-md p-4"
          onClick={() => setSelectedTitle(null)}
        >
          <div
            className="glass-nav rounded-3xl max-w-2xl w-full max-h-[82vh] overflow-y-auto p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <h2 className="font-display text-2xl font-semibold text-white">{selectedTitle}</h2>
              <button
                type="button"
                onClick={() => setSelectedTitle(null)}
                className="p-2 rounded-xl bg-white/8 hover:bg-white/15 text-slate-300 hover:text-white cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {articleLoading && <p className="text-sm text-slate-400 py-8 text-center">{t.searching}</p>}
            {!articleLoading && article && (
              <div className="space-y-4">
                {article.thumbnailUrl && (
                  <img
                    src={article.thumbnailUrl}
                    alt={article.title}
                    className="w-full max-h-72 object-cover rounded-2xl border border-white/10"
                  />
                )}
                <p className="text-sm text-slate-200 leading-relaxed whitespace-pre-line">
                  {article.extract}
                </p>
                {article.url && (
                  <a
                    href={article.url}
                    target="_blank"
                    rel="noreferrer"
                    className="glass-btn-primary inline-flex items-center gap-2 px-4 py-2 rounded-2xl text-xs font-semibold"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    {extra.openWikipedia}
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
