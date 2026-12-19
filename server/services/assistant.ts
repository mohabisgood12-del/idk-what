import type {
  AssistantAnswerDTO,
  AssistantCitationDTO,
  Language,
} from '../../shared/contracts.ts';
import type { AppStore } from '../store.ts';
import type { SeedLocation } from '../data/seed.ts';
import { normalizeTurkish } from '../lib/geo.ts';

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'about', 'what', 'when', 'where', 'who', 'why', 'how',
  'was', 'were', 'are', 'is', 'in', 'on', 'at', 'of', 'to', 'from', 'tell', 'me',
  'this', 'that', 'does', 'did', 'can', 'has', 'have', 'which', 'many',
  'nedir', 'ne', 'zaman', 'nerede', 'kim', 'nasil', 've', 'ile', 'bir', 'bu', 'hakkinda',
]);

function detectLanguage(question: string, explicit?: Language): Language {
  if (explicit) return explicit;
  if (/[\u0600-\u06FF]/.test(question)) return 'ar';
  if (/[ğüşöçıİĞÜŞÖÇ]|\b(nedir|nerede|zaman|cami|kale|saray|tarih|nasıl)\b/i.test(question)) {
    return 'tr';
  }
  return 'en';
}

function findNamedLocations(question: string, store: AppStore): {
  best: SeedLocation | null;
  suggestions: { id: string; slug: string; name: string }[];
} {
  const tokens = normalizeTurkish(question)
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));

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
    allCitations.push({ label: s.title, url: s.url, sourceName: s.publisher });
  };
  for (const p of passages) p.sourceIds.forEach(addSource);
  if (allCitations.length === 0 && loc.wikipediaUrl) {
    allCitations.push({ label: loc.officialName, url: loc.wikipediaUrl, sourceName: 'Wikipedia' });
  }
  return { passages, allCitations };
}

function localizedNoMatch(lang: Language): string {
  if (lang === 'tr') {
    return 'Veritabanımızda bu soruyla eşleşen bir tarihî mekân bulunamadı. Lütfen bir yer adı belirtin (ör. Ayasofya, Galata Kulesi, Selimiye) veya Atlas aramasını kullanın.';
  }
  if (lang === 'ar') {
    return 'لم يُعثر على معلم تاريخي مطابق في قاعدة البيانات. يُرجى ذكر اسم موقع محدد (مثل آيا صوفيا أو برج غلطة أو جامع السليمية) أو استخدام البحث.';
  }
  return 'No matching historical location was found in the HeritageAR database for this question. Try naming a site directly (for example: Hagia Sophia, Galata Tower, Rumeli Fortress, or Silivri) or browsing the Atlas.';
}

function buildExtractiveAnswer(
  loc: SeedLocation,
  question: string,
  lang: Language,
  store: AppStore,
  extraUncertainty?: string,
  suggestions: { id: string; slug: string; name: string }[] = [],
): AssistantAnswerDTO {
  const { passages, allCitations } = extractPassages(loc, store, lang);
  const keywords = normalizeTurkish(question)
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w));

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

  const header =
    lang === 'tr'
      ? `Kayıtlı kaynaklara göre (${loc.translations.tr.name}):`
      : lang === 'ar'
        ? `استناداً إلى السجلات الموثقة (${loc.translations.ar.name}):`
        : `From verified HeritageAR records (${loc.officialName}):`;

  const footer =
    lang === 'tr'
      ? 'Not: Bu yanıt haricî bir yapay zekâ modeli olmadan, doğrudan veritabanı kayıtlarından derlenmiştir.'
      : lang === 'ar'
        ? 'ملاحظة: أُعِدّت هذه الإجابة مباشرةً من سجلات قاعدة البيانات دون نموذج ذكاء اصطناعي خارجي.'
        : 'Assembled directly from database records (extractive fallback mode, no external model called).';

  const citedIds = new Set(selected.flatMap((s) => s.sourceIds));
  let citations: AssistantCitationDTO[] = [...citedIds]
    .map((id) => store.sources.get(id))
    .filter((s): s is NonNullable<typeof s> => Boolean(s))
    .map((s) => ({ label: s.title, url: s.url, sourceName: s.publisher }));
  if (citations.length === 0) citations = allCitations.slice(0, 3);

  const uncertainties: string[] = [];
  if (loc.verificationStatus !== 'VERIFIED') {
    uncertainties.push(
      `Location record is marked ${loc.verificationStatus} (${loc.confidence} confidence). Verify key dates against cited references.`,
    );
  }
  if (extraUncertainty) uncertainties.push(extraUncertainty);

  return {
    answer: `${header}\n\n${selected.map((s) => `${s.label}: ${s.text}`).join('\n\n')}\n\n${footer}`,
    mode: 'extractive_fallback',
    provider: null,
    locationId: loc.id,
    locationName: loc.officialName,
    citations,
    uncertainties,
    suggestions,
    language: lang,
  };
}

