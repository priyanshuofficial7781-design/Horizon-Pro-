import React, { useMemo } from 'react';
import { ArrowRight, Coins, Flame, Sparkles, Trophy, Zap } from 'lucide-react';
import { useHorizon } from '../context/HorizonContext';
import { AppModuleId } from '../types/horizon';
import { computeLevelFromXp, DAILY_QUESTS_CATALOG } from '../lib/gamificationEngine';
import { getTodayIsoDate } from '../lib/validators';

interface DashboardGamificationWidgetProps {
  onNavigate: (tab: AppModuleId) => void;
}

export const DashboardGamificationWidget: React.FC<DashboardGamificationWidgetProps> = ({
  onNavigate,
}) => {
  const { gamificationProfile, missionProgress, mistakeRecords, flashcards, metrics } = useHorizon();
  const today = getTodayIsoDate();

  const levelInfo = useMemo(
    () => computeLevelFromXp(gamificationProfile.lifetimeXp || 0),
    [gamificationProfile.lifetimeXp]
  );

  const dailyQuestsDone = useMemo(
    () =>
      DAILY_QUESTS_CATALOG.filter((q) =>
        missionProgress.some((m) => m.periodKey === today && m.missionId === q.id && m.completed)
      ).length,
    [missionProgress, today]
  );

  const dueFlashcards = useMemo(
    () => flashcards.filter((f) => !f.dueDate || f.dueDate <= today).length,
    [flashcards, today]
  );
  const pendingMistakes = useMemo(
    () => mistakeRecords.filter((m) => m.status !== 'understood').length,
    [mistakeRecords]
  );

  const nextQuest = useMemo(
    () =>
      DAILY_QUESTS_CATALOG.find(
        (q) => !missionProgress.some((m) => m.periodKey === today && m.missionId === q.id && m.completed)
      ) || DAILY_QUESTS_CATALOG[0],
    [missionProgress, today]
  );

  return (
    <div className="glass-panel-elevated glass-panel-glow rounded-3xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border border-violet-400/25">
      <div className="flex items-center gap-4 min-w-0">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-violet-600 to-cyan-500 text-white font-display font-bold text-lg flex items-center justify-center shrink-0 shadow-lg shadow-violet-600/30">
          L{levelInfo.level}
        </div>
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-display text-base font-bold text-slate-900 dark:text-white">
              {gamificationProfile.rank || 'Beginner'}
            </span>
            <span className="text-slate-300 dark:text-white/20" aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-cyan-600 dark:text-cyan-300 text-xs font-mono-num font-semibold">
              <Zap className="w-3.5 h-3.5" />
              {(gamificationProfile.lifetimeXp || 0).toLocaleString()} XP
            </span>
            <span className="text-slate-300 dark:text-white/20" aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-300 text-xs font-mono-num font-semibold">
              <Coins className="w-3.5 h-3.5" />
              {(gamificationProfile.spendablePoints || 0).toLocaleString()} pts
            </span>
            <span className="text-slate-300 dark:text-white/20" aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-rose-500 dark:text-rose-400 text-xs font-mono-num font-semibold">
              <Flame className="w-3.5 h-3.5" />
              {metrics.learningStreak}d Streak
            </span>
          </div>

          <div className="flex items-center gap-3 max-w-md">
            <div className="flex-1 h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-violet-500 transition-all duration-500"
                style={{ width: `${levelInfo.progressPercent}%` }}
              />
            </div>
            <span className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
              {levelInfo.xpIntoLevel}/{levelInfo.xpNeededForNext} XP
            </span>
          </div>
        </div>
      </div>

      {/* Daily Quest & Smart Practice Actions */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="px-3.5 py-2 rounded-2xl glass-panel-subtle text-xs">
          <p className="text-slate-500 dark:text-slate-400 text-[11px]">
            Daily Quests <strong className="font-mono-num text-slate-900 dark:text-white">{dailyQuestsDone}/{DAILY_QUESTS_CATALOG.length}</strong>
            {dueFlashcards > 0 ? ` · ${dueFlashcards} cards due` : ''}
            {pendingMistakes > 0 ? ` · ${pendingMistakes} mistakes` : ''}
          </p>
          <p className="text-xs font-medium text-cyan-600 dark:text-cyan-300 truncate max-w-[260px]">
            Next: {nextQuest.title} (+{nextQuest.xpReward} XP)
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('smart_practice')}
          className="px-4 py-2 rounded-full glass-panel-subtle text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-cyan-400/60 inline-flex items-center gap-1.5 transition-colors"
        >
          <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
          <span>Smart Practice</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('gamification')}
          className="btn-cosmic-primary px-4 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-1.5"
        >
          <Trophy className="w-3.5 h-3.5" />
          <span>Skill Tree &amp; Store</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
