import {
  ConfidenceLevel,
  DailyChallengeQuestion,
  EquippedCosmetics,
  GamificationProfile,
  GamificationRank,
  MasteryTrend,
  TopicMastery,
  TopicMasteryLevel,
} from '../types/horizon';

export const DEFAULT_COSMETICS: EquippedCosmetics = {
  themeAccent: 'cosmic_default',
  profileFrame: 'none',
  avatarBadge: 'none',
  dashboardEffect: 'none',
};

export function createDefaultGamificationProfile(userId: string): GamificationProfile {
  return {
    userId,
    lifetimeXp: 0,
    spendablePoints: 0,
    level: 1,
    rank: 'Beginner',
    currentStreak: 0,
    longestStreak: 0,
    lastActiveDate: '',
    unlockedAchievements: {},
    unlockedRewards: ['cosmic_default', 'none'],
    equippedCosmetics: { ...DEFAULT_COSMETICS },
    personalRecords: {
      bestAccuracy: 0,
      mostQuestionsSession: 0,
      bestWeeklySessions: 0,
      topicsMastered: 0,
    },
  };
}

export function getLocalIsoWeekKey(date = new Date()): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function addDaysToLocalDate(baseIso: string, days: number): string {
  const parts = baseIso.split('-').map(Number);
  const d =
    parts.length === 3 && parts.every((n) => Number.isFinite(n))
      ? new Date(parts[0], parts[1] - 1, parts[2])
      : new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export interface LevelBreakdown {
  level: number;
  currentLevelFloorXp: number;
  nextLevelXp: number;
  xpIntoLevel: number;
  xpNeededForNext: number;
  progressPercent: number;
}

export function computeLevelFromXp(lifetimeXp: number): LevelBreakdown {
  const safeXp = Math.max(0, Math.floor(lifetimeXp));
  let level = 1;
  let floor = 0;
  let cost = 100;

  while (safeXp >= floor + cost && level < 200) {
    floor += cost;
    level += 1;
    cost = 100 + (level - 1) * 60;
  }

  const nextLevelXp = floor + cost;
  const xpIntoLevel = safeXp - floor;
  const progressPercent = Math.min(100, Math.round((xpIntoLevel / Math.max(1, cost)) * 100));

  return {
    level,
    currentLevelFloorXp: floor,
    nextLevelXp,
    xpIntoLevel,
    xpNeededForNext: cost,
    progressPercent,
  };
}

export interface RankGateDefinition {
  rank: GamificationRank;
  minLevel: number;
  minXp: number;
  minMasteredOrStrong: number;
  minStreak: number;
  minActivities: number;
  requirementLabel: string;
}

export const RANK_GATES: RankGateDefinition[] = [
  {
    rank: 'Beginner',
    minLevel: 1,
    minXp: 0,
    minMasteredOrStrong: 0,
    minStreak: 0,
    minActivities: 0,
    requirementLabel: 'Starting rank for every new learner',
  },
  {
    rank: 'Explorer',
    minLevel: 2,
    minXp: 100,
    minMasteredOrStrong: 0,
    minStreak: 0,
    minActivities: 1,
    requirementLabel: 'Reach Level 2 and complete your first activity',
  },
  {
    rank: 'Learner',
    minLevel: 4,
    minXp: 450,
    minMasteredOrStrong: 1,
    minStreak: 1,
    minActivities: 5,
    requirementLabel: 'Reach Level 4 and 1 Improving/Strong topic',
  },
  {
    rank: 'Specialist',
    minLevel: 6,
    minXp: 1000,
    minMasteredOrStrong: 2,
    minStreak: 3,
    minActivities: 12,
    requirementLabel: 'Reach Level 6, 2 Strong+ topics, 3-day streak',
  },
  {
    rank: 'Expert',
    minLevel: 9,
    minXp: 2100,
    minMasteredOrStrong: 4,
    minStreak: 5,
    minActivities: 25,
    requirementLabel: 'Reach Level 9, 4 Strong+ topics, 5-day streak',
  },
  {
    rank: 'Master',
    minLevel: 13,
    minXp: 4000,
    minMasteredOrStrong: 6,
    minStreak: 7,
    minActivities: 45,
    requirementLabel: 'Reach Level 13, 6 Strong+ topics, 7-day streak',
  },
  {
    rank: 'Grandmaster',
    minLevel: 17,
    minXp: 6800,
    minMasteredOrStrong: 9,
    minStreak: 14,
    minActivities: 80,
    requirementLabel: 'Reach Level 17, 9 Strong+ topics, 14-day streak',
  },
];

export function computeRankWithGates(params: {
  level: number;
  lifetimeXp: number;
  strongOrMasteredCount: number;
  longestStreak: number;
  totalActivities: number;
}): { rank: GamificationRank; nextGate: RankGateDefinition | null } {
  let achieved: GamificationRank = 'Beginner';
  let nextGate: RankGateDefinition | null = RANK_GATES[1];

  for (let i = 0; i < RANK_GATES.length; i++) {
    const g = RANK_GATES[i];
    const ok =
      params.level >= g.minLevel &&
      params.lifetimeXp >= g.minXp &&
      params.strongOrMasteredCount >= g.minMasteredOrStrong &&
      params.longestStreak >= g.minStreak &&
      params.totalActivities >= g.minActivities;
    if (ok) {
      achieved = g.rank;
      nextGate = RANK_GATES[i + 1] || null;
    } else {
      nextGate = g;
      break;
    }
  }

  return { rank: achieved, nextGate };
}

/**
 * Transparent 60/40 Topic Mastery Formula:
 * Mastery Score = round(Accuracy% * 0.60 + min(100, revisions * 25) * 0.40)
 * Note: 'Mastered' requires >= 85 score AND at least 3 attempted questions OR 2 revisions
 * so single lucky guesses never inflate mastery to 100%.
 */
export function calculateTopicMastery(params: {
  attemptedCount: number;
  correctCount: number;
  revisionCount: number;
  previousScore?: number;
}): {
  accuracyPercent: number;
  masteryScore: number;
  masteryLevel: TopicMasteryLevel;
  confidence: ConfidenceLevel;
  trend: MasteryTrend;
} {
  const attempted = Math.max(0, params.attemptedCount);
  const correct = Math.max(0, Math.min(attempted, params.correctCount));
  const revisions = Math.max(0, params.revisionCount);

  if (attempted === 0 && revisions === 0) {
    return {
      accuracyPercent: 0,
      masteryScore: 0,
      masteryLevel: 'not_started',
      confidence: 'low',
      trend: 'flat',
    };
  }

  const accuracyPercent = attempted > 0 ? Math.round((correct / attempted) * 100) : 0;
  const revisionScore = Math.min(100, revisions * 25);
  const masteryScore = Math.min(100, Math.max(0, Math.round(accuracyPercent * 0.6 + revisionScore * 0.4)));

  let masteryLevel: TopicMasteryLevel = 'learning';
  if (masteryScore === 0) {
    masteryLevel = 'not_started';
  } else if (masteryScore < 35) {
    masteryLevel = 'learning';
  } else if (masteryScore < 60) {
    masteryLevel = 'improving';
  } else if (masteryScore < 85 || (attempted < 3 && revisions < 2)) {
    masteryLevel = 'strong';
  } else {
    masteryLevel = 'mastered';
  }

  const confidence: ConfidenceLevel =
    masteryScore >= 75 ? 'high' : masteryScore >= 40 ? 'medium' : 'low';

  const prev = params.previousScore ?? masteryScore;
  const trend: MasteryTrend =
    masteryScore > prev ? 'up' : masteryScore < prev ? 'down' : 'flat';

  return { accuracyPercent, masteryScore, masteryLevel, confidence, trend };
}

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  xpReward: number;
  iconName: string;
}

