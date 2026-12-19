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

function formatYear(y: number, isTr: boolean): string {
  if (y < 0) return isTr ? `MÖ ${Math.abs(y).toLocaleString('tr-TR')}` : `${Math.abs(y).toLocaleString('en-US')} BCE`;
  return isTr ? `MS ${y}` : `${y} CE`;
}

const PRESET_YEARS = [
  { label: 'MÖ 9000', year: -9000 },
  { label: 'MÖ 2500', year: -2500 },
  { label: 'MÖ 450', year: -450 },
  { label: 'MS 100', year: 100 },
  { label: '1071', year: 1071 },
  { label: '1453', year: 1453 },
  { label: '1550', year: 1550 },
  { label: '1923', year: 1923 },
  { label: '2026', year: 2026 },
];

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
              {isTr ? '17.000 Yıllık Yaşayan Zaman Çizelgesi' : '17,000-Year Living Timeline'}
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-semibold text-white tabular-nums">
              {formatYear(year, isTr)}
            </h1>
            {epoch && (
              <p className="text-sm text-slate-300 max-w-2xl leading-relaxed">
                <span className="font-semibold text-white">
                  {isTr ? epoch.labelTr : epoch.labelEn}
                </span>{' '}
                — {isTr ? epoch.summaryTr : epoch.summaryEn}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => setPlaying((v) => !v)}
            className="glass-btn-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl text-xs font-semibold cursor-pointer"
          >
            {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            {playing ? (isTr ? 'Durdur' : 'Pause') : (isTr ? 'Zamanı Oynat' : 'Play Timeline')}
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
            className="w-full accent-sky-400 cursor-pointer h-2 rounded-full bg-white/10"
          />

          <div className="flex flex-wrap items-center gap-2">
            {PRESET_YEARS.map((p) => (
              <button
                key={p.year}
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setYear(p.year);
                }}
                className={`px-3 py-1 rounded-xl text-[11px] font-mono cursor-pointer border transition-colors ${
                  Math.abs(year - p.year) < 40
                    ? 'bg-white text-[#0B1220] border-white'
                    : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/12'
                }`}
              >
                {p.label}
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
                  className={`text-left p-3 rounded-2xl border transition-colors cursor-pointer ${
                    active ? 'bg-white/15 border-sky-300/60' : 'bg-white/5 border-white/10 hover:bg-white/10'
                  }`}
                >
                  <span className="block w-2 h-2 rounded-full mb-1.5" style={{ backgroundColor: ep.color }} />
                  <p className="text-[11px] font-semibold text-white leading-tight">
                    {isTr ? ep.labelTr : ep.labelEn}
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
            <h2 className="font-display text-lg font-semibold text-white flex items-center gap-2">
              <Landmark className="w-4 h-4 text-amber-300" />
              {isTr ? 'Bu Yıldaki Medeniyetler' : 'Active Civilizations'} ({civsTotal})
            </h2>
            <Link to="/civilizations" className="text-xs text-sky-300 hover:underline">
              {isTr ? 'Tümü →' : 'All →'}
            </Link>
          </div>
          <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
            {civs.length === 0 ? (
              <p className="text-xs text-slate-400">
                {isTr ? 'Bu yıl için kayıtlı medeniyet bulunamadı; kaydırıcıyı ilerletin.' : 'No civilizations recorded at this exact year.'}
              </p>
            ) : (
              civs.map((c) => (
                <Link
                  key={c.id}
                  to={`/places/explore?q=${encodeURIComponent(c.capital)}`}
                  className="block rounded-2xl bg-white/5 border border-white/10 p-3.5 hover:border-amber-300/40 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-white">{c.name}</span>
                    <span className="font-mono text-[10px] text-amber-300 tabular-nums shrink-0">
                      {formatYear(c.startYear, isTr)} – {formatYear(c.endYear, isTr)}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">{c.capital} · {c.region}</p>
                  <p className="text-xs text-slate-300 mt-1 line-clamp-2">{c.summary}</p>
                </Link>
              ))
            )}
          </div>
        </section>

        {/* Active Figures */}
        <section className="glass-panel rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-semibold text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-sky-300" />
              {isTr ? 'Aynı Dönemdeki Figürler' : 'Contemporary Figures'} ({figsTotal})
            </h2>
            <Link to="/figures" className="text-xs text-sky-300 hover:underline">
              {isTr ? 'Tümü →' : 'All →'}
            </Link>
          </div>
          <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
            {figs.length === 0 ? (
              <p className="text-xs text-slate-400">
                {isTr ? 'Bu tarih aralığında kayıtlı figür yok.' : 'No recorded figures in this span.'}
              </p>
            ) : (
              figs.map((f) => (
                <div
                  key={f.id}
                  className="rounded-2xl bg-white/5 border border-white/10 p-3.5 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-white">{f.name}</span>
                    <span className="font-mono text-[10px] text-sky-300 shrink-0">{f.role}</span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    {f.civilization} · {formatYear(f.birthYear, isTr)} – {formatYear(f.deathYear, isTr)}
                  </p>
                  <p className="text-xs text-slate-300 line-clamp-2">{f.summary}</p>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
