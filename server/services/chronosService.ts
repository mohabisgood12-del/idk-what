import fs from 'node:fs';
import path from 'node:path';
import { CHRONOS_EPOCHS, type ChronosEpochDTO } from '../data/chronosEpochs.ts';
import { CHRONOS_CIVILIZATIONS, type ChronosCivilizationDTO, type ChronosRegion } from '../data/chronosCivilizations.ts';
import { CHRONOS_FIGURES, type ChronosFigureDTO, type ChronosFigureRole } from '../data/chronosFigures.ts';
import { assertSafeExternalUrl } from '../lib/security.ts';
import { listGlobalCities } from './globalDirectory.ts';
import { getGoogleNewsRssUrl, getWikiLang } from './localization.ts';
import type { AppStore } from '../store.ts';
import type { CameraDTO, Language, LocationSummaryDTO } from '../../shared/contracts.ts';

export interface WikiDeepDiveDTO {
  title: string;
  extract: string;
  thumbnailUrl: string | null;
  url: string | null;
  lang?: string;
}

export interface WikiSearchHitDTO {
  title: string;
  snippet: string;
  url: string;
  lang: string;
  thumbnailUrl?: string | null;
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

export function dedupeThumbnails<T extends { thumbnailUrl?: string | null }>(
  items: T[],
  usedUrls: Set<string> = new Set(),
): T[] {
  return items.map((item) => {
    const raw = item.thumbnailUrl?.trim();
    if (!raw) return item;
    if (usedUrls.has(raw)) {
      return { ...item, thumbnailUrl: null };
    }
    usedUrls.add(raw);
    return item;
  });
}

export interface PrimeResearchResultDTO {
  query: string;
  lang: string;
  tookMs: number;
  wikiPrimary: WikiDeepDiveDTO | null;
  wikiRelated: WikiSearchHitDTO[];
  figures: ChronosFigureDTO[];
  figuresTotal: number;
  civilizations: ChronosCivilizationDTO[];
  civilizationsTotal: number;
  monuments: LocationSummaryDTO[];
  districts: ReturnType<typeof listGlobalCities>['items'];
  districtsTotal: number;
  cameras: CameraDTO[];
}

const wikiCache = new Map<string, { at: number; data: WikiDeepDiveDTO | null }>();
const wikiSearchCache = new Map<string, { at: number; items: WikiSearchHitDTO[] }>();
const wikiThumbCache = new Map<string, { at: number; url: string | null }>();
const WIKI_TTL_MS = 30 * 60 * 1000;
const WIKI_THUMB_TTL_MS = 60 * 60 * 1000;
const WIKI_CACHE_MAX = 1000;
const WIKI_THUMB_CACHE_MAX = 6000;

const newsCacheByLang = new Map<string, { at: number; items: WorldNewsItemDTO[]; sources: string[] }>();
const NEWS_TTL_MS = 10 * 60 * 1000;

function foldText(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ş/g, 's')
    .replace(/ç/g, 'c')
    .replace(/ö/g, 'o')
    .replace(/ü/g, 'u');
}

function setBoundedCache<T>(map: Map<string, T>, key: string, value: T) {
  if (map.size >= WIKI_CACHE_MAX) {
    const oldest = map.keys().next().value;
    if (oldest !== undefined) map.delete(oldest);
  }
  map.set(key, value);
}

// ===== 15,000+ HISTORICAL FIGURES (MIT Pantheon 2025 + Curated Rich Dossiers) =====
type PantheonTuple = [string, string, string, string, number, number, string, string];

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[’'`]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
}