export const ACHIEVEMENTS_CATALOG: AchievementDefinition[] = [
  {
    id: 'first_step',
    title: 'First Step',
    description: 'Complete your first study, practice, or revision action.',
    xpReward: 25,
    iconName: 'Sparkles',
  },
  {
    id: 'first_10_questions',
    title: 'First 10 Questions',
    description: 'Answer 10 questions across Question Generator, QOTD, or Cybersecurity quizzes.',
    xpReward: 40,
    iconName: 'CheckCircle2',
  },
  {
    id: 'mistake_reviewer',
    title: 'Mistake Reviewer',
    description: 'Review and mark 3 captured mistakes as understood.',
    xpReward: 45,
    iconName: 'ShieldCheck',
  },
  {
    id: 'flashcard_explorer',
    title: 'Flashcard Explorer',
    description: 'Complete 10 honest spaced-repetition flashcard reviews.',
    xpReward: 40,
    iconName: 'Layers',
  },
  {
    id: 'seven_day_learner',
    title: 'Seven-Day Learner',
    description: 'Build a 7-day learning streak across genuine study days.',
    xpReward: 75,
    iconName: 'Flame',
  },
  {
    id: 'revision_champion',
    title: 'Revision Champion',
    description: 'Log 20 total revisions across Notes & Flashcards.',
    xpReward: 60,
    iconName: 'RotateCcw',
  },
  {
    id: 'topic_specialist',
    title: 'Topic Specialist',
    description: 'Reach Strong or Mastered status in at least 3 topics.',
    xpReward: 75,
    iconName: 'Target',
  },
  {
    id: 'accuracy_achiever',
    title: 'Accuracy Achiever',
    description: 'Achieve 85%+ accuracy on a 5+ question practice session.',
    xpReward: 50,
    iconName: 'Award',
  },
  {
    id: 'daily_challenge_champion',
    title: 'Daily Challenge Champion',
    description: 'Complete 5 Question of the Day challenges.',
    xpReward: 65,
    iconName: 'CalendarCheck',
  },
  {
    id: 'consistency_master',
    title: 'Consistency Master',
    description: 'Claim 10 Daily Quests or Weekly Missions.',
    xpReward: 80,
    iconName: 'Crown',
  },
  {
    id: 'first_coding_problem',
    title: 'First Coding Problem',
    description: 'Pass verified test cases for your first problem in the Coding Arena.',
    xpReward: 45,
    iconName: 'Terminal',
  },
  {
    id: 'debugging_explorer',
    title: 'Debugging Explorer',
    description: 'Diagnose and pass a challenge in Coding Arena Debug mode.',
    xpReward: 50,
    iconName: 'Bug',
  },
  {
    id: 'project_builder',
    title: 'Project Builder',
    description: 'Create or complete a software project in Project Studio.',
    xpReward: 55,
    iconName: 'Rocket',
  },
];

