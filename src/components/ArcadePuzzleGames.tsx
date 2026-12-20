import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Flame, Grid, Layers, RotateCcw, Sparkles } from 'lucide-react';
import type { Language, LocationSummaryDTO } from '../../shared/contracts.ts';
import type { ChronosCivilizationDTO, ChronosFigureDTO } from '../lib/api.ts';
import { formatYear } from '../lib/i18n.ts';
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

// =====================================================================
// A. GLYPH HANGMAN (Monuments / Figures / Civilizations)
// =====================================================================
export function GlyphHangmanGame({
  variant,
  locations,
  figures,
  civs,
  lang,
  runNonce,
  onHudUpdate,
  onFinish,
}: {
  variant: 'monuments' | 'figures' | 'civs';
  locations: LocationSummaryDTO[];
  figures: ChronosFigureDTO[];
  civs: ChronosCivilizationDTO[];
  lang: Language;
  runNonce: number;
  onHudUpdate: (score: number, streak: number, round: number) => void;
  onFinish: (finalScore: number) => void;
}) {
  const isTr = lang === 'tr';
  const items = useMemo(() => {
    const raw: { id: string; answer: string; clue: string; sub: string; thumb: string | null; kind: 'monument' | 'figure' | 'civilization' }[] = [];
    if (variant === 'monuments') {
      for (const l of locations) {
        const clean = l.localizedName.replace(/[^A-Za-z ]/g, '').trim();
        if (clean.length >= 5 && clean.length <= 18) {
          raw.push({
            id: l.id,
            answer: clean.toUpperCase(),
            clue: `${l.city}, ${l.country}`,
            sub: l.constructionDateText,
            thumb: l.thumbnailUrl,
            kind: 'monument',
          });
        }
      }
    } else if (variant === 'figures') {
      for (const f of figures) {
        const clean = f.name.replace(/[^A-Za-z ]/g, '').trim();
        if (clean.length >= 5 && clean.length <= 18) {
          raw.push({
            id: f.id,
            answer: clean.toUpperCase(),
            clue: `${f.role} · ${f.civilization}`,
            sub: formatYear(f.birthYear, lang),
            thumb: f.thumbnailUrl ?? null,
            kind: 'figure',
          });
        }
      }
    } else {
      for (const c of civs) {
        const clean = c.name.replace(/[^A-Za-z ]/g, '').trim();
        if (clean.length >= 5 && clean.length <= 18) {
          raw.push({
            id: c.id,
            answer: clean.toUpperCase(),
            clue: `${c.capital} · ${c.region}`,
            sub: `${formatYear(c.startYear, lang)} – ${formatYear(c.endYear, lang)}`,
            thumb: c.thumbnailUrl ?? null,
            kind: 'civilization',
          });
        }
      }
    }
    return seededShuffle(raw, `hang-${variant}-${runNonce}`).slice(0, 5);
  }, [variant, locations, figures, civs, lang, runNonce]);

  const [roundIdx, setRoundIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [guessed, setGuessed] = useState<string[]>([]);
  const current = items[roundIdx] ?? null;

  useEffect(() => {
    onHudUpdate(score, streak, roundIdx + 1);
  }, [score, streak, roundIdx, onHudUpdate]);

  const wrongCount = current
    ? guessed.filter((ch) => !current.answer.includes(ch)).length
    : 0;
  const maxWrong = 6;
  const solved = current
    ? current.answer.split('').every((ch) => ch === ' ' || guessed.includes(ch))
    : false;
  const failed = wrongCount >= maxWrong;

  const guessLetter = (ch: string) => {
    if (!current || solved || failed || guessed.includes(ch)) return;
    const next = [...guessed, ch];
    setGuessed(next);
    if (current.answer.includes(ch)) {
      soundFx.correct();
      const nowSolved = current.answer.split('').every((c) => c === ' ' || next.includes(c));
      if (nowSolved) {
        const nextStreak = streak + 1;
        setStreak(nextStreak);
        setScore((s) => s + 180 + (maxWrong - wrongCount) * 20 + nextStreak * 25);
      }
    } else {
      soundFx.wrong();
      if (wrongCount + 1 >= maxWrong) setStreak(0);
    }
  };

  const nextRound = () => {
    if (roundIdx + 1 >= items.length) {
      soundFx.stamp();
      onFinish(score);
    } else {
      setRoundIdx((r) => r + 1);
      setGuessed([]);
    }
  };

  if (!current) return null;
  const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

  return (
    <div className="glass-panel rounded-[2.25rem] p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
      <div className="lg:col-span-5 space-y-3">
        <div className="aspect-[16/10] w-full overflow-hidden rounded-3xl border border-slate-200/85 bg-white/75">
          <EntityImage
            src={current.thumb}
            kind={current.kind}
            alt="Mystery tablet"
            seed={`hang-${variant}-${runNonce}-${roundIdx}-${current.id}`}
            className="w-full h-full object-cover"
          />
        </div>
        <div className="flex items-center justify-between font-mono text-xs px-1">
          <span className="text-[#1D4ED8]">{current.clue}</span>
          <span className={wrongCount >= 4 ? 'text-rose-700' : 'text-amber-700'}>
            Cracks: {wrongCount}/{maxWrong}
          </span>
        </div>
      </div>

      <div className="lg:col-span-7 space-y-5">
        <div className="flex flex-wrap gap-2">
          {current.answer.split('').map((ch, idx) =>
            ch === ' ' ? (
              <div key={idx} className="w-4" />
            ) : (
              <div
                key={idx}
                className={`w-9 h-10 rounded-xl border flex items-center justify-center font-mono text-sm font-bold ${
                  solved
                    ? 'bg-emerald-500/25 border-emerald-400 text-emerald-800'
                    : failed
                      ? 'bg-rose-500/20 border-rose-400 text-rose-200'
                      : guessed.includes(ch)
                        ? 'bg-sky-500/20 border-sky-300/50 text-white'
                        : 'bg-slate-900/[0.05] border-slate-200/85 text-slate-600'
                }`}
              >
                {guessed.includes(ch) || failed ? ch : '·'}
              </div>
            ),
          )}
        </div>

        {!solved && !failed ? (
          <div className="flex flex-wrap gap-1.5">
            {ALPHA.map((ch) => {
              const used = guessed.includes(ch);
              const hit = used && current.answer.includes(ch);
              return (
                <button
                  key={ch}
                  type="button"
                  disabled={used}
                  onClick={() => guessLetter(ch)}
                  className={`w-9 h-9 rounded-xl font-mono text-xs font-semibold border cursor-pointer transition-colors ${
                    !used
                      ? 'bg-slate-900/[0.05] hover:bg-sky-500/25 border-slate-200/85 text-white'
                      : hit
                        ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-700'
                        : 'opacity-25 bg-slate-900/[0.05] border-slate-200/85 text-slate-500'
                  }`}
                >
                  {ch}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="p-4 rounded-2xl bg-slate-900/[0.05] border border-slate-200/85 flex items-center justify-between gap-3">
            <div>
              <p className={`text-xs font-mono ${solved ? 'text-emerald-700' : 'text-rose-700'}`}>
                {solved ? 'Decoded!' : 'Keystone Cracked'} · {current.sub}
              </p>
              <p className="font-display text-lg font-semibold text-[#0B1020]">{current.answer}</p>
            </div>
            <button
              type="button"
              onClick={nextRound}
              className="glass-button-primary px-5 py-2.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {roundIdx + 1 >= items.length ? (isTr ? 'Bitir' : 'Finish') : (isTr ? 'Sonraki' : 'Next')}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// =====================================================================
// B. TIMELINE SEQUENCE CHAIN (Order 4 items Oldest -> Newest)
// =====================================================================
export interface SequenceItem {
  id: string;
  name: string;
  sub: string;
  year: number;
  thumb: string | null;
  kind: 'monument' | 'figure' | 'civilization';
}

export function TimelineChainGame({
  itemsPool,
  lang,
  runNonce,
  onHudUpdate,
  onFinish,
}: {
  itemsPool: SequenceItem[];
  lang: Language;
  runNonce: number;
  onHudUpdate: (score: number, streak: number, round: number) => void;
  onFinish: (finalScore: number) => void;
}) {
  const isTr = lang === 'tr';
  const [roundIdx, setRoundIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [selectedOrder, setSelectedOrder] = useState<string[]>([]);
  const [locked, setLocked] = useState(false);

  const cards = useMemo(() => {
    const shuffled = seededShuffle(itemsPool, `seq-${runNonce}-${roundIdx}`);
    const picked: SequenceItem[] = [];
    for (const c of shuffled) {
      if (picked.every((p) => Math.abs(p.year - c.year) >= 75)) picked.push(c);
      if (picked.length === 4) break;
    }
    return picked;
  }, [itemsPool, runNonce, roundIdx]);

  const sortedCorrectIds = useMemo(
    () => [...cards].sort((a, b) => a.year - b.year).map((c) => c.id),
    [cards],
  );

  useEffect(() => {
    onHudUpdate(score, streak, roundIdx + 1);
  }, [score, streak, roundIdx, onHudUpdate]);

  const togglePick = (id: string) => {
    if (locked) return;
    soundFx.flip();
    setSelectedOrder((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 4 ? [...prev, id] : prev,
    );
  };

  const submitOrder = () => {
    if (selectedOrder.length !== 4) return;
    setLocked(true);
    let exactMatches = 0;
    for (let i = 0; i < 4; i += 1) {
      if (selectedOrder[i] === sortedCorrectIds[i]) exactMatches += 1;
    }
    if (exactMatches === 4) {
      soundFx.correct();
      const ns = streak + 1;
      setStreak(ns);
      setScore((s) => s + 260 + ns * 35);
    } else if (exactMatches >= 2) {
      soundFx.click();
      setStreak(0);
      setScore((s) => s + exactMatches * 45);
    } else {
      soundFx.wrong();
      setStreak(0);
    }
  };

  const next = () => {
    if (roundIdx + 1 >= 4) {
      soundFx.stamp();
      onFinish(score);
    } else {
      setRoundIdx((r) => r + 1);
      setSelectedOrder([]);
      setLocked(false);
    }
  };

  return (
    <div className="glass-panel rounded-[2.25rem] p-6 sm:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-mono text-xs uppercase text-[#1D4ED8]">
            {isTr ? 'En Eskiden En Yeniye Sırala' : 'Tap from Oldest (1) to Newest (4)'}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            {isTr ? 'Tur' : 'Round'} {roundIdx + 1}/4
          </p>
        </div>
        {!locked ? (
          <button
            type="button"
            disabled={selectedOrder.length !== 4}
            onClick={submitOrder}
            className="glass-button-primary px-5 py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-40"
          >
            {isTr ? 'Sıralamayı Onayla' : 'Verify Sequence'}
          </button>
        ) : (
          <button
            type="button"
            onClick={next}
            className="glass-button-primary px-5 py-2.5 text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
          >
            {roundIdx + 1 >= 4 ? (isTr ? 'Bitir' : 'Finish') : (isTr ? 'Sonraki Tur' : 'Next Round')}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((c) => {
          const orderNum = selectedOrder.indexOf(c.id);
          const trueRank = sortedCorrectIds.indexOf(c.id) + 1;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => togglePick(c.id)}
              className={`glass-card rounded-3xl overflow-hidden text-start cursor-pointer transition-all relative ${
                orderNum >= 0 ? 'ring-2 ring-sky-300' : ''
              }`}
            >
              <div className="aspect-[16/10] w-full bg-white/75 relative">
                <EntityImage
                  src={c.thumb}
                  kind={c.kind}
                  alt={c.name}
                  seed={`seq-${runNonce}-${roundIdx}-${c.id}`}
                  className="w-full h-full object-cover"
                />
                {orderNum >= 0 && (
                  <span className="absolute top-2.5 end-2.5 w-7 h-7 rounded-full bg-white text-[#0B1220] font-mono text-xs font-bold flex items-center justify-center shadow">
                    {orderNum + 1}
                  </span>
                )}
              </div>
              <div className="p-4 space-y-1">
                <p className="font-display text-sm font-semibold text-[#0B1020] truncate">{c.name}</p>
                <p className="text-[11px] text-slate-500 truncate">{c.sub}</p>
                {locked && (
                  <p className="font-mono text-xs text-amber-700 pt-1 tabular-nums">
                    #{trueRank} · {formatYear(c.year, lang)}
                  </p>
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
// C. ROMAN AQUEDUCT PIPE FLOW PUZZLE (4x4 BFS water connectivity)
// =====================================================================
type PipeKind = 'straight' | 'corner' | 'tee';
interface PipeCell {
  kind: PipeKind;
  rot: number; // 0, 1, 2, 3 (* 90 deg clockwise)
}

function getConnections(kind: PipeKind, rot: number): [boolean, boolean, boolean, boolean] {
  // [Top, Right, Bottom, Left]
  const base: [boolean, boolean, boolean, boolean] =
    kind === 'straight'
      ? [false, true, false, true]
      : kind === 'corner'
        ? [false, true, true, false]
        : [false, true, true, true];
  const r = ((rot % 4) + 4) % 4;
  return [
    base[(4 - r) % 4],
    base[(5 - r) % 4],
    base[(6 - r) % 4],
    base[(7 - r) % 4],
  ];
}

export function RomanAqueductFlowGame({
  runNonce,
  isTr,
  onHudUpdate,
  onFinish,
}: {
  runNonce: number;
  isTr: boolean;
  onHudUpdate: (score: number, streak: number, round: number) => void;
  onFinish: (finalScore: number) => void;
}) {
  const initialBoard = useMemo<PipeCell[]>(() => {
    const presetKinds: PipeKind[] = [
      'straight', 'corner', 'straight', 'corner',
      'corner', 'tee', 'corner', 'straight',
      'straight', 'corner', 'tee', 'corner',
      'corner', 'straight', 'corner', 'straight',
    ];
    return presetKinds.map((kind, i) => ({
      kind,
      rot: (i * 3 + runNonce) % 4,
    }));
  }, [runNonce]);

  const [cells, setCells] = useState<PipeCell[]>(initialBoard);
  const [moves, setMoves] = useState(0);

  const wetCells = useMemo(() => {
    const visited = new Set<number>();
    const startConn = getConnections(cells[0].kind, cells[0].rot);
    if (!startConn[3]) return visited; // Must open to Left Spring intake
    const queue = [0];
    visited.add(0);
    while (queue.length > 0) {
      const idx = queue.shift()!;
      const r = Math.floor(idx / 4);
      const c = idx % 4;
      const [top, right, bottom, left] = getConnections(cells[idx].kind, cells[idx].rot);
      const neighbors: { dr: number; dc: number; myOpen: boolean; oppSide: number }[] = [
        { dr: -1, dc: 0, myOpen: top, oppSide: 2 },
        { dr: 0, dc: 1, myOpen: right, oppSide: 3 },
        { dr: 1, dc: 0, myOpen: bottom, oppSide: 0 },
        { dr: 0, dc: -1, myOpen: left, oppSide: 1 },
      ];
      for (const n of neighbors) {
        if (!n.myOpen) continue;
        const nr = r + n.dr;
        const nc = c + n.dc;
        if (nr < 0 || nr >= 4 || nc < 0 || nc >= 4) continue;
        const nIdx = nr * 4 + nc;
        if (visited.has(nIdx)) continue;
        const oppConns = getConnections(cells[nIdx].kind, cells[nIdx].rot);
        if (oppConns[n.oppSide]) {
          visited.add(nIdx);
          queue.push(nIdx);
        }
      }
    }
    return visited;
  }, [cells]);

  const reachedGoal = useMemo(() => {
    if (!wetCells.has(15)) return false;
    return getConnections(cells[15].kind, cells[15].rot)[1]; // Right outlet
  }, [wetCells, cells]);

  const liveScore = Math.max(200, 950 - moves * 18);

  useEffect(() => {
    onHudUpdate(reachedGoal ? liveScore : wetCells.size * 30, wetCells.size, moves);
  }, [reachedGoal, liveScore, wetCells.size, moves, onHudUpdate]);

  const rotateCell = (idx: number) => {
    if (reachedGoal) return;
    soundFx.click();
    setMoves((m) => m + 1);
    setCells((prev) => prev.map((cell, ci) => (ci === idx ? { ...cell, rot: (cell.rot + 1) % 4 } : cell)));
  };

  return (
    <div className="glass-panel rounded-[2.25rem] p-6 sm:p-8 space-y-6 max-w-2xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-mono text-[#1D4ED8]">
          {isTr ? 'Kaynak (Sol Üst) → Havuz (Sağ Alt)' : 'Spring (Top-Left) → Cistern Basin (Bottom-Right)'}
        </span>
        <span className="font-mono text-slate-600 tabular-nums">
          {wetCells.size}/16 Filled · {moves} Moves
        </span>
      </div>

      <div className="grid grid-cols-4 gap-2.5 max-w-md mx-auto">
        {cells.map((cell, idx) => {
          const [top, right, bottom, left] = getConnections(cell.kind, cell.rot);
          const wet = wetCells.has(idx);
          const stroke = wet ? '#38BDF8' : '#94A3B8';
          return (
            <button
              key={idx}
              type="button"
              onClick={() => rotateCell(idx)}
              className={`aspect-square rounded-2xl border p-2 cursor-pointer transition-all ${
                wet ? 'bg-sky-500/18 border-sky-300/60' : 'bg-slate-900/[0.05] hover:bg-slate-900/[0.05] border-slate-200/85'
              }`}
            >
              <svg viewBox="0 0 100 100" className="w-full h-full">
                <circle cx="50" cy="50" r="11" fill={stroke} />
                {top && <line x1="50" y1="50" x2="50" y2="0" stroke={stroke} strokeWidth="18" strokeLinecap="round" />}
                {right && <line x1="50" y1="50" x2="100" y2="50" stroke={stroke} strokeWidth="18" strokeLinecap="round" />}
                {bottom && <line x1="50" y1="50" x2="50" y2="100" stroke={stroke} strokeWidth="18" strokeLinecap="round" />}
                {left && <line x1="50" y1="50" x2="0" y2="50" stroke={stroke} strokeWidth="18" strokeLinecap="round" />}
              </svg>
            </button>
          );
        })}
      </div>

      {reachedGoal && (
        <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-between gap-3">
          <span className="text-xs font-semibold text-emerald-800 inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            {isTr ? 'Su şehre ulaştı!' : 'Aqueduct Channel Complete!'}
          </span>
          <button
            type="button"
            onClick={() => {
              soundFx.stamp();
              onFinish(liveScore);
            }}
            className="glass-button-primary px-5 py-2 text-xs font-semibold cursor-pointer"
          >
            Claim {liveScore} pts
          </button>
        </div>
      )}
    </div>
  );
}

// =====================================================================
// D. BYZANTINE 3x3 SLIDING MOSAIC PUZZLE
// =====================================================================
export function MosaicSlidingPuzzleGame({
  isTr,
  onHudUpdate,
  onFinish,
}: {
  isTr: boolean;
  onHudUpdate: (score: number, streak: number, round: number) => void;
  onFinish: (finalScore: number) => void;
}) {
  // Start from solved state and execute valid legal blank-moves so board is 100% mathematically solvable
  const [tiles, setTiles] = useState<number[]>(() => {
    const arr = [1, 2, 3, 4, 5, 6, 7, 8, 0];
    let empty = 8;
    for (let step = 0; step < 36; step += 1) {
      const r = Math.floor(empty / 3);
      const c = empty % 3;
      const adj: number[] = [];
      if (r > 0) adj.push((r - 1) * 3 + c);
      if (r < 2) adj.push((r + 1) * 3 + c);
      if (c > 0) adj.push(r * 3 + (c - 1));
      if (c < 2) adj.push(r * 3 + (c + 1));
      const pick = adj[(step * 5 + 3) % adj.length];
      [arr[empty], arr[pick]] = [arr[pick], arr[empty]];
      empty = pick;
    }
    return arr;
  });
  const [moves, setMoves] = useState(0);

  const solved = tiles.slice(0, 8).every((v, i) => v === i + 1);
  const finalScore = Math.max(250, 960 - moves * 12);

  useEffect(() => {
    onHudUpdate(solved ? finalScore : Math.max(50, moves * 10), 0, moves);
  }, [solved, finalScore, moves, onHudUpdate]);

  const tapTile = (idx: number) => {
    if (solved) return;
    const emptyIdx = tiles.indexOf(0);
    const r1 = Math.floor(idx / 3);
    const c1 = idx % 3;
    const r2 = Math.floor(emptyIdx / 3);
    const c2 = emptyIdx % 3;
    if (Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) return;
    soundFx.flip();
    const copy = [...tiles];
    [copy[idx], copy[emptyIdx]] = [copy[emptyIdx], copy[idx]];
    setTiles(copy);
    setMoves((m) => m + 1);
  };

  return (
    <div className="glass-panel rounded-[2.25rem] p-6 sm:p-8 space-y-6 max-w-lg mx-auto">
      <div className="flex items-center justify-between text-xs font-mono">
        <span className="text-amber-700 inline-flex items-center gap-1.5">
          <Grid className="w-4 h-4" />
          1 → 8 Rosette Order
        </span>
        <span className="text-slate-600 tabular-nums">{moves} Moves</span>
      </div>

      <div className="grid grid-cols-3 gap-2.5 max-w-[300px] mx-auto">
        {tiles.map((val, idx) =>
          val === 0 ? (
            <div key={idx} className="aspect-square rounded-2xl border border-dashed border-slate-200/85 bg-black/25" />
          ) : (
            <button
              key={val}
              type="button"
              onClick={() => tapTile(idx)}
              className={`aspect-square rounded-2xl border font-display text-2xl font-bold cursor-pointer transition-all ${
                val === idx + 1
                  ? 'bg-amber-500/22 border-amber-300/60 text-amber-800'
                  : 'bg-slate-900/[0.05] hover:bg-slate-900/[0.08] border-slate-200/85 text-[#0B1020]'
              }`}
            >
              {val}
            </button>
          ),
        )}
      </div>

      {solved && (
        <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-between gap-3">
          <span className="text-xs font-semibold text-emerald-800">
            {isTr ? 'Mozaik Tamamlandı!' : 'Imperial Rosette Restored!'}
          </span>
          <button
            type="button"
            onClick={() => {
              soundFx.stamp();
              onFinish(finalScore);
            }}
            className="glass-button-primary px-5 py-2 text-xs font-semibold cursor-pointer"
          >
            Claim {finalScore} pts
          </button>
        </div>
      )}
    </div>
  );
}

// =====================================================================
// E. ANATOLIAN SIGNAL TOWERS (4x4 LIGHTS-ON PUZZLE)
// =====================================================================
export function SignalBeaconGridGame({
  isTr,
  onHudUpdate,
  onFinish,
}: {
  isTr: boolean;
  onHudUpdate: (score: number, streak: number, round: number) => void;
  onFinish: (finalScore: number) => void;
}) {
  // Construct puzzle by clicking 5 inverse cells from all-lit true state -> guaranteed 100% solvable
  const [lit, setLit] = useState<boolean[]>(() => {
    const arr = Array(16).fill(true) as boolean[];
    const toggles = [0, 5, 10, 12, 7];
    const flip = (i: number) => {
      const r = Math.floor(i / 4);
      const c = i % 4;
      for (const [dr, dc] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < 4 && nc >= 0 && nc < 4) arr[nr * 4 + nc] = !arr[nr * 4 + nc];
      }
    };
    toggles.forEach(flip);
    return arr;
  });
  const [moves, setMoves] = useState(0);

  const litCount = lit.filter(Boolean).length;
  const allLit = litCount === 16;
  const score = Math.max(250, 920 - moves * 16);

  useEffect(() => {
    onHudUpdate(allLit ? score : litCount * 35, litCount, moves);
  }, [allLit, score, litCount, moves, onHudUpdate]);

  const toggle = (idx: number) => {
    if (allLit) return;
    soundFx.click();
    setMoves((m) => m + 1);
    setLit((prev) => {
      const copy = [...prev];
      const r = Math.floor(idx / 4);
      const c = idx % 4;
      for (const [dr, dc] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < 4 && nc >= 0 && nc < 4) copy[nr * 4 + nc] = !copy[nr * 4 + nc];
      }
      return copy;
    });
  };

  return (
    <div className="glass-panel rounded-[2.25rem] p-6 sm:p-8 space-y-6 max-w-lg mx-auto">
      <div className="flex items-center justify-between text-xs font-mono">
        <span className="text-amber-700 inline-flex items-center gap-1.5">
          <Flame className="w-4 h-4" />
          Beacons Lit: {litCount}/16
        </span>
        <span className="text-slate-600 tabular-nums">{moves} Signals</span>
      </div>

      <div className="grid grid-cols-4 gap-2.5 max-w-[320px] mx-auto">
        {lit.map((on, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => toggle(idx)}
            className={`aspect-square rounded-2xl border flex items-center justify-center cursor-pointer transition-all ${
              on
                ? 'bg-amber-400/25 border-amber-300 text-amber-800 shadow-inner'
                : 'bg-slate-900/[0.05] hover:bg-slate-900/[0.05] border-slate-200/85 text-slate-500'
            }`}
          >
            <Flame className={`w-6 h-6 ${on ? 'text-amber-700' : 'text-slate-600'}`} />
          </button>
        ))}
      </div>

      {allLit && (
        <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-between gap-3">
          <span className="text-xs font-semibold text-emerald-800">
            {isTr ? 'Tüm işaret kuleleri yakıldı!' : 'All Relay Beacons Illuminated!'}
          </span>
          <button
            type="button"
            onClick={() => {
              soundFx.stamp();
              onFinish(score);
            }}
            className="glass-button-primary px-5 py-2 text-xs font-semibold cursor-pointer"
          >
            Claim {score} pts
          </button>
        </div>
      )}
    </div>
  );
}

// =====================================================================
// F. ARCHIVAL WORD SEARCH MATRIX (Tap letters to spell hidden terms)
// =====================================================================
const WORD_TARGET_BANK = ['DOME', 'ARCH', 'FRESCO', 'OBELISK', 'CISTERN'];

export function WordMatrixSearchGame({
  isTr,
  onHudUpdate,
  onFinish,
}: {
  isTr: boolean;
  onHudUpdate: (score: number, streak: number, round: number) => void;
  onFinish: (finalScore: number) => void;
}) {
  const gridLetters = useMemo(() => [
    'D', 'O', 'M', 'E', 'A', 'X',
    'R', 'F', 'R', 'E', 'S', 'C',
    'C', 'A', 'R', 'C', 'H', 'O',
    'H', 'C', 'I', 'S', 'T', 'E',
    'O', 'B', 'E', 'L', 'I', 'S',
    'K', 'Q', 'V', 'N', 'R', 'N',
  ], []);

  const [selectedCells, setSelectedCells] = useState<number[]>([]);
  const [foundWords, setFoundWords] = useState<string[]>([]);
  const score = foundWords.length * 160;

  useEffect(() => {
    onHudUpdate(score, foundWords.length, foundWords.length);
  }, [score, foundWords.length, onHudUpdate]);

  const currentSpelling = selectedCells.map((i) => gridLetters[i]).join('');

  const tapCell = (idx: number) => {
    if (selectedCells.includes(idx)) {
      setSelectedCells((prev) => prev.filter((x) => x !== idx));
      return;
    }
    soundFx.flip();
    const nextSel = [...selectedCells, idx];
    const word = nextSel.map((i) => gridLetters[i]).join('');
    if (WORD_TARGET_BANK.includes(word) && !foundWords.includes(word)) {
      soundFx.correct();
      const nextFound = [...foundWords, word];
      setFoundWords(nextFound);
      setSelectedCells([]);
      if (nextFound.length >= WORD_TARGET_BANK.length) {
        window.setTimeout(() => {
          soundFx.stamp();
          onFinish(nextFound.length * 160 + 120);
        }, 500);
      }
    } else {
      setSelectedCells(nextSel);
    }
  };

  return (
    <div className="glass-panel rounded-[2.25rem] p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center max-w-4xl mx-auto">
      <div className="lg:col-span-7 space-y-4">
        <div className="grid grid-cols-6 gap-2 max-w-sm mx-auto">
          {gridLetters.map((ch, idx) => {
            const active = selectedCells.includes(idx);
            return (
              <button
                key={idx}
                type="button"
                onClick={() => tapCell(idx)}
                className={`aspect-square rounded-xl border font-mono text-sm font-bold cursor-pointer transition-colors ${
                  active
                    ? 'bg-sky-400 text-[#0B1220] border-white'
                    : 'bg-slate-900/[0.05] hover:bg-slate-900/[0.05] border-slate-200/85 text-[#0B1020]'
                }`}
              >
                {ch}
              </button>
            );
          })}
        </div>
        <div className="flex items-center justify-center gap-3 text-xs">
          <span className="font-mono text-[#1D4ED8]">{currentSpelling || '···'}</span>
          <button
            type="button"
            onClick={() => setSelectedCells([])}
            className="text-slate-500 hover:text-[#0B1020] inline-flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" /> Clear
          </button>
        </div>
      </div>

      <div className="lg:col-span-5 space-y-3">
        <p className="font-mono text-xs uppercase tracking-wider text-amber-700 inline-flex items-center gap-1.5">
          <Layers className="w-3.5 h-3.5" />
          {isTr ? 'Bulunacak Terimler' : 'Target Lexicon'} ({foundWords.length}/{WORD_TARGET_BANK.length})
        </p>
        <div className="flex flex-wrap gap-2">
          {WORD_TARGET_BANK.map((w) => {
            const done = foundWords.includes(w);
            return (
              <span
                key={w}
                className={`px-3 py-1.5 rounded-full font-mono text-xs border ${
                  done
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-800 line-through'
                    : 'bg-slate-900/[0.05] border-slate-200/85 text-slate-800'
                }`}
              >
                {w}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}
