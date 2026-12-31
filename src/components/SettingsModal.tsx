import React, { useRef, useState } from 'react';
import {
  X,
  Clock,
  MessageSquare,
  ShieldCheck,
  Smartphone,
  Download,
  Upload,
  Volume2,
  VolumeX,
  Trash2,
  Info,
  CheckCircle2,
} from 'lucide-react';
import { AppSettings, MAppState, PersonalityTone } from '../types/m';
import { getPersonalityLabel } from '../services/personalityEngine';
import { exportStateAsJson, parseImportedState } from '../services/storage';
import { sanitizeDailyAvailableMinutes } from '../services/dailyMinutes';
import { DailyMinutesStepper } from './DailyMinutesStepper';

interface SettingsModalProps {
  state: MAppState;
  canPromptInstall: boolean;
  isStandalone: boolean;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onImportState: (newState: MAppState) => void;
  onResetAllData: () => void;
  onOpenInstallGuide: () => void;
}

const TONE_DESCRIPTIONS: Record<PersonalityTone, string> = {
  acid: 'Mensagens diretas, inteligentes e sem filtros para eliminar desculpas.',
  stoic: 'Calmo, disciplinado e objetivo — focado no dever e na clareza.',
  socratic: 'Perguntas curtas que estimulam responsabilidade e autoanálise.',
  silent: 'Apenas métricas e estados factuais, sem comentários contextuais.',
};