export interface QuestDefinition {
  id: string;
  periodType: 'daily' | 'weekly';
  title: string;
  description: string;
  target: number;
  xpReward: number;
}

export const DAILY_QUESTS_CATALOG: QuestDefinition[] = [
  {
    id: 'dq_practice_3',
    periodType: 'daily',
    title: 'Active Recall Sprint',
    description: 'Answer 3 questions in Smart Practice, QOTD, or Cybersecurity quizzes today.',
    target: 3,
    xpReward: 30,
  },
  {
    id: 'dq_flashcards_5',
    periodType: 'daily',
    title: 'Memory Refresh',
    description: 'Review 5 flashcards with confidence ratings today.',
    target: 5,
    xpReward: 30,
  },
  {
    id: 'dq_qotd',
    periodType: 'daily',
    title: 'Daily Challenge',
    description: "Complete today's Question of the Day.",
    target: 1,
    xpReward: 25,
  },
  {
    id: 'dq_coding',
    periodType: 'daily',
    title: 'Arena Builder',
    description: 'Run and pass at least 1 coding challenge in Coding Arena today.',
    target: 1,
    xpReward: 35,
  },
];

export const WEEKLY_MISSIONS_CATALOG: QuestDefinition[] = [
  {
    id: 'wm_questions_15',
    periodType: 'weekly',
    title: 'Weekly Practice Marathon',
    description: 'Attempt 15 questions across HORIZON practice activities this week.',
    target: 15,
    xpReward: 80,
  },
  {
    id: 'wm_mistakes_3',
    periodType: 'weekly',
    title: 'Mistake Crusher',
    description: 'Master 3 entries from your Mistake Notebook this week.',
    target: 3,
    xpReward: 70,
  },
];

