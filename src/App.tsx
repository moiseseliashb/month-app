import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ActiveSessionState,
  AppSettings,
  MAppState,
  Milestone,
  NextActivityDraft,
  SessionRecord,
} from './types/m';
import {
  createInitialState,
  loadAppState,
  saveAppState,
  restoreAppStateFromIndexedDB,
} from './services/storage';
import {
  generateId,
  toDateKey,
} from './services/dateUtils';
import { computeStreakState, getProgressPercentage } from './services/consistencyEngine';
import {
  sanitizeDailyAvailableMinutes,
  sanitizeDailyPlannedMinutes,
} from './services/dailyMinutes';
import {
  playMilestoneSound,
  playSessionCompleteSound,
  playSessionStartSound,
} from './services/notifications';
import { LiquidBackground } from './components/LiquidBackground';
import { TopBar } from './components/TopBar';
import { HomeView } from './components/HomeView';
import { ProfileView } from './components/ProfileView';
import { SessionRunner, CompletedSessionPayload } from './components/SessionRunner';
import { ActivityFormModal, CreateActivityPayload } from './components/ActivityFormModal';
import { ActivityDetailModal } from './components/ActivityDetailModal';
import { NextActivityPromptModal } from './components/NextActivityPromptModal';
import { CategoriesManagerModal, CreateCategoryPayload } from './components/CategoriesManagerModal';
import { SettingsModal } from './components/SettingsModal';
import { InstallAndroidModal } from './components/InstallAndroidModal';
import { MenuDrawer } from './components/MenuDrawer';
import { ToastBanner, ToastMessage } from './components/ToastBanner';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export default function App() {
  const [state, setState] = useState<MAppState>(() => loadAppState());
  const [storageReady, setStorageReady] = useState(false);
  const [todayKey, setTodayKey] = useState<string>(() => toDateKey());
  const [page, setPage] = useState<'home' | 'profile'>('home');
  const [selectedPriorityId, setSelectedPriorityId] = useState<string | null>(null);

  // Modals & Drawers
  const [menuOpen, setMenuOpen] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createPreselectedCategoryId, setCreatePreselectedCategoryId] = useState<string | undefined>(
    undefined
  );
  const [detailActivityId, setDetailActivityId] = useState<string | null>(null);
  const [nextPromptActivityId, setNextPromptActivityId] = useState<string | null>(null);
  const [categoriesModalOpen, setCategoriesModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [installModalOpen, setInstallModalOpen] = useState(false);

  // PWA & Connectivity
  const [deferredInstallPrompt, setDeferredInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(display-mode: standalone)').matches ||
        Boolean((window.navigator as unknown as { standalone?: boolean }).standalone)
      : false
  );
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  // Toast feedback
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback(
    (text: string, tone: ToastMessage['tone'] = 'info') => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      setToast({ id: generateId('toast'), text, tone });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 3600);
    },
    []
  );

  // Restore the independent IndexedDB copy before the first write can replace it.
  useEffect(() => {
    let cancelled = false;
    void restoreAppStateFromIndexedDB().then((restored) => {
      if (cancelled) return;
      if (restored) setState(restored);
      setStorageReady(true);
    });
    return () => { cancelled = true; };
  }, []);

  // Keep a synchronous local copy and an independent IndexedDB snapshot.
  useEffect(() => {
    if (storageReady) saveAppState(state);
  }, [state, storageReady]);

  // Keep todayKey fresh across midnight
  useEffect(() => {
    const id = window.setInterval(() => {
      const nowKey = toDateKey();
      setTodayKey((prev) => (prev !== nowKey ? nowKey : prev));
    }, 30_000);
    return () => window.clearInterval(id);
  }, []);

  // PWA install prompt & connectivity listeners
  useEffect(() => {
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const handleAppInstalled = () => {
      setDeferredInstallPrompt(null);
      setIsStandalone(true);
      showToast('Aplicação M instalada com sucesso no dispositivo.', 'success');
    };
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [showToast]);

  const handleTriggerInstall = useCallback(async () => {
    if (!deferredInstallPrompt) {
      setInstallModalOpen(true);
      return;
    }
    try {
      await deferredInstallPrompt.prompt();
      const choice = await deferredInstallPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setDeferredInstallPrompt(null);
      }
    } catch {
      setInstallModalOpen(true);
    }
  }, [deferredInstallPrompt]);

  // Derived collections
  const activeActivities = useMemo(
    () => state.activities.filter((a) => a.status === 'active'),
    [state.activities]
  );

  const activeSessionActivity = useMemo(() => {
    if (!state.activeSession) return undefined;
    return state.activities.find((a) => a.id === state.activeSession?.activityId);
  }, [state.activeSession, state.activities]);

  const detailActivity = useMemo(() => {
    if (!detailActivityId) return undefined;
    return state.activities.find((a) => a.id === detailActivityId);
  }, [detailActivityId, state.activities]);

  const nextPromptActivity = useMemo(() => {
    if (!nextPromptActivityId) return undefined;
    return state.activities.find((a) => a.id === nextPromptActivityId);
  }, [nextPromptActivityId, state.activities]);

  // ACTIONS — Strictly enforcing M domain rules

  const handleOpenCreateActivity = (preselectedCategoryId?: string) => {
    setCreatePreselectedCategoryId(preselectedCategoryId);
    setCreateModalOpen(true);
  };

  const handleCreateActivity = (payload: CreateActivityPayload) => {
    // Enforce 1 active activity per category
    const alreadyActive = state.activities.some(
      (a) => a.status === 'active' && a.categoryId === payload.categoryId
    );
    if (alreadyActive) {
      showToast('Só pode existir uma atividade ativa por categoria.', 'warning');
      return;
    }

    const newActivity: Activity = {
      id: generateId('act'),
      categoryId: payload.categoryId,
      title: payload.title,
      status: 'active',
      createdAt: new Date().toISOString(),
      startDate: todayKey,
      targetEndDate: payload.targetEndDate,
      dailyPlannedMinutes: sanitizeDailyPlannedMinutes(payload.dailyPlannedMinutes),
      meta: payload.meta,
      sessions: [],
      dailyLogs: {},
      bestStreak: 0,
      brokenStreaksCount: 0,
    };

    setState((prev) => ({
      ...prev,
      activities: [...prev.activities, newActivity],
    }));
    setSelectedPriorityId(newActivity.id);
    setCreateModalOpen(false);
    setPage('home');
    playSessionStartSound(state.settings.soundEnabled);
    showToast(`Compromisso ativado: "${newActivity.title}".`, 'success');
  };

  const handleStartSession = (activity: Activity) => {
    if (state.activeSession) {
      showToast('Já existe uma sessão ativa. Termina-a antes de iniciar outra.', 'warning');
      return;
    }
    if (activity.status !== 'active') return;

    const streak = computeStreakState(activity, todayKey);
    const isRecoverySession = streak.needsRecoveryToday;

    const session: ActiveSessionState = {
      activityId: activity.id,
      startedAtMs: Date.now(),
      startedAtIso: new Date().toISOString(),
      plannedMinutes: activity.dailyPlannedMinutes,
      isRecoverySession,
    };

    setState((prev) => ({
      ...prev,
      activeSession: session,
    }));
    playSessionStartSound(state.settings.soundEnabled);
  };

  const handleDiscardSession = () => {
    setState((prev) => ({
      ...prev,
      activeSession: null,
    }));
    showToast('Sessão descartada sem alterar progresso nem histórico.', 'info');
  };

  const handleFinishSession = (payload: CompletedSessionPayload) => {
    const session = state.activeSession;
    if (!session) return;

    const targetActivity = state.activities.find((a) => a.id === session.activityId);
    if (!targetActivity) {
      setState((prev) => ({ ...prev, activeSession: null }));
      return;
    }

    const cat = state.categories.find((c) => c.id === targetActivity.categoryId);
    const streakBefore = computeStreakState(targetActivity, todayKey);
    const isRecoveryDay = streakBefore.needsRecoveryToday;

    const progressBefore =
      cat?.kind === 'books'
        ? targetActivity.meta.currentPage ?? 0
        : targetActivity.meta.milestones
          ? targetActivity.meta.milestones.filter((m) => m.completed).length
          : targetActivity.meta.completedUnits ?? 0;

    const record: SessionRecord = {
      id: generateId('sess'),
      activityId: targetActivity.id,
      dateKey: todayKey,
      startedAt: session.startedAtIso,
      endedAt: new Date().toISOString(),
      rawElapsedSeconds: payload.rawElapsedSeconds,
      creditedMinutes: payload.creditedMinutes,
      wasCapped: payload.wasCapped,
      capReason: payload.capReason,
      isRecoveryDay,
      progressBefore,
      progressAfter: payload.progressAfter,
      progressUnitSummary: payload.progressUnitSummary,
      note: payload.note,
      reflection: payload.reflection,
    };

    setState((prev) => {
      const updatedActivities = prev.activities.map((act) => {
        if (act.id !== targetActivity.id) return act;

        const prevTodayLog = act.dailyLogs[todayKey];
        const updatedDailyLog = {
          dateKey: todayKey,
          status: (prevTodayLog?.status === 'recovered' || isRecoveryDay
            ? 'recovered'
            : 'fulfilled') as 'fulfilled' | 'recovered',
          minutesExecuted: (prevTodayLog?.minutesExecuted ?? 0) + payload.creditedMinutes,
          sessionsCount: (prevTodayLog?.sessionsCount ?? 0) + 1,
        };

        const nextMeta = {
          ...act.meta,
          ...(payload.updatedBookPage !== undefined ? { currentPage: payload.updatedBookPage } : {}),
          ...(payload.updatedUnits !== undefined ? { completedUnits: payload.updatedUnits } : {}),
          ...(payload.updatedMilestones !== undefined ? { milestones: payload.updatedMilestones } : {}),
        };

        const nextSessions = [...act.sessions, record];
        const updatedAct: Activity = {
          ...act,
          meta: nextMeta,
          sessions: nextSessions,
          dailyLogs: {
            ...act.dailyLogs,
            [todayKey]: updatedDailyLog,
          },
        };

        const afterStreak = computeStreakState(updatedAct, todayKey);
        updatedAct.bestStreak = Math.max(act.bestStreak, afterStreak.bestStreak);

        // Auto-complete if concrete measurable target reached 100%!
        const pct = getProgressPercentage(updatedAct, cat, todayKey);
        if (pct >= 100) {
          updatedAct.status = 'completed';
          updatedAct.completedAt = new Date().toISOString();
        }

        return updatedAct;
      });

      return {
        ...prev,
        activities: updatedActivities,
        activeSession: null,
      };
    });

    const updatedCheck = (() => {
      const simulated: Activity = {
        ...targetActivity,
        meta: {
          ...targetActivity.meta,
          ...(payload.updatedBookPage !== undefined ? { currentPage: payload.updatedBookPage } : {}),
          ...(payload.updatedUnits !== undefined ? { completedUnits: payload.updatedUnits } : {}),
          ...(payload.updatedMilestones !== undefined ? { milestones: payload.updatedMilestones } : {}),
        },
      };
      return getProgressPercentage(simulated, cat, todayKey);
    })();

    if (updatedCheck >= 100) {
      playMilestoneSound(state.settings.soundEnabled);
      showToast(
        `Compromisso "${targetActivity.title}" atingiu 100% e foi concluído!`,
        'success'
      );
    } else if (isRecoveryDay) {
      playSessionCompleteSound(state.settings.soundEnabled);
      showToast('Dia recuperado registado! A tua sequência foi preservada.', 'recovery');
    } else {
      playSessionCompleteSound(state.settings.soundEnabled);
      showToast(
        `Sessão concluída (${payload.creditedMinutes} min reais) e progresso guardado.`,
        'success'
      );
    }
  };

  const handleUpdateProgress = (
    activityId: string,
    patch: { currentPage?: number; completedUnits?: number; milestones?: Milestone[] }
  ) => {
    setState((prev) => ({
      ...prev,
      activities: prev.activities.map((act) => {
        if (act.id !== activityId) return act;
        const updated: Activity = {
          ...act,
          meta: {
            ...act.meta,
            ...(patch.currentPage !== undefined ? { currentPage: patch.currentPage } : {}),
            ...(patch.completedUnits !== undefined ? { completedUnits: patch.completedUnits } : {}),
            ...(patch.milestones !== undefined ? { milestones: patch.milestones } : {}),
          },
        };
        const cat = prev.categories.find((c) => c.id === act.categoryId);
        if (getProgressPercentage(updated, cat, todayKey) >= 100) {
          playMilestoneSound(prev.settings.soundEnabled);
          showToast('Progresso atingiu 100%! Podes concluir oficialmente a atividade.', 'success');
        }
        return updated;
      }),
    }));
  };

  const handleCompleteActivity = (activityId: string) => {
    const act = state.activities.find((a) => a.id === activityId);
    setState((prev) => ({
      ...prev,
      activities: prev.activities.map((item) => {
        if (item.id !== activityId) return item;
        const cat = prev.categories.find((c) => c.id === item.categoryId);
        const updatedMeta = { ...item.meta };
        if (cat?.kind === 'books' && updatedMeta.totalPages) {
          updatedMeta.currentPage = updatedMeta.totalPages;
        } else if (updatedMeta.milestones) {
          updatedMeta.milestones = updatedMeta.milestones.map((m) => ({ ...m, completed: true }));
        } else if (updatedMeta.totalUnits) {
          updatedMeta.completedUnits = updatedMeta.totalUnits;
        }
        return {
          ...item,
          meta: updatedMeta,
          status: 'completed',
          completedAt: new Date().toISOString(),
        };
      }),
      activeSession:
        prev.activeSession?.activityId === activityId ? null : prev.activeSession,
    }));
    playMilestoneSound(state.settings.soundEnabled);
    showToast(
      act?.queuedNext
        ? `Atividade concluída! Próxima preparada: "${act.queuedNext.title}".`
        : 'Atividade concluída e arquivada no histórico.',
      'success'
    );
  };

  const handleCancelActivity = (activityId: string, reason: string) => {
    setState((prev) => ({
      ...prev,
      activities: prev.activities.map((item) => {
        if (item.id !== activityId) return item;
        return {
          ...item,
          status: 'cancelled',
          cancelledAt: new Date().toISOString(),
          cancelReason: reason || undefined,
        };
      }),
      activeSession:
        prev.activeSession?.activityId === activityId ? null : prev.activeSession,
    }));
    showToast(
      'Atividade cancelada. Permanece no histórico e a categoria ficou livre.',
      'warning'
    );
  };

  const handleSaveNextDraft = (activityId: string, draft: NextActivityDraft | undefined) => {
    const safeDraft = draft
      ? { ...draft, dailyPlannedMinutes: sanitizeDailyPlannedMinutes(draft.dailyPlannedMinutes) }
      : undefined;
    setState((prev) => ({
      ...prev,
      activities: prev.activities.map((item) =>
        item.id === activityId ? { ...item, queuedNext: safeDraft } : item
      ),
    }));
    showToast(
      draft
        ? `Próxima atividade preparada: "${draft.title}".`
        : 'Fila da próxima atividade removida.',
      'info'
    );
  };

  const handleActivateQueuedNext = (finishedActivityId: string) => {
    const finished = state.activities.find((a) => a.id === finishedActivityId);
    if (!finished?.queuedNext) return;
    const occupied = state.activities.some(
      (a) => a.status === 'active' && a.categoryId === finished.categoryId
    );
    if (occupied) {
      showToast('Esta categoria já tem uma atividade ativa.', 'warning');
      return;
    }

    const q = finished.queuedNext;
    const nextAct: Activity = {
      id: generateId('act'),
      categoryId: finished.categoryId,
      title: q.title,
      status: 'active',
      createdAt: new Date().toISOString(),
      startDate: todayKey,
      targetEndDate: q.targetEndDate,
      dailyPlannedMinutes: sanitizeDailyPlannedMinutes(q.dailyPlannedMinutes),
      meta: {
        totalPages: q.totalPages,
        currentPage: q.totalPages ? 0 : undefined,
        totalUnits: q.totalUnits,
        completedUnits: q.totalUnits ? 0 : undefined,
        unitLabel: q.unitLabel,
      },
      sessions: [],
      dailyLogs: {},
      bestStreak: 0,
      brokenStreaksCount: 0,
    };

    setState((prev) => ({
      ...prev,
      activities: [...prev.activities, nextAct],
    }));
    setSelectedPriorityId(nextAct.id);
    setDetailActivityId(null);
    setPage('home');
    playSessionStartSound(state.settings.soundEnabled);
    showToast(`Novo compromisso ativado sem intervalo: "${nextAct.title}".`, 'success');
  };

  const handleReorderCategories = (orderedIds: string[]) => {
    setState((prev) => ({
      ...prev,
      categories: prev.categories.map((c) => {
        const idx = orderedIds.indexOf(c.id);
        return idx === -1 ? c : { ...c, priority: idx + 1 };
      }),
    }));
  };

  const handleCreateCategory = (payload: CreateCategoryPayload) => {
    setState((prev) => ({
      ...prev,
      categories: [
        ...prev.categories,
        {
          id: generateId('cat'),
          name: payload.name,
          kind: payload.kind,
          accent: payload.accent,
          priority: prev.categories.length + 1,
          description: payload.description,
          skillLabel: payload.skillLabel,
        },
      ],
    }));
    showToast(`Categoria "${payload.name}" criada.`, 'success');
  };

  const handleDeleteCategory = (categoryId: string) => {
    setState((prev) => ({
      ...prev,
      categories: prev.categories.filter((c) => c.id !== categoryId),
    }));
  };

  const handleUpdateSettings = (patch: Partial<AppSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...patch,
        // Correção do bug dos minutos diários: 0/negativos/NaN nunca
        // entram no estado — são sempre substituídos por um valor válido.
        ...(patch.dailyAvailableMinutes !== undefined
          ? {
              dailyAvailableMinutes: sanitizeDailyAvailableMinutes(
                patch.dailyAvailableMinutes,
                prev.settings.dailyAvailableMinutes
              ),
            }
          : {}),
      },
    }));
  };

  const handleResetAllData = () => {
    const fresh = createInitialState();
    setState(fresh);
    setSelectedPriorityId(null);
    setDetailActivityId(null);
    setPage('home');
    showToast('Todos os dados locais foram reiniciados.', 'info');
  };

  return (
    <div className="relative flex min-h-screen flex-col bg-black text-neutral-50">
      <LiquidBackground />

      <TopBar
        userInitials={state.settings.userInitials}
        userName={state.settings.userName}
        dailyAvailableMinutes={state.settings.dailyAvailableMinutes}
        activePage={page}
        activeSessionRunning={Boolean(state.activeSession)}
        onOpenProfile={() => setPage((p) => (p === 'profile' ? 'home' : 'profile'))}
        onGoHome={() => setPage('home')}
        onOpenMenu={() => setMenuOpen(true)}
      />

      {page === 'home' ? (
        <HomeView
          categories={state.categories}
          activities={state.activities}
          activeSession={state.activeSession}
          settings={state.settings}
          todayKey={todayKey}
          priorityActivityId={selectedPriorityId}
          onSelectPriority={(id) => setSelectedPriorityId(id)}
          onStartSession={handleStartSession}
          onOpenActiveSession={() => {}}
          onOpenCreateActivity={handleOpenCreateActivity}
          onOpenActivityDetail={(id) => setDetailActivityId(id)}
          onOpenNextActivityModal={(id) => setNextPromptActivityId(id)}
          onOpenCategoriesManager={() => setCategoriesModalOpen(true)}
          onActivateQueuedNext={handleActivateQueuedNext}
        />
      ) : (
        <ProfileView
          state={state}
          todayKey={todayKey}
          onBack={() => setPage('home')}
          onUpdateProfileIdentity={(userName, userInitials) =>
            handleUpdateSettings({ userName, userInitials })
          }
          onOpenActivityDetail={(id) => setDetailActivityId(id)}
        />
      )}

      {/* Active Session Focus Chronometer Overlay (No Pause!) */}
      {state.activeSession && activeSessionActivity && (
        <SessionRunner
          activity={activeSessionActivity}
          category={state.categories.find((c) => c.id === activeSessionActivity.categoryId)}
          activeSession={state.activeSession}
          maxSessionMinutes={state.settings.maxSessionMinutes}
          minValidSessionSeconds={state.settings.minValidSessionSeconds}
          todayKey={todayKey}
          onFinishSession={handleFinishSession}
          onDiscardSession={handleDiscardSession}
        />
      )}

      {/* Create Activity Modal */}
      {createModalOpen && (
        <ActivityFormModal
          categories={state.categories}
          activities={state.activities}
          dailyAvailableMinutes={state.settings.dailyAvailableMinutes}
          todayKey={todayKey}
          preselectedCategoryId={createPreselectedCategoryId}
          onClose={() => setCreateModalOpen(false)}
          onCreate={handleCreateActivity}
        />
      )}

      {/* Activity Detail & Sessions & Cancel Modal */}
      {detailActivity && (
        <ActivityDetailModal
          activity={detailActivity}
          category={state.categories.find((c) => c.id === detailActivity.categoryId)}
          settings={state.settings}
          todayKey={todayKey}
          hasActiveSession={Boolean(state.activeSession)}
          onClose={() => setDetailActivityId(null)}
          onStartSession={handleStartSession}
          onUpdateProgress={handleUpdateProgress}
          onCompleteActivity={handleCompleteActivity}
          onCancelActivity={handleCancelActivity}
          onOpenNextActivityModal={(id) => setNextPromptActivityId(id)}
          onActivateQueuedNext={handleActivateQueuedNext}
        />
      )}

      {/* Next Activity (Last 3/7 Days or Queue) Modal */}
      {nextPromptActivity && (
        <NextActivityPromptModal
          activity={nextPromptActivity}
          category={state.categories.find((c) => c.id === nextPromptActivity.categoryId)}
          todayKey={todayKey}
          onClose={() => setNextPromptActivityId(null)}
          onSaveDraft={handleSaveNextDraft}
        />
      )}

      {/* Categories & Priority Manager Modal */}
      {categoriesModalOpen && (
        <CategoriesManagerModal
          categories={state.categories}
          activities={state.activities}
          onClose={() => setCategoriesModalOpen(false)}
          onReorderCategories={handleReorderCategories}
          onCreateCategory={handleCreateCategory}
          onDeleteCategory={handleDeleteCategory}
        />
      )}

      {/* Settings Modal */}
      {settingsModalOpen && (
        <SettingsModal
          state={state}
          canPromptInstall={Boolean(deferredInstallPrompt)}
          isStandalone={isStandalone}
          onClose={() => setSettingsModalOpen(false)}
          onUpdateSettings={handleUpdateSettings}
          onImportState={(imported) => {
            setState(imported);
            showToast('Backup restaurado com sucesso.', 'success');
          }}
          onResetAllData={handleResetAllData}
          onOpenInstallGuide={() => setInstallModalOpen(true)}
        />
      )}

      {/* Android PWA Install Guide Modal */}
      {installModalOpen && (
        <InstallAndroidModal
          canPromptInstall={Boolean(deferredInstallPrompt)}
          isStandalone={isStandalone}
          isOnline={isOnline}
          onTriggerInstall={handleTriggerInstall}
          onClose={() => setInstallModalOpen(false)}
        />
      )}

      {/* Three-Bar Menu Drawer */}
      {menuOpen && (
        <MenuDrawer
          categories={state.categories}
          activeActivities={activeActivities}
          settings={state.settings}
          todayKey={todayKey}
          isOnline={isOnline}
          isStandalone={isStandalone}
          onClose={() => setMenuOpen(false)}
          onGoHome={() => setPage('home')}
          onOpenProfile={() => setPage('profile')}
          onSelectActivity={(id) => setSelectedPriorityId(id)}
          onOpenCreateActivity={() => handleOpenCreateActivity()}
          onOpenCategoriesManager={() => setCategoriesModalOpen(true)}
          onOpenSettings={() => setSettingsModalOpen(true)}
          onOpenInstallGuide={() => setInstallModalOpen(true)}
        />
      )}

      <ToastBanner toast={toast} />
    </div>
  );
}
