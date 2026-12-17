import { AppState } from '../types';
import { getTodayISO, shiftDateISO } from '../utils/calculations';

export const STORAGE_KEY = 'estibadores_sistema_v1';

export const INITIAL_STORE_PRODUCTS: AppState['storeProducts'] = [
  // Tienda A&K
  { id: 'prod_ak_1', storeId: 'store_ak', name: 'Harina Blanca 50 kg', category: 'Abarrotes', unit: 'Quintal', priceCents: 24500, stock: 35 },
  { id: 'prod_ak_2', storeId: 'store_ak', name: 'Azúcar Refinada 46 kg', category: 'Abarrotes', unit: 'Quintal', priceCents: 23000, stock: 42 },
  { id: 'prod_ak_3', storeId: 'store_ak', name: 'Arroz Grano de Oro 50 kg', category: 'Abarrotes', unit: 'Quintal', priceCents: 26000, stock: 28 },
  { id: 'prod_ak_4', storeId: 'store_ak', name: 'Aceite Fino 12x900ml', category: 'Abarrotes', unit: 'Caja', priceCents: 16800, stock: 24 },
  { id: 'prod_ak_5', storeId: 'store_ak', name: 'Soda Coca-Cola 500 ml', category: 'Bebidas', unit: 'Botella', priceCents: 500, stock: 48 },
  { id: 'prod_ak_6', storeId: 'store_ak', name: 'Agua Vital 600 ml', category: 'Bebidas', unit: 'Botella', priceCents: 350, stock: 60 },
  { id: 'prod_ak_7', storeId: 'store_ak', name: 'Energizante Volt 473 ml', category: 'Bebidas', unit: 'Lata/Botella', priceCents: 800, stock: 30 },

  // Tienda Carlita
  { id: 'prod_ca_1', storeId: 'store_carlita', name: 'Fideo Lazzaroni 10 kg', category: 'Abarrotes', unit: 'Paquete', priceCents: 7200, stock: 40 },
  { id: 'prod_ca_2', storeId: 'store_carlita', name: 'Manteca Vegetal 15 kg', category: 'Panadería', unit: 'Caja', priceCents: 19500, stock: 18 },
  { id: 'prod_ca_3', storeId: 'store_carlita', name: 'Leche PIL en Polvo 12x400g', category: 'Lácteos', unit: 'Caja', priceCents: 28000, stock: 15 },
  { id: 'prod_ca_4', storeId: 'store_carlita', name: 'Soda Sprite 500 ml', category: 'Bebidas', unit: 'Botella', priceCents: 500, stock: 36 },
  { id: 'prod_ca_5', storeId: 'store_carlita', name: 'Powerade 500 ml', category: 'Bebidas', unit: 'Botella', priceCents: 700, stock: 24 },
  { id: 'prod_ca_6', storeId: 'store_carlita', name: 'Galletas Mabel Wafer', category: 'Snacks', unit: 'Paquete', priceCents: 400, stock: 50 },

  // Tienda de mi mamá
  { id: 'prod_ma_1', storeId: 'store_mama', name: 'Harina Princesa 50 kg', category: 'Panadería', unit: 'Quintal', priceCents: 25000, stock: 30 },
  { id: 'prod_ma_2', storeId: 'store_mama', name: 'Avena Instantánea 25 kg', category: 'Granos', unit: 'Quintal', priceCents: 18000, stock: 14 },
  { id: 'prod_ma_3', storeId: 'store_mama', name: 'Sal Yodada 25x1kg', category: 'Abarrotes', unit: 'Paquete', priceCents: 3500, stock: 32 },
  { id: 'prod_ma_4', storeId: 'store_mama', name: 'Soda Fanta Naranja 500 ml', category: 'Bebidas', unit: 'Botella', priceCents: 500, stock: 42 },
  { id: 'prod_ma_5', storeId: 'store_mama', name: 'Agua Pura 1 Litro', category: 'Bebidas', unit: 'Botella', priceCents: 500, stock: 35 },
  { id: 'prod_ma_6', storeId: 'store_mama', name: 'Energizante Monster 473 ml', category: 'Bebidas', unit: 'Lata', priceCents: 1400, stock: 16 },
];

