import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, Landmark, Pause, Play, Users } from 'lucide-react';
import {
  api,
  type ChronosCivilizationDTO,
  type ChronosEpochDTO,
  type ChronosFigureDTO,
} from '../lib/api.ts';
import { useApp } from '../context/AuthContext.tsx';
import { UI_COPY, formatNumber, formatRegionLabel, formatYear } from '../lib/i18n.ts';
import { getLocalizedEpochLabel } from '../lib/i18nData.ts';
import { EntityImage } from '../lib/domainArt.ts';

const PRESET_YEARS = [-9000, -2500, -450, 100, 1071, 1453, 1550, 1923, 2026];

// Non-linear mapping so recent millennia get comfortable resolution along the slider
function sliderToYear(pos: number): number {
  const t = pos / 1000;
  if (t < 0.25) return Math.round(-15000 + (t / 0.25) * 11500); // -15000 to -3500
  if (t < 0.5) return Math.round(-3500 + ((t - 0.25) / 0.25) * 3500); // -3500 to 0
  return Math.round(((t - 0.5) / 0.5) * 2026); // 0 to 2026
}

function yearToSlider(year: number): number {
  if (year < -3500) return Math.round(((year + 15000) / 11500) * 250);
  if (year < 0) return Math.round(250 + ((year + 3500) / 3500) * 250);
  return Math.round(500 + (year / 2026) * 500);
}

