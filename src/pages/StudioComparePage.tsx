import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeftRight,
  ArrowRight,
  Download,
  Globe2,
  Hourglass,
  Landmark,
  Palette,
  Ruler,
  Shuffle,
  Sparkles,
} from 'lucide-react';
import type { LocationSummaryDTO } from '../../shared/contracts.ts';
import { api, type ChronosCivilizationDTO } from '../lib/api.ts';
import { useApp } from '../context/AuthContext.tsx';
import { formatCategoryLabel, formatYear } from '../lib/i18n.ts';
import { getProductCopy } from '../lib/productCopy.ts';
import { EntityImage, dedupeMediaUrls } from '../lib/domainArt.ts';
import { recordComparisonAction, recordPosterExport } from '../lib/learningProgress.ts';
import { soundFx } from '../lib/soundFx.ts';

function parseYearNum(text: string): number | null {
  if (!text) return null;
  const isBce = /\b(bce|bc|mö)\b/i.test(text);
  const cMatch = text.match(/(\d{1,2})(?:st|nd|rd|th|\.)?\s*(?:century|yy|yüzyıl)/i);
  if (cMatch) {
    const c = parseInt(cMatch[1], 10);
    return isBce ? -(c * 100 - 50) : (c - 1) * 100 + 50;
  }
  const m = text.match(/\b(\d{3,4})\b/);
  if (m) {
    const y = parseInt(m[1], 10);
    return isBce ? -y : y;
  }
  return null;
}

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
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

type PosterThemeId = 'obsidian' | 'blueprint' | 'limestone';

const POSTER_THEMES: Record<
  PosterThemeId,
  { name: string; bg: string; bg2: string; ink: string; accent: string; sub: string }
> = {
  obsidian: {
    name: 'Obsidian Atlas',
    bg: '#09111F',
    bg2: '#13223D',
    ink: '#F8FAFC',
    accent: '#38BDF8',
    sub: '#94A3B8',
  },
  blueprint: {
    name: 'Cobalt Blueprint',
    bg: '#0C2D57',
    bg2: '#14427A',
    ink: '#FFFFFF',
    accent: '#7DD3FC',
    sub: '#BAE6FD',
  },
  limestone: {
    name: 'Warm Limestone',
    bg: '#F4EFE6',
    bg2: '#E7DFD1',
    ink: '#1C1917',
    accent: '#9A3412',
    sub: '#57534E',
  },
};

