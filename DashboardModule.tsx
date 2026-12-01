import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Bot,
  Calendar,
  CalendarDays,
  CheckCircle2,
  Circle,
  Clock,
  Flame,
  FolderGit2,
  Globe2,
  GraduationCap,
  Layers,
  Loader2,
  Play,
  Plus,
  Send,
  Sparkles,
  Target,
} from 'lucide-react';
import { useHorizon } from '../context/HorizonContext';
import { AppModuleId } from '../types/horizon';
import { generateDocId, getTodayIsoDate } from '../lib/validators';
import { buildLocalChatbotReply } from '../lib/freeChatbotFallback';
import { ThreeAiCoreOrb } from '../components/three/ThreeAiCoreOrb';
import { HolographicInsightsPanel } from '../components/HolographicInsightsPanel';
import {
  AnimatedCounter,
  AnimatedGlassCard,
  AnimatedProgressRing,
} from '../components/ui/HorizonMotion';
import {
  CYBERSECURITY_TOPICS,
  DATA_ANALYTICS_TOPICS,
  DSA_ROADMAP_TOPICS,
} from '../data/roadmaps';

interface DashboardProps {
  onNavigate: (tab: AppModuleId) => void;
}

interface MentorTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  provider?: string;
}

const MENTOR_QUICK_PROMPTS = [
  'DSA study plan',
  'Explain Big-O',
  "Today's focus tip",
];

function buildSparklinePoints(values: number[], width = 104, height = 34): { line: string; area: string } {
  const max = Math.max(...values, 0);
  const stepX = values.length > 1 ? width / (values.length - 1) : width;

  if (max === 0) {
    const baseY = height - 4;
    return {
      line: `M 0 ${baseY} L ${width} ${baseY}`,
      area: `M 0 ${baseY} L ${width} ${baseY} L ${width} ${height} L 0 ${height} Z`,
    };
  }

  const coords = values.map((v, idx) => {
    const x = Math.round(idx * stepX * 10) / 10;
    const y = Math.round((height - 4 - (v / max) * (height - 10)) * 10) / 10;
    return { x, y };
  });

  const line = coords.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const area = `${line} L ${width} ${height} L 0 ${height} Z`;
  return { line, area };
}

