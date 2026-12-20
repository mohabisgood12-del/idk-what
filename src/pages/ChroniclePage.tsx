import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Calendar, Landmark, Newspaper, Shuffle, Users } from 'lucide-react';
import { api, type ChronosCivilizationDTO, type ChronosEpochDTO, type ChronosFigureDTO } from '../lib/api.ts';
import { useApp } from '../context/AuthContext.tsx';
import { formatYear } from '../lib/i18n.ts';
import { getProductCopy } from '../lib/productCopy.ts';
import { EntityImage, dedupeMediaUrls } from '../lib/domainArt.ts';
import { soundFx } from '../lib/soundFx.ts';

const PIVOTAL_YEARS = [-2500, -480, -44, 330, 537, 800, 1095, 1453, 1557, 1789, 1919];

export function ChroniclePage() {
  const { lang } = useApp();
  const isTr = lang === 'tr';
  const pc = getProductCopy(lang);

  const [year, setYear] = useState(537);
  const [epoch, setEpoch] = useState<ChronosEpochDTO | null>(null);
  const [civs, setCivs] = useState<ChronosCivilizationDTO[]>([]);
  const [civTotal, setCivTotal] = useState(0);
  const [figures, setFigures] = useState<ChronosFigureDTO[]>([]);
  const [figTotal, setFigTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    api
      .chronosTimeline(year)
      .then((res) => {
        if (!alive) return;
        setEpoch(res.epoch);
        setCivs(dedupeMediaUrls(res.civilizations.slice(0, 6)));
        setCivTotal(res.civilizationsTotal);
        setFigures(dedupeMediaUrls(res.figures.slice(0, 8)));
        setFigTotal(res.figuresTotal);
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [year]);

  const spinRandomYear = () => {
    soundFx.click();
    const randomY = Math.round(Math.random() * 4400 - 2500);
    setYear(randomY);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 space-y-8 pb-8">
      {/* Editorial Broadsheet Masthead */}
      <header className="glass-panel rounded-[2.25rem] p-6 sm:p-9 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200/85 pb-5">
          <div className="space-y-2 max-w-2xl">
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-amber-700 inline-flex items-center gap-2">
              <Newspaper className="w-4 h-4" />
              {pc.navChronicle} · BROADSHEET DISPATCH
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-semibold text-[#0B1020] tracking-tight">
              {formatYear(year, lang)}
            </h1>
            {epoch && (
              <p className="text-sm text-[#1D4ED8] font-medium">
                {isTr ? epoch.labelTr : epoch.labelEn} — {isTr ? epoch.summaryTr : epoch.summaryEn}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={spinRandomYear}
            className="glass-button-primary inline-flex items-center gap-2 px-5 py-3 text-xs font-semibold cursor-pointer shrink-0 whitespace-nowrap"
          >
            <Shuffle className="w-4 h-4" />
            {isTr ? 'Rastgele Yıla Işınlan' : 'Spin Random Year'}
          </button>
        </div>

        {/* Year Slider & Pivotal Century Stamps */}
        <div className="space-y-3">
          <div className="flex items-center justify-between font-mono text-xs text-slate-500">
            <span>2500 BCE</span>
            <span className="text-[#0B1020] tabular-nums">{formatYear(year, lang)}</span>
            <span>2000 CE</span>
          </div>
          <input
            type="range"
            min={-2500}
            max={2000}
            step={1}
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="w-full accent-sky-400 cursor-pointer"
          />
          <div className="flex flex-wrap gap-1.5">
            {PIVOTAL_YEARS.map((py) => (
              <button
                key={py}
                type="button"
                onClick={() => {
                  soundFx.click();
                  setYear(py);
                }}
                className={`px-3 py-1 rounded-full font-mono text-[11px] border cursor-pointer transition-colors ${
                  year === py
                    ? 'bg-white text-[#0B1220] border-white'
                    : 'bg-slate-900/[0.05] text-slate-600 border-slate-200/85 hover:bg-slate-900/[0.05]'
                }`}
              >
                {formatYear(py, lang)}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Two-Column Broadsheet Dispatch */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Active Sovereignties & Capitals */}
        <section className="lg:col-span-5 glass-panel rounded-[2rem] p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-200/85 pb-3">
            <h2 className="font-display text-xl font-semibold text-[#0B1020] inline-flex items-center gap-2">
              <Landmark className="w-4 h-4 text-emerald-700" />
              {isTr ? 'Çağdaş Medeniyetler' : 'Active Powers'}
            </h2>
            <span className="font-mono text-xs text-emerald-700 tabular-nums">{civTotal}</span>
          </div>

          {loading ? (
            <p className="text-xs text-slate-500 py-8 text-center">Consulting chronicles...</p>
          ) : (
            <div className="space-y-3">
              {civs.map((c) => (
                <Link
                  key={c.id}
                  to={`/research?q=${encodeURIComponent(c.name)}`}
                  className="group rounded-2xl bg-slate-900/[0.05] hover:bg-slate-900/[0.05] border border-slate-200/85 p-3 flex items-center gap-3.5 transition-colors"
                >
                  <EntityImage
                    src={c.thumbnailUrl}
                    kind="civilization"
                    alt={c.name}
                    seed={`chr-civ-${year}-${c.id}`}
                    className="w-14 h-12 rounded-xl object-cover shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-sm font-semibold text-[#0B1020] group-hover:text-blue-700 truncate">
                      {c.name}
                    </p>
                    <p className="font-mono text-[11px] text-slate-500 truncate tabular-nums">
                      {c.capital} · {formatYear(c.startYear, lang)}–{formatYear(c.endYear, lang)}
                    </p>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Right Column: Notable Contemporaries Living Around This Year */}
        <section className="lg:col-span-7 glass-panel rounded-[2rem] p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-200/85 pb-3">
            <h2 className="font-display text-xl font-semibold text-[#0B1020] inline-flex items-center gap-2">
              <Users className="w-4 h-4 text-amber-700" />
              {isTr ? 'Bu Yılda Hayatta Olan İsimler' : 'Notable Figures Alive'}
            </h2>
            <span className="font-mono text-xs text-amber-700 tabular-nums">{figTotal}</span>
          </div>

          {loading ? (
            <p className="text-xs text-slate-500 py-8 text-center">Indexing contemporaries...</p>
          ) : figures.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">
              {isTr ? 'Bu yüzyıl için başka bir yıl deneyin.' : 'Try shifting the slider to inspect recorded figures.'}
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {figures.map((f) => (
                <Link
                  key={f.id}
                  to={`/research?q=${encodeURIComponent(f.name)}`}
                  className="group glass-card rounded-3xl overflow-hidden flex flex-col"
                >
                  <div className="aspect-[16/9] w-full bg-white/75">
                    <EntityImage
                      src={f.thumbnailUrl}
                      kind="figure"
                      alt={f.name}
                      seed={`chr-fig-${year}-${f.id}`}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-4 space-y-1">
                    <p className="font-mono text-[11px] text-amber-700 tabular-nums">
                      {f.role} · {formatYear(f.birthYear, lang)}
                    </p>
                    <h3 className="font-display text-sm font-semibold text-[#0B1020] group-hover:text-blue-700 truncate">
                      {f.name}
                    </h3>
                    <p className="text-[11px] text-slate-500 line-clamp-2">{f.summary}</p>
                  </div>
                </Link>
              ))}
            </div>
          )}

          <div className="pt-2 border-t border-slate-200/85 flex flex-wrap items-center justify-between gap-2 text-xs">
            <Link to="/timeline" className="text-[#1D4ED8] hover:text-[#0B1020] inline-flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" />
              {isTr ? 'Etkileşimli Zaman Çizelgesi' : 'Open Full Interactive Timeline'}
            </Link>
            <Link to="/learn" className="text-slate-600 hover:text-[#0B1020] inline-flex items-center gap-1">
              <BookOpen className="w-3.5 h-3.5" />
              {pc.navLearn}
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
