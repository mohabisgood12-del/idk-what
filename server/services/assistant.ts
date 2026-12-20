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

const NO_MATCH_MSG: Record<Language, string> = {
  en: 'No matching historical location was found in the HeritageAR database for this question. Try naming a site directly (for example: Hagia Sophia, Galata Tower, Rumeli Fortress, or Colosseum) or browsing the Atlas.',
  tr: 'Veritabanımızda bu soruyla eşleşen bir tarihî mekân bulunamadı. Lütfen bir yer adı belirtin (ör. Ayasofya, Galata Kulesi, Selimiye) veya Atlas aramasını kullanın.',
  ar: 'لم يُعثر على معلم تاريخي مطابق في قاعدة بيانات HeritageAR. يُرجى ذكر اسم موقع محدد (مثل آيا صوفيا أو برج غلطة أو الكولوسيوم).',
  es: 'No se encontró ningún lugar histórico coincidente en HeritageAR. Prueba nombrando un monumento directamente (p. ej. Santa Sofía, Coliseo o Giza).',
  fr: 'Aucun site historique correspondant n’a été trouvé dans HeritageAR. Essayez de nommer un monument (ex. Sainte-Sophie, Colisée ou Gizeh).',
  de: 'In HeritageAR wurde kein passender historischer Ort gefunden. Nennen Sie einen Ort direkt (z. B. Hagia Sophia, Kolosseum oder Gizeh).',
  it: 'Nessun luogo storico corrispondente trovato in HeritageAR. Prova a nominare un monumento (es. Santa Sofia, Colosseo o Giza).',
  pt: 'Nenhum local histórico correspondente foi encontrado no HeritageAR. Tente citar um monumento diretamente (ex. Santa Sofia, Coliseu ou Gizé).',
  ru: 'В базе данных HeritageAR не найдено подходящего места. Укажите название памятника (например: Айя-София, Колизей или Гиза).',
  zh: '在 HeritageAR 数据库中未找到匹配的历史地点。请直接输入古迹名称（例如：圣索菲亚大教堂、罗马斗兽场或吉萨）。',
  ja: 'HeritageAR のデータベースで一致する史跡が見つかりませんでした。施設名（例：アヤソフィア、コロッセオ、ギザ）を直接入力してください。',
  ko: 'HeritageAR 데이터베이스에서 일치하는 유적지를 찾지 못했습니다. 유적 이름(예: 하기아 소피아, 콜로세움, 기자)을 직접 입력해 보세요.',
  hi: 'HeritageAR डेटाबेस में इस प्रश्न से मेल खाने वाला कोई स्थान नहीं मिला। किसी स्मारक का नाम लिखें (जैसे हागिया सोफिया, कोलोसियम)।',
  fa: 'مکان تاریخی مطابقی در پایگاه داده HeritageAR یافت نشد. لطفاً نام یک بنا را مستقیماً وارد کنید (مثلاً ایاصوفیه یا کولوسئوم).',
  id: 'Tidak ditemukan lokasi bersejarah yang cocok di database HeritageAR. Coba sebutkan nama monumen secara langsung.',
  vi: 'Không tìm thấy địa điểm lịch sử phù hợp trong HeritageAR. Hãy nhập trực tiếp tên di tích.',
  nl: 'Geen overeenkomende historische locatie gevonden in HeritageAR. Noem een monument direct (bijv. Hagia Sophia of Colosseum).',
  pl: 'Nie znaleziono pasującego obiektu historycznego w bazie HeritageAR. Podaj nazwę zabytku bezpośrednio.',
  uk: 'У базі даних HeritageAR не знайдено відповідної пам’ятки. Вкажіть назву об’єкта напряму.',
  el: 'Δεν βρέθηκε αντίστοιχο ιστορικό μνημείο στη βάση HeritageAR. Δοκιμάστε να γράψετε απευθείας το όνομα ενός μνημείου.',
  sv: 'Ingen matchande historisk plats hittades i HeritageAR. Försök att ange ett monumentnamn direkt.',
  th: 'ไม่พบสถานที่ทางประวัติศาสตร์ที่ตรงกันในฐานข้อมูล HeritageAR ลองระบุชื่อสถานที่โดยตรง',
  he: 'לא נמצא אתר היסטורי תואם במסד הנתונים של HeritageAR. נסה לציין שם אתר ישירות.',
  ur: 'HeritageAR ڈیٹا بیس میں کوئی مماثل تاریخی مقام نہیں ملا۔ براہ کرم کسی یادگار کا نام براہ راست لکھیں۔',
};

