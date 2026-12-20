import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Camera, ExternalLink, Search } from 'lucide-react';
import type { CameraDTO } from '../../shared/contracts.ts';
import { CAMERA_CATEGORIES } from '../../shared/contracts.ts';
import { api } from '../lib/api.ts';
import { useApp } from '../context/AuthContext.tsx';
import { UI_COPY, formatNumber, formatRegionLabel, formatStatusLabel } from '../lib/i18n.ts';
import { BuiltInCameraViewer } from '../components/BuiltInCameraViewer.tsx';
import { EntityImage, dedupeMediaUrls } from '../lib/domainArt.ts';

function detectCameraRegion(cam: CameraDTO): string {
  const hay = `${cam.name} ${cam.publisher} ${cam.coverage}`.toLowerCase();
  if (
    hay.includes('türkiye') ||
    hay.includes('turkey') ||
    hay.includes('istanbul') ||
    hay.includes('i̇stanbul') ||
    hay.includes('ankara') ||
    hay.includes('izmir') ||
    hay.includes('antalya') ||
    hay.includes('kapadokya') ||
    hay.includes('cappadocia') ||
    hay.includes('bodrum') ||
    hay.includes('alanya') ||
    hay.includes('trabzon') ||
    hay.includes('bursa') ||
    hay.includes('uzungöl') ||
    hay.includes('göreme') ||
    hay.includes('ibb') ||
    hay.includes('bosphorus') ||
    hay.includes('galata') ||
    hay.includes('taksim') ||
    hay.includes('kadıköy') ||
    hay.includes('ortaköy')
  ) {
    return 'Türkiye';
  }
  const { latitude: lat, longitude: lng } = cam;
  if (lng < -30) return 'Americas';
  if (lat > 34 && lng >= -25 && lng <= 40) return 'Europe';
  if (lat < 35 && lng >= -20 && lng <= 55 && lat > 12) return 'MENA';
  if (lat <= 12 && lng >= -20 && lng <= 55) return 'Africa';
  if (lng > 110 && lat < -10) return 'Oceania';
  return 'Asia';
}

const REGION_FILTERS = ['ALL', 'Europe', 'Asia', 'Americas', 'MENA', 'Africa', 'Oceania', 'Türkiye'];

export function CamerasPage() {
  const { lang } = useApp();
  const isTr = lang === 'tr';
  const t = UI_COPY[lang];
  const [searchParams] = useSearchParams();
  const requestedCam = searchParams.get('cam');
  const viewerAnchorRef = useRef<HTMLDivElement | null>(null);

  const [cameras, setCameras] = useState<CameraDTO[]>([]);
  const [category, setCategory] = useState('');
  const [region, setRegion] = useState('ALL');
  const [search, setSearch] = useState('');
  const [activeCameraId, setActiveCameraId] = useState<string | null>(requestedCam);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    api
      .listCameras(category || undefined)
      .then((res) => {
        setCameras(dedupeMediaUrls(res.cameras));
        setActiveCameraId((prev) => {
          if (requestedCam && res.cameras.some((c) => c.id === requestedCam)) return requestedCam;
          if (prev && res.cameras.some((c) => c.id === prev)) return prev;
          return res.cameras[0]?.id ?? null;
        });
        setError(null);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load cameras.'))
      .finally(() => setLoading(false));
  }, [category, requestedCam]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cameras.filter((c) => {
      if (region !== 'ALL' && detectCameraRegion(c) !== region) return false;
      if (q) {
        const hay = `${c.name} ${c.publisher} ${c.coverage}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [cameras, region, search]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 pb-12 space-y-6">
      <section className="glass-panel rounded-[2rem] px-6 sm:px-8 py-8 space-y-2.5">
        <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#1D4ED8] flex items-center gap-2">
          <Camera className="w-3.5 h-3.5" />
          {formatNumber(cameras.length, lang)} {t.cameras}
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#0B1020]">
          {t.camerasTitle}
        </h1>
        <p className="text-sm text-slate-600 max-w-2xl leading-relaxed">
          {t.camerasSubtitle}
        </p>
      </section>

      <div ref={viewerAnchorRef} className="scroll-mt-24">
        {!loading && !error && (
          <BuiltInCameraViewer
            cameras={filtered.length > 0 ? filtered : cameras}
            activeCameraId={activeCameraId}
            onSelectCamera={setActiveCameraId}
          />
        )}
      </div>

      <div className="glass-panel rounded-3xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {REGION_FILTERS.map((r) => (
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
                {r === 'ALL' ? `${t.all} (${formatNumber(cameras.length, lang)})` : formatRegionLabel(r, lang)}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-500 absolute start-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.newsSearchPlaceholder}
              className="w-full h-9 ps-9 pe-3 glass-input rounded-2xl text-xs placeholder:text-slate-500"
            />
          </div>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pt-2 border-t border-slate-200/85">
          <button
            type="button"
            onClick={() => setCategory('')}
            className={`px-3 py-1 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              category === '' ? 'bg-sky-400/20 text-blue-700 border border-sky-400/30' : 'text-slate-500 hover:text-white'
            }`}
          >
            {t.allCategories}
          </button>
          {CAMERA_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                category === cat ? 'bg-sky-400/20 text-blue-700 border border-sky-400/30' : 'text-slate-500 hover:text-white'
              }`}
            >
              {formatStatusLabel(cat)}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="glass-panel rounded-3xl p-4 border-red-400/30 text-sm text-red-200">{error}</div>
      )}

      {!loading && !error && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((cam) => {
            const isActive = cam.id === activeCameraId;
            const reg = detectCameraRegion(cam);
            return (
              <article
                key={cam.id}
                className={`group glass-card rounded-3xl overflow-hidden flex flex-col justify-between ${
                  isActive ? 'border-sky-400/60 bg-slate-900/[0.05]' : ''
                }`}
              >
                <div>
                  <div className="aspect-[16/8] w-full overflow-hidden bg-white/75 border-b border-slate-200/85">
                    <EntityImage
                      src={cam.thumbnailUrl}
                      kind="camera"
                      alt={cam.name}
                      seed={`cam-${cam.id}`}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                    />
                  </div>
                  <div className="p-5 pb-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                      <span className="text-[#1D4ED8]">{formatRegionLabel(reg, lang)}</span>
                      <span className="text-slate-500">{formatStatusLabel(cam.category, lang)}</span>
                    </div>
                    <h2 className="font-display text-base font-semibold text-[#0B1020] leading-snug">
                      {cam.name}
                    </h2>
                    <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">{cam.coverage}</p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 mx-5 mb-5 pt-3 border-t border-slate-200/85 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveCameraId(cam.id);
                      viewerAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                    className={`font-medium cursor-pointer ${
                      isActive ? 'text-[#1D4ED8]' : 'text-slate-800 hover:text-[#0B1020]'
                    }`}
                  >
                    {isActive ? t.done : t.explore}
                  </button>
                  <div className="flex items-center gap-3">
                    {cam.locationId && (
                      <Link to={`/locations/${cam.locationId}`} className="text-slate-500 hover:text-[#0B1020]">
                        {t.openDossier}
                      </Link>
                    )}
                    <a
                      href={cam.viewerPageUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="text-[#1D4ED8] inline-flex items-center gap-1 hover:underline"
                    >
                      {t.openOfficialPage} <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
