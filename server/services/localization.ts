import type { Language } from '../../shared/contracts.ts';
import { assertSafeExternalUrl } from '../lib/security.ts';

export interface LocalizedWikidataLabel {
  label: string;
  description: string | null;
}

export interface LocalizedWikiArticle {
  title: string;
  extract: string;
  url: string | null;
  lang: string;
}

export interface GoogleNewsLocaleConfig {
  hl: string;
  gl: string;
  ceid: string;
  label: string;
}

const GOOGLE_NEWS_LOCALES: Record<Language, GoogleNewsLocaleConfig> = {
  en: { hl: 'en-US', gl: 'US', ceid: 'US:en', label: 'Google News (EN)' },
  tr: { hl: 'tr', gl: 'TR', ceid: 'TR:tr', label: 'Google Haberler (TR)' },
  ar: { hl: 'ar', gl: 'EG', ceid: 'EG:ar', label: 'أخبار Google (AR)' },
  es: { hl: 'es-419', gl: 'ES', ceid: 'ES:es', label: 'Google Noticias (ES)' },
  fr: { hl: 'fr', gl: 'FR', ceid: 'FR:fr', label: 'Google Actualités (FR)' },
  de: { hl: 'de', gl: 'DE', ceid: 'DE:de', label: 'Google News (DE)' },
  it: { hl: 'it', gl: 'IT', ceid: 'IT:it', label: 'Google News (IT)' },
  pt: { hl: 'pt-BR', gl: 'BR', ceid: 'BR:pt-419', label: 'Google Notícias (PT)' },
  ru: { hl: 'ru', gl: 'RU', ceid: 'RU:ru', label: 'Google Новости (RU)' },
  zh: { hl: 'zh-CN', gl: 'CN', ceid: 'CN:zh-Hans', label: 'Google 新闻 (ZH)' },
  ja: { hl: 'ja', gl: 'JP', ceid: 'JP:ja', label: 'Google ニュース (JA)' },
  ko: { hl: 'ko', gl: 'KR', ceid: 'KR:ko', label: 'Google 뉴스 (KO)' },
  hi: { hl: 'hi', gl: 'IN', ceid: 'IN:hi', label: 'Google समाचार (HI)' },
  fa: { hl: 'fa', gl: 'IR', ceid: 'IR:fa', label: 'Google News (FA)' },
  id: { hl: 'id', gl: 'ID', ceid: 'ID:id', label: 'Google Berita (ID)' },
  vi: { hl: 'vi', gl: 'VN', ceid: 'VN:vi', label: 'Google Tin tức (VI)' },
  nl: { hl: 'nl', gl: 'NL', ceid: 'NL:nl', label: 'Google Nieuws (NL)' },
  pl: { hl: 'pl', gl: 'PL', ceid: 'PL:pl', label: 'Google Wiadomości (PL)' },
  uk: { hl: 'uk', gl: 'UA', ceid: 'UA:uk', label: 'Google Новини (UK)' },
  el: { hl: 'el', gl: 'GR', ceid: 'GR:el', label: 'Ειδήσεις Google (EL)' },
  sv: { hl: 'sv', gl: 'SE', ceid: 'SE:sv', label: 'Google Nyheter (SV)' },
  th: { hl: 'th', gl: 'TH', ceid: 'TH:th', label: 'Google News (TH)' },
  he: { hl: 'he', gl: 'IL', ceid: 'IL:he', label: 'חדשות Google (HE)' },
  ur: { hl: 'ur', gl: 'PK', ceid: 'PK:ur', label: 'Google News (UR)' },
};

const WIKI_LANG_MAP: Record<Language, string> = {
  en: 'en',
  tr: 'tr',
  ar: 'ar',
  es: 'es',
  fr: 'fr',
  de: 'de',
  it: 'it',
  pt: 'pt',
  ru: 'ru',
  zh: 'zh',
  ja: 'ja',
  ko: 'ko',
  hi: 'hi',
  fa: 'fa',
  id: 'id',
  vi: 'vi',
  nl: 'nl',
  pl: 'pl',
  uk: 'uk',
  el: 'el',
  sv: 'sv',
  th: 'th',
  he: 'he',
  ur: 'ur',
};

