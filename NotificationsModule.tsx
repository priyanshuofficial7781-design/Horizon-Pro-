import React, { useMemo, useState } from 'react';
import { Bell, Check, Plus, Trash2 } from 'lucide-react';
import { useHorizon } from '../context/HorizonContext';
import { AppModuleId, NotificationItem } from '../types/horizon';
import { generateDocId, getTodayIsoDate } from '../lib/validators';

export const NotificationsModule: React.FC<{ onNavigate: (tab: AppModuleId) => void }> = ({
  onNavigate,
}) => {
  const {
    notifications,
    studyTasks,
    notes,
    projects,
    preferences,
    updatePreferences,
    createItem,
    updateItem,
    deleteItem,
    pushToast,
  } = useHorizon();

  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [type, setType] = useState<NotificationItem['type']>('study');
  const [scheduledFor, setScheduledFor] = useState(getTodayIsoDate());
  const [permissionStatus, setPermissionStatus] = useState<string>(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );

  const today = getTodayIsoDate();

  const autoReminders = useMemo(() => {
    const list: { id: string; title: string; detail: string; tab: AppModuleId }[] = [];
    studyTasks
      .filter((t) => t.status === 'pending' && t.dueDate && t.dueDate <= today)
      .forEach((t) => {
        list.push({
          id: `due_${t.id}`,
          title: `Task due: ${t.title}`,
          detail: `${t.subject} · Due ${t.dueDate}`,
          tab: 'planner',
        });
      });
    notes
      .filter((n) => n.nextRevisionDate && n.nextRevisionDate <= today)
      .forEach((n) => {
        list.push({
          id: `revdue_${n.id}`,
          title: `Revision due: ${n.title}`,
          detail: `${n.category} · Scheduled ${n.nextRevisionDate}`,
          tab: 'smart_practice',
        });
      });
    projects
      .filter((p) => p.status !== 'completed' && p.targetDate && p.targetDate <= today)
      .forEach((p) => {
        list.push({
          id: `projdue_${p.id}`,
          title: `Project target date: ${p.title}`,
          detail: `${p.category} · Target ${p.targetDate}`,
          tab: 'projects',
        });
      });
    return list;
  }, [notes, projects, studyTasks, today]);

  const handleRequestBrowserPermission = async () => {
    if (typeof Notification === 'undefined') {
      pushToast('Browser notifications are not supported in this browser.', 'error');
      return;
    }
    const result = await Notification.requestPermission();
    setPermissionStatus(result);
    if (result === 'granted') {
      await updatePreferences({ notificationsEnabled: true });
      new Notification('HORIZON 3.0', {
        body: 'Study and deadline reminders are now enabled.',
      });
      pushToast('Browser notifications enabled.', 'success');
    } else {
      await updatePreferences({ notificationsEnabled: false });
      pushToast('Browser notification permission was not granted.', 'info');
    }
  };

  const handleCreateReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) return;
    const ok = await createItem('notifications', generateDocId('notif'), {
      title: title.trim().slice(0, 120),
      message: message.trim().slice(0, 300),
      type,
      read: false,
      scheduledFor,
      actionTab: type === 'task' ? 'planner' : type === 'revision' ? 'notes' : 'dashboard',
    });
    if (ok) {
      setTitle('');
      setMessage('');
      pushToast('Reminder saved.', 'success');
      if (permissionStatus === 'granted' && preferences.notificationsEnabled) {
        new Notification(title.trim(), { body: message.trim() });
      }
    }
  };

  return (
    <div className="space-y-6 holographic-stage">
      <div className="glass-panel-elevated glass-panel-glow rounded-3xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-slate-200/70 dark:border-[#B66BFF]/25">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl clay-icon bg-gradient-to-br from-[#873CFF]/25 to-[#28E5FF]/20 border border-[#B66BFF]/35 flex items-center justify-center text-[#873CFF] dark:text-[#28E5FF] shrink-0">
            <Bell className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-[#F5F5FF] truncate">
              Notifications &amp; Reminders
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 truncate">
              Stay on top of task deadlines, revision schedules, and project milestones.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleRequestBrowserPermission}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl glass-panel-subtle clay-chip text-xs font-semibold text-slate-700 dark:text-[#F5F5FF] hover:border-[#28E5FF]/55 self-start shrink-0 whitespace-nowrap"
        >
          <Bell className="w-4 h-4 text-[#873CFF] dark:text-[#28E5FF]" />
          {permissionStatus === 'granted'
            ? 'Browser Alerts Active'
            : permissionStatus === 'denied'
              ? 'Browser Alerts Blocked'
              : 'Enable Browser Alerts'}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleCreateReminder} className="lg:col-span-5 glass-panel glass-panel-glow holographic-depth-card rounded-3xl p-5 space-y-3.5 h-fit">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Create Study Reminder
          </h2>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Reminder title"
            maxLength={120}
            required
            className="w-full px-3.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm"
          />
          <div className="grid grid-cols-2 gap-2.5">
            <select
              value={type}
              onChange={(e) => setType(e.target.value as NotificationItem['type'])}
              aria-label="Reminder category"
              className="px-3 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
            >
              <option value="study">Study</option>
              <option value="task">Task</option>
              <option value="deadline">Deadline</option>
              <option value="milestone">Milestone</option>
              <option value="revision">Revision</option>
            </select>
            <input
              type="date"
              value={scheduledFor}
              onChange={(e) => setScheduledFor(e.target.value)}
              className="px-3 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
            />
          </div>
          <textarea
            rows={3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Reminder details..."
            maxLength={300}
            required
            className="w-full px-3.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
          />
          <button
            type="submit"
            className="btn-cosmic-primary w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-full text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            Save Reminder
          </button>
        </form>

        <div className="lg:col-span-7 space-y-5">
          {/* Active Due Alerts */}
          <div className="glass-panel glass-panel-glow rounded-3xl p-5 space-y-3">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Due Today &amp; Upcoming Deadlines
            </h2>
            {autoReminders.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
                No overdue tasks, revisions, or project milestones right now.
              </p>
            ) : (
              <div className="divide-y divide-slate-200/70 dark:divide-white/10">
                {autoReminders.map((rem) => (
                  <button
                    key={rem.id}
                    type="button"
                    onClick={() => onNavigate(rem.tab)}
                    className="w-full py-2.5 text-left flex items-center justify-between gap-3 hover:bg-slate-900/5 dark:hover:bg-white/5 px-2 rounded-lg"
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-900 dark:text-white">{rem.title}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{rem.detail}</p>
                    </div>
                    <span className="text-xs text-violet-600 dark:text-violet-400">Open</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Saved Custom Notifications */}
          <div className="glass-panel glass-panel-glow rounded-3xl p-5 space-y-3">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Custom Reminders
            </h2>
            {notifications.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
                No custom reminders created yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-200/70 dark:divide-white/10">
                {notifications.map((n) => (
                  <div key={n.id} className="py-3 flex items-start justify-between gap-3">
                    <div>
                      <p className={`text-sm font-medium ${n.read ? 'text-slate-400' : 'text-slate-900 dark:text-white'}`}>
                        {n.title}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{n.message}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                        {n.type} {n.scheduledFor ? `· ${n.scheduledFor}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => updateItem('notifications', n.id, { read: !n.read })}
                        aria-label={n.read ? 'Mark unread' : 'Mark read'}
                        className={`p-1.5 rounded-lg ${n.read ? 'text-emerald-500' : 'text-slate-400 hover:text-emerald-500'}`}
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteItem('notifications', n.id)}
                        aria-label="Delete reminder"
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
      </div>
    </div>
  );
};
