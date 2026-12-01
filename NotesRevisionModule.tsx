import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Edit3,
  FileUp,
  Layers,
  Loader2,
  Mic,
  MicOff,
  NotebookPen,
  Pin,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useHorizon } from '../context/HorizonContext';
import { LEARNING_CATEGORIES } from '../data/roadmaps';
import { ConfidenceLevel, Flashcard, FlashcardDifficultyLabel, Note } from '../types/horizon';
import { generateDocId, getTodayIsoDate } from '../lib/validators';
import { extractTextFromPdfFile } from '../lib/pdfExtractor';
import { useVoiceAssistant } from '../hooks/useVoiceAssistant';

function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export const NotesRevisionModule: React.FC = () => {
  const {
    notes,
    revisionRecords,
    flashcards,
    isOnline,
    createItem,
    updateItem,
    deleteItem,
    recordFlashcardReview,
    pushToast,
  } = useHorizon();
  const [speakingNoteId, setSpeakingNoteId] = useState<string | null>(null);

  const [tab, setTab] = useState<'notes' | 'flashcards' | 'history'>('notes');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [onlyPinned, setOnlyPinned] = useState(false);
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);

  // Note Editor
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>(LEARNING_CATEGORIES[0]);
  const [content, setContent] = useState('');
  const [nextRevisionDate, setNextRevisionDate] = useState('');

  // Flashcards State
  const [fcMode, setFcMode] = useState<'review' | 'create'>('review');
  const [fcCreateSource, setFcCreateSource] = useState<'manual' | 'note' | 'pdf'>('manual');
  const [fcSearch, setFcSearch] = useState('');
  const [fcDeckFilter, setFcDeckFilter] = useState('All');
  const [fcDiffFilter, setFcDiffFilter] = useState<'all' | FlashcardDifficultyLabel>('all');
  const [fcOnlyDue, setFcOnlyDue] = useState(false);
  const [fcOnlyBookmarked, setFcOnlyBookmarked] = useState(false);
  const [fcIndex, setFcIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [ratingBusy, setRatingBusy] = useState(false);

  // Manual Flashcard Form
  const [fcDeckTitle, setFcDeckTitle] = useState('Core Concepts');
  const [fcSubject, setFcSubject] = useState<string>(LEARNING_CATEGORIES[0]);
  const [fcTopic, setFcTopic] = useState('Fundamentals');
  const [fcDiffLabel, setFcDiffLabel] = useState<FlashcardDifficultyLabel>('medium');
  const [fcFront, setFcFront] = useState('');
  const [fcBack, setFcBack] = useState('');

  // AI Flashcard Generator (Note or PDF)
  const [selectedNoteId, setSelectedNoteId] = useState('');
  const [aiFcCount, setAiFcCount] = useState(6);
  const [aiFcGenerating, setAiFcGenerating] = useState(false);
  const [pdfProgress, setPdfProgress] = useState<number | null>(null);
  const [pdfFileName, setPdfFileName] = useState('');
  const [pdfExtractedText, setPdfExtractedText] = useState('');

  const voice = useVoiceAssistant({
    continuous: true,
    onFinalTranscript: (spoken) => {
      setContent((prev) => (prev ? `${prev.trimEnd()} ${spoken}` : spoken).slice(0, 8000));
    },
    onSpeechEnd: () => setSpeakingNoteId(null),
  });

  const today = getTodayIsoDate();

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...notes]
      .filter((n) => {
        if (categoryFilter !== 'All' && n.category !== categoryFilter) return false;
        if (onlyPinned && !n.pinned) return false;
        if (onlyBookmarked && !n.bookmarked) return false;
        if (q && !n.title.toLowerCase().includes(q) && !n.content.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => Number(b.pinned) - Number(a.pinned));
  }, [categoryFilter, notes, onlyBookmarked, onlyPinned, search]);

  const deckTitles = useMemo(
    () => Array.from(new Set(flashcards.map((f) => f.deckTitle))).sort(),
    [flashcards]
  );

  const dueTodayCount = useMemo(
    () => flashcards.filter((f) => !f.dueDate || f.dueDate <= today).length,
    [flashcards, today]
  );

  const filteredFlashcards = useMemo(() => {
    const q = fcSearch.trim().toLowerCase();
    return [...flashcards]
      .filter((f) => {
        if (fcDeckFilter !== 'All' && f.deckTitle !== fcDeckFilter) return false;
        if (fcDiffFilter !== 'all' && f.difficultyLabel !== fcDiffFilter) return false;
        if (fcOnlyDue && f.dueDate > today) return false;
        if (fcOnlyBookmarked && !f.bookmarked) return false;
        if (
          q &&
          !f.front.toLowerCase().includes(q) &&
          !f.back.toLowerCase().includes(q) &&
          !f.topic.toLowerCase().includes(q) &&
          !f.deckTitle.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => (a.dueDate || '').localeCompare(b.dueDate || ''));
  }, [fcDeckFilter, fcDiffFilter, fcOnlyBookmarked, fcOnlyDue, fcSearch, flashcards, today]);

  const activeCard: Flashcard | null =
    filteredFlashcards.length > 0
      ? filteredFlashcards[Math.min(fcIndex, filteredFlashcards.length - 1)]
      : null;

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;

    if (editingId) {
      const ok = await updateItem('notes', editingId, {
        title: title.trim().slice(0, 140),
        content: content.trim().slice(0, 8000),
        category,
        nextRevisionDate,
      });
      if (ok) {
        setEditingId(null);
        setTitle('');
        setContent('');
        setNextRevisionDate('');
        pushToast('Note updated.', 'success');
      }
    } else {
      const ok = await createItem('notes', generateDocId('note'), {
        title: title.trim().slice(0, 140),
        content: content.trim().slice(0, 8000),
        category,
        pinned: false,
        bookmarked: false,
        nextRevisionDate,
        revisionCount: 0,
      });
      if (ok) {
        setTitle('');
        setContent('');
        setNextRevisionDate('');
        pushToast('Note saved.', 'success');
      }
    }
  };

  const handleLogRevision = async (note: Note, confidence: ConfidenceLevel) => {
    const nextDays = confidence === 'low' ? 1 : confidence === 'medium' ? 3 : 7;
    const nextDate = addDaysIso(nextDays);

    await createItem('revisionRecords', generateDocId('rev'), {
      noteId: note.id,
      itemTitle: note.title,
      category: note.category,
      confidence,
      revisedDate: today,
      notes: '',
    });

    await updateItem('notes', note.id, {
      revisionCount: (note.revisionCount || 0) + 1,
      nextRevisionDate: nextDate,
    });

    pushToast(`Revision logged. Next scheduled review: ${nextDate}`, 'success');
  };

  const handleCreateManualFlashcard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fcFront.trim() || !fcBack.trim()) return;
    const ok = await createItem('flashcards', generateDocId('fc'), {
      deckTitle: (fcDeckTitle || 'Core Concepts').trim().slice(0, 120),
      subject: fcSubject.slice(0, 80),
      topic: (fcTopic || 'Fundamentals').trim().slice(0, 100),
      front: fcFront.trim().slice(0, 800),
      back: fcBack.trim().slice(0, 1800),
      sourceType: 'manual',
      aiGenerated: false,
      difficultyLabel: fcDiffLabel,
      confidence: 'low',
      intervalDays: 0,
      easeFactor: 2.5,
      dueDate: today,
      reviewCount: 0,
      bookmarked: false,
    });
    if (ok) {
      setFcFront('');
      setFcBack('');
      setFcMode('review');
      pushToast('Flashcard added to deck.', 'success');
    }
  };

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPdfProgress(5);
    try {
      const res = await extractTextFromPdfFile(file, (pct) => setPdfProgress(pct));
      setPdfFileName(res.fileName);
      setPdfExtractedText(res.text);
      if (!fcDeckTitle || fcDeckTitle === 'Core Concepts') {
        setFcDeckTitle(res.fileName.replace(/\.pdf$/i, '').slice(0, 80));
      }
      pushToast(`Extracted ${res.extractedPages} page(s) from ${res.fileName}`, 'success');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'PDF extraction failed.', 'error');
      setPdfFileName('');
      setPdfExtractedText('');
    } finally {
      setPdfProgress(null);
      e.target.value = '';
    }
  };

  const handleGenerateAiFlashcards = async () => {
    if (!isOnline) {
      pushToast('Connect to the internet to generate AI flashcards.', 'info');
      return;
    }

    let sourceText = '';
    let derivedSubject = fcSubject;
    let derivedTopic = fcTopic;
    let derivedDeck = fcDeckTitle;
    let sourceType: 'note' | 'pdf' = 'note';

    if (fcCreateSource === 'note') {
      const note = notes.find((n) => n.id === selectedNoteId);
      if (!note) {
        pushToast('Select a saved study note first.', 'info');
        return;
      }
      sourceText = `${note.title}\n\n${note.content}`;
      derivedSubject = note.category;
      derivedTopic = note.title.slice(0, 100);
      derivedDeck = fcDeckTitle.trim() || note.title.slice(0, 80);
      sourceType = 'note';
    } else {
      if (pdfExtractedText.trim().length < 20) {
        pushToast('Upload a selectable-text PDF first.', 'info');
        return;
      }
      sourceText = pdfExtractedText;
      derivedDeck = fcDeckTitle.trim() || pdfFileName.replace(/\.pdf$/i, '').slice(0, 80) || 'PDF Study Deck';
      sourceType = 'pdf';
    }

    setAiFcGenerating(true);
    try {
      const res = await fetch('/api/horizon-learn/generate-flashcards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceText,
          subject: derivedSubject,
          topic: derivedTopic,
          count: aiFcCount,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        pushToast(data.message || 'Unable to generate flashcards right now.', 'error');
        return;
      }

      const generated = Array.isArray(data.flashcards) ? data.flashcards : [];
      let savedCount = 0;
      for (const item of generated) {
        const ok = await createItem('flashcards', generateDocId('fc'), {
          deckTitle: derivedDeck.slice(0, 120),
          subject: derivedSubject.slice(0, 80),
          topic: derivedTopic.slice(0, 100),
          front: String(item.front || '').slice(0, 800),
          back: String(item.back || '').slice(0, 1800),
          sourceType,
          aiGenerated: true,
          difficultyLabel: ['easy', 'medium', 'difficult'].includes(item.difficultyLabel)
            ? item.difficultyLabel
            : 'medium',
          confidence: 'low',
          intervalDays: 0,
          easeFactor: 2.5,
          dueDate: today,
          reviewCount: 0,
          bookmarked: false,
        });
        if (ok) savedCount += 1;
      }

      if (savedCount > 0) {
        pushToast(`Saved ${savedCount} AI-generated flashcards to "${derivedDeck}".`, 'success');
        setFcDeckFilter(derivedDeck);
        setFcMode('review');
        setFcIndex(0);
        setIsFlipped(false);
      }
    } catch {
      pushToast('Network error while generating flashcards.', 'error');
    } finally {
      setAiFcGenerating(false);
    }
  };

  const handleRateFlashcard = async (rating: 'again' | 'low' | 'medium' | 'high') => {
    if (!activeCard || ratingBusy) return;
    setRatingBusy(true);
    await recordFlashcardReview(activeCard, rating);
    setRatingBusy(false);
    setIsFlipped(false);
    if (filteredFlashcards.length > 1) {
      setFcIndex((prev) => (prev + 1) % filteredFlashcards.length);
    }
    pushToast('Flashcard review recorded & next SM-2 date scheduled.', 'success');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            Notes &amp; Revision
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Organize study notes, flip active-recall flashcards, and schedule SM-2 spaced repetition reviews.
          </p>
        </div>

        <div className="inline-flex flex-wrap p-1 rounded-full glass-panel-subtle self-start">
          <button
            type="button"
            onClick={() => setTab('notes')}
            className={`px-4 py-1.5 rounded-full text-xs font-medium transition-all ${
              tab === 'notes' ? 'btn-cosmic-primary' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Notes ({notes.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('flashcards')}
            className={`px-4 py-1.5 rounded-full text-xs font-medium transition-all ${
              tab === 'flashcards' ? 'btn-cosmic-primary' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Flashcards ({flashcards.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`px-4 py-1.5 rounded-full text-xs font-medium transition-all ${
              tab === 'history' ? 'btn-cosmic-primary' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Revision History ({revisionRecords.length})
          </button>
        </div>
      </div>

      {tab === 'notes' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Note Editor */}
          <form onSubmit={handleSaveNote} className="lg:col-span-5 glass-panel glass-panel-glow rounded-3xl p-5 space-y-3.5 h-fit">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <NotebookPen className="w-4 h-4 text-violet-500" />
                {editingId ? 'Edit Note' : 'New Study Note'}
              </h2>
              {editingId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setTitle('');
                    setContent('');
                    setNextRevisionDate('');
                  }}
                  className="text-xs text-slate-500"
                >
                  Cancel
                </button>
              )}
            </div>

            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Note title"
              maxLength={140}
              required
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm"
            />

            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                aria-label="Note category"
                className="px-3 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
              >
                {[...LEARNING_CATEGORIES, 'AI Tutor', 'General'].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <input
                type="date"
                value={nextRevisionDate}
                onChange={(e) => setNextRevisionDate(e.target.value)}
                aria-label="Next revision date"
                className="px-3 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {voice.isListening
                    ? `Dictating: ${voice.interimTranscript || 'Speak clearly...'}`
                    : 'Note Content'}
                </span>
                {voice.recognitionSupported && (
                  <button
                    type="button"
                    onClick={() => (voice.isListening ? voice.stopListening() : voice.startListening())}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium transition-colors ${
                      voice.isListening
                        ? 'bg-rose-500 text-white'
                        : 'glass-panel-subtle text-cyan-600 dark:text-cyan-300 hover:border-cyan-400/50'
                    }`}
                  >
                    {voice.isListening ? <MicOff className="w-3 h-3" /> : <Mic className="w-3 h-3" />}
                    <span>{voice.isListening ? 'Stop Dictation' : 'Voice Dictate'}</span>
                  </button>
                )}
              </div>
              {voice.voiceError && (
                <p className="text-[11px] text-amber-600 dark:text-amber-300">{voice.voiceError}</p>
              )}
              <textarea
                rows={7}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Write summaries, formulas, code patterns, or use Voice Dictate..."
                maxLength={8000}
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm"
              />
            </div>

            <button
              type="submit"
              className="btn-cosmic-primary w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-full text-sm font-medium"
            >
              <Plus className="w-4 h-4" />
              {editingId ? 'Update Note' : 'Save Note'}
            </button>
          </form>

          {/* Notes List */}
          <div className="lg:col-span-7 space-y-4">
            <div className="glass-panel glass-panel-glow rounded-3xl p-4 flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search notes..."
                  className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
                />
              </div>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Filter notes by category"
                className="px-2.5 py-1.5 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
              >
                <option value="All">All Categories</option>
                {[...LEARNING_CATEGORIES, 'AI Tutor', 'General'].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setOnlyPinned((p) => !p)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all ${
                  onlyPinned ? 'btn-cosmic-primary' : 'glass-panel-subtle text-slate-600 dark:text-slate-300'
                }`}
              >
                Pinned
              </button>
              <button
                type="button"
                onClick={() => setOnlyBookmarked((b) => !b)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all ${
                  onlyBookmarked ? 'btn-cosmic-primary' : 'glass-panel-subtle text-slate-600 dark:text-slate-300'
                }`}
              >
                Bookmarked
              </button>
            </div>

            {filteredNotes.length === 0 ? (
              <div className="glass-panel glass-panel-glow rounded-3xl p-10 text-center text-sm text-slate-500 dark:text-slate-400">
                No notes match this filter yet. Write your first study note to begin.
              </div>
            ) : (
              <div className="space-y-3">
                {filteredNotes.map((n) => (
                  <div key={n.id} className="glass-panel glass-panel-glow rounded-3xl p-5 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs text-cyan-600 dark:text-cyan-400 font-medium">
                          {n.category} · Revised {n.revisionCount}x
                          {n.nextRevisionDate ? ` · Next review ${n.nextRevisionDate}` : ''}
                        </p>
                        <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mt-0.5">
                          {n.title}
                        </h3>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {voice.synthesisSupported && (
                          <button
                            type="button"
                            onClick={() => {
                              if (voice.isSpeaking && speakingNoteId === n.id) {
                                voice.stopSpeaking();
                                setSpeakingNoteId(null);
                              } else {
                                setSpeakingNoteId(n.id);
                                voice.speak(`${n.title}. ${n.content}`);
                              }
                            }}
                            aria-label="Read note aloud"
                            className={`p-1.5 rounded-lg ${
                              voice.isSpeaking && speakingNoteId === n.id
                                ? 'text-cyan-400'
                                : 'text-slate-400 hover:text-cyan-400'
                            }`}
                          >
                            {voice.isSpeaking && speakingNoteId === n.id ? (
                              <VolumeX className="w-4 h-4" />
                            ) : (
                              <Volume2 className="w-4 h-4" />
                            )}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => updateItem('notes', n.id, { pinned: !n.pinned })}
                          aria-label="Pin note"
                          className={`p-1.5 rounded-lg ${n.pinned ? 'text-violet-500' : 'text-slate-400 hover:text-violet-500'}`}
                        >
                          <Pin className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => updateItem('notes', n.id, { bookmarked: !n.bookmarked })}
                          aria-label="Bookmark note"
                          className={`p-1.5 rounded-lg ${n.bookmarked ? 'text-amber-400' : 'text-slate-400 hover:text-amber-400'}`}
                        >
                          <Bookmark className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(n.id);
                            setTitle(n.title);
                            setCategory(n.category);
                            setContent(n.content);
                            setNextRevisionDate(n.nextRevisionDate || '');
                          }}
                          aria-label="Edit note"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-violet-500"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteItem('notes', n.id)}
                          aria-label="Delete note"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <p className="text-sm text-slate-700 dark:text-slate-200 whitespace-pre-wrap leading-relaxed line-clamp-6">
                      {n.content}
                    </p>

                    <div className="pt-2 border-t border-slate-200/70 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                        <RotateCcw className="w-3.5 h-3.5" />
                        Log Revision:
                      </span>
                      <div className="flex items-center gap-1.5">
                        {(['low', 'medium', 'high'] as ConfidenceLevel[]).map((conf) => (
                          <button
                            key={conf}
                            type="button"
                            onClick={() => handleLogRevision(n, conf)}
                            className="px-3 py-1 rounded-full glass-panel-subtle text-xs capitalize hover:border-violet-500/40"
                          >
                            {conf} confidence
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : tab === 'flashcards' ? (
        <div className="space-y-5">
          {/* Flashcards Header Bar */}
          <div className="glass-panel glass-panel-glow rounded-3xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setFcMode('review')}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold ${
                  fcMode === 'review' ? 'btn-cosmic-primary' : 'glass-panel-subtle text-slate-600 dark:text-slate-300'
                }`}
              >
                <Layers className="w-3.5 h-3.5 inline mr-1.5" />
                Review Decks ({dueTodayCount} due today)
              </button>
              <button
                type="button"
                onClick={() => setFcMode('create')}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold ${
                  fcMode === 'create' ? 'btn-cosmic-primary' : 'glass-panel-subtle text-slate-600 dark:text-slate-300'
                }`}
              >
                <Plus className="w-3.5 h-3.5 inline mr-1.5" />
                Create / Generate Cards
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={fcSearch}
                  onChange={(e) => {
                    setFcSearch(e.target.value);
                    setFcIndex(0);
                    setIsFlipped(false);
                  }}
                  placeholder="Search cards..."
                  className="pl-8 pr-3 py-1.5 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs w-40"
                />
              </div>
              <select
                value={fcDeckFilter}
                onChange={(e) => {
                  setFcDeckFilter(e.target.value);
                  setFcIndex(0);
                  setIsFlipped(false);
                }}
                aria-label="Filter deck"
                className="px-2.5 py-1.5 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
              >
                <option value="All">All Decks</option>
                {deckTitles.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
              <select
                value={fcDiffFilter}
                onChange={(e) => {
                  setFcDiffFilter(e.target.value as 'all' | FlashcardDifficultyLabel);
                  setFcIndex(0);
                  setIsFlipped(false);
                }}
                aria-label="Filter card difficulty"
                className="px-2.5 py-1.5 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
              >
                <option value="all">All Levels</option>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="difficult">Difficult</option>
              </select>
              <button
                type="button"
                onClick={() => {
                  setFcOnlyDue((d) => !d);
                  setFcIndex(0);
                  setIsFlipped(false);
                }}
                className={`px-3 py-1.5 rounded-full text-xs font-medium ${
                  fcOnlyDue ? 'bg-cyan-500 text-white' : 'glass-panel-subtle text-slate-600 dark:text-slate-300'
                }`}
              >
                Due Today ({dueTodayCount})
              </button>
              <button
                type="button"
                onClick={() => {
                  setFcOnlyBookmarked((b) => !b);
                  setFcIndex(0);
                  setIsFlipped(false);
                }}
                className={`px-3 py-1.5 rounded-full text-xs font-medium ${
                  fcOnlyBookmarked ? 'bg-amber-500 text-white' : 'glass-panel-subtle text-slate-600 dark:text-slate-300'
                }`}
              >
                Bookmarked
              </button>
            </div>
          </div>

          {fcMode === 'create' ? (
            <div className="glass-panel glass-panel-glow rounded-3xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                    Create or Generate Flashcard Deck
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Write custom active-recall cards or generate AI flashcards from saved notes or uploaded PDFs.
                  </p>
                </div>
                <div className="inline-flex p-1 rounded-full glass-panel-subtle text-xs">
                  {(
                    [
                      { id: 'manual', label: 'Manual Card' },
                      { id: 'note', label: 'From Saved Note (AI)' },
                      { id: 'pdf', label: 'From PDF Upload (AI)' },
                    ] as const
                  ).map((src) => (
                    <button
                      key={src.id}
                      type="button"
                      onClick={() => setFcCreateSource(src.id)}
                      className={`px-3 py-1 rounded-full font-medium transition-all ${
                        fcCreateSource === src.id ? 'btn-cosmic-primary' : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {src.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={fcDeckTitle}
                  onChange={(e) => setFcDeckTitle(e.target.value)}
                  placeholder="Deck title"
                  maxLength={120}
                  className="px-3.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
                />
                <select
                  value={fcSubject}
                  onChange={(e) => setFcSubject(e.target.value)}
                  aria-label="Flashcard subject"
                  className="px-3 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
                >
                  {[...LEARNING_CATEGORIES, 'General'].map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <input
                  type="text"
                  value={fcTopic}
                  onChange={(e) => setFcTopic(e.target.value)}
                  placeholder="Topic (e.g., Normalization, Trees)"
                  maxLength={100}
                  className="px-3.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
                />
              </div>

              {fcCreateSource === 'manual' ? (
                <form onSubmit={handleCreateManualFlashcard} className="space-y-3">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-slate-500 dark:text-slate-400">Difficulty tag:</span>
                    {(['easy', 'medium', 'difficult'] as FlashcardDifficultyLabel[]).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setFcDiffLabel(d)}
                        className={`px-3 py-1 rounded-full capitalize ${
                          fcDiffLabel === d ? 'btn-cosmic-primary' : 'glass-panel-subtle text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {d}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <textarea
                      rows={4}
                      value={fcFront}
                      onChange={(e) => setFcFront(e.target.value)}
                      placeholder="Front (Question / Concept prompt)"
                      maxLength={800}
                      required
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm"
                    />
                    <textarea
                      rows={4}
                      value={fcBack}
                      onChange={(e) => setFcBack(e.target.value)}
                      placeholder="Back (Concise factual answer / formula)"
                      maxLength={1800}
                      required
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    className="btn-cosmic-primary px-6 py-2.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    Save Flashcard
                  </button>
                </form>
              ) : fcCreateSource === 'note' ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
                    <select
                      value={selectedNoteId}
                      onChange={(e) => setSelectedNoteId(e.target.value)}
                      aria-label="Choose saved note"
                      className="sm:col-span-2 px-3.5 py-2.5 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
                    >
                      <option value="">Select a saved HORIZON note...</option>
                      {notes.map((n) => (
                        <option key={n.id} value={n.id}>
                          {n.title} ({n.category})
                        </option>
                      ))}
                    </select>
                    <select
                      value={aiFcCount}
                      onChange={(e) => setAiFcCount(Number(e.target.value))}
                      aria-label="Number of cards"
                      className="px-3.5 py-2.5 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
                    >
                      {[3, 5, 6, 8, 10, 12].map((c) => (
                        <option key={c} value={c}>Generate {c} cards</option>
                      ))}
                    </select>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-1.5 text-[11px] text-cyan-600 dark:text-cyan-300">
                      <Sparkles className="w-3.5 h-3.5" />
                      Cards generated with HORIZON AI are tagged AI-Generated for transparent review.
                    </span>
                    <button
                      type="button"
                      disabled={aiFcGenerating || !selectedNoteId}
                      onClick={handleGenerateAiFlashcards}
                      className="btn-cosmic-primary px-6 py-2.5 rounded-full text-xs font-semibold inline-flex items-center gap-2 disabled:opacity-50"
                    >
                      {aiFcGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                      Generate Deck from Note
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl glass-panel-subtle border border-dashed border-cyan-400/50 text-xs font-medium cursor-pointer hover:border-cyan-400">
                      <FileUp className="w-4 h-4 text-cyan-400" />
                      <span>{pdfFileName ? `Loaded: ${pdfFileName}` : 'Choose PDF Document (Client-Side)'}</span>
                      <input type="file" accept=".pdf,application/pdf" onChange={handlePdfUpload} className="hidden" />
                    </label>
                    <select
                      value={aiFcCount}
                      onChange={(e) => setAiFcCount(Number(e.target.value))}
                      aria-label="Number of cards from PDF"
                      className="px-3.5 py-2.5 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
                    >
                      {[4, 6, 8, 10, 12].map((c) => (
                        <option key={c} value={c}>Generate {c} cards</option>
                      ))}
                    </select>
                    {pdfProgress !== null && (
                      <span className="text-xs font-mono-num text-cyan-500">Extracting PDF: {pdfProgress}%</span>
                    )}
                  </div>

                  {pdfExtractedText && (
                    <p className="text-xs text-emerald-600 dark:text-emerald-300">
                      Ready: {pdfExtractedText.length.toLocaleString()} characters extracted locally in browser.
                    </p>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={aiFcGenerating || pdfExtractedText.length < 20}
                      onClick={handleGenerateAiFlashcards}
                      className="btn-cosmic-primary px-6 py-2.5 rounded-full text-xs font-semibold inline-flex items-center gap-2 disabled:opacity-50"
                    >
                      {aiFcGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                      Generate Flashcards from PDF
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Interactive 3D Flip-Card Reviewer */}
              <div className="lg:col-span-7 space-y-4">
                {!activeCard ? (
                  <div className="glass-panel glass-panel-glow rounded-3xl p-10 text-center space-y-3">
                    <Layers className="w-8 h-8 text-violet-400 mx-auto" />
                    <p className="font-display text-base font-semibold text-slate-900 dark:text-white">
                      {flashcards.length === 0 ? 'No flashcards yet' : 'No cards match this filter'}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Create cards manually or generate an active-recall deck from your notes or PDFs.
                    </p>
                    <button
                      type="button"
                      onClick={() => setFcMode('create')}
                      className="btn-cosmic-primary px-5 py-2 rounded-full text-xs font-semibold"
                    >
                      Create First Deck
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 px-1">
                      <span>
                        Card {Math.min(fcIndex + 1, filteredFlashcards.length)} of {filteredFlashcards.length} ·{' '}
                        <strong className="text-slate-800 dark:text-white">{activeCard.deckTitle}</strong>
                      </span>
                      <span className="font-mono-num">
                        Due: {activeCard.dueDate <= today ? 'Today' : activeCard.dueDate} · Reviews: {activeCard.reviewCount}
                      </span>
                    </div>

                    <div
                      className="flip-card-3d cursor-pointer"
                      onClick={() => setIsFlipped((f) => !f)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === ' ' || e.key === 'Enter') {
                          e.preventDefault();
                          setIsFlipped((f) => !f);
                        }
                      }}
                      aria-label="Flip flashcard"
                    >
                      <div className={`flip-card-inner ${isFlipped ? 'is-flipped' : ''}`}>
                        {/* Front */}
                        <div className="flip-card-face glass-panel-elevated rounded-3xl p-6 flex flex-col justify-between border border-violet-400/40">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="px-2.5 py-0.5 rounded-full bg-violet-500/20 text-violet-700 dark:text-violet-200 font-medium">
                                {activeCard.subject}
                              </span>
                              <span className="text-slate-500 dark:text-slate-400">{activeCard.topic}</span>
                              {activeCard.aiGenerated && (
                                <span className="px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 text-[10px] font-semibold">
                                  AI-Generated
                                </span>
                              )}
                            </div>
                            <span className="px-2.5 py-0.5 rounded-full glass-panel-subtle capitalize text-[11px]">
                              {activeCard.difficultyLabel}
                            </span>
                          </div>

                          <div className="my-auto py-4 text-center">
                            <p className="text-[11px] uppercase tracking-wider text-cyan-500 font-semibold mb-2">
                              Prompt
                            </p>
                            <p className="font-display text-lg sm:text-xl font-semibold text-slate-900 dark:text-white whitespace-pre-wrap">
                              {activeCard.front}
                            </p>
                          </div>

                          <div className="flex items-center justify-between text-xs text-slate-400">
                            <span>Click card or press Space to reveal answer</span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                updateItem('flashcards', activeCard.id, { bookmarked: !activeCard.bookmarked });
                              }}
                              aria-label="Bookmark flashcard"
                              className={activeCard.bookmarked ? 'text-amber-400' : 'text-slate-400 hover:text-amber-400'}
                            >
                              <Bookmark className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {/* Back */}
                        <div className="flip-card-face flip-card-back glass-panel-elevated rounded-3xl p-6 flex flex-col justify-between border border-cyan-400/45">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-cyan-500 font-semibold uppercase tracking-wider">Answer</span>
                            {voice.synthesisSupported && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  voice.speak(activeCard.back);
                                }}
                                className="inline-flex items-center gap-1 text-cyan-400 hover:underline"
                              >
                                <Volume2 className="w-3.5 h-3.5" />
                                Listen
                              </button>
                            )}
                          </div>

                          <div className="my-auto py-4 text-center">
                            <p className="text-sm sm:text-base text-slate-800 dark:text-slate-100 whitespace-pre-wrap leading-relaxed">
                              {activeCard.back}
                            </p>
                          </div>

                          <p className="text-center text-[11px] text-slate-400">
                            Rate recall below to schedule your next spaced-repetition interval
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Controls + Honest SM-2 Rating */}
                    <div className="glass-panel-subtle rounded-3xl p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setIsFlipped(false);
                            setFcIndex((prev) => (prev - 1 + filteredFlashcards.length) % filteredFlashcards.length);
                          }}
                          className="px-3.5 py-1.5 rounded-full glass-panel-subtle text-xs font-medium inline-flex items-center gap-1"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                          Prev
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsFlipped((f) => !f)}
                          className="px-5 py-1.5 rounded-full btn-cosmic-primary text-xs font-semibold"
                        >
                          {isFlipped ? 'Show Front' : 'Flip Card'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setIsFlipped(false);
                            setFcIndex((prev) => (prev + 1) % filteredFlashcards.length);
                          }}
                          className="px-3.5 py-1.5 rounded-full glass-panel-subtle text-xs font-medium inline-flex items-center gap-1"
                        >
                          Next
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {isFlipped && (
                        <div className="pt-2 border-t border-slate-200/70 dark:border-white/10 space-y-2">
                          <p className="text-[11px] text-center text-slate-500 dark:text-slate-400">
                            SM-2 Spaced-Repetition Recall Rating
                          </p>
                          <div className="grid grid-cols-4 gap-2">
                            {(
                              [
                                { id: 'again', label: 'Again (1d)', cls: 'border-rose-500/40 text-rose-500' },
                                { id: 'low', label: 'Hard', cls: 'border-amber-500/40 text-amber-500' },
                                { id: 'medium', label: 'Good', cls: 'border-cyan-500/40 text-cyan-400' },
                                { id: 'high', label: 'Easy', cls: 'border-emerald-500/40 text-emerald-400' },
                              ] as const
                            ).map((btn) => (
                              <button
                                key={btn.id}
                                type="button"
                                disabled={ratingBusy}
                                onClick={() => handleRateFlashcard(btn.id)}
                                className={`py-2 rounded-xl border glass-panel-subtle text-xs font-semibold hover:bg-white/10 ${btn.cls}`}
                              >
                                {btn.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Deck Card List */}
              <div className="lg:col-span-5 glass-panel glass-panel-glow rounded-3xl p-5 space-y-3 max-h-[520px] overflow-y-auto">
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  Cards in Queue ({filteredFlashcards.length})
                </h3>
                {filteredFlashcards.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
                    No cards in this view.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {filteredFlashcards.map((card, idx) => (
                      <div
                        key={card.id}
                        className={`p-3 rounded-2xl border transition-all ${
                          activeCard?.id === card.id
                            ? 'glass-panel-elevated border-cyan-400/55'
                            : 'glass-panel-subtle border-transparent hover:border-violet-400/30'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setFcIndex(idx);
                              setIsFlipped(false);
                            }}
                            className="text-left min-w-0 flex-1"
                          >
                            <p className="text-xs font-semibold text-slate-900 dark:text-white line-clamp-2">
                              {card.front}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                              {card.deckTitle} · {card.difficultyLabel} · Due {card.dueDate}
                            </p>
                          </button>
                          <div className="flex items-center gap-1 shrink-0">
                            <select
                              value={card.difficultyLabel}
                              onChange={(e) =>
                                updateItem('flashcards', card.id, {
                                  difficultyLabel: e.target.value as FlashcardDifficultyLabel,
                                })
                              }
                              aria-label="Update card difficulty"
                              className="px-1.5 py-0.5 rounded-lg bg-white/60 dark:bg-slate-950/60 text-[10px] border border-slate-200 dark:border-white/10"
                            >
                              <option value="easy">Easy</option>
                              <option value="medium">Medium</option>
                              <option value="difficult">Difficult</option>
                            </select>
                            <button
                              type="button"
                              onClick={() => deleteItem('flashcards', card.id)}
                              aria-label="Delete flashcard"
                              className="p-1 text-slate-400 hover:text-rose-500"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="glass-panel glass-panel-glow rounded-3xl p-6">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-4">
            Revision Session History
          </h2>
          {revisionRecords.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
              No revision sessions logged yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-200/70 dark:divide-white/10">
              {revisionRecords.map((rec) => (
                <div key={rec.id} className="py-3 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-slate-900 dark:text-white">{rec.itemTitle}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {rec.category} · {rec.confidence} confidence · {rec.revisedDate}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteItem('revisionRecords', rec.id)}
                    aria-label="Delete revision record"
                    className="p-1.5 text-slate-400 hover:text-rose-500"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

