import React, { useMemo, useState } from 'react';
import { Edit2, Package, Plus, Trash2 } from 'lucide-react';
import { AppState, StoreId, StoreProduct } from '../types';
import {
  computeAllAccountBalances,
  formatBs,
  formatDateShort,
  getStoreName,
  parseBsToCents,
  STORES,
} from '../utils/calculations';

interface AccountsInventoryViewProps {
  state: AppState;
  onOpenNewPayment: (accountId?: string) => void;
  onDeletePayment: (paymentId: string) => void;
  onAddExternalClient: (name: string, phone: string, notes: string) => void;
  onSaveStoreProduct: (
    product: Omit<StoreProduct, 'id'>,
    editingId?: string
  ) => void;
  onDeleteStoreProduct: (productId: string) => void;
  onAddExternalProduct: (name: string, unit: string) => void;
  onDeleteExternalProduct: (id: string) => void;
}

export const AccountsInventoryView: React.FC<AccountsInventoryViewProps> = ({
  state,
  onOpenNewPayment,
  onDeletePayment,
  onAddExternalClient,
  onSaveStoreProduct,
  onDeleteStoreProduct,
  onAddExternalProduct,
  onDeleteExternalProduct,
}) => {
  const [subTab, setSubTab] = useState<'accounts' | 'payments' | 'inventories'>('accounts');
  const [selectedAccountDetailId, setSelectedAccountDetailId] = useState<string | null>(null);
  const [inventoryScope, setInventoryScope] = useState<StoreId | 'externo'>('store_ak');

  // Modal nuevo cliente externo
  const [showClientModal, setShowClientModal] = useState(false);
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientNotes, setClientNotes] = useState('');

  // Modal producto de tienda
  const [showProductModal, setShowProductModal] = useState(false);
  const [editingProd, setEditingProd] = useState<StoreProduct | null>(null);
  const [prodStoreId, setProdStoreId] = useState<StoreId>('store_ak');
  const [prodName, setProdName] = useState('');
  const [prodCategory, setProdCategory] = useState('Abarrotes');
  const [prodUnit, setProdUnit] = useState('Quintal');
  const [prodPrice, setProdPrice] = useState('');
  const [prodStock, setProdStock] = useState('0');

  // Nuevo producto externo rápido
  const [extProdName, setExtProdName] = useState('');
  const [extProdUnit, setExtProdUnit] = useState('Quintal');

  const accounts = useMemo(() => computeAllAccountBalances(state), [state]);

  const sortedPayments = useMemo(
    () =>
      [...state.clientPayments].sort((a, b) => b.date.localeCompare(a.date)),
    [state.clientPayments]
  );

  const selectedDetailAccount = useMemo(
    () => accounts.find((a) => a.accountId === selectedAccountDetailId) || null,
    [accounts, selectedAccountDetailId]
  );

  const accountDetailHistory = useMemo(() => {
    if (!selectedAccountDetailId) return { jobs: [], payments: [] };
    return {
      jobs: state.jobs
        .filter((j) => j.accountId === selectedAccountDetailId)
        .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`)),
      payments: state.clientPayments
        .filter((p) => p.accountId === selectedAccountDetailId)
        .sort((a, b) => b.date.localeCompare(a.date)),
    };
  }, [selectedAccountDetailId, state.jobs, state.clientPayments]);

  const openNewProductModal = (storeId: StoreId) => {
    setEditingProd(null);
    setProdStoreId(storeId);
    setProdName('');
    setProdCategory('Abarrotes');
    setProdUnit('Quintal');
    setProdPrice('');
    setProdStock('10');
    setShowProductModal(true);
  };

  const openEditProductModal = (p: StoreProduct) => {
    setEditingProd(p);
    setProdStoreId(p.storeId);
    setProdName(p.name);
    setProdCategory(p.category);
    setProdUnit(p.unit);
    setProdPrice((p.priceCents / 100).toFixed(2));
    setProdStock(String(p.stock));
    setShowProductModal(true);
  };

  const handleSaveProductSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prodName.trim()) return;
    onSaveStoreProduct(
      {
        storeId: prodStoreId,
        name: prodName.trim(),
        category: prodCategory.trim() || 'General',
        unit: prodUnit.trim() || 'Unidad',
        priceCents: parseBsToCents(prodPrice),
        stock: Math.max(0, parseInt(prodStock, 10) || 0),
      },
      editingProd?.id
    );
    setShowProductModal(false);
  };

  const handleClientSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName.trim()) return;
    onAddExternalClient(clientName.trim(), clientPhone.trim(), clientNotes.trim());
    setClientName('');
    setClientPhone('');
    setClientNotes('');
    setShowClientModal(false);
  };

  return (
    <div className="d-flex flex-column gap-3">
      {/* Encabezado */}
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
        <div>
          <h1 className="h4 fw-bold mb-1">Tiendas, Clientes Externos e Inventarios</h1>
          <p className="text-secondary small mb-0">
            Cada tienda y cliente externo mantiene su propia cuenta independiente · Control de inventarios para consumos y consulta
          </p>
        </div>

        <div className="d-flex gap-2">
          <button
            type="button"
            className="btn btn-outline-primary btn-sm d-inline-flex align-items-center gap-1"
            onClick={() => setShowClientModal(true)}
          >
            <Plus size={15} />
            <span>Nuevo Cliente Externo</span>
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm d-inline-flex align-items-center gap-1"
            onClick={() => onOpenNewPayment()}
          >
            <Plus size={15} />
            <span>Registrar Abono</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <ul className="nav nav-tabs">
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${subTab === 'accounts' ? 'active fw-semibold' : ''}`}
            onClick={() => setSubTab('accounts')}
          >
            Cuentas por Cobrar ({accounts.length})
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${subTab === 'payments' ? 'active fw-semibold' : ''}`}
            onClick={() => setSubTab('payments')}
          >
            Pagos y Abonos Recibidos ({state.clientPayments.length})
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${subTab === 'inventories' ? 'active fw-semibold' : ''}`}
            onClick={() => setSubTab('inventories')}
          >
            Inventarios de Tiendas y Catálogo
          </button>
        </li>
      </ul>

      {/* TAB 1: Cuentas Individuales */}
      {subTab === 'accounts' && (
        <div className="row g-3">
          <div className={selectedDetailAccount ? 'col-12 col-lg-7' : 'col-12'}>
            <div className="card">
              <div className="table-responsive">
                <table className="table table-hover table-sm mb-0">
                  <thead>
                    <tr>
                      <th className="ps-3">Tienda / Cliente Externo</th>
                      <th className="text-end">Trabajos</th>
                      <th className="text-end">Debe (Trabajos)</th>
                      <th className="text-end">Abonado</th>
                      <th className="text-end">Pendiente</th>
                      <th className="text-end pe-3">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {accounts.map((acc) => (
                      <tr
                        key={acc.accountId}
                        className={selectedAccountDetailId === acc.accountId ? 'table-primary' : ''}
                      >
                        <td className="ps-3">
                          <div className="fw-semibold text-dark">{acc.accountName}</div>
                          <div className="text-secondary" style={{ fontSize: '0.75rem' }}>
                            {acc.isExternal ? 'Cliente externo' : 'Tienda propia'}
                            {acc.storeConsumptionsCents > 0 &&
                              ` · Consumos estibadores retirados: ${formatBs(acc.storeConsumptionsCents)}`}
                          </div>
                        </td>
                        <td className="text-end tabular-nums">{acc.jobsCount}</td>
                        <td className="text-end font-mono-num">{formatBs(acc.totalTrabajosCents)}</td>
                        <td className="text-end font-mono-num text-success">{formatBs(acc.totalAbonadoCents)}</td>
                        <td
                          className={`text-end font-mono-num fw-bold ${
                            acc.saldoPendienteCents > 0 ? 'text-danger' : 'text-secondary'
                          }`}
                        >
                          {formatBs(acc.saldoPendienteCents)}
                        </td>
                        <td className="text-end pe-3 text-nowrap">
                          <div className="d-inline-flex gap-1">
                            <button
                              type="button"
                              className="btn btn-outline-secondary btn-sm py-0 px-2"
                              onClick={() =>
                                setSelectedAccountDetailId(
                                  selectedAccountDetailId === acc.accountId ? null : acc.accountId
                                )
                              }
                            >
                              Detalle
                            </button>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm py-0 px-2"
                              onClick={() => onOpenNewPayment(acc.accountId)}
                            >
                              Abonar
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {selectedDetailAccount && (
            <div className="col-12 col-lg-5">
              <div className="card">
                <div className="card-header d-flex align-items-center justify-content-between">
                  <div>
                    <h2 className="h6 fw-bold mb-0">{selectedDetailAccount.accountName}</h2>
                    <div className="text-secondary small">
                      Pendiente: <strong className="text-danger font-mono-num">{formatBs(selectedDetailAccount.saldoPendienteCents)}</strong>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn-close btn-sm"
                    onClick={() => setSelectedAccountDetailId(null)}
                  />
                </div>
                <div className="card-body d-flex flex-column gap-3">
                  <div>
                    <div className="small fw-semibold mb-1">Trabajos registrados ({accountDetailHistory.jobs.length})</div>
                    <div className="list-group list-group-flush border rounded" style={{ maxHeight: '200px', overflowY: 'auto' }}>
                      {accountDetailHistory.jobs.map((j) => (
                        <div key={j.id} className="list-group-item py-1 px-2 d-flex justify-content-between small">
                          <span>
                            {formatDateShort(j.date)} {j.time} · {j.quintales}qq / {j.cajas}caj
                          </span>
                          <span className="font-mono-num fw-semibold">{formatBs(j.totalCents)}</span>
                        </div>
                      ))}
                      {accountDetailHistory.jobs.length === 0 && (
                        <div className="p-2 text-secondary small">Sin trabajos cargados.</div>
                      )}
                    </div>
                  </div>

                  <div>
                    <div className="small fw-semibold mb-1">Abonos recibidos ({accountDetailHistory.payments.length})</div>
                    <div className="list-group list-group-flush border rounded" style={{ maxHeight: '180px', overflowY: 'auto' }}>
                      {accountDetailHistory.payments.map((p) => (
                        <div key={p.id} className="list-group-item py-1 px-2 d-flex justify-content-between small">
                          <div>
                            <div>{formatDateShort(p.date)} · Entrega: {p.deliveredBy}</div>
                            <div className="text-secondary" style={{ fontSize: '0.72rem' }}>
                              Recibe: {p.receivedBy}
                            </div>
                          </div>
                          <span className="font-mono-num text-success fw-semibold">{formatBs(p.amountCents)}</span>
                        </div>
                      ))}
                      {accountDetailHistory.payments.length === 0 && (
                        <div className="p-2 text-secondary small">Sin abonos registrados.</div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Historial de Pagos y Abonos */}
      {subTab === 'payments' && (
        <div className="card">
          <div className="table-responsive">
            <table className="table table-hover table-sm mb-0">
              <thead>
                <tr>
                  <th className="ps-3">Fecha</th>
                  <th>Tienda / Cliente</th>
                  <th>Entregó el dinero</th>
                  <th>Recibió</th>
                  <th>Nota</th>
                  <th className="text-end">Monto</th>
                  <th className="text-end pe-3">Acción</th>
                </tr>
              </thead>
              <tbody>
                {sortedPayments.map((p) => (
                  <tr key={p.id}>
                    <td className="ps-3 font-mono-num">{formatDateShort(p.date)}</td>
                    <td className="fw-medium">{p.accountName}</td>
                    <td>{p.deliveredBy}</td>
                    <td>{p.receivedBy}</td>
                    <td className="small text-secondary">{p.notes || '—'}</td>
                    <td className="text-end font-mono-num fw-semibold text-success">
                      {formatBs(p.amountCents)}
                    </td>
                    <td className="text-end pe-3">
                      <button
                        type="button"
                        className="btn btn-outline-danger btn-sm py-0 px-2"
                        onClick={() => onDeletePayment(p.id)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
                {sortedPayments.length === 0 && (
                  <tr>
                    <td colSpan={7} className="text-center py-5 text-secondary">
                      No se han registrado abonos todavía.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: Inventarios de las 3 Tiendas + Catálogo Externo */}
      {subTab === 'inventories' && (
        <div className="d-flex flex-column gap-3">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
            <div className="btn-group btn-group-sm" role="group">
              {STORES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className={`btn ${inventoryScope === s.id ? 'btn-primary' : 'btn-outline-secondary bg-white'}`}
                  onClick={() => setInventoryScope(s.id)}
                >
                  {s.name}
                </button>
              ))}
              <button
                type="button"
                className={`btn ${inventoryScope === 'externo' ? 'btn-primary' : 'btn-outline-secondary bg-white'}`}
                onClick={() => setInventoryScope('externo')}
              >
                Productos Externos
              </button>
            </div>

            {inventoryScope !== 'externo' && (
              <button
                type="button"
                className="btn btn-primary btn-sm d-inline-flex align-items-center gap-1"
                onClick={() => openNewProductModal(inventoryScope)}
              >
                <Package size={15} />
                <span>Agregar a {getStoreName(inventoryScope)}</span>
              </button>
            )}
          </div>

          <div className="alert alert-light border py-2 px-3 small mb-0 text-secondary">
            <strong>Regla de inventarios:</strong> Al registrar trabajos, los productos solo se seleccionan de forma informativa y NO modifican el stock. El inventario solo se descuenta cuando un estibador realiza un consumo personal (sodas, aguas, energizantes u otros) desde esa tienda.
          </div>

          {inventoryScope !== 'externo' ? (
            <div className="card">
              <div className="table-responsive">
                <table className="table table-hover table-sm mb-0">
                  <thead>
                    <tr>
                      <th className="ps-3">Producto</th>
                      <th>Categoría</th>
                      <th>Unidad</th>
                      <th className="text-end">Precio Unit.</th>
                      <th className="text-end">Stock actual</th>
                      <th className="text-end pe-3">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {state.storeProducts
                      .filter((p) => p.storeId === inventoryScope)
                      .map((p) => (
                        <tr key={p.id}>
                          <td className="ps-3 fw-medium">{p.name}</td>
                          <td className="small text-secondary">{p.category}</td>
                          <td className="small">{p.unit}</td>
                          <td className="text-end font-mono-num">{formatBs(p.priceCents)}</td>
                          <td
                            className={`text-end font-mono-num fw-semibold ${
                              p.stock <= 5 ? 'text-danger' : 'text-dark'
                            }`}
                          >
                            {p.stock}
                          </td>
                          <td className="text-end pe-3 text-nowrap">
                            <div className="d-inline-flex gap-1">
                              <button
                                type="button"
                                className="btn btn-outline-secondary btn-sm py-0 px-2"
                                onClick={() => openEditProductModal(p)}
                              >
                                <Edit2 size={13} />
                              </button>
                              <button
                                type="button"
                                className="btn btn-outline-danger btn-sm py-0 px-2"
                                onClick={() => onDeleteStoreProduct(p.id)}
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="card">
              <div className="card-header bg-white">
                <form
                  className="row g-2 align-items-center"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!extProdName.trim()) return;
                    onAddExternalProduct(extProdName.trim(), extProdUnit);
                    setExtProdName('');
                  }}
                >
                  <div className="col-12 col-sm-6">
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      placeholder="Nombre del nuevo producto externo reutilizable..."
                      value={extProdName}
                      onChange={(e) => setExtProdName(e.target.value)}
                    />
                  </div>
                  <div className="col-6 col-sm-3">
                    <select
                      className="form-select form-select-sm"
                      value={extProdUnit}
                      onChange={(e) => setExtProdUnit(e.target.value)}
                    >
                      <option value="Quintal">Quintal</option>
                      <option value="Caja">Caja</option>
                      <option value="Paquete">Paquete</option>
                      <option value="Bulto">Bulto</option>
                    </select>
                  </div>
                  <div className="col-6 col-sm-3">
                    <button type="submit" className="btn btn-primary btn-sm w-100">
                      + Guardar producto
                    </button>
                  </div>
                </form>
              </div>
              <div className="table-responsive">
                <table className="table table-hover table-sm mb-0">
                  <thead>
                    <tr>
                      <th className="ps-3">Producto reutilizable (Trabajos externos)</th>
                      <th>Unidad habitual</th>
                      <th className="text-end pe-3">Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {state.externalProducts.map((ep) => (
                      <tr key={ep.id}>
                        <td className="ps-3 fw-medium">{ep.name}</td>
                        <td>{ep.unit}</td>
                        <td className="text-end pe-3">
                          <button
                            type="button"
                            className="btn btn-outline-danger btn-sm py-0 px-2"
                            onClick={() => onDeleteExternalProduct(ep.id)}
                          >
                            <Trash2 size={13} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Modal Nuevo Cliente Externo */}
      {showClientModal && (
        <div className="modal-backdrop-custom d-flex align-items-center justify-content-center">
          <div className="modal-dialog w-100" style={{ maxWidth: '460px' }}>
            <div className="modal-content shadow border-0">
              <div className="modal-header bg-white">
                <h5 className="modal-title fw-bold">Registrar Cliente Externo</h5>
                <button type="button" className="btn-close" onClick={() => setShowClientModal(false)} />
              </div>
              <form onSubmit={handleClientSubmit}>
                <div className="modal-body d-flex flex-column gap-3">
                  <div>
                    <label className="form-label small fw-semibold">Nombre del negocio o cliente</label>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      placeholder="Ej: Almacén Don Pepe"
                      value={clientName}
                      onChange={(e) => setClientName(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <label className="form-label small fw-semibold">Celular (opcional)</label>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      value={clientPhone}
                      onChange={(e) => setClientPhone(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="form-label small fw-semibold">Referencia / Dirección (opcional)</label>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      value={clientNotes}
                      onChange={(e) => setClientNotes(e.target.value)}
                    />
                  </div>
                </div>
                <div className="modal-footer bg-white">
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    onClick={() => setShowClientModal(false)}
                  >
                    Cancelar
                  </button>
                  <button type="submit" className="btn btn-primary btn-sm">
                    Guardar cliente
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Modal Producto Inventario Tienda */}
      {showProductModal && (
        <div className="modal-backdrop-custom d-flex align-items-center justify-content-center">
          <div className="modal-dialog w-100" style={{ maxWidth: '480px' }}>
            <div className="modal-content shadow border-0">
              <div className="modal-header bg-white">
                <h5 className="modal-title fw-bold">
                  {editingProd ? 'Editar Producto' : `Agregar Producto · ${getStoreName(prodStoreId)}`}
                </h5>
                <button type="button" className="btn-close" onClick={() => setShowProductModal(false)} />
              </div>
              <form onSubmit={handleSaveProductSubmit}>
                <div className="modal-body d-flex flex-column gap-3">
                  <div>
                    <label className="form-label small fw-semibold">Nombre del producto</label>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      placeholder="Ej: Soda Coca-Cola 500 ml"
                      value={prodName}
                      onChange={(e) => setProdName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="row g-2">
                    <div className="col-6">
                      <label className="form-label small fw-semibold">Categoría</label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        value={prodCategory}
                        onChange={(e) => setProdCategory(e.target.value)}
                      />
                    </div>
                    <div className="col-6">
                      <label className="form-label small fw-semibold">Unidad</label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="Quintal / Caja / Botella"
                        value={prodUnit}
                        onChange={(e) => setProdUnit(e.target.value)}
                        required
                      />
                    </div>
                  </div>
                  <div className="row g-2">
                    <div className="col-6">
                      <label className="form-label small fw-semibold">Precio unitario (Bs)</label>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        className="form-control form-control-sm font-mono-num"
                        placeholder="5.00"
                        value={prodPrice}
                        onChange={(e) => setProdPrice(e.target.value)}
                        required
                      />
                    </div>
                    <div className="col-6">
                      <label className="form-label small fw-semibold">Stock actual</label>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        className="form-control form-control-sm font-mono-num"
                        value={prodStock}
                        onChange={(e) => setProdStock(e.target.value)}
                        required
                      />
                    </div>
                  </div>
                </div>
                <div className="modal-footer bg-white">
                  <button
                    type="button"
                    className="btn btn-outline-secondary btn-sm"
                    onClick={() => setShowProductModal(false)}
                  >
                    Cancelar
                  </button>
                  <button type="submit" className="btn btn-primary btn-sm">
                    {editingProd ? 'Guardar cambios' : 'Agregar producto'}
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
