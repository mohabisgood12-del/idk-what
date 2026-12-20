import type {
  AssistantAnswerDTO,
  AssistantCitationDTO,
  AssistantModelDTO,
  Language,
} from '../../shared/contracts.ts';
import type { AppStore } from '../store.ts';
import type { SeedLocation } from '../data/seed.ts';
import { normalizeTurkish } from '../lib/geo.ts';
import { assertSafeExternalUrl } from '../lib/security.ts';
import { fetchWorldMonitorNews } from './chronosService.ts';

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'about', 'what', 'when', 'where', 'who', 'why', 'how',
  'was', 'were', 'are', 'is', 'in', 'on', 'at', 'of', 'to', 'from', 'tell', 'me',
  'this', 'that', 'does', 'did', 'can', 'has', 'have', 'which', 'many', 'today', 'latest',
  'news', 'recent', 'current', 'now', 'currently', 'explain', 'compare', 'history',
  'nedir', 'ne', 'zaman', 'nerede', 'kim', 'nasil', 'nasıl', 've', 'ile', 'bir', 'bu', 'hakkinda',
]);

const ALLOWED_AI_HOSTS = new Set([
  'text.pollinations.ai',
  'router.huggingface.co',
  'api.duckduckgo.com',
]);

const POLLINATIONS_ENDPOINT = 'https://text.pollinations.ai/openai';
const HF_ROUTER_ENDPOINT = 'https://router.huggingface.co/v1/chat/completions';

const HF_MODEL_MAP: Record<string, string> = {
  'hf-qwen': 'Qwen/Qwen2.5-72B-Instruct',
  'hf-llama': 'meta-llama/Llama-3.3-70B-Instruct',
};

const POLLINATIONS_MODEL_ALLOWLIST = new Set([
  'openai-fast',
  'gpt-oss-20b',
  'gpt-oss',
  'ovh-reasoning',
  'mistral',
]);

// Smart response cache & cooldown circuit breaker (avoids burning free-tier cooldowns)
const RESPONSE_CACHE_TTL_MS = 1000 * 60 * 20; // 20 min
const RESPONSE_CACHE_MAX = 250;
const responseCache = new Map<string, { answer: AssistantAnswerDTO; at: number }>();
const providerCooldownUntil = new Map<string, number>();

function cacheKeyFor(question: string, lang: Language, webSearch: boolean, locationId?: string | null): string {
  const normQ = normalizeTurkish(question).replace(/[^a-z0-9]+/g, ' ').trim();
  return `${lang}|${webSearch ? 1 : 0}|${locationId ?? ''}|${normQ}`;
}

function getCachedAnswer(key: string): AssistantAnswerDTO | null {
  const entry = responseCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.at > RESPONSE_CACHE_TTL_MS) {
    responseCache.delete(key);
    return null;
  }
  return entry.answer;
}

function setCachedAnswer(key: string, answer: AssistantAnswerDTO) {
  if (responseCache.size >= RESPONSE_CACHE_MAX) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey) responseCache.delete(oldestKey);
  }
  responseCache.set(key, { answer, at: Date.now() });
}

function isCoolingDown(provider: string): boolean {
  const until = providerCooldownUntil.get(provider) ?? 0;
  return Date.now() < until;
}

function markCooldown(provider: string, seconds = 45) {
  providerCooldownUntil.set(provider, Date.now() + Math.max(10, Math.min(180, seconds)) * 1000);
}

interface WebSnippet {
  tag: string;
  label: string;
  text: string;
  url: string | null;
  sourceName: string;
  kind: 'web' | 'news';
}

