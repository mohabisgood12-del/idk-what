import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Compass,
  Landmark,
  Layers,
  MapPin,
  Search,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { PHOTOREALISTIC_MONUMENTS } from '../data/photorealisticMonuments.ts';
import { WEBSITE_CATEGORY_LABELS, WEBSITES_CATALOG } from '../data/websitesCatalog.ts';
import { api } from '../lib/api.ts';
import { useApp } from '../context/AuthContext.tsx';

interface SearchResultItem {
  id: string;
  label: string;
  sublabel: string;
  to: string;
  kind: 'monument' | 'topic' | 'place' | 'action';
}

const QUICK_DESTINATIONS: SearchResultItem[] = [
  { id: 'q-structures', label: '3D Structures & Exploded View', sublabel: 'Photorealistic orbits & layer breakdown', to: '/structures', kind: 'action' },
  { id: 'q-topics', label: 'All Atlas Topics', sublabel: 'Engineering, salons, pigments, scripts, trade & skies', to: '/topics', kind: 'action' },
  { id: 'q-learn', label: 'Academy', sublabel: 'Interactive architectural lessons & flashcards', to: '/learn', kind: 'action' },
  { id: 'q-games', label: 'Arcade', sublabel: 'Chronology, map pinpoint & daily quizzes', to: '/games', kind: 'action' },
  { id: 'q-assistant', label: 'AI Historian Guide', sublabel: 'Live-grounded answers with Surprise Me', to: '/assistant', kind: 'action' },
  { id: 'q-map', label: 'Interactive World Map', sublabel: 'Explore monuments & live stations globally', to: '/map', kind: 'action' },
];

