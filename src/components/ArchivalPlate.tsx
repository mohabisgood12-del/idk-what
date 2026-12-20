import React from 'react';
import type { LocationCategorySlug } from '../../shared/contracts.ts';
import { EntityImage } from '../lib/domainArt.ts';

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
  city,
  thumbnailUrl,
  className = '',
  priority = false,
}: ArchivalPlateProps) {
  return (
    <div className={`relative overflow-hidden bg-white/75 rounded-b-[1.75rem] ${className}`}>
      <EntityImage
        src={thumbnailUrl}
        kind="monument"
        alt={title}
        seed={`${accessionCode}-${title}-${city}`}
        priority={priority}
        className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
      />
    </div>
  );
}
