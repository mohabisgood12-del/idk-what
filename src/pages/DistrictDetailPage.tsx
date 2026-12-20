import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Box,
  CalendarClock,
  Camera,
  Check,
  ChevronRight,
  Cloud,
  Compass,
  Droplets,
  ExternalLink,
  Globe2,
  MapPin,
  Mountain,
  Ruler,
  Share2,
  Sparkles,
  Thermometer,
  Users,
  Wind,
} from 'lucide-react';
import {
  api,
  type GlobalCityDTO,
  type WorldPlaceDossierDTO,
} from '../lib/api.ts';
import type { LocationSummaryDTO } from '../../shared/contracts.ts';
import { useApp } from '../context/AuthContext.tsx';
import { UI_COPY, formatNumber, formatRegionLabel } from '../lib/i18n.ts';
import { DistrictScene3D } from '../components/DistrictScene3D.tsx';
import { DistrictModel3D } from '../components/DistrictModel3D.tsx';
import { BuiltInCameraViewer } from '../components/BuiltInCameraViewer.tsx';
import { SearchLoadingScreen } from '../components/SearchLoadingScreen.tsx';
import { EntityImage } from '../lib/domainArt.ts';

export function DistrictDetailPage() {
  const { placeId } = useParams<{ placeId?: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { lang } = useApp();
  const isTr = lang === 'tr';
  const t = UI_COPY[lang];

  const sceneAnchorRef = useRef<HTMLDivElement | null>(null);

  const [place, setPlace] = useState<GlobalCityDTO | null>(null);
  const [dossier, setDossier] = useState<WorldPlaceDossierDTO | null>(null);
  const [nearbyDistricts, setNearbyDistricts] = useState<(GlobalCityDTO & { distanceKm: number })[]>([]);
  const [curatedMatches, setCuratedMatches] = useState<(LocationSummaryDTO & { distanceKm: number })[]>([]);
  const [disambigChoices, setDisambigChoices] = useState<GlobalCityDTO[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [showArCam, setShowArCam] = useState(false);
  const [viewMode, setViewMode] = useState<'model3d' | 'map3d'>('model3d');
  const [focusTarget, setFocusTarget] = useState<{ lat: number; lng: number; title?: string; key: number } | null>(null);

  const latParam = searchParams.get('lat');
  const lngParam = searchParams.get('lng');
  const nameParam = searchParams.get('name');
  const qParam = searchParams.get('q');
  const pickParam = searchParams.get('pick');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setDossier(null);
    setDisambigChoices(null);
    setShowArCam(false);
    setFocusTarget(null);

    const load = async () => {
      try {
        if (placeId && placeId !== 'explore') {
          const meta = await api.worldPlace(placeId, lang);
          if (!active) return;
          setPlace(meta.place);
          setNearbyDistricts(meta.nearby);
          setCuratedMatches(meta.curatedMatches);
          setLoading(false);

          // Load rich live history / weather / mythology / nearby wiki landmarks in background
          api
            .worldScan(meta.place.lat, meta.place.lng, lang)
            .then((res) => {
              if (active) setDossier(res);
            })
            .catch(() => undefined);
          return;
        }

        // Dynamic coordinate or query route (/places/explore?lat=&lng= or ?q=)
        if (latParam && lngParam) {
          const lat = Number(latParam);
          const lng = Number(lngParam);
          if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
            throw new Error(isTr ? 'Geçersiz koordinat bilgisi.' : 'Invalid coordinates.');
          }
          const [scanRes, nearRes] = await Promise.all([
            api.worldScan(lat, lng, lang),
            api.worldNearby(lat, lng, undefined, lang).catch(() => ({ nearby: [], curatedMatches: [] })),
          ]);
          if (!active) return;
          setDossier(scanRes);
          setNearbyDistricts(nearRes.nearby);
          setCuratedMatches(nearRes.curatedMatches);
          setPlace({
            id: 'explore',
            name: nameParam || scanRes.placeName || scanRes.district || scanRes.city || `${lat.toFixed(3)}, ${lng.toFixed(3)}`,
            stateName: scanRes.state || scanRes.city || '',
            stateCode: '',
            countryName: scanRes.country || '',
            countryCode: '',
            countryFlag: '',
            region: 'Europe',
            lat,
            lng,
            kind: 'district',
          });
          setLoading(false);
          return;
        }

        if (qParam && qParam.trim().length >= 2) {
          const cleanQ = qParam.trim();
          const normQ = cleanQ.toLowerCase();

          // Check global 145k+ directory + historical figures/civilizations first so searching
          // a person like "Albert Einstein" never lands on a random street or hospital!
          if (!pickParam) {
            const [dirRes, figRes, civRes] = await Promise.all([
              api.worldCities({ q: cleanQ, limit: 40 }).catch(() => null),
              api.chronosFigures({ q: cleanQ, limit: 1 }).catch(() => null),
              api.chronosCivilizations({ q: cleanQ, limit: 1 }).catch(() => null),
            ]);
            if (!active) return;
            const exactCity = dirRes?.items.filter((c) => c.name.toLowerCase() === normQ) ?? [];
            const figExact = figRes?.items.some((f) => f.name.toLowerCase().includes(normQ) || normQ.includes(f.name.toLowerCase())) ?? false;
            const civExact = civRes?.items.some((c) => c.name.toLowerCase().includes(normQ) || normQ.includes(c.name.toLowerCase())) ?? false;

            if (exactCity.length === 0 && (figExact || civExact)) {
              navigate(`/research?q=${encodeURIComponent(cleanQ)}`, { replace: true });
              return;
            }

            if (dirRes && dirRes.items.length > 0) {
              const pool = exactCity.length > 1 ? exactCity : dirRes.items.length > 1 ? dirRes.items : exactCity;
              if (pool.length > 1) {
                setDisambigChoices(pool.slice(0, 36));
                setLoading(false);
                return;
              }
              if (pool.length === 1) {
                navigate(`/places/${encodeURIComponent(pool[0].id)}`, { replace: true });
                return;
              }
            }
          }

          const scanRes = await api.worldResolve(cleanQ, lang);
          if (!active) return;
          setDossier(scanRes);
          setPlace({
            id: 'explore',
            name: scanRes.placeName || cleanQ,
            stateName: scanRes.state || scanRes.city || '',
            stateCode: '',
            countryName: scanRes.country || '',
            countryCode: '',
            countryFlag: '',
            region: 'Europe',
            lat: scanRes.latitude,
            lng: scanRes.longitude,
            kind: 'district',
          });
          api
            .worldNearby(scanRes.latitude, scanRes.longitude, undefined, lang)
            .then((n) => {
              if (!active) return;
              setNearbyDistricts(n.nearby);
              setCuratedMatches(n.curatedMatches);
            })
            .catch(() => undefined);
          setLoading(false);
          return;
        }

        throw new Error(isTr ? 'Bölge veya koordinat belirtilmedi.' : 'No district or coordinates specified.');
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : isTr ? 'Sayfa yüklenemedi.' : 'Could not load place.');
        setLoading(false);
      }
    };

    void load();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return () => {
      active = false;
    };
  }, [placeId, latParam, lngParam, nameParam, qParam, pickParam, lang, isTr, navigate]);

  const handleCopyShare = () => {
    const url = window.location.href;
    navigator.clipboard
      ?.writeText(url)
      .then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => undefined);
  };

  const handleFocusLandmark = (lat: number, lng: number, title: string) => {
    setViewMode('map3d');
    setFocusTarget({ lat, lng, title, key: Date.now() });
    window.setTimeout(() => {
      sceneAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-12">
        <SearchLoadingScreen query={nameParam || qParam || ''} />
      </div>
    );
  }

  if (disambigChoices && disambigChoices.length > 1) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 pb-14 space-y-6">
        <div className="glass-panel rounded-[2rem] p-6 sm:p-8 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#1D4ED8]">
              {isTr ? 'Aynı İsimde Birden Fazla Yerleşim Bulundu' : 'Multiple Matching Locations Found'}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#0B1020]">
              “{qParam}” — {disambigChoices.length} {isTr ? 'seçenek' : 'options'}
            </h1>
            <p className="text-sm text-slate-600 max-w-2xl">
              {isTr
                ? 'Hangi ülke, eyalet veya ildeki şehrin 3B sayfasını açmak istediğinizi seçin.'
                : 'Choose which country, state, or province you would like to open in 3D.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to={`/places/explore?q=${encodeURIComponent(qParam ?? '')}&pick=1`}
              className="glass-button px-4 py-2 rounded-2xl text-xs font-medium"
            >
              {isTr ? 'Canlı OSM ile doğrudan tara →' : 'Direct OSM scan →'}
            </Link>
            <Link
              to="/scan"
              className="glass-button-primary px-4 py-2 rounded-2xl text-xs font-semibold"
            >
              {isTr ? 'Dizin Ara' : 'Browse Directory'}
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {disambigChoices.map((city) => (
            <Link
              key={city.id}
              to={`/places/${encodeURIComponent(city.id)}`}
              className="glass-card rounded-3xl p-5 flex flex-col justify-between gap-3 hover:border-sky-400/60 transition-colors"
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-mono text-[#1D4ED8]">{formatRegionLabel(city.region, lang)}</span>
                  <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                    {city.lat.toFixed(2)}°, {city.lng.toFixed(2)}°
                  </span>
                </div>
                <h2 className="font-display text-lg font-semibold text-[#0B1020]">
                  {city.countryFlag ? `${city.countryFlag} ` : ''}
                  {city.name}
                </h2>
                <p className="text-xs text-slate-600">
                  {[city.stateName, city.countryName].filter(Boolean).join(' · ')}
                </p>
              </div>
              <span className="text-xs font-medium text-[#1D4ED8]">
                {isTr ? '3B Sayfasını Aç →' : 'Open 3D Page →'}
              </span>
            </Link>
          ))}
        </div>
      </div>
    );
  }

  if (error || !place) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-12 pb-16">
        <div className="glass-panel rounded-[2rem] p-8 text-center space-y-4">
          <p className="text-lg font-display font-semibold text-[#0B1020]">
            {isTr ? 'Bu bölge sayfası bulunamadı' : 'District page not found'}
          </p>
          <p className="text-sm text-slate-600">{error}</p>
          <div className="flex justify-center gap-3 pt-2">
            <Link to="/scan" className="glass-button-primary px-5 py-2.5 rounded-2xl text-xs font-semibold">
              {isTr ? 'Tüm İlçelere Dön' : 'Back to Directory'}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const displayName = place.name;
  const subParts = [
    place.stateName && place.stateName !== place.name ? place.stateName : null,
    place.countryName || null,
  ].filter(Boolean);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 pb-14 space-y-7">
      {/* Breadcrumb & Actions */}
      <div className="glass-panel rounded-3xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 text-xs min-w-0">
          <Link to="/scan" className="text-[#1D4ED8] hover:text-blue-700 font-medium whitespace-nowrap">
            {isTr ? 'Tüm Dünya' : 'All World'}
          </Link>
          {place.countryName && (
            <>
              <ChevronRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <span className="text-slate-600 truncate">
                {place.countryFlag ? `${place.countryFlag} ` : ''}
                {place.countryName}
              </span>
            </>
          )}
          {place.stateName && place.stateName !== place.countryName && (
            <>
              <ChevronRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <span className="text-slate-600 truncate">{place.stateName}</span>
            </>
          )}
          <ChevronRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
          <span className="text-[#0B1020] font-semibold truncate">{displayName}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-2xl text-xs font-medium bg-slate-900/[0.05] hover:bg-slate-900/[0.05] border border-slate-200/85 text-slate-800 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {isTr ? 'Geri' : 'Back'}
          </button>
          <button
            type="button"
            onClick={handleCopyShare}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-2xl text-xs font-medium bg-slate-900/[0.05] hover:bg-slate-900/[0.05] border border-slate-200/85 text-slate-800 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Share2 className="w-3.5 h-3.5" />}
            {copied ? (isTr ? 'Kopyalandı' : 'Copied') : (isTr ? 'Paylaş' : 'Share')}
          </button>
          <button
            type="button"
            onClick={() => setShowArCam((v) => !v)}
            className="glass-button-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-2xl text-xs font-semibold cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5" />
            {showArCam ? (isTr ? 'Kamerayı Kapat' : 'Close AR') : (isTr ? 'AR Kamera' : 'AR Camera')}
          </button>
        </div>
      </div>

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 px-1">
        <div className="space-y-1.5">
          <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#1D4ED8] flex items-center gap-2">
            <MapPin className="w-3.5 h-3.5" />
            {isTr ? '3B İlçe & Şehir Sayfası' : '3D District & City Page'}
            <span className="text-slate-500">·</span>
            <span className="tabular-nums text-slate-600">
              {place.lat.toFixed(4)}, {place.lng.toFixed(4)}
            </span>
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-semibold text-[#0B1020] tracking-tight">
            {displayName}
          </h1>
          {subParts.length > 0 && (
            <p className="text-sm text-slate-600">
              {place.countryFlag ? `${place.countryFlag} ` : ''}
              {subParts.join(' · ')}
            </p>
          )}
        </div>

        <Link
          to={`/map?lat=${place.lat.toFixed(4)}&lng=${place.lng.toFixed(4)}`}
          className="glass-button inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-medium self-start md:self-auto"
        >
          <Compass className="w-3.5 h-3.5 text-[#1D4ED8]" />
          {isTr ? 'Dünya Haritasında Aç' : 'Open on World Map'}
        </Link>
      </div>

      {/* 3D Mode Switcher: Real Three.js 3D Model vs Live 3D Map & Terrain */}
      <div ref={sceneAnchorRef} className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-2xl border border-slate-200/85 bg-slate-900/[0.05] p-1 backdrop-blur-md">
            <button
              type="button"
              onClick={() => setViewMode('model3d')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                viewMode === 'model3d' ? 'bg-white text-[#0B1220]' : 'text-slate-800 hover:bg-slate-900/[0.05]'
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              {isTr ? '3B Maket (Three.js)' : '3D Model (Three.js)'}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('map3d')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                viewMode === 'map3d' ? 'bg-white text-[#0B1220]' : 'text-slate-800 hover:bg-slate-900/[0.05]'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              {isTr ? '3B Harita (Uydu & Arazi)' : '3D Map (Satellite & Terrain)'}
            </button>
          </div>
          <p className="text-[11px] font-mono text-slate-500">
            {viewMode === 'model3d'
              ? (isTr ? 'Sürükleyerek döndürün · yakınlaşmak için kaydırın' : 'Drag to orbit · scroll to zoom')
              : (isTr ? 'Gerçek bina yükseklikleri ve arazi kabartısı' : 'Real building heights and elevation terrain')}
          </p>
        </div>

        {viewMode === 'model3d' ? (
          <DistrictModel3D
            lat={place.lat}
            lng={place.lng}
            placeName={displayName}
            isDay={dossier?.weather?.isDay ?? true}
            isTr={isTr}
          />
        ) : (
          <DistrictScene3D
            lat={place.lat}
            lng={place.lng}
            placeName={displayName}
            isDay={dossier?.weather?.isDay ?? true}
            isTr={isTr}
            nearbySites={dossier?.nearbySites ?? []}
            focusTarget={focusTarget}
          />
        )}
      </div>

      {/* Optional built-in AR camera */}
      {showArCam && (
        <div className="glass-panel rounded-[2rem] p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[#0B1020]">
              {isTr ? `${displayName} — Dahili AR Kamera` : `${displayName} — Built-in AR Camera`}
            </h2>
          </div>
          <BuiltInCameraViewer
            cameras={[]}
            contextTitle={displayName}
            contextSubtitle={subParts.join(', ')}
            contextCoords={{ lat: place.lat, lng: place.lng }}
            fallbackImageUrl={dossier?.thumbnailUrl}
            defaultMode="device"
          />
        </div>
      )}

      {/* Live Weather Telemetry Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="glass-card rounded-3xl p-4 space-y-1">
          <p className="flex items-center gap-1.5 text-xs text-slate-500">
            <Thermometer className="w-3.5 h-3.5 text-[#1D4ED8]" />
            {isTr ? 'Sıcaklık' : 'Temperature'}
          </p>
          <p className="font-mono text-2xl font-medium text-[#0B1020] tabular-nums">
            {dossier?.weather ? `${dossier.weather.temperatureC}°C` : '—'}
          </p>
          <p className="text-[11px] text-slate-500 truncate">
            {dossier?.weather?.conditionLabel ?? (isTr ? 'Yükleniyor…' : 'Loading…')}
          </p>
        </div>

        <div className="glass-card rounded-3xl p-4 space-y-1">
          <p className="flex items-center gap-1.5 text-xs text-slate-500">
            <Wind className="w-3.5 h-3.5 text-[#1D4ED8]" />
            {isTr ? 'Rüzgar' : 'Wind'}
          </p>
          <p className="font-mono text-2xl font-medium text-[#0B1020] tabular-nums">
            {dossier?.weather ? `${dossier.weather.windKmh} km/h` : '—'}
          </p>
        </div>

        <div className="glass-card rounded-3xl p-4 space-y-1">
          <p className="flex items-center gap-1.5 text-xs text-slate-500">
            <Droplets className="w-3.5 h-3.5 text-[#1D4ED8]" />
            {isTr ? 'Nem' : 'Humidity'}
          </p>
          <p className="font-mono text-2xl font-medium text-[#0B1020] tabular-nums">
            {dossier?.weather ? `${dossier.weather.humidityPct}%` : '—'}
          </p>
        </div>

        <div className="glass-card rounded-3xl p-4 space-y-1">
          <p className="flex items-center gap-1.5 text-xs text-slate-500">
            <Cloud className="w-3.5 h-3.5 text-[#1D4ED8]" />
            {isTr ? 'Bulutluluk' : 'Cloud Cover'}
          </p>
          <p className="font-mono text-2xl font-medium text-[#0B1020] tabular-nums">
            {dossier?.weather ? `${dossier.weather.cloudCoverPct}%` : '—'}
          </p>
        </div>
      </section>

      {/* Nearby Curated HeritageAR Monuments (with Three.js models & timelines) */}
      {curatedMatches.length > 0 && (
        <section className="glass-panel rounded-[2rem] p-6 space-y-4 border border-sky-300/20">
          <div className="flex items-center gap-2 text-[#1D4ED8] font-mono text-xs uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" />
            {isTr ? 'Yakındaki Özel HeritageAR Anıtları' : 'Nearby Curated HeritageAR Monuments'}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {curatedMatches.map((m) => (
              <Link
                key={m.id}
                to={`/locations/${m.slug}`}
                className="glass-card rounded-3xl overflow-hidden flex items-center gap-3 p-3 group"
              >
                <div className="w-16 h-16 rounded-2xl bg-white/90/[0.06] overflow-hidden shrink-0">
                  {m.thumbnailUrl ? (
                    <img
                      src={m.thumbnailUrl}
                      alt={m.localizedName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center font-mono text-[10px] text-slate-500">
                      {m.distanceKm} km
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="font-mono text-[10px] text-[#1D4ED8] tabular-nums">{m.distanceKm} km</p>
                  <p className="text-sm font-semibold text-[#0B1020] truncate group-hover:text-blue-700">{m.localizedName}</p>
                  <p className="text-[11px] text-slate-500 truncate">{m.periodLabel}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Wikidata Real Quick Facts (Population, Elevation, Area, Founding Date) */}
      {dossier?.facts &&
        (dossier.facts.population !== null ||
          dossier.facts.elevationM !== null ||
          dossier.facts.areaKm2 !== null ||
          dossier.facts.inceptionYear !== null ||
          dossier.facts.website !== null) && (
          <section className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-3.5">
            {dossier.facts.population !== null && (
              <div className="glass-card rounded-3xl p-4 space-y-1">
                <p className="flex items-center gap-1.5 text-xs text-slate-500">
                  <Users className="w-3.5 h-3.5 text-[#1D4ED8]" />
                  {isTr ? 'Nüfus' : 'Population'}
                </p>
                <p className="font-mono text-xl font-medium text-[#0B1020] tabular-nums">
                  {formatNumber(Math.round(dossier.facts.population), lang)}
                </p>
              </div>
            )}
            {dossier.facts.elevationM !== null && (
              <div className="glass-card rounded-3xl p-4 space-y-1">
                <p className="flex items-center gap-1.5 text-xs text-slate-500">
                  <Mountain className="w-3.5 h-3.5 text-[#1D4ED8]" />
                  {isTr ? 'Rakım' : 'Elevation'}
                </p>
                <p className="font-mono text-xl font-medium text-[#0B1020] tabular-nums">
                  {dossier.facts.elevationM} m
                </p>
              </div>
            )}
            {dossier.facts.areaKm2 !== null && (
              <div className="glass-card rounded-3xl p-4 space-y-1">
                <p className="flex items-center gap-1.5 text-xs text-slate-500">
                  <Ruler className="w-3.5 h-3.5 text-[#1D4ED8]" />
                  {isTr ? 'Yüzölçümü' : 'Area'}
                </p>
                <p className="font-mono text-xl font-medium text-[#0B1020] tabular-nums">
                  {formatNumber(dossier.facts.areaKm2, lang)} km²
                </p>
              </div>
            )}
            {dossier.facts.inceptionYear !== null && (
              <div className="glass-card rounded-3xl p-4 space-y-1">
                <p className="flex items-center gap-1.5 text-xs text-slate-500">
                  <CalendarClock className="w-3.5 h-3.5 text-[#1D4ED8]" />
                  {isTr ? 'Kuruluş' : 'Founded'}
                </p>
                <p className="font-mono text-xl font-medium text-[#0B1020] tabular-nums">
                  {dossier.facts.inceptionYear}
                </p>
              </div>
            )}
            {dossier.facts.website && (
              <a
                href={dossier.facts.website}
                target="_blank"
                rel="noreferrer noopener"
                className="glass-card rounded-3xl p-4 space-y-1 group block"
              >
                <p className="flex items-center gap-1.5 text-xs text-slate-500">
                  <Globe2 className="w-3.5 h-3.5 text-[#1D4ED8]" />
                  {isTr ? 'Resmi Site' : 'Official Site'}
                </p>
                <p className="text-xs font-medium text-[#1D4ED8] group-hover:underline truncate inline-flex items-center gap-1">
                  {isTr ? 'Ziyaret et' : 'Visit'} <ExternalLink className="w-3 h-3" />
                </p>
              </a>
            )}
          </section>
        )}

      {/* Long Structured Encyclopedia & Mythology */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <section className="lg:col-span-2 glass-panel rounded-[2rem] p-6 sm:p-8 space-y-6">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0B1020]">
                {isTr ? `${displayName} — Detaylı Ansiklopedi` : `${displayName} — Full Encyclopedia`}
              </h2>
              <p className="text-xs text-slate-500">
                {isTr ? 'Canlı Wikipedia ve Wikidata arşivinden derlendi' : 'Compiled live from Wikipedia and Wikidata'}
              </p>
            </div>
            {dossier?.wikipediaUrl && (
              <a
                href={dossier.wikipediaUrl}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex items-center gap-1 text-xs text-[#1D4ED8] hover:underline shrink-0"
              >
                Wikipedia <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>

          <div className="aspect-[16/8] rounded-3xl overflow-hidden bg-white/75 border border-slate-200/85">
            <EntityImage
              src={dossier?.thumbnailUrl}
              kind="district"
              alt={displayName}
              seed={`dist-main-${displayName}`}
              className="w-full h-full object-cover"
              priority
            />
          </div>

          {dossier?.summary ? (
            <p className="text-sm sm:text-[15px] text-[#0B1020] leading-relaxed">{dossier.summary}</p>
          ) : (
            <p className="text-sm text-slate-500">
              {dossier
                ? (isTr
                  ? 'Bu ilçe için doğrudan Wikipedia özeti bulunamadı. Yakındaki tarihi noktaları 3B harita veya makette inceleyebilirsiniz.'
                  : 'No direct Wikipedia overview was found for this district. Explore nearby landmarks in 3D above.')
                : (isTr ? 'Detaylı ansiklopedi ve tarihçe yükleniyor…' : 'Loading detailed encyclopedia & history…')}
            </p>
          )}

          {/* Quick-jump Table of Contents for long sections */}
          {dossier?.sections && dossier.sections.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-2">
              {dossier.sections.map((sec, idx) => (
                <a
                  key={sec.heading}
                  href={`#wiki-sec-${idx}`}
                  className="px-3 py-1 rounded-xl bg-slate-900/[0.05] hover:bg-slate-900/[0.05] border border-slate-200/85 text-xs text-blue-700 transition-colors"
                >
                  {sec.heading}
                </a>
              ))}
            </div>
          )}

          {/* Full Structured Sections */}
          {dossier?.sections && dossier.sections.length > 0 && (
            <div className="space-y-6 pt-3 border-t border-slate-200/85">
              {dossier.sections.map((sec, idx) => (
                <article key={sec.heading} id={`wiki-sec-${idx}`} className="scroll-mt-24 space-y-2.5">
                  <h3 className="font-display text-xl font-semibold text-[#0B1020] flex items-center gap-2">
                    <span className="w-1.5 h-5 rounded-full bg-sky-400/80" />
                    {sec.heading}
                  </h3>
                  <p className="text-sm text-slate-800/90 leading-[1.78] whitespace-pre-line">
                    {sec.content}
                  </p>
                </article>
              ))}
            </div>
          )}

          {/* Fallback plain long extract when no section headings exist */}
          {!dossier?.sections?.length && dossier?.extendedHistory && (
            <div className="pt-4 border-t border-slate-200/85 space-y-2.5">
              <h3 className="font-mono text-xs uppercase tracking-wider text-[#1D4ED8]">
                {isTr ? 'Genişletilmiş Tarihçe ve Arşiv' : 'Extended History & Archive'}
              </h3>
              <p className="text-sm text-slate-800/90 leading-[1.78] whitespace-pre-line">
                {dossier.extendedHistory}
              </p>
            </div>
          )}

          {dossier?.sources && dossier.sources.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-4 border-t border-slate-200/85">
              {dossier.sources.map((src) => (
                <a
                  key={src.url}
                  href={src.url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-slate-900/[0.05] hover:bg-slate-900/[0.05] border border-slate-200/85 text-[11px] text-slate-600"
                >
                  {src.name}
                  <ExternalLink className="w-3 h-3" />
                </a>
              ))}
            </div>
          )}
        </section>

        <section className="glass-panel rounded-[2rem] p-6 space-y-4">
          <h2 className="font-display text-2xl font-semibold text-[#0B1020]">
            {isTr ? 'Mitoloji & Efsaneler' : 'Mythology & Legends'}
          </h2>
          {dossier?.mythology && dossier.mythology.length > 0 ? (
            <div className="space-y-3">
              {dossier.mythology.map((entry) => (
                <a
                  key={entry.sourceUrl}
                  href={entry.sourceUrl}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="block glass-card rounded-2xl p-4 space-y-1.5 group"
                >
                  <p className="text-sm font-semibold text-[#0B1020] group-hover:text-blue-700">{entry.title}</p>
                  <p className="text-xs text-slate-600 line-clamp-4">{entry.excerpt}</p>
                </a>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              {dossier
                ? (isTr
                  ? 'Bu bölge için kayıtlı mitoloji başlığı bulunamadı.'
                  : 'No recorded mythology entries found for this district.')
                : (isTr ? 'Mitoloji kayıtları taranıyor…' : 'Scanning mythology archives…')}
            </p>
          )}
        </section>
      </div>

      {/* Nearby Historical Landmarks (clickable to fly 3D camera directly) */}
      {dossier?.nearbySites && dossier.nearbySites.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-2xl font-semibold text-[#0B1020]">
            {isTr ? `Yakındaki Tarihi Noktalar (${dossier.nearbySites.length})` : `Nearby Historical Landmarks (${dossier.nearbySites.length})`}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {dossier.nearbySites.map((site) => (
              <div key={site.pageId} className="glass-card rounded-3xl overflow-hidden flex flex-col">
                <div className="aspect-[16/10] bg-white/75 overflow-hidden">
                  <EntityImage
                    src={site.thumbnailUrl}
                    kind="monument"
                    alt={site.title}
                    seed={`dist-site-${site.pageId}`}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1">
                    <p className="font-mono text-[11px] text-[#1D4ED8] tabular-nums">
                      {site.distanceM < 1000 ? `${site.distanceM} m` : `${(site.distanceM / 1000).toFixed(1)} km`}
                    </p>
                    <h3 className="font-display text-base font-semibold text-[#0B1020]">{site.title}</h3>
                    {site.summary && <p className="text-xs text-slate-600 line-clamp-2">{site.summary}</p>}
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleFocusLandmark(site.lat, site.lng, site.title)}
                      className="glass-button-primary px-3 py-1.5 rounded-xl text-[11px] font-semibold cursor-pointer"
                    >
                      {isTr ? '3B Odakla' : 'Focus 3D'}
                    </button>
                    <a
                      href={site.url}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-[11px] font-medium bg-slate-900/[0.05] hover:bg-slate-900/[0.05] text-slate-800"
                    >
                      Wikipedia <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Neighboring Districts (links to their own standalone 3D pages!) */}
      {nearbyDistricts.length > 0 && (
        <section className="space-y-4 pt-3 border-t border-slate-200/85">
          <h2 className="font-display text-2xl font-semibold text-[#0B1020]">
            {isTr ? 'Çevredeki İlçeler ve Şehirler' : 'Neighboring Districts & Cities'}
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
            {nearbyDistricts.map((d) => (
              <Link
                key={d.id}
                to={`/places/${encodeURIComponent(d.id)}`}
                className="glass-card rounded-2xl p-3 space-y-0.5 group block"
              >
                <p className="text-xs font-semibold text-[#0B1020] truncate group-hover:text-blue-700">{d.name}</p>
                <p className="font-mono text-[10px] text-[#1D4ED8] tabular-nums">{d.distanceKm} km</p>
                <p className="text-[10px] text-slate-500 truncate">{d.stateName || d.countryName}</p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
