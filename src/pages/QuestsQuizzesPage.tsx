import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, CheckCircle2 } from 'lucide-react';
import type { QuestDTO, QuizDetailDTO, QuizResultDTO, QuizSummaryDTO } from '../../shared/contracts.ts';
import { api } from '../lib/api.ts';
import { useApp } from '../context/AuthContext.tsx';
import { UI_COPY } from '../lib/i18n.ts';

export function QuestsQuizzesPage() {
  const { user, lang } = useApp();
  const t = UI_COPY[lang];
  const navigate = useNavigate();

  const [quests, setQuests] = useState<QuestDTO[]>([]);
  const [quizzes, setQuizzes] = useState<QuizSummaryDTO[]>([]);
  const [activeQuiz, setActiveQuiz] = useState<QuizDetailDTO | null>(null);
  const [answers, setAnswers] = useState<number[]>([]);
  const [result, setResult] = useState<QuizResultDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);
  const [quizError, setQuizError] = useState<string | null>(null);

  const loadAll = async () => {
    setLoading(true);
    setPageError(null);
    try {
      const [qRes, zRes] = await Promise.all([api.listQuests(), api.listQuizzes()]);
      setQuests(qRes.quests);
      setQuizzes(zRes.quizzes);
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

  const handleCompleteStep = async (questId: string, stepIndex: number) => {
    if (!user) {
      navigate('/auth');
      return;
    }
    setPageError(null);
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
    } catch (err) {
      setQuizError(err instanceof Error ? err.message : t.searchFailed);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-10 space-y-14">
      <div className="border-b border-white/12 pb-6 space-y-2 max-w-2xl">
        <p className="text-xs tracking-wide text-sky-300">{t.navQuests}</p>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold text-slate-100">
          {t.questsTitle}
        </h1>
        <p className="text-[15px] text-slate-300">
          {t.questsSubtitle}
        </p>
      </div>

      {pageError && (
        <div className="glass-panel rounded-2xl p-4 border border-red-400/30 text-sm text-red-200 flex items-center justify-between gap-4">
          <span>{pageError}</span>
          <button type="button" onClick={loadAll} className="text-xs font-semibold text-sky-300 hover:underline cursor-pointer">
            {t.refresh}
          </button>
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-300">{t.loadingRoutes}</div>
      ) : (
        <>
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {quests.map((quest) => {
              const done = quest.progress.completedSteps.length;
              const total = quest.steps.length;
              return (
                <div key={quest.id} className="bg-white/[0.06] backdrop-blur-xl border border-white/12 rounded-xl p-6 flex flex-col gap-5">
                  <div className="flex items-baseline justify-between gap-4">
                    <div>
                      <p className="text-xs text-slate-300 tabular-nums">
                        {quest.difficulty} · {quest.estimatedMinutes} min · {done}/{total} stops completed
                      </p>
                      <h2 className="font-display text-2xl font-semibold text-slate-100 mt-1">{quest.title}</h2>
                    </div>
                    {quest.progress.status === 'COMPLETED' && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-300 whitespace-nowrap shrink-0">
                        <CheckCircle2 className="w-4 h-4" /> {t.completed}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-slate-200 leading-relaxed">{quest.description}</p>
                  <div className="divide-y divide-white/10 border-t border-white/12">
                    {quest.steps.map((step, idx) => {
                      const completed = quest.progress.completedSteps.includes(idx);
                      return (
                        <div key={idx} className="py-3 flex items-start justify-between gap-4">
                          <div className="space-y-0.5">
                            <p className={`text-sm font-medium ${completed ? 'text-slate-400 line-through' : 'text-slate-100'}`}>
                              {idx + 1}. {step.title}
                            </p>
                            <p className="text-xs text-slate-300">{step.description}</p>
                            {step.locationSlug && (
                              <Link
                                to={`/locations/${step.locationSlug}`}
                                className="inline-block text-xs text-sky-300 hover:underline pt-0.5"
                              >
                                {t.viewSiteDossier}
                              </Link>
                            )}
                          </div>
                          <button
                            type="button"
                            disabled={completed}
                            onClick={() => handleCompleteStep(quest.id, idx)}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-xl border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                              completed
                                ? 'bg-white/[0.05] text-slate-300 border-white/12 cursor-default'
                                : 'bg-sky-500/15 text-sky-200 border-sky-400/40 hover:bg-sky-500/25'
                            }`}
                          >
                            {completed ? (
                              <span className="inline-flex items-center gap-1">
                                <Check className="w-3.5 h-3.5" /> {t.done}
                              </span>
                            ) : user ? (
                              t.markStop
                            ) : (
                              t.signIn
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                  <p className="text-xs text-slate-300">{t.reward}: {quest.reward}</p>
                </div>
              );
            })}
          </section>

          <section className="space-y-6 pt-6 border-t border-white/12">
            <div>
              <h2 className="font-display text-3xl font-semibold text-slate-100">{t.quizzesTitle}</h2>
              <p className="text-sm text-slate-300 mt-1">
                {t.quizzesSubtitle}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {quizzes.map((qz) => (
                <button
                  key={qz.id}
                  type="button"
                  onClick={() => openQuiz(qz.id)}
                  className={`text-left p-5 bg-white/[0.06] backdrop-blur-xl border rounded-xl transition-colors cursor-pointer ${
                    activeQuiz?.id === qz.id
                      ? 'border-sky-400/60'
                      : 'border-white/12 hover:border-sky-400/60'
                  }`}
                >
                  <p className="text-xs font-mono text-sky-300 tabular-nums">{qz.questionCount} questions</p>
                  <h3 className="font-display text-xl font-semibold text-slate-100 mt-1">{qz.title}</h3>
                  <p className="text-xs text-slate-300 mt-2 leading-relaxed">{qz.description}</p>
                </button>
              ))}
            </div>

            {activeQuiz && (
              <div className="bg-white/[0.06] backdrop-blur-xl border border-white/12 rounded-xl p-6 space-y-6">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/12 pb-4">
                  <h3 className="font-display text-2xl font-semibold text-slate-100">{activeQuiz.title}</h3>
                  {result && (
                    <p className="font-mono text-sm font-semibold text-sky-300 tabular-nums">
                      Score: {result.score} / {result.total}
                    </p>
                  )}
                </div>

                <div className="space-y-6">
                  {activeQuiz.questions.map((q, qi) => {
                    const reviewItem = result?.review.find((r) => r.questionId === q.id);
                    return (
                      <div key={q.id} className="space-y-3">
                        <p className="text-sm font-semibold text-slate-100">
                          {qi + 1}. {q.question}
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {q.options.map((opt, oi) => {
                            const selected = answers[qi] === oi;
                            let style = 'bg-white/[0.05] border-white/12 text-slate-100 hover:border-sky-400/60';
                            if (reviewItem) {
                              if (oi === reviewItem.correctIndex) {
                                style = 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200';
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
                          <p className="text-xs text-slate-200 pt-1">
                            {reviewItem.correct ? 'Correct — ' : 'Review — '}
                            {reviewItem.explanation}{' '}
                            {reviewItem.sourceUrl && (
                              <a
                                href={reviewItem.sourceUrl}
                                target="_blank"
                                rel="noreferrer noopener"
                                className="text-sky-300 hover:underline"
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
                    className="px-5 py-2.5 bg-white/15 text-[#FFFFFF] text-sm font-semibold rounded-xl hover:bg-sky-500/80 cursor-pointer transition-colors"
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
