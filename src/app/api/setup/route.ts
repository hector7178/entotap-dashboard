import { NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/db";
import { seedEntotapData } from "@/db/bootstrap";


export async function POST() {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "DATABASE_URL no está configurada. Conecta Neon Postgres en Vercel Storage y vuelve a desplegar.",
      },
      { status: 503 }
    );
  }

  try {
    const result = await seedEntotapData();
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
