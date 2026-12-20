import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Compass, Map as MapIcon, MapPin, Radar, Search } from 'lucide-react';
import { api, type GlobalStateDTO } from '../lib/api.ts';
import { useApp } from '../context/AuthContext.tsx';
import { UI_COPY, formatNumber, formatRegionLabel } from '../lib/i18n.ts';
import { EXTRA_COPY } from '../lib/extraCopy.ts';
import { SearchLoadingScreen } from '../components/SearchLoadingScreen.tsx';
import { EntityImage, dedupeMediaUrls } from '../lib/domainArt.ts';

const PAGE_SIZE = 96;
const REGIONS = ['ALL', 'Türkiye', 'Europe', 'MENA', 'Asia', 'Americas', 'Africa', 'Oceania'] as const;

export function ProvincesPage() {
  const { lang } = useApp();
  const t = UI_COPY[lang];
  const extra = EXTRA_COPY[lang];

  const [items, setItems] = useState<GlobalStateDTO[]>([]);
  const [total, setTotal] = useState(0);
  const [region, setRegion] = useState<string>('ALL');
  const [q, setQ] = useState('');
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setOffset(0);
    const timer = window.setTimeout(() => {
      api
        .worldProvinces({
          region: region === 'ALL' ? undefined : region,
          q: q.trim() || undefined,
          limit: PAGE_SIZE,
          offset: 0,
        })
        .then((res) => {
          if (!alive) return;
          setItems(dedupeMediaUrls(res.items));
          setTotal(res.total);
          setOffset(res.items.length);
        })
        .catch(() => {
          if (alive) {
            setItems([]);
            setTotal(0);
          }
        })
        .finally(() => {
          if (alive) setLoading(false);
        });
    }, 150);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [region, q]);

  const handleLoadMore = async () => {
    setLoadingMore(true);
    try {
      const res = await api.worldProvinces({
        region: region === 'ALL' ? undefined : region,
        q: q.trim() || undefined,
        limit: PAGE_SIZE,
        offset,
      });
      setItems((prev) => dedupeMediaUrls([...prev, ...res.items]));
      setOffset((prev) => prev + res.items.length);
      setTotal(res.total);
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 space-y-6 pb-8">
      <header className="glass-panel rounded-[2rem] p-6 sm:p-9 space-y-5">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#1D4ED8] inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5" />
              {extra.navProvinces}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#0B1020] tracking-tight">
              {extra.provincesTitle}
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">{extra.provincesDeck}</p>
          </div>
          <div className="font-mono text-xs text-slate-600 tabular-nums shrink-0">
            {formatNumber(items.length, lang)} / {formatNumber(total, lang)}
          </div>
        </div>

        <div className="relative max-w-xl">
          <Search className="w-4 h-4 text-slate-500 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={extra.provincesPlaceholder}
            className="w-full h-11 ps-10 pe-4 glass-input rounded-2xl text-sm placeholder:text-slate-500"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {REGIONS.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRegion(r)}
              className={`px-3.5 py-1.5 rounded-2xl text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                region === r
                  ? 'bg-white text-[#0B1220] border-white'
                  : 'bg-slate-900/[0.05] text-slate-600 border-slate-200/85 hover:bg-slate-900/[0.05]'
              }`}
            >
              {r === 'ALL' ? t.all : formatRegionLabel(r, lang)}
            </button>
          ))}
        </div>
      </header>

      {loading && <SearchLoadingScreen query={q} compact />}

      {!loading && items.length === 0 && (
        <div className="glass-panel rounded-3xl p-12 text-center text-sm text-slate-600">
          {extra.noProvincesFound}
        </div>
      )}

      {!loading && items.length > 0 && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {items.map((st) => (
              <div
                key={`${st.countryCode}-${st.isoCode}-${st.name}`}
                className="group glass-card rounded-3xl overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="aspect-[16/8] w-full overflow-hidden bg-white/75 border-b border-slate-200/85">
                    <EntityImage
                      src={st.thumbnailUrl}
                      kind="district"
                      alt={`${st.name}, ${st.countryName}`}
                      seed={`prov-${st.countryCode}-${st.isoCode}-${st.name}`}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                    />
                  </div>
                  <div className="p-5 pb-3 space-y-1.5 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-[#1D4ED8] truncate">
                        {formatRegionLabel(st.region, lang)}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
                        {formatNumber(st.cityCount, lang)} {extra.districtsCountLabel}
                      </span>
                    </div>
                    <h2 className="font-display text-lg font-semibold text-[#0B1020] truncate">{st.name}</h2>
                    <p className="text-xs text-slate-500 truncate">
                      {st.countryName} · {st.countryCode}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 px-5 pb-5 pt-1">
                  <Link
                    to={`/places/explore?q=${encodeURIComponent(`${st.name} ${st.countryName}`)}&lat=${st.lat}&lng=${st.lng}`}
                    className="glass-button-primary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium"
                  >
                    <Compass className="w-3.5 h-3.5" />
                    {extra.openExplore}
                  </Link>
                  <Link
                    to={`/scan?q=${encodeURIComponent(st.name)}`}
                    className="glass-button inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium"
                  >
                    <Radar className="w-3.5 h-3.5 text-[#1D4ED8]" />
                    {extra.browseDistricts}
                  </Link>
                  <Link
                    to={`/map`}
                    className="glass-button inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium"
                  >
                    <MapIcon className="w-3.5 h-3.5 text-slate-600" />
                    {extra.openOnMap}
                  </Link>
                </div>
              </div>
            ))}
          </div>

          {items.length < total && (
            <div className="flex justify-center pt-4">
              <button
                type="button"
                onClick={() => void handleLoadMore()}
                disabled={loadingMore}
                className="glass-button px-6 py-2.5 rounded-2xl text-xs font-semibold cursor-pointer"
              >
                {loadingMore ? t.searching : `${extra.loadMore} (${formatNumber(total - items.length, lang)})`}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
