import React, { useMemo, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { AppModuleId } from '../types/horizon';
import { useHorizon } from '../context/HorizonContext';
import { HolographicInsightsPanel } from '../components/HolographicInsightsPanel';
import {
  AnimatedCounter,
  AnimatedGlassCard,
  AnimatedProgressRing,
} from '../components/ui/HorizonMotion';

interface AnalyticsModuleProps {
  onNavigate?: (tab: AppModuleId) => void;
}

export const AnalyticsModule: React.FC<AnalyticsModuleProps> = ({ onNavigate }) => {
  const {
    metrics,
    preferences,
    studySessions,
    studyTasks,
    dsaProblems,
    projects,
    revisionRecords,
  } = useHorizon();

  const [hoveredBarIdx, setHoveredBarIdx] = useState<number | null>(null);
  const [hoveredCellIdx, setHoveredCellIdx] = useState<number | null>(null);

  // Last 14 days daily study minutes
  const daily14 = useMemo(() => {
    const arr: { iso: string; label: string; minutes: number }[] = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const minutes = studySessions
        .filter((s) => s.sessionDate.slice(0, 10) === iso)
        .reduce((a, b) => a + (b.durationMinutes || 0), 0);
      arr.push({
        iso,
        label: d.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric' }),
        minutes,
      });
    }
    return arr;
  }, [studySessions]);

  const maxDaily = Math.max(60, ...daily14.map((d) => d.minutes));
  const hasStudyData = daily14.some((d) => d.minutes > 0);
  const hoveredBar = hoveredBarIdx !== null ? daily14[hoveredBarIdx] : null;

  // Last 28 days learning consistency grid
  const consistencyDays = useMemo(() => {
    const activityCountByDay = new Map<string, number>();
    const bump = (dateStr?: string) => {
      if (!dateStr) return;
      const key = dateStr.slice(0, 10);
      activityCountByDay.set(key, (activityCountByDay.get(key) || 0) + 1);
    };
    studySessions.forEach((s) => bump(s.sessionDate));
    studyTasks.filter((t) => t.status === 'completed').forEach((t) => bump(t.completedAt));
    dsaProblems.filter((p) => p.status === 'solved').forEach((p) => bump(p.solvedDate));
    revisionRecords.forEach((r) => bump(r.revisedDate));

    const cells: { iso: string; count: number }[] = [];
    for (let i = 27; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      cells.push({ iso, count: activityCountByDay.get(iso) || 0 });
    }
    return cells;
  }, [dsaProblems, revisionRecords, studySessions, studyTasks]);

  const hoveredCell = hoveredCellIdx !== null ? consistencyDays[hoveredCellIdx] : null;

  const trackRings = [
    { label: 'Courses', pct: metrics.courseProgressPercent, color: '#8B5CF6' },
    { label: 'DSA', pct: metrics.dsaProgressPercent, color: '#38BDF8' },
    { label: 'Cyber', pct: metrics.cyberProgressPercent, color: '#6366F1' },
    { label: 'Analytics', pct: metrics.analyticsProgressPercent, color: '#10B981' },
    { label: 'Career', pct: metrics.careerProgressPercent, color: '#F59E0B' },
  ];

  const taskTotal = metrics.completedTasks + metrics.pendingTasks;
  const taskCompletionPct = taskTotal > 0 ? Math.round((metrics.completedTasks / taskTotal) * 100) : 0;
  const projectCompletionPct =
    projects.length > 0 ? Math.round((metrics.projectsCompleted / projects.length) * 100) : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          Analytics
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Real-time performance charts calculated strictly from your genuine learning records.
        </p>
      </div>

      {/* Comprehensive Zero-Start Metrics Ledger */}
      <AnimatedGlassCard delay={0.02} className="rounded-3xl p-5 sm:p-6">
        <h2 className="font-display text-sm font-semibold text-slate-800 dark:text-slate-200 mb-4">
          Verified Learning Ledger
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
          {[
            { label: 'Study Hours', val: metrics.totalStudyHours, suffix: 'h' },
            { label: 'Tasks Done', val: metrics.completedTasks, suffix: '' },
            { label: 'Pending Tasks', val: metrics.pendingTasks, suffix: '' },
            { label: 'Lectures Done', val: metrics.completedLectures, suffix: '' },
            { label: 'Practice Sessions', val: metrics.practiceSessions, suffix: '' },
            { label: 'DSA Solved', val: metrics.dsaSolved, suffix: '' },
            { label: 'Course Progress', val: metrics.courseProgressPercent, suffix: '%' },
            { label: 'Projects Done', val: metrics.projectsCompleted, suffix: '' },
            { label: 'Skills Acquired', val: metrics.skillsAcquired, suffix: '' },
            { label: 'Learning Streak', val: metrics.learningStreak, suffix: 'd' },
            { label: 'Revisions', val: metrics.revisionSessions, suffix: '' },
            { label: 'Career Milestones', val: metrics.careerMilestonesCompleted, suffix: '' },
            { label: 'Mock Interviews', val: metrics.mockInterviewsCompleted, suffix: '' },
            { label: 'Total Activities', val: metrics.totalLearningActivities, suffix: '' },
          ].map((stat) => (
            <div
              key={stat.label}
              className="p-3 rounded-2xl glass-panel-subtle transition-colors hover:border-violet-400/40"
            >
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{stat.label}</p>
              <p className="font-mono-num text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                <AnimatedCounter
                  value={stat.val}
                  suffix={stat.suffix}
                  reducedMotion={preferences.reducedMotion}
                />
              </p>
            </div>
          ))}
        </div>
      </AnimatedGlassCard>

      {/* Charts Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* 14-Day Daily Study Time */}
        <AnimatedGlassCard delay={0.08} className="lg:col-span-7 rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Daily Study Time (14 Days)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                {hoveredBar
                  ? `${hoveredBar.iso} · ${hoveredBar.minutes} min logged`
                  : `Total logged: ${metrics.totalStudyMinutes} minutes`}
              </p>
            </div>
            <BarChart3 className="w-4 h-4 text-violet-500" />
          </div>

          {!hasStudyData ? (
            <div className="h-52 rounded-2xl border border-dashed border-slate-300 dark:border-white/10 flex flex-col items-center justify-center p-4 text-center space-y-1.5">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                Insufficient data for study chart
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs">
                Complete a study timer session in Study Planner to visualize your daily focus hours.
              </p>
            </div>
          ) : (
            <div
              className="h-52 flex items-end gap-1.5 sm:gap-2 pt-4"
              onMouseLeave={() => setHoveredBarIdx(null)}
            >
              {daily14.map((d, idx) => {
                const hPct = Math.max(4, Math.round((d.minutes / maxDaily) * 100));
                const active = hoveredBarIdx === idx;
                return (
                  <div
                    key={d.iso}
                    onMouseEnter={() => setHoveredBarIdx(idx)}
                    className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end cursor-pointer"
                  >
                    <div className="w-full flex-1 flex items-end">
                      <div
                        title={`${d.iso}: ${d.minutes} min`}
                        className={`w-full rounded-t-lg transition-all duration-300 ${
                          d.minutes > 0
                            ? active
                              ? 'bg-gradient-to-t from-violet-500 to-cyan-300 shadow-[0_0_16px_rgba(56,189,248,0.45)]'
                              : 'bg-gradient-to-t from-violet-600 to-cyan-400'
                            : 'bg-slate-200 dark:bg-white/10'
                        }`}
                        style={{ height: `${d.minutes > 0 ? hPct : 5}%` }}
                      />
                    </div>
                    <span className="font-mono-num text-[10px] text-slate-500 dark:text-slate-400">
                      {d.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </AnimatedGlassCard>

        {/* Track Progress Rings */}
        <AnimatedGlassCard delay={0.12} className="lg:col-span-5 rounded-3xl p-6 space-y-5">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Domain Progress
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Calculated from completed topics, problems, and milestones
            </p>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-3 gap-4">
            {trackRings.map((ring) => (
              <div key={ring.label} className="flex flex-col items-center gap-1.5">
                <div className="relative flex items-center justify-center">
                  <AnimatedProgressRing
                    percent={ring.pct}
                    size={64}
                    strokeWidth={5}
                    color={ring.color}
                    trackColor="rgba(148, 163, 184, 0.22)"
                    reducedMotion={preferences.reducedMotion}
                  />
                  <span className="absolute font-mono-num text-xs font-semibold text-slate-900 dark:text-white">
                    {ring.pct}%
                  </span>
                </div>
                <span className="text-xs text-slate-600 dark:text-slate-300">{ring.label}</span>
              </div>
            ))}
          </div>
        </AnimatedGlassCard>
      </div>

      {/* Consistency Heatmap & Task/Project Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <AnimatedGlassCard delay={0.16} className="lg:col-span-7 rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                28-Day Learning Consistency
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-num">
                {hoveredCell
                  ? `${hoveredCell.iso} · ${hoveredCell.count} activities recorded`
                  : 'Active days combining study sessions, completed tasks, solved DSA, and revisions'}
              </p>
            </div>
            <span className="font-mono-num text-xs text-slate-500 dark:text-slate-400 shrink-0">
              Streak: {metrics.learningStreak}d
            </span>
          </div>

          <div
            className="grid grid-cols-7 sm:grid-cols-14 gap-2"
            onMouseLeave={() => setHoveredCellIdx(null)}
          >
            {consistencyDays.map((cell, idx) => {
              const tone =
                cell.count >= 3
                  ? 'bg-cyan-400 shadow-[0_0_10px_rgba(56,189,248,0.45)]'
                  : cell.count === 2
                    ? 'bg-violet-500'
                    : cell.count === 1
                      ? 'bg-violet-500/45'
                      : 'bg-slate-200 dark:bg-white/10';
              return (
                <div
                  key={cell.iso}
                  onMouseEnter={() => setHoveredCellIdx(idx)}
                  title={`${cell.iso}: ${cell.count} activities`}
                  className={`h-7 rounded-lg ${tone} transition-transform duration-200 hover:scale-110`}
                />
              );
            })}
          </div>
        </AnimatedGlassCard>

        <AnimatedGlassCard delay={0.2} className="lg:col-span-5 rounded-3xl p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Execution &amp; Output Summary
          </h2>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-slate-600 dark:text-slate-300">Task Completion Rate</span>
                <span className="font-mono-num text-slate-900 dark:text-white">{taskCompletionPct}%</span>
              </div>
              <div className="h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                  style={{ width: `${taskCompletionPct}%` }}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-slate-600 dark:text-slate-300">Active / Completed Projects</span>
                <span className="font-mono-num text-slate-900 dark:text-white">
                  {metrics.projectsCompleted} / {projects.length}
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-violet-500 to-cyan-400 transition-all duration-500"
                  style={{ width: `${projectCompletionPct}%` }}
                />
              </div>
            </div>
          </div>
        </AnimatedGlassCard>
      </div>

      {/* Holographic AI Insights for Analytics */}
      <HolographicInsightsPanel focusArea="analytics" onNavigate={onNavigate || (() => {})} />
    </div>
  );
};
