import { describe, expect, it } from 'vitest';
import { computeStreakState } from './consistencyEngine';
import { Activity } from '../types/m';

function activityWithLogs(logs: Activity['dailyLogs']): Activity {
  return {
    id: 'activity-1', categoryId: 'cat_books', title: 'Ler', status: 'active',
    createdAt: '2026-12-28T09:00:00.000Z', startDate: '2026-12-28', targetEndDate: '2027-01-31',
    dailyPlannedMinutes: 30, meta: {}, sessions: [], dailyLogs: logs,
    bestStreak: 4, brokenStreaksCount: 0,
  };
}

describe('daily consistency rules', () => {
  it('allows recovery after one missed day', () => {
    const activity = activityWithLogs({
      '2026-12-28': { dateKey: '2026-12-28', status: 'fulfilled', minutesExecuted: 30, sessionsCount: 1 },
      '2026-12-29': { dateKey: '2026-12-29', status: 'missed', minutesExecuted: 0, sessionsCount: 0 },
    });
    expect(computeStreakState(activity, '2026-12-30').needsRecoveryToday).toBe(true);
  });

  it('breaks the streak after two consecutive missed days', () => {
    const activity = activityWithLogs({
      '2026-12-28': { dateKey: '2026-12-28', status: 'fulfilled', minutesExecuted: 30, sessionsCount: 1 },
      '2026-12-29': { dateKey: '2026-12-29', status: 'missed', minutesExecuted: 0, sessionsCount: 0 },
      '2026-12-30': { dateKey: '2026-12-30', status: 'missed', minutesExecuted: 0, sessionsCount: 0 },
    });
    const result = computeStreakState(activity, '2026-12-31');
    expect(result.currentStreak).toBe(0);
    expect(result.streakBrokenRecently).toBe(true);
    expect(result.bestStreak).toBe(4);
  });

  it('does not count the current unfinished day as missed', () => {
    const activity = activityWithLogs({
      '2026-12-28': { dateKey: '2026-12-28', status: 'fulfilled', minutesExecuted: 30, sessionsCount: 1 },
    });
    const result = computeStreakState(activity, '2026-12-29');
    expect(result.needsRecoveryToday).toBe(false);
    expect(result.currentStreak).toBe(1);
  });
});
