import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Camera, Clock, Compass, Globe2, Landmark, LocateFixed, MapPin, Newspaper, Orbit, Search, Sparkles, Users } from 'lucide-react';
import type { LocationSummaryDTO } from '../../shared/contracts.ts';
import { api, type GlobalCityDTO } from '../lib/api.ts';
import { useApp } from '../context/AuthContext.tsx';
import { UI_COPY, formatCategoryLabel } from '../lib/i18n.ts';
import { ArchivalPlate } from '../components/ArchivalPlate.tsx';
import { MiniGlobe3D } from '../components/MiniGlobe3D.tsx';

function getMacroRegion(region: string, country: string): string {
  if (country === 'Türkiye' || country === 'Turkey') return 'Türkiye';
  return region;
}

const QUICK_JUMP = ['Roma', 'Paris', 'Kyoto', 'Kahire', 'New York', 'Cusco', 'İstanbul', 'Sidney'];

export function HomeAtlasPage() {
  const { lang } = useApp();
  const isTr = lang === 'tr';
  const t = UI_COPY[lang];
  const navigate = useNavigate();

  const [locations, setLocations] = useState<LocationSummaryDTO[]>([]);
  const [stats, setStats] = useState<{ locations: number; authorizedCameras: number; arStudies: number } | null>(null);
  const [worldDirStats, setWorldDirStats] = useState<{ countries: number; states: number; cities: number }>({
    countries: 250,
    states: 4963,
    cities: 145884,
  });
  const [archiveStats, setArchiveStats] = useState<{ figures: number; civilizations: number }>({
    figures: 15000,
    civilizations: 2338,
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [cityMatches, setCityMatches] = useState<GlobalCityDTO[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [macroRegion, setMacroRegion] = useState('');
  const [category, setCategory] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setCityMatches([]);
      return;
    }
    let alive = true;
    const timer = window.setTimeout(() => {
      api
        .worldCities({ q, limit: 10 })
        .then((res) => {
          if (alive) setCityMatches(res.items);
        })
        .catch(() => {
          if (alive) setCityMatches([]);
        });
    }, 180);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [searchQuery]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([api.listLocations({ lang }), api.health(), api.worldStats(), api.chronosSummary().catch(() => null)])
      .then(([locRes, healthRes, dirRes, arcRes]) => {
        if (!active) return;
        setLocations(locRes.items);
        setStats({
          locations: healthRes.locations,
          authorizedCameras: healthRes.authorizedCameras,
          arStudies: healthRes.arStudies,
        });
        setWorldDirStats({
          countries: dirRes.countries,
          states: dirRes.states,
          cities: dirRes.cities,
        });
        if (arcRes) {
          setArchiveStats({
            figures: arcRes.figures,
            civilizations: arcRes.civilizations,
          });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [lang]);

  const regions = useMemo(
    () => [...new Set(locations.map((l) => getMacroRegion(l.region, l.country)))].sort(),
    [locations],
  );
  const categories = useMemo(() => [...new Set(locations.map((l) => l.category))].sort(), [locations]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return locations.filter((l) => {
      if (macroRegion && getMacroRegion(l.region, l.country) !== macroRegion) return false;
      if (category && l.category !== category) return false;
      if (q) {
        const hay = `${l.localizedName} ${l.officialName} ${l.city} ${l.country} ${l.periodLabel} ${l.altNames.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [locations, macroRegion, category, searchQuery]);

  const featuredWorld = useMemo(
    () => locations.filter((l) => Boolean(l.thumbnailUrl)),
    [locations],
  );

  const handleGlobalJump = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (q.length >= 2) {
      navigate(`/places/explore?q=${encodeURIComponent(q)}`);
    } else {
      navigate('/scan');
    }
  };

  return (
    <div className="space-y-12 pt-4">
      {/* Serious Frosted Glass Hero */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="glass-panel rounded-[2rem] px-6 sm:px-10 py-10 sm:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-sky-300">
              {isTr ? 'Küresel Tarih & Mimari Atlası' : 'Global Historical & Architectural Atlas'}
            </p>

            <h1 className="font-display text-[clamp(2.2rem,4.4vw,3.7rem)] font-semibold leading-[1.08] tracking-tight text-white">
              {isTr
                ? 'Her ilçeyi, anıtı ve canlı kamerayı tek cam arayüzde inceleyin.'
                : 'Every district, monument, and public camera in one unified atlas.'}
            </h1>

            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
              {isTr
                ? `${worldDirStats.countries.toLocaleString('tr-TR')} ülke, ${worldDirStats.states.toLocaleString('tr-TR')} il/eyalet ve ${worldDirStats.cities.toLocaleString('tr-TR')} ilçe/şehir; ${stats?.locations ?? 72} dünya anıtı, ${stats?.authorizedCameras ?? 150} kamera istasyonu, ${archiveStats.figures.toLocaleString('tr-TR')}+ tarihi figür, ${archiveStats.civilizations} medeniyet ve canlı Wikipedia araştırması.`
                : `${worldDirStats.countries.toLocaleString('en-US')} countries, ${worldDirStats.states.toLocaleString('en-US')} states/provinces, and ${worldDirStats.cities.toLocaleString('en-US')} districts/cities; ${stats?.locations ?? 72} monuments, ${stats?.authorizedCameras ?? 150} cameras, ${archiveStats.figures.toLocaleString('en-US')}+ historical figures, ${archiveStats.civilizations} civilizations, and live Wikipedia research.`}
            </p>

            <div className="relative max-w-xl">
              <form
                onSubmit={handleGlobalJump}
                className="flex items-center gap-2 glass-input rounded-3xl p-1.5"
              >
                <div className="relative flex-1 min-w-0">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onFocus={() => setShowDropdown(true)}
                    onBlur={() => window.setTimeout(() => setShowDropdown(false), 180)}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setShowDropdown(true);
                    }}
                    placeholder={isTr ? 'İlçe, şehir veya anıt ara… (örn. Paris, London)' : 'Search any district, city, or monument…'}
                    className="w-full h-10 pl-10 pr-3 bg-transparent text-sm text-white placeholder:text-slate-400 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="glass-btn-primary px-5 h-10 text-xs font-semibold rounded-2xl cursor-pointer whitespace-nowrap shrink-0"
                >
                  {isTr ? 'Tara' : 'Scan'}
                </button>
              </form>

              {showDropdown && searchQuery.trim().length >= 2 && (
                <div className="absolute z-30 left-0 right-0 mt-2 glass-nav rounded-3xl p-2 shadow-2xl max-h-80 overflow-y-auto space-y-1">
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setShowDropdown(false);
                      navigate(`/research?q=${encodeURIComponent(searchQuery.trim())}`);
                    }}
                    className="w-full text-left px-3 py-2.5 rounded-2xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/25 transition-colors flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="text-xs font-semibold text-sky-200 inline-flex items-center gap-2 truncate">
                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                      {isTr ? `“${searchQuery.trim()}” için Tümünde Araştır (Wiki + Arşiv)` : `Research “${searchQuery.trim()}” (Wiki + Archive)`}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                  </button>
                  {cityMatches.length > 0 && (
                    <>
                      <div className="px-3 pt-1.5 pb-1 text-[10px] font-mono uppercase tracking-wider text-sky-300 flex items-center justify-between">
                        <span>{isTr ? `Eşleşen Yerleşimler (${cityMatches.length})` : `Matching Cities (${cityMatches.length})`}</span>
                        <button
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            navigate(`/places/explore?q=${encodeURIComponent(searchQuery.trim())}`);
                          }}
                          className="text-slate-300 hover:text-white cursor-pointer"
                        >
                          {isTr ? 'Tümünü gör →' : 'See all →'}
                        </button>
                      </div>
                      {cityMatches.map((city) => (
                        <button
                          key={city.id}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            setShowDropdown(false);
                            navigate(`/places/${encodeURIComponent(city.id)}`);
                          }}
                          className="w-full text-left px-3 py-2 rounded-2xl hover:bg-white/10 transition-colors flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <span className="text-xs font-medium text-white truncate">
                            {city.countryFlag ? `${city.countryFlag} ` : ''}
                            {city.name}
                            <span className="text-slate-400 font-normal">
                              {' '}· {[city.stateName, city.countryName].filter(Boolean).join(', ')}
                            </span>
                          </span>
                          <span className="text-[10px] font-mono text-sky-300 shrink-0">{city.region}</span>
                        </button>
                      ))}
                    </>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/map"
                className="glass-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-2xl"
              >
                <Compass className="w-4 h-4" />
                {t.viewMap}
              </Link>
              <Link
                to="/research"
                className="glass-btn-secondary inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium rounded-2xl"
              >
                <Sparkles className="w-4 h-4 text-sky-300" />
                {isTr ? 'Prime Araştır' : 'Prime Research'}
              </Link>
              <Link
                to="/scan"
                className="glass-btn-secondary inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium rounded-2xl"
              >
                <LocateFixed className="w-4 h-4 text-sky-300" />
                {isTr ? 'Konumumu tara' : 'Scan location'}
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs pt-1">
              <span className="text-slate-400">{isTr ? 'Hızlı erişim:' : 'Quick access:'}</span>
              {QUICK_JUMP.map((place) => (
                <button
                  key={place}
                  type="button"
                  onClick={() => navigate(`/places/explore?q=${encodeURIComponent(place)}`)}
                  className="px-2.5 py-1 rounded-xl bg-white/6 hover:bg-white/14 border border-white/10 text-slate-200 transition-colors cursor-pointer"
                >
                  {place}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col items-center justify-center">
            <div className="w-full max-w-[400px]">
              <MiniGlobe3D />
            </div>
            <p className="font-mono text-[11px] text-slate-400 tracking-wide">
              {isTr ? 'İnteraktif küre · sürükleyerek döndürün' : 'Interactive globe · drag to rotate'}
            </p>
          </div>
        </div>
      </section>

      {/* Glass Telemetry Strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Link to="/#collection" className="glass-card rounded-3xl p-5 space-y-1.5">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Compass className="w-4 h-4 text-sky-300" />
            {isTr ? 'Kayıtlı Anıt' : 'Curated Monuments'}
          </div>
          <p className="font-mono text-2xl font-medium text-white tabular-nums">
            {stats?.locations ?? 72}
          </p>
        </Link>

        <Link to="/scan" className="glass-card rounded-3xl p-5 space-y-1.5">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <MapPin className="w-4 h-4 text-sky-300" />
            {isTr ? 'Dünya İlçesi & Şehri' : 'Global Districts'}
          </div>
          <p className="font-mono text-2xl font-medium text-white tabular-nums">
            {worldDirStats.cities.toLocaleString(isTr ? 'tr-TR' : 'en-US')}
          </p>
        </Link>

        <Link to="/cameras" className="glass-card rounded-3xl p-5 space-y-1.5">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Camera className="w-4 h-4 text-sky-300" />
            {isTr ? 'Kamera İstasyonu' : 'Camera Stations'}
          </div>
          <p className="font-mono text-2xl font-medium text-white tabular-nums">
            {stats?.authorizedCameras ?? 150}
          </p>
        </Link>

        <Link to="/scan" className="glass-card rounded-3xl p-5 space-y-1.5">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Globe2 className="w-4 h-4 text-sky-300" />
            {isTr ? 'Ülke Kapsamı' : 'Countries'}
          </div>
          <p className="font-mono text-2xl font-medium text-white tabular-nums">
            {worldDirStats.countries.toLocaleString(isTr ? 'tr-TR' : 'en-US')}
          </p>
        </Link>
      </section>

      {/* Explore Modules Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-4">
        <div className="flex items-end justify-between gap-4">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white">
            {isTr ? 'Arşiv ve Araçları Keşfet' : 'Explore Archives & Tools'}
          </h2>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
          {[
            {
              to: '/research',
              icon: Sparkles,
              title: isTr ? 'Prime Araştır' : 'Prime Research',
              meta: isTr ? 'Wiki + Tüm Arşiv' : 'Wiki + Full Archive',
              tone: 'text-sky-300',
            },
            {
              to: '/figures',
              icon: Users,
              title: isTr ? 'Tarihi Figürler' : 'Historical Figures',
              meta: `${archiveStats.figures.toLocaleString(isTr ? 'tr-TR' : 'en-US')}+`,
              tone: 'text-amber-300',
            },
            {
              to: '/civilizations',
              icon: Landmark,
              title: isTr ? 'Medeniyetler' : 'Civilizations',
              meta: `${archiveStats.civilizations} ${isTr ? 'uygarlık' : 'records'}`,
              tone: 'text-emerald-300',
            },
            {
              to: '/timeline',
              icon: Clock,
              title: isTr ? 'Zaman Çizelgesi' : 'Timeline',
              meta: isTr ? 'MÖ 3500 – Günümüz' : '3500 BCE – Present',
              tone: 'text-violet-300',
            },
            {
              to: '/solar-system',
              icon: Orbit,
              title: isTr ? 'Güneş Sistemi' : 'Solar System',
              meta: isTr ? '3B Yörünge' : '3D Orrery',
              tone: 'text-cyan-300',
            },
            {
              to: '/monitor',
              icon: Newspaper,
              title: isTr ? 'Küresel Akış' : 'World Monitor',
              meta: isTr ? 'Canlı Haberler' : 'Live News',
              tone: 'text-rose-300',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className="group glass-card rounded-3xl p-4 space-y-2.5 flex flex-col justify-between"
              >
                <Icon className={`w-5 h-5 ${item.tone}`} />
                <div>
                  <p className="font-display text-sm font-semibold text-white group-hover:text-sky-200 transition-colors leading-snug">
                    {item.title}
                  </p>
                  <p className="font-mono text-[11px] text-slate-400 mt-0.5 tabular-nums">
                    {item.meta}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Selected Exhibitions */}
      {featuredWorld.length > 0 && !searchQuery && !macroRegion && !category && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white">
                {isTr ? 'Öne Çıkan Eserler' : 'Featured Landmarks'}
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                {isTr ? 'Canlı hava verisi, mitoloji arşivi ve 3B yapı incelemesi hazır.' : 'Live weather, mythology dossiers, and 3D architectural models.'}
              </p>
            </div>
            <a
              href="#collection"
              className="text-xs font-medium text-sky-300 hover:text-white inline-flex items-center gap-1 whitespace-nowrap"
            >
              {isTr ? 'Tüm katalog' : 'Full catalog'} <ArrowRight className="w-3.5 h-3.5" />
            </a>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {featuredWorld.slice(0, 6).map((site) => (
              <Link
                key={site.id}
                to={`/locations/${site.slug}`}
                className="group glass-card rounded-3xl overflow-hidden flex flex-col"
              >
                <ArchivalPlate
                  title={site.localizedName}
                  accessionCode={site.accessionCode}
                  category={site.category}
                  thumbnailUrl={site.thumbnailUrl}
                  city={site.city}
                  dateText={site.constructionDateText}
                  className="aspect-[16/10]"
                />
                <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <p className="font-mono text-[11px] text-sky-300 tabular-nums">
                      {site.city}, {site.country} · {site.constructionDateText}
                    </p>
                    <h3 className="font-display text-lg font-semibold text-white group-hover:text-sky-200 transition-colors leading-snug">
                      {site.localizedName}
                    </h3>
                    <p className="text-xs text-slate-300/85 line-clamp-2 leading-relaxed">
                      {site.excerpt}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-200 group-hover:text-sky-300">
                    {isTr ? 'Dosyayı aç' : 'Open dossier'} <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Full Collection */}
      <section id="collection" className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6 pb-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-t border-white/10 pt-10">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white">
              {isTr ? 'Dünya Koleksiyonu' : 'World Collection'}
            </h2>
            <p className="font-mono text-xs text-slate-400 mt-1 tabular-nums">
              {filtered.length} / {locations.length} {isTr ? 'kayıt' : 'records'}
            </p>
          </div>
          <select
            aria-label="Filter by category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="h-10 px-3.5 glass-input rounded-2xl text-xs font-medium cursor-pointer"
          >
            <option value="">{t.allCategories}</option>
            {categories.map((c) => (
              <option key={c} value={c}>{formatCategoryLabel(c)}</option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setMacroRegion('')}
            className={`px-3.5 py-1.5 rounded-2xl text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
              macroRegion === ''
                ? 'bg-white text-[#0B1220] border-white'
                : 'bg-white/5 text-slate-300 border-white/12 hover:bg-white/10'
            }`}
          >
            {isTr ? 'Tümü' : 'All'}
          </button>
          {regions.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setMacroRegion(r)}
              className={`px-3.5 py-1.5 rounded-2xl text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                macroRegion === r
                  ? 'bg-white text-[#0B1220] border-white'
                  : 'bg-white/5 text-slate-300 border-white/12 hover:bg-white/10'
              }`}
            >
              {r}
            </button>
          ))}
        </div>

        {loading && (
          <div className="glass-panel rounded-3xl p-12 text-center text-sm text-slate-400">
            {isTr ? 'Atlas yükleniyor…' : 'Loading atlas…'}
          </div>
        )}

        {!loading && filtered.length === 0 && (
          <div className="glass-panel rounded-3xl p-10 text-center space-y-4">
            <p className="text-sm text-slate-300">
              {isTr
                ? `“${searchQuery}” sabit arşivde bulunamadı. Dünya veritabanından canlı tarayabilirsiniz.`
                : `No curated entry matched “${searchQuery}”. Scan it live from the global database.`}
            </p>
            <button
              type="button"
              onClick={() => navigate(`/scan?q=${encodeURIComponent(searchQuery)}`)}
              className="glass-btn-primary px-5 py-2.5 text-xs font-semibold rounded-2xl cursor-pointer"
            >
              {isTr ? `“${searchQuery}” konumunu tara` : `Scan “${searchQuery}” live`}
            </button>
          </div>
        )}

        {!loading && filtered.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((site) => (
              <Link
                key={site.id}
                to={`/locations/${site.slug}`}
                className="group glass-card rounded-3xl overflow-hidden flex flex-col"
              >
                <ArchivalPlate
                  title={site.localizedName}
                  accessionCode={site.accessionCode}
                  category={site.category}
                  thumbnailUrl={site.thumbnailUrl}
                  city={site.city}
                  dateText={site.constructionDateText}
                  className="aspect-[16/10]"
                />
                <div className="p-4 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-display text-base font-semibold text-white group-hover:text-sky-200 transition-colors truncate">
                      {site.localizedName}
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5 truncate">
                      {site.city}, {site.country}
                    </p>
                  </div>
                  <span className="font-mono text-[11px] text-slate-300 bg-white/8 border border-white/10 px-2 py-0.5 rounded-xl tabular-nums shrink-0">
                    {site.constructionDateText}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
