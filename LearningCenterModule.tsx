import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  Minus,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { useHorizon } from '../context/HorizonContext';
import { LEARNING_CATEGORIES, LEARNING_ROADMAP_TEMPLATES, LearningTopicTemplate } from '../data/roadmaps';
import { ProgressStatus } from '../types/horizon';
import { generateDocId, sanitizeHttpUrl } from '../lib/validators';
import { AnimatePresence, motion } from 'framer-motion';
import { AnimatedProgressRing, HORIZON_EASE } from '../components/ui/HorizonMotion';

export const LearningCenterModule: React.FC = () => {
  const { user, courses, courseProgress, preferences, createItem, updateItem, deleteItem, pushToast } = useHorizon();

  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [viewFilter, setViewFilter] = useState<'all' | 'bookmarked' | 'revision'>('all');
  const [activeNotesTopicKey, setActiveNotesTopicKey] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState('');

  // Custom course form
  const [showAddCourse, setShowAddCourse] = useState(false);
  const [courseTitle, setCourseTitle] = useState('');
  const [courseCategory, setCourseCategory] = useState<string>(LEARNING_CATEGORIES[0]);
  const [courseProvider, setCourseProvider] = useState('');
  const [courseLectures, setCourseLectures] = useState('12');
  const [courseUrl, setCourseUrl] = useState('');

  const progressByKey = useMemo(() => {
    const map = new Map<string, (typeof courseProgress)[number]>();
    courseProgress.forEach((p) => map.set(p.topicKey, p));
    return map;
  }, [courseProgress]);

  const filteredTemplates = useMemo(() => {
    return LEARNING_ROADMAP_TEMPLATES.filter((t) => {
      if (selectedCategory !== 'All' && t.category !== selectedCategory) return false;
      const rec = progressByKey.get(t.topicKey);
      if (viewFilter === 'bookmarked' && !rec?.bookmarked) return false;
      if (viewFilter === 'revision' && !rec?.needsRevision) return false;
      return true;
    });
  }, [progressByKey, selectedCategory, viewFilter]);

  const filteredCustomCourses = useMemo(() => {
    return courses.filter((c) => {
      if (selectedCategory !== 'All' && c.category !== selectedCategory) return false;
      if (viewFilter === 'bookmarked' && !c.bookmarked) return false;
      return true;
    });
  }, [courses, selectedCategory, viewFilter]);

  const upsertTemplateProgress = async (
    tpl: LearningTopicTemplate,
    patch: Partial<{
      completedLectures: number;
      status: ProgressStatus;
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
        patch.status ??
        (completed >= tpl.totalLectures ? 'completed' : completed > 0 ? 'in_progress' : 'not_started');

      await createItem('courseProgress', docId, {
        topicKey: tpl.topicKey,
        category: tpl.category,
        title: tpl.title,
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
        patch.status ??
        (completed >= existing.totalLectures ? 'completed' : completed > 0 ? 'in_progress' : 'not_started');

      await updateItem('courseProgress', existing.id, {
        completedLectures: completed,
        status,
        bookmarked: patch.bookmarked ?? existing.bookmarked,
        needsRevision: patch.needsRevision ?? existing.needsRevision,
        notes: (patch.notes ?? existing.notes ?? '').slice(0, 1000),
      });
    }
  };

  const handleAddCustomCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseTitle.trim()) return;
    const total = Math.max(1, Math.min(1000, Math.round(Number(courseLectures) || 1)));
    const safeUrl = sanitizeHttpUrl(courseUrl);
    if (courseUrl.trim() && !safeUrl) {
      pushToast('Please enter a valid http/https resource URL.', 'error');
      return;
    }
    const ok = await createItem('courses', generateDocId('crs'), {
      title: courseTitle.trim().slice(0, 140),
      category: courseCategory,
      provider: courseProvider.trim().slice(0, 80),
      totalLectures: total,
      completedLectures: 0,
      status: 'not_started',
      resourceUrl: safeUrl,
      notes: '',
      bookmarked: false,
    });
    if (ok) {
      setCourseTitle('');
      setCourseProvider('');
      setCourseUrl('');
      setShowAddCourse(false);
      pushToast('Course added to Learning Center.', 'success');
    }
  };

  const trackStats = useMemo(() => {
    const totalLectures =
      LEARNING_ROADMAP_TEMPLATES.reduce((a, b) => a + b.totalLectures, 0) +
      courses.reduce((a, b) => a + b.totalLectures, 0);
    const doneLectures =
      courseProgress.reduce((a, b) => a + b.completedLectures, 0) +
      courses.reduce((a, b) => a + b.completedLectures, 0);
    const pct = totalLectures > 0 && doneLectures > 0 ? Math.round((doneLectures / totalLectures) * 100) : 0;
    return { totalLectures, doneLectures, pct };
  }, [courseProgress, courses]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            Learning Center
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Track lectures, notes, bookmarks, and revision across core technical paths.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="glass-panel-subtle px-3.5 py-1.5 rounded-full text-xs font-mono-num flex items-center gap-2.5">
            <AnimatedProgressRing
              percent={trackStats.pct}
              size={28}
              strokeWidth={3.5}
              color="#38BDF8"
              reducedMotion={preferences.reducedMotion}
            />
            <span>{trackStats.doneLectures}/{trackStats.totalLectures} lectures · {trackStats.pct}%</span>
          </div>
          <button
            type="button"
            onClick={() => setShowAddCourse((s) => !s)}
            className="btn-cosmic-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Add Course
          </button>
        </div>
      </div>

      {/* Add Custom Course Form */}
      <AnimatePresence>
        {showAddCourse && (
          <motion.form
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22, ease: HORIZON_EASE }}
            onSubmit={handleAddCustomCourse}
            className="glass-panel-elevated glass-panel-glow rounded-3xl p-5 space-y-4"
          >
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Add Custom Course
            </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              value={courseTitle}
              onChange={(e) => setCourseTitle(e.target.value)}
              placeholder="Course title"
              maxLength={140}
              required
              className="sm:col-span-2 px-3.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm"
            />
            <select
              value={courseCategory}
              onChange={(e) => setCourseCategory(e.target.value)}
              aria-label="Course category"
              className="px-3.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm"
            >
              {LEARNING_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              max={1000}
              value={courseLectures}
              onChange={(e) => setCourseLectures(e.target.value)}
              placeholder="Total lectures"
              className="px-3.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm font-mono-num"
            />
            <input
              type="text"
              value={courseProvider}
              onChange={(e) => setCourseProvider(e.target.value)}
              placeholder="Provider / University (optional)"
              maxLength={80}
              className="px-3.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm"
            />
            <input
              type="url"
              value={courseUrl}
              onChange={(e) => setCourseUrl(e.target.value)}
              placeholder="Resource link (https://...)"
              maxLength={300}
              className="sm:col-span-2 px-3.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm"
            />
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-medium"
              >
                Save Course
              </button>
              <button
                type="button"
                onClick={() => setShowAddCourse(false)}
                className="px-3 py-2 rounded-xl text-sm text-slate-500 hover:text-slate-900 dark:hover:text-white"
              >
                Cancel
              </button>
            </div>
          </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Category & View Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(['All', ...LEARNING_CATEGORIES] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all whitespace-nowrap ${
                selectedCategory === cat
                  ? 'btn-cosmic-primary'
                  : 'glass-panel-subtle text-slate-700 dark:text-slate-300 hover:border-violet-400/50'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="inline-flex p-1 rounded-full glass-panel-subtle self-start">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'bookmarked', label: 'Bookmarked' },
              { id: 'revision', label: 'Needs Revision' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setViewFilter(f.id)}
              className={`px-3.5 py-1 rounded-full text-xs font-medium transition-all ${
                viewFilter === f.id ? 'btn-cosmic-primary' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Custom User Courses */}
      {filteredCustomCourses.length > 0 && (
        <div className="space-y-3">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            My Custom Courses
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredCustomCourses.map((c) => {
              const pct = c.totalLectures > 0 ? Math.round((c.completedLectures / c.totalLectures) * 100) : 0;
              return (
                <div key={c.id} className="glass-panel glass-panel-glow rounded-3xl p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs text-violet-600 dark:text-cyan-400 font-medium">
                        {c.category} {c.provider ? `· ${c.provider}` : ''}
                      </p>
                      <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mt-0.5">
                        {c.title}
                      </h3>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => updateItem('courses', c.id, { bookmarked: !c.bookmarked })}
                        aria-label="Toggle course bookmark"
                        className={`p-1.5 rounded-lg ${c.bookmarked ? 'text-amber-400' : 'text-slate-400 hover:text-amber-400'}`}
                      >
                        <Bookmark className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteItem('courses', c.id)}
                        aria-label="Delete course"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-mono-num text-slate-500 dark:text-slate-400">
                      <span>{c.completedLectures} / {c.totalLectures} lectures</span>
                      <span>{pct}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                      <div className="h-full rounded-full bg-gradient-to-r from-violet-500 to-cyan-400 transition-all duration-500" style={{ width: `${pct}%` }} />
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1">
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
                        aria-label="Decrement completed lectures"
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
                        aria-label="Increment completed lectures"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {c.resourceUrl && (
                      <a
                        href={c.resourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-violet-600 dark:text-violet-400 hover:underline"
                      >
                        Resource <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Structured Curriculum Modules */}
      <div className="space-y-3">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          Structured Learning Paths
        </h2>
        {filteredTemplates.length === 0 ? (
          <div className="glass-panel rounded-2xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            No modules match the active filter.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredTemplates.map((tpl) => {
              const rec = progressByKey.get(tpl.topicKey);
              const completed = rec?.completedLectures ?? 0;
              const pct = Math.round((completed / tpl.totalLectures) * 100);
              const status = rec?.status ?? 'not_started';
              const isEditingNotes = activeNotesTopicKey === tpl.topicKey;

              return (
                <div key={tpl.topicKey} className="glass-panel glass-panel-glow rounded-3xl p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs text-violet-600 dark:text-cyan-400 font-medium">
                        {tpl.category} · {status === 'completed' ? 'Completed' : status === 'in_progress' ? 'In Progress' : 'Not Started'}
                      </p>
                      <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mt-0.5">
                        {tpl.title}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                        {tpl.summary}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => upsertTemplateProgress(tpl, { bookmarked: !rec?.bookmarked })}
                        aria-label="Bookmark module"
                        className={`p-1.5 rounded-lg ${rec?.bookmarked ? 'text-amber-400' : 'text-slate-400 hover:text-amber-400'}`}
                      >
                        <Bookmark className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => upsertTemplateProgress(tpl, { needsRevision: !rec?.needsRevision })}
                        aria-label="Toggle revision marker"
                        title="Mark for revision"
                        className={`p-1.5 rounded-lg ${rec?.needsRevision ? 'text-cyan-400' : 'text-slate-400 hover:text-cyan-400'}`}
                      >
                        <RotateCcw className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-mono-num text-slate-500 dark:text-slate-400">
                      <span>{completed} / {tpl.totalLectures} lectures</span>
                      <span>{pct}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-violet-500 to-cyan-400 transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={completed <= 0}
                        onClick={() => upsertTemplateProgress(tpl, { completedLectures: completed - 1 })}
                        className="p-1.5 rounded-lg glass-panel-subtle disabled:opacity-40"
                        aria-label="Decrease completed lecture"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={completed >= tpl.totalLectures}
                        onClick={() => upsertTemplateProgress(tpl, { completedLectures: completed + 1 })}
                        className="p-1.5 rounded-lg glass-panel-subtle disabled:opacity-40"
                        aria-label="Increase completed lecture"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          upsertTemplateProgress(tpl, {
                            completedLectures: completed >= tpl.totalLectures ? 0 : tpl.totalLectures,
                          })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium glass-panel-subtle hover:border-violet-500/40"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                        {completed >= tpl.totalLectures ? 'Reset' : 'Complete'}
                      </button>
                    </div>

                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          if (isEditingNotes) {
                            setActiveNotesTopicKey(null);
                          } else {
                            setActiveNotesTopicKey(tpl.topicKey);
                            setNotesDraft(rec?.notes || '');
                          }
                        }}
                        className="inline-flex items-center gap-1 text-xs text-slate-600 dark:text-slate-300 hover:text-violet-500"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        {rec?.notes ? 'Edit Note' : 'Add Note'}
                      </button>
                      {tpl.resources[0] && (
                        <a
                          href={tpl.resources[0].url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-violet-600 dark:text-violet-400 hover:underline"
                        >
                          Docs <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>

                  {isEditingNotes && (
                    <div className="pt-2 border-t border-slate-200/70 dark:border-white/10 space-y-2">
                      <textarea
                        rows={3}
                        value={notesDraft}
                        onChange={(e) => setNotesDraft(e.target.value)}
                        placeholder="Write your study notes for this module..."
                        maxLength={1000}
                        className="w-full px-3 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setActiveNotesTopicKey(null)}
                          className="px-3 py-1 rounded-lg text-xs text-slate-500"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await upsertTemplateProgress(tpl, { notes: notesDraft });
                            setActiveNotesTopicKey(null);
                            pushToast('Module note saved.', 'success');
                          }}
                          className="px-3 py-1 rounded-lg bg-violet-600 text-white text-xs font-medium"
                        >
                          Save Note
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
