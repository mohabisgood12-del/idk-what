import React, { useMemo, useState } from 'react';
import {
  Compass,
  Feather,
  Languages,
  Palette,
  Ship,
  Sliders,
  Sparkles,
  Sun,
  Volume2,
} from 'lucide-react';
import type { CreativeWebsiteDef } from '../data/websitesCatalog.ts';
import { soundFx } from '../lib/soundFx.ts';

function toRoman(num: number): string {
  const n = Math.max(1, Math.min(3999, Math.round(num)));
  const vals: [number, string][] = [
    [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'],
    [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'],
    [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
  ];
  let rem = n;
  let res = '';
  for (const [v, s] of vals) {
    while (rem >= v) {
      res += s;
      rem -= v;
    }
  }
  return res;
}

function toBabylonianBase60(num: number): { place: string; tens: number; ones: number }[] {
  let n = Math.max(0, Math.min(215999, Math.round(num)));
  if (n === 0) return [{ place: '60⁰', tens: 0, ones: 0 }];
  const digits: number[] = [];
  while (n > 0) {
    digits.unshift(n % 60);
    n = Math.floor(n / 60);
  }
  return digits.map((d, idx) => ({
    place: `60^${digits.length - 1 - idx}`,
    tens: Math.floor(d / 10),
    ones: d % 10,
  }));
}

const RUNIC_MAP: Record<string, string> = {
  A: 'ᚨ', B: 'ᛒ', C: 'ᚲ', D: 'ᛞ', E: 'ᛖ', F: 'ᚠ', G: 'ᚷ', H: 'ᚺ',
  I: 'ᛁ', J: 'ᛃ', K: 'ᚲ', L: 'ᛚ', M: 'ᛗ', N: 'ᚾ', O: 'ᛟ', P: 'ᛈ',
  Q: 'ᚲ', R: 'ᚱ', S: 'ᛊ', T: 'ᛏ', U: 'ᚢ', V: 'ᚹ', W: 'ᚹ', X: 'ᚲᛊ',
  Y: 'ᛃ', Z: 'ᛉ',
};

function ringTone(hz: number) {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ac = new AC();
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(hz, ac.currentTime);
    gain.gain.setValueAtTime(0.08, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.65);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + 0.7);
  } catch {
    // Ignore browser audio errors
  }
}

export function WebsiteEngineWidget({ site, isTr }: { site: CreativeWebsiteDef; isTr: boolean }) {
  // 1. Blueprint Inspector state
  const [selectedSpot, setSelectedSpot] = useState(0);
  const [buttressForce, setButtressForce] = useState(80);

  // 2. Salon Debate state
  const [thesisIdx, setThesisIdx] = useState(0);
  const [endorsed, setEndorsed] = useState<number[]>([]);

  // 3. Pigment Mixer state
  const [mixA, setMixA] = useState(55);
  const [mixB, setMixB] = useState(45);

  // 4. Script Transliterator state
  const [scriptText, setScriptText] = useState(site.spec.sampleInput ?? '1453');

  // 5. Organ Sound Synthesizer state
  const [lastPlayedNote, setLastPlayedNote] = useState<string | null>(null);

  // 6. Trade Manifest Calculator state
  const [cargoCounts, setCargoCounts] = useState<number[]>([2, 1, 1]);

  // 7. Cosmos Sundial state
  const [solarHour, setSolarHour] = useState(14);
  const [seasonTilt, setSeasonTilt] = useState(0); // -23.4 to +23.4

  const parsedNum = useMemo(() => {
    const n = parseInt(scriptText.replace(/[^0-9]/g, ''), 10);
    return Number.isFinite(n) ? n : 142;
  }, [scriptText]);

  // === ENGINE 1: ARCHITECTURAL BLUEPRINT ===
  if (site.engine === 'blueprint') {
    const spots = site.spec.hotspots ?? [];
    const span = site.spec.spanMeters ?? 30;
    const thrustRatio = Number(((span * 1.4) / Math.max(20, buttressForce)).toFixed(2));
    const safe = thrustRatio <= 0.78;
    return (
      <div className="glass-panel rounded-[2rem] p-6 space-y-5 border border-slate-200/85">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-xs uppercase text-[#1D4ED8] inline-flex items-center gap-1.5">
            <Sliders className="w-3.5 h-3.5" />
            {isTr ? 'Yapısal Plan İnceleyici' : 'Structural Blueprint Lab'} · {site.spec.material}
          </span>
          <span className="font-mono text-xs text-amber-700 tabular-nums">{span}m Clear Span</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {spots.map((sp, i) => (
            <button
              key={sp.label}
              type="button"
              onClick={() => {
                soundFx.click();
                setSelectedSpot(i);
              }}
              className={`p-4 rounded-2xl border text-start cursor-pointer transition-all ${
                selectedSpot === i
                  ? 'bg-sky-400/18 border-sky-300 text-white'
                  : 'bg-slate-900/[0.05] hover:bg-slate-900/[0.05] border-slate-200/85 text-slate-600'
              }`}
            >
              <p className="font-display text-sm font-semibold">{sp.label}</p>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">{sp.detail}</p>
            </button>
          ))}
        </div>

        <div className="p-4 rounded-2xl bg-black/25 border border-slate-200/85 space-y-2.5">
          <div className="flex items-center justify-between font-mono text-xs">
            <span>Lateral Counterweight Support: {buttressForce}%</span>
            <span className={safe ? 'text-emerald-700 font-semibold' : 'text-amber-700 font-semibold'}>
              Load Index {thrustRatio} ({safe ? 'Equilibrium Stable' : 'High Arch Thrust'})
            </span>
          </div>
          <input
            type="range"
            min={35}
            max={120}
            value={buttressForce}
            onChange={(e) => setButtressForce(Number(e.target.value))}
            className="w-full accent-sky-400 cursor-pointer"
          />
        </div>
      </div>
    );
  }

  // === ENGINE 2: SCHOLAR SALON ===
  if (site.engine === 'salon') {
    const theses = site.spec.theses ?? [];
    const cur = theses[thesisIdx] ?? theses[0];
    if (!cur) return null;
    const isEndorsed = endorsed.includes(thesisIdx);
    return (
      <div className="glass-panel rounded-[2rem] p-6 space-y-5 border border-slate-200/85">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono text-xs uppercase text-amber-700 inline-flex items-center gap-1.5">
            <Feather className="w-3.5 h-3.5" />
            Scholarly Disputation ({thesisIdx + 1}/{theses.length})
          </span>
          <div className="flex gap-1.5">
            {theses.map((t, i) => (
              <button
                key={t.speaker}
                type="button"
                onClick={() => {
                  soundFx.click();
                  setThesisIdx(i);
                }}
                className={`px-3 py-1 rounded-full text-xs cursor-pointer border ${
                  thesisIdx === i
                    ? 'bg-white text-[#0B1220] border-white font-semibold'
                    : 'bg-slate-900/[0.05] text-slate-600 border-slate-200/85'
                }`}
              >
                #{i + 1}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-5 rounded-3xl bg-slate-900/[0.05] border border-slate-200/85 space-y-2">
            <p className="font-mono text-xs text-[#1D4ED8]">{cur.speaker}</p>
            <p className="font-display text-lg font-medium text-[#0B1020] leading-snug">“{cur.claim}”</p>
          </div>
          <div className="p-5 rounded-3xl bg-black/25 border border-slate-200/85 space-y-2">
            <p className="font-mono text-xs text-rose-700">Contemporary Counterpoint</p>
            <p className="text-sm text-slate-600 leading-relaxed">{cur.counterpoint}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            soundFx.correct();
            setEndorsed((prev) => (prev.includes(thesisIdx) ? prev : [...prev, thesisIdx]));
          }}
          className="glass-button-primary px-5 py-2.5 text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
        >
          <Sparkles className="w-3.5 h-3.5" />
          {isEndorsed ? 'Thesis Recorded in Margin' : 'Endorse Scholar Proposition'}
        </button>
      </div>
    );
  }

  // === ENGINE 3: PIGMENT ATELIER ===
  if (site.engine === 'pigment') {
    const swatches = site.spec.swatches ?? [
      { name: 'Ultramarine', hex: '#1D4ED8', origin: 'Afghan Lapis' },
      { name: 'Saffron Gold', hex: '#EAB308', origin: 'Egg Tempera' },
    ];
    const sw1 = swatches[0]?.hex ?? '#1D4ED8';
    const sw2 = swatches[1]?.hex ?? '#EAB308';
    const mixStyle = {
      background: `linear-gradient(135deg, ${sw1} ${mixA}%, ${sw2} ${100 - mixB}%)`,
    };
    return (
      <div className="glass-panel rounded-[2rem] p-6 space-y-5 border border-slate-200/85">
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs uppercase text-amber-700 inline-flex items-center gap-1.5">
            <Palette className="w-3.5 h-3.5" />
            Mineral Pigment & Binder Blender
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {swatches.map((s) => (
            <div key={s.name} className="rounded-2xl bg-slate-900/[0.05] border border-slate-200/85 p-3 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl border border-slate-200/85 shrink-0" style={{ backgroundColor: s.hex }} />
              <div className="min-w-0">
                <p className="font-display text-sm font-semibold text-[#0B1020] truncate">{s.name}</p>
                <p className="text-[11px] text-slate-500 truncate">{s.origin}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          <div className="md:col-span-5 h-28 rounded-3xl border border-slate-200/85 shadow-inner" style={mixStyle} />
          <div className="md:col-span-7 space-y-3 text-xs font-mono">
            <div>
              <div className="flex justify-between mb-1">
                <span>Primary Mineral Weight: {mixA}%</span>
              </div>
              <input
                type="range"
                min={10}
                max={90}
                value={mixA}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setMixA(v);
                  setMixB(100 - v);
                }}
                className="w-full accent-amber-400 cursor-pointer"
              />
            </div>
            <p className="text-slate-500">
              Mull dry powder in pure rainwater before binding 3:1 with aged egg yolk or tree gum.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // === ENGINE 4: SCRIPT & CIPHER TRANSLATOR ===
  if (site.engine === 'script') {
    const mode = site.spec.scriptMode ?? 'roman';
    const b60 = toBabylonianBase60(parsedNum);
    const digitsStr = String(parsedNum).padStart(3, '0').slice(-4);
    const runicStr = scriptText
      .toUpperCase()
      .split('')
      .map((ch) => RUNIC_MAP[ch] ?? (ch === ' ' ? ' · ' : ch))
      .join('');

    return (
      <div className="glass-panel rounded-[2rem] p-6 space-y-5 border border-slate-200/85">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-xs uppercase text-[#1D4ED8] inline-flex items-center gap-1.5">
            <Languages className="w-3.5 h-3.5" />
            Live Inscription Converter ({mode.toUpperCase()})
          </span>
        </div>

        <input
          type="text"
          value={scriptText}
          onChange={(e) => setScriptText(e.target.value)}
          placeholder={mode === 'runic' ? 'Type a name or phrase...' : 'Enter a number (e.g. 1453)'}
          className="w-full h-11 px-4 glass-input rounded-2xl text-sm font-mono text-[#0B1020]"
        />

        <div className="p-5 rounded-3xl bg-black/30 border border-slate-200/85">
          {mode === 'roman' && (
            <div className="text-center space-y-1">
              <p className="font-mono text-xs text-slate-500">Imperial Lapidary Chisel Output ({parsedNum})</p>
              <p className="font-display text-3xl sm:text-4xl tracking-[0.2em] text-amber-800 font-bold">
                {toRoman(parsedNum)}
              </p>
            </div>
          )}

          {mode === 'babylonian' && (
            <div className="space-y-3">
              <p className="font-mono text-xs text-slate-500">Sexagesimal Cuneiform Wedges ({parsedNum})</p>
              <div className="flex flex-wrap gap-3">
                {b60.map((col, idx) => (
                  <div key={idx} className="px-4 py-3 rounded-2xl bg-amber-500/12 border border-amber-300/30 text-center">
                    <p className="font-mono text-[10px] text-amber-700">{col.place}</p>
                    <p className="font-mono text-2xl text-[#0B1020] tracking-wider mt-1">
                      {'❮'.repeat(col.tens)} {'▼'.repeat(col.ones) || (col.tens === 0 ? '·' : '')}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {mode === 'quipu' && (
            <div className="space-y-3">
              <p className="font-mono text-xs text-slate-500">Andean Decimal Knot Tiers ({digitsStr})</p>
              <div className="flex flex-wrap gap-4 justify-center">
                {digitsStr.split('').map((dChar, idx) => {
                  const d = Number(dChar);
                  return (
                    <div key={idx} className="flex flex-col items-center gap-1.5">
                      <div className="w-1 h-24 bg-emerald-400/70 rounded-full relative flex flex-col justify-around items-center py-1">
                        {Array.from({ length: Math.min(9, d) }, (_, k) => (
                          <span key={k} className="w-2.5 h-2 rounded-full bg-amber-300 border border-black" />
                        ))}
                      </div>
                      <span className="font-mono text-xs text-emerald-700">[{d}]</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {mode === 'runic' && (
            <div className="text-center space-y-1">
              <p className="font-mono text-xs text-slate-500">Elder Futhark Woodcut Staves</p>
              <p className="text-3xl sm:text-4xl tracking-[0.18em] text-blue-700 font-semibold break-all">
                {runicStr || 'ᚨᛏᛚᚨᛊ'}
              </p>
            </div>
          )}
        </div>
      </div>
    );
  }

  // === ENGINE 5: ACOUSTIC ORGAN SYNTHESIZER ===
  if (site.engine === 'organ') {
    const keys = site.spec.freqs ?? [];
    return (
      <div className="glass-panel rounded-[2rem] p-6 space-y-5 border border-slate-200/85">
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
          <span className="text-[#1D4ED8] inline-flex items-center gap-1.5">
            <Volume2 className="w-3.5 h-3.5" />
            Live Modal Resonance Keyboard · {site.spec.rt60}
          </span>
          {lastPlayedNote && <span className="text-amber-700">Ringing: {lastPlayedNote}</span>}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
          {keys.map((k) => (
            <button
              key={k.note}
              type="button"
              onClick={() => {
                ringTone(k.hz);
                setLastPlayedNote(`${k.note} (${k.hz} Hz)`);
              }}
              className="py-5 px-3 rounded-2xl bg-slate-900/[0.05] hover:bg-sky-400/25 active:scale-95 border border-slate-200/85 text-center cursor-pointer transition-all space-y-1"
            >
              <p className="font-display text-sm font-semibold text-[#0B1020]">{k.note}</p>
              <p className="font-mono text-[11px] text-[#1D4ED8] tabular-nums">{k.hz} Hz</p>
            </button>
          ))}
        </div>
      </div>
    );
  }

  // === ENGINE 6: MARITIME & CARAVAN TRADE MANIFEST ===
  if (site.engine === 'trade') {
    const goods = site.spec.goods ?? [];
    const totalSilver = goods.reduce((sum, g, i) => sum + g.baseSilver * (cargoCounts[i] ?? 0), 0);
    const totalKg = goods.reduce((sum, g, i) => sum + g.unitKg * (cargoCounts[i] ?? 0), 0);
    return (
      <div className="glass-panel rounded-[2rem] p-6 space-y-5 border border-slate-200/85">
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
          <span className="text-amber-700 inline-flex items-center gap-1.5">
            <Ship className="w-3.5 h-3.5" />
            Freight Manifest & Silver Yield
          </span>
          <span className="text-emerald-700 tabular-nums">
            {totalKg} kg · {totalSilver.toLocaleString()} Silver Dirhams
          </span>
        </div>

        <div className="space-y-2.5">
          {goods.map((g, idx) => (
            <div key={g.name} className="rounded-2xl bg-slate-900/[0.05] border border-slate-200/85 p-4 flex items-center justify-between gap-3">
              <div>
                <p className="font-display text-sm font-semibold text-[#0B1020]">{g.name}</p>
                <p className="font-mono text-[11px] text-slate-500">
                  {g.baseSilver} Silver / crate · {g.unitKg} kg each
                </p>
              </div>
              <div className="flex items-center gap-2 font-mono">
                <button
                  type="button"
                  onClick={() =>
                    setCargoCounts((prev) => prev.map((v, vi) => (vi === idx ? Math.max(0, v - 1) : v)))
                  }
                  className="w-8 h-8 rounded-xl bg-slate-900/[0.05] hover:bg-slate-900/[0.08] text-[#0B1020] cursor-pointer"
                >
                  -
                </button>
                <span className="w-6 text-center text-sm font-bold text-[#0B1020] tabular-nums">{cargoCounts[idx] ?? 0}</span>
                <button
                  type="button"
                  onClick={() =>
                    setCargoCounts((prev) => prev.map((v, vi) => (vi === idx ? Math.min(20, v + 1) : v)))
                  }
                  className="w-8 h-8 rounded-xl bg-slate-900/[0.05] hover:bg-slate-900/[0.08] text-[#0B1020] cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // === ENGINE 7: CELESTIAL GNOMON & SUNDIAL ===
  if (site.engine === 'cosmos') {
    const lat = site.spec.latitude ?? 35;
    const altDeg = Math.max(
      4,
      Math.round(90 - Math.abs(lat - seasonTilt) - Math.abs(solarHour - 12) * 8),
    );
    const shadowRatio = Number((1 / Math.tan((altDeg * Math.PI) / 180)).toFixed(2));
    return (
      <div className="glass-panel rounded-[2rem] p-6 space-y-5 border border-slate-200/85">
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
          <span className="text-amber-700 inline-flex items-center gap-1.5">
            <Sun className="w-3.5 h-3.5" />
            {site.spec.observatoryCity} (Lat {lat}°)
          </span>
          <span className="text-[#1D4ED8] tabular-nums">
            Solar Altitude {altDeg}° · Shadow {shadowRatio}× Height
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-mono">
          <div className="p-4 rounded-2xl bg-slate-900/[0.05] border border-slate-200/85 space-y-2">
            <div className="flex justify-between">
              <span>Local Solar Hour: {solarHour}:00</span>
            </div>
            <input
              type="range"
              min={7}
              max={17}
              value={solarHour}
              onChange={(e) => setSolarHour(Number(e.target.value))}
              className="w-full accent-amber-400 cursor-pointer"
            />
          </div>
          <div className="p-4 rounded-2xl bg-slate-900/[0.05] border border-slate-200/85 space-y-2">
            <div className="flex justify-between">
              <span>
                Season Tilt: {seasonTilt === 0 ? 'Equinox' : seasonTilt > 0 ? 'Summer (+23°)' : 'Winter (-23°)'}
              </span>
            </div>
            <input
              type="range"
              min={-23}
              max={23}
              value={seasonTilt}
              onChange={(e) => setSeasonTilt(Number(e.target.value))}
              className="w-full accent-sky-400 cursor-pointer"
            />
          </div>
        </div>
      </div>
    );
  }

  // === ENGINE 8: GEO COORDINATES STATION ===
  const coords = site.spec.coords ?? { lat: -13.16, lng: -72.54, elevM: 2430, climate: 'Andean Highland' };
  return (
    <div className="glass-panel rounded-[2rem] p-6 space-y-4 border border-slate-200/85">
      <div className="flex items-center gap-2 font-mono text-xs text-emerald-700">
        <Compass className="w-4 h-4" />
        Regional Survey Coordinates
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono">
        <div className="p-3 rounded-2xl bg-slate-900/[0.05] border border-slate-200/85">
          <p className="text-[10px] text-slate-500">Latitude</p>
          <p className="text-sm font-bold text-[#0B1020] tabular-nums">{coords.lat}°</p>
        </div>
        <div className="p-3 rounded-2xl bg-slate-900/[0.05] border border-slate-200/85">
          <p className="text-[10px] text-slate-500">Longitude</p>
          <p className="text-sm font-bold text-[#0B1020] tabular-nums">{coords.lng}°</p>
        </div>
        <div className="p-3 rounded-2xl bg-slate-900/[0.05] border border-slate-200/85">
          <p className="text-[10px] text-slate-500">Elevation</p>
          <p className="text-sm font-bold text-emerald-700 tabular-nums">{coords.elevM}m</p>
        </div>
        <div className="p-3 rounded-2xl bg-slate-900/[0.05] border border-slate-200/85">
          <p className="text-[10px] text-slate-500">Zone</p>
          <p className="text-xs font-semibold text-[#1D4ED8] truncate">{coords.climate}</p>
        </div>
      </div>
    </div>
  );
}
