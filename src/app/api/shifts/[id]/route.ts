import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { getDb, isDatabaseConfigured } from "@/db";
import { ensureSchema } from "@/db/bootstrap";
import { shifts } from "@/db/schema";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ ok: false, error: "DATABASE_URL no configurada" }, { status: 503 });
  }
  await ensureSchema();
  const { id } = await context.params;
  await getDb().delete(shifts).where(eq(shifts.id, Number(id)));
  return NextResponse.json({ ok: true });
}
