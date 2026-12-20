import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Compass,
  Crosshair,
  Flame,
  Gamepad2,
  Grid,
  History,
  Hourglass,
  KeyRound,
  Landmark,
  LocateFixed,
  Pickaxe,
  RefreshCw,
  Scale,
  Search,
  ShieldAlert,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { LocationSummaryDTO } from '../../shared/contracts.ts';
import { api, type ChronosCivilizationDTO, type ChronosFigureDTO } from '../lib/api.ts';
import { ARCADE_GAMES, type ArcadeCategory, type ArcadeGameDef } from '../data/arcadeCatalog.ts';
import {
  CipherUnscramblerGame,
  ImperialCapitalsGame,
  OlderOrNewerDuelGame,
  StrataExcavationGame,
} from '../components/ExtraMinigames.tsx';
import {
  GlyphHangmanGame,
  MosaicSlidingPuzzleGame,
  RomanAqueductFlowGame,
  SignalBeaconGridGame,
  TimelineChainGame,
  WordMatrixSearchGame,
  type SequenceItem,
} from '../components/ArcadePuzzleGames.tsx';
import {
  ArchiveFactOrMythGame,
  CaravanChimeMemoryGame,
  CardinalCompassGame,
  DomeArchitectSim,
  GeodesicDistanceGame,
  GrandScholarMarathonGame,
  RapidClassifyGame,
  SenateCouncilSim,
  ShadowSilhouetteGame,
  SilkRoadCaravanSim,
} from '../components/ArcadeActionSimGames.tsx';
import { useApp } from '../context/AuthContext.tsx';
import { formatYear } from '../lib/i18n.ts';
import { getProductCopy } from '../lib/productCopy.ts';
import { EntityImage, dedupeMediaUrls } from '../lib/domainArt.ts';
import {
  getTodayIso,
  recordGameResult,
  useExplorerProgress,
  type GameModeId,
} from '../lib/learningProgress.ts';
import { isSoundMuted, setSoundMuted, soundFx } from '../lib/soundFx.ts';

