import { desc, eq, ilike } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { getDb, isDatabaseConfigured } from "@/db";
import { ensureSchema, getOrCreateSettings } from "@/db/bootstrap";
import {
  employees,
  overtimeLogs,
  payrollPayments,
  shifts,
} from "@/db/schema";
import { logActivity } from "@/lib/activity";
import {
  computeOvertimeAmounts,
  computePayrollTotals,
  computeShiftBillable,
  getDefaultPurchaseOrder,
} from "@/lib/rates";
import { dispatchOutboundWebhook, recordWebhookEvent } from "@/lib/webhooks";


function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, x-webhook-secret, Authorization",
  };
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: corsHeaders() });
}

async function validateSecret(req: NextRequest, bodyToken?: string) {
  const settings = await getOrCreateSettings();
  const headerSecret =
    req.headers.get("x-webhook-secret") ||
    req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ||
    req.nextUrl.searchParams.get("token") ||
    bodyToken ||
    "";

  const validSecrets = new Set(
    [settings.webhookSecret, process.env.WEBHOOK_SECRET].filter(Boolean)
  );
  return { valid: validSecrets.has(headerSecret.trim()), settings };
}

async function resolveOrCreateEmployee(
  externalId?: string,
  nombre?: string
) {
  const db = getDb();
  if (externalId) {
    const byExt = await db
      .select()
      .from(employees)
      .where(eq(employees.externalId, externalId))
      .limit(1);
    if (byExt[0]) return byExt[0];
  }
  if (nombre) {
    const byName = await db
      .select()
      .from(employees)
      .where(ilike(employees.nombre, nombre.trim()))
      .limit(1);
    if (byName[0]) {
      if (externalId && !byName[0].externalId) {
        const updated = await db
          .update(employees)
          .set({ externalId })
          .where(eq(employees.id, byName[0].id))
          .returning();
        return updated[0];
      }
      return byName[0];
    }
  }

  const inserted = await db
    .insert(employees)
    .values({
      externalId: externalId || `MOB-${Date.now()}`,
      nombre: nombre?.trim() || "Técnico sin nombre",
      cargo: "Técnico de Mantenimiento",
      grupo: "Grupo 1",
      turnoHabitual: "B2 12x12 Diurno",
      salarioSemanal: 241.25,
      tarifaHoraExtra: 5,
      activo: true,
    })
    .returning();
  return inserted[0];
}

/**
 * GET /api/webhooks/mobile?token=...&action=ping|sync
 * Permite a la app móvil Expo probar conexión y descargar todo el estado desde PostgreSQL.
 */