export interface RewardStoreItem {
  id: string;
  slot: keyof EquippedCosmetics;
  name: string;
  description: string;
  cost: number;
  previewClass: string;
}

export const REWARD_STORE_CATALOG: RewardStoreItem[] = [
  {
    id: 'cosmic_default',
    slot: 'themeAccent',
    name: 'Cosmic Violet & Cyan',
    description: 'Classic HORIZON nebula ring and gradient highlight.',
    cost: 0,
    previewClass: 'from-violet-500 to-cyan-400',
  },
  {
    id: 'aurora_emerald',
    slot: 'themeAccent',
    name: 'Aurora Emerald Accent',
    description: 'Bioluminescent teal-emerald cosmic accent across header highlights.',
    cost: 120,
    previewClass: 'from-emerald-400 to-cyan-400',
  },
  {
    id: 'solar_amber',
    slot: 'themeAccent',
    name: 'Solar Nova Gold',
    description: 'Warm amber-magenta solar ring accent for your workspace.',
    cost: 160,
    previewClass: 'from-amber-400 to-rose-500',
  },
  {
    id: 'nebula_rose',
    slot: 'themeAccent',
    name: 'Nebula Crimson Prism',
    description: 'High-contrast rose-violet holographic highlight spectrum.',
    cost: 200,
    previewClass: 'from-fuchsia-500 to-rose-500',
  },
  {
    id: 'cyan_halo',
    slot: 'profileFrame',
    name: 'Cyan Orbital Halo',
    description: 'Luminous cyan ring framing your header learner avatar.',
    cost: 100,
    previewClass: 'ring-2 ring-cyan-400 shadow-cyan-500/40',
  },
  {
    id: 'prismatic_orbit',
    slot: 'profileFrame',
    name: 'Prismatic Orbit Frame',
    description: 'Dual violet-cyan radiant frame for dedicated scholars.',
    cost: 220,
    previewClass: 'ring-2 ring-fuchsia-400 shadow-violet-500/50',
  },
  {
    id: 'grand_gold',
    slot: 'profileFrame',
    name: 'Grandmaster Gold Ring',
    description: 'Radiant amber-gold avatar border earned through practice.',
    cost: 340,
    previewClass: 'ring-2 ring-amber-400 shadow-amber-500/50',
  },
  {
    id: 'spark_crest',
    slot: 'avatarBadge',
    name: 'Spark Crest',
    description: 'Displays a glowing spark badge beside your avatar.',
    cost: 90,
    previewClass: 'text-cyan-400',
  },
  {
    id: 'cyber_shield',
    slot: 'avatarBadge',
    name: 'Sentinel Shield',
    description: 'Equips a defensive security shield crest on your profile.',
    cost: 150,
    previewClass: 'text-emerald-400',
  },
  {
    id: 'quantum_star',
    slot: 'avatarBadge',
    name: 'Quantum Crown',
    description: 'Prestigious mastery emblem displayed in the header bar.',
    cost: 260,
    previewClass: 'text-amber-400',
  },
  {
    id: 'aurora_shimmer',
    slot: 'dashboardEffect',
    name: 'Aurora Horizon Rim',
    description: 'Adds a subtle emerald-cyan horizon aura to Dashboard cards.',
    cost: 170,
    previewClass: 'from-emerald-500/20 to-cyan-500/20',
  },
  {
    id: 'starfield_glow',
    slot: 'dashboardEffect',
    name: 'Starfield Luminous Aura',
    description: 'Adds a deep ultraviolet ambient halo around your Home cockpit.',
    cost: 240,
    previewClass: 'from-violet-500/25 to-fuchsia-500/20',
  },
];

