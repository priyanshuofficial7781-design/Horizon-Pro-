import React, { useMemo, useState } from 'react';
import { CheckCircle2, ExternalLink, RotateCcw, ShieldCheck } from 'lucide-react';
import { useHorizon } from '../context/HorizonContext';
import { CYBERSECURITY_TOPICS, CyberTopicTemplate } from '../data/roadmaps';
import { ProgressStatus } from '../types/horizon';
import { getTodayIsoDate } from '../lib/validators';
import { AnimatedProgressRing } from '../components/ui/HorizonMotion';

export const CybersecurityModule: React.FC = () => {
  const { user, preferences, cyberProgress, createItem, updateItem, recordPracticeAttempt, awardXp, metrics, pushToast } = useHorizon();

  const [selectedTopicKey, setSelectedTopicKey] = useState(CYBERSECURITY_TOPICS[0].topicKey);
  const [journalDraft, setJournalDraft] = useState('');
  const [journalLoadedKey, setJournalLoadedKey] = useState<string | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);

  const progressMap = useMemo(() => {
    const m = new Map<string, (typeof cyberProgress)[number]>();
    cyberProgress.forEach((p) => m.set(p.topicKey, p));
    return m;
  }, [cyberProgress]);

  const activeTopic = useMemo(
    () => CYBERSECURITY_TOPICS.find((t) => t.topicKey === selectedTopicKey) || CYBERSECURITY_TOPICS[0],
    [selectedTopicKey]
  );

  const activeRecord = progressMap.get(activeTopic.topicKey);

  if (journalLoadedKey !== activeTopic.topicKey) {
    setJournalLoadedKey(activeTopic.topicKey);
    setJournalDraft(activeRecord?.labJournal || '');
    setQuizAnswers({});
    setQuizSubmitted(false);
  }

  const upsertCyber = async (
    tpl: CyberTopicTemplate,
    patch: Partial<{
      status: ProgressStatus;
      labJournal: string;
      quizScore: number;
      quizAttempts: number;
      needsRevision: boolean;
    }>
  ) => {
    if (!user) return;
    const existing = progressMap.get(tpl.topicKey);
    const docId = `${user.uid}_${tpl.topicKey}`;

    if (!existing) {
      await createItem('cybersecurityProgress', docId, {
        topicKey: tpl.topicKey,
        title: tpl.title,
        status: patch.status ?? 'in_progress',
        labJournal: (patch.labJournal ?? '').slice(0, 1500),
        quizScore: patch.quizScore ?? 0,
        quizAttempts: patch.quizAttempts ?? 0,
        needsRevision: patch.needsRevision ?? false,
      });
    } else {
      await updateItem('cybersecurityProgress', existing.id, {
        status: patch.status ?? existing.status,
        labJournal: (patch.labJournal ?? existing.labJournal ?? '').slice(0, 1500),
        quizScore: patch.quizScore ?? existing.quizScore,
        quizAttempts: patch.quizAttempts ?? existing.quizAttempts,
        needsRevision: patch.needsRevision ?? existing.needsRevision,
      });
    }
  };

  const handleQuizSubmit = async () => {
    const total = activeTopic.quiz.length;
    let correct = 0;
    for (let idx = 0; idx < activeTopic.quiz.length; idx++) {
      const q = activeTopic.quiz[idx];
      const chosenIdx = quizAnswers[idx];
      const isRight = chosenIdx === q.correctIndex;
      if (isRight) correct += 1;

      await recordPracticeAttempt({
        sourceActivity: 'cyber_quiz',
        subject: 'Cybersecurity',
        topicKey: activeTopic.topicKey,
        topicTitle: activeTopic.title,
        question: q.question,
        submittedAnswer: typeof chosenIdx === 'number' ? q.options[chosenIdx] || 'Unanswered' : 'Unanswered',
        correctAnswer: q.options[q.correctIndex] || '',
        explanation: q.explanation,
        isCorrect: isRight,
      });
    }
    const score = Math.round((correct / total) * 100);
    setQuizSubmitted(true);
    await upsertCyber(activeTopic, {
      quizScore: score,
      quizAttempts: (activeRecord?.quizAttempts || 0) + 1,
      status: activeRecord?.status === 'completed' ? 'completed' : 'in_progress',
    });
    const today = getTodayIsoDate();
    await awardXp(
      `cyber_${activeTopic.topicKey}_${today}`,
      'cyber',
      Math.max(10, Math.round(score * 0.25)),
      `Completed Cybersecurity quiz: ${activeTopic.title} (${score}%)`
    );
    pushToast(`Quiz recorded: ${score}%. Missed items saved to Mistake Notebook.`, 'success');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            Cybersecurity Learning
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Authorized, defensive, and legal educational security concepts, practical journals, and quizzes.
          </p>
        </div>
        <div className="glass-panel-subtle px-3.5 py-1.5 rounded-full text-xs font-mono-num flex items-center gap-2.5">
          <AnimatedProgressRing
            percent={metrics.cyberProgressPercent}
            size={28}
            strokeWidth={3.5}
            color="#38BDF8"
            reducedMotion={preferences.reducedMotion}
          />
          <span>Overall Progress: {metrics.cyberProgressPercent}%</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Topic Roadmap */}
        <div className="lg:col-span-4 space-y-2.5">
          {CYBERSECURITY_TOPICS.map((t, idx) => {
            const rec = progressMap.get(t.topicKey);
            const selected = t.topicKey === activeTopic.topicKey;
            const status = rec?.status ?? 'not_started';

            return (
              <button
                key={t.topicKey}
                type="button"
                onClick={() => setSelectedTopicKey(t.topicKey)}
                className={`w-full text-left p-4 rounded-2xl transition-colors border ${
                  selected
                    ? 'glass-panel border-violet-500/60'
                    : 'glass-panel-subtle border-transparent hover:border-violet-500/30'
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono-num text-violet-600 dark:text-cyan-400">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span className="text-slate-500 dark:text-slate-400">
                    {status === 'completed' ? 'Completed' : status === 'in_progress' ? 'In Progress' : 'Not Started'}
                  </span>
                </div>
                <p className="font-display text-sm font-semibold text-slate-900 dark:text-white mt-1">
                  {t.title}
                </p>
                {rec && rec.quizAttempts > 0 && (
                  <p className="font-mono-num text-[11px] text-emerald-600 dark:text-emerald-400 mt-1">
                    Best/Last Quiz: {rec.quizScore}%
                  </p>
                )}
              </button>
            );
          })}
        </div>

        {/* Right Detail Workspace */}
        <div className="lg:col-span-8 space-y-5">
          <div className="glass-panel glass-panel-glow rounded-3xl p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs text-cyan-600 dark:text-cyan-400 font-medium">
                  <ShieldCheck className="w-4 h-4" />
                  Authorized Defensive Study
                </div>
                <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
                  {activeTopic.title}
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => upsertCyber(activeTopic, { needsRevision: !activeRecord?.needsRevision })}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium glass-panel-subtle ${
                    activeRecord?.needsRevision ? 'text-cyan-500 border-cyan-500/40' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {activeRecord?.needsRevision ? 'In Revision' : 'Mark Revision'}
                </button>
                <select
                  value={activeRecord?.status ?? 'not_started'}
                  onChange={(e) => upsertCyber(activeTopic, { status: e.target.value as ProgressStatus })}
                  aria-label="Topic status"
                  className="px-3 py-1.5 rounded-xl bg-white/70 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-xs font-medium"
                >
                  <option value="not_started">Not Started</option>
                  <option value="in_progress">In Progress</option>
                  <option value="completed">Completed</option>
                </select>
              </div>
            </div>

            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{activeTopic.summary}</p>

            <div className="p-4 rounded-xl glass-panel-subtle space-y-1">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Safe Local Practice Exercise
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300">{activeTopic.educationalLabIdea}</p>
            </div>

            {activeTopic.resources.length > 0 && (
              <div className="flex flex-wrap gap-3 pt-1">
                {activeTopic.resources.map((res) => (
                  <a
                    key={res.url}
                    href={res.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs text-violet-600 dark:text-violet-400 hover:underline"
                  >
                    {res.label}
                    <ExternalLink className="w-3 h-3" />
                  </a>
                ))}
              </div>
            )}
          </div>

          {/* Practical Learning Journal */}
          <div className="glass-panel glass-panel-glow rounded-3xl p-6 space-y-3">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Practical Learning Journal &amp; Notes
            </h3>
            <textarea
              rows={4}
              value={journalDraft}
              onChange={(e) => setJournalDraft(e.target.value)}
              placeholder="Document commands practiced in your local VM, key concepts, or defensive takeaways..."
              maxLength={1500}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm"
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={async () => {
                  await upsertCyber(activeTopic, { labJournal: journalDraft });
                  pushToast('Security journal saved.', 'success');
                }}
                className="btn-cosmic-primary px-5 py-2 rounded-full text-xs font-medium"
              >
                Save Journal
              </button>
            </div>
          </div>

          {/* Concept Self-Check Quiz */}
          <div className="glass-panel glass-panel-glow rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Knowledge Check Quiz
              </h3>
              {activeRecord && activeRecord.quizAttempts > 0 && (
                <span className="font-mono-num text-xs text-slate-500 dark:text-slate-400">
                  Last Score: {activeRecord.quizScore}% · Attempts: {activeRecord.quizAttempts}
                </span>
              )}
            </div>

            <div className="space-y-4">
              {activeTopic.quiz.map((q, qIdx) => (
                <div key={q.question} className="space-y-2">
                  <p className="text-sm font-medium text-slate-900 dark:text-white">
                    {qIdx + 1}. {q.question}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {q.options.map((opt, oIdx) => {
                      const chosen = quizAnswers[qIdx] === oIdx;
                      const isCorrect = oIdx === q.correctIndex;
                      let stateClass = 'glass-panel-subtle hover:border-violet-500/40';
                      if (quizSubmitted) {
                        if (isCorrect) stateClass = 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-200';
                        else if (chosen) stateClass = 'border-rose-500 bg-rose-500/15 text-rose-700 dark:text-rose-200';
                      } else if (chosen) {
                        stateClass = 'border-violet-500 bg-violet-600/20 text-slate-900 dark:text-white';
                      }

                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => !quizSubmitted && setQuizAnswers((prev) => ({ ...prev, [qIdx]: oIdx }))}
                          className={`px-3.5 py-2 rounded-xl border text-left text-xs transition-colors ${stateClass}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {quizSubmitted && (
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      <CheckCircle2 className="w-3.5 h-3.5 inline mr-1 text-emerald-500" />
                      {q.explanation}
                    </p>
                  )}
                </div>
              ))}
            </div>

            <div className="flex items-center gap-3 pt-1">
              {!quizSubmitted ? (
                <button
                  type="button"
                  disabled={Object.keys(quizAnswers).length < activeTopic.quiz.length}
                  onClick={handleQuizSubmit}
                  className="btn-cosmic-primary px-5 py-2 rounded-full disabled:opacity-45 text-xs font-medium"
                >
                  Submit Quiz
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setQuizAnswers({});
                    setQuizSubmitted(false);
                  }}
                  className="px-4 py-2 rounded-xl glass-panel-subtle text-xs font-medium"
                >
                  Retake Quiz
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
