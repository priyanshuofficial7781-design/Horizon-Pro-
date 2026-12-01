import React, { useMemo, useState } from 'react';
import {
  Bot,
  CheckCircle2,
  Circle,
  ExternalLink,
  FileText,
  FolderGit2,
  GitBranch,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useHorizon } from '../context/HorizonContext';
import { Project, ProjectStatus } from '../types/horizon';
import { generateDocId, getTodayIsoDate, sanitizeHttpUrl } from '../lib/validators';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { AnimatePresence, motion } from 'framer-motion';
import { HORIZON_EASE } from '../components/ui/HorizonMotion';

export const ProjectStudioModule: React.FC = () => {
  const { projects, projectMilestones, createItem, updateItem, deleteItem, pushToast } = useHorizon();

  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Web Development');
  const [techInput, setTechInput] = useState('');
  const [status, setStatus] = useState<ProjectStatus>('planning');
  const [startDate, setStartDate] = useState(getTodayIsoDate());
  const [targetDate, setTargetDate] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [liveUrl, setLiveUrl] = useState('');
  const [notes, setNotes] = useState('');

  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [milestoneTitle, setMilestoneTitle] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);
  const [viewMode, setViewMode] = useState<'workspace' | 'portfolio' | 'ideas'>('workspace');

  const [notesProjectId, setNotesProjectId] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);

  const [aiLoading, setAiLoading] = useState(false);
  const [proposedMilestones, setProposedMilestones] = useState<{ title: string; selected: boolean }[]>([]);
  const [writingPrompt, setWritingPrompt] = useState('Draft a concise README overview and architecture summary');
  const [writingOutput, setWritingOutput] = useState('');
  const [writingLoading, setWritingLoading] = useState(false);

  const selectedProject = useMemo(() => {
    if (selectedProjectId) return projects.find((p) => p.id === selectedProjectId) || projects[0] || null;
    return projects[0] || null;
  }, [projects, selectedProjectId]);

  if (selectedProject && notesProjectId !== selectedProject.id) {
    setNotesProjectId(selectedProject.id);
    setNotesDraft(selectedProject.notes || '');
    setProposedMilestones([]);
    setWritingOutput('');
  }

  const milestonesForProject = useMemo(() => {
    if (!selectedProject) return [];
    return projectMilestones.filter((m) => m.projectId === selectedProject.id);
  }, [projectMilestones, selectedProject]);

  const getProjectProgress = (projectId: string, projectStatus: ProjectStatus) => {
    const ms = projectMilestones.filter((m) => m.projectId === projectId);
    if (ms.length === 0) return projectStatus === 'completed' ? 100 : 0;
    const done = ms.filter((m) => m.completed).length;
    return Math.round((done / ms.length) * 100);
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const safeGit = sanitizeHttpUrl(githubUrl);
    const safeLive = sanitizeHttpUrl(liveUrl);
    if ((githubUrl.trim() && !safeGit) || (liveUrl.trim() && !safeLive)) {
      pushToast('Please enter valid http/https repository or live demo URLs.', 'error');
      return;
    }

    const techStack = techInput
      .split(',')
      .map((s) => s.trim().slice(0, 40))
      .filter(Boolean)
      .slice(0, 12);

    const newId = generateDocId('proj');
    const ok = await createItem('projects', newId, {
      title: title.trim().slice(0, 120),
      description: description.trim().slice(0, 800),
      category: category.trim().slice(0, 60),
      techStack,
      status,
      startDate,
      targetDate,
      githubUrl: safeGit,
      liveUrl: safeLive,
      notes: notes.trim().slice(0, 1500),
    });

    if (ok) {
      setTitle('');
      setDescription('');
      setTechInput('');
      setGithubUrl('');
      setLiveUrl('');
      setNotes('');
      setShowForm(false);
      setSelectedProjectId(newId);
      pushToast('Project created in Project Studio.', 'success');
    }
  };

  const handleAddMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject || !milestoneTitle.trim()) return;
    const ok = await createItem('projectMilestones', generateDocId('ms'), {
      projectId: selectedProject.id,
      title: milestoneTitle.trim().slice(0, 140),
      completed: false,
      dueDate: '',
    });
    if (ok) {
      setMilestoneTitle('');
      pushToast('Milestone added.', 'success');
    }
  };

  const handleSaveProjectNotes = async () => {
    if (!selectedProject) return;
    setSavingNotes(true);
    const ok = await updateItem('projects', selectedProject.id, {
      notes: notesDraft.trim().slice(0, 1500),
    });
    setSavingNotes(false);
    if (ok) pushToast('Idea notes & architecture write-up saved.', 'success');
  };

  const handleProposeMilestones = async () => {
    if (!selectedProject) return;
    setAiLoading(true);
    setProposedMilestones([]);
    try {
      const res = await fetch('/api/horizon-ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agentId: 'project',
          mode: 'step_by_step',
          prompt: `Propose exactly 3 concise, practical next engineering milestones (one line each, max 90 characters per line) for the project "${selectedProject.title}" (${selectedProject.category}). Tech stack: ${selectedProject.techStack.join(', ') || 'General'}. Description: ${selectedProject.description || 'N/A'}. Notes: ${notesDraft.slice(0, 400)}`,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Could not reach HORIZON AI Project Assistant.');
      }
      const data = await res.json();
      const rawReply = String(data.reply || '');
      const extracted = rawReply
        .split(/\r?\n/)
        .map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').replace(/\*\*/g, '').trim())
        .filter((l) => l.length >= 8 && l.length <= 140 && !l.toLowerCase().startsWith('here are'))
        .slice(0, 3);

      const list =
        extracted.length > 0
          ? extracted
          : [
              `Define core ${selectedProject.category} data model & architecture`,
              `Build MVP workflow and core interactive screens`,
              `Write automated checks, README, and deploy preview`,
            ];
      setProposedMilestones(list.map((t) => ({ title: t.slice(0, 140), selected: true })));
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'AI milestone proposal failed.', 'error');
    } finally {
      setAiLoading(false);
    }
  };

  const handleApproveMilestones = async () => {
    if (!selectedProject) return;
    const chosen = proposedMilestones.filter((m) => m.selected && m.title.trim());
    if (chosen.length === 0) return;
    let added = 0;
    for (const item of chosen) {
      const ok = await createItem('projectMilestones', generateDocId('ms'), {
        projectId: selectedProject.id,
        title: item.title.trim().slice(0, 140),
        completed: false,
        dueDate: '',
      });
      if (ok) added += 1;
    }
    setProposedMilestones([]);
    if (added > 0) {
      pushToast(`Added ${added} approved milestone${added > 1 ? 's' : ''} to ${selectedProject.title}.`, 'success');
    }
  };

  const handleDraftWriting = async () => {
    if (!selectedProject || !writingPrompt.trim()) return;
    setWritingLoading(true);
    try {
      const res = await fetch('/api/horizon-ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agentId: 'writing_assistant',
          mode: 'ask',
          prompt: `${writingPrompt.trim()} for project "${selectedProject.title}" (${selectedProject.category}). Stack: ${selectedProject.techStack.join(', ') || 'Not specified'}. Description: ${selectedProject.description || 'N/A'}. Existing notes: ${notesDraft.slice(0, 500)}`,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Writing assistant unavailable.');
      }
      const data = await res.json();
      setWritingOutput(String(data.reply || '').trim());
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Could not draft project write-up.', 'error');
    } finally {
      setWritingLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            Project Studio
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Manage software projects, milestones, repositories, and your engineering portfolio.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="inline-flex p-1 rounded-full glass-panel-subtle">
            <button
              type="button"
              onClick={() => setViewMode('workspace')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all ${
                viewMode === 'workspace' ? 'btn-cosmic-primary' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Workspace
            </button>
            <button
              type="button"
              onClick={() => setViewMode('portfolio')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all ${
                viewMode === 'portfolio' ? 'btn-cosmic-primary' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Portfolio
            </button>
            <button
              type="button"
              onClick={() => setViewMode('ideas')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all ${
                viewMode === 'ideas' ? 'btn-cosmic-primary' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Idea Boards &amp; Writing
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowForm((s) => !s)}
            className="btn-cosmic-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            New Project
          </button>
        </div>
      </div>

      <AnimatePresence>
        {showForm && (
          <motion.form
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22, ease: HORIZON_EASE }}
            onSubmit={handleCreateProject}
            className="glass-panel-elevated glass-panel-glow rounded-3xl p-6 space-y-4"
          >
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Create New Project
            </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Project title (required)"
              maxLength={120}
              required
              className="px-3.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              aria-label="Project category"
              className="px-3.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm"
            >
              <option value="Web Development">Web Development</option>
              <option value="DSA / Systems">DSA / Systems</option>
              <option value="Data Analytics">Data Analytics</option>
              <option value="Cybersecurity">Cybersecurity</option>
              <option value="AI / ML">AI / ML</option>
            </select>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as ProjectStatus)}
              aria-label="Project status"
              className="px-3.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm"
            >
              <option value="planning">Planning</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
            </select>
            <input
              type="text"
              value={techInput}
              onChange={(e) => setTechInput(e.target.value)}
              placeholder="Tech stack (comma-separated, e.g., React, TypeScript)"
              className="sm:col-span-2 px-3.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                aria-label="Start date"
                className="px-2.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
              />
              <input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                aria-label="Target completion date"
                className="px-2.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
              />
            </div>
            <input
              type="url"
              value={githubUrl}
              onChange={(e) => setGithubUrl(e.target.value)}
              placeholder="GitHub repository URL (https://...)"
              maxLength={300}
              className="px-3.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm"
            />
            <input
              type="url"
              value={liveUrl}
              onChange={(e) => setLiveUrl(e.target.value)}
              placeholder="Live project URL (https://...)"
              maxLength={300}
              className="px-3.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm"
            />
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Project summary & architecture goals..."
              maxLength={800}
              className="sm:col-span-2 lg:col-span-3 px-3.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-medium"
            >
              Create Project
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-3 py-2 rounded-xl text-sm text-slate-500"
            >
              Cancel
            </button>
          </div>
          </motion.form>
        )}
      </AnimatePresence>

      {projects.length === 0 ? (
        <div className="glass-panel glass-panel-glow rounded-3xl p-12 text-center space-y-3">
          <FolderGit2 className="w-10 h-10 mx-auto text-violet-400" />
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            No projects yet
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Create your first project to organize milestones, track genuine completion percentage, and showcase live links.
          </p>
        </div>
      ) : viewMode === 'portfolio' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {projects.map((p) => {
            const pct = getProjectProgress(p.id, p.status);
            return (
              <div key={p.id} className="glass-panel glass-panel-glow rounded-3xl p-6 flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <p className="text-xs text-cyan-600 dark:text-cyan-400 font-medium">
                    {p.category} · {p.status.replace('_', ' ')}
                  </p>
                  <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                    {p.title}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {p.description || 'No description provided.'}
                  </p>
                  {p.techStack.length > 0 && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 pt-1">
                      {p.techStack.join(' · ')}
                    </p>
                  )}
                </div>

                <div className="space-y-3 pt-3 border-t border-slate-200/70 dark:border-white/10">
                  <div className="flex items-center justify-between text-xs font-mono-num">
                    <span className="text-slate-500 dark:text-slate-400">Milestone progress</span>
                    <span className="text-slate-900 dark:text-white">{pct}%</span>
                  </div>
                  <div className="flex items-center gap-4 text-xs">
                    {p.githubUrl && (
                      <a
                        href={p.githubUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-violet-600 dark:text-violet-400 hover:underline"
                      >
                        <GitBranch className="w-3.5 h-3.5" /> GitHub
                      </a>
                    )}
                    {p.liveUrl && (
                      <a
                        href={p.liveUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-cyan-600 dark:text-cyan-400 hover:underline"
                      >
                        <ExternalLink className="w-3.5 h-3.5" /> Live Demo
                      </a>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : viewMode === 'ideas' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Project Selector */}
          <div className="lg:col-span-4 space-y-2.5">
            {projects.map((p) => {
              const selected = selectedProject?.id === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedProjectId(p.id)}
                  className={`w-full text-left p-4 rounded-2xl border transition-colors ${
                    selected
                      ? 'glass-panel border-violet-500/60'
                      : 'glass-panel-subtle border-transparent hover:border-violet-500/30'
                  }`}
                >
                  <p className="text-[11px] text-cyan-600 dark:text-cyan-400 font-medium">{p.category}</p>
                  <p className="font-display text-sm font-semibold text-slate-900 dark:text-white truncate mt-0.5">
                    {p.title}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate">
                    {p.notes ? `${p.notes.slice(0, 64)}...` : 'No idea notes saved yet'}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Idea Notes + AI Project Assistant */}
          {selectedProject && (
            <div className="lg:col-span-8 space-y-5">
              <div className="glass-panel glass-panel-glow rounded-3xl p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-cyan-400" />
                    <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                      Idea Board &amp; Architecture Notes — {selectedProject.title}
                    </h2>
                  </div>
                  <button
                    type="button"
                    disabled={savingNotes}
                    onClick={handleSaveProjectNotes}
                    className="btn-cosmic-primary px-4 py-1.5 rounded-full text-xs font-semibold"
                  >
                    {savingNotes ? 'Saving...' : 'Save Notes'}
                  </button>
                </div>

                <textarea
                  rows={6}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  maxLength={1500}
                  placeholder="Capture architecture decisions, feature ideas, API schemas, or README notes..."
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-white/70 dark:bg-slate-950/55 border border-slate-200 dark:border-white/10 text-sm leading-relaxed"
                />
              </div>

              <div className="glass-panel glass-panel-glow rounded-3xl p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Bot className="w-4 h-4 text-violet-400" />
                    <div>
                      <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                        AI Project Assistant (Approval-Gated)
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Generates milestone proposals for your review — nothing is saved until you approve.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={aiLoading}
                    onClick={handleProposeMilestones}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold disabled:opacity-50"
                  >
                    {aiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                    Propose 3 Milestones
                  </button>
                </div>

                {proposedMilestones.length > 0 && (
                  <div className="rounded-2xl glass-panel-subtle border border-cyan-400/35 p-4 space-y-3">
                    <p className="text-xs font-semibold text-cyan-600 dark:text-cyan-300">
                      Review Proposed Milestones
                    </p>
                    <div className="space-y-2">
                      {proposedMilestones.map((item, idx) => (
                        <label key={idx} className="flex items-start gap-2.5 text-sm cursor-pointer">
                          <input
                            type="checkbox"
                            checked={item.selected}
                            onChange={() =>
                              setProposedMilestones((prev) =>
                                prev.map((m, i) => (i === idx ? { ...m, selected: !m.selected } : m))
                              )
                            }
                            className="mt-1 rounded border-slate-300 text-violet-600"
                          />
                          <span className="text-slate-800 dark:text-slate-100">{item.title}</span>
                        </label>
                      ))}
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleApproveMilestones}
                        className="btn-cosmic-primary px-4 py-1.5 rounded-full text-xs font-semibold"
                      >
                        Approve &amp; Add Milestones
                      </button>
                      <button
                        type="button"
                        onClick={() => setProposedMilestones([])}
                        className="px-3 py-1.5 rounded-full text-xs text-slate-500 hover:text-slate-800 dark:hover:text-white"
                      >
                        Discard
                      </button>
                    </div>
                  </div>
                )}

                <div className="pt-3 border-t border-slate-200/70 dark:border-white/10 space-y-3">
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Technical Writing &amp; README Drafter
                  </p>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={writingPrompt}
                      onChange={(e) => setWritingPrompt(e.target.value)}
                      maxLength={240}
                      className="flex-1 px-3.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/55 border border-slate-200 dark:border-white/10 text-xs"
                    />
                    <button
                      type="button"
                      disabled={writingLoading}
                      onClick={handleDraftWriting}
                      className="px-4 py-2 rounded-xl glass-panel-subtle border border-violet-400/35 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-cyan-400 inline-flex items-center justify-center gap-1.5"
                    >
                      {writingLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      Draft Write-Up
                    </button>
                  </div>
                  {writingOutput && (
                    <div className="rounded-2xl glass-panel-subtle p-4 space-y-2.5">
                      <p className="text-xs text-slate-700 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                        {writingOutput}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setNotesDraft((prev) => `${prev ? `${prev}\n\n` : ''}${writingOutput}`.slice(0, 1500));
                          pushToast('Draft appended to Idea Notes — click Save Notes to persist.', 'info');
                        }}
                        className="text-xs font-semibold text-cyan-600 dark:text-cyan-300 hover:underline"
                      >
                        + Append Draft to Notes
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Project List */}
          <div className="lg:col-span-5 space-y-3">
            {projects.map((p) => {
              const pct = getProjectProgress(p.id, p.status);
              const selected = selectedProject?.id === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedProjectId(p.id)}
                  className={`w-full text-left p-5 rounded-2xl border transition-colors space-y-3 ${
                    selected
                      ? 'glass-panel border-violet-500/60'
                      : 'glass-panel-subtle border-transparent hover:border-violet-500/30'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs text-cyan-600 dark:text-cyan-400 font-medium">
                        {p.category} · {p.status.replace('_', ' ')}
                      </p>
                      <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white truncate mt-0.5">
                        {p.title}
                      </h3>
                    </div>
                    <span className="font-mono-num text-xs font-semibold text-slate-700 dark:text-slate-200">
                      {pct}%
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                    <div className="h-full rounded-full bg-gradient-to-r from-violet-500 to-cyan-400 transition-all duration-500" style={{ width: `${pct}%` }} />
                  </div>
                  {p.targetDate && (
                    <p className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
                      Target: {p.targetDate}
                    </p>
                  )}
                </button>
              );
            })}
          </div>

          {/* Right Selected Project Workspace */}
          {selectedProject && (
            <div className="lg:col-span-7 glass-panel glass-panel-glow rounded-3xl p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-cyan-600 dark:text-cyan-400 font-medium">
                    {selectedProject.category}
                  </p>
                  <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white mt-0.5">
                    {selectedProject.title}
                  </h2>
                  {selectedProject.techStack.length > 0 && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      {selectedProject.techStack.join(' · ')}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={selectedProject.status}
                    onChange={(e) =>
                      updateItem('projects', selectedProject.id, {
                        status: e.target.value as ProjectStatus,
                      })
                    }
                    aria-label="Update project status"
                    className="px-3 py-1.5 rounded-xl bg-white/70 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-xs"
                  >
                    <option value="planning">Planning</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(selectedProject)}
                    aria-label="Delete project"
                    className="p-2 rounded-xl text-slate-400 hover:text-rose-500"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {selectedProject.description && (
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {selectedProject.description}
                </p>
              )}

              <div className="flex flex-wrap gap-4 text-xs">
                {selectedProject.githubUrl && (
                  <a
                    href={selectedProject.githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-violet-600 dark:text-violet-400 hover:underline"
                  >
                    <GitBranch className="w-3.5 h-3.5" /> GitHub Repository
                  </a>
                )}
                {selectedProject.liveUrl && (
                  <a
                    href={selectedProject.liveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-cyan-600 dark:text-cyan-400 hover:underline"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Live Deployment
                  </a>
                )}
              </div>

              {/* Milestones Section */}
              <div className="pt-4 border-t border-slate-200/70 dark:border-white/10 space-y-3">
                <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  Project Milestones &amp; Tasks ({milestonesForProject.filter((m) => m.completed).length}/
                  {milestonesForProject.length})
                </h3>

                <form onSubmit={handleAddMilestone} className="flex gap-2">
                  <input
                    type="text"
                    value={milestoneTitle}
                    onChange={(e) => setMilestoneTitle(e.target.value)}
                    placeholder="Add milestone (e.g., Implement auth & database rules)..."
                    maxLength={140}
                    className="flex-1 px-3.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-medium"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </form>

                {milestonesForProject.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
                    Add milestones to track genuine project progress.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-200/70 dark:divide-white/10">
                    {milestonesForProject.map((ms) => (
                      <div key={ms.id} className="py-2.5 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            updateItem('projectMilestones', ms.id, { completed: !ms.completed })
                          }
                          className="flex items-center gap-2.5 text-left min-w-0 flex-1"
                        >
                          {ms.completed ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                          ) : (
                            <Circle className="w-4 h-4 text-slate-400 shrink-0" />
                          )}
                          <span
                            className={`text-sm ${
                              ms.completed ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-100'
                            }`}
                          >
                            {ms.title}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteItem('projectMilestones', ms.id)}
                          aria-label="Delete milestone"
                          className="p-1 text-slate-400 hover:text-rose-500"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Project"
        description={`Delete "${deleteTarget?.title}" and its milestones?`}
        confirmLabel="Delete Project"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          const ms = projectMilestones.filter((m) => m.projectId === deleteTarget.id);
          await Promise.all(ms.map((m) => deleteItem('projectMilestones', m.id)));
          await deleteItem('projects', deleteTarget.id);
          setDeleteTarget(null);
          pushToast('Project deleted.', 'info');
        }}
      />
    </div>
  );
};