export const DashboardModule: React.FC<DashboardProps> = ({ onNavigate }) => {
  const {
    profile,
    preferences,
    metrics,
    studyTasks,
    studySessions,
    projects,
    dsaProblems,
    cyberProgress,
    analyticsProgress,
    notes,
    knowledgeDocs,
    aiMemories,
    mistakeRecords,
    lastActiveModule,
    isOnline,
    aiDrawerOpen,
    aiCoreState,
    setAiDrawerOpen,
    setAiHandoffQuestion,
    updatePreferences,
    createItem,
    updateItem,
    pushToast,
  } = useHorizon();

  const depthOn = preferences.holographicDepth !== false && !preferences.reducedMotion;
  const cardDepthClass = depthOn ? 'holographic-depth-card' : '';

  // Gentle mouse-linked spatial parallax for Hero artwork (desktop only)
  const [heroOffset, setHeroOffset] = useState({ x: 0, y: 0 });
  const handleHeroMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!depthOn || window.innerWidth < 1024) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setHeroOffset({ x: Math.round(nx * -14), y: Math.round(ny * -10) });
  };
  const resetHeroMove = () => setHeroOffset({ x: 0, y: 0 });

  // Live ticking 12-hour clock
  const [now, setNow] = useState<Date>(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Quick Task modal/inline state
  const [showQuickTaskForm, setShowQuickTaskForm] = useState(false);
  const [quickTaskTitle, setQuickTaskTitle] = useState('');
  const [quickTaskSubject, setQuickTaskSubject] = useState('DSA');
  const [addingTask, setAddingTask] = useState(false);

  // Analytics range toggle & interactive hover point
  const [analyticsRange, setAnalyticsRange] = useState<'week' | '14days'>('week');
  const [hoveredDayIdx, setHoveredDayIdx] = useState<number | null>(null);

  // Interactive Spatial AI Mentor state
  const [aiStatusOnline, setAiStatusOnline] = useState<boolean>(false);
  const [aiQuestion, setAiQuestion] = useState('');
  const [mentorHistory, setMentorHistory] = useState<MentorTurn[]>([]);
  const [aiAsking, setAiAsking] = useState(false);
  const mentorFeedRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    fetch('/api/ai-tutor/status')
      .then((r) => r.json())
      .then((d) => setAiStatusOnline(Boolean(d?.configured) && isOnline))
      .catch(() => setAiStatusOnline(false));
  }, [isOnline]);

  useEffect(() => {
    if (mentorFeedRef.current) {
      mentorFeedRef.current.scrollTop = mentorFeedRef.current.scrollHeight;
    }
  }, [mentorHistory, aiAsking]);

  const todayStr = getTodayIsoDate();

  const greetingLabel = useMemo(() => {
    const h = now.getHours();
    if (h < 12) return 'Good Morning';
    if (h < 17) return 'Good Afternoon';
    return 'Good Evening';
  }, [now]);

  const firstName = useMemo(() => {
    const raw = (profile?.displayName || 'Student').trim();
    return raw.split(/\s+/)[0] || 'Student';
  }, [profile?.displayName]);

  const formattedDate = useMemo(
    () =>
      now.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
    [now]
  );

  const formattedClock = useMemo(() => {
    const raw = now.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
    const [timePart, ampm] = raw.split(' ');
    return { timePart: timePart || raw, ampm: ampm || '' };
  }, [now]);

  // Daily Focus Goal live stats
  const todayMinutes = useMemo(
    () =>
      studySessions
        .filter((s) => s.sessionDate.slice(0, 10) === todayStr)
        .reduce((sum, s) => sum + (s.durationMinutes || 0), 0),
    [studySessions, todayStr]
  );
  const dailyGoalMinutes = preferences.dailyGoalMinutes || 60;
  const dailyGoalPct =
    dailyGoalMinutes > 0 ? Math.min(100, Math.round((todayMinutes / dailyGoalMinutes) * 100)) : 0;

  // Real today/pending tasks
  const todayTasks = useMemo(() => {
    return [...studyTasks]
      .filter((t) => t.status === 'pending' || t.dueDate === todayStr)
      .sort((a, b) => {
        if (a.status !== b.status) return a.status === 'pending' ? -1 : 1;
        return (a.dueDate || '9999-99-99').localeCompare(b.dueDate || '9999-99-99');
      })
      .slice(0, 4);
  }, [studyTasks, todayStr]);

  // Upcoming Deadlines computed strictly from real pending tasks & unfinished projects with dates
  const upcomingDeadlines = useMemo(() => {
    const items: { id: string; title: string; dueDate: string; kind: string; tab: AppModuleId }[] = [];
    studyTasks
      .filter((t) => t.status === 'pending' && Boolean(t.dueDate))
      .forEach((t) => {
        items.push({
          id: `t-${t.id}`,
          title: t.title,
          dueDate: t.dueDate || '',
          kind: t.subject,
          tab: 'planner',
        });
      });
    projects
      .filter((p) => p.status !== 'completed' && Boolean(p.targetDate))
      .forEach((p) => {
        items.push({
          id: `p-${p.id}`,
          title: p.title,
          dueDate: p.targetDate || '',
          kind: 'Project',
          tab: 'projects',
        });
      });
    return items.sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 3);
  }, [projects, studyTasks]);

  // Real 7-day / 14-day series for Sparklines & Weekly Analytics Area Chart
  const dayBuckets = useMemo(() => {
    const days = analyticsRange === 'week' ? 7 : 14;
    const list: { iso: string; label: string; minutes: number; tasks: number }[] = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const iso = `${y}-${m}-${day}`;
      const label =
        days === 7
          ? d.toLocaleDateString('en-US', { weekday: 'short' })
          : `${d.getMonth() + 1}/${d.getDate()}`;
      const minutes = studySessions
        .filter((s) => s.sessionDate.slice(0, 10) === iso)
        .reduce((acc, s) => acc + (s.durationMinutes || 0), 0);
      const tasks = studyTasks.filter(
        (t) => t.status === 'completed' && (t.completedAt || '').slice(0, 10) === iso
      ).length;
      list.push({ iso, label, minutes, tasks });
    }
    return list;
  }, [analyticsRange, studySessions, studyTasks]);

  const totalRangeHours = useMemo(() => {
    const mins = dayBuckets.reduce((acc, b) => acc + b.minutes, 0);
    return Math.round((mins / 60) * 10) / 10;
  }, [dayBuckets]);

  // Active Learning Path track completion percentages
  const { pathTracks, activeTrackProgressPct, activeTopicsDone } = useMemo(() => {
    const dsaSolved = dsaProblems.filter((p) => p.status === 'solved').length;
    const dsaPct =
      DSA_ROADMAP_TOPICS.length > 0 && dsaSolved > 0
        ? Math.min(100, Math.round((dsaSolved / Math.max(DSA_ROADMAP_TOPICS.length, 1)) * 100))
        : 0;

    const cyberDone = cyberProgress.filter((c) => c.status === 'completed').length;
    const cyberPct =
      CYBERSECURITY_TOPICS.length > 0 ? Math.round((cyberDone / CYBERSECURITY_TOPICS.length) * 100) : 0;

    const daDone = analyticsProgress.filter((a) => a.status === 'completed').length;
    const daPct =
      DATA_ANALYTICS_TOPICS.length > 0 ? Math.round((daDone / DATA_ANALYTICS_TOPICS.length) * 100) : 0;

    return {
      pathTracks: [
        { label: 'DSA Fundamentals', pct: dsaPct, tab: 'dsa' as AppModuleId },
        { label: 'Cybersecurity Basics', pct: cyberPct, tab: 'cybersecurity' as AppModuleId },
        { label: 'Data Analytics', pct: daPct, tab: 'analytics_center' as AppModuleId },
      ],
      activeTrackProgressPct: Math.round((dsaPct + cyberPct + daPct) / 3),
      activeTopicsDone: dsaSolved + cyberDone + daDone,
    };
  }, [analyticsProgress, cyberProgress, dsaProblems]);

  const handleQuickAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = quickTaskTitle.trim();
    if (!title) return;
    setAddingTask(true);
    const ok = await createItem('studyTasks', generateDocId('task'), {
      title: title.slice(0, 140),
      description: '',
      subject: quickTaskSubject,
      priority: 'medium',
      status: 'pending',
      dueDate: todayStr,
      reminderAt: '',
      completedAt: '',
    });
    setAddingTask(false);
    if (ok) {
      setQuickTaskTitle('');
      setShowQuickTaskForm(false);
      pushToast('Study task added to today’s plan.', 'success');
    }
  };

  const askMentor = async (rawPrompt: string) => {
    const q = rawPrompt.trim();
    if (!q || aiAsking) return;

    const userTurn: MentorTurn = { id: `u-${Date.now()}`, role: 'user', text: q };
    setMentorHistory((prev) => [...prev.slice(-5), userTurn]);
    setAiQuestion('');
    setAiAsking(true);

    const runLocalFallback = () => {
      const local = buildLocalChatbotReply({
        prompt: q,
        agentId: 'auto',
        notes,
        knowledgeDocs,
        aiMemories,
        mistakeRecords,
        dsaProblems,
        studyTasks,
        metrics,
      });
      setMentorHistory((prev) => [
        ...prev.slice(-5),
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: local.reply,
          provider: local.providerLabel,
        },
      ]);
    };

    if (!isOnline) {
      runLocalFallback();
      setAiAsking(false);
      return;
    }

    try {
      const res = await fetch('/api/ai-tutor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: q, mode: 'explain_simple' }),
      });
      const data = await res.json();
      if (!res.ok || !data?.reply) {
        runLocalFallback();
      } else {
        setMentorHistory((prev) => [
          ...prev.slice(-5),
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: data.reply,
            provider: data.providerLabel || 'HORIZON AI',
          },
        ]);
      }
    } catch {
      runLocalFallback();
    } finally {
      setAiAsking(false);
    }
  };

  const handleInlineAiAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    await askMentor(aiQuestion);
  };

  // KPI sparklines computed strictly from real data (flat zero baseline at zero-start)
  const studySpark = useMemo(
    () => buildSparklinePoints(dayBuckets.slice(-7).map((b) => b.minutes)),
    [dayBuckets]
  );
  const tasksSpark = useMemo(
    () => buildSparklinePoints(dayBuckets.slice(-7).map((b) => b.tasks)),
    [dayBuckets]
  );
  const trackSpark = useMemo(() => {
    const v = activeTrackProgressPct;
    return buildSparklinePoints(
      v === 0
        ? [0, 0, 0, 0, 0, 0, 0]
        : [0, Math.round(v * 0.25), Math.round(v * 0.45), Math.round(v * 0.6), Math.round(v * 0.8), Math.round(v * 0.9), v]
    );
  }, [activeTrackProgressPct]);
  const projectsSpark = useMemo(() => {
    const p = projects.length;
    return buildSparklinePoints(p === 0 ? [0, 0, 0, 0, 0, 0, 0] : [0, 0, Math.max(0, p - 1), p, p, p, p]);
  }, [projects.length]);

  // Main Analytics SVG chart geometry (340 x 112)
  const analyticsGeometry = useMemo(() => {
    const w = 340;
    const h = 112;
    const vals = dayBuckets.map((b) => b.minutes);
    const max = Math.max(...vals, 0);
    const stepX = vals.length > 1 ? w / (vals.length - 1) : w;

    if (max === 0) {
      const y = h - 6;
      return {
        line: `M 0 ${y} L ${w} ${y}`,
        area: `M 0 ${y} L ${w} ${y} L ${w} ${h} L 0 ${h} Z`,
        points: vals.map((_, i) => ({ x: i * stepX, y })),
      };
    }

    const pts = vals.map((v, i) => ({
      x: Math.round(i * stepX * 10) / 10,
      y: Math.round((h - 8 - (v / max) * (h - 22)) * 10) / 10,
    }));
    const line = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
    const area = `${line} L ${w} ${h} L 0 ${h} Z`;
    return { line, area, points: pts };
  }, [dayBuckets]);

  const kpiCards = [
    {
      label: 'Study Time',
      numValue: metrics.totalStudyHours,
      decimals: 1,
      suffix: '',
      unit: 'h',
      delta: metrics.totalStudyHours > 0 ? `+${metrics.practiceSessions} sessions` : '+0%',
      deltaColor: 'text-[#873CFF] dark:text-[#B66BFF]',
      stroke: '#B66BFF',
      fill: 'rgba(135, 60, 255, 0.24)',
      iconBg: 'bg-gradient-to-br from-[#873CFF]/25 to-[#B66BFF]/20 border-[#B66BFF]/40 text-[#873CFF] dark:text-[#B66BFF]',
      icon: Clock,
      spark: studySpark,
    },
    {
      label: 'Tasks',
      numValue: metrics.completedTasks,
      decimals: 0,
      suffix: '',
      unit: '',
      delta: metrics.completedTasks > 0 ? `${metrics.pendingTasks} left` : '+0%',
      deltaColor: 'text-emerald-600 dark:text-[#00E6A0]',
      stroke: '#00E6A0',
      fill: 'rgba(0, 230, 160, 0.22)',
      iconBg: 'bg-gradient-to-br from-[#00E6A0]/25 to-[#28E5FF]/15 border-[#00E6A0]/40 text-emerald-600 dark:text-[#00E6A0]',
      icon: CheckCircle2,
      spark: tasksSpark,
    },
    {
      label: 'Track Progress',
      numValue: activeTrackProgressPct,
      decimals: 0,
      suffix: '%',
      unit: '',
      delta: activeTopicsDone > 0 ? `${activeTopicsDone} topics` : '+0%',
      deltaColor: 'text-[#258BFF] dark:text-[#28E5FF]',
      stroke: '#28E5FF',
      fill: 'rgba(40, 229, 255, 0.22)',
      iconBg: 'bg-gradient-to-br from-[#28E5FF]/25 to-[#258BFF]/20 border-[#28E5FF]/40 text-[#258BFF] dark:text-[#28E5FF]',
      icon: GraduationCap,
      spark: trackSpark,
    },
    {
      label: 'Projects',
      numValue: projects.length,
      decimals: 0,
      suffix: '',
      unit: '',
      delta: metrics.projectsCompleted > 0 ? `${metrics.projectsCompleted} done` : '+0%',
      deltaColor: 'text-fuchsia-500 dark:text-[#B66BFF]',
      stroke: '#258BFF',
      fill: 'rgba(37, 139, 255, 0.24)',
      iconBg: 'bg-gradient-to-br from-[#258BFF]/25 to-[#873CFF]/20 border-[#258BFF]/40 text-[#258BFF] dark:text-[#28E5FF]',
      icon: FolderGit2,
      spark: projectsSpark,
    },
  ];

  const streakPercent = Math.min(100, Math.round((metrics.learningStreak / 7) * 100));
  const lastMentorTurn = mentorHistory[mentorHistory.length - 1];

  return (
    <div className={`space-y-5 ${depthOn ? 'holographic-stage' : ''}`}>
      {/* Spatial Controls Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('personal_universe')}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl glass-panel-subtle clay-chip text-xs font-medium text-slate-700 dark:text-[#F5F5FF] hover:border-[#28E5FF]/55 transition-all"
          >
            <Globe2 className="w-3.5 h-3.5 text-[#873CFF] dark:text-[#28E5FF]" />
            <span>Personal Universe</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => updatePreferences({ holographicDepth: preferences.holographicDepth === false })}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-medium transition-all clay-chip ${
            depthOn
              ? 'bg-[#28E5FF]/15 border border-[#28E5FF]/45 text-cyan-700 dark:text-[#28E5FF]'
              : 'glass-panel-subtle text-slate-600 dark:text-slate-300'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>3D Depth: {depthOn ? 'On' : 'Off'}</span>
        </button>
      </div>

      {/* ROW 1: Spatial Cosmic Hero + Right Telemetry Stack */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Hero Cosmic Card with Gentle Spatial Parallax */}
        <AnimatedGlassCard
          reducedMotion={preferences.reducedMotion}
          delay={0.02}
          className={`lg:col-span-9 relative rounded-3xl overflow-hidden glass-panel-elevated glass-panel-glow ${cardDepthClass} min-h-[244px] flex items-center`}
        >
          <div
            onMouseMove={handleHeroMove}
            onMouseLeave={resetHeroMove}
            className="relative w-full h-full flex items-center"
          >
            <img
              src="/src/assets/images/horizon_spatial_hero_1796018932526.jpg"
              alt="HORIZON 3.0 spatial cosmic planetary horizon"
              referrerPolicy="no-referrer"
              style={
                depthOn
                  ? {
                      transform: `translate3d(${heroOffset.x}px, ${heroOffset.y}px, 0) scale(1.05)`,
                      transition: 'transform 0.35s cubic-bezier(0.16, 1, 0.3, 1)',
                    }
                  : undefined
              }
              className="absolute inset-0 w-full h-full object-cover object-right"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#07091B]/95 via-[#160D35]/72 to-[#07091B]/18" />

            {/* Subtle floating orbital glass accent */}
            <div
              aria-hidden="true"
              className="hidden sm:block absolute right-8 top-6 w-24 h-24 rounded-full border border-[#28E5FF]/25 bg-[#28E5FF]/5 backdrop-blur-sm pointer-events-none"
            />

            <div className="relative z-10 p-6 sm:p-8 max-w-xl space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-white/10 backdrop-blur-md border border-white/20 text-xs font-medium text-[#28E5FF]">
                  <Globe2 className="w-3.5 h-3.5" />
                  <span>Personal Universe</span>
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#873CFF]/20 backdrop-blur-md border border-[#B66BFF]/30 text-xs font-medium text-[#F5F5FF]">
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  <span>{greetingLabel}</span>
                </span>
              </div>

              <div className="space-y-1.5">
                <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F5F5FF] [text-wrap:balance]">
                  Hey, {firstName}!
                </h1>
                <p className="text-sm sm:text-base text-slate-200/95">
                  Keep going. Your spatial learning command center is synced and ready.
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  onNavigate(
                    ['dashboard', 'learning', 'bca_subjects', 'coding_arena', 'skill_galaxy', 'voice_companion', 'gamification'].includes(
                      lastActiveModule
                    )
                      ? 'planner'
                      : lastActiveModule
                  )
                }
                className="btn-cosmic-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold"
              >
                <span>Continue Learning</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </AnimatedGlassCard>

        {/* Right Stack: Live Date/Time + Learning Streak */}
        <div className="lg:col-span-3 flex flex-col gap-5">
          {/* Date & Live 12h Clock Card */}
          <AnimatedGlassCard
            reducedMotion={preferences.reducedMotion}
            delay={0.06}
            className={`glass-panel glass-panel-glow ${cardDepthClass} rounded-3xl p-5 flex-1 flex flex-col justify-center space-y-2.5`}
          >
            <div className="flex items-center gap-2.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              <div className="w-8 h-8 rounded-xl clay-icon bg-gradient-to-br from-[#873CFF]/25 to-[#258BFF]/20 border border-[#B66BFF]/35 flex items-center justify-center text-[#873CFF] dark:text-[#B66BFF] shrink-0">
                <Calendar className="w-4 h-4" />
              </div>
              <span className="truncate font-medium">{formattedDate}</span>
            </div>
            <div className="font-mono-num text-2xl sm:text-3xl font-bold text-slate-900 dark:text-[#F5F5FF] tracking-tight">
              {formattedClock.timePart}{' '}
              <span className="text-base sm:text-lg font-semibold text-[#873CFF] dark:text-[#28E5FF]">
                {formattedClock.ampm}
              </span>
            </div>
          </AnimatedGlassCard>

          {/* Learning Streak Card */}
          <AnimatedGlassCard
            reducedMotion={preferences.reducedMotion}
            delay={0.1}
            className={`glass-panel glass-panel-glow ${cardDepthClass} rounded-3xl p-5 flex-1 flex items-center justify-between gap-3`}
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-2xl clay-icon bg-gradient-to-br from-amber-500/25 to-rose-500/20 border border-amber-400/35 flex items-center justify-center shrink-0">
                <Flame
                  className={`w-6 h-6 ${
                    metrics.learningStreak > 0 ? 'text-amber-400' : 'text-amber-400/80'
                  }`}
                />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Learning Streak</p>
                <p className="font-mono-num text-2xl font-bold text-slate-900 dark:text-[#F5F5FF] leading-tight">
                  {metrics.learningStreak}{' '}
                  <span className="text-xs font-sans font-normal text-slate-500 dark:text-slate-300">
                    {metrics.learningStreak === 1 ? 'Day' : 'Days'}
                  </span>
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {metrics.learningStreak === 0 ? 'Start your streak!' : 'Active daily momentum'}
                </p>
              </div>
            </div>

            <AnimatedProgressRing
              percent={streakPercent}
              size={58}
              strokeWidth={4}
              gradientId="dashStreakGrad"
              fromColor="#28E5FF"
              toColor="#873CFF"
            />
          </AnimatedGlassCard>
        </div>
      </div>

      {/* ROW 2: 4 Spatial KPI Cards with Clay Icon Wells & Sparklines */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpiCards.map((kpi, idx) => {
          const Icon = kpi.icon;
          return (
            <AnimatedGlassCard
              key={kpi.label}
              reducedMotion={preferences.reducedMotion}
              delay={0.04 * (idx + 1)}
              className={`glass-panel glass-panel-glow ${cardDepthClass} rounded-3xl p-4 sm:p-5 flex items-center justify-between gap-3`}
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <div className={`w-11 h-11 rounded-2xl clay-icon border flex items-center justify-center shrink-0 ${kpi.iconBg}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium truncate">
                    {kpi.label}
                  </p>
                  <p className="font-mono-num text-2xl font-bold text-slate-900 dark:text-[#F5F5FF] mt-0.5">
                    <AnimatedCounter
                      value={kpi.numValue}
                      decimals={kpi.decimals}
                      suffix={kpi.suffix}
                      reducedMotion={preferences.reducedMotion}
                    />
                    {kpi.unit && (
                      <span className="text-sm font-normal text-slate-500 dark:text-slate-400 ml-1">
                        {kpi.unit}
                      </span>
                    )}
                  </p>
                  <p className={`text-[11px] font-mono-num font-medium mt-0.5 ${kpi.deltaColor}`}>
                    {kpi.delta}
                  </p>
                </div>
              </div>

              <svg className="w-24 h-9 shrink-0 overflow-visible" viewBox="0 0 104 34" aria-hidden="true">
                <path d={kpi.spark.area} fill={kpi.fill} />
                <path
                  d={kpi.spark.line}
                  fill="none"
                  stroke={kpi.stroke}
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </AnimatedGlassCard>
          );
        })}
      </div>

      {/* ROW 3: Today's Study Plan · Your Learning Path · Interactive Spatial AI Mentor */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-5">
        {/* Today's Study Plan */}
        <div className={`xl:col-span-4 glass-panel glass-panel-glow ${cardDepthClass} rounded-3xl p-5 flex flex-col justify-between space-y-4`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl clay-icon bg-[#873CFF]/20 border border-[#B66BFF]/35 flex items-center justify-center text-[#873CFF] dark:text-[#B66BFF] shrink-0">
                <CalendarDays className="w-4 h-4" />
              </div>
              <h2 className="font-display text-sm sm:text-base font-semibold text-slate-900 dark:text-[#F5F5FF] truncate">
                Today&apos;s Study Plan
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('planner')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#873CFF] dark:text-[#28E5FF] hover:underline shrink-0"
            >
              <span>View All</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          {showQuickTaskForm ? (
            <form onSubmit={handleQuickAddTask} className="space-y-3 my-auto">
              <input
                type="text"
                value={quickTaskTitle}
                onChange={(e) => setQuickTaskTitle(e.target.value)}
                placeholder="Task title (e.g., Revise DBMS 3NF)..."
                maxLength={140}
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/80 dark:bg-[#07091B]/70 border border-slate-200 dark:border-[#B66BFF]/25 text-xs sm:text-sm text-slate-900 dark:text-[#F5F5FF] focus:outline-none focus:ring-2 focus:ring-[#28E5FF]"
              />
              <select
                value={quickTaskSubject}
                onChange={(e) => setQuickTaskSubject(e.target.value)}
                aria-label="Task subject"
                className="w-full px-3.5 py-2 rounded-xl bg-white/80 dark:bg-[#07091B]/70 border border-slate-200 dark:border-[#B66BFF]/25 text-xs text-slate-800 dark:text-slate-200"
              >
                <option value="DSA">DSA</option>
                <option value="Cybersecurity">Cybersecurity</option>
                <option value="Data Analytics">Data Analytics</option>
                <option value="Web Dev">Web Dev</option>
                <option value="General CS">General CS</option>
              </select>
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={addingTask || !quickTaskTitle.trim()}
                  className="flex-1 py-2 rounded-xl btn-cosmic-primary text-xs font-semibold disabled:opacity-50"
                >
                  {addingTask ? 'Adding...' : 'Save Task'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowQuickTaskForm(false)}
                  className="px-3 py-2 rounded-xl text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : todayTasks.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center space-y-3 py-2">
              <div className="w-28 h-24 rounded-2xl overflow-hidden border border-[#B66BFF]/25 shadow-lg shadow-[#873CFF]/20">
                <img
                  src="/src/assets/images/card_study_calendar_1795856833970.jpg"
                  alt="Study planner calendar artwork"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-slate-900 dark:text-[#F5F5FF]">No tasks for today</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Add your first task to get started!
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowQuickTaskForm(true)}
                className="btn-cosmic-primary inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Task</span>
              </button>
            </div>
          ) : (
            <div className="flex-1 flex flex-col justify-between space-y-3">
              <div className="space-y-2">
                {todayTasks.map((task) => (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => {
                      const nextStatus = task.status === 'completed' ? 'pending' : 'completed';
                      updateItem('studyTasks', task.id, {
                        status: nextStatus,
                        completedAt: nextStatus === 'completed' ? todayStr : '',
                      });
                    }}
                    className="w-full flex items-center gap-2.5 p-2.5 rounded-2xl glass-panel-subtle hover:border-[#28E5FF]/45 text-left transition-colors"
                  >
                    {task.status === 'completed' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 dark:text-[#00E6A0] shrink-0" />
                    ) : (
                      <Circle className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-xs font-medium truncate ${
                          task.status === 'completed'
                            ? 'line-through text-slate-400'
                            : 'text-slate-900 dark:text-[#F5F5FF]'
                        }`}
                      >
                        {task.title}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {task.subject}
                        {task.dueDate ? ` · ${task.dueDate}` : ''}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setShowQuickTaskForm(true)}
                className="w-full btn-cosmic-primary inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Task</span>
              </button>
            </div>
          )}
        </div>

        {/* Your Learning Path */}
        <div className={`xl:col-span-4 glass-panel glass-panel-glow ${cardDepthClass} rounded-3xl p-5 flex flex-col justify-between space-y-4 relative overflow-hidden`}>
          <div className="flex items-start justify-between gap-2 relative z-10">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-[#F5F5FF]">
                Your Learning Path
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Track your progress step by step
              </p>
            </div>
          </div>

          <div className="grid grid-cols-12 items-center gap-3 relative z-10">
            <div className="col-span-5 flex flex-col items-center justify-center">
              <AnimatedProgressRing
                percent={activeTrackProgressPct}
                size={86}
                strokeWidth={6}
                gradientId="dashPathRing"
                fromColor="#28E5FF"
                toColor="#873CFF"
                label={`${activeTrackProgressPct}%`}
              />
            </div>

            <div className="col-span-7 flex justify-end">
              <div className="w-32 h-24 rounded-2xl overflow-hidden border border-[#B66BFF]/25 shadow-lg shadow-[#873CFF]/25">
                <img
                  src="/src/assets/images/card_learning_books_1795856833211.jpg"
                  alt="Holographic books artwork"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          <div className="flex items-end justify-between gap-3 relative z-10 pt-1">
            <div className="space-y-1.5 min-w-0 flex-1">
              {pathTracks.map((track) => (
                <button
                  key={track.label}
                  type="button"
                  onClick={() => onNavigate(track.tab)}
                  className="w-full flex items-center gap-2 text-left text-xs text-slate-700 dark:text-slate-200 hover:text-[#28E5FF] transition-colors"
                >
                  <span
                    className={`w-2.5 h-2.5 rounded-full border shrink-0 ${
                      track.pct > 0
                        ? 'bg-[#00E6A0] border-[#00E6A0] shadow-sm shadow-[#00E6A0]/60'
                        : 'border-slate-400/60'
                    }`}
                  />
                  <span className="truncate flex-1">{track.label}</span>
                  <span className="font-mono-num text-[11px] text-slate-400">{track.pct}%</span>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => onNavigate('smart_practice')}
              className="btn-cosmic-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold shrink-0"
            >
              <span>Practice Now</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Interactive Spatial AI Mentor Card */}
        <div className={`md:col-span-2 xl:col-span-4 glass-panel-elevated glass-panel-glow ${cardDepthClass} rounded-3xl p-5 flex flex-col justify-between space-y-3 relative overflow-hidden`}>
          <div className="flex items-start justify-between gap-2 relative z-10">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl clay-icon bg-gradient-to-br from-[#873CFF]/25 to-[#28E5FF]/20 border border-[#28E5FF]/35 flex items-center justify-center text-[#258BFF] dark:text-[#28E5FF] shrink-0">
                <Bot className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-[#F5F5FF]">
                  AI Mentor
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Spatial holographic companion
                </p>
              </div>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-full glass-panel-subtle ${
                aiStatusOnline ? 'text-emerald-600 dark:text-[#00E6A0]' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  aiStatusOnline ? 'bg-[#00E6A0] shadow-[0_0_8px_#00E6A0]' : 'bg-slate-400'
                }`}
              />
              {aiStatusOnline ? 'Online' : 'Local Mode'}
            </span>
          </div>

          {/* 3D Floating Holographic Orb + Mini Message History */}
          <div className="grid grid-cols-12 items-center gap-3 relative z-10">
            <div className="col-span-4 flex flex-col items-center gap-1.5">
              <div
                className={`rounded-2xl bg-[#07091B] border p-1 transition-all ${
                  aiAsking
                    ? 'border-[#28E5FF]/70 shadow-[0_0_24px_rgba(40,229,255,0.45)]'
                    : 'border-[#B66BFF]/35 shadow-lg shadow-[#873CFF]/25'
                }`}
              >
                <ThreeAiCoreOrb
                  state={aiAsking ? 'thinking' : lastMentorTurn?.role === 'assistant' ? 'speaking' : aiCoreState}
                  size="sm"
                  paused={aiDrawerOpen}
                  onClick={() => setAiDrawerOpen(true)}
                />
              </div>
              <button
                type="button"
                onClick={() => setAiDrawerOpen(true)}
                className="text-[10px] font-semibold text-[#258BFF] dark:text-[#28E5FF] hover:underline"
              >
                Open AI Core
              </button>
            </div>

            <div
              ref={mentorFeedRef}
              className="col-span-8 max-h-36 overflow-y-auto space-y-2 pr-1"
            >
              {mentorHistory.length === 0 ? (
                <div className="rounded-2xl glass-panel-subtle p-3 border border-[#B66BFF]/25 space-y-1">
                  <p className="text-xs font-medium text-slate-800 dark:text-[#F5F5FF]">
                    Ready to assist, {firstName}.
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    Tap a quick prompt below or ask about DSA, Cybersecurity, or your daily study plan.
                  </p>
                </div>
              ) : (
                mentorHistory.map((turn) => (
                  <div
                    key={turn.id}
                    className={`rounded-2xl p-2.5 text-xs leading-relaxed ${
                      turn.role === 'user'
                        ? 'bg-[#873CFF]/15 border border-[#873CFF]/30 text-slate-900 dark:text-[#F5F5FF] ml-3'
                        : 'glass-panel-subtle border border-[#28E5FF]/25 text-slate-800 dark:text-slate-100'
                    }`}
                  >
                    <p className="whitespace-pre-wrap line-clamp-4">{turn.text}</p>
                    {turn.role === 'assistant' && turn.provider && (
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                        {turn.provider}
                      </p>
                    )}
                  </div>
                ))
              )}

              {aiAsking && (
                <div className="rounded-2xl glass-panel-subtle p-2.5 flex items-center gap-2 text-xs text-[#28E5FF]">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Thinking...</span>
                </div>
              )}

              {mentorHistory.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const lastUser = [...mentorHistory].reverse().find((t) => t.role === 'user');
                    setAiHandoffQuestion(lastUser?.text || null);
                    onNavigate('ai_tutor');
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#258BFF] dark:text-[#28E5FF] hover:underline"
                >
                  <span>Continue in Full Chat</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          {/* Quick Question Suggestions */}
          <div className="relative z-10 flex flex-wrap gap-1.5">
            {MENTOR_QUICK_PROMPTS.map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={aiAsking}
                onClick={() => askMentor(chip)}
                className="px-2.5 py-1 rounded-lg glass-panel-subtle clay-chip text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:border-[#28E5FF]/55 hover:text-[#258BFF] dark:hover:text-[#28E5FF] disabled:opacity-50 transition-colors"
              >
                {chip}
              </button>
            ))}
          </div>

          <form onSubmit={handleInlineAiAsk} className="relative z-10 flex items-center gap-2">
            <input
              type="text"
              value={aiQuestion}
              onChange={(e) => setAiQuestion(e.target.value)}
              placeholder="Ask your AI Mentor..."
              maxLength={400}
              className="flex-1 min-w-0 px-3.5 py-2 rounded-xl bg-white/80 dark:bg-[#07091B]/75 border border-slate-200 dark:border-[#B66BFF]/25 text-xs text-slate-900 dark:text-[#F5F5FF] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#28E5FF]"
            />
            <button
              type="submit"
              disabled={aiAsking || !aiQuestion.trim()}
              aria-label="Ask AI Mentor"
              className="w-9 h-9 rounded-xl btn-cosmic-primary flex items-center justify-center shrink-0 disabled:opacity-50"
            >
              {aiAsking ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            </button>
          </form>
        </div>
      </div>

      {/* ROW 4: Your Analytics · Upcoming Deadlines · Daily Focus Goal & Career Spotlight */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-5">
        {/* Your Analytics */}
        <div className={`xl:col-span-5 glass-panel glass-panel-glow ${cardDepthClass} rounded-3xl p-5 flex flex-col justify-between space-y-3`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl clay-icon bg-[#28E5FF]/15 border border-[#28E5FF]/35 flex items-center justify-center text-[#258BFF] dark:text-[#28E5FF]">
                <BarChart3 className="w-4 h-4" />
              </div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-[#F5F5FF]">
                Your Analytics
              </h2>
            </div>

            <div className="inline-flex p-0.5 rounded-xl glass-panel-subtle text-[11px]">
              <button
                type="button"
                onClick={() => setAnalyticsRange('week')}
                className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${
                  analyticsRange === 'week' ? 'bg-[#873CFF] text-white' : 'text-slate-500 dark:text-slate-300'
                }`}
              >
                This Week
              </button>
              <button
                type="button"
                onClick={() => setAnalyticsRange('14days')}
                className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${
                  analyticsRange === '14days' ? 'bg-[#873CFF] text-white' : 'text-slate-500 dark:text-slate-300'
                }`}
              >
                14 Days
              </button>
            </div>
          </div>

          <div className="relative pt-2">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                {hoveredDayIdx !== null && dayBuckets[hoveredDayIdx]
                  ? `${dayBuckets[hoveredDayIdx].label} · ${dayBuckets[hoveredDayIdx].minutes} min`
                  : 'Hover points for daily minutes'}
              </span>
              <div className="px-3 py-1.5 rounded-xl glass-panel-subtle border border-[#28E5FF]/30 text-right">
                <p className="font-mono-num text-sm font-bold text-slate-900 dark:text-[#F5F5FF]">
                  {totalRangeHours}h
                </p>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">Study Time</p>
              </div>
            </div>

            <svg className="w-full h-28 overflow-visible" viewBox="0 0 340 112" aria-label="Study time chart">
              <defs>
                <linearGradient id="analyticsAreaFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#28E5FF" stopOpacity="0.38" />
                  <stop offset="100%" stopColor="#873CFF" stopOpacity="0.02" />
                </linearGradient>
                <linearGradient id="analyticsLineGrad" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#873CFF" />
                  <stop offset="50%" stopColor="#28E5FF" />
                  <stop offset="100%" stopColor="#258BFF" />
                </linearGradient>
              </defs>
              {[28, 56, 84].map((gy) => (
                <line
                  key={gy}
                  x1="0"
                  y1={gy}
                  x2="340"
                  y2={gy}
                  stroke="currentColor"
                  strokeDasharray="3 4"
                  className="text-slate-300/40 dark:text-white/10"
                />
              ))}
              <path d={analyticsGeometry.area} fill="url(#analyticsAreaFill)" />
              <path
                d={analyticsGeometry.line}
                fill="none"
                stroke="url(#analyticsLineGrad)"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {analyticsGeometry.points.map((pt, idx) => (
                <circle
                  key={idx}
                  cx={pt.x}
                  cy={pt.y}
                  r={hoveredDayIdx === idx ? 5.5 : totalRangeHours > 0 ? 3.5 : 2.5}
                  fill={hoveredDayIdx === idx ? '#00E6A0' : '#28E5FF'}
                  stroke="#07091B"
                  strokeWidth="1.5"
                  className="cursor-pointer transition-all"
                  onMouseEnter={() => setHoveredDayIdx(idx)}
                  onMouseLeave={() => setHoveredDayIdx(null)}
                />
              ))}
            </svg>

            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              {dayBuckets
                .filter((_, idx) => analyticsRange === 'week' || idx % 2 === 0)
                .map((b) => (
                  <span key={b.iso}>{b.label}</span>
                ))}
            </div>
          </div>
        </div>

        {/* Upcoming Deadlines */}
        <div className={`xl:col-span-4 glass-panel glass-panel-glow ${cardDepthClass} rounded-3xl p-5 flex flex-col justify-between space-y-3`}>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl clay-icon bg-amber-500/20 border border-amber-400/35 flex items-center justify-center text-amber-400 shrink-0">
                <Clock className="w-4 h-4" />
              </div>
              <h2 className="font-display text-sm sm:text-base font-semibold text-slate-900 dark:text-[#F5F5FF] truncate">
                Upcoming Deadlines
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('planner')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#873CFF] dark:text-[#28E5FF] hover:underline shrink-0"
            >
              <span>View All</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          {upcomingDeadlines.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center space-y-2.5 py-2">
              <div className="w-24 h-24 rounded-2xl overflow-hidden border border-[#28E5FF]/25 shadow-lg shadow-[#28E5FF]/20">
                <img
                  src="/src/assets/images/card_deadline_hourglass_1795856835672.jpg"
                  alt="Crystal hourglass illustration"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-[#F5F5FF]">
                  No upcoming Deadlines
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">Stay relaxed!</p>
              </div>
            </div>
          ) : (
            <div className="flex-1 space-y-2.5">
              {upcomingDeadlines.map((dl) => (
                <button
                  key={dl.id}
                  type="button"
                  onClick={() => onNavigate(dl.tab)}
                  className="w-full p-3 rounded-2xl glass-panel-subtle hover:border-[#28E5FF]/50 flex items-center justify-between gap-2 text-left transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 dark:text-[#F5F5FF] truncate">
                      {dl.title}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{dl.kind}</p>
                  </div>
                  <span className="font-mono-num text-[11px] text-amber-500 dark:text-amber-300 shrink-0">
                    {dl.dueDate}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Daily Focus Goal + Career Spotlight Column */}
        <div className="md:col-span-2 xl:col-span-3 flex flex-col gap-5">
          {/* Daily Focus Goal Widget */}
          <div className={`glass-panel glass-panel-glow ${cardDepthClass} rounded-3xl p-5 space-y-3`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl clay-icon bg-[#00E6A0]/15 border border-[#00E6A0]/35 flex items-center justify-center text-emerald-600 dark:text-[#00E6A0] shrink-0">
                  <Target className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-[#F5F5FF] truncate">
                    Daily Focus Goal
                  </h2>
                  <p className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400">
                    {todayMinutes} / {dailyGoalMinutes} min · {dailyGoalPct}%
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('planner')}
                aria-label="Start focus timer"
                className="w-8 h-8 rounded-xl btn-cosmic-primary flex items-center justify-center shrink-0"
              >
                <Play className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#28E5FF] via-[#258BFF] to-[#00E6A0] transition-all duration-300"
                style={{ width: `${dailyGoalPct}%` }}
              />
            </div>
          </div>

          {/* Build a Better Future Card */}
          <div className={`flex-1 glass-panel glass-panel-glow ${cardDepthClass} rounded-3xl overflow-hidden flex flex-col justify-between relative min-h-[165px]`}>
            <img
              src="/src/assets/images/card_future_laptop_1795856834898.jpg"
              alt="Glowing developer laptop"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover object-bottom opacity-85"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#07091B]/92 via-[#160D35]/78 to-[#07091B]/55" />

            <div className="relative z-10 p-5 flex flex-col justify-between h-full space-y-3">
              <div className="space-y-1">
                <h2 className="font-display text-base font-bold text-[#F5F5FF]">
                  Build a Better Future
                </h2>
                <p className="text-xs text-slate-200 leading-relaxed">
                  Master skills, ship real projects, and accelerate your career path.
                </p>
              </div>

              <button
                type="button"
                onClick={() => onNavigate('career')}
                className="btn-cosmic-primary inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold w-full"
              >
                <span>Career Center</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ROW 5: Holographic AI Insights */}
      <HolographicInsightsPanel focusArea="overall" onNavigate={onNavigate} />
    </div>
  );
};
