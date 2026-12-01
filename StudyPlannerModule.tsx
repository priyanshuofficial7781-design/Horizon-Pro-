import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Circle,
  Edit3,
  Flag,
  Loader2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useHorizon } from '../context/HorizonContext';
import { GoalItem, StudyTask, TaskPriority } from '../types/horizon';
import { generateDocId, getTodayIsoDate } from '../lib/validators';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { AnimatePresence, motion } from 'framer-motion';
import { AnimatedProgressRing, HORIZON_EASE } from '../components/ui/HorizonMotion';

type PlannerView = 'daily' | 'weekly' | 'monthly' | 'goals' | 'review';

export const StudyPlannerModule: React.FC = () => {
  const { studyTasks, studySessions, goals, preferences, isOnline, createItem, updateItem, deleteItem, pushToast } = useHorizon();

  const [view, setView] = useState<PlannerView>('daily');
  const [goalTitle, setGoalTitle] = useState('');
  const [goalCategory, setGoalCategory] = useState('Academics & BCA');
  const [goalTarget, setGoalTarget] = useState('10');
  const [goalUnit, setGoalUnit] = useState('hours');
  const [goalDate, setGoalDate] = useState('');
  const [planTopic, setPlanTopic] = useState('');
  const [planLoading, setPlanLoading] = useState(false);
  const [proposedTasks, setProposedTasks] = useState<{ title: string; subject: string; priority: TaskPriority }[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>(getTodayIsoDate());
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<'all' | TaskPriority>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'completed'>('all');

  // Task form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [subject, setSubject] = useState('DSA');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [dueDate, setDueDate] = useState(getTodayIsoDate());
  const [reminderAt, setReminderAt] = useState('');
  const [savingTask, setSavingTask] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<StudyTask | null>(null);

  // Study Timer State
  const [timerMode, setTimerMode] = useState<'pomodoro' | 'stopwatch'>('pomodoro');
  const [pomodoroMinutes, setPomodoroMinutes] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerSubject, setTimerSubject] = useState('DSA');
  const [timerNotes, setTimerNotes] = useState('');
  const [manualMinutes, setManualMinutes] = useState('30');

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      if (timerMode === 'pomodoro') {
        setSecondsLeft((prev) => {
          if (prev <= 1) {
            setTimerRunning(false);
            pushToast('Focus timer finished! Save your session to record study hours.', 'info');
            return 0;
          }
          return prev - 1;
        });
      } else {
        setElapsedSeconds((prev) => prev + 1);
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [pushToast, timerMode, timerRunning]);

  const displayedSeconds = timerMode === 'pomodoro' ? secondsLeft : elapsedSeconds;
  const mins = String(Math.floor(displayedSeconds / 60)).padStart(2, '0');
  const secs = String(displayedSeconds % 60).padStart(2, '0');

  const resetTimer = (newPomodoroMin = pomodoroMinutes) => {
    setTimerRunning(false);
    setSecondsLeft(newPomodoroMin * 60);
    setElapsedSeconds(0);
  };

  const handleSaveTimerSession = async () => {
    const minutesStudied =
      timerMode === 'pomodoro'
        ? Math.max(1, Math.round((pomodoroMinutes * 60 - secondsLeft) / 60))
        : Math.max(1, Math.round(elapsedSeconds / 60));

    const ok = await createItem('studySessions', generateDocId('sess'), {
      subject: timerSubject.slice(0, 60),
      mode: timerMode,
      durationMinutes: Math.min(600, minutesStudied),
      notes: timerNotes.trim().slice(0, 400),
      sessionDate: getTodayIsoDate(),
    });
    if (ok) {
      pushToast(`Logged ${minutesStudied} min study session for ${timerSubject}.`, 'success');
      setTimerNotes('');
      resetTimer();
    }
  };

  const handleLogManualSession = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Math.max(1, Math.min(600, Math.round(Number(manualMinutes) || 0)));
    if (!num) return;
    const ok = await createItem('studySessions', generateDocId('sess'), {
      subject: timerSubject.slice(0, 60),
      mode: 'manual',
      durationMinutes: num,
      notes: timerNotes.trim().slice(0, 400),
      sessionDate: selectedDate || getTodayIsoDate(),
    });
    if (ok) {
      pushToast(`Recorded ${num} min session.`, 'success');
      setTimerNotes('');
    }
  };

  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSavingTask(true);

    if (editingId) {
      const ok = await updateItem('studyTasks', editingId, {
        title: title.trim().slice(0, 140),
        description: description.trim().slice(0, 600),
        subject: subject.trim().slice(0, 60) || 'General',
        priority,
        dueDate,
        reminderAt: reminderAt.trim().slice(0, 32),
      });
      if (ok) {
        pushToast('Task updated.', 'success');
        setEditingId(null);
        setTitle('');
        setDescription('');
      }
    } else {
      const ok = await createItem('studyTasks', generateDocId('task'), {
        title: title.trim().slice(0, 140),
        description: description.trim().slice(0, 600),
        subject: subject.trim().slice(0, 60) || 'General',
        priority,
        status: 'pending',
        dueDate,
        reminderAt: reminderAt.trim().slice(0, 32),
        completedAt: '',
      });
      if (ok) {
        pushToast('Task added to planner.', 'success');
        setTitle('');
        setDescription('');
      }
    }
    setSavingTask(false);
  };

  const startEditTask = (t: StudyTask) => {
    setEditingId(t.id);
    setTitle(t.title);
    setDescription(t.description || '');
    setSubject(t.subject);
    setPriority(t.priority);
    setDueDate(t.dueDate || getTodayIsoDate());
    setReminderAt(t.reminderAt || '');
  };

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return studyTasks
      .filter((t) => {
        if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
        if (statusFilter !== 'all' && t.status !== statusFilter) return false;
        if (view === 'daily' && t.dueDate && t.dueDate !== selectedDate) return false;
        if (q && !t.title.toLowerCase().includes(q) && !t.subject.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => (a.status === b.status ? (a.dueDate || '').localeCompare(b.dueDate || '') : a.status === 'pending' ? -1 : 1));
  }, [priorityFilter, search, selectedDate, statusFilter, studyTasks, view]);

  // Weekly dates around selectedDate
  const weekDays = useMemo(() => {
    const base = new Date(`${selectedDate}T00:00:00`);
    const dayOfWeek = base.getDay();
    const start = new Date(base);
    start.setDate(base.getDate() - dayOfWeek);
    return Array.from({ length: 7 }, (_, idx) => {
      const d = new Date(start);
      d.setDate(start.getDate() + idx);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      return {
        iso,
        label: d.toLocaleDateString('en-US', { weekday: 'short' }),
        dayNum: d.getDate(),
      };
    });
  }, [selectedDate]);

  // Monthly calendar grid
  const monthCells = useMemo(() => {
    const base = new Date(`${selectedDate}T00:00:00`);
    const year = base.getFullYear();
    const month = base.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: { iso: string | null; day: number | null }[] = [];
    for (let i = 0; i < firstDay; i++) cells.push({ iso: null, day: null });
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ iso, day: d });
    }
    return cells;
  }, [selectedDate]);

  const sortedSessions = useMemo(
    () => [...studySessions].sort((a, b) => b.sessionDate.localeCompare(a.sessionDate)),
    [studySessions]
  );

  return (
    <div className="space-y-6 holographic-stage">
      <div className="glass-panel-elevated glass-panel-glow rounded-3xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-slate-200/70 dark:border-[#B66BFF]/25">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl clay-icon bg-gradient-to-br from-[#873CFF]/25 to-[#28E5FF]/20 border border-[#B66BFF]/35 flex items-center justify-center text-[#873CFF] dark:text-[#28E5FF] shrink-0">
            <Calendar className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-[#F5F5FF] truncate">
              Study Planner
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 truncate">
              Schedule tasks across daily, weekly, and monthly views and log live focus sessions.
            </p>
          </div>
        </div>

        <div className="inline-flex flex-wrap items-center p-1.5 rounded-2xl glass-panel-subtle clay-chip self-start gap-1">
          {(['daily', 'weekly', 'monthly', 'goals', 'review'] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setView(v)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold capitalize transition-all whitespace-nowrap shrink-0 ${
                view === v
                  ? 'btn-cosmic-primary'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-[#F5F5FF]'
              }`}
            >
              {v === 'goals' ? `Goals (${goals.length})` : v === 'review' ? 'Weekly Review & AI' : v}
            </button>
          ))}
        </div>
      </div>

      {/* Goals & Timeline Tab */}
      {view === 'goals' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!goalTitle.trim()) return;
              const ok = await createItem('goals', generateDocId('goal'), {
                title: goalTitle.trim().slice(0, 140),
                category: goalCategory.trim().slice(0, 60) || 'General',
                targetValue: Math.max(1, Number(goalTarget) || 10),
                currentValue: 0,
                unit: goalUnit.trim().slice(0, 24) || 'units',
                targetDate: goalDate,
                status: 'active',
                notes: '',
              });
              if (ok) {
                setGoalTitle('');
                pushToast('Goal created.', 'success');
              }
            }}
            className="lg:col-span-5 glass-panel glass-panel-glow rounded-3xl p-5 space-y-3 h-fit"
          >
            <div className="flex items-center gap-2">
              <Flag className="w-4 h-4 text-cyan-400" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Add Milestone Goal
              </h2>
            </div>
            <input
              type="text"
              required
              value={goalTitle}
              onChange={(e) => setGoalTitle(e.target.value)}
              placeholder="e.g., Complete 20 Dynamic Programming problems"
              maxLength={140}
              className="w-full px-3.5 py-2 rounded-xl bg-white/75 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-xs"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                value={goalCategory}
                onChange={(e) => setGoalCategory(e.target.value)}
                placeholder="Category"
                className="px-3 py-2 rounded-xl bg-white/75 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-xs"
              />
              <input
                type="number"
                min={1}
                value={goalTarget}
                onChange={(e) => setGoalTarget(e.target.value)}
                placeholder="Target"
                className="px-3 py-2 rounded-xl bg-white/75 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-xs font-mono-num"
              />
              <input
                type="text"
                value={goalUnit}
                onChange={(e) => setGoalUnit(e.target.value)}
                placeholder="Unit"
                className="px-3 py-2 rounded-xl bg-white/75 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-xs"
              />
            </div>
            <input
              type="date"
              value={goalDate}
              onChange={(e) => setGoalDate(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-white/75 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-xs"
            />
            <button
              type="submit"
              className="btn-cosmic-primary w-full py-2.5 rounded-full text-xs font-semibold"
            >
              Save Goal
            </button>
          </form>

          <div className="lg:col-span-7 glass-panel rounded-3xl p-5 space-y-3">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Active Goals &amp; Personal Timeline ({goals.length})
            </h2>
            {goals.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
                No goals tracked yet. Add a target above to track long-horizon progress.
              </p>
            ) : (
              <div className="space-y-3">
                {goals.map((g: GoalItem) => {
                  const pct = Math.min(100, Math.round(((g.currentValue || 0) / Math.max(1, g.targetValue || 1)) * 100));
                  return (
                    <div key={g.id} className="p-4 rounded-2xl glass-panel-subtle space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-slate-900 dark:text-white">{g.title}</p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {g.category} · {g.currentValue}/{g.targetValue} {g.unit}
                            {g.targetDate ? ` · Target ${g.targetDate}` : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              const nextVal = Math.min(g.targetValue, (g.currentValue || 0) + 1);
                              void updateItem('goals', g.id, {
                                currentValue: nextVal,
                                status: nextVal >= g.targetValue ? 'completed' : 'active',
                              });
                            }}
                            className="px-2.5 py-1 rounded-full btn-cosmic-primary text-[11px] font-semibold"
                          >
                            +1 {g.unit}
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteItem('goals', g.id)}
                            aria-label="Delete goal"
                            className="p-1 text-slate-400 hover:text-rose-500"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-violet-500 transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Weekly Review + Approval-Gated AI Study Plan Preview */}
      {view === 'review' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 glass-panel rounded-3xl p-5 space-y-3">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Weekly Productivity Review
            </h2>
            <div className="grid grid-cols-2 gap-3 text-center">
              <div className="p-4 rounded-2xl glass-panel-subtle">
                <p className="font-mono-num text-xl font-bold text-slate-900 dark:text-white">
                  {studyTasks.filter((t) => t.status === 'completed').length}
                </p>
                <p className="text-[11px] text-slate-500">Tasks Completed</p>
              </div>
              <div className="p-4 rounded-2xl glass-panel-subtle">
                <p className="font-mono-num text-xl font-bold text-cyan-500">
                  {Math.round((studySessions.reduce((s, a) => s + a.durationMinutes, 0) / 60) * 10) / 10}h
                </p>
                <p className="text-[11px] text-slate-500">Total Logged Study</p>
              </div>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Use the AI Study Plan generator on the right to preview structured tasks. Nothing is added to your schedule until you click <strong>Approve &amp; Add Tasks</strong>.
            </p>
          </div>

          <div className="lg:col-span-7 glass-panel glass-panel-glow rounded-3xl p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-cyan-400" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                AI Study Plan Preview (Approval Required)
              </h2>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={planTopic}
                onChange={(e) => setPlanTopic(e.target.value)}
                placeholder="Target exam or focus (e.g., DBMS Normalization + SQL Joins)..."
                className="flex-1 px-3.5 py-2 rounded-full bg-white/75 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-xs"
              />
              <button
                type="button"
                disabled={planLoading || !planTopic.trim()}
                onClick={async () => {
                  if (!isOnline) {
                    pushToast('Connect to internet to preview an AI study plan.', 'info');
                    return;
                  }
                  setPlanLoading(true);
                  try {
                    const res = await fetch('/api/horizon-ai/chat', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        prompt: `Propose exactly 3 concise actionable study tasks (each on a new line starting with "-") for: ${planTopic.trim()}`,
                        agentId: 'study_planner',
                        mode: 'step_by_step',
                      }),
                    });
                    const data = await res.json();
                    const lines = String(data.reply || '')
                      .split('\n')
                      .map((l) => l.replace(/^[-*\d.)\s]+/, '').trim())
                      .filter((l) => l.length > 6)
                      .slice(0, 3);
                    setProposedTasks(
                      lines.map((l) => ({
                        title: l.slice(0, 120),
                        subject: planTopic.trim().slice(0, 40),
                        priority: 'medium' as TaskPriority,
                      }))
                    );
                  } catch {
                    pushToast('Could not fetch AI plan preview.', 'error');
                  } finally {
                    setPlanLoading(false);
                  }
                }}
                className="btn-cosmic-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold disabled:opacity-50"
              >
                {planLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>Preview Plan</span>
              </button>
            </div>

            {proposedTasks.length > 0 && (
              <div className="p-4 rounded-2xl border border-cyan-400/35 bg-cyan-500/10 space-y-3">
                <p className="text-xs font-semibold text-cyan-700 dark:text-cyan-200">
                  Proposed Tasks (Not Saved Yet — Review Before Approving):
                </p>
                <div className="space-y-1.5">
                  {proposedTasks.map((pt, i) => (
                    <div key={i} className="p-2.5 rounded-xl glass-panel-subtle text-xs">
                      {pt.title}
                    </div>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      for (const pt of proposedTasks) {
                        await createItem('studyTasks', generateDocId('task'), {
                          title: pt.title,
                          description: 'Approved from AI Study Plan preview',
                          subject: pt.subject,
                          priority: pt.priority,
                          status: 'pending',
                          dueDate: selectedDate || getTodayIsoDate(),
                          reminderAt: '',
                          completedAt: '',
                        });
                      }
                      setProposedTasks([]);
                      pushToast('Approved and added 3 study tasks to Planner!', 'success');
                    }}
                    className="btn-cosmic-primary px-4 py-1.5 rounded-full text-xs font-semibold"
                  >
                    Approve &amp; Add Tasks
                  </button>
                  <button
                    type="button"
                    onClick={() => setProposedTasks([])}
                    className="px-4 py-1.5 rounded-full glass-panel-subtle text-xs"
                  >
                    Discard
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Calendar / Week Strip */}
      {view === 'weekly' && (
        <div className="glass-panel glass-panel-glow rounded-3xl p-4 grid grid-cols-7 gap-2">
          {weekDays.map((wd) => {
            const count = studyTasks.filter((t) => t.dueDate === wd.iso).length;
            const active = wd.iso === selectedDate;
            return (
              <button
                key={wd.iso}
                type="button"
                onClick={() => setSelectedDate(wd.iso)}
                className={`p-2.5 rounded-xl text-center transition-colors ${
                  active
                    ? 'bg-violet-600 text-white'
                    : 'hover:bg-slate-900/5 dark:hover:bg-white/5 text-slate-700 dark:text-slate-200'
                }`}
              >
                <p className="text-[11px] opacity-80">{wd.label}</p>
                <p className="font-mono-num text-base font-semibold mt-0.5">{wd.dayNum}</p>
                <p className="font-mono-num text-[11px] mt-1 opacity-75">{count} tasks</p>
              </button>
            );
          })}
        </div>
      )}

      {view === 'monthly' && (
        <div className="glass-panel glass-panel-glow rounded-3xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Calendar className="w-4 h-4 text-violet-500" />
              {new Date(`${selectedDate}T00:00:00`).toLocaleDateString('en-US', {
                month: 'long',
                year: 'numeric',
              })}
            </h2>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
              className="px-3 py-1.5 rounded-lg bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
            />
          </div>
          <div className="grid grid-cols-7 gap-1.5 text-center text-xs text-slate-500 dark:text-slate-400">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="py-1 font-medium">{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {monthCells.map((cell, idx) =>
              cell.iso ? (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => {
                    setSelectedDate(cell.iso!);
                    setView('daily');
                  }}
                  className={`min-h-[54px] p-1.5 rounded-xl text-left border transition-colors ${
                    cell.iso === selectedDate
                      ? 'border-violet-500 bg-violet-600/20 text-slate-900 dark:text-white'
                      : 'border-slate-200/60 dark:border-white/5 hover:bg-slate-900/5 dark:hover:bg-white/5'
                  }`}
                >
                  <span className="font-mono-num text-xs font-semibold">{cell.day}</span>
                  {studyTasks.some((t) => t.dueDate === cell.iso) && (
                    <p className="font-mono-num text-[10px] text-cyan-600 dark:text-cyan-400 mt-1">
                      {studyTasks.filter((t) => t.dueDate === cell.iso).length} due
                    </p>
                  )}
                </button>
              ) : (
                <div key={`empty-${idx}`} />
              )
            )}
          </div>
        </div>
      )}

      {/* Main Split: Tasks Management + Study Timer */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Task Form & Task List */}
        <div className="lg:col-span-7 space-y-5">
          <form onSubmit={handleSaveTask} className="glass-panel glass-panel-glow rounded-3xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                {editingId ? 'Edit Study Task' : 'Add Study Task'}
              </h2>
              {editingId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setTitle('');
                    setDescription('');
                  }}
                  className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Task title (required)"
                maxLength={140}
                required
                className="sm:col-span-2 px-3.5 py-2.5 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Subject (e.g., DBMS, C++, DSA)"
                maxLength={60}
                required
                className="px-3.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                aria-label="Priority"
                className="px-3.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
              >
                <option value="low">Low Priority</option>
                <option value="medium">Medium Priority</option>
                <option value="high">High Priority</option>
              </select>
              <div>
                <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">Due Date</label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">Reminder Note / Time</label>
                <input
                  type="time"
                  value={reminderAt}
                  onChange={(e) => setReminderAt(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm"
                />
              </div>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional study details or syllabus pages..."
                maxLength={600}
                className="sm:col-span-2 px-3.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
            </div>

            <button
              type="submit"
              disabled={savingTask}
              className="btn-cosmic-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-medium"
            >
              <Plus className="w-4 h-4" />
              {savingTask ? 'Saving...' : editingId ? 'Update Task' : 'Save Task'}
            </button>
          </form>

          {/* Task Filter & List */}
          <div className="glass-panel glass-panel-glow rounded-3xl p-5 space-y-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter tasks..."
                  className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
                />
              </div>
              {view === 'daily' && (
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
                  className="px-2.5 py-1.5 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
                />
              )}
              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value as 'all' | TaskPriority)}
                aria-label="Filter by priority"
                className="px-2.5 py-1.5 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
              >
                <option value="all">All Priorities</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'all' | 'pending' | 'completed')}
                aria-label="Filter by status"
                className="px-2.5 py-1.5 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
              >
                <option value="all">All Status</option>
                <option value="pending">Pending</option>
                <option value="completed">Completed</option>
              </select>
            </div>

            {filteredTasks.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                No tasks match this view yet. Add a task above to build your study schedule.
              </div>
            ) : (
              <div className="divide-y divide-slate-200/70 dark:divide-white/10">
                {filteredTasks.map((t) => (
                  <div key={t.id} className="py-3 flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() =>
                          updateItem('studyTasks', t.id, {
                            status: t.status === 'completed' ? 'pending' : 'completed',
                            completedAt: t.status === 'completed' ? '' : getTodayIsoDate(),
                          })
                        }
                        aria-label={`Mark ${t.title} as ${t.status === 'completed' ? 'pending' : 'completed'}`}
                        className="mt-0.5 shrink-0"
                      >
                        {t.status === 'completed' ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                        ) : (
                          <Circle className="w-5 h-5 text-slate-400 hover:text-violet-500" />
                        )}
                      </button>
                      <div className="min-w-0">
                        <p
                          className={`text-sm font-medium ${
                            t.status === 'completed'
                              ? 'line-through text-slate-400'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {t.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {t.subject} · {t.priority} priority
                          {t.dueDate ? ` · ${t.dueDate}` : ''}
                          {t.reminderAt ? ` · Reminder ${t.reminderAt}` : ''}
                        </p>
                        {t.description && (
                          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{t.description}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => startEditTask(t)}
                        aria-label="Edit task"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-violet-500"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(t)}
                        aria-label="Delete task"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Study Timer & Session History */}
        <div className="lg:col-span-5 space-y-5">
          <div className="glass-panel glass-panel-glow rounded-3xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Focus Study Timer
              </h2>
              <div className="inline-flex p-1 rounded-lg bg-slate-900/5 dark:bg-white/5 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setTimerMode('pomodoro');
                    resetTimer(pomodoroMinutes);
                  }}
                  className={`px-2.5 py-1 rounded-md font-medium ${
                    timerMode === 'pomodoro' ? 'bg-violet-600 text-white' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  Pomodoro
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTimerMode('stopwatch');
                    resetTimer();
                  }}
                  className={`px-2.5 py-1 rounded-md font-medium ${
                    timerMode === 'stopwatch' ? 'bg-violet-600 text-white' : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  Stopwatch
                </button>
              </div>
            </div>

            {timerMode === 'pomodoro' && (
              <div className="flex items-center justify-center gap-2">
                {[15, 25, 50].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setPomodoroMinutes(m);
                      resetTimer(m);
                    }}
                    className={`px-3 py-1 rounded-lg text-xs font-mono-num ${
                      pomodoroMinutes === m
                        ? 'bg-violet-600/20 text-violet-600 dark:text-violet-300 border border-violet-500/40'
                        : 'text-slate-500 dark:text-slate-400 hover:bg-slate-900/5 dark:hover:bg-white/5'
                    }`}
                  >
                    {m}m
                  </button>
                ))}
              </div>
            )}

            <div className="flex flex-col items-center justify-center py-3">
              <div className="relative flex items-center justify-center">
                <AnimatedProgressRing
                  percent={
                    timerMode === 'pomodoro'
                      ? Math.round((secondsLeft / Math.max(1, pomodoroMinutes * 60)) * 100)
                      : Math.min(100, Math.round((elapsedSeconds % 3600) / 36))
                  }
                  size={148}
                  strokeWidth={7}
                  color={timerRunning ? '#38BDF8' : '#8B5CF6'}
                  trackColor="rgba(148, 163, 184, 0.18)"
                  reducedMotion={preferences.reducedMotion}
                />
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <p className="font-mono-num text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
                    {mins}:{secs}
                  </p>
                  <span className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400 mt-0.5">
                    {timerRunning ? 'Focusing' : timerMode === 'pomodoro' ? 'Ready' : 'Stopwatch'}
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                value={timerSubject}
                onChange={(e) => setTimerSubject(e.target.value)}
                placeholder="Subject"
                maxLength={60}
                className="px-3 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
              />
              <input
                type="text"
                value={timerNotes}
                onChange={(e) => setTimerNotes(e.target.value)}
                placeholder="Session note..."
                maxLength={400}
                className="px-3 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
              />
            </div>

            <div className="flex items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => setTimerRunning((r) => !r)}
                className="btn-cosmic-primary inline-flex items-center gap-2 px-5 py-2 rounded-full text-sm font-medium"
              >
                {timerRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                {timerRunning ? 'Pause' : 'Start'}
              </button>
              <button
                type="button"
                onClick={() => resetTimer()}
                className="p-2 rounded-xl glass-panel-subtle text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                aria-label="Reset timer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleSaveTimerSession}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium"
              >
                <Save className="w-3.5 h-3.5" />
                Save Session
              </button>
            </div>

            <form onSubmit={handleLogManualSession} className="pt-4 border-t border-slate-200/70 dark:border-white/10 flex items-center gap-2">
              <input
                type="number"
                min={1}
                max={600}
                value={manualMinutes}
                onChange={(e) => setManualMinutes(e.target.value)}
                aria-label="Manual study minutes"
                className="w-24 px-3 py-1.5 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs font-mono-num"
              />
              <span className="text-xs text-slate-500 dark:text-slate-400">min offline</span>
              <button
                type="submit"
                className="ml-auto px-3 py-1.5 rounded-xl glass-panel-subtle text-xs font-medium text-violet-600 dark:text-violet-300 hover:border-violet-500/40"
              >
                Log Manual Session
              </button>
            </form>
          </div>

          {/* Study History */}
          <div className="glass-panel glass-panel-glow rounded-3xl p-5 space-y-3">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Study Session History
            </h2>
            {sortedSessions.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
                No study sessions recorded yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-200/70 dark:divide-white/10 max-h-64 overflow-y-auto">
                {sortedSessions.map((s) => (
                  <div key={s.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-800 dark:text-slate-100 truncate">
                        {s.subject}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {s.sessionDate} · {s.mode}
                        {s.notes ? ` · ${s.notes}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono-num text-xs font-semibold text-cyan-600 dark:text-cyan-400">
                        {s.durationMinutes}m
                      </span>
                      <button
                        type="button"
                        onClick={() => deleteItem('studySessions', s.id)}
                        aria-label="Delete study session"
                        className="p-1 text-slate-400 hover:text-rose-500"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Study Task"
        description={`Remove "${deleteTarget?.title}" from your planner?`}
        confirmLabel="Delete"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteItem('studyTasks', deleteTarget.id);
            setDeleteTarget(null);
            pushToast('Task removed.', 'info');
          }
        }}
      />
    </div>
  );
};
