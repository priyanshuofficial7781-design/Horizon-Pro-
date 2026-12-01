import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Info,
  Play,
  Plus,
  ShieldCheck,
  Trash2,
  Workflow,
  Zap,
} from 'lucide-react';
import {
  AppModuleId,
  AutomationActionType,
  AutomationTrigger,
} from '../types/horizon';
import { useHorizon } from '../context/HorizonContext';
import { generateDocId } from '../lib/validators';

interface AutomationStudioModuleProps {
  onNavigate?: (tab: AppModuleId) => void;
}

const TRIGGER_LABELS: Record<AutomationTrigger, string> = {
  mistake_captured: 'When a Mistake is Captured',
  coding_failed: 'When a Coding Submission Fails',
  study_session_logged: 'When a Study Session is Logged',
  task_completed: 'When a Study Task is Completed',
  qotd_completed: 'When Question of the Day is Completed',
  manual_run: 'Manual Run Only',
};

const ACTION_LABELS: Record<AutomationActionType, string> = {
  create_revision_task: 'Create Revision Task in Study Planner',
  create_notification: 'Add Notification Reminder',
  schedule_flashcard_focus: 'Prompt Flashcard Review',
  award_focus_nudge: 'Log Encouraging Focus Nudge',
};

const TEMPLATES: {
  name: string;
  trigger: AutomationTrigger;
  conditionLabel: string;
  actionType: AutomationActionType;
  actionPayload: string;
}[] = [
  {
    name: 'Post-Mistake Revision Task',
    trigger: 'mistake_captured',
    conditionLabel: 'On wrong practice or coding output quiz',
    actionType: 'create_revision_task',
    actionPayload: 'Review captured mistake concept for 15 mins',
  },
  {
    name: 'Coding Failure Review Alert',
    trigger: 'coding_failed',
    conditionLabel: 'On failed Coding Arena submission',
    actionType: 'create_notification',
    actionPayload: 'Revisit edge cases and trace failing test input',
  },
  {
    name: 'Study Session Focus Nudge',
    trigger: 'study_session_logged',
    conditionLabel: 'After logging deep work block',
    actionType: 'award_focus_nudge',
    actionPayload: 'Hydrate, stretch, and log 1 key takeaway in Notes',
  },
  {
    name: 'Daily QOTD Flashcard Prompt',
    trigger: 'qotd_completed',
    conditionLabel: 'After daily challenge submission',
    actionType: 'schedule_flashcard_focus',
    actionPayload: 'Review 5 due spaced-repetition flashcards',
  },
];

