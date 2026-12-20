import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  AudioWaveform,
  Gamepad2,
  GraduationCap,
  Landmark,
  Route,
  ScrollText,
  Search,
  Smartphone,
  Sparkles,
  Users,
} from 'lucide-react';
import { PhotorealisticFilmstrip } from '../components/PhotorealisticFilmstrip.tsx';
import { PhotorealisticOrbit3D } from '../components/PhotorealisticOrbit3D.tsx';
import { ExplodedStructure3D } from '../components/ExplodedStructure3D.tsx';
import { PWAInstallButton } from '../components/PWAInstallButton.tsx';
import { AnimatedCounter, RevealOnScroll, TiltGlassCard } from '../components/MotionPrimitives.tsx';
import { WEBSITE_CATEGORY_LABELS, type WebsiteCategory } from '../data/websitesCatalog.ts';
import { EXPLODED_STRUCTURES } from '../data/structuresData.ts';
import { PHOTOREALISTIC_MONUMENTS } from '../data/photorealisticMonuments.ts';
import { EntityImage } from '../lib/domainArt.ts';
import { api } from '../lib/api.ts';
import { useApp } from '../context/AuthContext.tsx';

const CATEGORY_ICONS: Record<WebsiteCategory, React.FC<{ className?: string }>> = {
  architecture: Landmark,
  scholars: Users,
  pigments: Sparkles,
  scripts: ScrollText,
  trade: Route,
  'acoustics-skies': AudioWaveform,
};

const CATEGORY_ART_KIND: Record<WebsiteCategory, 'monument' | 'figure' | 'civilization' | 'district'> = {
  architecture: 'monument',
  scholars: 'figure',
  pigments: 'monument',
  scripts: 'civilization',
  trade: 'district',
  'acoustics-skies': 'monument',
};

