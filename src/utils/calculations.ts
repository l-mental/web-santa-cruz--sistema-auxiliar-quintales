import {
  AppState,
  AttendanceRecord,
  FrozenWorkerShare,
  JobType,
  StoreId,
  StoreInfo,
  WorkJob,
} from '../types';

export const RATE_QUINTAL_CENTS = 120; // Bs 1,20 por quintal
export const RATE_CAJA_CENTS = 50; // Bs 0,50 por caja / paquete / liviano

export const STORES: StoreInfo[] = [
  { id: 'store_ak', name: 'Tienda A&K', shortName: 'A&K' },
  { id: 'store_carlita', name: 'Tienda Carlita', shortName: 'Carlita' },
  { id: 'store_mama', name: 'Tienda de mi mamá', shortName: 'Mi mamá' },
];

export const JOB_TYPE_LABELS: Record<JobType, string> = {
  traspaso_directo: 'Traspaso directo camión a clientes',
  descarga_tienda: 'Descarga en tienda',
  cargada_camioneta: 'Cargada a camioneta',
  cargada_cliente_tienda: 'Cargada para clientes en tienda',
  descarga_cliente: 'Descarga en negocio del cliente',
  trabajo_externo: 'Trabajo externo (almacén / panadería / otro)',
};

export function isStoreId(id: string): id is StoreId {
  return id === 'store_ak' || id === 'store_carlita' || id === 'store_mama';
}

export function getStoreName(storeId: StoreId): string {
  return STORES.find((s) => s.id === storeId)?.name ?? storeId;
}

export function formatBs(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  const whole = Math.floor(abs / 100);
  const dec = (abs % 100).toString().padStart(2, '0');
  const formattedWhole = whole.toLocaleString('es-BO');
  return `${sign}Bs ${formattedWhole},${dec}`;
}

