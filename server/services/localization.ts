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
  bn: { hl: 'bn', gl: 'BD', ceid: 'BD:bn', label: 'Google News (BN)' },
  pa: { hl: 'pa', gl: 'IN', ceid: 'IN:pa', label: 'Google News (PA)' },
  ta: { hl: 'ta', gl: 'IN', ceid: 'IN:ta', label: 'Google News (TA)' },
  te: { hl: 'te', gl: 'IN', ceid: 'IN:te', label: 'Google News (TE)' },
  mr: { hl: 'mr', gl: 'IN', ceid: 'IN:mr', label: 'Google News (MR)' },
  gu: { hl: 'gu', gl: 'IN', ceid: 'IN:gu', label: 'Google News (GU)' },
  kn: { hl: 'kn', gl: 'IN', ceid: 'IN:kn', label: 'Google News (KN)' },
  ml: { hl: 'ml', gl: 'IN', ceid: 'IN:ml', label: 'Google News (ML)' },
  sw: { hl: 'sw', gl: 'KE', ceid: 'KE:sw', label: 'Google News (SW)' },
  am: { hl: 'am', gl: 'ET', ceid: 'ET:am', label: 'Google News (AM)' },
  yo: { hl: 'yo', gl: 'NG', ceid: 'NG:yo', label: 'Google News (YO)' },
  ha: { hl: 'ha', gl: 'NG', ceid: 'NG:ha', label: 'Google News (HA)' },
  af: { hl: 'af', gl: 'ZA', ceid: 'ZA:af', label: 'Google News (AF)' },
  ms: { hl: 'ms', gl: 'MY', ceid: 'MY:ms', label: 'Google Berita (MS)' },
  tl: { hl: 'tl', gl: 'PH', ceid: 'PH:tl', label: 'Google News (TL)' },
  ro: { hl: 'ro', gl: 'RO', ceid: 'RO:ro', label: 'Știri Google (RO)' },
  cs: { hl: 'cs', gl: 'CZ', ceid: 'CZ:cs', label: 'Zprávy Google (CS)' },
  hu: { hl: 'hu', gl: 'HU', ceid: 'HU:hu', label: 'Google Hírek (HU)' },
  sk: { hl: 'sk', gl: 'SK', ceid: 'SK:sk', label: 'Správy Google (SK)' },
  bg: { hl: 'bg', gl: 'BG', ceid: 'BG:bg', label: 'Google Новини (BG)' },
  sr: { hl: 'sr', gl: 'RS', ceid: 'RS:sr', label: 'Google Вести (SR)' },
  hr: { hl: 'hr', gl: 'HR', ceid: 'HR:hr', label: 'Google Vijesti (HR)' },
  da: { hl: 'da', gl: 'DK', ceid: 'DK:da', label: 'Google Nyheder (DA)' },
  no: { hl: 'no', gl: 'NO', ceid: 'NO:no', label: 'Google Nyheter (NO)' },
  fi: { hl: 'fi', gl: 'FI', ceid: 'FI:fi', label: 'Google Uutiset (FI)' },
  ca: { hl: 'ca', gl: 'ES', ceid: 'ES:ca', label: 'Google Notícies (CA)' },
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
  bn: 'bn',
  pa: 'pa',
  ta: 'ta',
  te: 'te',
  mr: 'mr',
  gu: 'gu',
  kn: 'kn',
  ml: 'ml',
  sw: 'sw',
  am: 'am',
  yo: 'yo',
  ha: 'ha',
  af: 'af',
  ms: 'ms',
  tl: 'tl',
  ro: 'ro',
  cs: 'cs',
  hu: 'hu',
  sk: 'sk',
  bg: 'bg',
  sr: 'sr',
  hr: 'hr',
  da: 'da',
  no: 'no',
  fi: 'fi',
  ca: 'ca',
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

  let article = wikiLang === 'en' ? await fetchSummary('en', targetTitle) : null;

  if (!article && wikiLang !== 'en' && targetTitle !== officialTitle) {
    article = await fetchSummary(wikiLang, targetTitle);
  }

  // Resolve exact canonical interlanguage article title from en.wikipedia langlinks
  if (!article && wikiLang !== 'en') {
    try {
      const llUrl =
        `https://en.wikipedia.org/w/api.php?action=query&prop=langlinks&redirects=1` +
        `&titles=${encodeURIComponent(officialTitle)}&lllang=${encodeURIComponent(wikiLang)}` +
        `&lllimit=1&format=json&origin=*`;
      await assertSafeExternalUrl(llUrl);
      const llRes = await fetch(llUrl, {
        headers: { 'User-Agent': WIKI_UA, Accept: 'application/json' },
        signal: AbortSignal.timeout(3500),
      });
      if (llRes.ok) {
        const llJson = (await llRes.json()) as {
          query?: { pages?: Record<string, { langlinks?: { '*'?: string }[] }> };
        };
        const pages = Object.values(llJson.query?.pages ?? {});
        const mappedTitle = pages[0]?.langlinks?.[0]?.['*'];
        if (mappedTitle) {
          article = await fetchSummary(wikiLang, mappedTitle);
        }
      }
    } catch {
      // fall through to direct summary / search
    }
  }

  if (!article && wikiLang !== 'en') {
    article = await fetchSummary(wikiLang, targetTitle);
  }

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

