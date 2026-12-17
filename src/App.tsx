import React, { useEffect, useState } from 'react';
import {
  Briefcase,
  Calculator,
  LayoutDashboard,
  Lock,
  Plus,
  Store,
  Users,
} from 'lucide-react';
import { AccountsInventoryView } from './components/AccountsInventoryView';
import { DashboardView } from './components/DashboardView';
import { JobModal } from './components/JobModal';
import { JobsView } from './components/JobsView';
import { PaymentModal } from './components/PaymentModal';
import { SettlementsView } from './components/SettlementsView';
import { WorkersAttendanceView } from './components/WorkersAttendanceView';
import {
  createEmptyState,
  createSampleState,
  loadAppState,
  saveAppState,
} from './data/initialState';
import {
  AppState,
  ClientPayment,
  ExternalClient,
  ExternalProduct,
  StoreProduct,
  WeeklySettlement,
  WorkJob,
  WorkerAdvance,
  WorkerConsumption,
} from './types';
import { formatDateShort, getJobShares, getTodayISO } from './utils/calculations';

type ActiveTab = 'dashboard' | 'jobs' | 'workers' | 'accounts' | 'settlements';

const NAV_ITEMS: { id: ActiveTab; label: string; icon: React.ReactNode }[] = [
  { id: 'dashboard', label: 'Resumen General', icon: <LayoutDashboard size={17} /> },
  { id: 'jobs', label: 'Trabajos', icon: <Briefcase size={17} /> },
  { id: 'workers', label: 'Estibadores y Asistencia', icon: <Users size={17} /> },
  { id: 'accounts', label: 'Tiendas e Inventarios', icon: <Store size={17} /> },
  { id: 'settlements', label: 'Consumos y Liquidación', icon: <Calculator size={17} /> },
];

