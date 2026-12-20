import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { CameraDTO, LocationSummaryDTO } from '../../shared/contracts.ts';
import { api } from '../lib/api.ts';
import { useApp } from '../context/AuthContext.tsx';
import { UI_COPY, formatNumber, formatRegionLabel } from '../lib/i18n.ts';
import { MapExplorer } from '../components/MapExplorer.tsx';
import { EntityImage, dedupeMediaUrls } from '../lib/domainArt.ts';

function getMacroRegion(region: string, country: string): string {
  if (country === 'Türkiye' || country === 'Turkey') return 'Türkiye';
  return region;
}

export function MapPage() {
  const { lang } = useApp();
  const t = UI_COPY[lang];
  const [locations, setLocations] = useState<LocationSummaryDTO[]>([]);
  const [cameras, setCameras] = useState<CameraDTO[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showCameras, setShowCameras] = useState(true);
  const [regionFilter, setRegionFilter] = useState('');

  useEffect(() => {
    Promise.all([api.listLocations({ lang }), api.listCameras()])
      .then(([l, c]) => {
        setLocations(dedupeMediaUrls(l.items));
        setCameras(c.cameras);
      })
      .catch(() => undefined);
  }, [lang]);

  const regions = useMemo(
    () => [...new Set(locations.map((l) => getMacroRegion(l.region, l.country)))].sort(),
    [locations],
  );
  const filtered = useMemo(
    () => locations.filter((l) => !regionFilter || getMacroRegion(l.region, l.country) === regionFilter),
    [locations, regionFilter],
  );

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-8 py-10 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200/85 pb-5">
        <div className="space-y-1.5">
          <p className="text-xs text-slate-500">
            {t.heroKicker}
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-medium text-[#0B1020]">
            {t.navMap}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <select
            aria-label={t.allRegions}
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
            className="h-9 px-2 bg-transparent border-b border-slate-200/85 text-xs text-[#0B1020] focus:border-sky-400/60 focus:outline-none"
          >
            <option value="">{t.allRegions}</option>
            {regions.map((r) => (
              <option key={r} value={r}>{formatRegionLabel(r, lang)}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setShowCameras((v) => !v)}
            className={`h-9 px-3.5 text-xs font-medium rounded-xl border cursor-pointer transition-colors ${
              showCameras
                ? 'bg-slate-900/[0.05] text-[#FFFFFF] border-[#0F172A]'
                : 'bg-transparent text-slate-600 border-slate-200/85 hover:border-[#0F172A]'
            }`}
          >
            {t.cameras}: {showCameras ? 'ON' : 'OFF'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8">
          <MapExplorer
            locations={filtered}
            cameras={cameras}
            selectedId={selectedId}
            onSelect={(l) => setSelectedId(l.id)}
            showCameras={showCameras}
          />
        </div>

        <aside className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-slate-200/85 lg:pl-6">
          <div className="pb-3 border-b border-slate-200/85 text-xs text-slate-600 flex justify-between">
            <span className="font-medium text-[#0B1020]">{t.monuments}</span>
            <span className="font-mono tabular-nums">{formatNumber(filtered.length, lang)}</span>
          </div>
          <div className="max-h-[540px] overflow-y-auto divide-y divide-slate-200/80">
            {filtered.map((loc) => (
              <div
                key={loc.id}
                onClick={() => setSelectedId(loc.id)}
                className={`py-3 px-2.5 flex items-center gap-3 cursor-pointer transition-colors ${
                  selectedId === loc.id ? 'bg-white/[0.08]' : 'hover:bg-white/[0.05]'
                }`}
              >
                <EntityImage
                  src={loc.thumbnailUrl}
                  kind="monument"
                  alt={loc.localizedName}
                  seed={`map-${loc.id}`}
                  className="w-12 h-12 rounded-xl object-cover shrink-0 border border-slate-200/85"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="font-display text-base font-medium text-[#0B1020] truncate">{loc.localizedName}</p>
                    <span className="text-[11px] text-slate-500 shrink-0">{loc.country}</span>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5 tabular-nums truncate">
                    {loc.city} · {loc.constructionDateText}
                  </p>
                  <Link
                    to={`/locations/${loc.slug}`}
                    className="inline-block mt-1 text-xs font-medium text-[#1D4ED8] hover:underline"
                  >
                    {t.openDossier} →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