const HEADER_TPL: Record<Language, (name: string) => string> = {
  en: (n) => `From verified HeritageAR records (${n}):`,
  tr: (n) => `Kayıtlı HeritageAR kaynaklarına göre (${n}):`,
  ar: (n) => `استناداً إلى سجلات HeritageAR الموثقة (${n}):`,
  es: (n) => `Según los registros verificados de HeritageAR (${n}):`,
  fr: (n) => `Selon les archives vérifiées de HeritageAR (${n}) :`,
  de: (n) => `Laut verifizierten HeritageAR-Aufzeichnungen (${n}):`,
  it: (n) => `Secondo i registri verificati di HeritageAR (${n}):`,
  pt: (n) => `De acordo com os registros verificados do HeritageAR (${n}):`,
  ru: (n) => `По проверенным записям HeritageAR (${n}):`,
  zh: (n) => `根据 HeritageAR 核实记录（${n}）：`,
  ja: (n) => `HeritageAR の確認済み記録より（${n}）：`,
  ko: (n) => `검증된 HeritageAR 기록 기준 (${n}):`,
  hi: (n) => `सत्यापित HeritageAR अभिलेखों के अनुसार (${n}):`,
  fa: (n) => `بر اساس اسناد تاییدشده HeritageAR (${n}):`,
  id: (n) => `Berdasarkan catatan terverifikasi HeritageAR (${n}):`,
  vi: (n) => `Theo hồ sơ đã xác minh của HeritageAR (${n}):`,
  nl: (n) => `Volgens geverifieerde HeritageAR-gegevens (${n}):`,
  pl: (n) => `Na podstawie zweryfikowanych danych HeritageAR (${n}):`,
  uk: (n) => `За перевіреними записами HeritageAR (${n}):`,
  el: (n) => `Από επαληθευμένα αρχεία HeritageAR (${n}):`,
  sv: (n) => `Enligt verifierade HeritageAR-poster (${n}):`,
  th: (n) => `จากบันทึกที่ตรวจสอบแล้วของ HeritageAR (${n}):`,
  he: (n) => `מתוך הרשומות המאומתות של HeritageAR (${n}):`,
  ur: (n) => `تصدیق شدہ HeritageAR ریکارڈز کے مطابق (${n}):`,
};

const FOOTER_TPL: Record<Language, string> = {
  en: 'Assembled directly from database records (extractive fallback mode, no external model called).',
  tr: 'Not: Bu yanıt haricî bir yapay zekâ modeli olmadan, doğrudan veritabanı kayıtlarından derlenmiştir.',
  ar: 'ملاحظة: أُعِدّت هذه الإجابة مباشرةً من سجلات قاعدة البيانات دون نموذج ذكاء اصطناعي خارجي.',
  es: 'Ensamblado directamente desde los registros verificados de la base de datos.',
  fr: 'Compilé directement à partir des archives de la base de données.',
  de: 'Direkt aus den verifizierten Datenbankeinträgen zusammengestellt.',
  it: 'Compilato direttamente dai registri verificati del database.',
  pt: 'Compilado diretamente a partir dos registros verificados do banco de dados.',
  ru: 'Сформировано напрямую из записей базы данных.',
  zh: '直接整理自数据库权威记录。',
  ja: 'データベースの記録から直接構成されています。',
  ko: '데이터베이스의 검증된 기록에서 직접 구성되었습니다.',
  hi: 'सीधे डेटाबेस अभिलेखों से संकलित।',
  fa: 'به‌طور مستقیم از اسناد پایگاه داده گردآوری شده است.',
  id: 'Disusun langsung dari catatan terverifikasi di basis data.',
  vi: 'Tổng hợp trực tiếp từ dữ liệu đã xác minh.',
  nl: 'Rechtstreeks samengesteld uit de geverifieerde databasegegevens.',
  pl: 'Opracowano bezpośrednio na podstawie zweryfikowanych rekordów bazy.',
  uk: 'Сформовано безпосередньо із записів бази даних.',
  el: 'Συντέθηκε απευθείας από τα αρχεία της βάσης δεδομένων.',
  sv: 'Sammanställt direkt från verifierade databasposter.',
  th: 'รวบรวมโดยตรงจากบันทึกที่ตรวจสอบแล้วในฐานข้อมูล',
  he: 'הופק ישירות מרשומות מסד הנתונים המאומתות.',
  ur: 'براہ راست ڈیٹا بیس کے تصدیق شدہ ریکارڈز سے مرتب کیا گیا۔',
};

function localizedNoMatch(lang: Language): string {
  return NO_MATCH_MSG[lang] ?? NO_MATCH_MSG.en;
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

  const locDisplayName = loc.translations[lang]?.name ?? loc.officialName;
  const header = (HEADER_TPL[lang] ?? HEADER_TPL.en)(locDisplayName);
  const footer = FOOTER_TPL[lang] ?? FOOTER_TPL.en;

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
