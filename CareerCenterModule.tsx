import React, { useMemo, useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  Circle,
  ExternalLink,
  FileText,
  Mic,
  Plus,
  Rocket,
  Trash2,
} from 'lucide-react';
import { useHorizon } from '../context/HorizonContext';
import { CAREER_CHECKLIST_TEMPLATES } from '../data/roadmaps';
import { ApplicationStatus } from '../types/horizon';
import { generateDocId, getTodayIsoDate, sanitizeHttpUrl } from '../lib/validators';
import { AnimatedCounter } from '../components/ui/HorizonMotion';

type CareerTab = 'roadmap' | 'resume' | 'interviews' | 'applications';

export const CareerCenterModule: React.FC = () => {
  const {
    preferences,
    careerMilestones,
    jobApplications,
    mockInterviews,
    resumeProfile,
    saveResumeProfile,
    createItem,
    updateItem,
    deleteItem,
    metrics,
    pushToast,
  } = useHorizon();

  const [tab, setTab] = useState<CareerTab>('roadmap');

  // Milestone form
  const [msTitle, setMsTitle] = useState('');
  const [msCategory, setMsCategory] = useState<'roadmap' | 'skill' | 'portfolio' | 'checklist'>('roadmap');
  const [msLevel, setMsLevel] = useState('Core');

  // Resume state
  const [headline, setHeadline] = useState(resumeProfile?.headline || '');
  const [summary, setSummary] = useState(resumeProfile?.summary || '');
  const [skillsInput, setSkillsInput] = useState((resumeProfile?.skills || []).join(', '));
  const [education, setEducation] = useState(resumeProfile?.education || '');
  const [experienceSummary, setExperienceSummary] = useState(resumeProfile?.experienceSummary || '');
  const [githubUrl, setGithubUrl] = useState(resumeProfile?.githubUrl || '');
  const [portfolioUrl, setPortfolioUrl] = useState(resumeProfile?.portfolioUrl || '');
  const [linkedinUrl, setLinkedinUrl] = useState(resumeProfile?.linkedinUrl || '');
  const [resumeLoaded, setResumeLoaded] = useState(false);

  if (resumeProfile && !resumeLoaded) {
    setResumeLoaded(true);
    setHeadline(resumeProfile.headline || '');
    setSummary(resumeProfile.summary || '');
    setSkillsInput((resumeProfile.skills || []).join(', '));
    setEducation(resumeProfile.education || '');
    setExperienceSummary(resumeProfile.experienceSummary || '');
    setGithubUrl(resumeProfile.githubUrl || '');
    setPortfolioUrl(resumeProfile.portfolioUrl || '');
    setLinkedinUrl(resumeProfile.linkedinUrl || '');
  }

  // Mock Interview form
  const [intTitle, setIntTitle] = useState('');
  const [intType, setIntType] = useState<'technical' | 'dsa' | 'system_design' | 'hr'>('technical');
  const [intDate, setIntDate] = useState(getTodayIsoDate());
  const [intRating, setIntRating] = useState(3);
  const [intNotes, setIntNotes] = useState('');

  // Job App form
  const [company, setCompany] = useState('');
  const [role, setRole] = useState('');
  const [location, setLocation] = useState('');
  const [appStatus, setAppStatus] = useState<ApplicationStatus>('applied');
  const [jobUrl, setJobUrl] = useState('');

  const handleLoadStarterChecklist = async () => {
    const existingTitles = new Set(careerMilestones.map((m) => m.title));
    const toAdd = CAREER_CHECKLIST_TEMPLATES.filter((t) => !existingTitles.has(t.title));
    if (toAdd.length === 0) {
      pushToast('Starter fresher checklist items are already in your roadmap.', 'info');
      return;
    }
    await Promise.all(
      toAdd.map((item) =>
        createItem('careerMilestones', generateDocId('cm'), {
          category: item.category,
          title: item.title,
          level: item.level,
          completed: false,
          targetDate: '',
          notes: '',
        })
      )
    );
    pushToast('Added unstarted fresher roadmap checklist (0% completed).', 'success');
  };

  const handleAddMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!msTitle.trim()) return;
    const ok = await createItem('careerMilestones', generateDocId('cm'), {
      category: msCategory,
      title: msTitle.trim().slice(0, 140),
      level: msLevel.trim().slice(0, 40),
      completed: false,
      targetDate: '',
      notes: '',
    });
    if (ok) {
      setMsTitle('');
      pushToast('Career milestone added.', 'success');
    }
  };

  const handleSaveResume = async (e: React.FormEvent) => {
    e.preventDefault();
    const safeGit = sanitizeHttpUrl(githubUrl);
    const safePort = sanitizeHttpUrl(portfolioUrl);
    const safeLinked = sanitizeHttpUrl(linkedinUrl);
    if (
      (githubUrl.trim() && !safeGit) ||
      (portfolioUrl.trim() && !safePort) ||
      (linkedinUrl.trim() && !safeLinked)
    ) {
      pushToast('Please enter valid http/https profile links.', 'error');
      return;
    }
    const skills = skillsInput
      .split(',')
      .map((s) => s.trim().slice(0, 40))
      .filter(Boolean)
      .slice(0, 30);

    await saveResumeProfile({
      headline: headline.trim().slice(0, 140),
      summary: summary.trim().slice(0, 1200),
      skills,
      education: education.trim().slice(0, 800),
      experienceSummary: experienceSummary.trim().slice(0, 1200),
      githubUrl: safeGit,
      portfolioUrl: safePort,
      linkedinUrl: safeLinked,
    });
    pushToast('Resume organizer saved to cloud.', 'success');
  };

  const handleAddInterview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!intTitle.trim()) return;
    const ok = await createItem('mockInterviews', generateDocId('mock'), {
      title: intTitle.trim().slice(0, 140),
      interviewType: intType,
      date: intDate || getTodayIsoDate(),
      selfRating: intRating,
      notes: intNotes.trim().slice(0, 1000),
      completed: true,
    });
    if (ok) {
      setIntTitle('');
      setIntNotes('');
      pushToast('Mock interview logged.', 'success');
    }
  };

  const handleAddJobApp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!company.trim() || !role.trim()) return;
    const safeUrl = sanitizeHttpUrl(jobUrl);
    if (jobUrl.trim() && !safeUrl) {
      pushToast('Please enter a valid http/https job URL.', 'error');
      return;
    }
    const ok = await createItem('jobApplications', generateDocId('job'), {
      company: company.trim().slice(0, 100),
      role: role.trim().slice(0, 100),
      location: location.trim().slice(0, 80),
      status: appStatus,
      appliedDate: getTodayIsoDate(),
      jobUrl: safeUrl,
      notes: '',
    });
    if (ok) {
      setCompany('');
      setRole('');
      setLocation('');
      setJobUrl('');
      pushToast('Application added to tracker.', 'success');
    }
  };

  const recommendations = useMemo(() => {
    const tips: string[] = [];
    if (metrics.dsaSolved < 20) tips.push('Build consistency in DSA & Coding (aim for your first 20 solved problems).');
    if (metrics.projectsCompleted < 1) tips.push('Complete at least 1 deployed portfolio project in Project Studio.');
    if (metrics.mockInterviewsCompleted < 2) tips.push('Practice 2+ mock interviews to sharpen technical communication.');
    if (!resumeProfile?.headline) tips.push('Fill out your Resume Organizer with headline, skills, and GitHub links.');
    return tips;
  }, [metrics.dsaSolved, metrics.mockInterviewsCompleted, metrics.projectsCompleted, resumeProfile?.headline]);

  return (
    <div className="space-y-6 holographic-stage">
      <div className="glass-panel-elevated glass-panel-glow rounded-3xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-slate-200/70 dark:border-[#B66BFF]/25">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl clay-icon bg-gradient-to-br from-[#873CFF]/25 to-[#28E5FF]/20 border border-[#B66BFF]/35 flex items-center justify-center text-[#873CFF] dark:text-[#28E5FF] shrink-0">
            <Briefcase className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-[#F5F5FF] truncate">
              Career Center
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 truncate">
              Fresher career preparation workspace — build real readiness through skills, projects, and practice.
            </p>
          </div>
        </div>

        <div className="inline-flex p-1.5 rounded-2xl glass-panel-subtle clay-chip self-start flex-wrap gap-1">
          {(
            [
              { id: 'roadmap', label: 'Roadmap & Skills' },
              { id: 'resume', label: 'Resume' },
              { id: 'interviews', label: 'Mock Interviews' },
              { id: 'applications', label: 'Applications' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                tab === t.id ? 'btn-cosmic-primary' : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-[#F5F5FF]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Career Metrics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        <div className="glass-panel glass-panel-glow holographic-depth-card rounded-3xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Career Milestones</p>
          <p className="font-mono-num text-2xl font-bold text-slate-900 dark:text-[#F5F5FF] mt-1">
            <AnimatedCounter value={metrics.careerMilestonesCompleted} reducedMotion={preferences.reducedMotion} />
          </p>
        </div>
        <div className="glass-panel glass-panel-glow holographic-depth-card rounded-3xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Skills Listed</p>
          <p className="font-mono-num text-2xl font-bold text-slate-900 dark:text-[#F5F5FF] mt-1">
            <AnimatedCounter value={metrics.skillsAcquired} reducedMotion={preferences.reducedMotion} />
          </p>
        </div>
        <div className="glass-panel glass-panel-glow holographic-depth-card rounded-3xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Mock Interviews</p>
          <p className="font-mono-num text-2xl font-bold text-slate-900 dark:text-[#F5F5FF] mt-1">
            <AnimatedCounter value={metrics.mockInterviewsCompleted} reducedMotion={preferences.reducedMotion} />
          </p>
        </div>
        <div className="glass-panel glass-panel-glow holographic-depth-card rounded-3xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Applications</p>
          <p className="font-mono-num text-2xl font-bold text-slate-900 dark:text-[#F5F5FF] mt-1">
            <AnimatedCounter value={jobApplications.length} reducedMotion={preferences.reducedMotion} />
          </p>
        </div>
      </div>

      {tab === 'roadmap' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 glass-panel glass-panel-glow rounded-3xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Rocket className="w-4 h-4 text-violet-500" />
                Career Roadmap &amp; Portfolio Checklist
              </h2>
              <button
                type="button"
                onClick={handleLoadStarterChecklist}
                className="px-3.5 py-1.5 rounded-full glass-panel-subtle text-xs font-medium text-violet-600 dark:text-violet-300 hover:border-violet-500/40"
              >
                Load Starter Fresher Checklist (0%)
              </button>
            </div>

            <form onSubmit={handleAddMilestone} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
              <input
                type="text"
                value={msTitle}
                onChange={(e) => setMsTitle(e.target.value)}
                placeholder="Add skill, milestone, or portfolio item..."
                maxLength={140}
                required
                className="sm:col-span-2 px-3.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
              />
              <select
                value={msCategory}
                onChange={(e) => setMsCategory(e.target.value as typeof msCategory)}
                aria-label="Milestone category"
                className="px-3 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
              >
                <option value="roadmap">Roadmap</option>
                <option value="skill">Skill</option>
                <option value="portfolio">Portfolio</option>
                <option value="checklist">Interview Prep</option>
              </select>
              <button
                type="submit"
                className="btn-cosmic-primary inline-flex items-center justify-center gap-1 px-4 py-2 rounded-full text-xs font-medium"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </form>

            {careerMilestones.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                No career milestones added yet. Add a goal above or load the unstarted starter checklist.
              </div>
            ) : (
              <div className="divide-y divide-slate-200/70 dark:divide-white/10">
                {careerMilestones.map((m) => (
                  <div key={m.id} className="py-3 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => updateItem('careerMilestones', m.id, { completed: !m.completed })}
                      className="flex items-center gap-3 text-left min-w-0 flex-1"
                    >
                      {m.completed ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                      ) : (
                        <Circle className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <p className={`text-sm ${m.completed ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'}`}>
                          {m.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {m.category} {m.level ? `· ${m.level}` : ''}
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteItem('careerMilestones', m.id)}
                      aria-label="Remove milestone"
                      className="p-1.5 text-slate-400 hover:text-rose-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-4 glass-panel glass-panel-glow rounded-3xl p-6 space-y-3 h-fit">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Learning Recommendations
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Honest next steps based on your recorded progress (outcomes depend on real skill &amp; interviews):
            </p>
            {recommendations.length === 0 ? (
              <p className="text-xs text-emerald-600 dark:text-emerald-400 pt-2">
                Strong momentum across DSA, projects, resume, and mock interviews!
              </p>
            ) : (
              <ul className="space-y-2.5 pt-1 text-xs text-slate-700 dark:text-slate-200 list-disc pl-4">
                {recommendations.map((tip) => (
                  <li key={tip} className="leading-relaxed">{tip}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {tab === 'resume' && (
        <form onSubmit={handleSaveResume} className="glass-panel glass-panel-glow rounded-3xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-violet-500" />
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Resume Information Organizer
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input
              type="text"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder="Headline (e.g., BCA Student · Full-Stack & Data Analytics)"
              maxLength={140}
              className="md:col-span-2 px-3.5 py-2.5 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm"
            />
            <textarea
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Concise career summary..."
              maxLength={1200}
              className="md:col-span-2 px-3.5 py-2.5 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm"
            />
            <input
              type="text"
              value={skillsInput}
              onChange={(e) => setSkillsInput(e.target.value)}
              placeholder="Technical skills (comma-separated: C++, TypeScript, SQL, React)"
              className="md:col-span-2 px-3.5 py-2.5 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm"
            />
            <textarea
              rows={3}
              value={education}
              onChange={(e) => setEducation(e.target.value)}
              placeholder="Education (Degree, University, Graduation Year, Coursework)"
              maxLength={800}
              className="px-3.5 py-2.5 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm"
            />
            <textarea
              rows={3}
              value={experienceSummary}
              onChange={(e) => setExperienceSummary(e.target.value)}
              placeholder="Internships, hackathons, or key project highlights..."
              maxLength={1200}
              className="px-3.5 py-2.5 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm"
            />
            <input
              type="url"
              value={githubUrl}
              onChange={(e) => setGithubUrl(e.target.value)}
              placeholder="GitHub URL (https://...)"
              maxLength={300}
              className="px-3.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm"
            />
            <input
              type="url"
              value={linkedinUrl}
              onChange={(e) => setLinkedinUrl(e.target.value)}
              placeholder="LinkedIn URL (https://...)"
              maxLength={300}
              className="px-3.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm"
            />
            <input
              type="url"
              value={portfolioUrl}
              onChange={(e) => setPortfolioUrl(e.target.value)}
              placeholder="Portfolio Website URL (https://...)"
              maxLength={300}
              className="md:col-span-2 px-3.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm"
            />
          </div>

          <button
            type="submit"
            className="btn-cosmic-primary px-6 py-2.5 rounded-full text-sm font-medium"
          >
            Save Resume Information
          </button>
        </form>
      )}

      {tab === 'interviews' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleAddInterview} className="lg:col-span-5 glass-panel glass-panel-glow rounded-3xl p-5 space-y-3.5 h-fit">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Mic className="w-4 h-4 text-violet-500" />
              Log Mock Interview
            </h2>
            <input
              type="text"
              value={intTitle}
              onChange={(e) => setIntTitle(e.target.value)}
              placeholder="Session title (e.g., Peer DSA Round 1)"
              maxLength={140}
              required
              className="w-full px-3.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={intType}
                onChange={(e) => setIntType(e.target.value as typeof intType)}
                aria-label="Interview type"
                className="px-3 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
              >
                <option value="technical">Technical</option>
                <option value="dsa">DSA Coding</option>
                <option value="system_design">System Design</option>
                <option value="hr">Behavioral / HR</option>
              </select>
              <input
                type="date"
                value={intDate}
                onChange={(e) => setIntDate(e.target.value)}
                className="px-3 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                Self-Assessment Rating ({intRating}/5)
              </label>
              <input
                type="range"
                min={1}
                max={5}
                value={intRating}
                onChange={(e) => setIntRating(Number(e.target.value))}
                className="w-full accent-violet-500"
              />
            </div>
            <textarea
              rows={3}
              value={intNotes}
              onChange={(e) => setIntNotes(e.target.value)}
              placeholder="Questions asked, strengths, and areas to improve..."
              maxLength={1000}
              className="w-full px-3.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
            />
            <button
              type="submit"
              className="btn-cosmic-primary w-full py-2.5 rounded-full text-sm font-medium"
            >
              Record Mock Interview
            </button>
          </form>

          <div className="lg:col-span-7 glass-panel glass-panel-glow rounded-3xl p-5 space-y-3">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Mock Interview History
            </h2>
            {mockInterviews.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-10 text-center">
                No mock interviews logged yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-200/70 dark:divide-white/10">
                {mockInterviews.map((m) => (
                  <div key={m.id} className="py-3 flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-slate-900 dark:text-white">{m.title}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {m.interviewType.replace('_', ' ')} · {m.date} · Self-rating {m.selfRating}/5
                      </p>
                      {m.notes && <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{m.notes}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteItem('mockInterviews', m.id)}
                      aria-label="Delete mock interview"
                      className="p-1.5 text-slate-400 hover:text-rose-500"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'applications' && (
        <div className="space-y-5">
          <form onSubmit={handleAddJobApp} className="glass-panel glass-panel-glow rounded-3xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <input
              type="text"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="Company name"
              maxLength={100}
              required
              className="px-3.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm"
            />
            <input
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="Role (e.g., SDE Intern)"
              maxLength={100}
              required
              className="px-3.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm"
            />
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Location / Remote"
              maxLength={80}
              className="px-3.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm"
            />
            <input
              type="url"
              value={jobUrl}
              onChange={(e) => setJobUrl(e.target.value)}
              placeholder="Job posting URL (https://...)"
              maxLength={300}
              className="px-3.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm"
            />
            <div className="flex gap-2">
              <select
                value={appStatus}
                onChange={(e) => setAppStatus(e.target.value as ApplicationStatus)}
                aria-label="Application status"
                className="flex-1 px-2.5 py-2 rounded-xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-xs"
              >
                <option value="saved">Saved</option>
                <option value="applied">Applied</option>
                <option value="interviewing">Interviewing</option>
                <option value="offer">Offer</option>
                <option value="closed">Closed</option>
              </select>
              <button
                type="submit"
                className="btn-cosmic-primary px-5 py-2 rounded-full text-xs font-medium shrink-0"
              >
                Add
              </button>
            </div>
          </form>

          <div className="glass-panel glass-panel-glow rounded-3xl p-5">
            {jobApplications.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <Briefcase className="w-7 h-7 mx-auto text-slate-400" />
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  No applications tracked yet. Log internships or fresher roles as you apply.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200/70 dark:divide-white/10">
                {jobApplications.map((app) => (
                  <div key={app.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-slate-900 dark:text-white">
                        {app.role} · {app.company}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {app.location || 'Unspecified location'}
                        {app.appliedDate ? ` · ${app.appliedDate}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={app.status}
                        onChange={(e) =>
                          updateItem('jobApplications', app.id, {
                            status: e.target.value as ApplicationStatus,
                          })
                        }
                        aria-label={`Status for ${app.company}`}
                        className="px-2.5 py-1 rounded-lg bg-white/70 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-xs"
                      >
                        <option value="saved">Saved</option>
                        <option value="applied">Applied</option>
                        <option value="interviewing">Interviewing</option>
                        <option value="offer">Offer</option>
                        <option value="closed">Closed</option>
                      </select>
                      {app.jobUrl && (
                        <a
                          href={app.jobUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="Open job posting"
                          className="p-1.5 text-slate-400 hover:text-violet-500"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => deleteItem('jobApplications', app.id)}
                        aria-label="Delete application"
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
        </div>
      )}
    </div>
  );
};