export interface SkillTreeNodeDef {
  id: string;
  label: string;
  track: string;
  branch: 'core' | 'dsa' | 'cyber' | 'analytics' | 'bca';
  tier: number; // 0..3 left-to-right or bottom-to-top
  lane: number; // -2..2
  parentIds: string[];
  targetModule: 'learning' | 'dsa' | 'cybersecurity' | 'analytics_center' | 'bca_subjects' | 'smart_practice' | 'notes';
  topicKeys: string[];
  summary: string;
}

export const SKILL_TREE_NODES: SkillTreeNodeDef[] = [
  {
    id: 'core_foundation',
    label: 'CS Core Foundation',
    track: 'Foundation',
    branch: 'core',
    tier: 0,
    lane: 0,
    parentIds: [],
    targetModule: 'smart_practice',
    topicKeys: ['general-cs', 'programming-fundamentals', 'bca-sem1-c'],
    summary: 'Start your learning journey with foundational CS & active recall practice.',
  },
  {
    id: 'dsa_linear',
    label: 'Arrays & Strings',
    track: 'DSA',
    branch: 'dsa',
    tier: 1,
    lane: -2,
    parentIds: ['core_foundation'],
    targetModule: 'dsa',
    topicKeys: ['arrays', 'strings', 'dsa-linear'],
    summary: 'Two pointers, sliding windows, prefix sums, and string hashing.',
  },
  {
    id: 'dsa_trees',
    label: 'Trees & Recursion',
    track: 'DSA',
    branch: 'dsa',
    tier: 2,
    lane: -2,
    parentIds: ['dsa_linear'],
    targetModule: 'dsa',
    topicKeys: ['recursion', 'trees', 'stacks', 'queues'],
    summary: 'DFS/BFS traversals, BST invariants, stacks, and recursive thinking.',
  },
  {
    id: 'dsa_graphs_dp',
    label: 'Graphs & DP',
    track: 'DSA',
    branch: 'dsa',
    tier: 3,
    lane: -2,
    parentIds: ['dsa_trees'],
    targetModule: 'dsa',
    topicKeys: ['graphs', 'dynamic-programming', 'dsa-nonlinear'],
    summary: 'Topological sort, shortest paths, memoization, and state transitions.',
  },
  {
    id: 'cyber_net',
    label: 'Networking & Linux',
    track: 'Cybersecurity',
    branch: 'cyber',
    tier: 1,
    lane: -1,
    parentIds: ['core_foundation'],
    targetModule: 'cybersecurity',
    topicKeys: ['cyber-networking', 'cyber-linux'],
    summary: 'TCP/IP handshakes, ports, permissions, and defensive packet visibility.',
  },
  {
    id: 'cyber_web',
    label: 'Web & OWASP Defense',
    track: 'Cybersecurity',
    branch: 'cyber',
    tier: 2,
    lane: -1,
    parentIds: ['cyber_net'],
    targetModule: 'cybersecurity',
    topicKeys: ['cyber-web-security', 'cyber-fundamentals', 'cyber-os'],
    summary: 'XSS/CSRF/SQLi defense, CIA triad, and OS memory protections.',
  },
  {
    id: 'cyber_crypto',
    label: 'Applied Crypto & Ethics',
    track: 'Cybersecurity',
    branch: 'cyber',
    tier: 3,
    lane: -1,
    parentIds: ['cyber_web'],
    targetModule: 'cybersecurity',
    topicKeys: ['cyber-cryptography', 'cyber-awareness', 'cyber-ethics'],
    summary: 'Hashing, TLS certificates, passkeys, and authorized disclosure.',
  },
  {
    id: 'bca_dbms',
    label: 'DBMS & SQL Core',
    track: 'BCA Subjects',
    branch: 'bca',
    tier: 1,
    lane: 0,
    parentIds: ['core_foundation'],
    targetModule: 'bca_subjects',
    topicKeys: ['bca-dbms', 'bca-sem3-dbms', 'da-sql'],
    summary: 'ER modeling, normalization (1NF–BCNF), transactions, and ACID.',
  },
  {
    id: 'bca_os_cn',
    label: 'OS & Networks',
    track: 'BCA Subjects',
    branch: 'bca',
    tier: 2,
    lane: 0,
    parentIds: ['bca_dbms'],
    targetModule: 'bca_subjects',
    topicKeys: ['bca-os', 'bca-cn', 'bca-sem3-os', 'bca-sem4-cn'],
    summary: 'CPU scheduling, paging, deadlocks, OSI layers, and routing.',
  },
  {
    id: 'bca_capstone',
    label: 'Full-Stack & Cloud',
    track: 'BCA Subjects',
    branch: 'bca',
    tier: 3,
    lane: 0,
    parentIds: ['bca_os_cn'],
    targetModule: 'bca_subjects',
    topicKeys: ['bca-sem5-web', 'bca-sem6-cloud', 'web-ts-react'],
    summary: 'TypeScript web architecture, APIs, cloud systems, and capstone design.',
  },
  {
    id: 'da_excel_sql',
    label: 'Excel & Relational Data',
    track: 'Data Analytics',
    branch: 'analytics',
    tier: 1,
    lane: 1,
    parentIds: ['core_foundation'],
    targetModule: 'analytics_center',
    topicKeys: ['da-excel', 'da-sql-excel'],
    summary: 'Pivot modeling, XLOOKUP, joins, CTEs, and window functions.',
  },
  {
    id: 'da_python_stats',
    label: 'Python & Statistics',
    track: 'Data Analytics',
    branch: 'analytics',
    tier: 2,
    lane: 1,
    parentIds: ['da_excel_sql'],
    targetModule: 'analytics_center',
    topicKeys: ['da-python', 'da-statistics'],
    summary: 'Pandas pipelines, distributions, confidence intervals, and A/B testing.',
  },
  {
    id: 'da_bi',
    label: 'Power BI & Storytelling',
    track: 'Data Analytics',
    branch: 'analytics',
    tier: 3,
    lane: 1,
    parentIds: ['da_python_stats'],
    targetModule: 'analytics_center',
    topicKeys: ['da-viz', 'da-powerbi', 'da-python-bi'],
    summary: 'Star schema modeling, DAX measures, and executive visual storytelling.',
  },
  {
    id: 'practice_recall',
    label: 'Spaced Flashcards',
    track: 'Smart Learning',
    branch: 'core',
    tier: 1,
    lane: 2,
    parentIds: ['core_foundation'],
    targetModule: 'notes',
    topicKeys: ['flashcards', 'revision'],
    summary: 'Turn notes & PDFs into spaced-repetition memory cards.',
  },
  {
    id: 'practice_mistakes',
    label: 'Mistake Mastery',
    track: 'Smart Learning',
    branch: 'core',
    tier: 2,
    lane: 2,
    parentIds: ['practice_recall'],
    targetModule: 'smart_practice',
    topicKeys: ['mistake-notebook'],
    summary: 'Convert missed questions into targeted conceptual breakthroughs.',
  },
  {
    id: 'coding_arena_core',
    label: 'Coding Arena Practice',
    track: 'DSA',
    branch: 'dsa',
    tier: 1,
    lane: 1,
    parentIds: ['core_foundation'],
    targetModule: 'dsa',
    topicKeys: ['arrays-hashing', 'stacks-strings', 'sql-relational-queries'],
    summary: 'Write, execute, and debug real code across JS, SQL, HTML/CSS, Python, C, C++, and Java.',
  },
  {
    id: 'horizon_polymath',
    label: 'HORIZON Polymath',
    track: 'Mastery',
    branch: 'core',
    tier: 3,
    lane: 2,
    parentIds: ['practice_mistakes', 'dsa_graphs_dp', 'cyber_crypto', 'bca_capstone', 'da_bi'],
    targetModule: 'smart_practice',
    topicKeys: [],
    summary: 'Achieve Strong/Mastered status across multiple CS disciplines.',
  },
];

