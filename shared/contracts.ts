import { z } from 'zod';

export const ROLES = [
  'USER',
  'READ_ONLY_REVIEWER',
  'CONTENT_EDITOR',
  'MEDIA_MODERATOR',
  'CAMERA_MANAGER',
  'ADMIN',
  'SUPER_ADMIN',
] as const;
export type Role = (typeof ROLES)[number];

export const ADMIN_ROLES: readonly Role[] = [
  'SUPER_ADMIN',
  'ADMIN',
  'CONTENT_EDITOR',
  'MEDIA_MODERATOR',
  'CAMERA_MANAGER',
  'READ_ONLY_REVIEWER',
];
export const CONTENT_WRITER_ROLES: readonly Role[] = ['SUPER_ADMIN', 'ADMIN', 'CONTENT_EDITOR'];
export const MEDIA_MODERATOR_ROLES: readonly Role[] = ['SUPER_ADMIN', 'ADMIN', 'MEDIA_MODERATOR'];
export const CAMERA_MANAGER_ROLES: readonly Role[] = ['SUPER_ADMIN', 'ADMIN', 'CAMERA_MANAGER'];
export const SYSTEM_ADMIN_ROLES: readonly Role[] = ['SUPER_ADMIN', 'ADMIN'];

export const LANGUAGES = [
  'en',
  'tr',
  'ar',
  'es',
  'fr',
  'de',
  'it',
  'pt',
  'ru',
  'zh',
  'ja',
  'ko',
  'hi',
  'fa',
  'id',
  'vi',
  'nl',
  'pl',
  'uk',
  'el',
  'sv',
  'th',
  'he',
  'ur',
  'bn',
  'pa',
  'ta',
  'te',
  'mr',
  'gu',
  'kn',
  'ml',
  'sw',
  'am',
  'yo',
  'ha',
  'af',
  'ms',
  'tl',
  'ro',
  'cs',
  'hu',
  'sk',
  'bg',
  'sr',
  'hr',
  'da',
  'no',
  'fi',
  'ca',
] as const;
export type Language = (typeof LANGUAGES)[number];

export const VERIFICATION_STATUSES = [
  'VERIFIED',
  'SINGLE_SOURCE',
  'CONFLICTING',
  'AI_GENERATED',
  'UNVERIFIED',
  'REJECTED',
] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export const CONFIDENCE_LEVELS = ['HIGH', 'MEDIUM', 'LOW', 'UNKNOWN'] as const;
export type ConfidenceLevel = (typeof CONFIDENCE_LEVELS)[number];

export const DATE_PRECISIONS = [
  'EXACT_DAY',
  'EXACT_MONTH',
  'EXACT_YEAR',
  'APPROX_DECADE',
  'APPROX_CENTURY',
  'UNKNOWN',
] as const;
export type DatePrecision = (typeof DATE_PRECISIONS)[number];

export const CAMERA_AUTH_STATES = [
  'AUTHORIZED',
  'PENDING_REVIEW',
  'UNAUTHORIZED',
  'REVOKED',
] as const;
export type CameraAuthState = (typeof CAMERA_AUTH_STATES)[number];

export const CAMERA_STATUSES = [
  'AVAILABLE',
  'TEMPORARILY_UNAVAILABLE',
  'OFFLINE',
  'RESTRICTED',
  'EXTERNAL_ONLY',
  'NOT_VERIFIED',
] as const;
export type CameraStatus = (typeof CAMERA_STATUSES)[number];

export const CAMERA_STREAM_TYPES = ['HLS', 'DASH', 'WEBRTC', 'IFRAME', 'EXTERNAL_LINK'] as const;
export type CameraStreamType = (typeof CAMERA_STREAM_TYPES)[number];

export const CAMERA_CATEGORIES = [
  'TOURISM_WEBCAM',
  'CITY_WEBCAM',
  'MUSEUM_WEBCAM',
  'HISTORICAL_SITE_WEBCAM',
  'PUBLIC_SQUARE_CAMERA',
  'PUBLIC_LANDSCAPE_CAMERA',
  'PANORAMIC_SYSTEM',
] as const;
export type CameraCategory = (typeof CAMERA_CATEGORIES)[number];

export const SUBMISSION_STATUSES = ['PENDING', 'NEEDS_REVIEW', 'APPROVED', 'REJECTED'] as const;
export type SubmissionStatus = (typeof SUBMISSION_STATUSES)[number];

