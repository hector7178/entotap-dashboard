import { connection, NextResponse } from "next/server";
import { isDatabaseConfigured } from "@/db";
import { getOrCreateSettings } from "@/db/bootstrap";

export async function GET() {
  await connection();
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { ok: false, error: "Base de datos no configurada" },
      { status: 503 }
    );
  }

  const settings = await getOrCreateSettings();
  const url = settings.mobileAppDownloadUrl?.trim();
  if (!url) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Aún no hay un archivo APK publicado. Súbelo desde la pestaña Opciones del dashboard.",
      },
      { status: 404 }
    );
  }

  return NextResponse.redirect(url, 302);
}
