import React from 'react';
import { Menu } from 'lucide-react';
import { MLogo } from './MLogo';
import { formatDurationHuman } from '../services/dateUtils';

interface TopBarProps {
  userInitials: string;
  userName: string;
  dailyAvailableMinutes: number;
  activePage: 'home' | 'profile';
  activeSessionRunning: boolean;
  onOpenProfile: () => void;
  onGoHome: () => void;
  onOpenMenu: () => void;
}

/**
 * Barra superior plana estilo RedotPay: fundo preto, sem cápsula de vidro
 * pesada. Alvos táteis de 44px, texto neutro legível, roxo apenas no
 * estado ativo/sessão em curso.
 */
export const TopBar: React.FC<TopBarProps> = ({
  userInitials,
  userName,
  dailyAvailableMinutes,
  activePage,
  activeSessionRunning,
  onOpenProfile,
  onGoHome,
  onOpenMenu,
}) => {
  return (
    <header className="safe-top sticky top-0 z-30 bg-black/95 px-5 pb-3 backdrop-blur-md">
      <div className="mx-auto flex max-w-lg items-center justify-between py-1">
        {/* Avatar — abre o Perfil (alvo 44px) */}
        <button
          type="button"
          onClick={onOpenProfile}
          aria-label="Abrir Perfil"
          aria-pressed={activePage === 'profile'}
          className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border text-[13px] font-bold transition-colors active:scale-95 ${
            activePage === 'profile'
              ? 'border-violet-400/60 bg-violet-600/25 text-white'
              : 'border-white/12 bg-neutral-900 text-neutral-100 hover:bg-neutral-800'
          }`}
        >
          <span className="uppercase">
            {(userInitials || userName.slice(0, 2) || 'M').toUpperCase()}
          </span>
          <span className="absolute right-0 bottom-0 h-2.5 w-2.5 rounded-full border-2 border-black bg-neutral-400" />
        </button>

        {/* Centro — marca M + tempo diário */}
        <button
          type="button"
          onClick={onGoHome}
          className="flex items-center gap-2.5 rounded-xl px-2 py-1 transition-colors hover:bg-white/5"
          aria-label="Ir para ecrã principal"
        >
          <MLogo size={30} />
          <span className="text-left">
            <span className="flex items-center gap-1.5">
              <span className="text-[15px] font-extrabold tracking-[0.14em] text-white">M</span>
              {activeSessionRunning && (
                <span className="inline-flex items-center gap-1 rounded-full border border-violet-400/35 bg-violet-600/20 px-1.5 py-0.5 text-[10px] font-semibold text-violet-200">
                  <span className="h-1.5 w-1.5 rounded-full bg-violet-300 animate-pulse" />
                  ATIVA
                </span>
              )}
            </span>
            <span className="block text-xs font-medium text-neutral-500">
              {formatDurationHuman(dailyAvailableMinutes)}/dia
            </span>
          </span>
        </button>

        {/* Menu de três barras (alvo 44px) */}
        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Abrir menu e definições"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/12 bg-neutral-900 text-neutral-100 transition-colors hover:bg-neutral-800 active:scale-95"
        >
          <Menu className="h-5 w-5" />
        </button>
      </div>
    </header>
  );
};