export const SUBMISSION_TYPES = [
  'LOCATION_CORRECTION',
  'HISTORICAL_INFORMATION',
  'HISTORICAL_PHOTOGRAPH',
  'HISTORICAL_DOCUMENT',
  'SOURCE_REFERENCE',
] as const;
export type SubmissionType = (typeof SUBMISSION_TYPES)[number];

export const AR_VERIFICATION_STATUSES = [
  'VERIFIED',
  'PARTIALLY_VERIFIED',
  'UNVERIFIED',
  'AI_ASSISTED',
] as const;
export type ArVerificationStatus = (typeof AR_VERIFICATION_STATUSES)[number];

export const LOCATION_CATEGORIES = [
  'mosque',
  'church',
  'palace',
  'fortress',
  'cistern',
  'monument',
  'bazaar',
  'aqueduct',
  'library',
  'archaeological-site',
  'city-wall',
  'bridge',
] as const;
export type LocationCategorySlug = (typeof LOCATION_CATEGORIES)[number];

export const CAMERA_NEARBY_RADIUS_KM = 1.5;

const httpUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .refine((val) => {
    try {
      const u = new URL(val);
      return u.protocol === 'http:' || u.protocol === 'https:';
    } catch {
      return false;
    }
  }, 'Must be an absolute http:// or https:// URL');

export const optionalHttpUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .optional()
  .transform((val) => (val === '' ? undefined : val))
  .refine((val) => {
    if (!val) return true;
    try {
      const u = new URL(val);
      return u.protocol === 'http:' || u.protocol === 'https:';
    } catch {
      return false;
    }
  }, 'Must be an absolute http:// or https:// URL');

export const registerSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(10, 'Password must be at least 10 characters').max(200),
  displayName: z.string().trim().min(1).max(80).optional(),
  preferredLanguage: z.enum(LANGUAGES).optional().default('en'),
});

export const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(200),
});

export const googleAuthSchema = z.object({
  idToken: z.string().trim().min(20).max(8192),
});

export const adminBootstrapSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(10, 'Password must be at least 10 characters').max(200),
  displayName: z.string().trim().min(1).max(80).optional(),
});

export const profileUpdateSchema = z.object({
  displayName: z.string().trim().min(1).max(80).optional(),
  preferredLanguage: z.enum(LANGUAGES).optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: z.string().min(10, 'New password must be at least 10 characters').max(200),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email().max(254),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(16).max(200),
  newPassword: z.string().min(10).max(200),
});

export const deleteAccountSchema = z.object({
  password: z.string().min(1).max(200),
});

export const assistantAskSchema = z.object({
  locationId: z.string().trim().max(120).optional().nullable(),
  question: z.string().trim().min(2).max(800),
  language: z.enum(LANGUAGES).optional(),
  model: z.string().trim().max(80).optional(),
  webSearch: z.boolean().optional().default(true),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(1500),
      }),
    )
    .max(8)
    .optional(),
});

export const submissionCreateSchema = z.object({
  locationId: z.string().trim().max(120).optional().nullable(),
  type: z.enum(SUBMISSION_TYPES),
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().min(10).max(5000),
  sourceUrl: optionalHttpUrlSchema,
  sourceName: z.string().trim().max(160).optional(),
  rightsConfirmed: z.literal(true),
});

export const moderateSubmissionSchema = z.object({
  decision: z.enum(['APPROVED', 'NEEDS_REVIEW', 'REJECTED']),
  reviewNotes: z.string().trim().max(1000).optional(),
});

export const promoteSubmissionSchema = z.object({
  target: z.enum(['claim', 'event']),
  startYear: z.number().int().min(-4000).max(2100).optional().nullable(),
});

export const cameraCreateSchema = z.object({
  name: z.string().trim().min(3).max(140),
  publisher: z.string().trim().min(2).max(120),
  publisherWebsite: httpUrlSchema,
  locationId: z.string().trim().max(120).optional().nullable(),
  category: z.enum(CAMERA_CATEGORIES),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  viewerPageUrl: httpUrlSchema,
  streamUrl: optionalHttpUrlSchema,
  streamType: z.enum(CAMERA_STREAM_TYPES),
  embeddable: z.boolean().default(false),
  accessConditions: z.string().trim().min(5).max(500),
  license: z.string().trim().max(160).optional().default('Publisher terms'),
  coverage: z.string().trim().max(240).optional().default('Public landmark vista'),
  authorizationState: z
    .enum(['PENDING_REVIEW', 'UNAUTHORIZED', 'REVOKED'])
    .default('PENDING_REVIEW'),
  verificationNotes: z.string().trim().max(1000).optional().default(''),
});

