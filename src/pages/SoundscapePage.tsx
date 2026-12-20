import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, AudioWaveform, Play, Radio, Sliders, Square, Volume2 } from 'lucide-react';
import type { LocationSummaryDTO } from '../../shared/contracts.ts';
import { api } from '../lib/api.ts';
import { useApp } from '../context/AuthContext.tsx';
import { getProductCopy } from '../lib/productCopy.ts';
import { EntityImage, dedupeMediaUrls } from '../lib/domainArt.ts';

interface AcousticPreset {
  id: string;
  slug: string;
  nameEn: string;
  nameTr: string;
  spaceEn: string;
  spaceTr: string;
  rt60: number; // seconds
  baseHz: number;
  feedback: number;
  descEn: string;
  descTr: string;
}

const ACOUSTIC_PRESETS: AcousticPreset[] = [
  {
    id: 'hagia-dome',
    slug: 'hagia-sophia',
    nameEn: 'Great Vault Reverberation',
    nameTr: 'Büyük Kubbe Akustiği',
    spaceEn: '56m Masonry Dome · Istanbul',
    spaceTr: '56m Tuğla Kubbe · İstanbul',
    rt60: 8.5,
    baseHz: 110,
    feedback: 0.72,
    descEn: 'Expansive marble revetment and vast air volume sustain vocal harmonics for over eight seconds.',
    descTr: 'Geniş hacim ve mermer kaplamalar insan sesinin yankısını sekiz saniyenin üzerinde taşır.',
  },
  {
    id: 'epidauros',
    slug: 'parthenon',
    nameEn: 'Limestone Seat Filter',
    nameTr: 'Açık Hava Amfitiyatro Filtresi',
    spaceEn: 'Tiered Marble Rows · Aegean',
    spaceTr: 'Basamaklı Taş Sıralar · Ege',
    rt60: 1.1,
    baseHz: 196,
    feedback: 0.25,
    descEn: 'Stepped stone benches naturally attenuate low-frequency crowd murmur while projecting crisp speech up to 60 meters.',
    descTr: 'Kademeli taş oturma sıraları düşük frekanslı uğultuyu süzerek sahnedeki sesi en üst sıraya taşır.',
  },
  {
    id: 'cistern-vault',
    slug: 'basilica-cistern',
    nameEn: 'Subterranean Water Vault',
    nameTr: 'Yeraltı Sarnıcı Yankısı',
    spaceEn: '336 Submerged Columns · Istanbul',
    spaceTr: '336 Sütunlu Su Haznesi · İstanbul',
    rt60: 5.4,
    baseHz: 130.8,
    feedback: 0.58,
    descEn: 'Brick groin vaults over still water create metallic mid-range reflections and rhythmic echoes.',
    descTr: 'Sakin su yüzeyi üzerindeki tuğla tonozlar parlak ve ritmik yankı yansımaları oluşturur.',
  },
  {
    id: 'alhambra-court',
    slug: 'alhambra',
    nameEn: 'Courtyard Water & Stucco',
    nameTr: 'Avlu Fıskiyesi ve Muqarnas',
    spaceEn: 'Carved Muqarnas Arcade · Granada',
    spaceTr: 'Oyma Mukarnas Avlusu · Gırnata',
    rt60: 2.2,
    baseHz: 220,
    feedback: 0.36,
    descEn: 'Intricately carved stucco honeycomb diffuses high-frequency slap echoes while marble channels mask outside wind.',
    descTr: 'Derin oyma mukarnas nişleri sert yankıları dağıtırken fıskiye sesi dingin bir arka plan oluşturur.',
  },
];

