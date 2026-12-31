import { Category, MAppState } from '../types/m';
import {
  sanitizeDailyAvailableMinutes,
  sanitizeDailyPlannedMinutes,
} from './dailyMinutes';

export const STORAGE_KEY = 'm_app_state_v1';
export const CURRENT_SCHEMA_VERSION = 1;

export const DEFAULT_CATEGORIES: Category[] = [
  {
    id: 'cat_books',
    name: 'Livros',
    kind: 'books',
    accent: 'orchid',
    priority: 1,
    description: 'Leitura disciplinada com páginas medidas e continuidade entre livros.',
    skillLabel: 'Leitor Implacável',
    isDefault: true,
  },
  {
    id: 'cat_projects',
    name: 'Projetos',
    kind: 'projects',
    accent: 'violet',
    priority: 2,
    description: 'Construção de projetos reais divididos em etapas mensuráveis.',
    skillLabel: 'Construtor de Projetos',
    isDefault: true,
  },
  {
    id: 'cat_bible',
    name: 'Bíblia',
    kind: 'bible',
    accent: 'violet',
    priority: 3,
    description: 'Estudo sistemático de livros da Bíblia por capítulos e reflexão.',
    skillLabel: 'Estudioso das Escrituras',
    isDefault: true,
  },
  {
    id: 'cat_learning',
    name: 'Aprendizagem',
    kind: 'learning',
    accent: 'cyan',
    priority: 4,
    description: 'Domínio prático de softwares, ferramentas e competências técnicas.',
    skillLabel: 'Aprendizagem Aplicada',
    isDefault: true,
  },
  {
    id: 'cat_study',
    name: 'Estudo Temático',
    kind: 'study',
    accent: 'emerald',
    priority: 5,
    description: 'Aprofundamento em áreas específicas como chás, automóveis ou tecnologia.',
    skillLabel: 'Estudo Contínuo',
    isDefault: true,
  },
];

/**
 * Garante que nenhum estado persistido/carregado/importado contenha
 * minutos diários inválidos (0, negativos, NaN) — defesa em profundidade
 * para além da validação da UI.
 */
export function sanitizeAppState(state: MAppState): MAppState {
  return {
    ...state,
    settings: {
      ...state.settings,
      dailyAvailableMinutes: sanitizeDailyAvailableMinutes(
        state.settings?.dailyAvailableMinutes
      ),
    },
    activities: (state.activities ?? []).map((act) => ({
      ...act,
      dailyPlannedMinutes: sanitizeDailyPlannedMinutes(act.dailyPlannedMinutes),
      queuedNext: act.queuedNext
        ? {
            ...act.queuedNext,
            dailyPlannedMinutes: sanitizeDailyPlannedMinutes(
              act.queuedNext.dailyPlannedMinutes
            ),
          }
        : act.queuedNext,
    })),
  };
}

export function createInitialState(): MAppState {
  const nowIso = new Date().toISOString();
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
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
    lastUpdatedAt: nowIso,
  };
}

export function loadAppState(): MAppState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<MAppState>;
    if (!parsed || !Array.isArray(parsed.categories) || !Array.isArray(parsed.activities)) {
      return createInitialState();
    }

    const defaults = createInitialState();
    return sanitizeAppState({
      schemaVersion: CURRENT_SCHEMA_VERSION,
      categories: parsed.categories.length > 0 ? parsed.categories : defaults.categories,
      activities: parsed.activities,
      activeSession: parsed.activeSession ?? null,
      settings: {
        ...defaults.settings,
        ...(parsed.settings ?? {}),
      },
      lastUpdatedAt: parsed.lastUpdatedAt ?? defaults.lastUpdatedAt,
    });
  } catch {
    return createInitialState();
  }
}

export function saveAppState(state: MAppState): void {
  try {
    const payload: MAppState = {
      ...state,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      lastUpdatedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Storage quota or restricted mode safeguard
  }
}

export function exportStateAsJson(state: MAppState): string {
  return JSON.stringify(
    {
      app: 'M',
      exportedAt: new Date().toISOString(),
      schemaVersion: CURRENT_SCHEMA_VERSION,
      data: state,
    },
    null,
    2
  );
}

export function parseImportedState(jsonText: string): MAppState | null {
  try {
    const parsed = JSON.parse(jsonText);
    const candidate: Partial<MAppState> = parsed?.data ? parsed.data : parsed;
    if (!candidate || !Array.isArray(candidate.categories) || !Array.isArray(candidate.activities)) {
      return null;
    }
    const defaults = createInitialState();
    return {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      categories: candidate.categories.length > 0 ? candidate.categories : defaults.categories,
      activities: candidate.activities,
      activeSession: candidate.activeSession ?? null,
      settings: {
        ...defaults.settings,
        ...(candidate.settings ?? {}),
      },
      lastUpdatedAt: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}
