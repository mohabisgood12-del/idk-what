import { useEffect, useState } from 'react';

export type GameModeId = string;

export interface CuratedExhibitionItem {
  id: string;
  title: string;
  theme: 'slate' | 'alabaster' | 'obsidian';
  curatorNote: string;
  locationSlugs: string[];
  createdAt: string;
}

export interface XpGainEventDetail {
  amount: number;
  reason: string;
  totalXp: number;
  leveledUp: boolean;
  level: number;
  titleEn: string;
  titleTr: string;
}

export interface ExplorerProgressState {
  xp: number;
  streakDays: number;
  lastActiveDate: string | null;
  completedLessons: string[];
  masteredCardIds: string[];
  learningCardIds: string[];
  gameBestScores: Record<string, number>;
  gamesPlayed: number;
  dailyChallengeDates: string[];
  unlockedStamps: string[];
  comparedPairsCount: number;
  postersExportedCount: number;
  completedVoyages: string[];
  curatedExhibitions: CuratedExhibitionItem[];
  visitedWebsites: string[];
  aiChatsCount: number;
  quizzesPassedCount: number;
  completedQuizIds: string[];
  questStepsCompleted: number;
  completedQuestStepKeys: string[];
  researchSearchesCount: number;
  searchedQueries: string[];
  visitedDossiers: string[];
}

const STORAGE_KEY = 'heritagear_explorer_progress_v1';
const UPDATE_EVENT = 'heritagear:progress-updated';
export const XP_GAIN_EVENT = 'heritagear:xp-gained';

const DEFAULT_PROGRESS: ExplorerProgressState = {
  xp: 0,
  streakDays: 0,
  lastActiveDate: null,
  completedLessons: [],
  masteredCardIds: [],
  learningCardIds: [],
  gameBestScores: {
    chrono: 0,
    pinpoint: 0,
    match: 0,
    outlaw: 0,
    scramble: 0,
    capital: 0,
    duel: 0,
    excavate: 0,
  },
  gamesPlayed: 0,
  dailyChallengeDates: [],
  unlockedStamps: [],
  comparedPairsCount: 0,
  postersExportedCount: 0,
  completedVoyages: [],
  curatedExhibitions: [],
  visitedWebsites: [],
  aiChatsCount: 0,
  quizzesPassedCount: 0,
  completedQuizIds: [],
  questStepsCompleted: 0,
  completedQuestStepKeys: [],
  researchSearchesCount: 0,
  searchedQueries: [],
  visitedDossiers: [],
};

export function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function computeStreak(prevLast: string | null, prevStreak: number, today: string): number {
  if (!prevLast) return 1;
  if (prevLast === today) return Math.max(prevStreak, 1);
  const prevMs = Date.parse(`${prevLast}T00:00:00Z`);
  const todayMs = Date.parse(`${today}T00:00:00Z`);
  const diffDays = Math.round((todayMs - prevMs) / 86400000);
  if (diffDays === 1) return Math.max(prevStreak, 1) + 1;
  return 1;
}