export function listAvailableAiModels(): AssistantModelDTO[] {
  const hasHfToken = Boolean(process.env.HF_TOKEN?.trim());
  return [
    {
      id: 'auto',
      label: 'Auto (Free AI + Live Web)',
      provider: hasHfToken ? 'hf-router / pollinations' : 'pollinations',
      tier: 'keyless',
      available: true,
      description: 'Automatically picks the fastest live model grounded in web & atlas sources.',
    },
    {
      id: 'openai-fast',
      label: 'OpenAI Fast (Keyless)',
      provider: 'pollinations',
      tier: 'keyless',
      available: true,
      description: 'Low-latency free chat model with zero API key required.',
    },
    {
      id: 'gpt-oss-20b',
      label: 'GPT-OSS 20B (Keyless)',
      provider: 'pollinations',
      tier: 'keyless',
      available: true,
      description: 'Open-weight reasoning and historical synthesis model.',
    },
    {
      id: 'gpt-oss',
      label: 'GPT-OSS (Keyless)',
      provider: 'pollinations',
      tier: 'keyless',
      available: true,
      description: 'Balanced open-weight assistant for deeper essays and comparisons.',
    },
    {
      id: 'ovh-reasoning',
      label: 'OVH Reasoning (Keyless)',
      provider: 'pollinations',
      tier: 'keyless',
      available: true,
      description: 'Step-by-step analytical model for timelines and architecture questions.',
    },
    {
      id: 'hf-qwen',
      label: hasHfToken ? 'Qwen 2.5 72B (HF Router)' : 'Qwen 2.5 72B (HF Token optional)',
      provider: 'huggingface',
      tier: 'hf-router',
      available: hasHfToken,
      description: hasHfToken
        ? 'Direct Hugging Face Inference Router endpoint enabled on server.'
        : 'Uses server HF_TOKEN when configured; falls back automatically to free models.',
    },
    {
      id: 'hf-llama',
      label: hasHfToken ? 'Llama 3.3 70B (HF Router)' : 'Llama 3.3 70B (HF Token optional)',
      provider: 'huggingface',
      tier: 'hf-router',
      available: hasHfToken,
      description: hasHfToken
        ? 'Direct Hugging Face Inference Router endpoint enabled on server.'
        : 'Uses server HF_TOKEN when configured; falls back automatically to free models.',
    },
    {
      id: 'extractive',
      label: 'Verified Atlas Only (Offline)',
      provider: 'local',
      tier: 'local',
      available: true,
      description: 'Strictly extracts passages from local HeritageAR records with zero network calls.',
    },
  ];
}

function detectLanguage(question: string, explicit?: Language): Language {
  if (explicit) return explicit;
  if (/[\u0590-\u05FF]/.test(question)) return 'he';
  if (/[\u0600-\u06FF]/.test(question)) {
    if (/[پچژگک]/.test(question)) return 'fa';
    if (/[ٹڈڑںےھ]/.test(question)) return 'ur';
    return 'ar';
  }
  if (/[\u0900-\u097F]/.test(question)) return 'hi';
  if (/[\u0E00-\u0E7F]/.test(question)) return 'th';
  if (/[\u3040-\u30FF]/.test(question)) return 'ja';
  if (/[\uAC00-\uD7AF]/.test(question)) return 'ko';
  if (/[\u4E00-\u9FFF]/.test(question)) return 'zh';
  if (/[\u0370-\u03FF]/.test(question)) return 'el';
  if (/[\u0400-\u04FF]/.test(question)) {
    if (/[іїєґІЇЄҐ]/.test(question)) return 'uk';
    return 'ru';
  }
  if (/[ğüşöçıİĞÜŞÖÇ]|\b(nedir|nerede|zaman|cami|kale|saray|tarih|nasıl|bugün|güncel)\b/i.test(question)) {
    return 'tr';
  }
  return 'en';
}

function sanitizeHttpUrl(raw?: string | null): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function stripHtmlTags(raw: string): string {
  return raw
    .replace(/<[^>]*>/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildSearchKeywords(question: string): string[] {
  return normalizeTurkish(question)
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w))
    .slice(0, 6);
}

function findNamedLocations(question: string, store: AppStore): {
  best: SeedLocation | null;
  suggestions: { id: string; slug: string; name: string }[];
} {
  const tokens = buildSearchKeywords(question);
  const candidateQueries: string[] = [question];
  for (let len = Math.min(4, tokens.length); len >= 1; len -= 1) {
    for (let i = 0; i <= tokens.length - len; i += 1) {
      candidateQueries.push(tokens.slice(i, i + len).join(' '));
    }
  }

  const scoreMap = new Map<string, number>();
  for (const q of candidateQueries.slice(0, 18)) {
    const res = store.searchLocations(q);
    for (const item of res.results.slice(0, 5)) {
      const prev = scoreMap.get(item.id) ?? 0;
      if (item.score > prev) scoreMap.set(item.id, item.score);
    }
  }

  const ranked = [...scoreMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([id, score]) => ({ loc: store.locations.get(id)!, score }))
    .filter((x) => Boolean(x.loc) && !x.loc.quarantine && x.score >= 58);

  const best = ranked[0]?.loc ?? null;
  const suggestions = ranked.slice(0, 3).map((r) => ({
    id: r.loc.id,
    slug: r.loc.slug,
    name: r.loc.officialName,
  }));
  return { best, suggestions };
}

