import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Brain,
  ChevronRight,
  Download,
  FileText,
  Layers,
  MessageSquarePlus,
  Mic,
  MicOff,
  Pin,
  Plus,
  Search,
  Send,
  Shield,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
import {
  AiAgentId,
  AiContentOrigin,
  AiMemoryCategory,
  AppModuleId,
} from '../types/horizon';
import { useHorizon } from '../context/HorizonContext';
import { generateDocId } from '../lib/validators';
import { ThreeAiCoreOrb } from '../components/three/ThreeAiCoreOrb';
import { parseStudyFile, searchKnowledgeSources } from '../lib/knowledgeParser';
import { buildAuthorizedWorkspaceSummary } from '../lib/aiContextBuilder';
import { parseVoiceNavigationCommand, useVoiceAssistant } from '../hooks/useVoiceAssistant';
import { AI_AGENTS_CATALOG, getAgentDefinition } from '../data/aiAgents';
import { buildLocalChatbotReply } from '../lib/freeChatbotFallback';
import { motion } from 'framer-motion';
import { HORIZON_EASE } from '../components/ui/HorizonMotion';

interface AiTutorModuleProps {
  onNavigate?: (tab: AppModuleId) => void;
}

type TutorMode =
  | 'ask'
  | 'explain_simple'
  | 'step_by_step'
  | 'practice_questions'
  | 'explain_code'
  | 'debug'
  | 'code_review'
  | 'summarize_notes'
  | 'revision_material'
  | 'generate_quiz';

const MODES: { id: TutorMode; label: string }[] = [
  { id: 'ask', label: 'Ask Question' },
  { id: 'explain_simple', label: 'Explain Simply' },
  { id: 'step_by_step', label: 'Step-by-Step' },
  { id: 'practice_questions', label: 'Practice Qs' },
  { id: 'explain_code', label: 'Explain Code' },
  { id: 'debug', label: 'Debug Code' },
  { id: 'code_review', label: 'Code Review & Big-O' },
  { id: 'summarize_notes', label: 'Summarize Docs' },
  { id: 'revision_material', label: 'Revision Cards' },
  { id: 'generate_quiz', label: '5-Q Quiz' },
];

const MEMORY_CATEGORY_LABELS: Record<AiMemoryCategory, string> = {
  preference: 'Preference',
  goal: 'Goal',
  project_context: 'Project Context',
  study_focus: 'Study Focus',
  connection: 'Connection',
};

const ORIGIN_LABELS: Record<AiContentOrigin, string> = {
  user_memory: 'User Memory',
  verified_data: 'Verified Data',
  retrieved_doc: 'Retrieved Doc',
  ai_assumption: 'AI Assumption',
};

