"use client";

import { useState } from "react";
import {
  Check,
  Copy,
  RefreshCw,
  Save,
  Send,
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

  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const origin =
    typeof window !== "undefined" ? window.location.origin : "https://tu-dashboard.vercel.app";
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
        }),
      });
      if (res.ok) {
        setTestResult("Configuración y tarifas guardadas en Neon Postgres.");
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
      setTestResult(`Error de red: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        {/* ENDPOINT WEBHOOK PARA LA APP ANDROID */}
        <Card className="bento-card border-[#edf2fa] bg-white shadow-none">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base font-bold text-[#14213d]">
              <Webhook className="h-5 w-5 text-[#3b71f6]" />
              Webhook Bidireccional (App Móvil Expo ↔ Vercel)
            </CardTitle>
            <CardDescription>
              Pega esta URL y Token en la pestaña "Sheets / Webhook" de tu app Android para sincronizar directo con Neon Postgres
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label>URL Webhook Entrante (POST & GET Sync)</Label>
              <div className="flex gap-2">
                <Input readOnly value={mobileWebhookUrl} className="font-mono text-xs" />
                <Button variant="outline" size="sm" onClick={handleCopy}>
                  {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                  {copied ? "Copiado" : "Copiar"}
                </Button>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Webhook Secret (header x-webhook-secret o campo token)</Label>
              <Input
                value={webhookSecret}
                onChange={(e) => setWebhookSecret(e.target.value)}
                className="font-mono text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Webhook Saliente (Opcional · Google Apps Script espejo)</Label>
              <Input
                value={outboundWebhookUrl}
                onChange={(e) => setOutboundWebhookUrl(e.target.value)}
                placeholder="https://script.google.com/macros/s/.../exec"
                className="font-mono text-xs"
              />
              <p className="text-[11px] text-slate-500">
                Si dejas tu URL de Google Apps Script aquí, cada evento guardado en Postgres también se replica a tu Google Sheets automáticamente.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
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
                {saving ? "Guardando..." : "Guardar Todo"}
              </Button>
            </div>

            {testResult && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs font-medium text-slate-800">
                {testResult}
              </div>
            )}
          </CardContent>
        </Card>

        {/* PARAMETROS DE TARIFAS Y TASA BCV */}
        <Card className="bento-card border-[#edf2fa] bg-white shadow-none">
          <CardHeader>
            <CardTitle className="text-base font-bold text-slate-900">
              Tasa BCV y Tarifario (Excel Entotap)
            </CardTitle>
            <CardDescription>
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
                  className="font-mono"
                />
              </div>
              <div className="space-y-1">
                <Label>Téc. Extra ($/h)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={costoHoraExtraTec}
                  onChange={(e) => setCostoHoraExtraTec(e.target.value)}
                  className="font-mono"
                />
              </div>
              <div className="space-y-1">
                <Label>Téc. Feriado ($/día)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={costoDiaFeriadoTec}
                  onChange={(e) => setCostoDiaFeriadoTec(e.target.value)}
                  className="font-mono"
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
                  className="font-mono"
                />
              </div>
              <div className="space-y-1">
                <Label>Cliente Diurno ($/h)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={tarifaClienteDiurno}
                  onChange={(e) => setTarifaClienteDiurno(e.target.value)}
                  className="font-mono"
                />
              </div>
              <div className="space-y-1">
                <Label>Cliente Noct/Fer ($/h)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={tarifaClienteNocturno}
                  onChange={(e) => setTarifaClienteNocturno(e.target.value)}
                  className="font-mono"
                />
              </div>
            </div>

            <div className="rounded-xl bg-slate-950 p-3 font-mono text-[11px] text-slate-200">
              <div className="mb-1 text-orange-400">
                // Ejemplo POST desde App Expo o cURL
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
            <CardTitle className="text-base font-bold text-slate-900">
              Historial de Webhooks en Tiempo Real ({webhookEvents.length})
            </CardTitle>
            <CardDescription>
              Auditoría de peticiones recibidas desde la App Android y reenvíos salientes
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={onRefresh}>
            <RefreshCw className="h-4 w-4" />
            Actualizar
          </Button>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50">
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
                    <TableCell colSpan={6} className="py-8 text-center text-slate-500">
                      Aún no se han recibido eventos webhook. Pulsa "Probar Webhook" o envía un registro desde tu app Android.
                    </TableCell>
                  </TableRow>
                ) : (
                  webhookEvents.map((ev) => (
                    <TableRow key={ev.id}>
                      <TableCell className="whitespace-nowrap font-mono text-xs text-slate-600">
                        {new Date(ev.createdAt).toLocaleString()}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">
                          {ev.direction === "inbound" ? "Entrante" : "Saliente"}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-xs font-bold">
                        {ev.eventType}
                      </TableCell>
                      <TableCell className="text-xs text-slate-600">{ev.source}</TableCell>
                      <TableCell>
                        <Badge
                          className={
                            ev.status === "ok"
                              ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-50"
                              : "bg-red-50 text-red-700 hover:bg-red-50"
                          }
                        >
                          {ev.status.toUpperCase()}
                        </Badge>
                      </TableCell>
                      <TableCell className="max-w-md truncate font-mono text-[11px] text-slate-500">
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
