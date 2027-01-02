import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb, isDatabaseConfigured } from "@/db";
import { ensureSchema, getOrCreateSettings } from "@/db/bootstrap";
import { employees } from "@/db/schema";
import { logActivity } from "@/lib/activity";
import { dispatchOutboundWebhook } from "@/lib/webhooks";


const createEmployeeSchema = z.object({
  nombre: z.string().min(1),
  cedula: z.string().optional().default(""),
  cargo: z.string().optional().default("Técnico de Mantenimiento"),
  grupo: z.string().optional().default("Grupo 1"),
  telefono: z.string().optional().default(""),
  turnoHabitual: z.string().optional().default("B2 12x12 Diurno"),
  salarioSemanal: z.number().min(0).optional().default(241.25),
  tarifaHoraExtra: z.number().min(0).optional().default(5),
  deudaPendienteUsd: z.number().min(0).optional().default(0),
  activo: z.boolean().optional().default(true),
});

export async function GET() {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ ok: false, error: "DATABASE_URL no configurada" }, { status: 503 });
  }
  await ensureSchema();
  const list = await getDb().select().from(employees).orderBy(employees.nombre);
  return NextResponse.json({ ok: true, employees: list });
}

export async function POST(req: NextRequest) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ ok: false, error: "DATABASE_URL no configurada" }, { status: 503 });
  }
  try {
    await ensureSchema();
    const body = await req.json();
    const data = createEmployeeSchema.parse(body);
    const externalId = `EMP-${Date.now()}`;

    const [created] = await getDb()
      .insert(employees)
      .values({ ...data, externalId })
      .returning();

    await logActivity({
      category: "employee",
      action: "created",
      title: "Personal agregado",
      description: `${created.nombre} (${created.cargo} · ${created.grupo}) — Turno ${created.turnoHabitual}`,
      source: "web",
      entityId: created.id,
    });

    const settings = await getOrCreateSettings();
    if (settings.outboundWebhookUrl) {
      void dispatchOutboundWebhook(settings, "upsert_empleado", {
        id: created.externalId,
        nombre: created.nombre,
        cargo: created.cargo,
        telefono: created.telefono,
        turnoHabitual: created.turnoHabitual,
        tarifaHora: created.tarifaHoraExtra,
        activo: created.activo,
      });
    }

    return NextResponse.json({ ok: true, employee: created }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Error al crear empleado" },
      { status: 400 }
    );
  }
}
