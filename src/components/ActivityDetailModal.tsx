import React, { useState } from 'react';
import {
  X,
  Play,
  CheckCircle2,
  XCircle,
  Flame,
  Clock,
  AlertTriangle,
  RotateCcw,
  Check,
  BookOpen,
  Sparkles,
  Info,
  ArrowRight,
  Calendar,
} from 'lucide-react';
import { Activity, AppSettings, Category, Milestone } from '../types/m';
import { ACCENT_STYLES } from '../services/accentStyles';
import {
  buildRecoveryPlan,
  computeBookMetrics,
  getProgressMetricSummary,
  getProgressPercentage,
} from '../services/consistencyEngine';
import { evaluateActivityScore } from '../services/scoringEngine';
import {
  addDays,
  diffDays,
  formatDurationHuman,
  formatShortDatePt,
} from '../services/dateUtils';

interface ActivityDetailModalProps {
  activity: Activity;
  category: Category | undefined;
  settings: AppSettings;
  todayKey: string;
  hasActiveSession: boolean;
  onClose: () => void;
  onStartSession: (activity: Activity) => void;
  onUpdateProgress: (
    activityId: string,
    patch: { currentPage?: number; completedUnits?: number; milestones?: Milestone[] }
  ) => void;
  onCompleteActivity: (activityId: string) => void;
  onCancelActivity: (activityId: string, reason: string) => void;
  onOpenNextActivityModal: (activityId: string) => void;
  onActivateQueuedNext?: (activityId: string) => void;
}

