import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { cpp } from '@codemirror/lang-cpp';
import { python } from '@codemirror/lang-python';
import { java } from '@codemirror/lang-java';
import { javascript } from '@codemirror/lang-javascript';
import { html } from '@codemirror/lang-html';
import { css } from '@codemirror/lang-css';
import { sql } from '@codemirror/lang-sql';
import { oneDark } from '@codemirror/theme-one-dark';
import {
  AlertTriangle,
  Bookmark,
  Bot,
  Bug,
  CheckCircle2,
  Clock,
  Code2,
  Copy,
  FileCode2,
  Flame,
  LayoutDashboard,
  Library,
  Loader2,
  Maximize2,
  Minimize2,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  Terminal,
  Trophy,
  Upload,
  XCircle,
} from 'lucide-react';
import {
  AppModuleId,
  CodingDifficulty,
  CodingLanguage,
  CodingMode,
  CodingProblem,
} from '../types/horizon';
import {
  CODING_CATEGORIES,
  CODING_PROBLEMS_CATALOG,
  LANGUAGE_EXECUTION_SUPPORT,
  LANGUAGE_LABELS,
} from '../data/codingProblems';
import {
  runJavaScriptInWorker,
  runServerLanguageSandbox,
  runSqlInBrowser,
  runWebMarkupChecks,
  SandboxRunResponse,
  verifyHiddenTestsOnServer,
} from '../lib/codeSandbox';
import { useHorizon } from '../context/HorizonContext';
import { getTodayIsoDate } from '../lib/validators';
import { AnimatedCounter } from '../components/ui/HorizonMotion';

interface CodingArenaModuleProps {
  onNavigate?: (tab: AppModuleId) => void;
}

const MODES_META: { id: CodingMode; label: string; desc: string }[] = [
  { id: 'learn', label: 'Learn', desc: 'Guided examples & concepts' },
  { id: 'practice', label: 'Practice', desc: 'Solve & run test cases' },
  { id: 'debug', label: 'Debug', desc: 'Fix buggy starter code' },
  { id: 'output', label: 'Output Quiz', desc: 'Predict program output' },
  { id: 'challenge', label: 'Timed', desc: '15-min challenge clock' },
  { id: 'revision', label: 'Revision', desc: 'Revisit flagged problems' },
  { id: 'interview', label: 'Interview', desc: 'Follow-ups & Big-O' },
  { id: 'ai_tutor', label: 'AI Mentor', desc: 'Hint-guarded coaching' },
];

type AiAssistMode =
  | 'explain_code'
  | 'line_by_line'
  | 'debug_hint'
  | 'complexity'
  | 'convert_language'
  | 'explain_failure'
  | 'interview_followup'
  | 'dry_run';

