import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb, isDatabaseConfigured } from "@/db";
import { getOrCreateSettings } from "@/db/bootstrap";
import { appSettings } from "@/db/schema";

export async function POST(request: Request): Promise<NextResponse> {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "DATABASE_URL no configurada" },
      { status: 503 }
    );
  }

  try {
    const body = (await request.json()) as HandleUploadBody;
    const settings = await getOrCreateSettings();

    const jsonResponse = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (_pathname, clientPayload) => {
        let providedSecret =
          request.headers.get("x-webhook-secret")?.trim() || "";
        if (!providedSecret && clientPayload) {
          try {
            const parsed = JSON.parse(clientPayload) as { secret?: string };
            providedSecret = parsed.secret?.trim() || "";
          } catch {
            providedSecret = clientPayload.trim();
          }
        }

        const validSecrets = new Set(
          [settings.webhookSecret, process.env.WEBHOOK_SECRET].filter(Boolean)
        );
        if (!validSecrets.has(providedSecret)) {
          throw new Error("No autorizado para subir APK (webhook secret inválido).");
        }

        return {
          allowedContentTypes: [
            "application/vnd.android.package-archive",
            "application/octet-stream",
            "application/zip",
          ],
          maximumSizeInBytes: 250 * 1024 * 1024, // hasta 250 MB
          addRandomSuffix: false,
          allowOverwrite: true,
        };
      },
      onUploadCompleted: async ({ blob }) => {
        await getDb()
          .update(appSettings)
          .set({
            mobileAppDownloadUrl: blob.url,
            updatedAt: new Date(),
          })
          .where(eq(appSettings.id, 1));
      },
    });

    return NextResponse.json(jsonResponse);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 400 }
    );
  }
}
