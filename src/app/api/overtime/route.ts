import { desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb, isDatabaseConfigured } from "@/db";
import { ensureSchema, getOrCreateSettings } from "@/db/bootstrap";
import { employees, overtimeLogs } from "@/db/schema";
import { logActivity } from "@/lib/activity";
import { computeOvertimeAmounts, getDefaultPurchaseOrder } from "@/lib/rates";
import { dispatchOutboundWebhook } from "@/lib/webhooks";


const createOvertimeSchema = z.object({
  employeeId: z.number().int().positive(),
  fecha: z.string().min(8),
  horaInicio: z.string().optional().default(""),
  horaFin: z.string().optional().default(""),
  horas: z.number().positive().max(24),
  tipo: z.string().optional().default("Extendido Diurno"),
  razon: z.string().min(2),
  turnoAsociado: z.string().optional().default(""),
  ordenCompra: z.string().optional(),
  estado: z.string().optional().default("Pendiente"),
});

export async function GET() {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ ok: false, error: "DATABASE_URL no configurada" }, { status: 503 });
  }
  await ensureSchema();
  const list = await getDb()
    .select()
    .from(overtimeLogs)
    .orderBy(desc(overtimeLogs.fecha), desc(overtimeLogs.id))
    .limit(300);
  return NextResponse.json({ ok: true, overtime: list });
}

export async function POST(req: NextRequest) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ ok: false, error: "DATABASE_URL no configurada" }, { status: 503 });
  }
  try {
    await ensureSchema();
    const data = createOvertimeSchema.parse(await req.json());
    const db = getDb();
    const settings = await getOrCreateSettings();

    const [emp] = await db
      .select()
      .from(employees)
      .where(eq(employees.id, data.employeeId))
      .limit(1);
    if (!emp) {
      return NextResponse.json({ ok: false, error: "Empleado no encontrado" }, { status: 404 });
    }

    const calc = computeOvertimeAmounts(data.tipo, data.horas, settings, emp.tarifaHoraExtra);
    const externalId = `EXT-${Date.now()}`;
    const horaRegistro = new Date().toTimeString().slice(0, 5);

    const [created] = await db
      .insert(overtimeLogs)
      .values({
        externalId,
        employeeId: emp.id,
        fecha: data.fecha,
        horaRegistro,
        horaInicio: data.horaInicio,
        horaFin: data.horaFin,
        horas: data.horas,
        tipo: data.tipo,
        razon: data.razon.trim(),
        turnoAsociado: data.turnoAsociado || emp.turnoHabitual,
        ordenCompra: data.ordenCompra || getDefaultPurchaseOrder(data.tipo),
        montoTecnicoUsd: calc.montoTecnicoUsd,
        montoFacturableUsd: calc.montoFacturableUsd,
        estado: data.estado,
        source: "web",
      })
      .returning();

    await logActivity({
      category: "overtime",
      action: "created",
      title: "Horas extras registradas",
      description: `${emp.nombre} · +${created.horas}h (${created.tipo}) el ${created.fecha} — ${created.razon}`,
      source: "web",
      entityId: created.id,
    });

    if (settings.outboundWebhookUrl) {
      void dispatchOutboundWebhook(settings, "add_extra", {
        id: created.externalId,
        fecha: created.fecha,
        hora: created.horaRegistro,
        empleadoId: emp.externalId || String(emp.id),
        empleadoNombre: emp.nombre,
        horasExtras: created.horas,
        horaInicio: created.horaInicio,
        horaFin: created.horaFin,
        razon: created.razon,
        turnoAsociado: created.turnoAsociado,
        estado: created.estado,
      });
    }

    return NextResponse.json({ ok: true, overtime: created }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Error al registrar horas extras" },
      { status: 400 }
    );
  }
}
