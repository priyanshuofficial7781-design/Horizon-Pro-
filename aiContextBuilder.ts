import {
  AiContextModuleKey,
  AiMemory,
  CareerMilestone,
  CodingProgress,
  Course,
  CourseProgress,
  CybersecurityProgress,
  DataAnalyticsProgress,
  DerivedMetrics,
  DsaProblem,
  GoalItem,
  Note,
  Project,
  ResumeProfile,
  StudySession,
  StudyTask,
  UserPreferences,
  UserProfile,
} from '../types/horizon';

export interface WorkspaceContextData {
  profile: UserProfile | null;
  preferences: UserPreferences;
  metrics: DerivedMetrics;
  studyTasks: StudyTask[];
  studySessions: StudySession[];
  courses: Course[];
  courseProgress: CourseProgress[];
  dsaProblems: DsaProblem[];
  cyberProgress: CybersecurityProgress[];
  analyticsProgress: DataAnalyticsProgress[];
  projects: Project[];
  notes: Note[];
  careerMilestones: CareerMilestone[];
  resumeProfile: ResumeProfile | null;
  aiMemories?: AiMemory[];
  codingProgress?: CodingProgress[];
  goals?: GoalItem[];
}

export function buildAuthorizedWorkspaceSummary(data: WorkspaceContextData): {
  authorized: boolean;
  activeModules: AiContextModuleKey[];
  summaryText: string;
} {
  const { preferences, profile, metrics } = data;
  if (!preferences.aiDataOptIn) {
    return {
      authorized: false,
      activeModules: [],
      summaryText: '',
    };
  }

  const allowed = new Set<AiContextModuleKey>(
    preferences.aiAllowedModules && preferences.aiAllowedModules.length > 0
      ? preferences.aiAllowedModules
      : ['planner', 'notes', 'learning', 'dsa', 'projects', 'career', 'coding_arena', 'goals']
  );

  const lines: string[] = [
    `Student: ${profile?.displayName || 'Student'}${profile?.semester ? ` (${profile.semester})` : ''}${profile?.targetRole ? ` · Target Role: ${profile.targetRole}` : ''}`,
    `Daily Goal: ${preferences.dailyGoalMinutes} min/day · Streak: ${metrics.learningStreak} days`,
  ];

  const activeMemories = (data.aiMemories || []).filter((m) => m.active);
  if (activeMemories.length > 0) {
    lines.push(
      `Personal AI Memory (User-Saved): ${activeMemories
        .slice(0, 8)
        .map((m) => `[${m.origin}] ${m.title}: ${m.content.slice(0, 120)}`)
        .join(' | ')}`
    );
  }

  if (allowed.has('planner')) {
    const pending = data.studyTasks.filter((t) => t.status === 'pending').slice(0, 6);
    lines.push(
      `Study Planner: ${metrics.totalStudyHours}h logged (${data.studySessions.length} sessions), ${metrics.completedTasks} tasks completed, ${metrics.pendingTasks} pending.`
    );
    if (pending.length > 0) {
      lines.push(
        `Pending Tasks: ${pending.map((t) => `${t.title} [${t.subject}${t.dueDate ? `, due ${t.dueDate}` : ''}]`).join('; ')}`
      );
    }
  }

  if (allowed.has('goals') && data.goals && data.goals.length > 0) {
    lines.push(
      `Active Goals: ${data.goals
        .filter((g) => g.status === 'active')
        .slice(0, 5)
        .map((g) => `${g.title} (${g.currentValue}/${g.targetValue} ${g.unit})`)
        .join('; ')}`
    );
  }

  if (allowed.has('learning')) {
    const activeTracks = data.courseProgress.filter((c) => c.status !== 'not_started').slice(0, 6);
    lines.push(
      `Courses & Roadmaps: ${metrics.courseProgressPercent}% overall (${metrics.completedLectures} lectures done, ${data.courses.length} custom courses, Cybersecurity ${metrics.cyberProgressPercent}%, Data Analytics ${metrics.analyticsProgressPercent}%).`
    );
    if (activeTracks.length > 0) {
      lines.push(
        `Active Course Topics: ${activeTracks.map((c) => `${c.title} (${c.status})`).join('; ')}`
      );
    }
  }

  if (allowed.has('dsa')) {
    const revisit = data.dsaProblems.filter((p) => p.status === 'revisit' || p.needsRevision).slice(0, 5);
    lines.push(
      `DSA & Coding: ${metrics.dsaSolved} solved out of ${data.dsaProblems.length} tracked (${metrics.dsaProgressPercent}%).`
    );
    if (revisit.length > 0) {
      lines.push(`Needs DSA Revision: ${revisit.map((p) => `${p.title} (${p.topic})`).join('; ')}`);
    }
  }

  if (allowed.has('coding_arena')) {
    const solvedArena = (data.codingProgress || []).filter((p) => p.status === 'solved').length;
    lines.push(
      `Coding Arena: ${solvedArena} problems solved (${metrics.codingAttempts} total runs/attempts).`
    );
  }

  if (allowed.has('projects')) {
    lines.push(
      `Projects: ${data.projects.length} total (${metrics.projectsCompleted} completed). ${data.projects
        .slice(0, 5)
        .map((p) => `${p.title} [${p.status}]`)
        .join('; ')}`
    );
  }

  if (allowed.has('notes')) {
    lines.push(
      `Notes & Revision: ${data.notes.length} notes saved, ${metrics.revisionSessions} revision sessions logged. Recent titles: ${data.notes
        .slice(0, 5)
        .map((n) => n.title)
        .join('; ')}`
    );
  }

  if (allowed.has('career')) {
    const skills = data.resumeProfile?.skills || [];
    lines.push(
      `Career Center: ${metrics.careerProgressPercent}% milestones (${metrics.careerMilestonesCompleted}/${data.careerMilestones.length}), ${metrics.mockInterviewsCompleted} mock interviews, Skills: ${skills.slice(0, 10).join(', ') || 'None added yet'}`
    );
  }

  return {
    authorized: true,
    activeModules: Array.from(allowed),
    summaryText: lines.join('\n').slice(0, 4400),
  };
}

