import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  AlertTriangle,
  BookOpen,
  Plus,
  Trash2,
  ShieldAlert,
  RotateCcw,
} from 'lucide-react';
import { ActiveSessionState, Activity, Category, Milestone } from '../types/m';
import { ACCENT_STYLES } from '../services/accentStyles';
import { formatDurationHuman, formatTimerClock, generateId } from '../services/dateUtils';
import { computeBookMetrics } from '../services/consistencyEngine';

export interface CompletedSessionPayload {
  rawElapsedSeconds: number;
  creditedMinutes: number;
  wasCapped: boolean;
  capReason?: string;
  progressAfter: number;
  progressUnitSummary: string;
  note: string;
  reflection: string;
  updatedBookPage?: number;
  updatedUnits?: number;
  updatedMilestones?: Milestone[];
}

interface SessionRunnerProps {
  activity: Activity;
  category: Category | undefined;
  activeSession: ActiveSessionState;
  maxSessionMinutes: number;
  minValidSessionSeconds: number;
  todayKey: string;
  onFinishSession: (payload: CompletedSessionPayload) => void;
  onDiscardSession: () => void;
}

export const SessionRunner: React.FC<SessionRunnerProps> = ({
  activity,
  category,
  activeSession,
  maxSessionMinutes,
  minValidSessionSeconds,
  todayKey,
  onFinishSession,
  onDiscardSession,
}) => {
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(() =>
    Math.max(0, Math.floor((Date.now() - activeSession.startedAtMs) / 1000))
  );
  const [stage, setStage] = useState<'running' | 'logging'>('running');

  // Anti-inflation adjustable credited minutes when timer exceeded safe cap
  const safeCeilingMinutes = useMemo(() => {
    const plannedBound = Math.max(60, Math.round(activeSession.plannedMinutes * 2.5));
    return Math.min(maxSessionMinutes, plannedBound);
  }, [activeSession.plannedMinutes, maxSessionMinutes]);

  const rawMinutes = Math.max(1, Math.round(elapsedSeconds / 60));
  const exceededSafeCeiling = elapsedSeconds > safeCeilingMinutes * 60;
  const exceededPlanned = elapsedSeconds > activeSession.plannedMinutes * 60;
  const isTooShort = elapsedSeconds < minValidSessionSeconds;

  const [manualCreditedMinutes, setManualCreditedMinutes] = useState<number>(
    Math.min(rawMinutes, safeCeilingMinutes)
  );

  // Concrete progress state adapted per category kind
  const kind = category?.kind;
  const bookMetrics = kind === 'books' ? computeBookMetrics(activity, todayKey) : null;
  const [newPage, setNewPage] = useState<number>(bookMetrics?.currentPage ?? 0);
  const [milestones, setMilestones] = useState<Milestone[]>(
    () => activity.meta.milestones?.map((m) => ({ ...m })) ?? []
  );
  const [newQuickMilestone, setNewQuickMilestone] = useState('');
  const [completedUnits, setCompletedUnits] = useState<number>(activity.meta.completedUnits ?? 0);

  const [note, setNote] = useState('');
  const [reflection, setReflection] = useState('');
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  // Live ticking interval (NO pause)
  useEffect(() => {
    if (stage !== 'running') return;
    const id = window.setInterval(() => {
      setElapsedSeconds(Math.max(0, Math.floor((Date.now() - activeSession.startedAtMs) / 1000)));
    }, 500);
    return () => window.clearInterval(id);
  }, [stage, activeSession.startedAtMs]);

  // Keep manualCreditedMinutes synced when transitioning to logging if not capped
  const handleGoToLogging = () => {
    setManualCreditedMinutes(Math.min(Math.max(1, Math.round(elapsedSeconds / 60)), safeCeilingMinutes));
    setStage('logging');
  };

  const accent = ACCENT_STYLES[category?.accent ?? 'violet'];
  const plannedSeconds = Math.max(60, activeSession.plannedMinutes * 60);
  const ratio = Math.min(1, elapsedSeconds / plannedSeconds);
  const ringRadius = 104;
  const circumference = 2 * Math.PI * ringRadius;
  const strokeDashoffset = circumference * (1 - ratio);

  const toggleMilestone = (id: string) => {
    setMilestones((prev) =>
      prev.map((m) =>
        m.id === id
          ? { ...m, completed: !m.completed, completedAt: !m.completed ? new Date().toISOString() : undefined }
          : m
      )
    );
  };

  const addQuickMilestone = () => {
    const trimmed = newQuickMilestone.trim();
    if (!trimmed) return;
    setMilestones((prev) => [
      ...prev,
      { id: generateId('ms'), title: trimmed, completed: true, completedAt: new Date().toISOString() },
    ]);
    setNewQuickMilestone('');
  };

  const handleSubmitLog = (e: React.FormEvent) => {
    e.preventDefault();

    const effectiveMinutes = exceededSafeCeiling
      ? Math.min(safeCeilingMinutes, Math.max(1, Math.round(manualCreditedMinutes)))
      : Math.max(1, Math.round(elapsedSeconds / 60));

    let progressAfter = 0;
    let progressUnitSummary = '';

    if (kind === 'books' && bookMetrics) {
      const clampedPage = Math.min(bookMetrics.totalPages, Math.max(bookMetrics.currentPage, Math.round(newPage)));
      const pagesRead = clampedPage - bookMetrics.currentPage;
      progressAfter = clampedPage;
      progressUnitSummary =
        pagesRead > 0
          ? `+${pagesRead} págs. (até pág. ${clampedPage})`
          : `Manteve-se na pág. ${clampedPage}`;
      onFinishSession({
        rawElapsedSeconds: elapsedSeconds,
        creditedMinutes: effectiveMinutes,
        wasCapped: exceededSafeCeiling,
        capReason: exceededSafeCeiling
          ? `Tempo ajustado para ${effectiveMinutes} min (proteção contra cronómetro esquecido ligado).`
          : undefined,
        progressAfter,
        progressUnitSummary,
        note: note.trim(),
        reflection: reflection.trim(),
        updatedBookPage: clampedPage,
      });
      return;
    }

    if (milestones.length > 0) {
      const done = milestones.filter((m) => m.completed).length;
      progressAfter = done;
      progressUnitSummary = `${done}/${milestones.length} etapas concluídas`;
      onFinishSession({
        rawElapsedSeconds: elapsedSeconds,
        creditedMinutes: effectiveMinutes,
        wasCapped: exceededSafeCeiling,
        capReason: exceededSafeCeiling
          ? `Tempo ajustado para ${effectiveMinutes} min (proteção contra cronómetro esquecido ligado).`
          : undefined,
        progressAfter,
        progressUnitSummary,
        note: note.trim(),
        reflection: reflection.trim(),
        updatedMilestones: milestones,
      });
      return;
    }

    if (activity.meta.totalUnits && activity.meta.totalUnits > 0) {
      const prevUnits = activity.meta.completedUnits ?? 0;
      const clampedUnits = Math.min(
        activity.meta.totalUnits,
        Math.max(prevUnits, Math.round(completedUnits))
      );
      const delta = clampedUnits - prevUnits;
      const unitName = activity.meta.unitLabel || (kind === 'bible' ? 'capítulos' : 'unidades');
      progressAfter = clampedUnits;
      progressUnitSummary =
        delta > 0
          ? `+${delta} ${unitName} (total: ${clampedUnits}/${activity.meta.totalUnits})`
          : `Sem avanço de ${unitName} (${clampedUnits}/${activity.meta.totalUnits})`;

      onFinishSession({
        rawElapsedSeconds: elapsedSeconds,
        creditedMinutes: effectiveMinutes,
        wasCapped: exceededSafeCeiling,
        capReason: exceededSafeCeiling
          ? `Tempo ajustado para ${effectiveMinutes} min (proteção contra cronómetro esquecido ligado).`
          : undefined,
        progressAfter,
        progressUnitSummary,
        note: note.trim(),
        reflection: reflection.trim(),
        updatedUnits: clampedUnits,
      });
      return;
    }

    // Fallback generic concrete progress
    progressAfter = activity.sessions.length + 1;
    progressUnitSummary = `Sessão #${progressAfter} registada`;
    onFinishSession({
      rawElapsedSeconds: elapsedSeconds,
      creditedMinutes: effectiveMinutes,
      wasCapped: exceededSafeCeiling,
      capReason: exceededSafeCeiling
        ? `Tempo ajustado para ${effectiveMinutes} min (proteção contra cronómetro esquecido ligado).`
        : undefined,
      progressAfter,
      progressUnitSummary,
      note: note.trim(),
      reflection: reflection.trim(),
    });
  };

  // STAGE 1: LIVE FOCUS CHRONOMETER (NO PAUSE!)
  if (stage === 'running') {
    return (
      <div className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-[#06050B]/95 backdrop-blur-2xl safe-top safe-bottom">
        <div className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-between px-5 py-6">
          {/* Header */}
          <div className="flex items-center justify-between">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${accent.pillBg} ${accent.pillBorder} ${accent.pillText}`}
            >
              <span className={`h-2 w-2 rounded-full ${accent.dot} animate-pulse`} />
              {category?.name ?? 'Sessão ativa'}
            </span>
            {activeSession.isRecoverySession && (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-200">
                <RotateCcw className="h-3 w-3" />
                Sessão de recuperação
              </span>
            )}
          </div>

          {/* Centerpiece Chronometer */}
          <div className="my-6 flex flex-col items-center text-center">
            <h1 className="max-w-xs text-xl font-extrabold tracking-tight text-white sm:text-2xl">
              {activity.title}
            </h1>
            <p className="mt-1 text-xs font-medium text-violet-300/75">
              Meta planeada: {formatDurationHuman(activeSession.plannedMinutes)} · Sem pausa
            </p>

            {/* Liquid Glass Progress Ring */}
            <div className="relative my-8 flex h-64 w-64 items-center justify-center">
              <div
                className="animate-pulse-ring absolute inset-4 rounded-full blur-2xl"
                style={{ background: accent.glow }}
              />
              <svg className="h-full w-full -rotate-90" viewBox="0 0 240 240">
                <circle
                  cx="120"
                  cy="120"
                  r={ringRadius}
                  fill="rgba(16, 12, 34, 0.65)"
                  stroke="rgba(196, 181, 253, 0.14)"
                  strokeWidth="8"
                />
                <circle
                  cx="120"
                  cy="120"
                  r={ringRadius}
                  fill="none"
                  stroke={exceededSafeCeiling ? '#F43F5E' : exceededPlanned ? '#F59E0B' : accent.hex}
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  className="transition-all duration-500"
                />
              </svg>

              <div className="absolute inset-0 flex flex-col items-center justify-center px-4">
                <div className="font-mono-tabular text-4xl font-extrabold tracking-tight text-white sm:text-[42px]">
                  {formatTimerClock(elapsedSeconds)}
                </div>
                <div className="mt-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-violet-200/70">
                  <Clock className="h-3 w-3" />
                  <span>
                    {exceededSafeCeiling
                      ? 'Limite excedido'
                      : exceededPlanned
                        ? 'Meta atingida'
                        : `${Math.round(ratio * 100)}% da meta`}
                  </span>
                </div>
              </div>
            </div>

            {/* Anti-Inflation Live Safeguard Notices */}
            {exceededSafeCeiling && (
              <div className="w-full rounded-2xl border border-rose-400/40 bg-rose-950/45 p-3.5 text-left text-xs text-rose-100">
                <div className="flex items-center gap-2 font-bold text-rose-200">
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                  <span>Proteção contra cronómetro esquecido</span>
                </div>
                <p className="mt-1 leading-relaxed text-rose-100/85">
                  Ultrapassaste o limite seguro de {safeCeilingMinutes} min. Termina a sessão agora — o
                  tempo creditado será limitado para evitar inflação artificial de resultados.
                </p>
              </div>
            )}

            {!exceededSafeCeiling && exceededPlanned && (
              <div className="w-full rounded-2xl border border-amber-400/35 bg-amber-950/35 p-3 text-left text-xs text-amber-100">
                Atingiste o tempo planeado ({activeSession.plannedMinutes} min). Podes terminar e
                registar o teu progresso concreto.
              </div>
            )}

            <p className="mt-4 max-w-xs text-[11px] leading-relaxed text-violet-300/60">
              O M não permite pausar sessões. Se precisares mesmo de parar sem concluir, termina ou
              descarta a sessão por engano.
            </p>
          </div>

          {/* Actions */}
          <div className="space-y-3">
            <button
              type="button"
              onClick={handleGoToLogging}
              className="liquid-btn-primary flex w-full items-center justify-center gap-2.5 rounded-2xl px-6 py-4 text-base font-extrabold tracking-wide text-white cursor-pointer"
            >
              <CheckCircle2 className="h-5 w-5" />
              <span>TERMINAR SESSÃO</span>
            </button>

            {!confirmDiscard ? (
              <button
                type="button"
                onClick={() => setConfirmDiscard(true)}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] py-2.5 text-xs font-medium text-violet-300/70 transition-colors hover:border-rose-400/30 hover:text-rose-200 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Iniciei por engano — descartar</span>
              </button>
            ) : (
              <div className="rounded-2xl border border-rose-400/35 bg-rose-950/40 p-3.5 text-center">
                <p className="text-xs text-rose-100">
                  Descartar esta sessão sem registar tempo nem progresso?
                </p>
                <div className="mt-2.5 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDiscard(false)}
                    className="flex-1 rounded-xl border border-white/15 bg-white/5 py-2 text-xs font-semibold text-white cursor-pointer"
                  >
                    Continuar sessão
                  </button>
                  <button
                    type="button"
                    onClick={onDiscardSession}
                    className="flex-1 rounded-xl bg-rose-600 py-2 text-xs font-bold text-white hover:bg-rose-500 cursor-pointer"
                  >
                    Sim, descartar
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // STAGE 2: LOG CONCRETE PROGRESS + NOTES & REFLECTION
  const pagesDelta = bookMetrics ? Math.max(0, newPage - bookMetrics.currentPage) : 0;
  const prevUnits = activity.meta.completedUnits ?? 0;
  const unitsDelta = Math.max(0, completedUnits - prevUnits);

  return (
    <div className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-[#06050B]/96 backdrop-blur-2xl safe-top safe-bottom">
      <form
        onSubmit={handleSubmitLog}
        className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-4 px-5 py-6"
      >
        <div>
          <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-violet-300">
            Registo de Sessão
          </span>
          <h1 className="mt-1 text-2xl font-extrabold text-white">{activity.title}</h1>
        </div>

        {/* Time Validation & Anti-Inflation Card */}
        <section className="liquid-glass rounded-3xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-violet-200/75">Tempo medido real</span>
            <span className="font-mono-tabular text-lg font-bold text-white">
              {formatTimerClock(elapsedSeconds)}
            </span>
          </div>

          {isTooShort && (
            <div className="mt-3 rounded-xl border border-amber-400/35 bg-amber-500/12 p-3 text-xs text-amber-100">
              <div className="flex items-center gap-1.5 font-bold text-amber-200">
                <AlertTriangle className="h-4 w-4" />
                <span>Sessão inferior a {minValidSessionSeconds}s</span>
              </div>
              <p className="mt-1 text-amber-100/80">
                Podes voltar atrás ou registar 1 min caso tenhas concluído uma verificação rápida real.
              </p>
            </div>
          )}

          {exceededSafeCeiling && (
            <div className="mt-3 rounded-xl border border-rose-400/40 bg-rose-950/45 p-3 text-xs text-rose-100">
              <div className="flex items-center gap-1.5 font-bold text-rose-200">
                <ShieldAlert className="h-4 w-4" />
                <span>Cronómetro ligado por esquecimento?</span>
              </div>
              <p className="mt-1 leading-relaxed text-rose-100/85">
                O tempo bruto ({rawMinutes} min) ultrapassa o limite seguro ({safeCeilingMinutes} min).
                Ajusta os minutos realmente executados (máximo {safeCeilingMinutes} min):
              </p>
              <div className="mt-2.5 flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={safeCeilingMinutes}
                  value={manualCreditedMinutes}
                  onChange={(e) =>
                    setManualCreditedMinutes(
                      Math.min(safeCeilingMinutes, Math.max(1, Number(e.target.value) || 1))
                    )
                  }
                  className="liquid-input font-mono-tabular w-24 rounded-xl px-3 py-2 text-sm font-bold text-white"
                />
                <span className="text-xs text-rose-200/80">min creditados (máx. {safeCeilingMinutes}m)</span>
              </div>
            </div>
          )}
        </section>

        {/* Concrete Progress Input tailored to Category */}
        <section className="liquid-glass rounded-3xl p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-violet-200">
            <BookOpen className="h-4 w-4 text-violet-300" />
            <span>Progresso concreto</span>
          </div>

          {kind === 'books' && bookMetrics ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-xl bg-white/[0.04] p-2.5">
                  <span className="text-violet-300/65">Página anterior</span>
                  <div className="font-mono-tabular mt-0.5 text-lg font-bold text-white">
                    {bookMetrics.currentPage}
                  </div>
                </div>
                <div className="rounded-xl bg-fuchsia-500/15 p-2.5 border border-fuchsia-400/25">
                  <span className="text-fuchsia-200/80">Páginas lidas agora</span>
                  <div className="font-mono-tabular mt-0.5 text-lg font-bold text-white">
                    +{pagesDelta}
                  </div>
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-violet-200/80">
                  Nova página atual (total: {bookMetrics.totalPages})
                </label>
                <input
                  type="number"
                  min={bookMetrics.currentPage}
                  max={bookMetrics.totalPages}
                  value={newPage}
                  onChange={(e) => setNewPage(Number(e.target.value))}
                  className="liquid-input font-mono-tabular w-full rounded-xl px-3.5 py-2.5 text-base font-bold text-white"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {[5, 10, 15, 25, bookMetrics.dailyPagesTarget].map((step, i) => {
                    if (!step || step <= 0) return null;
                    const target = Math.min(bookMetrics.totalPages, bookMetrics.currentPage + step);
                    return (
                      <button
                        key={`${step}_${i}`}
                        type="button"
                        onClick={() => setNewPage(target)}
                        className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-violet-200 hover:bg-violet-500/20 cursor-pointer"
                      >
                        +{step} (pág. {target})
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : milestones.length > 0 ? (
            <div className="space-y-2.5">
              <p className="text-xs text-violet-200/70">
                Marca as etapas que concluíste nesta sessão:
              </p>
              <div className="max-h-44 space-y-2 overflow-y-auto pr-1">
                {milestones.map((ms) => (
                  <button
                    key={ms.id}
                    type="button"
                    onClick={() => toggleMilestone(ms.id)}
                    className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left text-xs font-medium transition-all cursor-pointer ${
                      ms.completed
                        ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-100'
                        : 'border-white/10 bg-white/[0.03] text-violet-100/85 hover:bg-white/[0.06]'
                    }`}
                  >
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                        ms.completed
                          ? 'border-emerald-400 bg-emerald-500 text-black'
                          : 'border-violet-300/30'
                      }`}
                    >
                      {ms.completed && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                    </span>
                    <span className={ms.completed ? 'line-through opacity-80' : ''}>{ms.title}</span>
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newQuickMilestone}
                  onChange={(e) => setNewQuickMilestone(e.target.value)}
                  placeholder="Adicionar etapa concluída agora..."
                  className="liquid-input flex-1 rounded-xl px-3 py-2 text-xs text-white placeholder:text-violet-300/40"
                />
                <button
                  type="button"
                  onClick={addQuickMilestone}
                  className="rounded-xl border border-violet-300/25 bg-violet-500/20 px-3 py-2 text-xs font-bold text-white hover:bg-violet-500/35 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>
          ) : activity.meta.totalUnits ? (
            <div className="space-y-2.5">
              <label className="block text-xs font-semibold text-violet-200/80">
                {activity.meta.unitLabel
                  ? `Total de ${activity.meta.unitLabel} concluídas (de ${activity.meta.totalUnits})`
                  : `Unidades concluídas (de ${activity.meta.totalUnits})`}
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="number"
                  min={prevUnits}
                  max={activity.meta.totalUnits}
                  value={completedUnits}
                  onChange={(e) => setCompletedUnits(Number(e.target.value))}
                  className="liquid-input font-mono-tabular w-28 rounded-xl px-3.5 py-2.5 text-base font-bold text-white"
                />
                <span className="rounded-xl bg-violet-500/15 px-3 py-2 text-xs font-semibold text-violet-200">
                  +{unitsDelta} nesta sessão
                </span>
              </div>
            </div>
          ) : (
            <p className="text-xs text-violet-200/75">
              Descreve abaixo o resultado concreto entregue nesta sessão para manter o registo fiel.
            </p>
          )}
        </section>

        {/* Notes & Reflection (15% pillar) */}
        <section className="liquid-glass rounded-3xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-[0.12em] text-violet-200">
              Notas & Reflexão
            </span>
            <span className="text-[10px] font-medium text-sky-300/80">
              Pilar 15% · Hábito de registo
            </span>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-violet-200/75">
              O que executaste concretamente?
            </label>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ex.: Li o capítulo 4 e resumi os 3 princípios essenciais..."
              className="liquid-input w-full rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-violet-300/35"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-violet-200/75">
              Reflexão curta (opcional — o que melhorar amanhã?)
            </label>
            <textarea
              rows={2}
              value={reflection}
              onChange={(e) => setReflection(e.target.value)}
              placeholder="Ex.: Distraí-me nos primeiros 5 minutos, depois entrei em fluxo..."
              className="liquid-input w-full rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-violet-300/35"
            />
          </div>
        </section>

        {/* Submit / Back to timer */}
        <div className="mt-auto space-y-2.5 pt-2">
          <button
            type="submit"
            className="liquid-btn-primary flex w-full items-center justify-center gap-2 rounded-2xl px-6 py-4 text-base font-extrabold text-white cursor-pointer"
          >
            <CheckCircle2 className="h-5 w-5" />
            <span>GUARDAR SESSÃO & PROGRESSO</span>
          </button>
          <button
            type="button"
            onClick={() => setStage('running')}
            className="w-full rounded-xl py-2.5 text-xs font-semibold text-violet-300/75 hover:text-white cursor-pointer"
          >
            Voltar ao cronómetro
          </button>
        </div>
      </form>
    </div>
  );
};