export async function GET(req: NextRequest) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { ok: false, error: "Base de datos Neon no configurada aún." },
      { status: 503, headers: corsHeaders() }
    );
  }

  try {
    await ensureSchema();
    const { valid, settings } = await validateSecret(req);
    if (!valid) {
      return NextResponse.json(
        { ok: false, error: "No autorizado (webhook secret inválido)" },
        { status: 401, headers: corsHeaders() }
      );
    }

    const action = req.nextUrl.searchParams.get("action") || "sync";
    if (action === "ping") {
      await recordWebhookEvent({
        direction: "inbound",
        eventType: "ping",
        source: "expo-app",
        status: "ok",
        payload: { action: "ping" },
        response: { ok: true },
      });
      return NextResponse.json(
        {
          ok: true,
          message: "Conexión exitosa con Entotap Dashboard (Neon Postgres)",
          tasaBcv: settings.tasaBcv,
          timestamp: new Date().toISOString(),
        },
        { headers: corsHeaders() }
      );
    }

    const db = getDb();
    const [empList, shiftList, overtimeList, payrollList] = await Promise.all([
      db.select().from(employees).orderBy(employees.nombre),
      db.select().from(shifts).orderBy(desc(shifts.fecha)).limit(250),
      db.select().from(overtimeLogs).orderBy(desc(overtimeLogs.fecha)).limit(250),
      db.select().from(payrollPayments).orderBy(desc(payrollPayments.fechaPago)).limit(100),
    ]);

    const empMap = new Map(empList.map((e) => [e.id, e]));

    // Formato compatible 100% con el sincronizador de la app móvil Expo
    const payload = {
      ok: true,
      empleados: empList.map((e) => ({
        ID: e.externalId || String(e.id),
        Nombre: e.nombre,
        Cargo: e.cargo,
        Telefono: e.telefono,
        TurnoHabitual: e.turnoHabitual,
        TarifaHora: String(e.tarifaHoraExtra),
        Activo: e.activo ? "SI" : "NO",
        CreadoEn: e.createdAt.toISOString(),
      })),
      calendario: shiftList.map((s) => {
        const emp = empMap.get(s.employeeId);
        return {
          ID: s.externalId || String(s.id),
          Fecha: s.fecha,
          EmpleadoID: emp?.externalId || String(s.employeeId),
          EmpleadoNombre: emp?.nombre || "",
          Turno: s.tipoTurno,
          HoraInicio: s.horaInicio,
          HoraFin: s.horaFin,
          Estado: s.estado,
          Notas: s.notas,
          CreadoEn: s.createdAt.toISOString(),
        };
      }),
      extras: overtimeList.map((o) => {
        const emp = empMap.get(o.employeeId);
        return {
          ID: o.externalId || String(o.id),
          Fecha: o.fecha,
          Hora: o.horaRegistro,
          EmpleadoID: emp?.externalId || String(o.employeeId),
          EmpleadoNombre: emp?.nombre || "",
          HorasExtras: String(o.horas),
          HoraInicio: o.horaInicio,
          HoraFin: o.horaFin,
          Tipo: o.tipo,
          Razon: o.razon,
          TurnoAsociado: o.turnoAsociado,
          Estado: o.estado,
          CreadoEn: o.createdAt.toISOString(),
        };
      }),
      pagos: payrollList.map((p) => {
        const emp = empMap.get(p.employeeId);
        return {
          ID: p.externalId || String(p.id),
          Fecha: p.fechaPago,
          EmpleadoID: emp?.externalId || String(p.employeeId),
          EmpleadoNombre: emp?.nombre || "",
          Periodo: p.semanaLabel,
          HorasExtras: "0",
          Monto: String(p.totalUsd),
          Notas: p.notas,
          Estado: p.estado,
          CreadoEn: p.createdAt.toISOString(),
        };
      }),
      settings: {
        tasaBcv: settings.tasaBcv,
        costoHoraExtraTec: settings.costoHoraExtraTec,
        costoDiaFeriadoTec: settings.costoDiaFeriadoTec,
      },
      timestamp: new Date().toISOString(),
    };

    return NextResponse.json(payload, { headers: corsHeaders() });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : String(err) },
      { status: 500, headers: corsHeaders() }
    );
  }
}

/**
 * POST /api/webhooks/mobile
 * Recibe eventos webhook desde la app móvil Android (Expo) y los guarda en Neon Postgres.
 */
