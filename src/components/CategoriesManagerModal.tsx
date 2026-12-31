import React, { useState } from 'react';
import {
  X,
  ArrowUp,
  ArrowDown,
  Plus,
  Trash2,
  Lock,
  CheckCircle2,
  Layers,
} from 'lucide-react';
import { AccentTone, Activity, Category, CategoryKind } from '../types/m';
import { ACCENT_STYLES, getCategoryKindLabel } from '../services/accentStyles';

export interface CreateCategoryPayload {
  name: string;
  kind: CategoryKind;
  accent: AccentTone;
  skillLabel: string;
  description: string;
}

interface CategoriesManagerModalProps {
  categories: Category[];
  activities: Activity[];
  onClose: () => void;
  onReorderCategories: (orderedIds: string[]) => void;
  onCreateCategory: (payload: CreateCategoryPayload) => void;
  onDeleteCategory: (categoryId: string) => void;
}

const ACCENT_OPTIONS: Array<{ key: AccentTone; label: string }> = [
  { key: 'violet', label: 'Roxo' },
  { key: 'orchid', label: 'Orquídea' },
  { key: 'cyan', label: 'Ciano' },
  { key: 'emerald', label: 'Esmeralda' },
  { key: 'amber', label: 'Âmbar' },
  { key: 'rose', label: 'Rosa' },
];

export const CategoriesManagerModal: React.FC<CategoriesManagerModalProps> = ({
  categories,
  activities,
  onClose,
  onReorderCategories,
  onCreateCategory,
  onDeleteCategory,
}) => {
  const sorted = [...categories].sort((a, b) => a.priority - b.priority);
  const occupiedSet = new Set(
    activities.filter((a) => a.status === 'active').map((a) => a.categoryId)
  );

  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<CategoryKind>('study');
  const [accent, setAccent] = useState<AccentTone>('violet');
  const [skillLabel, setSkillLabel] = useState('');
  const [description, setDescription] = useState('');

  const move = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= sorted.length) return;
    const copy = [...sorted];
    const [removed] = copy.splice(index, 1);
    copy.splice(target, 0, removed);
    onReorderCategories(copy.map((c) => c.id));
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (cleanName.length < 2) return;
    onCreateCategory({
      name: cleanName,
      kind,
      accent,
      skillLabel: skillLabel.trim() || `Domínio em ${cleanName}`,
      description: description.trim() || `Compromissos contínuos na área de ${cleanName}.`,
    });
    setName('');
    setSkillLabel('');
    setDescription('');
    setShowAdd(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/82 backdrop-blur-md sm:items-center sm:p-4">
      <div className="liquid-glass-hero safe-bottom flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-t-[30px] sm:rounded-[30px]">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Layers className="h-5 w-5 text-violet-300" />
            <div>
              <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-violet-300">
                1 ativa por categoria
              </span>
              <h2 className="text-base font-extrabold text-white">Categorias & Prioridade</h2>
            </div>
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
          <p className="text-xs leading-relaxed text-violet-200/75">
            A ordem abaixo define qual atividade aparece como <strong className="text-white">Atividade Prioritária</strong> no ecrã principal.
          </p>

          <div className="space-y-2">
            {sorted.map((cat, idx) => {
              const style = ACCENT_STYLES[cat.accent];
              const isOccupied = occupiedSet.has(cat.id);
              const countAll = activities.filter((a) => a.categoryId === cat.id).length;

              return (
                <div
                  key={cat.id}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-white/[0.03] p-3"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono-tabular flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white/[0.06] text-[11px] font-bold text-violet-300">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className={`h-2 w-2 shrink-0 rounded-full ${style.dot}`} />
                        <span className="truncate text-sm font-bold text-white">{cat.name}</span>
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 text-[11px] text-violet-300/65">
                        <span>{getCategoryKindLabel(cat.kind)}</span>
                        <span>·</span>
                        {isOccupied ? (
                          <span className="inline-flex items-center gap-1 text-violet-200">
                            <Lock className="h-3 w-3 text-amber-300" />
                            1 ativa
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-emerald-300/85">
                            <CheckCircle2 className="h-3 w-3" />
                            Livre
                          </span>
                        )}
                        {countAll > 0 && <span>· {countAll} no total</span>}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => move(idx, -1)}
                      aria-label="Subir prioridade"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-violet-200 hover:bg-white/10 disabled:opacity-25 cursor-pointer"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === sorted.length - 1}
                      onClick={() => move(idx, 1)}
                      aria-label="Descer prioridade"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-violet-200 hover:bg-white/10 disabled:opacity-25 cursor-pointer"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    {!cat.isDefault && !isOccupied && countAll === 0 && (
                      <button
                        type="button"
                        onClick={() => onDeleteCategory(cat.id)}
                        aria-label="Remover categoria"
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-rose-400/25 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {!showAdd ? (
            <button
              type="button"
              onClick={() => setShowAdd(true)}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-violet-300/30 bg-violet-500/10 py-3 text-xs font-bold text-violet-100 hover:bg-violet-500/20 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Criar nova categoria</span>
            </button>
          ) : (
            <form
              onSubmit={handleCreate}
              className="rounded-2xl border border-violet-400/30 bg-violet-950/35 p-4 space-y-3"
            >
              <div className="text-xs font-bold uppercase tracking-wider text-violet-200">
                Nova Categoria
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-violet-200/80">Nome</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex.: Chás, Automóveis, Saúde..."
                  className="liquid-input w-full rounded-xl px-3 py-2 text-sm text-white placeholder:text-violet-300/35"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs font-medium text-violet-200/80">Tipo de medição</label>
                  <select
                    value={kind}
                    onChange={(e) => setKind(e.target.value as CategoryKind)}
                    className="liquid-input w-full rounded-xl px-3 py-2 text-xs font-semibold text-white"
                  >
                    <option value="study">Estudo Temático (unidades)</option>
                    <option value="books">Livros (páginas)</option>
                    <option value="projects">Projetos (etapas)</option>
                    <option value="bible">Bíblia (capítulos)</option>
                    <option value="learning">Aprendizagem (módulos)</option>
                    <option value="custom">Personalizado</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-violet-200/80">Cor de destaque</label>
                  <select
                    value={accent}
                    onChange={(e) => setAccent(e.target.value as AccentTone)}
                    className="liquid-input w-full rounded-xl px-3 py-2 text-xs font-semibold text-white"
                  >
                    {ACCENT_OPTIONS.map((o) => (
                      <option key={o.key} value={o.key}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-violet-200/80">
                  Nome da competência no Perfil (opcional)
                </label>
                <input
                  type="text"
                  value={skillLabel}
                  onChange={(e) => setSkillLabel(e.target.value)}
                  placeholder="Ex.: Bom em chás, Especialista em Automóveis..."
                  className="liquid-input w-full rounded-xl px-3 py-2 text-xs text-white placeholder:text-violet-300/35"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="rounded-xl border border-white/15 px-3.5 py-2 text-xs font-semibold text-violet-200 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="liquid-btn-primary rounded-xl px-4 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  Criar Categoria
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
