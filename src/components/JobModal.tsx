import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Lock, Plus, Search, Trash2, Users, X } from 'lucide-react';
import {
  AppState,
  ExternalClient,
  ExternalProduct,
  JobProductRef,
  JobType,
  StoreId,
  WorkJob,
} from '../types';
import {
  calculateJobTotalCents,
  distributeCentsExact,
  formatBs,
  getNowTimeHHMM,
  getPresentWorkerIdsAt,
  getTodayISO,
  isStoreId,
  JOB_TYPE_LABELS,
  STORES,
} from '../utils/calculations';

interface JobModalProps {
  show: boolean;
  editingJob: WorkJob | null;
  state: AppState;
  defaultDate?: string;
  onClose: () => void;
  onSaveJob: (
    jobData: Omit<WorkJob, 'id' | 'createdAt'>,
    editingId?: string,
    newExternalClient?: ExternalClient,
    newExternalProduct?: ExternalProduct
  ) => void;
  onQuickClockInWorkers: (date: string, time: string, workerIds: string[]) => void;
}

export const JobModal: React.FC<JobModalProps> = ({
  show,
  editingJob,
  state,
  defaultDate,
  onClose,
  onSaveJob,
  onQuickClockInWorkers,
}) => {
  const [date, setDate] = useState(defaultDate || getTodayISO());
  const [time, setTime] = useState(getNowTimeHHMM());
  const [jobType, setJobType] = useState<JobType>('descarga_tienda');
  const [accountMode, setAccountMode] = useState<'store' | 'external'>('store');
  const [selectedStoreId, setSelectedStoreId] = useState<StoreId>('store_ak');
  const [externalClientId, setExternalClientId] = useState<string>('');
  const [newExternalName, setNewExternalName] = useState<string>('');
  const [newExternalPhone, setNewExternalPhone] = useState<string>('');
  const [isCreatingExternalClient, setIsCreatingExternalClient] = useState(false);

  const [quintales, setQuintales] = useState<string>('0');
  const [cajas, setCajas] = useState<string>('0');
  const [responsible, setResponsible] = useState<string>('Mamá / Administración');
  const [notes, setNotes] = useState<string>('');

  const [productSearch, setProductSearch] = useState<string>('');
  const [selectedProducts, setSelectedProducts] = useState<JobProductRef[]>([]);
  const [newExtProdName, setNewExtProdName] = useState<string>('');
  const [newExtProdUnit, setNewExtProdUnit] = useState<string>('Quintal');
  const [pendingNewExtProducts, setPendingNewExtProducts] = useState<ExternalProduct[]>([]);
  const [quickWorkerIds, setQuickWorkerIds] = useState<string[]>([]);
  const [formError, setFormError] = useState<string>('');

  useEffect(() => {
    if (!show) return;
    setFormError('');
    setProductSearch('');
    setPendingNewExtProducts([]);

    if (editingJob) {
      setDate(editingJob.date);
      setTime(editingJob.time);
      setJobType(editingJob.jobType);
      if (editingJob.isExternal) {
        setAccountMode('external');
        setExternalClientId(editingJob.accountId);
        setIsCreatingExternalClient(false);
      } else {
        setAccountMode('store');
        setSelectedStoreId(isStoreId(editingJob.accountId) ? editingJob.accountId : 'store_ak');
      }
      setQuintales(String(editingJob.quintales));
      setCajas(String(editingJob.cajas));
      setResponsible(editingJob.responsible);
      setSelectedProducts(editingJob.products || []);
      setNotes(editingJob.notes || '');
    } else {
      setDate(defaultDate || getTodayISO());
      setTime(getNowTimeHHMM());
      setJobType('descarga_tienda');
      setAccountMode('store');
      setSelectedStoreId('store_ak');
      setExternalClientId(state.externalClients[0]?.id || '');
      setIsCreatingExternalClient(state.externalClients.length === 0);
      setNewExternalName('');
      setNewExternalPhone('');
      setQuintales('');
      setCajas('');
      setResponsible(state.workers.find((w) => w.active)?.fullName || 'Mamá / Administración');
      setSelectedProducts([]);
      setNotes('');
      setQuickWorkerIds(state.workers.filter((w) => w.active).map((w) => w.id));
    }
  }, [show, editingJob, defaultDate, state.externalClients, state.workers]);

  const handleJobTypeChange = (nextType: JobType) => {
    setJobType(nextType);
    if (nextType === 'trabajo_externo') {
      setAccountMode('external');
      if (state.externalClients.length === 0) {
        setIsCreatingExternalClient(true);
      }
    }
  };

  const isDayClosed = state.closedDays.includes(date);

  const qNum = Math.max(0, parseFloat(quintales.replace(',', '.')) || 0);
  const cNum = Math.max(0, parseFloat(cajas.replace(',', '.')) || 0);
  const totalCents = calculateJobTotalCents(qNum, cNum);

  const presentWorkerIds = useMemo(
    () => getPresentWorkerIdsAt(date, time, state.attendance),
    [date, time, state.attendance]
  );

  const previewShares = useMemo(
    () => distributeCentsExact(totalCents, presentWorkerIds, `${date}_${time}_preview`),
    [totalCents, presentWorkerIds, date, time]
  );

  const workerNameMap = useMemo(() => {
    const m = new Map<string, string>();
    state.workers.forEach((w) => m.set(w.id, w.fullName));
    return m;
  }, [state.workers]);

  const filteredCatalog = useMemo(() => {
    const term = productSearch.trim().toLowerCase();
    if (accountMode === 'store') {
      return state.storeProducts
        .filter((p) => p.storeId === selectedStoreId)
        .filter((p) => !term || p.name.toLowerCase().includes(term) || p.category.toLowerCase().includes(term));
    } else {
      const combined = [...state.externalProducts, ...pendingNewExtProducts];
      return combined.filter(
        (p) => !term || p.name.toLowerCase().includes(term) || p.unit.toLowerCase().includes(term)
      );
    }
  }, [accountMode, selectedStoreId, state.storeProducts, state.externalProducts, pendingNewExtProducts, productSearch]);

  const handleAddProduct = (ref: JobProductRef) => {
    setSelectedProducts((prev) => {
      if (prev.some((p) => p.name.toLowerCase() === ref.name.toLowerCase())) {
        return prev;
      }
      return [...prev, ref];
    });
  };

  const handleCreateAndAddExtProduct = () => {
    const trimmed = newExtProdName.trim();
    if (!trimmed) return;
    const existing = [...state.externalProducts, ...pendingNewExtProducts].find(
      (p) => p.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (existing) {
      handleAddProduct({ name: existing.name, unit: existing.unit, sourceStoreId: 'externo' });
      setNewExtProdName('');
      return;
    }
    const created: ExternalProduct = {
      id: `ext_prod_${Date.now()}`,
      name: trimmed,
      unit: newExtProdUnit || 'Quintal',
    };
    setPendingNewExtProducts((prev) => [...prev, created]);
    handleAddProduct({ name: created.name, unit: created.unit, sourceStoreId: 'externo' });
    setNewExtProdName('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (isDayClosed) {
      setFormError('Esta jornada está cerrada y no permite registrar ni modificar trabajos.');
      return;
    }
    if (totalCents <= 0) {
      setFormError('Ingresa al menos una cantidad en quintales o en cajas/paquetes.');
      return;
    }
    if (presentWorkerIds.length === 0) {
      setFormError('No hay estibadores presentes a esa hora. Marca la asistencia antes de guardar.');
      return;
    }

    let finalAccountId = selectedStoreId as string;
    let finalAccountName = STORES.find((s) => s.id === selectedStoreId)?.name || 'Tienda';
    let createdClient: ExternalClient | undefined;

    if (accountMode === 'external') {
      if (isCreatingExternalClient) {
        const cleanName = newExternalName.trim();
        if (!cleanName) {
          setFormError('Escribe el nombre del cliente o negocio externo.');
          return;
        }
        createdClient = {
          id: `ext_${Date.now()}`,
          name: cleanName,
          phone: newExternalPhone.trim(),
        };
        finalAccountId = createdClient.id;
        finalAccountName = createdClient.name;
      } else {
        const found = state.externalClients.find((c) => c.id === externalClientId);
        if (!found) {
          setFormError('Selecciona un cliente externo o crea uno nuevo.');
          return;
        }
        finalAccountId = found.id;
        finalAccountName = found.name;
      }
    }

    const jobData: Omit<WorkJob, 'id' | 'createdAt'> = {
      date,
      time,
      jobType,
      accountId: finalAccountId,
      accountName: finalAccountName,
      isExternal: accountMode === 'external',
      quintales: qNum,
      cajas: cNum,
      totalCents,
      responsible: responsible.trim() || 'Mamá / Administración',
      products: selectedProducts,
      notes: notes.trim(),
    };

    // Save any newly added external products permanently
    onSaveJob(
      jobData,
      editingJob?.id,
      createdClient,
      pendingNewExtProducts[pendingNewExtProducts.length - 1]
    );
    // If multiple external products were added in the modal, ensure all persist
    onClose();
  };

  if (!show) return null;

  return (
    <div className="modal-backdrop-custom d-flex align-items-start justify-content-center">
      <div className="modal-dialog modal-lg w-100 my-2" style={{ maxWidth: '820px' }}>
        <div className="modal-content shadow border-0">
          <div className="modal-header bg-white border-bottom">
            <h5 className="modal-title fw-bold">
              {editingJob ? 'Editar Trabajo Registrado' : 'Registrar Nuevo Trabajo'}
            </h5>
            <button type="button" className="btn-close" aria-label="Cerrar" onClick={onClose} />
          </div>

          <form onSubmit={handleSubmit}>
            <div className="modal-body d-flex flex-column gap-3">
              {isDayClosed && (
                <div className="alert alert-danger d-flex align-items-center gap-2 mb-0 py-2 small">
                  <Lock size={16} />
                  <span>La jornada del {date} está cerrada. Reábrela desde el Resumen o Asistencia si necesitas editar.</span>
                </div>
              )}

              {formError && (
                <div className="alert alert-danger d-flex align-items-center gap-2 mb-0 py-2 small">
                  <AlertCircle size={16} />
                  <span>{formError}</span>
                </div>
              )}

              {/* Fila 1: Fecha, Hora, Tipo, Responsable */}
              <div className="row g-3">
                <div className="col-6 col-md-3">
                  <label className="form-label small fw-semibold">Fecha</label>
                  <input
                    type="date"
                    className="form-control form-control-sm"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    required
                  />
                </div>
                <div className="col-6 col-md-3">
                  <label className="form-label small fw-semibold">Hora del trabajo</label>
                  <input
                    type="time"
                    className="form-control form-control-sm"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    required
                  />
                </div>
                <div className="col-12 col-md-6">
                  <label className="form-label small fw-semibold">Tipo de trabajo</label>
                  <select
                    className="form-select form-select-sm"
                    value={jobType}
                    onChange={(e) => handleJobTypeChange(e.target.value as JobType)}
                  >
                    {(Object.keys(JOB_TYPE_LABELS) as JobType[]).map((key) => (
                      <option key={key} value={key}>
                        {JOB_TYPE_LABELS[key]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Fila 2: Tienda o Cliente Externo */}
              <div className="card bg-light border">
                <div className="card-body p-3">
                  <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
                    <label className="form-label small fw-semibold mb-0">
                      ¿A qué tienda o cliente externo corresponde?
                    </label>
                    <div className="btn-group btn-group-sm" role="group">
                      <button
                        type="button"
                        className={`btn ${accountMode === 'store' ? 'btn-primary' : 'btn-outline-secondary bg-white'}`}
                        onClick={() => {
                          setAccountMode('store');
                          setSelectedProducts([]);
                        }}
                      >
                        Tienda propia
                      </button>
                      <button
                        type="button"
                        className={`btn ${accountMode === 'external' ? 'btn-primary' : 'btn-outline-secondary bg-white'}`}
                        onClick={() => {
                          setAccountMode('external');
                          setSelectedProducts([]);
                          if (state.externalClients.length === 0) setIsCreatingExternalClient(true);
                        }}
                      >
                        Cliente externo
                      </button>
                    </div>
                  </div>

                  {accountMode === 'store' ? (
                    <div className="row g-2">
                      {STORES.map((store) => (
                        <div className="col-12 col-sm-4" key={store.id}>
                          <button
                            type="button"
                            className={`btn btn-sm w-100 text-start ${
                              selectedStoreId === store.id
                                ? 'btn-primary'
                                : 'btn-outline-secondary bg-white text-dark'
                            }`}
                            onClick={() => {
                              setSelectedStoreId(store.id);
                              setSelectedProducts([]);
                            }}
                          >
                            {store.name}
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="d-flex flex-column gap-2">
                      {!isCreatingExternalClient ? (
                        <div className="d-flex gap-2">
                          <select
                            className="form-select form-select-sm"
                            value={externalClientId}
                            onChange={(e) => setExternalClientId(e.target.value)}
                          >
                            <option value="">-- Seleccionar cliente externo --</option>
                            {state.externalClients.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name} {c.phone ? `(${c.phone})` : ''}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            className="btn btn-outline-primary btn-sm"
                            onClick={() => setIsCreatingExternalClient(true)}
                          >
                            + Nuevo cliente
                          </button>
                        </div>
                      ) : (
                        <div className="row g-2 align-items-end">
                          <div className="col-12 col-sm-6">
                            <label className="form-label small mb-1">Nombre del cliente o negocio</label>
                            <input
                              type="text"
                              className="form-control form-control-sm"
                              placeholder="Ej: Panadería San Juan"
                              value={newExternalName}
                              onChange={(e) => setNewExternalName(e.target.value)}
                            />
                          </div>
                          <div className="col-12 col-sm-4">
                            <label className="form-label small mb-1">Celular (opcional)</label>
                            <input
                              type="text"
                              className="form-control form-control-sm"
                              placeholder="Ej: 70512345"
                              value={newExternalPhone}
                              onChange={(e) => setNewExternalPhone(e.target.value)}
                            />
                          </div>
                          {state.externalClients.length > 0 && (
                            <div className="col-12 col-sm-2">
                              <button
                                type="button"
                                className="btn btn-outline-secondary btn-sm w-100"
                                onClick={() => setIsCreatingExternalClient(false)}
                              >
                                Existente
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Fila 3: Cantidades y Tarifa Grupal */}
              <div className="row g-3 align-items-end">
                <div className="col-6 col-md-3">
                  <label className="form-label small fw-semibold">
                    Quintales <span className="text-secondary fw-normal">(Bs 1,20)</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    className="form-control form-control-sm font-mono-num"
                    placeholder="0"
                    value={quintales}
                    onChange={(e) => setQuintales(e.target.value)}
                  />
                </div>
                <div className="col-6 col-md-3">
                  <label className="form-label small fw-semibold">
                    Cajas / Paq. <span className="text-secondary fw-normal">(Bs 0,50)</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    className="form-control form-control-sm font-mono-num"
                    placeholder="0"
                    value={cajas}
                    onChange={(e) => setCajas(e.target.value)}
                  />
                </div>
                <div className="col-12 col-md-3">
                  <label className="form-label small fw-semibold">Responsable</label>
                  <input
                    type="text"
                    list="responsables-list"
                    className="form-control form-control-sm"
                    value={responsible}
                    onChange={(e) => setResponsible(e.target.value)}
                    placeholder="Nombre del responsable"
                  />
                  <datalist id="responsables-list">
                    <option value="Mamá / Administración" />
                    {state.workers
                      .filter((w) => w.active)
                      .map((w) => (
                        <option key={w.id} value={w.fullName} />
                      ))}
                  </datalist>
                </div>
                <div className="col-12 col-md-3 text-md-end">
                  <div className="small text-secondary">Total trabajo (grupo)</div>
                  <div className="fs-4 fw-bold text-primary font-mono-num">{formatBs(totalCents)}</div>
                </div>
              </div>

              {/* Fila 4: Selección informativa de productos */}
              <div className="card border">
                <div className="card-header py-2 px-3 d-flex flex-wrap align-items-center justify-content-between gap-2 bg-light">
                  <span className="small fw-semibold">
                    Productos manipulados ({accountMode === 'store' ? STORES.find((s) => s.id === selectedStoreId)?.name : 'Catálogo externo'})
                  </span>
                  <span className="text-secondary" style={{ fontSize: '0.75rem' }}>
                    Solo informativo · No descuenta inventario ni genera ventas
                  </span>
                </div>
                <div className="card-body p-3 d-flex flex-column gap-2">
                  <div className="input-group input-group-sm">
                    <span className="input-group-text bg-white">
                      <Search size={14} />
                    </span>
                    <input
                      type="text"
                      className="form-control"
                      placeholder={
                        accountMode === 'store'
                          ? 'Buscar producto en el inventario de esta tienda...'
                          : 'Buscar producto externo guardado...'
                      }
                      value={productSearch}
                      onChange={(e) => setProductSearch(e.target.value)}
                    />
                  </div>

                  {/* Lista rápida seleccionable */}
                  <div className="border rounded p-2 bg-white" style={{ maxHeight: '130px', overflowY: 'auto' }}>
                    {filteredCatalog.length > 0 ? (
                      <div className="d-flex flex-wrap gap-1">
                        {filteredCatalog.map((prod) => {
                          const alreadyAdded = selectedProducts.some(
                            (sp) => sp.name.toLowerCase() === prod.name.toLowerCase()
                          );
                          return (
                            <button
                              key={prod.id}
                              type="button"
                              disabled={alreadyAdded}
                              className={`btn btn-sm py-0 px-2 ${
                                alreadyAdded ? 'btn-secondary' : 'btn-outline-primary'
                              }`}
                              style={{ fontSize: '0.78rem' }}
                              onClick={() =>
                                handleAddProduct({
                                  name: prod.name,
                                  unit: prod.unit,
                                  sourceStoreId: accountMode === 'store' ? selectedStoreId : 'externo',
                                })
                              }
                            >
                              {alreadyAdded ? '✓ ' : '+ '}
                              {prod.name} ({prod.unit})
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="text-secondary small text-center py-1">
                        No se encontraron productos con ese nombre.
                      </div>
                    )}
                  </div>

                  {/* Para trabajos externos: guardar nuevo producto reutilizable */}
                  {accountMode === 'external' && (
                    <div className="row g-2 align-items-center pt-1">
                      <div className="col-12 col-sm-6">
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          placeholder="Escribir nuevo producto externo..."
                          value={newExtProdName}
                          onChange={(e) => setNewExtProdName(e.target.value)}
                        />
                      </div>
                      <div className="col-6 col-sm-3">
                        <select
                          className="form-select form-select-sm"
                          value={newExtProdUnit}
                          onChange={(e) => setNewExtProdUnit(e.target.value)}
                        >
                          <option value="Quintal">Quintal</option>
                          <option value="Caja">Caja</option>
                          <option value="Paquete">Paquete</option>
                          <option value="Bulto">Bulto</option>
                        </select>
                      </div>
                      <div className="col-6 col-sm-3">
                        <button
                          type="button"
                          className="btn btn-outline-success btn-sm w-100 d-inline-flex align-items-center justify-content-center gap-1"
                          onClick={handleCreateAndAddExtProduct}
                          disabled={!newExtProdName.trim()}
                        >
                          <Plus size={14} />
                          <span>Guardar y usar</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Productos seleccionados */}
                  {selectedProducts.length > 0 && (
                    <div className="d-flex flex-wrap gap-2 pt-1">
                      {selectedProducts.map((p) => (
                        <span
                          key={p.name}
                          className="d-inline-flex align-items-center gap-1 border rounded px-2 py-1 bg-light small"
                        >
                          <span>{p.name}</span>
                          <button
                            type="button"
                            className="btn btn-link btn-sm p-0 text-danger lh-1"
                            aria-label={`Quitar ${p.name}`}
                            onClick={() =>
                              setSelectedProducts((prev) => prev.filter((item) => item.name !== p.name))
                            }
                          >
                            <X size={13} />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Fila 5: Participación automática por horario */}
              <div className="card border">
                <div className="card-body p-3">
                  <div className="d-flex align-items-center justify-content-between gap-2 mb-2">
                    <div className="d-flex align-items-center gap-2 small fw-semibold">
                      <Users size={16} className="text-primary" />
                      <span>
                        Estibadores presentes el {date} a las {time}: {presentWorkerIds.length}
                      </span>
                    </div>
                    {presentWorkerIds.length > 0 && totalCents > 0 && (
                      <span className="small text-secondary font-mono-num">
                        Reparto exacto: {formatBs(totalCents)} ÷ {presentWorkerIds.length}
                      </span>
                    )}
                  </div>

                  {presentWorkerIds.length > 0 ? (
                    <div className="d-flex flex-wrap gap-2">
                      {previewShares.map((s) => (
                        <div key={s.workerId} className="border rounded px-2 py-1 bg-light small">
                          <span className="fw-medium">{workerNameMap.get(s.workerId) || s.workerId}</span>
                          <span className="text-secondary mx-1">·</span>
                          <span className="font-mono-num fw-semibold text-success">{formatBs(s.amountCents)}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="alert alert-warning mb-0 p-2 small">
                      <div className="fw-semibold mb-1">
                        No hay estibadores marcados como presentes el {date} a las {time}.
                      </div>
                      {state.workers.filter((w) => w.active).length > 0 ? (
                        <div className="d-flex flex-column gap-2 mt-2">
                          <div className="d-flex flex-wrap gap-2">
                            {state.workers
                              .filter((w) => w.active)
                              .map((w) => (
                                <label key={w.id} className="form-check form-check-inline small m-0">
                                  <input
                                    type="checkbox"
                                    className="form-check-input"
                                    checked={quickWorkerIds.includes(w.id)}
                                    onChange={(e) => {
                                      setQuickWorkerIds((prev) =>
                                        e.target.checked
                                          ? [...prev, w.id]
                                          : prev.filter((id) => id !== w.id)
                                      );
                                    }}
                                  />
                                  <span className="form-check-label">{w.fullName}</span>
                                </label>
                              ))}
                          </div>
                          <div>
                            <button
                              type="button"
                              className="btn btn-sm btn-warning"
                              disabled={quickWorkerIds.length === 0 || isDayClosed}
                              onClick={() => onQuickClockInWorkers(date, time, quickWorkerIds)}
                            >
                              Registrar entrada a las {time} para seleccionados
                            </button>
                          </div>
                        </div>
                      ) : (
                        <span>Primero registra al menos un trabajador en "Trabajadores y Asistencia".</span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Observación */}
              <div>
                <label className="form-label small fw-semibold">Nota u observación (opcional)</label>
                <input
                  type="text"
                  className="form-control form-control-sm"
                  placeholder="Ej: Camión placa 1234, entrega en puerta lateral..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
            </div>

            <div className="modal-footer bg-white border-top">
              <button type="button" className="btn btn-outline-secondary btn-sm" onClick={onClose}>
                Cancelar
              </button>
              <button
                type="submit"
                className="btn btn-primary btn-sm"
                disabled={isDayClosed || presentWorkerIds.length === 0 || totalCents <= 0}
              >
                {editingJob ? 'Guardar cambios' : 'Registrar trabajo'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