export function loadExplorerProgress(): ExplorerProgressState {
  if (typeof window === 'undefined') return DEFAULT_PROGRESS;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<ExplorerProgressState>;
    return {
      ...DEFAULT_PROGRESS,
      ...parsed,
      gameBestScores: {
        ...DEFAULT_PROGRESS.gameBestScores,
        ...(parsed.gameBestScores ?? {}),
      },
      completedLessons: Array.isArray(parsed.completedLessons) ? parsed.completedLessons : [],
      masteredCardIds: Array.isArray(parsed.masteredCardIds) ? parsed.masteredCardIds : [],
      learningCardIds: Array.isArray(parsed.learningCardIds) ? parsed.learningCardIds : [],
      dailyChallengeDates: Array.isArray(parsed.dailyChallengeDates) ? parsed.dailyChallengeDates : [],
      unlockedStamps: Array.isArray(parsed.unlockedStamps) ? parsed.unlockedStamps : [],
      completedVoyages: Array.isArray(parsed.completedVoyages) ? parsed.completedVoyages : [],
      curatedExhibitions: Array.isArray(parsed.curatedExhibitions) ? parsed.curatedExhibitions : [],
      visitedWebsites: Array.isArray(parsed.visitedWebsites) ? parsed.visitedWebsites : [],
      completedQuizIds: Array.isArray(parsed.completedQuizIds) ? parsed.completedQuizIds : [],
      completedQuestStepKeys: Array.isArray(parsed.completedQuestStepKeys) ? parsed.completedQuestStepKeys : [],
      searchedQueries: Array.isArray(parsed.searchedQueries) ? parsed.searchedQueries : [],
      visitedDossiers: Array.isArray(parsed.visitedDossiers) ? parsed.visitedDossiers : [],
      aiChatsCount: typeof parsed.aiChatsCount === 'number' ? parsed.aiChatsCount : 0,
      quizzesPassedCount: typeof parsed.quizzesPassedCount === 'number' ? parsed.quizzesPassedCount : 0,
      questStepsCompleted: typeof parsed.questStepsCompleted === 'number' ? parsed.questStepsCompleted : 0,
      researchSearchesCount: typeof parsed.researchSearchesCount === 'number' ? parsed.researchSearchesCount : 0,
    };
  } catch {
    return DEFAULT_PROGRESS;
  }
}

function evaluateAutomaticStamps(state: ExplorerProgressState): string[] {
  const stamps = new Set(state.unlockedStamps);
  if (state.completedLessons.length >= 1) stamps.add('first-lesson');
  if (state.completedLessons.length >= 4) stamps.add('academy-graduate');
  if (state.masteredCardIds.length >= 5) stamps.add('flashcard-scholar');
  if (state.masteredCardIds.length >= 15) stamps.add('memory-custodian');
  if (state.gamesPlayed >= 1) stamps.add('arcade-initiate');
  if ((state.gameBestScores.chrono ?? 0) >= 3000) stamps.add('chrono-master');
  if ((state.gameBestScores.pinpoint ?? 0) >= 3200) stamps.add('atlas-navigator');
  if ((state.gameBestScores.match ?? 0) >= 600) stamps.add('cipher-breaker');
  if ((state.gameBestScores.outlaw ?? 0) >= 600) stamps.add('era-sentinel');
  if ((state.gameBestScores.scramble ?? 0) >= 600) stamps.add('epigraph-decoder');
  if ((state.gameBestScores.capital ?? 0) >= 600) stamps.add('imperial-envoy');
  if ((state.gameBestScores.duel ?? 0) >= 600) stamps.add('century-duelist');
  if ((state.gameBestScores.excavate ?? 0) >= 500) stamps.add('strata-archaeologist');
  if (state.dailyChallengeDates.length >= 1) stamps.add('daily-chronicler');
  if (state.comparedPairsCount >= 1) stamps.add('comparative-architect');
  if (state.postersExportedCount >= 1) stamps.add('press-atelier');
  if (state.completedVoyages.length >= 1) stamps.add('silk-road-voyager');
  if (state.curatedExhibitions.length >= 1) stamps.add('museum-curator');
  if (state.visitedWebsites.length >= 5) stamps.add('portal-wanderer');
  if (Object.values(state.gameBestScores).filter((v) => v > 0).length >= 10) stamps.add('decathlon-player');
  if (state.aiChatsCount >= 5) stamps.add('ai-conversationalist');
  if (state.quizzesPassedCount >= 1) stamps.add('quiz-champion');
  if (state.researchSearchesCount >= 5) stamps.add('archive-researcher');
  return [...stamps];
}