function extractPassages(loc: SeedLocation, store: AppStore, lang: Language) {
  const trans = loc.translations[lang] ?? loc.translations.en;
  const passages: { text: string; sourceIds: string[]; label: string }[] = [
    {
      text: `${trans.name} (${loc.constructionDateText}, ${loc.city}): ${trans.description}`,
      sourceIds: loc.claims.map((c) => c.sourceId),
      label: 'Overview',
    },
    {
      text: `Historical significance: ${trans.historicalSignificance}`,
      sourceIds: loc.claims.map((c) => c.sourceId),
      label: 'Significance',
    },
    {
      text: `Present condition: ${loc.currentCondition}. Visitor note: ${loc.presentInfo.visitorInfo}`,
      sourceIds: [],
      label: 'Present status',
    },
  ];
  for (const ev of loc.events) {
    passages.push({
      text: `${ev.title} (${ev.startYear ?? '?'}${ev.endYear && ev.endYear !== ev.startYear ? `–${ev.endYear}` : ''}): ${ev.description} [verification: ${ev.verificationStatus}]`,
      sourceIds: [ev.sourceId],
      label: 'Timeline',
    });
  }
  for (const cl of loc.claims) {
    if (cl.verificationStatus === 'REJECTED') continue;
    passages.push({
      text: `${cl.text} [verification: ${cl.verificationStatus}]`,
      sourceIds: [cl.sourceId],
      label: 'Claim',
    });
  }
  const allCitations: AssistantCitationDTO[] = [];
  const seenUrls = new Set<string>();
  const addSource = (id: string) => {
    const s = store.sources.get(id);
    if (!s || seenUrls.has(s.id)) return;
    seenUrls.add(s.id);
    allCitations.push({
      label: s.title,
      url: sanitizeHttpUrl(s.url),
      sourceName: s.publisher,
      kind: 'atlas',
    });
  };
  for (const p of passages) p.sourceIds.forEach(addSource);
  if (allCitations.length === 0 && loc.wikipediaUrl) {
    allCitations.push({
      label: loc.officialName,
      url: sanitizeHttpUrl(loc.wikipediaUrl),
      sourceName: 'Wikipedia',
      kind: 'web',
    });
  }
  return { passages, allCitations };
}

function getSafeWikiHost(lang: Language): string {
  const safeCode = /^[a-z]{2,3}$/.test(lang) ? lang : 'en';
  return `${safeCode}.wikipedia.org`;
}

async function fetchWikiContext(query: string, lang: Language): Promise<WebSnippet[]> {
  const cleanQuery = query.trim().slice(0, 140);
  if (cleanQuery.length < 2) return [];
  const host = getSafeWikiHost(lang);
  const tryHosts = host === 'en.wikipedia.org' ? [host] : [host, 'en.wikipedia.org'];
  const snippets: WebSnippet[] = [];

  for (const h of tryHosts) {
    if (snippets.length >= 3) break;
    try {
      const searchUrl = `https://${h}/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(cleanQuery)}&srlimit=3&utf8=1&format=json`;
      await assertSafeExternalUrl(searchUrl);
      const res = await fetch(searchUrl, {
        headers: { 'User-Agent': 'HeritageAR-Atlas/2.0 (Educational History Platform)' },
        signal: AbortSignal.timeout(4500),
      });
      if (!res.ok) continue;
      const data = (await res.json()) as {
        query?: { search?: { title: string; snippet?: string }[] };
      };
      const hits = data.query?.search ?? [];
      for (const hit of hits.slice(0, 2)) {
        const title = hit.title?.trim();
        if (!title) continue;
        let text = stripHtmlTags(hit.snippet ?? '');
        const pageUrl = `https://${h}/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`;
        // Fetch rich REST summary for top hit
        if (snippets.length === 0) {
          try {
            const sumUrl = `https://${h}/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`;
            await assertSafeExternalUrl(sumUrl);
            const sRes = await fetch(sumUrl, {
              headers: { 'User-Agent': 'HeritageAR-Atlas/2.0 (Educational History Platform)' },
              signal: AbortSignal.timeout(3500),
            });
            if (sRes.ok) {
              const sData = (await sRes.json()) as { extract?: string };
              if (sData.extract && sData.extract.length > text.length) {
                text = sData.extract.slice(0, 520);
              }
            }
          } catch {
            // Keep search snippet
          }
        }
        if (text) {
          snippets.push({
            tag: `W${snippets.length + 1}`,
            label: title,
            text,
            url: sanitizeHttpUrl(pageUrl),
            sourceName: h === 'en.wikipedia.org' ? 'Wikipedia (EN)' : `Wikipedia (${lang.toUpperCase()})`,
            kind: 'web',
          });
        }
      }
    } catch {
      // Ignore single host timeout
    }
  }
  return snippets;
}