export const SettingsModal: React.FC<SettingsModalProps> = ({
  state,
  canPromptInstall,
  isStandalone,
  onClose,
  onUpdateSettings,
  onImportState,
  onResetAllData,
  onOpenInstallGuide,
}) => {
  const { settings } = state;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importFeedback, setImportFeedback] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleExportBackup = () => {
    const json = exportStateAsJson(state);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `m-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseImportedState(String(reader.result || ''));
      if (!parsed) {
        setImportFeedback('Ficheiro inválido. Seleciona um backup JSON exportado pelo M.');
        return;
      }
      onImportState(parsed);
      setImportFeedback('Backup restaurado com sucesso!');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/82 backdrop-blur-md sm:items-center sm:p-4">
      <div className="liquid-glass-hero safe-bottom flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-[30px] sm:rounded-[30px]">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-violet-300">
              Definições do M
            </span>
            <h2 className="text-base font-extrabold text-white">Configuração & Sistema</h2>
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

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Daily Available Time — validado: nunca 0 nem negativos */}
          <section className="liquid-glass-subtle rounded-2xl p-4 space-y-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-[13px] font-bold uppercase tracking-wider text-neutral-200">
                <Clock className="h-4 w-4 text-neutral-400" />
                <span>Tempo disponível por dia</span>
              </div>
              <span className="font-mono-tabular text-sm font-extrabold text-white">
                {settings.dailyAvailableMinutes} min
              </span>
            </div>

            <DailyMinutesStepper
              id="daily-available-minutes"
              kind="available"
              step={15}
              value={settings.dailyAvailableMinutes}
              onChange={(minutes) =>
                onUpdateSettings({
                  dailyAvailableMinutes: sanitizeDailyAvailableMinutes(
                    minutes,
                    settings.dailyAvailableMinutes
                  ),
                })
              }
            />

            <input
              type="range"
              min={15}
              max={240}
              step={5}
              value={sanitizeDailyAvailableMinutes(settings.dailyAvailableMinutes)}
              onChange={(e) =>
                onUpdateSettings({
                  dailyAvailableMinutes: sanitizeDailyAvailableMinutes(
                    e.target.value,
                    settings.dailyAvailableMinutes
                  ),
                })
              }
              aria-label="Tempo disponível por dia (deslizar)"
              className="h-9 w-full accent-violet-500 cursor-pointer"
            />

            <div className="flex flex-wrap gap-2">
              {[30, 45, 60, 90, 120, 180].map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      dailyAvailableMinutes: sanitizeDailyAvailableMinutes(mins),
                    })
                  }
                  aria-pressed={settings.dailyAvailableMinutes === mins}
                  className={`min-h-11 rounded-xl border px-4 py-2.5 text-[13px] font-semibold transition-colors cursor-pointer ${
                    settings.dailyAvailableMinutes === mins
                      ? 'border-violet-400/50 bg-violet-600/25 text-white'
                      : 'border-white/10 bg-white/[0.03] text-neutral-300 hover:bg-white/[0.08] hover:text-white'
                  }`}
                >
                  {mins}m
                </button>
              ))}
            </div>
            <p className="text-xs leading-relaxed text-neutral-500">
              O M usa este limite para organizar metas sem te obrigar a começar numa hora específica.
              Mínimo de 15 minutos — valores 0 ou negativos são sempre corrigidos automaticamente.
            </p>
          </section>

          {/* Reminder Window (3 or 7 days) */}
          <section className="liquid-glass-subtle rounded-2xl p-4 space-y-2.5">
            <div className="text-xs font-bold uppercase tracking-wider text-violet-200">
              Aviso de Próxima Atividade
            </div>
            <p className="text-[11px] text-violet-300/70">
              Nos últimos dias de qualquer atividade, o M pergunta qual será a próxima (livro ou compromisso) para evitar intervalos vazios.
            </p>
            <div className="grid grid-cols-2 gap-2">
              {([3, 7] as const).map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => onUpdateSettings({ reminderWindowDays: days })}
                  className={`rounded-xl border py-2.5 text-xs font-bold transition-all cursor-pointer ${
                    settings.reminderWindowDays === days
                      ? 'border-violet-400/60 bg-violet-500/25 text-white'
                      : 'border-white/10 bg-white/[0.03] text-violet-300/70 hover:bg-white/[0.07]'
                  }`}
                >
                  Últimos {days} dias
                </button>
              ))}
            </div>
          </section>

          {/* M Personality Tone */}
          <section className="liquid-glass-subtle rounded-2xl p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-violet-200">
              <MessageSquare className="h-4 w-4 text-violet-300" />
              <span>Personalidade do M</span>
            </div>
            <div className="space-y-2">
              {(['acid', 'stoic', 'socratic', 'silent'] as PersonalityTone[]).map((tone) => {
                const selected = settings.personalityTone === tone;
                return (
                  <button
                    key={tone}
                    type="button"
                    onClick={() => onUpdateSettings({ personalityTone: tone })}
                    className={`w-full rounded-xl border p-3 text-left transition-all cursor-pointer ${
                      selected
                        ? 'border-violet-400/60 bg-violet-500/20 text-white'
                        : 'border-white/10 bg-white/[0.025] text-violet-200/80 hover:bg-white/[0.06]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span>{getPersonalityLabel(tone)}</span>
                      {selected && <CheckCircle2 className="h-4 w-4 text-violet-300" />}
                    </div>
                    <p className="mt-0.5 text-[11px] text-violet-300/70">
                      {TONE_DESCRIPTIONS[tone]}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Anti-Inflation & Sound */}
          <section className="liquid-glass-subtle rounded-2xl p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-violet-200">
              <ShieldCheck className="h-4 w-4 text-violet-300" />
              <span>Validação do Cronómetro & Som</span>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-violet-200/80">
                Limite máximo de crédito por sessão (anti-esquecimento)
              </label>
              <select
                value={settings.maxSessionMinutes}
                onChange={(e) =>
                  onUpdateSettings({ maxSessionMinutes: Number(e.target.value) })
                }
                className="liquid-input w-full rounded-xl px-3 py-2 text-xs font-bold text-white"
              >
                <option value={90}>90 minutos (1h30)</option>
                <option value={120}>120 minutos (2h00)</option>
                <option value={180}>180 minutos (3h00 — recomendado)</option>
                <option value={240}>240 minutos (4h00)</option>
              </select>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-violet-100">
                {settings.soundEnabled ? (
                  <Volume2 className="h-4 w-4 text-violet-300" />
                ) : (
                  <VolumeX className="h-4 w-4 text-violet-400/50" />
                )}
                <span>Sinais sonoros discretos de sessão</span>
              </div>
              <button
                type="button"
                onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
                className={`relative h-6 w-11 rounded-full transition-colors cursor-pointer ${
                  settings.soundEnabled ? 'bg-violet-500' : 'bg-white/15'
                }`}
              >
                <span
                  className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-transform ${
                    settings.soundEnabled ? 'left-[22px]' : 'left-0.5'
                  }`}
                />
              </button>
            </div>
          </section>

          {/* Android PWA Install & Offline Transparency */}
          <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-violet-200">
                <Smartphone className="h-4 w-4 text-violet-300" />
                <span>Android & Offline (PWA)</span>
              </div>
              <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                {isStandalone ? 'Instalada' : 'Offline pronta'}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-violet-100/80">
              Todos os dados ficam guardados localmente no dispositivo e funcionam sem internet.
              Esta versão PWA não promete alarmes nativos em segundo plano nem widgets no ecrã inicial — a arquitetura está preparada para futura camada Android nativa.
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenInstallGuide();
              }}
              className="liquid-btn-primary flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold text-white cursor-pointer"
            >
              <Smartphone className="h-4 w-4" />
              <span>
                {canPromptInstall ? 'Instalar M no Android agora' : 'Como instalar no telemóvel Android'}
              </span>
            </button>
          </section>

          {/* Local Backup & Restore */}
          <section className="liquid-glass-subtle rounded-2xl p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-violet-200">
              <Info className="h-4 w-4 text-neutral-400" />
              <span>Cópia de Segurança Local</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleExportBackup}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] py-2.5 text-xs font-semibold text-white hover:bg-white/10 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5 text-violet-300" />
                <span>Exportar JSON</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] py-2.5 text-xs font-semibold text-white hover:bg-white/10 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5 text-neutral-300" />
                <span>Importar JSON</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                onChange={handleFileImport}
                className="hidden"
              />
            </div>
            {importFeedback && (
              <p className="text-xs font-medium text-emerald-300">{importFeedback}</p>
            )}

            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-rose-300/75 hover:text-rose-200 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Limpar todos os dados locais
              </button>
            ) : (
              <div className="rounded-xl border border-rose-400/40 bg-rose-950/45 p-3 text-xs">
                <p className="text-rose-100">
                  Tens a certeza? Isto remove permanentemente todas as atividades e sessões guardadas neste telemóvel.
                </p>
                <div className="mt-2.5 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="flex-1 rounded-lg border border-white/15 py-1.5 font-semibold text-white cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onResetAllData();
                      setConfirmReset(false);
                      onClose();
                    }}
                    className="flex-1 rounded-lg bg-rose-600 py-1.5 font-bold text-white cursor-pointer"
                  >
                    Apagar tudo
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