export const cameraUpdateSchema = z.object({
  name: z.string().trim().min(3).max(140).optional(),
  publisher: z.string().trim().min(2).max(120).optional(),
  publisherWebsite: httpUrlSchema.optional(),
  viewerPageUrl: httpUrlSchema.optional(),
  accessConditions: z.string().trim().min(5).max(500).optional(),
  license: z.string().trim().max(160).optional(),
  coverage: z.string().trim().max(240).optional(),
  active: z.boolean().optional(),
});

export const cameraAuthorizationSchema = z.object({
  authorizationState: z.enum(CAMERA_AUTH_STATES),
  notes: z.string().trim().max(1000).optional(),
});

export const locationCreateSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/),
  officialName: z.string().trim().min(2).max(160),
  altNames: z.array(z.string().trim().min(1).max(120)).max(20).optional().default([]),
  historicalNames: z.array(z.string().trim().min(1).max(120)).max(20).optional().default([]),
  description: z.string().trim().min(10).max(3000),
  city: z.string().trim().min(2).max(80),
  region: z.string().trim().min(2).max(80).default('Marmara'),
  country: z.string().trim().min(2).max(80).default('Türkiye'),
  address: z.string().trim().max(240).optional().default(''),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  category: z.enum(LOCATION_CATEGORIES),
  periodSlug: z.string().trim().max(80).optional().default('ottoman'),
  periodLabel: z.string().trim().max(120).optional().default('Historical Era'),
  constructionDateText: z.string().trim().max(120).optional().default('Unknown'),
  datePrecision: z.enum(DATE_PRECISIONS).optional().default('APPROX_CENTURY'),
  currentCondition: z.string().trim().max(240).optional().default('Standing monument'),
  historicalSignificance: z.string().trim().max(1000).optional().default(''),
  verificationStatus: z.enum(VERIFICATION_STATUSES).optional().default('SINGLE_SOURCE'),
  confidence: z.enum(CONFIDENCE_LEVELS).optional().default('MEDIUM'),
  wikidataId: z.string().trim().max(30).optional().nullable(),
  wikipediaUrl: optionalHttpUrlSchema,
});

export const arModelCreateSchema = z.object({
  title: z.string().trim().min(3).max(160),
  format: z.enum(['GLB', 'GLTF', 'USDZ', 'PROCEDURAL']).default('GLB'),
  url: optionalHttpUrlSchema,
  creator: z.string().trim().min(2).max(140),
  reconstructionMethod: z.string().trim().min(5).max(500),
  periodLabel: z.string().trim().min(2).max(120),
  sourceMaterial: z.string().trim().max(600).optional().default(''),
  architecturalReferences: z.string().trim().max(600).optional().default(''),
  estimatedAccuracy: z.string().trim().max(400).optional().default('Illustrative massing'),
  knownUncertainties: z.string().trim().max(600).optional().default(''),
  license: z.string().trim().min(2).max(160),
  licenseUrl: optionalHttpUrlSchema,
  version: z.string().trim().max(30).optional().default('1.0'),
  verificationStatus: z.enum(AR_VERIFICATION_STATUSES).default('PARTIALLY_VERIFIED'),
});

export const arExperienceCreateSchema = z.object({
  title: z.string().trim().min(3).max(160),
  periodLabel: z.string().trim().min(2).max(120),
  modelId: z.string().trim().min(1).max(120),
  anchorType: z.enum(['SURFACE', 'IMAGE_TARGET', 'QR', 'GEO_ANCHOR']).default('SURFACE'),
  supportedDevices: z.array(z.string().trim().max(80)).max(10).optional().default([]),
  verificationStatus: z.enum(AR_VERIFICATION_STATUSES).default('PARTIALLY_VERIFIED'),
  version: z.string().trim().max(30).optional().default('1.0'),
  preset: z
    .enum(['domed-basilica', 'imperial-mosque', 'cylindrical-tower', 'colonnade-cistern', 'fortress-keep', 'palace-pavilion', 'classical-facade', 'aqueduct-arcade'])
    .optional(),
});

export const quizSubmitSchema = z.object({
  answers: z.array(z.number().int().min(0).max(10)).min(1).max(50),
});

export const questProgressSchema = z.object({
  stepIndex: z.number().int().min(0).max(50),
});

