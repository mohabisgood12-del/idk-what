import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { CameraDTO, LocationSummaryDTO } from '../../shared/contracts.ts';
import { api } from '../lib/api.ts';
import { useApp } from '../context/AuthContext.tsx';
import { MapExplorer } from '../components/MapExplorer.tsx';

function getMacroRegion(region: string, country: string): string {
  if (country === 'Türkiye' || country === 'Turkey') return 'Türkiye';
  return region;
}

export function MapPage() {
  const { lang } = useApp();
  const isTr = lang === 'tr';
  const [locations, setLocations] = useState<LocationSummaryDTO[]>([]);
  const [cameras, setCameras] = useState<CameraDTO[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showCameras, setShowCameras] = useState(true);
  const [regionFilter, setRegionFilter] = useState('');

  useEffect(() => {
    Promise.all([api.listLocations({ lang }), api.listCameras()]).then(([l, c]) => {
      setLocations(l.items);
      setCameras(c.cameras);
    });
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
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/12 pb-5">
        <div className="space-y-1.5">
          <p className="text-xs text-slate-400">
            {isTr ? 'Haritada herhangi bir noktaya tıklayıp ilçeyi tarayın' : 'Click any point on the map to scan its district'}
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-medium text-slate-100">
            {isTr ? 'Dünya Miras Haritası' : 'World Heritage Map'}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <select
            aria-label="Filter region"
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
            className="h-9 px-2 bg-transparent border-b border-white/15 text-xs text-slate-100 focus:border-sky-400/60 focus:outline-none"
          >
            <option value="">{isTr ? 'Tüm bölgeler' : 'All regions'}</option>
            {regions.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setShowCameras((v) => !v)}
            className={`h-9 px-3.5 text-xs font-medium rounded-xl border cursor-pointer transition-colors ${
              showCameras
                ? 'bg-white/15 text-[#FFFFFF] border-[#0F172A]'
                : 'bg-transparent text-slate-300 border-white/15 hover:border-[#0F172A]'
            }`}
          >
            {showCameras ? (isTr ? 'Kameralar: Açık' : 'Cameras: On') : (isTr ? 'Kameralar: Kapalı' : 'Cameras: Off')}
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

        <aside className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-white/12 lg:pl-6">
          <div className="pb-3 border-b border-white/12 text-xs text-slate-300 flex justify-between">
            <span className="font-medium text-slate-100">{isTr ? 'Görünümdeki eserler' : 'Monuments in view'}</span>
            <span className="font-mono tabular-nums">{filtered.length}</span>
          </div>
          <div className="max-h-[540px] overflow-y-auto divide-y divide-white/10">
            {filtered.map((loc) => (
              <div
                key={loc.id}
                onClick={() => setSelectedId(loc.id)}
                className={`py-3.5 px-2 cursor-pointer transition-colors ${
                  selectedId === loc.id ? 'bg-white/[0.05]' : 'hover:bg-white/[0.05]'
                }`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <p className="font-display text-lg font-medium text-slate-100">{loc.localizedName}</p>
                  <span className="text-[11px] text-slate-400 shrink-0">{loc.country}</span>
                </div>
                <p className="text-xs text-slate-300 mt-0.5 tabular-nums">
                  {loc.city} · {loc.constructionDateText}
                </p>
                <Link
                  to={`/locations/${loc.slug}`}
                  className="inline-block mt-1 text-xs font-medium text-sky-300 hover:underline"
                >
                  {isTr ? 'Dosyayı aç →' : 'Open dossier →'}
                </Link>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