export function buildMetricsSummaryForInsights(data: WorkspaceContextData): string {
  const { metrics, studyTasks, studySessions, projects, dsaProblems, notes, preferences } = data;
  const recentSubjects = Array.from(new Set(studySessions.slice(-10).map((s) => s.subject))).slice(0, 5);
  const overdueOrPending = studyTasks
    .filter((t) => t.status === 'pending')
    .slice(0, 5)
    .map((t) => `${t.title} (${t.subject})`);

  return [
    `Total Learning Activities: ${metrics.totalLearningActivities}`,
    `Study Hours Logged: ${metrics.totalStudyHours}h (${metrics.totalStudyMinutes} min across ${studySessions.length} sessions)`,
    `Daily Goal: ${preferences.dailyGoalMinutes} min/day · Learning Streak: ${metrics.learningStreak} days`,
    `Tasks: ${metrics.completedTasks} completed, ${metrics.pendingTasks} pending${overdueOrPending.length ? ` (${overdueOrPending.join('; ')})` : ''}`,
    `Courses & Roadmaps: ${metrics.courseProgressPercent}% (${metrics.completedLectures} lectures)`,
    `DSA: ${metrics.dsaSolved}/${dsaProblems.length} solved (${metrics.dsaProgressPercent}%) · Coding Arena Solved: ${metrics.codingSolved}`,
    `Cybersecurity: ${metrics.cyberProgressPercent}% · Data Analytics: ${metrics.analyticsProgressPercent}% · Career: ${metrics.careerProgressPercent}%`,
    `Projects: ${metrics.projectsCompleted}/${projects.length} completed · Notes: ${notes.length} · Revisions: ${metrics.revisionSessions}`,
    `Recent Study Subjects: ${recentSubjects.join(', ') || 'None logged yet'}`,
  ].join('\n');
}