export function HomeAtlasPage() {
  const { lang } = useApp();
  const isTr = lang === 'tr';
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [topicPhotos, setTopicPhotos] = useState<string[]>([]);
  const [activeStructId, setActiveStructId] = useState(EXPLODED_STRUCTURES[0].id);
  const [apk, setApk] = useState<{ url: string; label: string }>({
    url: '/downloads/HeritageAR.apk',
    label: 'HeritageAR.apk',
  });

  // Resolve the real APK download URL + package size from the API (so the label stays accurate).
  useEffect(() => {
    let alive = true;
    api
      .apkStatus()
      .then(async (res) => {
        if (!alive || !res.available || !res.downloadUrl) return;
        const url = res.downloadUrl;
        let label = res.fileName || 'HeritageAR.apk';
        try {
          const head = await fetch(url, { method: 'HEAD' });
          const len = Number(head.headers.get('content-length') || '0');
          if (len > 0) {
            label = `${res.fileName || 'HeritageAR.apk'} (${len >= 1024 * 1024 ? `${(len / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(len / 1024))} KB`})`;
          }
        } catch {
          // keep plain filename label
        }
        if (alive) setApk({ url, label });
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  // Resolve 6 completely UNIQUE real atlas photographs strictly deduplicated from the 6 hero monuments
  useEffect(() => {
    let alive = true;
    const heroIds = new Set(PHOTOREALISTIC_MONUMENTS.map((m) => m.slug));
    api
      .listLocations({ lang })
      .then((res) => {
        if (!alive) return;
        const used = new Set<string>();
        const uniquePhotos: string[] = [];
        for (const loc of res.items ?? []) {
          if (heroIds.has(loc.slug)) continue;
          const url = loc.thumbnailUrl;
          if (!url || used.has(url) || url.toLowerCase().includes('.svg')) continue;
          used.add(url);
          uniquePhotos.push(url);
          if (uniquePhotos.length >= 6) break;
        }
        setTopicPhotos(uniquePhotos);
      })
      .catch(() => {
        if (alive) setTopicPhotos([]);
      });
    return () => {
      alive = false;
    };
  }, [lang]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = search.trim();
    if (q.length >= 2) {
      navigate(`/research?q=${encodeURIComponent(q)}`);
    } else {
      navigate('/research');
    }
  };

  const askGuide = (prompt: string) => {
    navigate(`/assistant?q=${encodeURIComponent(prompt)}`);
  };

  const categories = Object.keys(WEBSITE_CATEGORY_LABELS) as WebsiteCategory[];
  const activeStruct =
    EXPLODED_STRUCTURES.find((s) => s.id === activeStructId) ?? EXPLODED_STRUCTURES[0];

  return (
    <div className="max-w-[1440px] mx-auto px-3.5 sm:px-6 lg:px-8 pt-3 sm:pt-6 pb-10 space-y-12 sm:space-y-20">
      {/* 1. Full-Bleed Auto-Playing Photorealistic Monument Filmstrip */}
      <PhotorealisticFilmstrip onSurprise={askGuide} />

      {/* 2. Search & Key Atlas Metrics Strip */}
      <RevealOnScroll className="space-y-8">
        <form
          onSubmit={handleSearch}
          className="max-w-3xl mx-auto glass-panel rounded-full p-2 flex items-center gap-2 shadow-[0_20px_56px_rgba(15,23,42,0.08)]"
        >
          <Search className="w-5 h-5 text-slate-400 ml-4 shrink-0" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              isTr
                ? 'Anıt, şehir, uygarlık veya tarihî şahsiyet ara...'
                : 'Search monuments, cities, civilizations, or historical figures...'
            }
            className="flex-1 h-11 bg-transparent text-sm sm:text-base text-[#0B1020] dark:text-white placeholder:text-slate-400 focus:outline-none px-2"
          />
          <button
            type="submit"
            className="h-11 px-6 rounded-full bg-[#0B1020] dark:bg-blue-600 text-white text-sm font-semibold hover:bg-[#1D4ED8] transition-colors cursor-pointer shrink-0"
          >
            {isTr ? 'Ara' : 'Search'}
          </button>
        </form>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: isTr ? 'Ülke ve Bölge' : 'Countries & Territories', value: 250, suffix: '' },
            { label: isTr ? 'Eyalet ve İl' : 'Provinces & States', value: 4963, suffix: '' },
            { label: isTr ? 'Tarihî Şahsiyet' : 'Historical Figures', value: 15000, suffix: '+' },
            { label: isTr ? 'Canlı Anıt Kaydı' : 'Curated Monuments', value: 120, suffix: '' },
          ].map((stat) => (
            <div key={stat.label} className="glass-card rounded-[24px] p-6 text-center">
              <div className="font-display text-3xl sm:text-4xl font-extrabold text-[#0B1020] dark:text-white">
                <AnimatedCounter value={stat.value} suffix={stat.suffix} />
              </div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1.5">{stat.label}</p>
            </div>
          ))}
        </div>
      </RevealOnScroll>

      {/* 3. Autonomous Photorealistic 3D Camera Orbit Stage */}
      <RevealOnScroll>
        <PhotorealisticOrbit3D compact onAskAI={askGuide} />
      </RevealOnScroll>

      {/* 4. Interactive Auto-Playing 3D Exploded View */}
      <RevealOnScroll className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#1D4ED8] dark:text-sky-400 mb-1.5">
              {isTr ? 'Patlatılmış 3B Yapı Laboratuvarı' : 'Exploded Architectural View'}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#0B1020] dark:text-white leading-tight">
              {isTr ? 'Anıtların iç yapısını katman katman keşfedin' : 'See what iconic wonders are built from'}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {EXPLODED_STRUCTURES.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setActiveStructId(s.id)}
                className={`h-9 px-3.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                  s.id === activeStruct.id
                    ? 'bg-[#0B1020] dark:bg-sky-400 text-white dark:text-[#060913]'
                    : 'bg-white/75 dark:bg-white/10 text-[#0B1020] dark:text-white border border-slate-200/80 dark:border-white/15 hover:bg-white dark:hover:bg-white/20'
                }`}
              >
                {isTr ? s.nameTr : s.nameEn}
              </button>
            ))}
          </div>
        </div>

        <ExplodedStructure3D compact structure={activeStruct} />
      </RevealOnScroll>

      {/* 5. Unified Normal Atlas Topic Pages — ZERO duplicate images! */}
      <RevealOnScroll className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-[#1D4ED8] dark:text-sky-400 mb-1.5">
              {isTr ? 'Atlas Konuları' : 'Explore by Subject'}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-[#0B1020] dark:text-white leading-tight">
              {isTr ? 'Tarih, mimari ve bilim bir arada' : 'Every discipline as a living page'}
            </h2>
          </div>
          <Link
            to="/topics"
            className="glass-button h-10 px-5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 self-start sm:self-auto"
          >
            <span>{isTr ? 'Tüm Konular' : 'Browse All Topics'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {categories.map((cat, idx) => {
            const meta = WEBSITE_CATEGORY_LABELS[cat];
            const Icon = CATEGORY_ICONS[cat];
            return (
              <Link key={cat} to={`/topics/${cat}`} className="group block h-full">
                <TiltGlassCard className="h-full overflow-hidden flex flex-col">
                  <div className="relative h-44 overflow-hidden bg-slate-200 dark:bg-slate-800">
                    <EntityImage
                      src={topicPhotos[idx] ?? null}
                      kind={CATEGORY_ART_KIND[cat]}
                      alt={isTr ? meta.tr : meta.en}
                      seed={`home-unique-topic-${cat}-${idx}`}
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-slate-950/65 via-slate-950/15 to-transparent"
                    />
                    <div className="absolute bottom-3.5 left-4 flex items-center gap-2 text-white">
                      <Icon className="w-4 h-4" />
                      <span className="font-display text-lg font-bold">
                        {isTr ? meta.tr : meta.en}
                      </span>
                    </div>
                  </div>
                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {isTr ? meta.descTr : meta.descEn}
                    </p>
                    <div className="text-xs font-semibold text-[#1D4ED8] dark:text-sky-400 inline-flex items-center gap-1.5">
                      <span>{isTr ? 'Sayfayı Aç' : 'Open Section'}</span>
                      <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                    </div>
                  </div>
                </TiltGlassCard>
              </Link>
            );
          })}
        </div>
      </RevealOnScroll>

      {/* 6. Academy, Arcade & Surprise Me */}
      <RevealOnScroll className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Link to="/learn" className="group">
          <TiltGlassCard className="h-full p-7 flex flex-col justify-between gap-6">
            <div className="w-12 h-12 rounded-2xl bg-[#1D4ED8]/10 dark:bg-sky-500/20 text-[#1D4ED8] dark:text-sky-300 flex items-center justify-center">
              <GraduationCap className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-display text-2xl font-bold text-[#0B1020] dark:text-white">
                {isTr ? 'Akademi' : 'Academy'}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mt-2">
                {isTr
                  ? 'Sesli anlatımlar, bilgi kartları ve yapısal simülasyonlarla adım adım öğrenin.'
                  : 'Interactive architectural lessons, voice narration, and spaced-repetition flashcards.'}
              </p>
            </div>
            <span className="text-xs font-semibold text-[#1D4ED8] dark:text-sky-400 inline-flex items-center gap-1">
              {isTr ? 'Öğrenmeye Başla' : 'Start Learning'} <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </TiltGlassCard>
        </Link>

        <Link to="/games" className="group">
          <TiltGlassCard className="h-full p-7 flex flex-col justify-between gap-6">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/12 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 flex items-center justify-center">
              <Gamepad2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-display text-2xl font-bold text-[#0B1020] dark:text-white">
                {isTr ? 'Oyun Salonu' : 'Arcade'}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mt-2">
                {isTr
                  ? 'Zaman çizgisi, harita tahmini ve kültür eşleştirme oyunlarıyla XP kazanın.'
                  : 'Play chronology challenges, pinpoint geography games, and daily history quizzes for XP.'}
              </p>
            </div>
            <span className="text-xs font-semibold text-[#1D4ED8] dark:text-sky-400 inline-flex items-center gap-1">
              {isTr ? 'Oynamaya Başla' : 'Play Arcade'} <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </TiltGlassCard>
        </Link>

        <button
          type="button"
          onClick={() =>
            askGuide(
              isTr
                ? 'Dünya tarihindeki en şaşırtıcı mimari başarıyı güncel bilgilerle anlat.'
                : 'Surprise me with an extraordinary architectural breakthrough from world history.',
            )
          }
          className="text-left group cursor-pointer"
        >
          <div className="h-full p-7 rounded-[28px] flex flex-col justify-between gap-6 bg-gradient-to-br from-[#111318] to-[#2B251B] text-[#FAF8F4] shadow-[0_18px_46px_rgba(15,23,42,0.18)] transition-transform duration-300 group-hover:-translate-y-1">
            <div className="w-12 h-12 rounded-2xl bg-white/15 text-[#E2B46A] flex items-center justify-center">
              <Sparkles className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-display text-2xl font-bold text-white">
                {isTr ? 'Beni Şaşırt' : 'Surprise Me'}
              </h3>
              <p className="text-sm text-white/80 leading-relaxed mt-2">
                {isTr
                  ? 'Yapay zekâ rehberinden anında beklenmedik bir tarih veya mimari hikâye keşfedin.'
                  : 'Let our live-grounded AI guide pull a fascinating mystery, story, or breakthrough right now.'}
              </p>
            </div>
            <span className="text-xs font-semibold text-[#E2B46A] inline-flex items-center gap-1">
              {isTr ? 'Rehbere Sor' : 'Launch AI Guide'} <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </button>
      </RevealOnScroll>

      {/* 7. Mobile App & Android APK Download */}
      <RevealOnScroll>
        <div className="glass-panel rounded-[28px] p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-stone-900/[0.06] dark:bg-white/10 text-[#9A6324] dark:text-[#E2B46A] flex items-center justify-center shrink-0">
              <Smartphone className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-display text-xl sm:text-2xl font-extrabold text-[#111318] dark:text-[#F5F3EF]">
                {isTr ? 'Android APK ve Mobil Uygulama' : 'Android APK & Mobile App'}
              </h3>
              <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 mt-1 max-w-2xl leading-relaxed">
                {isTr
                  ? 'HeritageAR’ı imzalı Android APK dosyasıyla doğrudan telefonunuza kurun veya Ana Ekrana Ekle ile tam ekran mobil uygulama olarak çalıştırın.'
                  : 'Install HeritageAR directly on your phone with the signed Android APK package or launch it full-screen from your mobile home screen.'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <PWAInstallButton />
            <a
              href={apk.url}
              download="HeritageAR.apk"
              className="glass-button inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold"
            >
              <span>{apk.label}</span>
            </a>
          </div>
        </div>
      </RevealOnScroll>
    </div>
  );
}
