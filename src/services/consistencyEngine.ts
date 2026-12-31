import { Activity, BookMetrics, Category, ConsistencyState, RecoveryPlan } from '../types/m';
import { addDays, diffDays, enumerateDateKeys } from './dateUtils';

export interface StreakComputation {
  currentStreak: number;
  bestStreak: number;
  recoveredDaysCount: number;
  missedDaysTotal: number;
  consecutiveMissesEndingYesterday: number;
  fulfilledToday: boolean;
  recoveredToday: boolean;
  needsRecoveryToday: boolean;
  streakBrokenRecently: boolean;
}

/**
 * Evaluates daily consistency strictly from real registered dailyLogs.
 * Rules:
 * - 1 missed day can be recovered on the next day -> today becomes "Dia recuperado" and streak survives.
 * - 2 consecutive missed days break the streak (current streak resets to 0; bestStreak stays preserved).
 */
export function computeStreakState(activity: Activity, todayKey: string): StreakComputation {
  const activeDays = enumerateDateKeys(activity.startDate, todayKey);
  let runningStreak = 0;
  let bestStreak = Math.max(activity.bestStreak || 0, 0);
  let recoveredDaysCount = 0;
  let missedDaysTotal = 0;
  let consecutiveMisses = 0;
  let brokenStreaks = 0;

  let yesterdayMissedUnrecovered = false;
  let yesterdayBroken = false;

  const todayLog = activity.dailyLogs[todayKey];
  const fulfilledToday = Boolean(
    todayLog && (todayLog.status === 'fulfilled' || todayLog.status === 'recovered')
  );
  const recoveredToday = Boolean(todayLog && todayLog.status === 'recovered');

  for (let i = 0; i < activeDays.length; i++) {
    const dayKey = activeDays[i];
    const isToday = dayKey === todayKey;
    const log = activity.dailyLogs[dayKey];
    const isDone = Boolean(log && (log.status === 'fulfilled' || log.status === 'recovered'));

    if (isToday) {
      if (isDone) {
        runningStreak += 1;
        consecutiveMisses = 0;
        if (log.status === 'recovered') {
          recoveredDaysCount += 1;
        }
        if (runningStreak > bestStreak) bestStreak = runningStreak;
      }
      // If today is not done yet, we do NOT treat today as missed!
      break;
    }

    if (isDone) {
      runningStreak += 1;
      consecutiveMisses = 0;
      if (log.status === 'recovered') {
        recoveredDaysCount += 1;
      }
      if (runningStreak > bestStreak) bestStreak = runningStreak;
    } else {
      missedDaysTotal += 1;
      consecutiveMisses += 1;

      if (consecutiveMisses === 1) {
        // Single miss: if this is yesterday, user can recover today!
        if (i === activeDays.length - 2) {
          yesterdayMissedUnrecovered = true;
        }
      } else if (consecutiveMisses >= 2) {
        // 2 consecutive misses break the streak
        if (runningStreak > 0) {
          brokenStreaks += 1;
        }
        runningStreak = 0;
        if (i === activeDays.length - 2) {
          yesterdayBroken = true;
        }
      }
    }
  }

  return {
    currentStreak: runningStreak,
    bestStreak,
    recoveredDaysCount,
    missedDaysTotal,
    consecutiveMissesEndingYesterday: consecutiveMisses,
    fulfilledToday,
    recoveredToday,
    needsRecoveryToday: yesterdayMissedUnrecovered && !fulfilledToday,
    streakBrokenRecently: yesterdayBroken && !fulfilledToday,
  };
}

export function computeBookMetrics(activity: Activity, todayKey: string): BookMetrics | null {
  const total = activity.meta.totalPages;
  if (!total || total <= 0) return null;

  const current = Math.min(total, Math.max(0, activity.meta.currentPage ?? 0));
  const remainingPages = Math.max(0, total - current);
  const percentComplete = Math.min(100, Math.round((current / total) * 100));
  const daysRemaining = Math.max(1, diffDays(todayKey, activity.targetEndDate));
  const dailyPagesTarget = remainingPages > 0 ? Math.max(1, Math.ceil(remainingPages / daysRemaining)) : 0;

  // Realistic recovery target: never double/exaggerate — add ~35% bounded between +2 and +10 pages
  const recoveryExtra = Math.max(2, Math.min(10, Math.ceil(dailyPagesTarget * 0.35)));
  const recoveryPagesTarget = remainingPages > 0 ? Math.min(remainingPages, dailyPagesTarget + recoveryExtra) : 0;

  const totalSpanDays = Math.max(1, diffDays(activity.startDate, activity.targetEndDate));
  const elapsedDays = Math.max(0, Math.min(totalSpanDays, diffDays(activity.startDate, todayKey)));
  const expectedPageByToday = Math.min(total, Math.round((elapsedDays / totalSpanDays) * total));
  const pagesBehindSchedule = Math.max(0, expectedPageByToday - current);

  const dailyMinutesTarget = activity.dailyPlannedMinutes;

  return {
    totalPages: total,
    currentPage: current,
    remainingPages,
    percentComplete,
    daysRemaining,
    dailyPagesTarget,
    dailyMinutesTarget,
    recoveryPagesTarget,
    expectedPageByToday,
    pagesBehindSchedule,
  };
}

