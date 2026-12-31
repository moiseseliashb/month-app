/**
 * Validação centralizada dos minutos diários.
 *
 * Bug corrigido: o valor podia chegar a 0 ou negativo ao reduzir o tempo
 * (input com Number("")/Number("-")/clamp apenas no onChange do slider,
 * sem sanitização no estado nem ao carregar/importar dados).
 *
 * Regra única, aplicada em 3 camadas (UI → App → storage):
 * - valores não finitos, vazios, ≤ 0 → fallback seguro
 * - restantes → arredondados e limitados a [min, max]
 */

export const DAILY_AVAILABLE_MIN_MINUTES = 15;
export const DAILY_AVAILABLE_MAX_MINUTES = 240;
export const DAILY_AVAILABLE_DEFAULT_MINUTES = 60;

export const DAILY_PLANNED_MIN_MINUTES = 5;
export const DAILY_PLANNED_MAX_MINUTES = 240;
export const DAILY_PLANNED_DEFAULT_MINUTES = 30;

function sanitizeMinutes(
  value: unknown,
  min: number,
  max: number,
  fallback: number
): number {
  const safeFallback = Math.min(max, Math.max(min, Math.round(fallback)));

  if (value === null || value === undefined) return safeFallback;
  if (typeof value === 'string' && value.trim() === '') return safeFallback;

  const numeric = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(numeric) || numeric <= 0) return safeFallback;

  return Math.min(max, Math.max(min, Math.round(numeric)));
}

/** Tempo disponível por dia (definições do utilizador) — mínimo 15 min. */
export function sanitizeDailyAvailableMinutes(
  value: unknown,
  fallback: number = DAILY_AVAILABLE_DEFAULT_MINUTES
): number {
  return sanitizeMinutes(
    value,
    DAILY_AVAILABLE_MIN_MINUTES,
    DAILY_AVAILABLE_MAX_MINUTES,
    fallback
  );
}

/** Tempo planeado por dia de uma atividade — mínimo 5 min. */
export function sanitizeDailyPlannedMinutes(
  value: unknown,
  fallback: number = DAILY_PLANNED_DEFAULT_MINUTES
): number {
  return sanitizeMinutes(
    value,
    DAILY_PLANNED_MIN_MINUTES,
    DAILY_PLANNED_MAX_MINUTES,
    fallback
  );
}
