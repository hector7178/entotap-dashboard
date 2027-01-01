"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Banknote,
  CalendarDays,
  Clock,
  Database,
  LayoutDashboard,
  Plus,
  RefreshCw,
  Users,
  Webhook,
  Wrench,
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { OVERTIME_TYPES } from "@/lib/rates";
import type { DashboardResponse } from "@/types/dashboard";
import { EmployeesTab } from "./EmployeesTab";
import { OverviewTab } from "./OverviewTab";
import { OvertimeTab } from "./OvertimeTab";
import { PayrollTab } from "./PayrollTab";
import { ShiftsTab } from "./ShiftsTab";
import { WebhooksTab } from "./WebhooksTab";

export function EntotapDashboard() {
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [activeTab, setActiveTab] = useState("overview");

  // Quick Overtime Modal
  const [extraModalOpen, setExtraModalOpen] = useState(false);
  const [savingExtra, setSavingExtra] = useState(false);
  const [extraEmpId, setExtraEmpId] = useState("");
  const [extraFecha, setExtraFecha] = useState("");
  const [extraHoraInicio, setExtraHoraInicio] = useState("19:00");
  const [extraHoraFin, setExtraHoraFin] = useState("22:00");
  const [extraHoras, setExtraHoras] = useState("3");
  const [extraTipo, setExtraTipo] = useState<string>("Extendido Diurno");
  const [extraRazon, setExtraRazon] = useState("");

  useEffect(() => {
    setExtraFecha(new Date().toISOString().slice(0, 10));
  }, []);

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      const json = (await res.json()) as DashboardResponse;
      setData(json);
      if (json.employees?.[0] && !extraEmpId) {
        setExtraEmpId(String(json.employees[0].id));
      }
    } finally {
      setLoading(false);
    }
  }, [extraEmpId]);

  useEffect(() => {
    void fetchDashboard();
  }, [fetchDashboard]);

  const handleSeedEntotap = async () => {
    setSeeding(true);
    try {
      await fetch("/api/setup", { method: "POST" });
      await fetchDashboard();
    } finally {
      setSeeding(false);
    }
  };

  const handleCreateExtra = async () => {
    const empId = Number(extraEmpId || data?.employees?.[0]?.id);
    if (!empId || !extraRazon.trim()) return;
    setSavingExtra(true);
    try {
      const res = await fetch("/api/overtime", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: empId,
          fecha: extraFecha,
          horaInicio: extraHoraInicio,
          horaFin: extraHoraFin,
          horas: Number(extraHoras || 3),
          tipo: extraTipo,
          razon: extraRazon.trim(),
          estado: "Pendiente",
        }),
      });
      if (res.ok) {
        setExtraModalOpen(false);
        setExtraRazon("");
        await fetchDashboard();
      }
    } finally {
      setSavingExtra(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* TOP BAR */}
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-950 text-white print:hidden">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-600 text-white shadow-sm">
              <Wrench className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-extrabold tracking-tight sm:text-lg">
                  {data?.settings?.companyName || "Entotap Control HH"}
                </h1>
                <Badge className="bg-slate-800 text-orange-300 hover:bg-slate-800">
                  Neon Postgres
                </Badge>
              </div>
              <p className="text-xs text-slate-400">
                Horas Hombre · Turnos B2 12×12 · Horas Extras · Nómina BCV · Webhooks App
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {data?.settings && (
              <div className="hidden items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs sm:flex">
                <span className="text-slate-400">BCV:</span>
                <span className="font-mono font-bold text-emerald-400">
                  Bs. {data.settings.tasaBcv}
                </span>
              </div>
            )}
            <Button
              variant="outline"
              size="sm"
              className="border-slate-700 bg-slate-900 text-slate-100 hover:bg-slate-800 hover:text-white"
              onClick={fetchDashboard}
              disabled={loading}
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              Actualizar
            </Button>
            {data?.dbConfigured && (
              <Button
                size="sm"
                className="bg-orange-600 text-white hover:bg-orange-700"
                onClick={() => {
                  if (!extraEmpId && data.employees[0]) {
                    setExtraEmpId(String(data.employees[0].id));
                  }
                  setExtraModalOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                Horas Extras
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* MAIN CONTENT */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {loading && !data ? (
          <div className="flex h-64 items-center justify-center text-sm text-slate-500">
            Cargando datos desde Neon PostgreSQL...
          </div>
        ) : data && !data.dbConfigured ? (
          <Card className="mx-auto max-w-xl border-amber-200 bg-amber-50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-amber-950">
                <Database className="h-5 w-5 text-amber-700" />
                Base de Datos Neon Postgres pendiente de conectar
              </CardTitle>
              <CardDescription className="text-amber-800">
                No se detectó la variable de entorno <code className="font-mono">DATABASE_URL</code>.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-amber-900">
              <p>
                Conecta una base de datos gratuita de <strong>Neon Postgres</strong> desde{" "}
                <strong>Vercel → Storage → Create Database → Neon</strong> (o ejecuta{" "}
                <code className="font-mono">vercel integration add neon</code>) y vuelve a desplegar.
              </p>
              <p>
                Al detectar <code className="font-mono">DATABASE_URL</code>, el sistema creará automáticamente las 6 tablas relacionales y podrás cargar tus 15 técnicos de Entotap con un clic.
              </p>
            </CardContent>
          </Card>
        ) : data?.error ? (
          <Card className="border-red-200 bg-red-50">
            <CardHeader>
              <CardTitle className="text-red-900">Error al consultar PostgreSQL</CardTitle>
              <CardDescription className="font-mono text-xs text-red-700">
                {data.error}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="outline" onClick={fetchDashboard}>
                Reintentar
              </Button>
            </CardContent>
          </Card>
        ) : data && data.settings && data.kpis ? (
          <div className="space-y-6">
            {/* BANNER DE CARGA INICIAL ENTOTAP */}
            {data.employees.length === 0 && (
              <Card className="border-orange-200 bg-orange-50">
                <CardContent className="flex flex-col items-start justify-between gap-4 py-5 sm:flex-row sm:items-center">
                  <div>
                    <h2 className="text-base font-bold text-orange-950">
                      ¡Base de datos Neon Postgres conectada y lista!
                    </h2>
                    <p className="mt-1 text-sm text-orange-900">
                      Carga automáticamente los <strong>15 técnicos reales de tu Excel de Entotap</strong> (Edwin Cedeño, Elio Monge, Silvio Alarcón, Luis Guevara, Alfonso, etc.), sus tarifas, guardias B2 12×12 y recibos SEM50.
                    </p>
                  </div>
                  <Button
                    className="bg-orange-600 text-white hover:bg-orange-700"
                    disabled={seeding}
                    onClick={handleSeedEntotap}
                  >
                    <Database className="h-4 w-4" />
                    {seeding ? "Cargando datos..." : "Cargar Datos de Entotap (Excel)"}
                  </Button>
                </CardContent>
              </Card>
            )}

            <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-5">
              <TabsList className="flex h-auto flex-wrap justify-start gap-1 bg-slate-200/70 p-1">
                <TabsTrigger value="overview" className="gap-1.5">
                  <LayoutDashboard className="h-4 w-4" />
                  Resumen & OC
                </TabsTrigger>
                <TabsTrigger value="overtime" className="gap-1.5">
                  <Clock className="h-4 w-4" />
                  Horas Extras ({data.overtime.length})
                </TabsTrigger>
                <TabsTrigger value="shifts" className="gap-1.5">
                  <CalendarDays className="h-4 w-4" />
                  Turnos 12×12 ({data.shifts.length})
                </TabsTrigger>
                <TabsTrigger value="payroll" className="gap-1.5">
                  <Banknote className="h-4 w-4" />
                  Nómina & Recibos
                </TabsTrigger>
                <TabsTrigger value="employees" className="gap-1.5">
                  <Users className="h-4 w-4" />
                  Personal ({data.employees.length})
                </TabsTrigger>
                <TabsTrigger value="webhooks" className="gap-1.5">
                  <Webhook className="h-4 w-4" />
                  Webhooks & BCV
                </TabsTrigger>
              </TabsList>

              <TabsContent value="overview">
                <OverviewTab kpis={data.kpis} settings={data.settings} />
              </TabsContent>

              <TabsContent value="overtime">
                <OvertimeTab
                  overtime={data.overtime}
                  employees={data.employees}
                  onOpenNew={() => setExtraModalOpen(true)}
                  onRefresh={fetchDashboard}
                />
              </TabsContent>

              <TabsContent value="shifts">
                <ShiftsTab
                  shifts={data.shifts}
                  employees={data.employees}
                  onRefresh={fetchDashboard}
                />
              </TabsContent>

              <TabsContent value="payroll">
                <PayrollTab
                  payroll={data.payroll}
                  employees={data.employees}
                  overtime={data.overtime}
                  settings={data.settings}
                  onRefresh={fetchDashboard}
                />
              </TabsContent>

              <TabsContent value="employees">
                <EmployeesTab
                  employees={data.employees}
                  onRefresh={fetchDashboard}
                />
              </TabsContent>

              <TabsContent value="webhooks">
                <WebhooksTab
                  settings={data.settings}
                  webhookEvents={data.webhookEvents}
                  onRefresh={fetchDashboard}
                />
              </TabsContent>
            </Tabs>
          </div>
        ) : null}
      </main>

      {/* DIALOG GLOBAL REGISTRAR HORAS EXTRAS */}
      <Dialog open={extraModalOpen} onOpenChange={setExtraModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Registrar Horas Extras / Feriado</DialogTitle>
            <DialogDescription>
              Calcula automáticamente pago al técnico, monto facturable al cliente y Orden de Compra.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <div className="space-y-1">
              <Label>Técnico</Label>
              <Select
                value={extraEmpId}
                onValueChange={(v) => v && setExtraEmpId(v)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Selecciona técnico" />
                </SelectTrigger>
                <SelectContent>
                  {data?.employees
                    .filter((e) => e.activo)
                    .map((e) => (
                      <SelectItem key={e.id} value={String(e.id)}>
                        {e.nombre} ({e.cargo})
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label>Tipo</Label>
                <Select
                  value={extraTipo}
                  onValueChange={(v) => {
                    if (!v) return;
                    setExtraTipo(v);
                    if (v === "Sáb/Dom" || v === "Feriado") {
                      setExtraHoras("8");
                      setExtraHoraInicio("08:00");
                      setExtraHoraFin("16:00");
                    }
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {OVERTIME_TYPES.map((t) => (
                      <SelectItem key={t} value={t}>
                        {t}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Horas Exactas</Label>
                <Input
                  type="number"
                  step="0.5"
                  value={extraHoras}
                  onChange={(e) => setExtraHoras(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <Label>Fecha</Label>
                <Input
                  type="date"
                  value={extraFecha}
                  onChange={(e) => setExtraFecha(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Inicio</Label>
                <Input
                  value={extraHoraInicio}
                  onChange={(e) => setExtraHoraInicio(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Fin</Label>
                <Input
                  value={extraHoraFin}
                  onChange={(e) => setExtraHoraFin(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label>Razón / Motivo de la extensión</Label>
              <Textarea
                rows={3}
                value={extraRazon}
                onChange={(e) => setExtraRazon(e.target.value)}
                placeholder="Ej. Reparación de tablero eléctrico en bomba #2 tras parada imprevista..."
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setExtraModalOpen(false)}>
              Cancelar
            </Button>
            <Button
              disabled={savingExtra || !extraRazon.trim()}
              className="bg-orange-600 text-white hover:bg-orange-700"
              onClick={handleCreateExtra}
            >
              {savingExtra ? "Guardando..." : "Guardar en Postgres"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