function loadMergedFigures(): { list: ChronosFigureDTO[]; searchKeys: string[]; roles: string[]; regions: string[] } {
  const seen = new Set<string>();
  const list: ChronosFigureDTO[] = [];

  // Put curated rich entries first so they take priority on name/wiki collisions
  for (const f of CHRONOS_FIGURES) {
    const k = foldText(f.name);
    const wk = foldText(f.wikiTitle.replace(/_/g, ' '));
    seen.add(k);
    seen.add(wk);
    list.push({
      ...f,
      isLiving: f.deathYear >= 2026,
    });
  }

  // Load 15,000 real MIT Pantheon 2025 historical figures
  const candidates = [
    path.resolve(process.cwd(), 'server/data/pantheonFigures.json'),
    path.resolve(process.cwd(), '../server/data/pantheonFigures.json'),
  ];
  const filePath = candidates.find((p) => fs.existsSync(p));
  if (filePath) {
    try {
      const raw = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as PantheonTuple[];
      for (let i = 0; i < raw.length; i += 1) {
        const [name, role, civ, region, birthYear, deathYear, slug, occ] = raw[i];
        const k = foldText(name);
        const wk = foldText((slug || name).replace(/_/g, ' '));
        if (seen.has(k) || seen.has(wk)) continue;
        seen.add(k);
        seen.add(wk);
        const isLiving = deathYear >= 2026;
        const lifeSpan = birthYear < 0 ? `${Math.abs(birthYear)} BCE` : `${birthYear}`;
        list.push({
          id: `p-${i + 1}-${slugify(name)}`,
          name,
          role: role || 'Historical Figure',
          civilization: civ || region,
          region: (region as ChronosRegion | 'Global') || 'Global',
          birthYear,
          deathYear,
          isLiving,
          summary: isLiving
            ? `${occ || role} from ${civ || region}, born ${lifeSpan}.`
            : `${occ || role} from ${civ || region} (${lifeSpan}–${deathYear < 0 ? `${Math.abs(deathYear)} BCE` : deathYear}).`,
          wikiTitle: (slug || name).replace(/_/g, ' '),
        });
      }
    } catch {
      // Fallback cleanly to curated figures if JSON missing or malformed
    }
  }

  const searchKeys = list.map((f) => foldText(`${f.name} ${f.civilization} ${f.role} ${f.region} ${f.summary}`));
  const roleCounts = new Map<string, number>();
  const regionSet = new Set<string>();
  for (const f of list) {
    roleCounts.set(f.role, (roleCounts.get(f.role) ?? 0) + 1);
    regionSet.add(f.region);
  }
  const roles = [...roleCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 18)
    .map(([r]) => r);
  const regions = [...regionSet];

  return { list, searchKeys, roles, regions };
}

const FIGURES_INDEX = loadMergedFigures();

type RawCivTuple = [string, ChronosRegion, number, number, string, string, string?];

function loadMergedCivilizations(): {
  list: ChronosCivilizationDTO[];
  searchKeys: string[];
  regions: ChronosRegion[];
} {
  const seen = new Set<string>();
  const list: ChronosCivilizationDTO[] = [];

  for (const c of CHRONOS_CIVILIZATIONS) {
    seen.add(foldText(c.name));
    seen.add(foldText(c.wikiTitle.replace(/_/g, ' ')));
    list.push(c);
  }

  const candidates = [
    path.resolve(process.cwd(), 'server/data/worldCivilizations.json'),
    path.resolve(process.cwd(), '../server/data/worldCivilizations.json'),
  ];
  const filePath = candidates.find((p) => fs.existsSync(p));
  if (filePath) {
    try {
      const raw = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as RawCivTuple[];
      for (let i = 0; i < raw.length; i += 1) {
        const [name, region, startYear, endYear, capital, summary, wikiTitle] = raw[i];
        const fk = foldText(name);
        if (!fk || seen.has(fk)) continue;
        seen.add(fk);
        list.push({
          id: `wc-${i + 1}-${slugify(name)}`,
          name,
          region,
          startYear,
          endYear,
          capital,
          summary,
          wikiTitle: (wikiTitle || name).replace(/_/g, ' '),
        });
      }
    } catch {
      // Fallback cleanly to curated civilizations if JSON missing or malformed
    }
  }

  const searchKeys = list.map((c) => foldText(`${c.name} ${c.capital} ${c.region} ${c.summary}`));
  const regions = [...new Set(list.map((c) => c.region))];
  return { list, searchKeys, regions };
}

const CIVS_INDEX = loadMergedCivilizations();

function yearMatchesEpoch(startYear: number, endYear: number, epoch: ChronosEpochDTO): boolean {
  return startYear <= epoch.endYear && endYear >= epoch.startYear;
}

export function listChronosEpochs(): ChronosEpochDTO[] {
  return CHRONOS_EPOCHS;
}

export function getFiguresTotalCount(): number {
  return FIGURES_INDEX.list.length;
}