export function evaluateSkillTreeNodes(
  masteryList: TopicMastery[],
  metricsSummary: { totalActivities: number; revisionSessions: number; strongOrMasteredCount: number }
): {
  id: string;
  state: 'locked' | 'available' | 'completed';
  masteryPercent: number;
}[] {
  const masteryByKey = new Map<string, TopicMastery>();
  masteryList.forEach((m) => masteryByKey.set(m.topicKey.toLowerCase(), m));

  const rawCompletion = new Map<string, { pct: number; done: boolean }>();

  for (const node of SKILL_TREE_NODES) {
    let pct = 0;
    if (node.id === 'core_foundation') {
      pct = Math.min(100, metricsSummary.totalActivities * 25);
    } else if (node.id === 'practice_recall') {
      pct = Math.min(100, metricsSummary.revisionSessions * 20);
    } else if (node.id === 'horizon_polymath') {
      pct = Math.min(100, Math.round((metricsSummary.strongOrMasteredCount / 4) * 100));
    } else {
      const matched = node.topicKeys
        .map((k) => masteryByKey.get(k.toLowerCase()))
        .filter((x): x is TopicMastery => Boolean(x));
      if (matched.length > 0) {
        pct = Math.round(matched.reduce((s, m) => s + m.masteryScore, 0) / matched.length);
      }
    }
    rawCompletion.set(node.id, { pct, done: pct >= 60 });
  }

  return SKILL_TREE_NODES.map((node) => {
    const info = rawCompletion.get(node.id) || { pct: 0, done: false };
    if (info.done) {
      return { id: node.id, state: 'completed', masteryPercent: info.pct };
    }
    const parentsUnlocked =
      node.parentIds.length === 0 ||
      node.parentIds.some((pid) => rawCompletion.get(pid)?.done || (rawCompletion.get(pid)?.pct ?? 0) >= 25);
    return {
      id: node.id,
      state: parentsUnlocked || info.pct > 0 ? 'available' : 'locked',
      masteryPercent: info.pct,
    };
  });
}