// Offline-first Android app progress snapshot, stored per signed-in user (Google or password).
export const appStateSchema = z.object({
  visitedSlugs: z.array(z.string().trim().min(1).max(120)).max(400).default([]),
  completedSteps: z.array(z.string().trim().min(1).max(160)).max(1500).default([]),
  quizScores: z
    .record(z.string().trim().min(1).max(120), z.number().int().min(0).max(100000))
    .default({}),
  savedNewsIds: z.array(z.string().trim().min(1).max(300)).max(500).default([]),
  submissions: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(64),
        type: z.string().trim().min(1).max(40),
        title: z.string().trim().min(1).max(160),
        description: z.string().trim().min(1).max(2000),
        sourceUrl: z.string().trim().max(500).default(''),
        createdAt: z.number().int().min(0).max(9_999_999_999_999).default(0),
      }),
    )
    .max(50)
    .default([]),
});

export interface AppStateDTO {
  visitedSlugs: string[];
  completedSteps: string[];
  quizScores: Record<string, number>;
  savedNewsIds: string[];
  submissions: {
    id: string;
    type: string;
    title: string;
    description: string;
    sourceUrl: string;
    createdAt: number;
  }[];
}

// Shared DTO Types
export interface UserDTO {
  id: string;
  email: string;
  role: Role;
  displayName: string;
  preferredLanguage: Language;
  createdAt: string;
  avatarUrl?: string | null;
  hasPassword?: boolean;
}

export interface SourceDTO {
  id: string;
  title: string;
  publisher: string;
  url: string | null;
  sourceType: string;
  license: string | null;
}

export interface ClaimDTO {
  id: string;
  text: string;
  verificationStatus: VerificationStatus;
  confidence: ConfidenceLevel;
  source: SourceDTO | null;
}

export interface TimelineEventDTO {
  id: string;
  title: string;
  description: string;
  startYear: number | null;
  endYear: number | null;
  datePrecision: DatePrecision;
  periodLabel: string;
  confidence: ConfidenceLevel;
  verificationStatus: VerificationStatus;
  claims: ClaimDTO[];
}

export interface MediaAssetDTO {
  id: string;
  type: 'HISTORICAL' | 'MODERN_PHOTOGRAPH' | 'MAP' | 'ARCHITECTURAL_DRAWING';
  title: string;
  description: string;
  url: string | null;
  creator: string;
  sourceName: string;
  sourceUrl: string | null;
  license: string;
  historicalDateText: string | null;
  attributionText: string;
  verificationStatus: VerificationStatus;
}

export interface ComparisonDTO {
  id: string;
  title: string;
  viewpointNote: string;
  historicalLabel: string;
  historicalYear: string;
  historicalDetail: string;
  currentLabel: string;
  currentYear: string;
  currentDetail: string;
  imageUrl: string | null;
  confidence: ConfidenceLevel;
  approximate: boolean;
}

export interface CameraDTO {
  id: string;
  locationId: string | null;
  locationName: string | null;
  name: string;
  publisher: string;
  publisherWebsite: string;
  category: CameraCategory;
  latitude: number;
  longitude: number;
  viewerPageUrl: string;
  streamUrl: string | null;
  streamType: CameraStreamType;
  embeddable: boolean;
  accessConditions: string;
  license: string;
  coverage: string;
  authorizationState: CameraAuthState;
  lastKnownStatus: CameraStatus;
  statusLabel: string;
  sourceVerified: boolean;
  lastVerifiedAt: string | null;
  lastCheckedAt: string | null;
  distanceKm?: number;
  thumbnailUrl?: string | null;
}

export interface ArModelDTO {
  id: string;
  title: string;
  format: 'GLB' | 'GLTF' | 'USDZ' | 'PROCEDURAL';
  url: string | null;
  creator: string;
  sourceMaterial: string;
  reconstructionMethod: string;
  periodLabel: string;
  architecturalReferences: string;
  estimatedAccuracy: string;
  knownUncertainties: string;
  license: string;
  licenseUrl: string | null;
  version: string;
  verificationStatus: ArVerificationStatus;
}

export interface ArExperienceDTO {
  id: string;
  locationId: string;
  title: string;
  periodLabel: string;
  anchorType: 'SURFACE' | 'IMAGE_TARGET' | 'QR' | 'GEO_ANCHOR';
  supportedDevices: string[];
  verificationStatus: ArVerificationStatus;
  version: string;
  preset:
    | 'domed-basilica'
    | 'imperial-mosque'
    | 'cylindrical-tower'
    | 'colonnade-cistern'
    | 'fortress-keep'
    | 'palace-pavilion'
    | 'classical-facade'
    | 'aqueduct-arcade';
  model: ArModelDTO;
}

export interface LocationTranslationDTO {
  name: string;
  description: string;
  historicalSignificance: string;
  periodLabel: string;
}

