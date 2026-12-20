import React, { useState } from 'react';
import type { LocationCategorySlug } from '../../shared/contracts.ts';

interface ArchivalPlateProps {
  title: string;
  accessionCode: string;
  category: LocationCategorySlug;
  thumbnailUrl?: string | null;
  city: string;
  dateText: string;
  className?: string;
  priority?: boolean;
}

export function ArchivalPlate({
  title,
  accessionCode,
  category,
  thumbnailUrl,
  city,
  dateText,
  className = '',
  priority = false,
}: ArchivalPlateProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (thumbnailUrl && !imgFailed) {
    return (
      <div className={`relative overflow-hidden bg-slate-900/60 ${className}`}>
        <img
          src={thumbnailUrl}
          alt={title}
          loading={priority ? 'eager' : 'lazy'}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br from-slate-900/70 to-sky-950/50 flex flex-col justify-between p-5 border-b border-white/8 ${className}`}
      role="img"
      aria-label={`Architectural drawing for ${title}`}
    >
      <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 tracking-wider tabular-nums">
        <span>{accessionCode}</span>
        <span>{city}</span>
      </div>

      <svg
        viewBox="0 0 240 120"
        className="w-full h-24 stroke-sky-300/60 fill-none"
        strokeWidth="1.1"
      >
        <line x1="18" y1="104" x2="222" y2="104" stroke="#94A3B8" strokeOpacity="0.35" />
        {(category === 'mosque' || category === 'church' || category === 'monument') && (
          <>
            <rect x="64" y="66" width="112" height="38" />
            <path d="M 80 66 A 40 34 0 0 1 160 66" />
            <line x1="120" y1="22" x2="120" y2="32" />
            <circle cx="120" cy="19" r="3" />
            <rect x="48" y="34" width="8" height="70" />
            <path d="M 48 34 L 52 16 L 56 34" />
            <rect x="184" y="34" width="8" height="70" />
            <path d="M 184 34 L 188 16 L 192 34" />
          </>
        )}
        {(category === 'fortress' || category === 'city-wall') && (
          <>
            <rect x="40" y="48" width="160" height="56" />
            <path d="M 40 48 L 40 36 L 56 36 L 56 48 L 76 48 L 76 36 L 92 36 L 92 48 L 148 48 L 148 36 L 164 36 L 164 48 L 184 48 L 184 36 L 200 36 L 200 48" />
            <path d="M 102 104 L 102 74 A 18 16 0 0 1 138 74 L 138 104" />
          </>
        )}
        {(category === 'archaeological-site' || category === 'library' || category === 'palace') && (
          <>
            <polygon points="48,46 120,18 192,46" />
            <line x1="56" y1="46" x2="184" y2="46" />
            {[72, 96, 120, 144, 168].map((x) => (
              <line key={x} x1={x} y1="46" x2={x} y2="104" strokeOpacity="0.7" />
            ))}
          </>
        )}
        {(category === 'bridge' || category === 'aqueduct' || category === 'cistern' || category === 'bazaar') && (
          <>
            <line x1="24" y1="46" x2="216" y2="46" />
            {[40, 88, 136, 184].map((x) => (
              <path key={x} d={`M ${x} 104 L ${x} 68 A 14 14 0 0 1 ${x + 28} 68 L ${x + 28} 104`} />
            ))}
          </>
        )}
      </svg>

      <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 tabular-nums">
        <span>{category.replace('-', ' ')}</span>
        <span>{dateText}</span>
      </div>
    </div>
  );
}
