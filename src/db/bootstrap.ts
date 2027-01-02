import { eq } from "drizzle-orm";
import { getDb, getSql } from "./index";
import { appSettings, employees, overtimeLogs, payrollPayments, shifts } from "./schema";
import {
  computeOvertimeAmounts,
  computeShiftBillable,
  getDefaultPurchaseOrder,
} from "../lib/rates";

let schemaPromise: Promise<void> | null = null;

export async function ensureSchema(): Promise<void> {
  if (schemaPromise) return schemaPromise;

  schemaPromise = (async () => {
    const sql = getSql();

    await sql`
      CREATE TABLE IF NOT EXISTS app_settings (
        id INTEGER PRIMARY KEY DEFAULT 1,
        company_name TEXT NOT NULL DEFAULT 'Entotap Mantenimiento',
        tasa_bcv DOUBLE PRECISION NOT NULL DEFAULT 947.4,
        costo_hora_extra_tec DOUBLE PRECISION NOT NULL DEFAULT 5.0,
        costo_dia_feriado_tec DOUBLE PRECISION NOT NULL DEFAULT 40.0,
        tarifa_cliente_base DOUBLE PRECISION NOT NULL DEFAULT 8.5,
        tarifa_cliente_diurno DOUBLE PRECISION NOT NULL DEFAULT 9.71,
        tarifa_cliente_nocturno DOUBLE PRECISION NOT NULL DEFAULT 10.52,
        iva_pct DOUBLE PRECISION NOT NULL DEFAULT 16,
        islr_pct DOUBLE PRECISION NOT NULL DEFAULT 1,
        webhook_secret TEXT NOT NULL DEFAULT 'FREDDY_MANT_2026',
        outbound_webhook_url TEXT NOT NULL DEFAULT '',
        mobile_app_download_url TEXT NOT NULL DEFAULT '',
        updated_at TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `;

    await sql`
      ALTER TABLE app_settings
      ADD COLUMN IF NOT EXISTS mobile_app_download_url TEXT NOT NULL DEFAULT ''
    `;

    await sql`
      UPDATE app_settings
      SET outbound_webhook_url = ''
      WHERE outbound_webhook_url LIKE '%script.google.com%'
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS employees (
        id SERIAL PRIMARY KEY,
        external_id TEXT UNIQUE,
        nombre TEXT NOT NULL,
        cedula TEXT NOT NULL DEFAULT '',
        cargo TEXT NOT NULL DEFAULT 'Técnico de Mantenimiento',
        grupo TEXT NOT NULL DEFAULT 'Grupo 1',
        telefono TEXT NOT NULL DEFAULT '',
        turno_habitual TEXT NOT NULL DEFAULT 'B2 12x12 Diurno',
        salario_semanal DOUBLE PRECISION NOT NULL DEFAULT 241.25,
        tarifa_hora_extra DOUBLE PRECISION NOT NULL DEFAULT 5.0,
        deuda_pendiente_usd DOUBLE PRECISION NOT NULL DEFAULT 0,
        activo BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS shifts (
        id SERIAL PRIMARY KEY,
        external_id TEXT UNIQUE,
        employee_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
        fecha TEXT NOT NULL,
        tipo_turno TEXT NOT NULL DEFAULT 'B2 12x12 Diurno',
        hora_inicio TEXT NOT NULL DEFAULT '07:00',
        hora_fin TEXT NOT NULL DEFAULT '19:00',
        horas DOUBLE PRECISION NOT NULL DEFAULT 12,
        orden_compra TEXT NOT NULL DEFAULT '4600076275',
        monto_facturable_usd DOUBLE PRECISION NOT NULL DEFAULT 0,
        estado TEXT NOT NULL DEFAULT 'Programado',
        notas TEXT NOT NULL DEFAULT '',
        source TEXT NOT NULL DEFAULT 'web',
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS overtime_logs (
        id SERIAL PRIMARY KEY,
        external_id TEXT UNIQUE,
        employee_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
        fecha TEXT NOT NULL,
        hora_registro TEXT NOT NULL DEFAULT '',
        hora_inicio TEXT NOT NULL DEFAULT '',
        hora_fin TEXT NOT NULL DEFAULT '',
        horas DOUBLE PRECISION NOT NULL DEFAULT 3,
        tipo TEXT NOT NULL DEFAULT 'Extendido Diurno',
        razon TEXT NOT NULL,
        turno_asociado TEXT NOT NULL DEFAULT '',
        orden_compra TEXT NOT NULL DEFAULT '4600074434',
        monto_tecnico_usd DOUBLE PRECISION NOT NULL DEFAULT 0,
        monto_facturable_usd DOUBLE PRECISION NOT NULL DEFAULT 0,
        estado TEXT NOT NULL DEFAULT 'Pendiente',
        source TEXT NOT NULL DEFAULT 'web',
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS payroll_payments (
        id SERIAL PRIMARY KEY,
        external_id TEXT UNIQUE,
        employee_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
        semana_label TEXT NOT NULL,
        fecha_pago TEXT NOT NULL,
        salario_base_usd DOUBLE PRECISION NOT NULL DEFAULT 0,
        sobretiempo_usd DOUBLE PRECISION NOT NULL DEFAULT 0,
        feriados_usd DOUBLE PRECISION NOT NULL DEFAULT 0,
        combustible_refrigerio_usd DOUBLE PRECISION NOT NULL DEFAULT 0,
        deduccion_caja_usd DOUBLE PRECISION NOT NULL DEFAULT 0,
        adelanto_deuda_usd DOUBLE PRECISION NOT NULL DEFAULT 0,
        total_usd DOUBLE PRECISION NOT NULL DEFAULT 0,
        tasa_bcv DOUBLE PRECISION NOT NULL DEFAULT 947.4,
        total_bs DOUBLE PRECISION NOT NULL DEFAULT 0,
        notas TEXT NOT NULL DEFAULT '',
        estado TEXT NOT NULL DEFAULT 'Pagado',
        source TEXT NOT NULL DEFAULT 'web',
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS webhook_events (
        id SERIAL PRIMARY KEY,
        direction TEXT NOT NULL DEFAULT 'inbound',
        event_type TEXT NOT NULL,
        source TEXT NOT NULL DEFAULT 'expo-app',
        status TEXT NOT NULL DEFAULT 'ok',
        payload_json TEXT NOT NULL DEFAULT '{}',
        response_json TEXT NOT NULL DEFAULT '{}',
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `;

    await sql`
      CREATE TABLE IF NOT EXISTS activity_logs (
        id SERIAL PRIMARY KEY,
        category TEXT NOT NULL,
        action TEXT NOT NULL,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        source TEXT NOT NULL DEFAULT 'web',
        entity_id TEXT NOT NULL DEFAULT '',
        read BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `;

    const secretFromEnv = process.env.WEBHOOK_SECRET || "FREDDY_MANT_2026";
    const mobileApkDefault = process.env.MOBILE_APP_DOWNLOAD_URL || "";

    await sql`
      INSERT INTO app_settings (id, webhook_secret, outbound_webhook_url, mobile_app_download_url)
      VALUES (1, ${secretFromEnv}, '', ${mobileApkDefault})
      ON CONFLICT (id) DO NOTHING
    `;
  })().catch((err) => {
    schemaPromise = null;
    throw err;
  });

  return schemaPromise;
}