export function getProgressPercentage(activity: Activity, category?: Category, todayKey?: string): number {
  if (activity.status === 'completed') return 100;
  const meta = activity.meta;
  const kind = category?.kind;

  if (kind === 'books' && meta.totalPages && meta.totalPages > 0) {
    const cur = Math.min(meta.totalPages, Math.max(0, meta.currentPage ?? 0));
    return Math.round((cur / meta.totalPages) * 100);
  }

  if (meta.milestones && meta.milestones.length > 0) {
    const done = meta.milestones.filter((m) => m.completed).length;
    return Math.round((done / meta.milestones.length) * 100);
  }

  if (meta.totalUnits && meta.totalUnits > 0) {
    const done = Math.min(meta.totalUnits, Math.max(0, meta.completedUnits ?? 0));
    return Math.round((done / meta.totalUnits) * 100);
  }

  // Time-horizon fallback when user hasn't split units yet
  const refToday = todayKey ?? activity.startDate;
  const totalDays = Math.max(1, diffDays(activity.startDate, activity.targetEndDate));
  const elapsed = Math.max(0, Math.min(totalDays, diffDays(activity.startDate, refToday)));
  return Math.round((elapsed / totalDays) * 100);
}

export function getProgressMetricSummary(activity: Activity, category?: Category): string {
  const meta = activity.meta;
  const kind = category?.kind;

  if (kind === 'books' && meta.totalPages) {
    return `Pág. ${meta.currentPage ?? 0} / ${meta.totalPages}`;
  }
  if (meta.milestones && meta.milestones.length > 0) {
    const done = meta.milestones.filter((m) => m.completed).length;
    return `${done} / ${meta.milestones.length} etapas`;
  }
  if (meta.totalUnits && meta.totalUnits > 0) {
    const label = meta.unitLabel || (kind === 'bible' ? 'capítulos' : 'unidades');
    return `${meta.completedUnits ?? 0} / ${meta.totalUnits} ${label}`;
  }
  return `${activity.sessions.length} ${activity.sessions.length === 1 ? 'sessão' : 'sessões'}`;
}

export function getTodayTargetSummary(
  activity: Activity,
  category: Category | undefined,
  todayKey: string,
  needsRecovery: boolean
): { primary: string; secondary: string } {
  const kind = category?.kind;
  const book = computeBookMetrics(activity, todayKey);

  if (kind === 'books' && book) {
    const pages = needsRecovery ? book.recoveryPagesTarget : book.dailyPagesTarget;
    if (pages <= 0) {
      return {
        primary: `${book.dailyMinutesTarget} min · Concluir revisão final`,
        secondary: 'Todas as páginas previstas já foram atingidas.',
      };
    }
    const startPage = book.currentPage + 1;
    const endPage = Math.min(book.totalPages, book.currentPage + pages);
    return {
      primary: `${book.dailyMinutesTarget} min · ${pages} páginas (págs. ${startPage}–${endPage})`,
      secondary: needsRecovery
        ? `Recuperação realista (+${pages - book.dailyPagesTarget} págs., sem sobrecarga)`
        : `Faltam ${book.remainingPages} págs. · ${book.daysRemaining} ${book.daysRemaining === 1 ? 'dia' : 'dias'} até ${activity.targetEndDate}`,
    };
  }

  const nextPendingMilestone = activity.meta.milestones?.find((m) => !m.completed);
  const minutes = needsRecovery
    ? Math.min(Math.round(activity.dailyPlannedMinutes * 1.25), activity.dailyPlannedMinutes + 15)
    : activity.dailyPlannedMinutes;

  if (nextPendingMilestone) {
    return {
      primary: `${minutes} min · Concluir "${nextPendingMilestone.title}"`,
      secondary: needsRecovery
        ? 'Ação de recuperação focada numa única etapa concreta.'
        : 'Foca na conclusão real da etapa, não apenas em estar presente.',
    };
  }

  if (activity.meta.totalUnits && activity.meta.totalUnits > 0) {
    const done = activity.meta.completedUnits ?? 0;
    const remaining = Math.max(0, activity.meta.totalUnits - done);
    const daysRemaining = Math.max(1, diffDays(todayKey, activity.targetEndDate));
    const baseUnits = Math.max(1, Math.ceil(remaining / daysRemaining));
    const units = needsRecovery ? Math.min(remaining, baseUnits + (baseUnits >= 4 ? 2 : 1)) : baseUnits;
    const label = activity.meta.unitLabel || (kind === 'bible' ? 'capítulo' : 'unidade');
    const targetEnd = Math.min(activity.meta.totalUnits, done + units);

    return {
      primary: `${minutes} min · ${units} ${units === 1 ? label : `${label}s`} (${done + 1}–${targetEnd})`,
      secondary: needsRecovery
        ? 'Recuperação calibrada para restaurar o ritmo hoje.'
        : `${remaining} por concluir · ${daysRemaining} ${daysRemaining === 1 ? 'dia restante' : 'dias restantes'}`,
    };
  }

  return {
    primary: `${minutes} min de execução focada`,
    secondary: needsRecovery
      ? 'Recupera o dia perdido com uma sessão concreta e uma nota clara.'
      : 'Define o resultado concreto ao terminar a sessão.',
  };
}