export function CommandSearchModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { lang } = useApp();
  const isTr = lang === 'tr';
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState('');
  const [remoteLocations, setRemoteLocations] = useState<SearchResultItem[]>([]);
  const [searchingRemote, setSearchingRemote] = useState(false);

  // Global Cmd+K / Ctrl+K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (open) {
      window.setTimeout(() => inputRef.current?.focus(), 40);
    } else {
      setQuery('');
      setRemoteLocations([]);
    }
  }, [open]);

  // Debounced live atlas search
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setRemoteLocations([]);
      setSearchingRemote(false);
      return;
    }
    let active = true;
    setSearchingRemote(true);
    const timer = window.setTimeout(() => {
      api
        .listLocations({ lang })
        .then((res) => {
          if (!active) return;
          const lower = q.toLowerCase();
          const items: SearchResultItem[] = (res.items ?? [])
            .filter((loc) =>
              `${loc.localizedName} ${loc.officialName} ${loc.city} ${loc.country}`.toLowerCase().includes(lower),
            )
            .slice(0, 6)
            .map((loc) => ({
              id: `loc-${loc.id}`,
              label: loc.localizedName || loc.officialName,
              sublabel: `${loc.city}, ${loc.country} · ${loc.constructionDateText}`,
              to: `/locations/${loc.slug}`,
              kind: 'monument',
            }));
          setRemoteLocations(items);
        })
        .catch(() => {
          if (active) setRemoteLocations([]);
        })
        .finally(() => {
          if (active) setSearchingRemote(false);
        });
    }, 180);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query, lang]);

  const localResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return [
        ...PHOTOREALISTIC_MONUMENTS.map<SearchResultItem>((m) => ({
          id: `hero-${m.id}`,
          label: isTr ? m.nameTr : m.name,
          sublabel: `${m.city}, ${m.country} · ${m.year}`,
          to: `/locations/${m.slug}`,
          kind: 'monument',
        })),
        ...QUICK_DESTINATIONS,
      ];
    }

    const monumentMatches: SearchResultItem[] = PHOTOREALISTIC_MONUMENTS.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.nameTr.toLowerCase().includes(q) ||
        m.city.toLowerCase().includes(q) ||
        m.country.toLowerCase().includes(q),
    ).map((m) => ({
      id: `m-${m.id}`,
      label: isTr ? m.nameTr : m.name,
      sublabel: `${m.city}, ${m.country} · ${m.year}`,
      to: `/locations/${m.slug}`,
      kind: 'monument',
    }));

    const topicMatches: SearchResultItem[] = WEBSITES_CATALOG.filter(
      (w) =>
        w.title.toLowerCase().includes(q) ||
        w.tagline.toLowerCase().includes(q) ||
        w.atlasQuery.toLowerCase().includes(q),
    )
      .slice(0, 6)
      .map((w) => ({
        id: `t-${w.slug}`,
        label: w.title,
        sublabel: `${WEBSITE_CATEGORY_LABELS[w.category][isTr ? 'tr' : 'en']} · ${w.yearRange}`,
        to: `/subject/${w.slug}`,
        kind: 'topic',
      }));

    const navMatches = QUICK_DESTINATIONS.filter(
      (d) => d.label.toLowerCase().includes(q) || d.sublabel.toLowerCase().includes(q),
    );

    return [...monumentMatches, ...topicMatches, ...navMatches];
  }, [query, isTr]);

  const mergedResults = useMemo(() => {
    const seen = new Set<string>();
    const out: SearchResultItem[] = [];
    for (const item of [...localResults, ...remoteLocations]) {
      if (seen.has(item.to)) continue;
      seen.add(item.to);
      out.push(item);
    }
    return out.slice(0, 12);
  }, [localResults, remoteLocations]);

  const go = (to: string) => {
    onOpenChange(false);
    navigate(to);
  };

  const iconFor = (kind: SearchResultItem['kind']) => {
    if (kind === 'monument') return Landmark;
    if (kind === 'topic') return Layers;
    if (kind === 'place') return MapPin;
    return Compass;
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-slate-950/35 dark:bg-black/60 backdrop-blur-md" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed left-1/2 top-[12vh] z-50 w-[94vw] max-w-2xl -translate-x-1/2 rounded-[28px] bg-white/92 dark:bg-[#0C1222]/92 backdrop-blur-3xl border border-white/90 dark:border-white/15 shadow-[0_32px_90px_rgba(15,23,42,0.28)] overflow-hidden text-[#0B1020] dark:text-[#F4F7FB] focus:outline-none"
        >
          <DialogPrimitive.Title className="sr-only">Search HeritageAR</DialogPrimitive.Title>

          {/* Search Input Header */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (query.trim().length >= 2) go(`/research?q=${encodeURIComponent(query.trim())}`);
            }}
            className="flex items-center gap-3 px-5 py-4 border-b border-slate-200/80 dark:border-white/10"
          >
            <Search className="w-5 h-5 text-[#1D4ED8] dark:text-sky-400 shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                isTr
                  ? 'Anıt, konu, uygarlık veya soru ara...'
                  : 'Search monuments, topics, civilizations, or jump anywhere...'
              }
              className="flex-1 bg-transparent text-base font-medium text-[#0B1020] dark:text-white placeholder:text-slate-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              aria-label="Close search"
              className="w-8 h-8 rounded-full bg-slate-900/[0.06] dark:bg-white/10 hover:bg-slate-900/[0.12] dark:hover:bg-white/20 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </form>

          {/* Live Results */}
          <div className="max-h-[58vh] overflow-y-auto p-3 space-y-1">
            {query.trim().length >= 2 && (
              <>
                <button
                  type="button"
                  onClick={() => go(`/research?q=${encodeURIComponent(query.trim())}`)}
                  className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl hover:bg-[#1D4ED8]/8 dark:hover:bg-sky-500/15 transition-colors text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-[#1D4ED8]/12 dark:bg-sky-500/20 text-[#1D4ED8] dark:text-sky-300 flex items-center justify-center shrink-0">
                      <Search className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">
                        {isTr ? `"${query}" için derin araştırma` : `Full atlas search for "${query.trim()}"`}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {isTr ? 'Wikipedia, uygarlıklar ve haritalar' : 'Monuments, figures, civilizations & provinces'}
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={() => go(`/assistant?q=${encodeURIComponent(query.trim())}`)}
                  className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl hover:bg-amber-500/10 transition-colors text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                      <Sparkles className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">
                        {isTr ? `AI Rehbere sor: "${query}"` : `Ask AI Guide: "${query.trim()}"`}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {isTr ? 'Canlı web destekli yanıt ve XP' : 'Live-grounded answer + XP reward'}
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              </>
            )}

            <div className="px-3 pt-2 pb-1 text-[11px] font-semibold text-slate-400">
              {query.trim().length >= 2
                ? searchingRemote
                  ? 'Searching live atlas...'
                  : 'Matching pages'
                : 'Jump anywhere'}
            </div>

            {mergedResults.map((item) => {
              const Icon = iconFor(item.kind);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => go(item.to)}
                  className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl hover:bg-slate-900/[0.06] dark:hover:bg-white/10 transition-colors text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-slate-900/[0.05] dark:bg-white/10 text-[#1D4ED8] dark:text-sky-300 flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold truncate">{item.label}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {item.sublabel}
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-300 dark:text-slate-600 shrink-0" />
                </button>
              );
            })}
          </div>

          {/* Footer hints */}
          <div className="px-5 py-2.5 border-t border-slate-200/80 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03] flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Users className="w-3 h-3" />
              Press <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-white/10 border border-slate-200 dark:border-white/15 font-mono text-[10px]">Esc</kbd> to close
            </span>
            <span className="font-mono">⌘K / Ctrl+K</span>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
