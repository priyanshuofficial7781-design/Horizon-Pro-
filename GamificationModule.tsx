import React, { useMemo, useState } from 'react';
import {
  Award,
  Bug,
  CalendarCheck,
  CheckCircle2,
  Coins,
  Crown,
  Flame,
  Layers,
  Lock,
  Network,
  Rocket,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Target,
  Terminal,
  Trophy,
  Zap,
} from 'lucide-react';
import { useHorizon } from '../context/HorizonContext';
import { AppModuleId, EquippedCosmetics } from '../types/horizon';
import {
  ACHIEVEMENTS_CATALOG,
  computeLevelFromXp,
  computeRankWithGates,
  DAILY_QUESTS_CATALOG,
  getLocalIsoWeekKey,
  REWARD_STORE_CATALOG,
  WEEKLY_MISSIONS_CATALOG,
} from '../lib/gamificationEngine';
import { getTodayIsoDate } from '../lib/validators';
import { SkillTreeCanvas } from '../components/SkillTreeCanvas';
import { AnimatedCounter } from '../components/ui/HorizonMotion';

interface GamificationModuleProps {
  onNavigate: (tab: AppModuleId) => void;
}

type GamificationTab = 'overview' | 'skill_tree' | 'achievements' | 'store';

const ACHIEVEMENT_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  Sparkles,
  CheckCircle2,
  ShieldCheck,
  Layers,
  Flame,
  RotateCcw,
  Target,
  Award,
  CalendarCheck,
  Crown,
  Terminal,
  Bug,
  Rocket,
};

