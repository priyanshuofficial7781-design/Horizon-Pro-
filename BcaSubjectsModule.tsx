import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  CheckCircle2,
  GraduationCap,
  Minus,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { useHorizon } from '../context/HorizonContext';
import {
  BCA_SEMESTER_SUBJECTS,
  BCA_SEMESTERS,
  BcaSubjectTemplate,
} from '../data/roadmaps';
import { ProgressStatus } from '../types/horizon';
import { generateDocId, sanitizeHttpUrl } from '../lib/validators';
import { AnimatePresence, motion } from 'framer-motion';
import { AnimatedProgressRing, HORIZON_EASE } from '../components/ui/HorizonMotion';

export const BcaSubjectsModule: React.FC = () => {
  const { user, profile, preferences, courses, courseProgress, createItem, updateItem, deleteItem, pushToast } =
    useHorizon();

  const initialSem = useMemo(() => {
    const sem = profile?.semester;
    if (sem && (BCA_SEMESTERS as readonly string[]).includes(sem)) return sem;
    return 'All Semesters';
  }, [profile?.semester]);

  const [selectedSem, setSelectedSem] = useState<string>(initialSem);
  const [showAddForm, setShowAddForm] = useState(false);
  const [subjTitle, setSubjTitle] = useState('');
  const [subjSem, setSubjSem] = useState<string>(BCA_SEMESTERS[0]);
  const [subjLectures, setSubjLectures] = useState('12');
  const [subjUrl, setSubjUrl] = useState('');
  const [activeNoteKey, setActiveNoteKey] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  const progressByKey = useMemo(() => {
    const map = new Map<string, (typeof courseProgress)[number]>();
    courseProgress.forEach((p) => map.set(p.topicKey, p));
    return map;
  }, [courseProgress]);

  const filteredTemplates = useMemo(() => {
    if (selectedSem === 'All Semesters') return BCA_SEMESTER_SUBJECTS;
    return BCA_SEMESTER_SUBJECTS.filter((s) => s.semester === selectedSem);
  }, [selectedSem]);

  const customBcaCourses = useMemo(() => {
    return courses.filter((c) => {
      if (c.category !== 'BCA Subjects') return false;
      if (selectedSem !== 'All Semesters' && c.provider !== selectedSem) return false;
      return true;
    });
  }, [courses, selectedSem]);

  const bcaStats = useMemo(() => {
    const allCustom = courses.filter((c) => c.category === 'BCA Subjects');
    const totalLectures =
      BCA_SEMESTER_SUBJECTS.reduce((sum, s) => sum + s.totalLectures, 0) +
      allCustom.reduce((sum, c) => sum + c.totalLectures, 0);
    const doneLectures =
      BCA_SEMESTER_SUBJECTS.reduce(
        (sum, s) => sum + (progressByKey.get(s.topicKey)?.completedLectures ?? 0),
        0
      ) + allCustom.reduce((sum, c) => sum + c.completedLectures, 0);
    const pct = totalLectures > 0 && doneLectures > 0 ? Math.round((doneLectures / totalLectures) * 100) : 0;
    const completedSubjects =
      BCA_SEMESTER_SUBJECTS.filter((s) => progressByKey.get(s.topicKey)?.status === 'completed').length +
      allCustom.filter((c) => c.status === 'completed').length;
    return {
      totalLectures,
      doneLectures,
      pct,
      completedSubjects,
      totalSubjects: BCA_SEMESTER_SUBJECTS.length + allCustom.length,
    };
  }, [courses, progressByKey]);

  const upsertSubjectProgress = async (
    tpl: BcaSubjectTemplate,
    patch: Partial<{
      completedLectures: number;
      bookmarked: boolean;
      needsRevision: boolean;
      notes: string;
    }>
  ) => {
    if (!user) return;
    const existing = progressByKey.get(tpl.topicKey);
    const docId = `${user.uid}_${tpl.topicKey}`;

    if (!existing) {
      const completed = Math.max(0, Math.min(tpl.totalLectures, patch.completedLectures ?? 0));
      const status: ProgressStatus =
        completed >= tpl.totalLectures ? 'completed' : completed > 0 ? 'in_progress' : 'not_started';
      await createItem('courseProgress', docId, {
        topicKey: tpl.topicKey,
        category: 'BCA Subjects',
        title: `${tpl.code}: ${tpl.title}`,
        status,
        completedLectures: completed,
        totalLectures: tpl.totalLectures,
        bookmarked: patch.bookmarked ?? false,
        needsRevision: patch.needsRevision ?? false,
        notes: (patch.notes ?? '').slice(0, 1000),
      });
    } else {
      const completed = Math.max(
        0,
        Math.min(existing.totalLectures, patch.completedLectures ?? existing.completedLectures)
      );
      const status: ProgressStatus =
        completed >= existing.totalLectures ? 'completed' : completed > 0 ? 'in_progress' : 'not_started';
      await updateItem('courseProgress', existing.id, {
        completedLectures: completed,
        status,
        bookmarked: patch.bookmarked ?? existing.bookmarked,
        needsRevision: patch.needsRevision ?? existing.needsRevision,
        notes: (patch.notes ?? existing.notes ?? '').slice(0, 1000),
      });
    }
  };

  const handleAddCustomSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjTitle.trim()) return;
    const total = Math.max(1, Math.min(200, Math.round(Number(subjLectures) || 12)));
    const safeUrl = sanitizeHttpUrl(subjUrl);
    if (subjUrl.trim() && !safeUrl) {
      pushToast('Please enter a valid http/https syllabus link.', 'error');
      return;
    }
    const ok = await createItem('courses', generateDocId('bca'), {
      title: subjTitle.trim().slice(0, 140),
      category: 'BCA Subjects',
      provider: subjSem,
      totalLectures: total,
      completedLectures: 0,
      status: 'not_started',
      resourceUrl: safeUrl,
      notes: '',
      bookmarked: false,
    });
    if (ok) {
      setSubjTitle('');
      setSubjUrl('');
      setShowAddForm(false);
      pushToast('BCA subject added to semester workspace.', 'success');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="glass-panel glass-panel-glow rounded-3xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full glass-panel-subtle text-xs text-cyan-600 dark:text-cyan-300 font-medium">
            <GraduationCap className="w-3.5 h-3.5" />
            <span>BCA Semester Workspace</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            BCA Subjects
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Organize semester syllabi from 1st to 6th Semester, track unit lectures, and keep exam revision notes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="glass-panel-subtle rounded-2xl px-4 py-2.5 flex items-center gap-3">
            <AnimatedProgressRing
              percent={bcaStats.pct}
              size={40}
              strokeWidth={4}
              color="#38BDF8"
              reducedMotion={preferences.reducedMotion}
            />
            <div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Overall BCA Progress</p>
              <p className="font-mono-num text-base font-bold text-slate-900 dark:text-white">
                {bcaStats.pct}% <span className="text-xs font-normal text-slate-400">({bcaStats.completedSubjects}/{bcaStats.totalSubjects} subjects)</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowAddForm((s) => !s)}
            className="btn-cosmic-primary inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-sm font-medium whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Add Subject
          </button>
        </div>
      </div>

      {/* Add Custom BCA Subject Form */}
      <AnimatePresence>
        {showAddForm && (
          <motion.form
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22, ease: HORIZON_EASE }}
            onSubmit={handleAddCustomSubject}
            className="glass-panel-elevated rounded-3xl p-5 space-y-4"
          >
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Add Custom University Subject
            </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              value={subjTitle}
              onChange={(e) => setSubjTitle(e.target.value)}
              placeholder="Subject title (e.g., BCA-304 Numerical Methods)"
              maxLength={140}
              required
              className="sm:col-span-2 px-3.5 py-2.5 rounded-xl bg-white/70 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-sm"
            />
            <select
              value={subjSem}
              onChange={(e) => setSubjSem(e.target.value)}
              aria-label="Select semester"
              className="px-3.5 py-2.5 rounded-xl bg-white/70 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-sm"
            >
              {BCA_SEMESTERS.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              max={200}
              value={subjLectures}
              onChange={(e) => setSubjLectures(e.target.value)}
              placeholder="Total units/lectures"
              className="px-3.5 py-2.5 rounded-xl bg-white/70 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-sm font-mono-num"
            />
            <input
              type="url"
              value={subjUrl}
              onChange={(e) => setSubjUrl(e.target.value)}
              placeholder="Syllabus or Drive resource URL (optional)"
              maxLength={300}
              className="sm:col-span-3 px-3.5 py-2.5 rounded-xl bg-white/70 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-sm"
            />
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="btn-cosmic-primary px-4 py-2.5 rounded-xl text-sm font-medium"
              >
                Save Subject
              </button>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-3 py-2.5 rounded-xl text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white"
              >
                Cancel
              </button>
            </div>
          </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Semester Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {(['All Semesters', ...BCA_SEMESTERS] as const).map((sem) => (
          <button
            key={sem}
            type="button"
            onClick={() => setSelectedSem(sem)}
            className={`px-3.5 py-2 rounded-full text-xs font-medium transition-all whitespace-nowrap ${
              selectedSem === sem
                ? 'btn-cosmic-primary'
                : 'glass-panel-subtle text-slate-700 dark:text-slate-300 hover:border-violet-400/50'
            }`}
          >
            {sem}
          </button>
        ))}
      </div>

      {/* Custom University Subjects */}
      {customBcaCourses.length > 0 && (
        <div className="space-y-3">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Custom Semester Subjects
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {customBcaCourses.map((c) => {
              const pct = c.totalLectures > 0 ? Math.round((c.completedLectures / c.totalLectures) * 100) : 0;
              return (
                <div key={c.id} className="glass-panel glass-panel-glow rounded-3xl p-5 space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs text-cyan-600 dark:text-cyan-400 font-medium">
                        {c.provider || 'Custom Semester'}
                      </p>
                      <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mt-0.5">
                        {c.title}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteItem('courses', c.id)}
                      aria-label="Delete custom subject"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-mono-num text-slate-500 dark:text-slate-400">
                      <span>{c.completedLectures}/{c.totalLectures} units</span>
                      <span>{pct}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                      <div className="h-full rounded-full bg-gradient-to-r from-violet-500 to-cyan-400 transition-all duration-500" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={c.completedLectures <= 0}
                      onClick={() => {
                        const next = Math.max(0, c.completedLectures - 1);
                        updateItem('courses', c.id, {
                          completedLectures: next,
                          status: next === 0 ? 'not_started' : next >= c.totalLectures ? 'completed' : 'in_progress',
                        });
                      }}
                      className="p-1.5 rounded-lg glass-panel-subtle disabled:opacity-40"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={c.completedLectures >= c.totalLectures}
                      onClick={() => {
                        const next = Math.min(c.totalLectures, c.completedLectures + 1);
                        updateItem('courses', c.id, {
                          completedLectures: next,
                          status: next >= c.totalLectures ? 'completed' : 'in_progress',
                        });
                      }}
                      className="p-1.5 rounded-lg glass-panel-subtle disabled:opacity-40"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Semester Curriculum Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredTemplates.map((tpl) => {
          const rec = progressByKey.get(tpl.topicKey);
          const completed = rec?.completedLectures ?? 0;
          const pct = Math.round((completed / tpl.totalLectures) * 100);
          const status = rec?.status ?? 'not_started';
          const editing = activeNoteKey === tpl.topicKey;

          return (
            <div key={tpl.topicKey} className="glass-panel glass-panel-glow rounded-3xl p-5 space-y-4 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium text-cyan-600 dark:text-cyan-400">
                      {tpl.semester} · {tpl.code} · {tpl.credits} Credits
                    </p>
                    <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mt-0.5">
                      {tpl.title}
                    </h3>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => upsertSubjectProgress(tpl, { bookmarked: !rec?.bookmarked })}
                      aria-label="Bookmark subject"
                      className={`p-1.5 rounded-lg ${rec?.bookmarked ? 'text-amber-400' : 'text-slate-400 hover:text-amber-400'}`}
                    >
                      <Bookmark className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => upsertSubjectProgress(tpl, { needsRevision: !rec?.needsRevision })}
                      aria-label="Mark for exam revision"
                      className={`p-1.5 rounded-lg ${rec?.needsRevision ? 'text-cyan-400' : 'text-slate-400 hover:text-cyan-400'}`}
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {tpl.summary}
                </p>
              </div>

              <div className="space-y-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-mono-num text-slate-500 dark:text-slate-400">
                    <span>
                      {completed}/{tpl.totalLectures} units ·{' '}
                      {status === 'completed' ? 'Completed' : status === 'in_progress' ? 'Studying' : 'Not Started'}
                    </span>
                    <span>{pct}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-violet-500 to-cyan-400 transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={completed <= 0}
                      onClick={() => upsertSubjectProgress(tpl, { completedLectures: completed - 1 })}
                      aria-label="Decrease completed units"
                      className="p-1.5 rounded-lg glass-panel-subtle disabled:opacity-40"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={completed >= tpl.totalLectures}
                      onClick={() => upsertSubjectProgress(tpl, { completedLectures: completed + 1 })}
                      aria-label="Increase completed units"
                      className="p-1.5 rounded-lg glass-panel-subtle disabled:opacity-40"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        upsertSubjectProgress(tpl, {
                          completedLectures: completed >= tpl.totalLectures ? 0 : tpl.totalLectures,
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium glass-panel-subtle hover:border-violet-400/50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      {completed >= tpl.totalLectures ? 'Reset' : 'Complete'}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (editing) {
                        setActiveNoteKey(null);
                      } else {
                        setActiveNoteKey(tpl.topicKey);
                        setNoteDraft(rec?.notes || '');
                      }
                    }}
                    className="inline-flex items-center gap-1 text-xs text-slate-600 dark:text-slate-300 hover:text-cyan-400"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    {rec?.notes ? 'Notes' : 'Add Note'}
                  </button>
                </div>

                {editing && (
                  <div className="pt-2 border-t border-slate-200/70 dark:border-white/10 space-y-2">
                    <textarea
                      rows={3}
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      placeholder="Important questions, viva notes, unit formulas..."
                      maxLength={1000}
                      className="w-full px-3 py-2 rounded-xl bg-white/70 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-xs"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveNoteKey(null)}
                        className="px-2.5 py-1 rounded-lg text-xs text-slate-500"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await upsertSubjectProgress(tpl, { notes: noteDraft });
                          setActiveNoteKey(null);
                          pushToast('Subject note saved.', 'success');
                        }}
                        className="px-3 py-1 rounded-lg btn-cosmic-primary text-xs font-medium"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
