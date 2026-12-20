import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  Copy,
  Globe,
  MessageSquare,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '../lib/api.ts';
import type { AssistantCitationDTO, AssistantModelDTO } from '../../shared/contracts.ts';
import { useApp } from '../context/AuthContext.tsx';
import { recordAiChatTurn } from '../lib/learningProgress.ts';

interface Msg {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  modelUsed?: string;
  citations?: AssistantCitationDTO[];
}

const SURPRISE_LIST = [
  'Tell me a surprising architectural fact about Hagia Sophia.',
  'How did the Great Pyramid stay aligned to true north?',
  'What made Roman underwater concrete stronger over centuries?',
];

export function AiChatDrawer() {
  const { lang } = useApp();
  const isTr = lang === 'tr';
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [webSearch, setWebSearch] = useState(true);
  const [model, setModel] = useState('auto');
  const [models, setModels] = useState<AssistantModelDTO[]>([]);
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open || models.length > 0) return;
    api
      .assistantModels()
      .then((res) => setModels(res.models ?? []))
      .catch(() => setModels([]));
  }, [open, models.length]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const send = async (override?: string) => {
    const q = (override ?? input).trim();
    if (q.length < 2 || loading) return;
    setInput('');
    const userMsg: Msg = { id: `u-${Date.now()}`, role: 'user', text: q };
    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);
    try {
      const history = messages.slice(-4).map((m) => ({ role: m.role, content: m.text }));
      const res = await api.askAssistant({
        question: q,
        language: lang,
        model,
        webSearch,
        history,
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: res.answer,
          modelUsed: res.modelUsed ?? undefined,
          citations: res.citations,
        },
      ]);
      recordAiChatTurn();
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: isTr
            ? 'Şu anda bağlantı kurulamadı. Lütfen tekrar deneyin.'
            : 'Could not reach the guide right now. Please try again in a moment.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const copyText = (id: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 1600);
  };

  return (
    <>
      {/* Floating Luminous Trigger (clears mobile thumb nav bar) */}
      <motion.button
        whileHover={{ scale: 1.04 }}
        whileTap={{ scale: 0.96 }}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Toggle AI Guide"
        className="fixed bottom-20 md:bottom-5 right-3.5 md:right-5 z-50 h-11 md:h-12 px-4 md:px-5 rounded-full bg-[#111318] dark:bg-[#F5F3EF] text-[#FAF8F4] dark:text-[#111318] shadow-[0_14px_38px_rgba(15,23,42,0.28)] inline-flex items-center gap-2 text-xs md:text-sm font-semibold cursor-pointer hover:opacity-95 transition-all"
      >
        {open ? <X className="w-4 h-4" /> : <MessageSquare className="w-4 h-4 text-[#E2B46A] dark:text-[#9A6324]" />}
        <span className="hidden sm:inline">{open ? (isTr ? 'Kapat' : 'Close') : (isTr ? 'AI Rehber' : 'Ask Guide')}</span>
      </motion.button>

      <AnimatePresence>
        {open && (
          <motion.aside
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 360, damping: 30 }}
            className="fixed inset-x-3 bottom-[84px] md:left-auto md:right-5 md:bottom-20 z-50 md:w-[400px] h-[490px] max-h-[70dvh] rounded-[28px] bg-[#FAF8F4]/92 dark:bg-[#111318]/94 backdrop-blur-3xl border border-stone-900/10 dark:border-white/15 shadow-[0_28px_80px_rgba(15,23,42,0.26)] flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-slate-200/80 flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-bold text-[#0B1020] leading-tight">
                  {isTr ? 'Tarih Rehberi' : 'HeritageAR Guide'}
                </h2>
                <p className="text-[11px] text-slate-500">
                  {isTr ? 'Ücretsiz modeller · Canlı web ve önbellek' : 'Keyless AI · Live web & smart cache'}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                {messages.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setMessages([])}
                    title="Clear chat"
                    className="w-8 h-8 rounded-full hover:bg-slate-900/[0.06] flex items-center justify-center text-slate-500 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
                <Link
                  to="/assistant"
                  onClick={() => setOpen(false)}
                  className="text-xs font-semibold text-[#1D4ED8] hover:underline px-2"
                >
                  {isTr ? 'Tam Ekran' : 'Expand'}
                </Link>
              </div>
            </div>

            {/* Compact controls */}
            <div className="px-4 py-2 border-b border-slate-200/60 flex items-center justify-between gap-2 bg-slate-50/70">
              <select
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="text-xs font-medium text-[#0B1020] bg-white border border-slate-200/90 rounded-full px-3 py-1 focus:outline-none max-w-[190px]"
              >
                {models.length === 0 ? (
                  <option value="auto">Auto (Free AI)</option>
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
                className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full cursor-pointer transition-colors ${
                  webSearch ? 'bg-[#1D4ED8]/10 text-[#1D4ED8]' : 'bg-slate-200/70 text-slate-600'
                }`}
              >
                <Globe className="w-3 h-3" />
                <span>{webSearch ? 'Web On' : 'Atlas Only'}</span>
              </button>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
              {messages.length === 0 && (
                <div className="space-y-3 pt-4">
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {isTr
                      ? 'Herhangi bir anıt, uygarlık veya güncel tarih haberi hakkında soru sorabilirsin. Her yanıt XP kazandırır.'
                      : 'Ask about any monument, civilization, engineering secret, or current heritage news. Every reply earns XP.'}
                  </p>
                  <div className="space-y-1.5">
                    {SURPRISE_LIST.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => send(prompt)}
                        className="w-full text-left text-xs font-medium text-[#0B1020] bg-white border border-slate-200/80 hover:border-[#1D4ED8]/40 rounded-2xl px-3.5 py-2.5 transition-colors cursor-pointer"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap ${
                      m.role === 'user'
                        ? 'bg-[#0B1020] text-white'
                        : 'bg-white border border-slate-200/85 text-[#0B1020] shadow-sm'
                    }`}
                  >
                    {m.text}
                  </div>
                  {m.role === 'assistant' && (
                    <div className="flex items-center gap-2 mt-1 px-1">
                      {m.modelUsed && (
                        <span className="text-[10px] text-slate-400 font-mono">{m.modelUsed}</span>
                      )}
                      <button
                        type="button"
                        onClick={() => copyText(m.id, m.text)}
                        className="text-[10px] text-slate-500 hover:text-[#0B1020] inline-flex items-center gap-0.5 cursor-pointer"
                      >
                        {copiedId === m.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedId === m.id ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  )}
                </div>
              ))}

              {loading && (
                <div className="text-xs text-slate-500 inline-flex items-center gap-1.5 px-2">
                  <Sparkles className="w-3.5 h-3.5 animate-pulse text-[#1D4ED8]" />
                  <span>{isTr ? 'Canlı kaynaklar taranıyor...' : 'Searching live sources...'}</span>
                </div>
              )}
              <div ref={endRef} />
            </div>

            {/* Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                send();
              }}
              className="p-3 border-t border-slate-200/80 bg-white/75 flex items-center gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={isTr ? 'Bir soru sor...' : 'Ask anything...'}
                className="flex-1 h-10 px-4 rounded-full glass-input text-xs placeholder:text-slate-400"
              />
              <button
                type="submit"
                disabled={loading || input.trim().length < 2}
                aria-label="Send message"
                className="w-10 h-10 rounded-full bg-[#1D4ED8] text-white flex items-center justify-center hover:bg-[#1E40AF] disabled:opacity-40 cursor-pointer shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </motion.aside>
        )}
      </AnimatePresence>
    </>
  );
}
