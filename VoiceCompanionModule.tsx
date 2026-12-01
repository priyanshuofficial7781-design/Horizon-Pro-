import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Download,
  Loader2,
  Mic,
  MicOff,
  Pause,
  Play,
  Radio,
  Send,
  Settings2,
  Shield,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AiAgentId, AppModuleId, VoiceCommandAction } from '../types/horizon';
import { useHorizon } from '../context/HorizonContext';
import { ThreeAiCoreOrb } from '../components/three/ThreeAiCoreOrb';
import { parseVoiceActionCommand, useVoiceAssistant } from '../hooks/useVoiceAssistant';
import { buildAuthorizedWorkspaceSummary } from '../lib/aiContextBuilder';
import { searchKnowledgeSources } from '../lib/knowledgeParser';
import { generateDocId, getTodayIsoDate } from '../lib/validators';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { AI_AGENTS_CATALOG } from '../data/aiAgents';
import { AnimatePresence, motion } from 'framer-motion';
import { HORIZON_EASE } from '../components/ui/HorizonMotion';

interface VoiceCompanionModuleProps {
  onNavigate: (tab: AppModuleId) => void;
}

interface VoiceTurnEntry {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  agentId?: AiAgentId;
  actionTab?: AppModuleId | '';
  actionLabel?: string;
}

