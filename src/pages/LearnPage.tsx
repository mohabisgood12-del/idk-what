import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  Flame,
  GraduationCap,
  Layers,
  RotateCcw,
  Shuffle,
  Sliders,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { LocationSummaryDTO } from '../../shared/contracts.ts';
import { api, type ChronosCivilizationDTO, type ChronosFigureDTO } from '../lib/api.ts';
import { useApp } from '../context/AuthContext.tsx';
import { formatYear } from '../lib/i18n.ts';
import { getProductCopy } from '../lib/productCopy.ts';
import { EntityImage, dedupeMediaUrls, type DomainArtKind } from '../lib/domainArt.ts';
import {
  getExplorerTier,
  recordFlashcardReview,
  recordLessonCompletion,
  useExplorerProgress,
} from '../lib/learningProgress.ts';
import { soundFx } from '../lib/soundFx.ts';

interface LessonDef {
  id: string;
  titleEn: string;
  titleTr: string;
  subtitleEn: string;
  subtitleTr: string;
  summaryEn: string;
  summaryTr: string;
  keyTakeawaysEn: string[];
  keyTakeawaysTr: string[];
  questionEn: string;
  questionTr: string;
  optionsEn: string[];
  optionsTr: string[];
  correctIdx: number;
  simType: 'dome' | 'aqueduct' | 'astrolabe' | 'masonry';
  featuredSlugs: string[];
}

