import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Award, Sparkles } from 'lucide-react';

interface XpEventDetail {
  amount: number;
  reason: string;
  totalXp: number;
  leveledUp?: boolean;
  level?: number;
  titleEn?: string;
}

function playChime(leveledUp: boolean) {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const freqs = leveledUp ? [523.25, 659.25, 783.99, 1046.5] : [587.33, 880];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.065);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.065);
      gain.gain.exponentialRampToValueAtTime(0.045, now + idx * 0.065 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.065 + 0.34);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.065);
      osc.stop(now + idx * 0.065 + 0.36);
    });
  } catch {
    // Ignore Web Audio blocks cleanly
  }
}

export function XpToast() {
  const [toast, setToast] = useState<(XpEventDetail & { id: number }) | null>(null);

  useEffect(() => {
    let timer = 0;
    const handler = (ev: Event) => {
      const detail = (ev as CustomEvent<XpEventDetail>).detail;
      if (!detail) return;
      setToast({ ...detail, id: Date.now() });
      playChime(Boolean(detail.leveledUp));
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setToast(null), detail.leveledUp ? 4200 : 2800);
    };
    window.addEventListener('heritagear:xp-gained', handler);
    return () => {
      window.removeEventListener('heritagear:xp-gained', handler);
      window.clearTimeout(timer);
    };
  }, []);

  return (
    <div className="fixed bottom-24 right-5 z-50 pointer-events-none">
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 18, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
            className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-white/90 backdrop-blur-2xl border border-slate-200/90 shadow-[0_18px_46px_rgba(15,23,42,0.14)] text-[#0B1020]"
          >
            <div className="w-9 h-9 rounded-full bg-[#1D4ED8] text-white flex items-center justify-center shrink-0">
              {toast.leveledUp ? <Award className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
            </div>
            <div>
              <div className="text-sm font-display font-bold tabular-nums leading-tight">
                +{toast.amount} XP{toast.leveledUp ? ` · Level ${toast.level}` : ''}
              </div>
              <div className="text-xs text-slate-600 leading-tight mt-0.5">{toast.reason}</div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
