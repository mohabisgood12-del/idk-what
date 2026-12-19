import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Camera, ExternalLink, Search } from 'lucide-react';
import type { CameraDTO } from '../../shared/contracts.ts';
import { CAMERA_CATEGORIES } from '../../shared/contracts.ts';
import { api } from '../lib/api.ts';
import { useApp } from '../context/AuthContext.tsx';
import { UI_COPY, formatStatusLabel } from '../lib/i18n.ts';
import { BuiltInCameraViewer } from '../components/BuiltInCameraViewer.tsx';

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
        setCameras(res.cameras);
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
        <p className="font-mono text-xs uppercase tracking-[0.14em] text-sky-300 flex items-center gap-2">
          <Camera className="w-3.5 h-3.5" />
          {isTr ? `${cameras.length} Global Kamera İstasyonu` : `${cameras.length} Global Camera Stations`}
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-white">
          {t.camerasTitle}
        </h1>
        <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
          {isTr
            ? `6 kıtadan ve Türkiye'den ${cameras.length} anıt ve şehir kamerası, canlı hava telemetrisi ve yerleşik AR kamera görünümü.`
            : `${cameras.length} public landmark and cityscape cameras across 6 continents and Türkiye with live weather telemetry and AR camera mode.`}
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
                    : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/12'
                }`}
              >
                {r === 'ALL' ? (isTr ? `Tümü (${cameras.length})` : `All (${cameras.length})`) : r}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isTr ? 'Şehir veya kamera ara…' : 'Search city or camera…'}
              className="w-full h-9 pl-9 pr-3 glass-input rounded-2xl text-xs placeholder:text-slate-400"
            />
          </div>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pt-2 border-t border-white/10">
          <button
            type="button"
            onClick={() => setCategory('')}
            className={`px-3 py-1 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              category === '' ? 'bg-sky-400/20 text-sky-200 border border-sky-400/30' : 'text-slate-400 hover:text-white'
            }`}
          >
            {isTr ? 'Tüm türler' : 'All types'}
          </button>
          {CAMERA_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                category === cat ? 'bg-sky-400/20 text-sky-200 border border-sky-400/30' : 'text-slate-400 hover:text-white'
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
                className={`glass-card rounded-3xl p-5 flex flex-col justify-between gap-4 ${
                  isActive ? 'border-sky-400/60 bg-white/10' : ''
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                    <span className="text-sky-300">{reg}</span>
                    <span className="text-slate-400">{formatStatusLabel(cam.category)}</span>
                  </div>
                  <h2 className="font-display text-base font-semibold text-white leading-snug">
                    {cam.name}
                  </h2>
                  <p className="text-xs text-slate-300/85 leading-relaxed line-clamp-2">{cam.coverage}</p>
                </div>

                <div className="flex items-center justify-between gap-3 pt-3 border-t border-white/10 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveCameraId(cam.id);
                      viewerAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                    className={`font-medium cursor-pointer ${
                      isActive ? 'text-sky-300' : 'text-slate-200 hover:text-white'
                    }`}
                  >
                    {isActive ? (isTr ? 'Yukarıda açık' : 'Active above') : (isTr ? 'Aç →' : 'Open →')}
                  </button>
                  <div className="flex items-center gap-3">
                    {cam.locationId && (
                      <Link to={`/locations/${cam.locationId}`} className="text-slate-400 hover:text-white">
                        {isTr ? 'Dosya' : 'Dossier'}
                      </Link>
                    )}
                    <a
                      href={cam.viewerPageUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="text-sky-300 inline-flex items-center gap-1 hover:underline"
                    >
                      Portal <ExternalLink className="w-3 h-3" />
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
