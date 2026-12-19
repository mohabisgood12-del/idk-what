import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Box, ChevronRight, ExternalLink, Globe2, LocateFixed, MapPin, Search } from 'lucide-react';
import {
  api,
  type GlobalCityDTO,
  type GlobalCountryDTO,
  type GlobalDirectoryStatsDTO,
  type GlobalPlaceHitDTO,
  type GlobalStateDTO,
  type WorldPlaceDossierDTO,
} from '../lib/api.ts';
import { useApp } from '../context/AuthContext.tsx';
import { BuiltInCameraViewer } from '../components/BuiltInCameraViewer.tsx';

const REGION_TABS = [
  { id: 'ALL', labelTr: 'Tüm Dünya', labelEn: 'All World' },
  { id: 'Europe', labelTr: 'Avrupa', labelEn: 'Europe' },
  { id: 'Asia', labelTr: 'Asya', labelEn: 'Asia' },
  { id: 'Americas', labelTr: 'Amerika', labelEn: 'Americas' },
  { id: 'MENA', labelTr: 'Orta Doğu & K. Afrika', labelEn: 'MENA' },
  { id: 'Africa', labelTr: 'Afrika', labelEn: 'Africa' },
  { id: 'Oceania', labelTr: 'Okyanusya', labelEn: 'Oceania' },
  { id: 'Türkiye', labelTr: 'Türkiye', labelEn: 'Türkiye' },
];

