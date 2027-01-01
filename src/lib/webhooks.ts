import { getDb } from "@/db";
import { webhookEvents, type AppSettingsRow } from "@/db/schema";

export async function recordWebhookEvent(params: {
  direction: "inbound" | "outbound";
  eventType: string;
  source: string;
  status: "ok" | "error";
  payload: unknown;
  response: unknown;
}) {
  try {
    const db = getDb();
    await db.insert(webhookEvents).values({
      direction: params.direction,
      eventType: params.eventType,
      source: params.source,
      status: params.status,
      payloadJson: JSON.stringify(params.payload ?? {}),
      responseJson: JSON.stringify(params.response ?? {}),
    });
  } catch {
    // Nunca romper el flujo principal si falla el log
  }
}

export async function dispatchOutboundWebhook(
  settings: Pick<AppSettingsRow, "outboundWebhookUrl" | "webhookSecret">,
  action: string,
  payload: Record<string, unknown>
) {
  const url = settings.outboundWebhookUrl?.trim();
  if (!url) return { sent: false };

  const body = {
    token: settings.webhookSecret,
    action,
    payload,
    dispatchedAt: new Date().toISOString(),
  };

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(body),
      redirect: "follow",
      signal: controller.signal,
    });
    clearTimeout(timer);

    const text = await res.text();
    const ok = res.ok;
    await recordWebhookEvent({
      direction: "outbound",
      eventType: action,
      source: "dashboard",
      status: ok ? "ok" : "error",
      payload: { url, action, payload },
      response: { status: res.status, body: text.slice(0, 300) },
    });
    return { sent: true, ok };
  } catch (err) {
    await recordWebhookEvent({
      direction: "outbound",
      eventType: action,
      source: "dashboard",
      status: "error",
      payload: { url, action, payload },
      response: { error: err instanceof Error ? err.message : String(err) },
    });
    return { sent: false, ok: false };
  }
}
