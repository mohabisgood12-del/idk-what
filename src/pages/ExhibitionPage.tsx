import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Eye, Frame, Palette, Plus, Sparkles, Trash2 } from 'lucide-react';
import type { LocationSummaryDTO } from '../../shared/contracts.ts';
import { api } from '../lib/api.ts';
import { useApp } from '../context/AuthContext.tsx';
import { getProductCopy } from '../lib/productCopy.ts';
import { EntityImage, dedupeMediaUrls } from '../lib/domainArt.ts';
import {
  saveCuratedExhibition,
  useExplorerProgress,
  type CuratedExhibitionItem,
} from '../lib/learningProgress.ts';
import { soundFx } from '../lib/soundFx.ts';

type GalleryTheme = 'slate' | 'alabaster' | 'obsidian';

const THEME_CLASSES: Record<GalleryTheme, { wall: string; title: string; body: string; border: string; kicker: string }> = {
  slate: {
    wall: 'bg-white/85 border-slate-200/85',
    title: 'text-[#0B1020]',
    body: 'text-slate-600',
    border: 'border-slate-200/85',
    kicker: 'text-[#1D4ED8]',
  },
  alabaster: {
    wall: 'bg-[#F6F2EA] border-stone-300',
    title: 'text-stone-900',
    body: 'text-stone-700',
    border: 'border-stone-300',
    kicker: 'text-amber-800',
  },
  obsidian: {
    wall: 'bg-white/85 border-amber-400/25',
    title: 'text-amber-50',
    body: 'text-stone-300',
    border: 'border-amber-400/20',
    kicker: 'text-amber-700',
  },
};