export const AutomationStudioModule: React.FC<AutomationStudioModuleProps> = ({ onNavigate }) => {
  const {
    user,
    automations,
    automationRuns,
    createItem,
    updateItem,
    deleteItem,
    triggerAutomationEvent,
    pushToast,
  } = useHorizon();

  const [name, setName] = useState('');
  const [trigger, setTrigger] = useState<AutomationTrigger>('mistake_captured');
  const [conditionLabel, setConditionLabel] = useState('');
  const [actionType, setActionType] = useState<AutomationActionType>('create_revision_task');
  const [actionPayload, setActionPayload] = useState('');
  const [requiresApproval, setRequiresApproval] = useState(true);
  const [runningId, setRunningId] = useState<string | null>(null);

  const sortedRuns = useMemo(
    () =>
      [...automationRuns].sort((a, b) =>
        (b.executedAt || '').localeCompare(a.executedAt || '')
      ),
    [automationRuns]
  );

  const handleCreateWorkflow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !name.trim()) return;
    const ok = await createItem('automations', generateDocId('auto'), {
      name: name.trim().slice(0, 100),
      trigger,
      conditionLabel: conditionLabel.trim().slice(0, 120),
      actionType,
      actionPayload: actionPayload.trim().slice(0, 160),
      enabled: true,
      requiresApproval,
      lastRunAt: '',
      runCount: 0,
    });
    if (ok) {
      pushToast(`Automation "${name.trim()}" saved.`, 'success');
      setName('');
      setConditionLabel('');
      setActionPayload('');
    }
  };

  const handleInstallTemplate = async (tpl: (typeof TEMPLATES)[number]) => {
    if (!user) return;
    const ok = await createItem('automations', generateDocId('auto'), {
      name: tpl.name,
      trigger: tpl.trigger,
      conditionLabel: tpl.conditionLabel,
      actionType: tpl.actionType,
      actionPayload: tpl.actionPayload,
      enabled: true,
      requiresApproval: false,
      lastRunAt: '',
      runCount: 0,
    });
    if (ok) pushToast(`Installed "${tpl.name}".`, 'success');
  };

  const handleManualApproveRun = async (wfId: string, wfTrigger: AutomationTrigger, payload?: string) => {
    setRunningId(wfId);
    try {
      await triggerAutomationEvent(wfTrigger, {
        approved: true,
        targetAutomationId: wfId,
        title: payload,
      });
    } finally {
      setRunningId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            Automation Studio
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Personal trigger-action study workflows with explicit approval safeguards and full run logs.
          </p>
        </div>

        {onNavigate && (
          <button
            type="button"
            onClick={() => onNavigate('planner')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full glass-panel-subtle text-xs font-medium text-cyan-600 dark:text-cyan-300"
          >
            <span>View Generated Tasks in Study Planner →</span>
          </button>
        )}
      </div>

      {/* Zero-Budget Honesty Banner */}
      <div className="rounded-2xl border border-cyan-400/35 bg-cyan-500/10 p-4 flex items-start gap-3 text-xs text-slate-700 dark:text-cyan-100">
        <Info className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
        <p>
          Automations run inside your active HORIZON browser session whenever real events occur (e.g., logging a study session, capturing a mistake, failing a coding test) or when you click <strong>Run Now</strong>. No paid background cloud cron server is used.
        </p>
      </div>

      {/* Quick Templates */}
      <div className="glass-panel rounded-3xl p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Zap className="w-4 h-4 text-amber-400" />
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            One-Click Study Workflow Templates
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {TEMPLATES.map((tpl) => (
            <div
              key={tpl.name}
              className="p-4 rounded-2xl glass-panel-subtle border border-transparent hover:border-cyan-400/40 transition-all flex flex-col justify-between space-y-3"
            >
              <div className="space-y-1">
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  {tpl.name}
                </h3>
                <p className="text-[11px] text-cyan-600 dark:text-cyan-300">
                  {TRIGGER_LABELS[tpl.trigger]}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  → {ACTION_LABELS[tpl.actionType]}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleInstallTemplate(tpl)}
                className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-full btn-cosmic-primary text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Install Workflow</span>
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Custom Workflow Builder */}
        <form
          onSubmit={handleCreateWorkflow}
          className="lg:col-span-5 glass-panel glass-panel-glow rounded-3xl p-5 space-y-4 h-fit"
        >
          <div className="flex items-center gap-2">
            <Workflow className="w-4 h-4 text-violet-400" />
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Create Custom Automation
            </h2>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">Workflow Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Auto-Schedule Mistake Revision"
              maxLength={100}
              className="w-full px-3.5 py-2 rounded-xl bg-white/75 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">Trigger Event</label>
            <select
              value={trigger}
              onChange={(e) => setTrigger(e.target.value as AutomationTrigger)}
              className="w-full px-3.5 py-2 rounded-xl bg-white/75 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-xs"
            >
              {Object.entries(TRIGGER_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Condition Note (Optional)
            </label>
            <input
              type="text"
              value={conditionLabel}
              onChange={(e) => setConditionLabel(e.target.value)}
              placeholder="e.g., Only for Intermediate or Advanced topics"
              maxLength={120}
              className="w-full px-3.5 py-2 rounded-xl bg-white/75 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-xs"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">Action</label>
            <select
              value={actionType}
              onChange={(e) => setActionType(e.target.value as AutomationActionType)}
              className="w-full px-3.5 py-2 rounded-xl bg-white/75 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-xs"
            >
              {Object.entries(ACTION_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Custom Task / Alert Message
            </label>
            <input
              type="text"
              value={actionPayload}
              onChange={(e) => setActionPayload(e.target.value)}
              placeholder="e.g., Revisit binary search invariants"
              maxLength={160}
              className="w-full px-3.5 py-2 rounded-xl bg-white/75 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-xs"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={requiresApproval}
              onChange={(e) => setRequiresApproval(e.target.checked)}
              className="rounded text-violet-600"
            />
            <span>Require manual approval before executing automatically</span>
          </label>

          <button
            type="submit"
            className="btn-cosmic-primary w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-semibold"
          >
            <Plus className="w-4 h-4" />
            <span>Save Automation Workflow</span>
          </button>
        </form>

        {/* Right: Active Workflows & Execution History */}
        <div className="lg:col-span-7 space-y-5">
          <div className="glass-panel rounded-3xl p-5 space-y-3">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Your Workflows ({automations.length})
            </h2>
            {automations.length === 0 ? (
              <div className="py-10 text-center space-y-2 border border-dashed border-slate-300 dark:border-white/10 rounded-2xl">
                <Workflow className="w-6 h-6 mx-auto text-slate-400" />
                <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  No active workflows yet
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Install a template above or create a custom trigger-action workflow on the left.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {automations.map((wf) => (
                  <div
                    key={wf.id}
                    className={`p-4 rounded-2xl glass-panel-subtle border border-transparent hover:border-violet-400/35 transition-all space-y-2 ${
                      !wf.enabled ? 'opacity-60' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-0.5 min-w-0">
                        <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {wf.name}
                        </h3>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {TRIGGER_LABELS[wf.trigger]} → {ACTION_LABELS[wf.actionType]}
                        </p>
                        {wf.actionPayload && (
                          <p className="text-xs text-slate-700 dark:text-slate-200">
                            Payload: {wf.actionPayload}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={runningId === wf.id}
                          onClick={() =>
                            void handleManualApproveRun(wf.id, wf.trigger, wf.actionPayload || wf.name)
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full btn-cosmic-primary text-[11px] font-semibold"
                        >
                          <Play className="w-3 h-3" />
                          <span>Run Now</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void updateItem('automations', wf.id, { enabled: !wf.enabled })}
                          className="px-2.5 py-1.5 rounded-full glass-panel-subtle text-[11px]"
                        >
                          {wf.enabled ? 'Disable' : 'Enable'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteItem('automations', wf.id)}
                          aria-label="Delete automation"
                          className="p-1.5 text-slate-400 hover:text-rose-500"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <ShieldCheck className="w-3 h-3 text-cyan-400" />
                        {wf.requiresApproval ? 'Manual Approval Gate' : 'Auto-Runs on Event'}
                      </span>
                      <span className="font-mono-num">Runs: {wf.runCount}</span>
                      {wf.lastRunAt && <span>Last: {wf.lastRunAt}</span>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Execution History */}
          <div className="glass-panel rounded-3xl p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-cyan-400" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Execution History ({sortedRuns.length})
              </h2>
            </div>
            {sortedRuns.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No workflow executions recorded yet.
              </p>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {sortedRuns.slice(0, 15).map((run) => (
                  <div
                    key={run.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl glass-panel-subtle text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 dark:text-white truncate">
                        {run.automationName}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {run.summary}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="inline-flex items-center gap-1 text-emerald-500 font-medium capitalize">
                        <CheckCircle2 className="w-3 h-3" />
                        {run.status}
                      </span>
                      <p className="text-[10px] font-mono-num text-slate-400">{run.executedAt}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
