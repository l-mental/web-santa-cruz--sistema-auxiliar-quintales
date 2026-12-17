import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Lock,
  Plus,
  Printer,
  Trash2,
} from 'lucide-react';
import {
  AppState,
  StoreId,
  WeeklySettlement,
  WorkerAdvance,
  WorkerConsumption,
  WorkerSettlementLine,
} from '../types';
import {
  formatBs,
  formatDateShort,
  getJobShares,
  getStoreName,
  getTodayISO,
  getWeekRange,
  parseBsToCents,
  shiftDateISO,
  STORES,
  computeWorkerPeriodStats,
} from '../utils/calculations';

interface SettlementsViewProps {
  state: AppState;
  onAddAdvance: (advance: Omit<WorkerAdvance, 'id' | 'createdAt'>) => void;
  onDeleteAdvance: (advanceId: string) => void;
  onAddConsumption: (consumption: Omit<WorkerConsumption, 'id' | 'createdAt'>) => void;
  onDeleteConsumption: (consumptionId: string) => void;
  onSaveSettlement: (settlement: Omit<WeeklySettlement, 'id'>) => void;
}

export const SettlementsView: React.FC<SettlementsViewProps> = ({
  state,
  onAddAdvance,
  onDeleteAdvance,
  onAddConsumption,
  onDeleteConsumption,
  onSaveSettlement,
}) => {
  const [subTab, setSubTab] = useState<'weekly' | 'consumptions' | 'advances_history'>('weekly');
  const [anchorDate, setAnchorDate] = useState<string>(getTodayISO());
  const week = useMemo(() => getWeekRange(anchorDate), [anchorDate]);

  // Expand worker breakdown
  const [expandedWorkerId, setExpandedWorkerId] = useState<string | null>(null);
  const [expandedSettlementId, setExpandedSettlementId] = useState<string | null>(null);

  // Modal Liquidar Semana
  const [showSettleModal, setShowSettleModal] = useState(false);
  const [settledBy, setSettledBy] = useState('Mamá / Administración');
  const [settledAt, setSettledAt] = useState(getTodayISO());
  const [settleNotes, setSettleNotes] = useState('');
  const [singleWorkerSettleId, setSingleWorkerSettleId] = useState<string | null>(null);

  // Form Adelanto
  const [advWorkerId, setAdvWorkerId] = useState<string>(state.workers[0]?.id || '');
  const [advDate, setAdvDate] = useState<string>(getTodayISO());
  const [advAmountStr, setAdvAmountStr] = useState<string>('');
  const [advDeliveredBy, setAdvDeliveredBy] = useState<string>('Mamá / Administración');
  const [advNotes, setAdvNotes] = useState<string>('');
  const [advError, setAdvError] = useState<string>('');

  // Form Consumo Personal
  const [consWorkerId, setConsWorkerId] = useState<string>(state.workers[0]?.id || '');
  const [consDate, setConsDate] = useState<string>(getTodayISO());
  const [consStoreId, setConsStoreId] = useState<StoreId>('store_ak');
  const [consProductId, setConsProductId] = useState<string>('');
  const [consQuantity, setConsQuantity] = useState<string>('1');
  const [consNotes, setConsNotes] = useState<string>('');
  const [consError, setConsError] = useState<string>('');

  const workerStats = useMemo(
    () => computeWorkerPeriodStats(state, week.weekStart, week.weekEnd),
    [state, week]
  );

  const weekTotals = useMemo(() => {
    let jobsTotalCents = 0;
    let jobsDistributedCents = 0;
    for (const job of state.jobs) {
      if (job.date < week.weekStart || job.date > week.weekEnd) continue;
      jobsTotalCents += job.totalCents;
      const shares = getJobShares(job, state.attendance, state.closedDays);
      jobsDistributedCents += shares.reduce((a, b) => a + b.amountCents, 0);
    }

    const earnedCents = workerStats.reduce((a, b) => a + b.earnedCents, 0);
    const advancesCents = workerStats.reduce((a, b) => a + b.advancesCents, 0);
    const consumptionsCents = workerStats.reduce((a, b) => a + b.consumptionsCents, 0);
    const netPayableCents = workerStats.reduce((a, b) => a + b.netPayableCents, 0);
    const settledPaidCents = workerStats.reduce((a, b) => a + b.settledPaidCents, 0);
    const remainingToPayCents = workerStats.reduce((a, b) => a + b.remainingToPayCents, 0);

    return {
      jobsTotalCents,
      jobsDistributedCents,
      earnedCents,
      advancesCents,
      consumptionsCents,
      netPayableCents,
      settledPaidCents,
      remainingToPayCents,
    };
  }, [state.jobs, state.attendance, state.closedDays, week, workerStats]);

  const storeProductsForConsumption = useMemo(
    () => state.storeProducts.filter((p) => p.storeId === consStoreId),
    [state.storeProducts, consStoreId]
  );

  const selectedConsumptionProduct = useMemo(
    () =>
      storeProductsForConsumption.find((p) => p.id === consProductId) ||
      storeProductsForConsumption[0] ||
      null,
    [storeProductsForConsumption, consProductId]
  );

  const qtyNum = Math.max(1, parseInt(consQuantity, 10) || 1);
  const calcConsumptionTotalCents = selectedConsumptionProduct
    ? selectedConsumptionProduct.priceCents * qtyNum
    : 0;

  const workerNameMap = useMemo(() => {
    const m = new Map<string, string>();
    state.workers.forEach((w) => m.set(w.id, w.fullName));
    return m;
  }, [state.workers]);

  const handleOpenSettle = (workerId: string | null) => {
    setSingleWorkerSettleId(workerId);
    setSettledBy('Mamá / Administración');
    setSettledAt(getTodayISO());
    setSettleNotes('');
    setShowSettleModal(true);
  };

  const handleConfirmSettlement = (e: React.FormEvent) => {
    e.preventDefault();
    const targetStats = singleWorkerSettleId
      ? workerStats.filter((w) => w.workerId === singleWorkerSettleId)
      : workerStats.filter((w) => w.remainingToPayCents !== 0 || w.earnedCents > 0);

    const lines: WorkerSettlementLine[] = targetStats
      .filter((w) => w.remainingToPayCents > 0 || (singleWorkerSettleId && w.remainingToPayCents !== 0))
      .map((w) => ({
        workerId: w.workerId,
        workerName: w.workerName,
        jobsCount: w.jobsCount,
        earnedCents: w.earnedCents,
        advancesCents: w.advancesCents,
        consumptionsCents: w.consumptionsCents,
        netPayableCents: w.netPayableCents,
        paidCents: w.remainingToPayCents,
      }));

    if (lines.length === 0) {
      setShowSettleModal(false);
      return;
    }

    onSaveSettlement({
      weekStart: week.weekStart,
      weekEnd: week.weekEnd,
      settledAt,
      settledBy: settledBy.trim() || 'Mamá / Administración',
      totalEarnedCents: lines.reduce((a, b) => a + b.earnedCents, 0),
      totalAdvancesCents: lines.reduce((a, b) => a + b.advancesCents, 0),
      totalConsumptionsCents: lines.reduce((a, b) => a + b.consumptionsCents, 0),
      totalNetPaidCents: lines.reduce((a, b) => a + b.paidCents, 0),
      lines,
      notes: settleNotes.trim(),
    });
    setShowSettleModal(false);
  };

  const handleAdvanceSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAdvError('');
    if (state.closedDays.includes(advDate)) {
      setAdvError(`La jornada del ${formatDateShort(advDate)} está cerrada.`);
      return;
    }
    const targetWorkerId = advWorkerId || state.workers[0]?.id;
    if (!targetWorkerId) {
      setAdvError('Selecciona un estibador.');
      return;
    }
    const amountCents = parseBsToCents(advAmountStr);
    if (amountCents <= 0) {
      setAdvError('Ingresa un monto de adelanto válido.');
      return;
    }
    onAddAdvance({
      date: advDate,
      workerId: targetWorkerId,
      amountCents,
      deliveredBy: advDeliveredBy.trim() || 'Mamá / Administración',
      notes: advNotes.trim(),
    });
    setAdvAmountStr('');
    setAdvNotes('');
  };

  const handleConsumptionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setConsError('');
    if (state.closedDays.includes(consDate)) {
      setConsError(`La jornada del ${formatDateShort(consDate)} está cerrada.`);
      return;
    }
    const targetWorkerId = consWorkerId || state.workers[0]?.id;
    if (!targetWorkerId) {
      setConsError('Selecciona un estibador.');
      return;
    }
    if (!selectedConsumptionProduct) {
      setConsError('Selecciona un producto del inventario de la tienda.');
      return;
    }
    if (qtyNum > selectedConsumptionProduct.stock) {
      setConsError(
        `Stock insuficiente en ${getStoreName(consStoreId)}: disponibles ${selectedConsumptionProduct.stock} unidades.`
      );
      return;
    }

    onAddConsumption({
      date: consDate,
      workerId: targetWorkerId,
      storeId: consStoreId,
      productId: selectedConsumptionProduct.id,
      productName: selectedConsumptionProduct.name,
      unit: selectedConsumptionProduct.unit,
      quantity: qtyNum,
      unitPriceCents: selectedConsumptionProduct.priceCents,
      totalCents: calcConsumptionTotalCents,
      notes: consNotes.trim(),
    });
    setConsQuantity('1');
    setConsNotes('');
  };

  // Worker detail helper for expanded row
  const getWorkerWeekDetails = (workerId: string) => {
    const jobs = state.jobs
      .filter((j) => j.date >= week.weekStart && j.date <= week.weekEnd)
      .map((j) => {
        const share = getJobShares(j, state.attendance, state.closedDays).find(
          (s) => s.workerId === workerId
        );
        return share ? { job: j, shareCents: share.amountCents } : null;
      })
      .filter((x): x is { job: AppState['jobs'][number]; shareCents: number } => x !== null);

    const advances = state.advances.filter(
      (a) => a.workerId === workerId && a.date >= week.weekStart && a.date <= week.weekEnd
    );
    const consumptions = state.consumptions.filter(
      (c) => c.workerId === workerId && c.date >= week.weekStart && c.date <= week.weekEnd
    );
    return { jobs, advances, consumptions };
  };

  const sortedConsumptions = useMemo(
    () =>
      [...state.consumptions]
        .filter((c) => c.date >= week.weekStart && c.date <= week.weekEnd)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [state.consumptions, week]
  );

  const sortedAdvances = useMemo(
    () =>
      [...state.advances]
        .filter((a) => a.date >= week.weekStart && a.date <= week.weekEnd)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [state.advances, week]
  );

  const sortedSettlements = useMemo(
    () => [...state.settlements].sort((a, b) => b.settledAt.localeCompare(a.settledAt)),
    [state.settlements]
  );

  return (
    <div className="d-flex flex-column gap-3">
      {/* Header + Week Navigator */}
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
        <div>
          <h1 className="h4 fw-bold mb-1">Consumos, Adelantos y Liquidación Semanal</h1>
          <p className="text-secondary small mb-0">
            Administración del fondo común por Mamá · Descuento automático de adelantos y consumos de tienda
          </p>
        </div>

        <div className="d-flex flex-wrap align-items-center gap-2 no-print">
          <div className="btn-group btn-group-sm">
            <button
              type="button"
              className="btn btn-outline-secondary bg-white"
              onClick={() => setAnchorDate(shiftDateISO(week.weekStart, -7))}
            >
              <ChevronLeft size={15} />
            </button>
            <button
              type="button"
              className="btn btn-outline-secondary bg-white font-mono-num"
              onClick={() => setAnchorDate(getTodayISO())}
            >
              Semana: {formatDateShort(week.weekStart)} – {formatDateShort(week.weekEnd)}
            </button>
            <button
              type="button"
              className="btn btn-outline-secondary bg-white"
              onClick={() => setAnchorDate(shiftDateISO(week.weekStart, 7))}
            >
              <ChevronRight size={15} />
            </button>
          </div>

          <button
            type="button"
            className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-1"
            onClick={() => window.print()}
          >
            <Printer size={14} />
            <span>Imprimir</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <ul className="nav nav-tabs no-print">
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${subTab === 'weekly' ? 'active fw-semibold' : ''}`}
            onClick={() => setSubTab('weekly')}
          >
            Liquidación Semanal
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${subTab === 'consumptions' ? 'active fw-semibold' : ''}`}
            onClick={() => setSubTab('consumptions')}
          >
            Consumos Personales ({sortedConsumptions.length})
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${subTab === 'advances_history' ? 'active fw-semibold' : ''}`}
            onClick={() => setSubTab('advances_history')}
          >
            Adelantos ({sortedAdvances.length}) e Historial ({state.settlements.length})
          </button>
        </li>
      </ul>

      {/* TAB 1: Liquidación Semanal */}
      {subTab === 'weekly' && (
        <div className="d-flex flex-column gap-3">
          {/* Resumen numérico de la semana */}
          <div className="row g-3">
            <div className="col-6 col-lg-3">
              <div className="card h-100">
                <div className="card-body py-2 px-3">
                  <div className="small text-secondary">Ganado en trabajos</div>
                  <div className="fs-5 fw-bold font-mono-num">{formatBs(weekTotals.earnedCents)}</div>
                </div>
              </div>
            </div>
            <div className="col-6 col-lg-3">
              <div className="card h-100">
                <div className="card-body py-2 px-3">
                  <div className="small text-secondary">Adelantos + Consumos</div>
                  <div className="fs-5 fw-bold font-mono-num text-danger">
                    -{formatBs(weekTotals.advancesCents + weekTotals.consumptionsCents)}
                  </div>
                </div>
              </div>
            </div>
            <div className="col-6 col-lg-3">
              <div className="card h-100">
                <div className="card-body py-2 px-3">
                  <div className="small text-secondary">Ya liquidado esta semana</div>
                  <div className="fs-5 fw-bold font-mono-num text-success">
                    {formatBs(weekTotals.settledPaidCents)}
                  </div>
                </div>
              </div>
            </div>
            <div className="col-6 col-lg-3">
              <div className="card h-100">
                <div className="card-body py-2 px-3">
                  <div className="small text-secondary">Saldo pendiente de pago</div>
                  <div className="fs-5 fw-bold font-mono-num text-primary">
                    {formatBs(weekTotals.remainingToPayCents)}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Barra de cuadre semanal y botón de liquidación */}
          <div className="card">
            <div className="card-body py-2 px-3 d-flex flex-wrap align-items-center justify-content-between gap-2">
              <div className="small d-flex align-items-center gap-2">
                <CheckCircle2 size={16} className="text-success" />
                <span>
                  Cuadre semanal: Generado{' '}
                  <strong className="font-mono-num">{formatBs(weekTotals.jobsTotalCents)}</strong> · Distribuido{' '}
                  <strong className="font-mono-num">{formatBs(weekTotals.jobsDistributedCents)}</strong> · Diferencia{' '}
                  <strong className="font-mono-num">
                    {formatBs(weekTotals.jobsTotalCents - weekTotals.jobsDistributedCents)}
                  </strong>
                </span>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm no-print"
                disabled={workerStats.every((w) => w.remainingToPayCents <= 0)}
                onClick={() => handleOpenSettle(null)}
              >
                Liquidar y Guardar Semana
              </button>
            </div>
          </div>

          {/* Tabla Individual por Trabajador */}
          <div className="card">
            <div className="table-responsive">
              <table className="table table-hover table-sm mb-0">
                <thead>
                  <tr>
                    <th className="ps-3">Estibador</th>
                    <th className="text-end">Trabajos</th>
                    <th className="text-end">Ganado (+)</th>
                    <th className="text-end">Adelantos (-)</th>
                    <th className="text-end">Consumos (-)</th>
                    <th className="text-end">Neto Semana</th>
                    <th className="text-end">Ya Pagado</th>
                    <th className="text-end">Por Pagar</th>
                    <th className="text-end pe-3 no-print">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {workerStats.map((w) => {
                    const isExpanded = expandedWorkerId === w.workerId;
                    const details = isExpanded ? getWorkerWeekDetails(w.workerId) : null;

                    return (
                      <React.Fragment key={w.workerId}>
                        <tr>
                          <td className="ps-3">
                            <div className="fw-semibold text-dark">{w.workerName}</div>
                            {!w.active && (
                              <div className="text-secondary" style={{ fontSize: '0.72rem' }}>
                                Trabajador inactivo
                              </div>
                            )}
                          </td>
                          <td className="text-end tabular-nums">{w.jobsCount}</td>
                          <td className="text-end font-mono-num">{formatBs(w.earnedCents)}</td>
                          <td className="text-end font-mono-num text-danger">
                            {w.advancesCents > 0 ? `-${formatBs(w.advancesCents)}` : 'Bs 0,00'}
                          </td>
                          <td className="text-end font-mono-num text-danger">
                            {w.consumptionsCents > 0 ? `-${formatBs(w.consumptionsCents)}` : 'Bs 0,00'}
                          </td>
                          <td className="text-end font-mono-num fw-semibold">
                            {formatBs(w.netPayableCents)}
                          </td>
                          <td className="text-end font-mono-num text-success">
                            {formatBs(w.settledPaidCents)}
                          </td>
                          <td
                            className={`text-end font-mono-num fw-bold ${
                              w.remainingToPayCents > 0
                                ? 'text-primary'
                                : w.remainingToPayCents < 0
                                ? 'text-danger'
                                : 'text-secondary'
                            }`}
                          >
                            {formatBs(w.remainingToPayCents)}
                          </td>
                          <td className="text-end pe-3 text-nowrap no-print">
                            <div className="d-inline-flex gap-1">
                              <button
                                type="button"
                                className="btn btn-outline-secondary btn-sm py-0 px-2"
                                onClick={() =>
                                  setExpandedWorkerId(isExpanded ? null : w.workerId)
                                }
                              >
                                {isExpanded ? 'Ocultar' : 'Detalle'}
                              </button>
                              {w.remainingToPayCents > 0 && (
                                <button
                                  type="button"
                                  className="btn btn-primary btn-sm py-0 px-2"
                                  onClick={() => handleOpenSettle(w.workerId)}
                                >
                                  Pagar
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                        {isExpanded && details && (
                          <tr className="bg-light">
                            <td colSpan={9} className="p-3">
                              <div className="row g-3 small">
                                <div className="col-12 col-md-4">
                                  <div className="fw-semibold mb-1">
                                    Trabajos ({details.jobs.length})
                                  </div>
                                  {details.jobs.length > 0 ? (
                                    <ul className="list-unstyled mb-0 d-flex flex-column gap-1">
                                      {details.jobs.map(({ job, shareCents }) => (
                                        <li key={job.id} className="d-flex justify-content-between border-bottom pb-1">
                                          <span>
                                            {formatDateShort(job.date)} {job.time} · {job.accountName}
                                          </span>
                                          <span className="font-mono-num text-success fw-semibold">
                                            +{formatBs(shareCents)}
                                          </span>
                                        </li>
                                      ))}
                                    </ul>
                                  ) : (
                                    <span className="text-secondary">Sin trabajos esta semana.</span>
                                  )}
                                </div>

                                <div className="col-12 col-md-4">
                                  <div className="fw-semibold mb-1">
                                    Adelantos ({details.advances.length})
                                  </div>
                                  {details.advances.length > 0 ? (
                                    <ul className="list-unstyled mb-0 d-flex flex-column gap-1">
                                      {details.advances.map((a) => (
                                        <li key={a.id} className="d-flex justify-content-between border-bottom pb-1">
                                          <span>
                                            {formatDateShort(a.date)} · {a.notes || a.deliveredBy}
                                          </span>
                                          <span className="font-mono-num text-danger">
                                            -{formatBs(a.amountCents)}
                                          </span>
                                        </li>
                                      ))}
                                    </ul>
                                  ) : (
                                    <span className="text-secondary">Sin adelantos esta semana.</span>
                                  )}
                                </div>

                                <div className="col-12 col-md-4">
                                  <div className="fw-semibold mb-1">
                                    Consumos de Tiendas ({details.consumptions.length})
                                  </div>
                                  {details.consumptions.length > 0 ? (
                                    <ul className="list-unstyled mb-0 d-flex flex-column gap-1">
                                      {details.consumptions.map((c) => (
                                        <li key={c.id} className="d-flex justify-content-between border-bottom pb-1">
                                          <span>
                                            {formatDateShort(c.date)} · {c.quantity}x {c.productName} ({getStoreName(c.storeId)})
                                          </span>
                                          <span className="font-mono-num text-danger">
                                            -{formatBs(c.totalCents)}
                                          </span>
                                        </li>
                                      ))}
                                    </ul>
                                  ) : (
                                    <span className="text-secondary">Sin consumos personales.</span>
                                  )}
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                  {workerStats.length === 0 && (
                    <tr>
                      <td colSpan={9} className="text-center py-5 text-secondary">
                        No hay movimientos de estibadores registrados en esta semana.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Consumos Personales (Descuento de Stock + Liquidación) */}
      {subTab === 'consumptions' && (
        <div className="row g-3">
          <div className="col-12 col-lg-4">
            <div className="card">
              <div className="card-header">
                <h2 className="h6 fw-bold mb-0">Registrar Consumo Personal</h2>
              </div>
              <div className="card-body">
                <form onSubmit={handleConsumptionSubmit} className="d-flex flex-column gap-3">
                  {consError && <div className="alert alert-danger py-2 small mb-0">{consError}</div>}

                  <div>
                    <label className="form-label small fw-semibold">Estibador</label>
                    <select
                      className="form-select form-select-sm"
                      value={consWorkerId || state.workers[0]?.id || ''}
                      onChange={(e) => setConsWorkerId(e.target.value)}
                      required
                    >
                      {state.workers
                        .filter((w) => w.active)
                        .map((w) => (
                          <option key={w.id} value={w.id}>
                            {w.fullName}
                          </option>
                        ))}
                    </select>
                  </div>

                  <div className="row g-2">
                    <div className="col-6">
                      <label className="form-label small fw-semibold">Fecha</label>
                      <input
                        type="date"
                        className="form-control form-control-sm"
                        value={consDate}
                        onChange={(e) => setConsDate(e.target.value)}
                        required
                      />
                    </div>
                    <div className="col-6">
                      <label className="form-label small fw-semibold">Tienda de salida</label>
                      <select
                        className="form-select form-select-sm"
                        value={consStoreId}
                        onChange={(e) => {
                          setConsStoreId(e.target.value as StoreId);
                          setConsProductId('');
                        }}
                      >
                        {STORES.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="form-label small fw-semibold">
                      Producto del inventario ({getStoreName(consStoreId)})
                    </label>
                    <select
                      className="form-select form-select-sm"
                      value={selectedConsumptionProduct?.id || ''}
                      onChange={(e) => setConsProductId(e.target.value)}
                      required
                    >
                      {storeProductsForConsumption.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} — {formatBs(p.priceCents)} (Stock: {p.stock})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="row g-2 align-items-end">
                    <div className="col-6">
                      <label className="form-label small fw-semibold">Cantidad</label>
                      <input
                        type="number"
                        min="1"
                        max={selectedConsumptionProduct?.stock || 999}
                        className="form-control form-control-sm font-mono-num"
                        value={consQuantity}
                        onChange={(e) => setConsQuantity(e.target.value)}
                        required
                      />
                    </div>
                    <div className="col-6 text-end">
                      <div className="small text-secondary">Importe a descontar</div>
                      <div className="fs-5 fw-bold text-danger font-mono-num">
                        {formatBs(calcConsumptionTotalCents)}
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="form-label small fw-semibold">Nota (opcional)</label>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      placeholder="Ej: Bebida en jornada tarde"
                      value={consNotes}
                      onChange={(e) => setConsNotes(e.target.value)}
                    />
                  </div>

                  <div className="small text-secondary">
                    Descuenta automáticamente del inventario de {getStoreName(consStoreId)} y de la liquidación semanal del estibador.
                  </div>

                  <button
                    type="submit"
                    className="btn btn-primary btn-sm"
                    disabled={state.workers.filter((w) => w.active).length === 0 || !selectedConsumptionProduct}
                  >
                    <Plus size={15} className="me-1" />
                    Registrar consumo
                  </button>
                </form>
              </div>
            </div>
          </div>

          <div className="col-12 col-lg-8">
            <div className="card">
              <div className="card-header d-flex justify-content-between align-items-center">
                <h2 className="h6 fw-bold mb-0">
                  Consumos de la semana ({formatDateShort(week.weekStart)} – {formatDateShort(week.weekEnd)})
                </h2>
                <span className="font-mono-num fw-semibold text-danger">
                  Total: {formatBs(weekTotals.consumptionsCents)}
                </span>
              </div>
              <div className="table-responsive">
                <table className="table table-hover table-sm mb-0">
                  <thead>
                    <tr>
                      <th className="ps-3">Fecha</th>
                      <th>Estibador</th>
                      <th>Producto</th>
                      <th>Tienda origen</th>
                      <th className="text-end">Cant.</th>
                      <th className="text-end">Importe</th>
                      <th className="text-end pe-3">Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedConsumptions.map((c) => {
                      const isClosed = state.closedDays.includes(c.date);
                      return (
                        <tr key={c.id}>
                          <td className="ps-3 font-mono-num">{formatDateShort(c.date)}</td>
                          <td className="fw-medium">{workerNameMap.get(c.workerId) || 'Estibador'}</td>
                          <td>
                            <div>{c.productName}</div>
                            {c.notes && (
                              <div className="text-secondary" style={{ fontSize: '0.72rem' }}>
                                {c.notes}
                              </div>
                            )}
                          </td>
                          <td className="small">{getStoreName(c.storeId)}</td>
                          <td className="text-end font-mono-num">{c.quantity}</td>
                          <td className="text-end font-mono-num text-danger fw-semibold">
                            {formatBs(c.totalCents)}
                          </td>
                          <td className="text-end pe-3">
                            {isClosed ? (
                              <Lock size={13} className="text-secondary" />
                            ) : (
                              <button
                                type="button"
                                className="btn btn-outline-danger btn-sm py-0 px-2"
                                title="Eliminar y devolver stock"
                                onClick={() => onDeleteConsumption(c.id)}
                              >
                                <Trash2 size={13} />
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                    {sortedConsumptions.length === 0 && (
                      <tr>
                        <td colSpan={7} className="text-center py-5 text-secondary">
                          No hay consumos registrados en esta semana.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Adelantos e Historial de Liquidaciones */}
      {subTab === 'advances_history' && (
        <div className="d-flex flex-column gap-4">
          <div className="row g-3">
            <div className="col-12 col-lg-4">
              <div className="card">
                <div className="card-header">
                  <h2 className="h6 fw-bold mb-0">Registrar Adelanto a Estibador</h2>
                </div>
                <div className="card-body">
                  <form onSubmit={handleAdvanceSubmit} className="d-flex flex-column gap-3">
                    {advError && <div className="alert alert-danger py-2 small mb-0">{advError}</div>}

                    <div>
                      <label className="form-label small fw-semibold">Estibador</label>
                      <select
                        className="form-select form-select-sm"
                        value={advWorkerId || state.workers[0]?.id || ''}
                        onChange={(e) => setAdvWorkerId(e.target.value)}
                        required
                      >
                        {state.workers
                          .filter((w) => w.active)
                          .map((w) => (
                            <option key={w.id} value={w.id}>
                              {w.fullName}
                            </option>
                          ))}
                      </select>
                    </div>

                    <div className="row g-2">
                      <div className="col-6">
                        <label className="form-label small fw-semibold">Fecha</label>
                        <input
                          type="date"
                          className="form-control form-control-sm"
                          value={advDate}
                          onChange={(e) => setAdvDate(e.target.value)}
                          required
                        />
                      </div>
                      <div className="col-6">
                        <label className="form-label small fw-semibold">Monto (Bs)</label>
                        <input
                          type="number"
                          step="0.5"
                          min="0.5"
                          className="form-control form-control-sm font-mono-num"
                          placeholder="20.00"
                          value={advAmountStr}
                          onChange={(e) => setAdvAmountStr(e.target.value)}
                          required
                        />
                      </div>
                    </div>

                    <div>
                      <label className="form-label small fw-semibold">Entregado por</label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        value={advDeliveredBy}
                        onChange={(e) => setAdvDeliveredBy(e.target.value)}
                        required
                      />
                    </div>

                    <div>
                      <label className="form-label small fw-semibold">Motivo / Nota</label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="Ej: Adelanto pasaje o almuerzo"
                        value={advNotes}
                        onChange={(e) => setAdvNotes(e.target.value)}
                      />
                    </div>

                    <button
                      type="submit"
                      className="btn btn-primary btn-sm"
                      disabled={state.workers.filter((w) => w.active).length === 0}
                    >
                      + Registrar adelanto
                    </button>
                  </form>
                </div>
              </div>
            </div>

            <div className="col-12 col-lg-8">
              <div className="card">
                <div className="card-header d-flex justify-content-between align-items-center">
                  <h2 className="h6 fw-bold mb-0">
                    Adelantos de la semana ({formatDateShort(week.weekStart)} – {formatDateShort(week.weekEnd)})
                  </h2>
                  <span className="font-mono-num fw-semibold text-danger">
                    Total: {formatBs(weekTotals.advancesCents)}
                  </span>
                </div>
                <div className="table-responsive">
                  <table className="table table-hover table-sm mb-0">
                    <thead>
                      <tr>
                        <th className="ps-3">Fecha</th>
                        <th>Estibador</th>
                        <th>Entregado por</th>
                        <th>Motivo</th>
                        <th className="text-end">Monto</th>
                        <th className="text-end pe-3">Acción</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sortedAdvances.map((a) => {
                        const isClosed = state.closedDays.includes(a.date);
                        return (
                          <tr key={a.id}>
                            <td className="ps-3 font-mono-num">{formatDateShort(a.date)}</td>
                            <td className="fw-medium">{workerNameMap.get(a.workerId) || 'Estibador'}</td>
                            <td className="small">{a.deliveredBy}</td>
                            <td className="small text-secondary">{a.notes || '—'}</td>
                            <td className="text-end font-mono-num text-danger fw-semibold">
                              {formatBs(a.amountCents)}
                            </td>
                            <td className="text-end pe-3">
                              {isClosed ? (
                                <Lock size={13} className="text-secondary" />
                              ) : (
                                <button
                                  type="button"
                                  className="btn btn-outline-danger btn-sm py-0 px-2"
                                  onClick={() => onDeleteAdvance(a.id)}
                                >
                                  <Trash2 size={13} />
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                      {sortedAdvances.length === 0 && (
                        <tr>
                          <td colSpan={6} className="text-center py-4 text-secondary">
                            No hay adelantos en esta semana.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>

          {/* Historial de Liquidaciones de Semanas Anteriores */}
          <div className="card">
            <div className="card-header">
              <h2 className="h6 fw-bold mb-0">Historial de Liquidaciones y Pagos de Semanas Anteriores</h2>
            </div>
            <div className="table-responsive">
              <table className="table table-hover table-sm mb-0">
                <thead>
                  <tr>
                    <th className="ps-3">Fecha de pago</th>
                    <th>Semana liquidada</th>
                    <th>Administró / Pagó</th>
                    <th className="text-end">Estibadores</th>
                    <th className="text-end">Ganado</th>
                    <th className="text-end">Descuentos</th>
                    <th className="text-end">Neto Pagado</th>
                    <th className="text-end pe-3">Detalle</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedSettlements.map((s) => {
                    const isExp = expandedSettlementId === s.id;
                    return (
                      <React.Fragment key={s.id}>
                        <tr>
                          <td className="ps-3 font-mono-num">{formatDateShort(s.settledAt)}</td>
                          <td className="font-mono-num">
                            {formatDateShort(s.weekStart)} – {formatDateShort(s.weekEnd)}
                          </td>
                          <td>{s.settledBy}</td>
                          <td className="text-end tabular-nums">{s.lines.length}</td>
                          <td className="text-end font-mono-num">{formatBs(s.totalEarnedCents)}</td>
                          <td className="text-end font-mono-num text-danger">
                            -{formatBs(s.totalAdvancesCents + s.totalConsumptionsCents)}
                          </td>
                          <td className="text-end font-mono-num fw-bold text-success">
                            {formatBs(s.totalNetPaidCents)}
                          </td>
                          <td className="text-end pe-3">
                            <button
                              type="button"
                              className="btn btn-outline-secondary btn-sm py-0 px-2"
                              onClick={() => setExpandedSettlementId(isExp ? null : s.id)}
                            >
                              {isExp ? 'Cerrar' : 'Ver recibo'}
                            </button>
                          </td>
                        </tr>
                        {isExp && (
                          <tr className="bg-light">
                            <td colSpan={8} className="p-3">
                              {s.notes && (
                                <div className="small text-secondary mb-2">
                                  Nota: {s.notes}
                                </div>
                              )}
                              <div className="table-responsive bg-white border rounded">
                                <table className="table table-sm mb-0">
                                  <thead>
                                    <tr>
                                      <th>Estibador</th>
                                      <th className="text-end">Trabajos</th>
                                      <th className="text-end">Ganado</th>
                                      <th className="text-end">Adelantos</th>
                                      <th className="text-end">Consumos</th>
                                      <th className="text-end">Pagado en Liquidación</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {s.lines.map((line) => (
                                      <tr key={line.workerId}>
                                        <td className="fw-medium">{line.workerName}</td>
                                        <td className="text-end tabular-nums">{line.jobsCount}</td>
                                        <td className="text-end font-mono-num">{formatBs(line.earnedCents)}</td>
                                        <td className="text-end font-mono-num text-danger">
                                          -{formatBs(line.advancesCents)}
                                        </td>
                                        <td className="text-end font-mono-num text-danger">
                                          -{formatBs(line.consumptionsCents)}
                                        </td>
                                        <td className="text-end font-mono-num fw-bold text-success">
                                          {formatBs(line.paidCents)}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                  {sortedSettlements.length === 0 && (
                    <tr>
                      <td colSpan={8} className="text-center py-5 text-secondary">
                        Aún no se han guardado liquidaciones semanales en el historial.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Modal Confirmar Liquidación Semanal */}
      {showSettleModal && (
        <div className="modal-backdrop-custom d-flex align-items-center justify-content-center">
          <div className="modal-dialog w-100" style={{ maxWidth: '540px' }}>
            <div className="modal-content shadow border-0">
              <div className="modal-header bg-white">
                <h5 className="modal-title fw-bold">
                  {singleWorkerSettleId
                    ? `Pagar Liquidación a ${workerNameMap.get(singleWorkerSettleId)}`
                    : 'Liquidar y Guardar Semana'}
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setShowSettleModal(false)}
                />
              </div>
              <form onSubmit={handleConfirmSettlement}>
                <div className="modal-body d-flex flex-column gap-3">
                  <div className="small text-secondary">
                    Semana: <strong>{formatDateShort(week.weekStart)} al {formatDateShort(week.weekEnd)}</strong>
                  </div>

                  <div className="border rounded p-2 bg-light d-flex flex-column gap-1 small">
                    {workerStats
                      .filter((w) =>
                        singleWorkerSettleId
                          ? w.workerId === singleWorkerSettleId
                          : w.remainingToPayCents > 0
                      )
                      .map((w) => (
                        <div key={w.workerId} className="d-flex justify-content-between">
                          <span>{w.workerName}</span>
                          <span className="font-mono-num fw-bold text-primary">
                            {formatBs(w.remainingToPayCents)}
                          </span>
                        </div>
                      ))}
                  </div>

                  <div className="row g-2">
                    <div className="col-6">
                      <label className="form-label small fw-semibold">Fecha de pago</label>
                      <input
                        type="date"
                        className="form-control form-control-sm"
                        value={settledAt}
                        onChange={(e) => setSettledAt(e.target.value)}
                        required
                      />
                    </div>
                    <div className="col-6">
                      <label className="form-label small fw-semibold">Pagado / Administrado por</label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        value={settledBy}
                        onChange={(e) => setSettledBy(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label className="form-label small fw-semibold">Observación (opcional)</label>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      placeholder="Ej: Pago semanal completo en efectivo"
                      value={settleNotes}
                      onChange={(e) => setSettleNotes(e.target.value)}
                    />
                  </div>
                </div>
                <div className="modal-footer bg-white">
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    onClick={() => setShowSettleModal(false)}
                  >
                    Cancelar
                  </button>
                  <button type="submit" className="btn btn-primary btn-sm">
                    Confirmar y guardar en historial
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
