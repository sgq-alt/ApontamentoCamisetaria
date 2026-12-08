import {
  DISPOSITION_META,
  type AnalyticsFilter,
  type DatePreset,
  type DefectLog,
  type Disposition,
  type QualityInsight,
  type Severity,
} from '../types/quality';

export interface RankedItem {
  id: string;
  name: string;
  subtitle?: string;
  total: number;
  occurrences: number;
  critico: number;
  maior: number;
  menor: number;
  pct: number;
  cumulativePct: number;
  topCrossName?: string;
}

export interface DatePoint {
  dateStr: string;
  label: string;
  total: number;
  critico: number;
  maior: number;
  menor: number;
  occurrences: number;
}

export interface QualityAnalyticsResult {
  filteredLogs: DefectLog[];
  totalDefectUnits: number;
  totalOccurrences: number;
  criticalUnits: number;
  criticalPct: number;
  openOccurrences: number;
  totalInspected: number;
  defectRatePct: number | null;
  periodDeltaPct: number | null;
  byDate: DatePoint[];
  byDefect: RankedItem[];
  bySupplier: RankedItem[];
  byProduct: RankedItem[];
  byDisposition: RankedItem[];
  bySize: RankedItem[];
  byColor: RankedItem[];
  insights: QualityInsight[];
  dateWindowLabel: string;
}