const BRAND_TOKEN = '⟦HAR_BRAND⟧';
const BATCH_SEP = '\n⟦HAR_S⟧\n';
const TR_CACHE_MAX = 15000;
const trCache = new Map<string, string>();
const trCooldownUntil = new Map<string, number>();

function protectBrand(text: string): string {
  return text.replace(/HeritageAR/g, BRAND_TOKEN);
}

function restoreBrand(text: string): string {
  return text.replace(/⟦HAR_BRAND⟧/g, 'HeritageAR');
}

function trCoolingDown(provider: string): boolean {
  return Date.now() < (trCooldownUntil.get(provider) ?? 0);
}

function trMarkCooldown(provider: string, seconds = 60) {
  trCooldownUntil.set(provider, Date.now() + seconds * 1000);
}

function trCacheGet(lang: Language, text: string): string | undefined {
  return trCache.get(`${lang}|${text}`);
}

function trCacheSet(lang: Language, text: string, value: string) {
  if (trCache.size >= TR_CACHE_MAX) {
    const first = trCache.keys().next().value;
    if (first !== undefined) trCache.delete(first);
  }
  trCache.set(`${lang}|${text}`, value);
}

async function translateViaGtx(texts: string[], targetLang: Language): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (trCoolingDown('gtx') || texts.length === 0) return out;
  const tl = targetLang === 'zh' ? 'zh-CN' : targetLang === 'he' ? 'iw' : targetLang;
  const joined = texts.map(protectBrand).join(BATCH_SEP);
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(tl)}&dt=t&q=${encodeURIComponent(joined)}`;
  try {
    await assertSafeExternalUrl(url);
    const res = await fetch(url, {
      headers: { Accept: 'application/json', 'User-Agent': WIKI_UA },
      signal: AbortSignal.timeout(4500),
    });
    if (res.status === 429 || res.status === 403) {
      trMarkCooldown('gtx', 90);
      return out;
    }
    if (!res.ok) return out;
    const data = (await res.json()) as [Array<[string, string]>];
    const translatedJoined = Array.isArray(data?.[0]) ? data[0].map((seg) => seg[0] ?? '').join('') : '';
    const parts = translatedJoined.split(/\s*⟦HAR_S⟧\s*/);
    if (parts.length === texts.length) {
      texts.forEach((orig, i) => {
        const val = restoreBrand(parts[i] ?? '').trim();
        if (val) out.set(orig, val);
      });
    }
  } catch {
    trMarkCooldown('gtx', 30);
  }
  return out;
}

async function translateViaMyMemory(texts: string[], targetLang: Language): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (trCoolingDown('mymemory') || texts.length === 0) return out;
  const tl = targetLang === 'zh' ? 'zh-CN' : targetLang;
  const subset = texts.slice(0, 6);
  await Promise.allSettled(
    subset.map(async (orig) => {
      if (orig.length > 480) return;
      const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(protectBrand(orig))}&langpair=en|${encodeURIComponent(tl)}`;
      try {
        await assertSafeExternalUrl(url);
        const res = await fetch(url, {
          headers: { Accept: 'application/json', 'User-Agent': WIKI_UA },
          signal: AbortSignal.timeout(4000),
        });
        if (res.status === 403 || res.status === 429) {
          trMarkCooldown('mymemory', 120);
          return;
        }
        if (!res.ok) return;
        const json = (await res.json()) as { responseData?: { translatedText?: string } };
        const val = restoreBrand(json.responseData?.translatedText ?? '').trim();
        if (val && val.toUpperCase() !== 'MYMEMORY WARNING') {
          out.set(orig, val);
        }
      } catch {
        // ignore single failure
      }
    }),
  );
  return out;
}

