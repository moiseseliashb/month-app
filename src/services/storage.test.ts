import { afterEach, describe, expect, it, vi } from 'vitest';
import { createInitialState, parseImportedState, sanitizeAppState } from './storage';

describe('M storage safety', () => {
  afterEach(() => vi.restoreAllMocks());

  it('rejects malformed JSON and incomplete backups', () => {
    expect(parseImportedState('{invalid')).toBeNull();
    expect(parseImportedState(JSON.stringify({ data: { activities: [] } }))).toBeNull();
  });

  it('sanitizes imported settings and activity minutes', () => {
    const state = createInitialState();
    state.settings.dailyAvailableMinutes = -20;
    state.activities = [{
      id: 'activity-1',
      categoryId: 'cat_books',
      title: 'Ler',
      status: 'active',
      createdAt: '2026-12-31T00:00:00.000Z',
      startDate: '2026-12-31',
      targetEndDate: '2027-01-31',
      dailyPlannedMinutes: -1,
      meta: {},
      sessions: [],
      dailyLogs: {},
      bestStreak: 0,
      brokenStreaksCount: 0,
    }];
    const restored = parseImportedState(JSON.stringify({ app: 'M', data: state }));
    expect(restored?.settings.dailyAvailableMinutes).toBe(60);
    expect(restored?.activities[0].dailyPlannedMinutes).toBe(30);
  });

  it('keeps the default categories when an import contains an empty category list', () => {
    const state = createInitialState();
    state.categories = [];
    expect(parseImportedState(JSON.stringify(state))?.categories.length).toBeGreaterThan(0);
  });

  it('falls back to defaults when every imported category is invalid', () => {
    const state = createInitialState();
    const dirty = { ...state, categories: [{ id: 12, name: null }] };
    expect(sanitizeAppState(dirty as never).categories.length).toBeGreaterThan(0);
  });

  it('normalizes invalid collections without throwing', () => {
    const state = createInitialState();
    const dirty = { ...state, activities: [null, { id: 'ok', categoryId: 'cat_books', title: 'Ler' }] };
    expect(sanitizeAppState(dirty as never).activities).toHaveLength(1);
  });
});