export function parseBsToCents(input: string | number): number {
  if (typeof input === 'number') {
    return Math.round(input * 100);
  }
  const normalized = input.trim().replace(',', '.');
  const val = parseFloat(normalized);
  if (Number.isNaN(val) || val < 0) return 0;
  return Math.round(val * 100);
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getNowTimeHHMM(): string {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export function getWeekRange(dateISO: string): { weekStart: string; weekEnd: string } {
  const [y, m, d] = dateISO.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  const dayOfWeek = date.getDay(); // 0=Sun, 1=Mon...6=Sat
  const diffToMon = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(date);
  monday.setDate(date.getDate() + diffToMon);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);

  const toISO = (dt: Date) =>
    `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;

  return {
    weekStart: toISO(monday),
    weekEnd: toISO(sunday),
  };
}

export function shiftDateISO(dateISO: string, days: number): string {
  const [y, m, d] = dateISO.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function formatDateShort(dateISO: string): string {
  if (!dateISO) return '';
  const [y, m, d] = dateISO.split('-');
  return `${d}/${m}/${y}`;
}

export function calculateJobTotalCents(quintales: number, cajas: number): number {
  const q = Math.max(0, Number.isFinite(quintales) ? quintales : 0);
  const c = Math.max(0, Number.isFinite(cajas) ? cajas : 0);
  return Math.round(q * RATE_QUINTAL_CENTS + c * RATE_CAJA_CENTS);
}

/**
 * Determina qué estibadores estuvieron presentes en la fecha y hora exacta del trabajo.
 * - Llega tarde (entryTime > job.time): NO participa.
 * - Se retiró (exitTime && job.time >= exitTime): NO participa.
 * - Sin duplicados (Set por workerId).
 */
export function getPresentWorkerIdsAt(
  date: string,
  time: string,
  attendance: AttendanceRecord[]
): string[] {
  const seen = new Set<string>();
  for (const rec of attendance) {
    if (rec.date !== date || !rec.entryTime) continue;
    const arrivedBeforeOrAtJob = time >= rec.entryTime;
    const stillPresentAtJob = !rec.exitTime || time < rec.exitTime;
    if (arrivedBeforeOrAtJob && stillPresentAtJob) {
      seen.add(rec.workerId);
    }
  }
  return Array.from(seen).sort();
}

/**
 * Reparte totalCents en partes iguales exactas en centavos,
 * distribuyendo cualquier residuo de 1 centavo de forma determinística
 * para que la suma de las partes sea SIEMPRE idéntica a totalCents.
 */
export function distributeCentsExact(
  totalCents: number,
  workerIds: string[],
  seedString: string
): FrozenWorkerShare[] {
  const n = workerIds.length;
  if (n === 0 || totalCents <= 0) return [];

  const base = Math.floor(totalCents / n);
  const remainder = totalCents % n;

  let seed = 0;
  for (let i = 0; i < seedString.length; i++) {
    seed = (seed * 31 + seedString.charCodeAt(i)) % 100000;
  }
  const offset = seed % n;

  return workerIds.map((workerId, idx) => {
    const shifted = (idx - offset + n) % n;
    const extra = shifted < remainder ? 1 : 0;
    return {
      workerId,
      amountCents: base + extra,
    };
  });
}

/**
 * Devuelve la distribución exacta de un trabajo.
 * Si la jornada está cerrada y el trabajo tiene frozenShares, respeta el snapshot cerrado.
 * Si la jornada está abierta, recalcula en tiempo real según la asistencia de ese día.
 */
export function getJobShares(
  job: WorkJob,
  attendance: AttendanceRecord[],
  closedDays: string[]
): FrozenWorkerShare[] {
  if (closedDays.includes(job.date) && job.frozenShares && job.frozenShares.length > 0) {
    return job.frozenShares;
  }
  const presentIds = getPresentWorkerIdsAt(job.date, job.time, attendance);
  if (presentIds.length === 0 && job.frozenShares && job.frozenShares.length > 0) {
    return job.frozenShares;
  }
  return distributeCentsExact(job.totalCents, presentIds, `${job.date}_${job.time}_${job.id}`);
}

export interface AccountBalance {
  accountId: string;
  accountName: string;
  isExternal: boolean;
  jobsCount: number;
  totalTrabajosCents: number;
  totalAbonadoCents: number;
  saldoPendienteCents: number;
  storeConsumptionsCents: number;
}

export function computeAllAccountBalances(state: AppState): AccountBalance[] {
  const accountsMap = new Map<string, AccountBalance>();

  for (const store of STORES) {
    accountsMap.set(store.id, {
      accountId: store.id,
      accountName: store.name,
      isExternal: false,
      jobsCount: 0,
      totalTrabajosCents: 0,
      totalAbonadoCents: 0,
      saldoPendienteCents: 0,
      storeConsumptionsCents: 0,
    });
  }

  for (const client of state.externalClients) {
    accountsMap.set(client.id, {
      accountId: client.id,
      accountName: client.name,
      isExternal: true,
      jobsCount: 0,
      totalTrabajosCents: 0,
      totalAbonadoCents: 0,
      saldoPendienteCents: 0,
      storeConsumptionsCents: 0,
    });
  }

  for (const job of state.jobs) {
    let acc = accountsMap.get(job.accountId);
    if (!acc) {
      acc = {
        accountId: job.accountId,
        accountName: job.accountName,
        isExternal: job.isExternal,
        jobsCount: 0,
        totalTrabajosCents: 0,
        totalAbonadoCents: 0,
        saldoPendienteCents: 0,
        storeConsumptionsCents: 0,
      };
      accountsMap.set(job.accountId, acc);
    }
    acc.jobsCount += 1;
    acc.totalTrabajosCents += job.totalCents;
  }

  for (const pay of state.clientPayments) {
    const acc = accountsMap.get(pay.accountId);
    if (acc) {
      acc.totalAbonadoCents += pay.amountCents;
    }
  }

  for (const cons of state.consumptions) {
    const acc = accountsMap.get(cons.storeId);
    if (acc) {
      acc.storeConsumptionsCents += cons.totalCents;
    }
  }

  const list = Array.from(accountsMap.values()).map((acc) => ({
    ...acc,
    saldoPendienteCents: acc.totalTrabajosCents - acc.totalAbonadoCents,
  }));

  return list;
}

export interface WorkerPeriodStats {
  workerId: string;
  workerName: string;
  active: boolean;
  jobsCount: number;
  earnedCents: number;
  advancesCents: number;
  consumptionsCents: number;
  netPayableCents: number;
  settledPaidCents: number;
  remainingToPayCents: number;
}

export function computeWorkerPeriodStats(
  state: AppState,
  startDate: string,
  endDate: string
): WorkerPeriodStats[] {
  const map = new Map<string, WorkerPeriodStats>();

  for (const w of state.workers) {
    map.set(w.id, {
      workerId: w.id,
      workerName: w.fullName,
      active: w.active,
      jobsCount: 0,
      earnedCents: 0,
      advancesCents: 0,
      consumptionsCents: 0,
      netPayableCents: 0,
      settledPaidCents: 0,
      remainingToPayCents: 0,
    });
  }

  for (const job of state.jobs) {
    if (job.date < startDate || job.date > endDate) continue;
    const shares = getJobShares(job, state.attendance, state.closedDays);
    for (const share of shares) {
      const entry = map.get(share.workerId);
      if (entry) {
        entry.jobsCount += 1;
        entry.earnedCents += share.amountCents;
      }
    }
  }

  for (const adv of state.advances) {
    if (adv.date < startDate || adv.date > endDate) continue;
    const entry = map.get(adv.workerId);
    if (entry) {
      entry.advancesCents += adv.amountCents;
    }
  }

  for (const cons of state.consumptions) {
    if (cons.date < startDate || cons.date > endDate) continue;
    const entry = map.get(cons.workerId);
    if (entry) {
      entry.consumptionsCents += cons.totalCents;
    }
  }

  for (const settlement of state.settlements) {
    if (settlement.weekStart === startDate && settlement.weekEnd === endDate) {
      for (const line of settlement.lines) {
        const entry = map.get(line.workerId);
        if (entry) {
          entry.settledPaidCents += line.paidCents;
        }
      }
    }
  }

  return Array.from(map.values())
    .map((item) => {
      const netPayableCents = item.earnedCents - item.advancesCents - item.consumptionsCents;
      return {
        ...item,
        netPayableCents,
        remainingToPayCents: netPayableCents - item.settledPaidCents,
      };
    })
    .filter(
      (item) =>
        item.active ||
        item.jobsCount > 0 ||
        item.earnedCents > 0 ||
        item.advancesCents > 0 ||
        item.consumptionsCents > 0 ||
        item.settledPaidCents > 0
    );
}
