import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb, isDatabaseConfigured } from "@/db";
import { ensureSchema } from "@/db/bootstrap";
import { employees, overtimeLogs } from "@/db/schema";
import { logActivity } from "@/lib/activity";

const patchSchema = z.object({
  estado: z.enum(["Pendiente", "Aprobado", "Pagado"]).optional(),
  razon: z.string().min(2).optional(),
  horas: z.number().positive().max(24).optional(),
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
    const data = patchSchema.parse(await req.json());
    const [updated] = await getDb()
      .update(overtimeLogs)
      .set(data)
      .where(eq(overtimeLogs.id, Number(id)))
      .returning();
    if (!updated) {
      return NextResponse.json({ ok: false, error: "Registro no encontrado" }, { status: 404 });
    }
    const [emp] = await getDb()
      .select()
      .from(employees)
      .where(eq(employees.id, updated.employeeId))
      .limit(1);
    await logActivity({
      category: "overtime",
      action: updated.estado === "Pagado" ? "paid" : "approved",
      title: `Horas extras: ${updated.estado}`,
      description: `${emp?.nombre ?? "Técnico"} · +${updated.horas}h del ${updated.fecha} marcadas como ${updated.estado}`,
      source: "web",
      entityId: updated.id,
    });
    return NextResponse.json({ ok: true, overtime: updated });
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
  const [target] = await db.select().from(overtimeLogs).where(eq(overtimeLogs.id, Number(id))).limit(1);
  let empName = "";
  if (target) {
    const [emp] = await db.select().from(employees).where(eq(employees.id, target.employeeId)).limit(1);
    empName = emp?.nombre ?? `Técnico #${target.employeeId}`;
  }
  await db.delete(overtimeLogs).where(eq(overtimeLogs.id, Number(id)));
  if (target) {
    await logActivity({
      category: "overtime",
      action: "deleted",
      title: "Horas extras eliminadas",
      description: `${empName} · +${target.horas}h (${target.tipo}) del ${target.fecha}`,
      source: "web",
      entityId: target.id,
    });
  }
  return NextResponse.json({ ok: true });
}
