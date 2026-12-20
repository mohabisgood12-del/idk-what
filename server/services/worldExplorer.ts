import type { Language } from '../../shared/contracts.ts';

const USER_AGENT = process.env.WIKIDATA_USER_AGENT || 'HeritageAR-GlobalAtlas/1.0 (https://heritagear.local)';

export interface LiveWeather {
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

export interface NearbyWikiSite {
  pageId: number;
  title: string;
  distanceM: number;
  lat: number;
  lng: number;
  url: string;
  summary: string | null;
  thumbnailUrl: string | null;
}

export interface MythologyEntry {
  title: string;
  excerpt: string;
  sourceUrl: string;
}

export interface WikiSection {
  heading: string;
  content: string;
}

export interface WikidataFacts {
  qid: string;
  population: number | null;
  elevationM: number | null;
  areaKm2: number | null;
  inceptionYear: string | null;
  website: string | null;
}

export interface OsmPolygonFeature {
  pts: [number, number][]; // local meters [x, z]
  height: number;
  kind: 'building' | 'landmark' | 'park' | 'water';
  name?: string;
}

export interface DistrictGeometry {
  source: 'osm' | 'empty';
  radiusM: number;
  buildingCount: number;
  buildings: OsmPolygonFeature[];
  parks: OsmPolygonFeature[];
  water: OsmPolygonFeature[];
}

export interface WorldPlaceDossier {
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
  sections: WikiSection[];
  facts: WikidataFacts | null;
  thumbnailUrl: string | null;
  wikipediaUrl: string | null;
  weather: LiveWeather | null;
  nearbySites: NearbyWikiSite[];
  mythology: MythologyEntry[];
  sources: { name: string; url: string }[];
  generatedAt: string;
}

const cache = new Map<string, { expiresAt: number; data: unknown }>();
const TTL_MS = 15 * 60 * 1000;
const GEOM_TTL_MS = 60 * 60 * 1000;

function getCached<T>(key: string): T | null {
  const hit = cache.get(key);
  if (!hit || hit.expiresAt < Date.now()) {
    cache.delete(key);
    return null;
  }
  return hit.data as T;
}

function setCached(key: string, data: unknown, ttl = TTL_MS) {
  if (cache.size > 1000) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
  cache.set(key, { expiresAt: Date.now() + ttl, data });
}

function weatherLabel(code: number): string {
  if (code === 0) return 'Clear sky';
  if (code === 1 || code === 2) return 'Partly cloudy';
  if (code === 3) return 'Overcast';
  if (code === 45 || code === 48) return 'Misty / Fog';
  if (code >= 51 && code <= 57) return 'Light drizzle';
  if (code >= 61 && code <= 67) return 'Rain';
  if (code >= 71 && code <= 77) return 'Snow';
  if (code >= 80 && code <= 82) return 'Passing showers';
  if (code >= 95) return 'Thunderstorm';
  return 'Variable conditions';
}

async function safeJson<T>(url: string, timeoutMs = 4500, init?: RequestInit): Promise<T | null> {
  try {
    const res = await fetch(url, {
      ...init,
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json',
        ...(init?.headers ?? {}),
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function fetchLiveWeather(lat: number, lng: number): Promise<LiveWeather | null> {
  const roundedKey = `wx:${lat.toFixed(2)},${lng.toFixed(2)}`;
  const cached = getCached<LiveWeather>(roundedKey);
  if (cached) return cached;

  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(4)}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,cloud_cover,wind_speed_10m`;
  const data = await safeJson<{
    current?: {
      time: string;
      temperature_2m: number;
      relative_humidity_2m: number;
      apparent_temperature: number;
      is_day: number;
      weather_code: number;
      cloud_cover: number;
      wind_speed_10m: number;
    };
  }>(url, 3800);

  if (!data?.current) return null;
  const c = data.current;
  const out: LiveWeather = {
    temperatureC: Math.round(c.temperature_2m * 10) / 10,
    feelsLikeC: Math.round(c.apparent_temperature * 10) / 10,
    windKmh: Math.round(c.wind_speed_10m * 10) / 10,
    humidityPct: Math.round(c.relative_humidity_2m),
    cloudCoverPct: Math.round(c.cloud_cover),
    isDay: c.is_day === 1,
    weatherCode: c.weather_code,
    conditionLabel: weatherLabel(c.weather_code),
    observedAt: c.time,
  };
  setCached(roundedKey, out);
  return out;
}

interface WikiSummaryRes {
  title?: string;
  extract?: string;
  type?: string;
  thumbnail?: { source?: string };
  originalimage?: { source?: string };
  content_urls?: { desktop?: { page?: string } };
  langUsed?: string;
}

async function searchWikiBestTitle(query: string, wikiLang: string): Promise<string | null> {
  const url =
    `https://${wikiLang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}` +
    `&srlimit=3&format=json&origin=*`;
  const data = await safeJson<{
    query?: { search?: { title: string }[] };
  }>(url, 3500);
  return data?.query?.search?.[0]?.title ?? null;
}

async function fetchWikiSummary(
  title: string,
  lang: Language,
  contextHint?: string | null,
): Promise<WikiSummaryRes | null> {
  const wikiLang = lang || 'en';
  const tryLang = async (l: string, t: string): Promise<WikiSummaryRes | null> => {
    const url = `https://${l}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(t.replace(/\s+/g, '_'))}`;
    const res = await safeJson<WikiSummaryRes>(url, 3600);
    if (res?.extract && res.type !== 'disambiguation') {
      return { ...res, langUsed: l };
    }
    return null;
  };

  let res = await tryLang(wikiLang, title);
  if (res) return res;

  // Smart search fallback in primary language
  const searchTerm = contextHint ? `${title} ${contextHint}` : title;
  const bestPrimary = await searchWikiBestTitle(searchTerm, wikiLang);
  if (bestPrimary) {
    res = await tryLang(wikiLang, bestPrimary);
    if (res) return res;
  }

  // Fallback to English Wikipedia for global districts
  if (wikiLang !== 'en') {
    res = await tryLang('en', title);
    if (res) return res;
    const bestEn = await searchWikiBestTitle(searchTerm, 'en');
    if (bestEn) {
      res = await tryLang('en', bestEn);
      if (res) return res;
    }
  }
  return null;
}

const SKIP_HEADINGS = new Set([
  'kaynakça', 'kaynaklar', 'ayrıca bakınız', 'dış bağlantılar', 'notlar', 'dipnotlar', 'galeri',
  'references', 'see also', 'external links', 'notes', 'further reading', 'gallery', 'bibliography', 'citations',
  'مراجع', 'انظر أيضا', 'وصلات خارجية',
  'références', 'voir aussi', 'liens externes', 'notes et références',
  'referencias', 'véase también', 'enlaces externos', 'bibliografía',
  'einzelnachweise', 'siehe auch', 'weblinks', 'literatur',
  'note', 'bibliografia', 'voci correlate', 'collegamenti esterni',
  'referências', 'ver também', 'ligações externas',
  'примечания', 'см. также', 'ссылки', 'литература',
  '参考文献', '外部链接', '参见', '脚注', '関連項目', '外部リンク',
  '각주', '같이 보기', '외부 링크',
  'منابع', 'جستارهای وابسته', 'پیوند به بیرون',
  'referensi', 'lihat pula', 'pranala luar',
  'tham khảo', 'xem thêm', 'liên kết ngoài',
  'referenties', 'zie ook', 'externe links',
  'przypisy', 'zobacz też', 'linki zewnętrzne',
  'примітки', 'див. також', 'посилання',
  'παραπομπές', 'δείτε επίσης', 'εξωτερικοί σύνδεσμοι',
  'referenser', 'se även', 'externa länkar',
  'อ้างอิง', 'ดูเพิ่ม', 'แหล่งข้อมูลอื่น',
  'הערות שוליים', 'ראו גם', 'קישורים חיצוניים',
]);

function parseWikiSections(rawText: string): WikiSection[] {
  const sections: WikiSection[] = [];
  const regex = /\n={2,3}\s*([^=\n]{2,80}?)\s*={2,3}\n/g;
  const parts: { heading: string; start: number; end: number }[] = [];

  let match: RegExpExecArray | null;
  while ((match = regex.exec(rawText)) !== null) {
    parts.push({
      heading: match[1].trim(),
      start: match.index + match[0].length,
      end: rawText.length,
    });
  }

  for (let i = 0; i < parts.length; i += 1) {
    if (i + 1 < parts.length) {
      parts[i].end = rawText.lastIndexOf('\n=', parts[i + 1].start);
      if (parts[i].end < parts[i].start) parts[i].end = parts[i + 1].start;
    }
    const heading = parts[i].heading;
    if (SKIP_HEADINGS.has(heading.toLowerCase())) continue;
    const body = rawText
      .slice(parts[i].start, parts[i].end)
      .replace(/={2,4}[^=\n]+={2,4}/g, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    if (body.length < 70) continue;
    sections.push({ heading, content: body.slice(0, 1800) });
    if (sections.length >= 8) break;
  }

  return sections;
}

function parseNumericClaim(claim: unknown): number | null {
  if (!Array.isArray(claim) || claim.length === 0) return null;
  const first = claim[0] as { mainsnak?: { datavalue?: { value?: { amount?: string } } } };
  const amount = first?.mainsnak?.datavalue?.value?.amount;
  if (!amount) return null;
  const num = Number(amount);
  return Number.isFinite(num) ? Math.round(num * 10) / 10 : null;
}

function parseInceptionClaim(claim: unknown): string | null {
  if (!Array.isArray(claim) || claim.length === 0) return null;
  const first = claim[0] as { mainsnak?: { datavalue?: { value?: { time?: string } } } };
  const t = first?.mainsnak?.datavalue?.value?.time;
  if (typeof t !== 'string') return null;
  const m = t.match(/^([+-])(\d{1,5})-/);
  if (!m) return null;
  const year = Number(m[2]);
  if (!Number.isFinite(year) || year === 0) return null;
  return m[1] === '-' ? `MÖ ${year} / ${year} BCE` : String(year);
}

function parseWebsiteClaim(claim: unknown): string | null {
  if (!Array.isArray(claim) || claim.length === 0) return null;
  const first = claim[0] as { mainsnak?: { datavalue?: { value?: string } } };
  const url = first?.mainsnak?.datavalue?.value;
  if (typeof url === 'string' && /^https?:\/\//i.test(url)) return url;
  return null;
}

async function fetchWikidataFacts(qid: string): Promise<WikidataFacts | null> {
  if (!/^Q\d+$/.test(qid)) return null;
  const key = `wd:${qid}`;
  const cached = getCached<WikidataFacts>(key);
  if (cached) return cached;

  const data = await safeJson<{
    entities?: Record<string, { claims?: Record<string, unknown> }>;
  }>(`https://www.wikidata.org/wiki/Special:EntityData/${qid}.json`, 3800);

  const claims = data?.entities?.[qid]?.claims;
  if (!claims) return null;

  const areaRaw = parseNumericClaim(claims.P2046);
  const out: WikidataFacts = {
    qid,
    population: parseNumericClaim(claims.P1082),
    elevationM: parseNumericClaim(claims.P2044),
    areaKm2: areaRaw !== null && areaRaw > 0 ? areaRaw : null,
    inceptionYear: parseInceptionClaim(claims.P571),
    website: parseWebsiteClaim(claims.P856),
  };
  setCached(key, out, GEOM_TTL_MS);
  return out;
}

async function fetchWikiLongArticle(
  title: string,
  wikiLang: string,
): Promise<{ extendedHistory: string | null; sections: WikiSection[]; facts: WikidataFacts | null }> {
  // Note: Omit BOTH `exintro` (MediaWiki treats any value, even "false", as true!)
  // and `exchars` (capped at 1,200 chars) to receive the complete 15k–30k+ char article with all headings.
  const url =
    `https://${wikiLang}.wikipedia.org/w/api.php?action=query&prop=extracts|pageprops` +
    `&explaintext=true&exsectionformat=wiki&ppprop=wikibase_item` +
    `&titles=${encodeURIComponent(title)}&format=json&origin=*`;
  const data = await safeJson<{
    query?: { pages?: Record<string, { extract?: string; pageprops?: { wikibase_item?: string } }> };
  }>(url, 5500);

  const pages = data?.query?.pages;
  if (!pages) return { extendedHistory: null, sections: [], facts: null };
  const first = Object.values(pages)[0];
  const raw = first?.extract?.trim() ?? '';
  const qid = first?.pageprops?.wikibase_item ?? null;

  const sections = raw ? parseWikiSections(raw) : [];
  // Keep long multi-paragraph extract when no section headings exist
  const extendedHistory = sections.length > 0 ? null : raw ? raw.slice(0, 7500) : null;
  const facts = qid ? await fetchWikidataFacts(qid) : null;

  return { extendedHistory, sections, facts };
}

async function fetchWikiGeosearch(lat: number, lng: number, lang: Language): Promise<NearbyWikiSite[]> {
  const wikiLang = lang || 'en';
  const url =
    `https://${wikiLang}.wikipedia.org/w/api.php?action=query&list=geosearch` +
    `&gscoord=${lat.toFixed(5)}|${lng.toFixed(5)}&gsradius=10000&gslimit=12&format=json&origin=*`;
  const geoRes = await safeJson<{
    query?: { geosearch?: { pageid: number; title: string; lat: number; lon: number; dist: number }[] };
  }>(url, 4000);

  let items = geoRes?.query?.geosearch ?? [];
  let usedLang: string = wikiLang;
  if (items.length < 4 && wikiLang !== 'en') {
    const enRes = await safeJson<{
      query?: { geosearch?: { pageid: number; title: string; lat: number; lon: number; dist: number }[] };
    }>(
      `https://en.wikipedia.org/w/api.php?action=query&list=geosearch&gscoord=${lat.toFixed(5)}|${lng.toFixed(5)}&gsradius=10000&gslimit=12&format=json&origin=*`,
      4000,
    );
    if ((enRes?.query?.geosearch?.length ?? 0) > items.length) {
      items = enRes?.query?.geosearch ?? [];
      usedLang = 'en';
    }
  }

  const top = items.slice(0, 9);
  const summaries = await Promise.all(
    top.map(async (item) => {
      const sUrl = `https://${usedLang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(item.title.replace(/\s+/g, '_'))}`;
      return safeJson<WikiSummaryRes>(sUrl, 2200);
    }),
  );

  const seenThumbs = new Set<string>();
  return top.map((item, idx) => {
    const sum = summaries[idx];
    const rawThumb = sum?.originalimage?.source ?? sum?.thumbnail?.source ?? null;
    const cleanThumb = rawThumb && !seenThumbs.has(rawThumb) ? rawThumb : null;
    if (cleanThumb) seenThumbs.add(cleanThumb);
    return {
      pageId: item.pageid,
      title: sum?.title ?? item.title,
      distanceM: Math.round(item.dist),
      lat: item.lat,
      lng: item.lon,
      url:
        sum?.content_urls?.desktop?.page ??
        `https://${usedLang}.wikipedia.org/wiki/${encodeURIComponent(item.title.replace(/\s+/g, '_'))}`,
      summary: sum?.extract ?? null,
      thumbnailUrl: cleanThumb,
    };
  });
}

async function fetchMythologyEntries(placeName: string, country: string | null, lang: Language): Promise<MythologyEntry[]> {
  const wikiLang = lang || 'en';
  const primaryQueries =
    lang === 'tr'
      ? [`${placeName} efsane mitoloji`, `${placeName} antik tarih`]
      : lang === 'ar'
        ? [`${placeName} أسطورة تراث تاريخ`]
        : lang === 'fr'
          ? [`${placeName} légende mythologie histoire`]
          : lang === 'es'
            ? [`${placeName} leyenda mitología historia`]
            : lang === 'de'
              ? [`${placeName} Legende Mythologie Geschichte`]
              : lang === 'ru'
                ? [`${placeName} легенда мифология история`]
                : lang === 'ja'
                  ? [`${placeName} 伝説 神話 歴史`]
                  : lang === 'zh'
                    ? [`${placeName} 传说 神话 历史`]
                    : [`${placeName} ${country ?? ''} mythology legend folklore`.trim(), `${placeName} ancient history legend`];

  let hits: { title: string; snippet: string }[] = [];
  let usedLang: string = wikiLang;

  for (const term of primaryQueries) {
    const url =
      `https://${wikiLang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(term)}` +
      `&srlimit=6&format=json&origin=*`;
    const data = await safeJson<{ query?: { search?: { title: string; snippet: string }[] } }>(url, 3800);
    if ((data?.query?.search?.length ?? 0) > hits.length) {
      hits = data?.query?.search ?? [];
      usedLang = wikiLang;
    }
    if (hits.length >= 3) break;
  }

  if (hits.length < 3 && wikiLang !== 'en') {
    const enData = await safeJson<{ query?: { search?: { title: string; snippet: string }[] } }>(
      `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(`${placeName} ${country ?? ''} legend mythology history`)}&srlimit=6&format=json&origin=*`,
      3800,
    );
    if ((enData?.query?.search?.length ?? 0) > hits.length) {
      hits = enData?.query?.search ?? [];
      usedLang = 'en';
    }
  }

  return hits.slice(0, 6).map((h) => ({
    title: h.title,
    excerpt: h.snippet
      .replace(/<[^>]+>/g, '')
      .replace(/&quot;/g, '"')
      .replace(/&amp;/g, '&')
      .replace(/&#0?39;/g, "'")
      .trim(),
    sourceUrl: `https://${usedLang}.wikipedia.org/wiki/${encodeURIComponent(h.title.replace(/\s+/g, '_'))}`,
  }));
}

interface NominatimAddress {
  suburb?: string;
  neighbourhood?: string;
  quarter?: string;
  city_district?: string;
  district?: string;
  county?: string;
  town?: string;
  village?: string;
  city?: string;
  municipality?: string;
  state?: string;
  province?: string;
  region?: string;
  country?: string;
}

export async function resolvePlaceByCoords(lat: number, lng: number, lang: Language = 'en'): Promise<WorldPlaceDossier> {
  const key = `scan2:${lang}:${lat.toFixed(3)},${lng.toFixed(3)}`;
  const cached = getCached<WorldPlaceDossier>(key);
  if (cached) return cached;

  const nomUrl =
    `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat.toFixed(5)}&lon=${lng.toFixed(5)}` +
    `&zoom=14&addressdetails=1&accept-language=${lang}`;

  const [nom, weather, nearby] = await Promise.all([
    safeJson<{ display_name?: string; name?: string; address?: NominatimAddress }>(nomUrl, 4500),
    fetchLiveWeather(lat, lng),
    fetchWikiGeosearch(lat, lng, lang),
  ]);

  const addr = nom?.address ?? {};
  const suburb = addr.suburb ?? addr.neighbourhood ?? addr.quarter ?? null;
  const district = addr.city_district ?? addr.district ?? addr.county ?? addr.town ?? addr.village ?? null;
  const city = addr.city ?? addr.municipality ?? addr.town ?? addr.state ?? addr.province ?? null;
  const state = addr.state ?? addr.province ?? addr.region ?? null;
  const country = addr.country ?? null;
  const placeName = nom?.name || suburb || district || city || `${lat.toFixed(3)}, ${lng.toFixed(3)}`;
  const searchTopic = district && city && district !== city ? district : city || placeName;

  const [wikiMain, mythology] = await Promise.all([
    fetchWikiSummary(searchTopic, lang, country),
    fetchMythologyEntries(searchTopic, country, lang),
  ]);

  const usedLang: string = wikiMain?.langUsed ?? (lang || 'en');
  const article = wikiMain?.title
    ? await fetchWikiLongArticle(wikiMain.title, usedLang)
    : { extendedHistory: null, sections: [], facts: null };

  const mainThumb = wikiMain?.originalimage?.source ?? wikiMain?.thumbnail?.source ?? null;
  const dedupedNearby = nearby.map((n) =>
    n.thumbnailUrl && mainThumb && n.thumbnailUrl === mainThumb ? { ...n, thumbnailUrl: null } : n,
  );

  const out: WorldPlaceDossier = {
    query: `${lat.toFixed(4)}, ${lng.toFixed(4)}`,
    displayName: nom?.display_name ?? [suburb, district, city, country].filter(Boolean).join(', ') ?? placeName,
    placeName,
    district,
    city,
    state,
    country,
    suburb,
    latitude: lat,
    longitude: lng,
    language: lang,
    summary: wikiMain?.extract ?? nearby[0]?.summary ?? null,
    extendedHistory: article.extendedHistory,
    sections: article.sections,
    facts: article.facts,
    thumbnailUrl: mainThumb,
    wikipediaUrl: wikiMain?.content_urls?.desktop?.page ?? nearby[0]?.url ?? null,
    weather,
    nearbySites: dedupedNearby,
    mythology,
    sources: [
      { name: 'OpenStreetMap Nominatim', url: `https://www.openstreetmap.org/#map=14/${lat.toFixed(4)}/${lng.toFixed(4)}` },
      ...(wikiMain?.content_urls?.desktop?.page
        ? [{ name: 'Wikipedia Archive', url: wikiMain.content_urls.desktop.page }]
        : []),
      ...(article.facts?.qid
        ? [{ name: `Wikidata (${article.facts.qid})`, url: `https://www.wikidata.org/wiki/${article.facts.qid}` }]
        : []),
      { name: 'Open-Meteo Live Telemetry', url: 'https://open-meteo.com/' },
    ],
    generatedAt: new Date().toISOString(),
  };

  setCached(key, out);
  return out;
}

export async function resolvePlaceByQuery(rawQuery: string, lang: Language = 'en'): Promise<WorldPlaceDossier | null> {
  const q = rawQuery.trim().slice(0, 140);
  if (q.length < 2) return null;
  const key = `resolve2:${lang}:${q.toLowerCase()}`;
  const cached = getCached<WorldPlaceDossier>(key);
  if (cached) return cached;

  const nomUrl =
    `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(q)}` +
    `&limit=1&addressdetails=1&accept-language=${lang}`;
  const hits = await safeJson<
    { lat: string; lon: string; display_name: string; name: string; address?: NominatimAddress }[]
  >(nomUrl, 4500);

  if (hits && hits.length > 0) {
    const h = hits[0];
    const lat = Number(h.lat);
    const lng = Number(h.lon);
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      const addr = h.address ?? {};
      const [weather, nearby, wikiMain, mythology] = await Promise.all([
        fetchLiveWeather(lat, lng),
        fetchWikiGeosearch(lat, lng, lang),
        fetchWikiSummary(h.name || q, lang, addr.country ?? null),
        fetchMythologyEntries(h.name || q, addr.country ?? null, lang),
      ]);
      const usedLang: string = wikiMain?.langUsed ?? (lang || 'en');
      const article = wikiMain?.title
        ? await fetchWikiLongArticle(wikiMain.title, usedLang)
        : { extendedHistory: null, sections: [], facts: null };
      const mainThumb = wikiMain?.originalimage?.source ?? wikiMain?.thumbnail?.source ?? null;
      const dedupedNearby = nearby.map((n) =>
        n.thumbnailUrl && mainThumb && n.thumbnailUrl === mainThumb ? { ...n, thumbnailUrl: null } : n,
      );
      const out: WorldPlaceDossier = {
        query: q,
        displayName: h.display_name,
        placeName: h.name || q,
        district: addr.city_district ?? addr.district ?? addr.county ?? addr.town ?? addr.village ?? null,
        city: addr.city ?? addr.municipality ?? addr.state ?? null,
        state: addr.state ?? addr.province ?? addr.region ?? null,
        country: addr.country ?? null,
        suburb: addr.suburb ?? addr.neighbourhood ?? null,
        latitude: lat,
        longitude: lng,
        language: lang,
        summary: wikiMain?.extract ?? nearby[0]?.summary ?? null,
        extendedHistory: article.extendedHistory,
        sections: article.sections,
        facts: article.facts,
        thumbnailUrl: mainThumb,
        wikipediaUrl: wikiMain?.content_urls?.desktop?.page ?? nearby[0]?.url ?? null,
        weather,
        nearbySites: dedupedNearby,
        mythology,
        sources: [
          { name: 'OpenStreetMap Nominatim', url: `https://www.openstreetmap.org/#map=13/${lat.toFixed(4)}/${lng.toFixed(4)}` },
          ...(wikiMain?.content_urls?.desktop?.page
            ? [{ name: 'Wikipedia Archive', url: wikiMain.content_urls.desktop.page }]
            : []),
          ...(article.facts?.qid
            ? [{ name: `Wikidata (${article.facts.qid})`, url: `https://www.wikidata.org/wiki/${article.facts.qid}` }]
            : []),
          { name: 'Open-Meteo Live Telemetry', url: 'https://open-meteo.com/' },
        ],
        generatedAt: new Date().toISOString(),
      };
      setCached(key, out);
      return out;
    }
  }

  return null;
}

export async function fetchDistrictGeometry(lat: number, lng: number): Promise<DistrictGeometry> {
  const key = `geom:${lat.toFixed(3)},${lng.toFixed(3)}`;
  const cached = getCached<DistrictGeometry>(key);
  if (cached) return cached;

  const radiusM = 300;
  const dLat = radiusM / 111320;
  const dLng = radiusM / (111320 * Math.max(Math.cos((lat * Math.PI) / 180), 0.2));
  const south = (lat - dLat).toFixed(5);
  const west = (lng - dLng).toFixed(5);
  const north = (lat + dLat).toFixed(5);
  const east = (lng + dLng).toFixed(5);

  const query = `[out:json][timeout:6];(way["building"](${south},${west},${north},${east});way["leisure"="park"](${south},${west},${north},${east});way["natural"="water"](${south},${west},${north},${east}););out geom 200;`;

  const endpoints = [
    'https://overpass.openstreetmap.fr/api/interpreter',
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
  ];

  interface OverpassRes {
    elements?: {
      type: string;
      tags?: Record<string, string>;
      geometry?: { lat: number; lon: number }[];
    }[];
  }

  let data: OverpassRes | null = null;
  try {
    data = await Promise.any(
      endpoints.map(async (ep) => {
        const res = await safeJson<OverpassRes>(ep, 4200, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: `data=${encodeURIComponent(query)}`,
        });
        if (!res?.elements || res.elements.length === 0) {
          throw new Error('empty');
        }
        return res;
      }),
    );
  } catch {
    data = null;
  }

  const cosLat = Math.cos((lat * Math.PI) / 180);
  const project = (gLat: number, gLng: number): [number, number] => [
    Math.round((gLng - lng) * 111320 * cosLat * 10) / 10,
    Math.round(-(gLat - lat) * 111320 * 10) / 10,
  ];

  const buildings: OsmPolygonFeature[] = [];
  const parks: OsmPolygonFeature[] = [];
  const water: OsmPolygonFeature[] = [];

  for (const el of data?.elements ?? []) {
    if (!el.geometry || el.geometry.length < 3) continue;
    const pts = el.geometry.slice(0, 48).map((p) => project(p.lat, p.lon));
    const tags = el.tags ?? {};

    if (tags.natural === 'water') {
      water.push({ pts, height: 0.4, kind: 'water', name: tags.name });
      continue;
    }
    if (tags.leisure === 'park') {
      parks.push({ pts, height: 0.6, kind: 'park', name: tags.name });
      continue;
    }
    if (tags.building) {
      const hStr = tags.height ? parseFloat(tags.height) : NaN;
      const lvlStr = tags['building:levels'] ? parseFloat(tags['building:levels']) : NaN;
      const bType = tags.building.toLowerCase();
      const isLandmark =
        bType === 'cathedral' ||
        bType === 'mosque' ||
        bType === 'church' ||
        bType === 'temple' ||
        bType === 'museum' ||
        bType === 'stadium' ||
        bType === 'historic' ||
        bType === 'civic' ||
        bType === 'castle' ||
        bType === 'tower' ||
        Boolean(tags.historic);

      let height = 10;
      if (Number.isFinite(hStr) && hStr > 2 && hStr < 350) {
        height = hStr;
      } else if (Number.isFinite(lvlStr) && lvlStr >= 1 && lvlStr < 100) {
        height = lvlStr * 3.5;
      } else if (isLandmark) {
        height = 24;
      } else if (bType === 'house' || bType === 'detached' || bType === 'residential') {
        height = 8.5;
      } else if (bType === 'apartments' || bType === 'commercial' || bType === 'office') {
        height = 17;
      } else {
        height = 9 + ((pts.length * 3 + Math.abs(pts[0][0])) % 12);
      }

      buildings.push({
        pts,
        height: Math.round(height * 10) / 10,
        kind: isLandmark ? 'landmark' : 'building',
        name: tags.name,
      });
    }
  }

  const out: DistrictGeometry = {
    source: buildings.length >= 6 ? 'osm' : 'empty',
    radiusM,
    buildingCount: buildings.length,
    buildings: buildings.slice(0, 210),
    parks: parks.slice(0, 24),
    water: water.slice(0, 16),
  };

  setCached(key, out, out.source === 'osm' ? GEOM_TTL_MS : 5 * 60 * 1000);
  return out;
}

export async function enrichMonument(
  title: string,
  lat: number,
  lng: number,
  lang: Language = 'en',
): Promise<{
  weather: LiveWeather | null;
  extendedHistory: string | null;
  thumbnailUrl: string | null;
  mythology: MythologyEntry[];
  nearbySites: NearbyWikiSite[];
}> {
  const key = `enrich:${lang}:${title.toLowerCase()}:${lat.toFixed(2)},${lng.toFixed(2)}`;
  const cached = getCached<{
    weather: LiveWeather | null;
    extendedHistory: string | null;
    thumbnailUrl: string | null;
    mythology: MythologyEntry[];
    nearbySites: NearbyWikiSite[];
  }>(key);
  if (cached) return cached;

  const [weather, wikiSum, mythology, nearbySites] = await Promise.all([
    fetchLiveWeather(lat, lng),
    fetchWikiSummary(title, lang),
    fetchMythologyEntries(title, null, lang),
    fetchWikiGeosearch(lat, lng, lang),
  ]);

  const usedLang: string = wikiSum?.langUsed ?? (lang || 'en');
  const article = wikiSum?.title
    ? await fetchWikiLongArticle(wikiSum.title, usedLang)
    : { extendedHistory: null, sections: [], facts: null };

  const out = {
    weather,
    extendedHistory:
      article.extendedHistory ??
      (article.sections.length > 0 ? article.sections.map((s) => `${s.heading}\n${s.content}`).join('\n\n') : null),
    thumbnailUrl: wikiSum?.originalimage?.source ?? wikiSum?.thumbnail?.source ?? null,
    mythology,
    nearbySites: nearbySites.slice(0, 4),
  };
  setCached(key, out);
  return out;
}

export interface GlobalPlaceHit {
  name: string;
  displayName: string;
  district: string | null;
  city: string | null;
  country: string | null;
  latitude: number;
  longitude: number;
  type: string;
}

export async function searchGlobalPlaces(rawQuery: string, lang: Language = 'tr'): Promise<GlobalPlaceHit[]> {
  const q = rawQuery.trim().slice(0, 120);
  if (q.length < 2) return [];
  const key = `search:${lang}:${q.toLowerCase()}`;
  const cached = getCached<GlobalPlaceHit[]>(key);
  if (cached) return cached;

  const url =
    `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(q)}` +
    `&limit=8&addressdetails=1&accept-language=${lang}`;
  const hits = await safeJson<
    {
      lat: string;
      lon: string;
      name: string;
      display_name: string;
      type: string;
      address?: NominatimAddress;
    }[]
  >(url, 4200);

  if (!hits) return [];
  const out: GlobalPlaceHit[] = hits
    .map((h) => {
      const addr = h.address ?? {};
      return {
        name: h.name || h.display_name.split(',')[0],
        displayName: h.display_name,
        district: addr.city_district ?? addr.district ?? addr.county ?? addr.town ?? addr.village ?? null,
        city: addr.city ?? addr.municipality ?? addr.state ?? addr.province ?? null,
        country: addr.country ?? null,
        latitude: Number(h.lat),
        longitude: Number(h.lon),
        type: h.type || 'place',
      };
    })
    .filter((h) => Number.isFinite(h.latitude) && Number.isFinite(h.longitude));

  setCached(key, out);
  return out;
}
