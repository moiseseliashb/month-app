import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Clock,
  Flame,
  History,
  Info,
  RotateCcw,
  Sparkles,
  TrendingUp,
  XCircle,
  Edit3,
  Check,
  ChevronRight,
} from 'lucide-react';
import { Activity, Category, MAppState } from '../types/m';
import { ACCENT_STYLES } from '../services/accentStyles';
import { computeStreakState, getProgressMetricSummary, getProgressPercentage } from '../services/consistencyEngine';
import { buildProfileSkills, evaluateAllCategoryScores, SCORE_DISCLAIMER } from '../services/scoringEngine';
import { formatDurationHuman, formatShortDatePt } from '../services/dateUtils';

interface ProfileViewProps {
  state: MAppState;
  todayKey: string;
  onBack: () => void;
  onUpdateProfileIdentity: (name: string, initials: string) => void;
  onOpenActivityDetail: (activityId: string) => void;
}

type HistoryFilter = 'all' | 'active' | 'completed' | 'cancelled';

export const ProfileView: React.FC<ProfileViewProps> = ({
  state,
  todayKey,
  onBack,
  onUpdateProfileIdentity,
  onOpenActivityDetail,
}) => {
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [editingIdentity, setEditingIdentity] = useState(false);
  const [draftName, setDraftName] = useState(state.settings.userName);
  const [draftInitials, setDraftInitials] = useState(state.settings.userInitials);

  const categoryMap = useMemo(
    () => new Map<string, Category>(state.categories.map((c) => [c.id, c])),
    [state.categories]
  );

  const categoryScores = useMemo(
    () => evaluateAllCategoryScores(state, todayKey),
    [state, todayKey]
  );

  const skills = useMemo(
    () => buildProfileSkills(state, todayKey),
    [state, todayKey]
  );

  // Aggregate real profile metrics strictly from stored user data
  const stats = useMemo(() => {
    let totalMinutes = 0;
    let totalSessions = 0;
    let maxHistoricalStreak = 0;
    let activeCurrentBestStreak = 0;
    let totalRecoveredDays = 0;
    let completedCount = 0;
    let cancelledCount = 0;

    for (const act of state.activities) {
      for (const s of act.sessions) {
        totalMinutes += s.creditedMinutes;
        totalSessions += 1;
      }
      const st = computeStreakState(act, todayKey);
      if (st.bestStreak > maxHistoricalStreak) maxHistoricalStreak = st.bestStreak;
      if (act.status === 'active' && st.currentStreak > activeCurrentBestStreak) {
        activeCurrentBestStreak = st.currentStreak;
      }
      totalRecoveredDays += st.recoveredDaysCount;
      if (act.status === 'completed') completedCount += 1;
      if (act.status === 'cancelled') cancelledCount += 1;
    }

    return {
      totalMinutes,
      totalSessions,
      maxHistoricalStreak,
      activeCurrentBestStreak,
      totalRecoveredDays,
      completedCount,
      cancelledCount,
    };
  }, [state.activities, todayKey]);

  const filteredHistory = useMemo(() => {
    return state.activities
      .filter((a) => {
        if (filter === 'all') return true;
        return a.status === filter;
      })
      .slice()
      .sort((a, b) => (b.createdAt > a.createdAt ? 1 : -1));
  }, [state.activities, filter]);

  const handleSaveIdentity = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = draftName.trim() || 'Compromisso Pessoal';
    const cleanInitials = (draftInitials.trim() || cleanName.slice(0, 2)).slice(0, 2).toUpperCase();
    onUpdateProfileIdentity(cleanName, cleanInitials);
    setEditingIdentity(false);
  };

  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-4 px-4 pb-12 pt-2 animate-enter">
      {/* Header Row */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.04] px-3.5 py-2 text-xs font-semibold text-violet-100 hover:bg-white/10 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Foco</span>
        </button>
        <span className="text-xs font-bold uppercase tracking-[0.16em] text-violet-300">Perfil</span>
      </div>

      {/* Identity Glass Hero */}
      <section className="liquid-glass-hero rounded-[28px] p-5">
        {!editingIdentity ? (
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-violet-300/45 bg-gradient-to-br from-violet-500/40 to-fuchsia-600/30 text-lg font-extrabold text-white shadow-[0_0_28px_rgba(139,92,246,0.45)]">
                {(state.settings.userInitials || 'M').toUpperCase()}
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-lg font-extrabold text-white">
                  {state.settings.userName}
                </h1>
                <p className="mt-0.5 text-xs text-violet-200/70">
                  {state.activities.length} compromissos registados · {stats.totalSessions} sessões reais
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setDraftName(state.settings.userName);
                setDraftInitials(state.settings.userInitials);
                setEditingIdentity(true);
              }}
              aria-label="Editar nome"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/[0.04] text-violet-200 hover:bg-white/10 cursor-pointer"
            >
              <Edit3 className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <form onSubmit={handleSaveIdentity} className="space-y-3">
            <div className="grid grid-cols-3 gap-2.5">
              <div className="col-span-2">
                <label className="mb-1 block text-[11px] font-semibold text-violet-200/80">Nome</label>
                <input
                  type="text"
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  className="liquid-input w-full rounded-xl px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-violet-200/80">Avatar (2)</label>
                <input
                  type="text"
                  maxLength={2}
                  value={draftInitials}
                  onChange={(e) => setDraftInitials(e.target.value.toUpperCase())}
                  className="liquid-input w-full rounded-xl px-3 py-2 text-center text-sm font-bold uppercase text-white"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingIdentity(false)}
                className="rounded-xl border border-white/15 px-3.5 py-1.5 text-xs font-semibold text-violet-200 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-xl bg-violet-500 px-4 py-1.5 text-xs font-bold text-white hover:bg-violet-400 cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" />
                Guardar
              </button>
            </div>
          </form>
        )}

        {/* Core Real Stats Grid */}
        <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-3">
            <Clock className="h-4 w-4 text-sky-400" />
            <div className="font-mono-tabular mt-1.5 text-lg font-bold text-white">
              {formatDurationHuman(stats.totalMinutes)}
            </div>
            <div className="text-[10px] text-violet-300/65">Tempo total</div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-3">
            <Flame className="h-4 w-4 text-amber-400" />
            <div className="font-mono-tabular mt-1.5 text-lg font-bold text-white">
              {stats.activeCurrentBestStreak}d
            </div>
            <div className="text-[10px] text-violet-300/65">Sequência atual</div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-3">
            <TrendingUp className="h-4 w-4 text-violet-400" />
            <div className="font-mono-tabular mt-1.5 text-lg font-bold text-white">
              {stats.maxHistoricalStreak}d
            </div>
            <div className="text-[10px] text-violet-300/65">Melhor sequência</div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-3">
            <RotateCcw className="h-4 w-4 text-emerald-400" />
            <div className="font-mono-tabular mt-1.5 text-lg font-bold text-white">
              {stats.totalRecoveredDays}
            </div>
            <div className="text-[10px] text-violet-300/65">Dias recuperados</div>
          </div>
        </div>

        {/* Completed vs Cancelled Honesty Strip */}
        <div className="mt-3 flex items-center justify-between rounded-xl border border-white/8 bg-black/25 px-3.5 py-2 text-[11px]">
          <span className="inline-flex items-center gap-1.5 text-emerald-200">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
            Concluídas: <strong>{stats.completedCount}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5 text-rose-200">
            <XCircle className="h-3.5 w-3.5 text-rose-400" />
            Canceladas: <strong>{stats.cancelledCount}</strong>
          </span>
        </div>
      </section>

      {/* COMPETÊNCIAS & ÁREAS DESENVOLVIDAS (Calculated from real data) */}
      <section className="liquid-glass rounded-[24px] p-5 space-y-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Award className="h-4 w-4 text-violet-300" />
            <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-violet-200">
              Competências & Áreas Desenvolvidas
            </h2>
          </div>
        </div>

        {skills.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/12 bg-white/[0.02] p-4 text-center text-xs text-violet-300/65">
            As tuas competências (ex.: <strong>Leitor Implacável</strong>, <strong>Bom em chás</strong>)
            são calculadas automaticamente assim que registares atividades e sessões reais.
          </div>
        ) : (
          <div className="space-y-3">
            {skills.map((skill) => {
              const style = ACCENT_STYLES[skill.accent];
              return (
                <div
                  key={skill.id}
                  className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="font-bold text-sm text-white">{skill.label}</div>
                    <div className="font-mono-tabular text-sm font-extrabold text-violet-200">
                      {skill.percent}%
                    </div>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className={`h-full rounded-full bg-gradient-to-r ${style.barGradient}`}
                      style={{ width: `${Math.max(skill.percent > 0 ? 4 : 0, skill.percent)}%` }}
                    />
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-violet-300/65">
                    <span>{skill.categoryName}</span>
                    <span>{skill.evidenceText}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="flex items-start gap-2 rounded-xl bg-black/30 p-2.5 text-[10px] leading-relaxed text-violet-300/70">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-300" />
          <span>{SCORE_DISCLAIMER}</span>
        </div>
      </section>

      {/* CATEGORY SCORES (0–100) */}
      <section className="liquid-glass rounded-[24px] p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-fuchsia-300" />
          <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-violet-200">
            Pontuação por Categoria (0–100)
          </h2>
        </div>

        <div className="space-y-2.5">
          {categoryScores.map((catReport) => {
            const style = ACCENT_STYLES[catReport.accent];
            const topDriver = catReport.drivers[0];
            return (
              <div
                key={catReport.categoryId}
                className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${style.dot}`} />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-white">
                        {catReport.categoryName}
                      </div>
                      <div className="truncate text-[11px] text-violet-300/65">
                        {catReport.activeActivityTitle
                          ? catReport.activeActivityTitle
                          : catReport.totalActivitiesCount > 0
                            ? `${catReport.totalActivitiesCount} no histórico`
                            : 'Sem atividade'}
                      </div>
                    </div>
                  </div>
                  <div className="font-mono-tabular shrink-0 text-base font-extrabold text-white">
                    {catReport.score}
                    <span className="text-[11px] font-normal text-violet-300/60">/100</span>
                  </div>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r ${style.barGradient}`}
                    style={{ width: `${catReport.score}%` }}
                  />
                </div>
                {topDriver && (
                  <p className="mt-1.5 text-[11px] text-violet-200/70">{topDriver.text}</p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* HISTÓRICO DE ATIVIDADES (Ativas, Concluídas, Canceladas) */}
      <section className="liquid-glass rounded-[24px] p-5 space-y-3.5">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-sky-300" />
          <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-violet-200">
            Histórico de Atividades
          </h2>
        </div>

        {/* Filter Pills */}
        <div className="grid grid-cols-4 gap-1.5 rounded-2xl bg-black/30 p-1">
          {(
            [
              ['all', 'Todas'],
              ['active', 'Ativas'],
              ['completed', 'Concluídas'],
              ['cancelled', 'Canceladas'],
            ] as Array<[HistoryFilter, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`rounded-xl py-1.5 text-[11px] font-semibold transition-all cursor-pointer ${
                filter === key
                  ? 'bg-violet-500/35 text-white border border-violet-300/35'
                  : 'text-violet-300/65 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {filteredHistory.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.02] p-4 text-center text-xs text-violet-300/60">
            Nenhuma atividade nesta secção ainda.
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredHistory.map((act: Activity) => {
              const cat = categoryMap.get(act.categoryId);
              const style = ACCENT_STYLES[cat?.accent ?? 'violet'];
              const pct = getProgressPercentage(act, cat, todayKey);
              const metric = getProgressMetricSummary(act, cat);
              const st = computeStreakState(act, todayKey);
              const mins = act.sessions.reduce((s, x) => s + x.creditedMinutes, 0);

              return (
                <button
                  key={act.id}
                  type="button"
                  onClick={() => onOpenActivityDetail(act.id)}
                  className="flex w-full items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3.5 text-left transition-colors hover:border-violet-300/30 hover:bg-white/[0.06] cursor-pointer"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`h-2 w-2 rounded-full ${style.dot}`} />
                      <span className="text-[11px] font-semibold text-violet-300/80">
                        {cat?.name ?? 'Categoria'}
                      </span>
                      {act.status === 'completed' && (
                        <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                          Concluída
                        </span>
                      )}
                      {act.status === 'cancelled' && (
                        <span className="rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-200">
                          Cancelada
                        </span>
                      )}
                      {act.status === 'active' && (
                        <span className="rounded-full bg-violet-500/20 px-2 py-0.5 text-[10px] font-bold text-violet-200">
                          Ativa · {pct}%
                        </span>
                      )}
                    </div>
                    <div className="mt-1 truncate text-sm font-bold text-white">{act.title}</div>
                    <div className="mt-0.5 text-[11px] text-violet-300/65">
                      {metric} · {formatDurationHuman(mins)} · Recorde {Math.max(act.bestStreak, st.bestStreak)}d ·{' '}
                      {formatShortDatePt(act.createdAt.slice(0, 10))}
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-violet-300/50" />
                </button>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
};