export function TimelinePage() {
  const { lang } = useApp();
  const isTr = lang === 'tr';
  const t = UI_COPY[lang];

  const [year, setYear] = useState(1453);
  const [playing, setPlaying] = useState(false);
  const [epoch, setEpoch] = useState<ChronosEpochDTO | null>(null);
  const [epochs, setEpochs] = useState<ChronosEpochDTO[]>([]);
  const [civs, setCivs] = useState<ChronosCivilizationDTO[]>([]);
  const [civsTotal, setCivsTotal] = useState(0);
  const [figs, setFigs] = useState<ChronosFigureDTO[]>([]);
  const [figsTotal, setFigsTotal] = useState(0);

  useEffect(() => {
    let alive = true;
    const timer = window.setTimeout(() => {
      api
        .chronosTimeline(year)
        .then((res) => {
          if (!alive) return;
          setEpoch(res.epoch);
          setEpochs(res.epochs);
          setCivs(res.civilizations);
          setCivsTotal(res.civilizationsTotal);
          setFigs(res.figures);
          setFigsTotal(res.figuresTotal);
        })
        .catch(() => undefined);
    }, 60);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [year]);

  useEffect(() => {
    if (!playing) return undefined;
    const id = window.setInterval(() => {
      setYear((prev) => {
        const next = prev + (prev < -3500 ? 400 : prev < 0 ? 120 : 25);
        return next > 2026 ? -9500 : next;
      });
    }, 450);
    return () => window.clearInterval(id);
  }, [playing]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 pb-14 space-y-6">
      <section className="glass-panel rounded-[2rem] px-6 sm:px-8 py-8 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <p className="font-mono text-xs uppercase tracking-[0.14em] text-violet-300 flex items-center gap-2">
              <Clock className="w-3.5 h-3.5" />
              {t.timelineKicker}
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-semibold text-[#0B1020] tabular-nums">
              {formatYear(year, lang)}
            </h1>
            {epoch && (
              <p className="text-sm text-slate-600 max-w-2xl leading-relaxed">
                <span className="font-semibold text-[#0B1020]">
                  {getLocalizedEpochLabel(epoch.id, isTr ? epoch.labelTr : epoch.labelEn, lang)}
                </span>{' '}
                — {isTr ? epoch.summaryTr : epoch.summaryEn}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => setPlaying((v) => !v)}
            className="glass-button-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl text-xs font-semibold cursor-pointer"
          >
            {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            {playing ? t.timelinePause : t.timelinePlay}
          </button>
        </div>

        {/* Scrubber */}
        <div className="space-y-3 pt-2">
          <input
            type="range"
            min={0}
            max={1000}
            value={yearToSlider(year)}
            onChange={(e) => {
              setPlaying(false);
              setYear(sliderToYear(Number(e.target.value)));
            }}
            aria-label="Timeline year slider"
            className="w-full accent-sky-400 cursor-pointer h-2 rounded-full bg-slate-900/[0.05]"
          />

          <div className="flex flex-wrap items-center gap-2">
            {PRESET_YEARS.map((presetYear) => (
              <button
                key={presetYear}
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setYear(presetYear);
                }}
                className={`px-3 py-1 rounded-xl text-[11px] font-mono cursor-pointer border transition-colors ${
                  Math.abs(year - presetYear) < 40
                    ? 'bg-white text-[#0B1220] border-white'
                    : 'bg-slate-900/[0.05] text-slate-600 border-slate-200/85 hover:bg-slate-900/[0.05]'
                }`}
              >
                {formatYear(presetYear, lang)}
              </button>
            ))}
          </div>
        </div>

        {/* Epoch ribbon */}
        {epochs.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 pt-2">
            {epochs.map((ep) => {
              const active = ep.id === epoch?.id;
              return (
                <button
                  key={ep.id}
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    setYear(Math.round((ep.startYear + ep.endYear) / 2));
                  }}
                  className={`text-start p-3 rounded-2xl border transition-colors cursor-pointer ${
                    active ? 'bg-slate-900/[0.05] border-sky-300/60' : 'bg-slate-900/[0.05] border-slate-200/85 hover:bg-slate-900/[0.05]'
                  }`}
                >
                  <span className="block w-2 h-2 rounded-full mb-1.5" style={{ backgroundColor: ep.color }} />
                  <p className="text-[11px] font-semibold text-[#0B1020] leading-tight">
                    {getLocalizedEpochLabel(ep.id, isTr ? ep.labelTr : ep.labelEn, lang)}
                  </p>
                </button>
              );
            })}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Active Civilizations */}
        <section className="glass-panel rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-[#0B1020] flex items-center gap-2">
              <Landmark className="w-4 h-4 text-amber-700" />
              {t.activeCivs} ({formatNumber(civsTotal, lang)})
            </h2>
            <Link to="/civilizations" className="text-xs text-[#1D4ED8] hover:underline">
              {t.allArrow}
            </Link>
          </div>
          <div className="space-y-2.5 max-h-[520px] overflow-y-auto pe-1">
            {civs.length === 0 ? (
              <p className="text-xs text-slate-500">{t.noCivsYear}</p>
            ) : (
              civs.map((c) => (
                <Link
                  key={c.id}
                  to={`/places/explore?q=${encodeURIComponent(c.capital)}`}
                  className="flex items-center gap-3 rounded-2xl bg-slate-900/[0.05] border border-slate-200/85 p-3 hover:border-amber-300/40 transition-colors"
                >
                  <EntityImage
                    src={c.thumbnailUrl}
                    kind="civilization"
                    alt={c.name}
                    seed={`tl-civ-${c.id}`}
                    className="w-14 h-14 rounded-xl object-cover shrink-0 border border-slate-200/85"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#0B1020] truncate">{c.name}</span>
                      <span className="font-mono text-[10px] text-amber-700 tabular-nums shrink-0">
                        {formatYear(c.startYear, lang)} – {formatYear(c.endYear, lang)}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5 truncate">{c.capital} · {formatRegionLabel(c.region, lang)}</p>
                    <p className="text-xs text-slate-600 mt-1 line-clamp-2">{c.summary}</p>
                  </div>
                </Link>
              ))
            )}
          </div>
        </section>

        {/* Active Figures */}
        <section className="glass-panel rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-[#0B1020] flex items-center gap-2">
              <Users className="w-4 h-4 text-[#1D4ED8]" />
              {t.contemporaryFigures} ({formatNumber(figsTotal, lang)})
            </h2>
            <Link to="/figures" className="text-xs text-[#1D4ED8] hover:underline">
              {t.allArrow}
            </Link>
          </div>
          <div className="space-y-2.5 max-h-[520px] overflow-y-auto pe-1">
            {figs.length === 0 ? (
              <p className="text-xs text-slate-500">{t.noFiguresYear}</p>
            ) : (
              figs.map((f) => (
                <Link
                  key={f.id}
                  to={`/research?q=${encodeURIComponent(f.name)}`}
                  className="flex items-center gap-3 rounded-2xl bg-slate-900/[0.05] border border-slate-200/85 p-3 hover:border-sky-400/40 transition-colors"
                >
                  <EntityImage
                    src={f.thumbnailUrl}
                    kind="figure"
                    alt={f.name}
                    seed={`tl-fig-${f.id}`}
                    className="w-14 h-14 rounded-full object-cover shrink-0 border border-slate-200/85"
                  />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#0B1020] truncate">{f.name}</span>
                      <span className="font-mono text-[10px] text-[#1D4ED8] shrink-0">{f.role}</span>
                    </div>
                    <p className="text-[11px] text-slate-500 truncate">
                      {f.civilization} · {formatYear(f.birthYear, lang)} – {formatYear(f.deathYear, lang, f.isLiving)}
                    </p>
                    <p className="text-xs text-slate-600 line-clamp-2">{f.summary}</p>
                  </div>
                </Link>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