function parseYearFromText(text: string): number | null {
  if (!text) return null;
  const clean = text.trim();
  const isBce = /\b(bce|bc|mö)\b/i.test(clean);
  const centuryMatch = clean.match(/(\d{1,2})(?:st|nd|rd|th|\.)?\s*(?:century|yy|yüzyıl)/i);
  if (centuryMatch) {
    const c = parseInt(centuryMatch[1], 10);
    if (Number.isFinite(c) && c > 0) {
      return isBce ? -(c * 100 - 50) : (c - 1) * 100 + 50;
    }
  }
  const numMatch = clean.match(/\b(\d{3,4})\b/);
  if (numMatch) {
    const yr = parseInt(numMatch[1], 10);
    if (Number.isFinite(yr)) return isBce ? -yr : yr;
  }
  return null;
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
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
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

function getGameIcon(engine: ArcadeGameDef['engine']) {
  switch (engine) {
    case 'chrono':
    case 'sequence':
      return Hourglass;
    case 'pinpoint':
    case 'compass':
    case 'distance':
      return Crosshair;
    case 'match':
    case 'mosaic':
    case 'wordgrid':
      return Grid;
    case 'outlaw':
    case 'truefalse':
      return ShieldAlert;
    case 'scramble':
    case 'hangman':
      return KeyRound;
    case 'capital':
    case 'senate':
    case 'dome':
      return Landmark;
    case 'duel':
      return Scale;
    case 'excavate':
      return Pickaxe;
    case 'beacon':
    case 'simon':
    case 'silhouette':
      return Sparkles;
    case 'caravan':
    case 'classify':
      return Compass;
    default:
      return Gamepad2;
  }
}

interface ChronoItem {
  id: string;
  name: string;
  clue: string;
  year: number;
  thumbnailUrl: string | null;
  kind: 'monument' | 'figure';
  linkTo: string;
}

interface MatchCard {
  uid: string;
  pairId: string;
  side: 'photo' | 'label';
  title: string;
  subtitle: string;
  thumbnailUrl: string | null;
  kind: 'monument' | 'figure';
  matched: boolean;
}

interface OutlawOption {
  id: string;
  name: string;
  subtitle: string;
  year: number;
  thumbnailUrl: string | null;
  kind: 'monument' | 'figure';
  isOutlaw: boolean;
}

const WORLD_LANDMASS_PATHS = [
  'M 52 54 L 118 42 L 198 48 L 222 86 L 194 114 L 166 132 L 182 158 L 156 170 L 130 144 L 106 118 L 78 96 L 44 74 Z',
  'M 218 22 L 266 18 L 280 46 L 244 64 L 220 48 Z',
  'M 186 176 L 226 186 L 252 216 L 234 268 L 204 316 L 190 302 L 184 248 L 176 206 Z',
  'M 332 82 L 368 62 L 424 60 L 442 84 L 418 108 L 382 114 L 348 112 L 330 98 Z',
  'M 332 122 L 386 122 L 434 148 L 448 176 L 426 232 L 398 268 L 372 246 L 354 196 L 326 164 Z',
  'M 424 60 L 548 54 L 642 66 L 656 96 L 614 128 L 584 152 L 558 176 L 534 150 L 508 174 L 486 150 L 452 146 L 424 122 Z',
  'M 632 104 L 646 96 L 652 116 L 636 124 Z',
  'M 564 186 L 604 182 L 612 198 L 570 202 Z',
  'M 582 224 L 642 224 L 658 264 L 626 286 L 580 270 Z',
];

export function MinigamesPage() {
  const { lang } = useApp();
  const isTr = lang === 'tr';
  const pc = getProductCopy(lang);
  const progress = useExplorerProgress();

  const [muted, setMuted] = useState<boolean>(() => isSoundMuted());
  const [locations, setLocations] = useState<LocationSummaryDTO[]>([]);
  const [figures, setFigures] = useState<ChronosFigureDTO[]>([]);
  const [civs, setCivs] = useState<ChronosCivilizationDTO[]>([]);
  const [loading, setLoading] = useState(true);

  const [catFilter, setCatFilter] = useState<'all' | ArcadeCategory>('all');
  const [searchText, setSearchText] = useState('');

  const [activeMode, setActiveMode] = useState<GameModeId | null>(null);
  const [isDailyMode, setIsDailyMode] = useState(false);
  const [phase, setPhase] = useState<'PLAYING' | 'ROUND_REVEAL' | 'SUMMARY'>('PLAYING');

  const [score, setScore] = useState(0);
  const [roundIdx, setRoundIdx] = useState(0);
  const [streak, setStreak] = useState(0);
  const [runNonce, setRunNonce] = useState(1);

  const [chronoDeck, setChronoDeck] = useState<ChronoItem[]>([]);
  const [guessYear, setGuessYear] = useState(500);

  const [pinDeck, setPinDeck] = useState<LocationSummaryDTO[]>([]);
  const [pickedCoords, setPickedCoords] = useState<{ lat: number; lng: number } | null>(null);
  const mapRef = useRef<SVGSVGElement | null>(null);

  const [matchCards, setMatchCards] = useState<MatchCard[]>([]);
  const [flippedIndices, setFlippedIndices] = useState<number[]>([]);
  const [movesCount, setMovesCount] = useState(0);
  const [matchSeconds, setMatchSeconds] = useState(0);

  const [outlawQuestion, setOutlawQuestion] = useState<{ eraLabel: string; options: OutlawOption[] } | null>(null);
  const [outlawTimeLeft, setOutlawTimeLeft] = useState(45);
  const [outlawFeedback, setOutlawFeedback] = useState<'correct' | 'wrong' | null>(null);

  const todayIso = getTodayIso();
  const dailyDone = progress.dailyChallengeDates.includes(todayIso);

  const activeDef = useMemo(
    () => (activeMode ? ARCADE_GAMES.find((g) => g.id === activeMode) ?? null : null),
    [activeMode],
  );

  useEffect(() => {
    let alive = true;
    setLoading(true);
    Promise.all([
      api.listLocations({ lang }).catch(() => ({ items: [] as LocationSummaryDTO[] })),
      api.chronosFigures({ limit: 80 }).catch(() => ({ items: [] as ChronosFigureDTO[] })),
      api.chronosCivilizations({ limit: 80 }).catch(() => ({ items: [] as ChronosCivilizationDTO[] })),
    ])
      .then(([locRes, figRes, civRes]) => {
        if (!alive) return;
        setLocations(dedupeMediaUrls(locRes.items));
        setFigures(dedupeMediaUrls(figRes.items));
        setCivs(dedupeMediaUrls(civRes.items));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [lang]);

  const handleExtraHudUpdate = useCallback((nextScore: number, nextStreak: number, nextRound: number) => {
    setScore(nextScore);
    setStreak(nextStreak);
    setRoundIdx(Math.max(0, nextRound - 1));
  }, []);

  const handleExtraFinish = useCallback(
    (finalScore: number) => {
      if (!activeMode) return;
      setScore(finalScore);
      recordGameResult(activeMode, finalScore, false);
      setPhase('SUMMARY');
    },
    [activeMode],
  );

  useEffect(() => {
    if (activeDef?.engine === 'match' && phase === 'PLAYING') {
      const id = window.setInterval(() => setMatchSeconds((s) => s + 1), 1000);
      return () => window.clearInterval(id);
    }
    if (activeDef?.engine === 'outlaw' && phase === 'PLAYING') {
      const id = window.setInterval(() => {
        setOutlawTimeLeft((prev) => {
          if (prev <= 1) {
            setPhase('SUMMARY');
            recordGameResult('outlaw', score, false);
            soundFx.stamp();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => window.clearInterval(id);
    }
    return undefined;
  }, [activeDef?.engine, phase, score]);

  const chronoPool = useMemo<ChronoItem[]>(() => {
    const out: ChronoItem[] = [];
    for (const loc of locations) {
      const y = parseYearFromText(loc.constructionDateText);
      if (y !== null && y >= -3200 && y <= 2000) {
        out.push({
          id: `loc-${loc.id}`,
          name: loc.localizedName,
          clue: `${loc.city}, ${loc.country} · ${loc.periodLabel}`,
          year: y,
          thumbnailUrl: loc.thumbnailUrl,
          kind: 'monument',
          linkTo: `/locations/${loc.slug}`,
        });
      }
    }
    for (const fig of figures) {
      if (fig.birthYear >= -3000 && fig.birthYear <= 1970) {
        out.push({
          id: `fig-${fig.id}`,
          name: fig.name,
          clue: `${fig.role} · ${fig.civilization}`,
          year: fig.birthYear,
          thumbnailUrl: fig.thumbnailUrl ?? null,
          kind: 'figure',
          linkTo: `/research?q=${encodeURIComponent(fig.name)}`,
        });
      }
    }
    return out;
  }, [locations, figures]);

  const sequencePools = useMemo(() => {
    const monuments: SequenceItem[] = [];
    for (const loc of locations) {
      const y = parseYearFromText(loc.constructionDateText);
      if (y !== null && y >= -3200 && y <= 2000) {
        monuments.push({
          id: `seq-m-${loc.id}`,
          name: loc.localizedName,
          sub: `${loc.city}, ${loc.country}`,
          year: y,
          thumb: loc.thumbnailUrl,
          kind: 'monument',
        });
      }
    }
    const figs: SequenceItem[] = figures
      .filter((f) => f.birthYear >= -3000 && f.birthYear <= 1970)
      .map((f) => ({
        id: `seq-f-${f.id}`,
        name: f.name,
        sub: `${f.role} · ${f.civilization}`,
        year: f.birthYear,
        thumb: f.thumbnailUrl ?? null,
        kind: 'figure',
      }));
    const civItems: SequenceItem[] = civs
      .filter((c) => c.startYear >= -3500 && c.startYear <= 1900)
      .map((c) => ({
        id: `seq-c-${c.id}`,
        name: c.name,
        sub: `${c.capital} · ${c.region}`,
        year: c.startYear,
        thumb: c.thumbnailUrl ?? null,
        kind: 'civilization',
      }));
    return { monuments, figures: figs, civs: civItems };
  }, [locations, figures, civs]);

  const buildOutlawRound = (nonce: number, idx: number) => {
    const epochs = [
      { id: 'ancient', label: isTr ? 'Antik Çağ (MÖ)' : 'Ancient Era (BCE)', min: -3000, max: -1 },
      { id: 'classical', label: isTr ? 'Klasik & Erken MS (1–600)' : 'Classical & Late Antiquity (1–600 CE)', min: 1, max: 600 },
      { id: 'medieval', label: isTr ? 'Orta Çağ (601–1450)' : 'Medieval Era (601–1450 CE)', min: 601, max: 1450 },
      { id: 'modern', label: isTr ? 'Erken Modern (1451–1950)' : 'Early Modern (1451–1950 CE)', min: 1451, max: 1950 },
    ];
    const seedKey = `outlaw-${nonce}-${idx}`;
    const orderedEpochs = seededShuffle(epochs, seedKey);
    const targetEpoch =
      orderedEpochs.find((ep) => chronoPool.filter((i) => i.year >= ep.min && i.year <= ep.max).length >= 3) ??
      orderedEpochs[0];

    const insiders = seededShuffle(
      chronoPool.filter((i) => i.year >= targetEpoch.min && i.year <= targetEpoch.max),
      `${seedKey}-in`,
    ).slice(0, 3);
    const outsiders = seededShuffle(
      chronoPool.filter((i) => i.year < targetEpoch.min - 250 || i.year > targetEpoch.max + 250),
      `${seedKey}-out`,
    ).slice(0, 1);

    if (insiders.length < 3 || outsiders.length < 1) return;
    const options: OutlawOption[] = seededShuffle(
      [
        ...insiders.map((x) => ({
          id: x.id,
          name: x.name,
          subtitle: x.clue,
          year: x.year,
          thumbnailUrl: x.thumbnailUrl,
          kind: x.kind,
          isOutlaw: false,
        })),
        {
          id: outsiders[0].id,
          name: outsiders[0].name,
          subtitle: outsiders[0].clue,
          year: outsiders[0].year,
          thumbnailUrl: outsiders[0].thumbnailUrl,
          kind: outsiders[0].kind,
          isOutlaw: true,
        },
      ],
      `${seedKey}-mix`,
    );
    setOutlawQuestion({ eraLabel: targetEpoch.label, options });
    setOutlawFeedback(null);
  };

  const startGame = (mode: GameModeId, daily = false) => {
    soundFx.click();
    const def = ARCADE_GAMES.find((g) => g.id === mode);
    const nextNonce = daily ? 777 : runNonce + 1;
    setRunNonce(nextNonce);
    setActiveMode(mode);
    setIsDailyMode(daily);
    setScore(0);
    setRoundIdx(0);
    setStreak(0);
    setPhase('PLAYING');

    const seedBase = daily ? `daily-${todayIso}-${mode}` : `play-${Date.now()}-${nextNonce}-${mode}`;

    if (def?.engine === 'chrono') {
      const picked = seededShuffle(chronoPool, seedBase).slice(0, 5);
      setChronoDeck(picked);
      setGuessYear(400);
    } else if (def?.engine === 'pinpoint') {
      const validLocs = locations.filter((l) => Number.isFinite(l.latitude) && Number.isFinite(l.longitude));
      setPinDeck(seededShuffle(validLocs, seedBase).slice(0, 5));
      setPickedCoords(null);
    } else if (def?.engine === 'match') {
      const rawCards: MatchCard[] = [];
      if (def.variant === 'figures') {
        const chosen = seededShuffle(figures, seedBase).slice(0, 6);
        chosen.forEach((fig) => {
          rawCards.push({
            uid: `photo-${fig.id}`,
            pairId: fig.id,
            side: 'photo',
            title: fig.name,
            subtitle: fig.role,
            thumbnailUrl: fig.thumbnailUrl ?? null,
            kind: 'figure',
            matched: false,
          });
          rawCards.push({
            uid: `label-${fig.id}`,
            pairId: fig.id,
            side: 'label',
            title: `${fig.civilization}`,
            subtitle: `${fig.role} · ${formatYear(fig.birthYear, lang)}`,
            thumbnailUrl: null,
            kind: 'figure',
            matched: false,
          });
        });
      } else {
        const chosen = seededShuffle(locations, seedBase).slice(0, 6);
        chosen.forEach((loc) => {
          rawCards.push({
            uid: `photo-${loc.id}`,
            pairId: loc.id,
            side: 'photo',
            title: loc.localizedName,
            subtitle: loc.category,
            thumbnailUrl: loc.thumbnailUrl,
            kind: 'monument',
            matched: false,
          });
          rawCards.push({
            uid: `label-${loc.id}`,
            pairId: loc.id,
            side: 'label',
            title: `${loc.city}, ${loc.country}`,
            subtitle: loc.constructionDateText,
            thumbnailUrl: null,
            kind: 'monument',
            matched: false,
          });
        });
      }
      setMatchCards(seededShuffle(rawCards, `${seedBase}-cards`));
      setFlippedIndices([]);
      setMovesCount(0);
      setMatchSeconds(0);
    } else if (def?.engine === 'outlaw') {
      setOutlawTimeLeft(45);
      buildOutlawRound(nextNonce, 0);
    }
  };

  const toggleSound = () => {
    const next = !muted;
    setMuted(next);
    setSoundMuted(next);
    if (!next) soundFx.click();
  };

  const activeChrono = chronoDeck[roundIdx] ?? null;
  const chronoDelta = activeChrono ? Math.abs(activeChrono.year - guessYear) : 0;
  const lockChronoGuess = () => {
    if (!activeChrono) return;
    const roundPts = Math.max(50, Math.round(1000 * Math.exp(-chronoDelta / 420)));
    setScore((s) => s + roundPts);
    if (chronoDelta <= 120) {
      soundFx.correct();
      setStreak((st) => st + 1);
    } else {
      soundFx.click();
      setStreak(0);
    }
    setPhase('ROUND_REVEAL');
  };

  const nextChronoRound = () => {
    if (roundIdx + 1 >= chronoDeck.length) {
      recordGameResult('chrono', score, isDailyMode);
      soundFx.stamp();
      setPhase('SUMMARY');
    } else {
      setRoundIdx((r) => r + 1);
      setGuessYear(400);
      setPhase('PLAYING');
    }
  };

  const activePinTarget = pinDeck[roundIdx] ?? null;
  const pinErrorKm =
    activePinTarget && pickedCoords
      ? Math.round(haversineKm(pickedCoords.lat, pickedCoords.lng, activePinTarget.latitude, activePinTarget.longitude))
      : 0;

  const handleMapClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (phase !== 'PLAYING' || !mapRef.current) return;
    const rect = mapRef.current.getBoundingClientRect();
    const rx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const ry = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    const lng = rx * 360 - 180;
    const lat = 90 - ry * 180;
    soundFx.click();
    setPickedCoords({ lat: Number(lat.toFixed(2)), lng: Number(lng.toFixed(2)) });
  };

  const lockPinGuess = () => {
    if (!activePinTarget || !pickedCoords) return;
    const pts = Math.max(50, Math.round(1000 * Math.exp(-pinErrorKm / 2100)));
    setScore((s) => s + pts);
    if (pinErrorKm <= 800) {
      soundFx.correct();
      setStreak((st) => st + 1);
    } else {
      soundFx.click();
      setStreak(0);
    }
    setPhase('ROUND_REVEAL');
  };

  const nextPinRound = () => {
    if (roundIdx + 1 >= pinDeck.length) {
      recordGameResult('pinpoint', score, false);
      soundFx.stamp();
      setPhase('SUMMARY');
    } else {
      setRoundIdx((r) => r + 1);
      setPickedCoords(null);
      setPhase('PLAYING');
    }
  };

  const handleMatchFlip = (idx: number) => {
    if (phase !== 'PLAYING') return;
    if (flippedIndices.length >= 2) return;
    const card = matchCards[idx];
    if (!card || card.matched || flippedIndices.includes(idx)) return;

    soundFx.flip();
    const nextFlipped = [...flippedIndices, idx];
    setFlippedIndices(nextFlipped);

    if (nextFlipped.length === 2) {
      setMovesCount((m) => m + 1);
      const [aIdx, bIdx] = nextFlipped;
      const a = matchCards[aIdx];
      const b = matchCards[bIdx];
      if (a.pairId === b.pairId) {
        soundFx.correct();
        const nextStreak = streak + 1;
        setStreak(nextStreak);
        const ptsGain = 150 + nextStreak * 30;
        const updatedScore = score + ptsGain;
        setScore(updatedScore);

        const nextCards = matchCards.map((c, ci) =>
          ci === aIdx || ci === bIdx ? { ...c, matched: true } : c,
        );
        setMatchCards(nextCards);
        setFlippedIndices([]);

        if (nextCards.every((c) => c.matched)) {
          const speedBonus = Math.max(0, 300 - matchSeconds * 4);
          const finalScore = updatedScore + speedBonus;
          setScore(finalScore);
          if (activeMode) recordGameResult(activeMode, finalScore, false);
          soundFx.stamp();
          setPhase('SUMMARY');
        }
      } else {
        setStreak(0);
        window.setTimeout(() => {
          setFlippedIndices([]);
        }, 700);
      }
    }
  };

  const handlePickOutlaw = (opt: OutlawOption) => {
    if (!outlawQuestion || outlawFeedback !== null || phase !== 'PLAYING') return;
    if (opt.isOutlaw) {
      soundFx.correct();
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setScore((s) => s + 120 + nextStreak * 25);
      setOutlawFeedback('correct');
    } else {
      soundFx.wrong();
      setStreak(0);
      setOutlawFeedback('wrong');
    }
    window.setTimeout(() => {
      const nextR = roundIdx + 1;
      setRoundIdx(nextR);
      buildOutlawRound(runNonce, nextR);
    }, 650);
  };

  const visibleGames = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return ARCADE_GAMES.filter((g) => {
      if (catFilter !== 'all' && g.category !== catFilter) return false;
      if (q) {
        const hay = `${g.titleEn} ${g.titleTr} ${g.descEn} ${g.descTr}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [catFilter, searchText]);

  const categoryTabs: { id: 'all' | ArcadeCategory; label: string }[] = [
    { id: 'all', label: isTr ? 'Tümü' : 'All' },
    { id: 'puzzle', label: isTr ? 'Bulmaca' : 'Puzzle & Cipher' },
    { id: 'timeline', label: isTr ? 'Zaman' : 'Timeline' },
    { id: 'geo', label: isTr ? 'Coğrafya' : 'Geo & Atlas' },
    { id: 'action', label: isTr ? 'Hız & Ses' : 'Action & Audio' },
    { id: 'strategy', label: isTr ? 'Strateji' : 'Strategy & Sim' },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 space-y-8">
      <header className="glass-panel rounded-[2.25rem] p-6 sm:p-9 space-y-5">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-amber-700 inline-flex items-center gap-2">
              <Gamepad2 className="w-4 h-4" />
              {pc.gamesKicker}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#0B1020] tracking-tight">
              {pc.gamesTitle}
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">{pc.gamesDeck}</p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={toggleSound}
              aria-label="Toggle Arcade Sound"
              className="glass-button inline-flex items-center gap-2 px-4 py-2 text-xs font-medium cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4 text-slate-500" /> : <Volume2 className="w-4 h-4 text-[#1D4ED8]" />}
              {muted ? 'Muted' : 'FX On'}
            </button>
            <Link
              to="/passport"
              className="glass-button inline-flex items-center gap-2 px-4 py-2 text-xs font-medium"
            >
              <Trophy className="w-4 h-4 text-amber-700" />
              <span className="tabular-nums">{progress.xp} {pc.xpLabel}</span>
            </Link>
          </div>
        </div>
      </header>

      {/* TITLE_MENU View (30 Games Catalog) */}
      {!activeMode && (
        <div className="space-y-6 pb-8">
          <section className="glass-panel rounded-[2rem] p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 border border-amber-300/25">
            <div className="space-y-1.5">
              <p className="font-mono text-xs uppercase tracking-wider text-amber-700 inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                {todayIso}
              </p>
              <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#0B1020]">
                {pc.dailyChallengeTitle}
              </h2>
              <p className="text-xs text-slate-600">{pc.dailyChallengeDesc}</p>
            </div>
            <button
              type="button"
              disabled={loading || chronoPool.length < 5}
              onClick={() => startGame('chrono', true)}
              className="glass-button-primary px-6 py-3 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer shrink-0 whitespace-nowrap disabled:opacity-45"
            >
              {dailyDone ? <CheckCircle2 className="w-4 h-4 text-emerald-700" /> : <Sparkles className="w-4 h-4" />}
              {dailyDone ? pc.dailyCompleted : pc.playDaily}
            </button>
          </section>

          {/* Filter & Search Bar */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {categoryTabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCatFilter(tab.id)}
                  className={`px-4 py-2 rounded-full text-xs font-medium whitespace-nowrap cursor-pointer border transition-colors ${
                    catFilter === tab.id
                      ? 'bg-white text-[#0B1220] border-white'
                      : 'bg-slate-900/[0.05] text-slate-600 border-slate-200/85 hover:bg-slate-900/[0.05]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <div className="relative w-full lg:w-72 shrink-0">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
              <input
                type="search"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder={isTr ? 'Oyun ara...' : 'Search minigames...'}
                className="w-full h-10 ps-9 pe-3.5 glass-input rounded-full text-xs text-[#0B1020] placeholder:text-slate-500"
              />
            </div>
          </div>

          {/* Minigame Cards */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {visibleGames.map((g) => {
              const Icon = getGameIcon(g.engine);
              const best = progress.gameBestScores[g.id] ?? 0;
              return (
                <div key={g.id} className="glass-card rounded-[2rem] p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-slate-500">
                        <Icon className={`w-4 h-4 ${g.tone}`} />
                        {g.badgeEn}
                      </span>
                      <span className="font-mono text-[11px] text-slate-600 tabular-nums">
                        {pc.bestScore}: {best}
                      </span>
                    </div>
                    <h3 className="font-display text-lg font-semibold text-[#0B1020]">
                      {isTr ? g.titleTr : g.titleEn}
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                      {isTr ? g.descTr : g.descEn}
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-200/85">
                    <span className="font-mono text-[11px] text-slate-500 capitalize">
                      {g.category}
                    </span>
                    <button
                      type="button"
                      disabled={loading || locations.length < 6}
                      onClick={() => startGame(g.id, false)}
                      className="glass-button-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-45 whitespace-nowrap"
                    >
                      {pc.playNow} <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </section>
        </div>
      )}

      {/* ACTIVE GAME HUD & CANVAS */}
      {activeMode && activeDef && (
        <div className="space-y-6 pb-8">
          <div className="glass-panel rounded-full px-5 py-3 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setActiveMode(null)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#0B1020] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              {pc.backToArcade}
            </button>

            <span className="font-display text-xs sm:text-sm font-semibold text-[#0B1020] hidden sm:inline">
              {isTr ? activeDef.titleTr : activeDef.titleEn}
            </span>

            <div className="flex items-center gap-5 font-mono text-xs tabular-nums">
              <span className="text-[#1D4ED8]">
                {pc.scoreLabel}: <strong className="text-[#0B1020]">{score}</strong>
              </span>
              {(activeDef.engine === 'chrono' || activeDef.engine === 'pinpoint') && (
                <span className="text-slate-600">
                  {pc.roundLabel}: {Math.min(roundIdx + 1, 5)}/5
                </span>
              )}
              {activeDef.engine === 'match' && (
                <>
                  <span className="text-slate-600">{pc.matchMoves}: {movesCount}</span>
                  <span className="text-amber-700">{pc.timerLabel}: {matchSeconds}s</span>
                </>
              )}
              {activeDef.engine === 'outlaw' && (
                <span className={outlawTimeLeft <= 10 ? 'text-rose-400 font-semibold' : 'text-amber-700'}>
                  {pc.timerLabel}: {outlawTimeLeft}s
                </span>
              )}
              <span className="text-emerald-700 inline-flex items-center gap-1">
                <Flame className="w-3.5 h-3.5" />
                {streak}
              </span>
            </div>
          </div>

          {/* ENGINE: CHRONO GUESSER */}
          {activeDef.engine === 'chrono' && phase !== 'SUMMARY' && activeChrono && (
            <div className="glass-panel rounded-[2.25rem] p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-5 aspect-[16/10] w-full overflow-hidden rounded-3xl border border-slate-200/85 bg-white/75">
                <EntityImage
                  src={activeChrono.thumbnailUrl}
                  kind={activeChrono.kind}
                  alt={activeChrono.name}
                  seed={`chrono-${runNonce}-${roundIdx}-${activeChrono.id}`}
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="lg:col-span-7 space-y-5">
                <div className="space-y-1.5">
                  <p className="font-mono text-xs text-[#1D4ED8] uppercase tracking-wider">{activeChrono.clue}</p>
                  <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0B1020]">{activeChrono.name}</h2>
                </div>

                {phase === 'PLAYING' ? (
                  <div className="space-y-4">
                    <p className="text-xs text-slate-600">{pc.chronoPrompt}</p>
                    <div className="p-4 rounded-3xl bg-slate-900/[0.05] border border-slate-200/85 space-y-3">
                      <div className="flex items-center justify-between font-mono">
                        <span className="text-xs text-slate-500">3200 BCE</span>
                        <span className="text-xl font-bold text-[#1D4ED8] tabular-nums">{formatYear(guessYear, lang)}</span>
                        <span className="text-xs text-slate-500">2000 CE</span>
                      </div>
                      <input
                        type="range"
                        min={-3200}
                        max={2000}
                        step={10}
                        value={guessYear}
                        onChange={(e) => setGuessYear(Number(e.target.value))}
                        className="w-full accent-sky-400 cursor-pointer"
                      />
                      <div className="flex flex-wrap gap-1.5">
                        {[-2500, -500, 100, 500, 1200, 1550, 1850].map((jumpY) => (
                          <button
                            key={jumpY}
                            type="button"
                            onClick={() => setGuessYear(jumpY)}
                            className="px-2.5 py-1 rounded-full bg-slate-900/[0.05] hover:bg-slate-900/[0.05] text-[11px] font-mono text-slate-600 cursor-pointer"
                          >
                            {formatYear(jumpY, lang)}
                          </button>
                        ))}
                      </div>
                    </div>
                    <button type="button" onClick={lockChronoGuess} className="glass-button-primary px-6 py-3 text-xs font-semibold cursor-pointer">
                      {pc.lockYear}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4 p-5 rounded-3xl bg-slate-900/[0.05] border border-slate-200/85">
                    <div className="grid grid-cols-3 gap-3 font-mono text-center">
                      <div>
                        <p className="text-[11px] text-slate-500">{pc.lockYear}</p>
                        <p className="text-sm font-semibold text-[#1D4ED8] tabular-nums">{formatYear(guessYear, lang)}</p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500">{pc.actualYear}</p>
                        <p className="text-sm font-semibold text-emerald-700 tabular-nums">{formatYear(activeChrono.year, lang)}</p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-500">{pc.yearError}</p>
                        <p className="text-sm font-semibold text-amber-700 tabular-nums">{chronoDelta} yrs</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200/85">
                      <Link to={activeChrono.linkTo} className="text-xs text-[#1D4ED8] hover:text-[#0B1020] inline-flex items-center gap-1">
                        <History className="w-3.5 h-3.5" />
                        {isTr ? 'Kaynağı İncele' : 'Study Dossier'}
                      </Link>
                      <button
                        type="button"
                        onClick={nextChronoRound}
                        className="glass-button-primary px-5 py-2.5 text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
                      >
                        {roundIdx + 1 >= chronoDeck.length ? pc.finishGame : pc.nextRound}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ENGINE: ATLAS PINPOINT */}
          {activeDef.engine === 'pinpoint' && phase !== 'SUMMARY' && activePinTarget && (
            <div className="glass-panel rounded-[2.25rem] p-6 space-y-5">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
                <div className="lg:col-span-4 space-y-3">
                  <div className="aspect-[16/10] w-full overflow-hidden rounded-3xl border border-slate-200/85 bg-white/75">
                    <EntityImage
                      src={activePinTarget.thumbnailUrl}
                      kind="monument"
                      alt={activePinTarget.localizedName}
                      seed={`pin-${runNonce}-${roundIdx}-${activePinTarget.id}`}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div>
                    <p className="font-mono text-xs text-[#1D4ED8] uppercase">
                      {activePinTarget.periodLabel} · {activePinTarget.constructionDateText}
                    </p>
                    <h2 className="font-display text-2xl font-semibold text-[#0B1020] mt-0.5">{activePinTarget.localizedName}</h2>
                    <p className="text-xs text-slate-600 mt-2 line-clamp-3 leading-relaxed">{activePinTarget.excerpt}</p>
                  </div>

                  {phase === 'PLAYING' ? (
                    <div className="space-y-3 pt-2">
                      <p className="text-xs text-slate-500">{pc.pinpointPrompt}</p>
                      <button
                        type="button"
                        disabled={!pickedCoords}
                        onClick={lockPinGuess}
                        className="glass-button-primary w-full py-3 text-xs font-semibold cursor-pointer disabled:opacity-40 inline-flex items-center justify-center gap-2"
                      >
                        <LocateFixed className="w-4 h-4" />
                        {pc.lockPin}
                      </button>
                    </div>
                  ) : (
                    <div className="p-4 rounded-2xl bg-slate-900/[0.05] border border-slate-200/85 space-y-3">
                      <p className="font-mono text-xs text-emerald-700">
                        {activePinTarget.city}, {activePinTarget.country}
                      </p>
                      <p className="font-mono text-sm font-semibold text-amber-700 tabular-nums">
                        {pc.distanceError}: {pinErrorKm.toLocaleString()} km
                      </p>
                      <button
                        type="button"
                        onClick={nextPinRound}
                        className="glass-button-primary w-full py-2.5 text-xs font-semibold cursor-pointer inline-flex items-center justify-center gap-1.5"
                      >
                        {roundIdx + 1 >= pinDeck.length ? pc.finishGame : pc.nextRound}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                <div className="lg:col-span-8 rounded-3xl bg-white/85 border border-slate-200/85 p-3 overflow-hidden">
                  <svg
                    ref={mapRef}
                    viewBox="0 0 720 360"
                    onClick={handleMapClick}
                    className="w-full h-auto cursor-crosshair select-none"
                    role="img"
                    aria-label="Interactive world coordinate grid"
                  >
                    {[-60, -30, 0, 30, 60].map((lat) => {
                      const y = ((90 - lat) / 180) * 360;
                      return (
                        <line
                          key={`lat-${lat}`}
                          x1="0"
                          y1={y}
                          x2="720"
                          y2={y}
                          stroke={lat === 0 ? 'rgba(56,189,248,0.28)' : 'rgba(148,163,184,0.12)'}
                          strokeDasharray={lat === 0 ? '5 4' : undefined}
                        />
                      );
                    })}
                    {[-120, -60, 0, 60, 120].map((lng) => {
                      const x = ((lng + 180) / 360) * 720;
                      return (
                        <line
                          key={`lng-${lng}`}
                          x1={x}
                          y1="0"
                          x2={x}
                          y2="360"
                          stroke={lng === 0 ? 'rgba(56,189,248,0.28)' : 'rgba(148,163,184,0.12)'}
                          strokeDasharray={lng === 0 ? '5 4' : undefined}
                        />
                      );
                    })}
                    {WORLD_LANDMASS_PATHS.map((d, idx) => (
                      <path key={idx} d={d} fill="rgba(30, 41, 59, 0.85)" stroke="rgba(148, 163, 184, 0.35)" strokeWidth="1.2" />
                    ))}
                    {phase === 'ROUND_REVEAL' && pickedCoords && (
                      <line
                        x1={((pickedCoords.lng + 180) / 360) * 720}
                        y1={((90 - pickedCoords.lat) / 180) * 360}
                        x2={((activePinTarget.longitude + 180) / 360) * 720}
                        y2={((90 - activePinTarget.latitude) / 180) * 360}
                        stroke="#FBBF24"
                        strokeWidth="2"
                        strokeDasharray="5 4"
                      />
                    )}
                    {pickedCoords && (
                      <g transform={`translate(${((pickedCoords.lng + 180) / 360) * 720}, ${((90 - pickedCoords.lat) / 180) * 360})`}>
                        <circle r="7" fill="#F59E0B" stroke="#FFFFFF" strokeWidth="2" />
                      </g>
                    )}
                    {phase === 'ROUND_REVEAL' && (
                      <g transform={`translate(${((activePinTarget.longitude + 180) / 360) * 720}, ${((90 - activePinTarget.latitude) / 180) * 360})`}>
                        <circle r="11" fill="rgba(16,185,129,0.28)" />
                        <circle r="6" fill="#10B981" stroke="#FFFFFF" strokeWidth="2" />
                      </g>
                    )}
                  </svg>
                </div>
              </div>
            </div>
          )}

          {/* ENGINE: MEMORY MATCH (Monuments or Figures) */}
          {activeDef.engine === 'match' && phase === 'PLAYING' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {matchCards.map((card, idx) => {
                const isUp = card.matched || flippedIndices.includes(idx);
                return (
                  <button
                    key={card.uid}
                    type="button"
                    onClick={() => handleMatchFlip(idx)}
                    className={`aspect-[4/3] rounded-3xl border overflow-hidden transition-all cursor-pointer relative ${
                      card.matched
                        ? 'border-emerald-400/50 bg-emerald-950/30 opacity-80'
                        : isUp
                          ? 'border-sky-300/60 bg-white/75'
                          : 'border-slate-200/85 bg-slate-900/[0.05] hover:bg-slate-900/[0.05]'
                    }`}
                  >
                    {!isUp ? (
                      <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-slate-500">
                        <Compass className="w-7 h-7 text-[#1D4ED8]/60" />
                        <span translate="no" data-no-translate="true" className="font-mono text-[10px] tracking-widest uppercase">HeritageAR</span>
                      </div>
                    ) : card.side === 'photo' ? (
                      <div className="w-full h-full relative">
                        <EntityImage
                          src={card.thumbnailUrl}
                          kind={card.kind}
                          alt={card.title}
                          seed={`match-${activeMode}-${card.uid}`}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#0B1220]/90 via-transparent to-transparent" />
                        <p className="absolute bottom-2.5 inset-x-3 text-xs font-display font-semibold text-[#0B1020] truncate text-start">
                          {card.title}
                        </p>
                      </div>
                    ) : (
                      <div className="w-full h-full p-4 flex flex-col items-center justify-center text-center gap-1.5">
                        <span className="font-mono text-[11px] text-amber-700 tabular-nums">{card.subtitle}</span>
                        <p className="font-display text-sm font-semibold text-[#0B1020] leading-snug">{card.title}</p>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* ENGINE: ERA OUTLAW */}
          {activeDef.engine === 'outlaw' && phase === 'PLAYING' && outlawQuestion && (
            <div className="glass-panel rounded-[2.25rem] p-6 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-mono text-xs uppercase tracking-wider text-rose-700">{outlawQuestion.eraLabel}</p>
                  <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#0B1020] mt-0.5">{pc.outlawPrompt}</h2>
                </div>
                {outlawFeedback && (
                  <span className={`font-mono text-xs font-semibold ${outlawFeedback === 'correct' ? 'text-emerald-700' : 'text-rose-700'}`}>
                    {outlawFeedback === 'correct' ? '+120 XP Streak' : 'Missed Epoch'}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {outlawQuestion.options.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={outlawFeedback !== null}
                    onClick={() => handlePickOutlaw(opt)}
                    className={`group glass-card rounded-3xl overflow-hidden text-start cursor-pointer transition-all ${
                      outlawFeedback !== null && opt.isOutlaw ? 'ring-2 ring-emerald-400' : 'hover:border-sky-300/40'
                    }`}
                  >
                    <div className="aspect-[16/10] w-full overflow-hidden bg-white/75">
                      <EntityImage
                        src={opt.thumbnailUrl}
                        kind={opt.kind}
                        alt={opt.name}
                        seed={`outlaw-${runNonce}-${roundIdx}-${opt.id}`}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="p-4 space-y-1">
                      <p className="font-display text-sm font-semibold text-[#0B1020] leading-snug">{opt.name}</p>
                      <p className="text-[11px] text-slate-500 line-clamp-1">{opt.subtitle}</p>
                      {outlawFeedback !== null && (
                        <p className="font-mono text-xs text-amber-700 pt-1 tabular-nums">{formatYear(opt.year, lang)}</p>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* REMAINING 20 ENGINE DISPATCHERS COVERING ALL 30 MINIGAMES */}
          {phase === 'PLAYING' && activeDef.engine === 'scramble' && (
            <CipherUnscramblerGame locations={locations} runNonce={runNonce} isTr={isTr} onHudUpdate={handleExtraHudUpdate} onFinish={handleExtraFinish} />
          )}
          {phase === 'PLAYING' && activeDef.engine === 'capital' && (
            <ImperialCapitalsGame civs={civs} lang={lang} runNonce={runNonce} onHudUpdate={handleExtraHudUpdate} onFinish={handleExtraFinish} />
          )}
          {phase === 'PLAYING' && activeDef.engine === 'duel' && (
            <OlderOrNewerDuelGame pool={chronoPool} lang={lang} runNonce={runNonce} onHudUpdate={handleExtraHudUpdate} onFinish={handleExtraFinish} />
          )}
          {phase === 'PLAYING' && activeDef.engine === 'excavate' && (
            <StrataExcavationGame locations={locations} runNonce={runNonce} isTr={isTr} onHudUpdate={handleExtraHudUpdate} onFinish={handleExtraFinish} />
          )}
          {phase === 'PLAYING' && activeDef.engine === 'hangman' && (
            <GlyphHangmanGame
              key={`${activeMode}-${runNonce}`}
              variant={(activeDef.variant as 'monuments' | 'figures' | 'civs') ?? 'monuments'}
              locations={locations}
              figures={figures}
              civs={civs}
              lang={lang}
              runNonce={runNonce}
              onHudUpdate={handleExtraHudUpdate}
              onFinish={handleExtraFinish}
            />
          )}
          {phase === 'PLAYING' && activeDef.engine === 'sequence' && (
            <TimelineChainGame
              key={`${activeMode}-${runNonce}`}
              itemsPool={
                activeDef.variant === 'civs'
                  ? sequencePools.civs
                  : activeDef.variant === 'figures'
                    ? sequencePools.figures
                    : sequencePools.monuments
              }
              lang={lang}
              runNonce={runNonce}
              onHudUpdate={handleExtraHudUpdate}
              onFinish={handleExtraFinish}
            />
          )}
          {phase === 'PLAYING' && activeDef.engine === 'aqueduct' && (
            <RomanAqueductFlowGame key={`${activeMode}-${runNonce}`} runNonce={runNonce} isTr={isTr} onHudUpdate={handleExtraHudUpdate} onFinish={handleExtraFinish} />
          )}
          {phase === 'PLAYING' && activeDef.engine === 'mosaic' && (
            <MosaicSlidingPuzzleGame key={`${activeMode}-${runNonce}`} isTr={isTr} onHudUpdate={handleExtraHudUpdate} onFinish={handleExtraFinish} />
          )}
          {phase === 'PLAYING' && activeDef.engine === 'beacon' && (
            <SignalBeaconGridGame key={`${activeMode}-${runNonce}`} isTr={isTr} onHudUpdate={handleExtraHudUpdate} onFinish={handleExtraFinish} />
          )}
          {phase === 'PLAYING' && activeDef.engine === 'wordgrid' && (
            <WordMatrixSearchGame key={`${activeMode}-${runNonce}`} isTr={isTr} onHudUpdate={handleExtraHudUpdate} onFinish={handleExtraFinish} />
          )}
          {phase === 'PLAYING' && activeDef.engine === 'simon' && (
            <CaravanChimeMemoryGame key={`${activeMode}-${runNonce}`} isTr={isTr} onHudUpdate={handleExtraHudUpdate} onFinish={handleExtraFinish} />
          )}
          {phase === 'PLAYING' && activeDef.engine === 'classify' && (
            <RapidClassifyGame
              key={`${activeMode}-${runNonce}`}
              variant={(activeDef.variant as 'region' | 'category') ?? 'region'}
              locations={locations}
              lang={lang}
              runNonce={runNonce}
              onHudUpdate={handleExtraHudUpdate}
              onFinish={handleExtraFinish}
            />
          )}
          {phase === 'PLAYING' && activeDef.engine === 'truefalse' && (
            <ArchiveFactOrMythGame key={`${activeMode}-${runNonce}`} locations={locations} runNonce={runNonce} isTr={isTr} onHudUpdate={handleExtraHudUpdate} onFinish={handleExtraFinish} />
          )}
          {phase === 'PLAYING' && activeDef.engine === 'compass' && (
            <CardinalCompassGame key={`${activeMode}-${runNonce}`} locations={locations} runNonce={runNonce} onHudUpdate={handleExtraHudUpdate} onFinish={handleExtraFinish} />
          )}
          {phase === 'PLAYING' && activeDef.engine === 'distance' && (
            <GeodesicDistanceGame key={`${activeMode}-${runNonce}`} locations={locations} runNonce={runNonce} onHudUpdate={handleExtraHudUpdate} onFinish={handleExtraFinish} />
          )}
          {phase === 'PLAYING' && activeDef.engine === 'caravan' && (
            <SilkRoadCaravanSim key={`${activeMode}-${runNonce}`} onHudUpdate={handleExtraHudUpdate} onFinish={handleExtraFinish} />
          )}
          {phase === 'PLAYING' && activeDef.engine === 'dome' && (
            <DomeArchitectSim key={`${activeMode}-${runNonce}`} onHudUpdate={handleExtraHudUpdate} onFinish={handleExtraFinish} />
          )}
          {phase === 'PLAYING' && activeDef.engine === 'senate' && (
            <SenateCouncilSim key={`${activeMode}-${runNonce}`} onHudUpdate={handleExtraHudUpdate} onFinish={handleExtraFinish} />
          )}
          {phase === 'PLAYING' && activeDef.engine === 'silhouette' && (
            <ShadowSilhouetteGame key={`${activeMode}-${runNonce}`} locations={locations} runNonce={runNonce} onHudUpdate={handleExtraHudUpdate} onFinish={handleExtraFinish} />
          )}
          {phase === 'PLAYING' && activeDef.engine === 'marathon' && (
            <GrandScholarMarathonGame key={`${activeMode}-${runNonce}`} locations={locations} civs={civs} lang={lang} runNonce={runNonce} onHudUpdate={handleExtraHudUpdate} onFinish={handleExtraFinish} />
          )}

          {/* GAME OVER / ROUND SUMMARY */}
          {phase === 'SUMMARY' && (
            <div className="glass-panel rounded-[2.5rem] p-8 sm:p-12 text-center max-w-2xl mx-auto space-y-6">
              <Trophy className="w-12 h-12 text-amber-700 mx-auto" />
              <div className="space-y-2">
                <p className="font-mono text-xs uppercase tracking-widest text-[#1D4ED8]">
                  {isTr ? activeDef.titleTr : activeDef.titleEn}
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#0B1020] tabular-nums">
                  {score.toLocaleString()} {pc.scoreLabel}
                </h2>
                <p className="text-sm text-slate-600">
                  {isTr
                    ? 'Skorunuz ve kazanılan XP Saha Pasaportunuza kaydedildi.'
                    : 'Your score and earned XP have been recorded in your Field Passport.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => startGame(activeMode, false)}
                  className="glass-button-primary inline-flex items-center gap-2 px-6 py-3 text-xs font-semibold cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  {pc.playAgain}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveMode(null)}
                  className="glass-button px-6 py-3 text-xs font-semibold cursor-pointer"
                >
                  {pc.backToArcade}
                </button>
                <Link to="/passport" className="glass-button px-6 py-3 text-xs font-semibold">
                  {pc.navPassport}
                </Link>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