export async function POST(req: NextRequest) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { ok: false, error: "Base de datos Neon no configurada aún." },
      { status: 503, headers: corsHeaders() }
    );
  }

  let rawBody: Record<string, unknown> = {};
  try {
    await ensureSchema();
    const text = await req.text();
    rawBody = text ? (JSON.parse(text) as Record<string, unknown>) : {};

    const bodyToken = typeof rawBody.token === "string" ? rawBody.token : undefined;
    const { valid, settings } = await validateSecret(req, bodyToken);
    if (!valid) {
      await recordWebhookEvent({
        direction: "inbound",
        eventType: String(rawBody.action || rawBody.event || "unknown"),
        source: "expo-app",
        status: "error",
        payload: { error: "Token inválido" },
        response: { status: 401 },
      });
      return NextResponse.json(
        { ok: false, error: "No autorizado (token o x-webhook-secret inválido)" },
        { status: 401, headers: corsHeaders() }
      );
    }

    const action = String(rawBody.action || rawBody.event || "add_extra");
    const p = (
      rawBody.payload && typeof rawBody.payload === "object"
        ? rawBody.payload
        : rawBody
    ) as Record<string, unknown>;

    const db = getDb();
    let responseData: Record<string, unknown> = { ok: true };

    if (action === "ping" || action === "init") {
      responseData = {
        ok: true,
        message: "Webhook activo y tablas de Neon Postgres listas.",
      };
    } else if (
      action === "add_extra" ||
      action === "upsert_extra" ||
      action === "extra.created"
    ) {
      const emp = await resolveOrCreateEmployee(
        p.empleadoId ? String(p.empleadoId) : undefined,
        p.empleadoNombre ? String(p.empleadoNombre) : undefined
      );
      const horas = Number(p.horasExtras ?? p.horas ?? 0);
      const tipo = String(p.tipo || "Extendido Diurno");
      const externalId = String(p.id || `EXT-${Date.now()}`);
      const calc = computeOvertimeAmounts(tipo, horas, settings, emp.tarifaHoraExtra);

      const existing = await db
        .select()
        .from(overtimeLogs)
        .where(eq(overtimeLogs.externalId, externalId))
        .limit(1);

      const values = {
        externalId,
        employeeId: emp.id,
        fecha: String(p.fecha || new Date().toISOString().slice(0, 10)),
        horaRegistro: String(p.hora || ""),
        horaInicio: String(p.horaInicio || ""),
        horaFin: String(p.horaFin || ""),
        horas,
        tipo,
        razon: String(p.razon || "Horas extras registradas desde App Móvil"),
        turnoAsociado: String(p.turnoAsociado || emp.turnoHabitual),
        ordenCompra: String(p.ordenCompra || getDefaultPurchaseOrder(tipo)),
        montoTecnicoUsd: calc.montoTecnicoUsd,
        montoFacturableUsd: calc.montoFacturableUsd,
        estado: String(p.estado || "Pendiente"),
        source: "mobile",
      };

      const saved = existing[0]
        ? (
            await db
              .update(overtimeLogs)
              .set(values)
              .where(eq(overtimeLogs.id, existing[0].id))
              .returning()
          )[0]
        : (await db.insert(overtimeLogs).values(values).returning())[0];

      if (settings.outboundWebhookUrl) {
        void dispatchOutboundWebhook(settings, "add_extra", p);
      }

      responseData = { ok: true, id: saved.id, externalId: saved.externalId, record: saved };
      await logActivity({
        category: "overtime",
        action: existing[0] ? "updated" : "created",
        title: "Horas extras registradas desde App",
        description: `${emp.nombre} · +${saved.horas}h (${saved.tipo}) el ${saved.fecha} — ${saved.razon}`,
        source: "mobile",
        entityId: saved.id,
      });
    } else if (action === "update_extra_estado" || action === "extra.updated") {
      const targetId = String(p.id || "");
      const estado = String(p.estado || "Aprobado");
      const byExt = await db
        .select()
        .from(overtimeLogs)
        .where(eq(overtimeLogs.externalId, targetId))
        .limit(1);
      if (byExt[0]) {
        await db
          .update(overtimeLogs)
          .set({ estado })
          .where(eq(overtimeLogs.id, byExt[0].id));
      } else if (/^\d+$/.test(targetId)) {
        await db
          .update(overtimeLogs)
          .set({ estado })
          .where(eq(overtimeLogs.id, Number(targetId)));
      }
      responseData = { ok: true, id: targetId, estado };
      await logActivity({
        category: "overtime",
        action: estado === "Pagado" ? "paid" : "approved",
        title: `Horas extras: ${estado} (App)`,
        description: `Registro ${targetId} actualizado a ${estado} desde la app móvil.`,
        source: "mobile",
        entityId: targetId,
      });
    } else if (action === "delete_extra" || action === "extra.deleted") {
      const targetId = String(p.id || "");
      await db.delete(overtimeLogs).where(eq(overtimeLogs.externalId, targetId));
      if (/^\d+$/.test(targetId)) {
        await db.delete(overtimeLogs).where(eq(overtimeLogs.id, Number(targetId)));
      }
      responseData = { ok: true, deleted: true };
      await logActivity({
        category: "overtime",
        action: "deleted",
        title: "Horas extras eliminadas (App)",
        description: `Se eliminó el registro de horas extras ${targetId} desde la app móvil.`,
        source: "mobile",
        entityId: targetId,
      });
    } else if (
      action === "upsert_empleado" ||
      action === "add_empleado" ||
      action === "employee.upserted"
    ) {
      const externalId = String(p.id || `EMP-${Date.now()}`);
      const existing = await db
        .select()
        .from(employees)
        .where(eq(employees.externalId, externalId))
        .limit(1);

      const values = {
        externalId,
        nombre: String(p.nombre || "Técnico"),
        cargo: String(p.cargo || "Técnico de Mantenimiento"),
        telefono: String(p.telefono || ""),
        turnoHabitual: String(p.turnoHabitual || "B2 12x12 Diurno"),
        tarifaHoraExtra: Number(p.tarifaHora ?? p.tarifaHoraExtra ?? 5),
        activo: p.activo !== false,
      };

      const saved = existing[0]
        ? (
            await db
              .update(employees)
              .set(values)
              .where(eq(employees.id, existing[0].id))
              .returning()
          )[0]
        : (await db.insert(employees).values(values).returning())[0];

      responseData = { ok: true, id: saved.id, externalId: saved.externalId };
      await logActivity({
        category: "employee",
        action: existing[0] ? "updated" : "created",
        title: existing[0] ? "Personal actualizado (App)" : "Personal agregado (App)",
        description: `${saved.nombre} (${saved.cargo}) — Turno ${saved.turnoHabitual}`,
        source: "mobile",
        entityId: saved.id,
      });
    } else if (action === "delete_empleado" || action === "employee.deleted") {
      const targetId = String(p.id || "");
      await db.delete(employees).where(eq(employees.externalId, targetId));
      if (/^\d+$/.test(targetId)) {
        await db.delete(employees).where(eq(employees.id, Number(targetId)));
      }
      responseData = { ok: true, deleted: true };
      await logActivity({
        category: "employee",
        action: "deleted",
        title: "Personal eliminado (App)",
        description: `Se eliminó el técnico ${targetId} desde la app móvil.`,
        source: "mobile",
        entityId: targetId,
      });
    } else if (
      action === "upsert_turno" ||
      action === "add_turno" ||
      action === "shift.upserted"
    ) {
      const emp = await resolveOrCreateEmployee(
        p.empleadoId ? String(p.empleadoId) : undefined,
        p.empleadoNombre ? String(p.empleadoNombre) : undefined
      );
      const externalId = String(p.id || `TUR-${Date.now()}`);
      const tipoTurno = String(p.turno || p.tipoTurno || "B2 12x12 Diurno");
      const horas = Number(
        p.horas ?? (tipoTurno.toLowerCase().includes("12") ? 12 : tipoTurno === "Descanso" ? 0 : 8)
      );

      const existing = await db
        .select()
        .from(shifts)
        .where(eq(shifts.externalId, externalId))
        .limit(1);

      const values = {
        externalId,
        employeeId: emp.id,
        fecha: String(p.fecha || new Date().toISOString().slice(0, 10)),
        tipoTurno,
        horaInicio: String(p.horaInicio || "07:00"),
        horaFin: String(p.horaFin || "19:00"),
        horas,
        ordenCompra: String(p.ordenCompra || getDefaultPurchaseOrder(tipoTurno)),
        montoFacturableUsd: computeShiftBillable(tipoTurno, horas, settings),
        estado: String(p.estado || "Programado"),
        notas: String(p.notas || ""),
        source: "mobile",
      };

      const saved = existing[0]
        ? (
            await db
              .update(shifts)
              .set(values)
              .where(eq(shifts.id, existing[0].id))
              .returning()
          )[0]
        : (await db.insert(shifts).values(values).returning())[0];

      responseData = { ok: true, id: saved.id, externalId: saved.externalId };
      await logActivity({
        category: "shift",
        action: existing[0] ? "updated" : "created",
        title: "Turno asignado desde App",
        description: `${emp.nombre} · ${saved.tipoTurno} (${saved.horaInicio}–${saved.horaFin}) el ${saved.fecha}`,
        source: "mobile",
        entityId: saved.id,
      });
    } else if (action === "delete_turno" || action === "shift.deleted") {
      const targetId = String(p.id || "");
      await db.delete(shifts).where(eq(shifts.externalId, targetId));
      if (/^\d+$/.test(targetId)) {
        await db.delete(shifts).where(eq(shifts.id, Number(targetId)));
      }
      responseData = { ok: true, deleted: true };
      await logActivity({
        category: "shift",
        action: "deleted",
        title: "Turno eliminado (App)",
        description: `Se eliminó el turno ${targetId} desde la app móvil.`,
        source: "mobile",
        entityId: targetId,
      });
    } else if (
      action === "add_pago" ||
      action === "upsert_pago" ||
      action === "payment.created"
    ) {
      const emp = await resolveOrCreateEmployee(
        p.empleadoId ? String(p.empleadoId) : undefined,
        p.empleadoNombre ? String(p.empleadoNombre) : undefined
      );
      const externalId = String(p.id || `PAG-${Date.now()}`);
      const monto = Number(p.monto ?? 0);
      const totals = computePayrollTotals({
        salarioBaseUsd: 0,
        sobretiempoUsd: monto,
        feriadosUsd: 0,
        combustibleRefrigerioUsd: 0,
        deduccionCajaUsd: 0,
        adelantoDeudaUsd: 0,
        tasaBcv: settings.tasaBcv,
      });

      const saved = (
        await db
          .insert(payrollPayments)
          .values({
            externalId,
            employeeId: emp.id,
            semanaLabel: String(p.periodo || "Móvil"),
            fechaPago: String(p.fecha || new Date().toISOString().slice(0, 10)),
            salarioBaseUsd: 0,
            sobretiempoUsd: monto,
            feriadosUsd: 0,
            combustibleRefrigerioUsd: 0,
            deduccionCajaUsd: 0,
            adelantoDeudaUsd: 0,
            totalUsd: totals.totalUsd,
            tasaBcv: settings.tasaBcv,
            totalBs: totals.totalBs,
            notas: String(p.notas || "Registrado desde App Móvil"),
            estado: String(p.estado || "Pagado"),
            source: "mobile",
          })
          .onConflictDoNothing()
          .returning()
      )[0];

      responseData = { ok: true, id: saved?.id ?? externalId };
      await logActivity({
        category: "payroll",
        action: "created",
        title: "Pago registrado desde App",
        description: `${emp.nombre} · $${totals.totalUsd.toFixed(2)} (${String(p.periodo || "Móvil")})`,
        source: "mobile",
        entityId: saved?.id ?? externalId,
      });
    } else {
      responseData = { ok: false, error: `Acción webhook no reconocida: ${action}` };
    }

    await recordWebhookEvent({
      direction: "inbound",
      eventType: action,
      source: String(rawBody.source || "expo-app"),
      status: responseData.ok ? "ok" : "error",
      payload: p,
      response: responseData,
    });

    return NextResponse.json(responseData, {
      status: responseData.ok ? 200 : 400,
      headers: corsHeaders(),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await recordWebhookEvent({
      direction: "inbound",
      eventType: String(rawBody.action || rawBody.event || "error"),
      source: "expo-app",
      status: "error",
      payload: rawBody,
      response: { error: message },
    });
    return NextResponse.json({ ok: false, error: message }, { status: 500, headers: corsHeaders() });
  }
}