export const GamificationModule: React.FC<GamificationModuleProps> = ({ onNavigate }) => {
  const {
    gamificationProfile,
    topicMastery,
    missionProgress,
    xpTransactions,
    metrics,
    preferences,
    purchaseReward,
    equipCosmetic,
  } = useHorizon();

  const [tab, setTab] = useState<GamificationTab>('overview');
  const today = getTodayIsoDate();
  const weekKey = getLocalIsoWeekKey();

  const levelInfo = useMemo(
    () => computeLevelFromXp(gamificationProfile.lifetimeXp || 0),
    [gamificationProfile.lifetimeXp]
  );

  const strongOrMasteredCount = useMemo(
    () => topicMastery.filter((m) => m.masteryLevel === 'strong' || m.masteryLevel === 'mastered').length,
    [topicMastery]
  );

  const rankState = useMemo(
    () =>
      computeRankWithGates({
        level: levelInfo.level,
        lifetimeXp: gamificationProfile.lifetimeXp || 0,
        strongOrMasteredCount,
        longestStreak: Math.max(gamificationProfile.longestStreak || 0, metrics.learningStreak),
        totalActivities: metrics.totalLearningActivities,
      }),
    [
      gamificationProfile.lifetimeXp,
      gamificationProfile.longestStreak,
      levelInfo.level,
      metrics.learningStreak,
      metrics.totalLearningActivities,
      strongOrMasteredCount,
    ]
  );

  const unlockedCount = Object.keys(gamificationProfile.unlockedAchievements || {}).length;

  const sortedLedger = useMemo(
    () => [...xpTransactions].sort((a, b) => (b.dateKey || '').localeCompare(a.dateKey || '')).slice(0, 20),
    [xpTransactions]
  );

  const storeGroups: { slot: keyof EquippedCosmetics; title: string; subtitle: string }[] = [
    { slot: 'themeAccent', title: 'Theme & Header Accents', subtitle: 'Customize your header cosmic highlight gradient' },
    { slot: 'profileFrame', title: 'Profile Avatar Frames', subtitle: 'Equip orbital rings around your learner badge' },
    { slot: 'avatarBadge', title: 'Profile Crest Badges', subtitle: 'Display a glowing emblem beside your initials' },
    { slot: 'dashboardEffect', title: 'Dashboard Horizon Auras', subtitle: 'Subtle ambient glow on Home Dashboard cards' },
  ];

  return (
    <div className="space-y-6">
      {/* Header & Top Sub-Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            Gamification &amp; Skill Tree
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Earn XP through honest practice, climb milestone-gated ranks, unlock badges, and customize HORIZON.
          </p>
        </div>

        <div className="inline-flex flex-wrap p-1 rounded-full glass-panel-subtle self-start gap-1">
          {(
            [
              { id: 'overview', label: 'Overview & Quests', icon: Trophy },
              { id: 'skill_tree', label: 'Skill Tree', icon: Network },
              { id: 'achievements', label: `Badges (${unlockedCount}/${ACHIEVEMENTS_CATALOG.length})`, icon: Award },
              { id: 'store', label: 'Reward Store', icon: ShoppingBag },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-all ${
                  tab === item.id ? 'btn-cosmic-primary' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Persistent Top Progression Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="glass-panel-elevated rounded-3xl p-4 flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-violet-500/20 border border-violet-400/35 flex items-center justify-center text-violet-400 shrink-0 font-display font-bold text-lg">
            L{levelInfo.level}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs text-slate-500 dark:text-slate-400">Rank &amp; Level</p>
            <p className="font-display text-lg font-bold text-slate-900 dark:text-white truncate">
              {rankState.rank}
            </p>
            <div className="h-1.5 rounded-full bg-slate-200 dark:bg-white/10 mt-1.5 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-violet-500 to-cyan-400 transition-all duration-500"
                style={{ width: `${levelInfo.progressPercent}%` }}
              />
            </div>
          </div>
        </div>

        <div className="glass-panel-elevated rounded-3xl p-4 flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-cyan-500/20 border border-cyan-400/35 flex items-center justify-center text-cyan-400 shrink-0">
            <Zap className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Lifetime XP</p>
            <p className="font-mono-num text-xl font-bold text-slate-900 dark:text-white">
              <AnimatedCounter value={gamificationProfile.lifetimeXp || 0} reducedMotion={preferences.reducedMotion} /> XP
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {levelInfo.xpIntoLevel}/{levelInfo.xpNeededForNext} to Level {levelInfo.level + 1}
            </p>
          </div>
        </div>

        <div className="glass-panel-elevated rounded-3xl p-4 flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-400/35 flex items-center justify-center text-amber-400 shrink-0">
            <Coins className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Spendable Points</p>
            <p className="font-mono-num text-xl font-bold text-slate-900 dark:text-white">
              <AnimatedCounter value={gamificationProfile.spendablePoints || 0} reducedMotion={preferences.reducedMotion} /> pts
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Spending never lowers Level XP
            </p>
          </div>
        </div>

        <div className="glass-panel-elevated rounded-3xl p-4 flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-rose-500/20 border border-rose-400/35 flex items-center justify-center text-rose-400 shrink-0">
            <Flame className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Learning Streak</p>
            <p className="font-mono-num text-xl font-bold text-slate-900 dark:text-white">
              <AnimatedCounter value={metrics.learningStreak} reducedMotion={preferences.reducedMotion} /> Days
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Longest: {Math.max(gamificationProfile.longestStreak || 0, metrics.learningStreak)}d (Forgiving)
            </p>
          </div>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* TAB 1: OVERVIEW, QUESTS, MISSIONS, RANK GATES & PERSONAL RECORDS      */}
      {/* ===================================================================== */}
      {tab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Daily Quests + Weekly Missions */}
          <div className="lg:col-span-7 space-y-5">
            <div className="glass-panel glass-panel-glow rounded-3xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-cyan-400" />
                  Daily Quests ({today})
                </h2>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">Idempotent daily rewards</span>
              </div>

              <div className="space-y-3">
                {DAILY_QUESTS_CATALOG.map((q) => {
                  const mp = missionProgress.find((m) => m.periodKey === today && m.missionId === q.id);
                  const progress = mp?.progress || 0;
                  const pct = Math.min(100, Math.round((progress / q.target) * 100));
                  return (
                    <div key={q.id} className="p-4 rounded-2xl glass-panel-subtle space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-slate-900 dark:text-white">{q.title}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">{q.description}</p>
                        </div>
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-mono-num font-semibold shrink-0 ${
                            mp?.completed ? 'bg-emerald-500/20 text-emerald-400' : 'bg-violet-500/20 text-violet-300'
                          }`}
                        >
                          {mp?.completed ? 'Claimed' : `+${q.xpReward} XP`}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="flex-1 h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-violet-500 transition-all duration-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="font-mono-num text-[11px] text-slate-500 dark:text-slate-300">
                          {progress}/{q.target}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="glass-panel glass-panel-glow rounded-3xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <Target className="w-4 h-4 text-violet-400" />
                  Weekly Missions ({weekKey})
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('smart_practice')}
                  className="text-xs font-semibold text-cyan-500 hover:underline"
                >
                  Open Smart Practice →
                </button>
              </div>

              <div className="space-y-3">
                {WEEKLY_MISSIONS_CATALOG.map((m) => {
                  const mp = missionProgress.find((p) => p.periodKey === weekKey && p.missionId === m.id);
                  const progress = mp?.progress || 0;
                  const pct = Math.min(100, Math.round((progress / m.target) * 100));
                  return (
                    <div key={m.id} className="p-4 rounded-2xl glass-panel-subtle space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-slate-900 dark:text-white">{m.title}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">{m.description}</p>
                        </div>
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-mono-num font-semibold shrink-0 ${
                            mp?.completed ? 'bg-emerald-500/20 text-emerald-400' : 'bg-cyan-500/20 text-cyan-300'
                          }`}
                        >
                          {mp?.completed ? 'Claimed' : `+${m.xpReward} XP`}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="flex-1 h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all duration-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="font-mono-num text-[11px] text-slate-500 dark:text-slate-300">
                          {progress}/{m.target}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Column: Milestone Rank Gates & Personal Records */}
          <div className="lg:col-span-5 space-y-5">
            <div className="glass-panel glass-panel-glow rounded-3xl p-6 space-y-4">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Crown className="w-4 h-4 text-amber-400" />
                Next Rank Milestone Gate
              </h2>
              {rankState.nextGate ? (
                <div className="space-y-3">
                  <div className="p-3.5 rounded-2xl glass-panel-subtle border border-amber-400/25">
                    <p className="text-xs text-slate-500 dark:text-slate-400">Next Rank</p>
                    <p className="font-display text-lg font-bold text-amber-400">{rankState.nextGate.rank}</p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                      {rankState.nextGate.requirementLabel}
                    </p>
                  </div>
                  <div className="space-y-2 text-xs">
                    {[
                      { label: 'Level', cur: levelInfo.level, req: rankState.nextGate.minLevel },
                      { label: 'Lifetime XP', cur: gamificationProfile.lifetimeXp || 0, req: rankState.nextGate.minXp },
                      { label: 'Strong/Mastered Topics', cur: strongOrMasteredCount, req: rankState.nextGate.minMasteredOrStrong },
                      { label: 'Longest Streak (Days)', cur: Math.max(gamificationProfile.longestStreak || 0, metrics.learningStreak), req: rankState.nextGate.minStreak },
                      { label: 'Total Activities', cur: metrics.totalLearningActivities, req: rankState.nextGate.minActivities },
                    ].map((gate) => {
                      const met = gate.cur >= gate.req;
                      return (
                        <div key={gate.label} className="flex items-center justify-between p-2.5 rounded-xl glass-panel-subtle">
                          <span className="text-slate-600 dark:text-slate-300">{gate.label}</span>
                          <span className={`font-mono-num font-semibold ${met ? 'text-emerald-400' : 'text-slate-400'}`}>
                            {gate.cur} / {gate.req} {met ? '✓' : ''}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <p className="text-sm text-emerald-400 font-semibold">
                  You have unlocked the highest HORIZON Grandmaster rank!
                </p>
              )}
            </div>

            <div className="glass-panel glass-panel-glow rounded-3xl p-6 space-y-4">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Trophy className="w-4 h-4 text-cyan-400" />
                Personal Records
              </h2>
              <div className="grid grid-cols-2 gap-3 text-center">
                <div className="p-3.5 rounded-2xl glass-panel-subtle">
                  <p className="font-mono-num text-xl font-bold text-slate-900 dark:text-white">
                    {gamificationProfile.personalRecords?.bestAccuracy || 0}%
                  </p>
                  <p className="text-[11px] text-slate-500">Best Session Accuracy</p>
                </div>
                <div className="p-3.5 rounded-2xl glass-panel-subtle">
                  <p className="font-mono-num text-xl font-bold text-slate-900 dark:text-white">
                    {gamificationProfile.personalRecords?.mostQuestionsSession || 0}
                  </p>
                  <p className="text-[11px] text-slate-500">Most Qs in Session</p>
                </div>
                <div className="p-3.5 rounded-2xl glass-panel-subtle">
                  <p className="font-mono-num text-xl font-bold text-slate-900 dark:text-white">
                    {gamificationProfile.personalRecords?.topicsMastered || 0}
                  </p>
                  <p className="text-[11px] text-slate-500">Topics Mastered</p>
                </div>
                <div className="p-3.5 rounded-2xl glass-panel-subtle">
                  <p className="font-mono-num text-xl font-bold text-slate-900 dark:text-white">
                    {Math.max(gamificationProfile.longestStreak || 0, metrics.learningStreak)}d
                  </p>
                  <p className="text-[11px] text-slate-500">Longest Streak</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: INTERACTIVE SKILL TREE                                         */}
      {/* ===================================================================== */}
      {tab === 'skill_tree' && <SkillTreeCanvas onNavigate={onNavigate} />}

      {/* ===================================================================== */}
      {/* TAB 3: ACHIEVEMENTS GALLERY & XP LEDGER                               */}
      {/* ===================================================================== */}
      {tab === 'achievements' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 glass-panel glass-panel-glow rounded-3xl p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Achievements Gallery ({unlockedCount} / {ACHIEVEMENTS_CATALOG.length})
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {ACHIEVEMENTS_CATALOG.map((ach) => {
                const earnedDate = gamificationProfile.unlockedAchievements?.[ach.id];
                const Icon = ACHIEVEMENT_ICONS[ach.iconName] || Award;
                return (
                  <div
                    key={ach.id}
                    className={`p-4 rounded-2xl border flex items-start gap-3 ${
                      earnedDate
                        ? 'glass-panel border-cyan-400/45'
                        : 'glass-panel-subtle border-transparent opacity-75'
                    }`}
                  >
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        earnedDate
                          ? 'bg-gradient-to-br from-violet-500 to-cyan-400 text-white'
                          : 'bg-slate-500/15 text-slate-400'
                      }`}
                    >
                      {earnedDate ? <Icon className="w-5 h-5" /> : <Lock className="w-4 h-4" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{ach.title}</p>
                        <span className="font-mono-num text-[11px] text-cyan-500 shrink-0">+{ach.xpReward} XP</span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{ach.description}</p>
                      <p className="text-[10px] font-mono-num text-emerald-400 mt-1">
                        {earnedDate ? `Unlocked on ${earnedDate}` : 'Locked'}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-4 glass-panel glass-panel-glow rounded-3xl p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Recent XP Ledger
            </h2>
            {sortedLedger.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
                No XP transactions yet. Complete a practice set, QOTD, or flashcard review to earn your first XP.
              </p>
            ) : (
              <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
                {sortedLedger.map((tx) => (
                  <div key={tx.id} className="p-3 rounded-2xl glass-panel-subtle flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-slate-900 dark:text-white truncate">{tx.description}</p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        {tx.category} · {tx.dateKey}
                      </p>
                    </div>
                    <span className="font-mono-num text-xs font-bold text-emerald-400 shrink-0">
                      +{tx.xpDelta} XP
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 4: NON-MONETARY REWARD STORE                                      */}
      {/* ===================================================================== */}
      {tab === 'store' && (
        <div className="space-y-5">
          <div className="glass-panel-elevated rounded-3xl p-5 flex flex-wrap items-center justify-between gap-3 border border-amber-400/30">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Cosmic Reward Store (Non-Monetary)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Spend earned Points on profile frames, badges, header accents, and dashboard effects. Your Level and Lifetime XP never decrease.
              </p>
            </div>
            <div className="px-4 py-2 rounded-full glass-panel-subtle border border-amber-400/35 font-mono-num text-sm font-bold text-amber-400">
              Balance: {(gamificationProfile.spendablePoints || 0).toLocaleString()} pts
            </div>
          </div>

          <div className="space-y-5">
            {storeGroups.map((group) => {
              const items = REWARD_STORE_CATALOG.filter((r) => r.slot === group.slot);
              const equippedId = gamificationProfile.equippedCosmetics?.[group.slot] || 'none';
              return (
                <div key={group.slot} className="glass-panel glass-panel-glow rounded-3xl p-5 space-y-3">
                  <div>
                    <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                      {group.title}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{group.subtitle}</p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {items.map((item) => {
                      const unlocked =
                        item.cost === 0 || gamificationProfile.unlockedRewards?.includes(item.id);
                      const equipped = equippedId === item.id;
                      const affordable = (gamificationProfile.spendablePoints || 0) >= item.cost;

                      return (
                        <div
                          key={item.id}
                          className={`p-4 rounded-2xl border flex flex-col justify-between space-y-3 ${
                            equipped
                              ? 'glass-panel border-cyan-400/60'
                              : 'glass-panel-subtle border-transparent'
                          }`}
                        >
                          <div className="space-y-2">
                            <div
                              className={`h-2 w-full rounded-full bg-gradient-to-r ${item.previewClass}`}
                            />
                            <p className="text-sm font-semibold text-slate-900 dark:text-white">{item.name}</p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">{item.description}</p>
                          </div>

                          {unlocked ? (
                            <button
                              type="button"
                              disabled={equipped}
                              onClick={() => equipCosmetic(group.slot, item.id)}
                              className={`w-full py-2 rounded-full text-xs font-semibold ${
                                equipped
                                  ? 'bg-emerald-500/20 text-emerald-400'
                                  : 'btn-cosmic-primary'
                              }`}
                            >
                              {equipped ? 'Equipped' : 'Equip Cosmetic'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={!affordable}
                              onClick={() => purchaseReward(item.id, item.cost)}
                              className="w-full py-2 rounded-full glass-panel-subtle border border-amber-400/40 text-xs font-semibold text-amber-400 disabled:opacity-45 hover:border-amber-400"
                            >
                              Unlock · {item.cost} pts
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