export const VoiceCompanionModule: React.FC<VoiceCompanionModuleProps> = ({ onNavigate }) => {
  const {
    user,
    profile,
    preferences,
    updatePreferences,
    metrics,
    gamificationProfile,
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
    aiMemories,
    codingProgress,
    goals,
    knowledgeDocs,
    isOnline,
    aiCoreState,
    setAiCoreState,
    setAiCoreAudioLevel,
    lastAiAgent,
    setLastAiAgent,
    setAiHandoffQuestion,
    createItem,
    saveAiMemory,
    pushToast,
  } = useHorizon();

  const [turns, setTurns] = useState<VoiceTurnEntry[]>([]);
  const [textInput, setTextInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [showVoiceSettings, setShowVoiceSettings] = useState(false);
  const [pendingAction, setPendingAction] = useState<VoiceCommandAction | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const autoRestartRef = useRef(false);
  const feedEndRef = useRef<HTMLDivElement | null>(null);

  const authSummary = useMemo(
    () =>
      buildAuthorizedWorkspaceSummary({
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
        aiMemories,
        codingProgress,
        goals,
      }),
    [
      aiMemories,
      analyticsProgress,
      careerMilestones,
      codingProgress,
      courseProgress,
      courses,
      cyberProgress,
      dsaProblems,
      goals,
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

  const activeMemoriesSummary = useMemo(
    () =>
      aiMemories
        .filter((m) => m.active)
        .slice(0, 12)
        .map((m) => `[${m.category} · ${m.origin}] ${m.title}: ${m.content}`)
        .join('\n'),
    [aiMemories]
  );

  const appendTurn = useCallback((entry: Omit<VoiceTurnEntry, 'id' | 'timestamp'>) => {
    setTurns((prev) => [
      ...prev.slice(-30),
      {
        ...entry,
        id: generateDocId('vturn'),
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
  }, []);

  const handleVoiceAction = useCallback(
    async (transcript: string) => {
      const cleaned = transcript.trim();
      if (!cleaned || loading) return;

      appendTurn({ role: 'user', text: cleaned });
      const action = parseVoiceActionCommand(cleaned);

      // Destructive or task-mutation commands always open ConfirmDialog first
      if (action.requiresConfirmation) {
        setPendingAction(action);
        appendTurn({
          role: 'assistant',
          text: `Confirmation needed before proceeding: ${action.label}. Please approve or cancel in the dialog.`,
          agentId: 'personal_assistant',
        });
        return;
      }

      if (action.type === 'navigate' && action.targetTab) {
        const reply = `Opening ${action.label.replace('Navigate to ', '')}.`;
        appendTurn({
          role: 'assistant',
          text: reply,
          agentId: 'personal_assistant',
          actionTab: action.targetTab,
          actionLabel: action.label,
        });
        if (preferences.voiceAutoSpeak) voice.speak(reply);
        onNavigate(action.targetTab);
        return;
      }

      if (action.type === 'check_xp') {
        const reply = `You have a ${metrics.learningStreak}-day active streak, ${metrics.totalStudyHours} study hours, and ${metrics.totalLearningActivities} recorded learning activities.`;
        appendTurn({
          role: 'assistant',
          text: reply,
          agentId: 'personal_assistant',
          actionTab: 'analytics',
          actionLabel: 'Open Analytics',
        });
        if (preferences.voiceAutoSpeak) voice.speak(reply);
        return;
      }

      if (action.type === 'generate_flashcards') {
        const reply = 'Opening Smart Practice so you can generate practice questions and review your topics.';
        appendTurn({
          role: 'assistant',
          text: reply,
          agentId: 'revision_assistant',
          actionTab: 'smart_practice',
          actionLabel: 'Open Smart Practice',
        });
        if (preferences.voiceAutoSpeak) voice.speak(reply);
        return;
      }

      if (action.type === 'start_revision') {
        const reply = 'Opening Smart Practice for topic mastery and mistake review.';
        appendTurn({
          role: 'assistant',
          text: reply,
          agentId: 'revision_assistant',
          actionTab: 'smart_practice',
          actionLabel: action.label,
        });
        if (preferences.voiceAutoSpeak) voice.speak(reply);
        return;
      }

      if (!isOnline) {
        const offlineMsg =
          'You are currently offline. Voice navigation, XP status, and text editing work locally, while live AI responses require an internet connection.';
        appendTurn({ role: 'assistant', text: offlineMsg, agentId: 'personal_assistant' });
        return;
      }

      setLoading(true);
      setAiCoreState('thinking');

      const snippets = searchKnowledgeSources(
        cleaned,
        knowledgeDocs,
        notes,
        Boolean(preferences.aiDataOptIn && authSummary.activeModules.includes('notes')),
        4
      );

      try {
        const res = await fetch('/api/horizon-ai/voice-turn', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            transcript: cleaned,
            agentId: action.type === 'summarize_notes' ? 'note_assistant' : lastAiAgent,
            workspaceSummary: authSummary.authorized ? authSummary.summaryText : '',
            memoriesSummary: activeMemoriesSummary,
            knowledgeSnippets: snippets.map((s) => ({ source: s.source, excerpt: s.excerpt })),
            history: turns.slice(-6).map((t) => ({ role: t.role, text: t.text })),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          appendTurn({
            role: 'assistant',
            text: data.message || 'Voice AI service is temporarily unavailable.',
            agentId: lastAiAgent,
          });
          setAiCoreState('idle');
          return;
        }

        const replyText = String(data.reply || '').trim();
        const resolvedAgent = (data.resolvedAgent || lastAiAgent) as AiAgentId;
        const actionTab = (data.suggestedActionTab || '') as AppModuleId | '';
        appendTurn({
          role: 'assistant',
          text: replyText,
          agentId: resolvedAgent,
          actionTab,
          actionLabel: data.suggestedActionLabel || '',
        });

        if (preferences.voiceAutoSpeak) {
          autoRestartRef.current = Boolean(preferences.voiceContinuous);
          voice.speak(replyText);
        } else {
          setAiCoreState('idle');
        }
      } catch {
        appendTurn({
          role: 'assistant',
          text: 'Could not reach HORIZON Voice AI right now. Please try again.',
          agentId: lastAiAgent,
        });
        setAiCoreState('idle');
      } finally {
        setLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      activeMemoriesSummary,
      appendTurn,
      authSummary.activeModules,
      authSummary.authorized,
      authSummary.summaryText,
      gamificationProfile.level,
      gamificationProfile.lifetimeXp,
      gamificationProfile.rank,
      gamificationProfile.spendablePoints,
      isOnline,
      knowledgeDocs,
      lastAiAgent,
      loading,
      metrics.codingSolved,
      metrics.learningStreak,
      notes,
      onNavigate,
      preferences.aiDataOptIn,
      preferences.voiceAutoSpeak,
      preferences.voiceContinuous,
      setAiCoreState,
      turns,
    ]
  );

  const voice = useVoiceAssistant({
    continuous: Boolean(preferences.voiceContinuous),
    rate: preferences.voiceRate ?? 1.0,
    lang: preferences.voiceLang || 'en-US',
    voiceName: preferences.voiceName || '',
    enableAudioMeter: true,
    onAudioLevel: (lvl) => setAiCoreAudioLevel(lvl),
    onFinalTranscript: (spoken) => {
      void handleVoiceAction(spoken);
    },
    onSpeechEnd: () => {
      setAiCoreState('idle');
      if (autoRestartRef.current && preferences.voiceContinuous) {
        autoRestartRef.current = false;
        window.setTimeout(() => {
          voice.startListening();
        }, 250);
      }
    },
  });

  useEffect(() => {
    if (voice.isListening) setAiCoreState('listening');
    else if (voice.isSpeaking && !voice.isPaused) setAiCoreState('speaking');
    else if (loading) setAiCoreState('thinking');
    else setAiCoreState('idle');
  }, [loading, setAiCoreState, voice.isListening, voice.isPaused, voice.isSpeaking]);

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [turns.length, loading]);

  const handleToggleMic = async () => {
    if (!preferences.voiceMicConsent) {
      await updatePreferences({ voiceMicConsent: true });
    }
    if (voice.isListening) {
      autoRestartRef.current = false;
      voice.stopListening();
    } else {
      voice.startListening();
    }
  };

  const handleConfirmPendingAction = async () => {
    if (!pendingAction) return;
    setConfirmBusy(true);
    try {
      if (pendingAction.type === 'create_task' && pendingAction.payload) {
        const ok = await createItem('studyTasks', generateDocId('task'), {
          title: pendingAction.payload.slice(0, 120),
          description: 'Created via HORIZON Voice Companion',
          subject: 'General Study',
          priority: 'medium',
          status: 'pending',
          dueDate: getTodayIsoDate(),
        });
        if (ok) {
          pushToast(`Added task: ${pendingAction.payload}`, 'success');
          appendTurn({
            role: 'assistant',
            text: `Task "${pendingAction.payload}" saved to your Study Planner for today.`,
            agentId: 'study_planner',
            actionTab: 'planner',
            actionLabel: 'View Study Planner',
          });
        }
      } else if (pendingAction.type === 'delete_request') {
        const msg =
          'For safety, bulk or voice-triggered deletions must be confirmed inside the target module (Study Planner, Notes, Settings, or AI Memory). Opening Settings or the relevant module now.';
        appendTurn({
          role: 'assistant',
          text: msg,
          agentId: 'personal_assistant',
          actionTab: 'settings',
          actionLabel: 'Manage Saved Data in Settings',
        });
      }
    } finally {
      setConfirmBusy(false);
      setPendingAction(null);
    }
  };

  const handleExportTranscript = () => {
    if (turns.length === 0) return;
    const text = turns
      .map((t) => `[${t.timestamp}] ${t.role === 'user' ? 'You' : `HORIZON (${t.agentId || 'ai'})`}: ${t.text}`)
      .join('\n\n');
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `horizon-voice-session-${getTodayIsoDate()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('Voice session transcript exported.', 'success');
  };

  const waveformBars = useMemo(() => {
    const base = voice.isListening ? Math.max(0.18, voice.audioLevel) : voice.isSpeaking && !voice.isPaused ? 0.55 : 0.08;
    return Array.from({ length: 18 }, (_, i) => {
      const wave = Math.sin(i * 0.7 + base * 8) * 0.5 + 0.5;
      return Math.round((0.18 + base * wave * 0.82) * 100);
    });
  }, [voice.audioLevel, voice.isListening, voice.isPaused, voice.isSpeaking]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            HORIZON AI Voice Companion
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Two-way conversational voice cockpit, live 3D AI Core audio reactivity, and safe command execution.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowVoiceSettings((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full glass-panel-subtle text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-cyan-400/50"
          >
            <Settings2 className="w-3.5 h-3.5" />
            <span>Voice Settings</span>
          </button>
          <button
            type="button"
            disabled={turns.length === 0}
            onClick={handleExportTranscript}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full glass-panel-subtle text-xs font-medium text-slate-700 dark:text-slate-200 disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Transcript</span>
          </button>
        </div>
      </div>

      {/* Voice Settings Drawer */}
      <AnimatePresence>
        {showVoiceSettings && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22, ease: HORIZON_EASE }}
            className="glass-panel-elevated rounded-3xl p-5 grid grid-cols-1 md:grid-cols-4 gap-4"
          >
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-200">
              Speech Rate ({(preferences.voiceRate ?? 1.0).toFixed(1)}x)
            </label>
            <input
              type="range"
              min="0.7"
              max="1.5"
              step="0.1"
              value={preferences.voiceRate ?? 1.0}
              onChange={(e) => void updatePreferences({ voiceRate: parseFloat(e.target.value) })}
              className="w-full accent-violet-500"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-200">Language</label>
            <select
              value={preferences.voiceLang || 'en-US'}
              onChange={(e) => void updatePreferences({ voiceLang: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-white/80 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-xs"
            >
              <option value="en-US">English (US)</option>
              <option value="en-IN">English (India)</option>
              <option value="en-GB">English (UK)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-slate-700 dark:text-slate-200">TTS Voice</label>
            <select
              value={preferences.voiceName || ''}
              onChange={(e) => void updatePreferences({ voiceName: e.target.value })}
              className="w-full px-3 py-2 rounded-xl bg-white/80 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-xs"
            >
              <option value="">Browser Default</option>
              {voice.availableVoices.slice(0, 20).map((v) => (
                <option key={v.name} value={v.name}>
                  {v.name} ({v.lang})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2 flex flex-col justify-center">
            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(preferences.voiceAutoSpeak)}
                onChange={(e) => void updatePreferences({ voiceAutoSpeak: e.target.checked })}
                className="rounded text-violet-600"
              />
              <span>Auto-speak AI replies</span>
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(preferences.voiceContinuous)}
                onChange={(e) => void updatePreferences({ voiceContinuous: e.target.checked })}
                className="rounded text-violet-600"
              />
              <span>Continuous listening loop</span>
            </label>
          </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main 2-Column Cockpit */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: 3D Voice Orb & Controls */}
        <div className="lg:col-span-5 glass-panel glass-panel-glow rounded-3xl p-6 flex flex-col items-center justify-between space-y-5">
          <div className="w-full flex items-center justify-between text-xs">
            <span className="font-semibold text-cyan-600 dark:text-cyan-300 capitalize">
              Core State: {aiCoreState}
            </span>
            <select
              aria-label="Active Voice Agent"
              value={lastAiAgent}
              onChange={(e) => setLastAiAgent(e.target.value as AiAgentId)}
              className="px-2.5 py-1 rounded-full bg-white/70 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-xs"
            >
              {AI_AGENTS_CATALOG.map((ag) => (
                <option key={ag.id} value={ag.id}>
                  {ag.shortLabel}
                </option>
              ))}
            </select>
          </div>

          <div className="relative flex flex-col items-center">
            <div className="relative flex items-center justify-center">
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute -inset-4 rounded-full border transition-all duration-500 ${
                  voice.isListening
                    ? 'border-cyan-400/50 shadow-[0_0_40px_rgba(56,189,248,0.28)] scale-105'
                    : voice.isSpeaking
                      ? 'border-violet-400/50 shadow-[0_0_40px_rgba(139,92,246,0.28)] scale-105'
                      : 'border-violet-400/20'
                }`}
              />
              <ThreeAiCoreOrb
                state={aiCoreState}
                size="xl"
                audioLevel={voice.audioLevel}
                onClick={handleToggleMic}
              />
            </div>
            <div className="mt-3 flex items-end justify-center gap-1 h-8" aria-hidden="true">
              {waveformBars.map((pct, i) => (
                <span
                  key={i}
                  style={{ height: `${Math.max(15, pct)}%` }}
                  className={`w-1.5 rounded-full transition-all duration-100 ${
                    voice.isListening
                      ? 'bg-cyan-400'
                      : voice.isSpeaking
                        ? 'bg-violet-400'
                        : 'bg-slate-400/40'
                  }`}
                />
              ))}
            </div>
          </div>

          {!preferences.voiceMicConsent && (
            <div className="w-full rounded-2xl border border-cyan-400/35 bg-cyan-500/10 p-3 text-xs text-slate-700 dark:text-cyan-100 flex items-start gap-2.5">
              <Shield className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold">Microphone Privacy Notice</p>
                <p>
                  Audio runs through your browser&apos;s Web Speech API and local Web Audio level meter. Nothing is recorded or stored as raw audio.
                </p>
              </div>
            </div>
          )}

          {/* Primary Voice Transport Controls */}
          <div className="flex flex-wrap items-center justify-center gap-2.5 w-full">
            <button
              type="button"
              disabled={!voice.recognitionSupported}
              onClick={handleToggleMic}
              className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold transition-all ${
                voice.isListening
                  ? 'bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-600/30'
                  : 'btn-cosmic-primary disabled:opacity-45'
              }`}
            >
              {voice.isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              <span>{voice.isListening ? 'Stop Listening' : 'Start Listening'}</span>
            </button>

            <button
              type="button"
              onClick={() => void updatePreferences({ voiceContinuous: !preferences.voiceContinuous })}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full text-xs font-medium ${
                preferences.voiceContinuous
                  ? 'bg-cyan-500/20 text-cyan-700 dark:text-cyan-200 border border-cyan-400/50'
                  : 'glass-panel-subtle text-slate-700 dark:text-slate-200'
              }`}
            >
              <Radio className="w-3.5 h-3.5" />
              <span>Continuous</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (preferences.voiceAutoSpeak) voice.stopSpeaking();
                void updatePreferences({ voiceAutoSpeak: !preferences.voiceAutoSpeak });
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full glass-panel-subtle text-xs font-medium text-slate-700 dark:text-slate-200"
            >
              {preferences.voiceAutoSpeak ? <Volume2 className="w-3.5 h-3.5 text-cyan-400" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span>{preferences.voiceAutoSpeak ? 'Voice On' : 'Muted'}</span>
            </button>

            {voice.isSpeaking && (
              <>
                <button
                  type="button"
                  onClick={() => (voice.isPaused ? voice.resumeSpeaking() : voice.pauseSpeaking())}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-full glass-panel-subtle text-xs font-medium"
                >
                  {voice.isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                  <span>{voice.isPaused ? 'Resume' : 'Pause'}</span>
                </button>
                <button
                  type="button"
                  onClick={voice.stopSpeaking}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-300 text-xs font-medium"
                >
                  <Square className="w-3 h-3" />
                  <span>Interrupt</span>
                </button>
              </>
            )}
          </div>

          {!voice.recognitionSupported && (
            <p className="text-[11px] text-amber-600 dark:text-amber-300 text-center">
              Browser SpeechRecognition is unavailable here. Use the text prompt box on the right for full two-way commands + TTS playback.
            </p>
          )}

          {voice.voiceError && (
            <div className="w-full rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200 flex items-center justify-between gap-2">
              <span>{voice.voiceError}</span>
              <button type="button" onClick={voice.clearVoiceError} className="underline shrink-0">
                Dismiss
              </button>
            </div>
          )}

          {/* Quick Sample Voice Commands */}
          <div className="w-full space-y-2 pt-2 border-t border-slate-200/70 dark:border-white/10">
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Try speaking or clicking a command:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {[
                'Open Coding Arena',
                'Check my XP and streak',
                'Add task Review Binary Trees',
                'Explain recursion simply',
                'Summarize my notes',
              ].map((cmd) => (
                <button
                  key={cmd}
                  type="button"
                  onClick={() => void handleVoiceAction(cmd)}
                  className="px-3 py-1 rounded-full glass-panel-subtle text-[11px] text-slate-700 dark:text-slate-200 hover:border-cyan-400/50"
                >
                  {cmd}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Live Transcript & Editable Fallback */}
        <div className="lg:col-span-7 glass-panel glass-panel-glow rounded-3xl p-5 sm:p-6 flex flex-col min-h-[540px] space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200/70 dark:border-white/10 pb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-cyan-400" />
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Live Voice Transcript &amp; Action Feed
              </h2>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {authSummary.authorized
                ? `Workspace Context (${authSummary.activeModules.length} modules)`
                : 'Workspace Context Off'}
            </span>
          </div>

          {voice.isListening && (
            <div className="rounded-2xl border border-cyan-400/50 bg-cyan-500/10 p-3 text-xs text-cyan-800 dark:text-cyan-200">
              <span className="font-semibold">Live Mic: </span>
              {voice.interimTranscript || 'Listening for speech or command...'}
            </div>
          )}

          <div className="flex-1 overflow-y-auto space-y-3 pr-1 max-h-[380px]">
            {turns.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <p className="font-display text-base font-semibold text-slate-800 dark:text-white">
                  Voice Cockpit Ready
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  Speak naturally to navigate modules, add study tasks (with confirmation), check real XP/streaks, explain CS concepts, or launch Coding Arena.
                </p>
              </div>
            ) : (
              turns.map((turn) => (
                <motion.div
                  key={turn.id}
                  initial={preferences.reducedMotion ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22, ease: HORIZON_EASE }}
                  className={`flex flex-col ${turn.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-4 py-3 text-xs sm:text-sm whitespace-pre-wrap leading-relaxed ${
                      turn.role === 'user'
                        ? 'btn-cosmic-primary'
                        : 'glass-panel-subtle text-slate-800 dark:text-slate-100'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3 text-[10px] opacity-80 mb-1">
                      <span>{turn.role === 'user' ? 'You' : `${turn.agentId || 'HORIZON'} Agent`}</span>
                      <span>{turn.timestamp}</span>
                    </div>
                    {turn.text}
                  </div>

                  {turn.role === 'assistant' && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-3 px-1">
                      {voice.synthesisSupported && (
                        <button
                          type="button"
                          onClick={() => (voice.isSpeaking ? voice.stopSpeaking() : voice.speak(turn.text))}
                          className="inline-flex items-center gap-1 text-[11px] text-slate-600 dark:text-slate-300 hover:text-cyan-400"
                        >
                          <Volume2 className="w-3 h-3" />
                          <span>Speak</span>
                        </button>
                      )}
                      {user && (
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await saveAiMemory({
                              category: 'study_focus',
                              title: `Voice Insight (${getTodayIsoDate()})`,
                              content: turn.text.slice(0, 800),
                              origin: 'ai_assumption',
                            });
                            if (ok) pushToast('Saved insight to Personal AI Memory.', 'success');
                          }}
                          className="inline-flex items-center gap-1 text-[11px] text-violet-600 dark:text-cyan-400 hover:underline"
                        >
                          <BookOpen className="w-3 h-3" />
                          <span>Save to Memory</span>
                        </button>
                      )}
                      {turn.actionTab && (
                        <button
                          type="button"
                          onClick={() => {
                            if (turn.actionTab === 'ai_tutor' && turn.text) {
                              setAiHandoffQuestion(turn.text.slice(0, 300));
                            }
                            onNavigate(turn.actionTab as AppModuleId);
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-600 dark:text-cyan-300 hover:underline"
                        >
                          <span>{turn.actionLabel || 'Open Module'}</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  )}
                </motion.div>
              ))
            )}
            {loading && (
              <div className="inline-flex items-center gap-2 text-xs text-cyan-500 px-3 py-2 rounded-2xl glass-panel-subtle">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Synthesizing response...</span>
              </div>
            )}
            <div ref={feedEndRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const q = textInput;
              setTextInput('');
              void handleVoiceAction(q);
            }}
            className="pt-3 border-t border-slate-200/70 dark:border-white/10 flex items-center gap-2"
          >
            <input
              type="text"
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder="Editable voice fallback: type a command or question..."
              maxLength={1000}
              className="flex-1 min-w-0 px-4 py-2.5 rounded-full bg-white/75 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-sm focus:outline-none focus:ring-2 focus:ring-cyan-400"
            />
            <button
              type="submit"
              disabled={loading || !textInput.trim()}
              className="btn-cosmic-primary inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-sm font-medium disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              <span>Send</span>
            </button>
          </form>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(pendingAction)}
        title={pendingAction?.type === 'delete_request' ? 'Sensitive Request Check' : 'Confirm Voice Action'}
        description={
          pendingAction
            ? `${pendingAction.label}. Confirm to execute this action in your workspace.`
            : ''
        }
        confirmLabel={pendingAction?.type === 'delete_request' ? 'Open Data Controls' : 'Approve & Execute'}
        danger={pendingAction?.type === 'delete_request'}
        busy={confirmBusy}
        onConfirm={() => void handleConfirmPendingAction()}
        onCancel={() => setPendingAction(null)}
      />
    </div>
  );
};
