import React, { useEffect, useState } from 'react';

export type DomainArtKind = 'monument' | 'civilization' | 'figure' | 'district' | 'camera' | 'era';

function fnv1a(input: string, seed = 2166136261): number {
  let h = seed >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

const KIND_PHOTO_STYLE: Record<DomainArtKind, string> = {
  monument:
    'photorealistic architectural DSLR photograph, 35mm lens, natural golden hour daylight, crisp stone textures, real world landmark',
  civilization:
    'photorealistic aerial archaeology photograph, sunlit ancient stone ruins, realistic terrain, documentary travel photography',
  figure:
    'photorealistic museum exhibition photograph of historic carved marble statue and bronze sculpture, dramatic gallery lighting, shallow depth of field',
  district:
    'photorealistic high-resolution urban cityscape photograph from above, natural daylight, real rooftops and coastline',
  camera:
    'photorealistic panoramic skyline photograph at dusk, natural colors, sharp detail, real-world live view photography',
  era:
    'photorealistic museum photography of authentic brass astronomical astrolabe and ancient stone artifacts on dark slate, natural macro light',
};

const PHOTO_NON_DRAWING_SUFFIX =
  'ultra realistic real life photo, shot on full-frame camera, no drawing, no painting, no illustration, no cartoon, no sketch, no vector, no text, no watermark';

const photoUrlCache = new Map<string, string>();

/**
 * Generates a unique, deterministic photorealistic photograph URL per item key.
 * Eliminates all SVG drawings / procedural illustrations while keeping 0 duplicates.
 */
export function buildPhotorealisticFallbackUrl(
  seed: string,
  kind: DomainArtKind,
  subject = '',
): string {
  const normalized = `${kind}::${seed || subject || 'heritage'}`.trim();
  const cached = photoUrlCache.get(normalized);
  if (cached) return cached;

  const hash = fnv1a(normalized);
  const cleanSubject = (subject || seed)
    .replace(/[^a-zA-Z0-9\u00C0-\u024F\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 72);

  const lightingAngle = [
    'morning sunlight',
    'crisp afternoon light',
    'golden hour glow',
    'clear blue sky',
    'soft overcast daylight',
  ][hash % 5];

  const prompt = [
    cleanSubject ? `${cleanSubject},` : '',
    KIND_PHOTO_STYLE[kind],
    lightingAngle,
    PHOTO_NON_DRAWING_SUFFIX,
  ]
    .filter(Boolean)
    .join(' ');

  const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=640&height=360&seed=${hash % 999999}&nologo=true&enhance=true`;

  if (photoUrlCache.size > 2000) {
    const oldest = photoUrlCache.keys().next().value;
    if (oldest !== undefined) photoUrlCache.delete(oldest);
  }
  photoUrlCache.set(normalized, url);
  return url;
}

const SVG_OR_DATA_IMAGE_REGEX = /^data:image\/svg|\.svg(\?|$)/i;

/**
 * Guarantees 0 duplicate remote thumbnail URLs and filters out SVG vector drawings
 * within any list passed to a page/grid.
 */
export function dedupeMediaUrls<T extends { thumbnailUrl?: string | null }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.map((item) => {
    const raw = item.thumbnailUrl?.trim();
    if (!raw || SVG_OR_DATA_IMAGE_REGEX.test(raw)) {
      return raw ? { ...item, thumbnailUrl: null } : item;
    }
    if (seen.has(raw)) {
      return { ...item, thumbnailUrl: null };
    }
    seen.add(raw);
    return item;
  });
}

interface EntityImageProps {
  src?: string | null;
  kind: DomainArtKind;
  alt: string;
  seed?: string;
  className?: string;
  priority?: boolean;
}

export function EntityImage({
  src,
  kind,
  alt,
  seed,
  className = 'w-full h-full object-cover',
  priority = false,
}: EntityImageProps) {
  const [failedSrcs, setFailedSrcs] = useState<string[]>([]);

  useEffect(() => {
    setFailedSrcs([]);
  }, [src]);

  const rawSrc = src && src.trim() && !SVG_OR_DATA_IMAGE_REGEX.test(src.trim()) ? src.trim() : null;
  const fallbackPrimary = buildPhotorealisticFallbackUrl(seed || `${kind}:${alt}`, kind, alt);
  const fallbackSecondary = buildPhotorealisticFallbackUrl(
    `${seed || alt}:alt-photo`,
    kind,
    `historic ${kind} architecture`,
  );

  const resolved =
    rawSrc && !failedSrcs.includes(rawSrc)
      ? rawSrc
      : !failedSrcs.includes(fallbackPrimary)
        ? fallbackPrimary
        : fallbackSecondary;

  const extraPosition = kind === 'figure' ? 'object-top' : 'object-center';

  return React.createElement('img', {
    src: resolved,
    alt,
    loading: priority ? 'eager' : 'lazy',
    referrerPolicy: 'no-referrer',
    onError: () => {
      setFailedSrcs((prev) => (prev.includes(resolved) ? prev : [...prev, resolved]));
    },
    className: `${extraPosition} ${className}`,
  });
}