export function ExploreScanPage() {
  const { lang } = useApp();
  const isTr = lang === 'tr';
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState(searchParams.get('q') ?? '');
  const [dossier, setDossier] = useState<WorldPlaceDossierDTO | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [autoScan, setAutoScan] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [showArCam, setShowArCam] = useState(false);

  const [suggestions, setSuggestions] = useState<GlobalPlaceHitDTO[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [searchingHits, setSearchingHits] = useState(false);

  const [dirStats, setDirStats] = useState<GlobalDirectoryStatsDTO>({
    countries: 250,
    states: 4963,
    cities: 148200,
    curatedHighlights: 301,
    turkeyProvinceCount: 81,
  });
  const [districtRegion, setDistrictRegion] = useState('ALL');
  const [dirMode, setDirMode] = useState<'countries' | 'cities'>('countries');
  const [districtFilter, setDistrictFilter] = useState('');
  const [countries, setCountries] = useState<GlobalCountryDTO[]>([]);
  const [selectedCountry, setSelectedCountry] = useState<GlobalCountryDTO | null>(null);
  const [states, setStates] = useState<GlobalStateDTO[]>([]);
  const [selectedState, setSelectedState] = useState<GlobalStateDTO | null>(null);
  const [cities, setCities] = useState<GlobalCityDTO[]>([]);
  const [citiesTotal, setCitiesTotal] = useState(0);
  const [citiesLoading, setCitiesLoading] = useState(false);
  const [countriesLoading, setCountriesLoading] = useState(false);
  const [statesLoading, setStatesLoading] = useState(false);
  const [dirOffset, setDirOffset] = useState(0);
  const PAGE_SIZE = 120;

  const watchIdRef = useRef<number | null>(null);
  const lastScannedRef = useRef<{ lat: number; lng: number } | null>(null);
  const dossierRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    api
      .worldStats()
      .then((res) => setDirStats(res))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (selectedCountry || districtFilter.trim() || dirMode !== 'countries') return;
    setCountriesLoading(true);
    api
      .worldCountries({ region: districtRegion === 'ALL' ? undefined : districtRegion })
      .then((res) => setCountries(res.countries))
      .catch(() => setCountries([]))
      .finally(() => setCountriesLoading(false));
  }, [districtRegion, selectedCountry, districtFilter, dirMode]);

  useEffect(() => {
    if (!selectedCountry || selectedState) return;
    setStatesLoading(true);
    api
      .worldStates(selectedCountry.isoCode, districtFilter.trim() || undefined)
      .then((res) => {
        setStates(res.states);
        if (res.states.length === 0 && !districtFilter.trim()) {
          // City-states without sub-provinces go straight to cities
          setDirMode('cities');
        }
      })
      .catch(() => setStates([]))
      .finally(() => setStatesLoading(false));
  }, [selectedCountry, selectedState, districtFilter]);

  const loadCities = (opts: { offset: number; append: boolean; country?: string; state?: string; region?: string; q?: string }) => {
    setCitiesLoading(true);
    api
      .worldCities({
        country: opts.country,
        state: opts.state,
        region: opts.region && opts.region !== 'ALL' ? opts.region : undefined,
        q: opts.q?.trim() || undefined,
        limit: PAGE_SIZE,
        offset: opts.offset,
      })
      .then((res) => {
        setCities((prev) => (opts.append ? [...prev, ...res.items] : res.items));
        setCitiesTotal(res.total);
        setDirOffset(opts.offset + res.items.length);
      })
      .catch(() => {
        if (!opts.append) setCities([]);
      })
      .finally(() => setCitiesLoading(false));
  };

  useEffect(() => {
    const cleanFilter = districtFilter.trim();
    const shouldShowCities =
      Boolean(selectedState) ||
      dirMode === 'cities' ||
      (Boolean(cleanFilter) && !selectedCountry);

    if (!shouldShowCities) return;

    const timer = window.setTimeout(() => {
      loadCities({
        offset: 0,
        append: false,
        country: selectedCountry?.isoCode,
        state: selectedState?.isoCode,
        region: selectedCountry ? undefined : districtRegion,
        q: cleanFilter || undefined,
      });
    }, cleanFilter ? 220 : 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCountry, selectedState, districtRegion, districtFilter, dirMode]);

  useEffect(() => {
    const clean = query.trim();
    if (clean.length < 2) {
      setSuggestions([]);
      return;
    }
    const timer = window.setTimeout(() => {
      setSearchingHits(true);
      api
        .worldSearch(clean, lang)
        .then((res) => setSuggestions(res.results))
        .catch(() => setSuggestions([]))
        .finally(() => setSearchingHits(false));
    }, 320);
    return () => window.clearTimeout(timer);
  }, [query, lang]);

  const filteredCountries = useMemo(() => {
    const q = districtFilter.trim().toLocaleLowerCase('tr');
    if (!q) return countries;
    return countries.filter((c) => `${c.name} ${c.isoCode} ${c.region}`.toLocaleLowerCase('tr').includes(q));
  }, [countries, districtFilter]);

  const fmtNum = (n: number) => n.toLocaleString(isTr ? 'tr-TR' : 'en-US');

  const showingCities =
    Boolean(selectedState) ||
    dirMode === 'cities' ||
    (Boolean(districtFilter.trim()) && !selectedCountry);

  const runCoordScan = async (lat: number, lng: number, updateUrl = false) => {
    setLoading(true);
    setError(null);
    setShowSuggestions(false);
    if (updateUrl) setSearchParams({ lat: lat.toFixed(4), lng: lng.toFixed(4) });
    try {
      const res = await api.worldScan(lat, lng, lang);
      setDossier(res);
      lastScannedRef.current = { lat, lng };
      window.setTimeout(() => dossierRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to scan this location.');
    } finally {
      setLoading(false);
    }
  };

  const runQuerySearch = async (term: string) => {
    const clean = term.trim();
    if (clean.length < 2) return;
    setLoading(true);
    setError(null);
    setShowSuggestions(false);
    setSearchParams({ q: clean });
    try {
      const res = await api.worldResolve(clean, lang);
      setDossier(res);
      lastScannedRef.current = { lat: res.latitude, lng: res.longitude };
      window.setTimeout(() => dossierRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
    } catch (err) {
      setError(err instanceof Error ? err.message : `Could not find "${clean}".`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const qParam = searchParams.get('q');
    const latParam = searchParams.get('lat');
    const lngParam = searchParams.get('lng');
    if (latParam && lngParam) {
      const lat = Number(latParam);
      const lng = Number(lngParam);
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        void runCoordScan(lat, lng, false);
        return;
      }
    }
    if (qParam) {
      setQuery(qParam);
      void runQuerySearch(qParam);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!autoScan) {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      return;
    }
    if (!navigator.geolocation) {
      setGpsStatus(isTr ? 'Bu tarayıcıda GPS desteklenmiyor.' : 'GPS is unavailable in this browser.');
      setAutoScan(false);
      return;
    }
    setGpsStatus(isTr ? 'Otomatik tarama etkin — konum izleniyor…' : 'Auto-scan active…');
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        const last = lastScannedRef.current;
        const movedEnough =
          !last ||
          Math.abs(latitude - last.lat) > 0.008 ||
          Math.abs(longitude - last.lng) > 0.008;
        if (movedEnough) {
          setGpsStatus(`${latitude.toFixed(4)}, ${longitude.toFixed(4)}`);
          void runCoordScan(latitude, longitude, true);
        }
      },
      () => {
        setGpsStatus(isTr ? 'Konum izni reddedildi. Yukarıdan arama yapabilirsiniz.' : 'Permission denied.');
        setAutoScan(false);
      },
      { enableHighAccuracy: true, maximumAge: 15000, timeout: 10000 },
    );
    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoScan, lang]);

  const handleScanNow = () => {
    if (!navigator.geolocation) {
      setGpsStatus(isTr ? 'Konum servisi kullanılamıyor.' : 'Geolocation unavailable.');
      return;
    }
    setGpsStatus(isTr ? 'Konum alınıyor…' : 'Locating…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsStatus(`${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`);
        void runCoordScan(pos.coords.latitude, pos.coords.longitude, true);
      },
      () => {
        setGpsStatus(isTr ? 'İzin verilmedi. Aşağıdaki dizinden seçim yapabilirsiniz.' : 'Permission denied.');
      },
      { enableHighAccuracy: true, timeout: 9000 },
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 pb-12 space-y-8">
      <section className="glass-panel rounded-[2rem] px-6 sm:px-8 py-9 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="font-mono text-xs uppercase tracking-[0.14em] text-sky-300 flex items-center gap-2">
              <Globe2 className="w-3.5 h-3.5" />
              {isTr
                ? `${fmtNum(dirStats.countries)} Ülke · ${fmtNum(dirStats.states)} İl/Eyalet · ${fmtNum(dirStats.cities)} İlçe & Şehir`
                : `${fmtNum(dirStats.countries)} Countries · ${fmtNum(dirStats.states)} States · ${fmtNum(dirStats.cities)} Districts & Cities`}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-white">
              {isTr ? 'Dünyadaki herhangi bir ilçeyi tara' : 'Scan any district on Earth'}
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              {isTr
                ? 'Tüm 250 ülke, 4.963 il/eyalet ve 148.000+ ilçe/şehri anında gezin veya canlı OpenStreetMap aramasıyla en küçük köy ve mahalleyi bile tarayın.'
                : 'Browse all 250 countries, 4,963 states/provinces, and 148,000+ districts/cities instantly, or scan any village via live OpenStreetMap search.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleScanNow}
              className="glass-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-2xl cursor-pointer"
            >
              <LocateFixed className="w-3.5 h-3.5" />
              {isTr ? 'Konumumu tara' : 'Scan my location'}
            </button>
            <button
              type="button"
              onClick={() => setAutoScan((v) => !v)}
              className={`px-4 py-2.5 text-xs font-medium rounded-2xl border cursor-pointer transition-colors ${
                autoScan
                  ? 'bg-emerald-400/20 text-emerald-200 border-emerald-400/40'
                  : 'glass-btn-secondary'
              }`}
            >
              {autoScan
                ? (isTr ? 'Otomatik GPS: Açık' : 'Auto-GPS: On')
                : (isTr ? 'Otomatik GPS: Kapalı' : 'Auto-GPS: Off')}
            </button>
          </div>
        </div>

        <div className="relative max-w-3xl">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runQuerySearch(query);
            }}
            className="flex items-center gap-2 glass-input rounded-3xl p-1.5"
          >
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={query}
                onFocus={() => setShowSuggestions(true)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setShowSuggestions(true);
                }}
                placeholder={isTr ? 'İlçe, şehir veya kasaba yazın…' : 'Type any district, city, or town…'}
                className="w-full h-10 pl-10 pr-3 bg-transparent text-sm text-white placeholder:text-slate-400 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading || query.trim().length < 2}
              className="glass-btn-primary px-5 h-10 disabled:opacity-40 text-xs font-semibold rounded-2xl cursor-pointer shrink-0"
            >
              {loading ? (isTr ? 'Taranıyor…' : 'Scanning…') : (isTr ? 'Dosyayı aç' : 'Open')}
            </button>
          </form>

          {showSuggestions && query.trim().length >= 2 && (suggestions.length > 0 || searchingHits) && (
            <div className="absolute z-30 left-0 right-0 mt-2 glass-nav rounded-3xl overflow-hidden">
              {searchingHits && suggestions.length === 0 && (
                <p className="px-4 py-3 text-xs text-slate-400">{isTr ? 'Aranıyor…' : 'Searching…'}</p>
              )}
              {suggestions.map((hit, idx) => (
                <button
                  key={`${hit.latitude}-${hit.longitude}-${idx}`}
                  type="button"
                  onClick={() => {
                    setQuery(hit.name);
                    setShowSuggestions(false);
                    navigate(
                      `/places/explore?lat=${hit.latitude}&lng=${hit.longitude}&name=${encodeURIComponent(hit.name)}`,
                    );
                  }}
                  className="w-full text-left px-4 py-3 hover:bg-white/10 flex items-start justify-between gap-3 border-b border-white/8 last:border-b-0 cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-white truncate">{hit.name}</p>
                    <p className="text-xs text-slate-400 truncate">{hit.displayName}</p>
                  </div>
                  <span className="font-mono text-[10px] text-sky-300 bg-sky-400/15 px-2 py-0.5 rounded-md shrink-0 mt-0.5">
                    {hit.type}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {gpsStatus && <p className="text-xs font-mono text-sky-300 tabular-nums">{gpsStatus}</p>}
      </section>

      {error && (
        <div className="glass-panel rounded-3xl p-4 border-red-400/30 text-sm text-red-200">{error}</div>
      )}

      {loading && (
        <div className="glass-panel rounded-3xl p-12 text-center text-sm text-slate-300">
          {isTr ? 'İlçe verileri, hava durumu, tarihçe ve mitoloji yükleniyor…' : 'Loading dossier…'}
        </div>
      )}

      {!loading && dossier && (
        <div ref={dossierRef} className="space-y-6 scroll-mt-24">
          <article className="glass-panel rounded-[2rem] overflow-hidden grid grid-cols-1 lg:grid-cols-12">
            <div className="lg:col-span-5 bg-slate-900/60 min-h-[250px]">
              {dossier.thumbnailUrl ? (
                <img
                  src={dossier.thumbnailUrl}
                  alt={dossier.placeName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center font-mono text-xs text-slate-400 gap-2">
                  <MapPin className="w-7 h-7 text-sky-300" />
                  <span>{dossier.latitude.toFixed(4)}°, {dossier.longitude.toFixed(4)}°</span>
                </div>
              )}
            </div>

            <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-5">
              <div className="space-y-2.5">
                <p className="font-mono text-xs text-sky-300">
                  {[dossier.suburb, dossier.district, dossier.city, dossier.country].filter(Boolean).join(' · ') || 'Global Location'}
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-semibold text-white">
                  {dossier.placeName}
                </h2>
                {dossier.summary && (
                  <p className="text-sm text-slate-300 leading-relaxed max-w-2xl">{dossier.summary}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-4 border-t border-white/10">
                <Link
                  to={`/places/explore?lat=${dossier.latitude.toFixed(5)}&lng=${dossier.longitude.toFixed(5)}&name=${encodeURIComponent(dossier.placeName)}`}
                  className="glass-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-2xl"
                >
                  <Box className="w-3.5 h-3.5" />
                  {isTr ? '3B Tam Sayfayı Aç' : 'Open 3D Page'}
                </Link>
                <button
                  type="button"
                  onClick={() => setShowArCam((v) => !v)}
                  className="glass-btn-secondary px-4 py-2 text-xs font-semibold rounded-2xl cursor-pointer"
                >
                  {showArCam ? (isTr ? 'AR kamerayı kapat' : 'Hide AR camera') : (isTr ? 'AR kamerayı aç' : 'Open AR camera')}
                </button>
                {dossier.wikipediaUrl && (
                  <a
                    href={dossier.wikipediaUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="glass-btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-2xl"
                  >
                    Wikipedia <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
                <span className="font-mono text-[11px] text-slate-400 ml-auto tabular-nums">
                  {dossier.latitude.toFixed(4)}°, {dossier.longitude.toFixed(4)}°
                </span>
              </div>
            </div>
          </article>

          {showArCam && (
            <BuiltInCameraViewer
              cameras={[]}
              contextTitle={dossier.placeName}
              contextSubtitle={[dossier.district, dossier.city, dossier.country].filter(Boolean).join(', ')}
              contextCoords={{ lat: dossier.latitude, lng: dossier.longitude }}
              fallbackImageUrl={dossier.thumbnailUrl}
              defaultMode="device"
              compact
            />
          )}

          {dossier.weather && (
            <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="glass-panel rounded-3xl p-4">
                <p className="text-xs text-slate-400">{isTr ? 'Sıcaklık' : 'Temperature'}</p>
                <p className="font-mono text-2xl font-medium text-white tabular-nums mt-1">{dossier.weather.temperatureC}°C</p>
                <p className="text-xs text-slate-300">{dossier.weather.conditionLabel}</p>
              </div>
              <div className="glass-panel rounded-3xl p-4">
                <p className="text-xs text-slate-400">{isTr ? 'Rüzgâr' : 'Wind'}</p>
                <p className="font-mono text-2xl font-medium text-white tabular-nums mt-1">{dossier.weather.windKmh} km/h</p>
                <p className="text-xs text-slate-300">{isTr ? `Hissedilen ${dossier.weather.feelsLikeC}°C` : `Feels like ${dossier.weather.feelsLikeC}°C`}</p>
              </div>
              <div className="glass-panel rounded-3xl p-4">
                <p className="text-xs text-slate-400">{isTr ? 'Bulutluluk' : 'Cloud cover'}</p>
                <p className="font-mono text-2xl font-medium text-white tabular-nums mt-1">{dossier.weather.cloudCoverPct}%</p>
                <p className="text-xs text-slate-300">{isTr ? `Nem %${dossier.weather.humidityPct}` : `Humidity ${dossier.weather.humidityPct}%`}</p>
              </div>
              <div className="glass-panel rounded-3xl p-4">
                <p className="text-xs text-slate-400">{isTr ? 'Gün ışığı' : 'Daylight'}</p>
                <p className="font-display text-2xl font-semibold text-white mt-1">{dossier.weather.isDay ? (isTr ? 'Gündüz' : 'Daytime') : (isTr ? 'Gece' : 'Nighttime')}</p>
                <p className="text-xs text-slate-300">Open-Meteo</p>
              </div>
            </section>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <section className="lg:col-span-7 glass-panel rounded-3xl p-6 space-y-3">
              <h3 className="font-display text-xl font-semibold text-white">
                {isTr ? 'Tarihçe ve Bağlam' : 'Deep History & Context'}
              </h3>
              <p className="text-sm text-slate-300 whitespace-pre-line leading-relaxed">
                {dossier.extendedHistory || dossier.summary || 'Extended archive text is currently unavailable for this coordinate.'}
              </p>
            </section>

            <section className="lg:col-span-5 glass-panel rounded-3xl p-6 space-y-3">
              <h3 className="font-display text-xl font-semibold text-white">
                {isTr ? 'Mitoloji ve Efsaneler' : 'Mythology & Legends'}
              </h3>
              {dossier.mythology.length === 0 ? (
                <p className="text-sm text-slate-400">
                  {isTr ? 'Ayrı mitoloji kaydı bulunamadı.' : 'No separate folklore entries matched this district.'}
                </p>
              ) : (
                <div className="divide-y divide-white/10">
                  {dossier.mythology.map((m, idx) => (
                    <div key={idx} className="py-3.5 space-y-1 first:pt-0">
                      <a
                        href={m.sourceUrl}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="font-display text-base font-semibold text-sky-300 hover:underline"
                      >
                        {m.title}
                      </a>
                      <p className="text-xs text-slate-300/85 leading-relaxed">{m.excerpt}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {dossier.nearbySites.length > 0 && (
            <section className="space-y-4">
              <h3 className="font-display text-xl font-semibold text-white">
                {isTr ? `Yakındaki Eserler (${dossier.nearbySites.length})` : `Nearby Landmarks (${dossier.nearbySites.length})`}
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {dossier.nearbySites.map((site) => (
                  <a
                    key={site.pageId}
                    href={site.url}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="group glass-card rounded-3xl overflow-hidden flex flex-col"
                  >
                    <div className="aspect-[16/10] bg-slate-900/60 overflow-hidden">
                      {site.thumbnailUrl ? (
                        <img
                          src={site.thumbnailUrl}
                          alt={site.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center font-mono text-xs text-slate-400 tabular-nums">
                          {site.distanceM < 1000 ? `${site.distanceM} m` : `${(site.distanceM / 1000).toFixed(1)} km`}
                        </div>
                      )}
                    </div>
                    <div className="p-4 space-y-1">
                      <p className="font-mono text-[11px] text-sky-300 tabular-nums">
                        {site.distanceM < 1000 ? `${site.distanceM} m` : `${(site.distanceM / 1000).toFixed(1)} km`}
                      </p>
                      <h4 className="font-display text-base font-semibold text-white group-hover:text-sky-200">
                        {site.title}
                      </h4>
                      {site.summary && <p className="text-xs text-slate-300/80 line-clamp-2">{site.summary}</p>}
                    </div>
                  </a>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      <section className="space-y-5 pt-4 border-t border-white/10">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-semibold text-white">
              {isTr
                ? 'Tüm Dünya Ülke, İl ve İlçeleri Dizini'
                : 'Complete World Countries, Provinces & Districts'}
            </h2>
            <p className="text-xs text-slate-400">
              {isTr
                ? `${fmtNum(dirStats.countries)} ülke, ${fmtNum(dirStats.states)} il/eyalet ve ${fmtNum(dirStats.cities)} ilçe/şehir çevrimdışı indekste hazır; köy ve mahalleler için yukarıdaki canlı aramayı kullanın.`
                : `${fmtNum(dirStats.countries)} countries, ${fmtNum(dirStats.states)} states/provinces, and ${fmtNum(dirStats.cities)} districts/cities indexed locally. Use live search above for villages and neighborhoods.`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex rounded-2xl border border-white/10 bg-white/5 p-1">
              <button
                type="button"
                onClick={() => {
                  setDirMode('countries');
                  setSelectedCountry(null);
                  setSelectedState(null);
                }}
                className={`px-3 py-1 rounded-xl text-xs font-medium cursor-pointer transition-colors ${
                  !showingCities && dirMode === 'countries'
                    ? 'bg-white text-[#0B1220]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {isTr ? `Ülkeler (${fmtNum(dirStats.countries)})` : `Countries (${fmtNum(dirStats.countries)})`}
              </button>
              <button
                type="button"
                onClick={() => {
                  setDirMode('cities');
                  setSelectedCountry(null);
                  setSelectedState(null);
                }}
                className={`px-3 py-1 rounded-xl text-xs font-medium cursor-pointer transition-colors ${
                  dirMode === 'cities' && !selectedCountry
                    ? 'bg-white text-[#0B1220]'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {isTr ? `Tüm İlçeler (${fmtNum(dirStats.cities)})` : `All Districts (${fmtNum(dirStats.cities)})`}
              </button>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={districtFilter}
                onChange={(e) => setDistrictFilter(e.target.value)}
                placeholder={
                  selectedState
                    ? (isTr ? `${selectedState.name} içinde ara…` : `Filter in ${selectedState.name}…`)
                    : selectedCountry
                      ? (isTr ? `${selectedCountry.name} illerinde ara…` : `Filter provinces in ${selectedCountry.name}…`)
                      : (isTr ? '148.000+ ilçe içinde ara…' : 'Search 148,000+ districts…')
                }
                className="w-full h-9 pl-9 pr-3 glass-input rounded-2xl text-xs placeholder:text-slate-400"
              />
            </div>
          </div>
        </div>

        {/* Continent Tabs */}
        {!selectedCountry && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {REGION_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setDistrictRegion(tab.id);
                  setSelectedCountry(null);
                  setSelectedState(null);
                }}
                className={`px-3.5 py-1.5 rounded-2xl text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                  districtRegion === tab.id
                    ? 'bg-white text-[#0B1220] border-white'
                    : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/12'
                }`}
              >
                {isTr ? tab.labelTr : tab.labelEn}
              </button>
            ))}
          </div>
        )}

        {/* Drill-down Breadcrumb */}
        {(selectedCountry || selectedState) && (
          <div className="glass-panel rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <button
                type="button"
                onClick={() => {
                  setSelectedCountry(null);
                  setSelectedState(null);
                  setDistrictFilter('');
                  setDirMode('countries');
                }}
                className="text-sky-300 hover:text-sky-200 font-medium cursor-pointer"
              >
                {isTr ? 'Tüm Dünya' : 'All World'}
              </button>
              {selectedCountry && (
                <>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedState(null);
                      setDistrictFilter('');
                      setDirMode('countries');
                    }}
                    className={`cursor-pointer ${selectedState ? 'text-sky-300 hover:text-sky-200 font-medium' : 'text-white font-semibold'}`}
                  >
                    {selectedCountry.flag} {selectedCountry.name}
                  </button>
                </>
              )}
              {selectedState && (
                <>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
                  <span className="text-white font-semibold">{selectedState.name}</span>
                </>
              )}
            </div>

            <div className="flex items-center gap-2">
              {selectedCountry && !selectedState && (
                <button
                  type="button"
                  onClick={() => {
                    setDistrictFilter('');
                    setDirMode(dirMode === 'cities' ? 'countries' : 'cities');
                  }}
                  className="px-3 py-1 rounded-xl text-[11px] font-medium bg-white/10 hover:bg-white/20 text-white cursor-pointer transition-colors"
                >
                  {dirMode === 'cities'
                    ? (isTr ? `İller (${fmtNum(selectedCountry.stateCount)})` : `Provinces (${fmtNum(selectedCountry.stateCount)})`)
                    : (isTr ? `Tüm İlçeleri Göster (${fmtNum(selectedCountry.cityCount)})` : `All Districts (${fmtNum(selectedCountry.cityCount)})`)}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  if (selectedState) {
                    setSelectedState(null);
                    setDirMode('countries');
                  } else {
                    setSelectedCountry(null);
                    setDirMode('countries');
                  }
                  setDistrictFilter('');
                }}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-xl text-[11px] font-medium bg-white/6 hover:bg-white/14 text-slate-200 border border-white/10 cursor-pointer"
              >
                <ArrowLeft className="w-3 h-3" />
                {isTr ? 'Geri' : 'Back'}
              </button>
            </div>
          </div>
        )}

        {/* Level 1: Countries */}
        {!selectedCountry && !showingCities && (
          <div className="space-y-3">
            {countriesLoading ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5">
                {Array.from({ length: 10 }).map((_, i) => (
                  <div key={i} className="glass-card rounded-2xl h-20 animate-pulse" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5">
                {filteredCountries.map((c) => (
                  <button
                    key={c.isoCode}
                    type="button"
                    onClick={() => {
                      setSelectedCountry(c);
                      setSelectedState(null);
                      setDistrictFilter('');
                      setDirMode('countries');
                    }}
                    className="glass-card rounded-2xl text-left p-3.5 cursor-pointer flex items-center justify-between gap-2 group"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate group-hover:text-sky-200">
                        <span className="mr-1.5">{c.flag}</span>
                        {c.name}
                      </p>
                      <p className="font-mono text-[11px] text-slate-400 tabular-nums mt-1">
                        {fmtNum(c.stateCount)} {isTr ? 'il' : 'states'} · {fmtNum(c.cityCount)} {isTr ? 'ilçe' : 'cities'}
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-sky-300 shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Level 2: States / Provinces */}
        {selectedCountry && !selectedState && dirMode === 'countries' && (
          <div className="space-y-3">
            {statesLoading ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5">
                {Array.from({ length: 10 }).map((_, i) => (
                  <div key={i} className="glass-card rounded-2xl h-16 animate-pulse" />
                ))}
              </div>
            ) : states.length === 0 ? (
              <div className="glass-panel rounded-2xl p-6 text-center space-y-3">
                <p className="text-xs text-slate-300">
                  {isTr ? 'Bu ülke için alt eyalet/il eşleşmedi.' : 'No provinces matched.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setDistrictFilter('');
                    setDirMode('cities');
                  }}
                  className="glass-btn-primary px-4 py-2 rounded-2xl text-xs font-semibold cursor-pointer"
                >
                  {isTr ? 'Ülkenin Tüm İlçelerini Listele' : 'List All Districts in Country'}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5">
                {states.map((s) => (
                  <button
                    key={`${s.countryCode}-${s.isoCode}`}
                    type="button"
                    onClick={() => {
                      if (s.cityCount === 0) {
                        setQuery(s.name);
                        void runCoordScan(s.lat, s.lng, true);
                      } else {
                        setSelectedState(s);
                        setDistrictFilter('');
                      }
                    }}
                    className="glass-card rounded-2xl text-left p-3.5 cursor-pointer flex items-center justify-between gap-2 group"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white truncate group-hover:text-sky-200">{s.name}</p>
                      <p className="font-mono text-[11px] text-slate-400 tabular-nums mt-0.5">
                        {fmtNum(s.cityCount)} {isTr ? 'ilçe / şehir' : 'districts'}
                      </p>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-sky-300 shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Level 3: Cities & Districts */}
        {showingCities && (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="font-mono tabular-nums">
                {isTr
                  ? `${fmtNum(cities.length)} / ${fmtNum(citiesTotal)} ilçe ve şehir gösteriliyor`
                  : `Showing ${fmtNum(cities.length)} / ${fmtNum(citiesTotal)} districts & cities`}
              </span>
            </div>

            {citiesLoading && cities.length === 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
                {Array.from({ length: 12 }).map((_, i) => (
                  <div key={i} className="glass-card rounded-2xl h-16 animate-pulse" />
                ))}
              </div>
            ) : cities.length === 0 ? (
              <div className="glass-panel rounded-2xl p-6 text-center space-y-2">
                <p className="text-xs text-slate-300">
                  {isTr
                    ? 'Yerel indekste sonuç bulunamadı. En küçük köy veya mahalle için yukarıdaki canlı aramayı kullanabilirsiniz.'
                    : 'No matches in the local index. Try the live OpenStreetMap search above for smaller towns or neighborhoods.'}
                </p>
                {districtFilter.trim().length >= 2 && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery(districtFilter.trim());
                      void runQuerySearch(districtFilter.trim());
                    }}
                    className="glass-btn-primary px-4 py-2 rounded-2xl text-xs font-semibold cursor-pointer mt-2"
                  >
                    {isTr ? `"${districtFilter.trim()}" canlı ara` : `Live scan "${districtFilter.trim()}"`}
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
                  {cities.map((d) => (
                    <Link
                      key={d.id}
                      to={`/places/${encodeURIComponent(d.id)}`}
                      className="glass-card rounded-2xl text-left p-3 group block"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <p className="text-xs font-semibold text-white truncate group-hover:text-sky-200">{d.name}</p>
                        <span className="font-mono text-[9px] text-sky-300/80 shrink-0">3B</span>
                      </div>
                      <p className="text-[11px] text-slate-400 truncate mt-0.5">
                        {d.countryFlag ? `${d.countryFlag} ` : ''}
                        {d.stateName && d.stateName !== d.countryName ? `${d.stateName}, ` : ''}
                        {d.countryName}
                      </p>
                    </Link>
                  ))}
                </div>

                {cities.length < citiesTotal && (
                  <div className="flex justify-center pt-2">
                    <button
                      type="button"
                      disabled={citiesLoading}
                      onClick={() =>
                        loadCities({
                          offset: dirOffset,
                          append: true,
                          country: selectedCountry?.isoCode,
                          state: selectedState?.isoCode,
                          region: selectedCountry ? undefined : districtRegion,
                          q: districtFilter.trim() || undefined,
                        })
                      }
                      className="glass-btn-secondary px-6 py-2.5 rounded-2xl text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {citiesLoading
                        ? (isTr ? 'Yükleniyor…' : 'Loading…')
                        : (isTr
                          ? `Daha fazla göster (${fmtNum(citiesTotal - cities.length)} kaldı)`
                          : `Load more (${fmtNum(citiesTotal - cities.length)} left)`)}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