export function getChronosFigures(params: {
  q?: string;
  region?: string;
  role?: string;
  epoch?: string;
  limit?: number;
  offset?: number;
}): { items: ChronosFigureDTO[]; total: number; roles: ChronosFigureRole[]; regions: (ChronosRegion | 'Global')[] } {
  const qFold = params.q ? foldText(params.q.trim()) : '';
  const terms = qFold ? qFold.split(/\s+/).filter(Boolean) : [];
  const epochObj = params.epoch ? CHRONOS_EPOCHS.find((e) => e.id === params.epoch) : undefined;
  const regionFilter = params.region && params.region !== 'ALL' ? params.region : null;
  const roleFilter = params.role && params.role !== 'ALL' ? params.role : null;

  const limit = Math.min(Math.max(params.limit ?? 60, 1), 500);
  const offset = Math.max(params.offset ?? 0, 0);

  // Fast single-pass scan over pre-folded search keys (< 4ms for 15,000+ entries)
  const list = FIGURES_INDEX.list;
  const keys = FIGURES_INDEX.searchKeys;
  const exactHits: ChronosFigureDTO[] = [];
  const restHits: ChronosFigureDTO[] = [];
  let total = 0;

  for (let i = 0; i < list.length; i += 1) {
    const f = list[i];
    if (regionFilter && f.region !== regionFilter) continue;
    if (roleFilter && f.role !== roleFilter) continue;
    if (epochObj && !yearMatchesEpoch(f.birthYear, f.deathYear, epochObj)) continue;
    if (terms.length > 0) {
      const hay = keys[i];
      let ok = true;
      for (let t = 0; t < terms.length; t += 1) {
        if (!hay.includes(terms[t])) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      total += 1;
      if (foldText(f.name).startsWith(qFold)) {
        exactHits.push(f);
      } else if (restHits.length < offset + limit + 60) {
        restHits.push(f);
      }
    } else {
      if (total >= offset && restHits.length < limit) {
        restHits.push(f);
      }
      total += 1;
    }
  }

  const items = terms.length > 0 ? [...exactHits, ...restHits].slice(offset, offset + limit) : restHits;

  return {
    items,
    total,
    roles: FIGURES_INDEX.roles,
    regions: FIGURES_INDEX.regions as (ChronosRegion | 'Global')[],
  };
}

export function getChronosCivilizations(params: {
  q?: string;
  region?: string;
  epoch?: string;
  limit?: number;
  offset?: number;
}): { items: ChronosCivilizationDTO[]; total: number; regions: ChronosRegion[] } {
  const qFold = params.q ? foldText(params.q.trim()) : '';
  const terms = qFold ? qFold.split(/\s+/).filter(Boolean) : [];
  const epochObj = params.epoch ? CHRONOS_EPOCHS.find((e) => e.id === params.epoch) : undefined;
  const regionFilter = params.region && params.region !== 'ALL' ? params.region : null;

  const limit = Math.min(Math.max(params.limit ?? 120, 1), 400);
  const offset = Math.max(params.offset ?? 0, 0);

  const list = CIVS_INDEX.list;
  const keys = CIVS_INDEX.searchKeys;
  const exactHits: ChronosCivilizationDTO[] = [];
  const restHits: ChronosCivilizationDTO[] = [];
  let total = 0;

  for (let i = 0; i < list.length; i += 1) {
    const c = list[i];
    if (regionFilter && c.region !== regionFilter) continue;
    if (epochObj && !yearMatchesEpoch(c.startYear, c.endYear, epochObj)) continue;
    if (terms.length > 0) {
      const hay = keys[i];
      let ok = true;
      for (let t = 0; t < terms.length; t += 1) {
        if (!hay.includes(terms[t])) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      total += 1;
      if (foldText(c.name).startsWith(qFold)) {
        exactHits.push(c);
      } else if (restHits.length < offset + limit + 60) {
        restHits.push(c);
      }
    } else {
      if (total >= offset && restHits.length < limit) {
        restHits.push(c);
      }
      total += 1;
    }
  }

  const items = terms.length > 0 ? [...exactHits, ...restHits].slice(offset, offset + limit) : restHits;

  return {
    items,
    total,
    regions: CIVS_INDEX.regions,
  };
}

export function getTimelineSnapshot(year: number) {
  const safeYear = Math.max(-15000, Math.min(2026, Math.round(year)));
  const activeEpoch =
    CHRONOS_EPOCHS.find((e) => safeYear >= e.startYear && safeYear <= e.endYear) ?? CHRONOS_EPOCHS[0];
  const activeCivilizations: ChronosCivilizationDTO[] = [];
  let civilizationsTotal = 0;
  for (const c of CIVS_INDEX.list) {
    if (safeYear >= c.startYear && safeYear <= c.endYear) {
      civilizationsTotal += 1;
      if (activeCivilizations.length < 150) activeCivilizations.push(c);
    }
  }
  const activeFigures: ChronosFigureDTO[] = [];
  let figuresTotal = 0;
  for (const f of FIGURES_INDEX.list) {
    if (safeYear >= f.birthYear - 15 && safeYear <= f.deathYear + 15) {
      figuresTotal += 1;
      if (activeFigures.length < 120) activeFigures.push(f);
    }
  }
  return {
    year: safeYear,
    epoch: activeEpoch,
    epochs: CHRONOS_EPOCHS,
    civilizations: activeCivilizations,
    civilizationsTotal,
    figures: activeFigures,
    figuresTotal,
  };
}

// ===== FAST LIVE WIKIPEDIA SEARCH + SUMMARY FALLBACK =====
const WIKI_UA = 'HeritageAR-GlobalAtlas/2.0 (https://heritagear.local)';

function stripHtmlTags(raw: string): string {
  return raw
    .replace(/<[^>]+>/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&#0?39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function searchWikiLive(
  query: string,
  lang: string = 'tr',
  limit = 8,
): Promise<WikiSearchHitDTO[]> {
  const clean = query.trim().slice(0, 140);
  if (clean.length < 2) return [];
  const wikiLang = getWikiLang(lang);
  const cacheKey = `ws:${wikiLang}:${limit}:${clean.toLowerCase()}`;
  const cached = wikiSearchCache.get(cacheKey);
  if (cached && Date.now() - cached.at < WIKI_TTL_MS) return cached.items;

  const queryLang = async (l: string): Promise<WikiSearchHitDTO[]> => {
    try {
      const url =
        `https://${l}.wikipedia.org/w/api.php?action=query&list=search` +
        `&srsearch=${encodeURIComponent(clean)}&srlimit=${limit}&format=json&origin=*`;
      const res = await fetch(url, {
        headers: { 'User-Agent': WIKI_UA, Accept: 'application/json' },
        signal: AbortSignal.timeout(3000),
      });
      if (!res.ok) return [];
      const json = (await res.json()) as {
        query?: { search?: { title: string; snippet?: string }[] };
      };
      return (json.query?.search ?? []).map((s) => ({
        title: s.title,
        snippet: stripHtmlTags(s.snippet ?? ''),
        url: `https://${l}.wikipedia.org/wiki/${encodeURIComponent(s.title.replace(/\s+/g, '_'))}`,
        lang: l,
      }));
    } catch {
      return [];
    }
  };

  // Run primary + English in parallel if primary isn't English for instant fallback speed
  let items: WikiSearchHitDTO[];
  if (wikiLang === 'en') {
    items = await queryLang('en');
  } else {
    const [primary, enHits] = await Promise.all([queryLang(wikiLang), queryLang('en')]);
    const seenTitles = new Set(primary.map((h) => h.title.toLowerCase()));
    items = [...primary];
    for (const h of enHits) {
      if (items.length >= limit) break;
      if (!seenTitles.has(h.title.toLowerCase())) {
        items.push(h);
        seenTitles.add(h.title.toLowerCase());
      }
    }
  }

  // Enrich search hits with thumbnails grouped by wiki language
  const enTitles = items.filter((i) => i.lang === 'en').map((i) => i.title);
  const localTitles = items.filter((i) => i.lang !== 'en').map((i) => i.title);
  const [enThumbs, localThumbs] = await Promise.all([
    resolveWikiThumbnailsBatch(enTitles, 'en'),
    resolveWikiThumbnailsBatch(localTitles, wikiLang),
  ]);
  items = dedupeThumbnails(
    items.map((h) => ({
      ...h,
      thumbnailUrl: (h.lang === 'en' ? enThumbs.get(h.title) : localThumbs.get(h.title)) ?? null,
    })),
  );

  setBoundedCache(wikiSearchCache, cacheKey, { at: Date.now(), items });
  return items;
}

export async function resolveWikiThumbnailsBatch(
  titles: string[],
  lang = 'en',
): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  const cleanList = [...new Set(titles.map((t) => t.trim()).filter((t) => t.length >= 2))];
  if (cleanList.length === 0) return result;

  const wikiLang = getWikiLang(lang);
  const now = Date.now();
  const missing: string[] = [];

  for (const t of cleanList) {
    const key = `${wikiLang}:${t.toLowerCase()}`;
    const hit = wikiThumbCache.get(key);
    if (hit && now - hit.at < WIKI_THUMB_TTL_MS) {
      if (hit.url) result.set(t, hit.url);
    } else {
      missing.push(t);
    }
  }

  if (missing.length === 0 || process.env.NODE_ENV === 'test') {
    return result;
  }

  const chunks: string[][] = [];
  for (let i = 0; i < missing.length; i += 45) {
    chunks.push(missing.slice(i, i + 45));
  }

  await Promise.allSettled(
    chunks.map(async (chunk) => {
      try {
        const url =
          `https://${wikiLang}.wikipedia.org/w/api.php?action=query&prop=pageimages&piprop=thumbnail` +
          `&pithumbsize=480&pilicense=any&redirects=1&format=json&origin=*&titles=${encodeURIComponent(chunk.join('|'))}`;
        const res = await fetch(url, {
          headers: { 'User-Agent': WIKI_UA, Accept: 'application/json' },
          signal: AbortSignal.timeout(2200),
        });
        if (!res.ok) return;
        const json = (await res.json()) as {
          query?: {
            normalized?: { from: string; to: string }[];
            redirects?: { from: string; to: string }[];
            pages?: Record<string, { title?: string; thumbnail?: { source?: string } }>;
          };
        };

        const normMap = new Map<string, string>();
        for (const n of json.query?.normalized ?? []) normMap.set(n.from, n.to);
        const redirMap = new Map<string, string>();
        for (const r of json.query?.redirects ?? []) redirMap.set(r.from, r.to);

        const titleToThumb = new Map<string, string>();
        for (const page of Object.values(json.query?.pages ?? {})) {
          if (page.title && page.thumbnail?.source) {
            titleToThumb.set(page.title, page.thumbnail.source);
          }
        }

        for (const orig of chunk) {
          let cur = normMap.get(orig) ?? orig;
          for (let step = 0; step < 3; step += 1) {
            const next = redirMap.get(cur);
            if (!next) break;
            cur = next;
          }
          const src = titleToThumb.get(cur) ?? titleToThumb.get(orig) ?? null;
          if (wikiThumbCache.size >= WIKI_THUMB_CACHE_MAX) {
            const oldest = wikiThumbCache.keys().next().value;
            if (oldest !== undefined) wikiThumbCache.delete(oldest);
          }
          wikiThumbCache.set(`${wikiLang}:${orig.toLowerCase()}`, { at: Date.now(), url: src });
          if (src) result.set(orig, src);
        }
      } catch {
        // Ignore transient Wikimedia network timeouts; client gracefully uses domain artwork
      }
    }),
  );

  return result;
}

export async function fetchChronosWikiSummary(title: string, lang: string = 'tr'): Promise<WikiDeepDiveDTO | null> {
  const cleanTitle = title.trim();
  if (!cleanTitle) return null;
  const wikiLang = getWikiLang(lang);
  const cacheKey = `${wikiLang}:${cleanTitle.toLowerCase()}`;
  const cached = wikiCache.get(cacheKey);
  if (cached && Date.now() - cached.at < WIKI_TTL_MS) return cached.data;

  const tryLang = async (l: string, t: string): Promise<WikiDeepDiveDTO | null> => {
    try {
      const apiUrl = `https://${l}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(t.replace(/\s+/g, '_'))}`;
      const res = await fetch(apiUrl, {
        headers: { 'User-Agent': WIKI_UA, Accept: 'application/json' },
        signal: AbortSignal.timeout(3000),
      });
      if (!res.ok) return null;
      const json = (await res.json()) as {
        type?: string;
        title?: string;
        extract?: string;
        thumbnail?: { source?: string };
        originalimage?: { source?: string };
        content_urls?: { desktop?: { page?: string } };
      };
      if (!json.extract || json.type === 'disambiguation') return null;
      return {
        title: json.title ?? t,
        extract: json.extract,
        thumbnailUrl: json.originalimage?.source ?? json.thumbnail?.source ?? null,
        url: json.content_urls?.desktop?.page ?? null,
        lang: l,
      };
    } catch {
      return null;
    }
  };

  // Race primary + English summary in parallel for snappy response times
  let data: WikiDeepDiveDTO | null = null;
  if (wikiLang === 'en') {
    data = await tryLang('en', cleanTitle);
  } else {
    const [primary, fallbackEn] = await Promise.all([
      tryLang(wikiLang, cleanTitle),
      tryLang('en', cleanTitle),
    ]);
    data = primary ?? fallbackEn;
  }

  // Smart search fallback if exact title didn't resolve
  if (!data) {
    const hits = await searchWikiLive(cleanTitle, wikiLang, 3);
    if (hits.length > 0) {
      data = await tryLang(hits[0].lang, hits[0].title);
    }
  }

  setBoundedCache(wikiCache, cacheKey, { at: Date.now(), data });
  return data;
}

// ===== PRIME UNIVERSAL RESEARCH AGGREGATOR =====
export async function runPrimeResearch(
  rawQuery: string,
  lang: Language,
  store: AppStore,
): Promise<PrimeResearchResultDTO> {
  const started = Date.now();
  const q = rawQuery.trim().slice(0, 140);
  const qFold = foldText(q);

  // Instant in-memory matches (< 5ms total)
  const figRes = getChronosFigures({ q, limit: 24 });
  const civRes = getChronosCivilizations({ q, limit: 18 });
  const cityRes = listGlobalCities({ q, limit: 12 });
  const monumentSearch = store.searchLocations(q, {}, lang);
  const monuments = monumentSearch.results.slice(0, 12).map((r) => {
    const loc = store.locations.get(r.id)!;
    return store.getLocationSummary(loc, lang);
  });
  const cameras = store
    .getPublicCameras()
    .filter((c) => foldText(`${c.name} ${c.publisher} ${c.category}`).includes(qFold))
    .slice(0, 12);

  // Live Wikipedia full lookup + related articles + batch thumbnails in parallel
  const figTitles = figRes.items.map((f) => f.wikiTitle || f.name);
  const civTitles = civRes.items.map((c) => c.wikiTitle || c.name);
  const monumentThumbPairs = monuments
    .filter((m) => !m.thumbnailUrl)
    .map((m) => {
      const loc = store.locations.get(m.id);
      const wikiPart = loc?.wikipediaUrl?.split('/wiki/')[1];
      const title = wikiPart ? decodeURIComponent(wikiPart).replace(/_/g, ' ') : m.officialName;
      return { id: m.id, title };
    });

  const [wikiPrimary, wikiRelated, batchThumbs] = await Promise.all([
    fetchChronosWikiSummary(q, lang),
    searchWikiLive(q, lang, 10),
    resolveWikiThumbnailsBatch(
      [...figTitles, ...civTitles, ...monumentThumbPairs.map((p) => p.title)],
      'en',
    ),
  ]);

  const usedUrls = new Set<string>();
  if (wikiPrimary?.thumbnailUrl) {
    usedUrls.add(wikiPrimary.thumbnailUrl.trim());
  }

  const enrichedFigures = dedupeThumbnails(
    figRes.items.map((f) => ({
      ...f,
      thumbnailUrl: f.thumbnailUrl ?? batchThumbs.get((f.wikiTitle || f.name).trim()) ?? null,
    })),
    usedUrls,
  );
  const enrichedCivs = dedupeThumbnails(
    civRes.items.map((c) => ({
      ...c,
      thumbnailUrl: c.thumbnailUrl ?? batchThumbs.get((c.wikiTitle || c.name).trim()) ?? null,
    })),
    usedUrls,
  );
  const enrichedMonuments = dedupeThumbnails(
    monuments.map((m) => {
      if (m.thumbnailUrl) return m;
      const pair = monumentThumbPairs.find((p) => p.id === m.id);
      const resolved = pair ? batchThumbs.get(pair.title.trim()) ?? null : null;
      if (resolved) {
        const loc = store.locations.get(m.id);
        if (loc) loc.thumbnailUrl = resolved;
      }
      return { ...m, thumbnailUrl: resolved };
    }),
    usedUrls,
  );
  const dedupedRelated = dedupeThumbnails(wikiRelated, usedUrls);
  const dedupedCameras = dedupeThumbnails(cameras, usedUrls);

  return {
    query: q,
    lang,
    tookMs: Date.now() - started,
    wikiPrimary,
    wikiRelated: dedupedRelated,
    figures: enrichedFigures,
    figuresTotal: figRes.total,
    civilizations: enrichedCivs,
    civilizationsTotal: civRes.total,
    monuments: enrichedMonuments,
    districts: cityRes.items,
    districtsTotal: cityRes.total,
    cameras: dedupedCameras,
  };
}

const HUB_CATEGORY_TITLES: Record<string, string> = {
  '/categories': 'Cabinet of curiosities',
  '/learn': 'University of Bologna',
  '/games': 'Royal Game of Ur',
  '/studio': 'Vitruvian Man',
  '/passport': 'World Heritage Site',
  '/voyages': 'Marco Polo',
  '/curate': 'Louvre',
  '/soundscape': 'Ancient Theatre of Epidaurus',
  '/chronicle': 'Gutenberg Bible',
  '/websites': 'Plantin-Moretus Museum',
  '/figures': 'Bust of Nefertiti',
  '/civilizations': 'Persepolis',
  '/provinces': 'Carta marina',
  '/scan': 'Topographic map',
  '/eras': 'Astrolabe',
  '/#collection': 'Rosetta Stone',
  '/cameras': 'Camera obscura',
  '/map': 'Fra Mauro map',
  '/timeline': 'Antikythera mechanism',
  '/solar-system': 'Armillary sphere',
  '/monitor': 'Printing press',
  '/quests': 'Compass',
};

const HUB_TOPIC_TITLES: Record<string, string> = {
  architecture: 'Fallingwater',
  battles: 'Battle of Thermopylae',
  inventions: 'Steam engine',
  mythology: 'Pythia',
  capitals: 'Samarkand',
  unesco: 'Pompeii',
  'trade-routes': 'Silk Road',
  philosophy: 'The School of Athens',
  'art-movements': 'The Starry Night',
  archaeology: 'Tutankhamun',
};

let hubThumbsCache: {
  at: number;
  moduleThumbs: Record<string, string | null>;
  categoryThumbs: Record<string, string | null>;
  topicThumbs: Record<string, string | null>;
} | null = null;

export async function resolveHubThumbnails() {
  if (hubThumbsCache && Date.now() - hubThumbsCache.at < WIKI_THUMB_TTL_MS) {
    return hubThumbsCache;
  }

  const allTitles = [
    ...Object.values(HUB_CATEGORY_TITLES),
    ...Object.values(HUB_TOPIC_TITLES),
  ];
  const thumbMap = await resolveWikiThumbnailsBatch(allTitles, 'en');
  const used = new Set<string>();

  const claimUnique = (title: string): string | null => {
    const raw = thumbMap.get(title)?.trim() ?? null;
    if (!raw || used.has(raw)) return null;
    used.add(raw);
    return raw;
  };

  const categoryThumbs: Record<string, string | null> = {};
  for (const [route, title] of Object.entries(HUB_CATEGORY_TITLES)) {
    categoryThumbs[route] = claimUnique(title);
  }

  const topicThumbs: Record<string, string | null> = {};
  for (const [slug, title] of Object.entries(HUB_TOPIC_TITLES)) {
    topicThumbs[slug] = claimUnique(title);
  }

  const moduleRoutes = [
    '/learn',
    '/games',
    '/studio',
    '/passport',
    '/voyages',
    '/curate',
    '/soundscape',
    '/chronicle',
    '/websites',
    '/categories',
    '/figures',
    '/civilizations',
    '/provinces',
    '/eras',
    '/timeline',
    '/solar-system',
    '/monitor',
  ];
  const moduleThumbs: Record<string, string | null> = {};
  for (const route of moduleRoutes) {
    moduleThumbs[route] = categoryThumbs[route] ?? null;
  }

  const entry = {
    at: Date.now(),
    moduleThumbs,
    categoryThumbs,
    topicThumbs,
  };
  if (process.env.NODE_ENV !== 'test') {
    hubThumbsCache = entry;
  }
  return entry;
}

// ===== WORLD NEWS MONITOR (KEYLESS RSS PROXY WITH SSRF GUARD) =====
function decodeXmlEntities(raw: string): string {
  return raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function classifyRegion(text: string): WorldNewsItemDTO['region'] {
  const t = text.toLowerCase();
  if (/turkey|türkiye|istanbul|ankara|europe|eu |ukraine|france|germany|uk |britain|italy|spain|greece|poland/.test(t)) {
    return 'Europe';
  }
  if (/gaza|israel|iran|iraq|syria|lebanon|saudi|egypt|jordan|yemen|middle east|qatar|uae/.test(t)) {
    return 'MENA';
  }
  if (/china|japan|india|korea|pakistan|taiwan|asia|indonesia|vietnam|thailand|philippines/.test(t)) {
    return 'Asia';
  }
  if (/usa|u\.s\.|america|canada|mexico|brazil|argentina|trump|biden|congress|peru|chile/.test(t)) {
    return 'Americas';
  }
  if (/africa|sudan|kenya|nigeria|congo|ethiopia|ghana|morocco|south africa|somalia/.test(t)) {
    return 'Africa';
  }
  return 'Global';
}

const RSS_FEEDS = [
  { source: 'BBC World', url: 'https://feeds.bbci.co.uk/news/world/rss.xml' },
  { source: 'Al Jazeera', url: 'https://www.aljazeera.com/xml/rss/all.xml' },
  { source: 'DW World', url: 'https://rss.dw.com/xml/rss-en-world' },
];

function extractRssImage(block: string): string | null {
  const patterns = [
    /<media:thumbnail[^>]+url=["']([^"']+)["']/i,
    /<media:content[^>]+url=["']([^"']+)["']/i,
    /<enclosure[^>]+url=["']([^"']+\.(?:jpg|jpeg|png|webp)[^"']*)["']/i,
    /<img[^>]+src=["']([^"']+)["']/i,
  ];
  for (const re of patterns) {
    const m = block.match(re);
    if (!m) continue;
    const raw = m[1].replace(/&amp;/g, '&').trim();
    if (!/^https:\/\//i.test(raw)) continue;
    if (/bbc_news_120x60|logo|placeholder|1x1|pixel/i.test(raw)) continue;
    return raw;
  }
  return null;
}

function parseRssItems(xml: string, defaultSource: string): WorldNewsItemDTO[] {
  const items: WorldNewsItemDTO[] = [];
  const blocks = xml.match(/<item\b[\s\S]*?<\/item>/gi) ?? [];
  for (let i = 0; i < Math.min(blocks.length, 24); i += 1) {
    const b = blocks[i];
    const titleMatch = b.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
    const linkMatch = b.match(/<link\b[^>]*>([\s\S]*?)<\/link>/i);
    const descMatch = b.match(/<description\b[^>]*>([\s\S]*?)<\/description>/i);
    const dateMatch = b.match(/<pubDate\b[^>]*>([\s\S]*?)<\/pubDate>/i);
    const sourceMatch = b.match(/<source\b[^>]*>([\s\S]*?)<\/source>/i);
    const rawTitle = titleMatch ? decodeXmlEntities(titleMatch[1]) : '';
    const link = linkMatch ? decodeXmlEntities(linkMatch[1]) : '';
    if (!rawTitle || !/^https:\/\//i.test(link)) continue;
    const source = sourceMatch ? decodeXmlEntities(sourceMatch[1]) || defaultSource : defaultSource;
    const title = sourceMatch ? rawTitle.replace(/\s+-\s+[^-]+$/, '').trim() || rawTitle : rawTitle;
    const rawSummary = descMatch ? decodeXmlEntities(descMatch[1]).slice(0, 260) : '';
    const summary = rawSummary === rawTitle ? '' : rawSummary;
    const publishedAt = dateMatch ? decodeXmlEntities(dateMatch[1]) : new Date().toISOString();
    const thumbnailUrl = extractRssImage(b);
    items.push({
      id: `${source.toLowerCase().replace(/\s+/g, '-')}-${i}-${title.slice(0, 12).replace(/\W/g, '')}`,
      title,
      link,
      source,
      region: classifyRegion(`${title} ${summary}`),
      publishedAt,
      summary,
      thumbnailUrl,
    });
  }
  return items;
}

export async function fetchWorldMonitorNews(params: { q?: string; region?: string; lang?: Language }) {
  const lang: Language = params.lang ?? 'en';
  const cacheKey = lang;
  let entry = newsCacheByLang.get(cacheKey);

  if (!entry || Date.now() - entry.at > NEWS_TTL_MS) {
    const localizedFeed = lang !== 'en' ? getGoogleNewsRssUrl(lang) : null;
    const feeds = localizedFeed ? [localizedFeed] : RSS_FEEDS;

    const fetchFeedList = async (list: { source: string; url: string }[]) => {
      const settled = await Promise.allSettled(
        list.map(async (feed) => {
          await assertSafeExternalUrl(feed.url);
          const res = await fetch(feed.url, {
            headers: { 'User-Agent': 'HeritageAR-WorldMonitor/2.0' },
            signal: AbortSignal.timeout(4500),
          });
          if (!res.ok) return [];
          const xml = await res.text();
          return parseRssItems(xml, feed.source);
        }),
      );
      const combined: WorldNewsItemDTO[] = [];
      for (const s of settled) {
        if (s.status === 'fulfilled') combined.push(...s.value);
      }
      return dedupeThumbnails(combined);
    };

    let combined = await fetchFeedList(feeds);
    let activeSources = feeds.map((f) => f.source);

    // Fallback to global English feeds if localized feed returns empty
    if (combined.length === 0 && localizedFeed) {
      combined = await fetchFeedList(RSS_FEEDS);
      activeSources = RSS_FEEDS.map((f) => f.source);
    }

    entry = { at: Date.now(), items: combined, sources: activeSources };
    newsCacheByLang.set(cacheKey, entry);
  }

  const qFold = params.q ? foldText(params.q.trim()) : '';
  const items = entry.items.filter((item) => {
    if (params.region && params.region !== 'ALL' && item.region !== params.region) return false;
    if (qFold) {
      const hay = foldText(`${item.title} ${item.summary} ${item.source}`);
      if (!hay.includes(qFold)) return false;
    }
    return true;
  });

  return {
    items,
    total: items.length,
    sources: entry.sources,
    cachedAt: new Date(entry.at).toISOString(),
  };
}