export function getExplorerTier(xp: number): {
  level: number;
  titleEn: string;
  titleTr: string;
  nextThreshold: number;
  prevThreshold: number;
} {
  const tiers = [
    { level: 1, min: 0, titleEn: 'Field Initiate', titleTr: 'Saha Çaylağı' },
    { level: 2, min: 150, titleEn: 'Atlas Wayfarer', titleTr: 'Atlas Gezgini' },
    { level: 3, min: 450, titleEn: 'Chronicle Keeper', titleTr: 'Kronik Muhafızı' },
    { level: 4, min: 900, titleEn: 'Architectural Scholar', titleTr: 'Mimari Bilgin' },
    { level: 5, min: 1600, titleEn: 'Master Cartographer', titleTr: 'Usta Kartograf' },
    { level: 6, min: 2600, titleEn: 'Grand Historian', titleTr: 'Baş Tarihçi' },
    { level: 7, min: 4000, titleEn: 'Curator Laureate', titleTr: 'Onursal Küratör' },
  ];
  let current = tiers[0];
  let nextMin = tiers[1].min;
  for (let i = 0; i < tiers.length; i += 1) {
    if (xp >= tiers[i].min) {
      current = tiers[i];
      nextMin = tiers[i + 1]?.min ?? tiers[i].min + 1200;
    }
  }
  return {
    level: current.level,
    titleEn: current.titleEn,
    titleTr: current.titleTr,
    prevThreshold: current.min,
    nextThreshold: nextMin,
  };
}

function saveProgress(
  next: ExplorerProgressState,
  prevXp: number,
  xpReason?: string,
): ExplorerProgressState {
  const withStamps: ExplorerProgressState = {
    ...next,
    unlockedStamps: evaluateAutomaticStamps(next),
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(withStamps));
    window.dispatchEvent(new CustomEvent(UPDATE_EVENT));
    const delta = withStamps.xp - prevXp;
    if (delta > 0 && xpReason) {
      const prevTier = getExplorerTier(prevXp);
      const nextTier = getExplorerTier(withStamps.xp);
      const detail: XpGainEventDetail = {
        amount: delta,
        reason: xpReason,
        totalXp: withStamps.xp,
        leveledUp: nextTier.level > prevTier.level,
        level: nextTier.level,
        titleEn: nextTier.titleEn,
        titleTr: nextTier.titleTr,
      };
      window.dispatchEvent(new CustomEvent<XpGainEventDetail>(XP_GAIN_EVENT, { detail }));
    }
  } catch {
    // Ignore storage restriction errors
  }
  return withStamps;
}

export function recordLessonCompletion(lessonId: string, bonusXp = 60): ExplorerProgressState {
  const cur = loadExplorerProgress();
  const today = getTodayIso();
  const already = cur.completedLessons.includes(lessonId);
  return saveProgress(
    {
      ...cur,
      xp: cur.xp + (already ? 15 : bonusXp),
      lastActiveDate: today,
      streakDays: computeStreak(cur.lastActiveDate, cur.streakDays, today),
      completedLessons: already ? cur.completedLessons : [...cur.completedLessons, lessonId],
    },
    cur.xp,
    already ? 'Module reviewed' : 'Academy module completed',
  );
}

export function recordFlashcardReview(cardId: string, mastered: boolean): ExplorerProgressState {
  const cur = loadExplorerProgress();
  const today = getTodayIso();
  const masteredSet = new Set(cur.masteredCardIds);
  const learningSet = new Set(cur.learningCardIds);
  let gainedXp = 4;

  if (mastered) {
    if (!masteredSet.has(cardId)) gainedXp = 15;
    masteredSet.add(cardId);
    learningSet.delete(cardId);
  } else {
    learningSet.add(cardId);
    masteredSet.delete(cardId);
  }

  return saveProgress(
    {
      ...cur,
      xp: cur.xp + gainedXp,
      lastActiveDate: today,
      streakDays: computeStreak(cur.lastActiveDate, cur.streakDays, today),
      masteredCardIds: [...masteredSet],
      learningCardIds: [...learningSet],
    },
    cur.xp,
    mastered ? 'Flashcard mastered' : 'Flashcard practiced',
  );
}

