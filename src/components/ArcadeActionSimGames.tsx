import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Compass, Crown, Flame, Globe2, Landmark, Navigation, Ruler, Shield, Sliders, Sparkles, Volume2 } from 'lucide-react';
import type { Language, LocationSummaryDTO } from '../../shared/contracts.ts';
import type { ChronosCivilizationDTO } from '../lib/api.ts';
import { formatCategoryLabel, formatRegionLabel, formatYear } from '../lib/i18n.ts';
import { EntityImage } from '../lib/domainArt.ts';
import { soundFx } from '../lib/soundFx.ts';

function seededShuffle<T>(arr: T[], seedStr: string): T[] {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i += 1) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i -= 1) {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    const j = h % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

// =====================================================================
// G. CARAVAN CHIME ECHO (SIMON SAYS WEB AUDIO MEMORY)
// =====================================================================
const BELLS = [
  { id: 0, label: 'Dome C', hz: 261.63, color: 'border-sky-300 bg-sky-500/20 text-blue-700' },
  { id: 1, label: 'Bronze E', hz: 329.63, color: 'border-amber-300 bg-amber-500/20 text-amber-800' },
  { id: 2, label: 'Arch G', hz: 392.0, color: 'border-emerald-300 bg-emerald-500/20 text-emerald-800' },
  { id: 3, label: 'Chime C+', hz: 523.25, color: 'border-rose-300 bg-rose-500/20 text-rose-200' },
];

export function CaravanChimeMemoryGame({
  isTr,
  onHudUpdate,
  onFinish,
}: {
  isTr: boolean;
  onHudUpdate: (score: number, streak: number, round: number) => void;
  onFinish: (finalScore: number) => void;
}) {
  const [sequence, setSequence] = useState<number[]>([0, 2]);
  const [userIdx, setUserIdx] = useState(0);
  const [activeBell, setActiveBell] = useState<number | null>(null);
  const [playingDemo, setPlayingDemo] = useState(false);
  const [score, setScore] = useState(0);

  const ringBell = (hz: number) => {
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      const ac = new AC();
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(hz, ac.currentTime);
      g.gain.setValueAtTime(0.08, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.35);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + 0.38);
    } catch {
      // Ignore audio limits
    }
  };

  const playSequence = async (seq: number[]) => {
    setPlayingDemo(true);
    for (let i = 0; i < seq.length; i += 1) {
      const b = BELLS[seq[i]];
      setActiveBell(b.id);
      ringBell(b.hz);
      await new Promise((r) => setTimeout(r, 480));
      setActiveBell(null);
      await new Promise((r) => setTimeout(r, 140));
    }
    setPlayingDemo(false);
  };

  useEffect(() => {
    onHudUpdate(score, sequence.length - 1, sequence.length - 1);
  }, [score, sequence.length, onHudUpdate]);

  useEffect(() => {
    playSequence(sequence);
  }, [sequence]);

  const handleTap = (id: number) => {
    if (playingDemo) return;
    setActiveBell(id);
    ringBell(BELLS[id].hz);
    window.setTimeout(() => setActiveBell(null), 220);

    if (sequence[userIdx] === id) {
      const nextIdx = userIdx + 1;
      if (nextIdx >= sequence.length) {
        const nextScore = score + sequence.length * 90;
        setScore(nextScore);
        if (sequence.length >= 6) {
          soundFx.stamp();
          window.setTimeout(() => onFinish(nextScore + 200), 400);
          return;
        }
        setUserIdx(0);
        const nextDigit = Math.floor(Math.random() * 4);
        window.setTimeout(() => setSequence((prev) => [...prev, nextDigit]), 550);
      } else {
        setUserIdx(nextIdx);
      }
    } else {
      soundFx.wrong();
      window.setTimeout(() => onFinish(Math.max(100, score)), 450);
    }
  };

  return (
    <div className="glass-panel rounded-[2.25rem] p-6 sm:p-8 space-y-6 max-w-lg mx-auto text-center">
      <div className="space-y-1">
        <p className="font-mono text-xs uppercase text-[#1D4ED8] inline-flex items-center gap-1.5">
          <Volume2 className="w-4 h-4" />
          {playingDemo ? (isTr ? 'Dinleyin...' : 'Listen closely...') : (isTr ? 'Sırayla Çalın!' : 'Repeat the Sequence!')}
        </p>
        <p className="text-xs text-slate-500 tabular-nums">
          Length {sequence.length}/6 · Step {userIdx}/{sequence.length}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 max-w-xs mx-auto">
        {BELLS.map((b) => (
          <button
            key={b.id}
            type="button"
            disabled={playingDemo}
            onClick={() => handleTap(b.id)}
            className={`aspect-square rounded-3xl border font-display text-sm font-semibold cursor-pointer transition-all ${b.color} ${
              activeBell === b.id ? 'scale-105 brightness-150 ring-2 ring-white' : 'opacity-85 hover:opacity-100'
            }`}
          >
            {b.label}
          </button>
        ))}
      </div>
    </div>
  );
}

