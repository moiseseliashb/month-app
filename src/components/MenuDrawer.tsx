import React from 'react';
import {
  X,
  Target,
  User,
  Layers,
  Settings,
  Smartphone,
  Plus,
  ChevronRight,
  WifiOff,
  Clock,
} from 'lucide-react';
import { Activity, AppSettings, Category } from '../types/m';
import { ACCENT_STYLES } from '../services/accentStyles';
import { formatDurationHuman, formatFullDatePt } from '../services/dateUtils';
import { getPersonalityLabel } from '../services/personalityEngine';
import { MLogo } from './MLogo';

interface MenuDrawerProps {
  categories: Category[];
  activeActivities: Activity[];
  settings: AppSettings;
  todayKey: string;
  isOnline: boolean;
  isStandalone: boolean;
  onClose: () => void;
  onGoHome: () => void;
  onOpenProfile: () => void;
  onSelectActivity: (activityId: string) => void;
  onOpenCreateActivity: () => void;
  onOpenCategoriesManager: () => void;
  onOpenSettings: () => void;
  onOpenInstallGuide: () => void;
}

export const MenuDrawer: React.FC<MenuDrawerProps> = ({
  categories,
  activeActivities,
  settings,
  todayKey,
  isOnline,
  isStandalone,
  onClose,
  onGoHome,
  onOpenProfile,
  onSelectActivity,
  onOpenCreateActivity,
  onOpenCategoriesManager,
  onOpenSettings,
  onOpenInstallGuide,
}) => {
  const catMap = new Map(categories.map((c) => [c.id, c]));

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm">
      <div
        className="flex-1"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="liquid-glass-hero safe-top safe-bottom flex h-full w-[86vw] max-w-sm flex-col border-l border-violet-300/20">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-3">
            <MLogo size={38} />
            <div>
              <div className="text-sm font-extrabold tracking-[0.14em] text-white">M · MENU</div>
              <div className="text-[11px] capitalize text-violet-300/75">
                {formatFullDatePt(todayKey)}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar menu"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/5 text-violet-200 hover:bg-white/10 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4">
          {/* Daily Budget Pill */}
          <div className="flex items-center justify-between rounded-2xl border border-violet-400/20 bg-violet-500/10 px-3.5 py-2.5 text-xs">
            <div className="flex items-center gap-2 text-violet-200">
              <Clock className="h-4 w-4 text-sky-300" />
              <span>Tempo diário</span>
            </div>
            <span className="font-mono-tabular font-bold text-white">
              {formatDurationHuman(settings.dailyAvailableMinutes)}
            </span>
          </div>

          {/* Primary Navigation */}
          <nav className="space-y-1.5">
            <button
              type="button"
              onClick={() => {
                onGoHome();
                onClose();
              }}
              className="flex w-full items-center justify-between rounded-2xl border border-white/10 bg-white/[0.03] px-3.5 py-3 text-left text-sm font-semibold text-white transition-colors hover:border-violet-300/35 hover:bg-violet-500/15 cursor-pointer"
            >
              <span className="flex items-center gap-3">
                <Target className="h-4 w-4 text-violet-300" />
                Ecrã Principal (Foco)
              </span>
              <ChevronRight className="h-4 w-4 text-violet-300/50" />
            </button>

            <button
              type="button"
              onClick={() => {
                onOpenProfile();
                onClose();
              }}
              className="flex w-full items-center justify-between rounded-2xl border border-white/10 bg-white/[0.03] px-3.5 py-3 text-left text-sm font-semibold text-white transition-colors hover:border-violet-300/35 hover:bg-violet-500/15 cursor-pointer"
            >
              <span className="flex items-center gap-3">
                <User className="h-4 w-4 text-fuchsia-300" />
                Perfil, Histórico & Competências
              </span>
              <ChevronRight className="h-4 w-4 text-violet-300/50" />
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenCategoriesManager();
              }}
              className="flex w-full items-center justify-between rounded-2xl border border-white/10 bg-white/[0.03] px-3.5 py-3 text-left text-sm font-semibold text-white transition-colors hover:border-violet-300/35 hover:bg-violet-500/15 cursor-pointer"
            >
              <span className="flex items-center gap-3">
                <Layers className="h-4 w-4 text-sky-300" />
                Categorias & Prioridade
              </span>
              <ChevronRight className="h-4 w-4 text-violet-300/50" />
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSettings();
              }}
              className="flex w-full items-center justify-between rounded-2xl border border-white/10 bg-white/[0.03] px-3.5 py-3 text-left text-sm font-semibold text-white transition-colors hover:border-violet-300/35 hover:bg-violet-500/15 cursor-pointer"
            >
              <span className="flex items-center gap-3">
                <Settings className="h-4 w-4 text-emerald-300" />
                Definições & Personalidade
              </span>
              <span className="text-[10px] font-medium text-violet-300/65">
                {getPersonalityLabel(settings.personalityTone).split(' ')[0]}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenInstallGuide();
              }}
              className="flex w-full items-center justify-between rounded-2xl border border-violet-400/25 bg-violet-500/12 px-3.5 py-3 text-left text-sm font-semibold text-white transition-colors hover:bg-violet-500/20 cursor-pointer"
            >
              <span className="flex items-center gap-3">
                <Smartphone className="h-4 w-4 text-violet-300" />
                {isStandalone ? 'App Instalada (Android)' : 'Instalar no Android'}
              </span>
              <ChevronRight className="h-4 w-4 text-violet-300/70" />
            </button>
          </nav>

          {/* Active Activities Across Categories */}
          <div className="space-y-2 border-t border-white/10 pt-4">
            <div className="flex items-center justify-between px-1">
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-violet-300/75">
                Ativas ({activeActivities.length}/{categories.length})
              </span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenCreateActivity();
                }}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-violet-200 hover:text-white cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Nova
              </button>
            </div>

            {activeActivities.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-white/10 bg-white/[0.02] p-3 text-center text-xs text-violet-300/60">
                Nenhuma atividade ativa.
              </p>
            ) : (
              <div className="space-y-1.5">
                {activeActivities.map((act) => {
                  const cat = catMap.get(act.categoryId);
                  const style = ACCENT_STYLES[cat?.accent ?? 'violet'];
                  return (
                    <button
                      key={act.id}
                      type="button"
                      onClick={() => {
                        onSelectActivity(act.id);
                        onGoHome();
                        onClose();
                      }}
                      className="flex w-full items-center justify-between gap-2 rounded-2xl border border-white/8 bg-white/[0.025] px-3 py-2.5 text-left hover:bg-white/[0.06] cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-[10px] font-semibold text-violet-300/75">
                          <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
                          <span>{cat?.name}</span>
                        </div>
                        <div className="truncate text-xs font-bold text-white">{act.title}</div>
                      </div>
                      <ChevronRight className="h-3.5 w-3.5 shrink-0 text-violet-300/45" />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-white/10 px-5 py-3 text-[11px] text-violet-300/60 flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5">
            <WifiOff className="h-3.5 w-3.5 text-emerald-400" />
            {isOnline ? 'Dados locais · Offline OK' : 'Modo Offline ativo'}
          </span>
          <span className="font-mono-tabular">M MVP 1.0</span>
        </div>
      </aside>
    </div>
  );
};
