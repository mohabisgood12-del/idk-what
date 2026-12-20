import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Camera, Clock, Compass, Globe2, Hourglass, Landmark, Layers, Loader2, LocateFixed, MapPin, Newspaper, Orbit, Search, Sparkles, Users } from 'lucide-react';
import type { LocationSummaryDTO } from '../../shared/contracts.ts';
import {
  api,
  type ChronosCivilizationDTO,
  type ChronosFigureDTO,
  type GlobalCityDTO,
} from '../lib/api.ts';
import { useApp } from '../context/AuthContext.tsx';
import { UI_COPY, formatCategoryLabel, formatNumber, formatRegionLabel, formatYear } from '../lib/i18n.ts';
import { EXTRA_COPY } from '../lib/extraCopy.ts';
import { QUICK_JUMP_CITIES } from '../lib/i18nData.ts';
import { ArchivalPlate } from '../components/ArchivalPlate.tsx';
import { MiniGlobe3D } from '../components/MiniGlobe3D.tsx';

function getMacroRegion(region: string, country: string): string {
  if (country === 'Türkiye' || country === 'Turkey') return 'Türkiye';
  return region;
}

export function HomeAtlasPage() {
  const { lang } = useApp();
  const t = UI_COPY[lang];
  const extra = EXTRA_COPY[lang];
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
  const [figureMatches, setFigureMatches] = useState<ChronosFigureDTO[]>([]);
  const [civMatches, setCivMatches] = useState<ChronosCivilizationDTO[]>([]);
  const [dropdownLoading, setDropdownLoading] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [macroRegion, setMacroRegion] = useState('');
  const [category, setCategory] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setCityMatches([]);
      setFigureMatches([]);
      setCivMatches([]);
      setDropdownLoading(false);
      return;
    }
    let alive = true;
    setDropdownLoading(true);
    const timer = window.setTimeout(() => {
      Promise.all([
        api.chronosFigures({ q, limit: 4 }).catch(() => ({ items: [] as ChronosFigureDTO[] })),
        api.chronosCivilizations({ q, limit: 3 }).catch(() => ({ items: [] as ChronosCivilizationDTO[] })),
        api.worldCities({ q, limit: 5 }).catch(() => ({ items: [] as GlobalCityDTO[] })),
      ])
        .then(([figRes, civRes, cityRes]) => {
          if (!alive) return;
          setFigureMatches(figRes.items);
          setCivMatches(civRes.items);
          setCityMatches(cityRes.items);
        })
        .finally(() => {
          if (alive) setDropdownLoading(false);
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

  const monumentMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    return locations
      .filter((l) =>
        `${l.localizedName} ${l.officialName} ${l.city} ${l.country} ${l.altNames.join(' ')}`
          .toLowerCase()
          .includes(q),
      )
      .slice(0, 4);
  }, [locations, searchQuery]);

  const handleGlobalJump = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    setShowDropdown(false);
    if (q.length >= 2) {
      navigate(`/research?q=${encodeURIComponent(q)}`);
    } else {
      navigate('/research');
    }
  };

  return (
    <div className="space-y-12 pt-4">
      {/* Serious Frosted Glass Hero */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="glass-panel rounded-[2rem] px-6 sm:px-10 py-10 sm:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-sky-300">
              {t.heroKicker}
            </p>

            <h1 className="font-display text-[clamp(2.2rem,4.4vw,3.7rem)] font-semibold leading-[1.08] tracking-tight text-white">
              {t.heroTitle}
            </h1>

            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
              {`${formatNumber(worldDirStats.countries, lang)} ${t.countries}, ${formatNumber(worldDirStats.states, lang)} ${t.states}, ${formatNumber(worldDirStats.cities, lang)} ${t.districts} · ${stats?.locations ?? 72} ${t.monuments}, ${stats?.authorizedCameras ?? 150} ${t.cameras}, ${formatNumber(archiveStats.figures, lang)}+ ${t.figures}, ${formatNumber(archiveStats.civilizations, lang)} ${t.civilizations}.`}
            </p>

            <div className="relative max-w-xl">
              <form
                onSubmit={handleGlobalJump}
                className="flex items-center gap-2 glass-input rounded-3xl p-1.5"
              >
                <div className="relative flex-1 min-w-0">
                  <Search className="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchQuery}
                    onFocus={() => setShowDropdown(true)}
                    onBlur={() => window.setTimeout(() => setShowDropdown(false), 180)}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setShowDropdown(true);
                    }}
                    placeholder={t.searchPlaceholder}
                    className="w-full h-10 ps-10 pe-3 bg-transparent text-sm text-white placeholder:text-slate-400 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="glass-btn-primary px-5 h-10 text-xs font-semibold rounded-2xl cursor-pointer whitespace-nowrap shrink-0"
                >
                  {t.search}
                </button>
              </form>

              {showDropdown && searchQuery.trim().length >= 2 && (
                <div className="absolute z-30 start-0 end-0 mt-2 glass-nav rounded-3xl p-2 shadow-2xl max-h-96 overflow-y-auto space-y-1">
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setShowDropdown(false);
                      navigate(`/research?q=${encodeURIComponent(searchQuery.trim())}`);
                    }}
                    className="w-full text-start px-3 py-2.5 rounded-2xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/25 transition-colors flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <span className="text-xs font-semibold text-sky-200 inline-flex items-center gap-2 truncate">
                      <Sparkles className="w-3.5 h-3.5 shrink-0" />
                      {`${t.navResearch}: “${searchQuery.trim()}”`}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                  </button>

                  {dropdownLoading && (
                    <div className="px-3 py-2.5 text-xs text-slate-300 flex items-center gap-2">
                      <Loader2 className="w-3.5 h-3.5 text-sky-300 animate-spin shrink-0" />
                      <span>{t.searching}</span>
                    </div>
                  )}

                  {figureMatches.length > 0 && (
                    <>
                      <div className="px-3 pt-1.5 pb-1 text-[10px] font-mono uppercase tracking-wider text-amber-300 flex items-center justify-between">
                        <span>{`${t.figures} (${figureMatches.length})`}</span>
                      </div>
                      {figureMatches.map((fig) => (
                        <button
                          key={fig.id}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            setShowDropdown(false);
                            navigate(`/research?q=${encodeURIComponent(fig.name)}`);
                          }}
                          className="w-full text-start px-3 py-2 rounded-2xl hover:bg-white/10 transition-colors flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <span className="text-xs font-medium text-white truncate inline-flex items-center gap-2 min-w-0">
                            <Users className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                            <span className="truncate">{fig.name}</span>
                            <span className="text-slate-400 font-normal truncate">· {fig.role}</span>
                          </span>
                          <span className="text-[10px] font-mono text-slate-300 shrink-0 tabular-nums">
                            {formatYear(fig.birthYear, lang)}
                          </span>
                        </button>
                      ))}
                    </>
                  )}

                  {civMatches.length > 0 && (
                    <>
                      <div className="px-3 pt-1.5 pb-1 text-[10px] font-mono uppercase tracking-wider text-emerald-300">
                        {`${t.civilizations} (${civMatches.length})`}
                      </div>
                      {civMatches.map((civ) => (
                        <button
                          key={civ.id}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            setShowDropdown(false);
                            navigate(`/research?q=${encodeURIComponent(civ.name)}`);
                          }}
                          className="w-full text-start px-3 py-2 rounded-2xl hover:bg-white/10 transition-colors flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <span className="text-xs font-medium text-white truncate inline-flex items-center gap-2 min-w-0">
                            <Landmark className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                            <span className="truncate">{civ.name}</span>
                          </span>
                          <span className="text-[10px] font-mono text-slate-300 shrink-0 tabular-nums">
                            {formatYear(civ.startYear, lang)}
                          </span>
                        </button>
                      ))}
                    </>
                  )}

                  {monumentMatches.length > 0 && (
                    <>
                      <div className="px-3 pt-1.5 pb-1 text-[10px] font-mono uppercase tracking-wider text-teal-300">
                        {`${t.monuments} (${monumentMatches.length})`}
                      </div>
                      {monumentMatches.map((loc) => (
                        <button
                          key={loc.id}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            setShowDropdown(false);
                            navigate(`/locations/${loc.slug}`);
                          }}
                          className="w-full text-start px-3 py-2 rounded-2xl hover:bg-white/10 transition-colors flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <span className="text-xs font-medium text-white truncate inline-flex items-center gap-2 min-w-0">
                            <Compass className="w-3.5 h-3.5 text-teal-300 shrink-0" />
                            <span className="truncate">{loc.localizedName}</span>
                            <span className="text-slate-400 font-normal truncate">· {loc.city}</span>
                          </span>
                          <span className="text-[10px] font-mono text-slate-300 shrink-0 tabular-nums">
                            {loc.constructionDateText}
                          </span>
                        </button>
                      ))}
                    </>
                  )}

                  {cityMatches.length > 0 && (
                    <>
                      <div className="px-3 pt-1.5 pb-1 text-[10px] font-mono uppercase tracking-wider text-sky-300 flex items-center justify-between">
                        <span>{`${t.districts} (${cityMatches.length})`}</span>
                        <button
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            setShowDropdown(false);
                            navigate(`/scan?q=${encodeURIComponent(searchQuery.trim())}`);
                          }}
                          className="text-slate-300 hover:text-white cursor-pointer"
                        >
                          {t.allArrow}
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
                          className="w-full text-start px-3 py-2 rounded-2xl hover:bg-white/10 transition-colors flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <span className="text-xs font-medium text-white truncate">
                            {city.countryFlag ? `${city.countryFlag} ` : ''}
                            {city.name}
                            <span className="text-slate-400 font-normal">
                              {' '}· {[city.stateName, city.countryName].filter(Boolean).join(', ')}
                            </span>
                          </span>
                          <span className="text-[10px] font-mono text-sky-300 shrink-0">{formatRegionLabel(city.region, lang)}</span>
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
                {t.navResearch}
              </Link>
              <Link
                to="/scan"
                className="glass-btn-secondary inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium rounded-2xl"
              >
                <LocateFixed className="w-4 h-4 text-sky-300" />
                {t.navDistricts}
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs pt-1">
              <span className="text-slate-400">{t.quickJump}:</span>
              {QUICK_JUMP_CITIES.map((place) => (
                <button
                  key={place.query}
                  type="button"
                  onClick={() => navigate(`/places/explore?q=${encodeURIComponent(place.query)}`)}
                  className="px-2.5 py-1 rounded-xl bg-white/6 hover:bg-white/14 border border-white/10 text-slate-200 transition-colors cursor-pointer"
                >
                  {place.labels[lang] ?? place.labels.en}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col items-center justify-center">
            <div className="w-full max-w-[400px]">
              <MiniGlobe3D />
            </div>
            <p className="font-mono text-[11px] text-slate-400 tracking-wide">
              {t.brandSubtitle}
            </p>
          </div>
        </div>
      </section>

      {/* Glass Telemetry Strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Link to="/#collection" className="glass-card rounded-3xl p-5 space-y-1.5">
          <div className="flex items-center gap-2 text-xs text-slate-400 capitalize">
            <Compass className="w-4 h-4 text-sky-300" />
            {t.monuments}
          </div>
          <p className="font-mono text-2xl font-medium text-white tabular-nums">
            {formatNumber(stats?.locations ?? 72, lang)}
          </p>
        </Link>

        <Link to="/scan" className="glass-card rounded-3xl p-5 space-y-1.5">
          <div className="flex items-center gap-2 text-xs text-slate-400 capitalize">
            <MapPin className="w-4 h-4 text-sky-300" />
            {t.districts}
          </div>
          <p className="font-mono text-2xl font-medium text-white tabular-nums">
            {formatNumber(worldDirStats.cities, lang)}
          </p>
        </Link>

        <Link to="/cameras" className="glass-card rounded-3xl p-5 space-y-1.5">
          <div className="flex items-center gap-2 text-xs text-slate-400 capitalize">
            <Camera className="w-4 h-4 text-sky-300" />
            {t.cameras}
          </div>
          <p className="font-mono text-2xl font-medium text-white tabular-nums">
            {formatNumber(stats?.authorizedCameras ?? 150, lang)}
          </p>
        </Link>

        <Link to="/scan" className="glass-card rounded-3xl p-5 space-y-1.5">
          <div className="flex items-center gap-2 text-xs text-slate-400 capitalize">
            <Globe2 className="w-4 h-4 text-sky-300" />
            {t.countries}
          </div>
          <p className="font-mono text-2xl font-medium text-white tabular-nums">
            {formatNumber(worldDirStats.countries, lang)}
          </p>
        </Link>
      </section>

      {/* Explore Modules Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-4">
        <div className="flex items-end justify-between gap-4">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-white">
            {t.explore}
          </h2>
          <Link
            to="/categories"
            className="text-xs font-medium text-sky-300 hover:text-white inline-flex items-center gap-1 whitespace-nowrap"
          >
            {extra.navCategories} <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
          {[
            {
              to: '/categories',
              icon: Layers,
              title: extra.navCategories,
              meta: '10+',
              tone: 'text-sky-300',
            },
            {
              to: '/figures',
              icon: Users,
              title: t.navFigures,
              meta: `${formatNumber(archiveStats.figures, lang)}+`,
              tone: 'text-amber-300',
            },
            {
              to: '/civilizations',
              icon: Landmark,
              title: t.navCivilizations,
              meta: `${formatNumber(archiveStats.civilizations, lang)}`,
              tone: 'text-emerald-300',
            },
            {
              to: '/provinces',
              icon: MapPin,
              title: extra.navProvinces,
              meta: formatNumber(worldDirStats.states, lang),
              tone: 'text-cyan-300',
            },
            {
              to: '/eras',
              icon: Hourglass,
              title: extra.navEras,
              meta: formatNumber(6, lang),
              tone: 'text-violet-300',
            },
            {
              to: '/timeline',
              icon: Clock,
              title: t.navTimeline,
              meta: `3500 ${t.bce} – ${t.present}`,
              tone: 'text-indigo-300',
            },
            {
              to: '/solar-system',
              icon: Orbit,
              title: t.navSolar,
              meta: '3D',
              tone: 'text-teal-300',
            },
            {
              to: '/monitor',
              icon: Newspaper,
              title: t.navNews,
              meta: 'RSS',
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
                {t.exploreAtlas}
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                {t.heroKicker}
              </p>
            </div>
            <a
              href="#collection"
              className="text-xs font-medium text-sky-300 hover:text-white inline-flex items-center gap-1 whitespace-nowrap"
            >
              {t.all} <ArrowRight className="w-3.5 h-3.5" />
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
                    {t.openDossier} <ArrowRight className="w-3.5 h-3.5" />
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
              {t.navAtlas}
            </h2>
            <p className="font-mono text-xs text-slate-400 mt-1 tabular-nums">
              {formatNumber(filtered.length, lang)} / {formatNumber(locations.length, lang)} {t.monuments}
            </p>
          </div>
          <select
            aria-label={t.allCategories}
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="h-10 px-3.5 glass-input rounded-2xl text-xs font-medium cursor-pointer"
          >
            <option value="">{t.allCategories}</option>
            {categories.map((c) => (
              <option key={c} value={c}>{formatCategoryLabel(c, lang)}</option>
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
            {t.all}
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
              {formatRegionLabel(r, lang)}
            </button>
          ))}
        </div>

        {loading && (
          <div className="glass-panel rounded-3xl p-12 text-center text-sm text-slate-400">
            {t.loadingDossier}
          </div>
        )}

        {!loading && filtered.length === 0 && (
          <div className="glass-panel rounded-3xl p-10 text-center space-y-4">
            <p className="text-sm text-slate-300">{t.noResults}</p>
            <button
              type="button"
              onClick={() => navigate(`/scan?q=${encodeURIComponent(searchQuery)}`)}
              className="glass-btn-primary px-5 py-2.5 text-xs font-semibold rounded-2xl cursor-pointer"
            >
              {t.search} “{searchQuery}”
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