const LESSONS: LessonDef[] = [
  {
    id: 'dome-pendentives',
    titleEn: 'Domes, Pendentives & Lateral Thrust',
    titleTr: 'Kubbeler, Pandantifler ve Yanal İtki',
    subtitleEn: 'How late antique and Ottoman architects turned a circular masonry shell over a square bay.',
    subtitleTr: 'Geç Antik ve Osmanlı mimarlarının dairesel bir kubbeyi kare plan üzerine nasıl taşıdığı.',
    summaryEn:
      'A hemispherical masonry dome pushes downward and outward along its base ring. By carving four spherical triangles (pendentives) into the corner piers and bracing the central drum with flanking semidomes and external buttress piers, builders carried vast spans such as Hagia Sophia and Süleymaniye across seismic zones.',
    summaryTr:
      'Yarım küre taş veya tuğla bir kubbe, eteği boyunca hem düşey yük hem dışa doğru yanal itki oluşturur. Köşe ayaklarına oturan dört küresel üçgen (pandantif), yarım kubbeler ve dış payanda kütleleriyle bu itki güvenle zemine aktarılır.',
    keyTakeawaysEn: [
      'Pendentives concentrate dome weight onto four corner piers rather than fragile side walls.',
      'Flanking semidomes cancel East-West outward hoop tension.',
      'Wider spans demand higher buttress counterweight to keep resultant thrust inside the masonry kern.',
    ],
    keyTakeawaysTr: [
      'Pandantifler kubbe ağırlığını ince duvarlar yerine dört ana fil ayağına toplar.',
      'Yan yarım kubbeler doğu-batı yönündeki dışa açılma kuvvetini dengeler.',
      'Kubbe çapı büyüdükçe yük çizgisini duvar içinde tutmak için daha güçlü payanda gerekir.',
    ],
    questionEn: 'Which structural element resolves the geometry between a circular dome ring and a square hall?',
    questionTr: 'Dairesel kubbe kasnağını kare planlı mekânın dört ayağına bağlayan yapı elemanı hangisidir?',
    optionsEn: ['Pendentive spherical triangle', 'Cantilever timber eave', 'Free-standing minaret shaft'],
    optionsTr: ['Pandantif (küresel üçgen)', 'Ahşap saçak çıkması', 'Bağımsız minare gövdesi'],
    correctIdx: 0,
    simType: 'dome',
    featuredSlugs: ['hagia-sophia', 'suleymaniye-mosque', 'pantheon-rome'],
  },
  {
    id: 'aqueduct-hydraulics',
    titleEn: 'Imperial Aqueducts & Gravity Channels',
    titleTr: 'Su Kemerleri ve Yerçekimi Hidroliği',
    subtitleEn: 'Precision gentle gradients carried mountain springs across valleys for kilometers.',
    subtitleTr: 'Vadileri aşan çok katlı kemerlerle kilometrelerce taşınan suyun hassas eğim dengesi.',
    summaryEn:
      'Roman and Byzantine water networks rarely used pressurized pipes across entire valleys. Instead, surveyors maintained an unbroken downhill gradient of roughly 1 to 3 meters per kilometer (1–3‰), stacking lightweight masonry arcades across ravines so open specus channels flowed steadily without eroding limestone mortar.',
    summaryTr:
      'Roma ve Bizans su yolları vadileri geçerken yüksek basınçlı borular yerine kilometrede yalnızca 1–3 metre eğim (‰1–3) bırakırdı. Çok katlı kemerler sayesinde su, harcı aşındırmadan kesintisiz yerçekimiyle şehre ulaşırdı.',
    keyTakeawaysEn: [
      'Too steep (>6‰) scours masonry mortar; too flat (<0.5‰) causes silt buildup.',
      'Stacked arcades conserve stone volume while bracing tall piers against wind and quakes.',
      'Settling basins along the specus filter sediment before urban cistern distribution.',
    ],
    keyTakeawaysTr: [
      'Çok dik eğim (>‰6) kanal taşını aşındırır; çok düşük eğim (<‰0.5) tortu biriktirir.',
      'Üst üste çift kemer dizisi taş ağırlığını azaltırken yüksek ayakları yanal yüke karşı rijitleştirir.',
      'Dinlendirme havuzları su sarnıçlara girmeden önce çamuru süzer.',
    ],
    questionEn: 'Why did ancient aqueduct engineers avoid steep channel slopes (> 8‰)?',
    questionTr: 'Antik su kemeri mühendisleri neden çok dik kanal eğimlerinden (> ‰8) kaçınırdı?',
    optionsEn: [
      'High water velocity erodes lime mortar and splashes over the open specus',
      'Gravity reverses flow direction in arched masonry',
      'Limestone floats above rapid currents',
    ],
    optionsTr: [
      'Yüksek akış hızı kireç harcını aşındırıp taşmalara yol açtığı için',
      'Kemerlerde yerçekimi yön değiştirdiği için',
      'Kireçtaşı hızlı akıntıda yüzmeye başladığı için',
    ],
    correctIdx: 0,
    simType: 'aqueduct',
    featuredSlugs: ['valens-aqueduct', 'pont-du-gard', 'basilica-cistern'],
  },
  {
    id: 'astrolabe-celestial',
    titleEn: 'Astrolabes, Meridians & Sacred Orientation',
    titleTr: 'Usturlap, Meridyen ve Yapı Yönelimi',
    subtitleEn: 'Calculating solar altitude and seasonal azimuths without electronic optics.',
    subtitleTr: 'Elektronik cihaz olmadan güneş yüksekliği, enlem ve kıble/meridyen açısı hesaplama.',
    summaryEn:
      'From Hellenistic Alexandria to Samarkand and Istanbul observatories, brass planispheric astrolabes projected the celestial sphere onto a flat plate engraved for a specific observer latitude. By aligning the sighting alidade with the noon sun or Polaris, astronomers calibrated calendars, equinox portals, and monument orientations.',
    summaryTr:
      'İskenderiye’den Semerkant ve İstanbul rasathanelerine kadar pirinç usturlaplar, gök küresini gözlemcinin enlemine göre düz plakaya izdüşürürdü. Alidad cetveli güneşe veya Kutup Yıldızı’na doğrultularak takvim ve anıt aksları belirlenirdi.',
    keyTakeawaysEn: [
      'Every brass tympan plate is engraved for one specific geographic latitude.',
      'At solar noon, maximum sun altitude equals 90° minus (Latitude − Solar Declination).',
      'Equinox alignment allowed monumental portals to illuminate sanctuaries on exact calendar dates.',
    ],
    keyTakeawaysTr: [
      'Usturlap içindeki her pirinç plaka belirli bir coğrafi enlem için oyulur.',
      'Öğle vaktinde güneşin en yüksek açısı 90° − (Enlem − Deklinasyon) formülüyle bulunur.',
      'Ekinoks hizalaması tapınak ve medrese portallarının belirli günlerde ışık almasını sağlar.',
    ],
    questionEn: 'Why did brass astrolabe kits carry multiple interchangeable engraved plates (tympans)?',
    questionTr: 'Usturlap setlerinde neden değiştirilebilir birden fazla oyma plaka (safiha) bulunurdu?',
    optionsEn: [
      'Each horizon projection depends directly on the observer’s latitude',
      'Brass plates melted in summer daylight',
      'Planks replaced missing stone sundials',
    ],
    optionsTr: [
      'Her ufuk izdüşümü doğrudan gözlemcinin bulunduğu enleme bağlı olduğu için',
      'Pirinç plakalar yaz güneşinde eridiği için',
      'Taş güneş saatlerinin yerini tutması için',
    ],
    correctIdx: 0,
    simType: 'astrolabe',
    featuredSlugs: ['ulu-mosque-divrigi', 'chichen-itza', 'stonehenge'],
  },
  {
    id: 'seismic-masonry',
    titleEn: 'Iron Tie-Rods & Alternating Brick-Stone Masonry',
    titleTr: 'Demir Gergiler ve Almaşık Duvar Tekniği',
    subtitleEn: 'Layered Khorasan mortar and hidden tension rods absorbing seismic waves.',
    subtitleTr: 'Horasan harcı ve gizli demir gergilerle deprem dalgalarını sönümleyen tarihi teknikler.',
    summaryEn:
      'Mediterranean monuments stand on active fault lines. Builders alternated bands of porous brick with cut ashlar stone set in thick pozzolanic brick-dust mortar (Horasan), while embedding forged iron tie-rods at arch springings. Thick joints cure slowly and deform slightly without brittle shattering under earthquake shear.',
    summaryTr:
      'Akdeniz ve Anadolu anıtları aktif fay hatları üzerinde yükselir. Ustalar kesme taş sıralarını tuğla hatıllar ve esnek Horasan harcıyla örmüş, kemer başlangıçlarına ise dövme demir gergiler yerleştirmiştir; bu kompozit yapı deprem enerjisini çatlamadan sönümler.',
    keyTakeawaysEn: [
      'Crushed brick pozzolan reacts with lime to create moisture-resistant flexible mortar.',
      'Iron tie-rods resist horizontal arch spreading during ground acceleration.',
      'Lead-poured dowel sockets isolate column drums during oscillatory shaking.',
    ],
    keyTakeawaysTr: [
      'Horasan harcındaki tuğla tozu kireçle tepkimeye girerek esnek ve suya dayanıklı bağ oluşturur.',
      'Demir gergiler deprem sırasında kemer ayaklarının dışa açılmasını önler.',
      'Kurşun dökümlü zıvanalar sarsıntı anında sütun tamburlarının kırılmasını engeller.',
    ],
    questionEn: 'What primary engineering role do forged iron tie-rods serve at the base of masonry arches?',
    questionTr: 'Tarihi kemerlerin üzengi hizasındaki dövme demir gergilerin temel görevi nedir?',
    optionsEn: [
      'Resisting horizontal outward tension so piers do not spread apart',
      'Conducting rainwater off tiled domes',
      'Supporting roof snow loads vertically',
    ],
    optionsTr: [
      'Ayakların dışa doğru açılmasını engelleyerek yatay çekme kuvvetini karşılamak',
      'Kubbelerden yağmur suyunu tahliye etmek',
      'Çatıdaki kar yükünü dikey olarak taşımak',
    ],
    correctIdx: 0,
    simType: 'masonry',
    featuredSlugs: ['blue-mosque', 'topkap-palace', 'colosseum'],
  },
];

