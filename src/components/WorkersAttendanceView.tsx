import React, { useMemo, useState } from 'react';
import { Clock, Edit2, Lock, LockOpen, Plus, UserCheck, UserX } from 'lucide-react';
import { AppState, Worker } from '../types';
import {
  formatBs,
  formatDateShort,
  getJobShares,
  getNowTimeHHMM,
} from '../utils/calculations';

interface WorkersAttendanceViewProps {
  state: AppState;
  selectedDate: string;
  onChangeSelectedDate: (date: string) => void;
  onToggleCloseDay: (date: string) => void;
  onUpsertAttendance: (date: string, workerId: string, entryTime: string, exitTime: string) => void;
  onMarkAllPresent: (date: string, entryTime: string) => void;
  onSaveWorker: (data: { fullName: string; phone: string; ci: string }, editingId?: string) => void;
  onToggleWorkerActive: (workerId: string) => void;
}

export const WorkersAttendanceView: React.FC<WorkersAttendanceViewProps> = ({
  state,
  selectedDate,
  onChangeSelectedDate,
  onToggleCloseDay,
  onUpsertAttendance,
  onMarkAllPresent,
  onSaveWorker,
  onToggleWorkerActive,
}) => {
  const [subTab, setSubTab] = useState<'attendance' | 'directory'>('attendance');
  const [showWorkerModal, setShowWorkerModal] = useState(false);
  const [editingWorker, setEditingWorker] = useState<Worker | null>(null);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [ci, setCi] = useState('');
  const [formError, setFormError] = useState('');
  const [bulkEntryTime, setBulkEntryTime] = useState('08:00');
  const [confirmDayToggle, setConfirmDayToggle] = useState(false);

  const isDayClosed = state.closedDays.includes(selectedDate);

  const attendanceMap = useMemo(() => {
    const map = new Map<string, { entryTime: string; exitTime: string }>();
    for (const rec of state.attendance) {
      if (rec.date === selectedDate) {
        map.set(rec.workerId, { entryTime: rec.entryTime, exitTime: rec.exitTime });
      }
    }
    return map;
  }, [state.attendance, selectedDate]);

  const dayWorkerEarnings = useMemo(() => {
    const earnings = new Map<string, { jobsCount: number; earnedCents: number }>();
    for (const job of state.jobs) {
      if (job.date !== selectedDate) continue;
      const shares = getJobShares(job, state.attendance, state.closedDays);
      for (const s of shares) {
        const cur = earnings.get(s.workerId) || { jobsCount: 0, earnedCents: 0 };
        cur.jobsCount += 1;
        cur.earnedCents += s.amountCents;
        earnings.set(s.workerId, cur);
      }
    }
    return earnings;
  }, [state.jobs, state.attendance, state.closedDays, selectedDate]);

  const openNewWorkerModal = () => {
    setEditingWorker(null);
    setFullName('');
    setPhone('');
    setCi('');
    setFormError('');
    setShowWorkerModal(true);
  };

  const openEditWorkerModal = (w: Worker) => {
    setEditingWorker(w);
    setFullName(w.fullName);
    setPhone(w.phone);
    setCi(w.ci);
    setFormError('');
    setShowWorkerModal(true);
  };

  const handleWorkerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !ci.trim()) {
      setFormError('Nombre completo y Carnet de Identidad son obligatorios.');
      return;
    }
    onSaveWorker(
      { fullName: fullName.trim(), phone: phone.trim(), ci: ci.trim() },
      editingWorker?.id
    );
    setShowWorkerModal(false);
  };

  const visibleWorkersForAttendance = useMemo(() => {
    return state.workers.filter((w) => w.active || attendanceMap.has(w.id));
  }, [state.workers, attendanceMap]);

  return (
    <div className="d-flex flex-column gap-3">
      {/* Header */}
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
        <div>
          <h1 className="h4 fw-bold mb-1">Trabajadores y Asistencia</h1>
          <p className="text-secondary small mb-0">
            Control de entrada/salida por horario · Quien llega tarde no participa en trabajos anteriores y quien se retira no participa en los posteriores
          </p>
        </div>

        <button
          type="button"
          className="btn btn-primary btn-sm d-inline-flex align-items-center gap-1"
          onClick={openNewWorkerModal}
        >
          <Plus size={16} />
          <span>Nuevo Estibador</span>
        </button>
      </div>

      {/* Sub-tabs */}
      <ul className="nav nav-tabs">
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${subTab === 'attendance' ? 'active fw-semibold' : ''}`}
            onClick={() => setSubTab('attendance')}
          >
            Asistencia Diaria ({formatDateShort(selectedDate)})
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${subTab === 'directory' ? 'active fw-semibold' : ''}`}
            onClick={() => setSubTab('directory')}
          >
            Grupo de Estibadores ({state.workers.filter((w) => w.active).length} activos)
          </button>
        </li>
      </ul>

      {subTab === 'attendance' ? (
        <div className="d-flex flex-column gap-3">
          {/* Controles de fecha y entrada grupal */}
          <div className="card">
            <div className="card-body py-2 px-3 d-flex flex-wrap align-items-center justify-content-between gap-3">
              <div className="d-flex flex-wrap align-items-center gap-2">
                <div className="input-group input-group-sm" style={{ width: 'auto' }}>
                  <span className="input-group-text bg-white">Fecha</span>
                  <input
                    type="date"
                    className="form-control"
                    value={selectedDate}
                    onChange={(e) => {
                      setConfirmDayToggle(false);
                      onChangeSelectedDate(e.target.value);
                    }}
                  />
                </div>

                {isDayClosed ? (
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm d-inline-flex align-items-center gap-1"
                    onClick={() => setConfirmDayToggle(true)}
                  >
                    <Lock size={14} />
                    <span>Jornada Cerrada (Reabrir)</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-outline-dark btn-sm d-inline-flex align-items-center gap-1"
                    onClick={() => setConfirmDayToggle(true)}
                  >
                    <LockOpen size={14} />
                    <span>Cerrar Jornada</span>
                  </button>
                )}
              </div>

              {!isDayClosed && (
                <div className="d-flex flex-wrap align-items-center gap-2">
                  <span className="small text-secondary">Entrada grupal:</span>
                  <input
                    type="time"
                    className="form-control form-control-sm"
                    style={{ width: 'auto' }}
                    value={bulkEntryTime}
                    onChange={(e) => setBulkEntryTime(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn btn-outline-primary btn-sm"
                    onClick={() => onMarkAllPresent(selectedDate, bulkEntryTime)}
                  >
                    Marcar activos
                  </button>
                </div>
              )}
            </div>
          </div>

          {confirmDayToggle && (
            <div className="alert alert-warning d-flex flex-wrap align-items-center justify-content-between gap-2 mb-0 py-2">
              <span className="small">
                {isDayClosed
                  ? `¿Reabrir la jornada del ${formatDateShort(selectedDate)}?`
                  : `¿Cerrar la jornada del ${formatDateShort(selectedDate)}? Esto congelará las asistencias y repartos del día.`}
              </span>
              <div className="d-flex gap-2">
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm"
                  onClick={() => setConfirmDayToggle(false)}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="btn btn-dark btn-sm"
                  onClick={() => {
                    onToggleCloseDay(selectedDate);
                    setConfirmDayToggle(false);
                  }}
                >
                  Confirmar
                </button>
              </div>
            </div>
          )}

          {/* Tabla de Asistencia */}
          <div className="card">
            <div className="table-responsive">
              <table className="table table-hover table-sm mb-0">
                <thead>
                  <tr>
                    <th className="ps-3">Estibador</th>
                    <th>Estado hoy</th>
                    <th>Hora de entrada</th>
                    <th>Hora de salida</th>
                    <th className="text-end">Trabajos hoy</th>
                    <th className="text-end">Ganado hoy</th>
                    <th className="text-end pe-3">Acciones rápidas</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleWorkersForAttendance.map((worker) => {
                    const att = attendanceMap.get(worker.id) || { entryTime: '', exitTime: '' };
                    const stats = dayWorkerEarnings.get(worker.id) || { jobsCount: 0, earnedCents: 0 };
                    const isPresent = Boolean(att.entryTime && !att.exitTime);
                    const hasLeft = Boolean(att.entryTime && att.exitTime);

                    return (
                      <tr key={worker.id}>
                        <td className="ps-3">
                          <div className="fw-medium text-dark">{worker.fullName}</div>
                          <div className="text-secondary" style={{ fontSize: '0.75rem' }}>
                            CI: {worker.ci} · Cel: {worker.phone || '—'}
                          </div>
                        </td>
                        <td>
                          {isPresent && (
                            <span className="text-success small fw-semibold">Presente (desde {att.entryTime})</span>
                          )}
                          {hasLeft && (
                            <span className="text-secondary small">
                              Se retiró ({att.entryTime} – {att.exitTime})
                            </span>
                          )}
                          {!att.entryTime && <span className="text-danger small">Sin asistencia</span>}
                        </td>
                        <td style={{ width: '145px' }}>
                          <input
                            type="time"
                            className="form-control form-control-sm font-mono-num"
                            value={att.entryTime}
                            disabled={isDayClosed}
                            onChange={(e) =>
                              onUpsertAttendance(selectedDate, worker.id, e.target.value, att.exitTime)
                            }
                          />
                        </td>
                        <td style={{ width: '145px' }}>
                          <input
                            type="time"
                            className="form-control form-control-sm font-mono-num"
                            value={att.exitTime}
                            disabled={isDayClosed || !att.entryTime}
                            onChange={(e) =>
                              onUpsertAttendance(selectedDate, worker.id, att.entryTime, e.target.value)
                            }
                          />
                        </td>
                        <td className="text-end tabular-nums">{stats.jobsCount}</td>
                        <td className="text-end font-mono-num fw-semibold text-primary">
                          {formatBs(stats.earnedCents)}
                        </td>
                        <td className="text-end pe-3 text-nowrap">
                          {isDayClosed ? (
                            <span className="text-secondary small">Bloqueado</span>
                          ) : (
                            <div className="d-inline-flex gap-1">
                              {!att.entryTime ? (
                                <button
                                  type="button"
                                  className="btn btn-outline-success btn-sm py-0 px-2 d-inline-flex align-items-center gap-1"
                                  onClick={() =>
                                    onUpsertAttendance(selectedDate, worker.id, getNowTimeHHMM(), '')
                                  }
                                >
                                  <Clock size={12} />
                                  <span>Entró ahora</span>
                                </button>
                              ) : !att.exitTime ? (
                                <button
                                  type="button"
                                  className="btn btn-outline-warning btn-sm py-0 px-2"
                                  onClick={() =>
                                    onUpsertAttendance(
                                      selectedDate,
                                      worker.id,
                                      att.entryTime,
                                      getNowTimeHHMM()
                                    )
                                  }
                                >
                                  Salió ahora
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  className="btn btn-outline-secondary btn-sm py-0 px-2"
                                  onClick={() =>
                                    onUpsertAttendance(selectedDate, worker.id, att.entryTime, '')
                                  }
                                >
                                  Quitar salida
                                </button>
                              )}
                              {att.entryTime && (
                                <button
                                  type="button"
                                  className="btn btn-outline-danger btn-sm py-0 px-2"
                                  onClick={() => onUpsertAttendance(selectedDate, worker.id, '', '')}
                                >
                                  Limpiar
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {visibleWorkersForAttendance.length === 0 && (
                    <tr>
                      <td colSpan={7} className="text-center py-5 text-secondary">
                        <div className="mb-2">No hay estibadores registrados todavía.</div>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={openNewWorkerModal}
                        >
                          Agregar primer estibador
                        </button>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        /* Directorio de Estibadores */
        <div className="card">
          <div className="table-responsive">
            <table className="table table-hover table-sm mb-0">
              <thead>
                <tr>
                  <th className="ps-3">Nombre completo</th>
                  <th>Carnet de Identidad</th>
                  <th>Celular</th>
                  <th>Estado</th>
                  <th className="text-end pe-3">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {state.workers.map((w) => (
                  <tr key={w.id} className={!w.active ? 'table-light text-secondary' : ''}>
                    <td className="ps-3 fw-medium">{w.fullName}</td>
                    <td className="font-mono-num">{w.ci}</td>
                    <td className="font-mono-num">{w.phone || '—'}</td>
                    <td>
                      {w.active ? (
                        <span className="text-success small fw-semibold">Activo en el grupo</span>
                      ) : (
                        <span className="text-secondary small">Desactivado</span>
                      )}
                    </td>
                    <td className="text-end pe-3 text-nowrap">
                      <div className="d-inline-flex gap-1">
                        <button
                          type="button"
                          className="btn btn-outline-secondary btn-sm py-1 px-2 d-inline-flex align-items-center gap-1"
                          onClick={() => openEditWorkerModal(w)}
                        >
                          <Edit2 size={13} />
                          <span>Editar</span>
                        </button>
                        <button
                          type="button"
                          className={`btn btn-sm py-1 px-2 d-inline-flex align-items-center gap-1 ${
                            w.active ? 'btn-outline-danger' : 'btn-outline-success'
                          }`}
                          onClick={() => onToggleWorkerActive(w.id)}
                        >
                          {w.active ? (
                            <>
                              <UserX size={13} />
                              <span>Desactivar</span>
                            </>
                          ) : (
                            <>
                              <UserCheck size={13} />
                              <span>Reactivar</span>
                            </>
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {state.workers.length === 0 && (
                  <tr>
                    <td colSpan={5} className="text-center py-5 text-secondary">
                      No hay trabajadores registrados.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Nuevo/Editar Estibador */}
      {showWorkerModal && (
        <div className="modal-backdrop-custom d-flex align-items-center justify-content-center">
          <div className="modal-dialog w-100" style={{ maxWidth: '480px' }}>
            <div className="modal-content shadow border-0">
              <div className="modal-header bg-white">
                <h5 className="modal-title fw-bold">
                  {editingWorker ? 'Editar Estibador' : 'Registrar Nuevo Estibador'}
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setShowWorkerModal(false)}
                />
              </div>
              <form onSubmit={handleWorkerSubmit}>
                <div className="modal-body d-flex flex-column gap-3">
                  {formError && <div className="alert alert-danger py-2 small mb-0">{formError}</div>}
                  <div>
                    <label className="form-label small fw-semibold">Nombre completo</label>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      placeholder="Ej: Juan Carlos Quispe"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="row g-2">
                    <div className="col-6">
                      <label className="form-label small fw-semibold">Carnet de Identidad (CI)</label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="Ej: 6842190 LP"
                        value={ci}
                        onChange={(e) => setCi(e.target.value)}
                        required
                      />
                    </div>
                    <div className="col-6">
                      <label className="form-label small fw-semibold">Número de celular</label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="Ej: 71548210"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                      />
                    </div>
                  </div>
                </div>
                <div className="modal-footer bg-white">
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    onClick={() => setShowWorkerModal(false)}
                  >
                    Cancelar
                  </button>
                  <button type="submit" className="btn btn-primary btn-sm">
                    {editingWorker ? 'Guardar cambios' : 'Agregar estibador'}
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
