import React, { useState } from 'react';
import type { ComparisonDTO } from '../../shared/contracts.ts';

export function ComparisonSlider({ comparison }: { comparison: ComparisonDTO }) {
  const [position, setPosition] = useState(50);

  return (
    <div className="border border-slate-200/85 bg-white/[0.06] backdrop-blur-xl rounded-xl overflow-hidden">
      <div className="p-5 border-b border-slate-200/85 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h4 className="font-display text-xl font-semibold text-[#0B1020]">{comparison.title}</h4>
          <p className="text-xs text-slate-600 mt-1">
            {comparison.viewpointNote} · Confidence: {comparison.confidence}
            {comparison.approximate ? ' · Approximate phase overlay' : ''}
          </p>
        </div>
      </div>

      {/* Interactive split architectural overlay */}
      <div className="relative h-[300px] sm:h-[360px] overflow-hidden select-none bg-white/[0.05]">
        {/* Present layer */}
        <div className="absolute inset-0">
          {comparison.imageUrl ? (
            <img
              src={comparison.imageUrl}
              alt={comparison.currentLabel}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-white/[0.10]" />
          )}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-5 flex justify-end">
            <div className="text-right text-[#0B1020] max-w-sm">
              <p className="text-[11px] font-mono text-[#0B1020]/80">{comparison.currentYear}</p>
              <p className="text-sm font-semibold">{comparison.currentLabel}</p>
              <p className="text-xs text-[#0B1020]/85 mt-0.5 leading-snug">{comparison.currentDetail}</p>
            </div>
          </div>
        </div>

        {/* Historical layer clipped by slider */}
        <div
          className="absolute inset-0 overflow-hidden"
          style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
        >
          {comparison.imageUrl ? (
            <img
              src={comparison.imageUrl}
              alt={comparison.historicalLabel}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover grayscale sepia-[0.5] contrast-95 brightness-90"
            />
          ) : (
            <div className="w-full h-full bg-[#E5DFD3]" />
          )}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent p-5">
            <div className="text-[#0B1020] max-w-sm">
              <p className="text-[11px] font-mono text-[#0B1020]/80">{comparison.historicalYear}</p>
              <p className="text-sm font-semibold">{comparison.historicalLabel}</p>
              <p className="text-xs text-[#0B1020]/85 mt-0.5 leading-snug">{comparison.historicalDetail}</p>
            </div>
          </div>
        </div>

        {/* Vertical divider handle */}
        <div
          className="absolute top-0 bottom-0 w-0.5 bg-sky-500/80 shadow-md"
          style={{ left: `${position}%` }}
          aria-hidden="true"
        >
          <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-9 h-9 rounded-full bg-white/[0.06] backdrop-blur-xl text-[#1D4ED8] shadow-lg border border-sky-400/60 flex items-center justify-center text-xs font-mono">
            ↔
          </div>
        </div>

        <input
          type="range"
          min={5}
          max={95}
          value={position}
          onChange={(e) => setPosition(Number(e.target.value))}
          aria-label="Compare historical phase against present day"
          className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize"
        />
      </div>
    </div>
  );
}
