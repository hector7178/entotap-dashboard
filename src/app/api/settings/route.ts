import { eq } from "drizzle-orm";
import { connection, NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb, isDatabaseConfigured } from "@/db";
import { getOrCreateSettings } from "@/db/bootstrap";
import { appSettings } from "@/db/schema";
import { logActivity } from "@/lib/activity";


const updateSettingsSchema = z.object({
  companyName: z.string().min(1).optional(),
  tasaBcv: z.number().positive().optional(),
  costoHoraExtraTec: z.number().min(0).optional(),
  costoDiaFeriadoTec: z.number().min(0).optional(),
  tarifaClienteBase: z.number().min(0).optional(),
  tarifaClienteDiurno: z.number().min(0).optional(),
  tarifaClienteNocturno: z.number().min(0).optional(),
  ivaPct: z.number().min(0).max(100).optional(),
  islrPct: z.number().min(0).max(100).optional(),
  webhookSecret: z.string().min(3).optional(),
  outboundWebhookUrl: z.string().optional(),
  mobileAppDownloadUrl: z.string().optional(),
});

export async function GET() {
  await connection();
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ ok: false, error: "DATABASE_URL no configurada" }, { status: 503 });
  }
  const settings = await getOrCreateSettings();
  return NextResponse.json({ ok: true, settings });
}

export async function PATCH(req: NextRequest) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ ok: false, error: "DATABASE_URL no configurada" }, { status: 503 });
  }
  try {
    await getOrCreateSettings();
    const body = await req.json();
    const parsed = updateSettingsSchema.parse(body);

    const db = getDb();
    const updated = await db
      .update(appSettings)
      .set({
        ...parsed,
        updatedAt: new Date(),
      })
      .where(eq(appSettings.id, 1))
      .returning();

    await logActivity({
      category: "settings",
      action: "updated",
      title: "Configuración actualizada",
      description: `Tasa BCV: Bs. ${updated[0].tasaBcv} · Tarifas $${updated[0].tarifaClienteBase}/$${updated[0].tarifaClienteDiurno}/$${updated[0].tarifaClienteNocturno}`,
      source: "web",
      entityId: 1,
    });

    return NextResponse.json({ ok: true, settings: updated[0] });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Datos inválidos" },
      { status: 400 }
    );
  }
}
