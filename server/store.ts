import crypto from 'node:crypto';
import {
  SEED_ACHIEVEMENTS,
  SEED_AR_EXPERIENCES,
  SEED_AR_MODELS,
  SEED_CAMERAS,
  SEED_LOCATIONS,
  SEED_QUESTS,
  SEED_QUIZZES,
  SEED_SOURCES,
  type SeedCamera,
  type SeedLocation,
} from './data/seed.ts';
import {
  WORLD_SEED_CAMERAS,
  WORLD_SEED_LOCATIONS,
  WORLD_SEED_SOURCES,
} from './data/worldSeed.ts';
import { EXPANDED_WORLD_CAMERAS } from './data/expandedCameras.ts';
import type {
  AchievementDTO,
  ArExperienceDTO,
  ArModelDTO,
  AuditLogDTO,
  CameraDTO,
  CameraStatus,
  Language,
  LocationDetailDTO,
  LocationSummaryDTO,
  NotificationDTO,
  QuestDTO,
  Role,
  SubmissionDTO,
  SubmissionStatus,
  SubmissionType,
  UserDTO,
} from '../shared/contracts.ts';
import { haversineKm, scoreTextMatch } from './lib/geo.ts';
import { hashPassword } from './lib/security.ts';

export interface StoredUser {
  id: string;
  email: string;
  passwordHash: string;
  displayName: string;
  role: Role;
  preferredLanguage: Language;
  createdAt: string;
  /** Google account subject ("sub") when the account was created or linked via Google Sign-In. */
  googleSub?: string | null;
  avatarUrl?: string | null;
  /** True when the user has a real password (false for Google-only accounts). */
  hasPassword?: boolean;
}

export interface StoredSession {
  id: string;
  tokenHash: string;
  userId: string;
  expiresAt: number;
  lastUsedAt: number;
  userAgent: string | null;
  ipHash: string | null;
}

export interface StoredAppState {
  userId: string;
  visitedSlugs: string[];
  completedSteps: string[];
  quizScores: Record<string, number>;
  savedNewsIds: string[];
  submissions: { id: string; type: string; title: string; description: string; sourceUrl: string; createdAt: number }[];
  updatedAt: string;
}

export interface StoredResetToken {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: number;
  usedAt: string | null;
  createdAt: string;
}

export interface StoredDevMail {
  id: string;
  to: string;
  subject: string;
  resetToken: string;
  createdAt: string;
}

export interface StoredCameraHealthCheck {
  id: string;
  cameraId: string;
  checkedAt: string;
  status: CameraStatus;
  httpStatus: number | null;
  latencyMs: number;
  note: string;
}

export interface StoredBookmark {
  id: string;
  userId: string;
  locationId: string;
  createdAt: string;
}

export interface StoredQuestProgress {
  userId: string;
  questId: string;
  status: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED';
  completedSteps: number[];
  startedAt: string;
  completedAt: string | null;
}

export interface StoredQuizResult {
  id: string;
  quizId: string;
  userId: string;
  score: number;
  total: number;
  answers: number[];
  completedAt: string;
}

export interface StoredUserAchievement {
  userId: string;
  achievementId: string;
  earnedAt: string;
}

export interface StoredSubmission {
  id: string;
  userId: string;
  locationId: string | null;
  type: SubmissionType;
  title: string;
  description: string;
  sourceUrl: string | null;
  sourceName: string | null;
  rightsConfirmed: boolean;
  status: SubmissionStatus;
  reviewerId: string | null;
  reviewNotes: string | null;
  promotedTo: string | null;
  createdAt: string;
  reviewedAt: string | null;
}

export interface StoredAuditLog {
  id: string;
  actorId: string | null;
  actorEmail: string | null;
  action: string;
  entityType: string;
  entityId: string;
  metadata: Record<string, unknown>;
  ipHash: string | null;
  createdAt: string;
}

export interface StoredNotification {
  id: string;
  userId: string;
  type: string;
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
}

const CAMERA_STATUS_LABELS: Record<CameraStatus, string> = {
  AVAILABLE: 'Publisher page responded at last check (link-out)',
  TEMPORARILY_UNAVAILABLE: 'Publisher page temporarily unavailable',
  OFFLINE: 'Offline — omitted from public listings',
  RESTRICTED: 'Restricted viewing conditions',
  EXTERNAL_ONLY: 'View on official publisher portal',
  NOT_VERIFIED: 'Not yet reachability-checked',
};

