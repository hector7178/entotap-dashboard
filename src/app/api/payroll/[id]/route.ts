import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { getDb, isDatabaseConfigured } from "@/db";
import { ensureSchema } from "@/db/bootstrap";
import { employees, payrollPayments } from "@/db/schema";
import { logActivity } from "@/lib/activity";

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
  const [target] = await db.select().from(payrollPayments).where(eq(payrollPayments.id, Number(id))).limit(1);
  let empName = "";
  if (target) {
    const [emp] = await db.select().from(employees).where(eq(employees.id, target.employeeId)).limit(1);
    empName = emp?.nombre ?? `Técnico #${target.employeeId}`;
  }
  await db.delete(payrollPayments).where(eq(payrollPayments.id, Number(id)));
  if (target) {
    await logActivity({
      category: "payroll",
      action: "deleted",
      title: `Recibo eliminado (${target.semanaLabel})`,
      description: `${empName} · $${target.totalUsd.toFixed(2)} del ${target.fechaPago}`,
      source: "web",
      entityId: target.id,
    });
  }
  return NextResponse.json({ ok: true });
}