export function recordGameResult(mode: GameModeId, score: number, isDaily = false): ExplorerProgressState {
  const cur = loadExplorerProgress();
  const today = getTodayIso();
  const safeScore = Math.max(0, Math.round(score));
  const earnedXp = Math.max(15, Math.min(220, Math.round(safeScore / 20)));
  const dailyBonus = isDaily && !cur.dailyChallengeDates.includes(today) ? 80 : 0;

  return saveProgress(
    {
      ...cur,
      xp: cur.xp + earnedXp + dailyBonus,
      lastActiveDate: today,
      streakDays: computeStreak(cur.lastActiveDate, cur.streakDays, today),
      gamesPlayed: cur.gamesPlayed + 1,
      gameBestScores: {
        ...cur.gameBestScores,
        [mode]: Math.max(cur.gameBestScores[mode] ?? 0, safeScore),
      },
      dailyChallengeDates:
        isDaily && !cur.dailyChallengeDates.includes(today)
          ? [...cur.dailyChallengeDates, today]
          : cur.dailyChallengeDates,
    },
    cur.xp,
    dailyBonus > 0 ? 'Daily challenge victory' : 'Arcade run finished',
  );
}

export function recordComparisonAction(): ExplorerProgressState {
  const cur = loadExplorerProgress();
  const today = getTodayIso();
  return saveProgress(
    {
      ...cur,
      xp: cur.xp + (cur.comparedPairsCount === 0 ? 30 : 5),
      lastActiveDate: today,
      streakDays: computeStreak(cur.lastActiveDate, cur.streakDays, today),
      comparedPairsCount: cur.comparedPairsCount + 1,
    },
    cur.xp,
    'Comparison explored',
  );
}

export function recordPosterExport(): ExplorerProgressState {
  const cur = loadExplorerProgress();
  const today = getTodayIso();
  return saveProgress(
    {
      ...cur,
      xp: cur.xp + (cur.postersExportedCount === 0 ? 40 : 10),
      lastActiveDate: today,
      streakDays: computeStreak(cur.lastActiveDate, cur.streakDays, today),
      postersExportedCount: cur.postersExportedCount + 1,
    },
    cur.xp,
    'Field poster exported',
  );
}

export function recordVoyageCompletion(voyageId: string): ExplorerProgressState {
  const cur = loadExplorerProgress();
  const today = getTodayIso();
  const already = cur.completedVoyages.includes(voyageId);
  return saveProgress(
    {
      ...cur,
      xp: cur.xp + (already ? 10 : 55),
      lastActiveDate: today,
      streakDays: computeStreak(cur.lastActiveDate, cur.streakDays, today),
      completedVoyages: already ? cur.completedVoyages : [...cur.completedVoyages, voyageId],
    },
    cur.xp,
    already ? 'Expedition revisited' : 'Expedition completed',
  );
}

export function saveCuratedExhibition(exhibition: CuratedExhibitionItem): ExplorerProgressState {
  const cur = loadExplorerProgress();
  const today = getTodayIso();
  const filtered = cur.curatedExhibitions.filter((e) => e.id !== exhibition.id);
  return saveProgress(
    {
      ...cur,
      xp: cur.xp + 45,
      lastActiveDate: today,
      streakDays: computeStreak(cur.lastActiveDate, cur.streakDays, today),
      curatedExhibitions: [exhibition, ...filtered].slice(0, 12),
    },
    cur.xp,
    'Exhibition curated',
  );
}

export function recordWebsiteVisit(slug: string): ExplorerProgressState {
  const cur = loadExplorerProgress();
  const today = getTodayIso();
  const already = cur.visitedWebsites.includes(slug);
  if (already) return cur;
  return saveProgress(
    {
      ...cur,
      xp: cur.xp + 12,
      lastActiveDate: today,
      streakDays: computeStreak(cur.lastActiveDate, cur.streakDays, today),
      visitedWebsites: [...cur.visitedWebsites, slug],
    },
    cur.xp,
    'Creative site explored',
  );
}