async function callConfiguredAiProvider(
  question: string,
  loc: SeedLocation,
  lang: Language,
  store: AppStore,
  history: { role: 'user' | 'assistant'; content: string }[] = [],
): Promise<AssistantAnswerDTO | null> {
  const provider = (process.env.AI_PROVIDER ?? 'none').trim().toLowerCase();
  const apiKey = process.env.AI_API_KEY?.trim();
  const model = process.env.AI_MODEL?.trim();
  if (provider === 'none' || !apiKey || !model) return null;

  const maxTokens = Math.min(1200, Math.max(100, Number(process.env.AI_MAX_OUTPUT_TOKENS ?? 600)));
  const timeoutMs = Math.min(30000, Math.max(2000, Number(process.env.AI_TIMEOUT_MS ?? 20000)));
  const { passages, allCitations } = extractPassages(loc, store, lang);
  const contextText = passages.map((p, i) => `[S${i + 1}] ${p.label}: ${p.text}`).join('\n');
  const systemPrompt =
    `You are the HeritageAR historical research assistant. Answer strictly in language "${lang}" using ONLY the supplied context below. Never invent dates, measurements, live opening hours, or sources. Cite claims with [S#] labels and mention uncertainty where verification is SINGLE_SOURCE or UNVERIFIED.\n\nContext:\n${contextText}`;

  const messages = [
    ...history.slice(-4).map((m) => ({ role: m.role, content: m.content })),
    { role: 'user' as const, content: question },
  ];

  let answerText = '';
  if (provider === 'openai-compatible') {
    const baseUrl = (process.env.AI_BASE_URL?.trim() || 'https://api.openai.com/v1').replace(/\/$/, '');
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        temperature: 0.1,
        max_tokens: maxTokens,
        messages: [{ role: 'system', content: systemPrompt }, ...messages],
      }),
    });
    if (!res.ok) throw new Error(`AI provider HTTP ${res.status}`);
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    answerText = data.choices?.[0]?.message?.content?.trim() ?? '';
  } else if (provider === 'anthropic') {
    const baseUrl = (process.env.AI_BASE_URL?.trim() || 'https://api.anthropic.com').replace(/\/$/, '');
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
        temperature: 0.1,
        system: systemPrompt,
        messages,
      }),
    });
    if (!res.ok) throw new Error(`AI provider HTTP ${res.status}`);
    const data = (await res.json()) as { content?: { type?: string; text?: string }[] };
    answerText = (data.content ?? [])
      .filter((c) => c.type === 'text' && typeof c.text === 'string')
      .map((c) => c.text!)
      .join('\n')
      .trim();
  } else {
    return null;
  }

  if (!answerText) throw new Error('Empty AI response');

  return {
    answer: answerText,
    mode: 'ai',
    provider,
    locationId: loc.id,
    locationName: loc.officialName,
    citations: allCitations.slice(0, 5),
    uncertainties: [
      'AI-generated summary: verify against the cited sources before relying on it.',
    ],
    suggestions: [],
    language: lang,
  };
}

export async function askAssistant(
  store: AppStore,
  input: {
    locationId?: string | null;
    question: string;
    language?: Language;
    history?: { role: 'user' | 'assistant'; content: string }[];
  },
): Promise<AssistantAnswerDTO> {
  const lang = detectLanguage(input.question, input.language);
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

  if (!loc) {
    return {
      answer: localizedNoMatch(lang),
      mode: 'extractive_fallback',
      provider: null,
      locationId: null,
      locationName: null,
      citations: [],
      uncertainties: ['No matching location record was identified in the database.'],
      suggestions: [...store.locations.values()]
        .filter((l) => !l.quarantine)
        .slice(0, 3)
        .map((l) => ({ id: l.id, slug: l.slug, name: l.officialName })),
      language: lang,
    };
  }

  try {
    const aiAnswer = await callConfiguredAiProvider(input.question, loc, lang, store, input.history);
    if (aiAnswer) return aiAnswer;
  } catch {
    return buildExtractiveAnswer(
      loc,
      input.question,
      lang,
      store,
      'Configured AI provider was unavailable; degraded gracefully to database extractive fallback.',
      suggestions,
    );
  }

  return buildExtractiveAnswer(loc, input.question, lang, store, undefined, suggestions);
}
