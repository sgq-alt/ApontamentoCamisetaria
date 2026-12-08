import { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Archive,
  ArchiveRestore,
  ListPlus,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  parseDefectLine,
  VICKYTEX_DEFECTS,
  type PresetDefectItem,
} from '../data/vickytexDefects';
import {
  bulkCreateDefectTypes,
  createDefectType,
  createProduct,
  createSupplier,
  deleteDefectType,
  deleteProduct,
  deleteSupplier,
  seedStarterCatalogs,
  syncVickytexDefects,
  updateDefectType,
  updateProduct,
  updateSupplier,
} from '../services/qualityService';
import {
  DEFECT_CATEGORIES,
  SEVERITY_META,
  type DefectType,
  type Product,
  type Severity,
  type Supplier,
} from '../types/quality';

type CatalogTab = 'defects' | 'suppliers' | 'products';

interface CatalogManagerProps {
  user: User;
  defectTypes: DefectType[];
  suppliers: Supplier[];
  products: Product[];
}

export function CatalogManager({
  user,
  defectTypes,
  suppliers,
  products,
}: CatalogManagerProps) {
  const [activeTab, setActiveTab] = useState<CatalogTab>('defects');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [showArchived, setShowArchived] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Bulk import modal state
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [bulkSaving, setBulkSaving] = useState(false);

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<string>('COSTURA');
  const [severity, setSeverity] = useState<Severity>('maior');
  const [description, setDescription] = useState('');
  const [code, setCode] = useState('');
  const [segment, setSegment] = useState('');
  const [sku, setSku] = useState('');
  const [line, setLine] = useState('');
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const defectCategoriesInList = useMemo(() => {
    const set = new Set<string>();
    defectTypes.forEach((d) => set.add(d.category));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [defectTypes]);

  const filteredDefects = useMemo(() => {
    const q = search.trim().toLowerCase();
    return defectTypes.filter((d) => {
      if (!showArchived && !d.active) return false;
      if (categoryFilter !== 'all' && d.category !== categoryFilter) return false;
      if (q && !d.name.toLowerCase().includes(q) && !d.category.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [defectTypes, search, categoryFilter, showArchived]);

  const filteredSuppliers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return suppliers.filter((s) => {
      if (!showArchived && !s.active) return false;
      if (
        q &&
        !s.name.toLowerCase().includes(q) &&
        !s.code.toLowerCase().includes(q) &&
        !s.segment.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [suppliers, search, showArchived]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (!showArchived && !p.active) return false;
      if (
        q &&
        !p.name.toLowerCase().includes(q) &&
        !p.sku.toLowerCase().includes(q) &&
        !p.line.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [products, search, showArchived]);

  function openCreateModal() {
    setEditingId(null);
    setName('');
    setCategory(categoryFilter !== 'all' ? categoryFilter : 'COSTURA');
    setSeverity('maior');
    setDescription('');
    setCode('');
    setSegment('');
    setSku('');
    setLine('');
    setActive(true);
    setModalOpen(true);
  }

  function openEditDefect(item: DefectType) {
    setActiveTab('defects');
    setEditingId(item.id);
    setName(item.name);
    setCategory(item.category);
    setSeverity(item.severity);
    setDescription(item.description);
    setActive(item.active);
    setModalOpen(true);
  }

  function openEditSupplier(item: Supplier) {
    setActiveTab('suppliers');
    setEditingId(item.id);
    setName(item.name);
    setCode(item.code);
    setSegment(item.segment);
    setActive(item.active);
    setModalOpen(true);
  }

  function openEditProduct(item: Product) {
    setActiveTab('products');
    setEditingId(item.id);
    setName(item.name);
    setSku(item.sku);
    setLine(item.line);
    setActive(item.active);
    setModalOpen(true);
  }

  async function handleSaveModal(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      if (activeTab === 'defects') {
        if (editingId) {
          await updateDefectType(editingId, { name, category, severity, description, active });
        } else {
          await createDefectType(user, { name, category, severity, description });
        }
      } else if (activeTab === 'suppliers') {
        if (editingId) {
          await updateSupplier(editingId, { name, code, segment, active });
        } else {
          await createSupplier(user, { name, code, segment });
        }
      } else {
        if (editingId) {
          await updateProduct(editingId, { name, sku, line, active });
        } else {
          await createProduct(user, { name, sku, line });
        }
      }
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(
    tab: CatalogTab,
    item: DefectType | Supplier | Product
  ) {
    if (tab === 'defects') {
      const d = item as DefectType;
      await updateDefectType(d.id, {
        name: d.name,
        category: d.category,
        severity: d.severity,
        description: d.description,
        active: !d.active,
      });
    } else if (tab === 'suppliers') {
      const s = item as Supplier;
      await updateSupplier(s.id, {
        name: s.name,
        code: s.code,
        segment: s.segment,
        active: !s.active,
      });
    } else {
      const p = item as Product;
      await updateProduct(p.id, {
        name: p.name,
        sku: p.sku,
        line: p.line,
        active: !p.active,
      });
    }
  }

  async function handleDelete(tab: CatalogTab, id: string) {
    if (tab === 'defects') await deleteDefectType(id);
    else if (tab === 'suppliers') await deleteSupplier(id);
    else await deleteProduct(id);
    setDeleteConfirmId(null);
  }

  async function handleSeedMissing() {
    setSeeding(true);
    setStatusMessage(null);
    try {
      if (defectTypes.length < VICKYTEX_DEFECTS.length && suppliers.length > 0 && products.length > 0) {
        const added = await syncVickytexDefects(user, defectTypes);
        setStatusMessage(
          added > 0
            ? `${added} defeitos da lista padrão foram adicionados sem duplicar os existentes.`
            : 'Todos os defeitos da lista padrão já estão cadastrados.'
        );
      } else {
        await seedStarterCatalogs(user, {
          defects: defectTypes,
          suppliers: suppliers.length,
          products: products.length,
        });
        setStatusMessage('Lista padrão sincronizada com sucesso.');
      }
    } finally {
      setSeeding(false);
    }
  }

  async function handleBulkImport(e: React.FormEvent) {
    e.preventDefault();
    const lines = bulkText
      .split(/\r?\n/)
      .map(parseDefectLine)
      .filter((x): x is PresetDefectItem => x !== null);
    if (lines.length === 0) return;

    setBulkSaving(true);
    setStatusMessage(null);
    try {
      const added = await bulkCreateDefectTypes(user, lines, defectTypes);
      setBulkOpen(false);
      setBulkText('');
      setStatusMessage(
        added > 0
          ? `${added} novos defeitos importados com sucesso!`
          : 'Nenhum defeito novo foi adicionado (todos os itens já existiam na lista).'
      );
    } finally {
      setBulkSaving(false);
    }
  }

  const missingCompanyDefectsCount = useMemo(() => {
    const existing = new Set(defectTypes.map((d) => d.name.trim().toUpperCase()));
    return VICKYTEX_DEFECTS.filter((d) => !existing.has(d.name.toUpperCase())).length;
  }, [defectTypes]);

  const canSeedAny =
    missingCompanyDefectsCount > 0 || suppliers.length === 0 || products.length === 0;

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Cadastros e Listas Editáveis
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Adicione, edite ou arquive defeitos, fornecedores e produtos finais a qualquer momento.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeTab === 'defects' && (
            <button
              type="button"
              onClick={() => {
                setBulkText('');
                setBulkOpen(true);
              }}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium min-h-[44px] whitespace-nowrap cursor-pointer"
            >
              <ListPlus className="w-4 h-4 text-slate-700" />
              Importar em Lote
            </button>
          )}
          {canSeedAny && (
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeedMissing}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium min-h-[44px] whitespace-nowrap cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-blue-700" />
              {seeding
                ? 'Sincronizando...'
                : missingCompanyDefectsCount > 0
                  ? `Completar Lista (${missingCompanyDefectsCount})`
                  : 'Preencher Exemplos'}
            </button>
          )}
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold min-h-[44px] whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {activeTab === 'defects'
              ? 'Novo Defeito'
              : activeTab === 'suppliers'
                ? 'Novo Fornecedor'
                : 'Novo Produto'}
          </button>
        </div>
      </div>

      {statusMessage && (
        <div
          role="status"
          className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl px-4 py-3 text-sm font-medium"
        >
          {statusMessage}
        </div>
      )}

      {/* Segmented Tabs + Search Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="inline-flex p-1 bg-slate-100 rounded-xl gap-1 overflow-x-auto">
            <button
              type="button"
              onClick={() => {
                setActiveTab('defects');
                setDeleteConfirmId(null);
              }}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer ${
                activeTab === 'defects'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tipos de Defeitos ({defectTypes.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('suppliers');
                setDeleteConfirmId(null);
              }}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer ${
                activeTab === 'suppliers'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Fornecedores ({suppliers.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('products');
                setDeleteConfirmId(null);
              }}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer ${
                activeTab === 'products'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Produtos Finais ({products.length})
            </button>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            {activeTab === 'defects' && defectCategoriesInList.length > 1 && (
              <select
                aria-label="Filtrar por setor"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="h-11 px-3 rounded-xl border border-slate-200 text-sm bg-white text-slate-700"
              >
                <option value="all">Todos os setores</option>
                {defectCategoriesInList.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            )}

            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar na lista..."
                className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 min-h-[44px]"
              />
            </div>

            <label className="inline-flex items-center gap-2 text-sm text-slate-600 cursor-pointer select-none min-h-[44px]">
              <input
                type="checkbox"
                checked={showArchived}
                onChange={(e) => setShowArchived(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
              />
              Mostrar arquivados
            </label>
          </div>
        </div>

        <p className="text-xs text-slate-500">
          Dica: prefira <strong>Arquivar</strong> itens antigos em vez de excluir, para preservar a precisão dos relatórios históricos.
        </p>

        {/* List View */}
        {activeTab === 'defects' && (
          <div className="divide-y divide-slate-100">
            {filteredDefects.length === 0 ? (
              <div className="py-10 text-center space-y-3">
                <p className="text-sm text-slate-600">
                  Nenhum tipo de defeito cadastrado neste filtro.
                </p>
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-medium min-h-[44px] cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Cadastrar Primeiro Defeito
                </button>
              </div>
            ) : (
              filteredDefects.map((item) => {
                const sev = SEVERITY_META[item.severity];
                return (
                  <div
                    key={item.id}
                    className={`py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
                      !item.active ? 'opacity-60' : ''
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-slate-900">{item.name}</span>
                        {!item.active && (
                          <span className="text-xs text-slate-500 font-medium">· Arquivado</span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 flex items-center gap-2 flex-wrap">
                        <span>{item.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className={`${sev.textColor} font-medium`}>
                          Severidade {sev.label}
                        </span>
                        {item.description && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate max-w-md">{item.description}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditDefect(item)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 min-h-[40px] cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleActive('defects', item)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 min-h-[40px] cursor-pointer"
                      >
                        {item.active ? (
                          <>
                            <Archive className="w-3.5 h-3.5" />
                            Arquivar
                          </>
                        ) : (
                          <>
                            <ArchiveRestore className="w-3.5 h-3.5" />
                            Reativar
                          </>
                        )}
                      </button>
                      {deleteConfirmId === item.id ? (
                        <button
                          type="button"
                          onClick={() => handleDelete('defects', item.id)}
                          className="inline-flex items-center px-3 py-2 rounded-lg bg-red-600 text-white text-xs font-medium min-h-[40px] cursor-pointer"
                        >
                          Confirmar exclusão
                        </button>
                      ) : (
                        <button
                          type="button"
                          aria-label={`Excluir ${item.name}`}
                          onClick={() => setDeleteConfirmId(item.id)}
                          className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 min-h-[40px] min-w-[40px] flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {activeTab === 'suppliers' && (
          <div className="divide-y divide-slate-100">
            {filteredSuppliers.length === 0 ? (
              <div className="py-10 text-center space-y-3">
                <p className="text-sm text-slate-600">
                  Nenhum fornecedor cadastrado neste filtro.
                </p>
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-medium min-h-[44px] cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Cadastrar Primeiro Fornecedor
                </button>
              </div>
            ) : (
              filteredSuppliers.map((item) => (
                <div
                  key={item.id}
                  className={`py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
                    !item.active ? 'opacity-60' : ''
                  }`}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-slate-900">{item.name}</span>
                      {!item.active && (
                        <span className="text-xs text-slate-500 font-medium">· Arquivado</span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 flex items-center gap-2 flex-wrap">
                      <span>{item.code || 'Sem código'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.segment || 'Segmento geral'}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditSupplier(item)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 min-h-[40px] cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleActive('suppliers', item)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 min-h-[40px] cursor-pointer"
                    >
                      {item.active ? (
                        <>
                          <Archive className="w-3.5 h-3.5" />
                          Arquivar
                        </>
                      ) : (
                        <>
                          <ArchiveRestore className="w-3.5 h-3.5" />
                          Reativar
                        </>
                      )}
                    </button>
                    {deleteConfirmId === item.id ? (
                      <button
                        type="button"
                        onClick={() => handleDelete('suppliers', item.id)}
                        className="inline-flex items-center px-3 py-2 rounded-lg bg-red-600 text-white text-xs font-medium min-h-[40px] cursor-pointer"
                      >
                        Confirmar exclusão
                      </button>
                    ) : (
                      <button
                        type="button"
                        aria-label={`Excluir ${item.name}`}
                        onClick={() => setDeleteConfirmId(item.id)}
                        className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 min-h-[40px] min-w-[40px] flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'products' && (
          <div className="divide-y divide-slate-100">
            {filteredProducts.length === 0 ? (
              <div className="py-10 text-center space-y-3">
                <p className="text-sm text-slate-600">
                  Nenhum produto final cadastrado neste filtro.
                </p>
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-medium min-h-[44px] cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Cadastrar Primeiro Produto
                </button>
              </div>
            ) : (
              filteredProducts.map((item) => (
                <div
                  key={item.id}
                  className={`py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
                    !item.active ? 'opacity-60' : ''
                  }`}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-slate-900">{item.name}</span>
                      {!item.active && (
                        <span className="text-xs text-slate-500 font-medium">· Arquivado</span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 flex items-center gap-2 flex-wrap">
                      <span className="font-mono">{item.sku || 'Sem SKU'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.line || 'Linha geral'}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditProduct(item)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 min-h-[40px] cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleActive('products', item)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 min-h-[40px] cursor-pointer"
                    >
                      {item.active ? (
                        <>
                          <Archive className="w-3.5 h-3.5" />
                          Arquivar
                        </>
                      ) : (
                        <>
                          <ArchiveRestore className="w-3.5 h-3.5" />
                          Reativar
                        </>
                      )}
                    </button>
                    {deleteConfirmId === item.id ? (
                      <button
                        type="button"
                        onClick={() => handleDelete('products', item.id)}
                        className="inline-flex items-center px-3 py-2 rounded-lg bg-red-600 text-white text-xs font-medium min-h-[40px] cursor-pointer"
                      >
                        Confirmar exclusão
                      </button>
                    ) : (
                      <button
                        type="button"
                        aria-label={`Excluir ${item.name}`}
                        onClick={() => setDeleteConfirmId(item.id)}
                        className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 min-h-[40px] min-w-[40px] flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveModal}
            className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl p-6 space-y-4"
          >
            <h3 className="font-display text-lg font-bold text-slate-900">
              {editingId ? 'Editar Cadastro' : 'Novo Cadastro'} —{' '}
              {activeTab === 'defects'
                ? 'Tipo de Defeito'
                : activeTab === 'suppliers'
                  ? 'Fornecedor'
                  : 'Produto Final'}
            </h3>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Nome *</label>
                <input
                  type="text"
                  required
                  autoFocus
                  maxLength={activeTab === 'defects' ? 80 : 100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              {activeTab === 'defects' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Setor / Categoria
                      </label>
                      <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm bg-white"
                      >
                        {!DEFECT_CATEGORIES.includes(category as (typeof DEFECT_CATEGORIES)[number]) &&
                          category && (
                            <option value={category}>{category}</option>
                          )}
                        {DEFECT_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Severidade
                      </label>
                      <select
                        value={severity}
                        onChange={(e) => setSeverity(e.target.value as Severity)}
                        className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm bg-white"
                      >
                        <option value="critico">Crítico (Bloqueia lote)</option>
                        <option value="maior">Maior (Retrabalho / Desconto)</option>
                        <option value="menor">Menor (Cosmético leve)</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Critério / Descrição (opcional)
                    </label>
                    <textarea
                      rows={2}
                      maxLength={200}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Ex: Quando considerar não conformidade durante a inspeção..."
                      className="w-full p-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>
                </>
              )}

              {activeTab === 'suppliers' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Código ou CNPJ (opcional)
                    </label>
                    <input
                      type="text"
                      maxLength={30}
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      placeholder="Ex: FOR-005"
                      className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Segmento (opcional)
                    </label>
                    <input
                      type="text"
                      maxLength={60}
                      value={segment}
                      onChange={(e) => setSegment(e.target.value)}
                      placeholder="Ex: Fiação, Tingimento"
                      className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                </div>
              )}

              {activeTab === 'products' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      SKU / Referência (opcional)
                    </label>
                    <input
                      type="text"
                      maxLength={40}
                      value={sku}
                      onChange={(e) => setSku(e.target.value)}
                      placeholder="Ex: PRD-305"
                      className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Linha / Família (opcional)
                    </label>
                    <input
                      type="text"
                      maxLength={60}
                      value={line}
                      onChange={(e) => setLine(e.target.value)}
                      placeholder="Ex: Linha Inverno"
                      className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 min-h-[44px] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving || !name.trim()}
                className="px-5 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-sm font-medium min-h-[44px] cursor-pointer"
              >
                {saving ? 'Salvando...' : 'Salvar Alterações'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Bulk Import Modal */}
      {bulkOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleBulkImport}
            className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl p-6 space-y-4"
          >
            <div>
              <h3 className="font-display text-lg font-bold text-slate-900">
                Importar Defeitos em Lote
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Cole um defeito por linha no formato <span className="font-mono">SETOR - NOME DO DEFEITO</span>. Itens já cadastrados serão ignorados automaticamente.
              </p>
            </div>

            <textarea
              rows={8}
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              placeholder={'COSTURA - PONTO PULADO\nBENEFICIAMENTO - MANCHADO\nEMBALAGEM - GRADE ERRADA'}
              className="w-full p-3.5 rounded-xl border border-slate-200 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-600"
            />

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setBulkOpen(false)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 min-h-[44px] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={bulkSaving || !bulkText.trim()}
                className="px-5 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-sm font-medium min-h-[44px] cursor-pointer"
              >
                {bulkSaving ? 'Importando...' : 'Importar Lista'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
