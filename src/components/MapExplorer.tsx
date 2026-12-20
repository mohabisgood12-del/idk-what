import React, { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Link, useNavigate } from 'react-router-dom';
import { Globe, Layers, LocateFixed, Radar } from 'lucide-react';
import type { CameraDTO, LocationSummaryDTO } from '../../shared/contracts.ts';

interface MapExplorerProps {
  locations: LocationSummaryDTO[];
  cameras: CameraDTO[];
  selectedId?: string | null;
  onSelect?: (loc: LocationSummaryDTO) => void;
  onLocateMe?: (lat: number, lng: number) => void;
  showCameras?: boolean;
}

type MapLayerKey = 'dark' | 'satellite' | 'voyager' | 'osm';

const SATELLITE_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    esri: {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      attribution: 'Esri World Imagery',
    },
  },
  layers: [
    {
      id: 'esri-satellite',
      type: 'raster',
      source: 'esri',
      minzoom: 0,
      maxzoom: 19,
      paint: { 'raster-fade-duration': 0 },
    },
  ],
};

const OSM_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      attribution: '© OpenStreetMap',
    },
  },
  layers: [
    {
      id: 'osm-raster',
      type: 'raster',
      source: 'osm',
      minzoom: 0,
      maxzoom: 19,
    },
  ],
};

const MAP_STYLES: Record<MapLayerKey, string | maplibregl.StyleSpecification> = {
  dark: 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json',
  satellite: SATELLITE_STYLE,
  voyager: 'https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json',
  osm: OSM_STYLE,
};

const WORLD_PRESETS = [
  { label: 'World', center: [18, 22] as [number, number], zoom: 1.45, pitch: 0 },
  { label: 'Europe', center: [10, 48] as [number, number], zoom: 3.8, pitch: 28 },
  { label: 'Asia', center: [102, 24] as [number, number], zoom: 3.0, pitch: 20 },
  { label: 'Americas', center: [-82, 8] as [number, number], zoom: 2.4, pitch: 15 },
  { label: 'MENA', center: [30, 30] as [number, number], zoom: 3.6, pitch: 25 },
  { label: 'Africa', center: [20, 4] as [number, number], zoom: 2.9, pitch: 15 },
  { label: 'Oceania', center: [140, -25] as [number, number], zoom: 3.1, pitch: 15 },
  { label: 'Türkiye', center: [28.9, 40.4] as [number, number], zoom: 6.2, pitch: 38 },
];

