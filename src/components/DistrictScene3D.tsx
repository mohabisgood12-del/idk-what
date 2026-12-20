import React, { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Compass, Layers, Maximize2, Minimize2, Play, Pause, RotateCcw } from 'lucide-react';
import type { WorldPlaceDossierDTO } from '../lib/api.ts';

type SceneMode = 'city3d' | 'satellite3d' | 'dark3d' | 'osmFallback';

interface FocusTarget {
  lat: number;
  lng: number;
  title?: string;
  key: number;
}

interface DistrictScene3DProps {
  lat: number;
  lng: number;
  placeName: string;
  isDay?: boolean;
  isTr?: boolean;
  nearbySites?: WorldPlaceDossierDTO['nearbySites'];
  focusTarget?: FocusTarget | null;
}

const TERRARIUM_SOURCE = {
  type: 'raster-dem' as const,
  tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
  tileSize: 256,
  maxzoom: 15,
  encoding: 'terrarium' as const,
};

const OPENMAPTILES_SOURCE = {
  type: 'vector' as const,
  url: 'https://tiles.openfreemap.org/planet',
};

const OSM_FALLBACK_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      attribution: '© OpenStreetMap contributors',
      maxzoom: 19,
    },
  },
  layers: [
    {
      id: 'osm-base',
      type: 'raster',
      source: 'osm',
      minzoom: 0,
      maxzoom: 19,
    },
  ],
};

const SATELLITE_3D_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    satellite: {
      type: 'raster',
      tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
      tileSize: 256,
      attribution: '© Esri, Maxar, Earthstar Geographics',
      maxzoom: 19,
    },
  },
  layers: [
    {
      id: 'satellite-base',
      type: 'raster',
      source: 'satellite',
      minzoom: 0,
      maxzoom: 19,
      paint: { 'raster-fade-duration': 0 },
    },
  ],
};

function enhanceLibertyOrDark(map: maplibregl.Map, mode: SceneMode, isDay: boolean) {
  if (mode === 'osmFallback') return;
  // Delay heavy DEM terrain + 3D extrusion slightly so base tiles paint instantaneously first
  window.setTimeout(() => {
    try {
      if (!map.getStyle()) return;
      if (!map.getSource('terrain')) {
        map.addSource('terrain', TERRARIUM_SOURCE);
      }
      map.setTerrain({ source: 'terrain', exaggeration: 1.25 });
    } catch {
      // Terrain optional if WebGL lacks float texture support
    }

    if (mode === 'satellite3d') {
      try {
        if (!map.getSource('openmaptiles')) {
          map.addSource('openmaptiles', OPENMAPTILES_SOURCE);
        }
        if (!map.getLayer('buildings-3d-overlay')) {
          map.addLayer({
            id: 'buildings-3d-overlay',
            type: 'fill-extrusion',
            source: 'openmaptiles',
            'source-layer': 'building',
            minzoom: 14,
            filter: ['!', ['has', 'hide_3d']],
            paint: {
              'fill-extrusion-color': [
                'interpolate',
                ['linear'],
                ['coalesce', ['get', 'render_height'], 8],
                0, '#93c5fd',
                35, '#cbd5e1',
                90, '#e2e8f0',
              ],
              'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 6],
              'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
              'fill-extrusion-opacity': 0.45,
            },
          });
        }
      } catch {
        // Optional 3D overlay
      }
    } else if (mode === 'city3d') {
      try {
        if (map.getLayer('building-3d')) {
          map.setPaintProperty('building-3d', 'fill-extrusion-opacity', 0.88);
          map.setPaintProperty('building-3d', 'fill-extrusion-color', [
            'interpolate',
            ['linear'],
            ['coalesce', ['get', 'render_height'], 8],
            0, isDay ? '#cbd5e1' : '#64748b',
            25, isDay ? '#e2e8f0' : '#94a3b8',
            80, isDay ? '#f8fafc' : '#cbd5e1',
          ]);
        }
      } catch {
        // Optional building styling
      }
    } else if (mode === 'dark3d') {
      try {
        if (!map.getSource('openmaptiles')) {
          map.addSource('openmaptiles', OPENMAPTILES_SOURCE);
        }
        if (!map.getLayer('dark-buildings-3d')) {
          map.addLayer({
            id: 'dark-buildings-3d',
            type: 'fill-extrusion',
            source: 'openmaptiles',
            'source-layer': 'building',
            minzoom: 13.5,
            filter: ['!', ['has', 'hide_3d']],
            paint: {
              'fill-extrusion-color': [
                'interpolate',
                ['linear'],
                ['coalesce', ['get', 'render_height'], 8],
                0, '#1e293b',
                25, '#334155',
                70, '#38bdf8',
                140, '#bae6fd',
              ],
              'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 6],
              'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
              'fill-extrusion-opacity': 0.84,
            },
          });
        }
      } catch {
        // Ignore if vector source fails to attach
      }
    }

    try {
      map.setLight({
        anchor: 'viewport',
        color: isDay ? '#f8fafc' : '#bae6fd',
        intensity: isDay ? 0.55 : 0.42,
        position: [1.3, 210, 36],
      });
    } catch {
      // Optional light API
    }
  }, 150);
}