// =====================================================================
// H. RAPID CLASSIFIER (Region Sprint / Architectural Typology)
// =====================================================================
export function RapidClassifyGame({
  variant,
  locations,
  lang,
  runNonce,
  onHudUpdate,
  onFinish,
}: {
  variant: 'region' | 'category';
  locations: LocationSummaryDTO[];
  lang: Language;
  runNonce: number;
  onHudUpdate: (score: number, streak: number, round: number) => void;
  onFinish: (finalScore: number) => void;
}) {
  const deck = useMemo(() => seededShuffle(locations, `cls-${variant}-${runNonce}`).slice(0, 8), [locations, variant, runNonce]);
  const [roundIdx, setRoundIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);

  const target = deck[roundIdx] ?? null;

  const choices = useMemo(() => {
    if (!target) return [];
    const truth = variant === 'region' ? target.region : target.category;
    const pool = [...new Set(locations.map((l) => (variant === 'region' ? l.region : l.category)))].filter((x) => x !== truth);
    const decoys = seededShuffle(pool, `cls-dec-${variant}-${runNonce}-${roundIdx}`).slice(0, 3);
    return seededShuffle([truth, ...decoys], `cls-mix-${runNonce}-${roundIdx}`);
  }, [target, locations, variant, runNonce, roundIdx]);

  useEffect(() => {
    onHudUpdate(score, streak, roundIdx + 1);
  }, [score, streak, roundIdx, onHudUpdate]);

  const choose = (val: string) => {
    if (!target || picked) return;
    setPicked(val);
    const truth = variant === 'region' ? target.region : target.category;
    let ns = score;
    if (val === truth) {
      soundFx.correct();
      const st = streak + 1;
      setStreak(st);
      ns = score + 110 + st * 20;
      setScore(ns);
    } else {
      soundFx.wrong();
      setStreak(0);
    }
    window.setTimeout(() => {
      if (roundIdx + 1 >= deck.length) {
        soundFx.stamp();
        onFinish(ns);
      } else {
        setRoundIdx((r) => r + 1);
        setPicked(null);
      }
    }, 650);
  };

  if (!target) return null;
  const truth = variant === 'region' ? target.region : target.category;

  return (
    <div className="glass-panel rounded-[2.25rem] p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
      <div className="lg:col-span-5 aspect-[16/10] w-full overflow-hidden rounded-3xl border border-slate-200/85 bg-white/75">
        <EntityImage
          src={target.thumbnailUrl}
          kind="monument"
          alt={target.localizedName}
          seed={`cls-${variant}-${runNonce}-${roundIdx}-${target.id}`}
          className="w-full h-full object-cover"
        />
      </div>
      <div className="lg:col-span-7 space-y-5">
        <div>
          <p className="font-mono text-xs text-[#1D4ED8] uppercase">
            {target.constructionDateText}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0B1020] mt-0.5">
            {target.localizedName}
          </h2>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {choices.map((ch) => (
            <button
              key={ch}
              type="button"
              disabled={picked !== null}
              onClick={() => choose(ch)}
              className={`px-4 py-3.5 rounded-2xl text-xs sm:text-sm font-medium border cursor-pointer transition-colors ${
                picked === null
                  ? 'bg-slate-900/[0.05] hover:bg-slate-900/[0.05] border-slate-200/85 text-[#0B1020]'
                  : ch === truth
                    ? 'bg-emerald-500/25 border-emerald-400 text-emerald-100'
                    : picked === ch
                      ? 'bg-rose-500/25 border-rose-400 text-rose-100'
                      : 'opacity-40 bg-slate-900/[0.05] border-slate-200/85'
              }`}
            >
              {variant === 'region' ? formatRegionLabel(ch, lang) : formatCategoryLabel(ch, lang)}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// =====================================================================
// I. ARCHIVE FACT OR MYTH (Live dataset verification claims)
// =====================================================================
export function ArchiveFactOrMythGame({
  locations,
  runNonce,
  isTr,
  onHudUpdate,
  onFinish,
}: {
  locations: LocationSummaryDTO[];
  runNonce: number;
  isTr: boolean;
  onHudUpdate: (score: number, streak: number, round: number) => void;
  onFinish: (finalScore: number) => void;
}) {
  const claims = useMemo(() => {
    const picked = seededShuffle(locations, `tf-${runNonce}`).slice(0, 10);
    return picked.map((loc, idx) => {
      const makeTrue = idx % 2 === 0;
      const decoy = locations[(idx * 7 + 3) % locations.length] ?? loc;
      return {
        id: loc.id,
        title: loc.localizedName,
        statement: makeTrue
          ? `${loc.localizedName} stands in ${loc.country} (${loc.constructionDateText}).`
          : `${loc.localizedName} stands in ${decoy.country !== loc.country ? decoy.country : 'Peru'} (${loc.constructionDateText}).`,
        isTrue: makeTrue,
        thumb: loc.thumbnailUrl,
        correction: `${loc.city}, ${loc.country}`,
      };
    });
  }, [locations, runNonce]);

  const [roundIdx, setRoundIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [feedback, setFeedback] = useState<'correct' | 'wrong' | null>(null);
  const cur = claims[roundIdx] ?? null;

  useEffect(() => {
    onHudUpdate(score, streak, roundIdx + 1);
  }, [score, streak, roundIdx, onHudUpdate]);

  const answer = (val: boolean) => {
    if (!cur || feedback !== null) return;
    let ns = score;
    if (val === cur.isTrue) {
      soundFx.correct();
      const st = streak + 1;
      setStreak(st);
      ns = score + 100 + st * 20;
      setScore(ns);
      setFeedback('correct');
    } else {
      soundFx.wrong();
      setStreak(0);
      setFeedback('wrong');
    }
    window.setTimeout(() => {
      if (roundIdx + 1 >= claims.length) {
        soundFx.stamp();
        onFinish(ns);
      } else {
        setRoundIdx((r) => r + 1);
        setFeedback(null);
      }
    }, 700);
  };

  if (!cur) return null;

  return (
    <div className="glass-panel rounded-[2.25rem] p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
      <div className="lg:col-span-5 aspect-[16/10] w-full overflow-hidden rounded-3xl border border-slate-200/85 bg-white/75">
        <EntityImage
          src={cur.thumb}
          kind="monument"
          alt={cur.title}
          seed={`tf-${runNonce}-${roundIdx}-${cur.id}`}
          className="w-full h-full object-cover"
        />
      </div>
      <div className="lg:col-span-7 space-y-5">
        <p className="font-mono text-xs uppercase text-rose-700">
          Claim {roundIdx + 1}/{claims.length}
        </p>
        <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#0B1020] leading-snug">
          “{cur.statement}”
        </h2>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            disabled={feedback !== null}
            onClick={() => answer(true)}
            className="glass-button-primary py-3.5 text-xs font-semibold cursor-pointer"
          >
            {isTr ? 'DOĞRU (Arşiv Kaydı)' : 'VERIFIED FACT'}
          </button>
          <button
            type="button"
            disabled={feedback !== null}
            onClick={() => answer(false)}
            className="glass-button py-3.5 text-xs font-semibold cursor-pointer"
          >
            {isTr ? 'YANLIŞ (Efsane)' : 'MYTH / FALSE'}
          </button>
        </div>
        {feedback && (
          <p className={`text-xs font-mono ${feedback === 'correct' ? 'text-emerald-700' : 'text-rose-700'}`}>
            {cur.correction}
          </p>
        )}
      </div>
    </div>
  );
}

// =====================================================================
// J. CARDINAL COMPASS & GEODESIC DISTANCE RADAR
// =====================================================================
export function CardinalCompassGame({
  locations,
  runNonce,
  onHudUpdate,
  onFinish,
}: {
  locations: LocationSummaryDTO[];
  runNonce: number;
  onHudUpdate: (score: number, streak: number, round: number) => void;
  onFinish: (finalScore: number) => void;
}) {
  const pairs = useMemo(() => {
    const s = seededShuffle(locations, `cmp-${runNonce}`);
    const out: { a: LocationSummaryDTO; b: LocationSummaryDTO; dir: 'North' | 'South' | 'East' | 'West' }[] = [];
    for (let i = 0; i + 1 < s.length && out.length < 8; i += 2) {
      const a = s[i];
      const b = s[i + 1];
      const dLat = b.latitude - a.latitude;
      const dLng = b.longitude - a.longitude;
      const dir =
        Math.abs(dLat) >= Math.abs(dLng) ? (dLat >= 0 ? 'North' : 'South') : dLng >= 0 ? 'East' : 'West';
      out.push({ a, b, dir });
    }
    return out;
  }, [locations, runNonce]);

  const [roundIdx, setRoundIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const cur = pairs[roundIdx] ?? null;

  useEffect(() => {
    onHudUpdate(score, streak, roundIdx + 1);
  }, [score, streak, roundIdx, onHudUpdate]);

  const pick = (dir: 'North' | 'South' | 'East' | 'West') => {
    if (!cur) return;
    let ns = score;
    if (dir === cur.dir) {
      soundFx.correct();
      const st = streak + 1;
      setStreak(st);
      ns = score + 115 + st * 25;
      setScore(ns);
    } else {
      soundFx.wrong();
      setStreak(0);
    }
    if (roundIdx + 1 >= pairs.length) {
      soundFx.stamp();
      onFinish(ns);
    } else {
      setRoundIdx((r) => r + 1);
    }
  };

  if (!cur) return null;

  return (
    <div className="glass-panel rounded-[2.25rem] p-6 sm:p-8 space-y-6 max-w-3xl mx-auto">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
        <div className="rounded-3xl bg-slate-900/[0.05] border border-slate-200/85 p-4 space-y-1">
          <p className="font-mono text-[11px] text-[#1D4ED8] uppercase">Origin Point</p>
          <p className="font-display text-lg font-semibold text-[#0B1020]">{cur.a.localizedName}</p>
          <p className="text-xs text-slate-500">{cur.a.city}, {cur.a.country}</p>
        </div>
        <div className="rounded-3xl bg-slate-900/[0.05] border border-slate-200/85 p-4 space-y-1">
          <p className="font-mono text-[11px] text-amber-700 uppercase">Target Bearing</p>
          <p className="font-display text-lg font-semibold text-[#0B1020]">{cur.b.localizedName}</p>
          <p className="text-xs text-slate-500">{cur.b.city}, {cur.b.country}</p>
        </div>
      </div>

      <p className="text-center text-xs text-slate-600">
        Standing at <strong className="text-[#0B1020]">{cur.a.localizedName}</strong>, which primary direction leads toward{' '}
        <strong className="text-amber-700">{cur.b.localizedName}</strong>?
      </p>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-md mx-auto">
        {(['North', 'South', 'East', 'West'] as const).map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => pick(d)}
            className="glass-button py-3.5 text-xs font-semibold cursor-pointer inline-flex items-center justify-center gap-1.5"
          >
            <Compass className="w-3.5 h-3.5 text-[#1D4ED8]" />
            {d}
          </button>
        ))}
      </div>
    </div>
  );
}

export function GeodesicDistanceGame({
  locations,
  runNonce,
  onHudUpdate,
  onFinish,
}: {
  locations: LocationSummaryDTO[];
  runNonce: number;
  onHudUpdate: (score: number, streak: number, round: number) => void;
  onFinish: (finalScore: number) => void;
}) {
  const pairs = useMemo(() => {
    const s = seededShuffle(locations, `dist-${runNonce}`);
    const out: { a: LocationSummaryDTO; b: LocationSummaryDTO; km: number }[] = [];
    for (let i = 0; i + 1 < s.length && out.length < 5; i += 2) {
      out.push({
        a: s[i],
        b: s[i + 1],
        km: haversineKm(s[i].latitude, s[i].longitude, s[i + 1].latitude, s[i + 1].longitude),
      });
    }
    return out;
  }, [locations, runNonce]);

  const [roundIdx, setRoundIdx] = useState(0);
  const [estKm, setEstKm] = useState(3500);
  const [revealed, setRevealed] = useState(false);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);

  const cur = pairs[roundIdx] ?? null;

  useEffect(() => {
    onHudUpdate(score, streak, roundIdx + 1);
  }, [score, streak, roundIdx, onHudUpdate]);

  const lock = () => {
    if (!cur) return;
    const diff = Math.abs(cur.km - estKm);
    const pts = Math.max(40, Math.round(900 * Math.exp(-diff / 2200)));
    setScore((s) => s + pts);
    if (diff < 1200) {
      soundFx.correct();
      setStreak((st) => st + 1);
    } else {
      soundFx.click();
      setStreak(0);
    }
    setRevealed(true);
  };

  const next = () => {
    if (roundIdx + 1 >= pairs.length) {
      soundFx.stamp();
      onFinish(score);
    } else {
      setRoundIdx((r) => r + 1);
      setRevealed(false);
      setEstKm(3500);
    }
  };

  if (!cur) return null;

  return (
    <div className="glass-panel rounded-[2.25rem] p-6 sm:p-8 space-y-6 max-w-3xl mx-auto">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-3xl bg-slate-900/[0.05] border border-slate-200/85 p-4 flex items-center gap-3">
          <EntityImage
            src={cur.a.thumbnailUrl}
            kind="monument"
            alt={cur.a.localizedName}
            seed={`dist-a-${runNonce}-${roundIdx}-${cur.a.id}`}
            className="w-16 h-12 rounded-xl object-cover shrink-0"
          />
          <div className="min-w-0">
            <p className="font-display text-sm font-semibold text-[#0B1020] truncate">{cur.a.localizedName}</p>
            <p className="text-xs text-slate-500 truncate">{cur.a.city}, {cur.a.country}</p>
          </div>
        </div>
        <div className="rounded-3xl bg-slate-900/[0.05] border border-slate-200/85 p-4 flex items-center gap-3">
          <EntityImage
            src={cur.b.thumbnailUrl}
            kind="monument"
            alt={cur.b.localizedName}
            seed={`dist-b-${runNonce}-${roundIdx}-${cur.b.id}`}
            className="w-16 h-12 rounded-xl object-cover shrink-0"
          />
          <div className="min-w-0">
            <p className="font-display text-sm font-semibold text-[#0B1020] truncate">{cur.b.localizedName}</p>
            <p className="text-xs text-slate-500 truncate">{cur.b.city}, {cur.b.country}</p>
          </div>
        </div>
      </div>

      {!revealed ? (
        <div className="space-y-4">
          <div className="flex justify-between font-mono text-xs">
            <span className="text-slate-500">100 km</span>
            <span className="text-lg font-bold text-emerald-700 tabular-nums">{estKm.toLocaleString()} km</span>
            <span className="text-slate-500">19,000 km</span>
          </div>
          <input
            type="range"
            min={100}
            max={19000}
            step={100}
            value={estKm}
            onChange={(e) => setEstKm(Number(e.target.value))}
            className="w-full accent-emerald-400 cursor-pointer"
          />
          <button
            type="button"
            onClick={lock}
            className="glass-button-primary px-6 py-3 text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
          >
            <Ruler className="w-4 h-4" />
            Lock Distance
          </button>
        </div>
      ) : (
        <div className="p-4 rounded-2xl bg-slate-900/[0.05] border border-slate-200/85 flex items-center justify-between gap-3">
          <div className="font-mono text-xs space-y-1">
            <p className="text-emerald-700">True Distance: {cur.km.toLocaleString()} km</p>
            <p className="text-amber-700">Error: {Math.abs(cur.km - estKm).toLocaleString()} km</p>
          </div>
          <button type="button" onClick={next} className="glass-button-primary px-5 py-2.5 text-xs font-semibold cursor-pointer">
            {roundIdx + 1 >= pairs.length ? 'Finish' : 'Next Route'}
          </button>
        </div>
      )}
    </div>
  );
}

// =====================================================================
// K. STRATEGY SIMULATIONS (Caravan / Dome Builder / Council of Capitals)
// =====================================================================
export function SilkRoadCaravanSim({
  onHudUpdate,
  onFinish,
}: {
  onHudUpdate: (score: number, streak: number, round: number) => void;
  onFinish: (finalScore: number) => void;
}) {
  const [stage, setStage] = useState(1);
  const [water, setWater] = useState(70);
  const [coin, setCoin] = useState(120);
  const [camels, setCamels] = useState(6);

  const EVENTS = [
    {
      title: 'Taklamakan Sandstorm Crossing',
      aLabel: 'Hire Uighur Scout (-30 Coin, Safe)',
      bLabel: 'Force Fast March (-25 Water, +40 Coin)',
      a: () => { setCoin((c) => c - 30); setWater((w) => w - 8); },
      b: () => { setCoin((c) => c + 40); setWater((w) => w - 25); },
    },
    {
      title: 'Turpan Karez Oasis Bazaar',
      aLabel: 'Refill Cisterns (-20 Coin, +35 Water)',
      bLabel: 'Buy Saffron Bundles (-35 Coin, +1 Camel)',
      a: () => { setCoin((c) => c - 20); setWater((w) => Math.min(100, w + 35)); },
      b: () => { setCoin((c) => c - 35); setCamels((k) => k + 1); },
    },
    {
      title: 'Pamir Mountain Pass Toll',
      aLabel: 'Pay Road Guard (-25 Coin)',
      bLabel: 'Detour Ridge (-15 Water, -1 Camel)',
      a: () => { setCoin((c) => c - 25); },
      b: () => { setWater((w) => w - 15); setCamels((k) => Math.max(1, k - 1)); },
    },
  ];
  const ev = EVENTS[(stage - 1) % EVENTS.length];
  const score = Math.max(150, coin * 3 + water * 4 + camels * 45);

  useEffect(() => {
    onHudUpdate(score, camels, stage);
  }, [score, camels, stage, onHudUpdate]);

  const act = (fn: () => void) => {
    soundFx.click();
    fn();
    if (stage >= 6) {
      soundFx.stamp();
      window.setTimeout(() => onFinish(score + 180), 300);
    } else {
      setStage((s) => s + 1);
    }
  };

  return (
    <div className="glass-panel rounded-[2.25rem] p-6 sm:p-8 space-y-6 max-w-2xl mx-auto">
      <div className="grid grid-cols-3 gap-3 text-center font-mono">
        <div className="rounded-2xl bg-slate-900/[0.05] border border-slate-200/85 p-3">
          <p className="text-[11px] text-[#1D4ED8]">Water</p>
          <p className="text-lg font-bold text-[#0B1020] tabular-nums">{water}%</p>
        </div>
        <div className="rounded-2xl bg-slate-900/[0.05] border border-slate-200/85 p-3">
          <p className="text-[11px] text-amber-700">Silver Coin</p>
          <p className="text-lg font-bold text-[#0B1020] tabular-nums">{coin}</p>
        </div>
        <div className="rounded-2xl bg-slate-900/[0.05] border border-slate-200/85 p-3">
          <p className="text-[11px] text-emerald-700">Caravan</p>
          <p className="text-lg font-bold text-[#0B1020] tabular-nums">{camels} Camels</p>
        </div>
      </div>

      <div className="space-y-3">
        <p className="font-mono text-xs text-[#1D4ED8]">Stage {stage}/6</p>
        <h2 className="font-display text-2xl font-semibold text-[#0B1020]">{ev.title}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <button type="button" onClick={() => act(ev.a)} className="glass-button-primary p-4 text-xs font-semibold cursor-pointer">
            {ev.aLabel}
          </button>
          <button type="button" onClick={() => act(ev.b)} className="glass-button p-4 text-xs font-semibold cursor-pointer">
            {ev.bLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function DomeArchitectSim({
  onHudUpdate,
  onFinish,
}: {
  onHudUpdate: (score: number, streak: number, round: number) => void;
  onFinish: (finalScore: number) => void;
}) {
  const TARGETS = [
    { name: 'Pantheon Ocular Span', targetRatio: 1.0, span: 43 },
    { name: 'Hagia Sophia Central Bay', targetRatio: 1.15, span: 32 },
    { name: 'Süleymaniye Grand Vault', targetRatio: 0.95, span: 27 },
    { name: 'Santa Maria del Fiore', targetRatio: 1.25, span: 45 },
    { name: 'Taj Mahal Drum Shell', targetRatio: 0.85, span: 18 },
  ];
  const [lvl, setLvl] = useState(0);
  const [buttress, setButtress] = useState(65);
  const [score, setScore] = useState(0);

  const cur = TARGETS[lvl];
  const ratio = Number(((cur.span / 32) / Math.max(0.35, buttress / 78)).toFixed(2));
  const delta = Math.abs(ratio - cur.targetRatio);

  useEffect(() => {
    onHudUpdate(score, lvl, lvl + 1);
  }, [score, lvl, onHudUpdate]);

  const testStructure = () => {
    const pts = Math.max(80, Math.round(250 - delta * 240));
    if (delta <= 0.15) soundFx.correct();
    else soundFx.click();
    const ns = score + pts;
    setScore(ns);
    if (lvl + 1 >= TARGETS.length) {
      soundFx.stamp();
      onFinish(ns);
    } else {
      setLvl((l) => l + 1);
      setButtress(65);
    }
  };

  return (
    <div className="glass-panel rounded-[2.25rem] p-6 sm:p-8 space-y-6 max-w-xl mx-auto">
      <div className="flex items-center justify-between text-xs font-mono">
        <span className="text-[#1D4ED8]">Blueprint {lvl + 1}/5</span>
        <span className="text-amber-700">Target Index: {cur.targetRatio.toFixed(2)}</span>
      </div>
      <h2 className="font-display text-2xl font-semibold text-[#0B1020]">{cur.name} ({cur.span}m Span)</h2>
      <div className="space-y-3">
        <div className="flex justify-between font-mono text-xs">
          <span className="inline-flex items-center gap-1 text-slate-600">
            <Sliders className="w-3.5 h-3.5 text-[#1D4ED8]" />
            Buttress Counterweight: {buttress}%
          </span>
          <span className={delta <= 0.15 ? 'text-emerald-700 font-bold' : 'text-amber-700'}>
            Thrust Ratio: {ratio.toFixed(2)}
          </span>
        </div>
        <input
          type="range"
          min={30}
          max={120}
          value={buttress}
          onChange={(e) => setButtress(Number(e.target.value))}
          className="w-full accent-sky-400 cursor-pointer"
        />
      </div>
      <button type="button" onClick={testStructure} className="glass-button-primary px-6 py-3 text-xs font-semibold cursor-pointer">
        Test Vault Equilibrium
      </button>
    </div>
  );
}

export function SenateCouncilSim({
  onHudUpdate,
  onFinish,
}: {
  onHudUpdate: (score: number, streak: number, round: number) => void;
  onFinish: (finalScore: number) => void;
}) {
  const EDICTS = [
    { text: 'Commission an aqueduct over the western gorge?', yes: { t: -15, a: +20 }, no: { t: +10, a: -10 } },
    { text: 'Grant stipends to scholars translating celestial tables?', yes: { t: -10, a: +15 }, no: { t: +8, a: -12 } },
    { text: 'Reduce border garrison tolls for Silk Road caravans?', yes: { t: +15, a: +10 }, no: { t: -5, a: +5 } },
    { text: 'Restore marble facades damaged after winter tremors?', yes: { t: -12, a: +22 }, no: { t: +10, a: -15 } },
    { text: 'Host an international symposium in the Imperial Library?', yes: { t: -8, a: +18 }, no: { t: +5, a: -8 } },
  ];
  const [idx, setIdx] = useState(0);
  const [treasury, setTreasury] = useState(65);
  const [civic, setCivic] = useState(65);
  const score = Math.max(150, treasury * 6 + civic * 6);

  useEffect(() => {
    onHudUpdate(score, idx + 1, idx + 1);
  }, [score, idx, onHudUpdate]);

  const decide = (approve: boolean) => {
    soundFx.click();
    const cur = EDICTS[idx];
    const delta = approve ? cur.yes : cur.no;
    const nt = Math.max(0, Math.min(100, treasury + delta.t));
    const nc = Math.max(0, Math.min(100, civic + delta.a));
    setTreasury(nt);
    setCivic(nc);
    if (idx + 1 >= EDICTS.length) {
      soundFx.stamp();
      onFinish(Math.max(150, nt * 6 + nc * 6 + 200));
    } else {
      setIdx((i) => i + 1);
    }
  };

  return (
    <div className="glass-panel rounded-[2.25rem] p-6 sm:p-8 space-y-6 max-w-xl mx-auto">
      <div className="grid grid-cols-2 gap-4 font-mono text-center">
        <div className="rounded-2xl bg-slate-900/[0.05] border border-slate-200/85 p-3">
          <p className="text-[11px] text-amber-700 inline-flex items-center gap-1"><Crown className="w-3.5 h-3.5" /> Treasury</p>
          <p className="text-xl font-bold text-[#0B1020] tabular-nums">{treasury}%</p>
        </div>
        <div className="rounded-2xl bg-slate-900/[0.05] border border-slate-200/85 p-3">
          <p className="text-[11px] text-[#1D4ED8] inline-flex items-center gap-1"><Shield className="w-3.5 h-3.5" /> Heritage & Scholars</p>
          <p className="text-xl font-bold text-[#0B1020] tabular-nums">{civic}%</p>
        </div>
      </div>

      <div className="space-y-2">
        <p className="font-mono text-xs text-slate-500">Edict {idx + 1}/{EDICTS.length}</p>
        <h2 className="font-display text-2xl font-semibold text-[#0B1020]">{EDICTS[idx].text}</h2>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <button type="button" onClick={() => decide(true)} className="glass-button-primary py-3 text-xs font-semibold cursor-pointer">
          Approve Edict
        </button>
        <button type="button" onClick={() => decide(false)} className="glass-button py-3 text-xs font-semibold cursor-pointer">
          Decline
        </button>
      </div>
    </div>
  );
}

// =====================================================================
// L. SHADOW SILHOUETTE & GRAND SCHOLAR MARATHON
// =====================================================================
export function ShadowSilhouetteGame({
  locations,
  runNonce,
  onHudUpdate,
  onFinish,
}: {
  locations: LocationSummaryDTO[];
  runNonce: number;
  onHudUpdate: (score: number, streak: number, round: number) => void;
  onFinish: (finalScore: number) => void;
}) {
  const deck = useMemo(() => seededShuffle(locations, `sil-${runNonce}`).slice(0, 8), [locations, runNonce]);
  const [roundIdx, setRoundIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);

  const cur = deck[roundIdx] ?? null;
  const opts = useMemo(() => {
    if (!cur) return [];
    const decoys = seededShuffle(
      locations.filter((l) => l.id !== cur.id).map((l) => l.localizedName),
      `sil-d-${runNonce}-${roundIdx}`,
    ).slice(0, 3);
    return seededShuffle([cur.localizedName, ...decoys], `sil-m-${runNonce}-${roundIdx}`);
  }, [cur, locations, runNonce, roundIdx]);

  useEffect(() => {
    onHudUpdate(score, streak, roundIdx + 1);
  }, [score, streak, roundIdx, onHudUpdate]);

  const choose = (name: string) => {
    if (!cur || picked) return;
    setPicked(name);
    let ns = score;
    if (name === cur.localizedName) {
      soundFx.correct();
      const st = streak + 1;
      setStreak(st);
      ns = score + 125 + st * 25;
      setScore(ns);
    } else {
      soundFx.wrong();
      setStreak(0);
    }
    window.setTimeout(() => {
      if (roundIdx + 1 >= deck.length) {
        soundFx.stamp();
        onFinish(ns);
      } else {
        setRoundIdx((r) => r + 1);
        setPicked(null);
      }
    }, 850);
  };

  if (!cur) return null;

  return (
    <div className="glass-panel rounded-[2.25rem] p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
      <div className="lg:col-span-5 aspect-[16/10] w-full overflow-hidden rounded-3xl border border-slate-200/85 bg-white">
        <EntityImage
          src={cur.thumbnailUrl}
          kind="monument"
          alt="Silhouette mystery"
          seed={`sil-${runNonce}-${roundIdx}-${cur.id}`}
          className={`w-full h-full object-cover transition-all duration-500 ${
            picked ? 'brightness-100 contrast-100' : 'brightness-[0.2] contrast-200 grayscale'
          }`}
        />
      </div>
      <div className="lg:col-span-7 space-y-5">
        <div>
          <p className="font-mono text-xs text-violet-300 uppercase">
            {cur.country} · {cur.constructionDateText}
          </p>
          <h2 className="font-display text-2xl font-semibold text-[#0B1020] mt-0.5">
            Identify the darkened monument outline:
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {opts.map((opt) => (
            <button
              key={opt}
              type="button"
              disabled={picked !== null}
              onClick={() => choose(opt)}
              className={`px-4 py-3.5 rounded-2xl text-xs sm:text-sm font-medium border text-start cursor-pointer transition-colors ${
                picked === null
                  ? 'bg-slate-900/[0.05] hover:bg-slate-900/[0.05] border-slate-200/85 text-[#0B1020]'
                  : opt === cur.localizedName
                    ? 'bg-emerald-500/25 border-emerald-400 text-emerald-100'
                    : picked === opt
                      ? 'bg-rose-500/25 border-rose-400 text-rose-100'
                      : 'opacity-40 bg-slate-900/[0.05] border-slate-200/85'
              }`}
            >
              {opt}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function GrandScholarMarathonGame({
  locations,
  civs,
  lang,
  runNonce,
  onHudUpdate,
  onFinish,
}: {
  locations: LocationSummaryDTO[];
  civs: ChronosCivilizationDTO[];
  lang: Language;
  runNonce: number;
  onHudUpdate: (score: number, streak: number, round: number) => void;
  onFinish: (finalScore: number) => void;
}) {
  const qs = useMemo(() => {
    const out: { q: string; opts: string[]; ans: string; tag: string; thumb: string | null; id: string }[] = [];
    const locs = seededShuffle(locations, `mar-l-${runNonce}`).slice(0, 6);
    locs.forEach((loc, i) => {
      const decoys = seededShuffle(
        locations.filter((x) => x.city !== loc.city).map((x) => x.city),
        `mar-d-${runNonce}-${i}`,
      ).slice(0, 3);
      out.push({
        id: loc.id,
        tag: loc.periodLabel,
        q: `Which historic city is home to ${loc.localizedName}?`,
        opts: seededShuffle([loc.city, ...decoys], `mar-m-${runNonce}-${i}`),
        ans: loc.city,
        thumb: loc.thumbnailUrl,
      });
    });
    const cs = seededShuffle(
      civs.filter((c) => c.capital && !/unknown/i.test(c.capital)),
      `mar-c-${runNonce}`,
    ).slice(0, 4);
    cs.forEach((civ, i) => {
      const decoys = seededShuffle(
        civs.filter((x) => x.capital !== civ.capital).map((x) => x.capital),
        `mar-cd-${runNonce}-${i}`,
      ).slice(0, 3);
      out.push({
        id: civ.id,
        tag: `${formatYear(civ.startYear, lang)} – ${formatYear(civ.endYear, lang)}`,
        q: `What was the capital center of the ${civ.name}?`,
        opts: seededShuffle([civ.capital, ...decoys], `mar-cm-${runNonce}-${i}`),
        ans: civ.capital,
        thumb: civ.thumbnailUrl ?? null,
      });
    });
    return seededShuffle(out, `mar-all-${runNonce}`).slice(0, 10);
  }, [locations, civs, lang, runNonce]);

  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const cur = qs[idx] ?? null;

  useEffect(() => {
    onHudUpdate(score, streak, idx + 1);
  }, [score, streak, idx, onHudUpdate]);

  const choose = (o: string) => {
    if (!cur || picked) return;
    setPicked(o);
    let ns = score;
    if (o === cur.ans) {
      soundFx.correct();
      const st = streak + 1;
      setStreak(st);
      ns = score + 120 + st * 25;
      setScore(ns);
    } else {
      soundFx.wrong();
      setStreak(0);
    }
    window.setTimeout(() => {
      if (idx + 1 >= qs.length) {
        soundFx.stamp();
        onFinish(ns);
      } else {
        setIdx((i) => i + 1);
        setPicked(null);
      }
    }, 700);
  };

  if (!cur) return null;

  return (
    <div className="glass-panel rounded-[2.25rem] p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
      <div className="lg:col-span-5 aspect-[16/10] w-full overflow-hidden rounded-3xl border border-slate-200/85 bg-white/75">
        <EntityImage
          src={cur.thumb}
          kind="monument"
          alt={cur.tag}
          seed={`mar-${runNonce}-${idx}-${cur.id}`}
          className="w-full h-full object-cover"
        />
      </div>
      <div className="lg:col-span-7 space-y-5">
        <div>
          <p className="font-mono text-xs text-amber-700 uppercase">
            Question {idx + 1}/{qs.length} · {cur.tag}
          </p>
          <h2 className="font-display text-2xl font-semibold text-[#0B1020] mt-0.5">{cur.q}</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {cur.opts.map((opt) => (
            <button
              key={opt}
              type="button"
              disabled={picked !== null}
              onClick={() => choose(opt)}
              className={`px-4 py-3.5 rounded-2xl text-xs sm:text-sm font-medium border text-start cursor-pointer transition-colors ${
                picked === null
                  ? 'bg-slate-900/[0.05] hover:bg-slate-900/[0.05] border-slate-200/85 text-[#0B1020]'
                  : opt === cur.ans
                    ? 'bg-emerald-500/25 border-emerald-400 text-emerald-100'
                    : picked === opt
                      ? 'bg-rose-500/25 border-rose-400 text-rose-100'
                      : 'opacity-40 bg-slate-900/[0.05] border-slate-200/85'
              }`}
            >
              {opt}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