export function recordAiChatTurn(): ExplorerProgressState {
  const cur = loadExplorerProgress();
  const today = getTodayIso();
  return saveProgress(
    {
      ...cur,
      xp: cur.xp + 10,
      lastActiveDate: today,
      streakDays: computeStreak(cur.lastActiveDate, cur.streakDays, today),
      aiChatsCount: cur.aiChatsCount + 1,
    },
    cur.xp,
    'AI learning chat',
  );
}

export function recordQuizCompletion(
  quizId: string,
  score: number,
  total: number,
): { state: ExplorerProgressState; earnedXp: number } {
  const cur = loadExplorerProgress();
  const today = getTodayIso();
  const isPerfect = total > 0 && score === total;
  const alreadyDone = cur.completedQuizIds.includes(quizId);
  const earnedXp = (alreadyDone ? 10 : 25) + score * 15 + (isPerfect ? 40 : 0);

  const state = saveProgress(
    {
      ...cur,
      xp: cur.xp + earnedXp,
      lastActiveDate: today,
      streakDays: computeStreak(cur.lastActiveDate, cur.streakDays, today),
      quizzesPassedCount: cur.quizzesPassedCount + 1,
      completedQuizIds: alreadyDone ? cur.completedQuizIds : [...cur.completedQuizIds, quizId],
    },
    cur.xp,
    isPerfect ? 'Perfect quiz score' : 'Quiz completed',
  );
  return { state, earnedXp };
}

export function recordQuestStep(
  questId: string,
  stepIndex: number,
  totalSteps: number,
): { state: ExplorerProgressState; earnedXp: number } {
  const cur = loadExplorerProgress();
  const today = getTodayIso();
  const stepKey = `${questId}:${stepIndex}`;
  if (cur.completedQuestStepKeys.includes(stepKey)) {
    return { state: cur, earnedXp: 0 };
  }
  const nextKeys = [...cur.completedQuestStepKeys, stepKey];
  const questDoneCount = nextKeys.filter((k) => k.startsWith(`${questId}:`)).length;
  const finishedBonus = questDoneCount >= totalSteps ? 50 : 0;
  const earnedXp = 20 + finishedBonus;

  const state = saveProgress(
    {
      ...cur,
      xp: cur.xp + earnedXp,
      lastActiveDate: today,
      streakDays: computeStreak(cur.lastActiveDate, cur.streakDays, today),
      questStepsCompleted: cur.questStepsCompleted + 1,
      completedQuestStepKeys: nextKeys,
    },
    cur.xp,
    finishedBonus > 0 ? 'Field quest completed' : 'Quest stop checked off',
  );
  return { state, earnedXp };
}

export function recordResearchSearch(query: string): ExplorerProgressState {
  const clean = query.trim().toLowerCase();
  const cur = loadExplorerProgress();
  if (clean.length < 2 || cur.searchedQueries.includes(clean)) return cur;
  const today = getTodayIso();
  return saveProgress(
    {
      ...cur,
      xp: cur.xp + 6,
      lastActiveDate: today,
      streakDays: computeStreak(cur.lastActiveDate, cur.streakDays, today),
      researchSearchesCount: cur.researchSearchesCount + 1,
      searchedQueries: [clean, ...cur.searchedQueries].slice(0, 80),
    },
    cur.xp,
    'Archive discovery',
  );
}

export function recordDossierRead(slug: string): ExplorerProgressState {
  const cur = loadExplorerProgress();
  if (!slug || cur.visitedDossiers.includes(slug)) return cur;
  const today = getTodayIso();
  return saveProgress(
    {
      ...cur,
      xp: cur.xp + 5,
      lastActiveDate: today,
      streakDays: computeStreak(cur.lastActiveDate, cur.streakDays, today),
      visitedDossiers: [slug, ...cur.visitedDossiers].slice(0, 150),
    },
    cur.xp,
    'Dossier explored',
  );
}

export function useExplorerProgress(): ExplorerProgressState {
  const [progress, setProgress] = useState<ExplorerProgressState>(() => loadExplorerProgress());

  useEffect(() => {
    const sync = () => setProgress(loadExplorerProgress());
    window.addEventListener(UPDATE_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(UPDATE_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return progress;
}