export const AiTutorModule: React.FC<AiTutorModuleProps> = ({ onNavigate }) => {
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
    aiConversations,
    aiMessages,
    aiMemories,
    mistakeRecords,
    codingProgress,
    goals,
    saveAiMemory,
    exportAiMemoriesJson,
    knowledgeDocs,
    addKnowledgeDoc,
    removeKnowledgeDoc,
    isOnline,
    aiDrawerOpen,
    aiCoreState,
    setAiCoreState,
    lastAiAgent,
    setLastAiAgent,
    setHighlightedSkillTrack,
    aiHandoffQuestion,
    setAiHandoffQuestion,
    createItem,
    updateItem,
    deleteItem,
    pushToast,
  } = useHorizon();

  const [hubTab, setHubTab] = useState<'chat' | 'memory' | 'offline'>('chat');
  const [mode, setMode] = useState<TutorMode>('ask');
  const [prompt, setPrompt] = useState('');
  const [contextText, setContextText] = useState('');
  const [showContext, setShowContext] = useState(false);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [aiStatus, setAiStatus] = useState<{ configured: boolean; model: string; freeFallbackReady?: boolean } | null>(null);
  const [serviceWarning, setServiceWarning] = useState<string | null>(null);
  const [activeProviderLabel, setActiveProviderLabel] = useState<string | null>(null);
  const [msgProviderMap, setMsgProviderMap] = useState<Record<string, string>>({});
  const [includeNotesInKnowledge, setIncludeNotesInKnowledge] = useState(true);
  const [flashcardIndex, setFlashcardIndex] = useState(0);
  const [showBack, setShowBack] = useState(false);
  const [agentQuery, setAgentQuery] = useState('');
  const [agentFilter, setAgentFilter] = useState<'all' | 'chatbot' | 'agent'>('all');

  // Personal AI Memory state
  const [memSearch, setMemSearch] = useState('');
  const [memCategoryFilter, setMemCategoryFilter] = useState<AiMemoryCategory | 'all'>('all');
  const [memTitle, setMemTitle] = useState('');
  const [memContent, setMemContent] = useState('');
  const [memCategory, setMemCategory] = useState<AiMemoryCategory>('study_focus');
  const [memOrigin, setMemOrigin] = useState<AiContentOrigin>('user_memory');
  const [editingMemId, setEditingMemId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const scrollBottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    fetch('/api/ai-tutor/status')
      .then((r) => r.json())
      .then((data) => {
        setAiStatus(data);
        if (!data.configured) {
          setServiceWarning('Server Gemini API key is not configured. Offline Recall Mode is ready.');
        }
      })
      .catch(() => setServiceWarning('Could not check AI service status.'));
  }, []);

  const sortedConversations = useMemo(
    () => [...aiConversations].sort((a, b) => (b.title || '').localeCompare(a.title || '')).reverse(),
    [aiConversations]
  );

  useEffect(() => {
    if (!activeConvId && aiConversations.length > 0) {
      setActiveConvId(aiConversations[0].id);
    }
  }, [activeConvId, aiConversations]);

  const currentMessages = useMemo(() => {
    if (!activeConvId) return [];
    return aiMessages
      .filter((m) => m.conversationId === activeConvId)
      .sort((a, b) => {
        const ta = (a.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
        const tb = (b.createdAt as { seconds?: number } | undefined)?.seconds ?? 0;
        if (ta !== tb) return ta - tb;
        return a.id.localeCompare(b.id);
      });
  }, [activeConvId, aiMessages]);

  useEffect(() => {
    scrollBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [currentMessages.length, loading]);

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
        .slice(0, 14)
        .map((m) => `[${m.category} · ${m.origin}] ${m.title}: ${m.content}`)
        .join('\n'),
    [aiMemories]
  );

  const filteredAgents = useMemo(() => {
    const q = agentQuery.trim().toLowerCase();
    return AI_AGENTS_CATALOG.filter((ag) => {
      if (agentFilter === 'chatbot' && ag.kind !== 'chatbot') return false;
      if (agentFilter === 'agent' && ag.kind === 'chatbot') return false;
      if (!q) return true;
      return (
        ag.name.toLowerCase().includes(q) ||
        ag.role.toLowerCase().includes(q) ||
        ag.domain.toLowerCase().includes(q)
      );
    });
  }, [agentFilter, agentQuery]);

  const filteredMemories = useMemo(() => {
    const q = memSearch.trim().toLowerCase();
    return [...aiMemories]
      .sort((a, b) => Number(b.pinned) - Number(a.pinned))
      .filter((m) => (memCategoryFilter === 'all' ? true : m.category === memCategoryFilter))
      .filter(
        (m) =>
          !q ||
          m.title.toLowerCase().includes(q) ||
          m.content.toLowerCase().includes(q)
      );
  }, [aiMemories, memCategoryFilter, memSearch]);

  const offlineCards = useMemo(
    () => [
      ...notes.map((n) => ({
        title: n.title,
        category: n.category,
        body: n.content,
      })),
      ...dsaProblems
        .filter((p) => p.notes)
        .map((p) => ({
          title: `${p.title} (${p.difficulty})`,
          category: p.topic,
          body: p.notes || '',
        })),
    ],
    [dsaProblems, notes]
  );

  const sendPrompt = useCallback(
    async (customPrompt?: string, customMode?: TutorMode, customAgent?: AiAgentId) => {
      const activePrompt = (customPrompt ?? prompt).trim();
      const activeMode = customMode ?? mode;
      const agentToUse = customAgent ?? lastAiAgent;
      if (!activePrompt || loading) return;

      if (!customPrompt) setPrompt('');
      setHubTab('chat');
      setLoading(true);
      setServiceWarning(null);
      setAiCoreState('thinking');

      let convId = activeConvId;
      if (user && !convId) {
        convId = generateDocId('conv');
        setActiveConvId(convId);
        await createItem('aiConversations', convId, {
          title: activePrompt.slice(0, 70),
          agentId: agentToUse,
          lastMessagePreview: activePrompt.slice(0, 120),
          messageCount: 1,
        });
      }

      if (user && convId) {
        await createItem('aiMessages', generateDocId('aimsg'), {
          conversationId: convId,
          role: 'user',
          text: activePrompt.slice(0, 4000),
          agentId: agentToUse,
          mode: activeMode,
          actionTab: '',
          actionLabel: '',
          sources: [],
        });
      }

      const dispatchLocalChatbot = async (noticeMsg: string) => {
        const local = buildLocalChatbotReply({
          prompt: activePrompt,
          agentId: agentToUse,
          mode: activeMode,
          contextText,
          notes,
          knowledgeDocs,
          aiMemories,
          mistakeRecords,
          dsaProblems,
          studyTasks,
          metrics,
        });
        setActiveProviderLabel(local.providerLabel);
        setServiceWarning(noticeMsg);

        if (user && convId) {
          const replyId = generateDocId('aimsg');
          setMsgProviderMap((prev) => ({ ...prev, [replyId]: local.providerLabel }));
          await createItem('aiMessages', replyId, {
            conversationId: convId,
            role: 'assistant',
            text: local.reply.slice(0, 8000),
            agentId: local.resolvedAgent,
            mode: activeMode,
            actionTab: local.suggestedActionTab,
            actionLabel: local.suggestedActionLabel,
            sources: local.citedSources,
          });
          await updateItem('aiConversations', convId, {
            agentId: local.resolvedAgent,
            lastMessagePreview: local.reply.slice(0, 120),
            messageCount: currentMessages.length + 2,
          });
        }
        setAiCoreState('idle');
      };

      if (!isOnline) {
        await dispatchLocalChatbot(
          'Offline mode: responding with Local HORIZON Chatbots using your saved notes, memories, and code diagnostics.'
        );
        setLoading(false);
        return;
      }

      const snippets = searchKnowledgeSources(
        activePrompt,
        knowledgeDocs,
        notes,
        includeNotesInKnowledge && Boolean(preferences.aiDataOptIn && authSummary.activeModules.includes('notes')),
        5
      );

      try {
        const res = await fetch('/api/horizon-ai/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: activePrompt,
            agentId: agentToUse,
            mode: activeMode,
            context: contextText,
            workspaceSummary: authSummary.authorized ? authSummary.summaryText : '',
            memoriesSummary: activeMemoriesSummary,
            knowledgeSnippets: snippets.map((s) => ({ source: s.source, excerpt: s.excerpt })),
            history: currentMessages.slice(-8).map((m) => ({ role: m.role, text: m.text })),
          }),
        });
        const data = await res.json();

        if (!res.ok) {
          await dispatchLocalChatbot(
            data.message ||
              'Free cloud AI quota reached. Local HORIZON Chatbots responded using zero-quota specialist logic.'
          );
          return;
        }

        const actionTab = (data.suggestedActionTab || '') as AppModuleId | '';
        if (data.recommendedSkillTrack) {
          setHighlightedSkillTrack(data.recommendedSkillTrack);
        }

        const providerLabel = data.providerLabel ? String(data.providerLabel) : null;
        setActiveProviderLabel(providerLabel);
        if (data.fallbackUsed && providerLabel) {
          setServiceWarning(`Primary Gemini quota reached — answered transparently via free fallback (${providerLabel}).`);
        }

        if (user && convId) {
          const replyId = generateDocId('aimsg');
          if (providerLabel) {
            setMsgProviderMap((prev) => ({ ...prev, [replyId]: providerLabel }));
          }
          await createItem('aiMessages', replyId, {
            conversationId: convId,
            role: 'assistant',
            text: String(data.reply).slice(0, 8000),
            agentId: (data.resolvedAgent || 'learning') as AiAgentId,
            mode: activeMode,
            actionTab,
            actionLabel: data.suggestedActionLabel || '',
            sources: Array.isArray(data.citedSources) ? data.citedSources : [],
          });
          await updateItem('aiConversations', convId, {
            agentId: data.resolvedAgent || agentToUse,
            lastMessagePreview: String(data.reply).slice(0, 120),
            messageCount: currentMessages.length + 2,
          });
        }
        setAiCoreState('idle');
      } catch {
        await dispatchLocalChatbot(
          'Cloud AI endpoints could not be reached. Local HORIZON Chatbots answered using zero-quota mode.'
        );
      } finally {
        setLoading(false);
      }
    },
    [
      activeConvId,
      activeMemoriesSummary,
      aiMemories,
      authSummary.activeModules,
      authSummary.authorized,
      authSummary.summaryText,
      contextText,
      createItem,
      currentMessages,
      dsaProblems,
      includeNotesInKnowledge,
      isOnline,
      knowledgeDocs,
      lastAiAgent,
      loading,
      metrics,
      mistakeRecords,
      mode,
      notes,
      preferences.aiDataOptIn,
      prompt,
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
      const navTab = parseVoiceNavigationCommand(spoken);
      if (navTab && onNavigate) {
        pushToast(`Voice navigation: opening ${navTab.replace('_', ' ')}`, 'info');
        onNavigate(navTab);
        return;
      }
      setPrompt(spoken);
      void sendPrompt(spoken);
    },
    onSpeechEnd: () => setAiCoreState('idle'),
  });

  useEffect(() => {
    if (aiDrawerOpen) return;
    if (voice.isListening) setAiCoreState('listening');
    else if (voice.isSpeaking) setAiCoreState('speaking');
    else if (loading) setAiCoreState('thinking');
    else setAiCoreState('idle');
  }, [aiDrawerOpen, loading, setAiCoreState, voice.isListening, voice.isSpeaking]);

  useEffect(() => {
    if (aiHandoffQuestion) {
      const q = aiHandoffQuestion;
      setAiHandoffQuestion(null);
      setPrompt(q);
    }
  }, [aiHandoffQuestion, setAiHandoffQuestion]);

  const handleUploadKnowledge = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const res = await parseStudyFile(file);
    e.target.value = '';
    if (res.error) {
      pushToast(res.error, 'error');
      return;
    }
    if (res.doc) {
      addKnowledgeDoc(res.doc);
      setLastAiAgent('document_intelligence');
      setMode('summarize_notes');
      pushToast(`Indexed "${res.doc.name}" (${res.doc.chunks.length} chunks) for Document Intelligence.`, 'success');
    }
  };

  const handleDeleteConversation = async (convId: string) => {
    const relatedMsgs = aiMessages.filter((m) => m.conversationId === convId);
    for (const m of relatedMsgs) {
      await deleteItem('aiMessages', m.id);
    }
    await deleteItem('aiConversations', convId);
    if (activeConvId === convId) {
      setActiveConvId(null);
    }
    pushToast('Conversation deleted.', 'info');
  };

  const handleSaveReplyToNotes = async (text: string) => {
    const firstLine = text.split('\n')[0]?.replace(/[#*`]/g, '').trim().slice(0, 80) || 'HORIZON AI Note';
    const ok = await createItem('notes', generateDocId('note'), {
      title: firstLine,
      content: text.slice(0, 8000),
      category: 'AI Tutor',
      pinned: false,
      bookmarked: true,
      nextRevisionDate: '',
      revisionCount: 0,
    });
    if (ok) pushToast('Saved AI response to Notes & Revision.', 'success');
  };

  const handleSaveMemorySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!memTitle.trim() || !memContent.trim()) return;
    if (editingMemId) {
      const ok = await updateItem('aiMemories', editingMemId, {
        title: memTitle.trim().slice(0, 120),
        content: memContent.trim().slice(0, 1000),
        category: memCategory,
        origin: memOrigin,
      });
      if (ok) {
        pushToast('Updated AI memory.', 'success');
        setEditingMemId(null);
        setMemTitle('');
        setMemContent('');
      }
      return;
    }
    const ok = await saveAiMemory({
      title: memTitle.trim(),
      content: memContent.trim(),
      category: memCategory,
      origin: memOrigin,
      pinned: false,
    });
    if (ok) {
      pushToast('Saved to Personal AI Memory.', 'success');
      setMemTitle('');
      setMemContent('');
    }
  };

  const activeAgentDef = getAgentDefinition(lastAiAgent);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            HORIZON AI Command Hub
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            6 Free Specialist Chatbots, 16 AI Agents, multi-provider free fallback, AI Memory, and Document Intelligence.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(activeProviderLabel || aiStatus) && (
            <span className="text-xs font-mono-num text-cyan-600 dark:text-cyan-300 px-2.5 py-1 rounded-full glass-panel-subtle">
              {activeProviderLabel || (aiStatus?.configured ? aiStatus.model : 'Free AI / Local Bots')}
            </span>
          )}
          <div className="flex items-center gap-1 p-1 rounded-full glass-panel-subtle">
            <button
              type="button"
              onClick={() => setHubTab('chat')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors ${
                hubTab === 'chat' ? 'btn-cosmic-primary' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Agents Chat
            </button>
            <button
              type="button"
              onClick={() => setHubTab('memory')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors ${
                hubTab === 'memory' ? 'btn-cosmic-primary' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              AI Memory ({aiMemories.length})
            </button>
            <button
              type="button"
              onClick={() => setHubTab('offline')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors ${
                hubTab === 'offline' ? 'btn-cosmic-primary' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Offline Recall
            </button>
          </div>
        </div>
      </div>

      {serviceWarning && (
        <div
          role="alert"
          className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 flex items-start gap-3 text-xs sm:text-sm text-amber-800 dark:text-amber-200"
        >
          {!isOnline ? (
            <WifiOff className="w-5 h-5 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          )}
          <div className="space-y-1">
            <p className="font-semibold">AI Service Notice</p>
            <p>{serviceWarning}</p>
          </div>
        </div>
      )}

      {hubTab === 'offline' ? (
        <div className="glass-panel glass-panel-glow rounded-3xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Offline Active Recall Deck
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Review your own saved study notes and DSA problem explanations without network AI calls.
              </p>
            </div>
            <span className="font-mono-num text-xs text-slate-500 dark:text-slate-400">
              {offlineCards.length} cards
            </span>
          </div>

          {offlineCards.length === 0 ? (
            <div className="py-12 text-center space-y-2 border border-dashed border-slate-300 dark:border-white/10 rounded-2xl">
              <Layers className="w-6 h-6 mx-auto text-slate-400" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                No saved notes or problem explanations yet
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Create notes in Notes &amp; Revision or add problem notes in DSA &amp; Coding to practice offline.
              </p>
            </div>
          ) : (
            (() => {
              const safeIdx = flashcardIndex % offlineCards.length;
              const card = offlineCards[safeIdx];
              return (
                <div className="space-y-4">
                  <div className="p-6 rounded-2xl glass-panel-subtle min-h-[200px] flex flex-col justify-between space-y-4">
                    <div className="space-y-1">
                      <p className="text-xs text-cyan-600 dark:text-cyan-400 font-medium">{card.category}</p>
                      <h3 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
                        {card.title}
                      </h3>
                    </div>

                    {showBack ? (
                      <div className="text-sm text-slate-700 dark:text-slate-200 whitespace-pre-wrap leading-relaxed border-t border-slate-200/70 dark:border-white/10 pt-4">
                        {card.body}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Try recalling the key points, complexity, or steps before revealing your note.
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setShowBack((b) => !b)}
                      className="btn-cosmic-primary px-5 py-2 rounded-full text-xs font-medium"
                    >
                      {showBack ? 'Hide Answer' : 'Reveal Note'}
                    </button>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num text-xs text-slate-500 dark:text-slate-400">
                        {safeIdx + 1} / {offlineCards.length}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setFlashcardIndex((i) => (i + 1) % offlineCards.length);
                          setShowBack(false);
                        }}
                        className="inline-flex items-center gap-1 px-3.5 py-2 rounded-full glass-panel-subtle text-xs font-medium"
                      >
                        Next Card
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()
          )}
        </div>
      ) : hubTab === 'memory' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Add / Edit Memory Form */}
          <form
            onSubmit={handleSaveMemorySubmit}
            className="lg:col-span-4 glass-panel glass-panel-glow rounded-3xl p-5 space-y-4 h-fit"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Brain className="w-4 h-4 text-cyan-400" />
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  {editingMemId ? 'Edit AI Memory' : 'Add Personal Memory'}
                </h2>
              </div>
              <button
                type="button"
                onClick={exportAiMemoriesJson}
                className="inline-flex items-center gap-1 text-xs text-cyan-600 dark:text-cyan-300 hover:underline"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export JSON</span>
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">Memory Title</label>
              <input
                type="text"
                required
                value={memTitle}
                onChange={(e) => setMemTitle(e.target.value)}
                placeholder="e.g., Target Internship Stack / Weakest DSA Topic"
                maxLength={120}
                className="w-full px-3.5 py-2 rounded-xl bg-white/75 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">Category</label>
                <select
                  value={memCategory}
                  onChange={(e) => setMemCategory(e.target.value as AiMemoryCategory)}
                  className="w-full px-2.5 py-2 rounded-xl bg-white/75 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-xs"
                >
                  {Object.entries(MEMORY_CATEGORY_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">Origin Tag</label>
                <select
                  value={memOrigin}
                  onChange={(e) => setMemOrigin(e.target.value as AiContentOrigin)}
                  className="w-full px-2.5 py-2 rounded-xl bg-white/75 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-xs"
                >
                  {Object.entries(ORIGIN_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">Memory Fact / Preference</label>
              <textarea
                rows={4}
                required
                value={memContent}
                onChange={(e) => setMemContent(e.target.value)}
                placeholder="Example: Prefer concise C++ explanations with dry runs before full solutions."
                maxLength={1000}
                className="w-full px-3.5 py-2 rounded-xl bg-white/75 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-xs"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="btn-cosmic-primary flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{editingMemId ? 'Save Changes' : 'Save Memory'}</span>
              </button>
              {editingMemId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingMemId(null);
                    setMemTitle('');
                    setMemContent('');
                  }}
                  className="px-4 py-2 rounded-full glass-panel-subtle text-xs"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          {/* Memory Vault List */}
          <div className="lg:col-span-8 glass-panel glass-panel-glow rounded-3xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Personal AI Memory Vault ({filteredMemories.length})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Active memories personalize all 15 HORIZON AI agents. You can inspect, toggle, edit, export, or delete any item.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={memSearch}
                  onChange={(e) => setMemSearch(e.target.value)}
                  placeholder="Search memory..."
                  className="px-3 py-1.5 rounded-full bg-white/75 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-xs"
                />
                <select
                  value={memCategoryFilter}
                  onChange={(e) => setMemCategoryFilter(e.target.value as AiMemoryCategory | 'all')}
                  className="px-3 py-1.5 rounded-full bg-white/75 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-xs"
                >
                  <option value="all">All Categories</option>
                  {Object.entries(MEMORY_CATEGORY_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {filteredMemories.length === 0 ? (
              <div className="py-14 text-center space-y-2 border border-dashed border-slate-300 dark:border-white/10 rounded-2xl">
                <Brain className="w-7 h-7 mx-auto text-slate-400" />
                <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  No personal AI memories saved yet
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  Add your study preferences, career goals, or project context on the left—or click &ldquo;Save to Memory&rdquo; on any AI reply.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
                {filteredMemories.map((mem) => (
                  <div
                    key={mem.id}
                    className={`p-4 rounded-2xl glass-panel-subtle space-y-2 ${
                      !mem.active ? 'opacity-60' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-0.5 min-w-0">
                        <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {mem.title}
                        </h3>
                        <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                          <span>{MEMORY_CATEGORY_LABELS[mem.category]}</span>
                          <span aria-hidden="true">·</span>
                          <span>{ORIGIN_LABELS[mem.origin]}</span>
                          <span aria-hidden="true">·</span>
                          <span>{mem.active ? 'Active in AI Prompt' : 'Paused'}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => void updateItem('aiMemories', mem.id, { pinned: !mem.pinned })}
                          title={mem.pinned ? 'Unpin' : 'Pin'}
                          className={`p-1.5 rounded-lg ${
                            mem.pinned ? 'text-amber-400' : 'text-slate-400 hover:text-slate-700 dark:hover:text-white'
                          }`}
                        >
                          <Pin className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void updateItem('aiMemories', mem.id, { active: !mem.active })}
                          className="px-2.5 py-1 rounded-full text-[11px] glass-panel-subtle hover:border-cyan-400/50"
                        >
                          {mem.active ? 'Pause' : 'Enable'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingMemId(mem.id);
                            setMemTitle(mem.title);
                            setMemContent(mem.content);
                            setMemCategory(mem.category);
                            setMemOrigin(mem.origin);
                          }}
                          className="px-2.5 py-1 rounded-full text-[11px] glass-panel-subtle hover:border-violet-400/50"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteItem('aiMemories', mem.id)}
                          aria-label="Delete memory"
                          className="p-1.5 text-slate-400 hover:text-rose-500"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-200 whitespace-pre-wrap">
                      {mem.content}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: 3D AI Core Orb + 15 Specialist Agents + Document Intelligence + Threads */}
          <div className="lg:col-span-4 space-y-4">
            {/* Interactive 3D AI Core Card */}
            <div className="glass-panel-elevated glass-panel-glow rounded-3xl p-5 flex flex-col items-center text-center space-y-3">
              <div className="relative flex items-center justify-center">
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute -inset-3 rounded-full border transition-all duration-500 ${
                    aiCoreState === 'thinking' || aiCoreState === 'speaking'
                      ? 'border-cyan-400/50 shadow-[0_0_32px_rgba(56,189,248,0.28)] scale-105'
                      : 'border-violet-400/20'
                  }`}
                />
                <ThreeAiCoreOrb state={aiCoreState} size="md" paused={aiDrawerOpen} />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-cyan-600 dark:text-cyan-300">
                  {activeAgentDef.name} · {aiCoreState}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {activeAgentDef.role}
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate?.('settings')}
                  className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 hover:text-cyan-400"
                >
                  <Shield className={`w-3.5 h-3.5 ${authSummary.authorized ? 'text-emerald-500' : 'text-slate-400'}`} />
                  <span>
                    {authSummary.authorized
                      ? `Workspace Context: ${authSummary.activeModules.length} modules · ${aiMemories.filter((m) => m.active).length} memories`
                      : 'Workspace Context Off · Enable in Settings'}
                  </span>
                </button>
              </div>
            </div>

            {/* Free Chatbots & Specialist Agents */}
            <div className="glass-panel glass-panel-glow rounded-3xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2 px-1">
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  Chatbots &amp; Agents ({filteredAgents.length})
                </h2>
                <div className="relative w-32">
                  <Search className="w-3 h-3 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={agentQuery}
                    onChange={(e) => setAgentQuery(e.target.value)}
                    placeholder="Filter..."
                    className="w-full pl-7 pr-2 py-1 rounded-full bg-white/70 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-[11px]"
                  />
                </div>
              </div>

              <div className="flex items-center gap-1 p-1 rounded-xl glass-panel-subtle text-[11px]">
                {(
                  [
                    { id: 'all', label: `All (${AI_AGENTS_CATALOG.length})` },
                    { id: 'chatbot', label: `New Chatbots (${AI_AGENTS_CATALOG.filter((a) => a.kind === 'chatbot').length})` },
                    { id: 'agent', label: `Agents (${AI_AGENTS_CATALOG.filter((a) => a.kind !== 'chatbot').length})` },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setAgentFilter(f.id)}
                    className={`flex-1 py-1 px-2 rounded-lg font-medium transition-colors whitespace-nowrap ${
                      agentFilter === f.id
                        ? 'btn-cosmic-primary'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-1.5 max-h-64 overflow-y-auto pr-1">
                {filteredAgents.map((ag) => {
                  const active = lastAiAgent === ag.id || (lastAiAgent === 'planning' && ag.id === 'study_planner');
                  return (
                    <button
                      key={ag.id}
                      type="button"
                      onClick={() => {
                        setLastAiAgent(ag.id);
                        setMode(ag.defaultMode as TutorMode);
                      }}
                      title={ag.role}
                      className={`text-left px-3 py-2 rounded-2xl text-xs transition-all space-y-0.5 ${
                        active
                          ? 'sidebar-active-pill'
                          : 'glass-panel-subtle text-slate-700 dark:text-slate-300 hover:border-violet-400/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <p className="font-semibold truncate">{ag.shortLabel}</p>
                        {ag.kind === 'chatbot' && (
                          <span
                            className={`text-[9px] px-1.5 py-0.2 rounded-full shrink-0 ${
                              active ? 'bg-white/20 text-white' : 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-300'
                            }`}
                          >
                            BOT
                          </span>
                        )}
                      </div>
                      <p className={`text-[10px] truncate ${active ? 'text-violet-100' : 'text-slate-400'}`}>
                        {ag.domain}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Document Intelligence Panel (.pdf, .txt, .md, .csv) */}
            <div className="glass-panel glass-panel-glow rounded-3xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  Document Intelligence
                </h2>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full btn-cosmic-primary text-[11px] font-semibold"
                >
                  <Upload className="w-3 h-3" />
                  <span>Add PDF / Doc</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.txt,.md,.csv"
                  onChange={handleUploadKnowledge}
                  className="hidden"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeNotesInKnowledge}
                  onChange={(e) => setIncludeNotesInKnowledge(e.target.checked)}
                  className="rounded border-slate-300 text-violet-600"
                />
                <span>Search saved Notes ({notes.length}) when authorized</span>
              </label>

              {knowledgeDocs.length > 0 && (
                <div className="space-y-2">
                  <div className="space-y-1.5">
                    {knowledgeDocs.map((d) => (
                      <div
                        key={d.id}
                        className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl glass-panel-subtle text-xs"
                      >
                        <span className="flex items-center gap-1.5 truncate text-slate-700 dark:text-slate-200">
                          <FileText className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                          <span className="truncate">{d.name}</span>
                          <span className="text-[10px] text-slate-400 shrink-0">{d.sizeLabel}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => removeKnowledgeDoc(d.id)}
                          aria-label={`Remove ${d.name}`}
                          className="text-slate-400 hover:text-rose-500"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        void sendPrompt(
                          `Summarize my uploaded document "${knowledgeDocs[0].name}" into structured study bullets with citations.`,
                          'summarize_notes',
                          'document_intelligence'
                        )
                      }
                      className="px-2.5 py-1 rounded-full glass-panel-subtle text-[11px] hover:border-cyan-400/50"
                    >
                      Summarize Doc
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void sendPrompt(
                          `Extract key technical concepts and exam definitions from "${knowledgeDocs[0].name}".`,
                          'revision_material',
                          'document_intelligence'
                        )
                      }
                      className="px-2.5 py-1 rounded-full glass-panel-subtle text-[11px] hover:border-cyan-400/50"
                    >
                      Extract Concepts
                    </button>
                    {onNavigate && (
                      <>
                        <button
                          type="button"
                          onClick={() => onNavigate('notes')}
                          className="px-2.5 py-1 rounded-full glass-panel-subtle text-[11px] text-cyan-600 dark:text-cyan-300"
                        >
                          Flashcards →
                        </button>
                        <button
                          type="button"
                          onClick={() => onNavigate('smart_practice')}
                          className="px-2.5 py-1 rounded-full glass-panel-subtle text-[11px] text-violet-600 dark:text-violet-300"
                        >
                          Practice Qs →
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Persisted Conversation Threads */}
            <div className="glass-panel rounded-3xl p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  Saved Chats ({sortedConversations.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveConvId(null)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-cyan-600 dark:text-cyan-300 hover:underline"
                >
                  <MessageSquarePlus className="w-3.5 h-3.5" />
                  <span>New Chat</span>
                </button>
              </div>
              {sortedConversations.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Your AI conversations save automatically to Firestore.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                  {sortedConversations.map((conv) => (
                    <div
                      key={conv.id}
                      className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs transition-colors ${
                        activeConvId === conv.id
                          ? 'bg-violet-600/20 border border-violet-400/40 text-slate-900 dark:text-white'
                          : 'glass-panel-subtle text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setActiveConvId(conv.id)}
                        className="flex-1 text-left truncate font-medium"
                      >
                        {conv.title}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteConversation(conv.id)}
                        aria-label="Delete conversation"
                        className="text-slate-400 hover:text-rose-500 shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Active Conversation Stage */}
          <div className="lg:col-span-8 glass-panel glass-panel-glow rounded-3xl p-5 sm:p-6 flex flex-col min-h-[640px] space-y-4">
            {/* Mode Pills */}
            <div className="flex flex-wrap gap-1.5 pb-2 border-b border-slate-200/70 dark:border-white/10">
              {MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className={`px-3 py-1 rounded-full text-[11px] font-medium transition-colors ${
                    mode === m.id
                      ? 'btn-cosmic-primary'
                      : 'glass-panel-subtle text-slate-600 dark:text-slate-300 hover:border-cyan-400/50'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {voice.isListening && (
              <div className="rounded-2xl border border-cyan-400/50 bg-cyan-500/10 p-3 text-xs text-cyan-800 dark:text-cyan-200">
                Listening... {voice.interimTranscript || 'Speak your question or "open smart practice"'}
              </div>
            )}

            {voice.voiceError && (
              <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200 flex items-center justify-between gap-2">
                <span>{voice.voiceError}</span>
                <button type="button" onClick={voice.clearVoiceError} className="underline">
                  Dismiss
                </button>
              </div>
            )}

            {/* Message Feed */}
            <div className="flex-1 overflow-y-auto space-y-4 pr-1 max-h-[470px]">
              {currentMessages.length === 0 ? (
                <div className="py-8 text-center space-y-4">
                  <div className="space-y-1 max-w-md mx-auto">
                    <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
                      Ask HORIZON AI Anything
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                      Switch across 15 specialized agents, query uploaded PDFs/notes, save personal AI memories, or use hands-free voice input.
                    </p>
                  </div>
                  <div className="flex flex-wrap justify-center gap-2">
                    {[
                      { text: 'Explain recursion with a simple call stack example', mode: 'explain_simple' as TutorMode },
                      { text: 'Review this two-sum code for time/space complexity', mode: 'code_review' as TutorMode },
                      { text: 'Summarize my uploaded study notes with key recall prompts', mode: 'summarize_notes' as TutorMode },
                    ].map((starter) => (
                      <button
                        key={starter.text}
                        type="button"
                        onClick={() => void sendPrompt(starter.text, starter.mode)}
                        className="px-3.5 py-2 rounded-full glass-panel-subtle text-xs text-slate-700 dark:text-slate-200 hover:border-violet-400/50 transition-colors"
                      >
                        {starter.text}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                currentMessages.map((msg) => (
                  <motion.div
                    key={msg.id}
                    initial={preferences.reducedMotion ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.22, ease: HORIZON_EASE }}
                    className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                        msg.role === 'user'
                          ? 'btn-cosmic-primary'
                          : 'glass-panel-subtle text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      {msg.role === 'assistant' && (
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-cyan-600 dark:text-cyan-300">
                            {getAgentDefinition(msg.agentId).name}
                          </p>
                          {msgProviderMap[msg.id] && (
                            <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                              {msgProviderMap[msg.id]}
                            </span>
                          )}
                        </div>
                      )}
                      {msg.text}

                      {msg.role === 'assistant' && msg.sources && msg.sources.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-2.5 pt-2 border-t border-slate-200/60 dark:border-white/10 text-[11px] text-cyan-700 dark:text-cyan-300">
                          {msg.sources.map((src, idx) => (
                            <span key={src}>
                              {idx > 0 ? '· ' : ''}Cited: {src}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {msg.role === 'assistant' && (
                      <div className="mt-1.5 flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={() => void handleSaveReplyToNotes(msg.text)}
                          className="inline-flex items-center gap-1 text-[11px] text-violet-600 dark:text-cyan-400 hover:underline"
                        >
                          <BookOpen className="w-3 h-3" />
                          <span>Save to Notes</span>
                        </button>
                        {user && (
                          <button
                            type="button"
                            onClick={async () => {
                              const ok = await saveAiMemory({
                                category: 'study_focus',
                                title: msg.text.split('\n')[0]?.replace(/[#*`]/g, '').trim().slice(0, 70) || 'AI Insight',
                                content: msg.text.slice(0, 900),
                                origin: msg.sources && msg.sources.length > 0 ? 'retrieved_doc' : 'ai_assumption',
                              });
                              if (ok) pushToast('Saved insight to Personal AI Memory.', 'success');
                            }}
                            className="inline-flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-300 hover:underline"
                          >
                            <Sparkles className="w-3 h-3" />
                            <span>Save as Memory</span>
                          </button>
                        )}
                        {voice.synthesisSupported && (
                          <button
                            type="button"
                            onClick={() =>
                              voice.isSpeaking ? voice.stopSpeaking() : voice.speak(msg.text)
                            }
                            className="inline-flex items-center gap-1 text-[11px] text-slate-600 dark:text-slate-300 hover:text-cyan-400"
                          >
                            {voice.isSpeaking ? (
                              <VolumeX className="w-3 h-3" />
                            ) : (
                              <Volume2 className="w-3 h-3" />
                            )}
                            <span>{voice.isSpeaking ? 'Stop Reading' : 'Read Aloud'}</span>
                          </button>
                        )}
                        {msg.actionTab && onNavigate && (
                          <button
                            type="button"
                            onClick={() => {
                              const raw = msg.actionTab as AppModuleId;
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
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-600 dark:text-cyan-300 hover:underline"
                          >
                            <span>{msg.actionLabel || 'Open Module'}</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    )}
                  </motion.div>
                ))
              )}

              {loading && (
                <div className="inline-flex items-center gap-2 text-xs text-cyan-600 dark:text-cyan-300 px-3.5 py-2 rounded-2xl glass-panel-subtle">
                  <Sparkles className="w-3.5 h-3.5 animate-pulse" />
                  <span>HORIZON AI ({activeAgentDef.name}) is synthesizing...</span>
                </div>
              )}
              <div ref={scrollBottomRef} />
            </div>

            {showContext && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400">
                    Code Snippet / Notes Context (for Debugging, Code Review, or Summarization)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setShowContext(false);
                      setContextText('');
                    }}
                    className="text-slate-400 hover:text-slate-700 dark:hover:text-white"
                  >
                    Clear
                  </button>
                </div>
                <textarea
                  rows={4}
                  value={contextText}
                  onChange={(e) => setContextText(e.target.value)}
                  placeholder="Paste C++, Python, TypeScript, SQL, or study notes here..."
                  maxLength={4500}
                  className="w-full px-3.5 py-2 rounded-2xl bg-white/70 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-xs font-mono"
                />
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendPrompt();
              }}
              className="pt-3 border-t border-slate-200/70 dark:border-white/10 space-y-2.5"
            >
              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => setShowContext((s) => !s)}
                  className="text-violet-600 dark:text-cyan-400 hover:underline"
                >
                  {showContext ? 'Hide Code / Context Box' : '+ Paste Code or Notes Context'}
                </button>
                <span className="text-slate-400">
                  Active Agent: {activeAgentDef.name}
                </span>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={!voice.recognitionSupported}
                  onClick={() => (voice.isListening ? voice.stopListening() : voice.startListening())}
                  title={voice.recognitionSupported ? 'Voice input or navigation' : 'Voice unsupported'}
                  className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                    voice.isListening
                      ? 'bg-rose-500 text-white'
                      : 'glass-panel-subtle text-slate-600 dark:text-slate-200 disabled:opacity-40'
                  }`}
                >
                  {voice.isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>

                <input
                  type="text"
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Ask anything, paste code, or query uploaded PDFs & notes..."
                  maxLength={4000}
                  className="flex-1 min-w-0 px-4 py-2.5 rounded-full bg-white/70 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
                />

                <button
                  type="submit"
                  disabled={loading || !prompt.trim()}
                  className="btn-cosmic-primary inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-sm font-medium disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                  <span className="hidden sm:inline">Send</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
