import { useEffect, useMemo, useState } from 'react';
import type { Language } from '../../shared/contracts.ts';
import { api } from './api.ts';

const BRAND_TOKEN = 'HAR_BRAND_KEEP';
const STORAGE_PREFIX = 'heritagear_i18n_v3:';
const MAX_CACHE_ENTRIES_PER_LANG = 1800;
const SEP = '\n[[[SEP]]]\n';
const SEP_REGEX = /\s*\[\[\[\s*SEP\s*\]\]\]\s*/i;

const memCaches = new Map<Language, Map<string, string>>();
const loadedLangs = new Set<Language>();
const saveTimers = new Map<Language, number>();
const inFlight = new Map<string, Promise<string>>();
const cooldownUntil = new Map<string, number>();

type OnDeviceTranslator = {
  translate: (text: string) => Promise<string>;
};
const onDeviceTranslators = new Map<string, Promise<OnDeviceTranslator | null>>();

function getLangCache(lang: Language): Map<string, string> {
  let map = memCaches.get(lang);
  if (!map) {
    map = new Map<string, string>();
    memCaches.set(lang, map);
  }
  if (!loadedLangs.has(lang) && typeof window !== 'undefined') {
    loadedLangs.add(lang);
    try {
      const raw = window.localStorage.getItem(STORAGE_PREFIX + lang);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, string>;
        for (const [k, v] of Object.entries(parsed)) {
          if (typeof v === 'string' && v) map.set(k, v);
        }
      }
    } catch {
      // ignore corrupted storage
    }
  }
  return map;
}

function scheduleSaveCache(lang: Language) {
  if (typeof window === 'undefined') return;
  if (saveTimers.has(lang)) return;
  const id = window.setTimeout(() => {
    saveTimers.delete(lang);
    const map = memCaches.get(lang);
    if (!map) return;
    try {
      const entries = [...map.entries()].slice(-MAX_CACHE_ENTRIES_PER_LANG);
      const obj: Record<string, string> = {};
      for (const [k, v] of entries) obj[k] = v;
      window.localStorage.setItem(STORAGE_PREFIX + lang, JSON.stringify(obj));
    } catch {
      // quota exceeded — keep in-memory cache working
    }
  }, 450);
  saveTimers.set(lang, id);
}

export function getCachedTranslation(text: string, lang: Language): string | null {
  const trimmed = text.trim();
  if (!trimmed || lang === 'en' || trimmed === 'HeritageAR') return trimmed;
  return getLangCache(lang).get(trimmed) ?? null;
}

function setCachedTranslation(lang: Language, source: string, translated: string) {
  const map = getLangCache(lang);
  if (map.size >= MAX_CACHE_ENTRIES_PER_LANG) {
    const first = map.keys().next().value;
    if (first !== undefined) map.delete(first);
  }
  map.set(source, translated);
  scheduleSaveCache(lang);
}

function protectBrand(text: string): string {
  return text.replace(/HeritageAR/g, BRAND_TOKEN);
}

function restoreBrand(text: string): string {
  return text.replace(/HAR_BRAND_KEEP/gi, 'HeritageAR');
}

