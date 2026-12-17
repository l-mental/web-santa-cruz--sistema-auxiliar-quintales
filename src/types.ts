export type StoreId = 'store_ak' | 'store_carlita' | 'store_mama';

export type JobType =
  | 'traspaso_directo'
  | 'descarga_tienda'
  | 'cargada_camioneta'
  | 'cargada_cliente_tienda'
  | 'descarga_cliente'
  | 'trabajo_externo';

export interface StoreInfo {
  id: StoreId;
  name: string;
  shortName: string;
}

export interface ExternalClient {
  id: string;
  name: string;
  phone?: string;
  notes?: string;
}

export interface Worker {
  id: string;
  fullName: string;
  phone: string;
  ci: string;
  active: boolean;
  createdAt: string;
}

export interface AttendanceRecord {
  id: string;
  date: string; // YYYY-MM-DD
  workerId: string;
  entryTime: string; // HH:MM
  exitTime: string; // HH:MM or ''
}

export interface StoreProduct {
  id: string;
  storeId: StoreId;
  name: string;
  category: string;
  unit: string;
  priceCents: number;
  stock: number;
}

export interface ExternalProduct {
  id: string;
  name: string;
  unit: string;
}

export interface JobProductRef {
  name: string;
  unit?: string;
  sourceStoreId?: StoreId | 'externo';
}

export interface FrozenWorkerShare {
  workerId: string;
  amountCents: number;
}

export interface WorkJob {
  id: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  jobType: JobType;
  accountId: string; // StoreId or ExternalClient.id
  accountName: string;
  isExternal: boolean;
  quintales: number;
  cajas: number;
  totalCents: number;
  responsible: string;
  products: JobProductRef[]; // Informativo: NO descuenta stock
  notes?: string;
  frozenShares?: FrozenWorkerShare[];
  createdAt: string;
}

export interface ClientPayment {
  id: string;
  date: string; // YYYY-MM-DD
  accountId: string;
  accountName: string;
  isExternal: boolean;
  amountCents: number;
  deliveredBy: string;
  receivedBy: string;
  notes?: string;
  createdAt: string;
}

export interface WorkerAdvance {
  id: string;
  date: string; // YYYY-MM-DD
  workerId: string;
  amountCents: number;
  deliveredBy: string;
  notes?: string;
  createdAt: string;
}

export interface WorkerConsumption {
  id: string;
  date: string; // YYYY-MM-DD
  workerId: string;
  storeId: StoreId;
  productId: string;
  productName: string;
  unit: string;
  quantity: number;
  unitPriceCents: number;
  totalCents: number;
  notes?: string;
  createdAt: string;
}

export interface WorkerSettlementLine {
  workerId: string;
  workerName: string;
  jobsCount: number;
  earnedCents: number;
  advancesCents: number;
  consumptionsCents: number;
  netPayableCents: number;
  paidCents: number;
}

export interface WeeklySettlement {
  id: string;
  weekStart: string; // YYYY-MM-DD (Monday)
  weekEnd: string; // YYYY-MM-DD (Sunday)
  settledAt: string; // YYYY-MM-DD
  settledBy: string; // Default: Mamá / Administración
  totalEarnedCents: number;
  totalAdvancesCents: number;
  totalConsumptionsCents: number;
  totalNetPaidCents: number;
  lines: WorkerSettlementLine[];
  notes?: string;
}

export interface AppState {
  workers: Worker[];
  attendance: AttendanceRecord[];
  externalClients: ExternalClient[];
  storeProducts: StoreProduct[];
  externalProducts: ExternalProduct[];
  jobs: WorkJob[];
  clientPayments: ClientPayment[];
  advances: WorkerAdvance[];
  consumptions: WorkerConsumption[];
  settlements: WeeklySettlement[];
  closedDays: string[]; // array of YYYY-MM-DD
}