export const ActivityDetailModal: React.FC<ActivityDetailModalProps> = ({
  activity,
  category,
  settings,
  todayKey,
  hasActiveSession,
  onClose,
  onStartSession,
  onUpdateProgress,
  onCompleteActivity,
  onCancelActivity,
  onOpenNextActivityModal,
  onActivateQueuedNext,
}) => {
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [confirmComplete, setConfirmComplete] = useState(false);

  const accent = ACCENT_STYLES[category?.accent ?? 'violet'];
  const plan = buildRecoveryPlan(activity, category, todayKey, settings.reminderWindowDays);
  const progressPct = getProgressPercentage(activity, category, todayKey);
  const progressMetric = getProgressMetricSummary(activity, category);
  const bookMetrics = category?.kind === 'books' ? computeBookMetrics(activity, todayKey) : null;
  const scoreReport = evaluateActivityScore(activity, category, settings, todayKey);

  const totalMinutes = activity.sessions.reduce((acc, s) => acc + s.creditedMinutes, 0);
  const isProgressComplete = progressPct >= 100;

  // Build last 10 days timeline chips
  const timelineDays: Array<{ key: string; status: 'fulfilled' | 'recovered' | 'missed' | 'pending' | 'before' }> = [];
  for (let offset = -9; offset <= 0; offset++) {
    const dKey = addDays(todayKey, offset);
    if (diffDays(activity.startDate, dKey) < 0) {
      timelineDays.push({ key: dKey, status: 'before' });
      continue;
    }
    const log = activity.dailyLogs[dKey];
    if (log?.status === 'recovered') timelineDays.push({ key: dKey, status: 'recovered' });
    else if (log?.status === 'fulfilled') timelineDays.push({ key: dKey, status: 'fulfilled' });
    else if (dKey === todayKey) timelineDays.push({ key: dKey, status: 'pending' });
    else timelineDays.push({ key: dKey, status: 'missed' });
  }

  const handleToggleMilestone = (msId: string) => {
    if (activity.status !== 'active' || !activity.meta.milestones) return;
    const updated = activity.meta.milestones.map((m) =>
      m.id === msId
        ? { ...m, completed: !m.completed, completedAt: !m.completed ? new Date().toISOString() : undefined }
        : m
    );
    onUpdateProgress(activity.id, { milestones: updated });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/82 backdrop-blur-md sm:items-center sm:p-4">
      <div className="liquid-glass-hero safe-bottom flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-[30px] sm:rounded-[30px]">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-white/10 px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${accent.pillBg} ${accent.pillBorder} ${accent.pillText}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${accent.dot}`} />
                {category?.name ?? 'Categoria'}
              </span>
              {activity.status === 'completed' && (
                <span className="rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200">
                  Concluída
                </span>
              )}
              {activity.status === 'cancelled' && (
                <span className="rounded-full border border-rose-400/40 bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-rose-200">
                  Cancelada · Não concluída
                </span>
              )}
            </div>
            <h2 className="mt-1.5 truncate text-lg font-extrabold text-white">{activity.title}</h2>
            {activity.meta.author && (
              <p className="text-xs text-violet-300/75">{activity.meta.author}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/5 text-violet-200 hover:bg-white/10 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Top Summary Metrics */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-3">
              <div className="flex items-center gap-1 text-[10px] font-semibold text-violet-300/70">
                <Flame className="h-3 w-3 text-amber-400" />
                Sequência
              </div>
              <div className="font-mono-tabular mt-1 text-lg font-bold text-white">
                {plan.currentStreak}d
              </div>
              <div className="text-[10px] text-violet-300/55">Melhor: {plan.bestStreak}d</div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-3">
              <div className="flex items-center gap-1 text-[10px] font-semibold text-violet-300/70">
                <Clock className="h-3 w-3 text-sky-400" />
                Tempo real
              </div>
              <div className="font-mono-tabular mt-1 text-lg font-bold text-white">
                {formatDurationHuman(totalMinutes)}
              </div>
              <div className="text-[10px] text-violet-300/55">{activity.sessions.length} sessões</div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-3">
              <div className="flex items-center gap-1 text-[10px] font-semibold text-violet-300/70">
                <Sparkles className="h-3 w-3 text-violet-400" />
                Pontuação
              </div>
              <div className="font-mono-tabular mt-1 text-lg font-bold text-violet-200">
                {scoreReport.totalScore}/100
              </div>
              <div className="text-[10px] text-violet-300/55">4 pilares</div>
            </div>
          </div>

          {/* Cancel Reason Notice if cancelled */}
          {activity.status === 'cancelled' && (
            <div className="rounded-2xl border border-rose-400/35 bg-rose-950/35 p-3.5 text-xs text-rose-100">
              <div className="font-bold text-rose-200">
                Cancelada em {activity.cancelledAt ? formatShortDatePt(activity.cancelledAt.slice(0, 10)) : '—'}
              </div>
              <p className="mt-1 text-rose-100/80">
                {activity.cancelReason
                  ? `Motivo: "${activity.cancelReason}"`
                  : 'Esta atividade permanece no histórico e nunca será considerada concluída.'}
              </p>
            </div>
          )}

          {/* Book Automatic Metrics Card */}
          {bookMetrics && (
            <section className="rounded-2xl border border-fuchsia-400/20 bg-fuchsia-950/20 p-4">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-fuchsia-200">
                  <BookOpen className="h-3.5 w-3.5" />
                  Métricas do Livro
                </span>
                <span className="font-mono-tabular text-xs font-bold text-white">
                  {bookMetrics.percentComplete}%
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl bg-black/25 px-3 py-2">
                  <span className="text-violet-300/65">Páginas restantes</span>
                  <div className="font-mono-tabular mt-0.5 text-sm font-bold text-white">
                    {bookMetrics.remainingPages} de {bookMetrics.totalPages}
                  </div>
                </div>
                <div className="rounded-xl bg-black/25 px-3 py-2">
                  <span className="text-violet-300/65">Meta diária sugerida</span>
                  <div className="font-mono-tabular mt-0.5 text-sm font-bold text-fuchsia-200">
                    {bookMetrics.dailyPagesTarget} págs./dia
                  </div>
                </div>
                <div className="rounded-xl bg-black/25 px-3 py-2">
                  <span className="text-violet-300/65">Meta de recuperação</span>
                  <div className="font-mono-tabular mt-0.5 text-sm font-bold text-amber-200">
                    {bookMetrics.recoveryPagesTarget} págs.
                  </div>
                </div>
                <div className="rounded-xl bg-black/25 px-3 py-2">
                  <span className="text-violet-300/65">Previsão de fim</span>
                  <div className="mt-0.5 text-sm font-bold text-white">
                    {formatShortDatePt(activity.targetEndDate)}
                  </div>
                </div>
              </div>

              {activity.status === 'active' && (
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/10 pt-3">
                  <span className="text-xs text-violet-200/80">Atualizar página atual:</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateProgress(activity.id, {
                          currentPage: Math.max(0, bookMetrics.currentPage - 1),
                        })
                      }
                      className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-bold text-white hover:bg-white/10 cursor-pointer"
                    >
                      −1
                    </button>
                    <span className="font-mono-tabular min-w-[44px] text-center text-sm font-bold text-white">
                      {bookMetrics.currentPage}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateProgress(activity.id, {
                          currentPage: Math.min(bookMetrics.totalPages, bookMetrics.currentPage + 1),
                        })
                      }
                      className="rounded-lg border border-fuchsia-400/35 bg-fuchsia-500/20 px-2.5 py-1 text-xs font-bold text-white hover:bg-fuchsia-500/35 cursor-pointer"
                    >
                      +1
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Project Milestones / Study Units Direct Editor */}
          {activity.status === 'active' && activity.meta.milestones && activity.meta.milestones.length > 0 && (
            <section className="liquid-glass-subtle rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-violet-200">
                  Etapas do Projeto
                </span>
                <span className="font-mono-tabular text-xs font-bold text-white">{progressPct}%</span>
              </div>
              <div className="space-y-2">
                {activity.meta.milestones.map((ms) => (
                  <button
                    key={ms.id}
                    type="button"
                    onClick={() => handleToggleMilestone(ms.id)}
                    className={`flex w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs font-medium transition-all cursor-pointer ${
                      ms.completed
                        ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-100'
                        : 'border-white/10 bg-white/[0.03] text-violet-100 hover:bg-white/[0.06]'
                    }`}
                  >
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                        ms.completed
                          ? 'border-emerald-400 bg-emerald-500 text-black'
                          : 'border-violet-300/35'
                      }`}
                    >
                      {ms.completed && <Check className="h-3 w-3 stroke-[3]" />}
                    </span>
                    <span className={ms.completed ? 'line-through opacity-80' : ''}>{ms.title}</span>
                  </button>
                ))}
              </div>
            </section>
          )}

          {activity.status === 'active' &&
            (!activity.meta.milestones || activity.meta.milestones.length === 0) &&
            activity.meta.totalUnits &&
            !bookMetrics && (
              <section className="liquid-glass-subtle rounded-2xl p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-violet-200">
                      {activity.meta.unitLabel || 'Unidades'} concluídas
                    </span>
                    <div className="font-mono-tabular mt-1 text-base font-bold text-white">
                      {activity.meta.completedUnits ?? 0} / {activity.meta.totalUnits} ({progressPct}%)
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateProgress(activity.id, {
                          completedUnits: Math.max(0, (activity.meta.completedUnits ?? 0) - 1),
                        })
                      }
                      className="rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                    >
                      −1
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateProgress(activity.id, {
                          completedUnits: Math.min(
                            activity.meta.totalUnits!,
                            (activity.meta.completedUnits ?? 0) + 1
                          ),
                        })
                      }
                      className="rounded-xl border border-violet-400/40 bg-violet-500/25 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                    >
                      +1
                    </button>
                  </div>
                </div>
              </section>
            )}

          {/* Daily Consistency Timeline (Last 10 Days) */}
          <section className="liquid-glass-subtle rounded-2xl p-4">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-violet-200">
                Consistência (últimos 10 dias)
              </span>
              <span className="text-[11px] text-violet-300/70">
                {activity.startDate} → {activity.targetEndDate}
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {timelineDays.map((day) => {
                const dayNum = day.key.slice(8, 10);
                let chipClass = 'border-white/5 bg-white/[0.02] text-violet-300/35';
                let label = '—';
                if (day.status === 'fulfilled') {
                  chipClass = 'border-emerald-400/35 bg-emerald-500/20 text-emerald-100';
                  label = 'Feito';
                } else if (day.status === 'recovered') {
                  chipClass = 'border-amber-400/45 bg-amber-500/20 text-amber-100';
                  label = 'Recup.';
                } else if (day.status === 'missed') {
                  chipClass = 'border-rose-400/30 bg-rose-500/15 text-rose-200';
                  label = 'Falha';
                } else if (day.status === 'pending') {
                  chipClass = 'border-violet-400/40 bg-violet-500/15 text-violet-100';
                  label = 'Hoje';
                }
                return (
                  <div
                    key={day.key}
                    className={`rounded-xl border px-1.5 py-2 text-center ${chipClass}`}
                  >
                    <div className="font-mono-tabular text-xs font-bold">{dayNum}</div>
                    <div className="mt-0.5 text-[9px] font-semibold uppercase">{label}</div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Explainable 4-Pillar Score Breakdown (Section 5) */}
          <section className="liquid-glass-subtle rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-violet-200">
                Pontuação & Transparência ({scoreReport.totalScore}/100)
              </span>
            </div>

            <div className="space-y-2.5">
              {scoreReport.factors.map((factor) => (
                <div key={factor.key}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-violet-100">
                      {factor.label}{' '}
                      <span className="text-[10px] text-violet-300/65">
                        ({Math.round(factor.weight * 100)}%)
                      </span>
                    </span>
                    <span className="font-mono-tabular font-bold text-white">
                      {factor.rawPercent}% → {factor.weightedPoints} pts
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-violet-400 to-fuchsia-400"
                      style={{ width: `${factor.rawPercent}%` }}
                    />
                  </div>
                  <p className="mt-0.5 text-[11px] text-violet-300/65">{factor.explanation}</p>
                </div>
              ))}
            </div>

            {/* What made score rise or drop */}
            {scoreReport.drivers.length > 0 && (
              <div className="border-t border-white/10 pt-3">
                <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-violet-300/80">
                  O que influenciou a pontuação
                </div>
                <ul className="space-y-1.5">
                  {scoreReport.drivers.map((drv, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 text-xs leading-relaxed text-violet-100/85"
                    >
                      <span
                        className={`font-mono-tabular mt-0.5 shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                          drv.tone === 'positive'
                            ? 'bg-emerald-500/20 text-emerald-200'
                            : drv.tone === 'recovery'
                              ? 'bg-amber-500/20 text-amber-200'
                              : drv.tone === 'negative'
                                ? 'bg-rose-500/20 text-rose-200'
                                : 'bg-white/10 text-violet-200'
                        }`}
                      >
                        {drv.delta > 0 ? `+${drv.delta}` : drv.delta < 0 ? drv.delta : '•'}
                      </span>
                      <span>{drv.text}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex items-start gap-2 rounded-xl bg-black/30 p-2.5 text-[10px] leading-relaxed text-violet-300/70">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-300" />
              <span>{scoreReport.disclaimer}</span>
            </div>
          </section>

          {/* Queued Next Activity Card */}
          {activity.queuedNext && (
            <section className="rounded-2xl border border-violet-400/30 bg-violet-500/10 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-violet-300">
                    Próxima atividade preparada
                  </div>
                  <div className="mt-0.5 text-sm font-bold text-white">
                    {activity.queuedNext.title}
                  </div>
                  <div className="text-[11px] text-violet-200/75">
                    {activity.queuedNext.dailyPlannedMinutes} min/dia · até{' '}
                    {formatShortDatePt(activity.queuedNext.targetEndDate)}
                  </div>
                </div>
                {activity.status !== 'active' && onActivateQueuedNext && (
                  <button
                    type="button"
                    onClick={() => onActivateQueuedNext(activity.id)}
                    className="inline-flex items-center gap-1 rounded-xl bg-violet-500 px-3 py-2 text-xs font-bold text-white hover:bg-violet-400 cursor-pointer"
                  >
                    <span>Ativar</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </section>
          )}

          {/* Previous Sessions Log */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-violet-200">
                Sessões anteriores ({activity.sessions.length})
              </span>
              <span className="text-[11px] text-violet-300/65">{progressMetric}</span>
            </div>

            {activity.sessions.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.02] p-4 text-center text-xs text-violet-300/60">
                Nenhuma sessão registada ainda. Inicia pelo botão Começar para medir o tempo real.
              </div>
            ) : (
              <div className="space-y-2">
                {activity.sessions
                  .slice()
                  .reverse()
                  .map((session) => (
                    <div
                      key={session.id}
                      className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5 text-violet-300/70" />
                          <span className="font-semibold text-white">
                            {formatShortDatePt(session.dateKey)}
                          </span>
                          {session.isRecoveryDay && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                              <RotateCcw className="h-2.5 w-2.5" />
                              Dia recuperado
                            </span>
                          )}
                          {session.wasCapped && (
                            <span className="rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-200">
                              Tempo limitado
                            </span>
                          )}
                        </div>
                        <span className="font-mono-tabular font-bold text-sky-200">
                          {formatDurationHuman(session.creditedMinutes)}
                        </span>
                      </div>
                      <div className="mt-1.5 font-medium text-violet-200">
                        {session.progressUnitSummary}
                      </div>
                      {session.note && (
                        <p className="mt-1.5 leading-relaxed text-violet-100/80">{session.note}</p>
                      )}
                      {session.reflection && (
                        <p className="mt-1 border-l-2 border-violet-400/50 pl-2.5 text-[11px] italic text-violet-300/80">
                          {session.reflection}
                        </p>
                      )}
                    </div>
                  ))}
              </div>
            )}
          </section>
        </div>

        {/* Footer Actions for Active Activity */}
        {activity.status === 'active' && (
          <div className="border-t border-white/10 bg-[#090614]/90 px-5 py-3.5 space-y-2.5">
            {!confirmCancel && !confirmComplete && (
              <>
                <div className="flex gap-2.5">
                  <button
                    type="button"
                    disabled={hasActiveSession}
                    onClick={() => {
                      onClose();
                      onStartSession(activity);
                    }}
                    className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-extrabold text-white ${
                      hasActiveSession
                        ? 'cursor-not-allowed border border-white/10 bg-white/5 text-violet-300/40'
                        : 'liquid-btn-primary cursor-pointer'
                    }`}
                  >
                    <Play className="h-4 w-4 fill-current" />
                    <span>COMEÇAR</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmComplete(true)}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border px-4 py-3 text-xs font-bold transition-all cursor-pointer ${
                      isProgressComplete
                        ? 'border-emerald-400/50 bg-emerald-500/25 text-emerald-100 hover:bg-emerald-500/35'
                        : 'border-white/15 bg-white/[0.05] text-violet-100 hover:bg-white/10'
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Concluir</span>
                  </button>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenNextActivityModal(activity.id);
                    }}
                    className="font-semibold text-violet-300 hover:text-white cursor-pointer"
                  >
                    {activity.queuedNext ? 'Editar próxima atividade' : '+ Definir próxima atividade'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmCancel(true)}
                    className="inline-flex items-center gap-1 font-semibold text-rose-300/80 hover:text-rose-200 cursor-pointer"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Cancelar atividade
                  </button>
                </div>
              </>
            )}

            {confirmComplete && (
              <div className="rounded-2xl border border-emerald-400/35 bg-emerald-950/45 p-3.5">
                <div className="text-xs font-bold text-emerald-200">
                  Concluir "{activity.title}"?
                </div>
                <p className="mt-1 text-[11px] text-emerald-100/80">
                  {isProgressComplete
                    ? 'Progresso a 100%! Será arquivada como concluída e libertará a categoria.'
                    : `O progresso atual é ${progressPct}%. Confirma apenas se o compromisso foi realmente concluído.`}
                </p>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmComplete(false)}
                    className="flex-1 rounded-xl border border-white/15 py-2 text-xs font-semibold text-white cursor-pointer"
                  >
                    Voltar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onCompleteActivity(activity.id);
                      onClose();
                    }}
                    className="flex-1 rounded-xl bg-emerald-500 py-2 text-xs font-extrabold text-black hover:bg-emerald-400 cursor-pointer"
                  >
                    Confirmar Conclusão
                  </button>
                </div>
              </div>
            )}

            {confirmCancel && (
              <div className="rounded-2xl border border-rose-400/40 bg-rose-950/50 p-3.5 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-bold text-rose-200">
                  <AlertTriangle className="h-4 w-4" />
                  <span>Cancelar atividade?</span>
                </div>
                <p className="text-[11px] leading-relaxed text-rose-100/85">
                  Uma atividade cancelada permanece no histórico e <strong>nunca será considerada concluída</strong>.
                  Depois de cancelar, poderás criar outra atividade nesta categoria.
                </p>
                <input
                  type="text"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Motivo do cancelamento (opcional)..."
                  className="liquid-input w-full rounded-xl px-3 py-2 text-xs text-white placeholder:text-rose-200/40"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmCancel(false)}
                    className="flex-1 rounded-xl border border-white/15 py-2 text-xs font-semibold text-white cursor-pointer"
                  >
                    Manter ativa
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onCancelActivity(activity.id, cancelReason.trim());
                      onClose();
                    }}
                    className="flex-1 rounded-xl bg-rose-600 py-2 text-xs font-extrabold text-white hover:bg-rose-500 cursor-pointer"
                  >
                    Cancelar Definitivamente
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
