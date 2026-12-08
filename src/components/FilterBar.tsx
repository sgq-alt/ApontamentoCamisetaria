import { RotateCcw, Search } from 'lucide-react';
import {
  STANDARD_SIZES,
  type AnalyticsFilter,
  type DatePreset,
  type DefectType,
  type Disposition,
  type Product,
  type Severity,
  type Supplier,
} from '../types/quality';

interface FilterBarProps {
  filter: AnalyticsFilter;
  onChange: (next: AnalyticsFilter) => void;
  suppliers: Supplier[];
  defectTypes: DefectType[];
  products: Product[];
}

const DATE_PRESETS: Array<{ value: DatePreset; label: string }> = [
  { value: 'today', label: 'Hoje' },
  { value: '7d', label: '7 dias' },
  { value: '30d', label: '30 dias' },
  { value: 'month', label: 'Este mês' },
  { value: 'all', label: 'Tudo' },
  { value: 'custom', label: 'Datas' },
];

export function FilterBar({
  filter,
  onChange,
  suppliers,
  defectTypes,
  products,
}: FilterBarProps) {
  const hasActiveFilter =
    filter.datePreset !== '30d' ||
    filter.supplierId !== 'all' ||
    filter.defectTypeId !== 'all' ||
    filter.productId !== 'all' ||
    filter.severity !== 'all' ||
    filter.disposition !== 'all' ||
    filter.size !== 'all' ||
    filter.searchQuery.trim() !== '';

  function resetFilters() {
    onChange({
      datePreset: '30d',
      startDate: '',
      endDate: '',
      supplierId: 'all',
      defectTypeId: 'all',
      productId: 'all',
      severity: 'all',
      disposition: 'all',
      size: 'all',
      searchQuery: '',
    });
  }

  return (
    <section
      aria-label="Filtros de análise"
      className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        {/* Date Presets */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto">
          {DATE_PRESETS.map((preset) => (
            <button
              key={preset.value}
              type="button"
              onClick={() => onChange({ ...filter, datePreset: preset.value })}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[36px] cursor-pointer ${
                filter.datePreset === preset.value
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>

        {/* Search + Clear */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filter.searchQuery}
              onChange={(e) => onChange({ ...filter, searchQuery: e.target.value })}
              placeholder="Buscar OP, cor, tamanho, defeito..."
              className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 px-3 h-10 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Limpar
            </button>
          )}
        </div>
      </div>

      {/* Custom Date Range if selected */}
      {filter.datePreset === 'custom' && (
        <div className="grid grid-cols-2 sm:flex sm:items-center gap-3 pt-1">
          <div className="flex items-center gap-2">
            <label htmlFor="filter-start" className="text-xs font-medium text-slate-600">
              De:
            </label>
            <input
              id="filter-start"
              type="date"
              value={filter.startDate}
              onChange={(e) => onChange({ ...filter, startDate: e.target.value })}
              className="h-10 px-3 rounded-xl border border-slate-200 text-xs font-mono tabular-nums w-full sm:w-auto"
            />
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="filter-end" className="text-xs font-medium text-slate-600">
              Até:
            </label>
            <input
              id="filter-end"
              type="date"
              value={filter.endDate}
              onChange={(e) => onChange({ ...filter, endDate: e.target.value })}
              className="h-10 px-3 rounded-xl border border-slate-200 text-xs font-mono tabular-nums w-full sm:w-auto"
            />
          </div>
        </div>
      )}

      {/* Dimension Dropdowns */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
        <select
          aria-label="Filtrar por Produto Final"
          value={filter.productId}
          onChange={(e) => onChange({ ...filter, productId: e.target.value })}
          className="h-10 px-3 rounded-xl border border-slate-200 text-xs sm:text-sm bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
        >
          <option value="all">Todos os Produtos</option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filtrar por Fornecedor"
          value={filter.supplierId}
          onChange={(e) => onChange({ ...filter, supplierId: e.target.value })}
          className="h-10 px-3 rounded-xl border border-slate-200 text-xs sm:text-sm bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
        >
          <option value="all">Todos Fornecedores</option>
          {suppliers.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filtrar por Defeito"
          value={filter.defectTypeId}
          onChange={(e) => onChange({ ...filter, defectTypeId: e.target.value })}
          className="h-10 px-3 rounded-xl border border-slate-200 text-xs sm:text-sm bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
        >
          <option value="all">Todos os Defeitos</option>
          {defectTypes.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filtrar por Disposição"
          value={filter.disposition}
          onChange={(e) =>
            onChange({ ...filter, disposition: e.target.value as Disposition | 'all' })
          }
          className="h-10 px-3 rounded-xl border border-slate-200 text-xs sm:text-sm bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
        >
          <option value="all">Todas Disposições</option>
          <option value="conserto">Conserto</option>
          <option value="lavacao">Lavação</option>
          <option value="segunda">Segunda</option>
          <option value="nao_informada">Não informada</option>
        </select>

        <select
          aria-label="Filtrar por Tamanho"
          value={filter.size}
          onChange={(e) => onChange({ ...filter, size: e.target.value })}
          className="h-10 px-3 rounded-xl border border-slate-200 text-xs sm:text-sm bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
        >
          <option value="all">Todos Tamanhos</option>
          {STANDARD_SIZES.map((sz) => (
            <option key={sz} value={sz}>
              Tam. {sz}
            </option>
          ))}
        </select>

        <select
          aria-label="Filtrar por Severidade"
          value={filter.severity}
          onChange={(e) => onChange({ ...filter, severity: e.target.value as Severity | 'all' })}
          className="h-10 px-3 rounded-xl border border-slate-200 text-xs sm:text-sm bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600"
        >
          <option value="all">Todas Severidades</option>
          <option value="critico">Críticos</option>
          <option value="maior">Maiores</option>
          <option value="menor">Menores</option>
        </select>
      </div>
    </section>
  );
}
