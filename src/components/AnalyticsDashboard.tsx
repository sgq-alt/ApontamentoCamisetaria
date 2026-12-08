import { useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Info,
  Plus,
  TrendingUp,
} from 'lucide-react';
import type { DatePoint, QualityAnalyticsResult, RankedItem } from '../services/analytics';
import {
  DISPOSITION_META,
  type AnalyticsFilter,
  type DefectType,
  type Disposition,
  type Product,
  type QualityInsight,
  type Supplier,
} from '../types/quality';
import { FilterBar } from './FilterBar';

interface AnalyticsDashboardProps {
  analytics: QualityAnalyticsResult;
  filter: AnalyticsFilter;
  onFilterChange: (next: AnalyticsFilter) => void;
  suppliers: Supplier[];
  defectTypes: DefectType[];
  products: Product[];
  onExportPDF: () => void;
  onExportExcel: () => void;
  onGoToLogger: () => void;
}

const INSIGHT_STYLE: Record<
  QualityInsight['level'],
  { label: string; bg: string; border: string; text: string; icon: typeof AlertTriangle }
> = {
  alerta: {
    label: 'Alerta Prioritário',
    bg: 'bg-red-50/70',
    border: 'border-red-200',
    text: 'text-red-800',
    icon: AlertTriangle,
  },
  atencao: {
    label: 'Ponto de Atenção',
    bg: 'bg-amber-50/70',
    border: 'border-amber-200',
    text: 'text-amber-800',
    icon: TrendingUp,
  },
  positivo: {
    label: 'Evolução Positiva',
    bg: 'bg-emerald-50/70',
    border: 'border-emerald-200',
    text: 'text-emerald-800',
    icon: CheckCircle2,
  },
  info: {
    label: 'Resumo Analítico',
    bg: 'bg-slate-50',
    border: 'border-slate-200',
    text: 'text-slate-800',
    icon: Info,
  },
};

