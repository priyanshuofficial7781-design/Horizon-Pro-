import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signOut as firebaseSignOut,
  deleteUser,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  getFirebaseFriendlyError,
  handleFirestoreError,
  isOfflineOrUnavailableError,
  isQuotaExceededError,
  OperationType,
  testFirestoreConnection,
} from '../lib/firebase';
import {
  ActivityEntry,
  AiAgentId,
  AiContentOrigin,
  AiConversation,
  AiCoreState,
  AiMemory,
  AiMemoryCategory,
  AiMessage,
  AppModuleId,
  AutomationRun,
  AutomationTrigger,
  AutomationWorkflow,
  CareerMilestone,
  CodingDifficulty,
  CodingDraft,
  CodingLanguage,
  CodingMode,
  CodingProgress,
  CodingSubmission,
  CodingSubmissionStatus,
  Course,
  CourseProgress,
  CybersecurityProgress,
  DailyChallenge,
  DataAnalyticsProgress,
  DerivedMetrics,
  DsaProblem,
  EquippedCosmetics,
  Flashcard,
  GamificationProfile,
  GeneratedQuestionSet,
  GoalItem,
  JobApplication,
  KnowledgeDoc,
  MissionProgress,
  MistakeRecord,
  MistakeSourceActivity,
  MockInterview,
  Note,
  NotificationItem,
  PersonalRecords,
  Project,
  ProjectMilestone,
  ResumeProfile,
  RevisionRecord,
  StudySession,
  StudyTask,
  SyncState,
  ThemeMode,
  TopicMastery,
  UserPreferences,
  UserProfile,
  XpCategory,
  XpTransaction,
  YoutubeItem,
} from '../types/horizon';
import {
  BCA_SEMESTER_SUBJECTS,
  CYBERSECURITY_TOPICS,
  DATA_ANALYTICS_TOPICS,
  LEARNING_ROADMAP_TEMPLATES,
} from '../data/roadmaps';
import { generateDocId, getTodayIsoDate } from '../lib/validators';
import {
  ACHIEVEMENTS_CATALOG,
  addDaysToLocalDate,
  calculateTopicMastery,
  computeLevelFromXp,
  computeRankWithGates,
  createDefaultGamificationProfile,
  DAILY_QUESTS_CATALOG,
  getLocalIsoWeekKey,
  WEEKLY_MISSIONS_CATALOG,
} from '../lib/gamificationEngine';

export interface ToastMessage {
  id: string;
  title: string;
  type: 'success' | 'error' | 'info';
}

interface HorizonContextValue {
  user: User | null;
  authLoading: boolean;
  dataLoading: boolean;
  syncState: SyncState;
  syncError: string | null;
  quotaExceeded: boolean;
  isOnline: boolean;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  pushToast: (title: string, type?: 'success' | 'error' | 'info') => void;

  profile: UserProfile | null;
  preferences: UserPreferences;
  resumeProfile: ResumeProfile | null;

  studyTasks: StudyTask[];
  studySessions: StudySession[];
  courses: Course[];
  courseProgress: CourseProgress[];
  dsaProblems: DsaProblem[];
  cyberProgress: CybersecurityProgress[];
  analyticsProgress: DataAnalyticsProgress[];
  youtubeItems: YoutubeItem[];
  projects: Project[];
  projectMilestones: ProjectMilestone[];
  careerMilestones: CareerMilestone[];
  jobApplications: JobApplication[];
  mockInterviews: MockInterview[];
  notes: Note[];
  revisionRecords: RevisionRecord[];
  notifications: NotificationItem[];
  aiConversations: AiConversation[];
  aiMessages: AiMessage[];

  // HORIZON 4.0 Smart Learning & Gamification State
  generatedQuestionSets: GeneratedQuestionSet[];
  mistakeRecords: MistakeRecord[];
  flashcards: Flashcard[];
  dailyChallenges: DailyChallenge[];
  topicMastery: TopicMastery[];
  gamificationProfile: GamificationProfile;
  xpTransactions: XpTransaction[];
  missionProgress: MissionProgress[];

  // HORIZON 5.0 State
  aiMemories: AiMemory[];
  codingSubmissions: CodingSubmission[];
  codingProgress: CodingProgress[];
  codingDrafts: CodingDraft[];
  automations: AutomationWorkflow[];
  automationRuns: AutomationRun[];
  goals: GoalItem[];

  metrics: DerivedMetrics;
  recentActivities: ActivityEntry[];

  // Shared Navigation & Media Cinema State
  lastActiveModule: AppModuleId;
  setLastActiveModule: (tab: AppModuleId) => void;
  activeVideoId: string | null;
  setActiveVideoId: (id: string | null) => void;
  activeVideo: YoutubeItem | null;
  isMiniPlayerPlaying: boolean;
  setIsMiniPlayerPlaying: React.Dispatch<React.SetStateAction<boolean>>;
  playNextVideo: () => void;
  playPrevVideo: () => void;
  aiHandoffQuestion: string | null;
  setAiHandoffQuestion: (q: string | null) => void;

  // Shared AI Core & 3D Integration State
  aiDrawerOpen: boolean;
  setAiDrawerOpen: React.Dispatch<React.SetStateAction<boolean>>;
  aiCoreState: AiCoreState;
  setAiCoreState: React.Dispatch<React.SetStateAction<AiCoreState>>;
  aiCoreAudioLevel: number;
  setAiCoreAudioLevel: React.Dispatch<React.SetStateAction<number>>;
  highlightedSkillTrack: string | null;
  setHighlightedSkillTrack: (track: string | null) => void;
  lastAiAgent: AiAgentId;
  setLastAiAgent: (agent: AiAgentId) => void;
  knowledgeDocs: KnowledgeDoc[];
  addKnowledgeDoc: (doc: KnowledgeDoc) => void;
  removeKnowledgeDoc: (id: string) => void;
  clearKnowledgeDocs: () => void;

  // Actions
  setTheme: (theme: ThemeMode) => Promise<void>;
  updateProfile: (patch: Partial<UserProfile>) => Promise<void>;
  updatePreferences: (patch: Partial<UserPreferences>) => Promise<void>;
  saveResumeProfile: (patch: Partial<ResumeProfile>) => Promise<void>;

  createItem: <T extends Record<string, unknown>>(colName: string, docId: string, data: T) => Promise<boolean>;
  updateItem: (colName: string, docId: string, patch: Record<string, unknown>) => Promise<boolean>;
  deleteItem: (colName: string, docId: string) => Promise<boolean>;

  // HORIZON 4.0 Unified Gamification & Mastery Actions
  awardXp: (actionKey: string, category: XpCategory, xpAmount: number, description: string) => Promise<boolean>;
  recordPracticeAttempt: (params: {
    sourceActivity: MistakeSourceActivity;
    subject: string;
    topicKey: string;
    topicTitle: string;
    question: string;
    submittedAnswer: string;
    correctAnswer: string;
    explanation?: string;
    isCorrect: boolean;
    skipMasteryIncrement?: boolean;
  }) => Promise<void>;
  recordFlashcardReview: (card: Flashcard, rating: 'again' | 'low' | 'medium' | 'high') => Promise<void>;
  markMistakeUnderstood: (mistakeId: string) => Promise<void>;
  incrementMission: (periodType: 'daily' | 'weekly', missionId: string, delta?: number) => Promise<void>;
  updatePersonalRecords: (patch: Partial<PersonalRecords>) => Promise<void>;
  purchaseReward: (rewardId: string, cost: number) => Promise<boolean>;
  equipCosmetic: (slot: keyof EquippedCosmetics, rewardId: string) => Promise<boolean>;

  // HORIZON 5.0 Actions
  saveAiMemory: (params: {
    category: AiMemoryCategory;
    title: string;
    content: string;
    origin?: AiContentOrigin;
    pinned?: boolean;
  }) => Promise<boolean>;
  exportAiMemoriesJson: () => void;
  recordCodingAttempt: (params: {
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
  }) => Promise<void>;
  triggerAutomationEvent: (
    trigger: AutomationTrigger,
    detail?: { subject?: string; title?: string; approved?: boolean; targetAutomationId?: string }
  ) => Promise<void>;

  signOut: () => Promise<void>;
  exportAllData: () => void;
  deleteAccountAndData: () => Promise<{ ok: boolean; error?: string }>;
}

const DEFAULT_PREFERENCES: UserPreferences = {
  userId: '',
  theme: 'dark',
  notificationsEnabled: false,
  dailyGoalMinutes: 60,
  studyReminderTime: '19:00',
  compactDashboard: false,
  holographicDepth: true,
  aiDataOptIn: false,
  aiAllowedModules: ['planner', 'notes', 'learning', 'dsa', 'projects', 'career', 'coding_arena', 'goals'],
  performanceMode: 'auto',
  reducedMotion: false,
  voiceAutoSpeak: true,
  voiceContinuous: false,
  voiceRate: 1.0,
  voiceLang: 'en-US',
  voiceName: '',
  voiceTranscriptVisible: true,
  voiceMicConsent: false,
};

const HorizonContext = createContext<HorizonContextValue | null>(null);

export const useHorizon = () => {
  const ctx = useContext(HorizonContext);
  if (!ctx) throw new Error('useHorizon must be used within HorizonProvider');
  return ctx;
};

