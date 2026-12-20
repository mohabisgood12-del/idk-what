import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, CheckCircle2 } from 'lucide-react';
import type { QuestDTO, QuizDetailDTO, QuizResultDTO, QuizSummaryDTO } from '../../shared/contracts.ts';
import { api } from '../lib/api.ts';
import { useApp } from '../context/AuthContext.tsx';
import { UI_COPY } from '../lib/i18n.ts';
import { EntityImage, dedupeMediaUrls } from '../lib/domainArt.ts';
import {
  recordQuestStep,
  recordQuizCompletion,
  useExplorerProgress,
} from '../lib/learningProgress.ts';

export function QuestsQuizzesPage() {
  const { user, lang } = useApp();
  const isTr = lang === 'tr';
  const t = UI_COPY[lang];
  const progress = useExplorerProgress();

  const [quests, setQuests] = useState<QuestDTO[]>([]);
  const [quizzes, setQuizzes] = useState<QuizSummaryDTO[]>([]);
  const [activeQuiz, setActiveQuiz] = useState<QuizDetailDTO | null>(null);
  const [answers, setAnswers] = useState<number[]>([]);
  const [result, setResult] = useState<QuizResultDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);
  const [quizError, setQuizError] = useState<string | null>(null);
  const [quizEarnedXp, setQuizEarnedXp] = useState<number | null>(null);

  const loadAll = async () => {
    setLoading(true);
    setPageError(null);
    try {
      const [qRes, zRes] = await Promise.all([api.listQuests(), api.listQuizzes()]);
      const combined = dedupeMediaUrls([...qRes.quests, ...zRes.quizzes]);
      setQuests(combined.slice(0, qRes.quests.length) as QuestDTO[]);
      setQuizzes(combined.slice(qRes.quests.length) as QuizSummaryDTO[]);
    } catch (err) {
      setPageError(err instanceof Error ? err.message : t.searchFailed);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const handleCompleteStep = async (questId: string, stepIndex: number, totalSteps: number) => {
    setPageError(null);
    recordQuestStep(questId, stepIndex, totalSteps);
    if (!user) return;
    try {
      await api.advanceQuest(questId, stepIndex);
      const updated = await api.listQuests();
      setQuests(updated.quests);
    } catch (err) {
      setPageError(err instanceof Error ? err.message : t.searchFailed);
    }
  };

  const openQuiz = async (id: string) => {
    setQuizError(null);
    setResult(null);
    setQuizEarnedXp(null);
    try {
      const q = await api.getQuiz(id);
      setActiveQuiz(q);
      setAnswers(new Array(q.questions.length).fill(-1));
    } catch (err) {
      setQuizError(err instanceof Error ? err.message : t.searchFailed);
    }
  };

  const handleSubmitQuiz = async () => {
    if (!activeQuiz) return;
    if (answers.some((a) => a < 0)) {
      setQuizError(t.answerAllQuestions);
      return;
    }
    setQuizError(null);
    try {
      const res = await api.submitQuiz(activeQuiz.id, answers);
      setResult(res);
      const { earnedXp } = recordQuizCompletion(activeQuiz.id, res.score, res.total);
      setQuizEarnedXp(earnedXp);
    } catch (err) {
      setQuizError(err instanceof Error ? err.message : t.searchFailed);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-10 space-y-14">
      <div className="border-b border-slate-200/85 pb-6 space-y-2 max-w-2xl">
        <p className="text-xs tracking-wide text-[#1D4ED8]">{t.navQuests}</p>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#0B1020]">
          {t.questsTitle}
        </h1>
        <p className="text-[15px] text-slate-600">
          {t.questsSubtitle}
        </p>
      </div>

      {pageError && (
        <div className="glass-panel rounded-2xl p-4 border border-red-400/30 text-sm text-red-200 flex items-center justify-between gap-4">
          <span>{pageError}</span>
          <button type="button" onClick={loadAll} className="text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer">
            {t.refresh}
          </button>
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-600">{t.loadingRoutes}</div>
      ) : (
        <>
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {quests.map((quest) => {
              const done = quest.progress.completedSteps.length;
              const total = quest.steps.length;
              return (
                <div key={quest.id} className="glass-card rounded-3xl overflow-hidden flex flex-col">
                  <div className="aspect-[16/6] w-full overflow-hidden bg-white/75 border-b border-slate-200/85">
                    <EntityImage src={quest.thumbnailUrl} kind="monument" alt={quest.title} seed={`quest-${quest.id}`} className="w-full h-full object-cover" />
                  </div>
                  <div className="p-6 flex flex-col gap-5">
                    <div className="flex items-baseline justify-between gap-4">
                      <div>
                        <p className="text-xs text-slate-600 tabular-nums">
                          {quest.difficulty} · {quest.estimatedMinutes} min · {done}/{total} stops completed
                        </p>
                        <h2 className="font-display text-2xl font-semibold text-[#0B1020] mt-1">{quest.title}</h2>
                      </div>
                      {quest.progress.status === 'COMPLETED' && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 whitespace-nowrap shrink-0">
                          <CheckCircle2 className="w-4 h-4" /> {t.completed}
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-slate-800 leading-relaxed">{quest.description}</p>
                    <div className="divide-y divide-slate-200/80 border-t border-slate-200/85">
                      {quest.steps.map((step, idx) => {
                        const completed =
                          quest.progress.completedSteps.includes(idx) ||
                          progress.completedQuestStepKeys.includes(`${quest.id}:${idx}`);
                        return (
                          <div key={idx} className="py-3 flex items-start justify-between gap-4">
                            <div className="space-y-0.5">
                              <p className={`text-sm font-medium ${completed ? 'text-slate-500 line-through' : 'text-[#0B1020]'}`}>
                                {idx + 1}. {step.title}
                              </p>
                              <p className="text-xs text-slate-600">{step.description}</p>
                              {step.locationSlug && (
                                <Link
                                  to={`/locations/${step.locationSlug}`}
                                  className="inline-block text-xs text-[#1D4ED8] hover:underline pt-0.5"
                                >
                                  {t.viewSiteDossier}
                                </Link>
                              )}
                            </div>
                            <button
                              type="button"
                              disabled={completed}
                              onClick={() => handleCompleteStep(quest.id, idx, quest.steps.length)}
                              className={`px-3 py-1.5 text-xs font-semibold rounded-xl border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                                completed
                                  ? 'bg-white/[0.05] text-slate-600 border-slate-200/85 cursor-default'
                                  : 'bg-sky-500/15 text-blue-700 border-sky-400/40 hover:bg-sky-500/25'
                              }`}
                            >
                              {completed ? (
                                <span className="inline-flex items-center gap-1">
                                  <Check className="w-3.5 h-3.5" /> {t.done}
                                </span>
                              ) : (
                                <span>{t.markStop} (+20 XP)</span>
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                    <p className="text-xs text-slate-600">{t.reward}: {quest.reward}</p>
                  </div>
                </div>
              );
            })}
          </section>

          <section className="space-y-6 pt-6 border-t border-slate-200/85">
            <div>
              <h2 className="font-display text-3xl font-semibold text-[#0B1020]">{t.quizzesTitle}</h2>
              <p className="text-sm text-slate-600 mt-1">
                {t.quizzesSubtitle}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {quizzes.map((qz) => (
                <button
                  key={qz.id}
                  type="button"
                  onClick={() => openQuiz(qz.id)}
                  className={`group text-left glass-card rounded-3xl overflow-hidden transition-colors cursor-pointer ${
                    activeQuiz?.id === qz.id
                      ? 'border-sky-400/60'
                      : 'border-slate-200/85 hover:border-sky-400/60'
                  }`}
                >
                  <div className="aspect-[16/8] w-full overflow-hidden bg-white/75 border-b border-slate-200/85">
                    <EntityImage src={qz.thumbnailUrl} kind="era" alt={qz.title} seed={`quiz-${qz.id}`} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
                  </div>
                  <div className="p-5">
                    <p className="text-xs font-mono text-[#1D4ED8] tabular-nums">{qz.questionCount} questions</p>
                    <h3 className="font-display text-xl font-semibold text-[#0B1020] mt-1">{qz.title}</h3>
                    <p className="text-xs text-slate-600 mt-2 leading-relaxed">{qz.description}</p>
                  </div>
                </button>
              ))}
            </div>

            {activeQuiz && (
              <div className="bg-white/[0.06] backdrop-blur-xl border border-slate-200/85 rounded-xl p-6 space-y-6">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200/85 pb-4">
                  <h3 className="font-display text-2xl font-semibold text-[#0B1020]">{activeQuiz.title}</h3>
                  {result && (
                    <div className="flex flex-wrap items-center gap-3 font-mono text-sm tabular-nums">
                      <span className="font-semibold text-[#1D4ED8]">
                        {isTr ? 'Skor' : 'Score'}: {result.score} / {result.total}
                      </span>
                      {quizEarnedXp !== null && (
                        <span className="px-3 py-1 rounded-full bg-amber-400/15 border border-amber-300/40 text-amber-800 text-xs font-semibold">
                          +{quizEarnedXp} XP
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="space-y-6">
                  {activeQuiz.questions.map((q, qi) => {
                    const reviewItem = result?.review.find((r) => r.questionId === q.id);
                    return (
                      <div key={q.id} className="space-y-3">
                        <p className="text-sm font-semibold text-[#0B1020]">
                          {qi + 1}. {q.question}
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {q.options.map((opt, oi) => {
                            const selected = answers[qi] === oi;
                            let style = 'bg-white/[0.05] border-slate-200/85 text-[#0B1020] hover:border-sky-400/60';
                            if (reviewItem) {
                              if (oi === reviewItem.correctIndex) {
                                style = 'bg-emerald-500/15 border-emerald-400/40 text-emerald-800';
                              } else if (selected && !reviewItem.correct) {
                                style = 'bg-red-500/15 border-red-400/40 text-red-200';
                              }
                            } else if (selected) {
                              style = 'bg-sky-400 border-sky-300 text-[#0B1220] font-semibold';
                            }
                            return (
                              <button
                                key={oi}
                                type="button"
                                disabled={Boolean(result)}
                                onClick={() =>
                                  setAnswers((prev) => {
                                    const next = [...prev];
                                    next[qi] = oi;
                                    return next;
                                  })
                                }
                                className={`text-left px-4 py-2.5 text-sm border rounded-xl transition-colors cursor-pointer disabled:cursor-default ${style}`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                        {reviewItem && (
                          <p className="text-xs text-slate-800 pt-1">
                            {reviewItem.correct ? 'Correct — ' : 'Review — '}
                            {reviewItem.explanation}{' '}
                            {reviewItem.sourceUrl && (
                              <a
                                href={reviewItem.sourceUrl}
                                target="_blank"
                                rel="noreferrer noopener"
                                className="text-[#1D4ED8] hover:underline"
                              >
                                [{reviewItem.sourceLabel}]
                              </a>
                            )}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>

                {quizError && <p className="text-xs text-red-200">{quizError}</p>}

                {!result && (
                  <button
                    type="button"
                    onClick={handleSubmitQuiz}
                    className="px-5 py-2.5 bg-slate-900/[0.05] text-[#FFFFFF] text-sm font-semibold rounded-xl hover:bg-sky-500/80 cursor-pointer transition-colors"
                  >
                    Submit answers
                  </button>
                )}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
