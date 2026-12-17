import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Lock,
  LockOpen,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { AppState } from '../types';
import {
  computeAllAccountBalances,
  computeWorkerPeriodStats,
  formatBs,
  formatDateShort,
  getJobShares,
  getTodayISO,
  getWeekRange,
} from '../utils/calculations';

interface DashboardViewProps {
  state: AppState;
  selectedDate: string;
  onChangeSelectedDate: (date: string) => void;
  onToggleCloseDay: (date: string) => void;
  onOpenNewJob: () => void;
  onOpenNewPayment: (accountId?: string) => void;
  onNavigate: (tab: 'dashboard' | 'jobs' | 'workers' | 'accounts' | 'settlements') => void;
  onLoadSampleData: () => void;
  onResetEmptyData: () => void;
  onImportState: (newState: AppState) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  state,
  selectedDate,
  onChangeSelectedDate,
  onToggleCloseDay,
  onOpenNewJob,
  onOpenNewPayment,
  onNavigate,
  onLoadSampleData,
  onResetEmptyData,
  onImportState,
}) => {
  const [importError, setImportError] = useState<string>('');
  const [confirmAction, setConfirmAction] = useState<'close' | 'reopen' | 'reset' | 'sample' | null>(null);

  const isDayClosed = state.closedDays.includes(selectedDate);
  const currentWeek = useMemo(() => getWeekRange(selectedDate), [selectedDate]);

  const summary = useMemo(() => {
    let totalGeneratedCents = 0;
    let totalDistributedCents = 0;
    let unallocatedJobs = 0;

    for (const job of state.jobs) {
      totalGeneratedCents += job.totalCents;
      const shares = getJobShares(job, state.attendance, state.closedDays);
      const jobDistributed = shares.reduce((acc, s) => acc + s.amountCents, 0);
      totalDistributedCents += jobDistributed;
      if (shares.length === 0) {
        unallocatedJobs += 1;
      }
    }

    const totalCollectedCents = state.clientPayments.reduce((acc, p) => acc + p.amountCents, 0);
    const totalPendingCollectionCents = totalGeneratedCents - totalCollectedCents;

    const totalAdvancesCents = state.advances.reduce((acc, a) => acc + a.amountCents, 0);
    const totalConsumptionsCents = state.consumptions.reduce((acc, c) => acc + c.totalCents, 0);
    const totalSettledPaidCents = state.settlements.reduce((acc, s) => acc + s.totalNetPaidCents, 0);

    const totalPaidToWorkersCents = totalAdvancesCents + totalConsumptionsCents + totalSettledPaidCents;
    const totalOwedToWorkersCents = totalDistributedCents - totalPaidToWorkersCents;

    const dayJobs = state.jobs.filter((j) => j.date === selectedDate);
    const dayTotalCents = dayJobs.reduce((acc, j) => acc + j.totalCents, 0);

    return {
      totalGeneratedCents,
      totalDistributedCents,
      discrepancyCents: totalGeneratedCents - totalDistributedCents,
      unallocatedJobs,
      totalCollectedCents,
      totalPendingCollectionCents,
      totalAdvancesCents,
      totalConsumptionsCents,
      totalSettledPaidCents,
      totalPaidToWorkersCents,
      totalOwedToWorkersCents,
      dayJobsCount: dayJobs.length,
      dayTotalCents,
    };
  }, [state, selectedDate]);

  const accounts = useMemo(() => computeAllAccountBalances(state), [state]);
  const weekWorkers = useMemo(
    () => computeWorkerPeriodStats(state, currentWeek.weekStart, currentWeek.weekEnd),
    [state, currentWeek]
  );

  const handleExportBackup = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `respaldo-estibadores-${getTodayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError('');
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AppState;
        if (!Array.isArray(parsed.workers) || !Array.isArray(parsed.jobs)) {
          setImportError('El archivo no tiene el formato válido de respaldo.');
          return;
        }
        onImportState(parsed);
      } catch {
        setImportError('No se pudo leer el archivo JSON.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="d-flex flex-column gap-4">
      {/* Encabezado y Control de Jornada */}
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
        <div>
          <h1 className="h4 fw-bold mb-1 text-dark">Resumen General del Fondo</h1>
          <p className="text-secondary small mb-0">
            Administración central · {summary.dayJobsCount} trabajos el {formatDateShort(selectedDate)} ({formatBs(summary.dayTotalCents)})
          </p>
        </div>

        <div className="d-flex flex-wrap align-items-center gap-2">
          <div className="input-group input-group-sm" style={{ width: 'auto' }}>
            <span className="input-group-text bg-white">Jornada</span>
            <input
              type="date"
              className="form-control"
              value={selectedDate}
              onChange={(e) => onChangeSelectedDate(e.target.value)}
            />
          </div>

          {isDayClosed ? (
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-1"
              onClick={() => setConfirmAction('reopen')}
            >
              <Lock size={15} />
              <span>Jornada Cerrada (Reabrir)</span>
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-outline-dark btn-sm d-inline-flex align-items-center gap-1"
              onClick={() => setConfirmAction('close')}
            >
              <LockOpen size={15} />
              <span>Cerrar Jornada</span>
            </button>
          )}

          <button
            type="button"
            className="btn btn-primary btn-sm d-inline-flex align-items-center gap-1"
            onClick={onOpenNewJob}
            disabled={isDayClosed}
          >
            <span>+ Registrar Trabajo</span>
          </button>
        </div>
      </div>

      {/* Confirmación inline de cierre / reapertura / reinicio */}
      {confirmAction && (
        <div className="alert alert-warning d-flex flex-wrap align-items-center justify-content-between gap-2 mb-0">
          <div className="small">
            {confirmAction === 'close' && (
              <>
                <strong>¿Cerrar la jornada del {formatDateShort(selectedDate)}?</strong> Los trabajos, asistencias, adelantos y consumos de esta fecha quedarán bloqueados para evitar cambios accidentales.
              </>
            )}
            {confirmAction === 'reopen' && (
              <>
                <strong>¿Reabrir la jornada del {formatDateShort(selectedDate)}?</strong> Permitirá volver a editar trabajos y horarios de este día.
              </>
            )}
            {confirmAction === 'reset' && (
              <>
                <strong>¿Iniciar sistema en blanco?</strong> Se borrarán trabajos, pagos, trabajadores y consumos actuales (se conservarán los inventarios base de las 3 tiendas).
              </>
            )}
            {confirmAction === 'sample' && (
              <>
                <strong>¿Cargar datos de demostración?</strong> Reemplazará los registros actuales con un ejemplo completo de estibadores, trabajos, tiendas y consumos.
              </>
            )}
          </div>
          <div className="d-flex gap-2">
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary"
              onClick={() => setConfirmAction(null)}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="btn btn-sm btn-dark"
              onClick={() => {
                if (confirmAction === 'close' || confirmAction === 'reopen') {
                  onToggleCloseDay(selectedDate);
                } else if (confirmAction === 'reset') {
                  onResetEmptyData();
                } else if (confirmAction === 'sample') {
                  onLoadSampleData();
                }
                setConfirmAction(null);
              }}
            >
              Confirmar
            </button>
          </div>
        </div>
      )}

      {/* Tarjetas KPI Principales */}
      <div className="row g-3">
        <div className="col-12 col-sm-6 col-xl-3">
          <div className="card h-100">
            <div className="card-body">
              <div className="text-secondary small fw-medium mb-1">Total generado (Trabajos)</div>
              <div className="kpi-value mb-2">{formatBs(summary.totalGeneratedCents)}</div>
              <div className="small text-secondary tabular-nums">
                {state.jobs.length} trabajos registrados en el fondo común
              </div>
            </div>
          </div>
        </div>

        <div className="col-12 col-sm-6 col-xl-3">
          <div className="card h-100">
            <div className="card-body">
              <div className="text-secondary small fw-medium mb-1">Recaudado vs. Por Cobrar</div>
              <div className="kpi-value text-success mb-2">{formatBs(summary.totalCollectedCents)}</div>
              <div className="small text-secondary tabular-nums">
                Falta cobrar: <strong className="text-danger">{formatBs(summary.totalPendingCollectionCents)}</strong>
              </div>
            </div>
          </div>
        </div>

        <div className="col-12 col-sm-6 col-xl-3">
          <div className="card h-100">
            <div className="card-body">
              <div className="text-secondary small fw-medium mb-1">Ya pagado / Descontado</div>
              <div className="kpi-value mb-2">{formatBs(summary.totalPaidToWorkersCents)}</div>
              <div className="small text-secondary tabular-nums">
                Adelantos {formatBs(summary.totalAdvancesCents)} · Consumos {formatBs(summary.totalConsumptionsCents)}
              </div>
            </div>
          </div>
        </div>

        <div className="col-12 col-sm-6 col-xl-3">
          <div className="card h-100">
            <div className="card-body">
              <div className="text-secondary small fw-medium mb-1">Saldo por pagar a estibadores</div>
              <div className="kpi-value text-primary mb-2">{formatBs(summary.totalOwedToWorkersCents)}</div>
              <div className="small text-secondary tabular-nums">
                Liquidado previo: {formatBs(summary.totalSettledPaidCents)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Verificación de Cuadre Matemático */}
      <div
        className={`card ${
          summary.discrepancyCents === 0 && summary.unallocatedJobs === 0
            ? 'border-success-subtle bg-white'
            : 'border-warning bg-warning-subtle'
        }`}
      >
        <div className="card-body py-2 px-3 d-flex flex-wrap align-items-center justify-content-between gap-2">
          <div className="d-flex align-items-center gap-2 small">
            {summary.discrepancyCents === 0 && summary.unallocatedJobs === 0 ? (
              <>
                <CheckCircle2 size={18} className="text-success flex-shrink-0" />
                <span>
                  <strong>Cuadre exacto del fondo:</strong> Generado en trabajos{' '}
                  <span className="font-mono-num fw-semibold">{formatBs(summary.totalGeneratedCents)}</span> = Distribuido a estibadores{' '}
                  <span className="font-mono-num fw-semibold">{formatBs(summary.totalDistributedCents)}</span>
                </span>
              </>
            ) : (
              <>
                <AlertTriangle size={18} className="text-warning flex-shrink-0" />
                <span>
                  Hay <strong>{summary.unallocatedJobs}</strong> trabajo(s) sin estibadores presentes en su horario (diferencia:{' '}
                  <span className="font-mono-num">{formatBs(summary.discrepancyCents)}</span>). Revisa la asistencia de ese día.
                </span>
              </>
            )}
          </div>
          <button
            type="button"
            className="btn btn-link btn-sm p-0 text-decoration-none"
            onClick={() => onNavigate('settlements')}
          >
            Ir a liquidación semanal
          </button>
        </div>
      </div>

      {/* Cuentas por Tienda/Externos y Resumen Semanal de Estibadores */}
      <div className="row g-3">
        <div className="col-12 col-lg-7">
          <div className="card h-100">
            <div className="card-header d-flex align-items-center justify-content-between gap-2">
              <h2 className="h6 fw-bold mb-0">Cuentas de Tiendas y Clientes Externos</h2>
              <button
                type="button"
                className="btn btn-outline-primary btn-sm"
                onClick={() => onNavigate('accounts')}
              >
                Ver cuentas e inventarios
              </button>
            </div>
            <div className="table-responsive">
              <table className="table table-hover table-sm mb-0">
                <thead>
                  <tr>
                    <th className="ps-3">Cuenta</th>
                    <th className="text-end">Trabajos</th>
                    <th className="text-end">Generado</th>
                    <th className="text-end">Abonado</th>
                    <th className="text-end">Pendiente</th>
                    <th className="text-end pe-3">Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {accounts.map((acc) => (
                    <tr key={acc.accountId}>
                      <td className="ps-3">
                        <div className="fw-medium text-dark">{acc.accountName}</div>
                        <div className="text-secondary" style={{ fontSize: '0.75rem' }}>
                          {acc.isExternal ? 'Cliente externo' : 'Tienda'}
                          {acc.storeConsumptionsCents > 0 && ` · Consumos despachados: ${formatBs(acc.storeConsumptionsCents)}`}
                        </div>
                      </td>
                      <td className="text-end tabular-nums">{acc.jobsCount}</td>
                      <td className="text-end font-mono-num">{formatBs(acc.totalTrabajosCents)}</td>
                      <td className="text-end font-mono-num text-success">{formatBs(acc.totalAbonadoCents)}</td>
                      <td
                        className={`text-end font-mono-num fw-semibold ${
                          acc.saldoPendienteCents > 0 ? 'text-danger' : 'text-secondary'
                        }`}
                      >
                        {formatBs(acc.saldoPendienteCents)}
                      </td>
                      <td className="text-end pe-3">
                        <button
                          type="button"
                          className="btn btn-outline-secondary btn-sm py-0 px-2"
                          onClick={() => onOpenNewPayment(acc.accountId)}
                        >
                          Abonar
                        </button>
                      </td>
                    </tr>
                  ))}
                  {accounts.length === 0 && (
                    <tr>
                      <td colSpan={6} className="text-center text-secondary py-4">
                        No hay cuentas registradas.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="col-12 col-lg-5">
          <div className="card h-100">
            <div className="card-header d-flex align-items-center justify-content-between gap-2">
              <div>
                <h2 className="h6 fw-bold mb-0">Estibadores — Semana Actual</h2>
                <div className="text-secondary" style={{ fontSize: '0.75rem' }}>
                  {formatDateShort(currentWeek.weekStart)} al {formatDateShort(currentWeek.weekEnd)}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-outline-primary btn-sm"
                onClick={() => onNavigate('workers')}
              >
                Asistencia
              </button>
            </div>
            <div className="table-responsive">
              <table className="table table-hover table-sm mb-0">
                <thead>
                  <tr>
                    <th className="ps-3">Estibador</th>
                    <th className="text-end">Ganado</th>
                    <th className="text-end">Desc.</th>
                    <th className="text-end pe-3">Neto</th>
                  </tr>
                </thead>
                <tbody>
                  {weekWorkers.map((w) => (
                    <tr key={w.workerId}>
                      <td className="ps-3">
                        <div className="fw-medium text-dark">{w.workerName}</div>
                        <div className="text-secondary" style={{ fontSize: '0.75rem' }}>
                          {w.jobsCount} trabajos
                          {!w.active && ' · Inactivo'}
                        </div>
                      </td>
                      <td className="text-end font-mono-num">{formatBs(w.earnedCents)}</td>
                      <td className="text-end font-mono-num text-secondary">
                        {formatBs(w.advancesCents + w.consumptionsCents)}
                      </td>
                      <td className="text-end pe-3 font-mono-num fw-semibold text-primary">
                        {formatBs(w.remainingToPayCents)}
                      </td>
                    </tr>
                  ))}
                  {weekWorkers.length === 0 && (
                    <tr>
                      <td colSpan={4} className="text-center text-secondary py-4">
                        No hay estibadores registrados aún.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Respaldo Local y Opciones */}
      <div className="card">
        <div className="card-body d-flex flex-wrap align-items-center justify-content-between gap-3 py-2 px-3">
          <div className="small text-secondary">
            Los datos se guardan automáticamente en este navegador. Puedes exportar una copia de seguridad cuando desees.
          </div>
          <div className="d-flex flex-wrap align-items-center gap-2">
            <button
              type="button"
              className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-1"
              onClick={handleExportBackup}
            >
              <Download size={14} />
              <span>Exportar respaldo</span>
            </button>

            <label className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-1 mb-0">
              <Upload size={14} />
              <span>Importar respaldo</span>
              <input type="file" accept=".json" className="d-none" onChange={handleImportFile} />
            </label>

            <button
              type="button"
              className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-1"
              onClick={() => setConfirmAction('sample')}
            >
              <RotateCcw size={14} />
              <span>Cargar ejemplo</span>
            </button>

            <button
              type="button"
              className="btn btn-outline-danger btn-sm"
              onClick={() => setConfirmAction('reset')}
            >
              Empezar en blanco
            </button>
          </div>
        </div>
        {importError && <div className="card-footer text-danger small">{importError}</div>}
      </div>
    </div>
  );
};
