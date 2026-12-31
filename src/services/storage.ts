import { Category, MAppState } from '../types/m';
import {
  sanitizeDailyAvailableMinutes,
  sanitizeDailyPlannedMinutes,
} from './dailyMinutes';

export const STORAGE_KEY = 'm_app_state_v1';
export const CURRENT_SCHEMA_VERSION = 1;
const RECOVERY_KEY = 'm_app_state_recovery_v1';
const DB_NAME = 'm-app-storage';
const DB_VERSION = 1;
const DB_STORE = 'snapshots';
const DB_SNAPSHOT_KEY = 'latest';

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'cat_books', name: 'Livros', kind: 'books', accent: 'orchid', priority: 1, description: 'Leitura disciplinada com páginas medidas e continuidade entre livros.', skillLabel: 'Leitor Implacável', isDefault: true },
  { id: 'cat_projects', name: 'Projetos', kind: 'projects', accent: 'violet', priority: 2, description: 'Construção de projetos reais divididos em etapas mensuráveis.', skillLabel: 'Construtor de Projetos', isDefault: true },
  { id: 'cat_bible', name: 'Bíblia', kind: 'bible', accent: 'violet', priority: 3, description: 'Estudo sistemático de livros da Bíblia por capítulos e reflexão.', skillLabel: 'Estudioso das Escrituras', isDefault: true },
  { id: 'cat_learning', name: 'Aprendizagem', kind: 'learning', accent: 'cyan', priority: 4, description: 'Domínio prático de softwares, ferramentas e competências técnicas.', skillLabel: 'Aprendizagem Aplicada', isDefault: true },
  { id: 'cat_study', name: 'Estudo Temático', kind: 'study', accent: 'emerald', priority: 5, description: 'Aprofundamento em áreas específicas como chás, automóveis ou tecnologia.', skillLabel: 'Estudo Contínuo', isDefault: true },
];

export function createInitialState(): MAppState {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    categories: DEFAULT_CATEGORIES.map((category) => ({ ...category })),
    activities: [],
    activeSession: null,
    settings: {
      userName: 'Compromisso Pessoal',
      userInitials: 'M',
      dailyAvailableMinutes: 60,
      personalityTone: 'acid',
      maxSessionMinutes: 180,
      minValidSessionSeconds: 30,
      soundEnabled: true,
      reminderWindowDays: 7,
    },
    lastUpdatedAt: new Date().toISOString(),
  };
}

function isStateCandidate(value: unknown): value is Partial<MAppState> {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return Array.isArray(candidate.categories)
    && Array.isArray(candidate.activities)
    && candidate.categories.every((item) => item && typeof item === 'object')
    && candidate.activities.every((item) => item && typeof item === 'object')
    && (!candidate.settings || typeof candidate.settings === 'object');
}

/** Normalize data from storage and backups before it reaches application state. */
export function sanitizeAppState(state: MAppState): MAppState {
  const defaults = createInitialState();
  const settings = state.settings ?? defaults.settings;
  return {
    ...defaults,
    ...state,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    categories: (() => {
      const valid = Array.isArray(state.categories)
        ? state.categories.filter((item) => item && typeof item.id === 'string' && typeof item.name === 'string')
        : [];
      return valid.length ? valid : defaults.categories;
    })(),
    activities: (Array.isArray(state.activities) ? state.activities : []).filter(
      (item) => item && typeof item.id === 'string' && typeof item.categoryId === 'string' && typeof item.title === 'string'
    ).map((activity) => ({
      ...activity,
      dailyPlannedMinutes: sanitizeDailyPlannedMinutes(activity.dailyPlannedMinutes),
      sessions: Array.isArray(activity.sessions) ? activity.sessions : [],
      dailyLogs: activity.dailyLogs && typeof activity.dailyLogs === 'object' ? activity.dailyLogs : {},
      meta: activity.meta && typeof activity.meta === 'object' ? activity.meta : {},
      queuedNext: activity.queuedNext
        ? { ...activity.queuedNext, dailyPlannedMinutes: sanitizeDailyPlannedMinutes(activity.queuedNext.dailyPlannedMinutes) }
        : activity.queuedNext,
    })),
    activeSession: state.activeSession && typeof state.activeSession.activityId === 'string'
      ? state.activeSession
      : null,
    settings: {
      ...defaults.settings,
      ...settings,
      dailyAvailableMinutes: sanitizeDailyAvailableMinutes(settings.dailyAvailableMinutes),
      maxSessionMinutes: [90, 120, 180, 240].includes(Number(settings.maxSessionMinutes))
        ? Number(settings.maxSessionMinutes) : defaults.settings.maxSessionMinutes,
      minValidSessionSeconds: Number.isFinite(Number(settings.minValidSessionSeconds))
        ? Math.max(10, Math.min(300, Number(settings.minValidSessionSeconds)))
        : defaults.settings.minValidSessionSeconds,
      soundEnabled: typeof settings.soundEnabled === 'boolean' ? settings.soundEnabled : defaults.settings.soundEnabled,
      reminderWindowDays: settings.reminderWindowDays === 3 ? 3 : 7,
    },
    lastUpdatedAt: typeof state.lastUpdatedAt === 'string' ? state.lastUpdatedAt : defaults.lastUpdatedAt,
  };
}

function openSnapshotDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(DB_STORE)) db.createObjectStore(DB_STORE);
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function readIndexedDbSnapshot(): Promise<unknown | null> {
  return openSnapshotDb().then((db) => new Promise((resolve) => {
    if (!db) return resolve(null);
    try {
      const request = db.transaction(DB_STORE, 'readonly').objectStore(DB_STORE).get(DB_SNAPSHOT_KEY);
      request.onsuccess = () => { db.close(); resolve(request.result ?? null); };
      request.onerror = () => { db.close(); resolve(null); };
    } catch {
      db.close();
      resolve(null);
    }
  }));
}

function writeIndexedDbSnapshot(payload: MAppState): void {
  void openSnapshotDb().then((db) => {
    if (!db) return;
    try {
      const transaction = db.transaction(DB_STORE, 'readwrite');
      transaction.objectStore(DB_STORE).put(payload, DB_SNAPSHOT_KEY);
      transaction.oncomplete = () => db.close();
      transaction.onerror = () => db.close();
      transaction.onabort = () => db.close();
    } catch {
      db.close();
    }
  });
}

export function createInitialStateFromCandidate(candidate: Partial<MAppState>): MAppState {
  const defaults = createInitialState();
  return sanitizeAppState({
    ...defaults,
    ...candidate,
    categories: candidate.categories?.length ? candidate.categories : defaults.categories,
    activities: candidate.activities ?? [],
    settings: { ...defaults.settings, ...(candidate.settings ?? {}) },
    activeSession: candidate.activeSession ?? null,
    lastUpdatedAt: candidate.lastUpdatedAt ?? defaults.lastUpdatedAt,
  } as MAppState);
}

export function loadAppState(): MAppState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed: unknown = JSON.parse(raw);
    if (!isStateCandidate(parsed)) {
      window.localStorage.setItem(RECOVERY_KEY, raw);
      return createInitialState();
    }
    return createInitialStateFromCandidate(parsed);
  } catch {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) window.localStorage.setItem(RECOVERY_KEY, raw);
    } catch { /* Storage may be disabled. */ }
    return createInitialState();
  }
}

/** Restore the last IndexedDB snapshot only when the primary localStorage copy is absent or invalid. */
export async function restoreAppStateFromIndexedDB(): Promise<MAppState | null> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw && isStateCandidate(JSON.parse(raw))) return null;
  } catch { /* Try the independent IndexedDB copy below. */ }

  const snapshot = await readIndexedDbSnapshot();
  if (!isStateCandidate(snapshot)) return null;
  const restored = createInitialStateFromCandidate(snapshot);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(restored));
  } catch { /* IndexedDB remains the durable copy. */ }
  return restored;
}

export function saveAppState(state: MAppState): void {
  const payload = sanitizeAppState({
    ...state,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    lastUpdatedAt: new Date().toISOString(),
  });
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // IndexedDB mirror below remains available when localStorage is full or disabled.
  }
  writeIndexedDbSnapshot(payload);
}

export function exportStateAsJson(state: MAppState): string {
  return JSON.stringify({
    app: 'M',
    exportedAt: new Date().toISOString(),
    schemaVersion: CURRENT_SCHEMA_VERSION,
    data: sanitizeAppState(state),
  }, null, 2);
}

export function parseImportedState(jsonText: string): MAppState | null {
  try {
    const parsed: unknown = JSON.parse(jsonText);
    const candidate = parsed && typeof parsed === 'object' && 'data' in parsed
      ? (parsed as { data: unknown }).data
      : parsed;
    if (!isStateCandidate(candidate)) return null;
    return createInitialStateFromCandidate(candidate);
  } catch {
    return null;
  }
}
