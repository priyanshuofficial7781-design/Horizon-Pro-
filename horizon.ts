export type AppModuleId =
  | 'dashboard'
  | 'course_hub'
  | 'ai_practice_hub'
  | 'workspace_hub'
  | 'voice_companion'
  | 'coding_arena'
  | 'automation_studio'
  | 'skill_galaxy'
  | 'personal_universe'
  | 'planner'
  | 'learning'
  | 'dsa'
  | 'cybersecurity'
  | 'analytics_center'
  | 'bca_subjects'
  | 'youtube'
  | 'projects'
  | 'career'
  | 'ai_tutor'
  | 'notes'
  | 'analytics'
  | 'smart_practice'
  | 'coding_space'
  | 'gamification'
  | 'notifications'
  | 'settings';

export type SyncState = 'idle' | 'syncing' | 'saving' | 'saved' | 'offline' | 'error';

export type ThemeMode = 'dark' | 'light';

export type AiAgentId =
  | 'auto'
  | 'personal_assistant'
  | 'learning'
  | 'coding'
  | 'research'
  | 'document_intelligence'
  | 'note_assistant'
  | 'project'
  | 'career'
  | 'revision_assistant'
  | 'knowledge_assistant'
  | 'productivity'
  | 'gamification'
  | 'writing_assistant'
  | 'data_insights'
  | 'study_planner'
  | 'planning'
  | 'socratic_mentor'
  | 'debug_bot'
  | 'mock_interviewer'
  | 'quiz_bot'
  | 'roadmap_advisor'
  | 'cyber_bot';

export type AiCoreState = 'idle' | 'listening' | 'thinking' | 'speaking';

export type AiContextModuleKey =
  | 'planner'
  | 'notes'
  | 'learning'
  | 'dsa'
  | 'projects'
  | 'career'
  | 'coding_arena'
  | 'goals';

export type PerformanceMode = 'auto' | 'high' | 'balanced';

export type TaskPriority = 'low' | 'medium' | 'high';
export type TaskStatus = 'pending' | 'completed';
export type ProgressStatus = 'not_started' | 'in_progress' | 'completed';
export type DsaDifficulty = 'Easy' | 'Medium' | 'Hard';
export type DsaStatus = 'unsolved' | 'revisit' | 'solved';
export type ProjectStatus = 'planning' | 'in_progress' | 'completed';
export type ApplicationStatus = 'saved' | 'applied' | 'interviewing' | 'offer' | 'closed';
export type ConfidenceLevel = 'low' | 'medium' | 'high';

