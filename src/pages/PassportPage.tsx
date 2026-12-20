import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  Crosshair,
  Flame,
  Frame,
  Gamepad2,
  Globe,
  GraduationCap,
  Grid,
  Hourglass,
  KeyRound,
  Landmark,
  Lock,
  Palette,
  Pickaxe,
  Route,
  Scale,
  ShieldAlert,
  Sparkles,
  Stamp,
  Trophy,
} from 'lucide-react';
import { useApp } from '../context/AuthContext.tsx';
import { ARCADE_GAMES } from '../data/arcadeCatalog.ts';
import { getProductCopy } from '../lib/productCopy.ts';
import { getExplorerTier, useExplorerProgress } from '../lib/learningProgress.ts';

interface StampDef {
  id: string;
  titleEn: string;
  titleTr: string;
  criteriaEn: string;
  criteriaTr: string;
  icon: React.ComponentType<{ className?: string }>;
  tone: string;
  linkTo: string;
}

export const PASSPORT_STAMPS: StampDef[] = [
  {
    id: 'first-lesson',
    titleEn: 'Structural Apprentice',
    titleTr: 'Yapı Çırağı',
    criteriaEn: 'Complete 1 Academy module',
    criteriaTr: '1 Akademi modülü tamamla',
    icon: GraduationCap,
    tone: 'text-[#1D4ED8]',
    linkTo: '/learn',
  },
  {
    id: 'academy-graduate',
    titleEn: 'Academy Fellow',
    titleTr: 'Akademi Üyesi',
    criteriaEn: 'Complete all 4 Academy modules',
    criteriaTr: '4 Akademi modülünün tamamını bitir',
    icon: Award,
    tone: 'text-emerald-700',
    linkTo: '/learn',
  },
  {
    id: 'flashcard-scholar',
    titleEn: 'Archive Memorist',
    titleTr: 'Arşiv Hafızı',
    criteriaEn: 'Master 5 archive flashcards',
    criteriaTr: '5 bilgi kartında ustalaş',
    icon: BookOpen,
    tone: 'text-indigo-700',
    linkTo: '/learn',
  },
  {
    id: 'memory-custodian',
    titleEn: 'Senior Custodian',
    titleTr: 'Kıdemli Muhafız',
    criteriaEn: 'Master 15 archive flashcards',
    criteriaTr: '15 bilgi kartında ustalaş',
    icon: Sparkles,
    tone: 'text-violet-300',
    linkTo: '/learn',
  },
  {
    id: 'arcade-initiate',
    titleEn: 'Field Challenger',
    titleTr: 'Oyun Gezgini',
    criteriaEn: 'Finish 1 Arcade minigame',
    criteriaTr: '1 mini oyun tamamla',
    icon: Gamepad2,
    tone: 'text-amber-700',
    linkTo: '/games',
  },
  {
    id: 'chrono-master',
    titleEn: 'Chronology Master',
    titleTr: 'Zaman Ustası',
    criteriaEn: 'Score 3,000+ in Chrono Guesser',
    criteriaTr: 'Zaman Avcısı’nda 3.000+ puan al',
    icon: Hourglass,
    tone: 'text-[#1D4ED8]',
    linkTo: '/games',
  },
  {
    id: 'atlas-navigator',
    titleEn: 'Meridian Navigator',
    titleTr: 'Meridyen Kaptanı',
    criteriaEn: 'Score 3,200+ in Atlas Pinpoint',
    criteriaTr: 'Atlas İğnesi’nde 3.200+ puan al',
    icon: Crosshair,
    tone: 'text-emerald-700',
    linkTo: '/games',
  },
  {
    id: 'cipher-breaker',
    titleEn: 'Cipher Memory',
    titleTr: 'Yadigâr Hafızası',
    criteriaEn: 'Score 600+ in Relic Match',
    criteriaTr: 'Yadigâr Eşleştirme’de 600+ puan al',
    icon: Grid,
    tone: 'text-amber-700',
    linkTo: '/games',
  },
  {
    id: 'era-sentinel',
    titleEn: 'Epoch Sentinel',
    titleTr: 'Çağ Gözcüsü',
    criteriaEn: 'Score 600+ in Era Outlaw',
    criteriaTr: 'Anakronizm Avı’nda 600+ puan al',
    icon: ShieldAlert,
    tone: 'text-rose-700',
    linkTo: '/games',
  },
  {
    id: 'epigraph-decoder',
    titleEn: 'Epigraph Decoder',
    titleTr: 'Yazıt Çözücü',
    criteriaEn: 'Score 600+ in Cipher Unscrambler',
    criteriaTr: 'Yazıt Şifresi’nde 600+ puan al',
    icon: KeyRound,
    tone: 'text-cyan-300',
    linkTo: '/games',
  },
  {
    id: 'imperial-envoy',
    titleEn: 'Imperial Envoy',
    titleTr: 'Başkent Elçisi',
    criteriaEn: 'Score 600+ in Imperial Capitals',
    criteriaTr: 'Başkentler’de 600+ puan al',
    icon: Landmark,
    tone: 'text-indigo-700',
    linkTo: '/games',
  },
  {
    id: 'century-duelist',
    titleEn: 'Century Duelist',
    titleTr: 'Yüzyıl Düellocusu',
    criteriaEn: 'Score 600+ in Older or Newer',
    criteriaTr: 'Zaman Düellosu’nda 600+ puan al',
    icon: Scale,
    tone: 'text-violet-300',
    linkTo: '/games',
  },
  {
    id: 'strata-archaeologist',
    titleEn: 'Strata Archaeologist',
    titleTr: 'Kazı Arkeoloğu',
    criteriaEn: 'Score 500+ in Strata Excavation',
    criteriaTr: 'Arkeolojik Kazı’da 500+ puan al',
    icon: Pickaxe,
    tone: 'text-orange-300',
    linkTo: '/games',
  },
  {
    id: 'daily-chronicler',
    titleEn: 'Daily Dispatch',
    titleTr: 'Günlük Kâşif',
    criteriaEn: 'Complete a Daily Challenge run',
    criteriaTr: 'Günün Küresel Görevini tamamla',
    icon: Compass,
    tone: 'text-amber-700',
    linkTo: '/games',
  },
  {
    id: 'comparative-architect',
    titleEn: 'Comparative Critic',
    titleTr: 'Kıyaslama Uzmanı',
    criteriaEn: 'Compare a pair in Studio',
    criteriaTr: 'Stüdyoda bir kıyaslama yap',
    icon: Trophy,
    tone: 'text-cyan-300',
    linkTo: '/studio',
  },
  {
    id: 'press-atelier',
    titleEn: 'Printmaster',
    titleTr: 'Baskı Ustası',
    criteriaEn: 'Export a high-res Field Poster',
    criteriaTr: 'Saha Posteri dışa aktar',
    icon: Palette,
    tone: 'text-pink-300',
    linkTo: '/studio',
  },
  {
    id: 'silk-road-voyager',
    titleEn: 'Expedition Chronicler',
    titleTr: 'Kervan Kâşifi',
    criteriaEn: 'Complete 1 Historical Voyage',
    criteriaTr: '1 Tarihsel Keşif Rotası bitir',
    icon: Route,
    tone: 'text-[#1D4ED8]',
    linkTo: '/voyages',
  },
  {
    id: 'museum-curator',
    titleEn: 'Gallery Curator',
    titleTr: 'Müze Küratörü',
    criteriaEn: 'Publish a Personal Exhibition',
    criteriaTr: 'Kişisel Müze Sergisi yayınla',
    icon: Frame,
    tone: 'text-amber-700',
    linkTo: '/curate',
  },
  {
    id: 'portal-wanderer',
    titleEn: 'Microsite Voyager',
    titleTr: 'Dijital Gezgin',
    criteriaEn: 'Visit 5 Creative Historical Websites',
    criteriaTr: '5 farklı yaratıcı web sitesi ziyaret et',
    icon: Globe,
    tone: 'text-emerald-700',
    linkTo: '/topics',
  },
  {
    id: 'decathlon-player',
    titleEn: 'Arcade Decathlon',
    titleTr: 'Oyun Dekatlonu',
    criteriaEn: 'Score points in multiple Arcade minigames',
    criteriaTr: 'Birçok farklı mini oyunda puan kazan',
    icon: Trophy,
    tone: 'text-[#1D4ED8]',
    linkTo: '/games',
  },
  {
    id: 'ai-conversationalist',
    titleEn: 'AI Dialogue Scholar',
    titleTr: 'AI Sohbet Bilgini',
    criteriaEn: 'Ask 5 questions in the AI Guide',
    criteriaTr: 'AI Rehber ile 5 sohbet gerçekleştir',
    icon: Sparkles,
    tone: 'text-[#1D4ED8]',
    linkTo: '/assistant',
  },
  {
    id: 'quiz-champion',
    titleEn: 'Quiz Champion',
    titleTr: 'Bilgi Yarışması Ustası',
    criteriaEn: 'Complete a history quiz with XP',
    criteriaTr: 'Bir tarih testini tamamla',
    icon: Award,
    tone: 'text-amber-700',
    linkTo: '/quests',
  },
  {
    id: 'archive-researcher',
    titleEn: 'Prime Researcher',
    titleTr: 'Baş Araştırmacı',
    criteriaEn: 'Explore 5 unique searches in Research',
    criteriaTr: 'Araştırma sayfasında 5 farklı konu ara',
    icon: Compass,
    tone: 'text-emerald-700',
    linkTo: '/research',
  },
];