function getStyleForMode(mode: SceneMode): string | maplibregl.StyleSpecification {
  if (mode === 'osmFallback') return OSM_FALLBACK_STYLE;
  if (mode === 'satellite3d') return SATELLITE_3D_STYLE;
  if (mode === 'dark3d') return 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json';
  return 'https://tiles.openfreemap.org/styles/liberty';
}

function makeSafePopup(title: string, subtitle?: string, url?: string): maplibregl.Popup {
  const wrap = document.createElement('div');
  wrap.className = 'text-slate-900 space-y-1 p-0.5 max-w-[210px]';

  const heading = document.createElement('p');
  heading.className = 'text-xs font-semibold leading-snug';
  heading.textContent = title;
  wrap.appendChild(heading);

  if (subtitle) {
    const sub = document.createElement('p');
    sub.className = 'text-[11px] text-slate-600';
    sub.textContent = subtitle;
    wrap.appendChild(sub);
  }

  if (url && /^https?:\/\//i.test(url)) {
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noreferrer noopener';
    a.className = 'inline-block text-[11px] font-medium text-sky-700 hover:underline pt-0.5';
    a.textContent = 'Wikipedia →';
    wrap.appendChild(a);
  }

  return new maplibregl.Popup({ offset: 18, closeButton: true }).setDOMContent(wrap);
}

