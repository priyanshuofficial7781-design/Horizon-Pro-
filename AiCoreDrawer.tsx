import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { HORIZON_EASE } from './ui/HorizonMotion';
import {
  ArrowRight,
  BookOpen,
  Bot,
  Briefcase,
  CalendarDays,
  Code2,
  FolderGit2,
  Loader2,
  Maximize2,
  Mic,
  MicOff,
  Search,
  Send,
  Shield,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AiAgentId, AppModuleId } from '../types/horizon';
import { useHorizon } from '../context/HorizonContext';
import { ThreeAiCoreOrb } from './three/ThreeAiCoreOrb';
import { useVoiceAssistant, parseVoiceActionCommand } from '../hooks/useVoiceAssistant';
import { buildAuthorizedWorkspaceSummary } from '../lib/aiContextBuilder';
import { searchKnowledgeSources } from '../lib/knowledgeParser';
import { generateDocId } from '../lib/validators';
import { AI_AGENTS_CATALOG, getAgentDefinition } from '../data/aiAgents';
import { buildLocalChatbotReply } from '../lib/freeChatbotFallback';

interface AiCoreDrawerProps {
  onNavigate: (tab: AppModuleId) => void;
}

const QUICK_AGENTS: { id: AiAgentId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'auto', label: 'Auto', icon: Sparkles },
  { id: 'socratic_mentor', label: 'Socratic Bot', icon: BookOpen },
  { id: 'debug_bot', label: 'Debugger Bot', icon: Code2 },
  { id: 'mock_interviewer', label: 'Interview Bot', icon: Briefcase },
  { id: 'quiz_bot', label: 'Quiz Bot', icon: Search },
  { id: 'project', label: 'Project', icon: FolderGit2 },
  { id: 'study_planner', label: 'Planner', icon: CalendarDays },
];

