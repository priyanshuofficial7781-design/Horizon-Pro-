import React, { useMemo, useState } from 'react';
import { BarChart2, CheckCircle2, Database, Plus, RotateCcw } from 'lucide-react';
import { useHorizon } from '../context/HorizonContext';
import { DATA_ANALYTICS_TOPICS, DataAnalyticsTopicTemplate } from '../data/roadmaps';
import { ProgressStatus } from '../types/horizon';
import { AnimatedProgressRing } from '../components/ui/HorizonMotion';

export const DataAnalyticsModule: React.FC = () => {
  const { user, preferences, analyticsProgress, createItem, updateItem, metrics, pushToast } = useHorizon();

  const [selectedTool, setSelectedTool] = useState<string>('All');
  const [editingTopicKey, setEditingTopicKey] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState('');

  const progressMap = useMemo(() => {
    const m = new Map<string, (typeof analyticsProgress)[number]>();
    analyticsProgress.forEach((p) => m.set(p.topicKey, p));
    return m;
  }, [analyticsProgress]);

  const tools = ['All', 'Excel', 'SQL', 'Python', 'Statistics', 'Data Visualization', 'Power BI'];

  const filteredTopics = useMemo(
    () => DATA_ANALYTICS_TOPICS.filter((t) => selectedTool === 'All' || t.tool === selectedTool),
    [selectedTool]
  );

  const totalPracticeLogs = useMemo(
    () => analyticsProgress.reduce((sum, item) => sum + (item.practiceCount || 0), 0),
    [analyticsProgress]
  );

  const upsertAnalytics = async (
    tpl: DataAnalyticsTopicTemplate,
    patch: Partial<{
      status: ProgressStatus;
      practiceCount: number;
      notes: string;
      needsRevision: boolean;
    }>
  ) => {
    if (!user) return;
    const existing = progressMap.get(tpl.topicKey);
    const docId = `${user.uid}_${tpl.topicKey}`;

    if (!existing) {
      await createItem('dataAnalyticsProgress', docId, {
        topicKey: tpl.topicKey,
        title: tpl.title,
        tool: tpl.tool,
        status: patch.status ?? 'in_progress',
        practiceCount: patch.practiceCount ?? 0,
        notes: (patch.notes ?? '').slice(0, 1500),
        needsRevision: patch.needsRevision ?? false,
      });
    } else {
      await updateItem('dataAnalyticsProgress', existing.id, {
        status: patch.status ?? existing.status,
        practiceCount: patch.practiceCount ?? existing.practiceCount,
        notes: (patch.notes ?? existing.notes ?? '').slice(0, 1500),
        needsRevision: patch.needsRevision ?? existing.needsRevision,
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            Data Analytics Center
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Excel, SQL, Python, Statistics, Data Visualization, and Power BI roadmap with real practice logs.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="glass-panel-subtle px-3.5 py-1.5 rounded-full text-xs font-mono-num flex items-center gap-2.5">
            <AnimatedProgressRing
              percent={metrics.analyticsProgressPercent}
              size={28}
              strokeWidth={3.5}
              color="#10B981"
              reducedMotion={preferences.reducedMotion}
            />
            <span>{totalPracticeLogs} practice drills · {metrics.analyticsProgressPercent}%</span>
          </div>
        </div>
      </div>

      {/* Tool Filter Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {tools.map((tool) => (
          <button
            key={tool}
            type="button"
            onClick={() => setSelectedTool(tool)}
            className={`px-4 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all ${
              selectedTool === tool
                ? 'btn-cosmic-primary'
                : 'glass-panel-subtle text-slate-700 dark:text-slate-300 hover:border-violet-400/50'
            }`}
          >
            {tool}
          </button>
        ))}
      </div>

      {/* Topic Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredTopics.map((tpl) => {
          const rec = progressMap.get(tpl.topicKey);
          const status = rec?.status ?? 'not_started';
          const count = rec?.practiceCount ?? 0;
          const isEditing = editingTopicKey === tpl.topicKey;

          return (
            <div key={tpl.topicKey} className="glass-panel glass-panel-glow rounded-3xl p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-cyan-600 dark:text-cyan-400">
                    {tpl.tool} · {status === 'completed' ? 'Completed' : status === 'in_progress' ? 'In Progress' : 'Not Started'}
                  </p>
                  <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white mt-0.5">
                    {tpl.title}
                  </h2>
                </div>
                <select
                  value={status}
                  onChange={(e) => upsertAnalytics(tpl, { status: e.target.value as ProgressStatus })}
                  aria-label={`Status for ${tpl.tool}`}
                  className="px-2.5 py-1 rounded-lg bg-white/70 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-xs"
                >
                  <option value="not_started">Not Started</option>
                  <option value="in_progress">In Progress</option>
                  <option value="completed">Completed</option>
                </select>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{tpl.summary}</p>

              <div className="p-3 rounded-xl glass-panel-subtle text-xs text-slate-600 dark:text-slate-300">
                <span className="font-semibold text-slate-800 dark:text-slate-100">Project Idea: </span>
                {tpl.projectIdea}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await upsertAnalytics(tpl, {
                        practiceCount: count + 1,
                        status: status === 'not_started' ? 'in_progress' : status,
                      });
                      pushToast(`Logged ${tpl.tool} practice session.`, 'success');
                    }}
                    className="btn-cosmic-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Log Practice ({count})
                  </button>
                  <button
                    type="button"
                    onClick={() => upsertAnalytics(tpl, { needsRevision: !rec?.needsRevision })}
                    className={`p-1.5 rounded-lg glass-panel-subtle ${rec?.needsRevision ? 'text-cyan-400' : 'text-slate-400'}`}
                    aria-label="Toggle revision"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (isEditing) {
                      setEditingTopicKey(null);
                    } else {
                      setEditingTopicKey(tpl.topicKey);
                      setNotesDraft(rec?.notes || '');
                    }
                  }}
                  className="text-xs text-violet-600 dark:text-violet-400 hover:underline"
                >
                  {isEditing ? 'Close Notes' : rec?.notes ? 'Edit Notes' : 'Add Notes'}
                </button>
              </div>

              {isEditing && (
                <div className="pt-2 border-t border-slate-200/70 dark:border-white/10 space-y-2">
                  <textarea
                    rows={3}
                    value={notesDraft}
                    onChange={(e) => setNotesDraft(e.target.value)}
                    placeholder="SQL queries, DAX formulas, Pandas snippets, or project notes..."
                    maxLength={1500}
                    className="w-full px-3 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
                  />
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={async () => {
                        await upsertAnalytics(tpl, { notes: notesDraft });
                        setEditingTopicKey(null);
                        pushToast('Data Analytics notes saved.', 'success');
                      }}
                      className="px-3.5 py-1.5 rounded-lg bg-violet-600 text-white text-xs font-medium"
                    >
                      Save Notes
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Tool Breakdown Analytics */}
      <div className="glass-panel glass-panel-glow rounded-3xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <BarChart2 className="w-4 h-4 text-cyan-500" />
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Analytics Track Progress Summary
          </h2>
        </div>

        {analyticsProgress.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-500 dark:text-slate-400 flex flex-col items-center gap-2">
            <Database className="w-6 h-6 text-slate-400" />
            <span>Log your first SQL, Python, Excel, or Power BI practice session above to populate progress.</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {DATA_ANALYTICS_TOPICS.map((t) => {
              const rec = progressMap.get(t.topicKey);
              const pct = rec?.status === 'completed' ? 100 : rec?.status === 'in_progress' ? 50 : 0;
              return (
                <div key={t.topicKey} className="p-3.5 rounded-xl glass-panel-subtle space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800 dark:text-slate-100">{t.tool}</span>
                    <span className="font-mono-num text-slate-500 dark:text-slate-400">
                      {rec?.practiceCount ?? 0} drills · {pct}%
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                    <div className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-violet-500 transition-all duration-500" style={{ width: `${pct}%` }} />
                  </div>
                  {rec?.status === 'completed' && (
                    <p className="text-[11px] text-emerald-500 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" /> Track completed
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
