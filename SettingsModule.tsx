import React, { useMemo, useState } from 'react';
import { sendPasswordResetEmail } from 'firebase/auth';
import {
  Bot,
  Cpu,
  Download,
  LogOut,
  Mic,
  Moon,
  Shield,
  Sun,
  Trash2,
  User as UserIcon,
  Workflow,
} from 'lucide-react';
import { auth, FIREBASE_DATABASE_ID, FIREBASE_PROJECT_ID, getFirebaseFriendlyError } from '../lib/firebase';
import { useHorizon } from '../context/HorizonContext';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { AiContextModuleKey, PerformanceMode } from '../types/horizon';
import { detectWebGlCapabilities } from '../lib/gpuCapabilities';
import { useVoiceAssistant } from '../hooks/useVoiceAssistant';
import { AnimatedCounter } from '../components/ui/HorizonMotion';

const AI_CONTEXT_OPTIONS: { key: AiContextModuleKey; label: string; desc: string }[] = [
  { key: 'planner', label: 'Study Planner & Sessions', desc: 'Study hours, tasks & focus goals' },
  { key: 'notes', label: 'Notes & Revision', desc: 'Saved study notes for recall & search' },
  { key: 'dsa', label: 'DSA & Coding', desc: 'Solved count & problems marked for revisit' },
  { key: 'goals', label: 'Personal Goals', desc: 'Milestone goals & progress counters' },
  { key: 'projects', label: 'Project Studio', desc: 'Active builds & milestones' },
  { key: 'career', label: 'Career Center', desc: 'Skills, resume focus & mock interviews' },
];

