import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Clock, Hourglass, Landmark, Users } from 'lucide-react';
import {
  api,
  type ChronosCivilizationDTO,
  type ChronosEpochDTO,
  type ChronosFigureDTO,
} from '../lib/api.ts';
import { useApp } from '../context/AuthContext.tsx';
import { UI_COPY, formatNumber, formatRegionLabel, formatYear } from '../lib/i18n.ts';
import { EXTRA_COPY } from '../lib/extraCopy.ts';
import { SearchLoadingScreen } from '../components/SearchLoadingScreen.tsx';
import { EntityImage, dedupeMediaUrls } from '../lib/domainArt.ts';

type EnrichedEpoch = ChronosEpochDTO & {
  figuresCount: number;
  civilizationsCount: number;
  monumentsCount: number;
};

export function ErasPage() {
  const { lang } = useApp();
  const isTr = lang === 'tr';
  const t = UI_COPY[lang];
  const extra = EXTRA_COPY[lang];

  const [epochs, setEpochs] = useState<EnrichedEpoch[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [figures, setFigures] = useState<ChronosFigureDTO[]>([]);
  const [civs, setCivs] = useState<ChronosCivilizationDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    api
      .atlasEpochs()
      .then((res) => {
        if (!alive) return;
        setEpochs(dedupeMediaUrls(res.epochs));
        if (res.epochs.length > 0 && !selectedId) {
          setSelectedId(res.epochs[0].id);
        }
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [selectedId]);

  useEffect(() => {
    if (!selectedId) return;
    let alive = true;
    setDetailLoading(true);
    Promise.all([
      api.chronosFigures({ epoch: selectedId, limit: 12 }),
      api.chronosCivilizations({ epoch: selectedId, limit: 12 }),
    ])
      .then(([figRes, civRes]) => {
        if (!alive) return;
        setFigures(dedupeMediaUrls(figRes.items));
        setCivs(dedupeMediaUrls(civRes.items));
      })
      .catch(() => {
        if (alive) {
          setFigures([]);
          setCivs([]);
        }
      })
      .finally(() => {
        if (alive) setDetailLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [selectedId]);

  const activeEpoch = epochs.find((e) => e.id === selectedId) ?? null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 space-y-8 pb-8">
      <header className="glass-panel rounded-[2rem] p-6 sm:p-9 space-y-3">
        <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#1D4ED8] inline-flex items-center gap-1.5">
          <Hourglass className="w-3.5 h-3.5" />
          {extra.navEras}
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#0B1020] tracking-tight">
          {extra.erasTitle}
        </h1>
        <p className="text-sm text-slate-600 max-w-2xl leading-relaxed">{extra.erasDeck}</p>
      </header>

      {loading && <SearchLoadingScreen compact />}

      {!loading && epochs.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {epochs.map((ep) => {
            const active = ep.id === selectedId;
            return (
              <button
                key={ep.id}
                type="button"
                onClick={() => setSelectedId(ep.id)}
                className={`group text-start rounded-3xl overflow-hidden transition-all cursor-pointer border ${
                  active
                    ? 'glass-panel border-sky-300/45 bg-slate-900/[0.05]'
                    : 'glass-card border-slate-200/85 hover:border-slate-200/85'
                }`}
              >
                <div className="aspect-[16/8] w-full overflow-hidden bg-white/75 border-b border-slate-200/85">
                  <EntityImage
                    src={ep.thumbnailUrl}
                    kind="era"
                    alt={isTr ? ep.labelTr : ep.labelEn}
                    seed={`epoch-${ep.id}`}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                  />
                </div>
                <div className="p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-[#1D4ED8] tabular-nums">
                      {formatYear(ep.startYear, lang)} – {formatYear(ep.endYear, lang)}
                    </span>
                  </div>
                  <h2 className="font-display text-xl font-semibold text-[#0B1020]">
                    {isTr ? ep.labelTr : ep.labelEn}
                  </h2>
                  <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                    {isTr ? ep.summaryTr : ep.summaryEn}
                  </p>
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200/85 font-mono text-[11px] tabular-nums">
                    <div>
                      <p className="text-[#0B1020] font-semibold">{formatNumber(ep.figuresCount, lang)}</p>
                      <p className="text-slate-500 truncate">{extra.figuresLabel}</p>
                    </div>
                    <div>
                      <p className="text-[#0B1020] font-semibold">{formatNumber(ep.civilizationsCount, lang)}</p>
                      <p className="text-slate-500 truncate">{extra.civilizationsLabel}</p>
                    </div>
                    <div>
                      <p className="text-[#0B1020] font-semibold">{formatNumber(ep.monumentsCount, lang)}</p>
                      <p className="text-slate-500 truncate">{extra.monumentsLabel}</p>
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {activeEpoch && (
        <section className="glass-panel rounded-[2rem] p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200/85 pb-4">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#0B1020]">
                {isTr ? activeEpoch.labelTr : activeEpoch.labelEn}
              </h2>
              <p className="text-xs text-slate-600 mt-1">
                {isTr ? activeEpoch.summaryTr : activeEpoch.summaryEn}
              </p>
            </div>
            <Link
              to={`/timeline`}
              className="glass-button-primary inline-flex items-center gap-2 px-4 py-2 rounded-2xl text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <Clock className="w-3.5 h-3.5" />
              {extra.openInTimeline}
            </Link>
          </div>

          {detailLoading ? (
            <SearchLoadingScreen compact />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-lg font-semibold text-[#0B1020] inline-flex items-center gap-2">
                    <Users className="w-4 h-4 text-amber-700" />
                    {extra.figuresLabel}
                  </h3>
                  <Link to="/figures" className="text-xs text-[#1D4ED8] hover:text-[#0B1020] inline-flex items-center gap-1">
                    {t.all} <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
                <div className="space-y-2">
                  {figures.map((fig) => (
                    <Link
                      key={fig.id}
                      to={`/research?q=${encodeURIComponent(fig.name)}`}
                      className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-slate-900/[0.05] hover:bg-slate-900/[0.05] border border-slate-200/85 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <EntityImage
                          src={fig.thumbnailUrl}
                          kind="figure"
                          alt={fig.name}
                          seed={`era-fig-${fig.id}`}
                          className="w-11 h-11 rounded-full object-cover shrink-0 border border-slate-200/85"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#0B1020] truncate">{fig.name}</p>
                          <p className="text-xs text-slate-500 truncate">
                            {fig.role} · {formatRegionLabel(fig.region, lang)}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono text-[11px] text-slate-600 tabular-nums shrink-0">
                        {formatYear(fig.birthYear, lang)}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-lg font-semibold text-[#0B1020] inline-flex items-center gap-2">
                    <Landmark className="w-4 h-4 text-emerald-700" />
                    {extra.civilizationsLabel}
                  </h3>
                  <Link to="/civilizations" className="text-xs text-[#1D4ED8] hover:text-[#0B1020] inline-flex items-center gap-1">
                    {t.all} <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
                <div className="space-y-2">
                  {civs.map((civ) => (
                    <Link
                      key={civ.id}
                      to={`/research?q=${encodeURIComponent(civ.name)}`}
                      className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-slate-900/[0.05] hover:bg-slate-900/[0.05] border border-slate-200/85 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <EntityImage
                          src={civ.thumbnailUrl}
                          kind="civilization"
                          alt={civ.name}
                          seed={`era-civ-${civ.id}`}
                          className="w-11 h-11 rounded-xl object-cover shrink-0 border border-slate-200/85"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#0B1020] truncate">{civ.name}</p>
                          <p className="text-xs text-slate-500 truncate">
                            {civ.capital ? `${civ.capital} · ` : ''}
                            {formatRegionLabel(civ.region, lang)}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono text-[11px] text-slate-600 tabular-nums shrink-0">
                        {formatYear(civ.startYear, lang)}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
