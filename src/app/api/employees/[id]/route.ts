import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb, isDatabaseConfigured } from "@/db";
import { ensureSchema } from "@/db/bootstrap";
import { employees } from "@/db/schema";
import { logActivity } from "@/lib/activity";

const updateSchema = z.object({
  nombre: z.string().min(1).optional(),
  cedula: z.string().optional(),
  cargo: z.string().optional(),
  grupo: z.string().optional(),
  telefono: z.string().optional(),
  turnoHabitual: z.string().optional(),
  salarioSemanal: z.number().min(0).optional(),
  tarifaHoraExtra: z.number().min(0).optional(),
  deudaPendienteUsd: z.number().min(0).optional(),
  activo: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ ok: false, error: "DATABASE_URL no configurada" }, { status: 503 });
  }
  try {
    await ensureSchema();
    const { id } = await context.params;
    const data = updateSchema.parse(await req.json());
    const [updated] = await getDb()
      .update(employees)
      .set(data)
      .where(eq(employees.id, Number(id)))
      .returning();
    if (!updated) {
      return NextResponse.json({ ok: false, error: "Empleado no encontrado" }, { status: 404 });
    }
    await logActivity({
      category: "employee",
      action: "updated",
      title: "Personal actualizado",
      description: `${updated.nombre} (${updated.cargo} · ${updated.grupo}) — Semanal $${updated.salarioSemanal}`,
      source: "web",
      entityId: updated.id,
    });
    return NextResponse.json({ ok: true, employee: updated });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Error al actualizar" },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ ok: false, error: "DATABASE_URL no configurada" }, { status: 503 });
  }
  await ensureSchema();
  const { id } = await context.params;
  const db = getDb();
  const [target] = await db.select().from(employees).where(eq(employees.id, Number(id))).limit(1);
  await db.delete(employees).where(eq(employees.id, Number(id)));
  if (target) {
    await logActivity({
      category: "employee",
      action: "deleted",
      title: "Personal eliminado",
      description: `Se eliminó a ${target.nombre} (${target.cargo} · ${target.grupo}) del catálogo.`,
      source: "web",
      entityId: target.id,
    });
  }
  return NextResponse.json({ ok: true });
}
