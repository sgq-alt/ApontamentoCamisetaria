import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { DISPOSITION_META, STATUS_META, type AnalyticsFilter } from '../types/quality';
import { formatFullDate, getTodayStr, severityLabel, type QualityAnalyticsResult } from './analytics';

export interface ExportContext {
  analytics: QualityAnalyticsResult;
  filter: AnalyticsFilter;
  supplierName?: string;
  defectName?: string;
  productName?: string;
}

function buildFilterSummaryText(ctx: ExportContext): string {
  const parts = [`Período: ${ctx.analytics.dateWindowLabel}`];
  if (ctx.supplierName) parts.push(`Fornecedor: ${ctx.supplierName}`);
  if (ctx.defectName) parts.push(`Defeito: ${ctx.defectName}`);
  if (ctx.productName) parts.push(`Produto: ${ctx.productName}`);
  if (ctx.filter.disposition !== 'all') {
    parts.push(`Disposição: ${DISPOSITION_META[ctx.filter.disposition].label}`);
  }
  if (ctx.filter.size !== 'all') parts.push(`Tamanho: ${ctx.filter.size}`);
  if (ctx.filter.severity !== 'all') parts.push(`Severidade: ${severityLabel(ctx.filter.severity)}`);
  return parts.join('  |  ');
}