export function PassportPage() {
  const { lang } = useApp();
  const isTr = lang === 'tr';
  const pc = getProductCopy(lang);
  const progress = useExplorerProgress();
  const tier = getExplorerTier(progress.xp);

  const tierRange = Math.max(1, tier.nextThreshold - tier.prevThreshold);
  const tierPct = Math.min(100, Math.round(((progress.xp - tier.prevThreshold) / tierRange) * 100));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 space-y-8 pb-8">
      {/* Passport Credential Card */}
      <header className="glass-panel rounded-[2.25rem] p-6 sm:p-9 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#1D4ED8] inline-flex items-center gap-2">
              <Stamp className="w-4 h-4" />
              {pc.passportKicker}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#0B1020] tracking-tight">
              {pc.passportTitle}
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">{pc.passportDeck}</p>
          </div>

          <div className="rounded-3xl bg-slate-900/[0.05] border border-slate-200/85 p-5 min-w-[260px] space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs text-[#1D4ED8] uppercase">
                {pc.levelLabel} {tier.level}
              </span>
              <span className="font-mono text-xs text-amber-700 inline-flex items-center gap-1 tabular-nums">
                <Flame className="w-3.5 h-3.5" />
                {progress.streakDays}d
              </span>
            </div>
            <p className="font-display text-xl font-semibold text-[#0B1020]">
              {isTr ? tier.titleTr : tier.titleEn}
            </p>
            <div className="space-y-1.5">
              <div className="h-2 rounded-full bg-slate-900/[0.05] overflow-hidden">
                <div
                  className="h-full bg-sky-400 rounded-full transition-all"
                  style={{ width: `${tierPct}%` }}
                />
              </div>
              <div className="flex justify-between font-mono text-[11px] text-slate-500 tabular-nums">
                <span>{progress.xp} {pc.xpLabel}</span>
                <span>{tier.nextThreshold} {pc.xpLabel}</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Personal Bests */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#0B1020]">
            {pc.recordsHeading}
          </h2>
          <Link to="/topics" className="font-mono text-xs text-emerald-700 hover:underline tabular-nums">
            {progress.visitedWebsites.length} {pc.navWebsites}
          </Link>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {ARCADE_GAMES.map((g) => {
            const val = progress.gameBestScores[g.id] ?? 0;
            return (
              <Link key={g.id} to="/games" className="glass-card rounded-2xl p-3.5 space-y-1.5 hover:border-slate-200/85 transition-colors">
                <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono">
                  <span className="capitalize">{g.category}</span>
                  <span className={g.tone}>{g.badgeEn}</span>
                </div>
                <p className="text-xs font-medium text-[#0B1020] truncate">{isTr ? g.titleTr : g.titleEn}</p>
                <p className="font-mono text-lg font-semibold text-[#0B1020] tabular-nums">
                  {val.toLocaleString()}
                </p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Collectible Field Stamps */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#0B1020]">
            {pc.stampsHeading}
          </h2>
          <span className="font-mono text-xs text-slate-600 tabular-nums">
            {progress.unlockedStamps.length} / {PASSPORT_STAMPS.length} {pc.unlockedLabel}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {PASSPORT_STAMPS.map((st) => {
            const unlocked = progress.unlockedStamps.includes(st.id);
            const Icon = st.icon;
            return (
              <Link
                key={st.id}
                to={st.linkTo}
                className={`group rounded-3xl p-5 border flex flex-col justify-between gap-4 transition-all ${
                  unlocked
                    ? 'glass-panel border-emerald-400/35'
                    : 'bg-white/[0.03] border-slate-200/85 hover:bg-white/[0.06] opacity-75'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center border ${
                      unlocked
                        ? 'bg-slate-900/[0.05] border-slate-200/85'
                        : 'bg-slate-900/[0.05] border-slate-200/85'
                    }`}
                  >
                    <Icon className={`w-5 h-5 ${unlocked ? st.tone : 'text-slate-500'}`} />
                  </div>
                  {unlocked ? (
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] text-emerald-700">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {pc.unlockedLabel}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-500">
                      <Lock className="w-3 h-3" />
                      {pc.lockedLabel}
                    </span>
                  )}
                </div>

                <div className="space-y-1">
                  <p className="font-display text-base font-semibold text-[#0B1020] group-hover:text-blue-700 transition-colors">
                    {isTr ? st.titleTr : st.titleEn}
                  </p>
                  <p className="text-xs text-slate-500">
                    {isTr ? st.criteriaTr : st.criteriaEn}
                  </p>
                </div>

                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1D4ED8]">
                  {pc.openModule} <ArrowRight className="w-3 h-3" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
