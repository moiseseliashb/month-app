import {
  Activity,
  ActivityScoreReport,
  AppSettings,
  Category,
  CategoryScoreReport,
  MAppState,
  ScoreDriver,
  ScoreFactor,
  SkillIndicator,
} from '../types/m';
import { computeStreakState, getProgressPercentage } from './consistencyEngine';
import { diffDays, enumerateDateKeys } from './dateUtils';

export const SCORE_DISCLAIMER =
  'Esta percentagem reflete apenas o progresso, tempo e consistência registados no M — não constitui certificação de competência ou domínio absoluto.';

export function evaluateActivityScore(
  activity: Activity,
  category: Category | undefined,
  settings: AppSettings,
  todayKey: string
): ActivityScoreReport {
  const streak = computeStreakState(activity, todayKey);
  const allDays = enumerateDateKeys(activity.startDate, todayKey);
  const pastCompletedDays = allDays.filter((d) => d < todayKey);
  const evaluatedDaysCount = Math.max(
    1,
    pastCompletedDays.length + (streak.fulfilledToday ? 1 : 0)
  );

  // 1. Consistência diária (35%)
  let fulfilledCount = 0;
  let recoveredCount = 0;
  let missedCount = 0;
  for (const d of allDays) {
    if (d === todayKey && !streak.fulfilledToday) continue;
    const log = activity.dailyLogs[d];
    if (log?.status === 'fulfilled') fulfilledCount += 1;
    else if (log?.status === 'recovered') {
      fulfilledCount += 1;
      recoveredCount += 1;
    } else if (d < todayKey) {
      missedCount += 1;
    }
  }

  let consistencyRaw = 0;
  if (activity.sessions.length === 0 && pastCompletedDays.length === 0) {
    consistencyRaw = 0;
  } else if (activity.status === 'completed') {
    const totalSpan = Math.max(1, diffDays(activity.startDate, activity.completedAt?.slice(0, 10) || todayKey) + 1);
    consistencyRaw = Math.min(100, Math.round((fulfilledCount / totalSpan) * 100));
  } else {
    // Penalize consecutive broken misses heavily, reward active streak & recovery
    const baseRatio = fulfilledCount / evaluatedDaysCount;
    const activeMomentumBonus = streak.currentStreak > 0 ? Math.min(18, streak.currentStreak * 2.5) : 0;
    const unrecoveredPenalty = streak.needsRecoveryToday ? 18 : streak.streakBrokenRecently ? 35 : 0;
    consistencyRaw = Math.round(
      Math.max(0, Math.min(100, baseRatio * 85 + activeMomentumBonus - unrecoveredPenalty))
    );
  }

  // 2. Execução do tempo planeado (25%)
  const totalPlannedMinutesToDate = evaluatedDaysCount * activity.dailyPlannedMinutes;
  const totalCreditedMinutes = activity.sessions.reduce((acc, s) => acc + s.creditedMinutes, 0);
  let timeRaw = 0;
  if (totalPlannedMinutesToDate > 0 && totalCreditedMinutes > 0) {
    // Cap daily surplus so one marathon cannot mask inconsistency
    const cappedRatio = Math.min(1, totalCreditedMinutes / totalPlannedMinutesToDate);
    timeRaw = Math.round(cappedRatio * 100);
  }

  // 3. Progresso concreto (25%) — adapted per activity type
  const concreteProgressRaw = getProgressPercentage(activity, category, todayKey);
  const kind = category?.kind;

  // 4. Notas e reflexão (15%)
  const sessionsCount = activity.sessions.length;
  const sessionsWithReflection = activity.sessions.filter(
    (s) => (s.note && s.note.trim().length >= 8) || (s.reflection && s.reflection.trim().length >= 8)
  ).length;
  const sessionsWithDeepReflection = activity.sessions.filter(
    (s) => s.reflection && s.reflection.trim().length >= 16
  ).length;
  let reflectionRaw = 0;
  if (sessionsCount > 0) {
    const noteRatio = sessionsWithReflection / sessionsCount;
    const depthRatio = sessionsWithDeepReflection / sessionsCount;
    // Rewards consistent reflection habit, capped realistically because notes != mastery
    reflectionRaw = Math.min(100, Math.round(noteRatio * 75 + depthRatio * 25));
  }

  const factors: ScoreFactor[] = [
    {
      key: 'consistency',
      label: 'Consistência diária',
      weight: 0.35,
      rawPercent: consistencyRaw,
      weightedPoints: Number((consistencyRaw * 0.35).toFixed(1)),
      explanation:
        missedCount === 0 && fulfilledCount > 0
          ? `${fulfilledCount} ${fulfilledCount === 1 ? 'dia cumprido' : 'dias cumpridos'} sem falhas${recoveredCount > 0 ? ` (${recoveredCount} recuperado${recoveredCount > 1 ? 's' : ''})` : ''}.`
          : `${fulfilledCount} cumpridos vs ${missedCount} ${missedCount === 1 ? 'falha' : 'falhas'} registadas.`,
    },
    {
      key: 'timeExecution',
      label: 'Execução do tempo planeado',
      weight: 0.25,
      rawPercent: timeRaw,
      weightedPoints: Number((timeRaw * 0.25).toFixed(1)),
      explanation: `${totalCreditedMinutes} min reais executados de ${totalPlannedMinutesToDate} min planeados até hoje.`,
    },
    {
      key: 'concreteProgress',
      label:
        kind === 'books'
          ? 'Progresso de leitura'
          : kind === 'projects'
            ? 'Etapas concluídas'
            : 'Unidades concluídas',
      weight: 0.25,
      rawPercent: concreteProgressRaw,
      weightedPoints: Number((concreteProgressRaw * 0.25).toFixed(1)),
      explanation:
        kind === 'books' && activity.meta.totalPages
          ? `Página ${activity.meta.currentPage ?? 0} de ${activity.meta.totalPages}.`
          : activity.meta.milestones && activity.meta.milestones.length > 0
            ? `${activity.meta.milestones.filter((m) => m.completed).length} de ${activity.meta.milestones.length} etapas concluídas.`
            : activity.meta.totalUnits
              ? `${activity.meta.completedUnits ?? 0} de ${activity.meta.totalUnits} ${activity.meta.unitLabel || 'unidades'}.`
              : 'Baseado no avanço concreto registado.',
    },
    {
      key: 'reflection',
      label: 'Notas e reflexão',
      weight: 0.15,
      rawPercent: reflectionRaw,
      weightedPoints: Number((reflectionRaw * 0.15).toFixed(1)),
      explanation:
        sessionsCount > 0
          ? `${sessionsWithReflection} de ${sessionsCount} sessões com registo reflexivo (mede hábito de registo, não domínio).`
          : 'Sem sessões com notas ou reflexões ainda.',
    },
  ];

  const totalScore = Math.min(
    100,
    Math.max(0, Math.round(factors.reduce((sum, f) => sum + f.weightedPoints, 0)))
  );

  // Build transparent Score Drivers (explaining what moved the score up or down)
  const drivers: ScoreDriver[] = [];
  if (streak.currentStreak >= 2) {
    drivers.push({
      delta: Math.min(18, Math.round(streak.currentStreak * 2.5)),
      text: `Sequência ativa de ${streak.currentStreak} dias fortaleceu a consistência.`,
      tone: 'positive',
    });
  }
  if (streak.recoveredToday) {
    drivers.push({
      delta: 6,
      text: 'Dia recuperado hoje evitou a quebra da sequência.',
      tone: 'recovery',
    });
  }
  if (streak.needsRecoveryToday) {
    drivers.push({
      delta: -18,
      text: '1 dia falhado ontem sem recuperação penalizou a consistência.',
      tone: 'negative',
    });
  }
  if (streak.streakBrokenRecently) {
    drivers.push({
      delta: -35,
      text: '2 falhas consecutivas quebraram a sequência e reduziram a pontuação.',
      tone: 'negative',
    });
  }
  if (timeRaw >= 85 && totalCreditedMinutes > 0) {
    drivers.push({
      delta: Math.round(timeRaw * 0.25),
      text: 'Tempo real executado alinhado com o plano diário.',
      tone: 'positive',
    });
  } else if (totalPlannedMinutesToDate > 0 && timeRaw < 55 && pastCompletedDays.length > 0) {
    drivers.push({
      delta: -Math.max(4, Math.round((100 - timeRaw) * 0.2)),
      text: 'Tempo efetivamente executado abaixo do tempo disponível planeado.',
      tone: 'negative',
    });
  }
  if (concreteProgressRaw >= 40) {
    drivers.push({
      delta: Math.round(concreteProgressRaw * 0.25),
      text:
        kind === 'books'
          ? `Leitura avançou para ${concreteProgressRaw}% do livro.`
          : `Progresso concreto atingiu ${concreteProgressRaw}%.`,
      tone: 'positive',
    });
  }
  if (sessionsWithReflection > 0) {
    drivers.push({
      delta: Math.round(reflectionRaw * 0.15),
      text: `${sessionsWithReflection} ${sessionsWithReflection === 1 ? 'registo reflexivo' : 'registos reflexivos'} contribuíram para o pilar de reflexão.`,
      tone: 'positive',
    });
  }
  if (activity.status === 'cancelled') {
    drivers.push({
      delta: 0,
      text: 'Atividade cancelada — preservada no histórico e nunca considerada concluída.',
      tone: 'negative',
    });
  }

  // Keep drivers concise and informative
  const maxDailyBudgetNote =
    settings.dailyAvailableMinutes > 0
      ? ` Orçamento diário global: ${settings.dailyAvailableMinutes} min.`
      : '';

  return {
    activityId: activity.id,
    totalScore,
    factors,
    drivers: drivers.slice(0, 5),
    disclaimer: `${SCORE_DISCLAIMER}${maxDailyBudgetNote}`,
  };
}

