import { desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb, isDatabaseConfigured } from "@/db";
import { ensureSchema, getOrCreateSettings } from "@/db/bootstrap";
import { employees, shifts } from "@/db/schema";
import { logActivity } from "@/lib/activity";
import { computeShiftBillable, getDefaultPurchaseOrder } from "@/lib/rates";
import { dispatchOutboundWebhook } from "@/lib/webhooks";


const createShiftSchema = z.object({
  employeeId: z.number().int().positive(),
  fecha: z.string().min(8),
  tipoTurno: z.string().min(1),
  horaInicio: z.string().optional().default("07:00"),
  horaFin: z.string().optional().default("19:00"),
  horas: z.number().min(0).max(24),
  ordenCompra: z.string().optional(),
  estado: z.string().optional().default("Programado"),
  notas: z.string().optional().default(""),
});

export async function GET() {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ ok: false, error: "DATABASE_URL no configurada" }, { status: 503 });
  }
  await ensureSchema();
  const list = await getDb()
    .select()
    .from(shifts)
    .orderBy(desc(shifts.fecha), desc(shifts.id))
    .limit(400);
  return NextResponse.json({ ok: true, shifts: list });
}

export async function POST(req: NextRequest) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ ok: false, error: "DATABASE_URL no configurada" }, { status: 503 });
  }
  try {
    await ensureSchema();
    const data = createShiftSchema.parse(await req.json());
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

    const externalId = `TUR-${Date.now()}`;
    const [created] = await db
      .insert(shifts)
      .values({
        externalId,
        employeeId: emp.id,
        fecha: data.fecha,
        tipoTurno: data.tipoTurno,
        horaInicio: data.horaInicio,
        horaFin: data.horaFin,
        horas: data.horas,
        ordenCompra: data.ordenCompra || getDefaultPurchaseOrder(data.tipoTurno),
        montoFacturableUsd: computeShiftBillable(data.tipoTurno, data.horas, settings),
        estado: data.estado,
        notas: data.notas,
        source: "web",
      })
      .returning();

    await logActivity({
      category: "shift",
      action: "created",
      title: "Turno asignado",
      description: `${emp.nombre} · ${created.tipoTurno} (${created.horaInicio}–${created.horaFin}) el ${created.fecha}`,
      source: "web",
      entityId: created.id,
    });

    if (settings.outboundWebhookUrl) {
      void dispatchOutboundWebhook(settings, "upsert_turno", {
        id: created.externalId,
        fecha: created.fecha,
        empleadoId: emp.externalId || String(emp.id),
        empleadoNombre: emp.nombre,
        turno: created.tipoTurno,
        horaInicio: created.horaInicio,
        horaFin: created.horaFin,
        estado: created.estado,
        notas: created.notas,
      });
    }

    return NextResponse.json({ ok: true, shift: created }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Error al asignar turno" },
      { status: 400 }
    );
  }
}
