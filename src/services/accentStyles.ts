import { AccentTone, CategoryKind } from '../types/m';

export interface AccentPalette {
  hex: string;
  lightHex: string;
  pillBg: string;
  pillText: string;
  pillBorder: string;
  barGradient: string;
  glow: string;
  dot: string;
}

/**
 * Identidade uniformizada (estilo RedotPay): preto puro + roxo básico.
 * Todas as categorias usam a mesma família violeta — a antiga paleta
 * arco-íris (ciano/âmbar/verde/rosa) foi removida para nenhuma cor
 * disputar protagonismo com o roxo. As chaves antigas ('cyan', 'amber'…)
 * continuam aceites por compatibilidade com saves existentes e são
 * mapeadas para tons de violeta equivalentes.
 */
const UNIFORM_PURPLE = {
  pillBg: 'bg-violet-500/10',
  pillText: 'text-violet-200',
  pillBorder: 'border-violet-400/20',
  barGradient: 'from-violet-500 to-purple-600',
  glow: 'rgba(124, 58, 237, 0.16)',
} as const;

export const ACCENT_STYLES: Record<AccentTone, AccentPalette> = {
  violet: {
    hex: '#7C3AED',
    lightHex: '#C4B5FD',
    dot: 'bg-violet-400',
    ...UNIFORM_PURPLE,
  },
  orchid: {
    hex: '#8B5CF6',
    lightHex: '#DDD6FE',
    dot: 'bg-violet-300',
    ...UNIFORM_PURPLE,
  },
  cyan: {
    hex: '#6D28D9',
    lightHex: '#C4B5FD',
    dot: 'bg-purple-500',
    ...UNIFORM_PURPLE,
  },
  emerald: {
    hex: '#7C3AED',
    lightHex: '#C4B5FD',
    dot: 'bg-violet-500',
    ...UNIFORM_PURPLE,
  },
  amber: {
    hex: '#8B5CF6',
    lightHex: '#DDD6FE',
    dot: 'bg-violet-400',
    ...UNIFORM_PURPLE,
  },
  rose: {
    hex: '#7C3AED',
    lightHex: '#C4B5FD',
    dot: 'bg-purple-400',
    ...UNIFORM_PURPLE,
  },
};

export function getCategoryKindLabel(kind: CategoryKind): string {
  switch (kind) {
    case 'books':
      return 'Livro';
    case 'projects':
      return 'Projeto';
    case 'bible':
      return 'Estudo Bíblico';
    case 'learning':
      return 'Aprendizagem';
    case 'study':
      return 'Estudo Temático';
    case 'custom':
      return 'Compromisso';
  }
}
