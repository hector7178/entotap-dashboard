"use client";

import { useState } from "react";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  RefreshCw,
  Save,
  Send,
  Smartphone,
  Webhook,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { SettingsData, WebhookEventItem } from "@/types/dashboard";

interface WebhooksTabProps {
  settings: SettingsData;
  webhookEvents: WebhookEventItem[];
  onRefresh: () => Promise<void>;
}

export function WebhooksTab({
  settings,
  webhookEvents,
  onRefresh,
}: WebhooksTabProps) {
  const [tasaBcv, setTasaBcv] = useState(String(settings.tasaBcv));
  const [costoHoraExtraTec, setCostoHoraExtraTec] = useState(
    String(settings.costoHoraExtraTec)
  );
  const [costoDiaFeriadoTec, setCostoDiaFeriadoTec] = useState(
    String(settings.costoDiaFeriadoTec)
  );
  const [tarifaClienteBase, setTarifaClienteBase] = useState(
    String(settings.tarifaClienteBase)
  );
  const [tarifaClienteDiurno, setTarifaClienteDiurno] = useState(
    String(settings.tarifaClienteDiurno)
  );
  const [tarifaClienteNocturno, setTarifaClienteNocturno] = useState(
    String(settings.tarifaClienteNocturno)
  );
  const [webhookSecret, setWebhookSecret] = useState(settings.webhookSecret);
  const [outboundWebhookUrl, setOutboundWebhookUrl] = useState(
    settings.outboundWebhookUrl
  );
  const [mobileAppDownloadUrl, setMobileAppDownloadUrl] = useState(
    settings.mobileAppDownloadUrl || ""
  );

  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://entotap-dashboard.vercel.app";
  const mobileWebhookUrl = `${origin}/api/webhooks/mobile`;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(mobileWebhookUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSaveSettings = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tasaBcv: Number(tasaBcv),
          costoHoraExtraTec: Number(costoHoraExtraTec),
          costoDiaFeriadoTec: Number(costoDiaFeriadoTec),
          tarifaClienteBase: Number(tarifaClienteBase),
          tarifaClienteDiurno: Number(tarifaClienteDiurno),
          tarifaClienteNocturno: Number(tarifaClienteNocturno),
          webhookSecret: webhookSecret.trim(),
          outboundWebhookUrl: outboundWebhookUrl.trim(),
          mobileAppDownloadUrl: mobileAppDownloadUrl.trim(),
        }),
      });
      if (res.ok) {
        setTestResult("Opciones, tarifas y enlace de descarga guardados en Neon Postgres.");
        await onRefresh();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleTestWebhook = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch(mobileWebhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-webhook-secret": webhookSecret.trim(),
        },
        body: JSON.stringify({
          action: "ping",
          source: "dashboard-test",
        }),
      });
      const data = await res.json();
      setTestResult(
        data.ok
          ? `Webhook operativo (200 OK): ${data.message}`
          : `Error (${res.status}): ${data.error}`
      );
      await onRefresh();
    } catch (err) {
      setTestResult(
        `Error de red: ${err instanceof Error ? err.message : String(err)}`
      );
    } finally {
      setTesting(false);
    }
  };

  const handleDownloadMobileApp = () => {
    const cleanUrl = mobileAppDownloadUrl.trim();
    if (cleanUrl) {
      window.open(cleanUrl, "_blank", "noopener,noreferrer");
      return;
    }

    // Si aún no hay URL de APK publicada, descargar guía de instalación + configuración prellenada
    const guide = [
      "ENTOTAP CONTROL HH - APP MÓVIL ANDROID (EXPO)",
      "==============================================",
      "",
      "1. ENLACE WEBHOOK DE PRODUCCIÓN:",
      `   ${mobileWebhookUrl}`,
      "",
      "2. WEBHOOK SECRET:",
      `   ${webhookSecret}`,
      "",
      "3. CÓMO GENERAR E INSTALAR EL APK ANDROID:",
      "   En la carpeta del proyecto Expo ejecuta:",
      "     npx eas-cli@latest build -p android --profile preview",
      "   Copia el enlace .apk generado por Expo Build (o súbelo a GitHub Releases)",
      "   y pégalo en Opciones > 'URL de descarga directa (.apk)' en este dashboard.",
      "",
      "4. PRUEBA INMEDIATA CON EXPO GO:",
      "   Instala 'Expo Go' desde Google Play Store, ejecuta 'npx expo start' y escanea el QR.",
    ].join("\n");

    const blob = new Blob([guide], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "Entotap-App-Android-Instalacion.txt";
    a.click();
    URL.revokeObjectURL(url);
    setTestResult(
      "Se descargó la guía de instalación. Pega abajo tu enlace .apk (EAS Build o GitHub Release) para habilitar la descarga directa."
    );
  };

  return (
    <div className="space-y-6">
      {/* TARJETA DESTACADA: DESCARGAR APP MÓVIL ANDROID */}
      <div className="bento-card overflow-hidden border-[#dce7fb] bg-gradient-to-r from-[#2563eb] via-[#3b76f6] to-[#5d92fa] p-6 text-white shadow-[0_12px_32px_rgba(37,99,235,0.22)]">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/95 text-[#2563eb] shadow-sm">
              <Smartphone className="h-6 w-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-extrabold tracking-tight">
                  Descargar App Móvil (Android)
                </h2>
                <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-bold text-white">
                  Entotap Field v1.0
                </span>
              </div>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-blue-50/95">
                Instala la app en los teléfonos de los supervisores para registrar horas extras y turnos B2 12×12 en obra con sincronización automática vía webhook hacia este dashboard.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              onClick={handleDownloadMobileApp}
              className="h-10 rounded-full bg-white px-5 text-xs font-bold text-[#2563eb] shadow-md hover:bg-blue-50"
            >
              <Download className="h-4 w-4" />
              {mobileAppDownloadUrl.trim()
                ? "Descargar App Android (.apk)"
                : "Descargar Guía / Configurar APK"}
            </Button>
            <a
              href="https://play.google.com/store/apps/details?id=host.exp.exponent"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-white/35 bg-white/10 px-4 text-xs font-semibold text-white transition hover:bg-white/20"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Expo Go (Play Store)
            </a>
          </div>
        </div>

        {/* Campo para guardar el link directo del APK */}
        <div className="mt-5 grid gap-2 rounded-2xl bg-white/12 p-3.5 sm:grid-cols-[1fr_auto] sm:items-end">
          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-blue-50">
              URL de descarga directa (.apk de EAS Build o GitHub Release)
            </label>
            <Input
              value={mobileAppDownloadUrl}
              onChange={(e) => setMobileAppDownloadUrl(e.target.value)}
              placeholder="https://expo.dev/artifacts/eas/...apk  o  https://github.com/hector7178/.../releases/latest/download/entotap.apk"
              className="h-9 rounded-full border-white/30 bg-white/95 font-mono text-xs text-[#14213d] placeholder:text-slate-400"
            />
          </div>
          <Button
            onClick={handleSaveSettings}
            disabled={saving}
            className="h-9 rounded-full bg-[#14213d] px-4 text-xs font-bold text-white hover:bg-[#1e3a8a]"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? "Guardando..." : "Guardar enlace APK"}
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* ENDPOINT WEBHOOK PARA LA APP ANDROID */}
        <Card className="bento-card border-[#edf2fa] bg-white shadow-none">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base font-bold text-[#14213d]">
              <Webhook className="h-5 w-5 text-[#3b71f6]" />
              Webhook Bidireccional (App Android ↔ Vercel)
            </CardTitle>
            <CardDescription className="text-[#7c8ba6]">
              URL y clave configuradas por defecto en la app móvil para sincronizar directamente con Neon Postgres
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label>URL Webhook Entrante (POST & GET Sync)</Label>
              <div className="flex gap-2">
                <Input
                  readOnly
                  value={mobileWebhookUrl}
                  className="rounded-xl font-mono text-xs"
                />
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-full"
                  onClick={handleCopy}
                >
                  {copied ? (
                    <Check className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                  {copied ? "Copiado" : "Copiar"}
                </Button>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Webhook Secret (header x-webhook-secret)</Label>
              <Input
                value={webhookSecret}
                onChange={(e) => setWebhookSecret(e.target.value)}
                className="rounded-xl font-mono text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Webhook Saliente Personalizado (Opcional)</Label>
              <Input
                value={outboundWebhookUrl}
                onChange={(e) => setOutboundWebhookUrl(e.target.value)}
                placeholder="https://tu-servidor.com/webhook (opcional)"
                className="rounded-xl font-mono text-xs"
              />
              <p className="text-[11px] text-[#7c8ba6]">
                Si deseas reenviar los eventos de horas extras o nómina a otro sistema externo (ERP, Slack, Make, n8n), coloca su URL aquí.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                className="rounded-full"
                disabled={testing}
                onClick={handleTestWebhook}
              >
                <Send className="h-4 w-4" />
                {testing ? "Probando..." : "Probar Webhook"}
              </Button>
              <Button
                size="sm"
                className="rounded-full bg-[#3b71f6] px-4 text-white hover:bg-[#2563eb]"
                disabled={saving}
                onClick={handleSaveSettings}
              >
                <Save className="h-4 w-4" />
                {saving ? "Guardando..." : "Guardar Opciones"}
              </Button>
            </div>

            {testResult && (
              <div className="rounded-xl border border-[#dce7fb] bg-[#f4f8ff] p-3 text-xs font-medium text-[#1e3a8a]">
                {testResult}
              </div>
            )}
          </CardContent>
        </Card>

        {/* PARAMETROS DE TARIFAS Y TASA BCV */}
        <Card className="bento-card border-[#edf2fa] bg-white shadow-none">
          <CardHeader>
            <CardTitle className="text-base font-bold text-[#14213d]">
              Tasa BCV y Tarifario Operativo
            </CardTitle>
            <CardDescription className="text-[#7c8ba6]">
              Control centralizado para cálculos de nómina en Bs y facturación al cliente en USD
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label>Tasa BCV (Bs/$)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={tasaBcv}
                  onChange={(e) => setTasaBcv(e.target.value)}
                  className="rounded-xl font-mono"
                />
              </div>
              <div className="space-y-1">
                <Label>Téc. Extra ($/h)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={costoHoraExtraTec}
                  onChange={(e) => setCostoHoraExtraTec(e.target.value)}
                  className="rounded-xl font-mono"
                />
              </div>
              <div className="space-y-1">
                <Label>Téc. Feriado ($/día)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={costoDiaFeriadoTec}
                  onChange={(e) => setCostoDiaFeriadoTec(e.target.value)}
                  className="rounded-xl font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label>Cliente Base ($/h)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={tarifaClienteBase}
                  onChange={(e) => setTarifaClienteBase(e.target.value)}
                  className="rounded-xl font-mono"
                />
              </div>
              <div className="space-y-1">
                <Label>Cliente Diurno ($/h)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={tarifaClienteDiurno}
                  onChange={(e) => setTarifaClienteDiurno(e.target.value)}
                  className="rounded-xl font-mono"
                />
              </div>
              <div className="space-y-1">
                <Label>Cliente Noct/Fer ($/h)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={tarifaClienteNocturno}
                  onChange={(e) => setTarifaClienteNocturno(e.target.value)}
                  className="rounded-xl font-mono"
                />
              </div>
            </div>

            <div className="rounded-2xl bg-[#14213d] p-3.5 font-mono text-[11px] text-blue-100">
              <div className="mb-1 text-blue-300">
                // Ejemplo POST desde App Móvil Android
              </div>
              <pre className="overflow-x-auto whitespace-pre-wrap">{`POST ${mobileWebhookUrl}
Headers: { "Content-Type": "application/json", "x-webhook-secret": "${webhookSecret}" }
Body: {
  "action": "add_extra",
  "payload": {
    "empleadoNombre": "Edwin Cedeño",
    "fecha": "2027-01-01",
    "horasExtras": 3,
    "tipo": "Extendido Diurno",
    "razon": "Emergencia eléctrica en planta"
  }
}`}</pre>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* LOG DE EVENTOS WEBHOOK */}
      <Card className="bento-card border-[#edf2fa] bg-white shadow-none">
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base font-bold text-[#14213d]">
              Historial de Webhooks en Tiempo Real ({webhookEvents.length})
            </CardTitle>
            <CardDescription className="text-[#7c8ba6]">
              Auditoría de peticiones sincronizadas entre la App Android y Neon Postgres
            </CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="rounded-full"
            onClick={onRefresh}
          >
            <RefreshCw className="h-4 w-4" />
            Actualizar
          </Button>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-2xl border border-[#edf2fa]">
            <Table>
              <TableHeader>
                <TableRow className="bg-[#f6f9fe]">
                  <TableHead>Fecha / Hora</TableHead>
                  <TableHead>Dirección</TableHead>
                  <TableHead>Evento</TableHead>
                  <TableHead>Origen</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Payload</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {webhookEvents.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="py-8 text-center text-[#7c8ba6]">
                      Aún no se han recibido eventos webhook. Pulsa "Probar Webhook" o envía un registro desde tu app Android.
                    </TableCell>
                  </TableRow>
                ) : (
                  webhookEvents.map((ev) => (
                    <TableRow key={ev.id}>
                      <TableCell className="whitespace-nowrap font-mono text-xs text-[#5f6e8c]">
                        {new Date(ev.createdAt).toLocaleString()}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {ev.direction === "inbound" ? "Entrante" : "Saliente"}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-xs font-bold text-[#14213d]">
                        {ev.eventType}
                      </TableCell>
                      <TableCell className="text-xs text-[#5f6e8c]">{ev.source}</TableCell>
                      <TableCell>
                        <Badge
                          className={
                            ev.status === "ok"
                              ? "bg-[#eef4ff] text-[#2563eb] hover:bg-[#eef4ff]"
                              : "bg-red-50 text-red-700 hover:bg-red-50"
                          }
                        >
                          {ev.status.toUpperCase()}
                        </Badge>
                      </TableCell>
                      <TableCell className="max-w-md truncate font-mono text-[11px] text-[#7c8ba6]">
                        {ev.payloadJson}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
