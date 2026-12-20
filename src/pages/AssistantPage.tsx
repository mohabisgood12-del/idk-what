import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Check,
  Copy,
  ExternalLink,
  Globe,
  Newspaper,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { api } from '../lib/api.ts';
import type { AssistantCitationDTO, AssistantModelDTO } from '../../shared/contracts.ts';
import { useApp } from '../context/AuthContext.tsx';
import { recordAiChatTurn } from '../lib/learningProgress.ts';

interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  modelUsed?: string;
  groundedDate?: string;
  webSourcesUsed?: number;
  citations?: AssistantCitationDTO[];
  followUps?: string[];
  uncertainties?: string[];
}

const SURPRISE_DECK = [
  {
    title: 'Earthquake-proof domes',
    prompt: 'What hidden engineering secret lets Hagia Sophia survive major earthquakes for 1,500 years?',
  },
  {
    title: 'Carved from the sky down',
    prompt: 'How did Nabataean engineers carve Petra’s Treasury without scaffolding and control desert flash floods?',
  },
  {
    title: 'Optical perfection',
    prompt: 'Explain the deliberate optical illusions carved into the Parthenon by Greek architects.',
  },
  {
    title: 'Self-healing Roman concrete',
    prompt: 'Why does ancient Roman concrete survive inside seawater far better than modern concrete?',
  },
  {
    title: 'Golden pigments',
    prompt: 'Which ancient mineral pigments were worth more than gold and where did they come from?',
  },
  {
    title: 'Latest heritage news',
    prompt: 'Share the most notable recent global archaeology or heritage discovery updates.',
  },
];