export function isTranslatableText(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed || trimmed.length < 2) return false;
  if (trimmed === 'HeritageAR') return false;
  // Skip pure numbers, years, coordinates, symbols, URLs, emails, and shortcuts
  if (/^[\d\s.,:;+\-−–—/\\|·•×%$€£¥°'"()[\]{}<>#@!?&*=^~`]+$/.test(trimmed)) return false;
  if (/^(https?:\/\/|\/[a-z0-9/_-]+|⌘|Ctrl|Cmd|Alt|Shift|Esc|\+\d+\s*XP$)/i.test(trimmed)) return false;
  if (/^[\w.+-]+@[\w-]+\.[\w.-]+$/.test(trimmed)) return false;
  if (/^\d+\s*(BCE|CE|BC|AD|MÖ|MS|km|m|cm|mm|kg|s|ms|px|%|×)$/i.test(trimmed)) return false;
  // Must contain at least two letters in any script
  const letters = trimmed.match(/\p{L}/gu);
  if (!letters || letters.length < 2) return false;
  return true;
}

function isCoolingDown(provider: string): boolean {
  return Date.now() < (cooldownUntil.get(provider) ?? 0);
}

function markCooldown(provider: string, seconds: number) {
  cooldownUntil.set(provider, Date.now() + seconds * 1000);
}

function mapTargetLang(lang: Language): string {
  if (lang === 'zh') return 'zh-CN';
  if (lang === 'he') return 'iw';
  return lang;
}

async function getOnDeviceTranslator(lang: Language): Promise<OnDeviceTranslator | null> {
  if (typeof window === 'undefined') return null;
  const g = globalThis as unknown as {
    Translator?: {
      availability?: (opts: { sourceLanguage: string; targetLanguage: string }) => Promise<string>;
      create: (opts: { sourceLanguage: string; targetLanguage: string }) => Promise<OnDeviceTranslator>;
    };
  };
  if (!g.Translator?.create) return null;
  const key = `en->${lang}`;
  let existing = onDeviceTranslators.get(key);
  if (!existing) {
    existing = (async () => {
      try {
        if (g.Translator?.availability) {
          const status = await g.Translator.availability({ sourceLanguage: 'en', targetLanguage: lang });
          if (status === 'unavailable') return null;
        }
        return await g.Translator!.create({ sourceLanguage: 'en', targetLanguage: lang });
      } catch {
        return null;
      }
    })();
    onDeviceTranslators.set(key, existing);
  }
  return existing;
}

async function fetchBrowserGtxBatch(texts: string[], lang: Language): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (texts.length === 0 || isCoolingDown('browser-gtx')) return out;
  const tl = mapTargetLang(lang);
  const joined = texts.map(protectBrand).join(SEP);
  const url =
    `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(tl)}` +
    `&dt=t&q=${encodeURIComponent(joined)}`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(6500) });
    if (res.status === 429 || res.status === 403) {
      markCooldown('browser-gtx', 45);
      return out;
    }
    if (!res.ok) return out;
    const data = (await res.json()) as [Array<[string, string]>];
    const full = Array.isArray(data?.[0]) ? data[0].map((part) => part?.[0] ?? '').join('') : '';
    const pieces = full.split(SEP_REGEX);
    if (pieces.length === texts.length) {
      texts.forEach((orig, i) => {
        const cleaned = restoreBrand(pieces[i] ?? '').trim();
        if (cleaned) out.set(orig, cleaned);
      });
    } else if (texts.length > 1) {
      // Fallback: split into halves recursively to isolate any string containing tricky newlines
      const mid = Math.ceil(texts.length / 2);
      const [a, b] = await Promise.all([
        fetchBrowserGtxBatch(texts.slice(0, mid), lang),
        fetchBrowserGtxBatch(texts.slice(mid), lang),
      ]);
      a.forEach((v, k) => out.set(k, v));
      b.forEach((v, k) => out.set(k, v));
    } else if (full.trim()) {
      out.set(texts[0], restoreBrand(full).trim());
    }
  } catch {
    markCooldown('browser-gtx', 20);
  }
  return out;
}