export async function getOrCreateSettings() {
  await ensureSchema();
  const db = getDb();
  const rows = await db.select().from(appSettings).where(eq(appSettings.id, 1)).limit(1);
  if (rows[0]) return rows[0];
  const inserted = await db
    .insert(appSettings)
    .values({
      id: 1,
      webhookSecret: process.env.WEBHOOK_SECRET || "FREDDY_MANT_2026",
    })
    .returning();
  return inserted[0];
}

const ENTOTAP_SEED_EMPLOYEES = [
  { nombre: "Edwin Cedeño", cargo: "Técnico Mecánico", grupo: "Grupo 3", turnoHabitual: "B2 12x12 Diurno", salarioSemanal: 241.25, deudaPendienteUsd: 0 },
  { nombre: "Elio Monge", cargo: "Técnico Mecánico", grupo: "Grupo 1", turnoHabitual: "B2 12x12 Diurno", salarioSemanal: 241.25, deudaPendienteUsd: 0 },
  { nombre: "Silvio Alarcón", cargo: "Técnico Eléctrico", grupo: "Grupo 2", turnoHabitual: "B2 12x12 Nocturno", salarioSemanal: 250.0, deudaPendienteUsd: 0 },
  { nombre: "José Reyes", cargo: "Técnico Eléctrico", grupo: "Grupo 1", turnoHabitual: "B2 12x12 Diurno", salarioSemanal: 250.0, deudaPendienteUsd: 0 },
  { nombre: "Chacón", cargo: "Técnico Mecánico", grupo: "Grupo 2", turnoHabitual: "B2 12x12 Nocturno", salarioSemanal: 241.25, deudaPendienteUsd: 0 },
  { nombre: "Luis Guevara", cargo: "Supervisor de Guardia", grupo: "Grupo 2", turnoHabitual: "B2 12x12 Diurno", salarioSemanal: 260.0, deudaPendienteUsd: 0 },
  { nombre: "Jhon Conrado", cargo: "Técnico Mecánico", grupo: "Grupo 3", turnoHabitual: "Administrativo 8h", salarioSemanal: 155.0, deudaPendienteUsd: 0 },
  { nombre: "Reinaldo Figueroa", cargo: "Supervisor de Guardia", grupo: "Grupo 1", turnoHabitual: "B2 12x12 Diurno", salarioSemanal: 241.25, deudaPendienteUsd: 0 },
  { nombre: "Erasmo Santana", cargo: "Técnico Mecánico", grupo: "Grupo 3", turnoHabitual: "B2 12x12 Nocturno", salarioSemanal: 241.25, deudaPendienteUsd: 0 },
  { nombre: "Edgar Cisneros", cargo: "Técnico Mecánico", grupo: "Grupo 3", turnoHabitual: "B2 12x12 Diurno", salarioSemanal: 241.25, deudaPendienteUsd: 0 },
  { nombre: "Richard Araque", cargo: "Técnico de Mantenimiento", grupo: "Administrativo", turnoHabitual: "Administrativo 8h", salarioSemanal: 155.0, deudaPendienteUsd: 0 },
  { nombre: "Carlos Narváez", cargo: "Técnico Eléctrico", grupo: "Grupo 1", turnoHabitual: "B2 12x12 Nocturno", salarioSemanal: 250.0, deudaPendienteUsd: 0 },
  { nombre: "Carlos Mogollón", cargo: "Técnico Mecánico", grupo: "Grupo 2", turnoHabitual: "B2 12x12 Diurno", salarioSemanal: 241.25, deudaPendienteUsd: 0 },
  { nombre: "M. Ayala", cargo: "Técnico Mecánico", grupo: "Grupo 2", turnoHabitual: "B2 12x12 Nocturno", salarioSemanal: 241.25, deudaPendienteUsd: 0 },
  { nombre: "Alfonso", cargo: "Técnico Administrativo", grupo: "Administrativo", turnoHabitual: "Administrativo 8h", salarioSemanal: 155.0, deudaPendienteUsd: 80.0 },
];