export const INITIAL_EXTERNAL_PRODUCTS: AppState['externalProducts'] = [
  { id: 'ext_prod_1', name: 'Harina Panadera 50 kg', unit: 'Quintal' },
  { id: 'ext_prod_2', name: 'Azúcar Morena 46 kg', unit: 'Quintal' },
  { id: 'ext_prod_3', name: 'Cajas de Levadura', unit: 'Caja' },
  { id: 'ext_prod_4', name: 'Paquete de Envases Descartables', unit: 'Paquete' },
];

export function createEmptyState(): AppState {
  return {
    workers: [],
    attendance: [],
    externalClients: [],
    storeProducts: INITIAL_STORE_PRODUCTS,
    externalProducts: INITIAL_EXTERNAL_PRODUCTS,
    jobs: [],
    clientPayments: [],
    advances: [],
    consumptions: [],
    settlements: [],
    closedDays: [],
  };
}

export function createSampleState(): AppState {
  const today = getTodayISO();
  const yesterday = shiftDateISO(today, -1);

  return {
    workers: [
      { id: 'w_1', fullName: 'Juan Carlos Quispe', phone: '71548210', ci: '6842190 LP', active: true, createdAt: yesterday },
      { id: 'w_2', fullName: 'Mario Mamani Condori', phone: '72019443', ci: '8319402 LP', active: true, createdAt: yesterday },
      { id: 'w_3', fullName: 'Pedro Pablo Choque', phone: '69831104', ci: '7028194 OR', active: true, createdAt: yesterday },
      { id: 'w_4', fullName: 'Luis Fernando Apaza', phone: '76512098', ci: '9120481 LP', active: true, createdAt: yesterday },
    ],
    attendance: [
      // Ayer
      { id: 'att_y_1', date: yesterday, workerId: 'w_1', entryTime: '08:00', exitTime: '18:00' },
      { id: 'att_y_2', date: yesterday, workerId: 'w_2', entryTime: '08:00', exitTime: '18:00' },
      { id: 'att_y_3', date: yesterday, workerId: 'w_3', entryTime: '09:30', exitTime: '18:00' },
      { id: 'att_y_4', date: yesterday, workerId: 'w_4', entryTime: '08:00', exitTime: '15:00' },
      // Hoy
      { id: 'att_t_1', date: today, workerId: 'w_1', entryTime: '08:00', exitTime: '' },
      { id: 'att_t_2', date: today, workerId: 'w_2', entryTime: '08:00', exitTime: '' },
      { id: 'att_t_3', date: today, workerId: 'w_3', entryTime: '08:30', exitTime: '' },
      { id: 'att_t_4', date: today, workerId: 'w_4', entryTime: '08:00', exitTime: '14:00' },
    ],
    externalClients: [
      { id: 'ext_1', name: 'Panadería San Juan', phone: '70519283', notes: 'Entregas en esquina Av. Buenos Aires' },
      { id: 'ext_2', name: 'Almacén Don Pepe', phone: '71928374', notes: 'Descarga los martes y viernes' },
    ],
    storeProducts: INITIAL_STORE_PRODUCTS.map((p) => ({ ...p })),
    externalProducts: INITIAL_EXTERNAL_PRODUCTS.map((p) => ({ ...p })),
    jobs: [
      {
        id: 'job_1',
        date: yesterday,
        time: '08:45',
        jobType: 'descarga_tienda',
        accountId: 'store_ak',
        accountName: 'Tienda A&K',
        isExternal: false,
        quintales: 40,
        cajas: 10,
        totalCents: 40 * 120 + 10 * 50,
        responsible: 'Juan Carlos Quispe',
        products: [
          { name: 'Harina Blanca 50 kg', unit: 'Quintal', sourceStoreId: 'store_ak' },
          { name: 'Aceite Fino 12x900ml', unit: 'Caja', sourceStoreId: 'store_ak' },
        ],
        notes: 'Camión de la mañana (Pedro llegó 09:30, no participa)',
        createdAt: yesterday,
      },
      {
        id: 'job_2',
        date: yesterday,
        time: '11:00',
        jobType: 'traspaso_directo',
        accountId: 'store_carlita',
        accountName: 'Tienda Carlita',
        isExternal: false,
        quintales: 25,
        cajas: 20,
        totalCents: 25 * 120 + 20 * 50,
        responsible: 'Mario Mamani Condori',
        products: [
          { name: 'Fideo Lazzaroni 10 kg', unit: 'Paquete', sourceStoreId: 'store_carlita' },
        ],
        notes: 'Traspaso directo a cliente mayorista',
        createdAt: yesterday,
      },
      {
        id: 'job_3',
        date: yesterday,
        time: '16:15',
        jobType: 'trabajo_externo',
        accountId: 'ext_1',
        accountName: 'Panadería San Juan',
        isExternal: true,
        quintales: 30,
        cajas: 0,
        totalCents: 30 * 120,
        responsible: 'Juan Carlos Quispe',
        products: [{ name: 'Harina Panadera 50 kg', unit: 'Quintal', sourceStoreId: 'externo' }],
        notes: 'Luis se retiró 15:00, no participa',
        createdAt: yesterday,
      },
      {
        id: 'job_4',
        date: today,
        time: '09:15',
        jobType: 'cargada_camioneta',
        accountId: 'store_mama',
        accountName: 'Tienda de mi mamá',
        isExternal: false,
        quintales: 20,
        cajas: 16,
        totalCents: 20 * 120 + 16 * 50,
        responsible: 'Mario Mamani Condori',
        products: [
          { name: 'Harina Princesa 50 kg', unit: 'Quintal', sourceStoreId: 'store_mama' },
          { name: 'Sal Yodada 25x1kg', unit: 'Paquete', sourceStoreId: 'store_mama' },
        ],
        notes: 'Cargada para pedido de la zona sur',
        createdAt: today,
      },
    ],
    clientPayments: [
      {
        id: 'pay_1',
        date: yesterday,
        accountId: 'store_ak',
        accountName: 'Tienda A&K',
        isExternal: false,
        amountCents: 4000,
        deliveredBy: 'Encargado A&K',
        receivedBy: 'Mamá / Administración',
        notes: 'Abono parcial de descarga',
        createdAt: yesterday,
      },
      {
        id: 'pay_2',
        date: yesterday,
        accountId: 'ext_1',
        accountName: 'Panadería San Juan',
        isExternal: true,
        amountCents: 3600,
        deliveredBy: 'Sr. Roberto (Panadería)',
        receivedBy: 'Mamá / Administración',
        notes: 'Pago completo trabajo externo',
        createdAt: yesterday,
      },
    ],
    advances: [
      {
        id: 'adv_1',
        date: yesterday,
        workerId: 'w_1',
        amountCents: 1500,
        deliveredBy: 'Mamá / Administración',
        notes: 'Adelanto almuerzo y pasaje',
        createdAt: yesterday,
      },
    ],
    consumptions: [
      {
        id: 'cons_1',
        date: yesterday,
        workerId: 'w_2',
        storeId: 'store_ak',
        productId: 'prod_ak_5',
        productName: 'Soda Coca-Cola 500 ml',
        unit: 'Botella',
        quantity: 2,
        unitPriceCents: 500,
        totalCents: 1000,
        notes: 'Después de la descarga',
        createdAt: yesterday,
      },
      {
        id: 'cons_2',
        date: today,
        workerId: 'w_1',
        storeId: 'store_mama',
        productId: 'prod_ma_5',
        productName: 'Agua Pura 1 Litro',
        unit: 'Botella',
        quantity: 1,
        unitPriceCents: 500,
        totalCents: 500,
        notes: '',
        createdAt: today,
      },
    ],
    settlements: [],
    closedDays: [],
  };
}

export function loadAppState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createSampleState();
    }
    const parsed = JSON.parse(raw) as Partial<AppState>;
    return {
      workers: parsed.workers ?? [],
      attendance: parsed.attendance ?? [],
      externalClients: parsed.externalClients ?? [],
      storeProducts: parsed.storeProducts ?? INITIAL_STORE_PRODUCTS,
      externalProducts: parsed.externalProducts ?? INITIAL_EXTERNAL_PRODUCTS,
      jobs: parsed.jobs ?? [],
      clientPayments: parsed.clientPayments ?? [],
      advances: parsed.advances ?? [],
      consumptions: parsed.consumptions ?? [],
      settlements: parsed.settlements ?? [],
      closedDays: parsed.closedDays ?? [],
    };
  } catch {
    return createSampleState();
  }
}

export function saveAppState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues safely
  }
}