export function SoundscapePage() {
  const { lang } = useApp();
  const isTr = lang === 'tr';
  const pc = getProductCopy(lang);

  const [locations, setLocations] = useState<LocationSummaryDTO[]>([]);
  const [presetId, setPresetId] = useState(ACOUSTIC_PRESETS[0].id);
  const preset = ACOUSTIC_PRESETS.find((p) => p.id === presetId) ?? ACOUSTIC_PRESETS[0];

  const [rt60, setRt60] = useState(preset.rt60);
  const [toneHz, setToneHz] = useState(preset.baseHz);
  const [playingDrone, setPlayingDrone] = useState(false);
  const [waveTick, setWaveTick] = useState(0);

  const acRef = useRef<AudioContext | null>(null);
  const oscStopRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    setRt60(preset.rt60);
    setToneHz(preset.baseHz);
  }, [preset]);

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
      oscStopRef.current?.();
    };
  }, [lang]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setWaveTick((t) => (t + 1) % 360);
    }, playingDrone ? 75 : 220);
    return () => window.clearInterval(id);
  }, [playingDrone]);

  const ensureAudio = () => {
    if (!acRef.current) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AC) acRef.current = new AC();
    }
    if (acRef.current?.state === 'suspended') {
      acRef.current.resume().catch(() => {});
    }
    return acRef.current;
  };

  const toggleDrone = () => {
    if (playingDrone) {
      oscStopRef.current?.();
      oscStopRef.current = null;
      setPlayingDrone(false);
      return;
    }
    const ac = ensureAudio();
    if (!ac) return;
    const now = ac.currentTime;
    const osc1 = ac.createOscillator();
    const osc2 = ac.createOscillator();
    const filter = ac.createBiquadFilter();
    const gain = ac.createGain();

    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(toneHz, now);
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(toneHz * 1.5, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.06, now + 0.6);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);

    osc1.start(now);
    osc2.start(now);
    setPlayingDrone(true);

    oscStopRef.current = () => {
      try {
        const stopAt = ac.currentTime + 0.25;
        gain.gain.exponentialRampToValueAtTime(0.0001, stopAt);
        osc1.stop(stopAt + 0.05);
        osc2.stop(stopAt + 0.05);
      } catch {
        // Ignore stop edge errors
      }
    };
  };

  const triggerAcousticClap = () => {
    const ac = ensureAudio();
    if (!ac) return;
    const taps = Math.max(2, Math.min(8, Math.round(rt60)));
    const stepMs = 110 + (rt60 * 18);
    for (let i = 0; i < taps; i += 1) {
      const start = ac.currentTime + (i * stepMs) / 1000;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      const peak = 0.08 * Math.pow(0.62, i);
      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(Math.max(90, toneHz * (2.4 - i * 0.14)), start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peak, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.24);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(start);
      osc.stop(start + 0.28);
    }
  };

  const featuredSite = useMemo(
    () => locations.find((l) => l.slug === preset.slug) ?? locations[0] ?? null,
    [locations, preset.slug],
  );

  const waveBars = Array.from({ length: 28 }, (_, i) => {
    const amp = playingDrone ? 42 : 18;
    const val = 24 + Math.abs(Math.sin((i * 0.42) + (waveTick * 0.18))) * amp * (rt60 / 6.5 + 0.4);
    return Math.min(92, val);
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 space-y-8 pb-8">
      <header className="glass-panel rounded-[2.25rem] p-6 sm:p-9 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#1D4ED8] inline-flex items-center gap-2">
              <AudioWaveform className="w-4 h-4" />
              {pc.navSoundscape}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#0B1020] tracking-tight">
              {isTr ? 'Tarihsel Akustik ve Yankı Laboratuvarı' : 'Monumental Acoustics & Reverb Synthesizer'}
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              {isTr
                ? 'Kubbelerin, su sarnıçlarının ve antik amfitiyatroların ses yankı sürelerini canlı Web Audio sentezleyicisi ile deneyimleyin.'
                : 'Explore how ancient domes, limestone theaters, and cisterns shape reverberation decay using a live Web Audio synthesizer.'}
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={triggerAcousticClap}
              className="glass-button inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold cursor-pointer"
            >
              <Radio className="w-4 h-4 text-amber-700" />
              {isTr ? 'Yankı Testi (Alkış)' : 'Clap Impulse Test'}
            </button>
            <button
              type="button"
              onClick={toggleDrone}
              className="glass-button-primary inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold cursor-pointer"
            >
              {playingDrone ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {playingDrone ? (isTr ? 'Durdur' : 'Stop Drone') : (isTr ? 'Ambansı Çal' : 'Play Space Drone')}
            </button>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {ACOUSTIC_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setPresetId(p.id)}
            className={`text-start rounded-3xl p-4 border transition-all cursor-pointer space-y-1.5 ${
              p.id === presetId ? 'bg-sky-500/18 border-sky-300/50' : 'bg-slate-900/[0.05] border-slate-200/85 hover:bg-slate-900/[0.05]'
            }`}
          >
            <p className="font-mono text-[11px] text-[#1D4ED8] tabular-nums">RT60 · {p.rt60}s</p>
            <p className="font-display text-sm font-semibold text-[#0B1020]">{isTr ? p.nameTr : p.nameEn}</p>
            <p className="text-[11px] text-slate-500">{isTr ? p.spaceTr : p.spaceEn}</p>
          </button>
        ))}
      </div>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Acoustic Wave Stage */}
        <div className="lg:col-span-7 glass-panel rounded-[2rem] p-6 space-y-6">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs uppercase tracking-wider text-[#1D4ED8] inline-flex items-center gap-1.5">
              <Volume2 className="w-4 h-4" />
              {isTr ? preset.spaceTr : preset.spaceEn}
            </span>
            <span className="font-mono text-xs text-amber-700 tabular-nums">
              {toneHz} Hz · RT60 {rt60.toFixed(1)}s
            </span>
          </div>

          <div className="h-48 rounded-3xl bg-white/85 border border-slate-200/85 px-5 flex items-end justify-between gap-1.5 py-5">
            {waveBars.map((h, i) => (
              <div
                key={i}
                className="flex-1 rounded-full transition-all duration-150 bg-gradient-to-t from-sky-500/50 via-sky-300/80 to-white/90"
                style={{ height: `${h}%` }}
              />
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <label className="block space-y-1.5 text-xs">
              <span className="flex justify-between text-slate-600 font-mono">
                <span className="inline-flex items-center gap-1">
                  <Sliders className="w-3.5 h-3.5 text-[#1D4ED8]" />
                  {isTr ? 'Yankı Süresi (RT60)' : 'Reverb Decay (RT60)'}
                </span>
                <span className="text-[#1D4ED8] tabular-nums">{rt60.toFixed(1)} s</span>
              </span>
              <input
                type="range"
                min={0.5}
                max={10.0}
                step={0.1}
                value={rt60}
                onChange={(e) => setRt60(Number(e.target.value))}
                className="w-full accent-sky-400 cursor-pointer"
              />
            </label>
            <label className="block space-y-1.5 text-xs">
              <span className="flex justify-between text-slate-600 font-mono">
                <span>{isTr ? 'Rezonans Frekansı' : 'Chamber Resonance'}</span>
                <span className="text-amber-700 tabular-nums">{toneHz} Hz</span>
              </span>
              <input
                type="range"
                min={80}
                max={340}
                step={2}
                value={toneHz}
                onChange={(e) => setToneHz(Number(e.target.value))}
                className="w-full accent-amber-400 cursor-pointer"
              />
            </label>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
            {isTr ? preset.descTr : preset.descEn}
          </p>
        </div>

        {/* Linked Monument Case Study */}
        {featuredSite && (
          <div className="lg:col-span-5 glass-panel rounded-[2rem] overflow-hidden">
            <div className="aspect-[16/10] w-full bg-white/75">
              <EntityImage
                src={featuredSite.thumbnailUrl}
                kind="monument"
                alt={featuredSite.localizedName}
                seed={`sound-${preset.id}-${featuredSite.id}`}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-6 space-y-3">
              <p className="font-mono text-xs text-[#1D4ED8] tabular-nums">
                {featuredSite.city}, {featuredSite.country} · {featuredSite.constructionDateText}
              </p>
              <h2 className="font-display text-2xl font-semibold text-[#0B1020]">{featuredSite.localizedName}</h2>
              <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">{featuredSite.excerpt}</p>
              <Link
                to={`/locations/${featuredSite.slug}`}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] hover:text-[#0B1020] pt-1"
              >
                {isTr ? 'Yapı Dosyasını Aç' : 'Open Monument Dossier'} <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
