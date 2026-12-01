import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BrainCircuit,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Sparkles,
  WifiOff,
} from 'lucide-react';
import { AiInsightSummary, AppModuleId } from '../types/horizon';
import { useHorizon } from '../context/HorizonContext';
import { buildMetricsSummaryForInsights } from '../lib/aiContextBuilder';

interface HolographicInsightsPanelProps {
  focusArea?: 'overall' | 'analytics';
  onNavigate: (tab: AppModuleId) => void;
}

export const HolographicInsightsPanel: React.FC<HolographicInsightsPanelProps> = ({
  focusArea = 'overall',
  onNavigate,
}) => {
  const {
    user,
    profile,
    preferences,
    metrics,
    studyTasks,
    studySessions,
    courses,
    courseProgress,
    dsaProblems,
    cyberProgress,
    analyticsProgress,
    projects,
    notes,
    careerMilestones,
    resumeProfile,
    isOnline,
    setHighlightedSkillTrack,
  } = useHorizon();

  const [insights, setInsights] = useState<AiInsightSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const metricsSummary = useMemo(
    () =>
      buildMetricsSummaryForInsights({
        profile,
        preferences,
        metrics,
        studyTasks,
        studySessions,
        courses,
        courseProgress,
        dsaProblems,
        cyberProgress,
        analyticsProgress,
        projects,
        notes,
        careerMilestones,
        resumeProfile,
      }),
    [
      analyticsProgress,
      careerMilestones,
      courseProgress,
      courses,
      cyberProgress,
      dsaProblems,
      metrics,
      notes,
      preferences,
      profile,
      projects,
      resumeProfile,
      studySessions,
      studyTasks,
    ]
  );

  const cacheKey = useMemo(
    () =>
      `horizon_insights_${user?.uid || 'anon'}_${focusArea}_${metrics.totalLearningActivities}_${metrics.totalStudyMinutes}_${metrics.pendingTasks}`,
    [focusArea, metrics.pendingTasks, metrics.totalLearningActivities, metrics.totalStudyMinutes, user?.uid]
  );

  const fetchInsights = useCallback(
    async (force = false) => {
      if (!isOnline) {
        setErrorMsg('Offline: connect to generate live AI insights. Your verified metrics above remain up to date.');
        return;
      }

      if (!force) {
        try {
          const cached = sessionStorage.getItem(cacheKey);
          if (cached) {
            setInsights(JSON.parse(cached) as AiInsightSummary);
            return;
          }
        } catch {
          // Ignore storage read errors
        }
      }

      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetch('/api/horizon-ai/insights', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ metricsSummary, focusArea }),
        });
        const data = await res.json();
        if (!res.ok) {
          setErrorMsg(data.message || 'AI Insights engine is currently unavailable.');
        } else {
          setInsights(data as AiInsightSummary);
          try {
            sessionStorage.setItem(cacheKey, JSON.stringify(data));
          } catch {
            // Ignore storage write errors
          }
        }
      } catch {
        setErrorMsg('Unable to reach HORIZON Insights right now.');
      } finally {
        setLoading(false);
      }
    },
    [cacheKey, focusArea, isOnline, metricsSummary]
  );

  useEffect(() => {
    fetchInsights(false);
  }, [fetchInsights]);

  return (
    <section className="glass-panel glass-panel-glow holographic-depth-card rounded-3xl p-5 sm:p-6 space-y-4 border border-[#28E5FF]/25">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl clay-icon bg-gradient-to-br from-[#28E5FF]/25 to-[#873CFF]/25 border border-[#28E5FF]/40 flex items-center justify-center text-[#258BFF] dark:text-[#28E5FF] shrink-0">
            <BrainCircuit className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-[#F5F5FF]">
                Holographic AI Insights
              </h2>
              <span className="text-[11px] font-mono-num uppercase tracking-wider text-[#258BFF] dark:text-[#28E5FF]">
                · Estimate
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Grounded strictly in your saved Firestore study sessions, tasks, and roadmap progress.
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => fetchInsights(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl glass-panel-subtle clay-chip text-xs font-medium text-slate-700 dark:text-[#F5F5FF] hover:border-[#28E5FF]/55 disabled:opacity-50 transition-all"
        >
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
          <span>{loading ? 'Analyzing...' : 'Refresh Insights'}</span>
        </button>
      </div>

      {errorMsg && !insights ? (
        <div className="rounded-2xl glass-panel-subtle p-4 flex items-start gap-3 text-xs text-slate-600 dark:text-slate-300">
          {!isOnline ? (
            <WifiOff className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          ) : (
            <Sparkles className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
          )}
          <div className="space-y-1">
            <p className="font-medium text-slate-800 dark:text-slate-100">{errorMsg}</p>
            <p className="text-slate-500 dark:text-slate-400">
              {metrics.totalLearningActivities === 0
                ? 'Start with a 25-minute focus timer in Study Planner or generate a practice quiz in Smart Practice.'
                : 'Your logged dashboard metrics remain accurate and synced.'}
            </p>
          </div>
        </div>
      ) : loading && !insights ? (
        <div className="py-6 flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <Loader2 className="w-4 h-4 animate-spin text-cyan-400" />
          <span>Analyzing verified study patterns...</span>
        </div>
      ) : insights ? (
        <div className="space-y-4">
          <div className="rounded-2xl glass-panel-subtle p-4 border border-violet-400/20 space-y-1.5">
            <p className="text-sm font-semibold text-slate-900 dark:text-white">{insights.headline}</p>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {insights.weeklySummary}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-2xl glass-panel-subtle p-4 space-y-2">
              <p className="text-xs font-semibold text-cyan-600 dark:text-cyan-300 uppercase tracking-wide">
                Observed Patterns
              </p>
              <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-200">
                {insights.patterns.map((p, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" />
                    <span>{p}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl glass-panel-subtle p-4 space-y-2">
              <p className="text-xs font-semibold text-amber-600 dark:text-amber-300 uppercase tracking-wide">
                Focus Gaps
              </p>
              <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-200">
                {insights.unfinishedGoals.map((g, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0 mt-1.5" />
                    <span>{g}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl glass-panel-subtle p-4 space-y-2">
              <p className="text-xs font-semibold text-violet-600 dark:text-violet-300 uppercase tracking-wide">
                Recommended Next Steps
              </p>
              <div className="space-y-2">
                {insights.nextSteps.map((step, i) => (
                  <div key={i} className="space-y-1">
                    <p className="text-xs font-medium text-slate-900 dark:text-white">{step.title}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{step.reason}</p>
                    {step.actionTab && (
                      <button
                        type="button"
                        onClick={() => {
                          const raw = step.actionTab!;
                          const safeTab: AppModuleId =
                            raw === 'coding_arena'
                              ? 'dsa'
                              : raw === 'learning' || raw === 'bca_subjects'
                                ? 'smart_practice'
                                : raw === 'gamification' || raw === 'skill_galaxy'
                                  ? 'analytics'
                                  : raw === 'voice_companion'
                                    ? 'ai_tutor'
                                    : raw;
                          if (['smart_practice', 'dsa', 'cybersecurity', 'analytics_center', 'career'].includes(safeTab)) {
                            setHighlightedSkillTrack(safeTab);
                          }
                          onNavigate(safeTab);
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-600 dark:text-cyan-300 hover:underline"
                      >
                        <span>Open Module</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {insights.estimateNote}
          </p>
        </div>
      ) : null}
    </section>
  );
};