interface FlashcardItem {
  id: string;
  title: string;
  subtitle: string;
  eraText: string;
  summary: string;
  thumbnailUrl: string | null;
  kind: DomainArtKind;
  linkTo: string;
}

export function LearnPage() {
  const { lang } = useApp();
  const isTr = lang === 'tr';
  const pc = getProductCopy(lang);
  const progress = useExplorerProgress();
  const tier = getExplorerTier(progress.xp);

  const [tab, setTab] = useState<'modules' | 'flashcards'>('modules');
  const [activeLessonIdx, setActiveLessonIdx] = useState(0);
  const activeLesson = LESSONS[activeLessonIdx];

  // Interactive Simulation Controls
  const [domeSpan, setDomeSpan] = useState(32); // meters
  const [buttressLoad, setButtressLoad] = useState(72); // %
  const [aqueductSlope, setAqueductSlope] = useState(2.2); // per mil
  const [aqueductWidth, setAqueductWidth] = useState(1.2); // meters
  const [latitudeDeg, setLatitudeDeg] = useState(41); // deg N
  const [solarDeclination, setSolarDeclination] = useState(12); // deg
  const [tieTension, setTieTension] = useState(78); // %
  const [quakeShear, setQuakeShear] = useState(35); // %

  // Lesson quiz & audio narration
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [checkFeedback, setCheckFeedback] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [speaking, setSpeaking] = useState(false);

  // Live data for Flashcards + Lesson Case Studies
  const [locations, setLocations] = useState<LocationSummaryDTO[]>([]);
  const [figures, setFigures] = useState<ChronosFigureDTO[]>([]);
  const [civs, setCivs] = useState<ChronosCivilizationDTO[]>([]);
  const [deckFilter, setDeckFilter] = useState<'all' | 'monument' | 'figure' | 'civilization'>('all');
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [shuffleSeed, setShuffleSeed] = useState(1);

  useEffect(() => {
    let active = true;
    Promise.all([
      api.listLocations({ lang }).catch(() => ({ items: [] as LocationSummaryDTO[] })),
      api.chronosFigures({ limit: 36 }).catch(() => ({ items: [] as ChronosFigureDTO[] })),
      api.chronosCivilizations({ limit: 36 }).catch(() => ({ items: [] as ChronosCivilizationDTO[] })),
    ]).then(([locRes, figRes, civRes]) => {
      if (!active) return;
      setLocations(dedupeMediaUrls(locRes.items));
      setFigures(dedupeMediaUrls(figRes.items));
      setCivs(dedupeMediaUrls(civRes.items));
    });
    return () => {
      active = false;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [lang]);

  useEffect(() => {
    setSelectedOpt(null);
    setCheckFeedback('idle');
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
    }
  }, [activeLessonIdx]);

  const toggleNarration = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const text = isTr
      ? `${activeLesson.titleTr}. ${activeLesson.summaryTr}`
      : `${activeLesson.titleEn}. ${activeLesson.summaryEn}`;
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = isTr ? 'tr-TR' : 'en-US';
    utter.rate = 0.96;
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utter);
    setSpeaking(true);
  };

  // Simulation Computed Physics
  const domeThrustRatio = Number(((domeSpan / 30) / Math.max(0.35, buttressLoad / 80)).toFixed(2));
  const domeBalanced = domeThrustRatio <= 1.15;

  const flowVelocity = Number((1.4 * Math.sqrt(Math.max(0.2, aqueductSlope)) * (0.6 + aqueductWidth * 0.35)).toFixed(2));
  const aqueductState =
    aqueductSlope < 0.7 ? 'SILT_RISK' : aqueductSlope > 6.0 ? 'SCOUR_RISK' : 'OPTIMAL';

  const noonSolarAlt = Number(Math.max(5, Math.min(90, 90 - Math.abs(latitudeDeg - solarDeclination))).toFixed(1));

  const shearBalance = Number(((tieTension * 1.15) - quakeShear).toFixed(0));
  const masonryStable = shearBalance >= 20;

  const caseStudySites = useMemo(() => {
    const matched = locations.filter((l) => activeLesson.featuredSlugs.includes(l.slug));
    return (matched.length > 0 ? matched : locations.slice(0, 3)).slice(0, 3);
  }, [locations, activeLesson.featuredSlugs]);

  const flashcardDeck = useMemo(() => {
    const pool: FlashcardItem[] = [];
    if (deckFilter === 'all' || deckFilter === 'monument') {
      for (const m of locations.slice(0, 24)) {
        pool.push({
          id: `loc:${m.id}`,
          title: m.localizedName,
          subtitle: `${m.city}, ${m.country}`,
          eraText: m.constructionDateText,
          summary: m.excerpt || m.periodLabel,
          thumbnailUrl: m.thumbnailUrl,
          kind: 'monument',
          linkTo: `/locations/${m.slug}`,
        });
      }
    }
    if (deckFilter === 'all' || deckFilter === 'figure') {
      for (const f of figures.slice(0, 24)) {
        pool.push({
          id: `fig:${f.id}`,
          title: f.name,
          subtitle: `${f.role} · ${f.civilization}`,
          eraText: `${formatYear(f.birthYear, lang)} – ${f.isLiving ? 'Present' : formatYear(f.deathYear, lang)}`,
          summary: f.summary,
          thumbnailUrl: f.thumbnailUrl ?? null,
          kind: 'figure',
          linkTo: `/research?q=${encodeURIComponent(f.name)}`,
        });
      }
    }
    if (deckFilter === 'all' || deckFilter === 'civilization') {
      for (const c of civs.slice(0, 24)) {
        pool.push({
          id: `civ:${c.id}`,
          title: c.name,
          subtitle: `${c.capital} · ${c.region}`,
          eraText: `${formatYear(c.startYear, lang)} – ${formatYear(c.endYear, lang)}`,
          summary: c.summary,
          thumbnailUrl: c.thumbnailUrl ?? null,
          kind: 'civilization',
          linkTo: `/research?q=${encodeURIComponent(c.name)}`,
        });
      }
    }
    // Deterministic seeded shuffle when user clicks Shuffle
    const copy = [...pool];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = ((i + 1) * shuffleSeed * 9301 + 49297) % (i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }, [locations, figures, civs, deckFilter, lang, shuffleSeed]);

  const currentCard = flashcardDeck[cardIdx % Math.max(1, flashcardDeck.length)] ?? null;

  const handleCheckAnswer = () => {
    if (selectedOpt === null) return;
    if (selectedOpt === activeLesson.correctIdx) {
      setCheckFeedback('correct');
      soundFx.correct();
      recordLessonCompletion(activeLesson.id, 60);
    } else {
      setCheckFeedback('wrong');
      soundFx.wrong();
    }
  };

  const handleRateCard = (mastered: boolean) => {
    if (!currentCard) return;
    recordFlashcardReview(currentCard.id, mastered);
    if (mastered) soundFx.correct();
    else soundFx.click();
    setFlipped(false);
    setCardIdx((prev) => (prev + 1) % Math.max(1, flashcardDeck.length));
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 space-y-8">
      {/* Academy Header & Live Progress Summary */}
      <header className="glass-panel rounded-[2.25rem] p-6 sm:p-9 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#1D4ED8] inline-flex items-center gap-2">
              <GraduationCap className="w-4 h-4" />
              {pc.learnKicker}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#0B1020] tracking-tight">
              {pc.learnTitle}
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">{pc.learnDeck}</p>
          </div>

          <div className="grid grid-cols-3 gap-3 shrink-0">
            <div className="rounded-2xl bg-slate-900/[0.05] border border-slate-200/85 px-4 py-3 text-center">
              <p className="text-[11px] font-mono text-slate-500 uppercase">{pc.xpLabel}</p>
              <p className="font-mono text-lg font-semibold text-[#1D4ED8] tabular-nums mt-0.5">{progress.xp}</p>
            </div>
            <div className="rounded-2xl bg-slate-900/[0.05] border border-slate-200/85 px-4 py-3 text-center">
              <p className="text-[11px] font-mono text-slate-500 uppercase">{pc.completedBadge}</p>
              <p className="font-mono text-lg font-semibold text-emerald-700 tabular-nums mt-0.5">
                {progress.completedLessons.length}/{LESSONS.length}
              </p>
            </div>
            <div className="rounded-2xl bg-slate-900/[0.05] border border-slate-200/85 px-4 py-3 text-center">
              <p className="text-[11px] font-mono text-slate-500 uppercase">{pc.streakLabel}</p>
              <p className="font-mono text-lg font-semibold text-amber-700 tabular-nums mt-0.5 inline-flex items-center gap-1">
                <Flame className="w-4 h-4" />
                {progress.streakDays}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200/85">
          <div className="inline-flex items-center gap-2 p-1 rounded-full bg-slate-900/[0.05] border border-slate-200/85">
            <button
              type="button"
              onClick={() => {
                soundFx.click();
                setTab('modules');
              }}
              className={`px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'modules' ? 'bg-white text-[#0B1220]' : 'text-slate-600 hover:text-[#0B1020]'
              }`}
            >
              {pc.curriculumTab}
            </button>
            <button
              type="button"
              onClick={() => {
                soundFx.click();
                setTab('flashcards');
              }}
              className={`px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'flashcards' ? 'bg-white text-[#0B1220]' : 'text-slate-600 hover:text-[#0B1020]'
              }`}
            >
              {pc.flashcardsTab} ({progress.masteredCardIds.length})
            </button>
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-600">
            <span className="font-mono text-slate-500">
              {pc.levelLabel} {tier.level} · {isTr ? tier.titleTr : tier.titleEn}
            </span>
            <Link
              to="/passport"
              className="text-[#1D4ED8] hover:text-[#0B1020] inline-flex items-center gap-1 font-medium whitespace-nowrap"
            >
              {pc.navPassport} <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {tab === 'modules' && (
        <div className="space-y-6">
          {/* Module Selector Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {LESSONS.map((lesson, idx) => {
              const active = idx === activeLessonIdx;
              const done = progress.completedLessons.includes(lesson.id);
              return (
                <button
                  key={lesson.id}
                  type="button"
                  onClick={() => {
                    soundFx.click();
                    setActiveLessonIdx(idx);
                  }}
                  className={`text-start rounded-3xl p-4 border transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                    active
                      ? 'bg-sky-500/18 border-sky-300/45 shadow-lg'
                      : 'bg-slate-900/[0.05] border-slate-200/85 hover:bg-slate-900/[0.05]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                    <span className="text-[#1D4ED8]">0{idx + 1}</span>
                    {done && (
                      <span className="inline-flex items-center gap-1 text-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {pc.completedBadge}
                      </span>
                    )}
                  </div>
                  <p className="font-display text-sm font-semibold text-[#0B1020] leading-snug">
                    {isTr ? lesson.titleTr : lesson.titleEn}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Two-Zone Educational Sandbox: Interactive Structural Stage + Concept & Assessment Deck */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Zone (7 cols): Interactive Visual Stage & Parameter Sliders */}
            <div className="lg:col-span-7 glass-panel rounded-[2rem] p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-widest text-[#1D4ED8] inline-flex items-center gap-1.5">
                    <Sliders className="w-3.5 h-3.5" />
                    {pc.simulationLabel}
                  </p>
                  <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#0B1020] mt-0.5">
                    {isTr ? activeLesson.titleTr : activeLesson.titleEn}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={toggleNarration}
                  className="glass-button inline-flex items-center gap-2 px-4 py-2 text-xs font-medium cursor-pointer shrink-0 whitespace-nowrap"
                >
                  {speaking ? <VolumeX className="w-4 h-4 text-rose-700" /> : <Volume2 className="w-4 h-4 text-[#1D4ED8]" />}
                  {speaking ? pc.stopAudio : pc.listenLesson}
                </button>
              </div>

              {/* Interactive SVG Canvas per Simulation */}
              <div className="rounded-3xl bg-white/85 border border-slate-200/85 p-4 overflow-hidden">
                {activeLesson.simType === 'dome' && (
                  <div className="space-y-4">
                    <svg viewBox="0 0 560 270" className="w-full h-auto">
                      {/* Grid lines */}
                      <line x1="20" y1="235" x2="540" y2="235" stroke="rgba(148,163,184,0.28)" strokeWidth="2" />
                      {/* Flanking buttress masses */}
                      <rect
                        x={110 - buttressLoad * 0.35}
                        y={135}
                        width={22 + buttressLoad * 0.35}
                        height={100}
                        rx="6"
                        fill="rgba(56,189,248,0.16)"
                        stroke="rgba(56,189,248,0.5)"
                        strokeWidth="1.5"
                      />
                      <rect
                        x={428}
                        y={135}
                        width={22 + buttressLoad * 0.35}
                        height={100}
                        rx="6"
                        fill="rgba(56,189,248,0.16)"
                        stroke="rgba(56,189,248,0.5)"
                        strokeWidth="1.5"
                      />
                      {/* Corner piers */}
                      <rect x="136" y="122" width="28" height="113" rx="4" fill="rgba(226,232,240,0.2)" stroke="rgba(226,232,240,0.45)" />
                      <rect x="396" y="122" width="28" height="113" rx="4" fill="rgba(226,232,240,0.2)" stroke="rgba(226,232,240,0.45)" />
                      {/* Dynamic dome arch scaled by domeSpan */}
                      {(() => {
                        const halfW = 70 + domeSpan * 1.45;
                        const cx = 280;
                        const rx = Math.min(130, halfW);
                        const domeH = 58 + domeSpan * 1.1;
                        return (
                          <>
                            <path
                              d={`M ${cx - rx} 122 A ${rx} ${domeH} 0 0 1 ${cx + rx} 122`}
                              fill="rgba(56,189,248,0.14)"
                              stroke={domeBalanced ? '#38BDF8' : '#F59E0B'}
                              strokeWidth="3"
                            />
                            {/* Pendentive curves */}
                            <path
                              d={`M ${cx - rx} 122 Q ${cx - rx + 22} 150 ${cx - rx + 6} 182`}
                              fill="none"
                              stroke="#10B981"
                              strokeWidth="2"
                              strokeDasharray="4 4"
                            />
                            <path
                              d={`M ${cx + rx} 122 Q ${cx + rx - 22} 150 ${cx + rx - 6} 182`}
                              fill="none"
                              stroke="#10B981"
                              strokeWidth="2"
                              strokeDasharray="4 4"
                            />
                            {/* Outward Thrust Vectors */}
                            <line
                              x1={cx - rx}
                              y1="122"
                              x2={cx - rx - domeThrustRatio * 24}
                              y2="136"
                              stroke={domeBalanced ? '#38BDF8' : '#F43F5E'}
                              strokeWidth="2.5"
                            />
                            <line
                              x1={cx + rx}
                              y1="122"
                              x2={cx + rx + domeThrustRatio * 24}
                              y2="136"
                              stroke={domeBalanced ? '#38BDF8' : '#F43F5E'}
                              strokeWidth="2.5"
                            />
                            <circle cx={cx} cy={122 - domeH} r="5" fill="#FBBF24" />
                          </>
                        );
                      })()}
                      <text x="280" y="258" textAnchor="middle" fill="#94A3B8" fontSize="11" fontFamily="monospace">
                        SPAN: {domeSpan}m · THRUST INDEX: {domeThrustRatio} ·{' '}
                        {domeBalanced ? '● NOMINAL COMPRESSION' : '▲ EXCESS LATERAL THRUST'}
                      </text>
                    </svg>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <label className="block space-y-1.5 text-xs">
                        <span className="flex justify-between text-slate-600 font-mono">
                          <span>{isTr ? 'Kubbe Çapı' : 'Dome Span'}</span>
                          <span className="text-[#1D4ED8] tabular-nums">{domeSpan} m</span>
                        </span>
                        <input
                          type="range"
                          min={16}
                          max={48}
                          value={domeSpan}
                          onChange={(e) => setDomeSpan(Number(e.target.value))}
                          className="w-full accent-sky-400 cursor-pointer"
                        />
                      </label>
                      <label className="block space-y-1.5 text-xs">
                        <span className="flex justify-between text-slate-600 font-mono">
                          <span>{isTr ? 'Payanda Ağırlığı' : 'Buttress Mass'}</span>
                          <span className="text-emerald-700 tabular-nums">{buttressLoad}%</span>
                        </span>
                        <input
                          type="range"
                          min={25}
                          max={100}
                          value={buttressLoad}
                          onChange={(e) => setButtressLoad(Number(e.target.value))}
                          className="w-full accent-emerald-400 cursor-pointer"
                        />
                      </label>
                    </div>
                  </div>
                )}

                {activeLesson.simType === 'aqueduct' && (
                  <div className="space-y-4">
                    <svg viewBox="0 0 560 270" className="w-full h-auto">
                      {/* Valley Floor */}
                      <path d="M 10 235 Q 280 260 550 235" fill="none" stroke="rgba(148,163,184,0.3)" strokeWidth="2" />
                      {/* Arcade Arches */}
                      {[60, 148, 236, 324, 412].map((x, idx) => (
                        <g key={x}>
                          <rect x={x} y={115 + idx * (aqueductSlope * 0.6)} width="18" height={120 - idx * 2} rx="2" fill="rgba(226,232,240,0.22)" />
                          <path
                            d={`M ${x + 18} ${150 + idx * (aqueductSlope * 0.5)} A 35 35 0 0 1 ${x + 88} ${150 + idx * (aqueductSlope * 0.5)}`}
                            fill="none"
                            stroke="rgba(148,163,184,0.45)"
                            strokeWidth="3"
                          />
                        </g>
                      ))}
                      {/* Water Specus Channel */}
                      <line
                        x1="45"
                        y1={96 - aqueductSlope * 1.4}
                        x2="515"
                        y2={96 + aqueductSlope * 3.8}
                        stroke={aqueductState === 'OPTIMAL' ? '#38BDF8' : aqueductState === 'SCOUR_RISK' ? '#F43F5E' : '#F59E0B'}
                        strokeWidth={4 + aqueductWidth * 3}
                        strokeLinecap="round"
                      />
                      <text x="280" y="258" textAnchor="middle" fill="#94A3B8" fontSize="11" fontFamily="monospace">
                        SLOPE: {aqueductSlope.toFixed(1)}‰ · VELOCITY: {flowVelocity} m/s ·{' '}
                        {aqueductState === 'OPTIMAL'
                          ? '● STEADY GRAVITY FLOW'
                          : aqueductState === 'SCOUR_RISK'
                            ? '▲ MORTAR EROSION RISK'
                            : '▲ SILT SEDIMENT RISK'}
                      </text>
                    </svg>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <label className="block space-y-1.5 text-xs">
                        <span className="flex justify-between text-slate-600 font-mono">
                          <span>{isTr ? 'Kanal Eğimi (‰)' : 'Channel Gradient (‰)'}</span>
                          <span className="text-[#1D4ED8] tabular-nums">{aqueductSlope.toFixed(1)}‰</span>
                        </span>
                        <input
                          type="range"
                          min={0.3}
                          max={8.5}
                          step={0.1}
                          value={aqueductSlope}
                          onChange={(e) => setAqueductSlope(Number(e.target.value))}
                          className="w-full accent-sky-400 cursor-pointer"
                        />
                      </label>
                      <label className="block space-y-1.5 text-xs">
                        <span className="flex justify-between text-slate-600 font-mono">
                          <span>{isTr ? 'Kanal Genişliği' : 'Specus Width'}</span>
                          <span className="text-cyan-300 tabular-nums">{aqueductWidth.toFixed(1)} m</span>
                        </span>
                        <input
                          type="range"
                          min={0.6}
                          max={2.4}
                          step={0.1}
                          value={aqueductWidth}
                          onChange={(e) => setAqueductWidth(Number(e.target.value))}
                          className="w-full accent-cyan-400 cursor-pointer"
                        />
                      </label>
                    </div>
                  </div>
                )}

                {activeLesson.simType === 'astrolabe' && (
                  <div className="space-y-4">
                    <svg viewBox="0 0 560 270" className="w-full h-auto">
                      {/* Astrolabe outer brass ring */}
                      <circle cx="280" cy="126" r="98" fill="rgba(245,158,11,0.06)" stroke="#FBBF24" strokeOpacity="0.6" strokeWidth="2.5" />
                      <circle cx="280" cy="126" r="82" fill="none" stroke="rgba(148,163,184,0.35)" strokeWidth="1" />
                      {/* Horizon Projection */}
                      <ellipse
                        cx="280"
                        cy={126 + (latitudeDeg - 45) * 0.45}
                        rx="76"
                        ry={22 + (90 - latitudeDeg) * 0.35}
                        fill="none"
                        stroke="#38BDF8"
                        strokeWidth="1.5"
                        strokeDasharray="4 3"
                      />
                      {/* Rotating Alidade Sighting Bar */}
                      <line
                        x1={280 - Math.cos((noonSolarAlt * Math.PI) / 180) * 90}
                        y1={126 + Math.sin((noonSolarAlt * Math.PI) / 180) * 90}
                        x2={280 + Math.cos((noonSolarAlt * Math.PI) / 180) * 90}
                        y2={126 - Math.sin((noonSolarAlt * Math.PI) / 180) * 90}
                        stroke="#F59E0B"
                        strokeWidth="3"
                        strokeLinecap="round"
                      />
                      <circle cx="280" cy="126" r="6" fill="#FBBF24" />
                      <text x="280" y="258" textAnchor="middle" fill="#94A3B8" fontSize="11" fontFamily="monospace">
                        LAT: {latitudeDeg}°N · DECLINATION: {solarDeclination}° · SOLAR NOON ALTITUDE: {noonSolarAlt}°
                      </text>
                    </svg>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <label className="block space-y-1.5 text-xs">
                        <span className="flex justify-between text-slate-600 font-mono">
                          <span>{isTr ? 'Gözlemci Enlemi' : 'Observer Latitude'}</span>
                          <span className="text-[#1D4ED8] tabular-nums">{latitudeDeg}° N</span>
                        </span>
                        <input
                          type="range"
                          min={15}
                          max={65}
                          value={latitudeDeg}
                          onChange={(e) => setLatitudeDeg(Number(e.target.value))}
                          className="w-full accent-sky-400 cursor-pointer"
                        />
                      </label>
                      <label className="block space-y-1.5 text-xs">
                        <span className="flex justify-between text-slate-600 font-mono">
                          <span>{isTr ? 'Mevsimsel Deklinasyon' : 'Solar Declination'}</span>
                          <span className="text-amber-700 tabular-nums">{solarDeclination}°</span>
                        </span>
                        <input
                          type="range"
                          min={-23}
                          max={23}
                          value={solarDeclination}
                          onChange={(e) => setSolarDeclination(Number(e.target.value))}
                          className="w-full accent-amber-400 cursor-pointer"
                        />
                      </label>
                    </div>
                  </div>
                )}

                {activeLesson.simType === 'masonry' && (
                  <div className="space-y-4">
                    <svg viewBox="0 0 560 270" className="w-full h-auto">
                      {/* Piers shifting slightly by shear */}
                      {(() => {
                        const sway = masonryStable ? (quakeShear * 0.08) : (quakeShear * 0.28);
                        return (
                          <>
                            <polygon
                              points={`130,235 ${130 + sway},95 ${168 + sway},95 168,235`}
                              fill="rgba(226,232,240,0.18)"
                              stroke="rgba(226,232,240,0.45)"
                              strokeWidth="1.5"
                            />
                            <polygon
                              points={`392,235 ${392 + sway},95 ${430 + sway},95 430,235`}
                              fill="rgba(226,232,240,0.18)"
                              stroke="rgba(226,232,240,0.45)"
                              strokeWidth="1.5"
                            />
                            {/* Masonry Arch */}
                            <path
                              d={`M ${168 + sway} 118 A 112 72 0 0 1 ${392 + sway} 118`}
                              fill="none"
                              stroke={masonryStable ? '#10B981' : '#F43F5E'}
                              strokeWidth="8"
                            />
                            {/* Iron Tie-Rod */}
                            <line
                              x1={164 + sway}
                              y1="118"
                              x2={396 + sway}
                              y2="118"
                              stroke="#FBBF24"
                              strokeWidth={2 + tieTension * 0.03}
                            />
                          </>
                        );
                      })()}
                      <text x="280" y="258" textAnchor="middle" fill="#94A3B8" fontSize="11" fontFamily="monospace">
                        TIE-ROD: {tieTension}% · SEISMIC SHEAR: {quakeShear}% ·{' '}
                        {masonryStable ? '● DUCTILE ARCH EQUILIBRIUM' : '▲ ARCH SPREADING RISK'}
                      </text>
                    </svg>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <label className="block space-y-1.5 text-xs">
                        <span className="flex justify-between text-slate-600 font-mono">
                          <span>{isTr ? 'Demir Gergi Kapasitesi' : 'Tie-Rod Tension'}</span>
                          <span className="text-amber-700 tabular-nums">{tieTension}%</span>
                        </span>
                        <input
                          type="range"
                          min={15}
                          max={100}
                          value={tieTension}
                          onChange={(e) => setTieTension(Number(e.target.value))}
                          className="w-full accent-amber-400 cursor-pointer"
                        />
                      </label>
                      <label className="block space-y-1.5 text-xs">
                        <span className="flex justify-between text-slate-600 font-mono">
                          <span>{isTr ? 'Yanal Deprem Yükü' : 'Seismic Shear'}</span>
                          <span className="text-rose-700 tabular-nums">{quakeShear}%</span>
                        </span>
                        <input
                          type="range"
                          min={10}
                          max={95}
                          value={quakeShear}
                          onChange={(e) => setQuakeShear(Number(e.target.value))}
                          className="w-full accent-rose-400 cursor-pointer"
                        />
                      </label>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right Zone (5 cols): Editorial Briefing, Key Principles & Module Check */}
            <div className="lg:col-span-5 space-y-5">
              <div className="glass-panel rounded-[2rem] p-6 space-y-4">
                <p className="text-xs text-[#1D4ED8] font-medium">
                  {isTr ? activeLesson.subtitleTr : activeLesson.subtitleEn}
                </p>
                <p className="text-sm text-slate-800 leading-relaxed">
                  {isTr ? activeLesson.summaryTr : activeLesson.summaryEn}
                </p>
                <ul className="space-y-2 pt-2 border-t border-slate-200/85">
                  {(isTr ? activeLesson.keyTakeawaysTr : activeLesson.keyTakeawaysEn).map((point) => (
                    <li key={point} className="flex items-start gap-2.5 text-xs text-slate-600 leading-relaxed">
                      <Sparkles className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0 mt-0.5" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Comprehension Check */}
              <div className="glass-panel rounded-[2rem] p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-mono text-xs uppercase tracking-wider text-amber-700 inline-flex items-center gap-1.5">
                    <Award className="w-4 h-4" />
                    {pc.lessonCheckTitle}
                  </p>
                  {progress.completedLessons.includes(activeLesson.id) && (
                    <span className="text-xs font-medium text-emerald-700 inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {pc.completedBadge}
                    </span>
                  )}
                </div>

                <p className="text-sm font-medium text-[#0B1020] leading-snug">
                  {isTr ? activeLesson.questionTr : activeLesson.questionEn}
                </p>

                <div className="space-y-2">
                  {(isTr ? activeLesson.optionsTr : activeLesson.optionsEn).map((opt, idx) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => {
                        setSelectedOpt(idx);
                        setCheckFeedback('idle');
                      }}
                      className={`w-full text-start px-4 py-2.5 rounded-2xl text-xs border transition-colors cursor-pointer ${
                        selectedOpt === idx
                          ? 'bg-sky-500/22 border-sky-300/60 text-white'
                          : 'bg-slate-900/[0.05] border-slate-200/85 text-slate-600 hover:bg-slate-900/[0.05]'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>

                <div className="flex items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    disabled={selectedOpt === null}
                    onClick={handleCheckAnswer}
                    className="glass-button-primary px-5 py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-45"
                  >
                    {pc.submitCheck}
                  </button>
                  {checkFeedback === 'correct' && (
                    <span className="text-xs font-semibold text-emerald-700">
                      +60 XP · {pc.completedBadge}
                    </span>
                  )}
                  {checkFeedback === 'wrong' && (
                    <span className="text-xs font-medium text-rose-700">
                      {isTr ? 'Tekrar deneyin' : 'Try another option'}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Live Monument Case Studies Linked to the Lesson */}
          {caseStudySites.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-semibold text-[#0B1020]">
                  {isTr ? 'İlgili Anıt Dosyaları' : 'Live Case Studies'}
                </h3>
                <Link to="/studio" className="text-xs text-[#1D4ED8] hover:text-[#0B1020] inline-flex items-center gap-1">
                  {pc.navStudio} <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {caseStudySites.map((site) => (
                  <Link
                    key={site.id}
                    to={`/locations/${site.slug}`}
                    className="group glass-card rounded-3xl overflow-hidden flex flex-col"
                  >
                    <div className="aspect-[16/10] w-full overflow-hidden bg-white/75">
                      <EntityImage
                        src={site.thumbnailUrl}
                        kind="monument"
                        alt={site.localizedName}
                        seed={`learn-case-${site.id}`}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    </div>
                    <div className="p-4 space-y-1">
                      <p className="font-mono text-[11px] text-[#1D4ED8] tabular-nums">
                        {site.city}, {site.country} · {site.constructionDateText}
                      </p>
                      <p className="font-display text-base font-semibold text-[#0B1020] group-hover:text-blue-700 transition-colors">
                        {site.localizedName}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {tab === 'flashcards' && (
        <section className="space-y-6 pb-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 overflow-x-auto">
              {(
                [
                  { id: 'all', label: isTr ? 'Tümü' : 'All' },
                  { id: 'monument', label: isTr ? 'Anıtlar' : 'Monuments' },
                  { id: 'figure', label: isTr ? 'Şahsiyetler' : 'Figures' },
                  { id: 'civilization', label: isTr ? 'Medeniyetler' : 'Civilizations' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setDeckFilter(f.id);
                    setCardIdx(0);
                    setFlipped(false);
                  }}
                  className={`px-4 py-1.5 rounded-full text-xs font-medium border cursor-pointer whitespace-nowrap transition-colors ${
                    deckFilter === f.id
                      ? 'bg-white text-[#0B1220] border-white'
                      : 'bg-slate-900/[0.05] text-slate-600 border-slate-200/85 hover:bg-slate-900/[0.05]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3">
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {pc.deckProgress}: {progress.masteredCardIds.length}
              </span>
              <button
                type="button"
                onClick={() => {
                  soundFx.click();
                  setShuffleSeed((s) => s + 1);
                  setCardIdx(0);
                  setFlipped(false);
                }}
                className="glass-button inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5 text-[#1D4ED8]" />
                {pc.shuffleDeck}
              </button>
            </div>
          </div>

          {currentCard && (
            <div className="max-w-2xl mx-auto space-y-5">
              <button
                type="button"
                onClick={() => {
                  soundFx.flip();
                  setFlipped((f) => !f);
                }}
                className="w-full text-start glass-panel rounded-[2.25rem] overflow-hidden border border-slate-200/85 hover:border-sky-300/40 transition-all cursor-pointer"
              >
                {!flipped ? (
                  <div>
                    <div className="aspect-[16/9] w-full overflow-hidden bg-white/75 relative">
                      <EntityImage
                        src={currentCard.thumbnailUrl}
                        kind={currentCard.kind}
                        alt={currentCard.title}
                        seed={`flash-${currentCard.id}`}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0B1220]/90 via-transparent to-transparent" />
                      <div className="absolute bottom-4 inset-x-6 flex items-end justify-between gap-4">
                        <div>
                          <p className="font-mono text-xs text-[#1D4ED8] uppercase tracking-wider">
                            {currentCard.subtitle}
                          </p>
                          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0B1020] mt-0.5">
                            {currentCard.title}
                          </h2>
                        </div>
                        <span className="font-mono text-xs text-slate-600 tabular-nums shrink-0">
                          {cardIdx + 1}/{flashcardDeck.length}
                        </span>
                      </div>
                    </div>
                    <div className="px-6 py-4 flex items-center justify-between text-xs text-slate-500">
                      <span className="inline-flex items-center gap-2">
                        <Layers className="w-3.5 h-3.5 text-[#1D4ED8]" />
                        {pc.flipCardPrompt}
                      </span>
                      <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
                    </div>
                  </div>
                ) : (
                  <div className="p-8 space-y-5 min-h-[320px] flex flex-col justify-between">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between text-xs font-mono text-[#1D4ED8] tabular-nums">
                        <span>{currentCard.eraText}</span>
                        <span>{currentCard.subtitle}</span>
                      </div>
                      <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0B1020]">
                        {currentCard.title}
                      </h2>
                      <p className="text-sm text-slate-800 leading-relaxed">
                        {currentCard.summary}
                      </p>
                    </div>
                    <div className="flex items-center justify-between pt-4 border-t border-slate-200/85 text-xs">
                      <Link
                        to={currentCard.linkTo}
                        onClick={(e) => e.stopPropagation()}
                        className="text-[#1D4ED8] hover:text-[#0B1020] inline-flex items-center gap-1 font-medium"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        {isTr ? 'Tam Dosyayı Aç' : 'Open Full Dossier'}
                      </Link>
                      <span className="text-slate-500">
                        <Compass className="w-3.5 h-3.5 inline me-1" />
                        {progress.masteredCardIds.includes(currentCard.id) ? pc.completedBadge : ''}
                      </span>
                    </div>
                  </div>
                )}
              </button>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => handleRateCard(false)}
                  className="glass-button py-3 text-xs font-semibold cursor-pointer"
                >
                  {pc.needPractice}
                </button>
                <button
                  type="button"
                  onClick={() => handleRateCard(true)}
                  className="glass-button-primary py-3 text-xs font-semibold cursor-pointer"
                >
                  {pc.masteredIt}
                </button>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