export function MapExplorer({
  locations,
  cameras,
  selectedId,
  onSelect,
  onLocateMe,
  showCameras = true,
}: MapExplorerProps) {
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const mountedLayerRef = useRef<MapLayerKey>('dark');
  const [layer, setLayer] = useState<MapLayerKey>('dark');
  const [webglFailed, setWebglFailed] = useState(false);
  const [geoStatus, setGeoStatus] = useState<string | null>(null);
  const [clickedCoord, setClickedCoord] = useState<{ lat: number; lng: number } | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return undefined;

    let styleLoaded = false;
    let fallbackTried = false;

    try {
      const map = new maplibregl.Map({
        container: el,
        style: MAP_STYLES[mountedLayerRef.current],
        center: [18, 22],
        zoom: 1.55,
        pitch: 12,
        fadeDuration: 0,
        maxTileCacheSize: 200,
        refreshExpiredTiles: false,
        attributionControl: { compact: true },
      });
      map.addControl(new maplibregl.NavigationControl({ showCompass: true }), 'top-right');

      map.on('style.load', () => {
        styleLoaded = true;
        map.resize();
      });

      const timer = window.setTimeout(() => {
        if (!styleLoaded && !fallbackTried) {
          fallbackTried = true;
          try {
            map.setStyle(OSM_STYLE);
          } catch {
            // ignore
          }
        }
      }, 3500);

      // Never tear down the entire map on a single tile error; only switch to OSM raster if vector style fails
      map.on('error', (ev) => {
        const msg = String((ev as { error?: { message?: string } })?.error?.message ?? '');
        if (!styleLoaded && !fallbackTried && /style|Failed to fetch/i.test(msg)) {
          fallbackTried = true;
          try {
            map.setStyle(OSM_STYLE);
          } catch {
            // ignore
          }
        }
      });

      map.on('click', (e) => {
        setClickedCoord({ lat: e.lngLat.lat, lng: e.lngLat.lng });
      });

      const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => map.resize()) : null;
      observer?.observe(el);

      mapRef.current = map;
      return () => {
        window.clearTimeout(timer);
        observer?.disconnect();
        map.remove();
        mapRef.current = null;
      };
    } catch {
      setWebglFailed(true);
      return undefined;
    }
  }, []);

  useEffect(() => {
    if (mountedLayerRef.current === layer) return;
    mountedLayerRef.current = layer;
    const map = mapRef.current;
    if (!map) return;
    map.setStyle(MAP_STYLES[layer]);
  }, [layer]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    for (const loc of locations) {
      const el = document.createElement('button');
      el.type = 'button';
      el.setAttribute('aria-label', loc.localizedName);
      const isSelected = selectedId === loc.id;
      el.style.width = isSelected ? '14px' : '10px';
      el.style.height = isSelected ? '14px' : '10px';
      el.style.borderRadius = '9999px';
      el.style.border = '2px solid #FFFFFF';
      el.style.backgroundColor = isSelected ? '#F59E0B' : '#38BDF8';
      el.style.boxShadow = isSelected
        ? '0 0 0 3px rgba(245,158,11,0.35), 0 2px 6px rgba(11,18,32,0.5)'
        : '0 2px 6px rgba(11,18,32,0.4)';
      el.style.cursor = 'pointer';
      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (onSelect) onSelect(loc);
      });

      const popupEl = document.createElement('div');
      popupEl.style.minWidth = '195px';
      const codeEl = document.createElement('div');
      codeEl.style.fontSize = '10px';
      codeEl.style.color = '#64748B';
      codeEl.style.fontFamily = 'monospace';
      codeEl.textContent = `${loc.accessionCode} · ${loc.country}`;
      const titleEl = document.createElement('div');
      titleEl.style.fontWeight = '600';
      titleEl.style.fontSize = '14px';
      titleEl.style.marginTop = '2px';
      titleEl.style.color = '#0F172A';
      titleEl.textContent = loc.localizedName;
      const metaEl = document.createElement('div');
      metaEl.style.fontSize = '11px';
      metaEl.style.color = '#475569';
      metaEl.style.marginTop = '2px';
      metaEl.textContent = `${loc.city} · ${loc.constructionDateText}`;
      const linkEl = document.createElement('a');
      linkEl.href = `/locations/${encodeURIComponent(loc.slug)}`;
      linkEl.style.display = 'inline-block';
      linkEl.style.marginTop = '8px';
      linkEl.style.fontSize = '12px';
      linkEl.style.fontWeight = '600';
      linkEl.style.color = '#0284C7';
      linkEl.style.textDecoration = 'none';
      linkEl.textContent = 'Dosyayı aç →';
      popupEl.append(codeEl, titleEl, metaEl, linkEl);

      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([loc.longitude, loc.latitude])
        .setPopup(new maplibregl.Popup({ offset: 14 }).setDOMContent(popupEl))
        .addTo(map);
      markersRef.current.push(marker);
    }

    if (showCameras) {
      for (const cam of cameras) {
        const el = document.createElement('button');
        el.type = 'button';
        el.setAttribute('aria-label', cam.name);
        el.style.width = '9px';
        el.style.height = '9px';
        el.style.borderRadius = '2px';
        el.style.border = '1.5px solid #FFFFFF';
        el.style.backgroundColor = '#10B981';
        el.style.boxShadow = '0 2px 5px rgba(11,18,32,0.45)';
        el.style.cursor = 'pointer';

        const camPopup = document.createElement('div');
        camPopup.style.minWidth = '185px';
        const b = document.createElement('div');
        b.style.fontSize = '10px';
        b.style.color = '#047857';
        b.style.fontWeight = '600';
        b.textContent = 'Kamera İstasyonu';
        const t = document.createElement('div');
        t.style.fontSize = '13px';
        t.style.fontWeight = '600';
        t.style.color = '#0F172A';
        t.style.marginTop = '2px';
        t.textContent = cam.name;
        const a = document.createElement('a');
        a.href = `/cameras?cam=${encodeURIComponent(cam.id)}`;
        a.style.display = 'inline-block';
        a.style.marginTop = '8px';
        a.style.fontSize = '12px';
        a.style.fontWeight = '600';
        a.style.color = '#0284C7';
        a.style.textDecoration = 'none';
        a.textContent = 'Kamerayı aç →';
        camPopup.append(b, t, a);

        const marker = new maplibregl.Marker({ element: el })
          .setLngLat([cam.longitude, cam.latitude])
          .setPopup(new maplibregl.Popup({ offset: 12 }).setDOMContent(camPopup))
          .addTo(map);
        markersRef.current.push(marker);
      }
    }
  }, [locations, cameras, selectedId, onSelect, showCameras]);

  useEffect(() => {
    if (!selectedId || !mapRef.current) return;
    const loc = locations.find((l) => l.id === selectedId);
    if (loc) {
      mapRef.current.flyTo({
        center: [loc.longitude, loc.latitude],
        zoom: Math.max(mapRef.current.getZoom(), 6),
        pitch: 24,
        essential: true,
      });
    }
  }, [selectedId, locations]);

  const handleGeolocate = () => {
    if (!navigator.geolocation) {
      setGeoStatus('Konum servisi kullanılamıyor.');
      return;
    }
    setGeoStatus('Konum alınıyor…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        setGeoStatus(`${latitude.toFixed(4)}, ${longitude.toFixed(4)}`);
        setClickedCoord({ lat: latitude, lng: longitude });
        mapRef.current?.flyTo({ center: [longitude, latitude], zoom: 11, pitch: 28 });
        onLocateMe?.(latitude, longitude);
      },
      () => setGeoStatus('İzin verilmedi — haritada herhangi bir yere tıklayın.'),
    );
  };

  if (webglFailed) {
    return (
      <div className="glass-panel rounded-3xl p-6 space-y-4">
        <div className="flex items-center justify-between text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <Globe className="w-4 h-4 text-[#1D4ED8]" />
            WebGL harita başlatılamadı — listeyi doğrudan açabilirsiniz
          </span>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="text-[#1D4ED8] font-medium cursor-pointer"
          >
            Yeniden dene
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 max-h-[420px] overflow-y-auto">
          {locations.map((loc) => (
            <Link
              key={loc.id}
              to={`/locations/${loc.slug}`}
              className="py-2 border-b border-slate-200/85 hover:border-sky-400/60"
            >
              <p className="font-display text-base font-medium text-[#0B1020]">{loc.localizedName}</p>
              <p className="text-[11px] text-slate-500">{loc.city}, {loc.country}</p>
            </Link>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          {WORLD_PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => mapRef.current?.flyTo({ center: p.center, zoom: p.zoom, pitch: p.pitch })}
              className="text-xs text-slate-600 hover:text-[#1D4ED8] underline-offset-4 hover:underline cursor-pointer"
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-white/[0.06] border border-slate-200/85 rounded-2xl">
          <Layers className="w-3.5 h-3.5 text-slate-500 ml-1.5 mr-0.5" />
          {(['dark', 'satellite', 'voyager', 'osm'] as MapLayerKey[]).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setLayer(k)}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-xl uppercase cursor-pointer transition-colors ${
                layer === k ? 'bg-white text-[#0B1220]' : 'text-slate-600 hover:text-[#0B1020]'
              }`}
            >
              {k}
            </button>
          ))}
        </div>
      </div>

      <div className="relative rounded-3xl border border-slate-200/85 overflow-hidden bg-white/85">
        <div ref={containerRef} className="w-full h-[560px]" />

        <div className="absolute top-3 left-3 flex flex-col gap-2">
          <button
            type="button"
            onClick={handleGeolocate}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-white/85 backdrop-blur-md border border-slate-200/85 rounded-2xl text-xs font-medium text-[#0B1020] hover:border-sky-400/60 cursor-pointer shadow-xs"
          >
            <LocateFixed className="w-3.5 h-3.5 text-[#1D4ED8]" />
            Konumum
          </button>
          {geoStatus && (
            <div className="px-3 py-1.5 bg-white/85 backdrop-blur-md border border-slate-200/85 rounded-2xl text-[11px] text-slate-800">
              {geoStatus}
            </div>
          )}
        </div>

        {clickedCoord && (
          <div className="absolute bottom-14 left-3 right-3 sm:right-auto bg-white/85 backdrop-blur-md border border-sky-400/35 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-4 shadow-lg">
            <div className="text-xs">
              <p className="font-mono text-[#1D4ED8] tabular-nums">
                {clickedCoord.lat.toFixed(4)}°, {clickedCoord.lng.toFixed(4)}°
              </p>
              <p className="text-slate-600">Bu noktanın tarihini ve 3B maketini açın</p>
            </div>
            <button
              type="button"
              onClick={() =>
                navigate(`/places/explore?lat=${clickedCoord.lat.toFixed(4)}&lng=${clickedCoord.lng.toFixed(4)}`)
              }
              className="glass-button-primary inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              <Radar className="w-3.5 h-3.5" />
              3B Sayfasını Aç
            </button>
          </div>
        )}

        <div className="absolute bottom-3 left-3 bg-white/85 backdrop-blur-md border border-slate-200/85 rounded-2xl px-3 py-1.5 text-[11px] text-slate-800 flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-sky-400" />
            Anıtlar ({locations.length})
          </span>
          {showCameras && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[2px] bg-emerald-500" />
              Kameralar ({cameras.length})
            </span>
          )}
          <span className="hidden sm:inline text-slate-500">Tıklayıp 3B bölge açın</span>
        </div>
      </div>
    </div>
  );
}
