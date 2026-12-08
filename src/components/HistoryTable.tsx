import { useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { formatFullDate } from '../services/analytics';
import { deleteDefectLog, updateDefectLog } from '../services/qualityService';
import {
  DISPOSITION_META,
  SEVERITY_META,
  STANDARD_SIZES,
  STATUS_META,
  type DefectLog,
  type Disposition,
  type LogStatus,
} from '../types/quality';

interface HistoryTableProps {
  logs: DefectLog[];
  isAdminUser: boolean;
  onGoToLogger: () => void;
}

export function HistoryTable({ logs, isAdminUser, onGoToLogger }: HistoryTableProps) {
  const [editingLog, setEditingLog] = useState<DefectLog | null>(null);
  const [editStatus, setEditStatus] = useState<LogStatus>('aberto');
  const [editQty, setEditQty] = useState(1);
  const [editInspected, setEditInspected] = useState(0);
  const [editBatch, setEditBatch] = useState('');
  const [editColor, setEditColor] = useState('');
  const [editSize, setEditSize] = useState('');
  const [editDisposition, setEditDisposition] = useState<Disposition>('conserto');
  const [editNotes, setEditNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  function openEdit(log: DefectLog) {
    setEditingLog(log);
    setEditStatus(log.status);
    setEditQty(log.quantity);
    setEditInspected(log.inspectedQty);
    setEditBatch(log.batchCode);
    setEditColor(log.color || '');
    setEditSize(log.size || '');
    setEditDisposition(log.disposition || 'nao_informada');
    setEditNotes(log.notes);
  }

  async function handleQuickStatus(log: DefectLog, nextStatus: LogStatus) {
    await updateDefectLog(log.id, {
      status: nextStatus,
      notes: log.notes,
      quantity: log.quantity,
      inspectedQty: log.inspectedQty,
      batchCode: log.batchCode,
      color: log.color || '',
      size: log.size || '',
      disposition: log.disposition || 'nao_informada',
    });
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingLog) return;
    setSaving(true);
    try {
      await updateDefectLog(editingLog.id, {
        status: editStatus,
        notes: editNotes,
        quantity: editQty,
        inspectedQty: editInspected,
        batchCode: editBatch,
        color: editColor,
        size: editSize,
        disposition: editDisposition,
      });
      setEditingLog(null);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    await deleteDefectLog(id);
    setDeleteConfirmId(null);
  }

  if (logs.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
        <h2 className="font-display text-lg font-semibold text-slate-900">
          Nenhum apontamento neste recorte
        </h2>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          Ajuste os filtros acima ou registre uma nova ocorrência de defeito para acompanhar o histórico em tempo real.
        </p>
        <button
          type="button"
          onClick={onGoToLogger}
          className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold min-h-[44px] cursor-pointer"
        >
          Registrar Defeito Agora
        </button>
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
      <div className="px-4 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            Histórico de Apontamentos
          </h2>
          <p className="text-xs text-slate-500">
            Exibindo <span className="font-mono tabular-nums">{logs.length}</span> registros filtrados
          </p>
        </div>
      </div>

      {/* Mobile Cards (< md) */}
      <div className="md:hidden divide-y divide-slate-100">
        {logs.map((log) => {
          const sev = SEVERITY_META[log.severity];
          const st = STATUS_META[log.status];
          const disp = DISPOSITION_META[log.disposition || 'nao_informada'];
          const locked = log.status === 'resolvido' && !isAdminUser;

          return (
            <div key={log.id} className="p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900">{log.defectName}</div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {formatFullDate(log.dateStr)} · {log.productName}
                  </div>
                  <div className="text-xs text-slate-500">
                    Fornecedor: {log.supplierName}
                    {log.batchCode ? ` · OP ${log.batchCode}` : ''}
                  </div>
                  {(log.color || log.size || (log.disposition && log.disposition !== 'nao_informada')) && (
                    <div className="text-xs text-slate-600 mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      {log.color && <span>Cor: {log.color}</span>}
                      {log.size && <span>Tam.: {log.size}</span>}
                      {log.disposition && log.disposition !== 'nao_informada' && (
                        <span className={`font-semibold ${disp.textColor}`}>
                          Disposição: {disp.label}
                        </span>
                      )}
                    </div>
                  )}
                </div>
                <div className="text-right shrink-0">
                  <div className="font-mono text-lg font-bold tabular-nums text-slate-900">
                    {log.quantity} un.
                  </div>
                  <div className={`text-xs font-medium ${sev.textColor}`}>{sev.label}</div>
                </div>
              </div>

              {log.notes && <p className="text-xs text-slate-600">{log.notes}</p>}

              <div className="flex items-center justify-between gap-2 pt-1">
                <select
                  aria-label="Alterar status"
                  disabled={locked}
                  value={log.status}
                  onChange={(e) => handleQuickStatus(log, e.target.value as LogStatus)}
                  className={`h-10 px-3 rounded-lg border text-xs font-medium bg-white ${st.borderTint} ${st.textColor} disabled:opacity-70`}
                >
                  <option value="aberto">Em Aberto</option>
                  <option value="em_tratativa">Em Tratativa</option>
                  <option value="resolvido">Resolvido</option>
                </select>

                {!locked && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(log)}
                      className="px-3 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 min-h-[40px]"
                    >
                      Editar
                    </button>
                    {deleteConfirmId === log.id ? (
                      <button
                        type="button"
                        onClick={() => handleDelete(log.id)}
                        className="px-3 py-2 rounded-lg bg-red-600 text-white text-xs font-medium min-h-[40px]"
                      >
                        Excluir?
                      </button>
                    ) : (
                      <button
                        type="button"
                        aria-label="Excluir apontamento"
                        onClick={() => setDeleteConfirmId(log.id)}
                        className="p-2 rounded-lg text-slate-400 hover:text-red-600 min-h-[40px] min-w-[40px] flex items-center justify-center"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop Table (>= md) */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
              <th className="py-3 px-4">Data / OP</th>
              <th className="py-3 px-4">Produto / Cor · Tam.</th>
              <th className="py-3 px-4">Fornecedor</th>
              <th className="py-3 px-4">Defeito</th>
              <th className="py-3 px-4">Disposição</th>
              <th className="py-3 px-4 text-right">Qtd.</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {logs.map((log) => {
              const sev = SEVERITY_META[log.severity];
              const st = STATUS_META[log.status];
              const disp = DISPOSITION_META[log.disposition || 'nao_informada'];
              const locked = log.status === 'resolvido' && !isAdminUser;

              return (
                <tr key={log.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3 px-4 whitespace-nowrap">
                    <div className="font-mono text-xs tabular-nums text-slate-700">
                      {formatFullDate(log.dateStr)}
                    </div>
                    <div className="font-mono text-xs text-slate-500">
                      {log.batchCode ? `OP ${log.batchCode}` : 'Sem OP'}
                    </div>
                  </td>
                  <td className="py-3 px-4 max-w-[210px]">
                    <div className="font-medium text-slate-900 truncate">{log.productName}</div>
                    {(log.color || log.size) && (
                      <div className="text-xs text-slate-500 truncate">
                        {[log.color, log.size ? `Tam. ${log.size}` : ''].filter(Boolean).join(' · ')}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-4 text-slate-700 max-w-[170px] truncate">
                    {log.supplierName}
                  </td>
                  <td className="py-3 px-4 text-slate-900 max-w-[230px]">
                    <div className="truncate font-medium">{log.defectName}</div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className={`font-semibold ${sev.textColor}`}>{sev.label}</span>
                      {log.notes && (
                        <span className="text-slate-500 truncate">· {log.notes}</span>
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <span className={`text-xs font-semibold ${disp.textColor}`}>{disp.label}</span>
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                    {log.quantity}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <select
                      aria-label={`Status de ${log.defectName}`}
                      disabled={locked}
                      value={log.status}
                      onChange={(e) => handleQuickStatus(log, e.target.value as LogStatus)}
                      className={`h-8 px-2.5 rounded-lg border text-xs font-medium bg-white cursor-pointer ${st.borderTint} ${st.textColor} disabled:opacity-70`}
                    >
                      <option value="aberto">Em Aberto</option>
                      <option value="em_tratativa">Em Tratativa</option>
                      <option value="resolvido">Resolvido</option>
                    </select>
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    {locked ? (
                      <span className="text-xs text-slate-400">Concluído</span>
                    ) : (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          aria-label="Editar registro"
                          onClick={() => openEdit(log)}
                          className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        {deleteConfirmId === log.id ? (
                          <button
                            type="button"
                            onClick={() => handleDelete(log.id)}
                            className="px-2.5 py-1 rounded-lg bg-red-600 text-white text-xs font-medium cursor-pointer"
                          >
                            Confirmar
                          </button>
                        ) : (
                          <button
                            type="button"
                            aria-label="Excluir registro"
                            onClick={() => setDeleteConfirmId(log.id)}
                            className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Edit Modal */}
      {editingLog && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveEdit}
            className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl p-6 space-y-4 max-h-[92vh] overflow-y-auto"
          >
            <div>
              <h3 className="font-display text-lg font-bold text-slate-900">
                Editar Apontamento
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {editingLog.defectName} · {editingLog.productName} · {editingLog.supplierName}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Qtd. Defeitos
                </label>
                <input
                  type="number"
                  min={1}
                  max={100000}
                  value={editQty}
                  onChange={(e) => setEditQty(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Qtd. Inspecionada
                </label>
                <input
                  type="number"
                  min={0}
                  max={1000000}
                  value={editInspected}
                  onChange={(e) => setEditInspected(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm font-mono tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">OP / Lote</label>
                <input
                  type="text"
                  maxLength={40}
                  value={editBatch}
                  onChange={(e) => setEditBatch(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Cor</label>
                <input
                  type="text"
                  maxLength={60}
                  value={editColor}
                  onChange={(e) => setEditColor(e.target.value)}
                  placeholder="Ex.: Branco, Marinho"
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Tamanho</label>
                <input
                  type="text"
                  list="edit-size-options"
                  maxLength={20}
                  value={editSize}
                  onChange={(e) => setEditSize(e.target.value)}
                  placeholder="Ex.: P, M, G, GG"
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm"
                />
                <datalist id="edit-size-options">
                  {STANDARD_SIZES.map((sz) => (
                    <option key={sz} value={sz} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Disposição</label>
                <select
                  value={editDisposition}
                  onChange={(e) => setEditDisposition(e.target.value as Disposition)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  <option value="conserto">Conserto</option>
                  <option value="lavacao">Lavação</option>
                  <option value="segunda">Segunda</option>
                  <option value="nao_informada">Não informada</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Status</label>
              <select
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value as LogStatus)}
                className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="aberto">Em Aberto</option>
                <option value="em_tratativa">Em Tratativa</option>
                <option value="resolvido">Resolvido</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Observações</label>
              <textarea
                rows={2}
                maxLength={300}
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                className="w-full p-3 rounded-xl border border-slate-200 text-sm"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingLog(null)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 min-h-[44px] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium min-h-[44px] cursor-pointer"
              >
                {saving ? 'Salvando...' : 'Salvar'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