export function DistrictScene3D({
  lat,
  lng,
  placeName,
  isDay = true,
  isTr = true,
  nearbySites = [],
  focusTarget,
}: DistrictScene3DProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const orbitFrameRef = useRef<number | null>(null);
  const fallbackUsedRef = useRef(false);

  const [mode, setMode] = useState<SceneMode>('dark3d');
  const [orbiting, setOrbiting] = useState(false);
  const [tilted, setTilted] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const modeRef = useRef<SceneMode>(mode);
  const isDayRef = useRef(isDay);
  modeRef.current = mode;
  isDayRef.current = isDay;

  const stopOrbit = () => {
    if (orbitFrameRef.current !== null) {
      cancelAnimationFrame(orbitFrameRef.current);
      orbitFrameRef.current = null;
    }
    setOrbiting(false);
  };

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;
    fallbackUsedRef.current = false;
    setLoadError(null);

    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container: el,
        style: getStyleForMode(modeRef.current),
        center: [lng, lat],
        zoom: 15.1,
        pitch: 58,
        bearing: -24,
        maxPitch: 75,
        fadeDuration: 0,
        maxTileCacheSize: 200,
        refreshExpiredTiles: false,
        attributionControl: { compact: true },
      });
    } catch {
      setLoadError(isTr ? 'Bu cihazda 3B harita (WebGL) başlatılamadı.' : 'WebGL 3D map could not be initialized.');
      return undefined;
    }

    mapRef.current = map;
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');

    let styleLoaded = false;
    map.on('style.load', () => {
      styleLoaded = true;
      enhanceLibertyOrDark(map, modeRef.current, isDayRef.current);
      map.resize();
    });

    // If primary vector style JSON is slow, switch rapidly to fast OSM raster tiles
    const fallbackTimer = window.setTimeout(() => {
      if (!styleLoaded && !fallbackUsedRef.current) {
        fallbackUsedRef.current = true;
        try {
          map.setStyle(OSM_FALLBACK_STYLE);
        } catch {
          // ignore
        }
      }
    }, 3500);

    map.on('error', (ev) => {
      const msg = String((ev as { error?: { message?: string } })?.error?.message ?? '');
      // Ignore isolated tile 404s; only fallback if the style itself fails before initial load
      if (!styleLoaded && !fallbackUsedRef.current && /style|Failed to fetch/i.test(msg)) {
        fallbackUsedRef.current = true;
        try {
          map.setStyle(OSM_FALLBACK_STYLE);
        } catch {
          // ignore
        }
      }
    });

    const onUserInteract = () => stopOrbit();
    map.on('dragstart', onUserInteract);
    map.on('wheel', onUserInteract);
    map.on('touchstart', onUserInteract);

    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => map.resize()) : null;
    observer?.observe(el);

    return () => {
      window.clearTimeout(fallbackTimer);
      observer?.disconnect();
      stopOrbit();
      for (const m of markersRef.current) m.remove();
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
    };
    // Recreate cleanly when coordinates change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lat, lng]);

  // Switch style when user picks a mode button
  const mountedModeRef = useRef<SceneMode>(mode);
  useEffect(() => {
    if (mountedModeRef.current === mode) return;
    mountedModeRef.current = mode;
    const map = mapRef.current;
    if (!map) return;
    fallbackUsedRef.current = false;
    map.setStyle(getStyleForMode(mode));
    map.once('style.load', () => {
      enhanceLibertyOrDark(map, mode, isDayRef.current);
      map.resize();
    });
  }, [mode]);

  // Sync markers for district center & nearby Wikipedia landmarks
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    for (const m of markersRef.current) m.remove();
    markersRef.current = [];

    const centerEl = document.createElement('div');
    centerEl.className =
      'w-5 h-5 rounded-full bg-sky-400 border-2 border-white shadow-[0_0_20px_rgba(56,189,248,0.85)] cursor-pointer';
    const centerMarker = new maplibregl.Marker({ element: centerEl })
      .setLngLat([lng, lat])
      .setPopup(makeSafePopup(placeName, `${lat.toFixed(4)}, ${lng.toFixed(4)}`))
      .addTo(map);
    markersRef.current.push(centerMarker);

    for (const site of nearbySites) {
      if (!Number.isFinite(site.lat) || !Number.isFinite(site.lng)) continue;
      const pin = document.createElement('button');
      pin.type = 'button';
      pin.title = site.title;
      pin.className =
        'w-3.5 h-3.5 rounded-full bg-amber-300 border-2 border-slate-900 shadow-lg hover:scale-125 transition-transform cursor-pointer';
      pin.addEventListener('click', (ev) => {
        ev.stopPropagation();
        stopOrbit();
        map.flyTo({ center: [site.lng, site.lat], zoom: 16.2, pitch: 62, speed: 0.9 });
      });
      const distLabel = site.distanceM < 1000 ? `${site.distanceM} m` : `${(site.distanceM / 1000).toFixed(1)} km`;
      const marker = new maplibregl.Marker({ element: pin })
        .setLngLat([site.lng, site.lat])
        .setPopup(makeSafePopup(site.title, distLabel, site.url))
        .addTo(map);
      markersRef.current.push(marker);
    }
  }, [lat, lng, placeName, nearbySites]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusTarget) return;
    stopOrbit();
    map.flyTo({
      center: [focusTarget.lng, focusTarget.lat],
      zoom: 16.4,
      pitch: 64,
      bearing: 20,
      speed: 0.95,
    });
  }, [focusTarget]);

  useEffect(() => {
    const map = mapRef.current;
    if (!orbiting || !map) return;

    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      map.rotateTo((map.getBearing() + dt * 11) % 360, { duration: 0 });
      orbitFrameRef.current = requestAnimationFrame(tick);
    };
    orbitFrameRef.current = requestAnimationFrame(tick);

    return () => {
      if (orbitFrameRef.current !== null) {
        cancelAnimationFrame(orbitFrameRef.current);
        orbitFrameRef.current = null;
      }
    };
  }, [orbiting]);

  const handleToggleTilt = () => {
    const map = mapRef.current;
    if (!map) return;
    const next = !tilted;
    setTilted(next);
    map.easeTo({ pitch: next ? 58 : 0, duration: 600 });
  };

  const handleReset = () => {
    const map = mapRef.current;
    if (!map) return;
    stopOrbit();
    setTilted(true);
    map.flyTo({ center: [lng, lat], zoom: 15.1, pitch: 58, bearing: -24, speed: 1.0 });
  };

  const handleFullscreen = () => {
    const el = wrapperRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen?.().then(() => setFullscreen(true)).catch(() => undefined);
    } else {
      document.exitFullscreen?.().then(() => setFullscreen(false)).catch(() => undefined);
    }
  };

  useEffect(() => {
    const onFs = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  if (loadError) {
    return (
      <div className="glass-panel rounded-[2rem] h-[420px] flex flex-col items-center justify-center p-6 text-center gap-3">
        <p className="text-sm text-slate-800">{loadError}</p>
        <a
          href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=15/${lat}/${lng}`}
          target="_blank"
          rel="noreferrer noopener"
          className="glass-button-primary px-4 py-2 rounded-2xl text-xs font-semibold"
        >
          OpenStreetMap'te Aç →
        </a>
      </div>
    );
  }

  return (
    <div
      ref={wrapperRef}
      className="relative glass-panel rounded-[2rem] overflow-hidden h-[420px] sm:h-[520px] border border-slate-200/85"
    >
      <div ref={containerRef} className="w-full h-full" />

      <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-[#0B1220]/70 to-transparent" />

      <div className="absolute top-4 left-4 glass-nav rounded-2xl px-3.5 py-2 flex items-center gap-2.5 max-w-[60%]">
        <span className="w-2 h-2 rounded-full bg-sky-400 shadow-[0_0_8px_#38bdf8] shrink-0" />
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[#0B1020] truncate">{placeName}</p>
          <p className="font-mono text-[10px] text-slate-600 tabular-nums">
            {isTr ? '3B Binalar & Arazi · ' : '3D Buildings & Terrain · '}
            {lat.toFixed(4)}, {lng.toFixed(4)}
          </p>
        </div>
      </div>

      <div className="absolute top-4 right-4 flex items-center gap-1 glass-nav rounded-2xl p-1">
        <Layers className="w-3.5 h-3.5 text-slate-600 ml-1.5 mr-0.5 hidden sm:block" />
        {(
          [
            { id: 'dark3d', labelTr: 'Gece 3B', labelEn: 'Dark 3D' },
            { id: 'city3d', labelTr: '3B Şehir', labelEn: 'City 3D' },
            { id: 'satellite3d', labelTr: 'Uydu + 3B', labelEn: 'Sat 3D' },
          ] as { id: SceneMode; labelTr: string; labelEn: string }[]
        ).map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setMode(m.id)}
            className={`px-2.5 py-1 rounded-xl text-[11px] font-medium cursor-pointer transition-colors whitespace-nowrap ${
              mode === m.id ? 'bg-white text-[#0B1220]' : 'text-slate-800 hover:bg-slate-900/[0.05]'
            }`}
          >
            {isTr ? m.labelTr : m.labelEn}
          </button>
        ))}
      </div>

      <div className="absolute bottom-4 left-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setOrbiting((v) => !v)}
          className={`glass-nav inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl text-xs font-medium cursor-pointer transition-colors ${
            orbiting ? 'bg-sky-400/25 text-blue-800 border-sky-300/40' : 'text-white hover:bg-slate-900/[0.05]'
          }`}
        >
          {orbiting ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          {orbiting ? (isTr ? 'Durdur' : 'Pause') : (isTr ? '360° Tur' : '360° Orbit')}
        </button>

        <button
          type="button"
          onClick={handleToggleTilt}
          className="glass-nav inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl text-xs font-medium text-[#0B1020] hover:bg-slate-900/[0.05] cursor-pointer"
        >
          <Compass className="w-3.5 h-3.5 text-[#1D4ED8]" />
          {tilted ? '2D' : '3D'}
        </button>

        <button
          type="button"
          onClick={handleReset}
          title={isTr ? 'Görünümü sıfırla' : 'Reset view'}
          className="glass-nav p-2 rounded-2xl text-[#0B1020] hover:bg-slate-900/[0.05] cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={handleFullscreen}
          title={isTr ? 'Tam ekran' : 'Fullscreen'}
          className="glass-nav p-2 rounded-2xl text-[#0B1020] hover:bg-slate-900/[0.05] cursor-pointer"
        >
          {fullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
        </button>
      </div>
    </div>
  );
}