function computeLearningStreak(datesSet: Set<string>): number {
  if (datesSet.size === 0) return 0;
  const today = new Date();
  const toKey = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const todayKey = toKey(today);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = toKey(yesterday);

  let cursor: Date | null = null;
  if (datesSet.has(todayKey)) {
    cursor = new Date(today);
  } else if (datesSet.has(yesterdayKey)) {
    cursor = new Date(yesterday);
  } else {
    return 0;
  }

  let streak = 0;
  while (cursor && datesSet.has(toKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export const HorizonProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);
  const [syncState, setSyncState] = useState<SyncState>('idle');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [resumeProfile, setResumeProfile] = useState<ResumeProfile | null>(null);

  const [studyTasks, setStudyTasks] = useState<StudyTask[]>([]);
  const [studySessions, setStudySessions] = useState<StudySession[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [courseProgress, setCourseProgress] = useState<CourseProgress[]>([]);
  const [dsaProblems, setDsaProblems] = useState<DsaProblem[]>([]);
  const [cyberProgress, setCyberProgress] = useState<CybersecurityProgress[]>([]);
  const [analyticsProgress, setAnalyticsProgress] = useState<DataAnalyticsProgress[]>([]);
  const [youtubeItems, setYoutubeItems] = useState<YoutubeItem[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectMilestones, setProjectMilestones] = useState<ProjectMilestone[]>([]);
  const [careerMilestones, setCareerMilestones] = useState<CareerMilestone[]>([]);
  const [jobApplications, setJobApplications] = useState<JobApplication[]>([]);
  const [mockInterviews, setMockInterviews] = useState<MockInterview[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [revisionRecords, setRevisionRecords] = useState<RevisionRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [aiConversations, setAiConversations] = useState<AiConversation[]>([]);
  const [aiMessages, setAiMessages] = useState<AiMessage[]>([]);

  const [generatedQuestionSets, setGeneratedQuestionSets] = useState<GeneratedQuestionSet[]>([]);
  const [mistakeRecords, setMistakeRecords] = useState<MistakeRecord[]>([]);
  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const [dailyChallenges, setDailyChallenges] = useState<DailyChallenge[]>([]);
  const [topicMastery, setTopicMastery] = useState<TopicMastery[]>([]);
  const [gamificationProfile, setGamificationProfile] = useState<GamificationProfile>(() =>
    createDefaultGamificationProfile('')
  );
  const [xpTransactions, setXpTransactions] = useState<XpTransaction[]>([]);
  const [missionProgress, setMissionProgress] = useState<MissionProgress[]>([]);

  // HORIZON 5.0 State
  const [aiMemories, setAiMemories] = useState<AiMemory[]>([]);
  const [codingSubmissions, setCodingSubmissions] = useState<CodingSubmission[]>([]);
  const [codingProgress, setCodingProgress] = useState<CodingProgress[]>([]);
  const [codingDrafts, setCodingDrafts] = useState<CodingDraft[]>([]);
  const [automations, setAutomations] = useState<AutomationWorkflow[]>([]);
  const [automationRuns, setAutomationRuns] = useState<AutomationRun[]>([]);
  const [goals, setGoals] = useState<GoalItem[]>([]);

  const [lastActiveModule, setLastActiveModule] = useState<AppModuleId>('planner');
  const [activeVideoId, setActiveVideoId] = useState<string | null>(null);
  const [isMiniPlayerPlaying, setIsMiniPlayerPlaying] = useState(false);
  const [aiHandoffQuestion, setAiHandoffQuestion] = useState<string | null>(null);

  const [aiDrawerOpen, setAiDrawerOpen] = useState(false);
  const [aiCoreState, setAiCoreState] = useState<AiCoreState>('idle');
  const [aiCoreAudioLevel, setAiCoreAudioLevel] = useState(0);
  const [highlightedSkillTrack, setHighlightedSkillTrack] = useState<string | null>(null);
  const [lastAiAgent, setLastAiAgent] = useState<AiAgentId>('auto');
  const [knowledgeDocs, setKnowledgeDocs] = useState<KnowledgeDoc[]>([]);

  const addKnowledgeDoc = useCallback((docItem: KnowledgeDoc) => {
    setKnowledgeDocs((prev) => [docItem, ...prev.filter((d) => d.name !== docItem.name)].slice(0, 8));
  }, []);

  const removeKnowledgeDoc = useCallback((id: string) => {
    setKnowledgeDocs((prev) => prev.filter((d) => d.id !== id));
  }, []);

  const clearKnowledgeDocs = useCallback(() => {
    setKnowledgeDocs([]);
  }, []);

  const savedTimerRef = useRef<number | null>(null);

  const pushToast = useCallback((title: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = generateDocId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, title, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      setSyncState((prev) => (prev === 'offline' ? 'syncing' : prev));
    };
    const onOffline = () => {
      setIsOnline(false);
      setSyncState('offline');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    testFirestoreConnection().then((res) => {
      if (res.quotaError) {
        setQuotaExceeded(true);
        setSyncState('error');
        setSyncError('Free-tier Firestore daily quota exceeded.');
      } else if (!res.online) {
        setSyncState('offline');
      }
    });

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (preferences.theme === 'light') {
      root.classList.remove('dark');
      document.body.classList.remove('bg-[#050716]', 'text-slate-100');
      document.body.classList.add('bg-[#EEF2FF]', 'text-slate-900');
    } else {
      root.classList.add('dark');
      document.body.classList.remove('bg-[#EEF2FF]', 'text-slate-900');
      document.body.classList.add('bg-[#050716]', 'text-slate-100');
    }
  }, [preferences.theme]);

  const resetLocalState = useCallback(() => {
    setProfile(null);
    setPreferences(DEFAULT_PREFERENCES);
    setResumeProfile(null);
    setStudyTasks([]);
    setStudySessions([]);
    setCourses([]);
    setCourseProgress([]);
    setDsaProblems([]);
    setCyberProgress([]);
    setAnalyticsProgress([]);
    setYoutubeItems([]);
    setProjects([]);
    setProjectMilestones([]);
    setCareerMilestones([]);
    setJobApplications([]);
    setMockInterviews([]);
    setNotes([]);
    setRevisionRecords([]);
    setNotifications([]);
    setAiConversations([]);
    setAiMessages([]);
    setGeneratedQuestionSets([]);
    setMistakeRecords([]);
    setFlashcards([]);
    setDailyChallenges([]);
    setTopicMastery([]);
    setGamificationProfile(createDefaultGamificationProfile(''));
    setXpTransactions([]);
    setMissionProgress([]);
    setAiMemories([]);
    setCodingSubmissions([]);
    setCodingProgress([]);
    setCodingDrafts([]);
    setAutomations([]);
    setAutomationRuns([]);
    setGoals([]);
    setActiveVideoId(null);
    setIsMiniPlayerPlaying(false);
    setAiDrawerOpen(false);
    setAiCoreState('idle');
    setAiCoreAudioLevel(0);
    setHighlightedSkillTrack(null);
    setKnowledgeDocs([]);
  }, []);

  const ensureZeroStartAccount = useCallback(async (u: User) => {
    const userRef = doc(db, 'users', u.uid);
    const prefRef = doc(db, 'userPreferences', u.uid);
    const resumeRef = doc(db, 'resumeProfiles', u.uid);

    try {
      const [userSnap, prefSnap, resumeSnap] = await Promise.all([
        getDoc(userRef),
        getDoc(prefRef),
        getDoc(resumeRef),
      ]);

      const batch = writeBatch(db);
      let needsCommit = false;

      if (!userSnap.exists()) {
        batch.set(userRef, {
          userId: u.uid,
          displayName: (u.displayName || u.email?.split('@')[0] || 'Student').slice(0, 80),
          email: (u.email || '').slice(0, 160),
          college: '',
          semester: '',
          targetRole: '',
          bio: '',
          onboardingCompleted: false,
          zeroStartInitialized: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        needsCommit = true;
      }

      if (!prefSnap.exists()) {
        batch.set(prefRef, {
          userId: u.uid,
          theme: 'dark',
          notificationsEnabled: false,
          dailyGoalMinutes: 60,
          studyReminderTime: '19:00',
          compactDashboard: false,
          holographicDepth: true,
          aiDataOptIn: false,
          aiAllowedModules: ['planner', 'notes', 'learning', 'dsa', 'projects', 'career', 'coding_arena', 'goals'],
          performanceMode: 'auto',
          reducedMotion: false,
          voiceAutoSpeak: true,
          voiceContinuous: false,
          voiceRate: 1.0,
          voiceLang: 'en-US',
          voiceName: '',
          voiceTranscriptVisible: true,
          voiceMicConsent: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        needsCommit = true;
      }

      const gamificationRef = doc(db, 'gamificationProfiles', u.uid);
      const gamificationSnap = await getDoc(gamificationRef);

      if (!resumeSnap.exists()) {
        batch.set(resumeRef, {
          userId: u.uid,
          headline: '',
          summary: '',
          skills: [],
          education: '',
          experienceSummary: '',
          githubUrl: '',
          portfolioUrl: '',
          linkedinUrl: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        needsCommit = true;
      }

      if (!gamificationSnap.exists()) {
        batch.set(gamificationRef, {
          ...createDefaultGamificationProfile(u.uid),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        needsCommit = true;
      }

      if (needsCommit) {
        await batch.commit();
      }
    } catch (err) {
      if (isQuotaExceededError(err)) {
        setQuotaExceeded(true);
        setSyncState('error');
        setSyncError('Free-tier Firestore quota exceeded. Try again tomorrow.');
        return;
      }
      if (isOfflineOrUnavailableError(err)) {
        setSyncState('offline');
        setDataLoading(false);
        return;
      }
      handleFirestoreError(err, OperationType.WRITE, `users/${u.uid}`);
    }
  }, []);

  useEffect(() => {
    let unsubscribers: (() => void)[] = [];

    const unsubAuth = onAuthStateChanged(auth, async (currentUser) => {
      unsubscribers.forEach((unsub) => unsub());
      unsubscribers = [];

      setUser(currentUser);
      if (!currentUser) {
        resetLocalState();
        setAuthLoading(false);
        setDataLoading(false);
        setSyncState('idle');
        return;
      }

      setAuthLoading(false);
      setDataLoading(true);
      setSyncState(isOnline ? 'syncing' : 'offline');

      try {
        await ensureZeroStartAccount(currentUser);
      } catch (err) {
        if (!isOfflineOrUnavailableError(err)) {
          console.error('Zero-start check error:', err);
        } else {
          setSyncState('offline');
          setDataLoading(false);
        }
      }

      const uid = currentUser.uid;
      const handleSnapshotError = (path: string) => (error: unknown) => {
        if (isQuotaExceededError(error)) {
          setQuotaExceeded(true);
          setSyncState('error');
          setSyncError('Free-tier Firestore daily read quota reached.');
          return;
        }
        if (isOfflineOrUnavailableError(error)) {
          setSyncState('offline');
          setDataLoading(false);
          return;
        }
        setSyncState('error');
        setSyncError('Synchronization paused due to permission or connection error.');
        handleFirestoreError(error, OperationType.LIST, path);
      };

      unsubscribers.push(
        onSnapshot(
          doc(db, 'users', uid),
          (snap) => {
            if (snap.exists()) setProfile(snap.data() as UserProfile);
            setDataLoading(false);
            setSyncState((prev) => (prev === 'saving' ? prev : 'saved'));
          },
          handleSnapshotError(`users/${uid}`)
        )
      );

      unsubscribers.push(
        onSnapshot(
          doc(db, 'userPreferences', uid),
          (snap) => {
            if (snap.exists()) {
              setPreferences({ ...DEFAULT_PREFERENCES, ...(snap.data() as UserPreferences) });
            }
          },
          handleSnapshotError(`userPreferences/${uid}`)
        )
      );

      unsubscribers.push(
        onSnapshot(
          doc(db, 'resumeProfiles', uid),
          (snap) => {
            if (snap.exists()) setResumeProfile(snap.data() as ResumeProfile);
          },
          handleSnapshotError(`resumeProfiles/${uid}`)
        )
      );

      const bindUserCollection = <T extends { id: string }>(
        colName: string,
        setter: React.Dispatch<React.SetStateAction<T[]>>
      ) => {
        const q = query(collection(db, colName), where('userId', '==', uid));
        const unsub = onSnapshot(
          q,
          (snap) => {
            const list = snap.docs.map((d) => ({ ...(d.data() as Omit<T, 'id'>), id: d.id } as T));
            setter(list);
          },
          handleSnapshotError(colName)
        );
        unsubscribers.push(unsub);
      };

      unsubscribers.push(
        onSnapshot(
          doc(db, 'gamificationProfiles', uid),
          (snap) => {
            if (snap.exists()) {
              setGamificationProfile({
                ...createDefaultGamificationProfile(uid),
                ...(snap.data() as GamificationProfile),
              });
            }
          },
          handleSnapshotError(`gamificationProfiles/${uid}`)
        )
      );

      bindUserCollection<StudyTask>('studyTasks', setStudyTasks);
      bindUserCollection<StudySession>('studySessions', setStudySessions);
      bindUserCollection<Course>('courses', setCourses);
      bindUserCollection<CourseProgress>('courseProgress', setCourseProgress);
      bindUserCollection<DsaProblem>('dsaProblems', setDsaProblems);
      bindUserCollection<CybersecurityProgress>('cybersecurityProgress', setCyberProgress);
      bindUserCollection<DataAnalyticsProgress>('dataAnalyticsProgress', setAnalyticsProgress);
      bindUserCollection<YoutubeItem>('youtubeItems', setYoutubeItems);
      bindUserCollection<Project>('projects', setProjects);
      bindUserCollection<ProjectMilestone>('projectMilestones', setProjectMilestones);
      bindUserCollection<CareerMilestone>('careerMilestones', setCareerMilestones);
      bindUserCollection<JobApplication>('jobApplications', setJobApplications);
      bindUserCollection<MockInterview>('mockInterviews', setMockInterviews);
      bindUserCollection<Note>('notes', setNotes);
      bindUserCollection<RevisionRecord>('revisionRecords', setRevisionRecords);
      bindUserCollection<NotificationItem>('notifications', setNotifications);
      bindUserCollection<AiConversation>('aiConversations', setAiConversations);
      bindUserCollection<AiMessage>('aiMessages', setAiMessages);
      bindUserCollection<GeneratedQuestionSet>('generatedQuestionSets', setGeneratedQuestionSets);
      bindUserCollection<MistakeRecord>('mistakeRecords', setMistakeRecords);
      bindUserCollection<Flashcard>('flashcards', setFlashcards);
      bindUserCollection<DailyChallenge>('dailyChallenges', setDailyChallenges);
      bindUserCollection<TopicMastery>('topicMastery', setTopicMastery);
      bindUserCollection<XpTransaction>('xpTransactions', setXpTransactions);
      bindUserCollection<MissionProgress>('missionProgress', setMissionProgress);
      bindUserCollection<AiMemory>('aiMemories', setAiMemories);
      bindUserCollection<CodingSubmission>('codingSubmissions', setCodingSubmissions);
      bindUserCollection<CodingProgress>('codingProgress', setCodingProgress);
      bindUserCollection<CodingDraft>('codingDrafts', setCodingDrafts);
      bindUserCollection<AutomationWorkflow>('automations', setAutomations);
      bindUserCollection<AutomationRun>('automationRuns', setAutomationRuns);
      bindUserCollection<GoalItem>('goals', setGoals);
    });

    return () => {
      unsubAuth();
      unsubscribers.forEach((u) => u());
    };
  }, [ensureZeroStartAccount, isOnline, resetLocalState]);

  const markSavedAfterCommit = useCallback(() => {
    setSyncState('saved');
    setSyncError(null);
    if (savedTimerRef.current) window.clearTimeout(savedTimerRef.current);
  }, []);

  const createItem = useCallback(
    async <T extends Record<string, unknown>>(colName: string, docId: string, data: T): Promise<boolean> => {
      if (!user) return false;
      setSyncState(isOnline ? 'saving' : 'offline');
      try {
        const payload = {
          ...data,
          userId: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (
          colName === 'studySessions' ||
          colName === 'revisionRecords' ||
          colName === 'aiMessages' ||
          colName === 'xpTransactions' ||
          colName === 'codingSubmissions' ||
          colName === 'automationRuns'
        ) {
          delete (payload as Record<string, unknown>).updatedAt;
        }
        await setDoc(doc(db, colName, docId), payload);
        markSavedAfterCommit();
        return true;
      } catch (err) {
        setSyncState('error');
        const msg = getFirebaseFriendlyError(err);
        setSyncError(msg);
        pushToast(msg, 'error');
        if (isQuotaExceededError(err)) setQuotaExceeded(true);
        return false;
      }
    },
    [isOnline, markSavedAfterCommit, pushToast, user]
  );

  const updateItem = useCallback(
    async (colName: string, docId: string, patch: Record<string, unknown>): Promise<boolean> => {
      if (!user) return false;
      setSyncState(isOnline ? 'saving' : 'offline');
      try {
        await updateDoc(doc(db, colName, docId), {
          ...patch,
          updatedAt: serverTimestamp(),
        });
        markSavedAfterCommit();
        return true;
      } catch (err) {
        setSyncState('error');
        const msg = getFirebaseFriendlyError(err);
        setSyncError(msg);
        pushToast(msg, 'error');
        if (isQuotaExceededError(err)) setQuotaExceeded(true);
        return false;
      }
    },
    [isOnline, markSavedAfterCommit, pushToast, user]
  );

  const deleteItem = useCallback(
    async (colName: string, docId: string): Promise<boolean> => {
      if (!user) return false;
      setSyncState(isOnline ? 'saving' : 'offline');
      try {
        await deleteDoc(doc(db, colName, docId));
        markSavedAfterCommit();
        return true;
      } catch (err) {
        setSyncState('error');
        const msg = getFirebaseFriendlyError(err);
        setSyncError(msg);
        pushToast(msg, 'error');
        if (isQuotaExceededError(err)) setQuotaExceeded(true);
        return false;
      }
    },
    [isOnline, markSavedAfterCommit, pushToast, user]
  );

  const updateProfile = useCallback(
    async (patch: Partial<UserProfile>) => {
      if (!user) return;
      await updateItem('users', user.uid, patch as Record<string, unknown>);
    },
    [updateItem, user]
  );

  const updatePreferences = useCallback(
    async (patch: Partial<UserPreferences>) => {
      if (!user) return;
      await updateItem('userPreferences', user.uid, patch as Record<string, unknown>);
    },
    [updateItem, user]
  );

  const setTheme = useCallback(
    async (theme: ThemeMode) => {
      setPreferences((prev) => ({ ...prev, theme }));
      if (user) {
        await updatePreferences({ theme });
      }
    },
    [updatePreferences, user]
  );

  const saveResumeProfile = useCallback(
    async (patch: Partial<ResumeProfile>) => {
      if (!user) return;
      await updateItem('resumeProfiles', user.uid, patch as Record<string, unknown>);
    },
    [updateItem, user]
  );

  const signOut = useCallback(async () => {
    await firebaseSignOut(auth);
    resetLocalState();
  }, [resetLocalState]);

  const exportAllData = useCallback(() => {
    const payload = {
      exportedAt: new Date().toISOString(),
      app: 'HORIZON 5.0',
      profile,
      preferences,
      resumeProfile,
      studyTasks,
      studySessions,
      courses,
      courseProgress,
      dsaProblems,
      cyberProgress,
      analyticsProgress,
      youtubeItems,
      projects,
      projectMilestones,
      careerMilestones,
      jobApplications,
      mockInterviews,
      notes,
      revisionRecords,
      notifications,
      aiConversations,
      aiMessages,
      generatedQuestionSets,
      mistakeRecords,
      flashcards,
      dailyChallenges,
      topicMastery,
      gamificationProfile,
      xpTransactions,
      missionProgress,
      aiMemories,
      codingSubmissions,
      codingProgress,
      codingDrafts,
      automations,
      automationRuns,
      goals,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `horizon-export-${getTodayIsoDate()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('Personal data exported as JSON.', 'success');
  }, [
    aiConversations,
    aiMemories,
    aiMessages,
    analyticsProgress,
    automationRuns,
    automations,
    careerMilestones,
    codingDrafts,
    codingProgress,
    codingSubmissions,
    courseProgress,
    courses,
    cyberProgress,
    dailyChallenges,
    dsaProblems,
    flashcards,
    gamificationProfile,
    generatedQuestionSets,
    goals,
    jobApplications,
    missionProgress,
    mistakeRecords,
    mockInterviews,
    notes,
    notifications,
    preferences,
    profile,
    projectMilestones,
    projects,
    pushToast,
    resumeProfile,
    revisionRecords,
    studySessions,
    studyTasks,
    topicMastery,
    xpTransactions,
    youtubeItems,
  ]);

  const deleteAccountAndData = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    if (!user) return { ok: false, error: 'Not signed in.' };
    try {
      const uid = user.uid;
      const mutableCollections = [
        'studyTasks',
        'studySessions',
        'courses',
        'courseProgress',
        'dsaProblems',
        'cybersecurityProgress',
        'dataAnalyticsProgress',
        'youtubeItems',
        'projects',
        'projectMilestones',
        'careerMilestones',
        'jobApplications',
        'mockInterviews',
        'notes',
        'revisionRecords',
        'notifications',
        'aiConversations',
        'aiMessages',
        'generatedQuestionSets',
        'mistakeRecords',
        'flashcards',
        'topicMastery',
        'aiMemories',
        'codingSubmissions',
        'codingProgress',
        'codingDrafts',
        'automations',
        'automationRuns',
        'goals',
      ];

      for (const colName of mutableCollections) {
        const snap = await getDocs(query(collection(db, colName), where('userId', '==', uid)));
        const chunks: typeof snap.docs[] = [];
        for (let i = 0; i < snap.docs.length; i += 400) {
          chunks.push(snap.docs.slice(i, i + 400));
        }
        for (const chunk of chunks) {
          const batch = writeBatch(db);
          chunk.forEach((d) => batch.delete(d.ref));
          await batch.commit();
        }
      }

      const rootBatch = writeBatch(db);
      rootBatch.delete(doc(db, 'users', uid));
      rootBatch.delete(doc(db, 'userPreferences', uid));
      rootBatch.delete(doc(db, 'resumeProfiles', uid));
      rootBatch.delete(doc(db, 'gamificationProfiles', uid));
      await rootBatch.commit();

      for (const ledgerCol of ['dailyChallenges', 'xpTransactions', 'missionProgress']) {
        const snap = await getDocs(query(collection(db, ledgerCol), where('userId', '==', uid)));
        const chunks: typeof snap.docs[] = [];
        for (let i = 0; i < snap.docs.length; i += 400) {
          chunks.push(snap.docs.slice(i, i + 400));
        }
        for (const chunk of chunks) {
          const batch = writeBatch(db);
          chunk.forEach((d) => batch.delete(d.ref));
          await batch.commit();
        }
      }

      await deleteUser(user);
      resetLocalState();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: getFirebaseFriendlyError(err) };
    }
  }, [resetLocalState, user]);

  // Strict Zero-Start Real-Time Metric Computation
  const metrics = useMemo<DerivedMetrics>(() => {
    const totalStudyMinutes = studySessions.reduce((acc, s) => acc + (s.durationMinutes || 0), 0);
    const totalStudyHours = Math.round((totalStudyMinutes / 60) * 10) / 10;

    const completedTasks = studyTasks.filter((t) => t.status === 'completed').length;
    const pendingTasks = studyTasks.filter((t) => t.status === 'pending').length;

    const customCompletedLectures = courses.reduce((acc, c) => acc + (c.completedLectures || 0), 0);
    const roadmapCompletedLectures = courseProgress.reduce((acc, p) => acc + (p.completedLectures || 0), 0);
    const completedLectures = customCompletedLectures + roadmapCompletedLectures;

    const totalTemplateLectures =
      LEARNING_ROADMAP_TEMPLATES.reduce((acc, t) => acc + t.totalLectures, 0) +
      BCA_SEMESTER_SUBJECTS.reduce((acc, t) => acc + t.totalLectures, 0);
    const totalCustomLectures = courses.reduce((acc, c) => acc + (c.totalLectures || 0), 0);
    const denominatorLectures = totalTemplateLectures + totalCustomLectures;
    const courseProgressPercent =
      denominatorLectures > 0 && completedLectures > 0
        ? Math.min(100, Math.round((completedLectures / denominatorLectures) * 100))
        : 0;

    const analyticsPractices = analyticsProgress.reduce((acc, a) => acc + (a.practiceCount || 0), 0);
    const practiceSessions = studySessions.length + analyticsPractices;

    const dsaSolved = dsaProblems.filter((p) => p.status === 'solved').length;
    const dsaProgressPercent =
      dsaProblems.length > 0 ? Math.round((dsaSolved / dsaProblems.length) * 100) : 0;

    const codingSolved = codingProgress.filter((p) => p.status === 'solved').length;
    const codingAttempts = codingSubmissions.length;

    const cyberCompleted = cyberProgress.filter((c) => c.status === 'completed').length;
    const cyberInProgress = cyberProgress.filter((c) => c.status === 'in_progress').length;
    const cyberProgressPercent =
      CYBERSECURITY_TOPICS.length > 0
        ? Math.round(((cyberCompleted + cyberInProgress * 0.5) / CYBERSECURITY_TOPICS.length) * 100)
        : 0;

    const daCompleted = analyticsProgress.filter((a) => a.status === 'completed').length;
    const daInProgress = analyticsProgress.filter((a) => a.status === 'in_progress').length;
    const analyticsProgressPercent =
      DATA_ANALYTICS_TOPICS.length > 0
        ? Math.round(((daCompleted + daInProgress * 0.5) / DATA_ANALYTICS_TOPICS.length) * 100)
        : 0;

    const projectsCompleted = projects.filter((p) => p.status === 'completed').length;

    const resumeSkillCount = resumeProfile?.skills?.length || 0;
    const completedCareerSkills = careerMilestones.filter((m) => m.category === 'skill' && m.completed).length;
    const skillsAcquired = resumeSkillCount + completedCareerSkills;

    const careerMilestonesCompleted = careerMilestones.filter((m) => m.completed).length;
    const careerProgressPercent =
      careerMilestones.length > 0
        ? Math.round((careerMilestonesCompleted / careerMilestones.length) * 100)
        : 0;

    const mockInterviewsCompleted = mockInterviews.filter((m) => m.completed).length;
    const revisionSessions = revisionRecords.length;

    const activeDates = new Set<string>();
    studySessions.forEach((s) => {
      if (s.sessionDate) activeDates.add(s.sessionDate.slice(0, 10));
    });
    studyTasks.forEach((t) => {
      if (t.status === 'completed' && t.completedAt) activeDates.add(t.completedAt.slice(0, 10));
    });
    dsaProblems.forEach((p) => {
      if (p.status === 'solved' && p.solvedDate) activeDates.add(p.solvedDate.slice(0, 10));
    });
    codingSubmissions.forEach((s) => {
      if (s.submittedDate) activeDates.add(s.submittedDate.slice(0, 10));
    });
    revisionRecords.forEach((r) => {
      if (r.revisedDate) activeDates.add(r.revisedDate.slice(0, 10));
    });
    dailyChallenges.forEach((c) => {
      if (c.submitted && c.dateKey) activeDates.add(c.dateKey.slice(0, 10));
    });
    xpTransactions.forEach((tx) => {
      if (tx.dateKey) activeDates.add(tx.dateKey.slice(0, 10));
    });

    const learningStreak = computeLearningStreak(activeDates);

    const completedVideos = youtubeItems.filter((v) => v.status === 'completed').length;
    const totalLearningActivities =
      studySessions.length +
      completedTasks +
      dsaSolved +
      codingSolved +
      cyberCompleted +
      daCompleted +
      revisionSessions +
      completedVideos +
      careerMilestonesCompleted +
      projectsCompleted +
      dailyChallenges.filter((c) => c.submitted).length +
      generatedQuestionSets.filter((s) => s.attemptsCount > 0).length;

    return {
      totalStudyHours,
      totalStudyMinutes,
      completedTasks,
      pendingTasks,
      completedLectures,
      practiceSessions,
      dsaSolved,
      codingSolved,
      codingAttempts,
      courseProgressPercent,
      projectsCompleted,
      skillsAcquired,
      learningStreak,
      revisionSessions,
      careerMilestonesCompleted,
      mockInterviewsCompleted,
      totalLearningActivities,
      dsaProgressPercent,
      cyberProgressPercent,
      analyticsProgressPercent,
      careerProgressPercent,
    };
  }, [
    analyticsProgress,
    careerMilestones,
    codingProgress,
    codingSubmissions,
    courseProgress,
    courses,
    cyberProgress,
    dailyChallenges,
    dsaProblems,
    generatedQuestionSets,
    mockInterviews,
    projects,
    resumeProfile?.skills?.length,
    revisionRecords,
    studySessions,
    studyTasks,
    xpTransactions,
    youtubeItems,
  ]);

  const evaluateAndUnlockAchievements = useCallback(
    async (nextProfile: GamificationProfile) => {
      if (!user) return;
      const uid = user.uid;
      const today = getTodayIsoDate();
      const totalAttempted = topicMastery.reduce((s, m) => s + m.attemptedCount, 0);
      const understoodMistakes = mistakeRecords.filter((m) => m.status === 'understood').length;
      const totalCardReviews = flashcards.reduce((s, f) => s + f.reviewCount, 0);
      const totalRevisions = revisionRecords.length + totalCardReviews;
      const strongOrMastered = topicMastery.filter(
        (m) => m.masteryLevel === 'strong' || m.masteryLevel === 'mastered'
      ).length;
      const qotdDone = dailyChallenges.filter((c) => c.submitted).length;
      const questsClaimed = missionProgress.filter((m) => m.rewardClaimed).length;
      const codingSolvedCount = codingProgress.filter((p) => p.status === 'solved').length;
      const debugPassCount = codingSubmissions.filter(
        (s) => s.mode === 'debug' && s.status === 'passed'
      ).length;

      const checks: Record<string, boolean> = {
        first_step: metrics.totalLearningActivities >= 1 || nextProfile.lifetimeXp > 0,
        first_10_questions: totalAttempted >= 10,
        mistake_reviewer: understoodMistakes >= 3,
        flashcard_explorer: totalCardReviews >= 10,
        seven_day_learner: Math.max(metrics.learningStreak, nextProfile.longestStreak) >= 7,
        revision_champion: totalRevisions >= 20,
        topic_specialist: strongOrMastered >= 3,
        accuracy_achiever: nextProfile.personalRecords.bestAccuracy >= 85,
        daily_challenge_champion: qotdDone >= 5,
        consistency_master: questsClaimed >= 10,
        first_coding_problem: codingSolvedCount >= 1,
        debugging_explorer: debugPassCount >= 1,
        project_builder: projects.length >= 1,
      };

      const unlocked = { ...(nextProfile.unlockedAchievements || {}) };
      let addedXp = 0;
      const newlyUnlocked: string[] = [];

      for (const ach of ACHIEVEMENTS_CATALOG) {
        if (checks[ach.id] && !unlocked[ach.id]) {
          const actionKey = `ach_${ach.id}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 100);
          const txId = `xp_${uid}_${actionKey}`;
          if (!xpTransactions.some((t) => t.id === txId)) {
            const txSnap = await getDoc(doc(db, 'xpTransactions', txId));
            if (!txSnap.exists()) {
              await setDoc(doc(db, 'xpTransactions', txId), {
                userId: uid,
                actionKey,
                category: 'achievement',
                xpDelta: ach.xpReward,
                pointsDelta: ach.xpReward,
                description: `Achievement unlocked: ${ach.title}`,
                dateKey: today,
                createdAt: serverTimestamp(),
              });
              unlocked[ach.id] = today;
              addedXp += ach.xpReward;
              newlyUnlocked.push(ach.title);
            }
          }
        }
      }

      if (addedXp > 0) {
        const finalXp = nextProfile.lifetimeXp + addedXp;
        const lvl = computeLevelFromXp(finalXp).level;
        const { rank } = computeRankWithGates({
          level: lvl,
          lifetimeXp: finalXp,
          strongOrMasteredCount: strongOrMastered,
          longestStreak: Math.max(nextProfile.longestStreak, metrics.learningStreak),
          totalActivities: metrics.totalLearningActivities + 1,
        });
        await updateDoc(doc(db, 'gamificationProfiles', uid), {
          lifetimeXp: finalXp,
          spendablePoints: nextProfile.spendablePoints + addedXp,
          level: lvl,
          rank,
          unlockedAchievements: unlocked,
          updatedAt: serverTimestamp(),
        });
        pushToast(`Badge Unlocked: ${newlyUnlocked[0]} (+${addedXp} XP)!`, 'success');
      }
    },
    [
      codingProgress,
      codingSubmissions,
      dailyChallenges,
      flashcards,
      metrics.learningStreak,
      metrics.totalLearningActivities,
      missionProgress,
      mistakeRecords,
      projects.length,
      pushToast,
      revisionRecords.length,
      topicMastery,
      user,
      xpTransactions,
    ]
  );

  const awardXp = useCallback(
    async (
      rawActionKey: string,
      category: XpCategory,
      xpAmount: number,
      description: string
    ): Promise<boolean> => {
      if (!user) return false;
      const cleanKey = rawActionKey.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 96);
      if (!cleanKey) return false;
      const safeDelta = Math.max(1, Math.min(500, Math.round(xpAmount)));
      const txId = `xp_${user.uid}_${cleanKey}`.slice(0, 128);

      if (xpTransactions.some((t) => t.id === txId)) {
        return false;
      }

      try {
        const txRef = doc(db, 'xpTransactions', txId);
        const existingTx = await getDoc(txRef);
        if (existingTx.exists()) {
          return false;
        }

        const today = getTodayIsoDate();
        const profRef = doc(db, 'gamificationProfiles', user.uid);
        const profSnap = await getDoc(profRef);
        const cur = profSnap.exists()
          ? (profSnap.data() as GamificationProfile)
          : createDefaultGamificationProfile(user.uid);

        const nextXp = (cur.lifetimeXp || 0) + safeDelta;
        const nextPoints = (cur.spendablePoints || 0) + safeDelta;
        const lvl = computeLevelFromXp(nextXp).level;
        const nextStreak = Math.max(cur.currentStreak || 0, metrics.learningStreak || 1);
        const nextLongest = Math.max(cur.longestStreak || 0, nextStreak);
        const strongOrMastered = topicMastery.filter(
          (m) => m.masteryLevel === 'strong' || m.masteryLevel === 'mastered'
        ).length;

        const { rank } = computeRankWithGates({
          level: lvl,
          lifetimeXp: nextXp,
          strongOrMasteredCount: strongOrMastered,
          longestStreak: nextLongest,
          totalActivities: metrics.totalLearningActivities + 1,
        });

        const batch = writeBatch(db);
        batch.set(txRef, {
          userId: user.uid,
          actionKey: cleanKey,
          category,
          xpDelta: safeDelta,
          pointsDelta: safeDelta,
          description: description.slice(0, 180),
          dateKey: today,
          createdAt: serverTimestamp(),
        });

        const updatedProfPayload: Record<string, unknown> = {
          userId: user.uid,
          lifetimeXp: nextXp,
          spendablePoints: nextPoints,
          level: lvl,
          rank,
          currentStreak: nextStreak,
          longestStreak: nextLongest,
          lastActiveDate: today,
          unlockedAchievements: cur.unlockedAchievements || {},
          unlockedRewards: cur.unlockedRewards || ['cosmic_default', 'none'],
          equippedCosmetics: cur.equippedCosmetics || createDefaultGamificationProfile(user.uid).equippedCosmetics,
          personalRecords: cur.personalRecords || createDefaultGamificationProfile(user.uid).personalRecords,
          updatedAt: serverTimestamp(),
        };

        if (!profSnap.exists()) {
          batch.set(profRef, { ...updatedProfPayload, createdAt: serverTimestamp() });
        } else {
          batch.update(profRef, {
            lifetimeXp: nextXp,
            spendablePoints: nextPoints,
            level: lvl,
            rank,
            currentStreak: nextStreak,
            longestStreak: nextLongest,
            lastActiveDate: today,
            updatedAt: serverTimestamp(),
          });
        }

        await batch.commit();
        markSavedAfterCommit();
        await evaluateAndUnlockAchievements({
          ...cur,
          lifetimeXp: nextXp,
          spendablePoints: nextPoints,
          level: lvl,
          rank,
          currentStreak: nextStreak,
          longestStreak: nextLongest,
          lastActiveDate: today,
        });
        return true;
      } catch (err) {
        if (isQuotaExceededError(err)) setQuotaExceeded(true);
        return false;
      }
    },
    [
      evaluateAndUnlockAchievements,
      markSavedAfterCommit,
      metrics.learningStreak,
      metrics.totalLearningActivities,
      topicMastery,
      user,
      xpTransactions,
    ]
  );

  const incrementMission = useCallback(
    async (periodType: 'daily' | 'weekly', missionId: string, delta = 1) => {
      if (!user) return;
      const catalog = periodType === 'daily' ? DAILY_QUESTS_CATALOG : WEEKLY_MISSIONS_CATALOG;
      const def = catalog.find((q) => q.id === missionId);
      if (!def) return;

      const periodKey = periodType === 'daily' ? getTodayIsoDate() : getLocalIsoWeekKey();
      const docId = `${user.uid}_${periodKey}_${missionId}`;
      const existingMission = missionProgress.find((m) => m.id === docId);

      const nextProg = Math.min(def.target, (existingMission?.progress || 0) + delta);
      const completed = nextProg >= def.target;

      try {
        if (!existingMission) {
          await setDoc(doc(db, 'missionProgress', docId), {
            userId: user.uid,
            periodType,
            periodKey,
            missionId,
            progress: nextProg,
            target: def.target,
            completed,
            rewardClaimed: completed,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          if (completed) {
            await awardXp(`quest_${periodKey}_${missionId}`, 'quest', def.xpReward, `${def.title} completed`);
            pushToast(`Quest Complete: ${def.title} (+${def.xpReward} XP)!`, 'success');
          }
        } else if (!existingMission.rewardClaimed) {
          await updateDoc(doc(db, 'missionProgress', docId), {
            progress: nextProg,
            completed,
            rewardClaimed: completed,
            updatedAt: serverTimestamp(),
          });
          if (completed) {
            await awardXp(`quest_${periodKey}_${missionId}`, 'quest', def.xpReward, `${def.title} completed`);
            pushToast(`Quest Complete: ${def.title} (+${def.xpReward} XP)!`, 'success');
          }
        }
      } catch (err) {
        console.error('Mission progress update failed:', err);
      }
    },
    [awardXp, missionProgress, pushToast, user]
  );

  const triggerAutomationEvent = useCallback(
    async (
      trigger: AutomationTrigger,
      detail?: { subject?: string; title?: string; approved?: boolean; targetAutomationId?: string }
    ) => {
      if (!user) return;
      const today = getTodayIsoDate();
      const nowIso = new Date().toISOString().slice(0, 19);
      const candidates = automations.filter((a) => {
        if (detail?.targetAutomationId) return a.id === detail.targetAutomationId;
        return a.enabled && a.trigger === trigger;
      });

      for (const wf of candidates) {
        if (wf.requiresApproval && !detail?.approved) {
          await createItem('automationRuns', generateDocId('arun'), {
            automationId: wf.id,
            automationName: wf.name,
            status: 'skipped',
            summary: `Approval required before running "${wf.name}".`,
            executedAt: nowIso,
          });
          continue;
        }

        let summary = `Executed ${wf.actionType}`;
        try {
          if (wf.actionType === 'create_revision_task') {
            const subj = (detail?.subject || wf.actionPayload || 'Revision').slice(0, 60);
            const title = `Auto-Revision: ${detail?.title || subj}`.slice(0, 140);
            await createItem('studyTasks', generateDocId('task'), {
              title,
              description: `Scheduled automatically by rule "${wf.name}"`,
              subject: subj,
              priority: 'medium',
              status: 'pending',
              dueDate: addDaysToLocalDate(today, 1),
            });
            summary = `Created task "${title}" for ${addDaysToLocalDate(today, 1)}`;
          } else if (wf.actionType === 'create_notification') {
            await createItem('notifications', generateDocId('notif'), {
              title: wf.name.slice(0, 120),
              message: (wf.actionPayload || `Triggered by ${trigger} (${detail?.title || 'workspace activity'}).`).slice(0, 300),
              type: 'revision',
              read: false,
              actionTab: 'smart_practice',
            });
            summary = 'Dispatched reminder notification in HORIZON.';
          } else if (wf.actionType === 'schedule_flashcard_focus') {
            await createItem('notifications', generateDocId('notif'), {
              title: 'Flashcard Revision Prompt',
              message: `Automation "${wf.name}" suggests reviewing due flashcards for ${detail?.subject || 'your active deck'}.`,
              type: 'revision',
              read: false,
              actionTab: 'notes',
            });
            summary = 'Queued flashcard focus reminder.';
          } else if (wf.actionType === 'award_focus_nudge') {
            await createItem('notifications', generateDocId('notif'), {
              title: 'Focus Momentum Nudge',
              message: (wf.actionPayload || 'Great consistency! Keep your focus block rolling.').slice(0, 300),
              type: 'study',
              read: false,
              actionTab: 'planner',
            });
            summary = 'Logged focus nudge notification.';
          }

          await updateItem('automations', wf.id, {
            lastRunAt: nowIso,
            runCount: (wf.runCount || 0) + 1,
          });
          await createItem('automationRuns', generateDocId('arun'), {
            automationId: wf.id,
            automationName: wf.name,
            status: 'executed',
            summary: summary.slice(0, 300),
            executedAt: nowIso,
          });
        } catch {
          await createItem('automationRuns', generateDocId('arun'), {
            automationId: wf.id,
            automationName: wf.name,
            status: 'failed',
            summary: `Failed to execute ${wf.actionType}.`,
            executedAt: nowIso,
          });
        }
      }
    },
    [automations, createItem, updateItem, user]
  );

  const recordPracticeAttempt = useCallback(
    async (params: {
      sourceActivity: MistakeSourceActivity;
      subject: string;
      topicKey: string;
      topicTitle: string;
      question: string;
      submittedAnswer: string;
      correctAnswer: string;
      explanation?: string;
      isCorrect: boolean;
      skipMasteryIncrement?: boolean;
    }) => {
      if (!user) return;
      const today = getTodayIsoDate();
      const cleanTopicKey = (params.topicKey || params.topicTitle || 'general')
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, '-')
        .slice(0, 80);
      const masteryId = `${user.uid}_${cleanTopicKey}`;
      const existingMastery = topicMastery.find((t) => t.id === masteryId);

      if (!params.skipMasteryIncrement) {
        const attemptedCount = (existingMastery?.attemptedCount || 0) + 1;
        const correctCount = (existingMastery?.correctCount || 0) + (params.isCorrect ? 1 : 0);
        const incorrectCount = (existingMastery?.incorrectCount || 0) + (params.isCorrect ? 0 : 1);
        const revisionCount = existingMastery?.revisionCount || 0;
        const computed = calculateTopicMastery({
          attemptedCount,
          correctCount,
          revisionCount,
          previousScore: existingMastery?.masteryScore,
        });

        if (!existingMastery) {
          await createItem('topicMastery', masteryId, {
            subject: params.subject.slice(0, 80),
            topicKey: cleanTopicKey,
            topicTitle: params.topicTitle.slice(0, 140),
            attemptedCount,
            correctCount,
            incorrectCount,
            revisionCount,
            ...computed,
            lastPracticedDate: today,
          });
        } else {
          await updateItem('topicMastery', masteryId, {
            attemptedCount,
            correctCount,
            incorrectCount,
            revisionCount,
            ...computed,
            lastPracticedDate: today,
          });
        }
      }

      if (!params.isCorrect && params.sourceActivity !== 'manual') {
        const normalizedQ = params.question.trim().toLowerCase();
        const existingMistake = mistakeRecords.find(
          (m) => m.question.trim().toLowerCase() === normalizedQ
        );
        const newEntry = {
          date: today,
          submittedAnswer: params.submittedAnswer.slice(0, 300),
          correct: false,
        };
        if (existingMistake) {
          const prevHist = Array.isArray(existingMistake.history) ? existingMistake.history : [];
          await updateItem('mistakeRecords', existingMistake.id, {
            submittedAnswer: params.submittedAnswer.slice(0, 600),
            attemptCount: (existingMistake.attemptCount || 1) + 1,
            status: 'needs_review',
            lastAttemptDate: today,
            history: [newEntry, ...prevHist].slice(0, 20),
          });
        } else {
          await createItem('mistakeRecords', generateDocId('mstk'), {
            sourceActivity: params.sourceActivity,
            question: params.question.slice(0, 1200),
            submittedAnswer: (params.submittedAnswer || 'No answer').slice(0, 600),
            correctAnswer: params.correctAnswer.slice(0, 600),
            explanation: (params.explanation || '').slice(0, 1600),
            subject: params.subject.slice(0, 80),
            topic: params.topicTitle.slice(0, 100),
            attemptCount: 1,
            status: 'needs_review',
            personalNotes: '',
            lastAttemptDate: today,
            history: [newEntry],
          });
        }
        await triggerAutomationEvent('mistake_captured', {
          subject: params.subject,
          title: params.topicTitle,
        });
      }

      await incrementMission('daily', 'dq_practice_3', 1);
      await incrementMission('weekly', 'wm_questions_15', 1);
    },
    [createItem, incrementMission, mistakeRecords, topicMastery, triggerAutomationEvent, updateItem, user]
  );

  const recordFlashcardReview = useCallback(
    async (card: Flashcard, rating: 'again' | 'low' | 'medium' | 'high') => {
      if (!user) return;
      const today = getTodayIsoDate();
      let nextInterval = 1;
      let nextEase = card.easeFactor || 2.5;
      let nextConfidence: 'low' | 'medium' | 'high' = 'low';

      if (rating === 'again') {
        nextInterval = 1;
        nextEase = Math.max(1.3, Math.round((nextEase - 0.2) * 100) / 100);
        nextConfidence = 'low';
      } else if (rating === 'low') {
        nextInterval = Math.max(1, Math.round((card.intervalDays || 1) * 1.2));
        nextEase = Math.max(1.3, Math.round((nextEase - 0.1) * 100) / 100);
        nextConfidence = 'low';
      } else if (rating === 'medium') {
        nextInterval = card.reviewCount === 0 ? 3 : Math.max(2, Math.round((card.intervalDays || 1) * nextEase));
        nextConfidence = 'medium';
      } else {
        nextInterval = card.reviewCount === 0 ? 5 : Math.max(4, Math.round((card.intervalDays || 2) * (nextEase + 0.2)));
        nextEase = Math.min(3.2, Math.round((nextEase + 0.1) * 100) / 100);
        nextConfidence = 'high';
      }

      const nextDueDate = addDaysToLocalDate(today, nextInterval);

      await updateItem('flashcards', card.id, {
        confidence: nextConfidence,
        intervalDays: Math.min(3650, nextInterval),
        easeFactor: nextEase,
        dueDate: nextDueDate,
        reviewCount: (card.reviewCount || 0) + 1,
        lastReviewedDate: today,
      });

      await createItem('revisionRecords', generateDocId('rev'), {
        itemTitle: `Flashcard: ${card.front.slice(0, 120)}`,
        category: card.subject,
        confidence: nextConfidence,
        revisedDate: today,
        notes: `Deck: ${card.deckTitle} · Next review ${nextDueDate}`,
      });

      const cleanTopicKey = (card.topic || card.subject || 'flashcards')
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, '-')
        .slice(0, 80);
      const masteryId = `${user.uid}_${cleanTopicKey}`;
      const existingMastery = topicMastery.find((t) => t.id === masteryId);
      const revCount = (existingMastery?.revisionCount || 0) + 1;
      const computed = calculateTopicMastery({
        attemptedCount: existingMastery?.attemptedCount || 0,
        correctCount: existingMastery?.correctCount || 0,
        revisionCount: revCount,
        previousScore: existingMastery?.masteryScore,
      });

      if (!existingMastery) {
        await createItem('topicMastery', masteryId, {
          subject: card.subject.slice(0, 80),
          topicKey: cleanTopicKey,
          topicTitle: card.topic.slice(0, 140),
          attemptedCount: 0,
          correctCount: 0,
          incorrectCount: 0,
          revisionCount: revCount,
          ...computed,
          lastPracticedDate: today,
        });
      } else {
        await updateItem('topicMastery', masteryId, {
          revisionCount: revCount,
          ...computed,
          lastPracticedDate: today,
        });
      }

      await awardXp(`fc_${card.id}_${today}`, 'flashcard', 8, `Reviewed flashcard in ${card.deckTitle}`);
      await incrementMission('daily', 'dq_flashcards_5', 1);
    },
    [awardXp, createItem, incrementMission, topicMastery, updateItem, user]
  );

  const markMistakeUnderstood = useCallback(
    async (mistakeId: string) => {
      const m = mistakeRecords.find((item) => item.id === mistakeId);
      if (!m) return;
      const today = getTodayIsoDate();
      const prevHist = Array.isArray(m.history) ? m.history : [];
      await updateItem('mistakeRecords', mistakeId, {
        status: 'understood',
        lastAttemptDate: today,
        history: [{ date: today, submittedAnswer: m.correctAnswer.slice(0, 300), correct: true }, ...prevHist].slice(0, 20),
      });
      await awardXp(`mistake_ok_${mistakeId}`, 'mistake', 15, `Mastered mistake in ${m.topic}`);
      await incrementMission('weekly', 'wm_mistakes_3', 1);
      pushToast('Mistake marked as understood (+15 XP if newly resolved).', 'success');
    },
    [awardXp, incrementMission, mistakeRecords, pushToast, updateItem]
  );

  const saveAiMemory = useCallback(
    async (params: {
      category: AiMemoryCategory;
      title: string;
      content: string;
      origin?: AiContentOrigin;
      pinned?: boolean;
    }): Promise<boolean> => {
      if (!user) return false;
      const ok = await createItem('aiMemories', generateDocId('mem'), {
        category: params.category,
        title: params.title.trim().slice(0, 120),
        content: params.content.trim().slice(0, 1200),
        origin: params.origin || 'user_memory',
        pinned: Boolean(params.pinned),
        active: true,
      });
      if (ok) pushToast('Saved to Personal AI Memory.', 'success');
      return ok;
    },
    [createItem, pushToast, user]
  );

  const exportAiMemoriesJson = useCallback(() => {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), aiMemories }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `horizon-ai-memory-${getTodayIsoDate()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('AI Memory exported as JSON.', 'success');
  }, [aiMemories, pushToast]);

  const recordCodingAttempt = useCallback(
    async (params: {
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
    }) => {
      if (!user) return;
      const today = getTodayIsoDate();

      await createItem('codingSubmissions', generateDocId('csub'), {
        problemId: params.problemId,
        problemTitle: params.problemTitle.slice(0, 140),
        topic: params.topic.slice(0, 80),
        difficulty: params.difficulty,
        language: params.language,
        mode: params.mode,
        code: params.code.slice(0, 16000),
        status: params.status,
        passedTests: params.passedTests,
        totalTests: Math.max(params.totalTests, params.passedTests),
        runtimeMs: Math.max(0, Math.min(60000, Math.round(params.runtimeMs))),
        outputPreview: (params.outputPreview || '').slice(0, 1200),
        submittedDate: today,
      });

      const progId = `${user.uid}_${params.problemId}`;
      const existingProg = codingProgress.find((p) => p.id === progId);
      const isSolved = params.status === 'passed';
      const nextStatus =
        existingProg?.status === 'solved' || isSolved
          ? 'solved'
          : params.status === 'failed' || params.status === 'compile_error' || params.status === 'timeout'
            ? 'attempted'
            : existingProg?.status || 'attempted';

      if (!existingProg) {
        await createItem('codingProgress', progId, {
          problemId: params.problemId,
          status: nextStatus,
          lastLanguage: params.language,
          attemptsCount: 1,
          solvedAt: isSolved ? today : '',
          needsRevision: !isSolved && params.status !== 'execution_unavailable',
          notes: '',
        });
      } else {
        await updateItem('codingProgress', progId, {
          status: nextStatus,
          lastLanguage: params.language,
          attemptsCount: (existingProg.attemptsCount || 0) + 1,
          solvedAt: isSolved && !existingProg.solvedAt ? today : existingProg.solvedAt || '',
          needsRevision: isSolved ? false : existingProg.needsRevision,
        });
      }

      if (params.status !== 'execution_unavailable' && params.status !== 'reviewed') {
        const cleanTopicKey = (params.topic || 'coding-arena')
          .toLowerCase()
          .replace(/[^a-z0-9_-]/g, '-')
          .slice(0, 80);
        const masteryId = `${user.uid}_${cleanTopicKey}`;
        const existingMastery = topicMastery.find((t) => t.id === masteryId);
        const attemptedCount = (existingMastery?.attemptedCount || 0) + 1;
        const correctCount = (existingMastery?.correctCount || 0) + (isSolved ? 1 : 0);
        const incorrectCount = (existingMastery?.incorrectCount || 0) + (isSolved ? 0 : 1);
        const computed = calculateTopicMastery({
          attemptedCount,
          correctCount,
          revisionCount: existingMastery?.revisionCount || 0,
          previousScore: existingMastery?.masteryScore,
        });

        if (!existingMastery) {
          await createItem('topicMastery', masteryId, {
            subject: 'Coding Arena',
            topicKey: cleanTopicKey,
            topicTitle: params.topic.slice(0, 140),
            attemptedCount,
            correctCount,
            incorrectCount,
            revisionCount: 0,
            ...computed,
            lastPracticedDate: today,
          });
        } else {
          await updateItem('topicMastery', masteryId, {
            attemptedCount,
            correctCount,
            incorrectCount,
            ...computed,
            lastPracticedDate: today,
          });
        }
      }

      if (isSolved) {
        const xpReward = params.difficulty === 'Advanced' ? 40 : params.difficulty === 'Intermediate' ? 30 : 20;
        await awardXp(`code_solve_${params.problemId}`, 'coding', xpReward, `Solved ${params.problemTitle} (${params.language})`);
        await incrementMission('daily', 'dq_coding', 1);
      } else if (params.status === 'failed' || params.status === 'compile_error' || params.status === 'timeout') {
        await createItem('mistakeRecords', generateDocId('mstk'), {
          sourceActivity: 'coding_arena',
          question: `[Coding Arena · ${params.language.toUpperCase()}] ${params.problemTitle}`,
          submittedAnswer: (params.outputPreview || params.status).slice(0, 600),
          correctAnswer: `Pass all ${params.totalTests} verified test cases`,
          explanation: `Failed in ${params.mode} mode (${params.passedTests}/${params.totalTests} tests passed).`,
          subject: 'Coding Arena',
          topic: params.topic.slice(0, 100),
          attemptCount: 1,
          status: 'needs_review',
          personalNotes: '',
          lastAttemptDate: today,
          history: [{ date: today, submittedAnswer: params.status, correct: false }],
        });
        await triggerAutomationEvent('coding_failed', {
          subject: 'Coding Arena',
          title: params.problemTitle,
        });
      }
    },
    [
      awardXp,
      codingProgress,
      createItem,
      incrementMission,
      topicMastery,
      triggerAutomationEvent,
      updateItem,
      user,
    ]
  );

  const updatePersonalRecords = useCallback(
    async (patch: Partial<PersonalRecords>) => {
      if (!user) return;
      const cur = gamificationProfile.personalRecords || createDefaultGamificationProfile(user.uid).personalRecords;
      const next: PersonalRecords = {
        bestAccuracy: Math.max(cur.bestAccuracy || 0, patch.bestAccuracy || 0),
        mostQuestionsSession: Math.max(cur.mostQuestionsSession || 0, patch.mostQuestionsSession || 0),
        bestWeeklySessions: Math.max(cur.bestWeeklySessions || 0, patch.bestWeeklySessions || 0),
        topicsMastered: Math.max(cur.topicsMastered || 0, patch.topicsMastered || 0),
      };

      const improved =
        next.bestAccuracy > (cur.bestAccuracy || 0) ||
        next.mostQuestionsSession > (cur.mostQuestionsSession || 0) ||
        next.bestWeeklySessions > (cur.bestWeeklySessions || 0) ||
        next.topicsMastered > (cur.topicsMastered || 0);

      if (!improved) return;

      await updateDoc(doc(db, 'gamificationProfiles', user.uid), {
        personalRecords: next,
        updatedAt: serverTimestamp(),
      });
      await awardXp(
        `rec_${next.bestAccuracy}_${next.mostQuestionsSession}_${next.topicsMastered}`,
        'record',
        20,
        'New Personal Record achieved!'
      );
    },
    [awardXp, gamificationProfile.personalRecords, user]
  );

  const purchaseReward = useCallback(
    async (rewardId: string, cost: number): Promise<boolean> => {
      if (!user) return false;
      if (gamificationProfile.unlockedRewards.includes(rewardId)) return true;
      if (gamificationProfile.spendablePoints < cost) {
        pushToast('Not enough Spendable Points yet. Practice & complete quests to earn more!', 'info');
        return false;
      }
      try {
        const nextPoints = gamificationProfile.spendablePoints - cost;
        const nextUnlocked = [...gamificationProfile.unlockedRewards, rewardId].slice(0, 40);
        await updateDoc(doc(db, 'gamificationProfiles', user.uid), {
          spendablePoints: nextPoints,
          unlockedRewards: nextUnlocked,
          updatedAt: serverTimestamp(),
        });
        pushToast('Reward unlocked in Reward Store!', 'success');
        return true;
      } catch (err) {
        pushToast(getFirebaseFriendlyError(err), 'error');
        return false;
      }
    },
    [gamificationProfile.spendablePoints, gamificationProfile.unlockedRewards, pushToast, user]
  );

  const equipCosmetic = useCallback(
    async (slot: keyof EquippedCosmetics, rewardId: string): Promise<boolean> => {
      if (!user) return false;
      if (rewardId !== 'none' && rewardId !== 'cosmic_default' && !gamificationProfile.unlockedRewards.includes(rewardId)) {
        return false;
      }
      try {
        const nextCosmetics: EquippedCosmetics = {
          ...(gamificationProfile.equippedCosmetics || createDefaultGamificationProfile(user.uid).equippedCosmetics),
          [slot]: rewardId,
        };
        await updateDoc(doc(db, 'gamificationProfiles', user.uid), {
          equippedCosmetics: nextCosmetics,
          updatedAt: serverTimestamp(),
        });
        pushToast('Cosmetic equipped!', 'success');
        return true;
      } catch (err) {
        pushToast(getFirebaseFriendlyError(err), 'error');
        return false;
      }
    },
    [gamificationProfile.equippedCosmetics, gamificationProfile.unlockedRewards, pushToast, user]
  );

  const recentActivities = useMemo<ActivityEntry[]>(() => {
    const entries: ActivityEntry[] = [];
    studySessions.forEach((s) => {
      entries.push({
        id: `sess_${s.id}`,
        label: `Studied ${s.subject} (${s.durationMinutes} min)`,
        category: 'Study Session',
        dateStr: s.sessionDate,
        module: 'planner',
      });
    });
    studyTasks
      .filter((t) => t.status === 'completed')
      .forEach((t) => {
        entries.push({
          id: `task_${t.id}`,
          label: `Completed task: ${t.title}`,
          category: t.subject,
          dateStr: (t.completedAt || t.dueDate || '').slice(0, 10) || getTodayIsoDate(),
          module: 'planner',
        });
      });
    dsaProblems
      .filter((p) => p.status === 'solved')
      .forEach((p) => {
        entries.push({
          id: `dsa_${p.id}`,
          label: `Solved ${p.title} (${p.difficulty})`,
          category: p.topic,
          dateStr: p.solvedDate || getTodayIsoDate(),
          module: 'dsa',
        });
      });
    codingSubmissions
      .filter((s) => s.status === 'passed')
      .slice(0, 5)
      .forEach((s) => {
        entries.push({
          id: `csub_${s.id}`,
          label: `Passed ${s.problemTitle} (${s.language.toUpperCase()})`,
          category: 'Coding Arena',
          dateStr: s.submittedDate,
          module: 'coding_arena',
        });
      });
    revisionRecords.forEach((r) => {
      entries.push({
        id: `rev_${r.id}`,
        label: `Revised ${r.itemTitle}`,
        category: r.category,
        dateStr: r.revisedDate,
        module: 'notes',
      });
    });

    return entries.sort((a, b) => b.dateStr.localeCompare(a.dateStr)).slice(0, 10);
  }, [codingSubmissions, dsaProblems, revisionRecords, studySessions, studyTasks]);

  const activeVideo = useMemo(() => {
    if (youtubeItems.length === 0) return null;
    if (activeVideoId) {
      return youtubeItems.find((v) => v.id === activeVideoId) || youtubeItems[0];
    }
    return youtubeItems[0];
  }, [activeVideoId, youtubeItems]);

  const playNextVideo = useCallback(() => {
    if (youtubeItems.length === 0) return;
    const idx = activeVideo ? youtubeItems.findIndex((v) => v.id === activeVideo.id) : -1;
    const nextIdx = idx >= 0 ? (idx + 1) % youtubeItems.length : 0;
    setActiveVideoId(youtubeItems[nextIdx].id);
    setIsMiniPlayerPlaying(true);
  }, [activeVideo, youtubeItems]);

  const playPrevVideo = useCallback(() => {
    if (youtubeItems.length === 0) return;
    const idx = activeVideo ? youtubeItems.findIndex((v) => v.id === activeVideo.id) : 0;
    const prevIdx = idx > 0 ? idx - 1 : youtubeItems.length - 1;
    setActiveVideoId(youtubeItems[prevIdx].id);
    setIsMiniPlayerPlaying(true);
  }, [activeVideo, youtubeItems]);

  const value: HorizonContextValue = {
    user,
    authLoading,
    dataLoading,
    syncState,
    syncError,
    quotaExceeded,
    isOnline,
    toasts,
    dismissToast,
    pushToast,
    profile,
    preferences,
    resumeProfile,
    studyTasks,
    studySessions,
    courses,
    courseProgress,
    dsaProblems,
    cyberProgress,
    analyticsProgress,
    youtubeItems,
    projects,
    projectMilestones,
    careerMilestones,
    jobApplications,
    mockInterviews,
    notes,
    revisionRecords,
    notifications,
    aiConversations,
    aiMessages,
    generatedQuestionSets,
    mistakeRecords,
    flashcards,
    dailyChallenges,
    topicMastery,
    gamificationProfile,
    xpTransactions,
    missionProgress,
    aiMemories,
    codingSubmissions,
    codingProgress,
    codingDrafts,
    automations,
    automationRuns,
    goals,
    metrics,
    recentActivities,
    lastActiveModule,
    setLastActiveModule,
    activeVideoId,
    setActiveVideoId,
    activeVideo,
    isMiniPlayerPlaying,
    setIsMiniPlayerPlaying,
    playNextVideo,
    playPrevVideo,
    aiHandoffQuestion,
    setAiHandoffQuestion,
    aiDrawerOpen,
    setAiDrawerOpen,
    aiCoreState,
    setAiCoreState,
    aiCoreAudioLevel,
    setAiCoreAudioLevel,
    highlightedSkillTrack,
    setHighlightedSkillTrack,
    lastAiAgent,
    setLastAiAgent,
    knowledgeDocs,
    addKnowledgeDoc,
    removeKnowledgeDoc,
    clearKnowledgeDocs,
    setTheme,
    updateProfile,
    updatePreferences,
    saveResumeProfile,
    createItem,
    updateItem,
    deleteItem,
    awardXp,
    recordPracticeAttempt,
    recordFlashcardReview,
    markMistakeUnderstood,
    incrementMission,
    updatePersonalRecords,
    purchaseReward,
    equipCosmetic,
    saveAiMemory,
    exportAiMemoriesJson,
    recordCodingAttempt,
    triggerAutomationEvent,
    signOut,
    exportAllData,
    deleteAccountAndData,
  };

  return <HorizonContext.Provider value={value}>{children}</HorizonContext.Provider>;
};
