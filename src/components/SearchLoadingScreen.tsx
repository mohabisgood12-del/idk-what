import React, { useEffect, useState } from 'react';
import { Loader2, Search } from 'lucide-react';
import { useApp } from '../context/AuthContext.tsx';
import { UI_COPY } from '../lib/i18n.ts';
import type { Language } from '../../shared/contracts.ts';

interface SearchLoadingScreenProps {
  query?: string;
  title?: string;
  subtitle?: string;
  compact?: boolean;
}

const LOADING_STEPS: Partial<Record<Language, string[]>> = {
  en: [
    'Searching encyclopedia articles…',
    'Checking historical figures & civilizations…',
    'Matching monuments & global locations…',
  ],
  tr: [
    'Ansiklopedi makaleleri aranıyor…',
    'Tarihi şahsiyetler ve medeniyetler taranıyor…',
    'Anıtlar ve dünya konumları eşleştiriliyor…',
  ],
  ar: [
    'جاري البحث في المقالات الموسوعية…',
    'جاري فحص الشخصيات والحضارات التاريخية…',
    'جاري مطابقة المعالم والمواقع العالمية…',
  ],
  es: [
    'Buscando artículos enciclopédicos…',
    'Consultando personajes y civilizaciones históricas…',
    'Buscando monumentos y ubicaciones globales…',
  ],
  fr: [
    'Recherche d’articles encyclopédiques…',
    'Vérification des personnages et civilisations…',
    'Recherche de monuments et lieux mondiaux…',
  ],
  de: [
    'Suche nach Enzyklopädie-Artikeln…',
    'Prüfe historische Persönlichkeiten & Zivilisationen…',
    'Suche nach Denkmälern & Orten weltweit…',
  ],
  it: [
    'Ricerca articoli enciclopedici…',
    'Controllo figure storiche e civiltà…',
    'Corrispondenza monumenti e luoghi globali…',
  ],
  pt: [
    'Pesquisando artigos da enciclopédia…',
    'Consultando figuras históricas e civilizações…',
    'Buscando monumentos e locais globais…',
  ],
  ru: [
    'Поиск энциклопедических статей…',
    'Проверка исторических личностей и цивилизаций…',
    'Поиск памятников и мест по всему миру…',
  ],
  zh: [
    '正在搜索百科文章…',
    '正在检索历史人物与文明…',
    '正在匹配古迹与全球地点…',
  ],
  ja: [
    '百科事典の記事を検索中…',
    '歴史上の人物と文明を確認中…',
    '遺跡と世界の場所を照合中…',
  ],
  ko: [
    '백과사전 문서를 검색하는 중…',
    '역사 인물 및 문명을 확인하는 중…',
    '유적지와 세계 위치를 찾는 중…',
  ],
};

export function SearchLoadingScreen({
  query,
  title,
  subtitle,
  compact = false,
}: SearchLoadingScreenProps) {
  const { lang } = useApp();
  const t = UI_COPY[lang];
  const steps = LOADING_STEPS[lang] ?? LOADING_STEPS.en!;
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    if (subtitle) return;
    const id = window.setInterval(() => {
      setStepIndex((i) => (i + 1) % steps.length);
    }, 1400);
    return () => window.clearInterval(id);
  }, [subtitle, steps.length]);

  const heading =
    title ?? (query && query.trim() ? `${t.searching} “${query.trim()}”` : t.searching);

  if (compact) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="glass-panel rounded-3xl py-10 px-6 flex flex-col items-center justify-center text-center gap-3"
      >
        <div className="w-11 h-11 rounded-2xl bg-sky-500/15 border border-sky-400/25 flex items-center justify-center">
          <Loader2 className="w-5 h-5 text-[#1D4ED8] animate-spin" />
        </div>
        <div className="space-y-1">
          <p className="font-display text-base font-semibold text-[#0B1020]">{heading}</p>
          <p className="text-xs text-slate-500">{subtitle ?? steps[stepIndex]}</p>
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="glass-panel rounded-[2rem] py-16 sm:py-20 px-6 flex flex-col items-center justify-center text-center gap-5"
    >
      <div className="relative w-16 h-16 flex items-center justify-center">
        <div className="absolute inset-0 rounded-full border-2 border-sky-400/20 border-t-sky-300 animate-spin" />
        <div className="w-11 h-11 rounded-full bg-slate-900/[0.05] border border-slate-200/85 flex items-center justify-center">
          <Search className="w-4 h-4 text-blue-700" />
        </div>
      </div>
      <div className="space-y-1.5 max-w-md">
        <h2 className="font-display text-lg sm:text-xl font-semibold text-[#0B1020]">{heading}</h2>
        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
          {subtitle ?? steps[stepIndex]}
        </p>
      </div>
      <div className="flex items-center gap-1.5 pt-1" aria-hidden="true">
        {steps.map((_, idx) => (
          <span
            key={idx}
            className={`h-1.5 rounded-full transition-all duration-300 ${
              idx === stepIndex ? 'w-6 bg-sky-300' : 'w-1.5 bg-white/20'
            }`}
          />
        ))}
      </div>
    </div>
  );
}
