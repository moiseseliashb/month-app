import React from 'react';
import {
  Play,
  Plus,
  Flame,
  Target,
  ArrowRight,
  AlertTriangle,
  CheckCircle2,
  BookOpen,
  FolderKanban,
  Sparkles,
  ChevronRight,
  CalendarClock,
  SlidersHorizontal,
  RotateCcw,
} from 'lucide-react';
import { Activity, ActiveSessionState, AppSettings, Category } from '../types/m';
import { ACCENT_STYLES, getCategoryKindLabel } from '../services/accentStyles';
import {
  buildRecoveryPlan,
  computeBookMetrics,
  getProgressMetricSummary,
  getProgressPercentage,
  getTodayTargetSummary,
} from '../services/consistencyEngine';
import { evaluateActivityScore } from '../services/scoringEngine';
import { getHomeContextualMessage } from '../services/personalityEngine';
import { formatShortDatePt } from '../services/dateUtils';
import { MLogo } from './MLogo';

interface HomeViewProps {
  categories: Category[];
  activities: Activity[];
  activeSession: ActiveSessionState | null;
  settings: AppSettings;
  todayKey: string;
  priorityActivityId: string | null;
  onSelectPriority: (activityId: string) => void;
  onStartSession: (activity: Activity) => void;
  onOpenActiveSession: () => void;
  onOpenCreateActivity: (preselectedCategoryId?: string) => void;
  onOpenActivityDetail: (activityId: string) => void;
  onOpenNextActivityModal: (activityId: string) => void;
  onOpenCategoriesManager: () => void;
  onActivateQueuedNext: (activityId: string) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  categories,
  activities,
  activeSession,
  settings,
  todayKey,
  priorityActivityId,
  onSelectPriority,
  onStartSession,
  onOpenActiveSession,
  onOpenCreateActivity,
  onOpenActivityDetail,
  onOpenNextActivityModal,
  onOpenCategoriesManager,
  onActivateQueuedNext,
}) => {
  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const activeActivities = activities
    .filter((a) => a.status === 'active')
    .sort((a, b) => {
      const pA = categoryMap.get(a.categoryId)?.priority ?? 99;
      const pB = categoryMap.get(b.categoryId)?.priority ?? 99;
      return pA - pB;
    });

  // Determine priority activity (respecting user selection or highest category priority)
  const priorityActivity =
    activeActivities.find((a) => a.id === priorityActivityId) ?? activeActivities[0];
  const priorityCategory = priorityActivity ? categoryMap.get(priorityActivity.categoryId) : undefined;

  const contextualMessage = getHomeContextualMessage(
    priorityActivity,
    priorityCategory,
    activeActivities,
    settings,
    todayKey
  );

  const sessionActivity = activeSession
    ? activities.find((a) => a.id === activeSession.activityId)
    : undefined;

  // EMPTY STATE — No active activity
  if (!priorityActivity) {
    const latestCompletedWithNext = activities
      .filter((a) => a.status !== 'active' && a.queuedNext)
      .sort((a, b) => ((b.completedAt || b.createdAt) > (a.completedAt || a.createdAt) ? 1 : -1))[0];

    return (
      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-5 pb-10 pt-4 animate-enter">
        {contextualMessage && (
          <div className="mb-5 rounded-2xl border border-white/10 bg-neutral-950 px-4 py-3.5">
            <div className="mb-1 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-neutral-400">
              <Sparkles className="h-3.5 w-3.5 text-violet-300" />
              <span>M · Foco</span>
            </div>
            <p className="text-sm leading-relaxed text-neutral-200">{contextualMessage.text}</p>
          </div>
        )}

        {latestCompletedWithNext && latestCompletedWithNext.queuedNext && (
          <div className="mb-4 rounded-2xl border border-white/10 bg-neutral-950 px-4 py-3 opacity-90">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                  Próxima atividade pronta ·{' '}
                  {categoryMap.get(latestCompletedWithNext.categoryId)?.name}
                </span>
                <div className="mt-0.5 truncate text-sm font-semibold text-neutral-300">
                  {latestCompletedWithNext.queuedNext.title}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onActivateQueuedNext(latestCompletedWithNext.id)}
                className="min-h-11 shrink-0 rounded-xl border border-white/15 bg-white/[0.06] px-3.5 py-2 text-xs font-bold text-white hover:bg-white/10 cursor-pointer"
              >
                Ativar agora
              </button>
            </div>
          </div>
        )}

        <section className="liquid-glass-hero rounded-[24px] p-6 text-center sm:p-7">
          <div className="mx-auto mb-5 flex justify-center">
            <MLogo size={64} />
          </div>

          <h1 className="text-[26px] font-extrabold tracking-tight text-white">
            Sem compromisso ativo
          </h1>
          <p className="mx-auto mt-2.5 max-w-sm text-[15px] leading-relaxed text-neutral-400">
            O M não é uma lista de tarefas. Escolhe uma categoria, define uma meta mensurável e
            executa sessões reais sem pausas nem desculpas.
          </p>

          <button
            type="button"
            onClick={() => onOpenCreateActivity()}
            className="liquid-btn-primary mt-7 flex w-full items-center justify-center gap-2.5 rounded-2xl px-6 py-4 text-base font-bold tracking-wide text-white cursor-pointer"
          >
            <Plus className="h-5 w-5" />
            <span>CRIAR ATIVIDADE</span>
          </button>

          {/* Quick category launch chips */}
          <div className="mt-6 border-t border-white/10 pt-5">
            <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-neutral-500">
              Iniciar por categoria (1 ativa por categoria)
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {categories
                .slice()
                .sort((a, b) => a.priority - b.priority)
                .map((cat) => {
                  const style = ACCENT_STYLES[cat.accent];
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => onOpenCreateActivity(cat.id)}
                      className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/12 bg-white/[0.04] px-4 py-2.5 text-[13px] font-medium text-neutral-200 transition-colors hover:bg-white/[0.09] hover:text-white active:scale-95 cursor-pointer"
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
                      {cat.name}
                    </button>
                  );
                })}
            </div>
          </div>
        </section>

        <button
          type="button"
          onClick={onOpenCategoriesManager}
          className="mx-auto mt-4 inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-medium text-neutral-400 transition-colors hover:text-white cursor-pointer"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Gerir categorias e prioridades
        </button>
      </main>
    );
  }

  // ACTIVE PRIORITY ACTIVITY STATE (Experiência B)
  const accent = ACCENT_STYLES[priorityCategory?.accent ?? 'violet'];
  const plan = buildRecoveryPlan(
    priorityActivity,
    priorityCategory,
    todayKey,
    settings.reminderWindowDays
  );
  const progressPct = getProgressPercentage(priorityActivity, priorityCategory, todayKey);
  const progressMetric = getProgressMetricSummary(priorityActivity, priorityCategory);
  const todayTarget = getTodayTargetSummary(
    priorityActivity,
    priorityCategory,
    todayKey,
    plan.needsRecoveryToday
  );
  const bookMetrics =
    priorityCategory?.kind === 'books' ? computeBookMetrics(priorityActivity, todayKey) : null;
  const scoreReport = evaluateActivityScore(
    priorityActivity,
    priorityCategory,
    settings,
    todayKey
  );

  const isOtherSessionRunning = Boolean(activeSession && activeSession.activityId !== priorityActivity.id);
  const isThisSessionRunning = Boolean(activeSession && activeSession.activityId === priorityActivity.id);

  const nextQueued = priorityActivity.queuedNext;
  const otherActiveActivities = activeActivities.filter((a) => a.id !== priorityActivity.id);
  const occupiedCatIds = new Set(activeActivities.map((a) => a.categoryId));
  const readyQueuedFromCompleted = activities
    .filter((a) => a.status !== 'active' && a.queuedNext && !occupiedCatIds.has(a.categoryId))
    .sort((a, b) => ((b.completedAt || b.createdAt) > (a.completedAt || a.createdAt) ? 1 : -1))[0];

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-5 px-5 pb-10 pt-2 animate-enter">
      {/* Running Session Quick Return Banner if another session is ticking */}
      {activeSession && sessionActivity && (
        <button
          type="button"
          onClick={onOpenActiveSession}
          className="flex min-h-14 w-full items-center justify-between rounded-2xl border border-violet-400/35 bg-violet-600/15 px-4 py-3 text-left transition-colors hover:bg-violet-600/20 active:scale-[0.99] cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="relative flex h-3 w-3 shrink-0">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-violet-300 opacity-75" />
              <span className="relative inline-flex h-3 w-3 rounded-full bg-violet-400" />
            </span>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-violet-200">
                Sessão em curso (sem pausa)
              </div>
              <div className="truncate text-sm font-bold text-white">{sessionActivity.title}</div>
            </div>
          </div>
          <span className="min-h-10 shrink-0 rounded-xl bg-white/10 px-3 py-2 text-xs font-bold text-white inline-flex items-center">
            Abrir cronómetro
          </span>
        </button>
      )}

      {/* Multi-category active pills switcher when > 1 category has active activity */}
      {activeActivities.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
          {activeActivities.map((act) => {
            const cat = categoryMap.get(act.categoryId);
            const isSelected = act.id === priorityActivity.id;
            const catStyle = ACCENT_STYLES[cat?.accent ?? 'violet'];
            return (
              <button
                key={act.id}
                type="button"
                onClick={() => onSelectPriority(act.id)}
                aria-pressed={isSelected}
                className={`flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-4 py-2.5 text-[13px] font-semibold transition-colors cursor-pointer ${
                  isSelected
                    ? 'border-violet-400/40 bg-violet-600/20 text-white'
                    : 'border-white/10 bg-white/[0.03] text-neutral-400 hover:bg-white/[0.07] hover:text-white'
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${catStyle.dot}`} />
                <span>{cat?.name ?? 'Atividade'}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => onOpenCreateActivity()}
            className="flex min-h-11 shrink-0 items-center gap-1 rounded-full border border-dashed border-white/20 px-4 py-2.5 text-[13px] font-medium text-neutral-400 hover:border-white/40 hover:text-white cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Nova
          </button>
        </div>
      )}

      {/* Mensagem contextual do M — neutra no ecrã principal; a severidade
          é comunicada pelo texto/ícone, sem disputar atenção com a atividade */}
      {contextualMessage && (
        <div className="rounded-2xl border border-white/10 bg-neutral-950 px-4 py-3.5">
          <div className="flex items-start gap-2.5">
            <div className="mt-0.5 shrink-0">
              {contextualMessage.severity === 'danger' || contextualMessage.severity === 'warning' ? (
                <AlertTriangle className="h-4 w-4 text-violet-300" />
              ) : contextualMessage.severity === 'success' ? (
                <CheckCircle2 className="h-4 w-4 text-violet-300" />
              ) : (
                <Sparkles className="h-4 w-4 text-violet-300" />
              )}
            </div>
            <p className="text-sm leading-relaxed font-medium text-neutral-200">
              {contextualMessage.text}
            </p>
          </div>
        </div>
      )}

      {/* ATIVIDADE ATUAL — elemento dominante do ecrã (Experiência B) */}
      <section className="liquid-glass-hero rounded-[24px] p-6">
        {/* Top Row: Category + Consistency Status Pill */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold tracking-wide ${accent.pillBg} ${accent.pillBorder} ${accent.pillText}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${accent.dot}`} />
              {priorityCategory?.name ?? 'Categoria'}
            </span>
            <span className="text-xs font-medium text-neutral-500">
              {getCategoryKindLabel(priorityCategory?.kind ?? 'custom')}
            </span>
          </div>

          {/* Estado de consistência — texto claro, cor contida (roxo/branco) */}
          {plan.state === 'recovered_today' ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-violet-400/45 bg-violet-600/20 px-2.5 py-1 text-[11px] font-semibold text-violet-100">
              <RotateCcw className="h-3 w-3" />
              Dia recuperado
            </span>
          ) : plan.state === 'fulfilled_today' ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-white/[0.08] px-2.5 py-1 text-[11px] font-semibold text-white">
              <CheckCircle2 className="h-3 w-3" />
              Cumprido hoje
            </span>
          ) : plan.state === 'needs_recovery' ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-violet-400/45 bg-violet-600/20 px-2.5 py-1 text-[11px] font-semibold text-violet-100">
              <AlertTriangle className="h-3 w-3" />
              Recuperar dia
            </span>
          ) : plan.state === 'broken_yesterday' ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-white/[0.06] px-2.5 py-1 text-[11px] font-semibold text-white">
              Sequência quebrada
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-neutral-300">
              Prioridade atual
            </span>
          )}
        </div>

        {/* Activity Title — destaque máximo */}
        <div className="mt-4">
          <h1 className="text-[28px] font-extrabold leading-[1.15] tracking-tight text-white">
            {priorityActivity.title}
          </h1>
          {bookMetrics && (
            <p className="mt-1.5 text-[13px] font-medium text-neutral-400">
              {bookMetrics.remainingPages} páginas restantes · previsão de fim em{' '}
              {formatShortDatePt(priorityActivity.targetEndDate)} ({bookMetrics.daysRemaining}d)
            </p>
          )}
        </div>

        {/* Recovery Realistic Suggestion Box (if yesterday missed) */}
        {plan.needsRecoveryToday && (
          <div className="mt-4 rounded-2xl border border-violet-400/30 bg-violet-600/10 p-4">
            <div className="flex items-center justify-between gap-2 text-[13px] font-bold text-violet-100">
              <span>Ação de recuperação sugerida</span>
              <span className="rounded-md bg-violet-500/25 px-2 py-0.5 text-[11px] font-semibold">
                Sem sobrecarga
              </span>
            </div>
            <p className="mt-1.5 text-[15px] font-semibold text-white">{plan.suggestedAction}</p>
            <p className="mt-1 text-xs leading-relaxed text-neutral-400">
              Ao concluir a sessão hoje, este dia ficará registado como <strong className="text-neutral-200">Dia recuperado</strong>.
            </p>
          </div>
        )}

        {/* Progress Section */}
        <div className="mt-6">
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <span className="text-[13px] font-semibold text-neutral-400">{progressMetric}</span>
            <span className="font-mono-tabular text-xl font-extrabold text-white">{progressPct}%</span>
          </div>
          <div className="h-3 w-full overflow-hidden rounded-full bg-white/[0.08]">
            <div
              className={`h-full rounded-full bg-gradient-to-r transition-all duration-500 ${accent.barGradient}`}
              style={{ width: `${Math.max(progressPct > 0 ? 3 : 0, progressPct)}%` }}
            />
          </div>
        </div>

        {/* Key Metrics Grid: Streak + Today's Goal + Score */}
        <div className="mt-5 grid grid-cols-3 gap-2.5">
          <div className="rounded-2xl border border-white/10 bg-black/40 p-3.5">
            <div className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
              <Flame className="h-3.5 w-3.5 text-neutral-300" />
              Sequência
            </div>
            <div className="font-mono-tabular mt-1.5 text-2xl font-extrabold text-white">
              {plan.currentStreak}
              <span className="ml-0.5 text-xs font-normal text-neutral-500">d</span>
            </div>
            <div className="text-[11px] text-neutral-500">Recorde: {plan.bestStreak}d</div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-black/40 p-3.5">
            <div className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
              <Target className="h-3.5 w-3.5 text-neutral-300" />
              Meta hoje
            </div>
            <div className="font-mono-tabular mt-1.5 text-xl font-extrabold text-white leading-tight">
              {plan.suggestedMinutes}m
            </div>
            <div className="truncate text-[11px] text-neutral-500">
              {bookMetrics
                ? `${plan.needsRecoveryToday ? bookMetrics.recoveryPagesTarget : bookMetrics.dailyPagesTarget} págs.`
                : priorityCategory?.kind === 'projects'
                  ? 'Etapa ativa'
                  : 'Bloco focado'}
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-black/40 p-3.5">
            <div className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
              <Sparkles className="h-3.5 w-3.5 text-violet-300" />
              Pontuação
            </div>
            <div className="font-mono-tabular mt-1.5 text-2xl font-extrabold text-white">
              {scoreReport.totalScore}
              <span className="text-xs font-normal text-neutral-500">/100</span>
            </div>
            <div className="text-[11px] text-neutral-500">Registada</div>
          </div>
        </div>

        {/* Today's Concrete Goal Banner */}
        <div className="mt-4 rounded-2xl border border-white/10 bg-black/40 px-4 py-3.5">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
            <span>Meta do dia</span>
            <span>Sem hora fixa · Início manual</span>
          </div>
          <p className="mt-1.5 text-[15px] font-semibold text-white">{todayTarget.primary}</p>
          <p className="mt-0.5 text-[13px] leading-relaxed text-neutral-400">{todayTarget.secondary}</p>
        </div>

        {/* PRIMARY CTA: COMEÇAR — único botão roxo dominante do ecrã */}
        <div className="mt-6">
          {isThisSessionRunning ? (
            <button
              type="button"
              onClick={onOpenActiveSession}
              className="liquid-btn-primary flex w-full items-center justify-center gap-2.5 rounded-2xl px-6 py-4 text-base font-extrabold tracking-[0.08em] text-white cursor-pointer"
            >
              <Play className="h-5 w-5 fill-current" />
              <span>VOLTAR AO CRONÓMETRO</span>
            </button>
          ) : isOtherSessionRunning ? (
            <button
              type="button"
              onClick={onOpenActiveSession}
              className="flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-2xl border border-violet-400/40 bg-violet-600/15 px-6 py-4 text-sm font-bold text-violet-100 transition-colors hover:bg-violet-600/20 cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              <span>TERMINAR SESSÃO ATIVA PRIMEIRO</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onStartSession(priorityActivity)}
              className="liquid-btn-primary flex w-full items-center justify-center gap-2.5 rounded-2xl px-6 py-4 text-base font-extrabold tracking-[0.12em] text-white cursor-pointer"
            >
              <Play className="h-5 w-5 fill-current" />
              <span>COMEÇAR</span>
            </button>
          )}
        </div>

        {/* Secondary clean actions */}
        <div className="mt-3 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onOpenActivityDetail(priorityActivity.id)}
            className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-transparent py-2.5 text-[13px] font-semibold text-neutral-300 transition-colors hover:border-white/25 hover:text-white cursor-pointer"
          >
            <BookOpen className="h-4 w-4 text-neutral-400" />
            <span>Progresso, Sessões & Notas</span>
          </button>
        </div>
      </section>

      {/* CONTINUIDADE (últimos 3/7 dias) — secundária face à atividade atual */}
      {plan.isInFinalWindow && !nextQueued && (
        <section className="rounded-2xl border border-white/10 bg-neutral-950 p-4 opacity-95">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
              <CalendarClock className="h-3.5 w-3.5 text-neutral-400" />
              <span>
                Últimos {Math.max(0, plan.daysRemaining)} dias · Continuidade
              </span>
            </div>
            <h2 className="mt-1.5 text-sm font-semibold text-neutral-200">
              {priorityCategory?.kind === 'books'
                ? 'Qual será o próximo livro?'
                : `Qual será a próxima atividade em ${priorityCategory?.name ?? 'esta categoria'}?`}
            </h2>
            <p className="mt-0.5 text-[13px] leading-relaxed text-neutral-500">
              Define o próximo compromisso agora para evitar intervalos vazios quando concluíres este.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenNextActivityModal(priorityActivity.id)}
            className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] py-2.5 text-[13px] font-semibold text-neutral-100 transition-colors hover:bg-white/[0.09] active:scale-[0.99] cursor-pointer"
          >
            <span>
              {priorityCategory?.kind === 'books'
                ? 'Escolher próximo livro'
                : 'Definir próxima atividade'}
            </span>
            <ArrowRight className="h-4 w-4 text-neutral-400" />
          </button>
        </section>
      )}

      {/* PRÓXIMA ATIVIDADE — deliberadamente secundária: sem cartão de
          destaque, texto menor e atenuado, abaixo de um separador subtil */}
      <section className="border-t border-white/10 px-1 pt-4 opacity-90">
        <div className="mb-2.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FolderKanban className="h-3.5 w-3.5 text-neutral-500" />
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-neutral-500">
              Próxima atividade
            </h2>
          </div>
          {nextQueued && (
            <button
              type="button"
              onClick={() => onOpenNextActivityModal(priorityActivity.id)}
              className="min-h-11 inline-flex items-center px-2 text-xs font-semibold text-neutral-400 hover:text-white cursor-pointer"
            >
              Editar
            </button>
          )}
        </div>

        {readyQueuedFromCompleted && readyQueuedFromCompleted.queuedNext && (
          <div className="mb-2.5 rounded-xl border border-white/10 bg-neutral-950 px-3.5 py-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                  Continuidade pronta ·{' '}
                  {categoryMap.get(readyQueuedFromCompleted.categoryId)?.name ?? 'Categoria'}
                </span>
                <h3 className="mt-0.5 truncate text-sm font-semibold text-neutral-300">
                  {readyQueuedFromCompleted.queuedNext.title}
                </h3>
                <p className="mt-0.5 text-xs text-neutral-500">
                  Preparada após "{readyQueuedFromCompleted.title}" ·{' '}
                  {readyQueuedFromCompleted.queuedNext.dailyPlannedMinutes} min/dia
                </p>
              </div>
              <button
                type="button"
                onClick={() => onActivateQueuedNext(readyQueuedFromCompleted.id)}
                className="min-h-11 shrink-0 rounded-xl border border-white/15 bg-white/[0.06] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-white/10 active:scale-95 cursor-pointer"
              >
                Ativar
              </button>
            </div>
          </div>
        )}

        {nextQueued ? (
          <div className="rounded-xl border border-white/10 bg-neutral-950 px-3.5 py-3">
            <span className="block text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
              Em fila · {priorityCategory?.name}
            </span>
            <h3 className="mt-1 text-sm font-semibold text-neutral-200">{nextQueued.title}</h3>
            <p className="mt-0.5 text-xs text-neutral-500">
              {nextQueued.dailyPlannedMinutes} min/dia · Meta até{' '}
              {formatShortDatePt(nextQueued.targetEndDate)}
              {nextQueued.totalPages ? ` · ${nextQueued.totalPages} páginas` : ''}
              {nextQueued.totalUnits ? ` · ${nextQueued.totalUnits} ${nextQueued.unitLabel || 'unidades'}` : ''}
            </p>
          </div>
        ) : otherActiveActivities.length > 0 ? (
          <div className="space-y-2.5">
            {otherActiveActivities.slice(0, 2).map((other) => {
              const otherCat = categoryMap.get(other.categoryId);
              const otherStyle = ACCENT_STYLES[otherCat?.accent ?? 'violet'];
              const otherPlan = buildRecoveryPlan(
                other,
                otherCat,
                todayKey,
                settings.reminderWindowDays
              );
              const otherPct = getProgressPercentage(other, otherCat, todayKey);

              return (
                <div
                  key={other.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/8 bg-neutral-950 px-3.5 py-3 transition-colors hover:bg-neutral-900"
                >
                  <button
                    type="button"
                    onClick={() => onSelectPriority(other.id)}
                    className="min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`h-1.5 w-1.5 rounded-full ${otherStyle.dot}`} />
                      <span className="text-[11px] font-medium text-neutral-500">
                        {otherCat?.name}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-neutral-500">
                        · {otherPct}%
                      </span>
                      {otherPlan.state === 'fulfilled_today' || otherPlan.state === 'recovered_today' ? (
                        <span className="rounded bg-white/[0.08] px-1.5 py-0.5 text-[10px] font-semibold text-neutral-300">
                          Feito hoje
                        </span>
                      ) : otherPlan.needsRecoveryToday ? (
                        <span className="rounded bg-violet-600/20 px-1.5 py-0.5 text-[10px] font-semibold text-violet-200">
                          Recuperar
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-0.5 truncate text-sm font-semibold text-neutral-300">
                      {other.title}
                    </div>
                    <div className="text-xs text-neutral-500">
                      Meta: {otherPlan.suggestedAction}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectPriority(other.id);
                      if (!activeSession) onStartSession(other);
                    }}
                    aria-label={`Começar ${other.title}`}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/12 bg-white/[0.04] text-neutral-300 transition-colors hover:bg-white/[0.09] hover:text-white active:scale-95 cursor-pointer"
                  >
                    <Play className="h-4 w-4 fill-current" />
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="px-1 py-1">
            <p className="text-[13px] leading-relaxed text-neutral-500">
              Nenhum intervalo vazio: deixa já preparada a próxima atividade em{' '}
              <strong className="font-semibold text-neutral-300">{priorityCategory?.name}</strong> ou abre uma frente noutra
              categoria livre.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onOpenNextActivityModal(priorityActivity.id)}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] px-4 py-2.5 text-[13px] font-semibold text-neutral-200 hover:bg-white/[0.09] hover:text-white cursor-pointer"
              >
                <span>
                  {priorityCategory?.kind === 'books' ? '+ Próximo livro' : '+ Fila da categoria'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => onOpenCreateActivity()}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-white/10 bg-transparent px-4 py-2.5 text-[13px] font-semibold text-neutral-400 hover:bg-white/[0.05] hover:text-white cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Outra categoria</span>
              </button>
            </div>
          </div>
        )}

        {/* Quick link to inspect full categories or create if free slots remain */}
        <div className="mt-3 flex items-center justify-between border-t border-white/8 pt-3 text-xs text-neutral-500">
          <span>
            {activeActivities.length} de {categories.length} categorias com atividade ativa
          </span>
          <button
            type="button"
            onClick={onOpenCategoriesManager}
            className="inline-flex min-h-11 items-center gap-0.5 px-1 font-semibold text-neutral-300 hover:text-white cursor-pointer"
          >
            <span>Categorias</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </section>
    </main>
  );
};