export interface UserProfile {
  userId: string;
  displayName: string;
  email: string;
  college?: string;
  semester?: string;
  targetRole?: string;
  bio?: string;
  onboardingCompleted: boolean;
  zeroStartInitialized: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPreferences {
  userId: string;
  theme: ThemeMode;
  notificationsEnabled: boolean;
  dailyGoalMinutes: number;
  studyReminderTime?: string;
  compactDashboard?: boolean;
  holographicDepth?: boolean;
  aiDataOptIn?: boolean;
  aiAllowedModules?: AiContextModuleKey[];
  performanceMode?: PerformanceMode;
  reducedMotion?: boolean;
  voiceAutoSpeak?: boolean;
  voiceContinuous?: boolean;
  voiceRate?: number;
  voiceLang?: string;
  voiceName?: string;
  voiceTranscriptVisible?: boolean;
  voiceMicConsent?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AiConversation {
  id: string;
  userId: string;
  title: string;
  agentId: AiAgentId;
  lastMessagePreview?: string;
  messageCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AiMessage {
  id: string;
  userId: string;
  conversationId: string;
  role: 'user' | 'assistant';
  text: string;
  agentId: AiAgentId;
  mode?: string;
  actionTab?: AppModuleId | '';
  actionLabel?: string;
  sources?: string[];
  createdAt?: unknown;
}

export interface KnowledgeDoc {
  id: string;
  name: string;
  fileType: 'txt' | 'md' | 'csv' | 'pdf' | 'note';
  sizeLabel: string;
  content: string;
  chunks: string[];
}

export interface AiInsightStep {
  title: string;
  reason: string;
  actionTab?: AppModuleId;
}

export interface AiInsightSummary {
  headline: string;
  patterns: string[];
  unfinishedGoals: string[];
  nextSteps: AiInsightStep[];
  weeklySummary: string;
  estimateNote: string;
  generatedAt: string;
}

export interface StudyTask {
  id: string;
  userId: string;
  title: string;
  description?: string;
  subject: string;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate?: string;
  reminderAt?: string;
  completedAt?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StudySession {
  id: string;
  userId: string;
  subject: string;
  mode: 'pomodoro' | 'stopwatch' | 'manual';
  durationMinutes: number;
  notes?: string;
  sessionDate: string;
  createdAt?: unknown;
}

export interface Course {
  id: string;
  userId: string;
  title: string;
  category: string;
  provider?: string;
  totalLectures: number;
  completedLectures: number;
  status: ProgressStatus;
  resourceUrl?: string;
  notes?: string;
  bookmarked: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CourseProgress {
  id: string;
  userId: string;
  topicKey: string;
  category: string;
  title: string;
  status: ProgressStatus;
  completedLectures: number;
  totalLectures: number;
  bookmarked: boolean;
  needsRevision: boolean;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DsaProblem {
  id: string;
  userId: string;
  title: string;
  topic: string;
  difficulty: DsaDifficulty;
  status: DsaStatus;
  platform?: string;
  problemUrl?: string;
  timeComplexity?: string;
  spaceComplexity?: string;
  notes?: string;
  needsRevision: boolean;
  solvedDate?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CybersecurityProgress {
  id: string;
  userId: string;
  topicKey: string;
  title: string;
  status: ProgressStatus;
  labJournal?: string;
  quizScore: number;
  quizAttempts: number;
  needsRevision: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DataAnalyticsProgress {
  id: string;
  userId: string;
  topicKey: string;
  title: string;
  tool: string;
  status: ProgressStatus;
  practiceCount: number;
  notes?: string;
  needsRevision: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface YoutubeItem {
  id: string;
  userId: string;
  youtubeId: string;
  itemType: 'video' | 'playlist';
  title: string;
  category: string;
  playlistName?: string;
  url: string;
  status: 'watchlist' | 'watching' | 'completed';
  personalNotes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Project {
  id: string;
  userId: string;
  title: string;
  description?: string;
  category: string;
  techStack: string[];
  status: ProjectStatus;
  startDate?: string;
  targetDate?: string;
  githubUrl?: string;
  liveUrl?: string;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ProjectMilestone {
  id: string;
  userId: string;
  projectId: string;
  title: string;
  completed: boolean;
  dueDate?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CareerMilestone {
  id: string;
  userId: string;
  category: 'roadmap' | 'skill' | 'portfolio' | 'checklist';
  title: string;
  level?: string;
  completed: boolean;
  targetDate?: string;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface JobApplication {
  id: string;
  userId: string;
  company: string;
  role: string;
  location?: string;
  status: ApplicationStatus;
  appliedDate?: string;
  jobUrl?: string;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MockInterview {
  id: string;
  userId: string;
  title: string;
  interviewType: 'technical' | 'dsa' | 'system_design' | 'hr';
  date: string;
  selfRating: number;
  notes?: string;
  completed: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ResumeProfile {
  userId: string;
  headline?: string;
  summary?: string;
  skills: string[];
  education?: string;
  experienceSummary?: string;
  githubUrl?: string;
  portfolioUrl?: string;
  linkedinUrl?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Note {
  id: string;
  userId: string;
  title: string;
  content: string;
  category: string;
  pinned: boolean;
  bookmarked: boolean;
  nextRevisionDate?: string;
  revisionCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RevisionRecord {
  id: string;
  userId: string;
  noteId?: string;
  itemTitle: string;
  category: string;
  confidence: ConfidenceLevel;
  revisedDate: string;
  notes?: string;
  createdAt?: unknown;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'task' | 'study' | 'deadline' | 'milestone' | 'revision';
  read: boolean;
  scheduledFor?: string;
  actionTab?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ActivityEntry {
  id: string;
  label: string;
  category: string;
  dateStr: string;
  module: AppModuleId;
}

export interface DerivedMetrics {
  totalStudyHours: number;
  totalStudyMinutes: number;
  completedTasks: number;
  pendingTasks: number;
  completedLectures: number;
  practiceSessions: number;
  dsaSolved: number;
  codingSolved: number;
  codingAttempts: number;
  courseProgressPercent: number;
  projectsCompleted: number;
  skillsAcquired: number;
  learningStreak: number;
  revisionSessions: number;
  careerMilestonesCompleted: number;
  mockInterviewsCompleted: number;
  totalLearningActivities: number;
  dsaProgressPercent: number;
  cyberProgressPercent: number;
  analyticsProgressPercent: number;
  careerProgressPercent: number;
}

// HORIZON 4.0 Smart Learning & Gamification Types
export type QuestionFormatType =
  | 'mcq'
  | 'multiple_answer'
  | 'true_false'
  | 'short_answer'
  | 'descriptive'
  | 'code_output'
  | 'debugging'
  | 'scenario';
export type PracticeDifficulty = 'Beginner' | 'Intermediate' | 'Advanced';
export type QuestionSourceType = 'pdf' | 'note' | 'text' | 'subject_topic';

export interface GeneratedQuestionItem {
  id: string;
  type: QuestionFormatType;
  prompt: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  userLastAnswer?: string;
  isCorrect?: boolean;
  edited?: boolean;
}

export interface GeneratedQuestionSet {
  id: string;
  userId: string;
  title: string;
  sourceType: QuestionSourceType;
  sourceName: string;
  subject: string;
  topic: string;
  difficulty: PracticeDifficulty;
  aiGenerated: boolean;
  questionsCount: number;
  questions: GeneratedQuestionItem[];
  lastScorePercent?: number;
  attemptsCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type MistakeSourceActivity = 'question_gen' | 'qotd' | 'cyber_quiz' | 'coding_arena' | 'manual';
export type MistakeStatus = 'needs_review' | 'retrying' | 'understood';

export interface MistakeHistoryEntry {
  date: string;
  submittedAnswer: string;
  correct: boolean;
}

export interface MistakeRecord {
  id: string;
  userId: string;
  sourceActivity: MistakeSourceActivity;
  question: string;
  submittedAnswer: string;
  correctAnswer: string;
  explanation?: string;
  subject: string;
  topic: string;
  attemptCount: number;
  status: MistakeStatus;
  personalNotes?: string;
  lastAttemptDate: string;
  history?: MistakeHistoryEntry[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type FlashcardDifficultyLabel = 'easy' | 'medium' | 'difficult';

export interface Flashcard {
  id: string;
  userId: string;
  deckTitle: string;
  subject: string;
  topic: string;
  front: string;
  back: string;
  sourceType: 'manual' | 'note' | 'pdf';
  aiGenerated: boolean;
  difficultyLabel: FlashcardDifficultyLabel;
  confidence: ConfidenceLevel;
  intervalDays: number;
  easeFactor: number;
  dueDate: string;
  reviewCount: number;
  bookmarked: boolean;
  lastReviewedDate?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DailyChallengeQuestion {
  subject: string;
  topic: string;
  difficulty: PracticeDifficulty;
  prompt: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
}

export interface DailyChallenge {
  id: string;
  userId: string;
  dateKey: string;
  selectedTrack: string;
  difficulty: PracticeDifficulty;
  question: DailyChallengeQuestion;
  bonusQuestions: DailyChallengeQuestion[];
  selectedAnswer?: string;
  submitted: boolean;
  isCorrect: boolean;
  bonusCompletedCount: number;
  xpClaimed: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type TopicMasteryLevel = 'not_started' | 'learning' | 'improving' | 'strong' | 'mastered';
export type MasteryTrend = 'up' | 'flat' | 'down';

export interface TopicMastery {
  id: string;
  userId: string;
  subject: string;
  topicKey: string;
  topicTitle: string;
  attemptedCount: number;
  correctCount: number;
  incorrectCount: number;
  revisionCount: number;
  accuracyPercent: number;
  masteryScore: number;
  masteryLevel: TopicMasteryLevel;
  confidence: ConfidenceLevel;
  trend: MasteryTrend;
  lastPracticedDate?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type GamificationRank =
  | 'Beginner'
  | 'Explorer'
  | 'Learner'
  | 'Specialist'
  | 'Expert'
  | 'Master'
  | 'Grandmaster';

export interface EquippedCosmetics {
  themeAccent: string;
  profileFrame: string;
  avatarBadge: string;
  dashboardEffect: string;
}

export interface PersonalRecords {
  bestAccuracy: number;
  mostQuestionsSession: number;
  bestWeeklySessions: number;
  topicsMastered: number;
}

export interface GamificationProfile {
  userId: string;
  lifetimeXp: number;
  spendablePoints: number;
  level: number;
  rank: GamificationRank;
  currentStreak: number;
  longestStreak: number;
  lastActiveDate?: string;
  unlockedAchievements: Record<string, string>;
  unlockedRewards: string[];
  equippedCosmetics: EquippedCosmetics;
  personalRecords: PersonalRecords;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type XpCategory =
  | 'study'
  | 'practice'
  | 'qotd'
  | 'mistake'
  | 'flashcard'
  | 'quest'
  | 'achievement'
  | 'record'
  | 'cyber'
  | 'coding';

export interface XpTransaction {
  id: string;
  userId: string;
  actionKey: string;
  category: XpCategory;
  xpDelta: number;
  pointsDelta: number;
  description: string;
  dateKey: string;
  createdAt?: unknown;
}

export interface MissionProgress {
  id: string;
  userId: string;
  periodType: 'daily' | 'weekly';
  periodKey: string;
  missionId: string;
  progress: number;
  target: number;
  completed: boolean;
  rewardClaimed: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

// HORIZON 5.0 Types
export type AiMemoryCategory = 'preference' | 'goal' | 'project_context' | 'study_focus' | 'connection';
export type AiContentOrigin = 'user_memory' | 'verified_data' | 'retrieved_doc' | 'ai_assumption';

export interface AiMemory {
  id: string;
  userId: string;
  category: AiMemoryCategory;
  title: string;
  content: string;
  origin: AiContentOrigin;
  pinned: boolean;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type CodingLanguage = 'c' | 'cpp' | 'python' | 'java' | 'javascript' | 'html' | 'css' | 'sql';
export type CodingDifficulty = 'Beginner' | 'Intermediate' | 'Advanced';
export type CodingMode =
  | 'learn'
  | 'practice'
  | 'debug'
  | 'output'
  | 'challenge'
  | 'revision'
  | 'interview'
  | 'ai_tutor';

export interface CodingTestCase {
  id: string;
  label: string;
  input: string;
  expectedOutput: string;
  isHidden?: boolean;
}

export interface CodingProblem {
  id: string;
  title: string;
  topic: string;
  category: string;
  difficulty: CodingDifficulty;
  supportedLanguages: CodingLanguage[];
  defaultLanguage: CodingLanguage;
  description: string;
  inputFormat: string;
  outputFormat: string;
  constraints: string[];
  examples: { input: string; output: string; explanation?: string }[];
  starterCode: Partial<Record<CodingLanguage, string>>;
  brokenCode?: Partial<Record<CodingLanguage, string>>;
  outputChallenge?: {
    language: CodingLanguage;
    snippet: string;
    choices?: string[];
  };
  sqlSchema?: string;
  publicTests: CodingTestCase[];
  hints: string[];
  interviewFollowUp?: string;
}

export type CodingSubmissionStatus =
  | 'passed'
  | 'failed'
  | 'compile_error'
  | 'timeout'
  | 'execution_unavailable'
  | 'reviewed';

export interface CodingSubmission {
  id: string;
  userId: string;
  problemId: string;
  problemTitle: string;
  topic: string;
  difficulty: CodingDifficulty;
  language: CodingLanguage;
  mode: CodingMode;
  code: string;
  status: CodingSubmissionStatus;
  passedTests: number;
  totalTests: number;
  runtimeMs: number;
  outputPreview?: string;
  submittedDate: string;
  createdAt?: unknown;
}

export interface CodingProgress {
  id: string;
  userId: string;
  problemId: string;
  status: 'unsolved' | 'attempted' | 'solved' | 'revisit';
  lastLanguage: CodingLanguage;
  attemptsCount: number;
  solvedAt?: string;
  needsRevision: boolean;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CodingDraft {
  id: string;
  userId: string;
  problemId: string;
  language: CodingLanguage;
  code: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AutomationTrigger =
  | 'study_session_logged'
  | 'task_completed'
  | 'mistake_captured'
  | 'coding_failed'
  | 'qotd_completed'
  | 'manual_run';

export type AutomationActionType =
  | 'create_revision_task'
  | 'create_notification'
  | 'schedule_flashcard_focus'
  | 'award_focus_nudge';

export interface AutomationWorkflow {
  id: string;
  userId: string;
  name: string;
  trigger: AutomationTrigger;
  conditionLabel?: string;
  actionType: AutomationActionType;
  actionPayload?: string;
  enabled: boolean;
  requiresApproval: boolean;
  lastRunAt?: string;
  runCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AutomationRun {
  id: string;
  userId: string;
  automationId: string;
  automationName: string;
  status: 'executed' | 'skipped' | 'failed';
  summary: string;
  executedAt: string;
  createdAt?: unknown;
}

export interface GoalItem {
  id: string;
  userId: string;
  title: string;
  category: string;
  targetValue: number;
  currentValue: number;
  unit: string;
  targetDate?: string;
  status: 'active' | 'completed' | 'paused';
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface VoiceCommandAction {
  type:
    | 'navigate'
    | 'create_task'
    | 'explain_topic'
    | 'summarize_notes'
    | 'generate_flashcards'
    | 'open_coding_topic'
    | 'start_revision'
    | 'check_xp'
    | 'delete_request'
    | 'ai_chat';
  targetTab?: AppModuleId;
  payload?: string;
  requiresConfirmation?: boolean;
  label: string;
}
