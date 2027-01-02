import { desc, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb, isDatabaseConfigured } from "@/db";
import { ensureSchema, getOrCreateSettings } from "@/db/bootstrap";
import { employees, payrollPayments } from "@/db/schema";
import { logActivity } from "@/lib/activity";
import { computePayrollTotals } from "@/lib/rates";
import { dispatchOutboundWebhook } from "@/lib/webhooks";


const createPayrollSchema = z.object({
  employeeId: z.number().int().positive(),
  semanaLabel: z.string().min(1),
  fechaPago: z.string().min(8),
  salarioBaseUsd: z.number().min(0),
  sobretiempoUsd: z.number().min(0).default(0),
  feriadosUsd: z.number().min(0).default(0),
  combustibleRefrigerioUsd: z.number().min(0).default(0),
  deduccionCajaUsd: z.number().min(0).default(0),
  adelantoDeudaUsd: z.number().min(0).default(0),
  tasaBcv: z.number().positive().optional(),
  notas: z.string().optional().default(""),
  estado: z.string().optional().default("Pagado"),
});

export async function GET() {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ ok: false, error: "DATABASE_URL no configurada" }, { status: 503 });
  }
  await ensureSchema();
  const list = await getDb()
    .select()
    .from(payrollPayments)
    .orderBy(desc(payrollPayments.fechaPago), desc(payrollPayments.id))
    .limit(200);
  return NextResponse.json({ ok: true, payroll: list });
}

export async function POST(req: NextRequest) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ ok: false, error: "DATABASE_URL no configurada" }, { status: 503 });
  }
  try {
    await ensureSchema();
    const data = createPayrollSchema.parse(await req.json());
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

    const tasaBcv = data.tasaBcv || settings.tasaBcv;
    const totals = computePayrollTotals({
      salarioBaseUsd: data.salarioBaseUsd,
      sobretiempoUsd: data.sobretiempoUsd,
      feriadosUsd: data.feriadosUsd,
      combustibleRefrigerioUsd: data.combustibleRefrigerioUsd,
      deduccionCajaUsd: data.deduccionCajaUsd,
      adelantoDeudaUsd: data.adelantoDeudaUsd,
      tasaBcv,
    });

    const externalId = `PAG-${Date.now()}`;
    const [created] = await db
      .insert(payrollPayments)
      .values({
        externalId,
        employeeId: emp.id,
        semanaLabel: data.semanaLabel,
        fechaPago: data.fechaPago,
        salarioBaseUsd: data.salarioBaseUsd,
        sobretiempoUsd: data.sobretiempoUsd,
        feriadosUsd: data.feriadosUsd,
        combustibleRefrigerioUsd: data.combustibleRefrigerioUsd,
        deduccionCajaUsd: data.deduccionCajaUsd,
        adelantoDeudaUsd: data.adelantoDeudaUsd,
        totalUsd: totals.totalUsd,
        tasaBcv,
        totalBs: totals.totalBs,
        notas: data.notas,
        estado: data.estado,
        source: "web",
      })
      .returning();

    await logActivity({
      category: "payroll",
      action: "created",
      title: `Pago semanal generado (${created.semanaLabel})`,
      description: `${emp.nombre} · $${created.totalUsd.toFixed(2)} (Bs. ${created.totalBs.toFixed(2)} · BCV ${tasaBcv})`,
      source: "web",
      entityId: created.id,
    });

    // Si abonó deuda, descontar automáticamente del saldo pendiente del empleado
    if (data.adelantoDeudaUsd > 0 && emp.deudaPendienteUsd > 0) {
      const nuevaDeuda = Math.max(
        0,
        Number((emp.deudaPendienteUsd - data.adelantoDeudaUsd).toFixed(2))
      );
      await db
        .update(employees)
        .set({ deudaPendienteUsd: nuevaDeuda })
        .where(eq(employees.id, emp.id));
    }

    if (settings.outboundWebhookUrl) {
      void dispatchOutboundWebhook(settings, "add_pago", {
        id: created.externalId,
        fecha: created.fechaPago,
        empleadoId: emp.externalId || String(emp.id),
        empleadoNombre: emp.nombre,
        periodo: created.semanaLabel,
        horasExtras: 0,
        monto: created.totalUsd,
        notas: `${created.notas} | Total Bs: ${created.totalBs.toFixed(2)} (BCV ${tasaBcv})`,
        estado: created.estado,
      });
    }

    return NextResponse.json({ ok: true, payment: created }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Error al registrar pago" },
      { status: 400 }
    );
  }
}