export async function seedEntotapData() {
  await ensureSchema();
  const db = getDb();
  const settings = await getOrCreateSettings();

  const existing = await db.select().from(employees);
  if (existing.length > 0) {
    return {
      seeded: false,
      message: `La base de datos ya tiene ${existing.length} empleados cargados.`,
      employeesCount: existing.length,
    };
  }

  const insertedEmployees = await db
    .insert(employees)
    .values(
      ENTOTAP_SEED_EMPLOYEES.map((e, idx) => ({
        externalId: `ENT-${String(idx + 1).padStart(3, "0")}`,
        nombre: e.nombre,
        cargo: e.cargo,
        grupo: e.grupo,
        turnoHabitual: e.turnoHabitual,
        salarioSemanal: e.salarioSemanal,
        tarifaHoraExtra: settings.costoHoraExtraTec,
        deudaPendienteUsd: e.deudaPendienteUsd,
        activo: true,
      }))
    )
    .returning();

  const empByName = new Map(insertedEmployees.map((e) => [e.nombre, e]));

  // Sembrar registros reales representativos de diciembre (del Excel)
  const sampleOvertime = [
    {
      nombre: "Edwin Cedeño",
      fecha: "2026-12-01",
      horaInicio: "19:00",
      horaFin: "23:00",
      horas: 4,
      tipo: "Extendido Diurno",
      razon: "Mantenimiento correctivo línea principal (registro 4H exactas)",
      estado: "Aprobado",
    },
    {
      nombre: "Luis Guevara",
      fecha: "2026-12-04",
      horaInicio: "19:00",
      horaFin: "22:00",
      horas: 3,
      tipo: "Extendido Diurno",
      razon: "Supervisión de cierre de guardia y entrega de equipo",
      estado: "Aprobado",
    },
    {
      nombre: "Elio Monge",
      fecha: "2026-12-15",
      horaInicio: "19:00",
      horaFin: "22:00",
      horas: 3,
      tipo: "Extendido Diurno",
      razon: "Extensión de jornada por falla mecánica en compresor",
      estado: "Aprobado",
    },
    {
      nombre: "Elio Monge",
      fecha: "2026-12-16",
      horaInicio: "19:00",
      horaFin: "22:00",
      horas: 3,
      tipo: "Extendido Diurno",
      razon: "Pruebas de arranque post-mantenimiento",
      estado: "Pendiente",
    },
    {
      nombre: "Jhon Conrado",
      fecha: "2026-12-17",
      horaInicio: "16:30",
      horaFin: "19:30",
      horas: 3,
      tipo: "Extendido Diurno",
      razon: "Apoyo en turno extendido planta norte",
      estado: "Aprobado",
    },
    {
      nombre: "Edgar Cisneros",
      fecha: "2026-12-18",
      horaInicio: "19:00",
      horaFin: "22:00",
      horas: 3,
      tipo: "Extendido Diurno",
      razon: "Corrección de fuga hidráulica urgente",
      estado: "Pendiente",
    },
    {
      nombre: "Alfonso",
      fecha: "2026-12-19",
      horaInicio: "08:00",
      horaFin: "16:00",
      horas: 8,
      tipo: "Sáb/Dom",
      razon: "Guardia fin de semana mantenimiento preventivo",
      estado: "Aprobado",
    },
    {
      nombre: "Silvio Alarcón",
      fecha: "2026-12-20",
      horaInicio: "08:00",
      horaFin: "16:00",
      horas: 8,
      tipo: "Sáb/Dom",
      razon: "Guardia eléctrica dominical tablero principal",
      estado: "Aprobado",
    },
  ];

  const overtimeRows = sampleOvertime
    .map((item) => {
      const emp = empByName.get(item.nombre);
      if (!emp) return null;
      const calc = computeOvertimeAmounts(item.tipo, item.horas, settings, emp.tarifaHoraExtra);
      return {
        employeeId: emp.id,
        fecha: item.fecha,
        horaRegistro: item.horaInicio,
        horaInicio: item.horaInicio,
        horaFin: item.horaFin,
        horas: item.horas,
        tipo: item.tipo,
        razon: item.razon,
        turnoAsociado: emp.turnoHabitual,
        ordenCompra: getDefaultPurchaseOrder(item.tipo),
        montoTecnicoUsd: calc.montoTecnicoUsd,
        montoFacturableUsd: calc.montoFacturableUsd,
        estado: item.estado,
        source: "web",
      };
    })
    .filter((v): v is NonNullable<typeof v> => v !== null);

  if (overtimeRows.length > 0) {
    await db.insert(overtimeLogs).values(overtimeRows);
  }

  // Sembrar turnos B2 / Adm de una semana ejemplo
  const sampleDates = ["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18"];
  const shiftRows = [];
  for (const emp of insertedEmployees) {
    for (const fecha of sampleDates) {
      const isAdm = emp.turnoHabitual.includes("Administrativo");
      const horas = isAdm ? 8 : 12;
      const horaInicio =
        emp.turnoHabitual === "B2 12x12 Nocturno" ? "19:00" : isAdm ? "07:30" : "07:00";
      const horaFin =
        emp.turnoHabitual === "B2 12x12 Nocturno" ? "07:00" : isAdm ? "15:30" : "19:00";
      shiftRows.push({
        employeeId: emp.id,
        fecha,
        tipoTurno: emp.turnoHabitual,
        horaInicio,
        horaFin,
        horas,
        ordenCompra: getDefaultPurchaseOrder(emp.turnoHabitual),
        montoFacturableUsd: computeShiftBillable(emp.turnoHabitual, horas, settings),
        estado: "Completado",
        notas: `${emp.grupo} - Carga inicial`,
        source: "web",
      });
    }
  }
  await db.insert(shifts).values(shiftRows);

  // Sembrar una nómina ejemplo SEM50 para los primeros 5 técnicos
  const samplePayrollNames = [
    { nombre: "Edwin Cedeño", combustible: 10, st: 20, feriados: 80 },
    { nombre: "Elio Monge", combustible: 0, st: 30, feriados: 80 },
    { nombre: "Silvio Alarcón", combustible: 0, st: 0, feriados: 80 },
    { nombre: "Luis Guevara", combustible: 10, st: 15, feriados: 80 },
    { nombre: "Alfonso", combustible: 0, st: 45, feriados: 80, adelanto: 40 },
  ];

  const payrollRows = samplePayrollNames
    .map((p) => {
      const emp = empByName.get(p.nombre);
      if (!emp) return null;
      const adelanto = p.adelanto ?? 0;
      const totalUsd = Number(
        (emp.salarioSemanal + p.st + p.feriados + p.combustible - adelanto).toFixed(2)
      );
      const totalBs = Number((totalUsd * settings.tasaBcv).toFixed(2));
      return {
        employeeId: emp.id,
        semanaLabel: "SEM50",
        fechaPago: "2026-12-20",
        salarioBaseUsd: emp.salarioSemanal,
        sobretiempoUsd: p.st,
        feriadosUsd: p.feriados,
        combustibleRefrigerioUsd: p.combustible,
        deduccionCajaUsd: 0,
        adelantoDeudaUsd: adelanto,
        totalUsd,
        tasaBcv: settings.tasaBcv,
        totalBs,
        notas: adelanto > 0 ? "Incluye abono de deuda ($40)" : "Pago semanal SEM50",
        estado: "Pagado",
        source: "web",
      };
    })
    .filter((v): v is NonNullable<typeof v> => v !== null);

  if (payrollRows.length > 0) {
    await db.insert(payrollPayments).values(payrollRows);
  }

  return {
    seeded: true,
    message: `Base de datos inicializada con ${insertedEmployees.length} técnicos de Entotap, ${shiftRows.length} turnos, ${overtimeRows.length} registros de horas extras y ${payrollRows.length} recibos SEM50.`,
    employeesCount: insertedEmployees.length,
  };
}