export function ExhibitionPage() {
  const { lang } = useApp();
  const isTr = lang === 'tr';
  const pc = getProductCopy(lang);
  const progress = useExplorerProgress();

  const [locations, setLocations] = useState<LocationSummaryDTO[]>([]);
  const [viewMode, setViewMode] = useState<'desk' | 'gallery'>('desk');
  const [title, setTitle] = useState(isTr ? 'Kubbe ve Işık Sergisi' : 'Dialogues in Stone & Vault');
  const [curatorNote, setCuratorNote] = useState(
    isTr
      ? 'Antik taş ocaklarından gökyüzüne açılan mermer kubbelere uzanan beş eserlik seçki.'
      : 'Five monumental works traced across millennia for structural poise, daylight modulation, and permanence.',
  );
  const [theme, setTheme] = useState<GalleryTheme>('slate');
  const [selectedSlugs, setSelectedSlugs] = useState<string[]>([
    'hagia-sophia',
    'pantheon-rome',
    'taj-mahal',
    'alhambra',
  ]);
  const [savedNotice, setSavedNotice] = useState(false);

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
    };
  }, [lang]);

  const curatedSites = useMemo(
    () =>
      selectedSlugs
        .map((s) => locations.find((l) => l.slug === s))
        .filter((x): x is LocationSummaryDTO => Boolean(x)),
    [selectedSlugs, locations],
  );

  const toggleSite = (slug: string) => {
    soundFx.click();
    setSelectedSlugs((prev) => {
      if (prev.includes(slug)) return prev.filter((s) => s !== slug);
      if (prev.length >= 6) return prev;
      return [...prev, slug];
    });
  };

  const handleSave = () => {
    if (curatedSites.length === 0) return;
    soundFx.stamp();
    const item: CuratedExhibitionItem = {
      id: `ex-${Date.now()}`,
      title: title.trim() || 'Untitled Exhibition',
      theme,
      curatorNote: curatorNote.trim(),
      locationSlugs: selectedSlugs,
      createdAt: new Date().toISOString(),
    };
    saveCuratedExhibition(item);
    setSavedNotice(true);
    setViewMode('gallery');
    window.setTimeout(() => setSavedNotice(false), 3000);
  };

  const loadPreset = (ex: CuratedExhibitionItem) => {
    soundFx.click();
    setTitle(ex.title);
    setTheme(ex.theme);
    setCuratorNote(ex.curatorNote);
    setSelectedSlugs(ex.locationSlugs);
    setViewMode('gallery');
  };

  const th = THEME_CLASSES[theme];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 space-y-8 pb-8">
      <header className="glass-panel rounded-[2.25rem] p-6 sm:p-9 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#1D4ED8] inline-flex items-center gap-2">
              <Frame className="w-4 h-4" />
              {pc.navCurate}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#0B1020] tracking-tight">
              {isTr ? 'Sanal Müze Sergisi Küratörlüğü' : 'Personal Museum Exhibition Studio'}
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              {isTr
                ? 'En fazla 6 anıt seçin, küratör manifestonuzu yazın ve galeriyi müze modunda dolaşın.'
                : 'Select up to 6 unique works from the global atlas, compose your curatorial thesis, and open a private exhibition hall.'}
            </p>
          </div>

          <div className="inline-flex items-center gap-2 p-1 rounded-full bg-slate-900/[0.05] border border-slate-200/85 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('desk')}
              className={`px-4 py-2 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                viewMode === 'desk' ? 'bg-white text-[#0B1220]' : 'text-slate-600 hover:text-[#0B1020]'
              }`}
            >
              {isTr ? 'Küratör Masası' : 'Curator Desk'}
            </button>
            <button
              type="button"
              onClick={() => setViewMode('gallery')}
              className={`px-4 py-2 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors inline-flex items-center gap-1.5 ${
                viewMode === 'gallery' ? 'bg-white text-[#0B1220]' : 'text-slate-600 hover:text-[#0B1020]'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              {isTr ? 'Sergi Salonu' : 'Walkthrough'} ({curatedSites.length})
            </button>
          </div>
        </div>
      </header>

      {viewMode === 'desk' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Form Settings */}
          <div className="lg:col-span-5 glass-panel rounded-[2rem] p-6 space-y-5">
            <label className="block space-y-1.5 text-xs">
              <span className="text-slate-600 font-medium">{isTr ? 'Sergi Başlığı' : 'Exhibition Title'}</span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full h-11 px-4 glass-input rounded-full text-sm"
              />
            </label>

            <label className="block space-y-1.5 text-xs">
              <span className="text-slate-600 font-medium">{isTr ? 'Küratör Notu' : 'Curatorial Essay'}</span>
              <textarea
                rows={4}
                value={curatorNote}
                onChange={(e) => setCuratorNote(e.target.value)}
                className="w-full p-4 glass-input rounded-3xl text-xs leading-relaxed"
              />
            </label>

            <div className="space-y-2">
              <p className="text-xs text-slate-600 font-medium inline-flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5 text-[#1D4ED8]" />
                {isTr ? 'Galeri Duvarı Teması' : 'Gallery Wall Theme'}
              </p>
              <div className="grid grid-cols-3 gap-2">
                {(['slate', 'alabaster', 'obsidian'] as GalleryTheme[]).map((tid) => (
                  <button
                    key={tid}
                    type="button"
                    onClick={() => setTheme(tid)}
                    className={`px-3 py-2 rounded-2xl text-xs font-medium border capitalize cursor-pointer ${
                      theme === tid ? 'bg-white text-[#0B1220] border-white' : 'bg-slate-900/[0.05] text-slate-600 border-slate-200/85'
                    }`}
                  >
                    {tid}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={curatedSites.length === 0}
              onClick={handleSave}
              className="glass-button-primary w-full py-3.5 text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45"
            >
              <Sparkles className="w-4 h-4" />
              {isTr ? 'Sergiyi Aç (+45 XP)' : 'Publish & Enter Hall (+45 XP)'}
            </button>

            {progress.curatedExhibitions.length > 0 && (
              <div className="pt-4 border-t border-slate-200/85 space-y-2">
                <p className="font-mono text-[11px] uppercase tracking-wider text-slate-500">
                  {isTr ? 'Kayıtlı Sergileriniz' : 'Saved Exhibitions'}
                </p>
                {progress.curatedExhibitions.slice(0, 4).map((ex) => (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => loadPreset(ex)}
                    className="w-full text-start px-3.5 py-2.5 rounded-2xl bg-slate-900/[0.05] hover:bg-slate-900/[0.05] border border-slate-200/85 flex items-center justify-between text-xs text-slate-800 cursor-pointer"
                  >
                    <span className="truncate font-medium">{ex.title}</span>
                    <span className="font-mono text-[11px] text-[#1D4ED8] shrink-0">{ex.locationSlugs.length} works</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Specimen Picker (max 6) */}
          <div className="lg:col-span-7 glass-panel rounded-[2rem] p-6 space-y-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono text-[#1D4ED8] uppercase">
                {isTr ? 'Koleksiyon Seçimi' : 'Select Works'} ({selectedSlugs.length}/6)
              </span>
              <span className="text-slate-500">0 duplicate selections allowed</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[540px] overflow-y-auto pe-1">
              {locations.slice(0, 36).map((loc) => {
                const picked = selectedSlugs.includes(loc.slug);
                return (
                  <button
                    key={loc.id}
                    type="button"
                    onClick={() => toggleSite(loc.slug)}
                    className={`rounded-2xl p-2.5 border text-start flex items-center gap-3 cursor-pointer transition-all ${
                      picked ? 'bg-sky-500/20 border-sky-300/50' : 'bg-slate-900/[0.05] border-slate-200/85 hover:bg-slate-900/[0.05]'
                    }`}
                  >
                    <EntityImage
                      src={loc.thumbnailUrl}
                      kind="monument"
                      alt={loc.localizedName}
                      seed={`curate-pick-${loc.id}`}
                      className="w-14 h-12 rounded-xl object-cover shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-[#0B1020] truncate">{loc.localizedName}</p>
                      <p className="text-[11px] text-slate-500 truncate">{loc.city}, {loc.country}</p>
                    </div>
                    {picked ? (
                      <Check className="w-4 h-4 text-emerald-700 shrink-0" />
                    ) : (
                      <Plus className="w-4 h-4 text-slate-500 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        /* Museum Institutional Gallery Walkthrough */
        <article className={`rounded-[2.5rem] border p-8 sm:p-12 space-y-10 transition-colors ${th.wall}`}>
          <div className={`pb-8 border-b ${th.border} space-y-4 max-w-3xl`}>
            <p className={`font-mono text-xs uppercase tracking-[0.2em] ${th.kicker}`}>
              HERITAGEAR EXHIBITION CATALOGUE · VOL. I
            </p>
            <h2 className={`font-display text-3xl sm:text-5xl font-semibold tracking-tight ${th.title}`}>
              {title}
            </h2>
            <p className={`text-sm sm:text-base leading-relaxed first-letter:text-4xl first-letter:font-bold first-letter:float-left first-letter:mr-2.5 ${th.body}`}>
              {curatorNote}
            </p>
            {savedNotice && (
              <p className="font-mono text-xs text-emerald-400">
                Exhibition saved to Field Passport (+45 XP)
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {curatedSites.map((site, idx) => (
              <div key={site.id} className={`border-b pb-6 space-y-3 ${th.border}`}>
                <div className="aspect-[4/3] w-full overflow-hidden rounded-2xl bg-black/20">
                  <EntityImage
                    src={site.thumbnailUrl}
                    kind="monument"
                    alt={site.localizedName}
                    seed={`exhibit-wall-${site.id}`}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="space-y-1">
                  <p className={`font-mono text-[11px] uppercase tracking-widest ${th.kicker}`}>
                    Fig. {idx + 1} · {site.accessionCode}
                  </p>
                  <h3 className={`font-display text-xl font-semibold ${th.title}`}>
                    {site.localizedName}
                  </h3>
                  <p className={`text-xs ${th.body}`}>
                    {site.city}, {site.country} · {site.constructionDateText}
                  </p>
                </div>
                <div className="flex items-center justify-between pt-2">
                  <Link
                    to={`/locations/${site.slug}`}
                    className={`text-xs font-medium inline-flex items-center gap-1 ${th.kicker}`}
                  >
                    Inspect <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => toggleSite(site.slug)}
                    aria-label="Remove from gallery"
                    className={`opacity-60 hover:opacity-100 cursor-pointer ${th.body}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </article>
      )}
    </div>
  );
}