export interface LocationSummaryDTO {
  id: string;
  slug: string;
  officialName: string;
  localizedName: string;
  altNames: string[];
  historicalNames: string[];
  city: string;
  region: string;
  country: string;
  latitude: number;
  longitude: number;
  category: LocationCategorySlug;
  periodSlug: string;
  periodLabel: string;
  constructionDateText: string;
  verificationStatus: VerificationStatus;
  confidence: ConfidenceLevel;
  hasArExperience: boolean;
  hasAuthorizedCamera: boolean;
  cameraCount: number;
  thumbnailUrl: string | null;
  excerpt: string;
  distanceKm?: number;
  accessionCode: string;
  quarantine?: boolean;
}

export interface LocationDetailDTO extends LocationSummaryDTO {
  description: string;
  datePrecision: DatePrecision;
  address: string;
  elevationM: number | null;
  currentCondition: string;
  historicalSignificance: string;
  wikidataId: string | null;
  wikipediaUrl: string | null;
  lastVerifiedAt: string | null;
  updatedAt: string;
  translations: Partial<Record<Language, LocationTranslationDTO>> & {
    en: LocationTranslationDTO;
    tr: LocationTranslationDTO;
    ar: LocationTranslationDTO;
  };
  localizedArticle?: {
    title: string;
    extract: string;
    url: string | null;
    lang: string;
  } | null;
  presentInfo: {
    presentName: string;
    accessibility: string;
    openingHours: string;
    restorationStatus: string;
    visitorInfo: string;
    recentUpdates: string;
    officialUrl: string | null;
  };
  timeline: TimelineEventDTO[];
  claims: ClaimDTO[];
  historicalMedia: MediaAssetDTO[];
  currentMedia: MediaAssetDTO[];
  cameras: {
    cameras: CameraDTO[];
    searchRadiusKm: number;
    message: string | null;
  };
  arExperiences: ArExperienceDTO[];
  comparisons: ComparisonDTO[];
  relatedLocations: LocationSummaryDTO[];
}

export interface AssistantCitationDTO {
  label: string;
  url: string | null;
  sourceName: string;
  kind?: 'atlas' | 'web' | 'news';
}

export interface AssistantModelDTO {
  id: string;
  label: string;
  provider: string;
  tier: 'keyless' | 'hf-router' | 'local';
  available: boolean;
  description: string;
}

export interface AssistantAnswerDTO {
  answer: string;
  mode: 'extractive_fallback' | 'ai';
  provider: string | null;
  modelUsed?: string | null;
  webSourcesUsed?: number;
  searchQueries?: string[];
  groundedDate?: string;
  followUpPrompts?: string[];
  locationId: string | null;
  locationName: string | null;
  citations: AssistantCitationDTO[];
  uncertainties: string[];
  suggestions: { id: string; slug: string; name: string }[];
  language: Language;
}

export interface QuestDTO {
  id: string;
  title: string;
  description: string;
  locationId: string | null;
  difficulty: 'Easy' | 'Moderate' | 'Scholarly';
  estimatedMinutes: number;
  reward: string;
  active: boolean;
  steps: {
    title: string;
    description: string;
    locationSlug?: string;
  }[];
  progress: {
    status: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED';
    completedSteps: number[];
    completedAt: string | null;
  };
  thumbnailUrl?: string | null;
}

export interface QuizSummaryDTO {
  id: string;
  title: string;
  description: string;
  questionCount: number;
  locationSlug: string | null;
  thumbnailUrl?: string | null;
}

export interface QuizDetailDTO extends QuizSummaryDTO {
  questions: {
    id: string;
    question: string;
    options: string[];
  }[];
}

export interface QuizResultDTO {
  quizId: string;
  score: number;
  total: number;
  review: {
    questionId: string;
    selectedIndex: number;
    correctIndex: number;
    correct: boolean;
    explanation: string;
    sourceLabel: string;
    sourceUrl: string | null;
  }[];
}

export interface AchievementDTO {
  id: string;
  slug: string;
  title: string;
  description: string;
  criteria: string;
  earned: boolean;
  earnedAt: string | null;
}

export interface NotificationDTO {
  id: string;
  type: string;
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
}

export interface SubmissionDTO {
  id: string;
  userId: string;
  userEmail: string;
  locationId: string | null;
  locationName: string | null;
  type: SubmissionType;
  title: string;
  description: string;
  sourceUrl: string | null;
  sourceName: string | null;
  rightsConfirmed: boolean;
  status: SubmissionStatus;
  reviewNotes: string | null;
  promotedTo: string | null;
  createdAt: string;
  reviewedAt: string | null;
}

export interface AuditLogDTO {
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