const WIKI_UA = process.env.WIKIDATA_USER_AGENT || 'HeritageAR-GlobalAtlas/2.0 (https://heritagear.local)';
const LABEL_TTL_MS = 24 * 60 * 60 * 1000;
const ARTICLE_TTL_MS = 6 * 60 * 60 * 1000;

const labelCache = new Map<string, { at: number; map: Map<string, LocalizedWikidataLabel> }>();
const labelInflight = new Map<string, Promise<Map<string, LocalizedWikidataLabel>>>();
const articleCache = new Map<string, { at: number; article: LocalizedWikiArticle | null }>();

export function getWikiLang(lang: string): string {
  return WIKI_LANG_MAP[lang as Language] ?? 'en';
}

export function getGoogleNewsLocale(lang: Language): GoogleNewsLocaleConfig {
  return GOOGLE_NEWS_LOCALES[lang] ?? GOOGLE_NEWS_LOCALES.en;
}

export function getGoogleNewsRssUrl(lang: Language): { source: string; url: string } {
  const cfg = getGoogleNewsLocale(lang);
  return {
    source: cfg.label,
    url: `https://news.google.com/rss?hl=${encodeURIComponent(cfg.hl)}&gl=${encodeURIComponent(cfg.gl)}&ceid=${encodeURIComponent(cfg.ceid)}`,
  };
}

function getWikidataLangCandidates(lang: Language): string[] {
  if (lang === 'zh') return ['zh', 'zh-hans', 'zh-cn', 'en'];
  if (lang === 'pt') return ['pt', 'pt-br', 'en'];
  return [lang, 'en'];
}

export async function getWikidataLabelsBatch(
  qids: string[],
  lang: Language,
): Promise<Map<string, LocalizedWikidataLabel>> {
  if (lang === 'en' || lang === 'tr' || lang === 'ar' || process.env.NODE_ENV === 'test') {
    return new Map();
  }

  const validQids = [...new Set(qids.filter((q) => /^Q\d+$/.test(q)))];
  if (validQids.length === 0) return new Map();

  const cached = labelCache.get(lang);
  if (cached && Date.now() - cached.at < LABEL_TTL_MS) {
    const missing = validQids.some((q) => !cached.map.has(q));
    if (!missing) return cached.map;
  }

  const inflightKey = lang;
  const existing = labelInflight.get(inflightKey);
  if (existing) return existing;

  const task = (async () => {
    const out = new Map<string, LocalizedWikidataLabel>(cached?.map ?? []);
    const candidates = getWikidataLangCandidates(lang);
    const langsParam = candidates.join('|');
    const missingQids = validQids.filter((q) => !out.has(q));

    const batches: string[][] = [];
    for (let i = 0; i < missingQids.length; i += 45) {
      batches.push(missingQids.slice(i, i + 45));
    }

    await Promise.allSettled(
      batches.map(async (batch) => {
        const url =
          `https://www.wikidata.org/w/api.php?action=wbgetentities` +
          `&ids=${encodeURIComponent(batch.join('|'))}` +
          `&props=labels|descriptions&languages=${encodeURIComponent(langsParam)}` +
          `&format=json&origin=*`;
        try {
          await assertSafeExternalUrl(url);
          const res = await fetch(url, {
            headers: { 'User-Agent': WIKI_UA, Accept: 'application/json' },
            signal: AbortSignal.timeout(4500),
          });
          if (!res.ok) return;
          const data = (await res.json()) as {
            entities?: Record<
              string,
              {
                labels?: Record<string, { value: string }>;
                descriptions?: Record<string, { value: string }>;
              }
            >;
          };
          for (const qid of batch) {
            const entity = data.entities?.[qid];
            if (!entity) continue;
            let label: string | undefined;
            for (const code of candidates) {
              if (code === 'en' && label) break;
              const v = entity.labels?.[code]?.value;
              if (v) {
                label = v;
                break;
              }
            }
            let description: string | null = null;
            for (const code of candidates) {
              if (code === 'en') break;
              const d = entity.descriptions?.[code]?.value;
              if (d) {
                description = d;
                break;
              }
            }
            if (label) {
              out.set(qid, { label, description });
            }
          }
        } catch {
          // Graceful fallback to existing seed translations on network errors/timeouts
        }
      }),
    );

    if (out.size > 0) {
      labelCache.set(lang, { at: Date.now(), map: out });
    }
    return out;
  })();

  labelInflight.set(inflightKey, task);
  try {
    return await task;
  } finally {
    labelInflight.delete(inflightKey);
  }
}

