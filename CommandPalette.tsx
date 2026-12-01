import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { HORIZON_EASE } from './ui/HorizonMotion';
import {
  ArrowRight,
  BarChart3,
  Bell,
  Bot,
  Brain,
  Briefcase,
  CalendarDays,
  Code2,
  Database,
  FolderGit2,
  Globe2,
  GraduationCap,
  Home,
  Layers,
  Mic,
  MicOff,
  NotebookPen,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Terminal,
  Workflow,
  X,
  Youtube,
} from 'lucide-react';
import { AppModuleId } from '../types/horizon';
import { useHorizon } from '../context/HorizonContext';
import { useVoiceAssistant, parseVoiceActionCommand } from '../hooks/useVoiceAssistant';

interface CommandItem {
  id: string;
  label: string;
  subtitle: string;
  kind: 'Module' | 'Task' | 'Note' | 'Project' | 'DSA' | 'Memory' | 'AI';
  tab: AppModuleId;
  aiPrompt?: string;
  icon: React.ComponentType<{ className?: string }>;
}

const RECENT_STORAGE_KEY = 'horizon_recent_commands_v5';

const MODULE_ITEMS: CommandItem[] = [
  { id: 'mod-dashboard', label: 'Home', subtitle: 'Main learning & career cockpit', kind: 'Module', tab: 'dashboard', icon: Home },
  { id: 'mod-planner', label: 'Study Planner', subtitle: 'Tasks, goals, weekly review & focus timer', kind: 'Module', tab: 'planner', icon: CalendarDays },
  { id: 'mod-course-hub', label: 'Course', subtitle: 'DSA & Coding, Cybersecurity & Data Analytics', kind: 'Module', tab: 'course_hub', icon: GraduationCap },
  { id: 'mod-ai-practice-hub', label: 'AI & Practice', subtitle: 'Smart Practice, HORIZON AI & Automations', kind: 'Module', tab: 'ai_practice_hub', icon: Sparkles },
  { id: 'mod-workspace-hub', label: 'Workspace', subtitle: 'Personal Universe, YouTube Cinema, Projects, Notes & Analytics', kind: 'Module', tab: 'workspace_hub', icon: Layers },
  { id: 'mod-smart-practice', label: 'Smart Practice', subtitle: 'AI Question Gen, QOTD, Mistake Notebook & Mastery', kind: 'Module', tab: 'smart_practice', icon: Sparkles },
  { id: 'mod-ai', label: 'HORIZON AI', subtitle: '15 specialist agents, AI Memory & Document Intelligence', kind: 'Module', tab: 'ai_tutor', icon: Bot },
  { id: 'mod-automation', label: 'Automation Studio', subtitle: 'Personal event triggers & approval workflows', kind: 'Module', tab: 'automation_studio', icon: Workflow },
  { id: 'mod-dsa', label: 'Course: DSA & Coding', subtitle: '12 topics & problem tracker', kind: 'Module', tab: 'dsa', icon: Code2 },
  { id: 'mod-coding-space', label: 'Course: Coding Space', subtitle: 'Distraction-free code runner & scratchpad (no questions)', kind: 'Module', tab: 'coding_space', icon: Terminal },
  { id: 'mod-cyber', label: 'Course: Cybersecurity', subtitle: 'Defensive security & quizzes', kind: 'Module', tab: 'cybersecurity', icon: ShieldCheck },
  { id: 'mod-analytics-center', label: 'Course: Data Analytics', subtitle: 'SQL, Excel, Python & Power BI', kind: 'Module', tab: 'analytics_center', icon: Database },
  { id: 'mod-personal-universe', label: 'Personal Universe', subtitle: '3D constellation of projects, notes & skills', kind: 'Module', tab: 'personal_universe', icon: Globe2 },
  { id: 'mod-youtube', label: 'YouTube Cinema', subtitle: 'Distraction-free lecture player', kind: 'Module', tab: 'youtube', icon: Youtube },
  { id: 'mod-projects', label: 'Project Studio', subtitle: 'Portfolio builds, idea boards & milestones', kind: 'Module', tab: 'projects', icon: FolderGit2 },
  { id: 'mod-notes', label: 'Notes & Flashcards', subtitle: 'Study notes, 3D flashcards & spaced revision', kind: 'Module', tab: 'notes', icon: NotebookPen },
  { id: 'mod-analytics', label: 'Analytics', subtitle: 'Study trends & skill mastery', kind: 'Module', tab: 'analytics', icon: BarChart3 },
  { id: 'mod-career', label: 'Career Center', subtitle: 'Resume, applications & mock interviews', kind: 'Module', tab: 'career', icon: Briefcase },
  { id: 'mod-notifications', label: 'Notifications', subtitle: 'Reminders & milestone alerts', kind: 'Module', tab: 'notifications', icon: Bell },
  { id: 'mod-settings', label: 'Settings', subtitle: 'Profile, AI permissions, voice, 3D & account', kind: 'Module', tab: 'settings', icon: Settings },
];

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onSelectTab: (tab: AppModuleId) => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({ open, onClose, onSelectTab }) => {
  const { studyTasks, notes, projects, dsaProblems, aiMemories, setAiHandoffQuestion, pushToast } = useHorizon();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [recentIds, setRecentIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(RECENT_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const inputRef = useRef<HTMLInputElement | null>(null);

  const voice = useVoiceAssistant({
    onFinalTranscript: (spoken) => {
      const action = parseVoiceActionCommand(spoken);
      if (action.type === 'navigate' && action.targetTab) {
        onSelectTab(action.targetTab);
        onClose();
        pushToast(`Voice jump: ${action.label}`, 'info');
        return;
      }
      setQuery(spoken);
    },
  });

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    } else {
      voice.stopListening();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const results = useMemo<CommandItem[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      const recentItems = recentIds
        .map((id) => MODULE_ITEMS.find((m) => m.id === id))
        .filter((m): m is CommandItem => Boolean(m));
      const defaults = MODULE_ITEMS.filter((m) => !recentIds.includes(m.id));
      return [...recentItems, ...defaults].slice(0, 9);
    }

    const hits: CommandItem[] = [];

    hits.push({
      id: 'ask-horizon-ai',
      label: `Ask HORIZON AI: "${query.trim()}"`,
      subtitle: 'Dispatch directly to HORIZON AI Command Hub',
      kind: 'AI',
      tab: 'ai_tutor',
      aiPrompt: query.trim(),
      icon: Sparkles,
    });

    MODULE_ITEMS.filter(
      (m) => m.label.toLowerCase().includes(q) || m.subtitle.toLowerCase().includes(q)
    ).forEach((m) => hits.push(m));

    aiMemories
      .filter((mem) => mem.title.toLowerCase().includes(q) || mem.content.toLowerCase().includes(q))
      .slice(0, 3)
      .forEach((mem) =>
        hits.push({
          id: `mem-${mem.id}`,
          label: mem.title,
          subtitle: `${mem.category} · ${mem.origin}`,
          kind: 'Memory',
          tab: 'ai_tutor',
          icon: Brain,
        })
      );

    studyTasks
      .filter((t) => t.title.toLowerCase().includes(q) || t.subject.toLowerCase().includes(q))
      .slice(0, 3)
      .forEach((t) =>
        hits.push({
          id: `task-${t.id}`,
          label: t.title,
          subtitle: `${t.subject}${t.dueDate ? ` · Due ${t.dueDate}` : ''}`,
          kind: 'Task',
          tab: 'planner',
          icon: CalendarDays,
        })
      );

    notes
      .filter((n) => n.title.toLowerCase().includes(q) || n.category.toLowerCase().includes(q))
      .slice(0, 3)
      .forEach((n) =>
        hits.push({
          id: `note-${n.id}`,
          label: n.title,
          subtitle: n.category,
          kind: 'Note',
          tab: 'notes',
          icon: NotebookPen,
        })
      );

    projects
      .filter((p) => p.title.toLowerCase().includes(q) || p.category.toLowerCase().includes(q))
      .slice(0, 3)
      .forEach((p) =>
        hits.push({
          id: `proj-${p.id}`,
          label: p.title,
          subtitle: p.category,
          kind: 'Project',
          tab: 'projects',
          icon: FolderGit2,
        })
      );

    dsaProblems
      .filter((d) => d.title.toLowerCase().includes(q) || d.topic.toLowerCase().includes(q))
      .slice(0, 3)
      .forEach((d) =>
        hits.push({
          id: `dsa-${d.id}`,
          label: d.title,
          subtitle: `${d.topic} · ${d.difficulty}`,
          kind: 'DSA',
          tab: 'dsa',
          icon: Code2,
        })
      );

    return hits.slice(0, 14);
  }, [aiMemories, dsaProblems, notes, projects, query, recentIds, studyTasks]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open) return null;

  const handleSelect = (item: CommandItem) => {
    if (item.aiPrompt) {
      setAiHandoffQuestion(item.aiPrompt);
    }
    if (item.kind === 'Module') {
      const nextRecent = [item.id, ...recentIds.filter((id) => id !== item.id)].slice(0, 4);
      setRecentIds(nextRecent);
      try {
        localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(nextRecent));
      } catch {
        // ignore storage quota
      }
    }
    onSelectTab(item.tab);
    onClose();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (results.length > 0 ? (prev + 1) % results.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (results.length > 0 ? (prev - 1 + results.length) % results.length : 0));
    } else if (e.key === 'Enter' && results[activeIndex]) {
      e.preventDefault();
      handleSelect(results[activeIndex]);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Universal AI Command Center"
    >
      <div
        className="fixed inset-0 bg-slate-950/75 backdrop-blur-md"
        onClick={onClose}
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: -8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.18, ease: HORIZON_EASE }}
        onKeyDown={handleKeyDown}
        className="relative z-10 w-full max-w-xl glass-panel-elevated rounded-3xl overflow-hidden shadow-2xl border border-violet-400/30"
      >
        <div className="flex items-center gap-3 px-5 py-4 border-b border-slate-200/70 dark:border-white/10">
          <Search className="w-4 h-4 text-violet-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search modules, tasks, notes, AI memories, or ask HORIZON AI..."
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
          />
          {voice.recognitionSupported && (
            <button
              type="button"
              onClick={() => (voice.isListening ? voice.stopListening() : voice.startListening())}
              aria-label="Voice command"
              className={`p-1.5 rounded-lg transition-colors ${
                voice.isListening
                  ? 'bg-rose-500 text-white'
                  : 'text-slate-400 hover:text-cyan-400'
              }`}
            >
              {voice.isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search palette"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[380px] overflow-y-auto p-2 space-y-1">
          {results.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              No matching modules or saved study items found for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            results.map((item, idx) => {
              const Icon = item.icon;
              const selected = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => handleSelect(item)}
                  className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl text-left transition-all ${
                    selected
                      ? 'bg-gradient-to-r from-violet-600/90 to-indigo-600/80 text-white shadow-lg shadow-violet-600/25'
                      : 'text-slate-800 dark:text-slate-200 hover:bg-slate-900/5 dark:hover:bg-white/5'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                        selected
                          ? 'bg-white/20 text-white'
                          : 'bg-violet-500/15 text-violet-600 dark:text-violet-300'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{item.label}</p>
                      <p
                        className={`text-xs truncate ${
                          selected ? 'text-violet-100' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {item.subtitle}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`text-[11px] font-medium ${
                        selected ? 'text-white/90' : 'text-slate-400'
                      }`}
                    >
                      {item.kind}
                    </span>
                    <ArrowRight className={`w-3.5 h-3.5 ${selected ? 'text-white' : 'text-slate-400'}`} />
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="px-5 py-2.5 border-t border-slate-200/70 dark:border-white/10 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
          <span>↑↓ Navigate · Enter Open · Mic Voice · Esc Close</span>
          <span className="font-mono-num">HORIZON 3.0 Command</span>
        </div>
      </motion.div>
    </div>
  );
};
