import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Compass, Flame, HelpCircle, Landmark, Pickaxe, RotateCcw, Sparkles } from 'lucide-react';
import type { Language, LocationSummaryDTO } from '../../shared/contracts.ts';
import type { ChronosCivilizationDTO } from '../lib/api.ts';
import { formatYear } from '../lib/i18n.ts';
import { EntityImage } from '../lib/domainArt.ts';
import { soundFx } from '../lib/soundFx.ts';

export interface DuelPoolItem {
  id: string;
  name: string;
  clue: string;
  year: number;
  thumbnailUrl: string | null;
  kind: 'monument' | 'figure';
}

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

// =====================================================================
// 1. CIPHER UNSCRAMBLER (MONUMENT ANAGRAM DECODER)
// =====================================================================
export function CipherUnscramblerGame({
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
  const rounds = useMemo(() => {
    const clean = locations.filter((l) => {
      const letters = l.localizedName.replace(/[^A-Za-z]/g, '');
      return letters.length >= 5 && letters.length <= 13;
    });
    return seededShuffle(clean, `cipher-${runNonce}`).slice(0, 5);
  }, [locations, runNonce]);

  const [roundIdx, setRoundIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [revealedState, setRevealedState] = useState<'idle' | 'won' | 'skipped'>('idle');

  const target = rounds[roundIdx] ?? null;
  const answerUpper = useMemo(
    () => (target ? target.localizedName.replace(/[^A-Za-z]/g, '').toUpperCase() : ''),
    [target],
  );
  const bankLetters = useMemo(
    () => seededShuffle(answerUpper.split('').map((ch, idx) => ({ ch, idx })), `bank-${runNonce}-${roundIdx}`),
    [answerUpper, runNonce, roundIdx],
  );

  const builtWord = selectedIndices.map((bi) => bankLetters[bi]?.ch ?? '').join('');

  useEffect(() => {
    onHudUpdate(score, streak, roundIdx + 1);
  }, [score, streak, roundIdx, onHudUpdate]);

  useEffect(() => {
    if (!target || revealedState !== 'idle') return;
    if (builtWord.length === answerUpper.length && answerUpper.length > 0) {
      if (builtWord === answerUpper) {
        soundFx.correct();
        const nextStreak = streak + 1;
        const gain = 180 + nextStreak * 35;
        setScore((s) => s + gain);
        setStreak(nextStreak);
        setRevealedState('won');
      } else {
        soundFx.wrong();
        setStreak(0);
        setSelectedIndices([]);
      }
    }
  }, [builtWord, answerUpper, target, revealedState, streak]);

  const useHint = () => {
    if (revealedState !== 'idle') return;
    const pos = selectedIndices.length;
    const neededChar = answerUpper[pos];
    if (!neededChar) return;
    const availableIdx = bankLetters.findIndex((b, bi) => b.ch === neededChar && !selectedIndices.includes(bi));
    if (availableIdx >= 0) {
      soundFx.click();
      setScore((s) => Math.max(0, s - 25));
      setSelectedIndices((prev) => [...prev, availableIdx]);
    }
  };

  const advance = () => {
    if (roundIdx + 1 >= rounds.length) {
      soundFx.stamp();
      onFinish(score);
    } else {
      setRoundIdx((r) => r + 1);
      setSelectedIndices([]);
      setRevealedState('idle');
    }
  };

  if (!target) return null;

  return (
    <div className="glass-panel rounded-[2.25rem] p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
      <div className="lg:col-span-5 aspect-[16/10] w-full overflow-hidden rounded-3xl border border-slate-200/85 bg-white/75">
        <EntityImage
          src={target.thumbnailUrl}
          kind="monument"
          alt="Mystery monument"
          seed={`scramble-${runNonce}-${roundIdx}-${target.id}`}
          className="w-full h-full object-cover"
        />
      </div>

      <div className="lg:col-span-7 space-y-5">
        <div className="space-y-1">
          <p className="font-mono text-xs text-[#1D4ED8] uppercase tracking-wider">
            {target.city}, {target.country} · {target.constructionDateText}
          </p>
          <p className="text-xs text-slate-500">
            {isTr ? 'Karışık harflerden anıtın adını oluşturun:' : 'Unscramble the letters to name this monument:'}
          </p>
        </div>

        {/* Letter Slots */}
        <div className="flex flex-wrap gap-2">
          {answerUpper.split('').map((_, i) => {
            const bi = selectedIndices[i];
            const letter = bi !== undefined ? bankLetters[bi]?.ch : '';
            return (
              <div
                key={i}
                className={`w-10 h-11 rounded-xl border flex items-center justify-center font-mono text-base font-bold ${
                  revealedState === 'won'
                    ? 'bg-emerald-500/25 border-emerald-400 text-emerald-800'
                    : letter
                      ? 'bg-sky-500/20 border-sky-300/60 text-white'
                      : 'bg-slate-900/[0.05] border-slate-200/85 text-slate-500'
                }`}
              >
                {letter || '·'}
              </div>
            );
          })}
        </div>

        {/* Interactive Letter Tiles */}
        {revealedState === 'idle' ? (
          <>
            <div className="flex flex-wrap gap-2">
              {bankLetters.map((item, bi) => {
                const used = selectedIndices.includes(bi);
                return (
                  <button
                    key={`${bi}-${item.idx}`}
                    type="button"
                    disabled={used}
                    onClick={() => {
                      soundFx.flip();
                      setSelectedIndices((prev) => [...prev, bi]);
                    }}
                    className={`w-11 h-11 rounded-2xl font-mono text-sm font-semibold border transition-all cursor-pointer ${
                      used
                        ? 'opacity-20 bg-slate-900/[0.05] border-slate-200/85 cursor-default'
                        : 'bg-slate-900/[0.05] hover:bg-sky-500/30 border-slate-200/85 text-white'
                    }`}
                  >
                    {item.ch}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setSelectedIndices([])}
                className="glass-button inline-flex items-center gap-1.5 px-4 py-2 text-xs cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {isTr ? 'Temizle' : 'Clear'}
              </button>
              <button
                type="button"
                onClick={useHint}
                className="glass-button inline-flex items-center gap-1.5 px-4 py-2 text-xs cursor-pointer"
              >
                <HelpCircle className="w-3.5 h-3.5 text-amber-700" />
                {isTr ? 'Harf İpucu (-25)' : 'Hint Letter (-25)'}
              </button>
              <button
                type="button"
                onClick={() => setRevealedState('skipped')}
                className="text-xs text-slate-500 hover:text-[#0B1020] px-3 py-2 cursor-pointer"
              >
                {isTr ? 'Geç' : 'Reveal'}
              </button>
            </div>
          </>
        ) : (
          <div className="p-4 rounded-2xl bg-slate-900/[0.05] border border-slate-200/85 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-mono text-emerald-700">
                {revealedState === 'won' ? 'Decoded!' : 'Answer'}
              </p>
              <p className="font-display text-lg font-semibold text-[#0B1020]">{target.localizedName}</p>
            </div>
            <button
              type="button"
              onClick={advance}
              className="glass-button-primary px-5 py-2.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {roundIdx + 1 >= rounds.length ? (isTr ? 'Bitir' : 'Finish') : (isTr ? 'Sonraki' : 'Next')}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// =====================================================================
// 2. IMPERIAL CAPITALS SPRINT
// =====================================================================
export function ImperialCapitalsGame({
  civs,
  lang,
  runNonce,
  onHudUpdate,
  onFinish,
}: {
  civs: ChronosCivilizationDTO[];
  lang: Language;
  runNonce: number;
  onHudUpdate: (score: number, streak: number, round: number) => void;
  onFinish: (finalScore: number) => void;
}) {
  const isTr = lang === 'tr';
  const eligible = useMemo(
    () => civs.filter((c) => c.capital && c.capital.trim().length >= 3 && !/unknown|various|none/i.test(c.capital)),
    [civs],
  );
  const questions = useMemo(() => seededShuffle(eligible, `cap-${runNonce}`).slice(0, 8), [eligible, runNonce]);

  const [roundIdx, setRoundIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);

  const current = questions[roundIdx] ?? null;
  const options = useMemo(() => {
    if (!current) return [];
    const decoys = seededShuffle(
      eligible.filter((c) => c.capital.toLowerCase() !== current.capital.toLowerCase()).map((c) => c.capital),
      `cap-opt-${runNonce}-${roundIdx}`,
    );
    const uniqueDecoys = [...new Set(decoys)].slice(0, 3);
    return seededShuffle([current.capital, ...uniqueDecoys], `cap-mix-${runNonce}-${roundIdx}`);
  }, [current, eligible, runNonce, roundIdx]);

  useEffect(() => {
    onHudUpdate(score, streak, roundIdx + 1);
  }, [score, streak, roundIdx, onHudUpdate]);

  const choose = (cap: string) => {
    if (picked || !current) return;
    setPicked(cap);
    const correct = cap === current.capital;
    let nextScore = score;
    if (correct) {
      soundFx.correct();
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      nextScore = score + 110 + nextStreak * 25;
      setScore(nextScore);
    } else {
      soundFx.wrong();
      setStreak(0);
    }
    window.setTimeout(() => {
      if (roundIdx + 1 >= questions.length) {
        soundFx.stamp();
        onFinish(nextScore);
      } else {
        setRoundIdx((r) => r + 1);
        setPicked(null);
      }
    }, 700);
  };

  if (!current) return null;

  return (
    <div className="glass-panel rounded-[2.25rem] p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
      <div className="lg:col-span-5 aspect-[16/10] w-full overflow-hidden rounded-3xl border border-slate-200/85 bg-white/75">
        <EntityImage
          src={current.thumbnailUrl}
          kind="civilization"
          alt={current.name}
          seed={`cap-${runNonce}-${roundIdx}-${current.id}`}
          className="w-full h-full object-cover"
        />
      </div>

      <div className="lg:col-span-7 space-y-5">
        <div className="space-y-1.5">
          <p className="font-mono text-xs text-emerald-700 uppercase tracking-wider inline-flex items-center gap-1.5">
            <Landmark className="w-3.5 h-3.5" />
            {current.region} · {formatYear(current.startYear, lang)} – {formatYear(current.endYear, lang)}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0B1020]">{current.name}</h2>
          <p className="text-xs text-slate-600 line-clamp-2">{current.summary}</p>
        </div>

        <p className="text-xs font-medium text-[#1D4ED8]">
          {isTr ? 'Bu medeniyetin başkentini seçin:' : 'Select the historic capital of this civilization:'}
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {options.map((cap) => {
            const isCorrect = cap === current.capital;
            const isSelected = picked === cap;
            return (
              <button
                key={cap}
                type="button"
                disabled={picked !== null}
                onClick={() => choose(cap)}
                className={`px-4 py-3.5 rounded-2xl text-sm font-medium border text-start cursor-pointer transition-all ${
                  picked === null
                    ? 'bg-slate-900/[0.05] hover:bg-slate-900/[0.05] border-slate-200/85 text-[#0B1020]'
                    : isCorrect
                      ? 'bg-emerald-500/25 border-emerald-400 text-emerald-100'
                      : isSelected
                        ? 'bg-rose-500/25 border-rose-400 text-rose-100'
                        : 'bg-white/4 border-slate-200/85 text-slate-500'
                }`}
              >
                {cap}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// =====================================================================
// 3. OLDER OR NEWER DUEL
// =====================================================================
export function OlderOrNewerDuelGame({
  pool,
  lang,
  runNonce,
  onHudUpdate,
  onFinish,
}: {
  pool: DuelPoolItem[];
  lang: Language;
  runNonce: number;
  onHudUpdate: (score: number, streak: number, round: number) => void;
  onFinish: (finalScore: number) => void;
}) {
  const isTr = lang === 'tr';
  const pairs = useMemo(() => {
    const shuffled = seededShuffle(pool, `duel-${runNonce}`);
    const out: [DuelPoolItem, DuelPoolItem][] = [];
    for (let i = 0; i + 1 < shuffled.length && out.length < 8; i += 2) {
      const a = shuffled[i];
      const b = shuffled[i + 1];
      if (Math.abs(a.year - b.year) >= 80) {
        out.push([a, b]);
      }
    }
    return out;
  }, [pool, runNonce]);

  const [roundIdx, setRoundIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [pickedSide, setPickedSide] = useState<0 | 1 | null>(null);

  const pair = pairs[roundIdx] ?? null;

  useEffect(() => {
    onHudUpdate(score, streak, roundIdx + 1);
  }, [score, streak, roundIdx, onHudUpdate]);

  const pick = (side: 0 | 1) => {
    if (!pair || pickedSide !== null) return;
    setPickedSide(side);
    const olderSide: 0 | 1 = pair[0].year <= pair[1].year ? 0 : 1;
    let nextScore = score;
    if (side === olderSide) {
      soundFx.correct();
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      nextScore = score + 115 + nextStreak * 25;
      setScore(nextScore);
    } else {
      soundFx.wrong();
      setStreak(0);
    }
    window.setTimeout(() => {
      if (roundIdx + 1 >= pairs.length) {
        soundFx.stamp();
        onFinish(nextScore);
      } else {
        setRoundIdx((r) => r + 1);
        setPickedSide(null);
      }
    }, 850);
  };

  if (!pair) return null;
  const olderSide = pair[0].year <= pair[1].year ? 0 : 1;

  return (
    <div className="glass-panel rounded-[2.25rem] p-6 sm:p-8 space-y-5">
      <div className="text-center space-y-1">
        <p className="font-mono text-xs uppercase tracking-wider text-[#1D4ED8]">
          {isTr ? 'Zaman Düellosu' : 'Chronological Duel'}
        </p>
        <h2 className="font-display text-2xl font-semibold text-[#0B1020]">
          {isTr ? 'Hangisi tarihte DAHA ESKİ?' : 'Which came EARLIER in history?'}
        </h2>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {pair.map((item, side) => {
          const s = side as 0 | 1;
          const isWinner = s === olderSide;
          return (
            <button
              key={item.id}
              type="button"
              disabled={pickedSide !== null}
              onClick={() => pick(s)}
              className={`group glass-card rounded-3xl overflow-hidden text-start cursor-pointer transition-all ${
                pickedSide === null
                  ? 'hover:border-sky-300/60'
                  : isWinner
                    ? 'ring-2 ring-emerald-400'
                    : pickedSide === s
                      ? 'ring-2 ring-rose-400'
                      : 'opacity-70'
              }`}
            >
              <div className="aspect-[16/10] w-full overflow-hidden bg-white/75">
                <EntityImage
                  src={item.thumbnailUrl}
                  kind={item.kind}
                  alt={item.name}
                  seed={`duel-${runNonce}-${roundIdx}-${s}-${item.id}`}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </div>
              <div className="p-5 flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-display text-lg font-semibold text-[#0B1020] truncate">{item.name}</p>
                  <p className="text-xs text-slate-500 truncate mt-0.5">{item.clue}</p>
                </div>
                {pickedSide !== null && (
                  <span className="font-mono text-sm font-bold text-amber-700 tabular-nums shrink-0">
                    {formatYear(item.year, lang)}
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// =====================================================================
// 4. STRATA EXCAVATION (5x5 ARCHAEOLOGICAL RADAR DIG)
// =====================================================================
export function StrataExcavationGame({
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
  const relics = useMemo(() => seededShuffle(locations, `excavate-${runNonce}`).slice(0, 4), [locations, runNonce]);
  const hiddenCells = useMemo(() => {
    const coords = seededShuffle(
      Array.from({ length: 25 }, (_, i) => i),
      `excavate-grid-${runNonce}`,
    ).slice(0, 4);
    const map = new Map<number, LocationSummaryDTO>();
    coords.forEach((cellIdx, i) => {
      if (relics[i]) map.set(cellIdx, relics[i]);
    });
    return map;
  }, [relics, runNonce]);

  const [dugCells, setDugCells] = useState<number[]>([]);
  const [shovelsLeft, setShovelsLeft] = useState(14);
  const [score, setScore] = useState(0);
  const [foundCount, setFoundCount] = useState(0);

  useEffect(() => {
    onHudUpdate(score, foundCount, 14 - shovelsLeft);
  }, [score, foundCount, shovelsLeft, onHudUpdate]);

  const getNearestDist = (cellIdx: number): number => {
    const r1 = Math.floor(cellIdx / 5);
    const c1 = cellIdx % 5;
    let minD = 99;
    hiddenCells.forEach((_, targetCell) => {
      if (dugCells.includes(targetCell)) return;
      const r2 = Math.floor(targetCell / 5);
      const c2 = targetCell % 5;
      const d = Math.abs(r1 - r2) + Math.abs(c1 - c2);
      if (d < minD) minD = d;
    });
    return minD;
  };

  const dig = (cellIdx: number) => {
    if (dugCells.includes(cellIdx) || shovelsLeft <= 0 || foundCount >= 4) return;
    const nextDug = [...dugCells, cellIdx];
    const nextShovels = shovelsLeft - 1;
    setDugCells(nextDug);
    setShovelsLeft(nextShovels);

    const foundRelic = hiddenCells.get(cellIdx);
    let nextScore = score;
    let nextFound = foundCount;
    if (foundRelic) {
      soundFx.correct();
      nextFound = foundCount + 1;
      nextScore = score + 220;
      setFoundCount(nextFound);
      setScore(nextScore);
    } else {
      soundFx.flip();
    }

    if (nextFound >= 4 || nextShovels <= 0) {
      const bonus = nextFound >= 4 ? nextShovels * 45 : 0;
      const finalScore = nextScore + bonus;
      setScore(finalScore);
      window.setTimeout(() => {
        soundFx.stamp();
        onFinish(finalScore);
      }, 900);
    }
  };

  const unearthedList = relics.filter((r) => {
    let found = false;
    hiddenCells.forEach((val, cellIdx) => {
      if (val.id === r.id && dugCells.includes(cellIdx)) found = true;
    });
    return found;
  });

  return (
    <div className="glass-panel rounded-[2.25rem] p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 space-y-4">
        <div className="flex items-center justify-between text-xs font-mono">
          <span className="text-amber-700 inline-flex items-center gap-1.5 tabular-nums">
            <Pickaxe className="w-4 h-4" />
            {isTr ? 'Kalan Kazma:' : 'Shovels Left:'} {shovelsLeft}
          </span>
          <span className="text-emerald-700 inline-flex items-center gap-1.5 tabular-nums">
            <Sparkles className="w-4 h-4" />
            {isTr ? 'Bulunan Eser:' : 'Relics Found:'} {foundCount}/4
          </span>
        </div>

        <div className="grid grid-cols-5 gap-2.5">
          {Array.from({ length: 25 }, (_, idx) => {
            const isDug = dugCells.includes(idx);
            const relic = hiddenCells.get(idx);
            const nearDist = isDug && !relic ? getNearestDist(idx) : null;
            return (
              <button
                key={idx}
                type="button"
                disabled={isDug || shovelsLeft <= 0}
                onClick={() => dig(idx)}
                className={`aspect-square rounded-2xl border flex flex-col items-center justify-center font-mono text-xs font-bold transition-all cursor-pointer ${
                  !isDug
                    ? 'bg-white/7 hover:bg-slate-900/[0.05] border-slate-200/85 text-slate-500'
                    : relic
                      ? 'bg-emerald-500/25 border-emerald-400 text-emerald-800'
                      : nearDist === 1
                        ? 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                        : nearDist === 2
                          ? 'bg-amber-500/18 border-amber-400/40 text-amber-800'
                          : 'bg-white/[0.03] border-slate-200/85 text-slate-500'
                }`}
              >
                {!isDug ? (
                  <Compass className="w-4 h-4 opacity-40" />
                ) : relic ? (
                  <Flame className="w-5 h-5 text-emerald-700" />
                ) : (
                  <span className="tabular-nums">
                    {nearDist === 1 ? 'HOT ·1' : nearDist === 2 ? 'WARM·2' : `d=${nearDist}`}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="lg:col-span-5 space-y-3">
        <p className="font-mono text-xs uppercase tracking-wider text-[#1D4ED8]">
          {isTr ? 'Çıkarılan Eserler' : 'Unearthed Artifacts'}
        </p>
        {unearthedList.length === 0 ? (
          <div className="rounded-3xl bg-slate-900/[0.05] border border-slate-200/85 p-6 text-xs text-slate-500 leading-relaxed">
            {isTr
              ? 'Kazı alanındaki karelere dokunun. HOT (1 adım) ve WARM (2 adım) radar sinyalleri en yakın gizli anıtı gösterir.'
              : 'Tap limestone squares to excavate. Radar proximity badges (HOT ·1, WARM ·2) reveal Manhattan steps to the nearest hidden monument.'}
          </div>
        ) : (
          <div className="space-y-3">
            {unearthedList.map((u) => (
              <div key={u.id} className="rounded-2xl bg-slate-900/[0.05] border border-emerald-400/30 p-3 flex items-center gap-3">
                <EntityImage
                  src={u.thumbnailUrl}
                  kind="monument"
                  alt={u.localizedName}
                  seed={`exc-${runNonce}-${u.id}`}
                  className="w-16 h-12 rounded-xl object-cover shrink-0"
                />
                <div className="min-w-0">
                  <p className="font-display text-sm font-semibold text-[#0B1020] truncate">{u.localizedName}</p>
                  <p className="text-[11px] text-emerald-700 truncate">{u.city}, {u.country}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
