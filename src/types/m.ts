export type CategoryKind = 'books' | 'projects' | 'bible' | 'learning' | 'study' | 'custom';

export type AccentTone = 'violet' | 'orchid' | 'cyan' | 'emerald' | 'amber' | 'rose';

export type PersonalityTone = 'acid' | 'stoic' | 'socratic' | 'silent';

export type ActivityStatus = 'active' | 'completed' | 'cancelled';

export interface Category {
  id: string;
  name: string;
  kind: CategoryKind;
  accent: AccentTone;
  priority: number; // Lower number = higher priority
  description: string;
  skillLabel: string; // e.g. "Leitor Implacável", "Bom em chás"
  isDefault?: boolean;
}

export interface Milestone {
  id: string;
  title: string;
  completed: boolean;
  completedAt?: string; // ISO string
}

export interface ActivityProgressMeta {
  // Books
  author?: string;
  totalPages?: number;
  currentPage?: number;

  // Bible / Structured Study / Projects / Learning
  totalUnits?: number; // chapters, stages, modules, or units
  completedUnits?: number;
  unitLabel?: string; // e.g., "páginas", "etapas", "capítulos", "unidades"
  milestones?: Milestone[];
}

export interface SessionRecord {
  id: string;
  activityId: string;
  dateKey: string; // YYYY-MM-DD local
  startedAt: string; // ISO
  endedAt: string; // ISO
  rawElapsedSeconds: number;
  creditedMinutes: number; // After anti-inflation capping/validation
  wasCapped: boolean;
  capReason?: string;
  isRecoveryDay: boolean;
  progressBefore: number;
  progressAfter: number;
  progressUnitSummary: string;
  note: string;
  reflection: string;
}

export interface DailyLog {
  dateKey: string; // YYYY-MM-DD
  status: 'fulfilled' | 'recovered' | 'missed';
  minutesExecuted: number;
  sessionsCount: number;
}

export interface NextActivityDraft {
  title: string;
  targetEndDate: string; // YYYY-MM-DD
  dailyPlannedMinutes: number;
  totalPages?: number;
  totalUnits?: number;
  unitLabel?: string;
  notes?: string;
}

export interface Activity {
  id: string;
  categoryId: string;
  title: string;
  status: ActivityStatus;
  createdAt: string;
  startDate: string; // YYYY-MM-DD
  targetEndDate: string; // YYYY-MM-DD
  completedAt?: string;
  cancelledAt?: string;
  cancelReason?: string;

  dailyPlannedMinutes: number;
  meta: ActivityProgressMeta;
  sessions: SessionRecord[];
  dailyLogs: Record<string, DailyLog>;

  // Preserved streak records even after breaks
  bestStreak: number;
  brokenStreaksCount: number;

  // Queued next activity (for last 3 or 7 days continuity)
  queuedNext?: NextActivityDraft;
}

export interface ActiveSessionState {
  activityId: string;
  startedAtMs: number;
  startedAtIso: string;
  plannedMinutes: number;
  isRecoverySession: boolean;
}

export interface AppSettings {
  userName: string;
  userInitials: string;
  dailyAvailableMinutes: number;
  personalityTone: PersonalityTone;
  maxSessionMinutes: number; // Anti-inflation ceiling (e.g. 180)
  minValidSessionSeconds: number; // Anti-junk floor (e.g. 30)
  soundEnabled: boolean;
  reminderWindowDays: 3 | 7;
}

export interface ActiveSessionHistoryItem {
  id: string;
  activityId: string;
  activityTitle: string;
  categoryName: string;
  dateKey: string;
  creditedMinutes: number;
  progressUnitSummary: string;
  isRecoveryDay: boolean;
  note: string;
}

export interface MAppState {
  schemaVersion: number;
  categories: Category[];
  activities: Activity[];
  activeSession: ActiveSessionState | null;
  settings: AppSettings;
  lastUpdatedAt: string;
}

export interface ScoreFactor {
  key: 'consistency' | 'timeExecution' | 'concreteProgress' | 'reflection';
  label: string;
  weight: number; // 0.35, 0.25, 0.25, 0.15
  rawPercent: number; // 0..100
  weightedPoints: number; // 0..weight*100
  explanation: string;
}

export interface ScoreDriver {
  delta: number;
  text: string;
  tone: 'positive' | 'negative' | 'neutral' | 'recovery';
}

export interface ActivityScoreReport {
  activityId: string;
  totalScore: number; // 0..100
  factors: ScoreFactor[];
  drivers: ScoreDriver[];
  disclaimer: string;
}

export interface CategoryScoreReport {
  categoryId: string;
  categoryName: string;
  skillLabel: string;
  accent: AccentTone;
  score: number; // 0..100
  factors: ScoreFactor[];
  drivers: ScoreDriver[];
  activeActivityTitle?: string;
  totalActivitiesCount: number;
  completedCount: number;
  cancelledCount: number;
  totalMinutes: number;
}

export type ConsistencyState =
  | 'fulfilled_today'
  | 'recovered_today'
  | 'needs_recovery' // Yesterday missed, recoverable today
  | 'broken_yesterday' // 2 consecutive missed days (yesterday + day before)
  | 'fresh' // No past days missed yet
  | 'completed'
  | 'cancelled';

export interface RecoveryPlan {
  state: ConsistencyState;
  currentStreak: number;
  bestStreak: number;
  yesterdayMissed: boolean;
  needsRecoveryToday: boolean;
  streakBrokenRecently: boolean;
  headline: string;
  suggestedAction: string;
  suggestedMinutes: number;
  daysRemaining: number;
  isInFinalWindow: boolean; // Last 3 or 7 days
}

export interface BookMetrics {
  totalPages: number;
  currentPage: number;
  remainingPages: number;
  percentComplete: number;
  daysRemaining: number;
  dailyPagesTarget: number;
  dailyMinutesTarget: number;
  recoveryPagesTarget: number;
  expectedPageByToday: number;
  pagesBehindSchedule: number;
}

export interface SkillIndicator {
  id: string;
  label: string;
  categoryName: string;
  accent: AccentTone;
  percent: number;
  score: number;
  sessionsCount: number;
  totalMinutes: number;
  completedCount: number;
  evidenceText: string;
}
