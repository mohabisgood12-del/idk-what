import { WEBSITES_CATALOG } from '../../src/data/websitesCatalog.ts';
import { assertSafeExternalUrl } from '../lib/security.ts';

const NON_PHOTO_REGEX =
  /\b(svg|icon|logo|flag|coat[_ ]of[_ ]arms|arms[_ ]of|emblem|seal|map|plan|diagram|chart|graph|drawing|sketch|illustration|engraving|etching|woodcut|lithograph|caricature|cartoon|painting|fresco|miniature|manuscript|poster|stamp|signature|autograph|blueprint|layout|vector|schematic|cross[-_ ]section|elevation|watermark)\b/i;

const PHOTO_EXT_REGEX = /\.(jpe?g|png|webp)(\?|$)/i;

const commonsCache = new Map<string, { url: string | null; at: number }>();
const COMMONS_TTL_MS = 1000 * 60 * 60 * 12; // 12h cache

let websiteThumbsCache: { map: Record<string, string>; at: number } | null = null;
let websiteThumbsPromise: Promise<Record<string, string>> | null = null;

function isPhotorealisticUrl(url: string, title = ''): boolean {
  if (!url.startsWith('https://') && !url.startsWith('http://')) return false;
  if (/\.svg(\?|$)/i.test(url)) return false;
  if (!PHOTO_EXT_REGEX.test(url) && !url.includes('/thumb/')) return false;
  if (NON_PHOTO_REGEX.test(title) || NON_PHOTO_REGEX.test(url)) return false;
  return true;
}

export async function searchWikimediaCommonsPhoto(
  query: string,
  excludeUrls?: Set<string>,
): Promise<string | null> {
  const clean = query.trim().slice(0, 120);
  if (!clean) return null;

  const cacheKey = clean.toLowerCase();
  const cached = commonsCache.get(cacheKey);
  if (cached && Date.now() - cached.at < COMMONS_TTL_MS) {
    if (cached.url && !excludeUrls?.has(cached.url)) return cached.url;
    if (!cached.url) return null;
  }

  try {
    const apiUrl = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(
      `${clean} filetype:bitmap`,
    )}&gsrlimit=8&prop=imageinfo&iiprop=url|mime|dimensions&iiurlwidth=900&format=json`;
    await assertSafeExternalUrl(apiUrl);
    const res = await fetch(apiUrl, {
      headers: { 'User-Agent': 'HeritageAR-Atlas/2.0 (Photorealistic Media Resolver)' },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      query?: {
        pages?: Record<
          string,
          {
            title?: string;
            index?: number;
            imageinfo?: { url?: string; thumburl?: string; mime?: string; width?: number; height?: number }[];
          }
        >;
      };
    };

    const pages = Object.values(data.query?.pages ?? {}).sort(
      (a, b) => (a.index ?? 99) - (b.index ?? 99),
    );

    const candidates: string[] = [];
    for (const p of pages) {
      const title = p.title ?? '';
      const info = p.imageinfo?.[0];
      if (!info) continue;
      if (info.mime && !['image/jpeg', 'image/png', 'image/webp'].includes(info.mime)) continue;
      const w = info.width ?? 0;
      const h = info.height ?? 0;
      if (w > 0 && h > 0 && (w < 400 || h / w > 2.2)) continue;
      const chosen = info.thumburl || info.url;
      if (!chosen) continue;
      if (!isPhotorealisticUrl(chosen, title)) continue;
      candidates.push(chosen);
    }

    const first = candidates[0] ?? null;
    commonsCache.set(cacheKey, { url: first, at: Date.now() });

    for (const c of candidates) {
      if (!excludeUrls?.has(c)) return c;
    }
    return null;
  } catch {
    return null;
  }
}

export async function resolveWebsitePhotorealisticThumbs(): Promise<Record<string, string>> {
  const isSparse = websiteThumbsCache && Object.keys(websiteThumbsCache.map).length < Math.ceil(WEBSITES_CATALOG.length * 0.5);
  const ttl = isSparse ? 1000 * 60 * 2 : COMMONS_TTL_MS;
  if (websiteThumbsCache && Date.now() - websiteThumbsCache.at < ttl) {
    return websiteThumbsCache.map;
  }
  if (websiteThumbsPromise) return websiteThumbsPromise;

  websiteThumbsPromise = (async () => {
    const result: Record<string, string> = {};
    const used = new Set<string>();
    const queue = [...WEBSITES_CATALOG];

    // Keep concurrency gentle to respect Wikimedia Commons rate limits
    const concurrency = 2;
    const workers = Array.from({ length: concurrency }, async () => {
      while (queue.length > 0) {
        const site = queue.shift();
        if (!site) break;
        const primary = await searchWikimediaCommonsPhoto(site.atlasQuery, used);
        let chosen = primary;
        if (!chosen) {
          await new Promise((r) => setTimeout(r, 180));
          chosen = await searchWikimediaCommonsPhoto(`${site.title.split(' ')[0]} architecture monument`, used);
        }
        if (chosen && !used.has(chosen)) {
          used.add(chosen);
          result[site.slug] = chosen;
        }
        await new Promise((r) => setTimeout(r, 120));
      }
    });

    await Promise.all(workers);
    websiteThumbsCache = { map: result, at: Date.now() };
    websiteThumbsPromise = null;
    return result;
  })();

  return websiteThumbsPromise;
}