export const CodingArenaModule: React.FC<CodingArenaModuleProps> = ({ onNavigate }) => {
  const {
    user,
    preferences,
    metrics,
    codingSubmissions,
    codingProgress,
    codingDrafts,
    xpTransactions,
    isOnline,
    createItem,
    updateItem,
    recordCodingAttempt,
    recordPracticeAttempt,
    pushToast,
  } = useHorizon();

  const [viewTab, setViewTab] = useState<'dashboard' | 'library' | 'workspace'>('library');
  const [customProblems, setCustomProblems] = useState<CodingProblem[]>([]);
  const allProblems = useMemo(
    () => [...CODING_PROBLEMS_CATALOG, ...customProblems],
    [customProblems]
  );

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All Topics');
  const [selectedDifficulty, setSelectedDifficulty] = useState<'All' | CodingDifficulty>('All');
  const [selectedLangFilter, setSelectedLangFilter] = useState<'All' | CodingLanguage>('All');
  const [onlyRevision, setOnlyRevision] = useState(false);

  // Active workspace state
  const [activeProblemId, setActiveProblemId] = useState<string>(CODING_PROBLEMS_CATALOG[0].id);
  const [activeLanguage, setActiveLanguage] = useState<CodingLanguage>(
    CODING_PROBLEMS_CATALOG[0].defaultLanguage
  );
  const [activeMode, setActiveMode] = useState<CodingMode>('practice');
  const [code, setCode] = useState<string>(
    CODING_PROBLEMS_CATALOG[0].starterCode[CODING_PROBLEMS_CATALOG[0].defaultLanguage] || ''
  );
  const [customInput, setCustomInput] = useState('');
  const [editorFontSize, setEditorFontSize] = useState<12 | 14 | 16>(14);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [running, setRunning] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [runResult, setRunResult] = useState<SandboxRunResponse | null>(null);
  const [hiddenVerification, setHiddenVerification] = useState<{
    verified: boolean;
    hiddenPassed: number;
    hiddenTotal: number;
    message: string;
  } | null>(null);

  // Output prediction mode state
  const [outputGuess, setOutputGuess] = useState('');
  const [outputQuizFeedback, setOutputQuizFeedback] = useState<string | null>(null);

  // Timed challenge state (15 minutes = 900s)
  const [challengeSeconds, setChallengeSeconds] = useState(900);
  const [challengeRunning, setChallengeRunning] = useState(false);

  // Hints & Interview Big-O self-check
  const [revealedHints, setRevealedHints] = useState(0);
  const [bigORecord, setBigORecord] = useState('');

  // AI Coding Assistant state
  const [aiPanelOpen, setAiPanelOpen] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiReply, setAiReply] = useState<{ mode: AiAssistMode; text: string } | null>(null);
  const [convertTargetLang, setConvertTargetLang] = useState<CodingLanguage>('python');

  const datasetInputRef = useRef<HTMLInputElement | null>(null);
  const draftSaveTimerRef = useRef<number | null>(null);

  const activeProblem = useMemo(
    () => allProblems.find((p) => p.id === activeProblemId) || allProblems[0],
    [activeProblemId, allProblems]
  );

  const progressByProblem = useMemo(() => {
    const map = new Map<string, (typeof codingProgress)[number]>();
    codingProgress.forEach((p) => map.set(p.problemId, p));
    return map;
  }, [codingProgress]);

  const draftByKey = useMemo(() => {
    const map = new Map<string, string>();
    codingDrafts.forEach((d) => map.set(`${d.problemId}::${d.language}`, d.code));
    return map;
  }, [codingDrafts]);

  // Sync code when switching problem, language, or mode (debug vs normal)
  useEffect(() => {
    if (!activeProblem) return;
    const validLang = activeProblem.supportedLanguages.includes(activeLanguage)
      ? activeLanguage
      : activeProblem.defaultLanguage;
    if (validLang !== activeLanguage) {
      setActiveLanguage(validLang);
      return;
    }

    if (activeMode === 'debug' && activeProblem.brokenCode?.[validLang]) {
      setCode(activeProblem.brokenCode[validLang] || '');
    } else {
      const savedDraft = draftByKey.get(`${activeProblem.id}::${validLang}`);
      const starter = activeProblem.starterCode[validLang] || '';
      setCode(savedDraft ?? starter);
    }
    setRunResult(null);
    setHiddenVerification(null);
    setRevealedHints(0);
    setOutputGuess('');
    setOutputQuizFeedback(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeProblem?.id, activeLanguage, activeMode]);

  // Challenge timer
  useEffect(() => {
    if (activeMode !== 'challenge' || !challengeRunning) return;
    const id = window.setInterval(() => {
      setChallengeSeconds((prev) => {
        if (prev <= 1) {
          setChallengeRunning(false);
          pushToast('Challenge timer finished! Review or submit your solution.', 'info');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeMode, challengeRunning, pushToast]);

  // Debounced Firestore Draft Autosave
  const scheduleDraftSave = useCallback(
    (nextCode: string) => {
      if (!user || !activeProblem || activeMode === 'debug') return;
      if (draftSaveTimerRef.current) window.clearTimeout(draftSaveTimerRef.current);
      draftSaveTimerRef.current = window.setTimeout(() => {
        const draftId = `${user.uid}_${activeProblem.id}_${activeLanguage}`;
        void createItem('codingDrafts', draftId, {
          problemId: activeProblem.id,
          language: activeLanguage,
          code: nextCode.slice(0, 20000),
        });
      }, 1400);
    },
    [activeLanguage, activeMode, activeProblem, createItem, user]
  );

  useEffect(() => {
    return () => {
      if (draftSaveTimerRef.current) window.clearTimeout(draftSaveTimerRef.current);
    };
  }, []);

  const codeMirrorExtensions = useMemo(() => {
    switch (activeLanguage) {
      case 'c':
      case 'cpp':
        return [cpp()];
      case 'python':
        return [python()];
      case 'java':
        return [java()];
      case 'javascript':
        return [javascript()];
      case 'html':
        return [html()];
      case 'css':
        return [css()];
      case 'sql':
        return [sql()];
      default:
        return [javascript()];
    }
  }, [activeLanguage]);

  const filteredProblems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allProblems.filter((p) => {
      if (selectedCategory !== 'All Topics' && p.category !== selectedCategory) return false;
      if (selectedDifficulty !== 'All' && p.difficulty !== selectedDifficulty) return false;
      if (selectedLangFilter !== 'All' && !p.supportedLanguages.includes(selectedLangFilter)) return false;
      if (onlyRevision) {
        const prog = progressByProblem.get(p.id);
        if (!prog?.needsRevision && prog?.status !== 'revisit') return false;
      }
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.topic.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
      );
    });
  }, [
    allProblems,
    onlyRevision,
    progressByProblem,
    searchQuery,
    selectedCategory,
    selectedDifficulty,
    selectedLangFilter,
  ]);

  // Daily deterministic coding challenge
  const dailyCodingProblem = useMemo(() => {
    const today = getTodayIsoDate();
    let hash = 0;
    for (let i = 0; i < today.length; i++) {
      hash = (hash * 31 + today.charCodeAt(i)) % allProblems.length;
    }
    return allProblems[hash] || allProblems[0];
  }, [allProblems]);

  // Real Coding Arena Dashboard metrics
  const codingStats = useMemo(() => {
    const codingXp = xpTransactions
      .filter((tx) => tx.category === 'coding')
      .reduce((acc, tx) => acc + (tx.xpDelta || 0), 0);
    const passedSubs = codingSubmissions.filter((s) => s.status === 'passed').length;
    const accuracy =
      codingSubmissions.length > 0
        ? Math.round((passedSubs / codingSubmissions.length) * 100)
        : 0;
    const byLang: Record<string, number> = {};
    codingSubmissions.forEach((s) => {
      byLang[s.language] = (byLang[s.language] || 0) + 1;
    });
    return { codingXp, passedSubs, accuracy, byLang };
  }, [codingSubmissions, xpTransactions]);

  const executeSandbox = useCallback(async (): Promise<SandboxRunResponse> => {
    if (activeLanguage === 'javascript') {
      return runJavaScriptInWorker(code, activeProblem.publicTests, customInput);
    }
    if (activeLanguage === 'sql') {
      return runSqlInBrowser(code, activeProblem);
    }
    if (activeLanguage === 'html' || activeLanguage === 'css') {
      return runWebMarkupChecks(code, activeLanguage, activeProblem);
    }
    return runServerLanguageSandbox(activeLanguage, code, activeProblem, customInput);
  }, [activeLanguage, activeProblem, code, customInput]);

  const handleRunCode = async () => {
    if (running || submitting) return;
    setRunning(true);
    setHiddenVerification(null);
    try {
      const res = await executeSandbox();
      setRunResult(res);
    } finally {
      setRunning(false);
    }
  };

  const handleSubmitSolution = async () => {
    if (running || submitting) return;
    setSubmitting(true);
    try {
      const res = await executeSandbox();
      setRunResult(res);

      if (res.status === 'execution_unavailable') {
        pushToast(
          `${LANGUAGE_LABELS[activeLanguage]} live execution is unavailable here. Use AI Dry-Run Trace or a browser-native language (JS/SQL/HTML/CSS).`,
          'info'
        );
        return;
      }

      const publicPassed = res.status === 'passed';
      const hidden = await verifyHiddenTestsOnServer({
        problemId: activeProblem.id,
        language: activeLanguage,
        code,
        clientPublicPassed: publicPassed,
        clientSampleOutputs: res.testResults.map((t) => ({
          id: t.id,
          actualOutput: t.actualOutput,
        })),
      });
      setHiddenVerification(hidden);

      const finalStatus =
        res.status === 'compile_error' || res.status === 'timeout'
          ? res.status
          : publicPassed && hidden.verified
            ? 'passed'
            : 'failed';

      await recordCodingAttempt({
        problemId: activeProblem.id,
        problemTitle: activeProblem.title,
        topic: activeProblem.topic,
        difficulty: activeProblem.difficulty,
        language: activeLanguage,
        mode: activeMode,
        code,
        status: finalStatus,
        passedTests: res.passedTests + hidden.hiddenPassed,
        totalTests: res.totalTests + hidden.hiddenTotal,
        runtimeMs: res.runtimeMs,
        outputPreview: res.stdout || res.stderr,
      });

      if (finalStatus === 'passed') {
        pushToast(`All tests passed for "${activeProblem.title}"!`, 'success');
      } else {
        pushToast('Some test cases failed. Check stderr or ask AI Debug Hint.', 'info');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestAiAssist = async (assistMode: AiAssistMode) => {
    if (!isOnline) {
      pushToast('AI Coding Assistant requires an active internet connection.', 'error');
      return;
    }
    setAiPanelOpen(true);
    setAiLoading(true);
    try {
      const res = await fetch('/api/coding/ai-assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assistMode,
          problemTitle: activeProblem.title,
          problemDescription: activeProblem.description,
          language: activeLanguage,
          targetLanguage: convertTargetLang,
          code,
          errorOrOutput: runResult ? `${runResult.stderr}\n${runResult.stdout}`.trim() : '',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiReply({
          mode: assistMode,
          text: data.message || 'AI Coding Assistant is temporarily unavailable.',
        });
        return;
      }
      setAiReply({
        mode: assistMode,
        text: String(data.reply || ''),
      });
    } catch {
      setAiReply({
        mode: assistMode,
        text: 'Could not reach AI Coding Assistant right now.',
      });
    } finally {
      setAiLoading(false);
    }
  };

  const handleToggleRevisionFlag = async () => {
    if (!user) return;
    const existing = progressByProblem.get(activeProblem.id);
    if (existing) {
      await updateItem('codingProgress', existing.id, {
        needsRevision: !existing.needsRevision,
      });
      pushToast(
        !existing.needsRevision ? 'Flagged for Coding Revision.' : 'Removed from Coding Revision.',
        'info'
      );
    } else {
      await createItem('codingProgress', `${user.uid}_${activeProblem.id}`, {
        problemId: activeProblem.id,
        status: 'revisit',
        lastLanguage: activeLanguage,
        attemptsCount: 0,
        needsRevision: true,
      });
      pushToast('Added to Coding Revision queue.', 'info');
    }
  };

  const handleImportDataset = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const list = Array.isArray(parsed) ? parsed : [parsed];
      const valid: CodingProblem[] = list
        .filter((item) => item && typeof item.title === 'string' && typeof item.description === 'string')
        .slice(0, 20)
        .map((item, idx) => ({
          id: typeof item.id === 'string' ? item.id : `custom_${Date.now()}_${idx}`,
          title: item.title.slice(0, 120),
          topic: item.topic || 'Custom Practice',
          category: item.category || 'Programming Basics',
          difficulty: (['Beginner', 'Intermediate', 'Advanced'].includes(item.difficulty)
            ? item.difficulty
            : 'Beginner') as CodingDifficulty,
          supportedLanguages: Array.isArray(item.supportedLanguages)
            ? item.supportedLanguages
            : ['javascript'],
          defaultLanguage: item.defaultLanguage || 'javascript',
          description: item.description,
          inputFormat: item.inputFormat || 'Standard arguments',
          outputFormat: item.outputFormat || 'Expected value',
          constraints: Array.isArray(item.constraints) ? item.constraints : [],
          examples: Array.isArray(item.examples) ? item.examples : [],
          starterCode: item.starterCode || { javascript: 'function solve() {\n  return null;\n}\n' },
          publicTests: Array.isArray(item.publicTests) ? item.publicTests : [],
          hints: Array.isArray(item.hints) ? item.hints : [],
        }));
      if (valid.length === 0) {
        pushToast('No valid Coding Arena problems found in JSON file.', 'error');
        return;
      }
      setCustomProblems((prev) => [...prev, ...valid]);
      pushToast(`Imported ${valid.length} custom coding problem(s).`, 'success');
    } catch {
      pushToast('Could not parse JSON coding dataset.', 'error');
    }
  };

  const handleCheckOutputQuiz = async () => {
    const firstChoice = activeProblem.examples[0]?.output?.trim() || '';
    const choices = activeProblem.outputChallenge?.choices;
    const expected = choices && choices.length > 0 ? firstChoice || choices[0] : firstChoice;
    const guessNorm = outputGuess.trim();
    if (!guessNorm) return;

    const correct = expected
      ? guessNorm.replace(/\s+/g, '') === expected.replace(/\s+/g, '')
      : false;

    setOutputQuizFeedback(
      correct
        ? `Correct! Expected output is "${expected}".`
        : `Not quite — expected "${expected || 'check example'}". Logged to Mistake Notebook for revision.`
    );

    if (user) {
      await recordPracticeAttempt({
        sourceActivity: 'coding_arena',
        subject: 'Coding Arena',
        topicKey: `coding_${activeProblem.id}`,
        topicTitle: activeProblem.title,
        question: `Predict the output for: ${activeProblem.title}`,
        submittedAnswer: guessNorm,
        correctAnswer: expected || 'See example',
        explanation: activeProblem.hints[0] || '',
        isCorrect: correct,
      });
    }
  };

  const sandboxHtmlPreview = useMemo(() => {
    if (activeLanguage === 'html') return code;
    if (activeLanguage === 'css') {
      const baseHtml =
        activeProblem.starterCode.html ||
        '<nav class="navbar"><strong>HORIZON</strong><ul class="nav-links"><li>Home</li><li>Arena</li></ul></nav>';
      return `<style>${code}</style>${baseHtml}`;
    }
    return '';
  }, [activeLanguage, activeProblem.starterCode.html, code]);

  const execBadge = LANGUAGE_EXECUTION_SUPPORT[activeLanguage];

  return (
    <div className="space-y-6">
      {/* Header & Top Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            HORIZON Coding Arena
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            8 languages, sandboxed browser execution, server hidden tests, debug labs, and hint-guarded AI coaching.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-full glass-panel-subtle">
            <button
              type="button"
              onClick={() => setViewTab('dashboard')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium ${
                viewTab === 'dashboard' ? 'btn-cosmic-primary' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              <span>Dashboard</span>
            </button>
            <button
              type="button"
              onClick={() => setViewTab('library')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium ${
                viewTab === 'library' ? 'btn-cosmic-primary' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Library className="w-3.5 h-3.5" />
              <span>Problems ({allProblems.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setViewTab('workspace')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium ${
                viewTab === 'workspace' ? 'btn-cosmic-primary' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Terminal className="w-3.5 h-3.5" />
              <span>Workspace</span>
            </button>
          </div>
        </div>
      </div>

      {/* VIEW 1: CODING DASHBOARD */}
      {viewTab === 'dashboard' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="glass-panel glass-panel-glow rounded-3xl p-5 space-y-1">
              <p className="text-xs text-slate-500 dark:text-slate-400">Problems Solved</p>
              <p className="font-display text-2xl font-bold font-mono-num text-slate-900 dark:text-white">
                <AnimatedCounter value={metrics.codingSolved} reducedMotion={preferences.reducedMotion} />
              </p>
              <p className="text-[11px] text-cyan-600 dark:text-cyan-300">
                Out of {allProblems.length} available
              </p>
            </div>
            <div className="glass-panel glass-panel-glow rounded-3xl p-5 space-y-1">
              <p className="text-xs text-slate-500 dark:text-slate-400">Submissions &amp; Accuracy</p>
              <p className="font-display text-2xl font-bold font-mono-num text-slate-900 dark:text-white">
                <AnimatedCounter value={codingStats.accuracy} suffix="%" reducedMotion={preferences.reducedMotion} />
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {codingStats.passedSubs} passed / {metrics.codingAttempts} attempts
              </p>
            </div>
            <div className="glass-panel glass-panel-glow rounded-3xl p-5 space-y-1">
              <p className="text-xs text-slate-500 dark:text-slate-400">Coding Arena XP</p>
              <p className="font-display text-2xl font-bold font-mono-num text-violet-600 dark:text-violet-300">
                <AnimatedCounter value={codingStats.codingXp} suffix=" XP" reducedMotion={preferences.reducedMotion} />
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Feeds unified Gamification Level
              </p>
            </div>
            <div className="glass-panel glass-panel-glow rounded-3xl p-5 space-y-1">
              <p className="text-xs text-slate-500 dark:text-slate-400">Revision Queue</p>
              <p className="font-display text-2xl font-bold font-mono-num text-amber-500">
                <AnimatedCounter value={codingProgress.filter((p) => p.needsRevision).length} reducedMotion={preferences.reducedMotion} />
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Flagged for re-practice
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Daily Coding Challenge */}
            <div className="lg:col-span-6 glass-panel glass-panel-glow rounded-3xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Flame className="w-4 h-4 text-amber-400" />
                  <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                    Daily Coding Challenge
                  </h2>
                </div>
                <span className="text-xs font-mono-num text-slate-500 dark:text-slate-400">
                  {getTodayIsoDate()}
                </span>
              </div>
              <div className="space-y-2">
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  {dailyCodingProblem.title}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {dailyCodingProblem.category} · {dailyCodingProblem.difficulty} ·{' '}
                  {dailyCodingProblem.supportedLanguages.map((l) => LANGUAGE_LABELS[l]).join(', ')}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3">
                  {dailyCodingProblem.description}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveProblemId(dailyCodingProblem.id);
                  setActiveLanguage(dailyCodingProblem.defaultLanguage);
                  setActiveMode('practice');
                  setViewTab('workspace');
                }}
                className="btn-cosmic-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Solve Today&apos;s Challenge</span>
              </button>
            </div>

            {/* Language Activity & Recent Submissions */}
            <div className="lg:col-span-6 glass-panel rounded-3xl p-6 space-y-4">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Recent Submissions
              </h2>
              {codingSubmissions.length === 0 ? (
                <div className="py-10 text-center space-y-2 border border-dashed border-slate-300 dark:border-white/10 rounded-2xl">
                  <Trophy className="w-6 h-6 mx-auto text-slate-400" />
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                    No coding submissions yet
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Open any problem in the Problem Library and click Submit Solution to log your first real attempt.
                  </p>
                </div>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {codingSubmissions.slice(0, 10).map((sub) => (
                    <div
                      key={sub.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl glass-panel-subtle text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 dark:text-white truncate">
                          {sub.problemTitle}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {LANGUAGE_LABELS[sub.language]} · {sub.mode} · {sub.passedTests}/{sub.totalTests} tests ·{' '}
                          {sub.runtimeMs} ms
                        </p>
                      </div>
                      <span
                        className={`font-semibold capitalize shrink-0 ${
                          sub.status === 'passed'
                            ? 'text-emerald-500'
                            : sub.status === 'execution_unavailable'
                              ? 'text-amber-400'
                              : 'text-rose-500'
                        }`}
                      >
                        {sub.status.replace('_', ' ')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* VIEW 2: PROBLEM LIBRARY */}
      {viewTab === 'library' && (
        <div className="space-y-4">
          <div className="glass-panel rounded-3xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 flex-1">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search problems, topics, SQL, C++, recursion..."
                  className="flex-1 min-w-[200px] px-4 py-2 rounded-full bg-white/75 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-xs"
                />
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="px-3.5 py-2 rounded-full bg-white/75 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-xs"
                >
                  {CODING_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
                <select
                  value={selectedDifficulty}
                  onChange={(e) => setSelectedDifficulty(e.target.value as 'All' | CodingDifficulty)}
                  className="px-3.5 py-2 rounded-full bg-white/75 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-xs"
                >
                  <option value="All">All Difficulties</option>
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
                <select
                  value={selectedLangFilter}
                  onChange={(e) => setSelectedLangFilter(e.target.value as 'All' | CodingLanguage)}
                  className="px-3.5 py-2 rounded-full bg-white/75 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-xs"
                >
                  <option value="All">All 8 Languages</option>
                  {(Object.keys(LANGUAGE_LABELS) as CodingLanguage[]).map((l) => (
                    <option key={l} value={l}>
                      {LANGUAGE_LABELS[l]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setOnlyRevision((r) => !r)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium ${
                    onlyRevision ? 'btn-cosmic-primary' : 'glass-panel-subtle'
                  }`}
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>Revision Queue</span>
                </button>
                <button
                  type="button"
                  onClick={() => datasetInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full glass-panel-subtle text-xs font-medium hover:border-cyan-400/50"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Import JSON</span>
                </button>
                <input
                  ref={datasetInputRef}
                  type="file"
                  accept=".json"
                  onChange={handleImportDataset}
                  className="hidden"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredProblems.map((prob) => {
              const prog = progressByProblem.get(prob.id);
              const isSolved = prog?.status === 'solved';
              return (
                <div
                  key={prob.id}
                  className="glass-panel glass-panel-glow rounded-3xl p-5 flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                        {prob.title}
                      </h3>
                      {isSolved && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {prob.category} · {prob.difficulty}
                      {prog?.needsRevision ? ' · Needs Revision' : ''}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                      {prob.description}
                    </p>
                    <p className="text-[11px] font-mono-num text-cyan-600 dark:text-cyan-300">
                      {prob.supportedLanguages.map((l) => LANGUAGE_LABELS[l]).join(' · ')}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveProblemId(prob.id);
                        setActiveLanguage(prob.defaultLanguage);
                        setActiveMode('practice');
                        setViewTab('workspace');
                      }}
                      className="btn-cosmic-primary flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold"
                    >
                      <Code2 className="w-3.5 h-3.5" />
                      <span>Solve</span>
                    </button>
                    {prob.brokenCode && (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveProblemId(prob.id);
                          setActiveLanguage(prob.defaultLanguage);
                          setActiveMode('debug');
                          setViewTab('workspace');
                        }}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-full glass-panel-subtle text-xs font-medium hover:border-amber-400/60"
                      >
                        <Bug className="w-3.5 h-3.5 text-amber-400" />
                        <span>Debug</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* VIEW 3: INTERACTIVE CODING WORKSPACE */}
      {viewTab === 'workspace' && activeProblem && (
        <div
          className={`space-y-4 ${
            isFullscreen
              ? 'fixed inset-0 z-50 bg-[#F3F5FF] dark:bg-[#070817] p-4 sm:p-6 overflow-y-auto'
              : ''
          }`}
        >
          {/* Mode Switcher + Problem Selector Bar */}
          <div className="glass-panel rounded-3xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {MODES_META.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setActiveMode(m.id);
                    if (m.id === 'ai_tutor') setAiPanelOpen(true);
                    if (m.id === 'challenge') {
                      setChallengeSeconds(900);
                      setChallengeRunning(true);
                    }
                  }}
                  title={m.desc}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                    activeMode === m.id
                      ? 'btn-cosmic-primary'
                      : 'glass-panel-subtle text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {activeMode === 'challenge' && (
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-amber-500/15 border border-amber-400/35 text-xs font-mono-num text-amber-600 dark:text-amber-300">
                  <Clock className="w-3.5 h-3.5" />
                  <span>
                    {String(Math.floor(challengeSeconds / 60)).padStart(2, '0')}:
                    {String(challengeSeconds % 60).padStart(2, '0')}
                  </span>
                  <button
                    type="button"
                    onClick={() => setChallengeRunning((r) => !r)}
                    className="underline text-[11px]"
                  >
                    {challengeRunning ? 'Pause' : 'Resume'}
                  </button>
                </div>
              )}

              <select
                aria-label="Switch active problem"
                value={activeProblem.id}
                onChange={(e) => setActiveProblemId(e.target.value)}
                className="px-3 py-1.5 rounded-full bg-white/75 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-xs max-w-[220px]"
              >
                {allProblems.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={handleToggleRevisionFlag}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full glass-panel-subtle text-xs"
              >
                <Bookmark
                  className={`w-3.5 h-3.5 ${
                    progressByProblem.get(activeProblem.id)?.needsRevision
                      ? 'text-amber-400 fill-amber-400'
                      : 'text-slate-400'
                  }`}
                />
                <span>Revision</span>
              </button>

              <button
                type="button"
                onClick={() => setAiPanelOpen((o) => !o)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full glass-panel-subtle text-xs font-medium text-cyan-600 dark:text-cyan-300"
              >
                <Bot className="w-3.5 h-3.5" />
                <span>AI Mentor</span>
              </button>

              <button
                type="button"
                onClick={() => setIsFullscreen((f) => !f)}
                aria-label="Toggle fullscreen workspace"
                className="p-2 rounded-full glass-panel-subtle text-slate-600 dark:text-slate-300"
              >
                {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left Column: Problem Statement / Output Quiz / Interview Follow-Up */}
            <div className="lg:col-span-5 glass-panel rounded-3xl p-5 space-y-4 max-h-[760px] overflow-y-auto">
              <div className="space-y-1">
                <p className="text-xs text-cyan-600 dark:text-cyan-300 font-medium">
                  {activeProblem.category} · {activeProblem.difficulty} · {activeProblem.topic}
                </p>
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                  {activeProblem.title}
                </h2>
              </div>

              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                {activeProblem.description}
              </p>

              <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                <p>
                  <strong className="text-slate-900 dark:text-white">Input:</strong> {activeProblem.inputFormat}
                </p>
                <p>
                  <strong className="text-slate-900 dark:text-white">Output:</strong> {activeProblem.outputFormat}
                </p>
              </div>

              {activeProblem.examples.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-slate-900 dark:text-white">Examples</h3>
                  {activeProblem.examples.map((ex, idx) => (
                    <div key={idx} className="p-3 rounded-2xl glass-panel-subtle text-xs font-mono space-y-1">
                      <p>
                        <span className="text-slate-400">Input:</span> {ex.input}
                      </p>
                      <p>
                        <span className="text-slate-400">Output:</span> {ex.output}
                      </p>
                      {ex.explanation && (
                        <p className="text-[11px] font-sans text-slate-500 dark:text-slate-400">
                          {ex.explanation}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {activeProblem.constraints.length > 0 && (
                <div className="space-y-1">
                  <h3 className="text-xs font-semibold text-slate-900 dark:text-white">Constraints</h3>
                  <ul className="list-disc pl-4 text-xs text-slate-600 dark:text-slate-300 space-y-0.5">
                    {activeProblem.constraints.map((c, idx) => (
                      <li key={idx}>{c}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Output Quiz Panel */}
              {activeMode === 'output' && (
                <div className="p-4 rounded-2xl border border-cyan-400/35 bg-cyan-500/10 space-y-3">
                  <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                    Output Prediction Challenge
                  </h3>
                  {activeProblem.outputChallenge?.snippet && (
                    <pre className="p-3 rounded-xl bg-slate-950/90 text-cyan-200 text-xs font-mono overflow-x-auto">
                      {activeProblem.outputChallenge.snippet}
                    </pre>
                  )}
                  {activeProblem.outputChallenge?.choices && (
                    <div className="flex flex-wrap gap-1.5">
                      {activeProblem.outputChallenge.choices.map((ch) => (
                        <button
                          key={ch}
                          type="button"
                          onClick={() => setOutputGuess(ch)}
                          className={`px-3 py-1 rounded-full text-xs font-mono ${
                            outputGuess === ch ? 'btn-cosmic-primary' : 'glass-panel-subtle'
                          }`}
                        >
                          {ch}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={outputGuess}
                      onChange={(e) => setOutputGuess(e.target.value)}
                      placeholder="Enter predicted output..."
                      className="flex-1 px-3 py-1.5 rounded-xl bg-white/80 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-xs font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => void handleCheckOutputQuiz()}
                      className="btn-cosmic-primary px-4 py-1.5 rounded-full text-xs font-semibold"
                    >
                      Verify
                    </button>
                  </div>
                  {outputQuizFeedback && (
                    <p className="text-xs font-medium text-slate-800 dark:text-cyan-100">
                      {outputQuizFeedback}
                    </p>
                  )}
                </div>
              )}

              {/* Interview Follow-Up Panel */}
              {activeMode === 'interview' && (
                <div className="p-4 rounded-2xl border border-violet-400/35 bg-violet-500/10 space-y-3">
                  <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                    Interview Follow-Up &amp; Complexity
                  </h3>
                  <p className="text-xs text-slate-700 dark:text-slate-200">
                    {activeProblem.interviewFollowUp ||
                      'Explain your time complexity, space complexity, and how you would scale this for 10M inputs.'}
                  </p>
                  <input
                    type="text"
                    value={bigORecord}
                    onChange={(e) => setBigORecord(e.target.value)}
                    placeholder="Write your Time & Space Big-O explanation..."
                    className="w-full px-3 py-2 rounded-xl bg-white/80 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => void handleRequestAiAssist('interview_followup')}
                    className="btn-cosmic-primary px-4 py-1.5 rounded-full text-xs font-semibold"
                  >
                    Ask AI Interviewer
                  </button>
                </div>
              )}

              {/* Progressive Hints */}
              {activeProblem.hints.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-200/70 dark:border-white/10">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white">
                      Progressive Hints ({revealedHints}/{activeProblem.hints.length})
                    </span>
                    {revealedHints < activeProblem.hints.length && (
                      <button
                        type="button"
                        onClick={() => setRevealedHints((h) => h + 1)}
                        className="text-xs text-cyan-600 dark:text-cyan-300 hover:underline"
                      >
                        Reveal Next Hint
                      </button>
                    )}
                  </div>
                  {activeProblem.hints.slice(0, revealedHints).map((hint, i) => (
                    <div key={i} className="p-3 rounded-xl glass-panel-subtle text-xs text-slate-700 dark:text-slate-200">
                      {hint}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Right Column: CodeMirror Editor + Sandbox Output / AI Panel */}
            <div className="lg:col-span-7 space-y-4">
              {/* Editor Toolbar */}
              <div className="glass-panel rounded-3xl overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200/70 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Select programming language"
                      value={activeLanguage}
                      onChange={(e) => setActiveLanguage(e.target.value as CodingLanguage)}
                      className="px-3 py-1.5 rounded-full bg-white/80 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-xs font-semibold"
                    >
                      {activeProblem.supportedLanguages.map((lang) => (
                        <option key={lang} value={lang}>
                          {LANGUAGE_LABELS[lang]}
                        </option>
                      ))}
                    </select>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      {execBadge.label}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <select
                      aria-label="Editor font size"
                      value={editorFontSize}
                      onChange={(e) => setEditorFontSize(Number(e.target.value) as 12 | 14 | 16)}
                      className="px-2 py-1 rounded-lg bg-white/75 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-[11px]"
                    >
                      <option value={12}>12px</option>
                      <option value={14}>14px</option>
                      <option value={16}>16px</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(code);
                        pushToast('Code copied to clipboard.', 'info');
                      }}
                      title="Copy code"
                      className="p-1.5 rounded-lg glass-panel-subtle text-slate-600 dark:text-slate-300"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const template =
                          activeMode === 'debug' && activeProblem.brokenCode?.[activeLanguage]
                            ? activeProblem.brokenCode[activeLanguage] || ''
                            : activeProblem.starterCode[activeLanguage] || '';
                        setCode(template);
                        pushToast('Reset code to starter template.', 'info');
                      }}
                      title="Reset template"
                      className="p-1.5 rounded-lg glass-panel-subtle text-slate-600 dark:text-slate-300"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* CodeMirror 6 */}
                <div style={{ fontSize: `${editorFontSize}px` }}>
                  <CodeMirror
                    value={code}
                    height="330px"
                    theme={preferences.theme === 'dark' ? oneDark : 'light'}
                    extensions={codeMirrorExtensions}
                    onChange={(val) => {
                      setCode(val);
                      scheduleDraftSave(val);
                    }}
                  />
                </div>

                {/* Custom Input + Run / Submit Footer */}
                <div className="px-4 py-3 border-t border-slate-200/70 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <input
                    type="text"
                    value={customInput}
                    onChange={(e) => setCustomInput(e.target.value)}
                    placeholder="Optional custom input..."
                    className="flex-1 px-3 py-1.5 rounded-full bg-white/75 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-xs font-mono"
                  />
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={running || submitting}
                      onClick={() => void handleRunCode()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full glass-panel-subtle text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-cyan-400/60 disabled:opacity-50"
                    >
                      {running ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5 text-cyan-400" />}
                      <span>Run Tests</span>
                    </button>
                    <button
                      type="button"
                      disabled={running || submitting}
                      onClick={() => void handleSubmitSolution()}
                      className="btn-cosmic-primary inline-flex items-center gap-1.5 px-5 py-2 rounded-full text-xs font-semibold disabled:opacity-50"
                    >
                      {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                      <span>Submit Solution</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* HTML/CSS Sandboxed Iframe Preview */}
              {(activeLanguage === 'html' || activeLanguage === 'css') && (
                <div className="glass-panel rounded-3xl p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-900 dark:text-white">
                      Sandboxed Live Preview (Isolated Iframe)
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      sandbox=&quot;allow-scripts&quot;
                    </span>
                  </div>
                  <iframe
                    title="HTML/CSS Sandboxed Preview"
                    sandbox="allow-scripts"
                    srcDoc={sandboxHtmlPreview}
                    className="w-full h-44 rounded-2xl bg-white border border-slate-200 dark:border-white/10"
                  />
                </div>
              )}

              {/* Execution Console & Test Cases */}
              {runResult && (
                <div className="glass-panel rounded-3xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {runResult.status === 'passed' ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      ) : runResult.status === 'execution_unavailable' ? (
                        <AlertTriangle className="w-4 h-4 text-amber-400" />
                      ) : (
                        <XCircle className="w-4 h-4 text-rose-500" />
                      )}
                      <span className="font-display text-sm font-semibold text-slate-900 dark:text-white capitalize">
                        {runResult.status.replace('_', ' ')} ({runResult.passedTests}/{runResult.totalTests} public tests ·{' '}
                        {runResult.runtimeMs} ms)
                      </span>
                    </div>
                    {runResult.status !== 'passed' && (
                      <button
                        type="button"
                        onClick={() => void handleRequestAiAssist('explain_failure')}
                        className="text-xs text-cyan-600 dark:text-cyan-300 hover:underline"
                      >
                        Explain Failure with AI
                      </button>
                    )}
                  </div>

                  {runResult.status === 'execution_unavailable' && (
                    <div className="p-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 text-xs text-amber-800 dark:text-amber-200 space-y-2">
                      <p>
                        {runResult.stderr}
                      </p>
                      <button
                        type="button"
                        onClick={() => void handleRequestAiAssist('dry_run')}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full btn-cosmic-primary text-[11px] font-semibold"
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>Run AI Dry-Run Trace (Explicitly Labeled)</span>
                      </button>
                    </div>
                  )}

                  {runResult.stderr && runResult.status !== 'execution_unavailable' && (
                    <pre className="p-3 rounded-2xl bg-rose-950/80 text-rose-200 text-xs font-mono overflow-x-auto">
                      {runResult.stderr}
                    </pre>
                  )}

                  {runResult.sqlColumns && runResult.sqlRows && (
                    <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-white/10">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-slate-100 dark:bg-white/5">
                          <tr>
                            {runResult.sqlColumns.map((col) => (
                              <th key={col} className="px-3 py-2 font-semibold">
                                {col}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {runResult.sqlRows.map((row, rIdx) => (
                            <tr key={rIdx} className="border-t border-slate-200/70 dark:border-white/10">
                              {row.map((cell, cIdx) => (
                                <td key={cIdx} className="px-3 py-1.5 font-mono">
                                  {String(cell)}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {runResult.testResults.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {runResult.testResults.map((tc) => (
                        <div
                          key={tc.id}
                          className={`p-3 rounded-2xl border text-xs space-y-1 ${
                            tc.passed
                              ? 'border-emerald-500/35 bg-emerald-500/10'
                              : 'border-rose-500/35 bg-rose-500/10'
                          }`}
                        >
                          <p className="font-semibold flex items-center justify-between">
                            <span>{tc.label}</span>
                            <span>{tc.passed ? 'PASS' : 'FAIL'}</span>
                          </p>
                          <p className="font-mono text-[11px] truncate">Got: {tc.actualOutput || '(empty)'}</p>
                          <p className="font-mono text-[11px] truncate">Exp: {tc.expectedOutput}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {hiddenVerification && (
                    <div className="p-3 rounded-2xl glass-panel-subtle text-xs flex items-center justify-between">
                      <span>
                        Server Hidden Verification: {hiddenVerification.hiddenPassed}/{hiddenVerification.hiddenTotal} checks
                      </span>
                      <span className={hiddenVerification.verified ? 'text-emerald-500 font-semibold' : 'text-amber-400'}>
                        {hiddenVerification.message}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* AI Coding Assistant Panel */}
              {aiPanelOpen && (
                <div className="glass-panel glass-panel-glow rounded-3xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <FileCode2 className="w-4 h-4 text-cyan-400" />
                      <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                        AI Coding Assistant (Hint-Guarded)
                      </h3>
                    </div>
                    <span className="text-[11px] text-amber-500 font-medium">
                      AI Suggestion — Verify Against Sandbox
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        ['explain_code', 'Explain Code'],
                        ['line_by_line', 'Line-by-Line'],
                        ['debug_hint', 'Debug Hint'],
                        ['complexity', 'Complexity'],
                        ['dry_run', 'Dry-Run Trace'],
                      ] as [AiAssistMode, string][]
                    ).map(([m, label]) => (
                      <button
                        key={m}
                        type="button"
                        disabled={aiLoading}
                        onClick={() => void handleRequestAiAssist(m)}
                        className="px-3 py-1 rounded-full glass-panel-subtle text-[11px] font-medium hover:border-cyan-400/60"
                      >
                        {label}
                      </button>
                    ))}
                    <div className="inline-flex items-center gap-1">
                      <select
                        value={convertTargetLang}
                        onChange={(e) => setConvertTargetLang(e.target.value as CodingLanguage)}
                        className="px-2 py-1 rounded-full bg-white/75 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-[11px]"
                      >
                        {(Object.keys(LANGUAGE_LABELS) as CodingLanguage[]).map((l) => (
                          <option key={l} value={l}>
                            {LANGUAGE_LABELS[l]}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={aiLoading}
                        onClick={() => void handleRequestAiAssist('convert_language')}
                        className="px-3 py-1 rounded-full btn-cosmic-primary text-[11px] font-semibold"
                      >
                        Convert
                      </button>
                    </div>
                  </div>

                  {aiLoading && (
                    <div className="flex items-center gap-2 text-xs text-cyan-400 py-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Analyzing your {LANGUAGE_LABELS[activeLanguage]} code...</span>
                    </div>
                  )}

                  {aiReply && (
                    <div className="p-3.5 rounded-2xl glass-panel-subtle text-xs sm:text-sm whitespace-pre-wrap leading-relaxed text-slate-800 dark:text-slate-100 max-h-64 overflow-y-auto">
                      {aiReply.mode === 'dry_run' && (
                        <p className="text-[11px] font-semibold text-amber-400 mb-1.5">
                          AI Dry-Run Trace (Simulated Walkthrough — Not Live Compiler Execution)
                        </p>
                      )}
                      {aiReply.text}
                    </div>
                  )}
                </div>
              )}

              {onNavigate && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => onNavigate('automation_studio')}
                    className="text-xs text-slate-500 dark:text-slate-400 hover:text-cyan-400"
                  >
                    Configure post-coding failure automations in Automation Studio →
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
