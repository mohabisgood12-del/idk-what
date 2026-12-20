import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play, Sparkles } from 'lucide-react';
import { useApp } from '../context/AuthContext.tsx';

/**
 * Apple Keynote-grade live interactive motion graphics showcase:
 * Real-time Canvas 2D architectural force-flow field, harmonic timeline wave,
 * and depth-parallax floating layer stack.
 */
export function MotionGraphicsShowcase() {
  const { lang } = useApp();
  const isTr = lang === 'tr';

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<0.5 | 1 | 2>(1);
  const [activeScene, setActiveScene] = useState<'forces' | 'chronos' | 'layers'>('forces');

  const cfgRef = useRef({ playing: true, speed: 1, activeScene: 'forces' as 'forces' | 'chronos' | 'layers', mouseX: 0.5, mouseY: 0.5 });

  useEffect(() => {
    cfgRef.current.playing = playing;
    cfgRef.current.speed = speed;
    cfgRef.current.activeScene = activeScene;
  }, [playing, speed, activeScene]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let time = 0;
    let last = performance.now();

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (cfgRef.current.playing) {
        time += dt * cfgRef.current.speed;
      }

      const w = canvas.clientWidth || 640;
      const h = canvas.clientHeight || 340;
      ctx.clearRect(0, 0, w, h);

      // Subtle atmospheric backdrop
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.42, 20, w * 0.5, h * 0.5, w * 0.7);
      bg.addColorStop(0, 'rgba(56, 189, 248, 0.14)');
      bg.addColorStop(0.55, 'rgba(99, 102, 241, 0.08)');
      bg.addColorStop(1, 'rgba(5, 8, 17, 0.0)');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const mx = cfgRef.current.mouseX;
      const my = cfgRef.current.mouseY;

      if (cfgRef.current.activeScene === 'forces') {
        // Live Architectural Arch & Dome Force Flow Vectors
        const cx = w * 0.5 + (mx - 0.5) * 32;
        const baseY = h * 0.78;
        const archR = Math.min(w * 0.28, h * 0.52);

        // Glowing concentric dome blueprint ribs
        for (let i = 0; i < 4; i += 1) {
          const r = archR * (0.72 + i * 0.13);
          ctx.beginPath();
          ctx.arc(cx, baseY, r, Math.PI, 0, false);
          ctx.strokeStyle = `rgba(186, 230, 253, ${0.12 + i * 0.08})`;
          ctx.lineWidth = i === 1 ? 2 : 1;
          ctx.stroke();
        }

        // Animated gravity load particles flowing smoothly from apex down into piers
        const streamCount = 18;
        for (let s = 0; s < streamCount; s += 1) {
          const side = s % 2 === 0 ? 1 : -1;
          const phase = ((time * 0.52 + s * 0.17) % 1);
          const angle = Math.PI / 2 - side * (phase * (Math.PI / 2));
          const x = cx + Math.cos(angle) * archR;
          const y = baseY - Math.sin(angle) * archR;

          const grad = ctx.createRadialGradient(x, y, 0, x, y, 16);
          grad.addColorStop(0, side > 0 ? 'rgba(56, 189, 248, 0.95)' : 'rgba(251, 191, 36, 0.95)');
          grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(x, y, 16, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(x, y, 2.8, 0, Math.PI * 2);
          ctx.fill();
        }

        // Floating vertical load pulses at piers
        for (const side of [-1, 1]) {
          const px = cx + side * archR;
          const pulse = 0.5 + 0.5 * Math.sin(time * 3);
          ctx.strokeStyle = `rgba(56, 189, 248, ${0.25 + pulse * 0.35})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(px, baseY);
          ctx.lineTo(px, baseY + 42);
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(px, baseY, 10 + pulse * 14, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(251, 191, 36, ${(1 - pulse) * 0.6})`;
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }

        ctx.fillStyle = 'rgba(241, 245, 249, 0.85)';
        ctx.font = '600 12px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(isTr ? 'Yük Dağılımı · Kemer ve Kubbe İtki Akışı' : 'Live Compression Flow · Dome Thrust Vectors', cx, h * 0.91);
      } else if (cfgRef.current.activeScene === 'chronos') {
        // Cosmic Orbiting Epoch Wave Motion Graphic
        const cx = w * 0.5;
        const cy = h * 0.5;
        const rings = [64, 108, 152, 196];
        rings.forEach((r, idx) => {
          const scaleY = 0.42 + idx * 0.04;
          const rot = time * (0.28 - idx * 0.045) * (idx % 2 === 0 ? 1 : -1) + (mx - 0.5) * 0.5;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(rot * 0.3);
          ctx.beginPath();
          ctx.ellipse(0, 0, r * (w < 500 ? 0.68 : 1.1), r * scaleY, 0, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(148, 163, 184, ${0.18 + idx * 0.06})`;
          ctx.lineWidth = 1.25;
          ctx.stroke();

          const dotA = time * (0.85 - idx * 0.14) + idx * 1.4;
          const dx = Math.cos(dotA) * r * (w < 500 ? 0.68 : 1.1);
          const dy = Math.sin(dotA) * r * scaleY;
          ctx.fillStyle = idx % 2 === 0 ? '#38BDF8' : '#FBBF24';
          ctx.beginPath();
          ctx.arc(dx, dy, 4.5 + idx * 0.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // Smooth harmonic wave ribbon across the horizon
        ctx.beginPath();
        for (let x = 0; x <= w; x += 6) {
          const y = cy + Math.sin(x * 0.014 + time * 1.8) * 24 + Math.cos(x * 0.008 - time * 1.2) * 14;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Luminous core star
        const coreGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, 40);
        coreGrad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
        coreGrad.addColorStop(0.35, 'rgba(56, 189, 248, 0.65)');
        coreGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = coreGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, 40, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(241, 245, 249, 0.85)';
        ctx.font = '600 12px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(isTr ? 'Zaman Yörüngeleri · Uygarlık Rezonansı' : 'Chronos Orbits · Civilization Harmonics', cx, h * 0.91);
      } else {
        // Kinetic Exploded Isometric Layer Stack Motion Graphic
        const cx = w * 0.5 + (mx - 0.5) * 26;
        const baseY = h * 0.58;
        const spread = 24 + (0.5 + 0.5 * Math.sin(time * 1.35)) * 28;
        const layers = [
          { label: 'Foundation', color: 'rgba(148, 163, 184, 0.48)' },
          { label: 'Core Masonry', color: 'rgba(226, 180, 126, 0.52)' },
          { label: 'Arches & Piers', color: 'rgba(129, 140, 248, 0.5)' },
          { label: 'Pendentives', color: 'rgba(45, 212, 191, 0.5)' },
          { label: 'Crown Dome', color: 'rgba(56, 189, 248, 0.65)' },
        ];
        layers.forEach((l, idx) => {
          const offsetY = baseY + (2 - idx) * spread * 0.62;
          const halfW = (w < 500 ? 78 : 118) - idx * 7;
          const halfH = halfW * 0.34;
          const tilt = (my - 0.5) * 6;
          ctx.beginPath();
          ctx.moveTo(cx, offsetY - halfH + tilt);
          ctx.lineTo(cx + halfW, offsetY);
          ctx.lineTo(cx, offsetY + halfH - tilt);
          ctx.lineTo(cx - halfW, offsetY);
          ctx.closePath();
          ctx.fillStyle = l.color;
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
          ctx.lineWidth = 1.25;
          ctx.stroke();

          ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
          ctx.font = '500 11px "JetBrains Mono", monospace';
          ctx.textAlign = 'left';
          ctx.fillText(l.label, cx + halfW + 14, offsetY + 4);
        });
      }

      raf = window.requestAnimationFrame(draw);
    };

    raf = window.requestAnimationFrame(draw);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [isTr]);

  return (
    <div className="glass-panel rounded-[2.5rem] p-5 sm:p-8 space-y-5 overflow-hidden">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5 max-w-xl">
          <p className="text-xs font-medium text-[#1D4ED8] inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-700" />
            {isTr ? 'Canlı Hareketli Grafikler' : 'Interactive Motion Graphics'}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#0B1020]">
            {isTr ? 'Mühendislik ve Zaman Hareket Stüdyosu' : 'Live Engineering & Time Choreography'}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              ['forces', isTr ? 'Kuvvet Akışı' : 'Thrust Flow'],
              ['chronos', isTr ? 'Zaman Yörüngesi' : 'Chronos Orbit'],
              ['layers', isTr ? 'Katman Yığını' : 'Layer Pulse'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveScene(id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium border cursor-pointer transition-all ${
                activeScene === id
                  ? 'bg-white text-[#070C17] border-white'
                  : 'bg-slate-900/[0.05] text-slate-600 border-slate-200/85 hover:bg-slate-900/[0.05]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div
        className="relative rounded-3xl overflow-hidden border border-slate-200/85 bg-white/85"
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          cfgRef.current.mouseX = (e.clientX - rect.left) / rect.width;
          cfgRef.current.mouseY = (e.clientY - rect.top) / rect.height;
        }}
      >
        <canvas ref={canvasRef} className="w-full h-[290px] sm:h-[340px] block" />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="glass-button px-4 py-2 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            {playing ? <Pause className="w-3.5 h-3.5 text-[#1D4ED8]" /> : <Play className="w-3.5 h-3.5 text-[#1D4ED8]" />}
            {playing ? (isTr ? 'Duraklat' : 'Pause') : (isTr ? 'Oynat' : 'Play')}
          </button>
          {([0.5, 1, 2] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSpeed(s)}
              className={`px-3 py-1.5 rounded-full font-mono text-xs border cursor-pointer transition-colors ${
                speed === s
                  ? 'bg-sky-400/20 text-blue-700 border-sky-300/45'
                  : 'bg-slate-900/[0.05] text-slate-500 border-slate-200/85 hover:text-[#0B1020]'
              }`}
            >
              {s}×
            </button>
          ))}
        </div>
        <p className="text-xs text-slate-500">
          {isTr ? 'Etkileşim için imleci sahnede gezdirin.' : 'Move your pointer across the canvas to warp perspective.'}
        </p>
      </div>
    </div>
  );
}