export const AiCoreDrawer: React.FC<AiCoreDrawerProps> = ({ onNavigate }) => {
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
    aiMemories,
    mistakeRecords,
    codingProgress,
    goals,
    knowledgeDocs,
    isOnline,
    aiDrawerOpen,
    setAiDrawerOpen,
    aiCoreState,
    setAiCoreState,
    lastAiAgent,
    setLastAiAgent,
    setHighlightedSkillTrack,
    setAiHandoffQuestion,
    createItem,
    updateItem,
    pushToast,
  } = useHorizon();

  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [reply, setReply] = useState<{
    text: string;
    resolvedAgent: string;
    providerLabel?: string;
    actionTab?: AppModuleId | '';
    actionLabel?: string;
    citedSources?: string[];
  } | null>(null);
  const [drawerConvId, setDrawerConvId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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

  const sendToHorizonAi = useCallback(
    async (questionRaw: string) => {
      const q = questionRaw.trim();
      if (!q || loading) return;

      setLoading(true);
      setErrorMsg(null);
      setAiCoreState('thinking');

      const useLocalFallback = async (reasonMsg: string) => {
        const local = buildLocalChatbotReply({
          prompt: q,
          agentId: lastAiAgent,
          notes,
          knowledgeDocs,
          aiMemories,
          mistakeRecords,
          dsaProblems,
          studyTasks,
          metrics,
        });
        setErrorMsg(reasonMsg);
        setReply({
          text: local.reply,
          resolvedAgent: local.resolvedAgent,
          providerLabel: local.providerLabel,
          actionTab: local.suggestedActionTab,
          actionLabel: local.suggestedActionLabel,
          citedSources: local.citedSources,
        });
        setAiCoreState('idle');
      };

      if (!isOnline) {
        await useLocalFallback('Offline mode: answered by Local HORIZON Chatbots.');
        setLoading(false);
        return;
      }

      const snippets = searchKnowledgeSources(
        q,
        knowledgeDocs,
        notes,
        Boolean(preferences.aiDataOptIn && authSummary.activeModules.includes('notes')),
        4
      );

      try {
        const res = await fetch('/api/horizon-ai/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: q,
            agentId: lastAiAgent,
            mode: lastAiAgent === 'coding' || lastAiAgent === 'debug_bot' ? 'debug' : 'ask',
            workspaceSummary: authSummary.authorized ? authSummary.summaryText : '',
            memoriesSummary: activeMemoriesSummary,
            knowledgeSnippets: snippets.map((s) => ({ source: s.source, excerpt: s.excerpt })),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          await useLocalFallback(
            data.message || 'Cloud AI quota reached — switched to Local HORIZON Chatbot.'
          );
          return;
        }

        const actionTab = (data.suggestedActionTab || '') as AppModuleId | '';
        setReply({
          text: data.reply,
          resolvedAgent: data.resolvedAgent || 'learning',
          providerLabel: data.providerLabel || undefined,
          actionTab,
          actionLabel: data.suggestedActionLabel || '',
          citedSources: Array.isArray(data.citedSources) ? data.citedSources : [],
        });

        if (data.recommendedSkillTrack) {
          setHighlightedSkillTrack(data.recommendedSkillTrack);
        }

        if (user) {
          let convId = drawerConvId;
          if (!convId) {
            convId = generateDocId('conv');
            setDrawerConvId(convId);
            await createItem('aiConversations', convId, {
              title: q.slice(0, 70),
              agentId: data.resolvedAgent || lastAiAgent,
              lastMessagePreview: String(data.reply).slice(0, 120),
              messageCount: 2,
            });
          } else {
            await updateItem('aiConversations', convId, {
              agentId: data.resolvedAgent || lastAiAgent,
              lastMessagePreview: String(data.reply).slice(0, 120),
            });
          }

          await createItem('aiMessages', generateDocId('aimsg'), {
            conversationId: convId,
            role: 'user',
            text: q.slice(0, 4000),
            agentId: lastAiAgent,
            mode: 'drawer',
            actionTab: '',
            actionLabel: '',
            sources: [],
          });
          await createItem('aiMessages', generateDocId('aimsg'), {
            conversationId: convId,
            role: 'assistant',
            text: String(data.reply).slice(0, 8000),
            agentId: data.resolvedAgent || 'learning',
            mode: 'drawer',
            actionTab,
            actionLabel: data.suggestedActionLabel || '',
            sources: Array.isArray(data.citedSources) ? data.citedSources : [],
          });
        }

        setAiCoreState('idle');
      } catch {
        await useLocalFallback('Cloud AI unreachable — answered by Local HORIZON Chatbot.');
      } finally {
        setLoading(false);
      }
    },
    [
      activeMemoriesSummary,
      aiMemories,
      authSummary.activeModules,
      authSummary.authorized,
      authSummary.summaryText,
      createItem,
      drawerConvId,
      dsaProblems,
      isOnline,
      knowledgeDocs,
      lastAiAgent,
      loading,
      metrics,
      mistakeRecords,
      notes,
      preferences.aiDataOptIn,
      setAiCoreState,
      setHighlightedSkillTrack,
      studyTasks,
      updateItem,
      user,
    ]
  );

  const voice = useVoiceAssistant({
    rate: preferences.voiceRate ?? 1.0,
    lang: preferences.voiceLang || 'en-US',
    voiceName: preferences.voiceName || '',
    onFinalTranscript: (spoken) => {
      const action = parseVoiceActionCommand(spoken);
      if (action.type === 'navigate' && action.targetTab) {
        pushToast(`Voice navigation: opening ${action.targetTab.replace('_', ' ')}`, 'info');
        setAiDrawerOpen(false);
        onNavigate(action.targetTab);
        return;
      }
      if (action.type === 'check_xp') {
        setReply({
          text: `Active learning streak: ${metrics.learningStreak} day(s) · ${metrics.totalStudyHours}h total study time · ${metrics.completedTasks} tasks completed.`,
          resolvedAgent: 'data_insights',
          actionTab: 'analytics',
          actionLabel: 'Open Analytics',
        });
        return;
      }
      setPrompt(spoken);
      void sendToHorizonAi(spoken);
    },
    onSpeechEnd: () => setAiCoreState('idle'),
  });

  useEffect(() => {
    if (voice.isListening) {
      setAiCoreState('listening');
    } else if (voice.isSpeaking) {
      setAiCoreState('speaking');
    } else if (loading) {
      setAiCoreState('thinking');
    } else {
      setAiCoreState('idle');
    }
  }, [loading, setAiCoreState, voice.isListening, voice.isSpeaking]);

  useEffect(() => {
    if (!aiDrawerOpen) {
      voice.stopListening();
      voice.stopSpeaking();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aiDrawerOpen]);

  if (!aiDrawerOpen) return null;

  const activeAgentDef = getAgentDefinition(lastAiAgent);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="HORIZON AI Core Drawer"
    >
      <div
        className="fixed inset-0 bg-slate-950/70 backdrop-blur-md"
        onClick={() => setAiDrawerOpen(false)}
      />

      <motion.aside
        initial={preferences.reducedMotion ? { opacity: 1 } : { opacity: 0, x: 32 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.22, ease: HORIZON_EASE }}
        className="relative z-10 w-full max-w-md h-full bg-white/90 dark:bg-[#0b0f2a]/92 backdrop-blur-2xl border-l border-slate-200 dark:border-violet-400/25 shadow-2xl flex flex-col"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-600 to-cyan-500 text-white flex items-center justify-center shrink-0">
              <Bot className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white truncate">
                HORIZON AI Core
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 capitalize truncate">
                {aiCoreState} · {activeAgentDef.shortLabel}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (prompt.trim()) setAiHandoffQuestion(prompt.trim());
                setAiDrawerOpen(false);
                onNavigate('ai_tutor');
              }}
              title="Expand to full HORIZON AI Hub"
              className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setAiDrawerOpen(false)}
              aria-label="Close AI Core drawer"
              className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Orb Stage + All 15 Agent Switcher */}
        <div className="px-5 pt-4 pb-3 border-b border-slate-200/80 dark:border-white/10 flex flex-col items-center gap-3 bg-slate-50/70 dark:bg-[#070a1e]">
          <ThreeAiCoreOrb state={aiCoreState} size="md" />

          <div className="flex flex-wrap justify-center gap-1.5 w-full">
            {QUICK_AGENTS.map((ag) => {
              const Icon = ag.icon;
              const active = lastAiAgent === ag.id;
              return (
                <button
                  key={ag.id}
                  type="button"
                  onClick={() => setLastAiAgent(ag.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors ${
                    active
                      ? 'btn-cosmic-primary'
                      : 'bg-white dark:bg-[#131942] border border-slate-200 dark:border-violet-400/25 text-slate-700 dark:text-slate-200 hover:border-cyan-400/50'
                  }`}
                >
                  <Icon className="w-3 h-3" />
                  <span>{ag.label}</span>
                </button>
              );
            })}
            <select
              aria-label="Choose from all chatbots and AI agents"
              value={lastAiAgent}
              onChange={(e) => setLastAiAgent(e.target.value as AiAgentId)}
              className="px-2.5 py-1 rounded-full text-[11px] bg-white dark:bg-[#131942] border border-slate-200 dark:border-violet-400/25 text-slate-700 dark:text-slate-200"
            >
              {AI_AGENTS_CATALOG.map((ag) => (
                <option key={ag.id} value={ag.id}>
                  {ag.kind === 'chatbot' ? 'Bot: ' : 'Agent: '}
                  {ag.shortLabel}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => {
              setAiDrawerOpen(false);
              onNavigate('settings');
            }}
            className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 hover:text-cyan-500"
          >
            <Shield className={`w-3.5 h-3.5 ${authSummary.authorized ? 'text-emerald-500' : 'text-slate-400'}`} />
            <span>
              {authSummary.authorized
                ? `Context Active (${authSummary.activeModules.length} modules · ${aiMemories.filter((m) => m.active).length} memories)`
                : 'Workspace Context Off · Click to authorize'}
            </span>
          </button>
        </div>

        {/* Conversation Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {voice.isListening && (
            <div className="rounded-2xl border border-cyan-400/50 bg-cyan-500/10 p-3 text-xs text-cyan-800 dark:text-cyan-200">
              <p className="font-semibold">Listening via microphone...</p>
              <p className="mt-0.5 text-[11px]">
                {voice.interimTranscript || 'Say a study question or "open study planner", "open notes", "open smart practice".'}
              </p>
            </div>
          )}

          {voice.voiceError && (
            <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200 flex items-center justify-between gap-2">
              <span>{voice.voiceError}</span>
              <button type="button" onClick={voice.clearVoiceError} className="underline text-[11px]">
                Dismiss
              </button>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200">
              {errorMsg}
            </div>
          )}

          {!reply && !loading && (
            <div className="space-y-3 pt-2">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Try a quick specialist prompt or voice command:
              </p>
              {[
                'What should I focus on next in my study plan?',
                'Review time complexity tradeoffs for binary search vs hash maps',
                'Suggest a mini BCA portfolio project milestone',
              ].map((starter) => (
                <button
                  key={starter}
                  type="button"
                  onClick={() => {
                    setPrompt(starter);
                    void sendToHorizonAi(starter);
                  }}
                  className="w-full text-left p-3 rounded-2xl bg-slate-50 dark:bg-[#121840] border border-slate-200 dark:border-violet-400/20 text-xs text-slate-700 dark:text-slate-200 hover:border-cyan-400/60 transition-colors"
                >
                  {starter}
                </button>
              ))}
            </div>
          )}

          {loading && (
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-300 py-4">
              <Loader2 className="w-4 h-4 animate-spin text-cyan-400" />
              <span>Consulting {activeAgentDef.name}...</span>
            </div>
          )}

          {reply && (
            <div className="rounded-2xl bg-slate-50 dark:bg-[#121840] border border-violet-400/30 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-cyan-600 dark:text-cyan-300 block">
                    {getAgentDefinition(reply.resolvedAgent as AiAgentId).name}
                  </span>
                  {reply.providerLabel && (
                    <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                      {reply.providerLabel}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => (voice.isSpeaking ? voice.stopSpeaking() : voice.speak(reply.text))}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-violet-600 dark:text-cyan-300 hover:underline"
                >
                  {voice.isSpeaking ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  <span>{voice.isSpeaking ? 'Stop Audio' : 'Read Aloud'}</span>
                </button>
              </div>

              <div className="text-xs sm:text-sm text-slate-800 dark:text-slate-100 whitespace-pre-wrap leading-relaxed">
                {reply.text}
              </div>

              {reply.citedSources && reply.citedSources.length > 0 && (
                <div className="text-[11px] text-cyan-700 dark:text-cyan-300 pt-1">
                  Sources: {reply.citedSources.join(' · ')}
                </div>
              )}

              {reply.actionTab && (
                <button
                  type="button"
                  onClick={() => {
                    setAiDrawerOpen(false);
                    const raw = reply.actionTab as AppModuleId;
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
                    onNavigate(safeTab);
                  }}
                  className="btn-cosmic-primary inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold"
                >
                  <span>{reply.actionLabel || 'Open Suggested Module'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Input Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const q = prompt;
            setPrompt('');
            void sendToHorizonAi(q);
          }}
          className="p-4 border-t border-slate-200 dark:border-white/10 space-y-2.5 bg-white dark:bg-[#0b0f2a]"
        >
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!voice.recognitionSupported}
              onClick={() => (voice.isListening ? voice.stopListening() : voice.startListening())}
              title={
                voice.recognitionSupported
                  ? voice.isListening
                    ? 'Stop voice input'
                    : 'Start voice input or voice navigation'
                  : 'Voice input unavailable in this browser'
              }
              className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                voice.isListening
                  ? 'bg-rose-500 text-white'
                  : 'bg-slate-100 dark:bg-[#141a44] text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-violet-400/25 disabled:opacity-40'
              }`}
            >
              {voice.isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>

            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Ask HORIZON AI or speak a command..."
              maxLength={4000}
              className="flex-1 min-w-0 px-4 py-2.5 rounded-full bg-slate-100 dark:bg-[#141a44] border border-slate-200 dark:border-violet-400/25 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
            />

            <button
              type="submit"
              disabled={loading || !prompt.trim()}
              aria-label="Send to HORIZON AI"
              className="w-10 h-10 rounded-full btn-cosmic-primary flex items-center justify-center shrink-0 disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </form>
      </motion.aside>
    </div>
  );
};