async function fetchDuckDuckGoContext(query: string): Promise<WebSnippet[]> {
  const cleanQuery = query.trim().slice(0, 120);
  if (cleanQuery.length < 2) return [];
  const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(cleanQuery)}&format=json&no_html=1&skip_disambig=1`;
  const parsed = await assertSafeExternalUrl(url);
  if (!ALLOWED_AI_HOSTS.has(parsed.hostname)) return [];

  try {
    const res = await fetch(parsed.toString(), {
      headers: { 'User-Agent': 'HeritageAR-Atlas/2.0' },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      Heading?: string;
      AbstractText?: string;
      AbstractURL?: string;
      AbstractSource?: string;
      RelatedTopics?: { Text?: string; FirstURL?: string }[];
    };
    const out: WebSnippet[] = [];
    if (data.AbstractText && data.AbstractText.length > 20) {
      out.push({
        tag: 'D1',
        label: data.Heading || cleanQuery,
        text: data.AbstractText.slice(0, 480),
        url: sanitizeHttpUrl(data.AbstractURL),
        sourceName: data.AbstractSource || 'DuckDuckGo Instant Answer',
        kind: 'web',
      });
    } else if (Array.isArray(data.RelatedTopics)) {
      const first = data.RelatedTopics.find((rt) => typeof rt.Text === 'string' && rt.Text.length > 25);
      if (first?.Text) {
        out.push({
          tag: 'D1',
          label: cleanQuery,
          text: first.Text.slice(0, 320),
          url: sanitizeHttpUrl(first.FirstURL),
          sourceName: 'DuckDuckGo',
          kind: 'web',
        });
      }
    }
    return out;
  } catch {
    return [];
  }
}

async function fetchLiveNewsContext(question: string, lang: Language): Promise<WebSnippet[]> {
  try {
    const keywords = buildSearchKeywords(question);
    const isCurrentQuery = /\b(news|today|latest|recent|current|2025|2026|now|update|happening|bugün|güncel|haber|son|yeni)\b/i.test(question);
    const feed = await fetchWorldMonitorNews({ lang });
    if (!feed.items.length) return [];

    const matched = keywords.length
      ? feed.items.filter((item) => {
          const hay = normalizeTurkish(`${item.title} ${item.summary}`);
          return keywords.some((kw) => hay.includes(kw));
        })
      : [];

    const pick = matched.length > 0 ? matched.slice(0, 3) : isCurrentQuery ? feed.items.slice(0, 3) : [];
    return pick.map((item, idx) => ({
      tag: `N${idx + 1}`,
      label: item.title,
      text: `${item.title} (${item.source}, ${item.publishedAt || 'recent'}): ${item.summary}`.slice(0, 340),
      url: sanitizeHttpUrl(item.link),
      sourceName: item.source,
      kind: 'news' as const,
    }));
  } catch {
    return [];
  }
}

async function fetchLiveWebContext(
  question: string,
  lang: Language,
): Promise<{ snippets: WebSnippet[]; searchQueries: string[] }> {
  const keywords = buildSearchKeywords(question);
  const compactQuery = keywords.length > 0 ? keywords.join(' ') : question.trim().slice(0, 80);
  const searchQueries = [compactQuery];

  const [wiki, ddg, news] = await Promise.all([
    fetchWikiContext(compactQuery, lang),
    fetchDuckDuckGoContext(compactQuery),
    fetchLiveNewsContext(question, lang),
  ]);

  const seenUrls = new Set<string>();
  const combined: WebSnippet[] = [];
  for (const s of [...wiki, ...ddg, ...news]) {
    if (s.url && seenUrls.has(s.url)) continue;
    if (s.url) seenUrls.add(s.url);
    combined.push(s);
  }
  return { snippets: combined.slice(0, 6), searchQueries };
}

function buildFollowUpPrompts(question: string, loc: SeedLocation | null, lang: Language): string[] {
  const topic = loc?.officialName ?? question.trim().slice(0, 40);
  if (lang === 'tr') {
    return [
      `${topic} hakkında şaşırtıcı bir mimari detay anlat`,
      `${topic} günümüzde nasıl korunuyor ve son gelişmeler neler?`,
      `Beni ${topic} ile ilgili 3 soruluk mini teste tabi tut`,
    ];
  }
  return [
    `Share a surprising architectural fact about ${topic}`,
    `What is the latest status or recent news about ${topic}?`,
    `Quiz me with 3 fun questions about ${topic}`,
  ];
}

function buildExtractiveAnswer(
  loc: SeedLocation | null,
  question: string,
  lang: Language,
  store: AppStore,
  webSnippets: WebSnippet[],
  searchQueries: string[],
  groundedDate: string,
  extraUncertainty?: string,
  suggestions: { id: string; slug: string; name: string }[] = [],
): AssistantAnswerDTO {
  if (loc) {
    const { passages, allCitations } = extractPassages(loc, store, lang);
    const keywords = buildSearchKeywords(question);

    const scored = passages
      .map((p, idx) => {
        const hay = normalizeTurkish(p.text);
        let hits = 0;
        for (const kw of keywords) {
          if (hay.includes(kw)) hits += 1;
        }
        return { p, score: hits * 10 - idx * 0.1 };
      })
      .sort((a, b) => b.score - a.score);

    const selected = scored.some((s) => s.score > 0)
      ? scored.slice(0, 3).map((s) => s.p)
      : passages.slice(0, 2);

    const locDisplayName = loc.translations[lang]?.name ?? loc.officialName;
    const header =
      lang === 'tr'
        ? `Kayıtlı HeritageAR kaynaklarına göre (${locDisplayName}):`
        : `From verified HeritageAR records (${locDisplayName}):`;

    const citedIds = new Set(selected.flatMap((s) => s.sourceIds));
    let citations: AssistantCitationDTO[] = [...citedIds]
      .map((id) => store.sources.get(id))
      .filter((s): s is NonNullable<typeof s> => Boolean(s))
      .map((s) => ({
        label: s.title,
        url: sanitizeHttpUrl(s.url),
        sourceName: s.publisher,
        kind: 'atlas' as const,
      }));
    if (citations.length === 0) citations = allCitations.slice(0, 3);

    const webSections: string[] = [];
    for (const ws of webSnippets.slice(0, 2)) {
      webSections.push(`[${ws.tag}] ${ws.label}: ${ws.text}`);
      citations.push({
        label: ws.label,
        url: ws.url,
        sourceName: ws.sourceName,
        kind: ws.kind,
      });
    }

    const uncertainties: string[] = [];
    if (loc.verificationStatus !== 'VERIFIED') {
      uncertainties.push(
        `Location record is marked ${loc.verificationStatus} (${loc.confidence} confidence). Verify key dates against cited references.`,
      );
    }
    if (extraUncertainty) uncertainties.push(extraUncertainty);

    const bodyParts = [
      header,
      ...selected.map((s) => `${s.label}: ${s.text}`),
      ...(webSections.length > 0 ? ['Live web context:', ...webSections] : []),
      lang === 'tr'
        ? 'Not: Bu yanıt doğrudan doğrulanmış arşiv kayıtlarından derlenmiştir.'
        : 'Assembled directly from database records (extractive fallback mode, no external model called).',
    ];

    return {
      answer: bodyParts.join('\n\n'),
      mode: 'extractive_fallback',
      provider: null,
      modelUsed: 'extractive',
      webSourcesUsed: webSnippets.length,
      searchQueries,
      groundedDate,
      followUpPrompts: buildFollowUpPrompts(question, loc, lang),
      locationId: loc.id,
      locationName: loc.officialName,
      citations,
      uncertainties,
      suggestions,
      language: lang,
    };
  }

  // No local monument matched, but live web search returned grounded context
  if (webSnippets.length > 0) {
    const citations: AssistantCitationDTO[] = webSnippets.map((ws) => ({
      label: ws.label,
      url: ws.url,
      sourceName: ws.sourceName,
      kind: ws.kind,
    }));
    const header =
      lang === 'tr'
        ? `Canlı web ve ansiklopedi kaynaklarından derlenen güncel özet (${groundedDate}):`
        : `Grounded summary from live web & encyclopedia sources (${groundedDate}):`;
    return {
      answer: [
        header,
        ...webSnippets.slice(0, 3).map((ws) => `${ws.label} (${ws.sourceName}): ${ws.text}`),
        extraUncertainty ||
          (lang === 'tr'
            ? 'Not: Haricî yapay zekâ modeli geçici olarak yanıt veremediği için canlı web özetleri birleştirildi.'
            : 'External chat model was briefly unavailable; assembled directly from live web search results.'),
      ].join('\n\n'),
      mode: 'extractive_fallback',
      provider: 'web-search',
      modelUsed: 'web-extractive',
      webSourcesUsed: webSnippets.length,
      searchQueries,
      groundedDate,
      followUpPrompts: buildFollowUpPrompts(question, null, lang),
      locationId: null,
      locationName: null,
      citations,
      uncertainties: extraUncertainty ? [extraUncertainty] : [],
      suggestions,
      language: lang,
    };
  }

  return {
    answer:
      lang === 'tr'
        ? 'Bu soru için eşleşen bir tarihî kayıt veya canlı web özeti bulunamadı. Bir anıt adı yazarak (ör. Ayasofya, Galata Kulesi, Kolezyum) tekrar deneyin.'
        : 'No matching historical location or live web snippet was found for this question. Try naming a site, figure, era, or topic directly (e.g., Hagia Sophia, Petra, or Leonardo da Vinci).',
    mode: 'extractive_fallback',
    provider: null,
    modelUsed: 'extractive',
    webSourcesUsed: 0,
    searchQueries,
    groundedDate,
    followUpPrompts: buildFollowUpPrompts('Hagia Sophia', null, lang),
    locationId: null,
    locationName: null,
    citations: [],
    uncertainties: extraUncertainty ? [extraUncertainty] : ['No matching record found in atlas or live web context.'],
    suggestions: [...store.locations.values()]
      .filter((l) => !l.quarantine)
      .slice(0, 3)
      .map((l) => ({ id: l.id, slug: l.slug, name: l.officialName })),
    language: lang,
  };
}

function buildSystemPrompt(
  lang: Language,
  groundedDate: string,
  atlasPassages: string[],
  webSnippets: WebSnippet[],
): string {
  const parts = [
    `You are the HeritageAR Guide — an energetic, accurate, crystal-clear history, architecture, culture, and world-knowledge educator.`,
    `Today's date is ${groundedDate}. Always answer strictly in language "${lang}".`,
    `Use the supplied Atlas passages [S#] and Live Web / News results [W#]/[D#]/[N#] below so your answer stays accurate and up to date.`,
    `Format cleanly with concise paragraphs and bullet points when helpful. Mention uncertainty honestly if something is disputed or outside the sources. Never fabricate URLs, dates, or quotes.`,
    `End with one brief, fun curiosity or learning prompt when natural so exploring feels rewarding.`,
  ];
  if (atlasPassages.length > 0) {
    parts.push(`\nVerified HeritageAR Atlas Context:\n${atlasPassages.join('\n')}`);
  }
  if (webSnippets.length > 0) {
    parts.push(
      `\nLive Web & News Search Context (retrieved ${groundedDate}):\n${webSnippets
        .map((ws) => `[${ws.tag}] (${ws.sourceName}) ${ws.label}: ${ws.text}`)
        .join('\n')}`,
    );
  }
  return parts.join('\n');
}

