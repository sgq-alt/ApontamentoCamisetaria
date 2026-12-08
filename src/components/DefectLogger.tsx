import { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Minus,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { getTodayStr } from '../services/analytics';
import {
  createDefectType,
  createInspectionBatch,
  createProduct,
  createSupplier,
  seedStarterCatalogs,
} from '../services/qualityService';
import {
  DEFECT_CATEGORIES,
  DISPOSITION_META,
  SEVERITY_META,
  STANDARD_SIZES,
  type DefectLog,
  type DefectType,
  type Disposition,
  type Product,
  type Severity,
  type Supplier,
} from '../types/quality';

interface DefectLoggerProps {
  user: User;
  defectTypes: DefectType[];
  suppliers: Supplier[];
  products: Product[];
  recentLogs: DefectLog[];
  onGoToCatalogs: () => void;
}

interface DraftDefectItem {
  rowKey: string;
  defectType: DefectType;
  quantity: number;
  size: string;
  disposition: Disposition;
}

const DISPOSITION_CHOICES: Array<{ value: Disposition; label: string; hint: string }> = [
  { value: 'conserto', label: 'Conserto', hint: 'Retrabalho / reparo na produção' },
  { value: 'lavacao', label: 'Lavação', hint: 'Enviar para lavação / limpeza' },
  { value: 'segunda', label: 'Segunda', hint: 'Classificar como 2ª qualidade' },
];

export function DefectLogger({
  user,
  defectTypes,
  suppliers,
  products,
  recentLogs,
  onGoToCatalogs,
}: DefectLoggerProps) {
  const activeProducts = useMemo(() => products.filter((p) => p.active), [products]);
  const activeSuppliers = useMemo(() => suppliers.filter((s) => s.active), [suppliers]);
  const activeDefects = useMemo(() => defectTypes.filter((d) => d.active), [defectTypes]);

  // Step 1: OP, Fornecedor, Produto, Cor, Tamanho, Quantidade da Cor
  const [opCode, setOpCode] = useState('');
  const [selectedSupplierId, setSelectedSupplierId] = useState('');
  const [selectedProductId, setSelectedProductId] = useState('');
  const [color, setColor] = useState('');
  const [size, setSize] = useState('');
  const [inspectedQty, setInspectedQty] = useState('');
  const [dateStr, setDateStr] = useState(getTodayStr);

  const [supplierSearch, setSupplierSearch] = useState('');
  const [productSearch, setProductSearch] = useState('');

  // Step 2: Direct multiple defects list
  const [defectSearch, setDefectSearch] = useState('');
  const [defectCatFilter, setDefectCatFilter] = useState('all');
  const [showAllDefects, setShowAllDefects] = useState(false);
  const [draftDefects, setDraftDefects] = useState<DraftDefectItem[]>([]);

  // Step 3: Default disposition
  const [defaultDisposition, setDefaultDisposition] = useState<Disposition>('conserto');

  // Step 4: Notes & submission
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Quick-add modal
  const [quickModal, setQuickModal] = useState<'product' | 'supplier' | 'defect' | null>(null);
  const [quickName, setQuickName] = useState('');
  const [quickExtra, setQuickExtra] = useState('');
  const [quickCategory, setQuickCategory] = useState<string>('COSTURA');
  const [quickSeverity, setQuickSeverity] = useState<Severity>('maior');
  const [quickSaving, setQuickSaving] = useState(false);

  const recentColors = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const log of recentLogs) {
      const c = log.color?.trim();
      if (c && !seen.has(c.toUpperCase())) {
        seen.add(c.toUpperCase());
        list.push(c);
        if (list.length >= 8) break;
      }
    }
    return list;
  }, [recentLogs]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return activeProducts;
    return activeProducts.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.line.toLowerCase().includes(q)
    );
  }, [activeProducts, productSearch]);

  const filteredSuppliers = useMemo(() => {
    const q = supplierSearch.trim().toLowerCase();
    if (!q) return activeSuppliers;
    return activeSuppliers.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.code.toLowerCase().includes(q) ||
        s.segment.toLowerCase().includes(q)
    );
  }, [activeSuppliers, supplierSearch]);

  const defectCategories = useMemo(() => {
    const counts = new Map<string, number>();
    activeDefects.forEach((d) => counts.set(d.category, (counts.get(d.category) ?? 0) + 1));
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  }, [activeDefects]);

  const filteredDefects = useMemo(() => {
    const q = defectSearch.trim().toLowerCase();
    return activeDefects.filter((d) => {
      if (defectCatFilter !== 'all' && d.category !== defectCatFilter) return false;
      if (q && !d.name.toLowerCase().includes(q) && !d.category.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [activeDefects, defectCatFilter, defectSearch]);

  const selectedProduct = activeProducts.find((p) => p.id === selectedProductId);
  const selectedSupplier = activeSuppliers.find((s) => s.id === selectedSupplierId);

  const hasEmptyCatalogs =
    activeProducts.length === 0 || activeSuppliers.length === 0 || activeDefects.length === 0;

  const totalDefectUnits = useMemo(
    () => draftDefects.reduce((sum, item) => sum + item.quantity, 0),
    [draftDefects]
  );

  const dispositionTotals = useMemo(() => {
    const totals: Record<Disposition, number> = {
      conserto: 0,
      lavacao: 0,
      segunda: 0,
      nao_informada: 0,
    };
    draftDefects.forEach((item) => {
      totals[item.disposition] += item.quantity;
    });
    return totals;
  }, [draftDefects]);

  function handleSelectSize(nextSize: string) {
    setSize(nextSize);
    // Sync draft rows that still had the previous default size or empty size
    setDraftDefects((prev) =>
      prev.map((row) =>
        row.size === size || row.size === '' ? { ...row, size: nextSize } : row
      )
    );
  }

  function handleSelectDefaultDisposition(nextDisp: Disposition) {
    setDefaultDisposition(nextDisp);
    setDraftDefects((prev) => prev.map((row) => ({ ...row, disposition: nextDisp })));
  }

  function addDefectToDraft(defect: DefectType) {
    setFeedback(null);
    setDraftDefects((prev) => {
      const existingIdx = prev.findIndex(
        (item) =>
          item.defectType.id === defect.id &&
          item.size === size &&
          item.disposition === defaultDisposition
      );
      if (existingIdx >= 0) {
        return prev.map((item, idx) =>
          idx === existingIdx ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [
        ...prev,
        {
          rowKey: `${defect.id}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          defectType: defect,
          quantity: 1,
          size,
          disposition: defaultDisposition,
        },
      ];
    });
  }

  function updateDraftRow(
    rowKey: string,
    patch: Partial<Pick<DraftDefectItem, 'quantity' | 'size' | 'disposition'>>
  ) {
    setDraftDefects((prev) =>
      prev.map((row) => (row.rowKey === rowKey ? { ...row, ...patch } : row))
    );
  }

  function removeDraftRow(rowKey: string) {
    setDraftDefects((prev) => prev.filter((row) => row.rowKey !== rowKey));
  }

  async function handleSeedStarter() {
    setSeeding(true);
    setFeedback(null);
    try {
      await seedStarterCatalogs(user, {
        defects: defectTypes,
        suppliers: suppliers.length,
        products: products.length,
      });
      setFeedback({
        type: 'success',
        text: 'Lista padrão carregada! Agora você já pode selecionar e registrar os defeitos.',
      });
    } catch {
      setFeedback({
        type: 'error',
        text: 'Não foi possível carregar os itens iniciais. Tente novamente.',
      });
    } finally {
      setSeeding(false);
    }
  }

  async function handleQuickSave() {
    if (!quickName.trim() || !quickModal) return;
    setQuickSaving(true);
    try {
      if (quickModal === 'product') {
        const newId = await createProduct(user, {
          name: quickName.trim(),
          sku: quickExtra.trim(),
          line: 'Geral',
        });
        setSelectedProductId(newId);
      } else if (quickModal === 'supplier') {
        const newId = await createSupplier(user, {
          name: quickName.trim(),
          code: quickExtra.trim(),
          segment: 'Geral',
        });
        setSelectedSupplierId(newId);
      } else if (quickModal === 'defect') {
        const newId = await createDefectType(user, {
          name: quickName.trim(),
          category: quickCategory,
          severity: quickSeverity,
          description: quickExtra.trim(),
        });
        const newDefect: DefectType = {
          id: newId,
          ownerId: user.uid,
          orgDomain: '',
          name: quickName.trim(),
          category: quickCategory,
          severity: quickSeverity,
          description: quickExtra.trim(),
          active: true,
        };
        addDefectToDraft(newDefect);
      }
      setQuickModal(null);
      setQuickName('');
      setQuickExtra('');
    } finally {
      setQuickSaving(false);
    }
  }

  async function handleFinishInspection(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSupplier || !selectedProduct) {
      setFeedback({
        type: 'error',
        text: 'No Passo 1, selecione o fornecedor e o produto final antes de finalizar.',
      });
      return;
    }
    if (draftDefects.length === 0) {
      setFeedback({
        type: 'error',
        text: 'No Passo 2, toque em pelo menos 1 defeito para adicionar ao apontamento.',
      });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      const savedLines = await createInspectionBatch(user, {
        dateStr: dateStr || getTodayStr(),
        opCode,
        color,
        inspectedQty: inspectedQty ? Number(inspectedQty) : 0,
        product: selectedProduct,
        supplier: selectedSupplier,
        notes,
        items: draftDefects.map((item) => ({
          defectType: item.defectType,
          quantity: item.quantity,
          size: item.size,
          disposition: item.disposition,
        })),
      });

      setFeedback({
        type: 'success',
        text: `Apontamento finalizado! ${totalDefectUnits} peças registradas em ${savedLines} ${savedLines === 1 ? 'defeito' : 'defeitos'}${opCode ? ` · OP ${opCode}` : ''}${color ? ` · Cor ${color}` : ''}. OP, fornecedor e produto foram mantidos caso queira lançar outra cor/tamanho.`,
      });

      // Clear per-color/defect fields while keeping OP, Supplier & Product for rapid multi-color entry
      setDraftDefects([]);
      setColor('');
      setSize('');
      setInspectedQty('');
      setNotes('');
    } catch {
      setFeedback({
        type: 'error',
        text: 'Erro ao finalizar apontamento. Verifique sua conexão e tente novamente.',
      });
    } finally {
      setSaving(false);
    }
  }

  function handleResetAll() {
    setOpCode('');
    setSelectedSupplierId('');
    setSelectedProductId('');
    setColor('');
    setSize('');
    setInspectedQty('');
    setDraftDefects([]);
    setDefaultDisposition('conserto');
    setNotes('');
    setFeedback(null);
  }

  const inspectedNum = inspectedQty ? Number(inspectedQty) : 0;
  const defectPctOfColor =
    inspectedNum > 0 && totalDefectUnits > 0 ? (totalDefectUnits / inspectedNum) * 100 : null;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Apontamento de Defeitos
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Siga os 4 passos: informe a OP e cor, marque os defeitos com quantidades, escolha a disposição e finalize.
          </p>
        </div>
        {(opCode || selectedSupplierId || selectedProductId || draftDefects.length > 0) && (
          <button
            type="button"
            onClick={handleResetAll}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 transition-colors min-h-[44px] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Nova OP / Limpar tudo
          </button>
        )}
      </div>

      {/* Empty Catalogs Guided Banner */}
      {hasEmptyCatalogs && (
        <div className="bg-white border border-blue-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-slate-900">
              Complete suas listas para começar a apontar
            </h2>
            <p className="text-sm text-slate-600">
              Você precisa de ao menos 1 produto, 1 fornecedor e 1 defeito cadastrado. Carregue a lista inicial ou cadastre manualmente.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeedStarter}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-medium transition-colors min-h-[44px] whitespace-nowrap cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              {seeding ? 'Carregando...' : 'Carregar Lista Padrão'}
            </button>
            <button
              type="button"
              onClick={onGoToCatalogs}
              className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium transition-colors min-h-[44px] whitespace-nowrap cursor-pointer"
            >
              Ir para Cadastros
            </button>
          </div>
        </div>
      )}

      {/* Feedback Banner */}
      {feedback && (
        <div
          role="status"
          className={`rounded-xl border p-4 flex items-start gap-3 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
          )}
          <p className="text-sm font-medium leading-relaxed">{feedback.text}</p>
        </div>
      )}

      <form onSubmit={handleFinishInspection} className="space-y-6">
        {/* PASSO 1: OP, Fornecedor, Produto, Cor, Tamanho e Quantidade */}
        <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-6">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              1. OP, Fornecedor, Cor, Tamanho e Quantidade
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Identifique o lote que está sendo conferido agora.
            </p>
          </div>

          {/* OP + Quantidade da Cor + Data */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="op-code" className="block text-sm font-medium text-slate-700">
                Número da OP
              </label>
              <input
                id="op-code"
                type="text"
                maxLength={40}
                value={opCode}
                onChange={(e) => setOpCode(e.target.value)}
                placeholder="Ex: OP-2450"
                className="w-full h-12 px-3.5 rounded-xl border border-slate-200 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="color-qty" className="block text-sm font-medium text-slate-700">
                Quantidade (referente à cor)
              </label>
              <input
                id="color-qty"
                type="number"
                min={0}
                max={1000000}
                value={inspectedQty}
                onChange={(e) => setInspectedQty(e.target.value)}
                placeholder="Ex: 250 peças"
                className="w-full h-12 px-3.5 rounded-xl border border-slate-200 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="log-date" className="block text-sm font-medium text-slate-700">
                Data da Inspeção
              </label>
              <input
                id="log-date"
                type="date"
                value={dateStr}
                onChange={(e) => setDateStr(e.target.value)}
                required
                className="w-full h-12 px-3.5 rounded-xl border border-slate-200 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          {/* Cor & Tamanho */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-2 border-t border-slate-100">
            <div className="space-y-2">
              <label htmlFor="color-input" className="block text-sm font-medium text-slate-700">
                Cor
              </label>
              <input
                id="color-input"
                type="text"
                maxLength={60}
                value={color}
                onChange={(e) => setColor(e.target.value)}
                placeholder="Ex: Preto, Marinho, Mescla, Off White..."
                className="w-full h-12 px-3.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              {recentColors.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-xs text-slate-500 mr-1">Recentes:</span>
                  {recentColors.map((rc) => (
                    <button
                      key={rc}
                      type="button"
                      onClick={() => setColor(rc)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium min-h-[34px] cursor-pointer transition-colors ${
                        color.toLowerCase() === rc.toLowerCase()
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {rc}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="size-input" className="block text-sm font-medium text-slate-700">
                  Tamanho
                </label>
                {size && (
                  <span className="text-xs font-medium text-blue-700">Selecionado: {size}</span>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {STANDARD_SIZES.map((sz) => {
                  const active = size === sz;
                  return (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => handleSelectSize(active ? '' : sz)}
                      className={`min-w-[46px] h-11 px-3 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-slate-900 border-slate-900 text-white'
                          : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100'
                      }`}
                    >
                      {sz}
                    </button>
                  );
                })}
                <input
                  id="size-input"
                  type="text"
                  maxLength={20}
                  value={size}
                  onChange={(e) => handleSelectSize(e.target.value)}
                  placeholder="Outro (ex: 40)"
                  className="w-28 h-11 px-3 rounded-xl border border-slate-200 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            </div>
          </div>

          {/* Fornecedor */}
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-sm font-semibold text-slate-900">Fornecedor *</span>
                <p className="text-xs text-slate-500">
                  {selectedSupplier
                    ? `Selecionado: ${selectedSupplier.name}`
                    : 'Toque no fornecedor vinculado'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setQuickModal('supplier');
                  setQuickName('');
                  setQuickExtra('');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 min-h-[40px] cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Novo fornecedor
              </button>
            </div>

            {activeSuppliers.length > 6 && (
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={supplierSearch}
                  onChange={(e) => setSupplierSearch(e.target.value)}
                  placeholder="Buscar fornecedor..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 min-h-[44px]"
                />
              </div>
            )}

            {filteredSuppliers.length === 0 ? (
              <p className="text-sm text-slate-500 py-1">
                Nenhum fornecedor ativo encontrado. Clique em &quot;Novo fornecedor&quot; acima.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {filteredSuppliers.map((supplier) => {
                  const isSelected = supplier.id === selectedSupplierId;
                  return (
                    <button
                      key={supplier.id}
                      type="button"
                      onClick={() => setSelectedSupplierId(supplier.id)}
                      className={`min-h-[52px] px-4 py-2.5 rounded-xl border text-left transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                        isSelected
                          ? 'bg-slate-900 border-slate-900 text-white'
                          : 'bg-slate-50/70 border-slate-200 text-slate-900 hover:bg-slate-100'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold truncate">{supplier.name}</div>
                        {(supplier.code || supplier.segment) && (
                          <div
                            className={`text-xs truncate ${
                              isSelected ? 'text-slate-300' : 'text-slate-500'
                            }`}
                          >
                            {[supplier.code, supplier.segment].filter(Boolean).join(' · ')}
                          </div>
                        )}
                      </div>
                      {isSelected && <Check className="w-5 h-5 text-white shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Produto Final */}
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-sm font-semibold text-slate-900">Produto Final *</span>
                <p className="text-xs text-slate-500">
                  {selectedProduct
                    ? `Selecionado: ${selectedProduct.name}`
                    : 'Toque no produto / referência'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setQuickModal('product');
                  setQuickName('');
                  setQuickExtra('');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 min-h-[40px] cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Novo produto
              </button>
            </div>

            {activeProducts.length > 6 && (
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="Buscar produto ou código SKU..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 min-h-[44px]"
                />
              </div>
            )}

            {filteredProducts.length === 0 ? (
              <p className="text-sm text-slate-500 py-1">
                Nenhum produto ativo encontrado. Clique em &quot;Novo produto&quot; acima.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {filteredProducts.map((product) => {
                  const isSelected = product.id === selectedProductId;
                  return (
                    <button
                      key={product.id}
                      type="button"
                      onClick={() => setSelectedProductId(product.id)}
                      className={`min-h-[52px] px-4 py-2.5 rounded-xl border text-left transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                        isSelected
                          ? 'bg-slate-900 border-slate-900 text-white'
                          : 'bg-slate-50/70 border-slate-200 text-slate-900 hover:bg-slate-100'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold truncate">{product.name}</div>
                        {(product.sku || product.line) && (
                          <div
                            className={`text-xs truncate ${
                              isSelected ? 'text-slate-300' : 'text-slate-500'
                            }`}
                          >
                            {[product.sku, product.line].filter(Boolean).join(' · ')}
                          </div>
                        )}
                      </div>
                      {isSelected && <Check className="w-5 h-5 text-white shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* PASSO 2: Apontamento Direto de Múltiplos Defeitos */}
        <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                2. Apontar Defeitos e Quantidades
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Toque nos defeitos encontrados para adicioná-los e informe a quantidade de peças em cada um.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setQuickModal('defect');
                setQuickName('');
                setQuickExtra('');
                setQuickCategory(defectCatFilter !== 'all' ? defectCatFilter : 'COSTURA');
                setQuickSeverity('maior');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 min-h-[40px] cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Novo defeito
            </button>
          </div>

          {/* Search & Sector Bar */}
          <div className="flex flex-col sm:flex-row gap-3">
            {activeDefects.length > 5 && (
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={defectSearch}
                  onChange={(e) => setDefectSearch(e.target.value)}
                  placeholder="Buscar defeito (ex: furo, mancha, ponto aberto, botão)..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 min-h-[44px]"
                />
              </div>
            )}

            {defectCategories.length > 1 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => {
                    setDefectCatFilter('all');
                    setShowAllDefects(false);
                  }}
                  className={`px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer ${
                    defectCatFilter === 'all'
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  Setores ({defectCategories.length})
                </button>
                {defectCategories.map((cat) => (
                  <button
                    key={cat.name}
                    type="button"
                    onClick={() => setDefectCatFilter(cat.name)}
                    className={`px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer ${
                      defectCatFilter === cat.name
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {cat.name} ({cat.count})
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Defect Picker Grid */}
          {activeDefects.length > 20 &&
          defectCatFilter === 'all' &&
          !defectSearch.trim() &&
          !showAllDefects ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-slate-500">
                  Toque em um setor para escolher o defeito ou pesquise pelo nome acima:
                </p>
                <button
                  type="button"
                  onClick={() => setShowAllDefects(true)}
                  className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap cursor-pointer"
                >
                  Ver todos ({activeDefects.length})
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
                {defectCategories.map((cat) => (
                  <button
                    key={cat.name}
                    type="button"
                    onClick={() => setDefectCatFilter(cat.name)}
                    className="min-h-[54px] px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/80 hover:bg-slate-100 text-left transition-colors cursor-pointer"
                  >
                    <div className="text-sm font-semibold text-slate-900 truncate">{cat.name}</div>
                    <div className="text-xs font-mono tabular-nums text-slate-500 mt-0.5">
                      {cat.count} {cat.count === 1 ? 'defeito' : 'defeitos'}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : filteredDefects.length === 0 ? (
            <p className="text-sm text-slate-500 py-2">
              Nenhum defeito ativo encontrado. Clique em &quot;Novo defeito&quot; acima para adicionar.
            </p>
          ) : (
            <div className="space-y-3">
              {(defectCatFilter !== 'all' || showAllDefects) && !defectSearch.trim() && (
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>
                    Exibindo <strong className="text-slate-900">{filteredDefects.length}</strong>{' '}
                    defeitos{defectCatFilter !== 'all' ? ` do setor ${defectCatFilter}` : ''} — toque para adicionar
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setDefectCatFilter('all');
                      setShowAllDefects(false);
                    }}
                    className="font-medium text-blue-700 hover:underline cursor-pointer"
                  >
                    Voltar aos setores
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[340px] overflow-y-auto pr-1">
                {filteredDefects.map((defect) => {
                  const addedQty = draftDefects
                    .filter((d) => d.defectType.id === defect.id)
                    .reduce((acc, d) => acc + d.quantity, 0);
                  const sev = SEVERITY_META[defect.severity];

                  return (
                    <button
                      key={defect.id}
                      type="button"
                      onClick={() => addDefectToDraft(defect)}
                      className={`min-h-[56px] px-4 py-2.5 rounded-xl border text-left transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                        addedQty > 0
                          ? 'bg-blue-50 border-blue-400 text-slate-900'
                          : 'bg-slate-50/70 border-slate-200 text-slate-900 hover:bg-slate-100'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold truncate">{defect.name}</div>
                        <div className="text-xs mt-0.5 flex items-center gap-1.5 text-slate-500">
                          <span>{defect.category}</span>
                          <span aria-hidden="true">·</span>
                          <span className={`${sev.textColor} font-medium`}>{sev.label}</span>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-mono font-semibold tabular-nums ${
                          addedQty > 0
                            ? 'bg-blue-700 text-white'
                            : 'bg-white border border-slate-200 text-slate-700'
                        }`}
                      >
                        <Plus className="w-3.5 h-3.5" />
                        {addedQty > 0 ? `${addedQty} un.` : 'Add'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Lista Direta de Defeitos Adicionados nesta OP */}
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">
                Defeitos Apontados nesta OP ({draftDefects.length})
              </h3>
              {draftDefects.length > 0 && (
                <span className="font-mono text-sm font-bold tabular-nums text-blue-700">
                  Total: {totalDefectUnits} peças
                </span>
              )}
            </div>

            {draftDefects.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/60 p-5 text-center text-sm text-slate-500">
                Nenhum defeito adicionado ainda. Toque nos defeitos acima para montar sua lista (ex: Defeito X · 4 peças, Defeito Y · 6 peças).
              </div>
            ) : (
              <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
                {draftDefects.map((row) => (
                  <div
                    key={row.rowKey}
                    className="p-3.5 bg-white flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900">
                        {row.defectType.name}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {row.defectType.category} · {SEVERITY_META[row.defectType.severity].label}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      {/* Direct Quantity Control */}
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          aria-label={`Diminuir quantidade de ${row.defectType.name}`}
                          onClick={() =>
                            updateDraftRow(row.rowKey, {
                              quantity: Math.max(1, row.quantity - 1),
                            })
                          }
                          className="w-10 h-10 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 flex items-center justify-center text-slate-700 cursor-pointer"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <input
                          type="number"
                          min={1}
                          max={100000}
                          aria-label={`Quantidade de peças com ${row.defectType.name}`}
                          value={row.quantity}
                          onChange={(e) =>
                            updateDraftRow(row.rowKey, {
                              quantity: Math.max(1, Number(e.target.value) || 1),
                            })
                          }
                          className="w-16 h-10 text-center font-mono text-base font-bold tabular-nums rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                        <button
                          type="button"
                          aria-label={`Aumentar quantidade de ${row.defectType.name}`}
                          onClick={() =>
                            updateDraftRow(row.rowKey, {
                              quantity: Math.min(100000, row.quantity + 1),
                            })
                          }
                          className="w-10 h-10 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 flex items-center justify-center text-slate-700 cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                        <span className="text-xs text-slate-500 ml-0.5">peças</span>
                      </div>

                      {/* Row Size Override */}
                      <input
                        type="text"
                        maxLength={20}
                        aria-label={`Tamanho de ${row.defectType.name}`}
                        value={row.size}
                        onChange={(e) => updateDraftRow(row.rowKey, { size: e.target.value })}
                        placeholder="Tam."
                        className="w-20 h-10 px-2.5 rounded-lg border border-slate-200 text-xs font-mono text-center"
                      />

                      {/* Row Disposition Override */}
                      <select
                        aria-label={`Disposição de ${row.defectType.name}`}
                        value={row.disposition}
                        onChange={(e) =>
                          updateDraftRow(row.rowKey, {
                            disposition: e.target.value as Disposition,
                          })
                        }
                        className={`h-10 px-2.5 rounded-lg border text-xs font-semibold bg-white cursor-pointer ${
                          DISPOSITION_META[row.disposition].borderTint
                        } ${DISPOSITION_META[row.disposition].textColor}`}
                      >
                        <option value="conserto">Conserto</option>
                        <option value="lavacao">Lavação</option>
                        <option value="segunda">Segunda</option>
                      </select>

                      <button
                        type="button"
                        aria-label={`Remover ${row.defectType.name}`}
                        onClick={() => removeDraftRow(row.rowKey)}
                        className="w-10 h-10 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* PASSO 3: Disposição */}
        <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              3. Disposição das Peças
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Escolha o destino principal (ao tocar, aplica a todos os defeitos da lista; se precisar variar, ajuste na própria linha acima).
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {DISPOSITION_CHOICES.map((opt) => {
              const isSelected = defaultDisposition === opt.value;
              const meta = DISPOSITION_META[opt.value];
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handleSelectDefaultDisposition(opt.value)}
                  className={`min-h-[68px] p-4 rounded-xl border text-left transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                    isSelected
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : `${meta.bgTint} ${meta.borderTint} text-slate-900 hover:opacity-90`
                  }`}
                >
                  <div>
                    <div className="text-base font-bold">{opt.label}</div>
                    <div className={`text-xs mt-0.5 ${isSelected ? 'text-slate-300' : 'text-slate-600'}`}>
                      {opt.hint}
                    </div>
                  </div>
                  {isSelected && <Check className="w-5 h-5 text-white shrink-0" />}
                </button>
              );
            })}
          </div>
        </section>

        {/* PASSO 4: Finalizar Apontamento */}
        <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-4">
          <h2 className="font-display text-lg font-bold text-slate-900">
            4. Finalizar Apontamento
          </h2>

          <div className="space-y-1.5">
            <label htmlFor="log-notes" className="block text-sm font-medium text-slate-700">
              Observação geral (opcional)
            </label>
            <input
              id="log-notes"
              type="text"
              maxLength={300}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex: Lote conferido na mesa 3, aguardando retorno da costura..."
              className="w-full h-12 px-3.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="space-y-1 text-sm text-slate-700">
              <div className="font-semibold text-slate-900">
                {selectedSupplier ? selectedSupplier.name : 'Selecione o fornecedor'} ·{' '}
                {selectedProduct ? selectedProduct.name : 'Selecione o produto'}
              </div>
              <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-1">
                <span>OP: {opCode || 'Não informada'}</span>
                <span aria-hidden="true">·</span>
                <span>Cor: {color || 'Não informada'}</span>
                <span aria-hidden="true">·</span>
                <span>Tamanho: {size || 'Não informado'}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  Qtd. da cor: {inspectedNum > 0 ? `${inspectedNum} un.` : '—'}
                </span>
              </div>
              {draftDefects.length > 0 && (
                <div className="text-xs font-mono tabular-nums text-slate-800 pt-1">
                  <strong>{totalDefectUnits} peças</strong> em {draftDefects.length}{' '}
                  {draftDefects.length === 1 ? 'defeito' : 'defeitos'}
                  {defectPctOfColor !== null && ` (${defectPctOfColor.toFixed(1)}% da cor)`}
                  {' · '}
                  {[
                    dispositionTotals.conserto > 0
                      ? `Conserto: ${dispositionTotals.conserto}`
                      : null,
                    dispositionTotals.lavacao > 0
                      ? `Lavação: ${dispositionTotals.lavacao}`
                      : null,
                    dispositionTotals.segunda > 0
                      ? `Segunda: ${dispositionTotals.segunda}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={saving || !selectedSupplier || !selectedProduct || draftDefects.length === 0}
              className="w-full md:w-auto min-h-[52px] px-8 py-3 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:bg-slate-200 disabled:text-slate-500 text-white text-base font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {saving ? 'Finalizando...' : 'Finalizar Apontamento'}
            </button>
          </div>
        </section>
      </form>

      {/* Quick Add Modal */}
      {quickModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl p-6 space-y-4">
            <h3 className="font-display text-lg font-bold text-slate-900">
              {quickModal === 'product'
                ? 'Cadastrar Novo Produto'
                : quickModal === 'supplier'
                  ? 'Cadastrar Novo Fornecedor'
                  : 'Cadastrar Novo Defeito'}
            </h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Nome *</label>
                <input
                  type="text"
                  autoFocus
                  maxLength={quickModal === 'defect' ? 80 : 100}
                  value={quickName}
                  onChange={(e) => setQuickName(e.target.value)}
                  placeholder={
                    quickModal === 'product'
                      ? 'Ex: Camiseta Malha 30.1'
                      : quickModal === 'supplier'
                        ? 'Ex: Malharia Vale'
                        : 'Ex: COSTURA - PONTO ABERTO'
                  }
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              {quickModal === 'defect' ? (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Setor / Categoria
                    </label>
                    <select
                      value={quickCategory}
                      onChange={(e) => setQuickCategory(e.target.value)}
                      className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm bg-white"
                    >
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
                      value={quickSeverity}
                      onChange={(e) => setQuickSeverity(e.target.value as Severity)}
                      className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm bg-white"
                    >
                      <option value="critico">Crítico</option>
                      <option value="maior">Maior</option>
                      <option value="menor">Menor</option>
                    </select>
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {quickModal === 'product' ? 'SKU / Código (opcional)' : 'Código / CNPJ (opcional)'}
                  </label>
                  <input
                    type="text"
                    maxLength={30}
                    value={quickExtra}
                    onChange={(e) => setQuickExtra(e.target.value)}
                    placeholder={quickModal === 'product' ? 'Ex: PRD-105' : 'Ex: FOR-012'}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setQuickModal(null)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 min-h-[44px] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={quickSaving || !quickName.trim()}
                onClick={handleQuickSave}
                className="px-5 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-sm font-medium min-h-[44px] cursor-pointer"
              >
                {quickSaving ? 'Salvando...' : 'Salvar e Selecionar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
