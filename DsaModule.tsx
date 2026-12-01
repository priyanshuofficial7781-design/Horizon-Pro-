import React, { useMemo, useState } from 'react';
import { CheckCircle2, Code2, ExternalLink, Plus, RotateCcw, Search, Trash2 } from 'lucide-react';
import { useHorizon } from '../context/HorizonContext';
import { DSA_ROADMAP_TOPICS } from '../data/roadmaps';
import { DsaDifficulty, DsaProblem, DsaStatus } from '../types/horizon';
import { generateDocId, getTodayIsoDate, sanitizeHttpUrl } from '../lib/validators';
import { AnimatedCounter } from '../components/ui/HorizonMotion';

export const DsaModule: React.FC = () => {
  const { dsaProblems, preferences, createItem, updateItem, deleteItem, pushToast } = useHorizon();

  const [activeTab, setActiveTab] = useState<'roadmap' | 'problems' | 'revision'>('roadmap');
  const [selectedTopic, setSelectedTopic] = useState<string>('All');
  const [difficultyFilter, setDifficultyFilter] = useState<'All' | DsaDifficulty>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | DsaStatus>('All');
  const [search, setSearch] = useState('');

  // Form
  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState(DSA_ROADMAP_TOPICS[0].topic);
  const [difficulty, setDifficulty] = useState<DsaDifficulty>('Easy');
  const [status, setStatus] = useState<DsaStatus>('solved');
  const [platform, setPlatform] = useState('LeetCode');
  const [problemUrl, setProblemUrl] = useState('');
  const [timeComplexity, setTimeComplexity] = useState('');
  const [spaceComplexity, setSpaceComplexity] = useState('');
  const [notes, setNotes] = useState('');
  const [expandedProblemId, setExpandedProblemId] = useState<string | null>(null);

  const stats = useMemo(() => {
    const solved = dsaProblems.filter((p) => p.status === 'solved');
    return {
      total: dsaProblems.length,
      solvedCount: solved.length,
      easy: solved.filter((p) => p.difficulty === 'Easy').length,
      medium: solved.filter((p) => p.difficulty === 'Medium').length,
      hard: solved.filter((p) => p.difficulty === 'Hard').length,
      revisitCount: dsaProblems.filter((p) => p.needsRevision || p.status === 'revisit').length,
    };
  }, [dsaProblems]);

  const filteredProblems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dsaProblems.filter((p) => {
      if (activeTab === 'revision' && !p.needsRevision && p.status !== 'revisit') return false;
      if (selectedTopic !== 'All' && p.topic !== selectedTopic) return false;
      if (difficultyFilter !== 'All' && p.difficulty !== difficultyFilter) return false;
      if (statusFilter !== 'All' && p.status !== statusFilter) return false;
      if (q && !p.title.toLowerCase().includes(q) && !p.topic.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [activeTab, difficultyFilter, dsaProblems, search, selectedTopic, statusFilter]);

  const handleAddProblem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const safeUrl = sanitizeHttpUrl(problemUrl);
    if (problemUrl.trim() && !safeUrl) {
      pushToast('Please enter a valid http/https problem URL.', 'error');
      return;
    }
    const ok = await createItem('dsaProblems', generateDocId('dsa'), {
      title: title.trim().slice(0, 140),
      topic,
      difficulty,
      status,
      platform: platform.trim().slice(0, 40),
      problemUrl: safeUrl,
      timeComplexity: timeComplexity.trim().slice(0, 40),
      spaceComplexity: spaceComplexity.trim().slice(0, 40),
      notes: notes.trim().slice(0, 1500),
      needsRevision: status === 'revisit',
      solvedDate: status === 'solved' ? getTodayIsoDate() : '',
    });
    if (ok) {
      setTitle('');
      setProblemUrl('');
      setTimeComplexity('');
      setSpaceComplexity('');
      setNotes('');
      pushToast('Problem logged in DSA tracker.', 'success');
    }
  };

  const cycleProblemStatus = async (p: DsaProblem) => {
    const order: DsaStatus[] = ['unsolved', 'revisit', 'solved'];
    const next = order[(order.indexOf(p.status) + 1) % order.length];
    await updateItem('dsaProblems', p.id, {
      status: next,
      needsRevision: next === 'revisit' ? true : p.needsRevision,
      solvedDate: next === 'solved' ? getTodayIsoDate() : '',
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            DSA &amp; Coding Center
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Master 12 core algorithmic topics and log verified practice problems.
          </p>
        </div>

        <div className="inline-flex p-1 rounded-full glass-panel-subtle self-start">
          {(
            [
              { id: 'roadmap', label: 'Roadmap' },
              { id: 'problems', label: 'Problems' },
              { id: 'revision', label: `Revision (${stats.revisitCount})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-4 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all ${
                activeTab === t.id ? 'btn-cosmic-primary' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Zero-Start Analytics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="glass-panel glass-panel-glow rounded-3xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Problems Solved</p>
          <p className="font-mono-num text-2xl font-bold text-slate-900 dark:text-white mt-1">
            <AnimatedCounter value={stats.solvedCount} reducedMotion={preferences.reducedMotion} />{' '}
            <span className="text-xs font-normal text-slate-400">/ {stats.total}</span>
          </p>
        </div>
        <div className="glass-panel glass-panel-glow rounded-3xl p-4">
          <p className="text-xs text-emerald-600 dark:text-emerald-400">Easy Solved</p>
          <p className="font-mono-num text-2xl font-bold text-slate-900 dark:text-white mt-1">
            <AnimatedCounter value={stats.easy} reducedMotion={preferences.reducedMotion} />
          </p>
        </div>
        <div className="glass-panel glass-panel-glow rounded-3xl p-4">
          <p className="text-xs text-amber-600 dark:text-amber-400">Medium Solved</p>
          <p className="font-mono-num text-2xl font-bold text-slate-900 dark:text-white mt-1">
            <AnimatedCounter value={stats.medium} reducedMotion={preferences.reducedMotion} />
          </p>
        </div>
        <div className="glass-panel glass-panel-glow rounded-3xl p-4">
          <p className="text-xs text-rose-600 dark:text-rose-400">Hard Solved</p>
          <p className="font-mono-num text-2xl font-bold text-slate-900 dark:text-white mt-1">
            <AnimatedCounter value={stats.hard} reducedMotion={preferences.reducedMotion} />
          </p>
        </div>
      </div>

      {activeTab === 'roadmap' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {DSA_ROADMAP_TOPICS.map((item) => {
            const topicProblems = dsaProblems.filter((p) => p.topic === item.topic);
            const topicSolved = topicProblems.filter((p) => p.status === 'solved').length;
            const statusLabel =
              topicSolved > 0 && topicSolved === topicProblems.length
                ? 'Mastered'
                : topicProblems.length > 0
                  ? 'Practicing'
                  : 'Not Started';

            return (
              <div key={item.topic} className="glass-panel glass-panel-glow rounded-3xl p-5 space-y-3 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono-num text-violet-600 dark:text-cyan-400">
                      Topic {String(item.order).padStart(2, '0')}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">{statusLabel}</span>
                  </div>
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                    {item.topic}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{item.summary}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Patterns: {item.keyPatterns.join(' · ')}
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-200/70 dark:border-white/10 flex items-center justify-between">
                  <span className="font-mono-num text-xs text-slate-500 dark:text-slate-400">
                    {topicSolved} / {topicProblems.length} solved
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setTopic(item.topic);
                      setSelectedTopic(item.topic);
                      setActiveTab('problems');
                    }}
                    className="text-xs font-medium text-violet-600 dark:text-violet-400 hover:underline"
                  >
                    Log Problem
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {activeTab !== 'roadmap' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Add Problem Form */}
          <form onSubmit={handleAddProblem} className="lg:col-span-4 glass-panel glass-panel-glow rounded-3xl p-5 space-y-3.5 h-fit">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Code2 className="w-4 h-4 text-violet-500" />
              Record DSA Problem
            </h2>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Problem name (e.g., Two Sum)"
              maxLength={140}
              required
              className="w-full px-3.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm"
            />
            <select
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              aria-label="DSA topic"
              className="w-full px-3.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm"
            >
              {DSA_ROADMAP_TOPICS.map((t) => (
                <option key={t.topic} value={t.topic}>{t.topic}</option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as DsaDifficulty)}
                aria-label="Difficulty"
                className="px-3 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm"
              >
                <option value="Easy">Easy</option>
                <option value="Medium">Medium</option>
                <option value="Hard">Hard</option>
              </select>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as DsaStatus)}
                aria-label="Solve status"
                className="px-3 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm"
              >
                <option value="solved">Solved</option>
                <option value="revisit">Needs Revisit</option>
                <option value="unsolved">Unsolved</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                placeholder="Platform"
                maxLength={40}
                className="px-3 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
              />
              <input
                type="url"
                value={problemUrl}
                onChange={(e) => setProblemUrl(e.target.value)}
                placeholder="URL (https://...)"
                maxLength={300}
                className="px-3 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                value={timeComplexity}
                onChange={(e) => setTimeComplexity(e.target.value)}
                placeholder="Time e.g. O(n)"
                maxLength={40}
                className="px-3 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs font-mono-num"
              />
              <input
                type="text"
                value={spaceComplexity}
                onChange={(e) => setSpaceComplexity(e.target.value)}
                placeholder="Space e.g. O(1)"
                maxLength={40}
                className="px-3 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs font-mono-num"
              />
            </div>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Approach, edge cases, or mistakes to remember..."
              maxLength={1500}
              className="w-full px-3.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
            />
            <button
              type="submit"
              className="btn-cosmic-primary w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full text-sm font-medium"
            >
              <Plus className="w-4 h-4" />
              Save Problem
            </button>
          </form>

          {/* Problem List */}
          <div className="lg:col-span-8 glass-panel glass-panel-glow rounded-3xl p-5 space-y-4">
            <div className="flex flex-wrap gap-2">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search problems..."
                  className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
                />
              </div>
              <select
                value={selectedTopic}
                onChange={(e) => setSelectedTopic(e.target.value)}
                aria-label="Filter by topic"
                className="px-2.5 py-1.5 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
              >
                <option value="All">All Topics</option>
                {DSA_ROADMAP_TOPICS.map((t) => (
                  <option key={t.topic} value={t.topic}>{t.topic}</option>
                ))}
              </select>
              <select
                value={difficultyFilter}
                onChange={(e) => setDifficultyFilter(e.target.value as 'All' | DsaDifficulty)}
                aria-label="Filter by difficulty"
                className="px-2.5 py-1.5 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
              >
                <option value="All">All Difficulties</option>
                <option value="Easy">Easy</option>
                <option value="Medium">Medium</option>
                <option value="Hard">Hard</option>
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'All' | DsaStatus)}
                aria-label="Filter by solve status"
                className="px-2.5 py-1.5 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
              >
                <option value="All">All Status</option>
                <option value="solved">Solved</option>
                <option value="revisit">Revisit</option>
                <option value="unsolved">Unsolved</option>
              </select>
            </div>

            {filteredProblems.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                No problems logged here yet. Record a problem you genuinely attempted or solved.
              </div>
            ) : (
              <div className="divide-y divide-slate-200/70 dark:divide-white/10">
                {filteredProblems.map((p) => (
                  <div key={p.id} className="py-3 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => cycleProblemStatus(p)}
                            className={`text-xs font-medium ${
                              p.status === 'solved'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : p.status === 'revisit'
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-slate-500'
                            }`}
                          >
                            <CheckCircle2 className="w-4 h-4 inline mr-1" />
                            {p.status}
                          </button>
                          <span className="text-sm font-medium text-slate-900 dark:text-white truncate">
                            {p.title}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                          {p.topic} · {p.difficulty}
                          {p.platform ? ` · ${p.platform}` : ''}
                          {p.timeComplexity ? ` · Time ${p.timeComplexity}` : ''}
                          {p.spaceComplexity ? ` · Space ${p.spaceComplexity}` : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {p.problemUrl && (
                          <a
                            href={p.problemUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label="Open problem link"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-violet-500"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => updateItem('dsaProblems', p.id, { needsRevision: !p.needsRevision })}
                          aria-label="Toggle revision list"
                          className={`p-1.5 rounded-lg ${p.needsRevision ? 'text-cyan-400' : 'text-slate-400 hover:text-cyan-400'}`}
                        >
                          <RotateCcw className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setExpandedProblemId(expandedProblemId === p.id ? null : p.id)}
                          className="px-2 py-1 rounded-lg text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white"
                        >
                          {expandedProblemId === p.id ? 'Hide' : 'Notes'}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteItem('dsaProblems', p.id)}
                          aria-label="Delete problem"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {expandedProblemId === p.id && (
                      <div className="p-3 rounded-xl glass-panel-subtle text-xs text-slate-700 dark:text-slate-200 whitespace-pre-wrap">
                        {p.notes || 'No notes saved for this problem.'}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
