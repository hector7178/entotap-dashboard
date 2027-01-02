export interface SettingsData {
  id: number;
  companyName: string;
  tasaBcv: number;
  costoHoraExtraTec: number;
  costoDiaFeriadoTec: number;
  tarifaClienteBase: number;
  tarifaClienteDiurno: number;
  tarifaClienteNocturno: number;
  ivaPct: number;
  islrPct: number;
  webhookSecret: string;
  outboundWebhookUrl: string;
  mobileAppDownloadUrl: string;
  updatedAt: string;
}

export interface EmployeeItem {
  id: number;
  externalId: string | null;
  nombre: string;
  cedula: string;
  cargo: string;
  grupo: string;
  telefono: string;
  turnoHabitual: string;
  salarioSemanal: number;
  tarifaHoraExtra: number;
  deudaPendienteUsd: number;
  activo: boolean;
  createdAt: string;
}

export interface ShiftItem {
  id: number;
  externalId: string | null;
  employeeId: number;
  empleadoNombre: string;
  empleadoGrupo: string;
  fecha: string;
  tipoTurno: string;
  horaInicio: string;
  horaFin: string;
  horas: number;
  ordenCompra: string;
  montoFacturableUsd: number;
  estado: string;
  notas: string;
  source: string;
  createdAt: string;
}

export interface OvertimeItem {
  id: number;
  externalId: string | null;
  employeeId: number;
  empleadoNombre: string;
  empleadoCargo: string;
  fecha: string;
  horaRegistro: string;
  horaInicio: string;
  horaFin: string;
  horas: number;
  tipo: string;
  razon: string;
  turnoAsociado: string;
  ordenCompra: string;
  montoTecnicoUsd: number;
  montoFacturableUsd: number;
  estado: string;
  source: string;
  createdAt: string;
}

export interface PayrollItem {
  id: number;
  externalId: string | null;
  employeeId: number;
  empleadoNombre: string;
  empleadoCedula: string;
  empleadoCargo: string;
  semanaLabel: string;
  fechaPago: string;
  salarioBaseUsd: number;
  sobretiempoUsd: number;
  feriadosUsd: number;
  combustibleRefrigerioUsd: number;
  deduccionCajaUsd: number;
  adelantoDeudaUsd: number;
  totalUsd: number;
  tasaBcv: number;
  totalBs: number;
  notas: string;
  estado: string;
  source: string;
  createdAt: string;
}

export interface WebhookEventItem {
  id: number;
  direction: string;
  eventType: string;
  source: string;
  status: string;
  payloadJson: string;
  responseJson: string;
  createdAt: string;
}

export interface ActivityLogItem {
  id: number;
  category: string;
  action: string;
  title: string;
  description: string;
  source: string;
  entityId: string;
  read: boolean;
  createdAt: string;
}

export interface DashboardKpis {
  activeEmployees: number;
  totalHorasTurnos: number;
  totalHorasExtras: number;
  facturableTurnosUsd: number;
  facturableExtrasUsd: number;
  totalFacturableUsd: number;
  ivaUsd: number;
  islrUsd: number;
  costoExtrasTecnicosUsd: number;
  totalNominaPagadaUsd: number;
  gananciaNetaUsd: number;
  margenPct: number;
  pendingOvertimeCount: number;
  purchaseOrders: Array<{
    code: string;
    horas: number;
    facturableUsd: number;
  }>;
  byEmployee: Array<{
    id: number;
    nombre: string;
    shortName: string;
    grupo: string;
    horasTurnos: number;
    horasExtras: number;
    facturableUsd: number;
    costoTecnicoUsd: number;
  }>;
}

export interface DashboardResponse {
  ok: boolean;
  dbConfigured: boolean;
  error?: string;
  settings: SettingsData | null;
  employees: EmployeeItem[];
  shifts: ShiftItem[];
  overtime: OvertimeItem[];
  payroll: PayrollItem[];
  webhookEvents: WebhookEventItem[];
  activityLogs: ActivityLogItem[];
  unreadNotificationsCount: number;
  kpis: DashboardKpis | null;
}
