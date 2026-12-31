import React from 'react';
import { X, Smartphone, WifiOff, CheckCircle2, Download, Layers } from 'lucide-react';
import { MLogo } from './MLogo';

interface InstallAndroidModalProps {
  canPromptInstall: boolean;
  isStandalone: boolean;
  isOnline: boolean;
  onTriggerInstall: () => void;
  onClose: () => void;
}

export const InstallAndroidModal: React.FC<InstallAndroidModalProps> = ({
  canPromptInstall,
  isStandalone,
  isOnline,
  onTriggerInstall,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/82 backdrop-blur-md sm:items-center sm:p-4">
      <div className="liquid-glass-hero safe-bottom flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-t-[30px] sm:rounded-[30px]">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Smartphone className="h-5 w-5 text-violet-300" />
            <h2 className="text-base font-extrabold text-white">Instalar M no Android</h2>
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

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
          {/* Icon Preview & Status */}
          <div className="flex items-center gap-4 rounded-2xl border border-violet-400/25 bg-violet-950/35 p-4">
            <MLogo size={62} className="shrink-0" />
            <div>
              <div className="text-base font-extrabold text-white">M · Compromisso & Evolução</div>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 font-semibold text-emerald-200">
                  <WifiOff className="h-3 w-3" />
                  {isOnline ? 'Offline preparado' : 'Modo Offline ativo'}
                </span>
                {isStandalone && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-violet-500/25 px-2 py-0.5 font-semibold text-violet-200">
                    <CheckCircle2 className="h-3 w-3" />
                    Já instalada
                  </span>
                )}
              </div>
            </div>
          </div>

          {canPromptInstall && !isStandalone && (
            <button
              type="button"
              onClick={onTriggerInstall}
              className="liquid-btn-primary flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-extrabold text-white cursor-pointer"
            >
              <Download className="h-4 w-4" />
              <span>INSTALAR APLICAÇÃO M</span>
            </button>
          )}

          {/* Step-by-step Android Chrome Instructions */}
          <div className="liquid-glass-subtle rounded-2xl p-4 space-y-2.5 text-xs">
            <div className="font-bold uppercase tracking-wider text-violet-200">
              Passos no Android (Chrome / Edge)
            </div>
            <ol className="space-y-2 pl-4 list-decimal text-violet-100/85 leading-relaxed">
              <li>Abre o endereço da aplicação M no <strong>Google Chrome</strong> no telemóvel Android.</li>
              <li>Toca no menu de três pontos <strong>(⋮)</strong> no canto superior direito do navegador.</li>
              <li>Seleciona <strong>"Instalar aplicação"</strong> ou <strong>"Adicionar ao ecrã inicial"</strong>.</li>
              <li>Confirma — o ícone <strong>M</strong> aparecerá no teu ecrã inicial e abrirá em ecrã inteiro (standalone) mesmo sem internet.</li>
            </ol>
          </div>

          {/* Honest Architecture & Roadmap Note */}
          <div className="rounded-2xl border border-white/10 bg-black/25 p-3.5 text-[11px] leading-relaxed text-violet-200/75">
            <div className="mb-1 flex items-center gap-1.5 font-bold text-violet-200">
              <Layers className="h-3.5 w-3.5 text-sky-300" />
              <span>Arquitetura preparada para evolução nativa</span>
            </div>
            Os teus dados são persistidos localmente no dispositivo (zero servidor obrigatório). Esta PWA funciona 100% offline; funcionalidades nativas de Android como alarmes exatos em segundo plano, widgets na home e sincronização em nuvem exigem futura empacotagem nativa (Kotlin/Capacitor) usando os mesmos serviços de domínio do M.
          </div>
        </div>
      </div>
    </div>
  );
};
