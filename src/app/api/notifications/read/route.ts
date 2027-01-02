import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { getDb, isDatabaseConfigured } from "@/db";
import { ensureSchema } from "@/db/bootstrap";
import { activityLogs } from "@/db/schema";

export async function PATCH(req: NextRequest) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ ok: false, error: "DATABASE_URL no configurada" }, { status: 503 });
  }
  try {
    await ensureSchema();
    const body = (await req.json().catch(() => ({}))) as { id?: number };
    const db = getDb();
    if (body.id) {
      await db
        .update(activityLogs)
        .set({ read: true })
        .where(eq(activityLogs.id, body.id));
    } else {
      await db
        .update(activityLogs)
        .set({ read: true })
        .where(eq(activityLogs.read, false));
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
