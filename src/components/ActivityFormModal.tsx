import React, { useMemo, useState } from 'react';
import { X, Plus, Trash2, Lock, Sparkles, CheckCircle2 } from 'lucide-react';
import { Activity, ActivityProgressMeta, Category, Milestone } from '../types/m';
import { ACCENT_STYLES, getCategoryKindLabel } from '../services/accentStyles';
import { addDays, diffDays, generateId } from '../services/dateUtils';
import { sanitizeDailyPlannedMinutes } from '../services/dailyMinutes';
import { DailyMinutesStepper } from './DailyMinutesStepper';

export interface CreateActivityPayload {
  categoryId: string;
  title: string;
  targetEndDate: string;
  dailyPlannedMinutes: number;
  meta: ActivityProgressMeta;
}

interface ActivityFormModalProps {
  categories: Category[];
  activities: Activity[];
  dailyAvailableMinutes: number;
  todayKey: string;
  preselectedCategoryId?: string;
  onClose: () => void;
  onCreate: (payload: CreateActivityPayload) => void;
}

export const ActivityFormModal: React.FC<ActivityFormModalProps> = ({
  categories,
  activities,
  dailyAvailableMinutes,
  todayKey,
  preselectedCategoryId,
  onClose,
  onCreate,
}) => {
  const sortedCategories = useMemo(
    () => [...categories].sort((a, b) => a.priority - b.priority),
    [categories]
  );

  const occupiedCategoryIds = useMemo(
    () => new Set(activities.filter((a) => a.status === 'active').map((a) => a.categoryId)),
    [activities]
  );

  const firstFreeCategory =
    sortedCategories.find((c) => c.id === preselectedCategoryId && !occupiedCategoryIds.has(c.id)) ??
    sortedCategories.find((c) => !occupiedCategoryIds.has(c.id));

  const [categoryId, setCategoryId] = useState<string>(firstFreeCategory?.id ?? '');
  const selectedCategory = sortedCategories.find((c) => c.id === categoryId);
  const activeInCategory = activities.find(
    (a) => a.status === 'active' && a.categoryId === categoryId
  );

  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [totalPages, setTotalPages] = useState<number>(240);
  const [currentPage, setCurrentPage] = useState<number>(0);
  const [targetEndDate, setTargetEndDate] = useState<string>(addDays(todayKey, 30));
  const [dailyPlannedMinutes, setDailyPlannedMinutes] = useState<number>(
    Math.max(15, Math.min(45, Math.round(dailyAvailableMinutes / 2)))
  );

  // Bible / Learning / Study units
  const [totalUnits, setTotalUnits] = useState<number>(12);
  const [completedUnits, setCompletedUnits] = useState<number>(0);
  const [unitLabel, setUnitLabel] = useState<string>('unidades');

  // Project milestones
  const [milestones, setMilestones] = useState<Milestone[]>([
    { id: generateId('ms'), title: '', completed: false },
    { id: generateId('ms'), title: '', completed: false },
  ]);

  const [error, setError] = useState<string | null>(null);

  const kind = selectedCategory?.kind ?? 'custom';

  // Live Book preview calculation
  const bookPreview = useMemo(() => {
    if (kind !== 'books') return null;
    const safeTotal = Math.max(1, Number(totalPages) || 1);
    const safeCurrent = Math.min(safeTotal, Math.max(0, Number(currentPage) || 0));
    const remaining = Math.max(0, safeTotal - safeCurrent);
    const pct = Math.round((safeCurrent / safeTotal) * 100);
    const days = Math.max(1, diffDays(todayKey, targetEndDate));
    const dailyPages = remaining > 0 ? Math.max(1, Math.ceil(remaining / days)) : 0;
    const recoveryExtra = Math.max(2, Math.min(10, Math.ceil(dailyPages * 0.35)));
    const recoveryPages = remaining > 0 ? Math.min(remaining, dailyPages + recoveryExtra) : 0;
    return { safeTotal, safeCurrent, remaining, pct, days, dailyPages, recoveryPages };
  }, [kind, totalPages, currentPage, targetEndDate, todayKey]);

  const applyQueuedDraft = () => {
    if (!activeInCategory?.queuedNext) return;
    const q = activeInCategory.queuedNext;
    setTitle(q.title);
    setTargetEndDate(q.targetEndDate);
    setDailyPlannedMinutes(q.dailyPlannedMinutes);
    if (q.totalPages) setTotalPages(q.totalPages);
    if (q.totalUnits) setTotalUnits(q.totalUnits);
    if (q.unitLabel) setUnitLabel(q.unitLabel);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!selectedCategory) {
      setError('Seleciona uma categoria disponível.');
      return;
    }
    if (occupiedCategoryIds.has(selectedCategory.id)) {
      setError(
        `A categoria "${selectedCategory.name}" já tem uma atividade ativa. Só é permitida 1 atividade ativa por categoria.`
      );
      return;
    }
    const cleanTitle = title.trim();
    if (cleanTitle.length < 2) {
      setError('Indica um nome claro para este compromisso.');
      return;
    }
    if (diffDays(todayKey, targetEndDate) < 1) {
      setError('A data prevista de conclusão deve ser futura (pelo menos amanhã).');
      return;
    }

    const meta: ActivityProgressMeta = {};
    if (kind === 'books') {
      const safeTotal = Math.max(1, Math.round(totalPages));
      const safeCurrent = Math.min(safeTotal, Math.max(0, Math.round(currentPage)));
      meta.author = author.trim() || undefined;
      meta.totalPages = safeTotal;
      meta.currentPage = safeCurrent;
      meta.unitLabel = 'páginas';
    } else if (kind === 'projects') {
      const validMilestones = milestones
        .map((m) => ({ ...m, title: m.title.trim() }))
        .filter((m) => m.title.length > 0);
      if (validMilestones.length > 0) {
        meta.milestones = validMilestones;
        meta.unitLabel = 'etapas';
      } else {
        meta.totalUnits = Math.max(1, Math.round(totalUnits));
        meta.completedUnits = 0;
        meta.unitLabel = 'etapas';
      }
    } else if (kind === 'bible') {
      const safeTotal = Math.max(1, Math.round(totalUnits));
      const safeDone = Math.min(safeTotal, Math.max(0, Math.round(completedUnits)));
      meta.totalUnits = safeTotal;
      meta.completedUnits = safeDone;
      meta.unitLabel = 'capítulos';
    } else {
      const safeTotal = Math.max(1, Math.round(totalUnits));
      const safeDone = Math.min(safeTotal, Math.max(0, Math.round(completedUnits)));
      meta.totalUnits = safeTotal;
      meta.completedUnits = safeDone;
      meta.unitLabel = unitLabel.trim() || 'unidades';
    }

    onCreate({
      categoryId: selectedCategory.id,
      title: cleanTitle,
      targetEndDate,
      dailyPlannedMinutes: sanitizeDailyPlannedMinutes(dailyPlannedMinutes),
      meta,
    });
  };

  const hasAnyFreeCategory = firstFreeCategory !== undefined;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 backdrop-blur-md sm:items-center sm:p-4">
      <div className="liquid-glass-hero safe-bottom flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-[30px] sm:rounded-[30px]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-violet-300">
              Novo Compromisso
            </span>
            <h2 className="text-lg font-extrabold text-white">Criar Atividade</h2>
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

        {/* Body */}
        {!hasAnyFreeCategory ? (
          <div className="p-6 text-center">
            <Lock className="mx-auto mb-3 h-8 w-8 text-amber-300" />
            <h3 className="text-base font-bold text-white">Todas as categorias estão ocupadas</h3>
            <p className="mt-2 text-xs leading-relaxed text-violet-200/75">
              Regra fundamental do M: só pode existir <strong>uma atividade ativa por categoria</strong>.
              Conclui ou cancela uma atividade existente, ou cria uma nova categoria em Definições.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="liquid-btn-primary mt-5 rounded-xl px-6 py-2.5 text-xs font-bold text-white cursor-pointer"
            >
              Entendido
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
            {/* Category Picker (enforcing 1 active per category) */}
            <div>
              <label className="mb-2 block text-xs font-semibold text-violet-200/85">
                Categoria (apenas categorias livres)
              </label>
              <div className="grid grid-cols-2 gap-2">
                {sortedCategories.map((cat) => {
                  const isOccupied = occupiedCategoryIds.has(cat.id);
                  const isSelected = cat.id === categoryId;
                  const style = ACCENT_STYLES[cat.accent];
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      disabled={isOccupied}
                      onClick={() => {
                        setCategoryId(cat.id);
                        if (cat.kind === 'bible') setUnitLabel('capítulos');
                        else if (cat.kind === 'learning') setUnitLabel('módulos');
                        else if (cat.kind === 'study') setUnitLabel('tópicos');
                        else setUnitLabel('unidades');
                      }}
                      className={`flex items-center justify-between rounded-2xl border px-3 py-2.5 text-left text-xs font-semibold transition-all ${
                        isOccupied
                          ? 'cursor-not-allowed border-white/5 bg-white/[0.02] text-violet-300/35'
                          : isSelected
                            ? `${style.pillBg} ${style.pillBorder} text-white shadow-[0_0_20px_rgba(139,92,246,0.22)] cursor-pointer`
                            : 'border-white/10 bg-white/[0.03] text-violet-200/80 hover:bg-white/[0.07] cursor-pointer'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate">{cat.name}</div>
                        <div className="text-[10px] font-normal opacity-70">
                          {isOccupied ? 'Ocupada (1 ativa)' : getCategoryKindLabel(cat.kind)}
                        </div>
                      </div>
                      {isOccupied ? (
                        <Lock className="h-3.5 w-3.5 shrink-0 opacity-60" />
                      ) : (
                        <span className={`h-2 w-2 shrink-0 rounded-full ${style.dot}`} />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quick-fill from queued next activity if present */}
            {activeInCategory?.queuedNext && (
              <button
                type="button"
                onClick={applyQueuedDraft}
                className="flex w-full items-center justify-between rounded-2xl border border-fuchsia-400/35 bg-fuchsia-500/15 px-3.5 py-2.5 text-left text-xs text-fuchsia-100 hover:bg-fuchsia-500/25 cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-fuchsia-300" />
                  <span>
                    Usar próxima atividade preparada: <strong>{activeInCategory.queuedNext.title}</strong>
                  </span>
                </div>
                <CheckCircle2 className="h-4 w-4 shrink-0 text-fuchsia-300" />
              </button>
            )}

            {/* Title */}
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-violet-200/85">
                {kind === 'books'
                  ? 'Nome do livro'
                  : kind === 'bible'
                    ? 'Livro da Bíblia ou plano de estudo'
                    : kind === 'projects'
                      ? 'Nome do projeto'
                      : 'Nome do compromisso'}
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  kind === 'books'
                    ? 'Ex.: Hábitos Atómicos'
                    : kind === 'bible'
                      ? 'Ex.: Evangelho de João'
                      : kind === 'projects'
                        ? 'Ex.: Construir Portefólio Pessoal'
                        : kind === 'learning'
                          ? 'Ex.: Aprender Figma / Python'
                          : 'Ex.: Estudar Chás (Origem e Preparação)'
                }
                className="liquid-input w-full rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-violet-300/35"
              />
            </div>

            {/* Book-specific fields */}
            {kind === 'books' && (
              <>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-violet-200/85">
                    Autor (opcional)
                  </label>
                  <input
                    type="text"
                    value={author}
                    onChange={(e) => setAuthor(e.target.value)}
                    placeholder="Ex.: James Clear"
                    className="liquid-input w-full rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-violet-300/35"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-violet-200/85">
                      Total de páginas
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={10000}
                      required
                      value={totalPages}
                      onChange={(e) => setTotalPages(Math.max(1, Number(e.target.value)))}
                      className="liquid-input font-mono-tabular w-full rounded-xl px-3.5 py-2.5 text-sm font-bold text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-violet-200/85">
                      Página atual
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={Math.max(0, totalPages - 1)}
                      value={currentPage}
                      onChange={(e) => setCurrentPage(Math.max(0, Number(e.target.value)))}
                      className="liquid-input font-mono-tabular w-full rounded-xl px-3.5 py-2.5 text-sm font-bold text-white"
                    />
                  </div>
                </div>

                {/* Live Automatic Book Calculation Preview */}
                {bookPreview && (
                  <div className="rounded-2xl border border-fuchsia-400/25 bg-fuchsia-950/25 p-3.5 text-xs">
                    <div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-fuchsia-200">
                      Cálculo automático do livro
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="rounded-xl bg-black/25 px-2.5 py-2">
                        <span className="text-violet-300/70">Páginas restantes</span>
                        <div className="font-mono-tabular text-sm font-bold text-white">
                          {bookPreview.remaining} ({bookPreview.pct}%)
                        </div>
                      </div>
                      <div className="rounded-xl bg-black/25 px-2.5 py-2">
                        <span className="text-violet-300/70">Meta diária sugerida</span>
                        <div className="font-mono-tabular text-sm font-bold text-fuchsia-200">
                          {bookPreview.dailyPages} págs./dia
                        </div>
                      </div>
                      <div className="rounded-xl bg-black/25 px-2.5 py-2 col-span-2">
                        <span className="text-violet-300/70">Meta realista de recuperação (se falhar 1 dia)</span>
                        <div className="font-mono-tabular text-xs font-semibold text-amber-200">
                          {bookPreview.recoveryPages} páginas · horizonte de {bookPreview.days} dias
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}

            {/* Project Milestones Builder */}
            {kind === 'projects' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-violet-200/85">
                    Etapas mensuráveis do projeto
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setMilestones((prev) => [...prev, { id: generateId('ms'), title: '', completed: false }])
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-violet-300 hover:text-white cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Adicionar etapa
                  </button>
                </div>
                <div className="space-y-2">
                  {milestones.map((ms, idx) => (
                    <div key={ms.id} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={ms.title}
                        onChange={(e) =>
                          setMilestones((prev) =>
                            prev.map((item) =>
                              item.id === ms.id ? { ...item, title: e.target.value } : item
                            )
                          )
                        }
                        placeholder={`Etapa ${idx + 1} (ex.: Definir arquitetura)`}
                        className="liquid-input flex-1 rounded-xl px-3 py-2 text-xs text-white placeholder:text-violet-300/35"
                      />
                      {milestones.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setMilestones((prev) => prev.filter((item) => item.id !== ms.id))
                          }
                          className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 text-rose-300/70 hover:bg-rose-500/15 hover:text-rose-200 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Bible / Learning / Study / Custom Units */}
            {kind !== 'books' && kind !== 'projects' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-violet-200/85">
                    {kind === 'bible' ? 'Total de capítulos' : 'Total de unidades'}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={2000}
                    value={totalUnits}
                    onChange={(e) => setTotalUnits(Math.max(1, Number(e.target.value)))}
                    className="liquid-input font-mono-tabular w-full rounded-xl px-3.5 py-2.5 text-sm font-bold text-white"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-violet-200/85">
                    {kind === 'bible' ? 'Capítulos já estudados' : 'Unidade de medida'}
                  </label>
                  {kind === 'bible' ? (
                    <input
                      type="number"
                      min={0}
                      max={Math.max(0, totalUnits - 1)}
                      value={completedUnits}
                      onChange={(e) => setCompletedUnits(Math.max(0, Number(e.target.value)))}
                      className="liquid-input font-mono-tabular w-full rounded-xl px-3.5 py-2.5 text-sm font-bold text-white"
                    />
                  ) : (
                    <input
                      type="text"
                      value={unitLabel}
                      onChange={(e) => setUnitLabel(e.target.value)}
                      placeholder="módulos, tópicos..."
                      className="liquid-input w-full rounded-xl px-3.5 py-2.5 text-sm text-white"
                    />
                  )}
                </div>
              </div>
            )}

            {/* Target End Date & Daily Planned Time (validado: nunca 0/negativo) */}
            <div>
              <label className="mb-1.5 block text-[13px] font-semibold text-neutral-300">
                Data prevista de fim
              </label>
              <input
                type="date"
                required
                min={addDays(todayKey, 1)}
                value={targetEndDate}
                onChange={(e) => setTargetEndDate(e.target.value)}
                className="liquid-input min-h-12 w-full rounded-xl px-3 py-2.5 text-base font-semibold text-white"
              />
            </div>
            <DailyMinutesStepper
              id="activity-daily-minutes"
              kind="planned"
              step={5}
              label="Tempo diário (min)"
              value={dailyPlannedMinutes}
              onChange={(minutes) =>
                setDailyPlannedMinutes(sanitizeDailyPlannedMinutes(minutes, dailyPlannedMinutes))
              }
            />

            {error && (
              <div className="rounded-xl border border-rose-400/40 bg-rose-950/45 px-3.5 py-2.5 text-xs text-rose-100">
                {error}
              </div>
            )}

            <div className="pt-2">
              <button
                type="submit"
                className="liquid-btn-primary flex w-full items-center justify-center gap-2 rounded-2xl px-6 py-3.5 text-sm font-extrabold tracking-wide text-white cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>ATIVAR COMPROMISSO</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