export function AssistantPage() {
  const { lang } = useApp();
  const isTr = lang === 'tr';
  const [searchParams, setSearchParams] = useSearchParams();
  const [question, setQuestion] = useState('');
  const [model, setModel] = useState('auto');
  const [webSearch, setWebSearch] = useState(true);
  const [models, setModels] = useState<AssistantModelDTO[]>([]);
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const autoSentRef = useRef<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    api
      .assistantModels()
      .then((res) => setModels(res.models ?? []))
      .catch(() => setModels([]));
  }, []);

  const ask = async (raw: string) => {
    const q = raw.trim();
    if (q.length < 2 || loading) return;
    setQuestion('');
    setTurns((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text: q }]);
    setLoading(true);
    try {
      const history = turns.slice(-6).map((t) => ({ role: t.role, content: t.text }));
      const res = await api.askAssistant({
        question: q,
        language: lang,
        model,
        webSearch,
        history,
      });
      setTurns((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: res.answer,
          modelUsed: res.modelUsed ?? undefined,
          groundedDate: res.groundedDate,
          webSourcesUsed: res.webSourcesUsed,
          citations: res.citations,
          followUps: res.followUpPrompts,
          uncertainties: res.uncertainties,
        },
      ]);
      recordAiChatTurn();
    } catch {
      setTurns((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: isTr
            ? 'Şu anda bağlantı kurulamadı. Lütfen tekrar deneyin.'
            : 'Unable to reach the AI guide right now. Please try again shortly.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const qParam = searchParams.get('q')?.trim();
    if (qParam && autoSentRef.current !== qParam) {
      autoSentRef.current = qParam;
      ask(qParam);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [turns, loading]);

  const handleSurprise = () => {
    const pick = SURPRISE_DECK[Math.floor(Math.random() * SURPRISE_DECK.length)];
    ask(pick.prompt);
  };

  const copy = (id: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 1600);
  };

  return (
    <div className="max-w-[1060px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#1D4ED8] mb-1.5">
            {isTr ? 'Canlı Web Destekli Tarih Rehberi' : 'Live-Grounded AI Historian'}
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-[#0B1020] leading-tight">
            {isTr ? 'Her şeyi sor, anında keşfet' : 'Ask anything about our world'}
          </h1>
          <p className="text-sm text-slate-600 mt-2 max-w-xl">
            {isTr
              ? 'Anahtar gerektirmeyen çoklu model yapısı, akıllı önbellek ve canlı web kaynaklarıyla güncel yanıtlar.'
              : 'Multi-provider keyless models backed by smart response caching, live encyclopedia grounding, and current news.'}
          </p>
        </div>

        <button
          type="button"
          onClick={handleSurprise}
          className="glass-button-primary h-11 px-5 rounded-full text-sm font-semibold inline-flex items-center gap-2 shrink-0 cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          <span>{isTr ? 'Beni Şaşırt' : 'Surprise Me'}</span>
        </button>
      </div>

      {/* Controls Bar */}
      <div className="glass-panel rounded-full px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={model}
            onChange={(e) => setModel(e.target.value)}
            aria-label="Select AI model"
            className="text-xs font-semibold text-[#0B1020] bg-white border border-slate-200/90 rounded-full px-3.5 py-1.5 focus:outline-none"
          >
            {models.length === 0 ? (
              <option value="auto">Auto (Free AI + Live Web)</option>
            ) : (
              models.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))
            )}
          </select>

          <button
            type="button"
            onClick={() => setWebSearch((w) => !w)}
            className={`inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
              webSearch
                ? 'bg-[#1D4ED8]/10 text-[#1D4ED8]'
                : 'bg-slate-200/60 text-slate-600'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{webSearch ? (isTr ? 'Canlı Web Açık' : 'Live Web On') : (isTr ? 'Yalnızca Atlas' : 'Atlas Only')}</span>
          </button>
        </div>

        {turns.length > 0 && (
          <button
            type="button"
            onClick={() => setTurns([])}
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-[#0B1020] cursor-pointer px-2"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{isTr ? 'Temizle' : 'Clear'}</span>
          </button>
        )}
      </div>

      {/* Surprise Discovery Starter Grid */}
      {turns.length === 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {SURPRISE_DECK.map((card) => (
            <button
              key={card.title}
              type="button"
              onClick={() => ask(card.prompt)}
              className="glass-card rounded-2xl p-5 text-left group cursor-pointer"
            >
              <div className="font-display text-base font-bold text-[#0B1020] group-hover:text-[#1D4ED8] transition-colors">
                {card.title}
              </div>
              <p className="text-xs text-slate-600 leading-relaxed mt-1.5">
                {card.prompt}
              </p>
            </button>
          ))}
        </div>
      )}

      {/* Conversation Stream */}
      {turns.length > 0 && (
        <div className="space-y-5">
          {turns.map((turn) => (
            <div
              key={turn.id}
              className={`flex flex-col ${turn.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[92%] sm:max-w-[82%] rounded-[24px] p-5 sm:p-6 ${
                  turn.role === 'user'
                    ? 'bg-[#0B1020] text-white shadow-lg'
                    : 'glass-panel text-[#0B1020]'
                }`}
              >
                <div className="text-sm leading-relaxed whitespace-pre-wrap">{turn.text}</div>

                {turn.role === 'assistant' && turn.citations && turn.citations.length > 0 && (
                  <div className="mt-5 pt-4 border-t border-slate-200/70 space-y-2">
                    <p className="text-[11px] font-semibold text-slate-500">
                      {isTr ? 'Doğrulanmış Kaynaklar' : 'Sources'}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {turn.citations.map((c, idx) => {
                        const Icon = c.kind === 'news' ? Newspaper : Globe;
                        const content = (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0B1020] bg-white border border-slate-200/90 hover:border-[#1D4ED8]/40 rounded-full px-3 py-1 transition-colors">
                            <Icon className="w-3 h-3 text-[#1D4ED8] shrink-0" />
                            <span className="truncate max-w-[200px]">{c.label}</span>
                            {c.url && <ExternalLink className="w-3 h-3 text-slate-400 shrink-0" />}
                          </span>
                        );
                        return c.url ? (
                          <a
                            key={`${idx}-${c.label}`}
                            href={c.url}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {content}
                          </a>
                        ) : (
                          <span key={`${idx}-${c.label}`}>{content}</span>
                        );
                      })}
                    </div>
                  </div>
                )}

                {turn.role === 'assistant' && turn.followUps && turn.followUps.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {turn.followUps.map((fp) => (
                      <button
                        key={fp}
                        type="button"
                        onClick={() => ask(fp)}
                        className="text-xs font-semibold text-[#1D4ED8] bg-[#1D4ED8]/8 hover:bg-[#1D4ED8]/14 rounded-full px-3.5 py-1.5 transition-colors cursor-pointer"
                      >
                        {fp}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {turn.role === 'assistant' && (
                <div className="flex items-center gap-3 mt-1.5 px-2 text-[11px] text-slate-500">
                  {turn.modelUsed && <span className="font-mono">{turn.modelUsed}</span>}
                  {turn.groundedDate && <span className="font-mono tabular-nums">{turn.groundedDate}</span>}
                  <button
                    type="button"
                    onClick={() => copy(turn.id, turn.text)}
                    className="inline-flex items-center gap-1 hover:text-[#0B1020] cursor-pointer"
                  >
                    {copiedId === turn.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedId === turn.id ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="glass-panel rounded-2xl px-5 py-4 inline-flex items-center gap-2 text-sm text-slate-600">
              <Sparkles className="w-4 h-4 text-[#1D4ED8] animate-pulse" />
              <span>{isTr ? 'Kaynaklar taranıyor ve yanıt hazırlanıyor...' : 'Searching live sources and composing your answer...'}</span>
            </div>
          )}
          <div ref={endRef} />
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(question);
        }}
        className="sticky bottom-4 glass-panel rounded-full p-2 flex items-center gap-2 shadow-[0_18px_50px_rgba(15,23,42,0.12)]"
      >
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={isTr ? 'Bir anıt, dönem veya mimari soru yazın...' : 'Ask about any monument, civilization, or discovery...'}
          className="flex-1 h-11 px-5 bg-transparent text-sm text-[#0B1020] placeholder:text-slate-400 focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading || question.trim().length < 2}
          className="h-11 px-6 rounded-full bg-[#1D4ED8] text-white text-sm font-semibold hover:bg-[#1E40AF] disabled:opacity-40 inline-flex items-center gap-2 cursor-pointer transition-colors"
        >
          <Send className="w-4 h-4" />
          <span className="hidden sm:inline">{isTr ? 'Gönder' : 'Ask'}</span>
        </button>
      </form>
    </div>
  );
}
