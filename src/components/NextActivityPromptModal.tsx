import React, { useState } from 'react';
import { X, ArrowRight, Trash2, CalendarClock } from 'lucide-react';
import { Activity, Category, NextActivityDraft } from '../types/m';
import { addDays } from '../services/dateUtils';
import { sanitizeDailyPlannedMinutes } from '../services/dailyMinutes';
import { DailyMinutesStepper } from './DailyMinutesStepper';

interface NextActivityPromptModalProps {
  activity: Activity;
  category: Category | undefined;
  todayKey: string;
  onClose: () => void;
  onSaveDraft: (activityId: string, draft: NextActivityDraft | undefined) => void;
}

export const NextActivityPromptModal: React.FC<NextActivityPromptModalProps> = ({
  activity,
  category,
  todayKey,
  onClose,
  onSaveDraft,
}) => {
  const isBook = category?.kind === 'books';
  const existing = activity.queuedNext;

  const [title, setTitle] = useState(existing?.title ?? '');
  const [targetEndDate, setTargetEndDate] = useState(
    existing?.targetEndDate ?? addDays(activity.targetEndDate > todayKey ? activity.targetEndDate : todayKey, 30)
  );
  const [dailyPlannedMinutes, setDailyPlannedMinutes] = useState(() =>
    sanitizeDailyPlannedMinutes(
      existing?.dailyPlannedMinutes ?? activity.dailyPlannedMinutes
    )
  );
  const [totalPages, setTotalPages] = useState<number>(existing?.totalPages ?? 250);
  const [totalUnits, setTotalUnits] = useState<number>(existing?.totalUnits ?? 10);
  const [unitLabel, setUnitLabel] = useState<string>(
    existing?.unitLabel ?? activity.meta.unitLabel ?? 'unidades'
  );
  const [notes, setNotes] = useState(existing?.notes ?? '');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (cleanTitle.length < 2) return;

    const draft: NextActivityDraft = {
      title: cleanTitle,
      targetEndDate,
      dailyPlannedMinutes: sanitizeDailyPlannedMinutes(dailyPlannedMinutes),
      totalPages: isBook ? Math.max(1, Math.round(totalPages)) : undefined,
      totalUnits: !isBook ? Math.max(1, Math.round(totalUnits)) : undefined,
      unitLabel: !isBook ? unitLabel.trim() || 'unidades' : 'páginas',
      notes: notes.trim() || undefined,
    };
    onSaveDraft(activity.id, draft);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/82 backdrop-blur-md sm:items-center sm:p-4">
      <div className="liquid-glass-hero safe-bottom flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-t-[30px] sm:rounded-[30px]">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <CalendarClock className="h-5 w-5 text-violet-300" />
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-neutral-500">
                Continuidade · {category?.name}
              </span>
              <h2 className="text-base font-extrabold text-white">
                {isBook ? 'Qual será o próximo livro?' : 'Próxima atividade da categoria'}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/5 text-violet-200 hover:bg-white/10 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <p className="text-xs leading-relaxed text-violet-200/75">
            Deixa definido o próximo compromisso em <strong className="text-white">{category?.name}</strong>.
            Quando concluíres <strong className="text-white">{activity.title}</strong>, o M evita
            intervalos vazios entre compromissos.
          </p>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-violet-200/85">
              {isBook ? 'Título do próximo livro' : 'Nome da próxima atividade'}
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={isBook ? 'Ex.: Deep Work — Cal Newport' : 'Ex.: Próximo módulo ou livro'}
              className="liquid-input w-full rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-violet-300/35"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[13px] font-semibold text-neutral-300">
              {isBook ? 'Total de páginas' : 'Total de unidades'}
            </label>
            <input
              type="number"
              min={1}
              inputMode="numeric"
              value={isBook ? totalPages : totalUnits}
              onChange={(e) =>
                isBook
                  ? setTotalPages(Math.max(1, Number(e.target.value) || 1))
                  : setTotalUnits(Math.max(1, Number(e.target.value) || 1))
              }
              className="liquid-input font-mono-tabular min-h-12 w-full rounded-xl px-3.5 py-2.5 text-base font-bold text-white"
            />
          </div>
          <DailyMinutesStepper
            id="next-daily-minutes"
            kind="planned"
            step={5}
            label="Tempo diário (min)"
            value={dailyPlannedMinutes}
            onChange={(minutes) =>
              setDailyPlannedMinutes(sanitizeDailyPlannedMinutes(minutes, dailyPlannedMinutes))
            }
          />

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-violet-200/85">
                Data prevista de fim
              </label>
              <input
                type="date"
                required
                min={addDays(todayKey, 1)}
                value={targetEndDate}
                onChange={(e) => setTargetEndDate(e.target.value)}
                className="liquid-input w-full rounded-xl px-3 py-2.5 text-xs font-semibold text-white"
              />
            </div>
            {!isBook && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-violet-200/85">
                  Unidade
                </label>
                <input
                  type="text"
                  value={unitLabel}
                  onChange={(e) => setUnitLabel(e.target.value)}
                  className="liquid-input w-full rounded-xl px-3 py-2.5 text-xs text-white"
                />
              </div>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-violet-200/85">
              Nota opcional
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Por que vale a pena assumir este compromisso a seguir?"
              className="liquid-input w-full rounded-xl px-3.5 py-2.5 text-xs text-white placeholder:text-violet-300/35"
            />
          </div>

          <div className="flex gap-2 pt-2">
            {existing && (
              <button
                type="button"
                onClick={() => {
                  onSaveDraft(activity.id, undefined);
                  onClose();
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-400/35 bg-rose-500/15 px-4 py-3 text-xs font-bold text-rose-200 hover:bg-rose-500/25 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
                Remover
              </button>
            )}
            <button
              type="submit"
              className="liquid-btn-primary flex flex-1 items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-extrabold text-white cursor-pointer"
            >
              <span>Guardar Próxima Atividade</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
