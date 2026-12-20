import type {
  AchievementDTO,
  ArExperienceDTO,
  ArModelDTO,
  AssistantAnswerDTO,
  AuditLogDTO,
  CameraDTO,
  Language,
  LocationDetailDTO,
  LocationSummaryDTO,
  NotificationDTO,
  QuestDTO,
  QuizDetailDTO,
  QuizResultDTO,
  QuizSummaryDTO,
  Role,
  SubmissionDTO,
  UserDTO,
} from '../../shared/contracts.ts';

// Held strictly in JS memory (never written to localStorage/sessionStorage!)
let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null) {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: Record<string, unknown>;

  constructor(status: number, code: string, message: string, details?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface LiveWeatherDTO {
  temperatureC: number;
  feelsLikeC: number;
  windKmh: number;
  humidityPct: number;
  cloudCoverPct: number;
  isDay: boolean;
  weatherCode: number;
  conditionLabel: string;
  observedAt: string;
}

export interface WorldPlaceDossierDTO {
  query: string;
  displayName: string;
  placeName: string;
  district: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  suburb: string | null;
  latitude: number;
  longitude: number;
  language: Language;
  summary: string | null;
  extendedHistory: string | null;
  sections?: { heading: string; content: string }[];
  facts?: {
    qid: string;
    population: number | null;
    elevationM: number | null;
    areaKm2: number | null;
    inceptionYear: string | null;
    website: string | null;
  } | null;
  thumbnailUrl: string | null;
  wikipediaUrl: string | null;
  weather: LiveWeatherDTO | null;
  nearbySites: {
    pageId: number;
    title: string;
    distanceM: number;
    lat: number;
    lng: number;
    url: string;
    summary: string | null;
    thumbnailUrl: string | null;
  }[];
  mythology: {
    title: string;
    excerpt: string;
    sourceUrl: string;
  }[];
  sources: { name: string; url: string }[];
  generatedAt: string;
}

export interface OsmPolygonFeatureDTO {
  pts: [number, number][];
  height: number;
  kind: 'building' | 'landmark' | 'park' | 'water';
  name?: string;
}

export interface DistrictGeometryDTO {
  source: 'osm' | 'empty';
  radiusM: number;
  buildingCount: number;
  buildings: OsmPolygonFeatureDTO[];
  parks: OsmPolygonFeatureDTO[];
  water: OsmPolygonFeatureDTO[];
}

export interface DistrictEntryDTO {
  name: string;
  parent: string;
  country: string;
  region: 'Türkiye' | 'Europe' | 'MENA' | 'Asia' | 'Americas' | 'Africa' | 'Oceania';
  lat: number;
  lng: number;
  kind: 'province' | 'district' | 'city' | 'neighborhood';
}

export interface GlobalDirectoryStatsDTO {
  countries: number;
  states: number;
  cities: number;
  curatedHighlights: number;
  turkeyProvinceCount: number;
}

export interface GlobalCountryDTO {
  isoCode: string;
  name: string;
  flag: string;
  region: DistrictEntryDTO['region'];
  lat: number;
  lng: number;
  stateCount: number;
  cityCount: number;
}

export interface GlobalStateDTO {
  isoCode: string;
  countryCode: string;
  countryName: string;
  name: string;
  region: DistrictEntryDTO['region'];
  lat: number;
  lng: number;
  cityCount: number;
  thumbnailUrl?: string | null;
}

export interface GlobalCityDTO {
  id: string;
  name: string;
  stateName: string;
  stateCode: string;
  countryName: string;
  countryCode: string;
  countryFlag: string;
  region: DistrictEntryDTO['region'];
  lat: number;
  lng: number;
  kind: DistrictEntryDTO['kind'];
}

export interface GlobalPlaceHitDTO {
  name: string;
  displayName: string;
  district: string | null;
  city: string | null;
  country: string | null;
  latitude: number;
  longitude: number;
  type: string;
}

export interface ChronosSummaryDTO {
  figures: number;
  civilizations: number;
  epochs: number;
  monuments: number;
  cameras: number;
  countries: number;
  states: number;
  districts: number;
  moduleThumbs?: Record<string, string | null>;
  categoryThumbs?: Record<string, string | null>;
  topicThumbs?: Record<string, string | null>;
}

export interface ChronosEpochDTO {
  id: string;
  labelTr: string;
  labelEn: string;
  startYear: number;
  endYear: number;
  color: string;
  summaryTr: string;
  summaryEn: string;
  thumbnailUrl?: string | null;
}

export interface ChronosFigureDTO {
  id: string;
  name: string;
  role: string;
  civilization: string;
  region: string;
  birthYear: number;
  deathYear: number;
  summary: string;
  wikiTitle: string;
  isLiving?: boolean;
  thumbnailUrl?: string | null;
}

export interface WikiSearchHitDTO {
  title: string;
  snippet: string;
  url: string;
  lang: string;
  thumbnailUrl?: string | null;
}

export interface ChronosCivilizationDTO {
  id: string;
  name: string;
  region: string;
  startYear: number;
  endYear: number;
  capital: string;
  summary: string;
  wikiTitle: string;
  thumbnailUrl?: string | null;
}

export interface ChronosWikiDTO {
  title: string;
  extract: string;
  thumbnailUrl: string | null;
  url: string | null;
}

export interface WorldNewsItemDTO {
  id: string;
  title: string;
  link: string;
  source: string;
  region: 'Global' | 'Europe' | 'MENA' | 'Asia' | 'Americas' | 'Africa';
  publishedAt: string;
  summary: string;
  thumbnailUrl?: string | null;
}

const inFlightGets = new Map<string, Promise<unknown>>();

async function executeRequest<T>(path: string, init: RequestInit, attempt = 0): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('X-Requested-With', 'HeritageAR');
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }

  const res = await fetch(`/api/v1${path}`, {
    ...init,
    headers,
    credentials: 'include',
  });

  if (res.status === 429 && (init.method ?? 'GET').toUpperCase() === 'GET' && attempt < 1) {
    await new Promise((r) => setTimeout(r, 550));
    return executeRequest<T>(path, init, attempt + 1);
  }

  if (res.status === 204) return undefined as T;
  const text = await res.text();
  let data: Record<string, unknown> | null = null;
  if (text) {
    try {
      data = JSON.parse(text) as Record<string, unknown>;
    } catch {
      throw new ApiError(
        res.status || 502,
        'INVALID_RESPONSE',
        res.ok ? 'Server returned an unexpected non-JSON response.' : `Request failed (${res.status})`,
      );
    }
  }

  if (!res.ok) {
    const err = data?.error as { code?: string; message?: string; details?: Record<string, unknown> } | undefined;
    throw new ApiError(
      res.status,
      err?.code ?? 'INTERNAL_ERROR',
      err?.message ?? `Request failed (${res.status})`,
      err?.details,
    );
  }
  return data as T;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const method = (init.method ?? 'GET').toUpperCase();
  if (method !== 'GET' || init.signal) {
    return executeRequest<T>(path, init);
  }
  const key = `${path}|${inMemoryToken ? 'auth' : 'anon'}`;
  const existing = inFlightGets.get(key);
  if (existing) return existing as Promise<T>;
  const promise = executeRequest<T>(path, init).finally(() => {
    inFlightGets.delete(key);
  });
  inFlightGets.set(key, promise);
  return promise;
}

