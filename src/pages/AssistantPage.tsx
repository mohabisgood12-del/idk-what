import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Send } from 'lucide-react';
import type { AssistantAnswerDTO } from '../../shared/contracts.ts';
import { api } from '../lib/api.ts';
import { useApp } from '../context/AuthContext.tsx';
import { UI_COPY, formatStatusLabel } from '../lib/i18n.ts';

interface Turn {
  role: 'user' | 'assistant';
  content: string;
  meta?: AssistantAnswerDTO;
}

const SAMPLE_PROMPTS = [
  'When was Hagia Sophia built and what happened after 558 CE?',
  'Why is Galata Tower significant to Istanbul?',
  'Compare Rumeli Fortress and Anadolu Fortress.',
  'What was the ancient Greek name of Silivri?',
  'Ayasofya ne zaman inşa edildi?',
];

export function AssistantPage() {
  const { lang } = useApp();
  const t = UI_COPY[lang];
  const [question, setQuestion] = useState('');
  const [turns, setTurns] = useState<Turn[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendQuestion = async (text: string) => {
    const trimmed = text.trim();
    if (trimmed.length < 2) return;
    setError(null);
    setLoading(true);
    const nextTurns: Turn[] = [...turns, { role: 'user', content: trimmed }];
    setTurns(nextTurns);
    setQuestion('');
    try {
      const res = await api.askAssistant({
        question: trimmed,
        language: lang,
        history: turns.slice(-6).map((m) => ({ role: m.role, content: m.content })),
      });
      setTurns([...nextTurns, { role: 'assistant', content: res.answer, meta: res }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to query archive.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-6 py-10 space-y-8">
      <div className="border-b border-white/12 pb-6 space-y-2">
        <p className="text-xs tracking-wide text-sky-300">Database-Grounded Research · Multi-Turn History</p>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold text-slate-100">
          {t.assistantTitle}
        </h1>
        <p className="text-[15px] text-slate-300 leading-relaxed">
          Every reply is grounded directly in HeritageAR records with visible source citations and verification notes. By default, no external model API is called; questions stay strictly within the archive.
        </p>
      </div>

      {turns.length === 0 && (
        <div className="space-y-3">
          <p className="text-xs text-slate-300">Suggested inquiries</p>
          <div className="flex flex-wrap gap-2">
            {SAMPLE_PROMPTS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => sendQuestion(p)}
                className="text-left px-3.5 py-2 text-xs bg-white/[0.06] backdrop-blur-xl border border-white/12 rounded-xl text-slate-200 hover:border-sky-400/60 hover:text-sky-300 transition-colors cursor-pointer"
              >
                {p}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-5">
        {turns.map((turn, idx) => (
          <div
            key={idx}
            className={`p-5 rounded-xl border ${
              turn.role === 'user'
                ? 'bg-white/[0.05] border-white/15 ml-auto max-w-2xl'
                : 'bg-white/[0.06] backdrop-blur-xl border-white/12 space-y-4'
            }`}
          >
            <p className="text-[11px] font-medium text-slate-300">
              {turn.role === 'user' ? 'Inquiry' : `Archive response · ${turn.meta ? formatStatusLabel(turn.meta.mode) : ''}`}
              {turn.meta?.locationName ? ` · Matched: ${turn.meta.locationName}` : ''}
            </p>
            <p className="text-sm text-slate-100 whitespace-pre-line leading-relaxed mt-1">{turn.content}</p>

            {turn.meta?.uncertainties && turn.meta.uncertainties.length > 0 && (
              <p className="text-xs text-amber-200 pt-3 border-t border-white/12">
                {turn.meta.uncertainties.join(' ')}
              </p>
            )}

            {turn.meta?.citations && turn.meta.citations.length > 0 && (
              <div className="pt-3 border-t border-white/12 space-y-1">
                <p className="text-xs font-semibold text-slate-200">Cited sources</p>
                <ul className="text-xs space-y-1 text-slate-300">
                  {turn.meta.citations.map((c, ci) => (
                    <li key={ci}>
                      {c.url ? (
                        <a href={c.url} target="_blank" rel="noreferrer noopener" className="text-sky-300 hover:underline">
                          {c.label} — {c.sourceName}
                        </a>
                      ) : (
                        `${c.label} — ${c.sourceName}`
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {turn.meta?.suggestions && turn.meta.suggestions.length > 0 && (
              <div className="pt-3 border-t border-white/12 flex flex-wrap items-center gap-3 text-xs">
                <span className="text-slate-300">{lang === 'tr' ? 'İlgili kayıtlar:' : 'Explore dossiers:'}</span>
                {turn.meta.suggestions.map((s) => (
                  <Link key={s.id} to={`/locations/${s.slug}`} className="font-semibold text-sky-300 hover:underline">
                    {s.name}
                  </Link>
                ))}
                {idx > 0 && (
                  <Link
                    to={`/research?q=${encodeURIComponent(turns[idx - 1]?.content ?? '')}`}
                    className="font-semibold text-emerald-300 hover:underline ml-auto"
                  >
                    {lang === 'tr' ? 'Wikipedia’da Ara →' : 'Search Wikipedia →'}
                  </Link>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      {error && <p className="text-xs text-red-200">{error}</p>}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendQuestion(question);
        }}
        className="flex gap-2 pt-2 sticky bottom-16 md:bottom-4 bg-slate-950/80 backdrop-blur-md py-3 px-2 rounded-2xl border-t border-white/12"
      >
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={t.assistantPlaceholder}
          className="flex-1 h-11 px-4 text-sm bg-white/[0.06] backdrop-blur-xl border border-white/15 rounded-xl text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-sky-400/60"
        />
        <button
          type="submit"
          disabled={loading || question.trim().length < 2}
          className="inline-flex items-center gap-2 px-5 h-11 bg-white/15 text-[#FFFFFF] text-sm font-semibold rounded-xl hover:bg-sky-500/80 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
        >
          <Send className="w-4 h-4" />
          {loading ? 'Searching…' : t.askButton}
        </button>
      </form>
    </div>
  );
}
