import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Edit2, Lock, Plus, Search, Trash2 } from 'lucide-react';
import { AppState, JobType, WorkJob } from '../types';
import {
  formatBs,
  formatDateShort,
  getJobShares,
  JOB_TYPE_LABELS,
  STORES,
} from '../utils/calculations';

interface JobsViewProps {
  state: AppState;
  selectedDate: string;
  onOpenNewJob: () => void;
  onEditJob: (job: WorkJob) => void;
  onDeleteJob: (jobId: string) => void;
}

export const JobsView: React.FC<JobsViewProps> = ({
  state,
  selectedDate,
  onOpenNewJob,
  onEditJob,
  onDeleteJob,
}) => {
  const [dateFilter, setDateFilter] = useState<string>('all'); // 'all' | 'selected' | YYYY-MM-DD
  const [accountFilter, setAccountFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [expandedJobId, setExpandedJobId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const workerNameMap = useMemo(() => {
    const m = new Map<string, string>();
    state.workers.forEach((w) => m.set(w.id, w.fullName));
    return m;
  }, [state.workers]);

  const filteredJobs = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return [...state.jobs]
      .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`))
      .filter((job) => {
        if (dateFilter === 'selected' && job.date !== selectedDate) return false;
        if (accountFilter !== 'all' && job.accountId !== accountFilter) return false;
        if (typeFilter !== 'all' && job.jobType !== typeFilter) return false;
        if (q) {
          const prodText = job.products.map((p) => p.name).join(' ').toLowerCase();
          const haystack = `${job.accountName} ${job.responsible} ${job.notes || ''} ${prodText} ${JOB_TYPE_LABELS[job.jobType]}`.toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      });
  }, [state.jobs, dateFilter, selectedDate, accountFilter, typeFilter, searchTerm]);

  const totals = useMemo(() => {
    let quintales = 0;
    let cajas = 0;
    let amountCents = 0;
    for (const j of filteredJobs) {
      quintales += j.quintales;
      cajas += j.cajas;
      amountCents += j.totalCents;
    }
    return { quintales, cajas, amountCents };
  }, [filteredJobs]);

  const isSelectedDayClosed = state.closedDays.includes(selectedDate);

  return (
    <div className="d-flex flex-column gap-3">
      {/* Encabezado */}
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
        <div>
          <h1 className="h4 fw-bold mb-1">Registro de Trabajos</h1>
          <p className="text-secondary small mb-0">
            Tarifas grupales: Bs 1,20 por quintal · Bs 0,50 por caja o paquete · Reparto equitativo por horario
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-sm d-inline-flex align-items-center gap-1"
          onClick={onOpenNewJob}
          disabled={isSelectedDayClosed}
          title={isSelectedDayClosed ? `La jornada ${selectedDate} está cerrada` : undefined}
        >
          <Plus size={16} />
          <span>Registrar Trabajo</span>
        </button>
      </div>

      {/* Filtros */}
      <div className="card">
        <div className="card-body py-2 px-3">
          <div className="row g-2 align-items-center">
            <div className="col-12 col-md-4">
              <div className="input-group input-group-sm">
                <span className="input-group-text bg-white">
                  <Search size={14} />
                </span>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Buscar producto, cliente o responsable..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
            </div>

            <div className="col-6 col-md-2">
              <select
                className="form-select form-select-sm"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
              >
                <option value="all">Todas las fechas</option>
                <option value="selected">Jornada ({formatDateShort(selectedDate)})</option>
              </select>
            </div>

            <div className="col-6 col-md-3">
              <select
                className="form-select form-select-sm"
                value={accountFilter}
                onChange={(e) => setAccountFilter(e.target.value)}
              >
                <option value="all">Todas las tiendas / externos</option>
                {STORES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
                {state.externalClients.map((c) => (
                  <option key={c.id} value={c.id}>
                    Externo: {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="col-12 col-md-3">
              <select
                className="form-select form-select-sm"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
              >
                <option value="all">Todos los tipos</option>
                {(Object.keys(JOB_TYPE_LABELS) as JobType[]).map((k) => (
                  <option key={k} value={k}>
                    {JOB_TYPE_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Resumen de la vista filtrada */}
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 px-1 small text-secondary">
        <span>
          Mostrando <strong className="text-dark">{filteredJobs.length}</strong> trabajo(s) ·{' '}
          <span className="font-mono-num">{totals.quintales}</span> quintales ·{' '}
          <span className="font-mono-num">{totals.cajas}</span> cajas/paquetes
        </span>
        <span>
          Total listado: <strong className="text-primary font-mono-num">{formatBs(totals.amountCents)}</strong>
        </span>
      </div>

      {/* Tabla */}
      <div className="card">
        <div className="table-responsive">
          <table className="table table-hover table-sm mb-0">
            <thead>
              <tr>
                <th className="ps-3">Fecha / Hora</th>
                <th>Tipo y Productos (Info)</th>
                <th>Tienda / Cliente</th>
                <th>Responsable</th>
                <th className="text-end">Cantidad</th>
                <th className="text-end">Total</th>
                <th className="text-center">Reparto</th>
                <th className="text-end pe-3">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filteredJobs.map((job) => {
                const isClosed = state.closedDays.includes(job.date);
                const shares = getJobShares(job, state.attendance, state.closedDays);
                const isExpanded = expandedJobId === job.id;

                return (
                  <React.Fragment key={job.id}>
                    <tr>
                      <td className="ps-3 text-nowrap">
                        <div className="font-mono-num fw-medium">{formatDateShort(job.date)}</div>
                        <div className="text-secondary font-mono-num" style={{ fontSize: '0.75rem' }}>
                          {job.time}
                          {isClosed && ' · Cerrada'}
                        </div>
                      </td>
                      <td>
                        <div className="fw-medium text-dark">{JOB_TYPE_LABELS[job.jobType]}</div>
                        {job.products.length > 0 && (
                          <div className="text-secondary" style={{ fontSize: '0.75rem' }}>
                            {job.products.map((p) => p.name).join(', ')}
                          </div>
                        )}
                        {job.notes && (
                          <div className="text-secondary fst-italic" style={{ fontSize: '0.75rem' }}>
                            {job.notes}
                          </div>
                        )}
                      </td>
                      <td>
                        <div className="fw-medium">{job.accountName}</div>
                        <div className="text-secondary" style={{ fontSize: '0.75rem' }}>
                          {job.isExternal ? 'Cliente externo' : 'Tienda'}
                        </div>
                      </td>
                      <td className="small">{job.responsible}</td>
                      <td className="text-end font-mono-num small text-nowrap">
                        {job.quintales > 0 && <div>{job.quintales} qq</div>}
                        {job.cajas > 0 && <div>{job.cajas} caj/paq</div>}
                      </td>
                      <td className="text-end font-mono-num fw-semibold text-primary text-nowrap">
                        {formatBs(job.totalCents)}
                      </td>
                      <td className="text-center">
                        <button
                          type="button"
                          className="btn btn-outline-secondary btn-sm py-0 px-2 d-inline-flex align-items-center gap-1"
                          onClick={() => setExpandedJobId(isExpanded ? null : job.id)}
                        >
                          <span className="tabular-nums">{shares.length} est.</span>
                          {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                        </button>
                      </td>
                      <td className="text-end pe-3 text-nowrap">
                        {isClosed ? (
                          <span className="text-secondary small d-inline-flex align-items-center gap-1">
                            <Lock size={13} /> Bloqueado
                          </span>
                        ) : confirmDeleteId === job.id ? (
                          <div className="d-inline-flex gap-1">
                            <button
                              type="button"
                              className="btn btn-danger btn-sm py-0 px-2"
                              onClick={() => {
                                onDeleteJob(job.id);
                                setConfirmDeleteId(null);
                              }}
                            >
                              Borrar
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline-secondary btn-sm py-0 px-2"
                              onClick={() => setConfirmDeleteId(null)}
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <div className="d-inline-flex gap-1">
                            <button
                              type="button"
                              className="btn btn-outline-secondary btn-sm py-1 px-2"
                              aria-label="Editar trabajo"
                              onClick={() => onEditJob(job)}
                            >
                              <Edit2 size={13} />
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline-danger btn-sm py-1 px-2"
                              aria-label="Eliminar trabajo"
                              onClick={() => setConfirmDeleteId(job.id)}
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr className="bg-light">
                        <td colSpan={8} className="px-4 py-2">
                          <div className="small fw-semibold mb-1">
                            Distribución exacta entre estibadores presentes a las {job.time}:
                          </div>
                          {shares.length > 0 ? (
                            <div className="d-flex flex-wrap gap-2">
                              {shares.map((s) => (
                                <span key={s.workerId} className="border rounded bg-white px-2 py-1 small">
                                  {workerNameMap.get(s.workerId) || 'Trabajador'}{' '}
                                  <strong className="font-mono-num text-success">{formatBs(s.amountCents)}</strong>
                                </span>
                              ))}
                            </div>
                          ) : (
                            <div className="text-danger small">
                              Ningún estibador tenía asistencia registrada a las {job.time} en esta fecha.
                            </div>
                          )}
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
              {filteredJobs.length === 0 && (
                <tr>
                  <td colSpan={8} className="text-center py-5 text-secondary">
                    <div className="mb-2">No hay trabajos registrados con estos filtros.</div>
                    {!isSelectedDayClosed && (
                      <button type="button" className="btn btn-primary btn-sm" onClick={onOpenNewJob}>
                        Registrar primer trabajo
                      </button>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