export const api = {
  // Health & Stats
  health: () =>
    request<{
      status: string;
      locations: number;
      authorizedCameras: number;
      arStudies: number;
      aiMode: string;
    }>('/health'),
  apkStatus: () =>
    request<{ available: boolean; downloadUrl: string | null; fileName: string }>('/app/apk-status'),

  // Auth
  bootstrapStatus: () => request<{ adminClaimed: boolean }>('/auth/bootstrap-status'),
  adminBootstrap: (body: { email: string; password: string; displayName?: string }) =>
    request<{ user: UserDTO; token: string }>('/auth/admin-bootstrap', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  register: (body: { email: string; password: string; displayName?: string; preferredLanguage?: Language }) =>
    request<{ user: UserDTO; token: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  login: (body: { email: string; password: string }) =>
    request<{ user: UserDTO; token: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  googleAuthStatus: () => request<{ enabled: boolean }>('/auth/google/status'),
  googleAuth: (body: { idToken: string }) =>
    request<{ user: UserDTO; token: string }>('/auth/google', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  logout: () => request<void>('/auth/logout', { method: 'POST' }),
  me: () => request<{ user: UserDTO }>('/auth/me'),
  updateProfile: (body: { displayName?: string; preferredLanguage?: Language }) =>
    request<{ user: UserDTO }>('/auth/me', { method: 'PATCH', body: JSON.stringify(body) }),
  changePassword: (body: { currentPassword: string; newPassword: string }) =>
    request<void>('/auth/change-password', { method: 'POST', body: JSON.stringify(body) }),
  forgotPassword: (email: string) =>
    request<{ message: string }>('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) }),
  devInbox: (email?: string) =>
    request<{ messages: { id: string; to: string; subject: string; resetToken: string; createdAt: string }[] }>(
      `/auth/dev-inbox${email ? `?email=${encodeURIComponent(email)}` : ''}`,
    ),
  resetPassword: (body: { token: string; newPassword: string }) =>
    request<void>('/auth/reset-password', { method: 'POST', body: JSON.stringify(body) }),
  exportMyData: () => request<Record<string, unknown>>('/auth/export'),
  deleteAccount: (password: string) =>
    request<void>('/auth/account', { method: 'DELETE', body: JSON.stringify({ password }) }),

  // Locations & Search
  listLocations: (params?: { city?: string; region?: string; category?: string; period?: string; lang?: Language }) => {
    const qs = new URLSearchParams();
    if (params?.city) qs.set('city', params.city);
    if (params?.region) qs.set('region', params.region);
    if (params?.category) qs.set('category', params.category);
    if (params?.period) qs.set('period', params.period);
    if (params?.lang) qs.set('lang', params.lang);
    qs.set('limit', '200');
    return request<{ items: LocationSummaryDTO[]; total: number }>(`/locations?${qs.toString()}`);
  },
  getCategories: () => request<{ categories: { slug: string; count: number }[] }>('/locations/categories'),
  getLocation: (slugOrId: string, lang: Language = 'en') =>
    request<LocationDetailDTO>(`/locations/${encodeURIComponent(slugOrId)}?lang=${lang}`),
  getNearbyLocations: (lat: number, lng: number, radiusKm = 10, lang: Language = 'en') =>
    request<{ items: LocationSummaryDTO[]; radiusKm: number }>(
      `/locations/nearby?lat=${lat}&lng=${lng}&radiusKm=${radiusKm}&lang=${lang}`,
    ),
  search: (q: string, params?: { city?: string; category?: string; period?: string; lang?: Language }) => {
    const qs = new URLSearchParams({ q });
    if (params?.city) qs.set('city', params.city);
    if (params?.category) qs.set('category', params.category);
    if (params?.period) qs.set('period', params.period);
    if (params?.lang) qs.set('lang', params.lang);
    return request<{
      results: {
        id: string;
        slug: string;
        name: string;
        officialName: string;
        city: string;
        country: string;
        category: string;
        matchedField: string;
        score: number;
        thumbnailUrl: string | null;
        verificationStatus: string;
      }[];
      total: number;
      tookMs: number;
    }>(`/search?${qs.toString()}`);
  },

  // Cameras
  listCameras: (category?: string) =>
    request<{ cameras: CameraDTO[]; total: number; policy: string }>(
      `/cameras${category ? `?category=${encodeURIComponent(category)}` : ''}`,
    ),
  nearbyCameras: (lat: number, lng: number, radiusKm = 1.5) =>
    request<{ cameras: CameraDTO[]; searchRadiusKm: number; message: string | null }>(
      `/cameras/nearby?lat=${lat}&lng=${lng}&radiusKm=${radiusKm}`,
    ),

  // Live Global District Scanner, Weather & Mythology Enrichment
  worldScan: (lat: number, lng: number, lang: Language = 'en') =>
    request<WorldPlaceDossierDTO>(`/world/scan?lat=${lat}&lng=${lng}&lang=${lang}`),
  worldResolve: (q: string, lang: Language = 'en') =>
    request<WorldPlaceDossierDTO>(`/world/resolve?q=${encodeURIComponent(q)}&lang=${lang}`),
  worldWeather: (lat: number, lng: number) =>
    request<{ weather: LiveWeatherDTO | null }>(`/world/weather?lat=${lat}&lng=${lng}`),
  worldEnrich: (title: string, lat: number, lng: number, lang: Language = 'en') =>
    request<{
      weather: LiveWeatherDTO | null;
      extendedHistory: string | null;
      thumbnailUrl: string | null;
      mythology: { title: string; excerpt: string; sourceUrl: string }[];
      nearbySites: { pageId: number; title: string; distanceM: number; lat: number; lng: number; url: string; summary: string | null; thumbnailUrl: string | null }[];
    }>(`/world/enrich?title=${encodeURIComponent(title)}&lat=${lat}&lng=${lng}&lang=${lang}`),
  worldStats: () => request<GlobalDirectoryStatsDTO>('/world/stats'),
  worldCountries: (params?: { region?: string; q?: string }) => {
    const qs = new URLSearchParams();
    if (params?.region) qs.set('region', params.region);
    if (params?.q) qs.set('q', params.q);
    return request<{ countries: GlobalCountryDTO[]; total: number }>(
      `/world/countries${qs.toString() ? `?${qs.toString()}` : ''}`,
    );
  },
  worldStates: (country: string, q?: string) => {
    const qs = new URLSearchParams({ country });
    if (q) qs.set('q', q);
    return request<{ states: GlobalStateDTO[]; total: number; country: string }>(
      `/world/states?${qs.toString()}`,
    );
  },
  worldCities: (params?: {
    country?: string;
    state?: string;
    region?: string;
    q?: string;
    limit?: number;
    offset?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params?.country) qs.set('country', params.country);
    if (params?.state) qs.set('state', params.state);
    if (params?.region) qs.set('region', params.region);
    if (params?.q) qs.set('q', params.q);
    if (params?.limit) qs.set('limit', String(params.limit));
    if (params?.offset) qs.set('offset', String(params.offset));
    return request<{ items: GlobalCityDTO[]; total: number; limit: number; offset: number }>(
      `/world/cities${qs.toString() ? `?${qs.toString()}` : ''}`,
    );
  },
  worldPlace: (id: string, lang: Language = 'tr') =>
    request<{
      place: GlobalCityDTO;
      nearby: (GlobalCityDTO & { distanceKm: number })[];
      curatedMatches: (LocationSummaryDTO & { distanceKm: number })[];
    }>(`/world/place/${encodeURIComponent(id)}?lang=${lang}`),
  worldNearby: (lat: number, lng: number, country?: string, lang: Language = 'tr') => {
    const qs = new URLSearchParams({ lat: String(lat), lng: String(lng), lang });
    if (country) qs.set('country', country);
    return request<{
      nearby: (GlobalCityDTO & { distanceKm: number })[];
      curatedMatches: (LocationSummaryDTO & { distanceKm: number })[];
    }>(`/world/nearby?${qs.toString()}`);
  },
  worldGeometry: (lat: number, lng: number) =>
    request<DistrictGeometryDTO>(`/world/geometry?lat=${lat.toFixed(5)}&lng=${lng.toFixed(5)}`),
  listDistricts: (params?: { region?: string; q?: string; limit?: number; offset?: number }) => {
    const qs = new URLSearchParams();
    if (params?.region) qs.set('region', params.region);
    if (params?.q) qs.set('q', params.q);
    if (params?.limit) qs.set('limit', String(params.limit));
    if (params?.offset) qs.set('offset', String(params.offset));
    return request<{
      districts: DistrictEntryDTO[];
      total: number;
      allTotal: number;
      countriesTotal: number;
      statesTotal: number;
      turkeyProvinceCount: number;
    }>(`/world/districts${qs.toString() ? `?${qs.toString()}` : ''}`);
  },
  worldSearch: (q: string, lang: Language = 'tr') =>
    request<{ results: GlobalPlaceHitDTO[]; total: number }>(
      `/world/search?q=${encodeURIComponent(q)}&lang=${lang}`,
    ),

  // Historical Atlas, Prime Research & Live World News
  chronosSummary: () => request<ChronosSummaryDTO>('/atlas/summary'),
  chronosFigures: (params?: { q?: string; region?: string; role?: string; epoch?: string; limit?: number; offset?: number }) => {
    const qs = new URLSearchParams();
    if (params?.q) qs.set('q', params.q);
    if (params?.region) qs.set('region', params.region);
    if (params?.role) qs.set('role', params.role);
    if (params?.epoch) qs.set('epoch', params.epoch);
    if (params?.limit) qs.set('limit', String(params.limit));
    if (params?.offset) qs.set('offset', String(params.offset));
    return request<{ items: ChronosFigureDTO[]; total: number; roles: string[]; regions: string[] }>(
      `/figures${qs.toString() ? `?${qs.toString()}` : ''}`,
    );
  },
  chronosCivilizations: (params?: { q?: string; region?: string; epoch?: string; limit?: number; offset?: number }) => {
    const qs = new URLSearchParams();
    if (params?.q) qs.set('q', params.q);
    if (params?.region) qs.set('region', params.region);
    if (params?.epoch) qs.set('epoch', params.epoch);
    if (params?.limit) qs.set('limit', String(params.limit));
    if (params?.offset) qs.set('offset', String(params.offset));
    return request<{ items: ChronosCivilizationDTO[]; total: number; regions: string[] }>(
      `/civilizations${qs.toString() ? `?${qs.toString()}` : ''}`,
    );
  },
  chronosTimeline: (year: number) =>
    request<{
      year: number;
      epoch: ChronosEpochDTO;
      epochs: ChronosEpochDTO[];
      civilizations: ChronosCivilizationDTO[];
      civilizationsTotal: number;
      figures: ChronosFigureDTO[];
      figuresTotal: number;
    }>(`/timeline?year=${Math.round(year)}`),
  chronosWiki: (title: string, lang: Language = 'tr') =>
    request<{ article: ChronosWikiDTO | null }>(
      `/wiki/summary?title=${encodeURIComponent(title)}&lang=${lang}`,
    ),
  wikiSearch: (q: string, lang: Language = 'tr', limit = 10) =>
    request<{ items: WikiSearchHitDTO[]; total: number }>(
      `/wiki/search?q=${encodeURIComponent(q)}&lang=${lang}&limit=${limit}`,
    ),
  primeResearch: (q: string, lang: Language = 'tr') =>
    request<{
      query: string;
      lang: string;
      tookMs: number;
      wikiPrimary: (ChronosWikiDTO & { lang?: string }) | null;
      wikiRelated: WikiSearchHitDTO[];
      figures: ChronosFigureDTO[];
      figuresTotal: number;
      civilizations: ChronosCivilizationDTO[];
      civilizationsTotal: number;
      monuments: LocationSummaryDTO[];
      districts: GlobalCityDTO[];
      districtsTotal: number;
      cameras: CameraDTO[];
    }>(`/research?q=${encodeURIComponent(q)}&lang=${lang}`),
  monitorNews: (params?: { q?: string; region?: string; lang?: Language }) => {
    const qs = new URLSearchParams();
    if (params?.q) qs.set('q', params.q);
    if (params?.region) qs.set('region', params.region);
    if (params?.lang) qs.set('lang', params.lang);
    return request<{ items: WorldNewsItemDTO[]; total: number; sources: string[]; cachedAt: string }>(
      `/news${qs.toString() ? `?${qs.toString()}` : ''}`,
    );
  },
  worldProvinces: (params?: { region?: string; country?: string; q?: string; limit?: number; offset?: number }) => {
    const qs = new URLSearchParams();
    if (params?.region) qs.set('region', params.region);
    if (params?.country) qs.set('country', params.country);
    if (params?.q) qs.set('q', params.q);
    if (params?.limit) qs.set('limit', String(params.limit));
    if (params?.offset) qs.set('offset', String(params.offset));
    return request<{ items: GlobalStateDTO[]; total: number; limit: number; offset: number }>(
      `/world/provinces${qs.toString() ? `?${qs.toString()}` : ''}`,
    );
  },
  atlasEpochs: () =>
    request<{
      epochs: (ChronosEpochDTO & { figuresCount: number; civilizationsCount: number; monumentsCount: number })[];
    }>('/atlas/epochs'),
  exploreTopicCategory: (slug: string, lang: Language, q?: string) => {
    const qs = new URLSearchParams({ slug, lang });
    if (q && q.trim().length >= 2) qs.set('q', q.trim());
    return request<{ slug: string; lang: string; query: string; items: WikiSearchHitDTO[]; total: number }>(
      `/categories/explore?${qs.toString()}`,
    );
  },

  // Assistant & Photorealistic Media
  assistantModels: () =>
    request<{
      models: {
        id: string;
        label: string;
        provider: string;
        tier: 'keyless' | 'hf-router' | 'local';
        available: boolean;
        description: string;
      }[];
      groundedDate: string;
    }>('/assistant/models'),
  askAssistant: (body: {
    locationId?: string | null;
    question: string;
    language?: Language;
    model?: string;
    webSearch?: boolean;
    history?: { role: 'user' | 'assistant'; content: string }[];
  }) =>
    request<AssistantAnswerDTO>('/assistant/ask', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  websiteThumbs: () =>
    request<{ thumbs: Record<string, string> }>('/websites/thumbs'),
  resolvePhoto: (q: string) =>
    request<{ url: string | null }>(`/media/photo?q=${encodeURIComponent(q)}`),

  // Quests, Quizzes, Bookmarks, Notifications
  listQuests: () => request<{ quests: QuestDTO[] }>('/quests'),
  advanceQuest: (questId: string, stepIndex: number) =>
    request<{ questId: string; status: string; completedSteps: number[]; completedAt: string | null }>(
      `/quests/${encodeURIComponent(questId)}/progress`,
      { method: 'POST', body: JSON.stringify({ stepIndex }) },
    ),
  listQuizzes: () => request<{ quizzes: QuizSummaryDTO[] }>('/quizzes'),
  getQuiz: (id: string) => request<QuizDetailDTO>(`/quizzes/${encodeURIComponent(id)}`),
  submitQuiz: (id: string, answers: number[]) =>
    request<QuizResultDTO>(`/quizzes/${encodeURIComponent(id)}/submit`, {
      method: 'POST',
      body: JSON.stringify({ answers }),
    }),
  listBookmarks: (lang: Language = 'en') =>
    request<{ bookmarks: { id: string; createdAt: string; location: LocationSummaryDTO }[] }>(
      `/me/bookmarks?lang=${lang}`,
    ),
  addBookmark: (locationId: string) =>
    request<{ ok: boolean }>('/me/bookmarks', { method: 'POST', body: JSON.stringify({ locationId }) }),
  removeBookmark: (locationId: string) =>
    request<void>(`/me/bookmarks/${encodeURIComponent(locationId)}`, { method: 'DELETE' }),
  listAchievements: () => request<{ achievements: AchievementDTO[] }>('/achievements'),
  listNotifications: () => request<{ notifications: NotificationDTO[] }>('/notifications'),
  readNotification: (id: string) =>
    request<void>(`/notifications/${encodeURIComponent(id)}/read`, { method: 'POST' }),
  readAllNotifications: () => request<void>('/notifications/read-all', { method: 'POST' }),

  // Submissions
  createSubmission: (body: {
    locationId?: string | null;
    type: string;
    title: string;
    description: string;
    sourceUrl?: string;
    sourceName?: string;
    rightsConfirmed: true;
  }) =>
    request<{ submission: SubmissionDTO }>('/submissions', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  mySubmissions: () => request<{ submissions: SubmissionDTO[] }>('/submissions/mine'),

  // Admin
  adminStats: () => request<Record<string, number>>('/admin/stats'),
  adminLocations: () => request<{ items: LocationSummaryDTO[] }>('/admin/locations'),
  adminCreateLocation: (body: Record<string, unknown>) =>
    request<{ location: LocationSummaryDTO }>('/admin/locations', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  adminQuarantineLocation: (id: string) =>
    request<void>(`/admin/locations/${encodeURIComponent(id)}/quarantine`, { method: 'POST' }),
  adminRestoreLocation: (id: string) =>
    request<void>(`/admin/locations/${encodeURIComponent(id)}/restore`, { method: 'POST' }),
  adminCameras: () =>
    request<{
      cameras: (CameraDTO & { active: boolean; verificationNotes: string; verifiedBy: string | null })[];
    }>('/admin/cameras'),
  adminCreateCamera: (body: Record<string, unknown>) =>
    request<{ id: string; authorizationState: string }>('/admin/cameras', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  adminAuthorizeCamera: (id: string, authorizationState: string, notes: string) =>
    request<{ id: string; authorizationState: string; lastVerifiedAt: string }>(
      `/admin/cameras/${encodeURIComponent(id)}/authorization`,
      { method: 'PATCH', body: JSON.stringify({ authorizationState, notes }) },
    ),
  adminCheckCamera: (id: string) =>
    request<{ status: string; httpStatus: number | null; latencyMs: number; note: string }>(
      `/admin/cameras/${encodeURIComponent(id)}/check`,
      { method: 'POST' },
    ),
  adminRetireCamera: (id: string) =>
    request<void>(`/admin/cameras/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  adminCameraHealth: (id: string) =>
    request<{
      history: {
        id: string;
        checkedAt: string;
        status: string;
        httpStatus: number | null;
        latencyMs: number;
        note: string;
      }[];
    }>(`/admin/cameras/${encodeURIComponent(id)}/health`),
  adminAr: () => request<{ models: ArModelDTO[]; experiences: ArExperienceDTO[] }>('/admin/ar'),
  adminCreateModel: (body: Record<string, unknown>) =>
    request<{ model: ArModelDTO }>('/admin/models', { method: 'POST', body: JSON.stringify(body) }),
  adminCreateArExperience: (locationId: string, body: Record<string, unknown>) =>
    request<{ experience: ArExperienceDTO }>(
      `/admin/locations/${encodeURIComponent(locationId)}/ar-experiences`,
      { method: 'POST', body: JSON.stringify(body) },
    ),
  adminSubmissions: (status?: string) =>
    request<{ submissions: SubmissionDTO[] }>(
      `/admin/submissions${status ? `?status=${encodeURIComponent(status)}` : ''}`,
    ),
  adminModerateSubmission: (id: string, decision: string, reviewNotes: string) =>
    request<{ id: string; status: string }>(
      `/admin/submissions/${encodeURIComponent(id)}/moderate`,
      { method: 'POST', body: JSON.stringify({ decision, reviewNotes }) },
    ),
  adminPromoteSubmission: (id: string, target: 'claim' | 'event', startYear?: number | null) =>
    request<{ id: string; promotedTo: string }>(
      `/admin/submissions/${encodeURIComponent(id)}/promote`,
      { method: 'POST', body: JSON.stringify({ target, startYear }) },
    ),
  adminAuditLogs: (params?: { limit?: number; offset?: number; action?: string }) => {
    const qs = new URLSearchParams();
    if (params?.limit) qs.set('limit', String(params.limit));
    if (params?.offset) qs.set('offset', String(params.offset));
    if (params?.action) qs.set('action', params.action);
    return request<{ total: number; logs: AuditLogDTO[] }>(`/admin/audit-logs?${qs.toString()}`);
  },
  adminUsers: () => request<{ users: UserDTO[] }>('/admin/users'),
  adminSetUserRole: (id: string, role: Role) =>
    request<void>(`/admin/users/${encodeURIComponent(id)}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    }),
  translateTexts: (texts: string[], targetLang: Language) =>
    request<{ translations: Record<string, string>; missing: string[] }>('/translate', {
      method: 'POST',
      body: JSON.stringify({ texts, targetLang }),
    }),
  getSubjectEssay: (query: string, lang: Language) =>
    request<{ article: { title: string; extract: string; url: string | null; lang: string } | null }>(
      `/subject-essay?q=${encodeURIComponent(query)}&lang=${encodeURIComponent(lang)}`,
    ),
};