export default function App() {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [selectedDate, setSelectedDate] = useState<string>(getTodayISO());

  // Modales globales
  const [showJobModal, setShowJobModal] = useState(false);
  const [editingJob, setEditingJob] = useState<WorkJob | null>(null);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentPreselectedAccount, setPaymentPreselectedAccount] = useState<string | undefined>();

  useEffect(() => {
    saveAppState(state);
  }, [state]);

  const isSelectedDayClosed = state.closedDays.includes(selectedDate);

  // Cerrar / Reabrir jornada
  const handleToggleCloseDay = (date: string) => {
    setState((prev) => {
      const isClosed = prev.closedDays.includes(date);
      if (isClosed) {
        return {
          ...prev,
          closedDays: prev.closedDays.filter((d) => d !== date),
          jobs: prev.jobs.map((j) => (j.date === date ? { ...j, frozenShares: undefined } : j)),
        };
      } else {
        return {
          ...prev,
          closedDays: [...prev.closedDays, date],
          jobs: prev.jobs.map((j) =>
            j.date === date
              ? { ...j, frozenShares: getJobShares(j, prev.attendance, prev.closedDays) }
              : j
          ),
        };
      }
    });
  };

  // Trabajos
  const handleOpenNewJob = () => {
    setEditingJob(null);
    setShowJobModal(true);
  };

  const handleEditJob = (job: WorkJob) => {
    setEditingJob(job);
    setShowJobModal(true);
  };

  const handleSaveJob = (
    jobData: Omit<WorkJob, 'id' | 'createdAt'>,
    editingId?: string,
    newExternalClient?: ExternalClient,
    newExternalProduct?: ExternalProduct
  ) => {
    setState((prev) => {
      let nextExternalClients = prev.externalClients;
      if (
        newExternalClient &&
        !prev.externalClients.some((c) => c.id === newExternalClient.id)
      ) {
        nextExternalClients = [...prev.externalClients, newExternalClient];
      }

      let nextExternalProducts = [...prev.externalProducts];
      if (
        newExternalProduct &&
        !nextExternalProducts.some(
          (p) => p.name.toLowerCase() === newExternalProduct.name.toLowerCase()
        )
      ) {
        nextExternalProducts.push(newExternalProduct);
      }
      // Garantizar que cualquier producto externo usado quede guardado para reutilización
      if (jobData.isExternal) {
        for (const ref of jobData.products) {
          if (
            !nextExternalProducts.some(
              (ep) => ep.name.toLowerCase() === ref.name.toLowerCase()
            )
          ) {
            nextExternalProducts.push({
              id: `ext_prod_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              name: ref.name,
              unit: ref.unit || 'Quintal',
            });
          }
        }
      }

      let nextJobs: WorkJob[];
      if (editingId) {
        nextJobs = prev.jobs.map((j) => (j.id === editingId ? { ...j, ...jobData } : j));
      } else {
        const created: WorkJob = {
          ...jobData,
          id: `job_${Date.now()}`,
          createdAt: getTodayISO(),
        };
        nextJobs = [created, ...prev.jobs];
      }

      return {
        ...prev,
        externalClients: nextExternalClients,
        externalProducts: nextExternalProducts,
        jobs: nextJobs,
      };
    });
  };

  const handleDeleteJob = (jobId: string) => {
    setState((prev) => ({
      ...prev,
      jobs: prev.jobs.filter((j) => j.id !== jobId),
    }));
  };

  const handleQuickClockInWorkers = (date: string, time: string, workerIds: string[]) => {
    setState((prev) => {
      if (prev.closedDays.includes(date)) return prev;
      const updated = [...prev.attendance];
      for (const wId of workerIds) {
        const idx = updated.findIndex((a) => a.date === date && a.workerId === wId);
        if (idx >= 0) {
          if (!updated[idx].entryTime || updated[idx].entryTime > time) {
            updated[idx] = { ...updated[idx], entryTime: time };
          }
          if (updated[idx].exitTime && updated[idx].exitTime <= time) {
            updated[idx] = { ...updated[idx], exitTime: '' };
          }
        } else {
          updated.push({
            id: `att_${date}_${wId}_${Date.now()}`,
            date,
            workerId: wId,
            entryTime: time,
            exitTime: '',
          });
        }
      }
      return { ...prev, attendance: updated };
    });
  };

  // Asistencia y Trabajadores
  const handleUpsertAttendance = (
    date: string,
    workerId: string,
    entryTime: string,
    exitTime: string
  ) => {
    setState((prev) => {
      if (prev.closedDays.includes(date)) return prev;
      const existingIdx = prev.attendance.findIndex(
        (a) => a.date === date && a.workerId === workerId
      );
      if (!entryTime) {
        if (existingIdx === -1) return prev;
        return {
          ...prev,
          attendance: prev.attendance.filter((_, i) => i !== existingIdx),
        };
      }
      if (existingIdx >= 0) {
        const next = [...prev.attendance];
        next[existingIdx] = { ...next[existingIdx], entryTime, exitTime };
        return { ...prev, attendance: next };
      }
      return {
        ...prev,
        attendance: [
          ...prev.attendance,
          { id: `att_${date}_${workerId}_${Date.now()}`, date, workerId, entryTime, exitTime },
        ],
      };
    });
  };

  const handleMarkAllPresent = (date: string, entryTime: string) => {
    setState((prev) => {
      if (prev.closedDays.includes(date)) return prev;
      const next = [...prev.attendance];
      for (const w of prev.workers) {
        if (!w.active) continue;
        const idx = next.findIndex((a) => a.date === date && a.workerId === w.id);
        if (idx === -1) {
          next.push({
            id: `att_${date}_${w.id}_${Date.now()}`,
            date,
            workerId: w.id,
            entryTime,
            exitTime: '',
          });
        } else if (!next[idx].entryTime) {
          next[idx] = { ...next[idx], entryTime };
        }
      }
      return { ...prev, attendance: next };
    });
  };

  const handleSaveWorker = (
    data: { fullName: string; phone: string; ci: string },
    editingId?: string
  ) => {
    setState((prev) => {
      if (editingId) {
        return {
          ...prev,
          workers: prev.workers.map((w) => (w.id === editingId ? { ...w, ...data } : w)),
        };
      }
      return {
        ...prev,
        workers: [
          ...prev.workers,
          {
            id: `w_${Date.now()}`,
            fullName: data.fullName,
            phone: data.phone,
            ci: data.ci,
            active: true,
            createdAt: getTodayISO(),
          },
        ],
      };
    });
  };

  const handleToggleWorkerActive = (workerId: string) => {
    setState((prev) => ({
      ...prev,
      workers: prev.workers.map((w) => (w.id === workerId ? { ...w, active: !w.active } : w)),
    }));
  };

  // Pagos, Clientes Externos e Inventarios
  const handleOpenNewPayment = (accountId?: string) => {
    setPaymentPreselectedAccount(accountId);
    setShowPaymentModal(true);
  };

  const handleSavePayment = (payment: Omit<ClientPayment, 'id' | 'createdAt'>) => {
    setState((prev) => ({
      ...prev,
      clientPayments: [
        { ...payment, id: `pay_${Date.now()}`, createdAt: getTodayISO() },
        ...prev.clientPayments,
      ],
    }));
  };

  const handleDeletePayment = (paymentId: string) => {
    setState((prev) => ({
      ...prev,
      clientPayments: prev.clientPayments.filter((p) => p.id !== paymentId),
    }));
  };

  const handleAddExternalClient = (name: string, phone: string, notes: string) => {
    setState((prev) => ({
      ...prev,
      externalClients: [
        ...prev.externalClients,
        { id: `ext_${Date.now()}`, name, phone, notes },
      ],
    }));
  };

  const handleSaveStoreProduct = (product: Omit<StoreProduct, 'id'>, editingId?: string) => {
    setState((prev) => {
      if (editingId) {
        return {
          ...prev,
          storeProducts: prev.storeProducts.map((p) =>
            p.id === editingId ? { ...product, id: editingId } : p
          ),
        };
      }
      return {
        ...prev,
        storeProducts: [...prev.storeProducts, { ...product, id: `prod_${Date.now()}` }],
      };
    });
  };

  const handleDeleteStoreProduct = (productId: string) => {
    setState((prev) => ({
      ...prev,
      storeProducts: prev.storeProducts.filter((p) => p.id !== productId),
    }));
  };

  const handleAddExternalProduct = (name: string, unit: string) => {
    setState((prev) => ({
      ...prev,
      externalProducts: [
        ...prev.externalProducts,
        { id: `ext_prod_${Date.now()}`, name, unit },
      ],
    }));
  };

  const handleDeleteExternalProduct = (id: string) => {
    setState((prev) => ({
      ...prev,
      externalProducts: prev.externalProducts.filter((ep) => ep.id !== id),
    }));
  };

  // Adelantos, Consumos (descuentan inventario de tienda) y Liquidaciones
  const handleAddAdvance = (advance: Omit<WorkerAdvance, 'id' | 'createdAt'>) => {
    setState((prev) => ({
      ...prev,
      advances: [
        { ...advance, id: `adv_${Date.now()}`, createdAt: getTodayISO() },
        ...prev.advances,
      ],
    }));
  };

  const handleDeleteAdvance = (advanceId: string) => {
    setState((prev) => ({
      ...prev,
      advances: prev.advances.filter((a) => a.id !== advanceId),
    }));
  };

  const handleAddConsumption = (consumption: Omit<WorkerConsumption, 'id' | 'createdAt'>) => {
    setState((prev) => ({
      ...prev,
      storeProducts: prev.storeProducts.map((p) =>
        p.id === consumption.productId
          ? { ...p, stock: Math.max(0, p.stock - consumption.quantity) }
          : p
      ),
      consumptions: [
        { ...consumption, id: `cons_${Date.now()}`, createdAt: getTodayISO() },
        ...prev.consumptions,
      ],
    }));
  };

  const handleDeleteConsumption = (consumptionId: string) => {
    setState((prev) => {
      const target = prev.consumptions.find((c) => c.id === consumptionId);
      if (!target) return prev;
      return {
        ...prev,
        storeProducts: prev.storeProducts.map((p) =>
          p.id === target.productId ? { ...p, stock: p.stock + target.quantity } : p
        ),
        consumptions: prev.consumptions.filter((c) => c.id !== consumptionId),
      };
    });
  };

  const handleSaveSettlement = (settlement: Omit<WeeklySettlement, 'id'>) => {
    setState((prev) => ({
      ...prev,
      settlements: [{ ...settlement, id: `settle_${Date.now()}` }, ...prev.settlements],
    }));
  };

  return (
    <div className="app-shell">
      {/* Sidebar Bootstrap */}
      <aside className="app-sidebar d-flex flex-column p-3 no-print">
        <div className="pb-3 mb-3 border-bottom d-flex align-items-center justify-content-between">
          <span className="fw-bold fs-6 text-dark text-nowrap">Control de Estibadores</span>
        </div>

        <nav className="nav flex-row flex-lg-column gap-1 flex-nowrap overflow-auto pb-2 pb-lg-0">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`nav-link border-0 bg-transparent text-start ${
                activeTab === item.id ? 'active' : ''
              }`}
              onClick={() => setActiveTab(item.id)}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="mt-auto pt-3 border-top d-none d-lg-flex flex-column gap-2">
          <button
            type="button"
            className="btn btn-primary btn-sm w-100 d-inline-flex align-items-center justify-content-center gap-1"
            onClick={handleOpenNewJob}
            disabled={isSelectedDayClosed}
          >
            <Plus size={16} />
            <span>Registrar Trabajo</span>
          </button>
          <div className="small text-secondary text-center">
            Jornada: <span className="font-mono-num">{formatDateShort(selectedDate)}</span>
            {isSelectedDayClosed && (
              <span className="ms-1 text-danger d-inline-flex align-items-center gap-1">
                <Lock size={11} /> Cerrada
              </span>
            )}
          </div>
        </div>
      </aside>

      {/* Main Viewport */}
      <div className="flex-grow-1 d-flex flex-column min-w-0">
        {/* Top Context Bar */}
        <header className="bg-white border-bottom px-3 px-lg-4 py-2 d-flex align-items-center justify-content-between gap-3 no-print">
          <div className="small text-secondary text-truncate">
            <span>Fondo Común</span>
            <span className="mx-2">/</span>
            <span className="fw-semibold text-dark">
              {NAV_ITEMS.find((i) => i.id === activeTab)?.label}
            </span>
          </div>

          <div className="d-flex align-items-center gap-2 flex-shrink-0">
            <button
              type="button"
              className="btn btn-outline-primary btn-sm"
              onClick={() => handleOpenNewPayment()}
            >
              Registrar Abono
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm d-lg-none"
              onClick={handleOpenNewJob}
              disabled={isSelectedDayClosed}
            >
              + Trabajo
            </button>
          </div>
        </header>

        {/* Main Content */}
        <main className="p-3 p-lg-4 container-fluid" style={{ maxWidth: '1320px' }}>
          {activeTab === 'dashboard' && (
            <DashboardView
              state={state}
              selectedDate={selectedDate}
              onChangeSelectedDate={setSelectedDate}
              onToggleCloseDay={handleToggleCloseDay}
              onOpenNewJob={handleOpenNewJob}
              onOpenNewPayment={handleOpenNewPayment}
              onNavigate={setActiveTab}
              onLoadSampleData={() => setState(createSampleState())}
              onResetEmptyData={() => setState(createEmptyState())}
              onImportState={(imported) => setState(imported)}
            />
          )}

          {activeTab === 'jobs' && (
            <JobsView
              state={state}
              selectedDate={selectedDate}
              onOpenNewJob={handleOpenNewJob}
              onEditJob={handleEditJob}
              onDeleteJob={handleDeleteJob}
            />
          )}

          {activeTab === 'workers' && (
            <WorkersAttendanceView
              state={state}
              selectedDate={selectedDate}
              onChangeSelectedDate={setSelectedDate}
              onToggleCloseDay={handleToggleCloseDay}
              onUpsertAttendance={handleUpsertAttendance}
              onMarkAllPresent={handleMarkAllPresent}
              onSaveWorker={handleSaveWorker}
              onToggleWorkerActive={handleToggleWorkerActive}
            />
          )}

          {activeTab === 'accounts' && (
            <AccountsInventoryView
              state={state}
              onOpenNewPayment={handleOpenNewPayment}
              onDeletePayment={handleDeletePayment}
              onAddExternalClient={handleAddExternalClient}
              onSaveStoreProduct={handleSaveStoreProduct}
              onDeleteStoreProduct={handleDeleteStoreProduct}
              onAddExternalProduct={handleAddExternalProduct}
              onDeleteExternalProduct={handleDeleteExternalProduct}
            />
          )}

          {activeTab === 'settlements' && (
            <SettlementsView
              state={state}
              onAddAdvance={handleAddAdvance}
              onDeleteAdvance={handleDeleteAdvance}
              onAddConsumption={handleAddConsumption}
              onDeleteConsumption={handleDeleteConsumption}
              onSaveSettlement={handleSaveSettlement}
            />
          )}
        </main>
      </div>

      {/* Modales */}
      <JobModal
        show={showJobModal}
        editingJob={editingJob}
        state={state}
        defaultDate={selectedDate}
        onClose={() => setShowJobModal(false)}
        onSaveJob={handleSaveJob}
        onQuickClockInWorkers={handleQuickClockInWorkers}
      />

      <PaymentModal
        show={showPaymentModal}
        preselectedAccountId={paymentPreselectedAccount}
        state={state}
        onClose={() => setShowPaymentModal(false)}
        onSavePayment={handleSavePayment}
      />
    </div>
  );
}