export function StudioComparePage() {
  const { lang } = useApp();
  const isTr = lang === 'tr';
  const pc = getProductCopy(lang);

  const [mode, setMode] = useState<'monuments' | 'civilizations' | 'poster'>('monuments');
  const [locations, setLocations] = useState<LocationSummaryDTO[]>([]);
  const [civs, setCivs] = useState<ChronosCivilizationDTO[]>([]);

  const [leftLocSlug, setLeftLocSlug] = useState('hagia-sophia');
  const [rightLocSlug, setRightLocSlug] = useState('pantheon-rome');

  const [leftCivId, setLeftCivId] = useState('');
  const [rightCivId, setRightCivId] = useState('');

  const [posterLocSlug, setPosterLocSlug] = useState('hagia-sophia');
  const [posterTheme, setPosterTheme] = useState<PosterThemeId>('obsidian');
  const [exportedToast, setExportedToast] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      api.listLocations({ lang }).catch(() => ({ items: [] as LocationSummaryDTO[] })),
      api.chronosCivilizations({ limit: 80 }).catch(() => ({ items: [] as ChronosCivilizationDTO[] })),
    ]).then(([locRes, civRes]) => {
      if (!active) return;
      const cleanLocs = dedupeMediaUrls(locRes.items);
      const cleanCivs = dedupeMediaUrls(civRes.items);
      setLocations(cleanLocs);
      setCivs(cleanCivs);
      if (cleanLocs.length >= 2) {
        if (!cleanLocs.some((l) => l.slug === leftLocSlug)) setLeftLocSlug(cleanLocs[0].slug);
        if (!cleanLocs.some((l) => l.slug === rightLocSlug)) setRightLocSlug(cleanLocs[1].slug);
        if (!cleanLocs.some((l) => l.slug === posterLocSlug)) setPosterLocSlug(cleanLocs[0].slug);
      }
      if (cleanCivs.length >= 2) {
        setLeftCivId(cleanCivs[0].id);
        setRightCivId(cleanCivs[1].id);
      }
    });
    return () => {
      active = false;
    };
  }, [lang]);

  const leftLoc = useMemo(
    () => locations.find((l) => l.slug === leftLocSlug) ?? locations[0] ?? null,
    [locations, leftLocSlug],
  );
  const rightLoc = useMemo(
    () => locations.find((l) => l.slug === rightLocSlug && l.slug !== leftLoc?.slug) ?? locations.find((l) => l.slug !== leftLoc?.slug) ?? null,
    [locations, rightLocSlug, leftLoc],
  );

  const leftCiv = useMemo(
    () => civs.find((c) => c.id === leftCivId) ?? civs[0] ?? null,
    [civs, leftCivId],
  );
  const rightCiv = useMemo(
    () => civs.find((c) => c.id === rightCivId && c.id !== leftCiv?.id) ?? civs.find((c) => c.id !== leftCiv?.id) ?? null,
    [civs, rightCivId, leftCiv],
  );

  const posterLoc = useMemo(
    () => locations.find((l) => l.slug === posterLocSlug) ?? locations[0] ?? null,
    [locations, posterLocSlug],
  );

  const monumentStats = useMemo(() => {
    if (!leftLoc || !rightLoc) return null;
    const distKm = haversineKm(leftLoc.latitude, leftLoc.longitude, rightLoc.latitude, rightLoc.longitude);
    const yA = parseYearNum(leftLoc.constructionDateText);
    const yB = parseYearNum(rightLoc.constructionDateText);
    const yearGap = yA !== null && yB !== null ? Math.abs(yA - yB) : null;
    return { distKm, yearGap, yA, yB };
  }, [leftLoc, rightLoc]);

  const civStats = useMemo(() => {
    if (!leftCiv || !rightCiv) return null;
    const minY = Math.min(leftCiv.startYear, rightCiv.startYear);
    const maxY = Math.max(leftCiv.endYear, rightCiv.endYear);
    const span = Math.max(1, maxY - minY);
    const overlapStart = Math.max(leftCiv.startYear, rightCiv.startYear);
    const overlapEnd = Math.min(leftCiv.endYear, rightCiv.endYear);
    const overlapYears = Math.max(0, overlapEnd - overlapStart);
    return {
      minY,
      maxY,
      span,
      overlapYears,
      leftStartPct: ((leftCiv.startYear - minY) / span) * 100,
      leftWidthPct: Math.max(4, ((leftCiv.endYear - leftCiv.startYear) / span) * 100),
      rightStartPct: ((rightCiv.startYear - minY) / span) * 100,
      rightWidthPct: Math.max(4, ((rightCiv.endYear - rightCiv.startYear) / span) * 100),
    };
  }, [leftCiv, rightCiv]);

  const handleRandomPair = () => {
    soundFx.click();
    if (mode === 'monuments' && locations.length >= 2) {
      const aIdx = Math.floor(Math.random() * locations.length);
      let bIdx = Math.floor(Math.random() * locations.length);
      if (bIdx === aIdx) bIdx = (aIdx + 1) % locations.length;
      setLeftLocSlug(locations[aIdx].slug);
      setRightLocSlug(locations[bIdx].slug);
      recordComparisonAction();
    } else if (mode === 'civilizations' && civs.length >= 2) {
      const aIdx = Math.floor(Math.random() * civs.length);
      let bIdx = Math.floor(Math.random() * civs.length);
      if (bIdx === aIdx) bIdx = (aIdx + 1) % civs.length;
      setLeftCivId(civs[aIdx].id);
      setRightCivId(civs[bIdx].id);
      recordComparisonAction();
    }
  };

  // Draw crisp live poster into canvas for instant high-res export
  useEffect(() => {
    if (mode !== 'poster' || !posterLoc || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 900;
    const H = 1200;
    const th = POSTER_THEMES[posterTheme];

    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, th.bg);
    grad.addColorStop(1, th.bg2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Subtle architectural grid frame
    ctx.strokeStyle = th.accent;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 2;
    ctx.strokeRect(42, 42, W - 84, H - 84);
    ctx.globalAlpha = 0.14;
    ctx.strokeRect(56, 56, W - 112, H - 112);

    // Celestial & Astrolabe Centerpiece Graphic
    const cx = W / 2;
    const cy = 470;
    ctx.globalAlpha = 0.22;
    for (const r of [120, 190, 260, 310]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.moveTo(cx - 330, cy);
    ctx.lineTo(cx + 330, cy);
    ctx.moveTo(cx, cy - 330);
    ctx.lineTo(cx, cy + 330);
    ctx.stroke();

    // Stylized Arch & Dome Silhouette
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = th.accent;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy + 60, 140, Math.PI, 0);
    ctx.lineTo(cx + 140, cy + 210);
    ctx.lineTo(cx - 140, cy + 210);
    ctx.closePath();
    ctx.stroke();

    // Header Metadata
    ctx.globalAlpha = 1;
    ctx.fillStyle = th.accent;
    ctx.font = '600 18px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText(`HERITAGEAR · ARCHIVAL PLATE ${posterLoc.accessionCode}`, 84, 108);

    // Main Title
    ctx.fillStyle = th.ink;
    ctx.font = '700 56px "Plus Jakarta Sans", sans-serif';
    const words = posterLoc.localizedName.split(' ');
    let line1 = '';
    let line2 = '';
    for (const w of words) {
      if ((line1 + ' ' + w).trim().length <= 20) line1 = (line1 + ' ' + w).trim();
      else line2 = (line2 + ' ' + w).trim();
    }
    ctx.fillText(line1, 84, 880);
    if (line2) ctx.fillText(line2, 84, 945);

    // Location & Date
    ctx.fillStyle = th.accent;
    ctx.font = '600 24px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText(
      `${posterLoc.city.toUpperCase()}, ${posterLoc.country.toUpperCase()}  ·  ${posterLoc.constructionDateText}`,
      84,
      1005,
    );

    // Coordinates & Period footer
    ctx.fillStyle = th.sub;
    ctx.font = '500 20px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText(
      `${posterLoc.latitude.toFixed(4)}° N, ${posterLoc.longitude.toFixed(4)}° E  ·  ${posterLoc.periodLabel}`,
      84,
      1060,
    );
    ctx.fillText('EDITION HERITAGEAR OBSERVATORY PRESS', 84, 1118);
  }, [mode, posterLoc, posterTheme]);

  const handleDownloadPoster = () => {
    if (!canvasRef.current || !posterLoc) return;
    soundFx.stamp();
    const url = canvasRef.current.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `heritagear-${posterLoc.slug}-${posterTheme}.png`;
    a.click();
    recordPosterExport();
    setExportedToast(true);
    window.setTimeout(() => setExportedToast(false), 2600);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 space-y-8">
      <header className="glass-panel rounded-[2.25rem] p-6 sm:p-9 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#1D4ED8] inline-flex items-center gap-2">
              <ArrowLeftRight className="w-4 h-4" />
              {pc.studioKicker}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#0B1020] tracking-tight">
              {pc.studioTitle}
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">{pc.studioDeck}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 p-1 rounded-full bg-slate-900/[0.05] border border-slate-200/85 shrink-0">
            <button
              type="button"
              onClick={() => setMode('monuments')}
              className={`px-4 py-2 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                mode === 'monuments' ? 'bg-white text-[#0B1220]' : 'text-slate-600 hover:text-[#0B1020]'
              }`}
            >
              {pc.compareMonuments}
            </button>
            <button
              type="button"
              onClick={() => setMode('civilizations')}
              className={`px-4 py-2 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                mode === 'civilizations' ? 'bg-white text-[#0B1220]' : 'text-slate-600 hover:text-[#0B1020]'
              }`}
            >
              {pc.compareCivs}
            </button>
            <button
              type="button"
              onClick={() => setMode('poster')}
              className={`px-4 py-2 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                mode === 'poster' ? 'bg-white text-[#0B1220]' : 'text-slate-600 hover:text-[#0B1020]'
              }`}
            >
              {pc.posterAtelier}
            </button>
          </div>
        </div>
      </header>

      {/* MONUMENT VS MONUMENT */}
      {mode === 'monuments' && leftLoc && rightLoc && (
        <div className="space-y-6 pb-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {[
                { label: 'Hagia Sophia vs Pantheon', a: 'hagia-sophia', b: 'pantheon-rome' },
                { label: 'Giza vs Chichen Itza', a: 'giza-necropolis', b: 'chichen-itza' },
                { label: 'Taj Mahal vs Alhambra', a: 'taj-mahal', b: 'alhambra' },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    if (locations.some((l) => l.slug === preset.a) && locations.some((l) => l.slug === preset.b)) {
                      soundFx.click();
                      setLeftLocSlug(preset.a);
                      setRightLocSlug(preset.b);
                      recordComparisonAction();
                    }
                  }}
                  className="px-3.5 py-1.5 rounded-full bg-slate-900/[0.05] hover:bg-slate-900/[0.05] border border-slate-200/85 text-xs text-slate-800 cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleRandomPair}
              className="glass-button inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5 text-[#1D4ED8]" />
              {pc.randomDuel}
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {[
              { label: pc.leftSlot, site: leftLoc, otherSlug: rightLoc.slug, onSelect: setLeftLocSlug, seedKey: 'left' },
              { label: pc.rightSlot, site: rightLoc, otherSlug: leftLoc.slug, onSelect: setRightLocSlug, seedKey: 'right' },
            ].map((slot) => (
              <div key={slot.seedKey} className="glass-panel rounded-[2rem] p-5 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-[#1D4ED8]">
                    {slot.label}
                  </span>
                  <select
                    value={slot.site.slug}
                    onChange={(e) => {
                      slot.onSelect(e.target.value);
                      recordComparisonAction();
                    }}
                    className="h-9 px-3 glass-input rounded-full text-xs max-w-[240px] cursor-pointer"
                  >
                    {locations
                      .filter((l) => l.slug !== slot.otherSlug)
                      .map((l) => (
                        <option key={l.slug} value={l.slug}>
                          {l.localizedName} ({l.country})
                        </option>
                      ))}
                  </select>
                </div>

                <div className="aspect-[16/10] w-full overflow-hidden rounded-3xl bg-white/75 border border-slate-200/85">
                  <EntityImage
                    src={slot.site.thumbnailUrl}
                    kind="monument"
                    alt={slot.site.localizedName}
                    seed={`studio-${slot.seedKey}-${slot.site.id}`}
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="space-y-2">
                  <p className="font-mono text-xs text-[#1D4ED8] tabular-nums">
                    {slot.site.city}, {slot.site.country} · {slot.site.constructionDateText}
                  </p>
                  <h2 className="font-display text-2xl font-semibold text-[#0B1020]">
                    {slot.site.localizedName}
                  </h2>
                  <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                    {slot.site.excerpt}
                  </p>
                </div>

                <dl className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-200/85 text-xs">
                  <div>
                    <dt className="text-slate-500">{isTr ? 'Kategori' : 'Category'}</dt>
                    <dd className="font-medium text-[#0B1020] mt-0.5">{formatCategoryLabel(slot.site.category, lang)}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">{isTr ? 'Dönem' : 'Period'}</dt>
                    <dd className="font-medium text-[#0B1020] mt-0.5">{slot.site.periodLabel}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">{isTr ? 'Koordinatlar' : 'Coordinates'}</dt>
                    <dd className="font-mono text-slate-800 mt-0.5 tabular-nums">
                      {slot.site.latitude.toFixed(2)}°, {slot.site.longitude.toFixed(2)}°
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">3D / AR</dt>
                    <dd className="font-medium text-[#1D4ED8] mt-0.5">
                      {slot.site.hasArExperience ? 'Available' : 'Archival'}
                    </dd>
                  </div>
                </dl>

                <Link
                  to={`/locations/${slot.site.slug}`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D4ED8] hover:text-[#0B1020] pt-1"
                >
                  {isTr ? 'Anıt Sayfasına Git' : 'Open Dossier'} <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ))}
          </div>

          {monumentStats && (
            <section className="glass-panel rounded-[2rem] p-6 grid grid-cols-1 sm:grid-cols-3 gap-5 text-center">
              <div className="space-y-1">
                <p className="font-mono text-xs text-slate-500 uppercase inline-flex items-center gap-1.5">
                  <Ruler className="w-3.5 h-3.5 text-[#1D4ED8]" />
                  {pc.distanceApart}
                </p>
                <p className="font-mono text-2xl font-semibold text-[#0B1020] tabular-nums">
                  {monumentStats.distKm.toLocaleString()} km
                </p>
              </div>
              <div className="space-y-1">
                <p className="font-mono text-xs text-slate-500 uppercase inline-flex items-center gap-1.5">
                  <Hourglass className="w-3.5 h-3.5 text-amber-700" />
                  {pc.gapYears}
                </p>
                <p className="font-mono text-2xl font-semibold text-amber-700 tabular-nums">
                  {monumentStats.yearGap !== null ? `${monumentStats.yearGap.toLocaleString()} yrs` : '—'}
                </p>
              </div>
              <div className="space-y-1">
                <p className="font-mono text-xs text-slate-500 uppercase inline-flex items-center gap-1.5">
                  <Globe2 className="w-3.5 h-3.5 text-emerald-700" />
                  {isTr ? 'Kronoloji Sırası' : 'Older Monument'}
                </p>
                <p className="font-display text-lg font-semibold text-emerald-700">
                  {monumentStats.yA !== null && monumentStats.yB !== null
                    ? monumentStats.yA <= monumentStats.yB
                      ? leftLoc.localizedName
                      : rightLoc.localizedName
                    : '—'}
                </p>
              </div>
            </section>
          )}
        </div>
      )}

      {/* CIVILIZATION VS CIVILIZATION */}
      {mode === 'civilizations' && leftCiv && rightCiv && (
        <div className="space-y-6 pb-8">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleRandomPair}
              className="glass-button inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5 text-[#1D4ED8]" />
              {pc.randomDuel}
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {[
              { label: pc.leftSlot, civ: leftCiv, otherId: rightCiv.id, onSelect: setLeftCivId, seedKey: 'civ-a' },
              { label: pc.rightSlot, civ: rightCiv, otherId: leftCiv.id, onSelect: setRightCivId, seedKey: 'civ-b' },
            ].map((slot) => (
              <div key={slot.seedKey} className="glass-panel rounded-[2rem] p-5 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-emerald-700">
                    {slot.label}
                  </span>
                  <select
                    value={slot.civ.id}
                    onChange={(e) => {
                      slot.onSelect(e.target.value);
                      recordComparisonAction();
                    }}
                    className="h-9 px-3 glass-input rounded-full text-xs max-w-[240px] cursor-pointer"
                  >
                    {civs
                      .filter((c) => c.id !== slot.otherId)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.region})
                        </option>
                      ))}
                  </select>
                </div>

                <div className="aspect-[16/10] w-full overflow-hidden rounded-3xl bg-white/75 border border-slate-200/85">
                  <EntityImage
                    src={slot.civ.thumbnailUrl}
                    kind="civilization"
                    alt={slot.civ.name}
                    seed={`studio-${slot.seedKey}-${slot.civ.id}`}
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="space-y-2">
                  <p className="font-mono text-xs text-emerald-700 tabular-nums">
                    {formatYear(slot.civ.startYear, lang)} – {formatYear(slot.civ.endYear, lang)} · {slot.civ.region}
                  </p>
                  <h2 className="font-display text-2xl font-semibold text-[#0B1020]">{slot.civ.name}</h2>
                  <p className="text-xs text-slate-600 leading-relaxed">{slot.civ.summary}</p>
                </div>

                <div className="pt-3 border-t border-slate-200/85 flex items-center justify-between text-xs text-slate-600">
                  <span>
                    <Landmark className="w-3.5 h-3.5 inline me-1 text-[#1D4ED8]" />
                    {slot.civ.capital}
                  </span>
                  <span className="font-mono tabular-nums">
                    {Math.max(1, slot.civ.endYear - slot.civ.startYear)} yrs
                  </span>
                </div>
              </div>
            ))}
          </div>

          {civStats && (
            <section className="glass-panel rounded-[2rem] p-6 space-y-4">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-slate-500">{formatYear(civStats.minY, lang)}</span>
                <span className="text-amber-700">
                  {civStats.overlapYears > 0
                    ? `${civStats.overlapYears} yrs Contemporary Overlap`
                    : isTr
                      ? 'Doğrudan Zaman Çakışması Yok'
                      : 'Non-overlapping Eras'}
                </span>
                <span className="text-slate-500">{formatYear(civStats.maxY, lang)}</span>
              </div>

              <div className="space-y-2.5">
                <div className="h-6 rounded-full bg-slate-900/[0.05] relative overflow-hidden">
                  <div
                    className="h-full bg-sky-400/65 rounded-full flex items-center px-3 text-[11px] font-medium text-white truncate"
                    style={{ marginLeft: `${civStats.leftStartPct}%`, width: `${civStats.leftWidthPct}%` }}
                  >
                    {leftCiv.name}
                  </div>
                </div>
                <div className="h-6 rounded-full bg-slate-900/[0.05] relative overflow-hidden">
                  <div
                    className="h-full bg-emerald-400/65 rounded-full flex items-center px-3 text-[11px] font-medium text-white truncate"
                    style={{ marginLeft: `${civStats.rightStartPct}%`, width: `${civStats.rightWidthPct}%` }}
                  >
                    {rightCiv.name}
                  </div>
                </div>
              </div>
            </section>
          )}
        </div>
      )}

      {/* FIELD POSTER ATELIER */}
      {mode === 'poster' && posterLoc && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 pb-8 items-start">
          <div className="lg:col-span-5 glass-panel rounded-[2rem] p-6 space-y-5">
            <div className="space-y-1.5">
              <p className="font-mono text-xs uppercase tracking-wider text-[#1D4ED8] inline-flex items-center gap-1.5">
                <Palette className="w-4 h-4" />
                {pc.posterAtelier}
              </p>
              <h2 className="font-display text-2xl font-semibold text-[#0B1020]">
                {posterLoc.localizedName}
              </h2>
            </div>

            <label className="block space-y-2 text-xs">
              <span className="text-slate-600 font-medium">
                {isTr ? 'Anıt Seçin' : 'Select Monument'}
              </span>
              <select
                value={posterLoc.slug}
                onChange={(e) => setPosterLocSlug(e.target.value)}
                className="w-full h-11 px-4 glass-input rounded-2xl text-xs cursor-pointer"
              >
                {locations.map((l) => (
                  <option key={l.slug} value={l.slug}>
                    {l.localizedName} · {l.country}
                  </option>
                ))}
              </select>
            </label>

            <div className="space-y-2">
              <p className="text-xs text-slate-600 font-medium">{pc.posterStyle}</p>
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(POSTER_THEMES) as PosterThemeId[]).map((tid) => (
                  <button
                    key={tid}
                    type="button"
                    onClick={() => {
                      soundFx.click();
                      setPosterTheme(tid);
                    }}
                    className={`px-3 py-2.5 rounded-2xl text-xs font-medium border cursor-pointer transition-colors ${
                      posterTheme === tid
                        ? 'bg-white text-[#0B1220] border-white'
                        : 'bg-slate-900/[0.05] text-slate-600 border-slate-200/85 hover:bg-slate-900/[0.05]'
                    }`}
                  >
                    {POSTER_THEMES[tid].name.split(' ')[0]}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleDownloadPoster}
              className="glass-button-primary w-full py-3.5 text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              {pc.downloadPoster}
            </button>

            {exportedToast && (
              <p className="text-xs text-emerald-700 font-medium inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                {isTr ? 'Poster indirildi (+40 XP kazanıldı)' : 'Poster exported (+40 XP recorded)'}
              </p>
            )}
          </div>

          <div className="lg:col-span-7 glass-panel rounded-[2rem] p-5 flex justify-center">
            <canvas
              ref={canvasRef}
              width={900}
              height={1200}
              className="w-full max-w-[440px] h-auto rounded-3xl shadow-2xl border border-slate-200/85"
            />
          </div>
        </section>
      )}
    </div>
  );
}
