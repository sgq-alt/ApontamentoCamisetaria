import type { Timestamp } from 'firebase/firestore';

export type Severity = 'critico' | 'maior' | 'menor';
export type LogStatus = 'aberto' | 'em_tratativa' | 'resolvido';
export type Disposition = 'segunda' | 'lavacao' | 'conserto' | 'nao_informada';

export interface DefectType {
  id: string;
  ownerId: string;
  orgDomain: string;
  name: string;
  category: string;
  severity: Severity;
  description: string;
  active: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Supplier {
  id: string;
  ownerId: string;
  orgDomain: string;
  name: string;
  code: string;
  segment: string;
  active: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Product {
  id: string;
  ownerId: string;
  orgDomain: string;
  name: string;
  sku: string;
  line: string;
  active: boolean;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface DefectLog {
  id: string;
  ownerId: string;
  orgDomain: string;
  inspectorName: string;
  dateStr: string; // YYYY-MM-DD
  productId: string;
  productName: string;
  supplierId: string;
  supplierName: string;
  defectTypeId: string;
  defectName: string;
  defectCategory: string;
  severity: Severity;
  quantity: number;
  inspectedQty: number;
  batchCode: string;
  color?: string;
  size?: string;
  disposition?: Disposition;
  inspectionGroupId?: string;
  notes: string;
  status: LogStatus;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export type DatePreset = 'today' | '7d' | '30d' | 'month' | 'all' | 'custom';

export interface AnalyticsFilter {
  datePreset: DatePreset;
  startDate: string;
  endDate: string;
  supplierId: string;
  defectTypeId: string;
  productId: string;
  severity: Severity | 'all';
  disposition: Disposition | 'all';
  size: string;
  searchQuery: string;
}

export interface QualityInsight {
  id: string;
  level: 'alerta' | 'atencao' | 'positivo' | 'info';
  title: string;
  description: string;
  recommendation: string;
}

export const SEVERITY_META: Record<
  Severity,
  { label: string; shortLabel: string; textColor: string; bgTint: string; borderTint: string; barColor: string }
> = {
  critico: {
    label: 'Crítico',
    shortLabel: 'Crítico',
    textColor: 'text-red-700',
    bgTint: 'bg-red-50',
    borderTint: 'border-red-200',
    barColor: '#DC2626',
  },
  maior: {
    label: 'Maior',
    shortLabel: 'Maior',
    textColor: 'text-amber-700',
    bgTint: 'bg-amber-50',
    borderTint: 'border-amber-200',
    barColor: '#D97706',
  },
  menor: {
    label: 'Menor',
    shortLabel: 'Menor',
    textColor: 'text-slate-700',
    bgTint: 'bg-slate-100',
    borderTint: 'border-slate-200',
    barColor: '#475569',
  },
};

export const STATUS_META: Record<
  LogStatus,
  { label: string; textColor: string; bgTint: string; borderTint: string }
> = {
  aberto: {
    label: 'Em Aberto',
    textColor: 'text-red-700',
    bgTint: 'bg-red-50',
    borderTint: 'border-red-200',
  },
  em_tratativa: {
    label: 'Em Tratativa',
    textColor: 'text-amber-700',
    bgTint: 'bg-amber-50',
    borderTint: 'border-amber-200',
  },
  resolvido: {
    label: 'Resolvido',
    textColor: 'text-emerald-700',
    bgTint: 'bg-emerald-50',
    borderTint: 'border-emerald-200',
  },
};

export const DISPOSITION_META: Record<
  Disposition,
  { label: string; shortLabel: string; description: string; textColor: string; bgTint: string; borderTint: string }
> = {
  conserto: {
    label: 'Conserto',
    shortLabel: 'Conserto',
    description: 'Retrabalho / reparo na produção',
    textColor: 'text-blue-700',
    bgTint: 'bg-blue-50',
    borderTint: 'border-blue-200',
  },
  lavacao: {
    label: 'Lavação',
    shortLabel: 'Lavação',
    description: 'Enviar para lavação / remoção de mancha',
    textColor: 'text-amber-700',
    bgTint: 'bg-amber-50',
    borderTint: 'border-amber-200',
  },
  segunda: {
    label: 'Segunda',
    shortLabel: 'Segunda',
    description: 'Classificar como 2ª qualidade',
    textColor: 'text-red-700',
    bgTint: 'bg-red-50',
    borderTint: 'border-red-200',
  },
  nao_informada: {
    label: 'Não informada',
    shortLabel: 'N/I',
    description: 'Sem disposição definida',
    textColor: 'text-slate-600',
    bgTint: 'bg-slate-100',
    borderTint: 'border-slate-200',
  },
};

export const STANDARD_SIZES = [
  'PP',
  'P',
  'M',
  'G',
  'GG',
  'XG',
  'G1',
  'G2',
  'G3',
  'Único',
] as const;

export const DEFECT_CATEGORIES = [
  'ALMOX',
  'BENEFICIAMENTO',
  'BORDADO',
  'BOTÃO',
  'CASEADO',
  'CORTE',
  'COSTURA',
  'EMBALAGEM',
  'ENG',
  'ESTAMPA',
  'EXPEDIÇÃO',
  'FIO',
  'MALHARIA',
  'MOD',
  'TRANSFER',
  'Visual',
  'Dimensional',
  'Outro',
] as const;