export function evaluateAllCategoryScores(
  state: MAppState,
  todayKey: string
): CategoryScoreReport[] {
  const sortedCategories = [...state.categories].sort((a, b) => a.priority - b.priority);

  return sortedCategories.map((category) => {
    const catActivities = state.activities.filter((a) => a.categoryId === category.id);
    const active = catActivities.find((a) => a.status === 'active');
    const completedCount = catActivities.filter((a) => a.status === 'completed').length;
    const cancelledCount = catActivities.filter((a) => a.status === 'cancelled').length;
    const totalMinutes = catActivities.reduce(
      (sum, act) => sum + act.sessions.reduce((sSum, s) => sSum + s.creditedMinutes, 0),
      0
    );

    if (catActivities.length === 0) {
      return {
        categoryId: category.id,
        categoryName: category.name,
        skillLabel: category.skillLabel,
        accent: category.accent,
        score: 0,
        factors: [
          {
            key: 'consistency',
            label: 'Consistência diária',
            weight: 0.35,
            rawPercent: 0,
            weightedPoints: 0,
            explanation: 'Sem atividade registada nesta categoria.',
          },
          {
            key: 'timeExecution',
            label: 'Execução do tempo planeado',
            weight: 0.25,
            rawPercent: 0,
            weightedPoints: 0,
            explanation: '0 min executados.',
          },
          {
            key: 'concreteProgress',
            label: 'Progresso concreto',
            weight: 0.25,
            rawPercent: 0,
            weightedPoints: 0,
            explanation: 'Sem progresso mensurável ainda.',
          },
          {
            key: 'reflection',
            label: 'Notas e reflexão',
            weight: 0.15,
            rawPercent: 0,
            weightedPoints: 0,
            explanation: 'Sem notas registadas.',
          },
        ],
        drivers: [
          {
            delta: 0,
            text: 'Cria um compromisso real nesta categoria para iniciar a medição.',
            tone: 'neutral',
          },
        ],
        activeActivityTitle: undefined,
        totalActivitiesCount: 0,
        completedCount: 0,
        cancelledCount: 0,
        totalMinutes: 0,
      };
    }

    // Prioritize the active activity; if none active, average across real activities in category
    if (active) {
      const report = evaluateActivityScore(active, category, state.settings, todayKey);
      return {
        categoryId: category.id,
        categoryName: category.name,
        skillLabel: deriveSkillLabel(category, active),
        accent: category.accent,
        score: report.totalScore,
        factors: report.factors,
        drivers: report.drivers,
        activeActivityTitle: active.title,
        totalActivitiesCount: catActivities.length,
        completedCount,
        cancelledCount,
        totalMinutes,
      };
    }

    const reports = catActivities.map((a) => evaluateActivityScore(a, category, state.settings, todayKey));
    const avgScore = Math.round(reports.reduce((sum, r) => sum + r.totalScore, 0) / reports.length);
    const baseFactors = reports[0].factors.map((f, idx) => {
      const rawAvg = Math.round(reports.reduce((s, r) => s + r.factors[idx].rawPercent, 0) / reports.length);
      return {
        ...f,
        rawPercent: rawAvg,
        weightedPoints: Number((rawAvg * f.weight).toFixed(1)),
      };
    });

    return {
      categoryId: category.id,
      categoryName: category.name,
      skillLabel: category.skillLabel,
      accent: category.accent,
      score: avgScore,
      factors: baseFactors,
      drivers: reports[0].drivers,
      activeActivityTitle: undefined,
      totalActivitiesCount: catActivities.length,
      completedCount,
      cancelledCount,
      totalMinutes,
    };
  });
}

