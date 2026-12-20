import React, { useEffect, useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { AnimatePresence, motion } from 'framer-motion';
import { Box, Camera, Compass, Layers, Pause, Play, Scissors, Square, X } from 'lucide-react';
import type { LocationDetailDTO } from '../../shared/contracts.ts';
import { PHOTOREALISTIC_MONUMENTS } from '../data/photorealisticMonuments.ts';
import {
  InteriorStructure3D,
  type CameraAnglePreset,
  type InteriorPartMeta,
  type ShapeMode,
  type ViewMode3D2D,
} from './InteriorStructure3D.tsx';
import { useApp } from '../context/AuthContext.tsx';

interface ExplodedViewModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  detail: LocationDetailDTO;
  photoUrl: string | null;
}

const SPEED_OPTIONS = [0.5, 1, 2] as const;

export function ExplodedViewModal({ open, onOpenChange, detail, photoUrl }: ExplodedViewModalProps) {
  const { lang } = useApp();
  const isTr = lang === 'tr';

  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<number>(1);
  const [shapeMode, setShapeMode] = useState<ShapeMode>('layers');
  const [viewMode, setViewMode] = useState<ViewMode3D2D>('3d');
  const [anglePreset, setAnglePreset] = useState<CameraAnglePreset>('iso');
  const [showNormalPhoto, setShowNormalPhoto] = useState(false);
  const [parts, setParts] = useState<InteriorPartMeta[]>([]);
  const [selectedPartId, setSelectedPartId] = useState<string | null>(null);

  const matchedMono = PHOTOREALISTIC_MONUMENTS.find(
    (m) =>
      m.slug === detail.slug ||
      detail.slug.includes(m.id) ||
      m.name.toLowerCase() === detail.officialName.toLowerCase(),
  );
  const cleanPhoto = matchedMono?.photo ?? photoUrl ?? null;

  useEffect(() => {
    if (open) {
      setPlaying(true);
      setSpeed(1);
      setShapeMode('layers');
      setViewMode('3d');
      setAnglePreset('iso');
      setShowNormalPhoto(false);
      setSelectedPartId(null);
    }
  }, [open, detail.slug]);

  const toggleNormalPhoto = () => {
    setShowNormalPhoto((prev) => {
      const next = !prev;
      if (next) setPlaying(false);
      else setPlaying(true);
      return next;
    });
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <AnimatePresence>
          {open && (
            <>
              <DialogPrimitive.Overlay asChild>
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.22 }}
                  className="fixed inset-0 z-50 bg-[#0B0C10]/70 backdrop-blur-lg"
                />
              </DialogPrimitive.Overlay>

              <DialogPrimitive.Content asChild>
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: 16 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: 10 }}
                  transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                  className="fixed left-1/2 top-1/2 z-50 w-[96vw] max-w-[1220px] max-h-[92dvh] -translate-x-1/2 -translate-y-1/2 overflow-y-auto sm:overflow-hidden flex flex-col rounded-[28px] sm:rounded-[30px] border border-stone-900/10 dark:border-white/15 bg-[#FAF8F4]/95 dark:bg-[#0E1016]/95 backdrop-blur-2xl shadow-[0_32px_90px_rgba(0,0,0,0.45)] focus:outline-none"
                >
                  {/* Minimalist Top Bar — Monument name only, NO "Exploded View" label */}
                  <div className="flex items-center justify-between gap-4 px-4 sm:px-7 py-3 border-b border-stone-900/8 dark:border-white/10">
                    <div className="min-w-0">
                      <DialogPrimitive.Title className="font-display text-lg sm:text-2xl font-extrabold text-[#111318] dark:text-[#F5F3EF] truncate">
                        {detail.localizedName}
                      </DialogPrimitive.Title>
                      <DialogPrimitive.Description className="text-xs text-stone-500 dark:text-stone-400 truncate">
                        {detail.city}, {detail.country} · {detail.constructionDateText}
                      </DialogPrimitive.Description>
                    </div>

                    <DialogPrimitive.Close
                      aria-label="Close"
                      className="w-10 h-10 rounded-full bg-stone-900/[0.06] dark:bg-white/[0.09] hover:bg-stone-900/[0.12] dark:hover:bg-white/[0.16] text-[#111318] dark:text-[#F5F3EF] inline-flex items-center justify-center cursor-pointer transition-colors shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </DialogPrimitive.Close>
                  </div>

                  {/* Main Full-Stage Animation OR Normal Full Photograph */}
                  <div className="relative flex-1 min-h-[290px] sm:min-h-[440px] bg-gradient-to-br from-[#EFECE5] via-[#F9F7F3] to-[#E6E1D7] dark:from-[#101219] dark:via-[#151822] dark:to-[#0C0E13]">
                    {showNormalPhoto && cleanPhoto ? (
                      <div className="p-3 sm:p-4 h-full flex items-center justify-center">
                        <img
                          src={cleanPhoto}
                          alt={detail.localizedName}
                          referrerPolicy="no-referrer"
                          className="w-full h-[270px] sm:h-[465px] object-cover rounded-[24px] shadow-lg"
                        />
                      </div>
                    ) : (
                      <InteriorStructure3D
                        detail={detail}
                        playing={playing}
                        speed={speed}
                        shapeMode={shapeMode}
                        viewMode={viewMode}
                        anglePreset={anglePreset}
                        selectedPartId={selectedPartId}
                        onPartsReady={setParts}
                        className="h-[290px] sm:h-[440px] lg:h-[490px]"
                      />
                    )}

                    {/* Floating Structural Parts Strip (only during live 3D/2D interior animation) */}
                    {!showNormalPhoto && parts.length > 0 && (
                      <div className="absolute bottom-3 left-3 right-3 flex items-center gap-1.5 overflow-x-auto no-scrollbar pointer-events-auto">
                        {parts.map((part) => {
                          const active = selectedPartId === part.id;
                          return (
                            <button
                              key={part.id}
                              type="button"
                              onClick={() => setSelectedPartId(active ? null : part.id)}
                              className={`shrink-0 inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-[11px] font-semibold backdrop-blur-xl border transition-all cursor-pointer ${
                                active
                                  ? 'bg-[#111318] dark:bg-[#F5F3EF] text-[#FAF8F4] dark:text-[#111318] border-transparent shadow-md'
                                  : 'bg-[#FAF8F4]/78 dark:bg-[#0E1016]/75 text-[#111318] dark:text-[#F5F3EF] border-stone-900/10 dark:border-white/15 hover:bg-white dark:hover:bg-[#1A1D26]'
                              }`}
                            >
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: part.color }}
                              />
                              <span>{isTr ? part.labelTr : part.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Surrounding Sleek Control Bar: Play/Pause, Photo, Speed, Shape, 3D/2D, Angle */}
                  <div className="px-4 sm:px-6 py-3.5 border-t border-stone-900/8 dark:border-white/10 bg-[#FAF8F4]/90 dark:bg-[#0E1016]/90 flex flex-wrap items-center justify-between gap-2.5 text-xs">
                    {/* Play/Pause + Normal Photo */}
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setShowNormalPhoto(false);
                          setPlaying((p) => !p);
                        }}
                        className="h-9 px-3.5 rounded-full bg-[#111318] dark:bg-[#F5F3EF] text-[#FAF8F4] dark:text-[#111318] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-opacity hover:opacity-90"
                      >
                        {playing && !showNormalPhoto ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                        <span>{playing && !showNormalPhoto ? (isTr ? 'Durdur' : 'Pause') : (isTr ? 'Oynat' : 'Play')}</span>
                      </button>

                      {cleanPhoto && (
                        <button
                          type="button"
                          onClick={toggleNormalPhoto}
                          className={`h-9 px-3.5 rounded-full border font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                            showNormalPhoto
                              ? 'bg-[#9A6324] text-white border-transparent'
                              : 'bg-stone-900/[0.05] dark:bg-white/[0.08] border-stone-900/10 dark:border-white/15 text-[#111318] dark:text-[#F5F3EF] hover:bg-stone-900/[0.1] dark:hover:bg-white/[0.14]'
                          }`}
                        >
                          <Camera className="w-3.5 h-3.5" />
                          <span>{showNormalPhoto ? (isTr ? '3B Görünüme Dön' : 'Back to Model') : (isTr ? 'Normal Foto' : 'Photo')}</span>
                        </button>
                      )}
                    </div>

                    {/* Speed (Hız) */}
                    <div className="inline-flex items-center gap-1 p-1 rounded-full bg-stone-900/[0.05] dark:bg-white/[0.07] border border-stone-900/8 dark:border-white/10">
                      <span className="px-2 text-[11px] font-medium text-stone-500 dark:text-stone-400">
                        {isTr ? 'Hız' : 'Speed'}
                      </span>
                      {SPEED_OPTIONS.map((sp) => (
                        <button
                          key={sp}
                          type="button"
                          onClick={() => {
                            setShowNormalPhoto(false);
                            setSpeed(sp);
                          }}
                          className={`h-7 px-2.5 rounded-full font-mono text-[11px] font-semibold cursor-pointer transition-colors ${
                            speed === sp && !showNormalPhoto
                              ? 'bg-[#FAF8F4] dark:bg-[#252834] text-[#111318] dark:text-[#F5F3EF] shadow-sm'
                              : 'text-stone-600 dark:text-stone-400 hover:text-[#111318] dark:hover:text-white'
                          }`}
                        >
                          {sp}×
                        </button>
                      ))}
                    </div>

                    {/* Shape / Layout (Şekil) */}
                    <div className="inline-flex items-center gap-1 p-1 rounded-full bg-stone-900/[0.05] dark:bg-white/[0.07] border border-stone-900/8 dark:border-white/10">
                      {(
                        [
                          { id: 'layers', icon: Layers, en: 'Parts', tr: 'Katmanlı' },
                          { id: 'cutaway', icon: Scissors, en: 'Cutaway', tr: 'İç Kesit' },
                          { id: 'whole', icon: Box, en: 'Whole', tr: 'Bütün' },
                        ] as const
                      ).map((m) => {
                        const Icon = m.icon;
                        const active = shapeMode === m.id && !showNormalPhoto;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => {
                              setShowNormalPhoto(false);
                              setShapeMode(m.id);
                            }}
                            className={`h-7 px-2.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                              active
                                ? 'bg-[#FAF8F4] dark:bg-[#252834] text-[#111318] dark:text-[#F5F3EF] shadow-sm'
                                : 'text-stone-600 dark:text-stone-400 hover:text-[#111318] dark:hover:text-white'
                            }`}
                          >
                            <Icon className="w-3 h-3" />
                            <span>{isTr ? m.tr : m.en}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* 3D / 2D Toggle */}
                    <div className="inline-flex items-center gap-1 p-1 rounded-full bg-stone-900/[0.05] dark:bg-white/[0.07] border border-stone-900/8 dark:border-white/10">
                      {(['3d', '2d'] as const).map((vm) => (
                        <button
                          key={vm}
                          type="button"
                          onClick={() => {
                            setShowNormalPhoto(false);
                            setViewMode(vm);
                          }}
                          className={`h-7 px-2.5 rounded-full text-[11px] font-mono font-bold uppercase cursor-pointer transition-colors inline-flex items-center gap-1 ${
                            viewMode === vm && !showNormalPhoto
                              ? 'bg-[#FAF8F4] dark:bg-[#252834] text-[#9A6324] dark:text-[#E2B46A] shadow-sm'
                              : 'text-stone-600 dark:text-stone-400 hover:text-[#111318] dark:hover:text-white'
                          }`}
                        >
                          {vm === '2d' ? <Square className="w-3 h-3" /> : <Box className="w-3 h-3" />}
                          {vm}
                        </button>
                      ))}
                    </div>

                    {/* Camera Angles (Açı) */}
                    <div className="inline-flex items-center gap-1 p-1 rounded-full bg-stone-900/[0.05] dark:bg-white/[0.07] border border-stone-900/8 dark:border-white/10">
                      <Compass className="w-3.5 h-3.5 text-stone-500 dark:text-stone-400 ml-1.5" />
                      {(
                        [
                          { id: 'iso', en: 'Iso', tr: 'Çapraz' },
                          { id: 'front', en: 'Front', tr: 'Ön' },
                          { id: 'top', en: 'Top', tr: 'Üst' },
                          { id: 'inside', en: 'Inside', tr: 'İç' },
                        ] as const
                      ).map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => {
                            setShowNormalPhoto(false);
                            setViewMode('3d');
                            setAnglePreset(a.id);
                          }}
                          className={`h-7 px-2.5 rounded-full text-[11px] font-semibold cursor-pointer transition-colors ${
                            anglePreset === a.id && viewMode === '3d' && !showNormalPhoto
                              ? 'bg-[#FAF8F4] dark:bg-[#252834] text-[#111318] dark:text-[#F5F3EF] shadow-sm'
                              : 'text-stone-600 dark:text-stone-400 hover:text-[#111318] dark:hover:text-white'
                          }`}
                        >
                          {isTr ? a.tr : a.en}
                        </button>
                      ))}
                    </div>
                  </div>
                </motion.div>
              </DialogPrimitive.Content>
            </>
          )}
        </AnimatePresence>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