export function getTodayStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function shiftDays(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + deltaDays);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function formatShortDate(dateStr: string): string {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}`;
}

export function formatFullDate(dateStr: string): string {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function resolveDateBounds(
  preset: DatePreset,
  customStart: string,
  customEnd: string
): { start: string; end: string; label: string; windowDays: number | null } {
  const today = getTodayStr();
  switch (preset) {
    case 'today':
      return { start: today, end: today, label: 'Hoje', windowDays: 1 };
    case '7d':
      return { start: shiftDays(today, -6), end: today, label: 'Últimos 7 dias', windowDays: 7 };
    case '30d':
      return { start: shiftDays(today, -29), end: today, label: 'Últimos 30 dias', windowDays: 30 };
    case 'month': {
      const monthStart = `${today.slice(0, 7)}-01`;
      const dayNum = Number(today.slice(8, 10));
      return { start: monthStart, end: today, label: 'Mês atual', windowDays: dayNum };
    }
    case 'custom': {
      const start = customStart || shiftDays(today, -29);
      const end = customEnd || today;
      return {
        start: start <= end ? start : end,
        end: end >= start ? end : start,
        label: `${formatFullDate(start <= end ? start : end)} a ${formatFullDate(end >= start ? end : start)}`,
        windowDays: null,
      };
    }
    case 'all':
    default:
      return { start: '', end: '', label: 'Todo o período', windowDays: null };
  }
}

function matchesNonDateFilters(log: DefectLog, filter: AnalyticsFilter): boolean {
  if (filter.supplierId !== 'all' && log.supplierId !== filter.supplierId) return false;
  if (filter.defectTypeId !== 'all' && log.defectTypeId !== filter.defectTypeId) return false;
  if (filter.productId !== 'all' && log.productId !== filter.productId) return false;
  if (filter.severity !== 'all' && log.severity !== filter.severity) return false;
  const disp = log.disposition || 'nao_informada';
  if (filter.disposition !== 'all' && disp !== filter.disposition) return false;
  if (filter.size !== 'all' && (log.size || '') !== filter.size) return false;
  if (filter.searchQuery.trim()) {
    const q = filter.searchQuery.trim().toLowerCase();
    const dispLabel = DISPOSITION_META[disp]?.label ?? '';
    const hay = `${log.defectName} ${log.supplierName} ${log.productName} ${log.batchCode} ${log.color || ''} ${log.size || ''} ${dispLabel} ${log.notes} ${log.inspectorName}`.toLowerCase();
    if (!hay.includes(q)) return false;
  }
  return true;
}

function buildRanked(
  logs: DefectLog[],
  keyFn: (l: DefectLog) => { id: string; name: string; subtitle?: string; crossName?: string },
  totalUnits: number
): RankedItem[] {
  const map = new Map<
    string,
    {
      id: string;
      name: string;
      subtitle?: string;
      total: number;
      occurrences: number;
      critico: number;
      maior: number;
      menor: number;
      crossCounts: Map<string, number>;
    }
  >();

  for (const log of logs) {
    const info = keyFn(log);
    let entry = map.get(info.id);
    if (!entry) {
      entry = {
        id: info.id,
        name: info.name,
        subtitle: info.subtitle,
        total: 0,
        occurrences: 0,
        critico: 0,
        maior: 0,
        menor: 0,
        crossCounts: new Map(),
      };
      map.set(info.id, entry);
    }
    entry.total += log.quantity;
    entry.occurrences += 1;
    entry[log.severity] += log.quantity;
    if (info.crossName) {
      entry.crossCounts.set(info.crossName, (entry.crossCounts.get(info.crossName) ?? 0) + log.quantity);
    }
  }

  const sorted = Array.from(map.values()).sort((a, b) => b.total - a.total);
  let cumulative = 0;

  return sorted.map((item) => {
    const pct = totalUnits > 0 ? (item.total / totalUnits) * 100 : 0;
    cumulative += pct;
    let topCrossName: string | undefined;
    let maxCross = 0;
    item.crossCounts.forEach((count, name) => {
      if (count > maxCross) {
        maxCross = count;
        topCrossName = name;
      }
    });
    return {
      id: item.id,
      name: item.name,
      subtitle: item.subtitle,
      total: item.total,
      occurrences: item.occurrences,
      critico: item.critico,
      maior: item.maior,
      menor: item.menor,
      pct,
      cumulativePct: Math.min(100, cumulative),
      topCrossName,
    };
  });
}

function buildInsights(params: {
  filteredLogs: DefectLog[];
  allMatchingNonDate: DefectLog[];
  totalDefectUnits: number;
  criticalUnits: number;
  openOccurrences: number;
  periodDeltaPct: number | null;
  byDefect: RankedItem[];
  bySupplier: RankedItem[];
  byProduct: RankedItem[];
}): QualityInsight[] {
  const {
    filteredLogs,
    allMatchingNonDate,
    totalDefectUnits,
    criticalUnits,
    openOccurrences,
    periodDeltaPct,
    byDefect,
    bySupplier,
    byProduct,
  } = params;

  if (filteredLogs.length === 0) {
    return [
      {
        id: 'empty',
        level: 'info',
        title: 'Aguardando apontamentos no filtro atual',
        description: 'Não há ocorrências registradas para os filtros selecionados.',
        recommendation: 'Amplie o período de datas ou registre um novo apontamento de defeito.',
      },
    ];
  }

  const insights: QualityInsight[] = [];

  // 1. Pareto 80/20 concentration
  if (byDefect.length >= 1) {
    const top1 = byDefect[0];
    const vitalFew = byDefect.filter((_, idx) => idx === 0 || byDefect[idx - 1].cumulativePct < 75);
    const vitalNames = vitalFew
      .slice(0, 2)
      .map((d) => d.name)
      .join(' e ');
    const vitalShare = vitalFew.slice(0, 2).reduce((acc, d) => acc + d.pct, 0);

    insights.push({
      id: 'pareto-concentration',
      level: vitalShare >= 65 ? 'alerta' : 'info',
      title: `Foco Pareto: ${vitalShare.toFixed(0)}% concentrado nos principais defeitos`,
      description: `${vitalNames} respondem por ${vitalShare.toFixed(1)}% do total de peças com defeito (${top1.total} un. no líder "${top1.name}").`,
      recommendation: `Atacar a causa raiz de "${top1.name}" gera o maior retorno imediato na redução de retrabalho.`,
    });
  }

  // 2. Supplier spike / top offender
  if (bySupplier.length >= 1) {
    const topSup = bySupplier[0];
    const today = getTodayStr();
    const recent7Start = shiftDays(today, -6);
    const prev21Start = shiftDays(today, -27);
    const prev21End = shiftDays(today, -7);

    let spikeInsight: QualityInsight | null = null;
    for (const sup of bySupplier.slice(0, 5)) {
      const supLogs = allMatchingNonDate.filter((l) => l.supplierId === sup.id);
      const recentDaily =
        supLogs
          .filter((l) => l.dateStr >= recent7Start && l.dateStr <= today)
          .reduce((s, l) => s + l.quantity, 0) / 7;
      const baselineDaily =
        supLogs
          .filter((l) => l.dateStr >= prev21Start && l.dateStr <= prev21End)
          .reduce((s, l) => s + l.quantity, 0) / 21;

      if (baselineDaily > 0 && recentDaily > baselineDaily * 1.35 && recentDaily * 7 >= 3) {
        const risePct = ((recentDaily - baselineDaily) / baselineDaily) * 100;
        spikeInsight = {
          id: `supplier-spike-${sup.id}`,
          level: 'alerta',
          title: `Pico recente no fornecedor ${sup.name}`,
          description: `A média diária dos últimos 7 dias subiu ${risePct.toFixed(0)}% em relação às 3 semanas anteriores.`,
          recommendation: `Reforçar inspeção por amostragem no recebimento de lotes de ${sup.name}.`,
        };
        break;
      }
    }

    if (spikeInsight) {
      insights.push(spikeInsight);
    } else {
      insights.push({
        id: 'top-supplier',
        level: topSup.critico > 0 ? 'atencao' : 'info',
        title: `Fornecedor com maior incidência: ${topSup.name}`,
        description: `Concentra ${topSup.pct.toFixed(1)}% dos defeitos (${topSup.total} un., sendo ${topSup.critico} críticos)${topSup.topCrossName ? `, principalmente "${topSup.topCrossName}"` : ''}.`,
        recommendation: `Agendar alinhamento preventivo com ${topSup.name} sobre o padrão de qualidade entregue.`,
      });
    }
  }

  // 3. Product impact & cross-correlation
  if (byProduct.length >= 1) {
    const topProd = byProduct[0];
    const prodCritShare =
      criticalUnits > 0 ? ((topProd.critico / criticalUnits) * 100).toFixed(0) : '0';

    insights.push({
      id: 'top-product',
      level: topProd.critico > 0 ? 'atencao' : 'info',
      title: `Produto mais impactado: ${topProd.name}`,
      description: `${topProd.total} unidades afetadas (${topProd.pct.toFixed(1)}% do volume)${criticalUnits > 0 ? ` e ${prodCritShare}% dos defeitos críticos` : ''}${topProd.topCrossName ? `, majoritariamente ligadas a ${topProd.topCrossName}` : ''}.`,
      recommendation: topProd.topCrossName
        ? `Revisar lote e inspeção na linha de ${topProd.name} com foco no fornecedor ${topProd.topCrossName}.`
        : `Priorizar revisão do processo produtivo do item ${topProd.name}.`,
    });
  }

  // 4. Period trend or open backlog
  if (periodDeltaPct !== null) {
    const isUp = periodDeltaPct > 5;
    const isDown = periodDeltaPct < -5;
    insights.push({
      id: 'trend-delta',
      level: isUp ? 'alerta' : isDown ? 'positivo' : 'info',
      title: isUp
        ? `Aumento de ${periodDeltaPct.toFixed(0)}% em relação ao período anterior`
        : isDown
          ? `Redução de ${Math.abs(periodDeltaPct).toFixed(0)}% frente ao período anterior`
          : 'Volume estável em relação ao período anterior',
      description: `Total atual de ${totalDefectUnits} unidades defeituosas, com ${openOccurrences} apontamentos ainda pendentes de resolução.`,
      recommendation:
        openOccurrences > 0
          ? `Concluir a tratativa dos ${openOccurrences} apontamentos em aberto para fechar o ciclo corretivo.`
          : 'Todos os apontamentos do período já tiveram tratativa concluída.',
    });
  } else {
    insights.push({
      id: 'backlog-status',
      level: openOccurrences > 0 ? 'atencao' : 'positivo',
      title:
        openOccurrences > 0
          ? `${openOccurrences} apontamentos aguardando tratativa`
          : '100% das ocorrências do recorte foram resolvidas',
      description: `Dos ${filteredLogs.length} registros analisados, ${criticalUnits} unidades são de severidade crítica.`,
      recommendation:
        openOccurrences > 0
          ? 'Atualize o status dos itens na aba Histórico conforme as ações corretivas avançarem.'
          : 'Mantenha o registro contínuo no chão de fábrica para preservar a rastreabilidade.',
    });
  }

  return insights;
}

export function computeQualityAnalytics(
  logs: DefectLog[],
  filter: AnalyticsFilter
): QualityAnalyticsResult {
  const bounds = resolveDateBounds(filter.datePreset, filter.startDate, filter.endDate);
  const nonDateLogs = logs.filter((log) => matchesNonDateFilters(log, filter));

  const filteredLogs = nonDateLogs.filter((log) => {
    if (bounds.start && log.dateStr < bounds.start) return false;
    if (bounds.end && log.dateStr > bounds.end) return false;
    return true;
  });

  let totalDefectUnits = 0;
  let criticalUnits = 0;
  let openOccurrences = 0;
  let totalInspected = 0;

  const dateMap = new Map<string, DatePoint>();

  for (const log of filteredLogs) {
    totalDefectUnits += log.quantity;
    if (log.severity === 'critico') criticalUnits += log.quantity;
    if (log.status !== 'resolvido') openOccurrences += 1;
    totalInspected += log.inspectedQty || 0;

    let dp = dateMap.get(log.dateStr);
    if (!dp) {
      dp = {
        dateStr: log.dateStr,
        label: formatShortDate(log.dateStr),
        total: 0,
        critico: 0,
        maior: 0,
        menor: 0,
        occurrences: 0,
      };
      dateMap.set(log.dateStr, dp);
    }
    dp.total += log.quantity;
    dp[log.severity] += log.quantity;
    dp.occurrences += 1;
  }

  const byDate = Array.from(dateMap.values()).sort((a, b) => a.dateStr.localeCompare(b.dateStr));
  const criticalPct = totalDefectUnits > 0 ? (criticalUnits / totalDefectUnits) * 100 : 0;
  const defectRatePct = totalInspected > 0 ? (totalDefectUnits / totalInspected) * 100 : null;

  let periodDeltaPct: number | null = null;
  if (bounds.windowDays && bounds.start) {
    const prevEnd = shiftDays(bounds.start, -1);
    const prevStart = shiftDays(prevEnd, -(bounds.windowDays - 1));
    const prevUnits = nonDateLogs
      .filter((l) => l.dateStr >= prevStart && l.dateStr <= prevEnd)
      .reduce((acc, l) => acc + l.quantity, 0);
    if (prevUnits > 0) {
      periodDeltaPct = ((totalDefectUnits - prevUnits) / prevUnits) * 100;
    }
  }

  const byDefect = buildRanked(
    filteredLogs,
    (l) => ({
      id: l.defectTypeId,
      name: l.defectName,
      subtitle: l.defectCategory,
      crossName: l.productName,
    }),
    totalDefectUnits
  );

  const bySupplier = buildRanked(
    filteredLogs,
    (l) => ({
      id: l.supplierId,
      name: l.supplierName,
      crossName: l.defectName,
    }),
    totalDefectUnits
  );

  const byProduct = buildRanked(
    filteredLogs,
    (l) => ({
      id: l.productId,
      name: l.productName,
      crossName: l.supplierName,
    }),
    totalDefectUnits
  );

  const byDisposition = buildRanked(
    filteredLogs,
    (l) => {
      const d = (l.disposition || 'nao_informada') as Disposition;
      return {
        id: d,
        name: DISPOSITION_META[d]?.label ?? 'Não informada',
        crossName: l.defectName,
      };
    },
    totalDefectUnits
  );

  const bySize = buildRanked(
    filteredLogs.filter((l) => Boolean(l.size?.trim())),
    (l) => ({
      id: (l.size || '').trim(),
      name: `Tamanho ${(l.size || '').trim()}`,
      crossName: l.defectName,
    }),
    totalDefectUnits
  );

  const byColor = buildRanked(
    filteredLogs.filter((l) => Boolean(l.color?.trim())),
    (l) => ({
      id: (l.color || '').trim().toUpperCase(),
      name: (l.color || '').trim(),
      crossName: l.defectName,
    }),
    totalDefectUnits
  );

  const insights = buildInsights({
    filteredLogs,
    allMatchingNonDate: nonDateLogs,
    totalDefectUnits,
    criticalUnits,
    openOccurrences,
    periodDeltaPct,
    byDefect,
    bySupplier,
    byProduct,
  });

  return {
    filteredLogs,
    totalDefectUnits,
    totalOccurrences: filteredLogs.length,
    criticalUnits,
    criticalPct,
    openOccurrences,
    totalInspected,
    defectRatePct,
    periodDeltaPct,
    byDate,
    byDefect,
    bySupplier,
    byProduct,
    byDisposition,
    bySize,
    byColor,
    insights,
    dateWindowLabel: bounds.label,
  };
}

export function severityLabel(severity: Severity): string {
  return severity === 'critico' ? 'Crítico' : severity === 'maior' ? 'Maior' : 'Menor';
}