async function translateViaPollinations(texts: string[], targetLang: Language): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (trCoolingDown('pollinations') || texts.length === 0) return out;
  const langNames: Record<Language, string> = {
    en: 'English', tr: 'Turkish', ar: 'Arabic', es: 'Spanish', fr: 'French', de: 'German',
    it: 'Italian', pt: 'Portuguese', ru: 'Russian', zh: 'Simplified Chinese', ja: 'Japanese',
    ko: 'Korean', hi: 'Hindi', fa: 'Persian', id: 'Indonesian', vi: 'Vietnamese', nl: 'Dutch',
    pl: 'Polish', uk: 'Ukrainian', el: 'Greek', sv: 'Swedish', th: 'Thai', he: 'Hebrew', ur: 'Urdu',
    bn: 'Bengali', pa: 'Punjabi', ta: 'Tamil', te: 'Telugu', mr: 'Marathi', gu: 'Gujarati',
    kn: 'Kannada', ml: 'Malayalam', sw: 'Swahili', am: 'Amharic', yo: 'Yoruba', ha: 'Hausa',
    af: 'Afrikaans', ms: 'Malay', tl: 'Filipino', ro: 'Romanian', cs: 'Czech', hu: 'Hungarian',
    sk: 'Slovak', bg: 'Bulgarian', sr: 'Serbian', hr: 'Croatian', da: 'Danish', no: 'Norwegian',
    fi: 'Finnish', ca: 'Catalan',
  };
  const payload = texts.map(protectBrand);
  const url = 'https://text.pollinations.ai/openai';
  try {
    await assertSafeExternalUrl(url);
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(7000),
      body: JSON.stringify({
        model: 'openai-fast',
        temperature: 0,
        messages: [
          {
            role: 'system',
            content:
              `You are a strict UI & museum essay translator. Translate every string in the user's JSON array into ${langNames[targetLang] ?? targetLang}. ` +
              `Keep tokens like ${BRAND_TOKEN} untouched. Return ONLY a valid JSON array of translated strings of identical length, with no markdown fences or commentary.`,
          },
          { role: 'user', content: JSON.stringify(payload) },
        ],
      }),
    });
    if (res.status === 402 || res.status === 429) {
      trMarkCooldown('pollinations', 60);
      return out;
    }
    if (!res.ok) return out;
    const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const raw = (json.choices?.[0]?.message?.content ?? '').trim().replace(/^```(?:json)?\s*|\s*```$/g, '');
    const arr = JSON.parse(raw) as unknown;
    if (Array.isArray(arr) && arr.length === texts.length) {
      texts.forEach((orig, i) => {
        const item = arr[i];
        if (typeof item === 'string' && item.trim()) {
          out.set(orig, restoreBrand(item).trim());
        }
      });
    }
  } catch {
    trMarkCooldown('pollinations', 45);
  }
  return out;
}

export async function translateTextsBatch(
  texts: string[],
  targetLang: Language,
): Promise<{ translations: Record<string, string>; missing: string[] }> {
  const translations: Record<string, string> = {};
  if (process.env.NODE_ENV === 'test' || targetLang === 'en') {
    for (const t of texts) translations[t] = t;
    return { translations, missing: [] };
  }

  const unique = [...new Set(texts.map((t) => t.trim()).filter((t) => t.length > 0 && t.length <= 2000))];
  const missing: string[] = [];

  for (const t of unique) {
    if (t === 'HeritageAR') {
      translations[t] = 'HeritageAR';
      continue;
    }
    const cached = trCacheGet(targetLang, t);
    if (cached) {
      translations[t] = cached;
    } else {
      missing.push(t);
    }
  }

  if (missing.length > 0) {
    // Try GTX in batches of 20
    let remaining = [...missing];
    for (let i = 0; i < remaining.length; i += 20) {
      if (trCoolingDown('gtx')) break;
      const chunk = remaining.slice(i, i + 20);
      const got = await translateViaGtx(chunk, targetLang);
      for (const [k, v] of got.entries()) {
        translations[k] = v;
        trCacheSet(targetLang, k, v);
      }
    }
    remaining = missing.filter((m) => !translations[m]);

    if (remaining.length > 0 && !trCoolingDown('mymemory')) {
      const got = await translateViaMyMemory(remaining, targetLang);
      for (const [k, v] of got.entries()) {
        translations[k] = v;
        trCacheSet(targetLang, k, v);
      }
      remaining = missing.filter((m) => !translations[m]);
    }

    if (remaining.length > 0 && !trCoolingDown('pollinations')) {
      const got = await translateViaPollinations(remaining.slice(0, 25), targetLang);
      for (const [k, v] of got.entries()) {
        translations[k] = v;
        trCacheSet(targetLang, k, v);
      }
      remaining = missing.filter((m) => !translations[m]);
    }

    return { translations, missing: remaining };
  }

  return { translations, missing: [] };
}