export function exportToExcel(ctx: ExportContext): void {
  const wb = XLSX.utils.book_new();
  const { analytics } = ctx;

  // Sheet 1: Resumo Executivo
  const summaryRows = [
    { Indicador: 'Relatório', Valor: 'Controle de Qualidade — Resumo Gerencial' },
    { Indicador: 'Data de Geração', Valor: formatFullDate(getTodayStr()) },
    { Indicador: 'Filtros Aplicados', Valor: buildFilterSummaryText(ctx) },
    { Indicador: 'Total de Peças com Defeito', Valor: analytics.totalDefectUnits },
    { Indicador: 'Total de Apontamentos', Valor: analytics.totalOccurrences },
    {
      Indicador: 'Defeitos Críticos (un. / %)',
      Valor: `${analytics.criticalUnits} (${analytics.criticalPct.toFixed(1)}%)`,
    },
    { Indicador: 'Apontamentos em Aberto/Tratativa', Valor: analytics.openOccurrences },
    {
      Indicador: 'Taxa Média de Defeito (Lotes Informados)',
      Valor:
        analytics.defectRatePct !== null
          ? `${analytics.defectRatePct.toFixed(2)}% (${analytics.totalInspected} inspecionadas)`
          : 'Não informada',
    },
    { Indicador: '', Valor: '' },
    { Indicador: 'INSIGHTS AUTOMÁTICOS', Valor: 'RECOMENDAÇÃO' },
    ...analytics.insights.map((ins) => ({
      Indicador: `${ins.title} — ${ins.description}`,
      Valor: ins.recommendation,
    })),
  ];
  const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
  wsSummary['!cols'] = [{ wch: 52 }, { wch: 62 }];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Resumo Executivo');

  // Sheet 2: Por Defeito (Pareto)
  const defectRows = analytics.byDefect.map((item, idx) => ({
    Posição: idx + 1,
    Defeito: item.name,
    Categoria: item.subtitle ?? '',
    'Qtd. Total': item.total,
    Apontamentos: item.occurrences,
    Críticos: item.critico,
    Maiores: item.maior,
    Menores: item.menor,
    '% Participação': Number(item.pct.toFixed(1)),
    '% Acumulada (Pareto)': Number(item.cumulativePct.toFixed(1)),
  }));
  const wsDefects = XLSX.utils.json_to_sheet(defectRows);
  wsDefects['!cols'] = [
    { wch: 8 },
    { wch: 32 },
    { wch: 16 },
    { wch: 12 },
    { wch: 14 },
    { wch: 10 },
    { wch: 10 },
    { wch: 10 },
    { wch: 14 },
    { wch: 18 },
  ];
  XLSX.utils.book_append_sheet(wb, wsDefects, 'Por Defeito');

  // Sheet 3: Por Fornecedor
  const supplierRows = analytics.bySupplier.map((item, idx) => ({
    Posição: idx + 1,
    Fornecedor: item.name,
    'Qtd. Total': item.total,
    Apontamentos: item.occurrences,
    Críticos: item.critico,
    Maiores: item.maior,
    Menores: item.menor,
    '% Participação': Number(item.pct.toFixed(1)),
    'Principal Defeito': item.topCrossName ?? '-',
  }));
  const wsSuppliers = XLSX.utils.json_to_sheet(supplierRows);
  wsSuppliers['!cols'] = [
    { wch: 8 },
    { wch: 32 },
    { wch: 12 },
    { wch: 14 },
    { wch: 10 },
    { wch: 10 },
    { wch: 10 },
    { wch: 14 },
    { wch: 28 },
  ];
  XLSX.utils.book_append_sheet(wb, wsSuppliers, 'Por Fornecedor');

  // Sheet 4: Por Produto Final
  const productRows = analytics.byProduct.map((item, idx) => ({
    Posição: idx + 1,
    'Produto Final': item.name,
    'Qtd. Total': item.total,
    Apontamentos: item.occurrences,
    Críticos: item.critico,
    Maiores: item.maior,
    Menores: item.menor,
    '% Participação': Number(item.pct.toFixed(1)),
    'Principal Fornecedor': item.topCrossName ?? '-',
  }));
  const wsProducts = XLSX.utils.json_to_sheet(productRows);
  wsProducts['!cols'] = [
    { wch: 8 },
    { wch: 32 },
    { wch: 12 },
    { wch: 14 },
    { wch: 10 },
    { wch: 10 },
    { wch: 10 },
    { wch: 14 },
    { wch: 28 },
  ];
  XLSX.utils.book_append_sheet(wb, wsProducts, 'Por Produto Final');

  // Sheet 5: Por Disposição
  const dispositionRows = analytics.byDisposition.map((item, idx) => ({
    Posição: idx + 1,
    Disposição: item.name,
    'Qtd. Total': item.total,
    Apontamentos: item.occurrences,
    Críticos: item.critico,
    Maiores: item.maior,
    Menores: item.menor,
    '% Participação': Number(item.pct.toFixed(1)),
    'Principal Defeito': item.topCrossName ?? '-',
  }));
  const wsDisposition = XLSX.utils.json_to_sheet(dispositionRows);
  wsDisposition['!cols'] = [
    { wch: 8 },
    { wch: 22 },
    { wch: 12 },
    { wch: 14 },
    { wch: 10 },
    { wch: 10 },
    { wch: 10 },
    { wch: 14 },
    { wch: 28 },
  ];
  XLSX.utils.book_append_sheet(wb, wsDisposition, 'Por Disposição');

  // Sheet 6: Por Tamanho e Cor
  if (analytics.bySize.length > 0 || analytics.byColor.length > 0) {
    const sizeColorRows = [
      ...analytics.bySize.map((item) => ({
        Dimensão: 'Tamanho',
        Referência: item.id,
        'Qtd. Total': item.total,
        Apontamentos: item.occurrences,
        '% Participação': Number(item.pct.toFixed(1)),
        'Principal Defeito': item.topCrossName ?? '-',
      })),
      ...analytics.byColor.map((item) => ({
        Dimensão: 'Cor',
        Referência: item.name,
        'Qtd. Total': item.total,
        Apontamentos: item.occurrences,
        '% Participação': Number(item.pct.toFixed(1)),
        'Principal Defeito': item.topCrossName ?? '-',
      })),
    ];
    const wsSizeColor = XLSX.utils.json_to_sheet(sizeColorRows);
    wsSizeColor['!cols'] = [
      { wch: 12 },
      { wch: 24 },
      { wch: 12 },
      { wch: 14 },
      { wch: 14 },
      { wch: 28 },
    ];
    XLSX.utils.book_append_sheet(wb, wsSizeColor, 'Por Tamanho e Cor');
  }

  // Sheet 7: Apontamentos Detalhados
  const logRows = analytics.filteredLogs.map((log) => ({
    Data: formatFullDate(log.dateStr),
    OP: log.batchCode || '',
    'Produto Final': log.productName,
    Cor: log.color || '',
    Tamanho: log.size || '',
    Fornecedor: log.supplierName,
    Defeito: log.defectName,
    Categoria: log.defectCategory,
    Severidade: severityLabel(log.severity),
    Quantidade: log.quantity,
    Disposição: DISPOSITION_META[log.disposition || 'nao_informada'].label,
    'Qtd. Inspecionada (Cor)': log.inspectedQty || '',
    Status: STATUS_META[log.status].label,
    Inspetor: log.inspectorName,
    Observações: log.notes || '',
  }));
  const wsLogs = XLSX.utils.json_to_sheet(logRows);
  wsLogs['!cols'] = [
    { wch: 12 },
    { wch: 14 },
    { wch: 28 },
    { wch: 18 },
    { wch: 10 },
    { wch: 26 },
    { wch: 28 },
    { wch: 16 },
    { wch: 12 },
    { wch: 12 },
    { wch: 16 },
    { wch: 20 },
    { wch: 14 },
    { wch: 20 },
    { wch: 36 },
  ];
  XLSX.utils.book_append_sheet(wb, wsLogs, 'Apontamentos');

  XLSX.writeFile(wb, `Relatorio_Qualidade_${getTodayStr()}.xlsx`);
}