export async function getLocalizedWikiArticle(
  officialTitle: string,
  lang: Language,
  qid?: string | null,
): Promise<LocalizedWikiArticle | null> {
  if (process.env.NODE_ENV === 'test') return null;
  const wikiLang = getWikiLang(lang);
  const cacheKey = `${wikiLang}:${qid ?? officialTitle.toLowerCase()}`;
  const cached = articleCache.get(cacheKey);
  if (cached && Date.now() - cached.at < ARTICLE_TTL_MS) {
    return cached.article;
  }

  let targetTitle = officialTitle;

  // Prefer exact Wikidata sitelink title in the requested language when available
  if (qid && /^Q\d+$/.test(qid) && wikiLang !== 'en') {
    const siteKey = `${wikiLang}wiki`;
    try {
      const wdUrl =
        `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${qid}` +
        `&props=sitelinks&sitefilter=${encodeURIComponent(siteKey)}&format=json&origin=*`;
      await assertSafeExternalUrl(wdUrl);
      const wdRes = await fetch(wdUrl, {
        headers: { 'User-Agent': WIKI_UA, Accept: 'application/json' },
        signal: AbortSignal.timeout(3500),
      });
      if (wdRes.ok) {
        const wdJson = (await wdRes.json()) as {
          entities?: Record<string, { sitelinks?: Record<string, { title?: string }> }>;
        };
        const siteTitle = wdJson.entities?.[qid]?.sitelinks?.[siteKey]?.title;
        if (siteTitle) targetTitle = siteTitle;
      }
    } catch {
      // fall through to title search
    }
  }

  const fetchSummary = async (l: string, t: string): Promise<LocalizedWikiArticle | null> => {
    try {
      const url = `https://${l}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(t.replace(/\s+/g, '_'))}`;
      await assertSafeExternalUrl(url);
      const res = await fetch(url, {
        headers: { 'User-Agent': WIKI_UA, Accept: 'application/json' },
        signal: AbortSignal.timeout(3800),
      });
      if (!res.ok) return null;
      const json = (await res.json()) as {
        type?: string;
        title?: string;
        extract?: string;
        content_urls?: { desktop?: { page?: string } };
      };
      if (!json.extract || json.type === 'disambiguation') return null;
      return {
        title: json.title ?? t,
        extract: json.extract,
        url: json.content_urls?.desktop?.page ?? null,
        lang: l,
      };
    } catch {
      return null;
    }
  };

  let article = await fetchSummary(wikiLang, targetTitle);

  if (!article && wikiLang !== 'en') {
    try {
      const searchUrl =
        `https://${wikiLang}.wikipedia.org/w/api.php?action=query&list=search` +
        `&srsearch=${encodeURIComponent(officialTitle)}&srlimit=1&format=json&origin=*`;
      await assertSafeExternalUrl(searchUrl);
      const sRes = await fetch(searchUrl, {
        headers: { 'User-Agent': WIKI_UA, Accept: 'application/json' },
        signal: AbortSignal.timeout(3200),
      });
      if (sRes.ok) {
        const sJson = (await sRes.json()) as { query?: { search?: { title: string }[] } };
        const bestTitle = sJson.query?.search?.[0]?.title;
        if (bestTitle) {
          article = await fetchSummary(wikiLang, bestTitle);
        }
      }
    } catch {
      // fall through
    }
  }

  if (articleCache.size > 600) {
    const oldest = articleCache.keys().next().value;
    if (oldest !== undefined) articleCache.delete(oldest);
  }
  articleCache.set(cacheKey, { at: Date.now(), article });
  return article;
}
