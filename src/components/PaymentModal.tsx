import React, { useEffect, useMemo, useState } from 'react';
import { AppState, ClientPayment } from '../types';
import {
  computeAllAccountBalances,
  formatBs,
  getTodayISO,
  parseBsToCents,
} from '../utils/calculations';

interface PaymentModalProps {
  show: boolean;
  preselectedAccountId?: string;
  state: AppState;
  onClose: () => void;
  onSavePayment: (payment: Omit<ClientPayment, 'id' | 'createdAt'>) => void;
}

export const PaymentModal: React.FC<PaymentModalProps> = ({
  show,
  preselectedAccountId,
  state,
  onClose,
  onSavePayment,
}) => {
  const accounts = useMemo(() => computeAllAccountBalances(state), [state]);

  const [accountId, setAccountId] = useState<string>('store_ak');
  const [date, setDate] = useState<string>(getTodayISO());
  const [amountStr, setAmountStr] = useState<string>('');
  const [deliveredBy, setDeliveredBy] = useState<string>('');
  const [receivedBy, setReceivedBy] = useState<string>('Mamá / Administración');
  const [notes, setNotes] = useState<string>('');
  const [error, setError] = useState<string>('');

  useEffect(() => {
    if (!show) return;
    setError('');
    const targetId = preselectedAccountId || accounts[0]?.accountId || 'store_ak';
    setAccountId(targetId);
    setDate(getTodayISO());
    const found = accounts.find((a) => a.accountId === targetId);
    if (found && found.saldoPendienteCents > 0) {
      setAmountStr((found.saldoPendienteCents / 100).toFixed(2));
    } else {
      setAmountStr('');
    }
    setDeliveredBy('');
    setReceivedBy('Mamá / Administración');
    setNotes('');
  }, [show, preselectedAccountId, accounts]);

  const selectedAccount = accounts.find((a) => a.accountId === accountId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const amountCents = parseBsToCents(amountStr);
    if (amountCents <= 0) {
      setError('Ingresa un monto válido mayor a cero.');
      return;
    }
    if (!deliveredBy.trim() || !receivedBy.trim()) {
      setError('Indica quién entrega el dinero y quién lo recibe.');
      return;
    }
    if (!selectedAccount) {
      setError('Selecciona una cuenta válida.');
      return;
    }

    onSavePayment({
      date,
      accountId: selectedAccount.accountId,
      accountName: selectedAccount.accountName,
      isExternal: selectedAccount.isExternal,
      amountCents,
      deliveredBy: deliveredBy.trim(),
      receivedBy: receivedBy.trim(),
      notes: notes.trim(),
    });
    onClose();
  };

  if (!show) return null;

  return (
    <div className="modal-backdrop-custom d-flex align-items-center justify-content-center">
      <div className="modal-dialog w-100" style={{ maxWidth: '500px' }}>
        <div className="modal-content shadow border-0">
          <div className="modal-header bg-white">
            <h5 className="modal-title fw-bold">Registrar Pago o Abono</h5>
            <button type="button" className="btn-close" onClick={onClose} />
          </div>
          <form onSubmit={handleSubmit}>
            <div className="modal-body d-flex flex-column gap-3">
              {error && <div className="alert alert-danger py-2 small mb-0">{error}</div>}

              <div>
                <label className="form-label small fw-semibold">Tienda o cliente externo</label>
                <select
                  className="form-select form-select-sm"
                  value={accountId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setAccountId(nextId);
                    const acc = accounts.find((a) => a.accountId === nextId);
                    if (acc && acc.saldoPendienteCents > 0) {
                      setAmountStr((acc.saldoPendienteCents / 100).toFixed(2));
                    }
                  }}
                >
                  {accounts.map((a) => (
                    <option key={a.accountId} value={a.accountId}>
                      {a.accountName} (Pendiente: {formatBs(a.saldoPendienteCents)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="row g-2">
                <div className="col-6">
                  <label className="form-label small fw-semibold">Fecha del pago</label>
                  <input
                    type="date"
                    className="form-control form-control-sm"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    required
                  />
                </div>
                <div className="col-6">
                  <label className="form-label small fw-semibold">Monto recibido (Bs)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    className="form-control form-control-sm font-mono-num"
                    placeholder="0.00"
                    value={amountStr}
                    onChange={(e) => setAmountStr(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="row g-2">
                <div className="col-6">
                  <label className="form-label small fw-semibold">Quién entrega el dinero</label>
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="Ej: Sra. Carla / Encargado"
                    value={deliveredBy}
                    onChange={(e) => setDeliveredBy(e.target.value)}
                    required
                  />
                </div>
                <div className="col-6">
                  <label className="form-label small fw-semibold">Quién recibe el dinero</label>
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    value={receivedBy}
                    onChange={(e) => setReceivedBy(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div>
                <label className="form-label small fw-semibold">Nota (opcional)</label>
                <input
                  type="text"
                  className="form-control form-control-sm"
                  placeholder="Ej: Pago en efectivo, abono parcial..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
            </div>
            <div className="modal-footer bg-white">
              <button type="button" className="btn btn-outline-secondary btn-sm" onClick={onClose}>
                Cancelar
              </button>
              <button type="submit" className="btn btn-primary btn-sm">
                Guardar pago
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