export function createStore() {
  const sources = new Map(
    Object.entries({ ...SEED_SOURCES, ...WORLD_SEED_SOURCES }).map(([, s]) => [s.id, { ...s }]),
  );
  const locations = new Map<string, SeedLocation>(
    [...SEED_LOCATIONS, ...WORLD_SEED_LOCATIONS].map((l) => [l.id, structuredClone(l)]),
  );
  const cameras = new Map<string, SeedCamera>(
    [...SEED_CAMERAS, ...WORLD_SEED_CAMERAS, ...EXPANDED_WORLD_CAMERAS].map((c) => [c.id, structuredClone(c)]),
  );
  const cameraHealthChecks = new Map<string, StoredCameraHealthCheck[]>();
  const arModels = new Map<string, ArModelDTO>(
    SEED_AR_MODELS.map((m) => [m.id, structuredClone(m)]),
  );
  const arExperiences = new Map<string, ArExperienceDTO>(
    SEED_AR_EXPERIENCES.map((e) => [e.id, structuredClone(e)]),
  );
  const quests = new Map(SEED_QUESTS.map((q) => [q.id, structuredClone(q)]));
  const quizzes = new Map(SEED_QUIZZES.map((q) => [q.id, structuredClone(q)]));
  const achievements = new Map(SEED_ACHIEVEMENTS.map((a) => [a.id, { ...a }]));

  const users = new Map<string, StoredUser>();
  const sessions = new Map<string, StoredSession>();
  const resetTokens = new Map<string, StoredResetToken>();
  const devInbox: StoredDevMail[] = [];
  const bookmarks: StoredBookmark[] = [];
  const questProgress = new Map<string, StoredQuestProgress>();
  const quizResults: StoredQuizResult[] = [];
  const userAchievements: StoredUserAchievement[] = [];
  const submissions = new Map<string, StoredSubmission>();
  const auditLogs: StoredAuditLog[] = [];
  const notifications: StoredNotification[] = [];
  const appStates = new Map<string, StoredAppState>();

  let adminClaimed = false;

  // Seed initial health check history for authorized cameras so admins see history immediately
  for (const cam of cameras.values()) {
    if (cam.lastCheckedAt) {
      cameraHealthChecks.set(cam.id, [
        {
          id: `hc-${crypto.randomUUID().slice(0, 8)}`,
          cameraId: cam.id,
          checkedAt: cam.lastCheckedAt,
          status: cam.lastKnownStatus,
          httpStatus: cam.lastKnownStatus === 'AVAILABLE' ? 200 : cam.lastKnownStatus === 'OFFLINE' ? 503 : null,
          latencyMs: cam.lastKnownStatus === 'AVAILABLE' ? 310 : 840,
          note:
            cam.lastKnownStatus === 'AVAILABLE'
              ? 'Official publisher page confirmed reachable at curation time.'
              : cam.verificationNotes,
        },
      ]);
    }
  }

  // Optional env-configured admin bootstrap (no weak hardcoded password ever stored in source!)
  async function initEnvAdmin(): Promise<void> {
    const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.SEED_ADMIN_PASSWORD;
    if (email && password && password.length >= 10) {
      const existing = [...users.values()].find((u) => u.email === email);
      if (!existing) {
        const id = `usr-${crypto.randomUUID().slice(0, 10)}`;
        users.set(id, {
          id,
          email,
          passwordHash: await hashPassword(password),
          displayName: 'Lead Curator',
          role: 'SUPER_ADMIN',
          preferredLanguage: 'en',
          createdAt: new Date().toISOString(),
        });
        adminClaimed = true;
      }
    }
  }

  function hasAdmin(): boolean {
    return adminClaimed || [...users.values()].some((u) => u.role === 'SUPER_ADMIN' || u.role === 'ADMIN');
  }

  function markAdminClaimed(): void {
    adminClaimed = true;
  }

  function toUserDTO(u: StoredUser): UserDTO {
    return {
      id: u.id,
      email: u.email,
      role: u.role,
      displayName: u.displayName,
      preferredLanguage: u.preferredLanguage,
      createdAt: u.createdAt,
      avatarUrl: u.avatarUrl ?? null,
      hasPassword: u.hasPassword !== false,
    };
  }

  function writeAudit(entry: {
    actorId: string | null;
    actorEmail: string | null;
    action: string;
    entityType: string;
    entityId: string;
    metadata?: Record<string, unknown>;
    ipHash?: string | null;
  }): void {
    auditLogs.unshift({
      id: `aud-${crypto.randomUUID().slice(0, 10)}`,
      actorId: entry.actorId,
      actorEmail: entry.actorEmail,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      metadata: entry.metadata ?? {},
      ipHash: entry.ipHash ?? null,
      createdAt: new Date().toISOString(),
    });
    if (auditLogs.length > 2000) auditLogs.pop();
  }

  function pushNotification(userId: string, type: string, title: string, body: string): void {
    notifications.unshift({
      id: `ntf-${crypto.randomUUID().slice(0, 10)}`,
      userId,
      type,
      title,
      body,
      readAt: null,
      createdAt: new Date().toISOString(),
    });
  }

  function evaluateAchievements(userId: string): void {
    const earnedSet = new Set(
      userAchievements.filter((ua) => ua.userId === userId).map((ua) => ua.achievementId),
    );
    const grant = (achId: string) => {
      if (earnedSet.has(achId)) return;
      const ach = achievements.get(achId);
      if (!ach) return;
      userAchievements.push({
        userId,
        achievementId: achId,
        earnedAt: new Date().toISOString(),
      });
      pushNotification(userId, 'ACHIEVEMENT', `Achievement earned: ${ach.title}`, ach.description);
    };

    const bmCount = bookmarks.filter((b) => b.userId === userId).length;
    if (bmCount >= 1) grant('ach-first-bm');
    if (bmCount >= 5) grant('ach-five-bm');
    const finishedQuest = [...questProgress.values()].some(
      (p) => p.userId === userId && p.status === 'COMPLETED',
    );
    if (finishedQuest) grant('ach-quest');
    const perfectQuiz = quizResults.some((r) => r.userId === userId && r.total > 0 && r.score === r.total);
    if (perfectQuiz) grant('ach-quiz');
  }

  function mapCameraDTO(c: SeedCamera, distanceKm?: number): CameraDTO {
    const loc = c.locationId ? locations.get(c.locationId) : null;
    return {
      id: c.id,
      locationId: c.locationId,
      locationName: loc?.officialName ?? null,
      name: c.name,
      publisher: c.publisher,
      publisherWebsite: c.publisherWebsite,
      category: c.category,
      latitude: c.latitude,
      longitude: c.longitude,
      viewerPageUrl: c.viewerPageUrl,
      streamUrl: c.streamUrl,
      streamType: c.streamType,
      embeddable: c.embeddable,
      accessConditions: c.accessConditions,
      license: c.license,
      coverage: c.coverage,
      authorizationState: c.authorizationState,
      lastKnownStatus: c.lastKnownStatus,
      statusLabel: CAMERA_STATUS_LABELS[c.lastKnownStatus],
      sourceVerified: c.authorizationState === 'AUTHORIZED' && Boolean(c.lastVerifiedAt),
      lastVerifiedAt: c.lastVerifiedAt,
      lastCheckedAt: c.lastCheckedAt,
      ...(distanceKm !== undefined ? { distanceKm } : {}),
    };
  }

  function getNearbyCameras(lat: number, lng: number, radiusKm = 1.5, limit = 50) {
    const matching = [...cameras.values()]
      .filter(
        (c) =>
          c.active &&
          c.authorizationState === 'AUTHORIZED' &&
          c.lastKnownStatus !== 'OFFLINE',
      )
      .map((c) => ({ c, distanceKm: haversineKm(lat, lng, c.latitude, c.longitude) }))
      .filter((item) => item.distanceKm <= radiusKm)
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, limit)
      .map((item) => mapCameraDTO(item.c, item.distanceKm));

    return {
      cameras: matching,
      searchRadiusKm: radiusKm,
      message:
        matching.length === 0
          ? `No authorized public live camera is available within ${radiusKm} km of this location.`
          : null,
    };
  }

  function getPublicCameras(category?: string): CameraDTO[] {
    return [...cameras.values()]
      .filter(
        (c) =>
          c.active &&
          c.authorizationState === 'AUTHORIZED' &&
          c.lastKnownStatus !== 'OFFLINE' &&
          (!category || c.category === category),
      )
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((c) => mapCameraDTO(c));
  }

  function getLocationSummary(loc: SeedLocation, lang: Language = 'en', distanceKm?: number): LocationSummaryDTO {
    const trans = loc.translations[lang] ?? loc.translations.en;
    const nearbyCams = getNearbyCameras(loc.latitude, loc.longitude, 1.5, 20).cameras;
    const hasAr = [...arExperiences.values()].some((e) => e.locationId === loc.id);
    return {
      id: loc.id,
      slug: loc.slug,
      accessionCode: loc.accessionCode,
      officialName: loc.officialName,
      localizedName: trans.name,
      altNames: loc.altNames,
      historicalNames: loc.historicalNames,
      city: loc.city,
      region: loc.region,
      country: loc.country,
      latitude: loc.latitude,
      longitude: loc.longitude,
      category: loc.category,
      periodSlug: loc.periodSlug,
      periodLabel: trans.periodLabel,
      constructionDateText: loc.constructionDateText,
      verificationStatus: loc.verificationStatus,
      confidence: loc.confidence,
      hasArExperience: hasAr,
      hasAuthorizedCamera: nearbyCams.length > 0,
      cameraCount: nearbyCams.length,
      thumbnailUrl: loc.thumbnailUrl,
      excerpt: trans.description.length > 155 ? `${trans.description.slice(0, 152)}…` : trans.description,
      ...(distanceKm !== undefined ? { distanceKm } : {}),
      quarantine: loc.quarantine,
    };
  }

  function findLocationByKey(idOrSlug: string): SeedLocation | undefined {
    const byId = locations.get(idOrSlug);
    if (byId) return byId;
    const normalized = idOrSlug.toLowerCase();
    return [...locations.values()].find(
      (l) => l.slug.toLowerCase() === normalized || l.wikidataId?.toLowerCase() === normalized,
    );
  }

  function getLocationDetail(loc: SeedLocation, lang: Language = 'en'): LocationDetailDTO {
    const summary = getLocationSummary(loc, lang);
    const trans = loc.translations[lang] ?? loc.translations.en;
    const cams = getNearbyCameras(loc.latitude, loc.longitude, 1.5, 10);
    const arExps = [...arExperiences.values()].filter((e) => e.locationId === loc.id);
    const related = [...locations.values()]
      .filter((other) => other.id !== loc.id && !other.quarantine)
      .map((other) => ({
        other,
        d: haversineKm(loc.latitude, loc.longitude, other.latitude, other.longitude),
      }))
      .sort((a, b) => a.d - b.d)
      .slice(0, 4)
      .map((x) => getLocationSummary(x.other, lang, x.d));

    const timeline = [...loc.events]
      .sort((a, b) => (a.startYear ?? 9999) - (b.startYear ?? 9999))
      .map((ev) => ({
        id: ev.id,
        title: ev.title,
        description: ev.description,
        startYear: ev.startYear,
        endYear: ev.endYear,
        datePrecision: ev.datePrecision,
        periodLabel: ev.periodLabel,
        confidence: ev.confidence,
        verificationStatus: ev.verificationStatus,
        claims: [
          {
            id: `cl-${ev.id}`,
            text: ev.description,
            verificationStatus: ev.verificationStatus,
            confidence: ev.confidence,
            source: sources.get(ev.sourceId) ?? null,
          },
        ],
      }));

    const claims = loc.claims
      .filter((c) => c.verificationStatus !== 'REJECTED')
      .map((c) => ({
        id: c.id,
        text: c.text,
        verificationStatus: c.verificationStatus,
        confidence: c.confidence,
        source: sources.get(c.sourceId) ?? null,
      }));

    const historicalMedia = loc.media.filter(
      (m) => m.type !== 'MODERN_PHOTOGRAPH' && m.verificationStatus !== 'REJECTED',
    );
    const currentMedia = loc.media.filter(
      (m) => m.type === 'MODERN_PHOTOGRAPH' && m.verificationStatus !== 'REJECTED',
    );

    return {
      ...summary,
      description: trans.description,
      datePrecision: loc.datePrecision,
      address: loc.address,
      elevationM: loc.elevationM,
      currentCondition: loc.currentCondition,
      historicalSignificance: trans.historicalSignificance,
      wikidataId: loc.wikidataId,
      wikipediaUrl: loc.wikipediaUrl,
      lastVerifiedAt: loc.lastVerifiedAt,
      updatedAt: loc.updatedAt,
      translations: loc.translations,
      presentInfo: loc.presentInfo,
      timeline,
      claims,
      historicalMedia,
      currentMedia,
      cameras: cams,
      arExperiences: arExps,
      comparisons: loc.comparisons,
      relatedLocations: related,
    };
  }

  function searchLocations(query: string, filters?: { category?: string; city?: string; period?: string }, lang: Language = 'en') {
    const start = Date.now();
    const candidates = [...locations.values()].filter((l) => {
      if (l.quarantine) return false;
      if (filters?.category && l.category !== filters.category) return false;
      if (filters?.city && l.city.toLowerCase() !== filters.city.toLowerCase()) return false;
      if (filters?.period && l.periodSlug !== filters.period) return false;
      return true;
    });

    const scored = candidates
      .map((l) => {
        const checks: [string, number, string][] = [
          [l.officialName, 1.0, 'officialName'],
          [l.translations[lang]?.name ?? l.officialName, 0.98, 'localizedName'],
          ...l.altNames.map((n): [string, number, string] => [n, 0.95, 'altName']),
          ...l.historicalNames.map((n): [string, number, string] => [n, 0.9, 'historicalName']),
          [l.city, 0.65, 'city'],
          [l.region, 0.55, 'region'],
          [l.description, 0.45, 'description'],
        ];
        let bestScore = 0;
        let matchedField = 'officialName';
        for (const [text, weight, field] of checks) {
          const s = scoreTextMatch(query, text, weight);
          if (s > bestScore) {
            bestScore = s;
            matchedField = field;
          }
        }
        return { l, score: bestScore, matchedField };
      })
      .filter((r) => r.score >= 38)
      .sort((a, b) => b.score - a.score || a.l.officialName.localeCompare(b.l.officialName));

    return {
      results: scored.map((r) => ({
        type: 'location' as const,
        id: r.l.id,
        slug: r.l.slug,
        name: r.l.translations[lang]?.name ?? r.l.officialName,
        officialName: r.l.officialName,
        city: r.l.city,
        country: r.l.country,
        category: r.l.category,
        matchedField: r.matchedField,
        score: r.score,
        thumbnailUrl: r.l.thumbnailUrl,
        verificationStatus: r.l.verificationStatus,
      })),
      total: scored.length,
      tookMs: Date.now() - start,
    };
  }

  function getQuestsForUser(userId?: string | null): QuestDTO[] {
    return [...quests.values()].map((q) => {
      const p = userId ? questProgress.get(`${userId}:${q.id}`) : undefined;
      return {
        ...q,
        progress: p
          ? {
              status: p.status,
              completedSteps: p.completedSteps,
              completedAt: p.completedAt,
            }
          : { status: 'NOT_STARTED', completedSteps: [], completedAt: null },
      };
    });
  }

  function getAchievementsForUser(userId: string): AchievementDTO[] {
    return [...achievements.values()].map((a) => {
      const earned = userAchievements.find((ua) => ua.userId === userId && ua.achievementId === a.id);
      return {
        ...a,
        earned: Boolean(earned),
        earnedAt: earned?.earnedAt ?? null,
      };
    });
  }

  function getNotificationsForUser(userId: string): NotificationDTO[] {
    return notifications.filter((n) => n.userId === userId).slice(0, 50);
  }

  function mapSubmissionDTO(s: StoredSubmission): SubmissionDTO {
    const u = users.get(s.userId);
    const l = s.locationId ? locations.get(s.locationId) : null;
    return {
      id: s.id,
      userId: s.userId,
      userEmail: u?.email ?? 'deleted-user',
      locationId: s.locationId,
      locationName: l?.officialName ?? null,
      type: s.type,
      title: s.title,
      description: s.description,
      sourceUrl: s.sourceUrl,
      sourceName: s.sourceName,
      rightsConfirmed: s.rightsConfirmed,
      status: s.status,
      reviewNotes: s.reviewNotes,
      promotedTo: s.promotedTo,
      createdAt: s.createdAt,
      reviewedAt: s.reviewedAt,
    };
  }

  function getAuditLogs(options: { limit?: number; offset?: number; action?: string }): {
    total: number;
    logs: AuditLogDTO[];
  } {
    const filtered = options.action
      ? auditLogs.filter((l) => l.action.toLowerCase().includes(options.action!.toLowerCase()))
      : auditLogs;
    const rawOffset = Number(options.offset);
    const rawLimit = Number(options.limit);
    const offset = Math.max(0, Number.isFinite(rawOffset) ? Math.floor(rawOffset) : 0);
    const limit = Math.min(200, Math.max(1, Number.isFinite(rawLimit) ? Math.floor(rawLimit) : 50));
    return {
      total: filtered.length,
      logs: filtered.slice(offset, offset + limit),
    };
  }

  return {
    sources,
    locations,
    cameras,
    cameraHealthChecks,
    arModels,
    arExperiences,
    quests,
    quizzes,
    achievements,
    users,
    sessions,
    resetTokens,
    devInbox,
    bookmarks,
    questProgress,
    quizResults,
    userAchievements,
    submissions,
    auditLogs,
    notifications,
    appStates,
    initEnvAdmin,
    hasAdmin,
    markAdminClaimed,
    toUserDTO,
    writeAudit,
    pushNotification,
    evaluateAchievements,
    mapCameraDTO,
    getNearbyCameras,
    getPublicCameras,
    getLocationSummary,
    findLocationByKey,
    getLocationDetail,
    searchLocations,
    getQuestsForUser,
    getAchievementsForUser,
    getNotificationsForUser,
    mapSubmissionDTO,
    getAuditLogs,
  };
}

export type AppStore = ReturnType<typeof createStore>;