async function callHfRouter(
  modelId: string,
  systemPrompt: string,
  messages: { role: 'user' | 'assistant'; content: string }[],
): Promise<{ text: string; model: string } | null> {
  const hfToken = process.env.HF_TOKEN?.trim();
  const hfModel = HF_MODEL_MAP[modelId] ?? HF_MODEL_MAP['hf-qwen'];
  if (!hfToken || !hfModel) return null;

  const url = await assertSafeExternalUrl(HF_ROUTER_ENDPOINT);
  if (!ALLOWED_AI_HOSTS.has(url.hostname)) return null;

  const res = await fetch(url.toString(), {
    method: 'POST',
    signal: AbortSignal.timeout(18000),
    headers: {
      Authorization: `Bearer ${hfToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: hfModel,
      temperature: 0.35,
      max_tokens: 650,
      messages: [{ role: 'system', content: systemPrompt }, ...messages],
    }),
  });
  if (!res.ok) throw new Error(`HF Router HTTP ${res.status}`);
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[]; model?: string };
  const text = data.choices?.[0]?.message?.content?.trim() ?? '';
  if (!text) throw new Error('Empty HF Router response');
  return { text, model: data.model || hfModel };
}

async function callPollinationsKeyless(
  modelAlias: string,
  systemPrompt: string,
  messages: { role: 'user' | 'assistant'; content: string }[],
): Promise<{ text: string; model: string }> {
  if (isCoolingDown('pollinations')) {
    throw new Error('Pollinations temporarily cooling down');
  }
  const safeModel = POLLINATIONS_MODEL_ALLOWLIST.has(modelAlias) ? modelAlias : 'openai-fast';
  const url = await assertSafeExternalUrl(POLLINATIONS_ENDPOINT);
  if (!ALLOWED_AI_HOSTS.has(url.hostname)) throw new Error('Blocked AI host');

  const res = await fetch(url.toString(), {
    method: 'POST',
    signal: AbortSignal.timeout(18000),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: safeModel,
      temperature: 0.42,
      max_tokens: 750,
      messages: [{ role: 'system', content: systemPrompt }, ...messages],
    }),
  });
  if (res.status === 402 || res.status === 429) {
    const bodyText = await res.text().catch(() => '');
    const match = bodyText.match(/after\s+(\d+)\s*s/i);
    markCooldown('pollinations', match ? Number(match[1]) + 2 : 45);
    throw new Error(`Keyless AI cooldown HTTP ${res.status}`);
  }
  if (!res.ok) throw new Error(`Keyless AI HTTP ${res.status}`);
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[]; model?: string };
  const text = data.choices?.[0]?.message?.content?.trim() ?? '';
  if (!text) throw new Error('Empty keyless AI response');
  return { text, model: data.model || safeModel };
}

async function callConfiguredEnvProvider(
  systemPrompt: string,
  messages: { role: 'user' | 'assistant'; content: string }[],
): Promise<{ text: string; provider: string; model: string } | null> {
  const provider = (process.env.AI_PROVIDER ?? 'none').trim().toLowerCase();
  const apiKey = process.env.AI_API_KEY?.trim();
  const model = process.env.AI_MODEL?.trim();
  if (provider === 'none' || provider === 'test-offline' || !apiKey || !model) return null;

  const maxTokens = Math.min(1200, Math.max(120, Number(process.env.AI_MAX_OUTPUT_TOKENS ?? 650)));
  const timeoutMs = Math.min(25000, Math.max(2000, Number(process.env.AI_TIMEOUT_MS ?? 18000)));

  if (provider === 'openai-compatible') {
    const baseUrl = (process.env.AI_BASE_URL?.trim() || 'https://api.openai.com/v1').replace(/\/$/, '');
    await assertSafeExternalUrl(`${baseUrl}/chat/completions`);
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        temperature: 0.3,
        max_tokens: maxTokens,
        messages: [{ role: 'system', content: systemPrompt }, ...messages],
      }),
    });
    if (!res.ok) throw new Error(`AI provider HTTP ${res.status}`);
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const text = data.choices?.[0]?.message?.content?.trim() ?? '';
    if (!text) throw new Error('Empty AI response');
    return { text, provider, model };
  }

  if (provider === 'anthropic') {
    const baseUrl = (process.env.AI_BASE_URL?.trim() || 'https://api.anthropic.com').replace(/\/$/, '');
    await assertSafeExternalUrl(`${baseUrl}/v1/messages`);
    const res = await fetch(`${baseUrl}/v1/messages`, {
      method: 'POST',
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        max_tokens: maxTokens,
        temperature: 0.3,
        system: systemPrompt,
        messages,
      }),
    });
    if (!res.ok) throw new Error(`AI provider HTTP ${res.status}`);
    const data = (await res.json()) as { content?: { type?: string; text?: string }[] };
    const text = (data.content ?? [])
      .filter((c) => c.type === 'text' && typeof c.text === 'string')
      .map((c) => c.text!)
      .join('\n')
      .trim();
    if (!text) throw new Error('Empty AI response');
    return { text, provider, model };
  }

  return null;
}

export async function askAssistant(
  store: AppStore,
  input: {
    locationId?: string | null;
    question: string;
    language?: Language;
    model?: string;
    webSearch?: boolean;
    history?: { role: 'user' | 'assistant'; content: string }[];
  },
): Promise<AssistantAnswerDTO> {
  const lang = detectLanguage(input.question, input.language);
  const groundedDate = new Date().toISOString().slice(0, 10);
  const requestedModel = (input.model ?? 'auto').trim();
  const isTestOrOffline =
    process.env.NODE_ENV === 'test' ||
    process.env.AI_PROVIDER === 'test-offline' ||
    requestedModel === 'extractive';

  let loc: SeedLocation | null = null;
  let suggestions: { id: string; slug: string; name: string }[] = [];

  if (input.locationId) {
    const found = store.findLocationByKey(input.locationId);
    if (found && !found.quarantine) loc = found;
  }
  if (!loc) {
    const res = findNamedLocations(input.question, store);
    loc = res.best;
    suggestions = res.suggestions;
  }

  // Deterministic offline path for unit tests and offline mode
  if (isTestOrOffline) {
    return buildExtractiveAnswer(
      loc,
      input.question,
      lang,
      store,
      [],
      [],
      groundedDate,
      undefined,
      suggestions,
    );
  }

  // Serve instant smart cached answer when repeating or revisiting a topic
  const shouldWebSearch = input.webSearch !== false;
  const cKey = cacheKeyFor(input.question, lang, shouldWebSearch, loc?.id ?? input.locationId ?? null);
  const cached = getCachedAnswer(cKey);
  if (cached && (!input.history || input.history.length === 0)) {
    return {
      ...cached,
      modelUsed: `${cached.modelUsed} (cached)`,
    };
  }

  // Fetch up-to-date web, Wikipedia, and live RSS news context in parallel
  const { snippets: webSnippets, searchQueries } = shouldWebSearch
    ? await fetchLiveWebContext(input.question, lang)
    : { snippets: [], searchQueries: [] };

  const atlasExtracted = loc ? extractPassages(loc, store, lang) : { passages: [], allCitations: [] };
  const atlasPassages = atlasExtracted.passages.map((p, i) => `[S${i + 1}] ${p.label}: ${p.text}`);
  const systemPrompt = buildSystemPrompt(lang, groundedDate, atlasPassages, webSnippets);
  const messages = [
    ...(input.history ?? []).slice(-6).map((m) => ({ role: m.role, content: m.content })),
    { role: 'user' as const, content: input.question },
  ];

  // Combine atlas + live web citations (deduplicated)
  const combinedCitations: AssistantCitationDTO[] = [];
  const seenCitUrls = new Set<string>();
  const pushCit = (c: AssistantCitationDTO) => {
    const key = c.url || `${c.sourceName}:${c.label}`;
    if (seenCitUrls.has(key)) return;
    seenCitUrls.add(key);
    combinedCitations.push(c);
  };
  atlasExtracted.allCitations.slice(0, 3).forEach(pushCit);
  webSnippets.forEach((ws) =>
    pushCit({ label: ws.label, url: ws.url, sourceName: ws.sourceName, kind: ws.kind }),
  );

  // Attempt model chain: configured env provider -> HF Router (if selected or token present) -> keyless Pollinations -> grounded fallback
  try {
    const envRes = await callConfiguredEnvProvider(systemPrompt, messages);
    if (envRes) {
      return {
        answer: envRes.text,
        mode: 'ai',
        provider: envRes.provider,
        modelUsed: envRes.model,
        webSourcesUsed: webSnippets.length,
        searchQueries,
        groundedDate,
        followUpPrompts: buildFollowUpPrompts(input.question, loc, lang),
        locationId: loc?.id ?? null,
        locationName: loc?.officialName ?? null,
        citations: combinedCitations.slice(0, 6),
        uncertainties: [],
        suggestions,
        language: lang,
      };
    }
  } catch {
    // Fall through to HF Router / keyless models
  }

  if (
    process.env.HF_TOKEN?.trim() &&
    (requestedModel === 'auto' || requestedModel.startsWith('hf-'))
  ) {
    try {
      const hfRes = await callHfRouter(
        requestedModel === 'auto' ? 'hf-qwen' : requestedModel,
        systemPrompt,
        messages,
      );
      if (hfRes) {
        return {
          answer: hfRes.text,
          mode: 'ai',
          provider: 'huggingface-router',
          modelUsed: hfRes.model,
          webSourcesUsed: webSnippets.length,
          searchQueries,
          groundedDate,
          followUpPrompts: buildFollowUpPrompts(input.question, loc, lang),
          locationId: loc?.id ?? null,
          locationName: loc?.officialName ?? null,
          citations: combinedCitations.slice(0, 6),
          uncertainties: [],
          suggestions,
          language: lang,
        };
      }
    } catch {
      // Fall through seamlessly to keyless Pollinations
    }
  }

  // Keyless free open-weight / OpenAI-compatible inference
  const candidateAliases =
    requestedModel !== 'auto' && POLLINATIONS_MODEL_ALLOWLIST.has(requestedModel)
      ? [requestedModel, 'openai-fast']
      : ['openai-fast', 'gpt-oss-20b'];

  for (const alias of [...new Set(candidateAliases)]) {
    if (isCoolingDown('pollinations')) break;
    try {
      const freeRes = await callPollinationsKeyless(alias, systemPrompt, messages);
      const ans: AssistantAnswerDTO = {
        answer: freeRes.text,
        mode: 'ai',
        provider: 'pollinations-keyless',
        modelUsed: freeRes.model,
        webSourcesUsed: webSnippets.length,
        searchQueries,
        groundedDate,
        followUpPrompts: buildFollowUpPrompts(input.question, loc, lang),
        locationId: loc?.id ?? null,
        locationName: loc?.officialName ?? null,
        citations: combinedCitations.slice(0, 6),
        uncertainties: [],
        suggestions,
        language: lang,
      };
      setCachedAnswer(cKey, ans);
      return ans;
    } catch {
      // Circuit breaker handles cooldown; try next alias only if not cooling down
    }
  }

  const synth = buildExtractiveAnswer(
    loc,
    input.question,
    lang,
    store,
    webSnippets,
    searchQueries,
    groundedDate,
    'Live chat model is momentarily cooling down; synthesized thoroughly from verified atlas dossiers and live web search.',
    suggestions,
  );
  if (synth.citations.length > 0 || (synth.webSourcesUsed ?? 0) > 0) {
    setCachedAnswer(cKey, synth);
  }
  return synth;
}
