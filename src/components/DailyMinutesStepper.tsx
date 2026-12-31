import React, { useEffect, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import {
  sanitizeDailyAvailableMinutes,
  sanitizeDailyPlannedMinutes,
} from '../services/dailyMinutes';

interface DailyMinutesStepperProps {
  /** Valor já validado (nunca 0/negativo) vindo do estado. */
  value: number;
  onChange: (minutes: number) => void;
  /** 'available' = 15–240 min · 'planned' = 5–240 min */
  kind?: 'available' | 'planned';
  step?: number;
  label?: string;
  id?: string;
}

/**
 * Campo de minutos à prova de 0/negativos:
 * - Botões − / + com alvo tátil de 48px, desativados nos limites.
 * - Texto intermédio (apagar, "1", "-") fica só no draft local e NUNCA
 *   chega ao estado; ao sair do campo (blur/Enter) é sempre limitado a
 *   [min, max] através do sanitizador central.
 */
export const DailyMinutesStepper: React.FC<DailyMinutesStepperProps> = ({
  value,
  onChange,
  kind = 'planned',
  step = 5,
  label,
  id = 'daily-minutes',
}) => {
  const sanitize =
    kind === 'available' ? sanitizeDailyAvailableMinutes : sanitizeDailyPlannedMinutes;
  const min = kind === 'available' ? 15 : 5;
  const max = 240;

  const safeValue = sanitize(value);
  const [draft, setDraft] = useState<string | null>(null);

  // Se o valor externo mudar (presets, slider, draft carregado), limpa o draft.
  useEffect(() => {
    setDraft(null);
  }, [safeValue]);

  const commit = (raw: string) => {
    onChange(sanitize(raw, safeValue));
    setDraft(null);
  };

  const stepBy = (delta: number) => {
    const base = draft !== null && draft.trim() !== '' ? Number(draft) : safeValue;
    onChange(sanitize(Number.isFinite(base) ? base + delta : safeValue + delta, safeValue));
    setDraft(null);
  };

  const handleChange = (raw: string) => {
    // Aceita apenas dígitos no draft (sem "-", "e", decimais acidentais).
    const cleaned = raw.replace(/[^0-9]/g, '').slice(0, 3);
    setDraft(cleaned);
    if (cleaned === '') return;
    const parsed = Number(cleaned);
    // Só sobe ao estado quando já é um valor válido completo;
    // intermédios como "1" (abaixo do mínimo) ficam no draft.
    if (Number.isFinite(parsed) && parsed >= min && parsed <= max) {
      onChange(parsed);
    }
  };

  return (
    <div>
      {label && (
        <label htmlFor={id} className="mb-1.5 block text-[13px] font-semibold text-neutral-300">
          {label}
        </label>
      )}
      <div className="flex items-stretch gap-2">
        <button
          type="button"
          aria-label="Reduzir minutos"
          disabled={safeValue <= min}
          onClick={() => stepBy(-step)}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-white transition-colors hover:bg-white/[0.09] disabled:cursor-not-allowed disabled:opacity-30"
        >
          <Minus className="h-5 w-5" />
        </button>

        <div className="relative flex-1">
          <input
            id={id}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="off"
            aria-label={label ?? 'Minutos por dia'}
            value={draft ?? String(safeValue)}
            onChange={(e) => handleChange(e.target.value)}
            onBlur={(e) => commit(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                commit((e.target as HTMLInputElement).value);
                (e.target as HTMLInputElement).blur();
              }
            }}
            className="liquid-input font-mono-tabular h-12 w-full rounded-xl px-3 pr-12 text-center text-base font-bold text-white"
          />
          <span className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-[13px] font-medium text-neutral-500">
            min
          </span>
        </div>

        <button
          type="button"
          aria-label="Aumentar minutos"
          disabled={safeValue >= max}
          onClick={() => stepBy(step)}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-white transition-colors hover:bg-white/[0.09] disabled:cursor-not-allowed disabled:opacity-30"
        >
          <Plus className="h-5 w-5" />
        </button>
      </div>
      <p className="mt-1.5 text-xs leading-relaxed text-neutral-500">
        Mínimo de {min} min · Máximo de {max} min. Nunca aceita 0 nem valores negativos.
      </p>
    </div>
  );
};