export function buildRecoveryPlan(
  activity: Activity,
  category: Category | undefined,
  todayKey: string,
  reminderWindowDays: 3 | 7
): RecoveryPlan {
  const streak = computeStreakState(activity, todayKey);
  const daysRemaining = diffDays(todayKey, activity.targetEndDate);
  const progressPct = getProgressPercentage(activity, category, todayKey);
  const isInFinalWindow =
    activity.status === 'active' && (daysRemaining <= reminderWindowDays || progressPct >= 88);

  let state: ConsistencyState = 'fresh';
  if (activity.status === 'completed') state = 'completed';
  else if (activity.status === 'cancelled') state = 'cancelled';
  else if (streak.recoveredToday) state = 'recovered_today';
  else if (streak.fulfilledToday) state = 'fulfilled_today';
  else if (streak.streakBrokenRecently) state = 'broken_yesterday';
  else if (streak.needsRecoveryToday) state = 'needs_recovery';

  const todayTarget = getTodayTargetSummary(activity, category, todayKey, streak.needsRecoveryToday);
  const suggestedMinutes = streak.needsRecoveryToday
    ? Math.min(Math.round(activity.dailyPlannedMinutes * 1.25), activity.dailyPlannedMinutes + 15)
    : activity.dailyPlannedMinutes;

  let headline = 'Compromisso ativo para hoje.';
  let suggestedAction = todayTarget.primary;

  if (state === 'needs_recovery') {
    headline = 'Perdeste ontem. Hoje é dia de recuperação.';
    suggestedAction = todayTarget.primary;
  } else if (state === 'broken_yesterday') {
    headline = 'Dois dias falhados consecutivos — a sequência quebrou.';
    suggestedAction = `Recomeça hoje com uma meta realista: ${todayTarget.primary}`;
  } else if (state === 'recovered_today') {
    headline = 'Dia recuperado com sucesso. Sequência preservada.';
    suggestedAction = 'Mantém o ritmo amanhã para consolidar o compromisso.';
  } else if (state === 'fulfilled_today') {
    headline = 'Compromisso de hoje cumprido.';
    suggestedAction =
      streak.currentStreak > 1
        ? `Sequência em ${streak.currentStreak} dias. Amanhã há mais.`
        : 'Primeiro passo dado. Amanhã constrói-se o hábito.';
  } else if (state === 'completed') {
    headline = 'Compromisso concluído.';
    suggestedAction = 'Registado no histórico como concluído.';
  } else if (state === 'cancelled') {
    headline = 'Atividade cancelada.';
    suggestedAction = 'Permanece no histórico como não concluída.';
  }

  return {
    state,
    currentStreak: streak.currentStreak,
    bestStreak: streak.bestStreak,
    yesterdayMissed: streak.needsRecoveryToday,
    needsRecoveryToday: streak.needsRecoveryToday,
    streakBrokenRecently: streak.streakBrokenRecently,
    headline,
    suggestedAction,
    suggestedMinutes,
    daysRemaining,
    isInFinalWindow,
  };
}

export function getSuggestedTargetEndDate(daysFromToday: number): string {
  const today = new Date();
  const key = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  return addDays(key, daysFromToday);
}