export const SettingsModule: React.FC = () => {
  const {
    user,
    profile,
    preferences,
    syncState,
    setTheme,
    updateProfile,
    updatePreferences,
    exportAllData,
    exportAiMemoriesJson,
    aiMemories,
    automations,
    automationRuns,
    signOut,
    deleteAccountAndData,
    pushToast,
  } = useHorizon();
  const voice = useVoiceAssistant();

  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [college, setCollege] = useState(profile?.college || '');
  const [semester, setSemester] = useState(profile?.semester || '');
  const [targetRole, setTargetRole] = useState(profile?.targetRole || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [dailyGoal, setDailyGoal] = useState(String(preferences.dailyGoalMinutes));
  const [reminderTime, setReminderTime] = useState(preferences.studyReminderTime || '19:00');
  const [profileSynced, setProfileSynced] = useState(false);

  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const webGlCaps = useMemo(() => detectWebGlCapabilities(), []);

  const activeAiModules =
    preferences.aiAllowedModules && preferences.aiAllowedModules.length > 0
      ? preferences.aiAllowedModules
      : (['planner', 'notes', 'dsa', 'goals', 'projects', 'career'] as AiContextModuleKey[]);

  const toggleAiModule = async (key: AiContextModuleKey) => {
    const exists = activeAiModules.includes(key);
    const next = exists ? activeAiModules.filter((m) => m !== key) : [...activeAiModules, key];
    await updatePreferences({ aiAllowedModules: next });
  };

  if (profile && !profileSynced) {
    setProfileSynced(true);
    setDisplayName(profile.displayName || '');
    setCollege(profile.college || '');
    setSemester(profile.semester || '');
    setTargetRole(profile.targetRole || '');
    setBio(profile.bio || '');
    setDailyGoal(String(preferences.dailyGoalMinutes || 60));
    setReminderTime(preferences.studyReminderTime || '19:00');
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return;
    await updateProfile({
      displayName: displayName.trim().slice(0, 80),
      college: college.trim().slice(0, 120),
      semester: semester.trim().slice(0, 40),
      targetRole: targetRole.trim().slice(0, 80),
      bio: bio.trim().slice(0, 500),
    });
    const mins = Math.max(15, Math.min(720, Math.round(Number(dailyGoal) || 60)));
    await updatePreferences({
      dailyGoalMinutes: mins,
      studyReminderTime: reminderTime.slice(0, 10),
    });
    pushToast('Profile and preferences saved.', 'success');
  };

  const handlePasswordReset = async () => {
    if (!user?.email) return;
    try {
      await sendPasswordResetEmail(auth, user.email);
      pushToast(`Password reset email sent to ${user.email}.`, 'success');
    } catch (err) {
      pushToast(getFirebaseFriendlyError(err), 'error');
    }
  };

  return (
    <div className="space-y-6 max-w-4xl holographic-stage">
      <div className="glass-panel-elevated glass-panel-glow rounded-3xl px-5 py-4 flex items-center gap-3.5 border border-slate-200/70 dark:border-[#B66BFF]/25">
        <div className="w-10 h-10 rounded-2xl clay-icon bg-gradient-to-br from-[#873CFF]/25 to-[#28E5FF]/20 border border-[#B66BFF]/35 flex items-center justify-center text-[#873CFF] dark:text-[#28E5FF] shrink-0">
          <Cpu className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-[#F5F5FF] truncate">
            Settings
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 truncate">
            Manage your academic profile, spatial depth, theme, synchronization, and account security.
          </p>
        </div>
      </div>

      {/* Profile & Preferences Form */}
      <form onSubmit={handleSaveProfile} className="glass-panel glass-panel-glow holographic-depth-card rounded-3xl p-6 space-y-5">
        <div className="flex items-center gap-2">
          <UserIcon className="w-4 h-4 text-violet-500" />
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Profile &amp; Study Goals
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Display Name
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={80}
              required
              className="w-full px-3.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Email Address
            </label>
            <input
              type="email"
              value={user?.email || ''}
              disabled
              className="w-full px-3.5 py-2 rounded-xl bg-slate-100/70 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              College / University
            </label>
            <input
              type="text"
              value={college}
              onChange={(e) => setCollege(e.target.value)}
              placeholder="e.g., BCA College"
              maxLength={120}
              className="w-full px-3.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Semester / Year
            </label>
            <input
              type="text"
              value={semester}
              onChange={(e) => setSemester(e.target.value)}
              placeholder="e.g., 4th Semester"
              maxLength={40}
              className="w-full px-3.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Target Career Role
            </label>
            <input
              type="text"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              placeholder="e.g., Software Developer / Data Analyst"
              maxLength={80}
              className="w-full px-3.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Daily Goal (min)
              </label>
              <input
                type="number"
                min={15}
                max={720}
                value={dailyGoal}
                onChange={(e) => setDailyGoal(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Reminder Time
              </label>
              <input
                type="time"
                value={reminderTime}
                onChange={(e) => setReminderTime(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm"
              />
            </div>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Learning Bio
            </label>
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Short note about your learning goals..."
              maxLength={500}
              className="w-full px-3.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm"
            />
          </div>
        </div>

        <button
          type="submit"
          className="btn-cosmic-primary px-6 py-2.5 rounded-full text-sm font-medium"
        >
          Save Changes
        </button>
      </form>

      {/* Appearance & Sync */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="glass-panel glass-panel-glow rounded-3xl p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Theme Appearance
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`p-3.5 rounded-xl border text-left flex items-center gap-2.5 transition-all ${
                preferences.theme === 'dark'
                  ? 'border-violet-500 bg-violet-600/20 text-white shadow-sm'
                  : 'glass-panel-subtle border-transparent text-slate-600 dark:text-slate-300 hover:border-violet-400/40'
              }`}
            >
              <Moon className="w-4 h-4 text-violet-400" />
              <span className="text-sm font-medium">Dark Mode</span>
            </button>
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`p-3.5 rounded-xl border text-left flex items-center gap-2.5 transition-all ${
                preferences.theme === 'light'
                  ? 'border-violet-500 bg-violet-600/15 text-slate-900 shadow-sm'
                  : 'glass-panel-subtle border-transparent text-slate-600 dark:text-slate-300 hover:border-violet-400/40'
              }`}
            >
              <Sun className="w-4 h-4 text-amber-500" />
              <span className="text-sm font-medium">Light Mode</span>
            </button>
          </div>
        </div>

        <div className="glass-panel glass-panel-glow rounded-3xl p-6 space-y-3">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Cloud Synchronization
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Status: <span className="font-semibold capitalize">{syncState}</span>
          </p>
          <p className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
            Project: {FIREBASE_PROJECT_ID} · DB: {FIREBASE_DATABASE_ID}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Sign in with the same account on any device to access your synchronized records.
          </p>
        </div>
      </div>

      {/* HORIZON AI Data Authorization & 3D Performance */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="glass-panel glass-panel-glow rounded-3xl p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <Bot className="w-4 h-4 text-cyan-500" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                HORIZON AI Data Authorization
              </h2>
            </div>
            <button
              type="button"
              onClick={() => updatePreferences({ aiDataOptIn: !preferences.aiDataOptIn })}
              className={`px-3.5 py-1 rounded-full text-xs font-semibold transition-colors ${
                preferences.aiDataOptIn
                  ? 'btn-cosmic-primary'
                  : 'glass-panel-subtle text-slate-600 dark:text-slate-300'
              }`}
            >
              {preferences.aiDataOptIn ? 'Enabled' : 'Disabled'}
            </button>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            Opt-in permission controlling which saved workspace modules HORIZON AI may read for personalized guidance.
          </p>

          <div className="space-y-2">
            {AI_CONTEXT_OPTIONS.map((opt) => {
              const checked = activeAiModules.includes(opt.key);
              return (
                <label
                  key={opt.key}
                  className={`flex items-start gap-2.5 p-2.5 rounded-2xl glass-panel-subtle cursor-pointer ${
                    !preferences.aiDataOptIn ? 'opacity-55' : ''
                  }`}
                >
                  <input
                    type="checkbox"
                    disabled={!preferences.aiDataOptIn}
                    checked={checked}
                    onChange={() => toggleAiModule(opt.key)}
                    className="mt-0.5 rounded border-slate-300 text-violet-600"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">{opt.label}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{opt.desc}</p>
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        <div className="glass-panel glass-panel-glow rounded-3xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-violet-500" />
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              3D Graphics &amp; Accessibility
            </h2>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300">
              3D Render Performance Mode
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(['auto', 'high', 'balanced'] as PerformanceMode[]).map((pm) => (
                <button
                  key={pm}
                  type="button"
                  onClick={() => updatePreferences({ performanceMode: pm })}
                  className={`py-2 px-2.5 rounded-xl text-xs font-medium capitalize border transition-colors ${
                    (preferences.performanceMode || 'auto') === pm
                      ? 'border-cyan-400 bg-cyan-500/15 text-cyan-700 dark:text-cyan-200'
                      : 'glass-panel-subtle border-transparent text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {pm}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center justify-between gap-3 p-3 rounded-2xl glass-panel-subtle cursor-pointer">
            <div>
              <p className="text-xs font-semibold text-slate-900 dark:text-white">Holographic 3D Dashboard Depth</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Subtle perspective elevation on Home cards</p>
            </div>
            <input
              type="checkbox"
              checked={preferences.holographicDepth !== false}
              onChange={(e) => updatePreferences({ holographicDepth: e.target.checked })}
              className="rounded border-slate-300 text-violet-600"
            />
          </label>

          <label className="flex items-center justify-between gap-3 p-3 rounded-2xl glass-panel-subtle cursor-pointer">
            <div>
              <p className="text-xs font-semibold text-slate-900 dark:text-white">Reduced Motion</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Softens 3D orbital speeds &amp; disables card tilt</p>
            </div>
            <input
              type="checkbox"
              checked={Boolean(preferences.reducedMotion)}
              onChange={(e) => updatePreferences({ reducedMotion: e.target.checked })}
              className="rounded border-slate-300 text-violet-600"
            />
          </label>

          <div className="p-3 rounded-2xl glass-panel-subtle text-[11px] text-slate-500 dark:text-slate-400 space-y-0.5">
            <p>
              WebGL Renderer: <span className="font-mono-num text-slate-700 dark:text-slate-200">{webGlCaps.rendererName}</span>
            </p>
            <p>
              Detected Profile: <span className="capitalize font-semibold">{webGlCaps.gpuTier}</span>
              {webGlCaps.isSoftwareGl ? ' (Software WebGL pacing active)' : ''}
            </p>
          </div>
        </div>
      </div>

      {/* HORIZON AI Voice & Personal AI Memory / Automation Summary */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="glass-panel glass-panel-glow rounded-3xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Mic className="w-4 h-4 text-cyan-500" />
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              HORIZON AI Voice &amp; Microphone Consent
            </h2>
          </div>

          <label className="flex items-center justify-between gap-3 p-3 rounded-2xl glass-panel-subtle cursor-pointer">
            <div>
              <p className="text-xs font-semibold text-slate-900 dark:text-white">Microphone Speech Consent</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Allow browser Web Speech API mic listening inside HORIZON AI
              </p>
            </div>
            <input
              type="checkbox"
              checked={Boolean(preferences.voiceMicConsent)}
              onChange={(e) => updatePreferences({ voiceMicConsent: e.target.checked })}
              className="rounded border-slate-300 text-violet-600"
            />
          </label>

          <label className="flex items-center justify-between gap-3 p-3 rounded-2xl glass-panel-subtle cursor-pointer">
            <div>
              <p className="text-xs font-semibold text-slate-900 dark:text-white">Auto-Speak AI Replies</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Read HORIZON AI responses aloud using free browser TTS
              </p>
            </div>
            <input
              type="checkbox"
              checked={preferences.voiceAutoSpeak !== false}
              onChange={(e) => updatePreferences({ voiceAutoSpeak: e.target.checked })}
              className="rounded border-slate-300 text-violet-600"
            />
          </label>

          <label className="flex items-center justify-between gap-3 p-3 rounded-2xl glass-panel-subtle cursor-pointer">
            <div>
              <p className="text-xs font-semibold text-slate-900 dark:text-white">Continuous Voice Loop</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Automatically resume listening after assistant finishes speaking
              </p>
            </div>
            <input
              type="checkbox"
              checked={Boolean(preferences.voiceContinuous)}
              onChange={(e) => updatePreferences({ voiceContinuous: e.target.checked })}
              className="rounded border-slate-300 text-violet-600"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-slate-600 dark:text-slate-300 font-medium">Speech Rate</span>
                <span className="font-mono-num text-cyan-600 dark:text-cyan-300">
                  {(preferences.voiceRate ?? 1).toFixed(2)}x
                </span>
              </div>
              <input
                type="range"
                min={0.7}
                max={1.5}
                step={0.05}
                value={preferences.voiceRate ?? 1}
                onChange={(e) => updatePreferences({ voiceRate: Number(e.target.value) })}
                className="w-full accent-cyan-400"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Recognition Language
              </label>
              <select
                value={preferences.voiceLang || 'en-US'}
                onChange={(e) => updatePreferences({ voiceLang: e.target.value })}
                className="w-full px-3 py-1.5 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
              >
                <option value="en-US">English (US)</option>
                <option value="en-IN">English (India)</option>
                <option value="en-GB">English (UK)</option>
              </select>
            </div>
          </div>

          {voice.availableVoices.length > 0 && (
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                System TTS Voice
              </label>
              <select
                value={preferences.voiceName || ''}
                onChange={(e) => updatePreferences({ voiceName: e.target.value })}
                className="w-full px-3 py-1.5 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
              >
                <option value="">System Default Voice</option>
                {voice.availableVoices.slice(0, 20).map((v) => (
                  <option key={v.name} value={v.name}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="glass-panel glass-panel-glow rounded-3xl p-6 space-y-4 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Workflow className="w-4 h-4 text-violet-500" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Personal AI Memory &amp; Automation Summary
              </h2>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400">
              All saved memories and event-driven workflows live in your private Firestore account and can be exported or edited anytime.
            </p>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3.5 rounded-2xl glass-panel-subtle">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Saved AI Memories</p>
                <p className="font-mono-num text-xl font-bold text-slate-900 dark:text-white mt-0.5">
                  <AnimatedCounter value={aiMemories.length} reducedMotion={preferences.reducedMotion} />
                </p>
                <p className="text-[11px] text-cyan-600 dark:text-cyan-300">
                  {aiMemories.filter((m) => m.active).length} active · {aiMemories.filter((m) => m.pinned).length} pinned
                </p>
              </div>
              <div className="p-3.5 rounded-2xl glass-panel-subtle">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Personal Automations</p>
                <p className="font-mono-num text-xl font-bold text-slate-900 dark:text-white mt-0.5">
                  <AnimatedCounter value={automations.length} reducedMotion={preferences.reducedMotion} />
                </p>
                <p className="text-[11px] text-violet-600 dark:text-violet-300">
                  {automations.filter((a) => a.enabled).length} enabled · {automationRuns.length} runs
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={exportAiMemoriesJson}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full glass-panel-subtle text-xs font-medium text-slate-800 dark:text-slate-100 hover:border-cyan-400/50"
          >
            <Download className="w-4 h-4 text-cyan-500" />
            Export Personal AI Memory (JSON)
          </button>
        </div>
      </div>

      {/* Data Export, Security & Account Actions */}
      <div className="glass-panel glass-panel-glow rounded-3xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-cyan-500" />
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Account Security &amp; Data Control
          </h2>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={exportAllData}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full glass-panel-subtle text-xs font-medium text-slate-800 dark:text-slate-100 hover:border-violet-500/40"
          >
            <Download className="w-4 h-4 text-cyan-500" />
            Export Personal Data (JSON)
          </button>

          {user?.providerData.some((p) => p.providerId === 'password') && (
            <button
              type="button"
              onClick={handlePasswordReset}
              className="px-4 py-2 rounded-full glass-panel-subtle text-xs font-medium text-slate-800 dark:text-slate-100 hover:border-violet-500/40"
            >
              Send Password Reset Email
            </button>
          )}

          <button
            type="button"
            onClick={signOut}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full glass-panel-subtle text-xs font-medium text-slate-800 dark:text-slate-100 hover:border-violet-500/40"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>

          <button
            type="button"
            onClick={() => setConfirmDeleteOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-rose-500/35 bg-rose-500/10 text-xs font-medium text-rose-600 dark:text-rose-300 hover:bg-rose-500/20 ml-auto"
          >
            <Trash2 className="w-4 h-4" />
            Delete Account
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Permanently Delete Account?"
        description="This will erase all your HORIZON tasks, notes, study sessions, coding submissions, projects, AI memories, and account profile from Cloud Firestore. This cannot be undone."
        confirmLabel="Delete Forever"
        danger
        busy={deleting}
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={async () => {
          setDeleting(true);
          const res = await deleteAccountAndData();
          setDeleting(false);
          if (!res.ok) {
            pushToast(res.error || 'Could not delete account.', 'error');
          }
          setConfirmDeleteOpen(false);
        }}
      />
    </div>
  );
};