async function fetchBrowserMyMemory(texts: string[], lang: Language): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (texts.length === 0 || isCoolingDown('browser-mm')) return out;
  const tl = lang === 'zh' ? 'zh-CN' : lang;
  const chunk = texts.slice(0, 6);
  await Promise.allSettled(
    chunk.map(async (orig) => {
      if (orig.length > 480) return;
      const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(protectBrand(orig))}&langpair=en|${encodeURIComponent(tl)}`;
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
        if (res.status === 429 || res.status === 403) {
          markCooldown('browser-mm', 60);
          return;
        }
        if (!res.ok) return;
        const json = (await res.json()) as { responseData?: { translatedText?: string } };
        const val = restoreBrand(json.responseData?.translatedText ?? '').trim();
        if (val && !val.toUpperCase().includes('MYMEMORY WARNING')) {
          out.set(orig, val);
        }
      } catch {
        // ignore single failure
      }
    }),
  );
  return out;
}

const FAILED_COOLDOWN_MS = 10 * 60_000;
const failedCooldown = new Map<string, number>();

function isFailedRecently(lang: Language, text: string): boolean {
  const until = failedCooldown.get(`${lang}|${text}`);
  if (!until) return false;
  if (Date.now() > until) {
    failedCooldown.delete(`${lang}|${text}`);
    return false;
  }
  return true;
}

function markFailedRecently(lang: Language, text: string): void {
  failedCooldown.set(`${lang}|${text}`, Date.now() + FAILED_COOLDOWN_MS);
  if (failedCooldown.size > 4000) {
    const now = Date.now();
    for (const [k, until] of failedCooldown.entries()) {
      if (now > until) failedCooldown.delete(k);
    }
  }
}

async function fetchServerFallback(texts: string[], lang: Language): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (texts.length === 0 || isCoolingDown('server-tr')) return out;
  try {
    const res = await api.translateTexts(texts.slice(0, 35), lang);
    for (const [k, v] of Object.entries(res.translations ?? {})) {
      if (typeof v === 'string' && v.trim()) {
        out.set(k, restoreBrand(v).trim());
      }
    }
    if (out.size === 0 && (res.missing?.length ?? 0) > 0) {
      markCooldown('server-tr', 45);
    }
  } catch (err) {
    const status = (err as { status?: number } | null)?.status;
    markCooldown('server-tr', status === 429 ? 90 : 35);
  }
  return out;
}

export async function translateTexts(rawTexts: string[], lang: Language): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  if (lang === 'en') {
    for (const t of rawTexts) result.set(t.trim(), t.trim());
    return result;
  }

  const cache = getLangCache(lang);
  const unique = [...new Set(rawTexts.map((t) => t.trim()).filter((t) => t.length > 0))];
  const pending: string[] = [];
  const waitPromises: Promise<void>[] = [];

  for (const text of unique) {
    if (!isTranslatableText(text)) {
      result.set(text, text);
      continue;
    }
    const cached = cache.get(text);
    if (cached) {
      result.set(text, cached);
      continue;
    }
    if (isFailedRecently(lang, text)) {
      result.set(text, text);
      continue;
    }
    const flyKey = `${lang}|${text}`;
    const existing = inFlight.get(flyKey);
    if (existing) {
      waitPromises.push(
        existing.then((val) => {
          result.set(text, val);
        }),
      );
      continue;
    }
    pending.push(text);
  }

  if (pending.length > 0) {
    const resolvers = new Map<string, (val: string) => void>();
    for (const text of pending) {
      const flyKey = `${lang}|${text}`;
      const p = new Promise<string>((resolve) => {
        resolvers.set(text, resolve);
      });
      inFlight.set(flyKey, p);
    }

    const resolveItem = (orig: string, val: string, fromSuccess = true) => {
      const finalVal = val.trim() || orig;
      result.set(orig, finalVal);
      if (finalVal !== orig) {
        setCachedTranslation(lang, orig, finalVal);
      } else if (!fromSuccess) {
        markFailedRecently(lang, orig);
      }
      const resFn = resolvers.get(orig);
      if (resFn) {
        resFn(finalVal);
        resolvers.delete(orig);
      }
      inFlight.delete(`${lang}|${orig}`);
    };

    try {
      // 1) Try Chrome Built-in On-Device Translator if available
      const localTr = await getOnDeviceTranslator(lang);
      if (localTr) {
        await Promise.allSettled(
          pending.map(async (orig) => {
            try {
              const out = restoreBrand(await localTr.translate(protectBrand(orig))).trim();
              if (out) resolveItem(orig, out);
            } catch {
              // fall through to network providers
            }
          }),
        );
      }

      // 2) Try browser-direct Google GTX in smart batches (~1400 chars per call)
      let remaining = pending.filter((p) => resolvers.has(p));
      if (remaining.length > 0 && !isCoolingDown('browser-gtx')) {
        const chunks: string[][] = [];
        let cur: string[] = [];
        let curLen = 0;
        for (const item of remaining) {
          if (cur.length >= 16 || (cur.length > 0 && curLen + item.length > 1350)) {
            chunks.push(cur);
            cur = [];
            curLen = 0;
          }
          cur.push(item);
          curLen += item.length + SEP.length;
        }
        if (cur.length > 0) chunks.push(cur);

        // Execute up to 3 chunks in parallel for snappy page flips
        for (let i = 0; i < chunks.length; i += 3) {
          const wave = chunks.slice(i, i + 3);
          const waveRes = await Promise.all(wave.map((c) => fetchBrowserGtxBatch(c, lang)));
          for (const map of waveRes) {
            map.forEach((v, k) => resolveItem(k, v));
          }
        }
      }

      // 3) Fallback to server translation proxy (with server cache + multi-provider fallback)
      remaining = pending.filter((p) => resolvers.has(p));
      if (remaining.length > 0 && !isCoolingDown('server-tr')) {
        const serverMap = await fetchServerFallback(remaining, lang);
        serverMap.forEach((v, k) => resolveItem(k, v));
      }

      // 4) Fallback to browser-direct MyMemory for remaining short items
      remaining = pending.filter((p) => resolvers.has(p));
      if (remaining.length > 0 && !isCoolingDown('browser-mm')) {
        const mmMap = await fetchBrowserMyMemory(remaining, lang);
        mmMap.forEach((v, k) => resolveItem(k, v));
      }
    } finally {
      // Always settle remaining promises cleanly and mark cooldown so we don't spam retries
      for (const orig of [...resolvers.keys()]) {
        resolveItem(orig, orig, false);
      }
    }
  }

  if (waitPromises.length > 0) {
    await Promise.all(waitPromises);
  }

  return result;
}

export function useTranslatedText(text: string | null | undefined, lang: Language): string {
  const source = text ?? '';
  const [translated, setTranslated] = useState<{ lang: Language; source: string; value: string }>(() => {
    if (!source || lang === 'en') return { lang, source, value: source };
    const cached = getCachedTranslation(source, lang);
    return { lang, source, value: cached ?? source };
  });

  useEffect(() => {
    if (!source || lang === 'en' || !isTranslatableText(source)) {
      setTranslated({ lang, source, value: source });
      return;
    }
    const cached = getCachedTranslation(source, lang);
    if (cached) {
      setTranslated({ lang, source, value: cached });
      return;
    }
    let alive = true;
    translateTexts([source], lang).then((map) => {
      if (!alive) return;
      const val = map.get(source.trim()) ?? source;
      setTranslated({ lang, source, value: val });
    });
    return () => {
      alive = false;
    };
  }, [source, lang]);

  if (!source || lang === 'en') return source;
  if (translated.lang === lang && translated.source === source) return translated.value;
  return getCachedTranslation(source, lang) ?? source;
}

export function useTranslatedList(texts: string[], lang: Language): Record<string, string> {
  const key = useMemo(() => texts.join('\u0001'), [texts]);
  const [map, setMap] = useState<Record<string, string>>({});

  useEffect(() => {
    if (lang === 'en' || texts.length === 0) {
      setMap({});
      return;
    }
    const initial: Record<string, string> = {};
    const missing: string[] = [];
    for (const raw of texts) {
      const t = raw.trim();
      if (!t || !isTranslatableText(t)) continue;
      const c = getCachedTranslation(t, lang);
      if (c) initial[t] = c;
      else missing.push(t);
    }
    if (Object.keys(initial).length > 0) setMap(initial);
    if (missing.length === 0) return;

    let alive = true;
    translateTexts(missing, lang).then((res) => {
      if (!alive) return;
      const next: Record<string, string> = { ...initial };
      res.forEach((v, k) => {
        next[k] = v;
      });
      setMap(next);
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, lang]);

  return map;
}