function deriveSkillLabel(category: Category, activity: Activity): string {
  const title = activity.title.trim();
  if (category.kind === 'books') {
    return category.skillLabel || 'Leitor Implacável';
  }
  if (category.kind === 'study' || category.kind === 'custom') {
    // Extract concise subject from activity title e.g. "Estudar Chás" -> "Bom em chás"
    const cleaned = title
      .replace(/^(estudar|estudo de|estudo sobre|aprender|curso de)\s+/i, '')
      .trim();
    if (cleaned.length >= 2 && cleaned.length <= 22) {
      return `Bom em ${cleaned.toLowerCase()}`;
    }
  }
  return category.skillLabel;
}

export function buildProfileSkills(
  state: MAppState,
  todayKey: string
): SkillIndicator[] {
  const categoryReports = evaluateAllCategoryScores(state, todayKey);

  return categoryReports
    .filter((r) => r.totalActivitiesCount > 0)
    .map((r) => {
      const catActs = state.activities.filter((a) => a.categoryId === r.categoryId);
      const sessionsCount = catActs.reduce((sum, a) => sum + a.sessions.length, 0);
      const topActivity = catActs.find((a) => a.status === 'active') || catActs[0];
      const label = topActivity ? deriveSkillLabel(
        state.categories.find((c) => c.id === r.categoryId) || state.categories[0],
        topActivity
      ) : r.skillLabel;

      return {
        id: `skill_${r.categoryId}`,
        label,
        categoryName: r.categoryName,
        accent: r.accent,
        percent: r.score,
        score: r.score,
        sessionsCount,
        totalMinutes: r.totalMinutes,
        completedCount: r.completedCount,
        evidenceText: `${sessionsCount} ${sessionsCount === 1 ? 'sessão' : 'sessões'} · ${r.totalMinutes} min reais${r.completedCount > 0 ? ` · ${r.completedCount} concluída${r.completedCount > 1 ? 's' : ''}` : ''}`,
      };
    })
    .sort((a, b) => b.percent - a.percent);
}
