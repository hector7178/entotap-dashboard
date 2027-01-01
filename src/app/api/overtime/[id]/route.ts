import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb, isDatabaseConfigured } from "@/db";
import { ensureSchema } from "@/db/bootstrap";
import { overtimeLogs } from "@/db/schema";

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
  await getDb().delete(overtimeLogs).where(eq(overtimeLogs.id, Number(id)));
  return NextResponse.json({ ok: true });
}
