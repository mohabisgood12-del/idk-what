import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Sparkles } from 'lucide-react';
import { PhotorealisticOrbit3D } from '../components/PhotorealisticOrbit3D.tsx';
import { ExplodedStructure3D } from '../components/ExplodedStructure3D.tsx';
import { EXPLODED_STRUCTURES } from '../data/structuresData.ts';
import { PHOTOREALISTIC_MONUMENTS } from '../data/photorealisticMonuments.ts';
import { RevealOnScroll, TiltGlassCard } from '../components/MotionPrimitives.tsx';
import { useApp } from '../context/AuthContext.tsx';

export function StructuresLabPage() {
  const { lang } = useApp();
  const isTr = lang === 'tr';
  const navigate = useNavigate();
  const [selectedStructId, setSelectedStructId] = useState(EXPLODED_STRUCTURES[0].id);
  const activeStruct =
    EXPLODED_STRUCTURES.find((s) => s.id === selectedStructId) ?? EXPLODED_STRUCTURES[0];

  const askGuide = (prompt: string) => {
    navigate(`/assistant?q=${encodeURIComponent(prompt)}`);
  };

  return (
    <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-14">
      <div className="max-w-3xl">
        <p className="text-xs font-semibold text-[#1D4ED8] dark:text-sky-400 tracking-wide mb-2">
          {isTr ? 'Mimari ve Yapı Koleksiyonu' : 'Architectural Showcase & Exploded Lab'}
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-extrabold text-[#0B1020] dark:text-white leading-[1.03]">
          {isTr
            ? '3B fotogerçekçi anıtlar ve patlatılmış katman görünümü'
            : 'Photorealistic monuments & 3D exploded views'}
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed mt-3 max-w-2xl">
          {isTr
            ? 'Her anıt otomatik olarak döner ve yapısal katmanlarına ayrılır; dilediğiniz katmana tıklayarak mühendislik sırrını inceleyebilirsiniz.'
            : 'Every monument orbits and explodes into structural layers automatically—click any layer to isolate it or explore the photorealistic gallery below.'}
        </p>
      </div>

      {/* Restored Interactive + Auto-Playing 3D Exploded View */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B1020] dark:text-white">
            {isTr ? 'Patlatılmış 3B Yapı Görünümü' : '3D Exploded View — Layer by Layer'}
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            {EXPLODED_STRUCTURES.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSelectedStructId(s.id)}
                className={`h-9 px-4 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                  s.id === activeStruct.id
                    ? 'bg-[#0B1020] dark:bg-sky-400 text-white dark:text-[#060913] shadow-md'
                    : 'bg-white/75 dark:bg-white/10 text-[#0B1020] dark:text-white border border-slate-200/80 dark:border-white/15 hover:bg-white dark:hover:bg-white/20'
                }`}
              >
                {isTr ? s.nameTr : s.nameEn}
              </button>
            ))}
          </div>
        </div>

        <ExplodedStructure3D structure={activeStruct} />
      </section>

      {/* Autonomous Photorealistic 3D Camera Orbit Stage */}
      <RevealOnScroll>
        <PhotorealisticOrbit3D onAskAI={askGuide} />
      </RevealOnScroll>

      {/* Photorealistic Gallery Cards */}
      <RevealOnScroll>
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B1020] dark:text-white">
              {isTr ? 'Fotoğraf Galerisi' : 'Photorealistic Monument Gallery'}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              {isTr ? 'Doğrudan dosya açın veya yapay zekâ rehberine sorun.' : 'Open any verified monument dossier directly or ask our guide for deeper context.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {PHOTOREALISTIC_MONUMENTS.map((m) => (
            <TiltGlassCard key={m.id} className="overflow-hidden flex flex-col">
              <div className="relative aspect-[16/10] overflow-hidden bg-slate-200 dark:bg-slate-800">
                <img
                  src={m.photo}
                  alt={`${isTr ? m.nameTr : m.name} — ${m.city}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover animate-ken-burns"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent"
                />
                <div className="absolute bottom-3 left-4 right-4 text-white text-xs font-medium flex items-center gap-2">
                  <span>{m.city}, {m.country}</span>
                  <span aria-hidden="true" className="text-white/50">·</span>
                  <span className="font-mono tabular-nums">{m.year}</span>
                </div>
              </div>
              <div className="p-5 flex-1 flex flex-col">
                <h3 className="font-display text-xl font-bold text-[#0B1020] dark:text-white">
                  {isTr ? m.nameTr : m.name}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mt-2 flex-1">
                  {isTr ? m.summaryTr : m.summary}
                </p>
                <div className="flex items-center gap-2 mt-5 pt-4 border-t border-slate-200/70 dark:border-white/10">
                  <Link
                    to={`/locations/${m.slug}`}
                    className="glass-button h-9 px-4 rounded-full text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <span>{isTr ? 'Dosyayı Aç' : 'Open Dossier'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => askGuide(isTr ? m.surprisePromptTr : m.surprisePrompt)}
                    className="h-9 px-3.5 rounded-full text-xs font-semibold text-[#1D4ED8] dark:text-sky-400 hover:bg-[#1D4ED8]/8 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{isTr ? 'Şaşırtıcı Bilgi' : 'Surprise Fact'}</span>
                  </button>
                </div>
              </div>
            </TiltGlassCard>
          ))}
        </div>
      </RevealOnScroll>
    </div>
  );
}