function DateTrendChart({ data }: { data: DatePoint[] }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <div className="h-56 flex items-center justify-center text-sm text-slate-500">
        Sem ocorrências registradas para o período selecionado.
      </div>
    );
  }

  const displayData = data.slice(-24);
  const maxTotal = Math.max(...displayData.map((d) => d.total), 1);
  const activePoint = hoveredIdx !== null ? displayData[hoveredIdx] : null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 min-h-[24px]">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-red-600 inline-block" />
            Crítico
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-amber-500 inline-block" />
            Maior
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-slate-500 inline-block" />
            Menor
          </span>
        </div>

        {activePoint ? (
          <div className="font-mono tabular-nums text-slate-900 font-medium">
            {activePoint.label}: {activePoint.total} un. ({activePoint.critico} crít. ·{' '}
            {activePoint.maior} maior · {activePoint.menor} menor)
          </div>
        ) : (
          <div className="text-slate-400">Passe ou toque em uma barra para detalhar</div>
        )}
      </div>

      <div className="h-52 flex items-end gap-1.5 sm:gap-2 pt-4 pb-1 border-b border-slate-200 overflow-x-auto">
        {displayData.map((pt, idx) => {
          const totalHeightPct = Math.max(4, (pt.total / maxTotal) * 100);
          const critPct = pt.total > 0 ? (pt.critico / pt.total) * 100 : 0;
          const maiorPct = pt.total > 0 ? (pt.maior / pt.total) * 100 : 0;
          const menorPct = Math.max(0, 100 - critPct - maiorPct);

          return (
            <button
              key={pt.dateStr}
              type="button"
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              onClick={() => setHoveredIdx(idx === hoveredIdx ? null : idx)}
              className="flex-1 min-w-[22px] max-w-[44px] h-full flex flex-col justify-end items-center group cursor-pointer focus:outline-none"
              aria-label={`${pt.label}: ${pt.total} defeitos`}
            >
              <span className="text-[10px] font-mono tabular-nums text-slate-500 mb-1 opacity-80 group-hover:opacity-100">
                {pt.total}
              </span>
              <div
                style={{ height: `${totalHeightPct}%` }}
                className={`w-full rounded-t-md overflow-hidden flex flex-col justify-end transition-opacity ${
                  hoveredIdx !== null && hoveredIdx !== idx ? 'opacity-50' : 'opacity-100'
                }`}
              >
                {pt.menor > 0 && (
                  <div style={{ height: `${menorPct}%` }} className="w-full bg-slate-500" />
                )}
                {pt.maior > 0 && (
                  <div style={{ height: `${maiorPct}%` }} className="w-full bg-amber-500" />
                )}
                {pt.critico > 0 && (
                  <div style={{ height: `${critPct}%` }} className="w-full bg-red-600" />
                )}
              </div>
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-1 text-[11px] font-mono tabular-nums text-slate-500 overflow-x-auto">
        {displayData.map((pt, idx) => {
          const showLabel =
            displayData.length <= 10 ||
            idx === 0 ||
            idx === displayData.length - 1 ||
            idx % Math.ceil(displayData.length / 7) === 0;
          return (
            <span
              key={pt.dateStr}
              className="flex-1 min-w-[22px] max-w-[44px] text-center truncate"
            >
              {showLabel ? pt.label : ''}
            </span>
          );
        })}
      </div>
    </div>
  );
}

function RankedBreakdownList({
  items,
  selectedId,
  onSelect,
  emptyLabel,
  showCumulative,
}: {
  items: RankedItem[];
  selectedId: string;
  onSelect: (id: string) => void;
  emptyLabel: string;
  showCumulative?: boolean;
}) {
  if (items.length === 0) {
    return <p className="text-sm text-slate-500 py-8 text-center">{emptyLabel}</p>;
  }

  const topItems = items.slice(0, 8);
  const maxVal = Math.max(...topItems.map((i) => i.total), 1);

  return (
    <div className="space-y-3">
      {topItems.map((item, idx) => {
        const isSelected = selectedId === item.id;
        const barWidthPct = Math.max(4, (item.total / maxVal) * 100);
        const critShare = item.total > 0 ? (item.critico / item.total) * 100 : 0;
        const maiorShare = item.total > 0 ? (item.maior / item.total) * 100 : 0;
        const menorShare = Math.max(0, 100 - critShare - maiorShare);

        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelect(isSelected ? 'all' : item.id)}
            className={`w-full text-left p-2.5 -mx-2.5 rounded-xl transition-colors cursor-pointer ${
              isSelected ? 'bg-blue-50 ring-1 ring-blue-300' : 'hover:bg-slate-50'
            }`}
          >
            <div className="flex items-baseline justify-between gap-2 mb-1.5">
              <div className="min-w-0 flex items-baseline gap-2">
                <span className="font-mono text-xs text-slate-400 tabular-nums shrink-0">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <span className="text-sm font-medium text-slate-900 truncate">{item.name}</span>
                {item.topCrossName && (
                  <span className="hidden sm:inline text-xs text-slate-500 truncate">
                    · {item.topCrossName}
                  </span>
                )}
              </div>
              <div className="font-mono text-xs tabular-nums text-slate-700 shrink-0">
                <strong className="text-slate-900">{item.total}</strong> ({item.pct.toFixed(1)}%)
                {showCumulative && (
                  <span className="text-slate-400 ml-1.5">
                    acum. {item.cumulativePct.toFixed(0)}%
                  </span>
                )}
              </div>
            </div>

            <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                style={{ width: `${barWidthPct}%` }}
                className="h-full flex rounded-full overflow-hidden"
              >
                {item.critico > 0 && (
                  <div style={{ width: `${critShare}%` }} className="h-full bg-red-600" />
                )}
                {item.maior > 0 && (
                  <div style={{ width: `${maiorShare}%` }} className="h-full bg-amber-500" />
                )}
                {item.menor > 0 && (
                  <div style={{ width: `${menorShare}%` }} className="h-full bg-slate-500" />
                )}
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}

export function AnalyticsDashboard({
  analytics,
  filter,
  onFilterChange,
  suppliers,
  defectTypes,
  products,
  onExportPDF,
  onExportExcel,
  onGoToLogger,
}: AnalyticsDashboardProps) {
  const topDefect = analytics.byDefect[0];
  const topSupplier = analytics.bySupplier[0];

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header + Export Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Painel de Qualidade e Análises
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Visão em tempo real · {analytics.dateWindowLabel}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onExportPDF}
            disabled={analytics.totalOccurrences === 0}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-800 text-sm font-medium min-h-[44px] whitespace-nowrap cursor-pointer"
          >
            <FileText className="w-4 h-4 text-red-600" />
            Exportar PDF
          </button>
          <button
            type="button"
            onClick={onExportExcel}
            disabled={analytics.totalOccurrences === 0}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-800 text-sm font-medium min-h-[44px] whitespace-nowrap cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
            Exportar Excel
          </button>
          <button
            type="button"
            onClick={onGoToLogger}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold min-h-[44px] whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Registrar Defeito
          </button>
        </div>
      </div>

      {/* Filters */}
      <FilterBar
        filter={filter}
        onChange={onFilterChange}
        suppliers={suppliers}
        defectTypes={defectTypes}
        products={products}
      />

      {/* 4-Column KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2">
          <div className="text-xs font-medium text-slate-500">Total de Peças c/ Defeito</div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-mono text-3xl font-bold tabular-nums text-slate-900">
              {analytics.totalDefectUnits}
            </span>
            {analytics.periodDeltaPct !== null && (
              <span
                className={`inline-flex items-center gap-0.5 text-xs font-mono font-semibold tabular-nums ${
                  analytics.periodDeltaPct > 0 ? 'text-red-700' : 'text-emerald-700'
                }`}
              >
                {analytics.periodDeltaPct > 0 ? (
                  <ArrowUpRight className="w-3.5 h-3.5" />
                ) : (
                  <ArrowDownRight className="w-3.5 h-3.5" />
                )}
                {Math.abs(analytics.periodDeltaPct).toFixed(0)}%
              </span>
            )}
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums">
            {analytics.totalOccurrences} apontamentos ·{' '}
            {analytics.defectRatePct !== null
              ? `${analytics.defectRatePct.toFixed(2)}% do inspecionado`
              : `${analytics.openOccurrences} em aberto`}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2">
          <div className="text-xs font-medium text-slate-500">Defeitos Críticos</div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-mono text-3xl font-bold tabular-nums text-red-700">
              {analytics.criticalUnits}
            </span>
            <span className="font-mono text-sm font-semibold tabular-nums text-red-700">
              {analytics.criticalPct.toFixed(1)}%
            </span>
          </div>
          <div className="text-xs text-slate-500">
            {analytics.criticalUnits > 0
              ? 'Impactam diretamente a liberação do lote'
              : 'Nenhuma ocorrência crítica no período'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2">
          <div className="text-xs font-medium text-slate-500">Principal Defeito (Ofensor #1)</div>
          <div className="text-lg font-bold text-slate-900 truncate">
            {topDefect ? topDefect.name : '—'}
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums">
            {topDefect
              ? `${topDefect.total} un. (${topDefect.pct.toFixed(1)}% do total)`
              : 'Sem registros no filtro'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2">
          <div className="text-xs font-medium text-slate-500">Fornecedor c/ Maior Incidência</div>
          <div className="text-lg font-bold text-slate-900 truncate">
            {topSupplier ? topSupplier.name : '—'}
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums">
            {topSupplier
              ? `${topSupplier.total} un. (${topSupplier.pct.toFixed(1)}% do total)`
              : 'Sem registros no filtro'}
          </div>
        </div>
      </section>

      {/* Real-Time Insights Panel */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Insights e Tomada de Decisão Rápida
          </h2>
          <span className="text-xs text-slate-500">Atualização automática</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {analytics.insights.map((ins) => {
            const style = INSIGHT_STYLE[ins.level];
            const Icon = style.icon;
            return (
              <div
                key={ins.id}
                className={`rounded-2xl border p-5 space-y-2 ${style.bg} ${style.border}`}
              >
                <div className={`flex items-center gap-2 text-xs font-semibold ${style.text}`}>
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{style.label}</span>
                </div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900">{ins.title}</h3>
                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                  {ins.description}
                </p>
                <p className="text-xs text-slate-600 pt-1 border-t border-slate-200/70">
                  <strong>Ação recomendada:</strong> {ins.recommendation}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Visual Charts Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Evolution by Date */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Evolução por Data
            </h2>
            <p className="text-xs text-slate-500">
              Volume diário de peças com defeito por nível de severidade
            </p>
          </div>
          <DateTrendChart data={analytics.byDate} />
        </div>

        {/* Pareto by Defect */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Pareto por Tipo de Defeito
              </h2>
              <p className="text-xs text-slate-500">
                Toque em um defeito para filtrar todo o painel
              </p>
            </div>
            {filter.defectTypeId !== 'all' && (
              <button
                type="button"
                onClick={() => onFilterChange({ ...filter, defectTypeId: 'all' })}
                className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
              >
                Limpar defeito
              </button>
            )}
          </div>
          <RankedBreakdownList
            items={analytics.byDefect}
            selectedId={filter.defectTypeId}
            onSelect={(id) => onFilterChange({ ...filter, defectTypeId: id })}
            emptyLabel="Nenhum defeito encontrado neste filtro."
            showCumulative
          />
        </div>

        {/* By Supplier */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Ranking por Fornecedor
              </h2>
              <p className="text-xs text-slate-500">
                Fornecedores ordenados por impacto · clique para filtrar
              </p>
            </div>
            {filter.supplierId !== 'all' && (
              <button
                type="button"
                onClick={() => onFilterChange({ ...filter, supplierId: 'all' })}
                className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
              >
                Limpar fornecedor
              </button>
            )}
          </div>
          <RankedBreakdownList
            items={analytics.bySupplier}
            selectedId={filter.supplierId}
            onSelect={(id) => onFilterChange({ ...filter, supplierId: id })}
            emptyLabel="Nenhum fornecedor encontrado neste filtro."
          />
        </div>

        {/* By Product */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Incidência por Produto Final
              </h2>
              <p className="text-xs text-slate-500">
                Produtos finais com mais defeitos · clique para filtrar
              </p>
            </div>
            {filter.productId !== 'all' && (
              <button
                type="button"
                onClick={() => onFilterChange({ ...filter, productId: 'all' })}
                className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
              >
                Limpar produto
              </button>
            )}
          </div>
          <RankedBreakdownList
            items={analytics.byProduct}
            selectedId={filter.productId}
            onSelect={(id) => onFilterChange({ ...filter, productId: id })}
            emptyLabel="Nenhum produto encontrado neste filtro."
          />
        </div>

        {/* By Disposition */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Disposição das Peças
              </h2>
              <p className="text-xs text-slate-500">
                Conserto, Lavação e Segunda · clique para filtrar
              </p>
            </div>
            {filter.disposition !== 'all' && (
              <button
                type="button"
                onClick={() => onFilterChange({ ...filter, disposition: 'all' })}
                className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
              >
                Limpar
              </button>
            )}
          </div>

          {analytics.byDisposition.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">
              Nenhuma disposição registrada neste filtro.
            </p>
          ) : (
            <div className="space-y-3">
              {analytics.byDisposition.map((item) => {
                const dispKey = item.id as Disposition;
                const meta = DISPOSITION_META[dispKey] || DISPOSITION_META.nao_informada;
                const isSelected = filter.disposition === dispKey;
                const barColor =
                  dispKey === 'conserto'
                    ? 'bg-blue-600'
                    : dispKey === 'lavacao'
                      ? 'bg-amber-500'
                      : dispKey === 'segunda'
                        ? 'bg-red-600'
                        : 'bg-slate-400';

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      onFilterChange({
                        ...filter,
                        disposition: isSelected ? 'all' : dispKey,
                      })
                    }
                    className={`w-full text-left p-2.5 -mx-2.5 rounded-xl transition-colors cursor-pointer ${
                      isSelected ? 'bg-blue-50 ring-1 ring-blue-300' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2 mb-1.5">
                      <div className="min-w-0 flex items-baseline gap-2">
                        <span className={`text-sm font-semibold ${meta.textColor}`}>
                          {meta.label}
                        </span>
                        {item.topCrossName && (
                          <span className="text-xs text-slate-500 truncate">
                            · {item.topCrossName}
                          </span>
                        )}
                      </div>
                      <div className="font-mono text-xs tabular-nums text-slate-700 shrink-0">
                        <strong className="text-slate-900">{item.total}</strong> (
                        {item.pct.toFixed(1)}%)
                      </div>
                    </div>
                    <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        style={{ width: `${Math.max(4, item.pct)}%` }}
                        className={`h-full rounded-full ${barColor}`}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* By Size */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Incidência por Tamanho
              </h2>
              <p className="text-xs text-slate-500">
                Grade com maior ocorrência · clique para filtrar
              </p>
            </div>
            {filter.size !== 'all' && (
              <button
                type="button"
                onClick={() => onFilterChange({ ...filter, size: 'all' })}
                className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
              >
                Limpar
              </button>
            )}
          </div>
          <RankedBreakdownList
            items={analytics.bySize}
            selectedId={filter.size}
            onSelect={(id) => onFilterChange({ ...filter, size: id })}
            emptyLabel="Nenhum tamanho informado neste filtro."
          />
        </div>

        {/* By Color */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Incidência por Cor
              </h2>
              <p className="text-xs text-slate-500">
                Cores com maior volume · clique para buscar
              </p>
            </div>
            {filter.searchQuery.trim() !== '' && (
              <button
                type="button"
                onClick={() => onFilterChange({ ...filter, searchQuery: '' })}
                className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
              >
                Limpar busca
              </button>
            )}
          </div>
          <RankedBreakdownList
            items={analytics.byColor}
            selectedId={filter.searchQuery.trim().toUpperCase()}
            onSelect={(id) => {
              if (id === 'all') {
                onFilterChange({ ...filter, searchQuery: '' });
                return;
              }
              const matched = analytics.byColor.find((c) => c.id === id);
              onFilterChange({
                ...filter,
                searchQuery: matched ? matched.name : id,
              });
            }}
            emptyLabel="Nenhuma cor informada neste filtro."
          />
        </div>
      </section>
    </div>
  );
}
