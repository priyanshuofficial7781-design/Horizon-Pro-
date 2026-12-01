import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Award,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  Edit3,
  FileUp,
  Flame,
  HelpCircle,
  History,
  Loader2,
  Minus,
  Plus,
  RefreshCw,
  Save,
  Search,
  Sparkles,
  Target,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useHorizon } from '../context/HorizonContext';
import { LEARNING_CATEGORIES } from '../data/roadmaps';
import {
  DailyChallenge,
  DailyChallengeQuestion,
  GeneratedQuestionItem,
  GeneratedQuestionSet,
  MistakeRecord,
  MistakeStatus,
  PracticeDifficulty,
  QuestionFormatType,
  QuestionSourceType,
  TopicMasteryLevel,
} from '../types/horizon';
import { generateDocId, getTodayIsoDate } from '../lib/validators';
import { extractTextFromPdfFile } from '../lib/pdfExtractor';
import { getDeterministicFallbackQotd } from '../lib/gamificationEngine';
import { buildLocalQuestionBankFallback } from '../lib/freeChatbotFallback';
import { AnimatedCounter } from '../components/ui/HorizonMotion';

type SmartPracticeTab = 'generator' | 'qotd' | 'mistakes' | 'mastery';

const MASTERY_BADGE: Record<TopicMasteryLevel, { label: string; cls: string }> = {
  not_started: { label: 'Not Started', cls: 'bg-slate-500/15 text-slate-500 dark:text-slate-300' },
  learning: { label: 'Learning', cls: 'bg-amber-500/15 text-amber-600 dark:text-amber-300' },
  improving: { label: 'Improving', cls: 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-300' },
  strong: { label: 'Strong', cls: 'bg-violet-500/20 text-violet-600 dark:text-violet-300' },
  mastered: { label: 'Mastered', cls: 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-300' },
};

export const SmartPracticeModule: React.FC = () => {
  const {
    user,
    notes,
    dsaProblems,
    cyberProgress,
    analyticsProgress,
    generatedQuestionSets,
    mistakeRecords,
    dailyChallenges,
    topicMastery,
    gamificationProfile,
    metrics,
    preferences,
    isOnline,
    createItem,
    updateItem,
    deleteItem,
    recordPracticeAttempt,
    markMistakeUnderstood,
    awardXp,
    incrementMission,
    updatePersonalRecords,
    pushToast,
  } = useHorizon();

  const today = getTodayIsoDate();
  const [tab, setTab] = useState<SmartPracticeTab>('generator');

  // ===========================================================================
  // 1. AI QUESTION GENERATOR STATE
  // ===========================================================================
  const [sourceType, setSourceType] = useState<QuestionSourceType>('subject_topic');
  const [subject, setSubject] = useState<string>(LEARNING_CATEGORIES[0]);
  const [topic, setTopic] = useState('Arrays & Sliding Window');
  const [selectedNoteId, setSelectedNoteId] = useState('');
  const [pastedText, setPastedText] = useState('');
  const [pdfFileName, setPdfFileName] = useState('');
  const [pdfText, setPdfText] = useState('');
  const [pdfProgress, setPdfProgress] = useState<number | null>(null);
  const [difficulty, setDifficulty] = useState<PracticeDifficulty>('Intermediate');
  const [questionCount, setQuestionCount] = useState(10);
  const [selectedFormats, setSelectedFormats] = useState<QuestionFormatType[]>([
    'mcq',
    'multiple_answer',
    'true_false',
    'short_answer',
  ]);
  const [setTitle, setSetTitle] = useState('');

  const [generating, setGenerating] = useState(false);
  const [regenIndex, setRegenIndex] = useState<number | null>(null);
  const [draftSetId, setDraftSetId] = useState<string | null>(null);
  const [draftQuestions, setDraftQuestions] = useState<GeneratedQuestionItem[]>([]);
  const [draftSourceName, setDraftSourceName] = useState('');
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [generatorProviderLabel, setGeneratorProviderLabel] = useState<string | null>(null);
  const [generatorWarning, setGeneratorWarning] = useState<string | null>(null);
  const [questionPage, setQuestionPage] = useState(1);
  const [showAllQuestions, setShowAllQuestions] = useState(false);

  // Interactive Practice Runner for Question Generator
  const [practiceMode, setPracticeMode] = useState(false);
  const [userAnswers, setUserAnswers] = useState<Record<string, string>>({});
  const [selfJudgedCorrect, setSelfJudgedCorrect] = useState<Record<string, boolean>>({});
  const [practiceSubmitted, setPracticeSubmitted] = useState(false);
  const [lastPracticeScore, setLastPracticeScore] = useState<number | null>(null);

  // ===========================================================================
  // 2. QUESTION OF THE DAY (QOTD) STATE
  // ===========================================================================
  const activeTracks = useMemo(() => {
    const tracks: string[] = [];
    if (dsaProblems.length > 0) tracks.push('DSA');
    if (cyberProgress.length > 0) tracks.push('Cybersecurity');
    if (analyticsProgress.length > 0) tracks.push('Data Analytics');
    if (tracks.length === 0) tracks.push('DSA', 'Cybersecurity', 'Data Analytics');
    return [...tracks, 'General CS'];
  }, [analyticsProgress.length, cyberProgress.length, dsaProblems.length]);

  const todayChallenge: DailyChallenge | undefined = useMemo(
    () => dailyChallenges.find((c) => c.dateKey === today),
    [dailyChallenges, today]
  );

  const [qotdTrack, setQotdTrack] = useState<string>(() => activeTracks[0] || 'General CS');
  const [includeBonus, setIncludeBonus] = useState(true);
  const [qotdLoading, setQotdLoading] = useState(false);
  const [qotdPreview, setQotdPreview] = useState<{
    mainQuestion: DailyChallengeQuestion;
    bonusQuestions: DailyChallengeQuestion[];
    isFallback: boolean;
  } | null>(null);
  const [qotdChosenAnswer, setQotdChosenAnswer] = useState('');
  const [bonusAnswers, setBonusAnswers] = useState<Record<number, string>>({});
  const [bonusRevealed, setBonusRevealed] = useState<Record<number, boolean>>({});

  // ===========================================================================
  // 3. MISTAKE NOTEBOOK STATE
  // ===========================================================================
  const [mistakeSearch, setMistakeSearch] = useState('');
  const [mistakeSubjectFilter, setMistakeSubjectFilter] = useState('All');
  const [mistakeStatusFilter, setMistakeStatusFilter] = useState<'all' | MistakeStatus>('all');
  const [retryingMistakeId, setRetryingMistakeId] = useState<string | null>(null);
  const [retryInput, setRetryInput] = useState('');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [showManualMistake, setShowManualMistake] = useState(false);
  const [manualQ, setManualQ] = useState('');
  const [manualSub, setManualSub] = useState('');
  const [manualCor, setManualCor] = useState('');
  const [manualSubject, setManualSubject] = useState<string>(LEARNING_CATEGORIES[0]);
  const [manualTopic, setManualTopic] = useState('');
  const [manualExp, setManualExp] = useState('');

  // ===========================================================================
  // 4. TOPIC MASTERY FILTER STATE
  // ===========================================================================
  const [masterySearch, setMasterySearch] = useState('');
  const [masterySubject, setMasterySubject] = useState('All');

  // Load today's QOTD preview if not yet submitted today
  const loadQotdPreview = useCallback(
    async (trackToLoad: string, withBonus: boolean) => {
      if (todayChallenge) return;
      setQotdLoading(true);
      setQotdChosenAnswer('');
      const recentPrompts = dailyChallenges.slice(0, 8).map((c) => c.question.prompt);

      if (!isOnline) {
        const fb = getDeterministicFallbackQotd(today, trackToLoad, withBonus);
        setQotdPreview({ ...fb, isFallback: true });
        setQotdLoading(false);
        return;
      }

      try {
        const res = await fetch('/api/horizon-learn/qotd', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            dateKey: today,
            selectedTrack: trackToLoad,
            activeTracks,
            recentQuestions: recentPrompts,
            includeBonus: withBonus,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.mainQuestion) {
          const fb = getDeterministicFallbackQotd(today, trackToLoad, withBonus);
          setQotdPreview({ ...fb, isFallback: true });
        } else {
          setQotdPreview({
            mainQuestion: data.mainQuestion,
            bonusQuestions: Array.isArray(data.bonusQuestions) ? data.bonusQuestions : [],
            isFallback: false,
          });
        }
      } catch {
        const fb = getDeterministicFallbackQotd(today, trackToLoad, withBonus);
        setQotdPreview({ ...fb, isFallback: true });
      } finally {
        setQotdLoading(false);
      }
    },
    [activeTracks, dailyChallenges, isOnline, today, todayChallenge]
  );

  useEffect(() => {
    if (tab === 'qotd' && !todayChallenge && !qotdPreview && !qotdLoading) {
      loadQotdPreview(qotdTrack, includeBonus);
    }
  }, [includeBonus, loadQotdPreview, qotdLoading, qotdPreview, qotdTrack, tab, todayChallenge]);

  // ===========================================================================
  // HANDLERS: AI QUESTION GENERATOR
  // ===========================================================================
  const toggleFormat = (fmt: QuestionFormatType) => {
    setSelectedFormats((prev) => {
      if (prev.includes(fmt)) {
        return prev.length > 1 ? prev.filter((f) => f !== fmt) : prev;
      }
      return [...prev, fmt];
    });
  };

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPdfProgress(5);
    try {
      const res = await extractTextFromPdfFile(file, (pct) => setPdfProgress(pct));
      setPdfFileName(res.fileName);
      setPdfText(res.text);
      if (!setTitle.trim()) {
        setSetTitle(`${res.fileName.replace(/\.pdf$/i, '')} Practice`);
      }
      pushToast(`Extracted ${res.extractedPages} page(s) from ${res.fileName}`, 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'PDF extraction failed.', 'error');
      setPdfFileName('');
      setPdfText('');
    } finally {
      setPdfProgress(null);
      e.target.value = '';
    }
  };

  const resolveGeneratorSource = (): { text: string; name: string; subj: string; top: string } | null => {
    if (sourceType === 'pdf') {
      if (pdfText.trim().length < 20) {
        pushToast('Upload a selectable-text PDF document first.', 'info');
        return null;
      }
      return { text: pdfText, name: pdfFileName || 'PDF Document', subj: subject, top: topic || pdfFileName || 'PDF Study' };
    }
    if (sourceType === 'note') {
      const n = notes.find((item) => item.id === selectedNoteId);
      if (!n) {
        pushToast('Select a saved note first.', 'info');
        return null;
      }
      return { text: `${n.title}\n\n${n.content}`, name: n.title, subj: n.category, top: n.title };
    }
    if (sourceType === 'text') {
      if (pastedText.trim().length < 20) {
        pushToast('Paste at least 20 characters of study material.', 'info');
        return null;
      }
      return { text: pastedText, name: 'Custom Study Notes', subj: subject, top: topic || 'Custom Text' };
    }
    return { text: '', name: `${subject} · ${topic}`, subj: subject, top: topic || subject };
  };

  const handleGenerateQuestions = async () => {
    const resolved = resolveGeneratorSource();
    if (!resolved) return;

    const safeCount = Math.max(1, Math.min(60, Number(questionCount) || 10));
    setQuestionCount(safeCount);
    setGenerating(true);
    setGeneratorWarning(null);

    const applyFallbackQuestions = (reasonMsg: string) => {
      const localQs = buildLocalQuestionBankFallback({
        subject: resolved.subj,
        topic: resolved.top,
        difficulty,
        questionTypes: selectedFormats,
        count: safeCount,
        sourceText: resolved.text,
      });
      setDraftSetId(null);
      setDraftQuestions(localQs);
      setDraftSourceName(resolved.name);
      setSubject(resolved.subj);
      setTopic(resolved.top);
      setPracticeMode(false);
      setPracticeSubmitted(false);
      setUserAnswers({});
      setSelfJudgedCorrect({});
      setLastPracticeScore(null);
      setQuestionPage(1);
      setShowAllQuestions(false);
      setGeneratorProviderLabel('Local Study Bank (Zero-Quota Fallback)');
      setGeneratorWarning(reasonMsg);
      pushToast(`Generated ${localQs.length} questions using Local Zero-Quota Study Bank.`, 'info');
    };

    if (!isOnline) {
      applyFallbackQuestions('Offline mode: generated questions locally from your study material and CS question bank.');
      setGenerating(false);
      return;
    }

    try {
      const res = await fetch('/api/horizon-learn/generate-questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceType,
          sourceName: resolved.name,
          sourceText: resolved.text,
          subject: resolved.subj,
          topic: resolved.top,
          difficulty,
          count: safeCount,
          questionTypes: selectedFormats,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 429 || res.status === 503 || res.status === 502) {
          applyFallbackQuestions(
            data.message || 'Free cloud AI quota reached. Switched to Local Zero-Quota Study Bank.'
          );
          return;
        }
        pushToast(data.message || 'Could not generate questions right now.', 'error');
        return;
      }

      setDraftSetId(null);
      setDraftQuestions(data.questions || []);
      setDraftSourceName(resolved.name);
      setSubject(resolved.subj);
      setTopic(resolved.top);
      setPracticeMode(false);
      setPracticeSubmitted(false);
      setUserAnswers({});
      setSelfJudgedCorrect({});
      setLastPracticeScore(null);
      setQuestionPage(1);
      setShowAllQuestions(false);
      setGeneratorProviderLabel(data.providerLabel || 'HORIZON AI');
      setGeneratorWarning(data.partialWarning || null);
      pushToast(`Generated ${data.questions?.length || 0} practice questions.`, 'success');
    } catch {
      applyFallbackQuestions('Cloud AI temporarily unreachable. Generated set using Local Zero-Quota Study Bank.');
    } finally {
      setGenerating(false);
    }
  };

  const handleRegenerateSingle = async (idx: number) => {
    if (!isOnline) {
      pushToast('Offline: cannot regenerate question right now.', 'info');
      return;
    }
    const current = draftQuestions[idx];
    if (!current) return;

    setRegenIndex(idx);
    try {
      const resolved = resolveGeneratorSource();
      const res = await fetch('/api/horizon-learn/generate-questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceType,
          sourceName: draftSourceName || resolved?.name || topic,
          sourceText: resolved?.text || '',
          subject,
          topic,
          difficulty,
          count: 1,
          questionTypes: [current.type],
          regenerateInstruction: `Replace this question with a fresh different angle on the same concept. Do not repeat: "${current.prompt.slice(0, 140)}"`,
        }),
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.questions) && data.questions[0]) {
        const replacement = { ...data.questions[0], id: current.id };
        const updated = draftQuestions.map((q, i) => (i === idx ? replacement : q));
        setDraftQuestions(updated);
        if (draftSetId) {
          await updateItem('generatedQuestionSets', draftSetId, { questions: updated });
        }
        pushToast('Question regenerated.', 'success');
      } else {
        pushToast(data.message || 'Could not regenerate question.', 'error');
      }
    } catch {
      pushToast('Network error regenerating question.', 'error');
    } finally {
      setRegenIndex(null);
    }
  };

  const handleSaveQuestionSet = async (): Promise<string | null> => {
    if (draftQuestions.length === 0) return null;
    const titleToSave = (setTitle.trim() || `${subject}: ${topic}`).slice(0, 160);

    if (draftSetId) {
      const ok = await updateItem('generatedQuestionSets', draftSetId, {
        title: titleToSave,
        questionsCount: draftQuestions.length,
        questions: draftQuestions,
      });
      if (ok) pushToast('Question set updated.', 'success');
      return ok ? draftSetId : null;
    }

    const newId = generateDocId('qset');
    const ok = await createItem('generatedQuestionSets', newId, {
      title: titleToSave,
      sourceType,
      sourceName: (draftSourceName || topic || subject).slice(0, 140),
      subject: subject.slice(0, 80),
      topic: topic.slice(0, 100),
      difficulty,
      aiGenerated: true,
      questionsCount: draftQuestions.length,
      questions: draftQuestions,
      attemptsCount: 0,
    });
    if (ok) {
      setDraftSetId(newId);
      pushToast('Question set saved to personal collection.', 'success');
      return newId;
    }
    return null;
  };

  const handleLoadSavedSet = (setItem: GeneratedQuestionSet) => {
    setDraftSetId(setItem.id);
    setSetTitle(setItem.title);
    setSubject(setItem.subject);
    setTopic(setItem.topic);
    setDifficulty(setItem.difficulty);
    setSourceType(setItem.sourceType);
    setDraftSourceName(setItem.sourceName);
    setDraftQuestions(setItem.questions || []);
    setPracticeMode(true);
    setPracticeSubmitted(false);
    setUserAnswers({});
    setSelfJudgedCorrect({});
    setLastPracticeScore(null);
    setQuestionPage(1);
    setShowAllQuestions(false);
    setGeneratorProviderLabel(setItem.aiGenerated ? 'Saved AI Collection' : 'Saved Collection');
    setGeneratorWarning(null);
  };

  const handleSubmitPracticeSession = async () => {
    if (draftQuestions.length === 0) return;

    let correctCount = 0;
    const topicSlug = `${subject}-${topic}`.toLowerCase().replace(/[^a-z0-9_-]/g, '-').slice(0, 80);

    const updatedQs = [...draftQuestions];
    for (let i = 0; i < updatedQs.length; i++) {
      const q = updatedQs[i];
      const submitted = (userAnswers[q.id] || '').trim();
      let isRight = false;
      if (q.type === 'multiple_answer') {
        const norm = (str: string) =>
          str
            .split(/[,;\n]/)
            .map((s) => s.trim().toLowerCase())
            .filter(Boolean)
            .sort()
            .join('|');
        isRight = norm(submitted) === norm(q.correctAnswer);
      } else if (q.type === 'mcq' || q.type === 'true_false' || (q.type === 'code_output' && q.options.length > 0)) {
        isRight = submitted.toLowerCase() === q.correctAnswer.trim().toLowerCase();
      } else {
        isRight = Boolean(selfJudgedCorrect[q.id]);
      }
      if (isRight) correctCount += 1;

      updatedQs[i] = { ...q, userLastAnswer: submitted, isCorrect: isRight };

      await recordPracticeAttempt({
        sourceActivity: 'question_gen',
        subject,
        topicKey: topicSlug,
        topicTitle: topic || subject,
        question: q.prompt,
        submittedAnswer: submitted || 'No answer provided',
        correctAnswer: q.correctAnswer,
        explanation: q.explanation,
        isCorrect: isRight,
      });
    }

    const scorePercent = Math.round((correctCount / updatedQs.length) * 100);
    setDraftQuestions(updatedQs);
    setPracticeSubmitted(true);
    setLastPracticeScore(scorePercent);

    let activeSetId = draftSetId;
    if (!activeSetId) {
      activeSetId = await handleSaveQuestionSet();
    }
    if (activeSetId) {
      const existing = generatedQuestionSets.find((s) => s.id === activeSetId);
      await updateItem('generatedQuestionSets', activeSetId, {
        questions: updatedQs,
        lastScorePercent: scorePercent,
        attemptsCount: (existing?.attemptsCount || 0) + 1,
      });
    }

    const xpGain = Math.max(12, Math.min(80, correctCount * 10 + 10));
    await awardXp(
      `qgen_${activeSetId || topicSlug}_${today}`,
      'practice',
      xpGain,
      `Completed AI practice set: ${topic} (${scorePercent}%)`
    );

    if (updatedQs.length >= 5) {
      await updatePersonalRecords({
        bestAccuracy: scorePercent,
        mostQuestionsSession: updatedQs.length,
      });
    } else {
      await updatePersonalRecords({
        mostQuestionsSession: updatedQs.length,
      });
    }

    pushToast(`Practice scored ${scorePercent}%! Missed items auto-saved to Mistake Notebook.`, 'success');
  };

  // ===========================================================================
  // HANDLERS: QUESTION OF THE DAY
  // ===========================================================================
  const handleSubmitQotd = async () => {
    if (!user || !qotdPreview || !qotdChosenAnswer || todayChallenge) return;

    const mainQ = qotdPreview.mainQuestion;
    const isRight = qotdChosenAnswer.trim() === mainQ.correctAnswer.trim();
    const docId = `${user.uid}_${today}`;

    const ok = await createItem('dailyChallenges', docId, {
      dateKey: today,
      selectedTrack: qotdTrack,
      difficulty: mainQ.difficulty,
      question: mainQ,
      bonusQuestions: qotdPreview.bonusQuestions,
      selectedAnswer: qotdChosenAnswer,
      submitted: true,
      isCorrect: isRight,
      bonusCompletedCount: 0,
      xpClaimed: true,
    });

    if (!ok) return;

    await recordPracticeAttempt({
      sourceActivity: 'qotd',
      subject: mainQ.subject,
      topicKey: `${mainQ.subject}-${mainQ.topic}`.toLowerCase().replace(/[^a-z0-9_-]/g, '-').slice(0, 80),
      topicTitle: mainQ.topic,
      question: mainQ.prompt,
      submittedAnswer: qotdChosenAnswer,
      correctAnswer: mainQ.correctAnswer,
      explanation: mainQ.explanation,
      isCorrect: isRight,
    });

    await awardXp(
      `qotd_${today}`,
      'qotd',
      isRight ? 30 : 15,
      `Question of the Day (${today}): ${isRight ? 'Solved' : 'Attempted'}`
    );
    await incrementMission('daily', 'dq_qotd', 1);

    pushToast(
      isRight
        ? 'Correct! Today’s Question of the Day solved.'
        : 'Recorded! Review the explanation & check your Mistake Notebook.',
      isRight ? 'success' : 'info'
    );
  };

  const handleSubmitBonusQuestion = async (idx: number, option: string) => {
    if (!todayChallenge || bonusRevealed[idx]) return;
    const bq = todayChallenge.bonusQuestions[idx];
    if (!bq) return;

    setBonusAnswers((prev) => ({ ...prev, [idx]: option }));
    setBonusRevealed((prev) => ({ ...prev, [idx]: true }));

    const isRight = option.trim() === bq.correctAnswer.trim();
    await recordPracticeAttempt({
      sourceActivity: 'qotd',
      subject: bq.subject,
      topicKey: `${bq.subject}-${bq.topic}`.toLowerCase().replace(/[^a-z0-9_-]/g, '-').slice(0, 80),
      topicTitle: bq.topic,
      question: bq.prompt,
      submittedAnswer: option,
      correctAnswer: bq.correctAnswer,
      explanation: bq.explanation,
      isCorrect: isRight,
    });

    const nextCount = Math.min(
      todayChallenge.bonusQuestions.length,
      (todayChallenge.bonusCompletedCount || 0) + 1
    );
    await updateItem('dailyChallenges', todayChallenge.id, { bonusCompletedCount: nextCount });
    await awardXp(`qotd_bonus_${today}_${idx}`, 'qotd', isRight ? 15 : 8, `Bonus QOTD #${idx + 1}`);
  };

  // ===========================================================================
  // HANDLERS: MISTAKE NOTEBOOK
  // ===========================================================================
  const filteredMistakes = useMemo(() => {
    const q = mistakeSearch.trim().toLowerCase();
    return [...mistakeRecords]
      .filter((m) => {
        if (mistakeSubjectFilter !== 'All' && m.subject !== mistakeSubjectFilter) return false;
        if (mistakeStatusFilter !== 'all' && m.status !== mistakeStatusFilter) return false;
        if (
          q &&
          !m.question.toLowerCase().includes(q) &&
          !m.topic.toLowerCase().includes(q) &&
          !m.subject.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.status === 'understood' && b.status !== 'understood') return 1;
        if (a.status !== 'understood' && b.status === 'understood') return -1;
        return b.attemptCount - a.attemptCount;
      });
  }, [mistakeRecords, mistakeSearch, mistakeStatusFilter, mistakeSubjectFilter]);

  const recommendedRevisionQueue = useMemo(
    () =>
      [...mistakeRecords]
        .filter((m) => m.status !== 'understood')
        .sort((a, b) => b.attemptCount - a.attemptCount || a.lastAttemptDate.localeCompare(b.lastAttemptDate))
        .slice(0, 3),
    [mistakeRecords]
  );

  const handleRetryMistakeSubmit = async (m: MistakeRecord) => {
    const attempt = retryInput.trim();
    if (!attempt) return;
    const isRight = attempt.toLowerCase() === m.correctAnswer.trim().toLowerCase();
    const prevHist = Array.isArray(m.history) ? m.history : [];

    if (isRight) {
      await markMistakeUnderstood(m.id);
      await recordPracticeAttempt({
        sourceActivity: 'manual',
        subject: m.subject,
        topicKey: `${m.subject}-${m.topic}`.toLowerCase().replace(/[^a-z0-9_-]/g, '-').slice(0, 80),
        topicTitle: m.topic,
        question: m.question,
        submittedAnswer: attempt,
        correctAnswer: m.correctAnswer,
        isCorrect: true,
      });
    } else {
      await updateItem('mistakeRecords', m.id, {
        submittedAnswer: attempt.slice(0, 600),
        attemptCount: (m.attemptCount || 1) + 1,
        status: 'retrying',
        lastAttemptDate: today,
        history: [{ date: today, submittedAnswer: attempt.slice(0, 300), correct: false }, ...prevHist].slice(0, 20),
      });
      pushToast('Not quite yet — review the explanation and try again soon.', 'info');
    }

    setRetryingMistakeId(null);
    setRetryInput('');
  };

  const handleAddManualMistake = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualQ.trim() || !manualCor.trim()) return;
    const ok = await createItem('mistakeRecords', generateDocId('mstk'), {
      sourceActivity: 'manual',
      question: manualQ.trim().slice(0, 1200),
      submittedAnswer: (manualSub.trim() || 'Missed during self-study').slice(0, 600),
      correctAnswer: manualCor.trim().slice(0, 600),
      explanation: manualExp.trim().slice(0, 1600),
      subject: manualSubject.slice(0, 80),
      topic: (manualTopic.trim() || 'General').slice(0, 100),
      attemptCount: 1,
      status: 'needs_review',
      personalNotes: '',
      lastAttemptDate: today,
      history: [{ date: today, submittedAnswer: (manualSub.trim() || 'Manual entry').slice(0, 300), correct: false }],
    });
    if (ok) {
      setManualQ('');
      setManualSub('');
      setManualCor('');
      setManualTopic('');
      setManualExp('');
      setShowManualMistake(false);
      pushToast('Added to Mistake Notebook.', 'success');
    }
  };

  // ===========================================================================
  // TOPIC MASTERY DERIVED LIST
  // ===========================================================================
  const filteredMastery = useMemo(() => {
    const q = masterySearch.trim().toLowerCase();
    return [...topicMastery]
      .filter((t) => {
        if (masterySubject !== 'All' && t.subject !== masterySubject) return false;
        if (q && !t.topicTitle.toLowerCase().includes(q) && !t.subject.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => b.masteryScore - a.masteryScore);
  }, [masterySearch, masterySubject, topicMastery]);

  const masteryCounts = useMemo(() => {
    const counts: Record<TopicMasteryLevel, number> = {
      not_started: 0,
      learning: 0,
      improving: 0,
      strong: 0,
      mastered: 0,
    };
    topicMastery.forEach((m) => {
      counts[m.masteryLevel] = (counts[m.masteryLevel] || 0) + 1;
    });
    return counts;
  }, [topicMastery]);

  useEffect(() => {
    if (masteryCounts.mastered > (gamificationProfile.personalRecords?.topicsMastered || 0)) {
      updatePersonalRecords({ topicsMastered: masteryCounts.mastered });
    }
  }, [gamificationProfile.personalRecords?.topicsMastered, masteryCounts.mastered, updatePersonalRecords]);

  return (
    <div className="space-y-6">
      {/* Header + Sub-View Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            Smart Practice &amp; Mastery
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            AI question sets, daily track challenges, mistake capture, and transparent 60/40 topic mastery.
          </p>
        </div>

        <div className="inline-flex flex-wrap p-1 rounded-full glass-panel-subtle self-start gap-1">
          {(
            [
              { id: 'generator', label: 'AI Question Gen', icon: Sparkles },
              { id: 'qotd', label: 'Question of the Day', icon: CalendarCheck },
              { id: 'mistakes', label: `Mistake Notebook (${mistakeRecords.filter((m) => m.status !== 'understood').length})`, icon: AlertTriangle },
              { id: 'mastery', label: `Topic Mastery (${topicMastery.length})`, icon: Target },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-all ${
                  tab === item.id ? 'btn-cosmic-primary' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ===================================================================== */}
      {/* TAB 1: AI QUESTION GENERATOR                                          */}
      {/* ===================================================================== */}
      {tab === 'generator' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Builder + Saved Sets */}
          <div className="lg:col-span-5 space-y-5">
            <div className="glass-panel glass-panel-glow rounded-3xl p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                    Configure Question Set
                  </h2>
                  <p className="text-[11px] text-cyan-600 dark:text-cyan-300 mt-0.5">
                    AI-Generated for self-study practice — not officially verified.
                  </p>
                </div>
              </div>

              {/* Source Selector */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-2xl glass-panel-subtle text-[11px]">
                {(
                  [
                    { id: 'subject_topic', label: 'Subject/Topic' },
                    { id: 'pdf', label: 'PDF Upload' },
                    { id: 'note', label: 'Study Note' },
                    { id: 'text', label: 'Paste Text' },
                  ] as const
                ).map((src) => (
                  <button
                    key={src.id}
                    type="button"
                    onClick={() => setSourceType(src.id)}
                    className={`py-1.5 px-2 rounded-xl font-medium transition-all ${
                      sourceType === src.id ? 'btn-cosmic-primary' : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {src.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <select
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  aria-label="Subject"
                  className="px-3 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
                >
                  {[...LEARNING_CATEGORIES, 'General CS'].map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <input
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="Topic (e.g., DBMS 3NF, Graphs)"
                  maxLength={100}
                  className="px-3 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
                />
              </div>

              {sourceType === 'pdf' && (
                <div className="space-y-2">
                  <label className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl glass-panel-subtle border border-dashed border-cyan-400/50 text-xs font-medium cursor-pointer hover:border-cyan-400">
                    <FileUp className="w-4 h-4 text-cyan-400" />
                    <span>{pdfFileName ? `Loaded: ${pdfFileName}` : 'Upload PDF (Browser-side extraction)'}</span>
                    <input type="file" accept=".pdf,application/pdf" onChange={handlePdfUpload} className="hidden" />
                  </label>
                  {pdfProgress !== null && (
                    <p className="text-xs font-mono-num text-cyan-500">Extracting text: {pdfProgress}%</p>
                  )}
                  {pdfText && (
                    <p className="text-[11px] text-emerald-500">
                      Extracted {pdfText.length.toLocaleString()} characters cleanly in browser.
                    </p>
                  )}
                </div>
              )}

              {sourceType === 'note' && (
                <select
                  value={selectedNoteId}
                  onChange={(e) => setSelectedNoteId(e.target.value)}
                  aria-label="Saved note source"
                  className="w-full px-3 py-2.5 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
                >
                  <option value="">Choose a saved note...</option>
                  {notes.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.title} ({n.category})
                    </option>
                  ))}
                </select>
              )}

              {sourceType === 'text' && (
                <textarea
                  rows={4}
                  value={pastedText}
                  onChange={(e) => setPastedText(e.target.value)}
                  placeholder="Paste lecture text, syllabus notes, or code concepts..."
                  maxLength={14000}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
                />
              )}

              {/* Formats */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Question Formats ({selectedFormats.length}/8 selected)
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedFormats(
                        selectedFormats.length === 8
                          ? ['mcq', 'true_false']
                          : [
                              'mcq',
                              'multiple_answer',
                              'true_false',
                              'short_answer',
                              'descriptive',
                              'code_output',
                              'debugging',
                              'scenario',
                            ]
                      )
                    }
                    className="text-[11px] font-medium text-cyan-600 dark:text-cyan-300 hover:underline"
                  >
                    {selectedFormats.length === 8 ? 'Reset to 2' : 'Select All 8 Types'}
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'mcq', label: 'MCQ' },
                      { id: 'multiple_answer', label: 'Multiple Answer' },
                      { id: 'true_false', label: 'True / False' },
                      { id: 'short_answer', label: 'Short Answer' },
                      { id: 'descriptive', label: 'Descriptive' },
                      { id: 'code_output', label: 'Code Output' },
                      { id: 'debugging', label: 'Debugging' },
                      { id: 'scenario', label: 'Scenario' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => toggleFormat(f.id)}
                      className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${
                        selectedFormats.includes(f.id)
                          ? 'btn-cosmic-primary'
                          : 'glass-panel-subtle text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2.5">
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value as PracticeDifficulty)}
                    aria-label="Difficulty"
                    className="px-3 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
                  >
                    <option value="Beginner">Beginner</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Advanced">Advanced</option>
                  </select>
                  <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10">
                    <label htmlFor="qgen-count-input" className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                      Count
                    </label>
                    <input
                      id="qgen-count-input"
                      type="number"
                      min={1}
                      max={60}
                      value={questionCount}
                      onChange={(e) => setQuestionCount(Math.max(1, Math.min(60, Number(e.target.value) || 1)))}
                      className="w-full bg-transparent text-xs font-mono tabular-nums text-right focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {[5, 10, 15, 25, 40, 50, 60].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setQuestionCount(preset)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-mono tabular-nums transition-colors ${
                        questionCount === preset
                          ? 'btn-cosmic-primary'
                          : 'glass-panel-subtle text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {preset} Qs
                    </button>
                  ))}
                </div>
              </div>

              <input
                type="text"
                value={setTitle}
                onChange={(e) => setSetTitle(e.target.value)}
                placeholder="Optional collection title..."
                maxLength={160}
                className="w-full px-3.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
              />

              <button
                type="button"
                disabled={generating}
                onClick={handleGenerateQuestions}
                className="w-full btn-cosmic-primary py-2.5 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                {generating
                  ? questionCount > 15
                    ? `Generating ${questionCount} questions in smart batches...`
                    : 'Generating Questions...'
                  : `Generate ${questionCount} Practice Questions`}
              </button>
            </div>

            {/* Saved Personal Question Collections */}
            <div className="glass-panel glass-panel-glow rounded-3xl p-5 space-y-3">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-cyan-400" />
                Saved Collections ({generatedQuestionSets.length})
              </h3>
              {generatedQuestionSets.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Save any generated question set to build your personal revision bank.
                </p>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {generatedQuestionSets.map((s) => (
                    <div
                      key={s.id}
                      className={`p-3 rounded-2xl border flex items-center justify-between gap-2 ${
                        draftSetId === s.id ? 'glass-panel border-cyan-400/55' : 'glass-panel-subtle border-transparent'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleLoadSavedSet(s)}
                        className="text-left min-w-0 flex-1"
                      >
                        <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">{s.title}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {s.questionsCount} Qs · {s.difficulty} · {s.sourceName}
                          {typeof s.lastScorePercent === 'number' ? ` · Last ${s.lastScorePercent}%` : ''}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteItem('generatedQuestionSets', s.id)}
                        aria-label="Delete saved question set"
                        className="p-1.5 text-slate-400 hover:text-rose-500"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Workspace: Review/Edit OR Practice Runner */}
          <div className="lg:col-span-7 space-y-4">
            {draftQuestions.length === 0 ? (
              <div className="glass-panel glass-panel-glow rounded-3xl p-12 text-center space-y-3">
                <HelpCircle className="w-9 h-9 text-violet-400 mx-auto" />
                <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  Generate Custom Practice Sets
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                  Upload a PDF lecture deck, pick a saved note, or enter any CS topic. Edit or regenerate individual questions, then run Practice Mode to log mastery and auto-capture mistakes.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Action Toolbar */}
                <div className="glass-panel glass-panel-glow rounded-3xl p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-1 rounded-full bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 text-[11px] font-semibold">
                        {generatorProviderLabel || 'AI-Generated'}
                      </span>
                      <span className="text-xs font-medium text-slate-700 dark:text-slate-200 font-mono tabular-nums">
                        {draftQuestions.length} Questions · {difficulty}
                      </span>
                      {draftSourceName && (
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[180px]">
                          Source: {draftSourceName}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setPracticeMode((p) => !p);
                          setPracticeSubmitted(false);
                        }}
                        className={`px-4 py-1.5 rounded-full text-xs font-semibold ${
                          practiceMode ? 'btn-cosmic-primary' : 'glass-panel-subtle text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {practiceMode ? 'Review / Edit Mode' : 'Start Practice Mode'}
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveQuestionSet}
                        className="px-4 py-1.5 rounded-full glass-panel-subtle text-xs font-semibold text-emerald-600 dark:text-emerald-300 inline-flex items-center gap-1.5 hover:border-emerald-400/50"
                      >
                        <Save className="w-3.5 h-3.5" />
                        {draftSetId ? 'Update Set' : 'Save Set'}
                      </button>
                    </div>
                  </div>

                  {generatorWarning && (
                    <p className="text-[11px] text-amber-600 dark:text-amber-300">
                      {generatorWarning}
                    </p>
                  )}

                  {draftQuestions.length > 15 && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-white/10 text-xs">
                      <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {showAllQuestions
                          ? `Showing all ${draftQuestions.length} questions`
                          : `Showing ${(questionPage - 1) * 15 + 1}–${Math.min(questionPage * 15, draftQuestions.length)} of ${draftQuestions.length}`}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {!showAllQuestions && (
                          <>
                            <button
                              type="button"
                              disabled={questionPage <= 1}
                              onClick={() => setQuestionPage((p) => Math.max(1, p - 1))}
                              className="px-2.5 py-1 rounded-lg glass-panel-subtle text-[11px] disabled:opacity-40"
                            >
                              Prev
                            </button>
                            <span className="text-[11px] font-mono tabular-nums px-1">
                              {questionPage} / {Math.ceil(draftQuestions.length / 15)}
                            </span>
                            <button
                              type="button"
                              disabled={questionPage >= Math.ceil(draftQuestions.length / 15)}
                              onClick={() =>
                                setQuestionPage((p) => Math.min(Math.ceil(draftQuestions.length / 15), p + 1))
                              }
                              className="px-2.5 py-1 rounded-lg glass-panel-subtle text-[11px] disabled:opacity-40"
                            >
                              Next
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => setShowAllQuestions((v) => !v)}
                          className="px-2.5 py-1 rounded-lg glass-panel-subtle text-[11px] text-cyan-600 dark:text-cyan-300"
                        >
                          {showAllQuestions ? 'Paginate (15/page)' : 'Show All'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {practiceSubmitted && lastPracticeScore !== null && (
                  <div className="glass-panel rounded-3xl p-4 border border-cyan-400/40 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-display text-base font-bold text-slate-900 dark:text-white">
                        Practice Score: {lastPracticeScore}%
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Topic Mastery updated &amp; any missed answers recorded in Mistake Notebook.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setPracticeSubmitted(false);
                        setUserAnswers({});
                        setSelfJudgedCorrect({});
                      }}
                      className="px-4 py-1.5 rounded-full glass-panel-subtle text-xs font-semibold"
                    >
                      Retry Set
                    </button>
                  </div>
                )}

                {/* Question Cards */}
                <div className="space-y-3.5">
                  {(showAllQuestions
                    ? draftQuestions.map((q, idx) => ({ q, idx }))
                    : draftQuestions
                        .slice((questionPage - 1) * 15, questionPage * 15)
                        .map((q, localIdx) => ({ q, idx: (questionPage - 1) * 15 + localIdx }))
                  ).map(({ q, idx }) => {
                    const isEditing = editingQuestionId === q.id && !practiceMode;
                    const chosen = userAnswers[q.id] || '';
                    const isMulti = q.type === 'multiple_answer';
                    const isObjective =
                      q.type === 'mcq' ||
                      q.type === 'true_false' ||
                      (q.type === 'code_output' && q.options.length > 0);
                    const chosenList = chosen
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean);

                    return (
                      <div key={q.id} className="glass-panel glass-panel-glow rounded-3xl p-5 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 text-[11px]">
                            <span className="font-mono-num font-semibold text-violet-500">Q{idx + 1}</span>
                            <span className="px-2 py-0.5 rounded-full glass-panel-subtle uppercase">
                              {q.type.replace('_', ' ')}
                            </span>
                            {q.edited && (
                              <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-500">Edited</span>
                            )}
                          </div>

                          {!practiceMode && (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={regenIndex === idx}
                                onClick={() => handleRegenerateSingle(idx)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full glass-panel-subtle text-[11px] text-cyan-500 hover:border-cyan-400/50"
                              >
                                <RefreshCw className={`w-3 h-3 ${regenIndex === idx ? 'animate-spin' : ''}`} />
                                Regenerate
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingQuestionId(isEditing ? null : q.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full glass-panel-subtle text-[11px] text-slate-600 dark:text-slate-300"
                              >
                                <Edit3 className="w-3 h-3" />
                                {isEditing ? 'Done' : 'Edit'}
                              </button>
                            </div>
                          )}
                        </div>

                        {isEditing ? (
                          <div className="space-y-2.5">
                            <textarea
                              rows={2}
                              value={q.prompt}
                              onChange={(e) =>
                                setDraftQuestions((prev) =>
                                  prev.map((item) =>
                                    item.id === q.id ? { ...item, prompt: e.target.value, edited: true } : item
                                  )
                                )
                              }
                              className="w-full px-3 py-2 rounded-xl bg-white/70 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-xs"
                            />
                            {(isObjective || isMulti) && (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {q.options.map((opt, oIdx) => (
                                  <input
                                    key={oIdx}
                                    type="text"
                                    value={opt}
                                    onChange={(e) => {
                                      const nextOpts = q.options.map((o, j) => (j === oIdx ? e.target.value : o));
                                      setDraftQuestions((prev) =>
                                        prev.map((item) =>
                                          item.id === q.id ? { ...item, options: nextOpts, edited: true } : item
                                        )
                                      );
                                    }}
                                    className="px-3 py-1.5 rounded-xl bg-white/70 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-xs"
                                  />
                                ))}
                              </div>
                            )}
                            <input
                              type="text"
                              value={q.correctAnswer}
                              onChange={(e) =>
                                setDraftQuestions((prev) =>
                                  prev.map((item) =>
                                    item.id === q.id ? { ...item, correctAnswer: e.target.value, edited: true } : item
                                  )
                                )
                              }
                              placeholder="Correct Answer"
                              className="w-full px-3 py-1.5 rounded-xl bg-white/70 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-xs"
                            />
                            <textarea
                              rows={2}
                              value={q.explanation}
                              onChange={(e) =>
                                setDraftQuestions((prev) =>
                                  prev.map((item) =>
                                    item.id === q.id ? { ...item, explanation: e.target.value, edited: true } : item
                                  )
                                )
                              }
                              placeholder="Explanation"
                              className="w-full px-3 py-2 rounded-xl bg-white/70 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-xs"
                            />
                          </div>
                        ) : (
                          <>
                            <p className="text-sm font-medium text-slate-900 dark:text-white leading-relaxed whitespace-pre-wrap">
                              {q.prompt}
                            </p>

                            {isMulti && q.options.length > 0 ? (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {q.options.map((opt) => {
                                  const selected = chosenList.includes(opt);
                                  const expectedTokens = q.correctAnswer
                                    .split(',')
                                    .map((s) => s.trim().toLowerCase());
                                  const isAnswer = expectedTokens.includes(opt.trim().toLowerCase());
                                  let cls = 'glass-panel-subtle hover:border-violet-400/50';
                                  if (practiceMode) {
                                    if (practiceSubmitted) {
                                      if (isAnswer) cls = 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-200';
                                      else if (selected) cls = 'border-rose-500 bg-rose-500/15 text-rose-700 dark:text-rose-200';
                                    } else if (selected) {
                                      cls = 'border-violet-500 bg-violet-600/20 text-slate-900 dark:text-white';
                                    }
                                  } else if (isAnswer) {
                                    cls = 'border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200';
                                  }

                                  return (
                                    <button
                                      key={opt}
                                      type="button"
                                      disabled={!practiceMode || practiceSubmitted}
                                      onClick={() => {
                                        const next = selected
                                          ? chosenList.filter((item) => item !== opt)
                                          : [...chosenList, opt];
                                        setUserAnswers((prev) => ({ ...prev, [q.id]: next.join(', ') }));
                                      }}
                                      className={`px-3.5 py-2.5 rounded-xl border text-left text-xs transition-colors ${cls}`}
                                    >
                                      {selected ? '☑ ' : '☐ '}
                                      {opt}
                                    </button>
                                  );
                                })}
                              </div>
                            ) : isObjective ? (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {q.options.map((opt) => {
                                  const selected = chosen === opt;
                                  const isAnswer = opt.trim() === q.correctAnswer.trim();
                                  let cls = 'glass-panel-subtle hover:border-violet-400/50';
                                  if (practiceMode) {
                                    if (practiceSubmitted) {
                                      if (isAnswer) cls = 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-200';
                                      else if (selected) cls = 'border-rose-500 bg-rose-500/15 text-rose-700 dark:text-rose-200';
                                    } else if (selected) {
                                      cls = 'border-violet-500 bg-violet-600/20 text-slate-900 dark:text-white';
                                    }
                                  } else if (isAnswer) {
                                    cls = 'border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200';
                                  }

                                  return (
                                    <button
                                      key={opt}
                                      type="button"
                                      disabled={!practiceMode || practiceSubmitted}
                                      onClick={() => setUserAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                                      className={`px-3.5 py-2.5 rounded-xl border text-left text-xs transition-colors ${cls}`}
                                    >
                                      {opt}
                                    </button>
                                  );
                                })}
                              </div>
                            ) : (
                              practiceMode && (
                                <div className="space-y-2">
                                  <textarea
                                    rows={q.type === 'descriptive' || q.type === 'debugging' || q.type === 'scenario' ? 4 : 2}
                                    disabled={practiceSubmitted}
                                    value={chosen}
                                    onChange={(e) => setUserAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                                    placeholder={
                                      q.type === 'debugging'
                                        ? 'Identify the bug and write the fixed snippet...'
                                        : 'Write your answer before comparing with the model rubric...'
                                    }
                                    className="w-full px-3.5 py-2 rounded-2xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
                                  />
                                  {!practiceSubmitted && chosen.trim().length > 0 && (
                                    <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl glass-panel-subtle text-xs">
                                      <span className="text-slate-600 dark:text-slate-300">
                                        Model Answer: <strong>{q.correctAnswer}</strong>
                                      </span>
                                      <div className="flex items-center gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() => setSelfJudgedCorrect((p) => ({ ...p, [q.id]: true }))}
                                          className={`px-3 py-1 rounded-full ${
                                            selfJudgedCorrect[q.id] === true ? 'bg-emerald-500 text-white' : 'glass-panel-subtle'
                                          }`}
                                        >
                                          Got it right
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setSelfJudgedCorrect((p) => ({ ...p, [q.id]: false }))}
                                          className={`px-3 py-1 rounded-full ${
                                            selfJudgedCorrect[q.id] === false ? 'bg-rose-500 text-white' : 'glass-panel-subtle'
                                          }`}
                                        >
                                          Needs review
                                        </button>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              )
                            )}

                            {(!practiceMode || practiceSubmitted) && (
                              <div className="p-3 rounded-2xl glass-panel-subtle text-xs space-y-1">
                                <p className="font-semibold text-emerald-600 dark:text-emerald-300">
                                  Answer: {q.correctAnswer}
                                </p>
                                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                                  {q.explanation}
                                </p>
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>

                {practiceMode && !practiceSubmitted && (
                  <button
                    type="button"
                    onClick={handleSubmitPracticeSession}
                    className="w-full btn-cosmic-primary py-3 rounded-full text-sm font-semibold"
                  >
                    Submit Practice &amp; Update Mastery
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: QUESTION OF THE DAY                                            */}
      {/* ===================================================================== */}
      {tab === 'qotd' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-5">
            <div className="glass-panel-elevated rounded-3xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="inline-flex items-center gap-2 text-xs font-semibold text-cyan-500">
                    <CalendarCheck className="w-4 h-4" />
                    <span>Daily Challenge · {today}</span>
                  </div>
                  <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white mt-1">
                    Question of the Day
                  </h2>
                </div>

                {!todayChallenge && (
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={qotdTrack}
                      onChange={(e) => {
                        const nextTrack = e.target.value;
                        setQotdTrack(nextTrack);
                        loadQotdPreview(nextTrack, includeBonus);
                      }}
                      aria-label="Daily challenge track"
                      className="px-3 py-1.5 rounded-xl bg-white/70 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-xs"
                    >
                      {activeTracks.map((tr) => (
                        <option key={tr} value={tr}>{tr}</option>
                      ))}
                    </select>
                    <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={includeBonus}
                        onChange={(e) => {
                          setIncludeBonus(e.target.checked);
                          loadQotdPreview(qotdTrack, e.target.checked);
                        }}
                        className="accent-violet-500"
                      />
                      <span>Bonus Qs</span>
                    </label>
                  </div>
                )}
              </div>

              {todayChallenge ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 font-semibold">
                      Completed Today
                    </span>
                    <span className="px-2.5 py-1 rounded-full glass-panel-subtle">{todayChallenge.question.subject}</span>
                    <span className="px-2.5 py-1 rounded-full glass-panel-subtle">{todayChallenge.question.topic}</span>
                    <span className="px-2.5 py-1 rounded-full glass-panel-subtle">{todayChallenge.difficulty}</span>
                  </div>

                  <p className="text-base font-medium text-slate-900 dark:text-white leading-relaxed">
                    {todayChallenge.question.prompt}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {todayChallenge.question.options.map((opt) => {
                      const isAns = opt === todayChallenge.question.correctAnswer;
                      const isChosen = opt === todayChallenge.selectedAnswer;
                      let cls = 'glass-panel-subtle';
                      if (isAns) cls = 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-200';
                      else if (isChosen) cls = 'border-rose-500 bg-rose-500/15 text-rose-700 dark:text-rose-200';
                      return (
                        <div key={opt} className={`px-4 py-3 rounded-2xl border text-xs ${cls}`}>
                          {opt}
                        </div>
                      );
                    })}
                  </div>

                  <div className="p-4 rounded-2xl glass-panel-subtle text-xs space-y-1">
                    <p className="font-semibold text-cyan-500">Detailed Explanation</p>
                    <p className="text-slate-700 dark:text-slate-200 leading-relaxed">
                      {todayChallenge.question.explanation}
                    </p>
                  </div>

                  {/* Bonus Questions */}
                  {todayChallenge.bonusQuestions?.length > 0 && (
                    <div className="pt-4 border-t border-slate-200/70 dark:border-white/10 space-y-4">
                      <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                        Optional Bonus Questions ({todayChallenge.bonusCompletedCount}/{todayChallenge.bonusQuestions.length})
                      </h3>
                      {todayChallenge.bonusQuestions.map((bq, bIdx) => {
                        const revealed = Boolean(bonusRevealed[bIdx]) || bIdx < (todayChallenge.bonusCompletedCount || 0);
                        const chosenOpt = bonusAnswers[bIdx];
                        return (
                          <div key={bIdx} className="p-4 rounded-2xl glass-panel-subtle space-y-3">
                            <p className="text-xs font-semibold text-slate-900 dark:text-white">
                              Bonus {bIdx + 1} ({bq.topic}): {bq.prompt}
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {bq.options.map((opt) => {
                                const isAns = opt === bq.correctAnswer;
                                const isChosen = chosenOpt === opt;
                                let cls = 'glass-panel-subtle hover:border-cyan-400/50';
                                if (revealed) {
                                  if (isAns) cls = 'border-emerald-500 bg-emerald-500/15';
                                  else if (isChosen) cls = 'border-rose-500 bg-rose-500/15';
                                }
                                return (
                                  <button
                                    key={opt}
                                    type="button"
                                    disabled={revealed}
                                    onClick={() => handleSubmitBonusQuestion(bIdx, opt)}
                                    className={`px-3 py-2 rounded-xl border text-left text-xs ${cls}`}
                                  >
                                    {opt}
                                  </button>
                                );
                              })}
                            </div>
                            {revealed && (
                              <p className="text-[11px] text-slate-500 dark:text-slate-300">{bq.explanation}</p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : qotdLoading ? (
                <div className="py-12 flex items-center justify-center gap-2 text-sm text-slate-500 dark:text-slate-300">
                  <Loader2 className="w-4 h-4 animate-spin text-cyan-400" />
                  <span>Preparing today&apos;s personalized challenge...</span>
                </div>
              ) : qotdPreview ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="px-2.5 py-1 rounded-full bg-violet-500/20 text-violet-600 dark:text-violet-200 font-medium">
                      {qotdPreview.mainQuestion.subject}
                    </span>
                    <span className="px-2.5 py-1 rounded-full glass-panel-subtle">
                      {qotdPreview.mainQuestion.topic}
                    </span>
                    <span className="px-2.5 py-1 rounded-full glass-panel-subtle">
                      {qotdPreview.mainQuestion.difficulty}
                    </span>
                    {qotdPreview.isFallback && (
                      <span className="text-[11px] text-amber-500">Offline/Cached Bank</span>
                    )}
                  </div>

                  <p className="text-base font-medium text-slate-900 dark:text-white leading-relaxed">
                    {qotdPreview.mainQuestion.prompt}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {qotdPreview.mainQuestion.options.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setQotdChosenAnswer(opt)}
                        className={`px-4 py-3 rounded-2xl border text-left text-xs transition-colors ${
                          qotdChosenAnswer === opt
                            ? 'border-violet-500 bg-violet-600/20 text-slate-900 dark:text-white font-semibold'
                            : 'glass-panel-subtle hover:border-violet-400/50'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      Local date key: <span className="font-mono-num">{today}</span>
                    </span>
                    <button
                      type="button"
                      disabled={!qotdChosenAnswer}
                      onClick={handleSubmitQotd}
                      className="btn-cosmic-primary px-6 py-2.5 rounded-full text-xs font-semibold disabled:opacity-50"
                    >
                      Submit Today&apos;s Answer
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          </div>

          {/* Right Sidebar: Streak & Archive */}
          <div className="lg:col-span-4 space-y-5">
            <div className="glass-panel-elevated rounded-3xl p-5 flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Daily Challenges Completed</p>
                <p className="font-mono-num text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
                  <AnimatedCounter
                    value={dailyChallenges.filter((c) => c.submitted).length}
                    reducedMotion={preferences.reducedMotion}
                  />
                </p>
                <p className="text-[11px] text-amber-500 mt-0.5">
                  Current Streak: {metrics.learningStreak} day(s)
                </p>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-400/35 flex items-center justify-center text-amber-400">
                <Flame className="w-6 h-6" />
              </div>
            </div>

            <div className="glass-panel glass-panel-glow rounded-3xl p-5 space-y-3">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <History className="w-4 h-4 text-violet-400" />
                QOTD Archive
              </h3>
              {dailyChallenges.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Your past Question of the Day attempts will appear here.
                </p>
              ) : (
                <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                  {[...dailyChallenges]
                    .sort((a, b) => b.dateKey.localeCompare(a.dateKey))
                    .map((dc) => (
                      <div key={dc.id} className="p-3 rounded-2xl glass-panel-subtle space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-mono-num text-cyan-500">{dc.dateKey}</span>
                          <span className={dc.isCorrect ? 'text-emerald-400 font-semibold' : 'text-amber-400'}>
                            {dc.isCorrect ? 'Correct' : 'Reviewed'}
                          </span>
                        </div>
                        <p className="text-xs font-medium text-slate-900 dark:text-white line-clamp-2">
                          {dc.question.prompt}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {dc.selectedTrack} · {dc.difficulty}
                        </p>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: MISTAKE NOTEBOOK                                               */}
      {/* ===================================================================== */}
      {tab === 'mistakes' && (
        <div className="space-y-5">
          {/* Summary + Recommended Queue */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-4 glass-panel glass-panel-glow rounded-3xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                  Mistake Summary
                </h2>
                <button
                  type="button"
                  onClick={() => setShowManualMistake((s) => !s)}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full glass-panel-subtle text-xs font-medium text-cyan-500"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Entry
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-3 rounded-2xl glass-panel-subtle">
                  <p className="font-mono-num text-xl font-bold text-slate-900 dark:text-white">
                    <AnimatedCounter value={mistakeRecords.length} reducedMotion={preferences.reducedMotion} />
                  </p>
                  <p className="text-[11px] text-slate-500">Total</p>
                </div>
                <div className="p-3 rounded-2xl glass-panel-subtle">
                  <p className="font-mono-num text-xl font-bold text-rose-400">
                    <AnimatedCounter
                      value={mistakeRecords.filter((m) => m.status !== 'understood').length}
                      reducedMotion={preferences.reducedMotion}
                    />
                  </p>
                  <p className="text-[11px] text-slate-500">To Review</p>
                </div>
                <div className="p-3 rounded-2xl glass-panel-subtle">
                  <p className="font-mono-num text-xl font-bold text-emerald-400">
                    <AnimatedCounter
                      value={mistakeRecords.filter((m) => m.status === 'understood').length}
                      reducedMotion={preferences.reducedMotion}
                    />
                  </p>
                  <p className="text-[11px] text-slate-500">Understood</p>
                </div>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Wrong answers from AI Question Gen, Question of the Day, and Cybersecurity quizzes are captured automatically.
              </p>
            </div>

            <div className="lg:col-span-8 glass-panel glass-panel-glow rounded-3xl p-5 space-y-3">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Recommended Revision Queue
              </h2>
              {recommendedRevisionQueue.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
                  No pending mistakes right now — great work!
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {recommendedRevisionQueue.map((m) => (
                    <div key={m.id} className="p-3.5 rounded-2xl glass-panel-subtle border border-rose-500/25 flex flex-col justify-between space-y-2">
                      <div>
                        <div className="flex items-center justify-between text-[10px]">
                          <span className="text-cyan-500 font-semibold">{m.subject}</span>
                          <span className="font-mono-num text-rose-400">{m.attemptCount}x missed</span>
                        </div>
                        <p className="text-xs font-medium text-slate-900 dark:text-white line-clamp-2 mt-1">
                          {m.question}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setRetryingMistakeId(m.id);
                          setRetryInput('');
                        }}
                        className="w-full py-1.5 rounded-full btn-cosmic-primary text-[11px] font-semibold"
                      >
                        Retry Now
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {showManualMistake && (
            <form onSubmit={handleAddManualMistake} className="glass-panel rounded-3xl p-5 space-y-3">
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Log Manual Study Mistake
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={manualSubject}
                  onChange={(e) => setManualSubject(e.target.value)}
                  aria-label="Mistake subject"
                  className="px-3 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
                >
                  {[...LEARNING_CATEGORIES, 'General CS'].map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <input
                  type="text"
                  value={manualTopic}
                  onChange={(e) => setManualTopic(e.target.value)}
                  placeholder="Topic"
                  className="px-3 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
                />
              </div>
              <input
                type="text"
                value={manualQ}
                onChange={(e) => setManualQ(e.target.value)}
                placeholder="Question or problem statement"
                required
                className="w-full px-3.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={manualSub}
                  onChange={(e) => setManualSub(e.target.value)}
                  placeholder="Your wrong answer / misconception"
                  className="px-3.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
                />
                <input
                  type="text"
                  value={manualCor}
                  onChange={(e) => setManualCor(e.target.value)}
                  placeholder="Correct answer"
                  required
                  className="px-3.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
                />
              </div>
              <textarea
                rows={2}
                value={manualExp}
                onChange={(e) => setManualExp(e.target.value)}
                placeholder="Explanation / why the right answer works..."
                className="w-full px-3.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
              />
              <button type="submit" className="btn-cosmic-primary px-5 py-2 rounded-full text-xs font-semibold">
                Save Mistake Entry
              </button>
            </form>
          )}

          {/* Search & Filters */}
          <div className="glass-panel glass-panel-glow rounded-3xl p-4 flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={mistakeSearch}
                onChange={(e) => setMistakeSearch(e.target.value)}
                placeholder="Search mistakes by question, topic, or subject..."
                className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
              />
            </div>
            <select
              value={mistakeSubjectFilter}
              onChange={(e) => setMistakeSubjectFilter(e.target.value)}
              aria-label="Filter mistakes by subject"
              className="px-2.5 py-1.5 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
            >
              <option value="All">All Subjects</option>
              {Array.from(new Set(mistakeRecords.map((m) => m.subject))).map((sub) => (
                <option key={sub} value={sub}>{sub}</option>
              ))}
            </select>
            <select
              value={mistakeStatusFilter}
              onChange={(e) => setMistakeStatusFilter(e.target.value as 'all' | MistakeStatus)}
              aria-label="Filter mistakes by status"
              className="px-2.5 py-1.5 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
            >
              <option value="all">All Statuses</option>
              <option value="needs_review">Needs Review</option>
              <option value="retrying">Retrying</option>
              <option value="understood">Understood</option>
            </select>
          </div>

          {/* Mistake Records List */}
          {filteredMistakes.length === 0 ? (
            <div className="glass-panel glass-panel-glow rounded-3xl p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No mistake records match this view. Practice with AI Question Gen, QOTD, or Cybersecurity quizzes.
            </div>
          ) : (
            <div className="space-y-3.5">
              {filteredMistakes.map((m) => (
                <div key={m.id} className="glass-panel glass-panel-glow rounded-3xl p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span className="px-2.5 py-0.5 rounded-full bg-violet-500/20 text-violet-600 dark:text-violet-200 font-medium">
                          {m.subject}
                        </span>
                        <span className="text-slate-500 dark:text-slate-400">{m.topic}</span>
                        <span className="font-mono-num text-rose-400">
                          {m.attemptCount} wrong attempt{m.attemptCount === 1 ? '' : 's'}
                        </span>
                        <span className="text-slate-400">· {m.lastAttemptDate}</span>
                      </div>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white leading-relaxed">
                        {m.question}
                      </h3>
                    </div>

                    <span
                      className={`px-3 py-1 rounded-full text-[11px] font-semibold capitalize ${
                        m.status === 'understood'
                          ? 'bg-emerald-500/20 text-emerald-400'
                          : m.status === 'retrying'
                            ? 'bg-amber-500/20 text-amber-400'
                            : 'bg-rose-500/20 text-rose-400'
                      }`}
                    >
                      {m.status.replace('_', ' ')}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/25">
                      <span className="font-semibold text-rose-500 flex items-center gap-1">
                        <XCircle className="w-3.5 h-3.5" /> Your Answer
                      </span>
                      <p className="text-slate-700 dark:text-slate-200 mt-1">{m.submittedAnswer}</p>
                    </div>
                    <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/25">
                      <span className="font-semibold text-emerald-500 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Correct Answer
                      </span>
                      <p className="text-slate-700 dark:text-slate-200 mt-1">{m.correctAnswer}</p>
                    </div>
                  </div>

                  {m.explanation && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      <strong>Explanation:</strong> {m.explanation}
                    </p>
                  )}

                  {/* Personal Notes */}
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={noteDrafts[m.id] ?? (m.personalNotes || '')}
                      onChange={(e) => setNoteDrafts((p) => ({ ...p, [m.id]: e.target.value }))}
                      placeholder="Add personal takeaway or mnemonic note..."
                      maxLength={1000}
                      className="flex-1 min-w-[200px] px-3 py-1.5 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateItem('mistakeRecords', m.id, {
                          personalNotes: (noteDrafts[m.id] ?? m.personalNotes ?? '').slice(0, 1000),
                        }).then((ok) => ok && pushToast('Personal note saved.', 'success'))
                      }
                      className="px-3 py-1.5 rounded-xl glass-panel-subtle text-xs font-medium"
                    >
                      Save Note
                    </button>
                  </div>

                  {/* Retry Flow */}
                  {retryingMistakeId === m.id && (
                    <div className="p-3 rounded-2xl glass-panel-subtle border border-cyan-400/40 flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={retryInput}
                        onChange={(e) => setRetryInput(e.target.value)}
                        placeholder="Type the correct answer from memory..."
                        className="flex-1 min-w-[200px] px-3 py-1.5 rounded-xl bg-white/70 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleRetryMistakeSubmit(m)}
                        className="btn-cosmic-primary px-4 py-1.5 rounded-full text-xs font-semibold"
                      >
                        Check Retry
                      </button>
                      <button
                        type="button"
                        onClick={() => setRetryingMistakeId(null)}
                        className="text-xs text-slate-400 px-2"
                      >
                        Cancel
                      </button>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-white/10 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setRetryingMistakeId(m.id);
                          setRetryInput('');
                        }}
                        className="px-3.5 py-1.5 rounded-full glass-panel-subtle font-medium text-cyan-500 hover:border-cyan-400/50"
                      >
                        Retry Question
                      </button>
                      {m.status !== 'understood' && (
                        <button
                          type="button"
                          onClick={() => markMistakeUnderstood(m.id)}
                          className="px-3.5 py-1.5 rounded-full bg-emerald-500/20 text-emerald-400 font-semibold hover:bg-emerald-500/30"
                        >
                          Mark as Understood
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteItem('mistakeRecords', m.id)}
                      aria-label="Delete mistake"
                      className="p-1.5 text-slate-400 hover:text-rose-500"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 4: TOPIC MASTERY SYSTEM                                           */}
      {/* ===================================================================== */}
      {tab === 'mastery' && (
        <div className="space-y-5">
          {/* Transparent 60/40 Formula & Level Summary */}
          <div className="glass-panel-elevated rounded-3xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                  <Award className="w-4 h-4 text-cyan-400" />
                  Transparent Topic Mastery Formula
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Mastery Score = (Accuracy × 60%) + (Revisions × 40%). Reaching <strong>Mastered</strong> requires ≥85 score and at least 3 question attempts or 2 revisions.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {(['not_started', 'learning', 'improving', 'strong', 'mastered'] as TopicMasteryLevel[]).map((lvl) => (
                <div key={lvl} className="p-3 rounded-2xl glass-panel-subtle text-center">
                  <p className="font-mono-num text-xl font-bold text-slate-900 dark:text-white">
                    <AnimatedCounter value={masteryCounts[lvl]} reducedMotion={preferences.reducedMotion} />
                  </p>
                  <span className={`inline-block mt-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${MASTERY_BADGE[lvl].cls}`}>
                    {MASTERY_BADGE[lvl].label}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Search & Subject Filter */}
          <div className="glass-panel glass-panel-glow rounded-3xl p-4 flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={masterySearch}
                onChange={(e) => setMasterySearch(e.target.value)}
                placeholder="Filter topics..."
                className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
              />
            </div>
            <select
              value={masterySubject}
              onChange={(e) => setMasterySubject(e.target.value)}
              aria-label="Filter mastery by subject"
              className="px-3 py-1.5 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
            >
              <option value="All">All Subjects</option>
              {Array.from(new Set(topicMastery.map((m) => m.subject))).map((sub) => (
                <option key={sub} value={sub}>{sub}</option>
              ))}
            </select>
          </div>

          {filteredMastery.length === 0 ? (
            <div className="glass-panel glass-panel-glow rounded-3xl p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No topic mastery records yet. Complete practice sets, QOTD, flashcards, or Cybersecurity quizzes to build real mastery scores.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredMastery.map((m) => (
                <div key={m.id} className="glass-panel glass-panel-glow rounded-3xl p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs text-cyan-500 font-medium">{m.subject}</p>
                      <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                        {m.topicTitle}
                      </h3>
                    </div>
                    <span className={`px-3 py-1 rounded-full text-[11px] font-semibold ${MASTERY_BADGE[m.masteryLevel].cls}`}>
                      {MASTERY_BADGE[m.masteryLevel].label}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500 dark:text-slate-400">Weighted Mastery Score</span>
                      <span className="font-mono-num font-bold text-slate-900 dark:text-white">{m.masteryScore}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-violet-500 transition-all duration-500"
                        style={{ width: `${m.masteryScore}%` }}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="p-2 rounded-xl glass-panel-subtle">
                      <p className="font-mono-num font-semibold text-slate-900 dark:text-white">{m.accuracyPercent}%</p>
                      <p className="text-[10px] text-slate-500">Accuracy ({m.correctCount}/{m.attemptedCount})</p>
                    </div>
                    <div className="p-2 rounded-xl glass-panel-subtle">
                      <p className="font-mono-num font-semibold text-slate-900 dark:text-white">{m.revisionCount}</p>
                      <p className="text-[10px] text-slate-500">Revisions</p>
                    </div>
                    <div className="p-2 rounded-xl glass-panel-subtle flex flex-col items-center justify-center">
                      <div className="flex items-center gap-1 font-semibold capitalize text-slate-900 dark:text-white">
                        {m.trend === 'up' && <ArrowUpRight className="w-3.5 h-3.5 text-emerald-400" />}
                        {m.trend === 'down' && <ArrowDownRight className="w-3.5 h-3.5 text-rose-400" />}
                        {m.trend === 'flat' && <Minus className="w-3.5 h-3.5 text-slate-400" />}
                        <span>{m.confidence}</span>
                      </div>
                      <p className="text-[10px] text-slate-500">Confidence</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    <span>Last practiced: {m.lastPracticedDate || 'Today'}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setSourceType('subject_topic');
                        setSubject(m.subject);
                        setTopic(m.topicTitle);
                        setTab('generator');
                      }}
                      className="text-cyan-500 font-semibold hover:underline"
                    >
                      Practice Topic →
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
