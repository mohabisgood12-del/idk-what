import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  MapPin,
  Navigation,
  Route as RouteIcon,
  Ruler,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { LocationSummaryDTO } from '../../shared/contracts.ts';
import { api } from '../lib/api.ts';
import { useApp } from '../context/AuthContext.tsx';
import { getProductCopy } from '../lib/productCopy.ts';
import { EntityImage, dedupeMediaUrls } from '../lib/domainArt.ts';
import { recordVoyageCompletion, useExplorerProgress } from '../lib/learningProgress.ts';
import { soundFx } from '../lib/soundFx.ts';

interface VoyageDef {
  id: string;
  titleEn: string;
  titleTr: string;
  eraEn: string;
  eraTr: string;
  descEn: string;
  descTr: string;
  slugs: string[];
  accent: string;
}

const VOYAGES: VoyageDef[] = [
  {
    id: 'mediterranean-circuit',
    titleEn: 'Mediterranean Wonder Circuit',
    titleTr: 'Akdeniz Harikalar Rotası',
    eraEn: '2560 BCE – 537 CE',
    eraTr: 'MÖ 2560 – MS 537',
    descEn: 'Trace monumental masonry from Giza limestone plateaus across the Aegean Parthenon and Roman vaults to Hagia Sophia.',
    descTr: 'Giza kireçtaşı platolarından Akropolis ve Roma kemerleri üzerinden Ayasofya kubbesine uzanan antik rota.',
    slugs: ['giza-necropolis', 'parthenon', 'colosseum', 'pantheon-rome', 'hagia-sophia'],
    accent: '#38BDF8',
  },
  {
    id: 'anatolia-imperial',
    titleEn: 'Anatolian & Ottoman Masterworks',
    titleTr: 'Anadolu ve Osmanlı Başyapıtları',
    eraEn: '300 BCE – 1616 CE',
    eraTr: 'MÖ 300 – MS 1616',
    descEn: 'Journey from classical marble colonnades along the Aegean coast into Imperial Istanbul domes and palace courtyards.',
    descTr: 'Ege kıyılarındaki antik mermer sütunlardan Payitaht İstanbul’un selatin camilerine ve saray avlularına uzanan keşif.',
    slugs: ['ephesus', 'hagia-sophia', 'topkap-palace', 'suleymaniye-mosque', 'blue-mosque'],
    accent: '#F59E0B',
  },
  {
    id: 'silk-road-caravan',
    titleEn: 'Silk Road & Monsoon Capitals',
    titleTr: 'İpek Yolu ve Muson Başkentleri',
    eraEn: '500 BCE – 1653 CE',
    eraTr: 'MÖ 500 – MS 1653',
    descEn: 'Follow desert caravan passes and maritime monsoon harbors linking Petra red sandstone canyons to Agra and Angkor.',
    descTr: 'Petra kanyonlarından Persepolis, Tac Mahal ve Angkor’a uzanan tarihi ticaret ve kültür koridoru.',
    slugs: ['petra', 'persepolis', 'taj-mahal', 'angkor-wat', 'forbidden-city'],
    accent: '#10B981',
  },
  {
    id: 'solar-meridians',
    titleEn: 'Megalithic & Solar Meridians',
    titleTr: 'Megalitik ve Güneş Meridyenleri',
    eraEn: '2500 BCE – 1450 CE',
    eraTr: 'MÖ 2500 – MS 1450',
    descEn: 'Cross Atlantic and Pacific hemispheres to examine ancient astronomical alignments, stepped pyramids, and Pacific monoliths.',
    descTr: 'Güneş gündönümlerine göre hizalanan anıtları, basamaklı piramitleri ve Pasifik taş heykellerini keşfedin.',
    slugs: ['stonehenge', 'chichen-itza', 'machu-picchu', 'moai-rapa-nui'],
    accent: '#A78BFA',
  },
];

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function VoyagesPage() {
  const { lang } = useApp();
  const isTr = lang === 'tr';
  const pc = getProductCopy(lang);
  const progress = useExplorerProgress();

  const [locations, setLocations] = useState<LocationSummaryDTO[]>([]);
  const [selectedVoyageId, setSelectedVoyageId] = useState(VOYAGES[0].id);
  const [activeStopIdx, setActiveStopIdx] = useState(0);
  const [visitedStops, setVisitedStops] = useState<number[]>([0]);
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    let alive = true;
    api
      .listLocations({ lang })
      .then((res) => {
        if (alive) setLocations(dedupeMediaUrls(res.items));
      })
      .catch(() => {});
    return () => {
      alive = false;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [lang]);

  const activeVoyage = VOYAGES.find((v) => v.id === selectedVoyageId) ?? VOYAGES[0];

  const stops = useMemo(() => {
    const matched = activeVoyage.slugs
      .map((s) => locations.find((l) => l.slug === s))
      .filter((x): x is LocationSummaryDTO => Boolean(x));
    return matched.length >= 2 ? matched : locations.slice(0, 4);
  }, [activeVoyage, locations]);

  const currentStop = stops[activeStopIdx % Math.max(1, stops.length)] ?? null;

  const totalDistanceKm = useMemo(() => {
    let sum = 0;
    for (let i = 1; i < stops.length; i += 1) {
      sum += haversineKm(stops[i - 1].latitude, stops[i - 1].longitude, stops[i].latitude, stops[i].longitude);
    }
    return Math.round(sum);
  }, [stops]);

  useEffect(() => {
    setActiveStopIdx(0);
    setVisitedStops([0]);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
    }
  }, [selectedVoyageId]);

  const selectStop = (idx: number) => {
    soundFx.click();
    setActiveStopIdx(idx);
    const nextVisited = visitedStops.includes(idx) ? visitedStops : [...visitedStops, idx];
    setVisitedStops(nextVisited);
    if (stops.length > 0 && nextVisited.length >= stops.length) {
      soundFx.stamp();
      recordVoyageCompletion(activeVoyage.id);
    }
  };

  const toggleVoice = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !currentStop) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const text = `${currentStop.localizedName}, ${currentStop.city}, ${currentStop.country}. ${currentStop.excerpt}`;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = isTr ? 'tr-TR' : 'en-US';
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
    setSpeaking(true);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 space-y-8 pb-8">
      <header className="glass-panel rounded-[2.25rem] p-6 sm:p-9 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#1D4ED8] inline-flex items-center gap-2">
              <RouteIcon className="w-4 h-4" />
              {pc.navVoyages}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#0B1020] tracking-tight">
              {isTr ? 'Tarihsel Keşif Rotaları ve Ticaret Ağları' : 'Grand Historical Expeditions & Trade Routes'}
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              {isTr
                ? 'Yüzyıllar boyunca medeniyetleri birbirine bağlayan kadim rotaları adım adım gezin ve sefer damgaları toplayın.'
                : 'Step waypoint by waypoint along ancient corridors connecting continents, inspecting coordinates and earning Expedition stamps.'}
            </p>
          </div>
          <div className="font-mono text-xs text-emerald-700 tabular-nums shrink-0">
            {progress.completedVoyages.length}/{VOYAGES.length} {pc.completedBadge}
          </div>
        </div>
      </header>

      {/* Expedition Route Selector */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {VOYAGES.map((v) => {
          const active = v.id === selectedVoyageId;
          const completed = progress.completedVoyages.includes(v.id);
          return (
            <button
              key={v.id}
              type="button"
              onClick={() => {
                soundFx.click();
                setSelectedVoyageId(v.id);
              }}
              className={`text-start rounded-3xl p-4 border transition-all cursor-pointer space-y-2 ${
                active ? 'bg-sky-500/18 border-sky-300/50' : 'bg-slate-900/[0.05] border-slate-200/85 hover:bg-slate-900/[0.05]'
              }`}
            >
              <div className="flex items-center justify-between font-mono text-[11px]">
                <span style={{ color: v.accent }}>{isTr ? v.eraTr : v.eraEn}</span>
                {completed && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />}
              </div>
              <p className="font-display text-sm font-semibold text-[#0B1020] leading-snug">
                {isTr ? v.titleTr : v.titleEn}
              </p>
            </button>
          );
        })}
      </div>

      {/* Interactive Expedition Map + Active Waypoint */}
      {stops.length > 0 && currentStop && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Vector Route Map & Stop Rail */}
          <div className="lg:col-span-7 glass-panel rounded-[2rem] p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
              <span className="text-slate-600 inline-flex items-center gap-1.5 tabular-nums">
                <Ruler className="w-3.5 h-3.5 text-[#1D4ED8]" />
                {totalDistanceKm.toLocaleString()} km
              </span>
              <span className="text-slate-500 tabular-nums">
                {visitedStops.length}/{stops.length} {isTr ? 'Durak İncelendi' : 'Waypoints Logged'}
              </span>
            </div>

            <div className="rounded-3xl bg-white/85 border border-slate-200/85 p-3 overflow-hidden">
              <svg viewBox="0 0 720 340" className="w-full h-auto">
                {/* Meridian grid */}
                {[85, 170, 255].map((y) => (
                  <line key={y} x1="0" y1={y} x2="720" y2={y} stroke="rgba(148,163,184,0.12)" />
                ))}
                {[120, 240, 360, 480, 600].map((x) => (
                  <line key={x} x1={x} y1="0" x2={x} y2="340" stroke="rgba(148,163,184,0.12)" />
                ))}

                {/* Connecting polyline route */}
                <polyline
                  fill="none"
                  stroke={activeVoyage.accent}
                  strokeWidth="2.5"
                  strokeDasharray="6 4"
                  points={stops
                    .map((s) => {
                      const x = ((s.longitude + 180) / 360) * 720;
                      const y = ((90 - s.latitude) / 180) * 340;
                      return `${x.toFixed(1)},${y.toFixed(1)}`;
                    })
                    .join(' ')}
                />

                {/* Stop nodes */}
                {stops.map((s, idx) => {
                  const x = ((s.longitude + 180) / 360) * 720;
                  const y = ((90 - s.latitude) / 180) * 340;
                  const isCurrent = idx === activeStopIdx;
                  const isVisited = visitedStops.includes(idx);
                  return (
                    <g key={s.id} className="cursor-pointer" onClick={() => selectStop(idx)}>
                      {isCurrent && <circle cx={x} cy={y} r="15" fill={activeVoyage.accent} fillOpacity="0.25" />}
                      <circle
                        cx={x}
                        cy={y}
                        r={isCurrent ? 9 : 7}
                        fill={isVisited ? activeVoyage.accent : '#334155'}
                        stroke="#FFFFFF"
                        strokeWidth="2"
                      />
                      <text
                        x={x}
                        y={y - 14}
                        textAnchor="middle"
                        fill="#E2E8F0"
                        fontSize="10"
                        fontFamily="monospace"
                      >
                        {idx + 1}. {s.city}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Numbered Stop Pills */}
            <div className="flex flex-wrap gap-2">
              {stops.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => selectStop(idx)}
                  className={`px-3.5 py-2 rounded-2xl text-xs font-medium border cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
                    idx === activeStopIdx
                      ? 'bg-white text-[#0B1220] border-white'
                      : visitedStops.includes(idx)
                        ? 'bg-sky-500/15 text-blue-700 border-sky-400/35'
                        : 'bg-slate-900/[0.05] text-slate-600 border-slate-200/85 hover:bg-slate-900/[0.05]'
                  }`}
                >
                  <MapPin className="w-3 h-3" />
                  <span>
                    {idx + 1}. {s.localizedName}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Active Waypoint Dossier Card */}
          <div className="lg:col-span-5 glass-panel rounded-[2rem] overflow-hidden">
            <div className="aspect-[16/10] w-full bg-white/75">
              <EntityImage
                src={currentStop.thumbnailUrl}
                kind="monument"
                alt={currentStop.localizedName}
                seed={`voyage-${activeVoyage.id}-${currentStop.id}`}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between text-xs font-mono text-[#1D4ED8]">
                <span>
                  {currentStop.city}, {currentStop.country} · {currentStop.constructionDateText}
                </span>
                <button
                  type="button"
                  onClick={toggleVoice}
                  className="text-slate-600 hover:text-[#0B1020] inline-flex items-center gap-1 cursor-pointer"
                >
                  {speaking ? <VolumeX className="w-4 h-4 text-rose-700" /> : <Volume2 className="w-4 h-4 text-[#1D4ED8]" />}
                </button>
              </div>
              <h2 className="font-display text-2xl font-semibold text-[#0B1020]">{currentStop.localizedName}</h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{currentStop.excerpt}</p>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200/85">
                <Link
                  to={`/locations/${currentStop.slug}`}
                  className="text-xs font-semibold text-[#1D4ED8] hover:text-[#0B1020] inline-flex items-center gap-1"
                >
                  <Compass className="w-3.5 h-3.5" />
                  {isTr ? 'Anıt Sayfası' : 'Full Dossier'}
                </Link>
                {activeStopIdx + 1 < stops.length ? (
                  <button
                    type="button"
                    onClick={() => selectStop(activeStopIdx + 1)}
                    className="glass-button-primary px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    {isTr ? 'Sonraki Durak' : 'Next Waypoint'}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      soundFx.stamp();
                      recordVoyageCompletion(activeVoyage.id);
                    }}
                    className="glass-button-primary px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {isTr ? 'Rotayı Damgala (+55 XP)' : 'Stamp Voyage (+55 XP)'}
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