export function exportToPDF(ctx: ExportContext): void {
  const { analytics } = ctx;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header Banner
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 26, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text('QualiControl — Relatório Gerencial de Qualidade', 14, 12);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(203, 213, 225);
  doc.text(
    `Emitido em ${formatFullDate(getTodayStr())}   •   ${buildFilterSummaryText(ctx)}`,
    14,
    20
  );

  // KPI Strip
  const kpis = [
    { label: 'Total de Peças c/ Defeito', value: String(analytics.totalDefectUnits) },
    { label: 'Registros de Ocorrência', value: String(analytics.totalOccurrences) },
    {
      label: 'Defeitos Críticos',
      value: `${analytics.criticalUnits} (${analytics.criticalPct.toFixed(1)}%)`,
    },
    {
      label: 'Em Aberto / Tratativa',
      value: String(analytics.openOccurrences),
    },
  ];

  const cardW = (pageWidth - 28 - 12) / 4;
  kpis.forEach((k, i) => {
    const x = 14 + i * (cardW + 4);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, 32, cardW, 18, 2, 2, 'FD');
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text(k.label, x + 4, 38);
    doc.setFontSize(13);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(k.value, x + 4, 46);
  });

  // Insights Section
  let cursorY = 57;
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('Insights e Recomendações em Tempo Real', 14, cursorY);
  cursorY += 4;

  autoTable(doc, {
    startY: cursorY,
    head: [['Diagnóstico', 'Detalhamento', 'Ação Recomendada']],
    body: analytics.insights.map((ins) => [ins.title, ins.description, ins.recommendation]),
    theme: 'grid',
    headStyles: { fillColor: [30, 64, 175], textColor: 255, fontSize: 8.5, fontStyle: 'bold' },
    bodyStyles: { fontSize: 8, textColor: [30, 41, 59], cellPadding: 2.5 },
    columnStyles: {
      0: { cellWidth: 68, fontStyle: 'bold' },
      1: { cellWidth: 110 },
      2: { cellWidth: 91 },
    },
    margin: { left: 14, right: 14 },
  });

  // Pareto by Defect
  const afterInsightsY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('Análise Pareto por Defeito', 14, afterInsightsY);

  autoTable(doc, {
    startY: afterInsightsY + 3,
    head: [['#', 'Defeito', 'Categoria', 'Qtd.', 'Críticos', 'Maiores', 'Menores', '% Part.', '% Acum.']],
    body: analytics.byDefect.slice(0, 12).map((d, i) => [
      String(i + 1),
      d.name,
      d.subtitle ?? '-',
      String(d.total),
      String(d.critico),
      String(d.maior),
      String(d.menor),
      `${d.pct.toFixed(1)}%`,
      `${d.cumulativePct.toFixed(1)}%`,
    ]),
    theme: 'striped',
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
    margin: { left: 14, right: 14 },
  });

  // Page 2: Suppliers + Products + Dispositions & Sizes
  doc.addPage();
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('Incidência por Fornecedor', 14, 16);

  autoTable(doc, {
    startY: 19,
    head: [['#', 'Fornecedor', 'Qtd. Total', 'Registros', 'Críticos', '% Part.', 'Principal Defeito']],
    body: analytics.bySupplier.slice(0, 10).map((s, i) => [
      String(i + 1),
      s.name,
      String(s.total),
      String(s.occurrences),
      String(s.critico),
      `${s.pct.toFixed(1)}%`,
      s.topCrossName ?? '-',
    ]),
    theme: 'striped',
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
    margin: { left: 14, right: 14 },
  });

  const afterSuppliersY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('Incidência por Produto Final', 14, afterSuppliersY);

  autoTable(doc, {
    startY: afterSuppliersY + 3,
    head: [['#', 'Produto Final', 'Qtd. Total', 'Registros', 'Críticos', '% Part.', 'Principal Fornecedor']],
    body: analytics.byProduct.slice(0, 10).map((p, i) => [
      String(i + 1),
      p.name,
      String(p.total),
      String(p.occurrences),
      String(p.critico),
      `${p.pct.toFixed(1)}%`,
      p.topCrossName ?? '-',
    ]),
    theme: 'striped',
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
    margin: { left: 14, right: 14 },
  });

  // Disposição das Peças + Tamanhos
  const afterProductsY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  if (afterProductsY > 155) {
    doc.addPage();
    cursorY = 16;
  } else {
    cursorY = afterProductsY;
  }

  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text('Disposição das Peças e Distribuição por Tamanho', 14, cursorY);

  autoTable(doc, {
    startY: cursorY + 3,
    head: [['Disposição', 'Qtd. Total', 'Registros', 'Críticos', '% Part.', 'Principal Defeito']],
    body: analytics.byDisposition.map((d) => [
      d.name,
      String(d.total),
      String(d.occurrences),
      String(d.critico),
      `${d.pct.toFixed(1)}%`,
      d.topCrossName ?? '-',
    ]),
    theme: 'striped',
    headStyles: { fillColor: [30, 64, 175], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
    margin: { left: 14, right: 14 },
  });

  if (analytics.bySize.length > 0) {
    const afterDispY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;
    autoTable(doc, {
      startY: afterDispY,
      head: [['Tamanho', 'Qtd. Total', 'Registros', '% Part.', 'Principal Defeito']],
      body: analytics.bySize.slice(0, 12).map((sz) => [
        sz.id,
        String(sz.total),
        String(sz.occurrences),
        `${sz.pct.toFixed(1)}%`,
        sz.topCrossName ?? '-',
      ]),
      theme: 'striped',
      headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8.5 },
      bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
      margin: { left: 14, right: 14 },
    });
  }

  // Page 3+: Detailed Logs
  if (analytics.filteredLogs.length > 0) {
    doc.addPage();
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text(
      `Detalhamento de Apontamentos (${Math.min(100, analytics.filteredLogs.length)} mais recentes)`,
      14,
      16
    );

    autoTable(doc, {
      startY: 19,
      head: [['Data', 'OP', 'Produto', 'Cor', 'Tam.', 'Fornecedor', 'Defeito', 'Qtd.', 'Disposição', 'Status']],
      body: analytics.filteredLogs.slice(0, 100).map((log) => [
        formatFullDate(log.dateStr),
        log.batchCode || '-',
        log.productName,
        log.color || '-',
        log.size || '-',
        log.supplierName,
        log.defectName,
        String(log.quantity),
        DISPOSITION_META[log.disposition || 'nao_informada'].label,
        STATUS_META[log.status].label,
      ]),
      theme: 'grid',
      headStyles: { fillColor: [30, 64, 175], textColor: 255, fontSize: 7.5 },
      bodyStyles: { fontSize: 7, textColor: [30, 41, 59] },
      margin: { left: 14, right: 14 },
    });
  }

  // Page Footers
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `QualiControl SGQ  •  Página ${p} de ${pageCount}`,
      pageWidth - 14,
      doc.internal.pageSize.getHeight() - 8,
      { align: 'right' }
    );
  }

  doc.save(`Relatorio_Gerencial_Qualidade_${getTodayStr()}.pdf`);
}