// Offline/Deterministic QOTD bank keyed cleanly by track + local YYYY-MM-DD
const OFFLINE_QOTD_POOL: Record<string, DailyChallengeQuestion[]> = {
  'General CS': [
    {
      subject: 'General CS',
      topic: 'Operating Systems',
      difficulty: 'Intermediate',
      prompt: 'Which scheduling algorithm can cause starvation of long CPU-bound processes when short jobs continuously arrive?',
      options: ['Round Robin', 'First-Come First-Served (FCFS)', 'Shortest Job First (Non-preemptive / SRTF)', 'Multilevel Feedback Queue with aging'],
      correctAnswer: 'Shortest Job First (Non-preemptive / SRTF)',
      explanation: 'SJF/SRTF prioritizes short bursts, so long processes may wait indefinitely unless aging is applied.',
    },
    {
      subject: 'General CS',
      topic: 'DBMS Normalization',
      difficulty: 'Intermediate',
      prompt: 'A relation is in Third Normal Form (3NF) when it is in 2NF and contains no:',
      options: ['Primary keys', 'Transitive dependencies of non-prime attributes on a candidate key', 'Foreign keys', 'Atomic values'],
      correctAnswer: 'Transitive dependencies of non-prime attributes on a candidate key',
      explanation: '3NF eliminates transitive dependencies (A -> B -> C where B is non-prime) to prevent update anomalies.',
    },
    {
      subject: 'General CS',
      topic: 'Computer Networks',
      difficulty: 'Beginner',
      prompt: 'Which protocol resolves an IPv4 address to a physical MAC address on a local Ethernet segment?',
      options: ['DNS', 'ARP', 'DHCP', 'ICMP'],
      correctAnswer: 'ARP',
      explanation: 'Address Resolution Protocol (ARP) broadcasts an IP query on the LAN to discover the corresponding MAC address.',
    },
  ],
  DSA: [
    {
      subject: 'DSA',
      topic: 'Graphs',
      difficulty: 'Intermediate',
      prompt: 'What is the time complexity of Breadth-First Search (BFS) on a graph represented with an adjacency list (V vertices, E edges)?',
      options: ['O(V^2)', 'O(V + E)', 'O(E log V)', 'O(V * E)'],
      correctAnswer: 'O(V + E)',
      explanation: 'Each vertex is enqueued once and each adjacency edge list is scanned once, yielding O(V + E).',
    },
    {
      subject: 'DSA',
      topic: 'Searching',
      difficulty: 'Beginner',
      prompt: 'Binary search requires the search space or array to satisfy which property?',
      options: ['All elements must be positive', 'Monotonic ordering (sorted predicate)', 'Fixed length power of two', 'No duplicate values'],
      correctAnswer: 'Monotonic ordering (sorted predicate)',
      explanation: 'Monotonicity lets binary search safely discard half of the search space on every comparison.',
    },
  ],
  Cybersecurity: [
    {
      subject: 'Cybersecurity',
      topic: 'Web security concepts',
      difficulty: 'Intermediate',
      prompt: 'Which HTTP cookie attribute specifically prevents client-side JavaScript from reading session tokens via document.cookie?',
      options: ['Secure', 'HttpOnly', 'SameSite=Lax', 'Max-Age'],
      correctAnswer: 'HttpOnly',
      explanation: 'HttpOnly blocks script access to sensitive session cookies, mitigating token theft during XSS.',
    },
  ],
  'Data Analytics': [
    {
      subject: 'Data Analytics',
      topic: 'SQL',
      difficulty: 'Intermediate',
      prompt: 'Which SQL clause filters grouped aggregate rows AFTER GROUP BY has been computed?',
      options: ['WHERE', 'HAVING', 'ORDER BY', 'DISTINCT'],
      correctAnswer: 'HAVING',
      explanation: 'WHERE filters individual rows before grouping; HAVING filters groups after aggregation.',
    },
  ],
  'BCA Subjects': [
    {
      subject: 'BCA Subjects',
      topic: 'DBMS',
      difficulty: 'Beginner',
      prompt: 'Which ACID property guarantees that a committed transaction permanently survives system crashes?',
      options: ['Atomicity', 'Consistency', 'Isolation', 'Durability'],
      correctAnswer: 'Durability',
      explanation: 'Durability ensures committed changes are persisted to non-volatile storage via write-ahead logs.',
    },
  ],
};

export function getDeterministicFallbackQotd(
  dateKey: string,
  track: string,
  includeBonus = true
): { mainQuestion: DailyChallengeQuestion; bonusQuestions: DailyChallengeQuestion[] } {
  const pool = OFFLINE_QOTD_POOL[track] || OFFLINE_QOTD_POOL['General CS'];
  const allPool = [
    ...pool,
    ...OFFLINE_QOTD_POOL['General CS'],
    ...OFFLINE_QOTD_POOL.DSA,
    ...OFFLINE_QOTD_POOL.Cybersecurity,
  ];

  let hash = 0;
  const seed = `${dateKey}_${track}`;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }

  const mainQuestion = pool[hash % pool.length];
  const bonusQuestions: DailyChallengeQuestion[] = [];
  if (includeBonus) {
    const firstBonus = allPool[(hash + 1) % allPool.length];
    if (firstBonus.prompt !== mainQuestion.prompt) bonusQuestions.push(firstBonus);
  }
  return { mainQuestion, bonusQuestions };
}
