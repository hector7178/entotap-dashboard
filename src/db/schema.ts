import {
  boolean,
  doublePrecision,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

export const appSettings = pgTable("app_settings", {
  id: integer("id").primaryKey().default(1),
  companyName: text("company_name").notNull().default("Entotap Mantenimiento"),
  tasaBcv: doublePrecision("tasa_bcv").notNull().default(947.4),
  costoHoraExtraTec: doublePrecision("costo_hora_extra_tec").notNull().default(5.0),
  costoDiaFeriadoTec: doublePrecision("costo_dia_feriado_tec").notNull().default(40.0),
  tarifaClienteBase: doublePrecision("tarifa_cliente_base").notNull().default(8.5),
  tarifaClienteDiurno: doublePrecision("tarifa_cliente_diurno").notNull().default(9.71),
  tarifaClienteNocturno: doublePrecision("tarifa_cliente_nocturno").notNull().default(10.52),
  ivaPct: doublePrecision("iva_pct").notNull().default(16),
  islrPct: doublePrecision("islr_pct").notNull().default(1),
  webhookSecret: text("webhook_secret").notNull().default("FREDDY_MANT_2026"),
  outboundWebhookUrl: text("outbound_webhook_url").notNull().default(""),
  mobileAppDownloadUrl: text("mobile_app_download_url").notNull().default(""),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const employees = pgTable("employees", {
  id: serial("id").primaryKey(),
  externalId: text("external_id").unique(),
  nombre: text("nombre").notNull(),
  cedula: text("cedula").notNull().default(""),
  cargo: text("cargo").notNull().default("Técnico de Mantenimiento"),
  grupo: text("grupo").notNull().default("Grupo 1"),
  telefono: text("telefono").notNull().default(""),
  turnoHabitual: text("turno_habitual").notNull().default("B2 12x12 Diurno"),
  salarioSemanal: doublePrecision("salario_semanal").notNull().default(241.25),
  tarifaHoraExtra: doublePrecision("tarifa_hora_extra").notNull().default(5.0),
  deudaPendienteUsd: doublePrecision("deuda_pendiente_usd").notNull().default(0),
  activo: boolean("activo").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const shifts = pgTable("shifts", {
  id: serial("id").primaryKey(),
  externalId: text("external_id").unique(),
  employeeId: integer("employee_id")
    .notNull()
    .references(() => employees.id, { onDelete: "cascade" }),
  fecha: text("fecha").notNull(), // YYYY-MM-DD
  tipoTurno: text("tipo_turno").notNull().default("B2 12x12 Diurno"),
  horaInicio: text("hora_inicio").notNull().default("07:00"),
  horaFin: text("hora_fin").notNull().default("19:00"),
  horas: doublePrecision("horas").notNull().default(12),
  ordenCompra: text("orden_compra").notNull().default("4600076275"),
  montoFacturableUsd: doublePrecision("monto_facturable_usd").notNull().default(0),
  estado: text("estado").notNull().default("Programado"), // Programado | Completado | Ausente
  notas: text("notas").notNull().default(""),
  source: text("source").notNull().default("web"), // web | mobile
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const overtimeLogs = pgTable("overtime_logs", {
  id: serial("id").primaryKey(),
  externalId: text("external_id").unique(),
  employeeId: integer("employee_id")
    .notNull()
    .references(() => employees.id, { onDelete: "cascade" }),
  fecha: text("fecha").notNull(), // YYYY-MM-DD
  horaRegistro: text("hora_registro").notNull().default(""),
  horaInicio: text("hora_inicio").notNull().default(""),
  horaFin: text("hora_fin").notNull().default(""),
  horas: doublePrecision("horas").notNull().default(3),
  tipo: text("tipo").notNull().default("Extendido Diurno"), // Extendido Diurno | Extendido Nocturno | Sáb/Dom | Feriado
  razon: text("razon").notNull(),
  turnoAsociado: text("turno_asociado").notNull().default(""),
  ordenCompra: text("orden_compra").notNull().default("4600074434"),
  montoTecnicoUsd: doublePrecision("monto_tecnico_usd").notNull().default(0),
  montoFacturableUsd: doublePrecision("monto_facturable_usd").notNull().default(0),
  estado: text("estado").notNull().default("Pendiente"), // Pendiente | Aprobado | Pagado
  source: text("source").notNull().default("web"), // web | mobile
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const payrollPayments = pgTable("payroll_payments", {
  id: serial("id").primaryKey(),
  externalId: text("external_id").unique(),
  employeeId: integer("employee_id")
    .notNull()
    .references(() => employees.id, { onDelete: "cascade" }),
  semanaLabel: text("semana_label").notNull(), // Ej. SEM50
  fechaPago: text("fecha_pago").notNull(), // YYYY-MM-DD
  salarioBaseUsd: doublePrecision("salario_base_usd").notNull().default(0),
  sobretiempoUsd: doublePrecision("sobretiempo_usd").notNull().default(0),
  feriadosUsd: doublePrecision("feriados_usd").notNull().default(0),
  combustibleRefrigerioUsd: doublePrecision("combustible_refrigerio_usd")
    .notNull()
    .default(0),
  deduccionCajaUsd: doublePrecision("deduccion_caja_usd").notNull().default(0),
  adelantoDeudaUsd: doublePrecision("adelanto_deuda_usd").notNull().default(0),
  totalUsd: doublePrecision("total_usd").notNull().default(0),
  tasaBcv: doublePrecision("tasa_bcv").notNull().default(947.4),
  totalBs: doublePrecision("total_bs").notNull().default(0),
  notas: text("notas").notNull().default(""),
  estado: text("estado").notNull().default("Pagado"), // Borrador | Pagado
  source: text("source").notNull().default("web"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const webhookEvents = pgTable("webhook_events", {
  id: serial("id").primaryKey(),
  direction: text("direction").notNull().default("inbound"), // inbound | outbound
  eventType: text("event_type").notNull(),
  source: text("source").notNull().default("expo-app"),
  status: text("status").notNull().default("ok"), // ok | error
  payloadJson: text("payload_json").notNull().default("{}"),
  responseJson: text("response_json").notNull().default("{}"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const activityLogs = pgTable("activity_logs", {
  id: serial("id").primaryKey(),
  category: text("category").notNull(), // employee | shift | overtime | payroll | settings | system
  action: text("action").notNull(), // created | updated | deleted | approved | paid | synced
  title: text("title").notNull(),
  description: text("description").notNull(),
  source: text("source").notNull().default("web"), // web | mobile
  entityId: text("entity_id").notNull().default(""),
  read: boolean("read").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export type AppSettingsRow = typeof appSettings.$inferSelect;
export type EmployeeRow = typeof employees.$inferSelect;
export type ShiftRow = typeof shifts.$inferSelect;
export type OvertimeRow = typeof overtimeLogs.$inferSelect;
export type PayrollRow = typeof payrollPayments.$inferSelect;
export type WebhookEventRow = typeof webhookEvents.$inferSelect;
export type ActivityLogRow = typeof activityLogs.$inferSelect;
