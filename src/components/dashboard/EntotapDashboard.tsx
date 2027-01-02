"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Bell,
  CalendarDays,
  ChevronDown,
  Database,
  Download,
  LayoutGrid,
  Plus,
  RefreshCw,
  Search,
  Settings,
  SlidersHorizontal,
  Webhook,
} from "lucide-react";
import { Button } from "@/components/ui/button";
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
import { Textarea } from "@/components/ui/textarea";
import { OVERTIME_TYPES } from "@/lib/rates";
import type { DashboardResponse } from "@/types/dashboard";
import { EmployeesTab } from "./EmployeesTab";
import { NotificationsModal } from "./NotificationsModal";
import { OverviewTab } from "./OverviewTab";
import { OvertimeTab } from "./OvertimeTab";
import { PayrollTab } from "./PayrollTab";
import { ShiftsTab } from "./ShiftsTab";
import { WebhooksTab } from "./WebhooksTab";

const NAV_ITEMS = [
  { id: "overview", label: "Dashboard" },
  { id: "overtime", label: "Horas Extras" },
  { id: "shifts", label: "Turnos" },
  { id: "payroll", label: "Nómina" },
  { id: "employees", label: "Personal" },
  { id: "webhooks", label: "Opciones" },
] as const;

export function EntotapDashboard() {
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [activeTab, setActiveTab] = useState<string>("overview");
  const [greeting, setGreeting] = useState("Buenos días");
  const [periodLabel, setPeriodLabel] = useState<"Mensual" | "Quincenal" | "Semanal">("Mensual");
  const [searchOpen, setSearchOpen] = useState(false);
  const [quickSearch, setQuickSearch] = useState("");
  const [notificationsOpen, setNotificationsOpen] = useState(false);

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
    const now = new Date();
    setExtraFecha(now.toISOString().slice(0, 10));
    const h = now.getHours();
    if (h >= 19 || h < 5) setGreeting("Buenas noches");
    else if (h >= 12) setGreeting("Buenas tardes");
    else setGreeting("Buenos días");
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

  const handleDownloadQuickCsv = () => {
    if (!data?.overtime) return;
    const headers = [
      "Fecha",
      "Tecnico",
      "Tipo",
      "Horas",
      "Razon",
      "OC",
      "PagoTecnicoUSD",
      "FacturableUSD",
      "Estado",
    ];
    const rows = data.overtime.map((r) => [
      r.fecha,
      `"${r.empleadoNombre}"`,
      `"${r.tipo}"`,
      r.horas,
      `"${r.razon.replace(/"/g, '""')}"`,
      r.ordenCompra,
      r.montoTecnicoUsd,
      r.montoFacturableUsd,
      r.estado,
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `entotap_control_hh_${extraFecha || "export"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const cyclePeriod = () => {
    setPeriodLabel((prev) =>
      prev === "Mensual" ? "Quincenal" : prev === "Quincenal" ? "Semanal" : "Mensual"
    );
  };

  const unreadNotificationsCount = data?.unreadNotificationsCount ?? 0;

  const handleMarkAllNotificationsRead = async () => {
    await fetch("/api/notifications/read", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    await fetchDashboard();
  };

  return (
    <div className="min-h-screen bg-[#eaeff7] px-2.5 py-3 sm:px-5 sm:py-5 lg:px-8 lg:py-6">
      {/* MAIN ROUNDED APP STAGE (Youcare aesthetic) */}
      <div className="mx-auto max-w-[1380px] overflow-hidden rounded-[26px] border border-white/80 bg-[#f6f9fe] shadow-[0_24px_70px_rgba(30,58,138,0.08)] sm:rounded-[34px]">
        {/* TOP WHITE HEADER BAR */}
        <header className="border-b border-[#edf2fa] bg-white px-4 py-3.5 sm:px-7 print:hidden">
          <div className="flex items-center justify-between gap-3">
            {/* Brand Logo (Geometric cobalt cluster like Youcare) */}
            <button
              type="button"
              onClick={() => setActiveTab("overview")}
              className="flex items-center gap-2.5 text-left"
            >
              <span className="grid grid-cols-3 gap-0.5 rounded-xl bg-[#eef4ff] p-2">
                <span className="h-1.5 w-1.5 rounded-full bg-[#3b71f6]" />
                <span className="h-1.5 w-1.5 rounded-full bg-[#93c5fd]" />
                <span className="h-1.5 w-1.5 rounded-full bg-[#3b71f6]" />
                <span className="h-1.5 w-1.5 rounded-full bg-[#60a5fa]" />
                <span className="h-1.5 w-1.5 rounded-full bg-[#2563eb]" />
                <span className="h-1.5 w-1.5 rounded-full bg-[#60a5fa]" />
                <span className="h-1.5 w-1.5 rounded-full bg-[#3b71f6]" />
                <span className="h-1.5 w-1.5 rounded-full bg-[#93c5fd]" />
                <span className="h-1.5 w-1.5 rounded-full bg-[#3b71f6]" />
              </span>
              <div>
                <span className="block text-[17px] font-extrabold tracking-tight text-[#14213d]">
                  Entotap
                </span>
                <span className="hidden text-[10px] font-semibold tracking-wide text-[#8b98b2] sm:block">
                  CONTROL HH
                </span>
              </div>
            </button>

            {/* Desktop Center Pill Nav */}
            <nav className="hidden items-center gap-1 rounded-full bg-[#f6f9fe] p-1 lg:flex">
              {NAV_ITEMS.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`rounded-full px-4 py-2 text-xs font-semibold transition-all ${
                      isActive
                        ? "bg-[#3b71f6] text-white shadow-[0_6px_16px_rgba(59,113,246,0.32)]"
                        : "text-[#5f6e8c] hover:bg-white hover:text-[#14213d]"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>

            {/* Right Utility Icons + User Avatar */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab("webhooks")}
                title="Configuración BCV y Webhooks"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[#edf2fa] bg-white text-[#5f6e8c] transition hover:border-[#dce7fb] hover:bg-[#f4f8ff] hover:text-[#3b71f6]"
              >
                <Settings className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => setNotificationsOpen(true)}
                title="Notificaciones y trazabilidad de eventos"
                className="relative flex h-9 w-9 items-center justify-center rounded-full border border-[#edf2fa] bg-white text-[#5f6e8c] transition hover:border-[#dce7fb] hover:bg-[#f4f8ff] hover:text-[#3b71f6]"
              >
                <Bell className="h-4 w-4" />
                {unreadNotificationsCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#3b71f6] px-1 font-mono text-[10px] font-bold text-white ring-2 ring-white">
                    {unreadNotificationsCount > 99 ? "99+" : unreadNotificationsCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("employees")}
                title="Perfil Supervisor Entotap"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-[#2563eb] to-[#60a5fa] text-xs font-bold text-white shadow-sm ring-2 ring-[#e8f0fe]"
              >
                EN
              </button>
            </div>
          </div>

          {/* Mobile / Tablet Scrollable Pill Navigation */}
          <nav className="no-scrollbar mt-3 flex items-center gap-1.5 overflow-x-auto pb-0.5 lg:hidden">
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                    isActive
                      ? "bg-[#3b71f6] text-white shadow-sm"
                      : "bg-[#f4f7fc] text-[#5f6e8c] hover:text-[#14213d]"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        </header>

        {/* BODY CONTAINER */}
        <main className="px-4 py-5 sm:px-7 sm:py-6">
          {/* GREETING & PRIMARY CTA ROW */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between print:hidden">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-[#2b5fe0] sm:text-[28px]">
                {greeting},{" "}
                <span className="font-semibold text-[#5b87f7]">Entotap!</span>
              </h1>
            </div>

            {data?.dbConfigured && (
              <Button
                onClick={() => {
                  if (!extraEmpId && data.employees[0]) {
                    setExtraEmpId(String(data.employees[0].id));
                  }
                  setExtraModalOpen(true);
                }}
                className="h-10 w-full rounded-full bg-[#3b71f6] px-5 text-xs font-semibold text-white shadow-[0_8px_20px_rgba(59,113,246,0.3)] hover:bg-[#2563eb] sm:w-auto"
              >
                <Plus className="h-4 w-4" />
                Registrar Extras
              </Button>
            )}
          </div>

          {/* FLOATING PILL FILTER / UTILITY BAR (Exact reference row) */}
          <div className="mt-4 mb-6 flex flex-wrap items-center justify-between gap-2.5 print:hidden">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab("overtime")}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#edf2fa] bg-white px-3.5 py-2 text-xs font-semibold text-[#475569] shadow-[0_2px_10px_rgba(30,58,138,0.03)] transition hover:border-[#dce7fb] hover:text-[#2563eb]"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-[#6b7a99]" />
                Filtrar
              </button>

              <button
                type="button"
                onClick={cyclePeriod}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#edf2fa] bg-white px-3.5 py-2 text-xs font-semibold text-[#475569] shadow-[0_2px_10px_rgba(30,58,138,0.03)] transition hover:border-[#dce7fb] hover:text-[#2563eb]"
              >
                <CalendarDays className="h-3.5 w-3.5 text-[#6b7a99]" />
                {periodLabel}
                <ChevronDown className="h-3.5 w-3.5 text-[#8b98b2]" />
              </button>

              <button
                type="button"
                onClick={handleDownloadQuickCsv}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#edf2fa] bg-white px-3.5 py-2 text-xs font-semibold text-[#475569] shadow-[0_2px_10px_rgba(30,58,138,0.03)] transition hover:border-[#dce7fb] hover:text-[#2563eb]"
              >
                <Download className="h-3.5 w-3.5 text-[#6b7a99]" />
                Descargar CSV
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {searchOpen ? (
                <div className="flex items-center gap-1.5 rounded-full border border-[#dce7fb] bg-white px-3 py-1">
                  <Search className="h-3.5 w-3.5 text-[#3b71f6]" />
                  <input
                    value={quickSearch}
                    onChange={(e) => {
                      setQuickSearch(e.target.value);
                      if (activeTab === "overview") setActiveTab("employees");
                    }}
                    placeholder="Buscar técnico..."
                    className="w-32 bg-transparent text-xs text-[#14213d] outline-none sm:w-44"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setQuickSearch("");
                      setSearchOpen(false);
                    }}
                    className="text-[11px] font-semibold text-[#8b98b2] hover:text-[#14213d]"
                  >
                    ×
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setSearchOpen(true)}
                  title="Buscar técnico"
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-[#edf2fa] bg-white text-[#475569] shadow-[0_2px_10px_rgba(30,58,138,0.03)] transition hover:border-[#dce7fb] hover:text-[#2563eb]"
                >
                  <Search className="h-4 w-4" />
                </button>
              )}

              {data?.settings && (
                <button
                  type="button"
                  onClick={() => setActiveTab("webhooks")}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#edf2fa] bg-white px-3.5 py-2 text-xs font-semibold text-[#475569] shadow-[0_2px_10px_rgba(30,58,138,0.03)] transition hover:border-[#dce7fb] hover:text-[#2563eb]"
                >
                  <Webhook className="h-3.5 w-3.5 text-[#3b71f6]" />
                  BCV: <span className="font-mono font-bold text-[#14213d]">Bs. {data.settings.tasaBcv}</span>
                </button>
              )}

              <button
                type="button"
                onClick={fetchDashboard}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#edf2fa] bg-white px-3.5 py-2 text-xs font-semibold text-[#475569] shadow-[0_2px_10px_rgba(30,58,138,0.03)] transition hover:border-[#dce7fb] hover:text-[#2563eb]"
              >
                <RefreshCw className={`h-3.5 w-3.5 text-[#6b7a99] ${loading ? "animate-spin" : ""}`} />
                <span className="hidden sm:inline">Sincronizar</span>
              </button>
            </div>
          </div>

          {/* CONTENT STATES */}
          {loading && !data ? (
            <div className="bento-card flex h-72 items-center justify-center text-sm font-medium text-[#7c8ba6]">
              Cargando datos desde Neon PostgreSQL...
            </div>
          ) : data && !data.dbConfigured ? (
            <div className="bento-card mx-auto max-w-xl p-6 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#eef4ff] text-[#3b71f6]">
                <Database className="h-6 w-6" />
              </div>
              <h2 className="mt-3 text-lg font-bold text-[#14213d]">
                Conecta Neon Postgres en Vercel Storage
              </h2>
              <p className="mt-1.5 text-sm text-[#6b7a99]">
                No se detectó la variable <code className="font-mono">DATABASE_URL</code>. Agrega Neon Postgres desde Vercel → Storage y vuelve a desplegar.
              </p>
            </div>
          ) : data?.error ? (
            <div className="bento-card p-6">
              <h2 className="font-bold text-red-700">Error de conexión con PostgreSQL</h2>
              <p className="mt-1 font-mono text-xs text-red-600">{data.error}</p>
              <Button variant="outline" className="mt-4 rounded-full" onClick={fetchDashboard}>
                Reintentar
              </Button>
            </div>
          ) : data && data.settings && data.kpis ? (
            <div className="space-y-5">
              {data.employees.length === 0 && (
                <div className="bento-card flex flex-col items-start justify-between gap-4 border-[#dce7fb] bg-[#f4f8ff] p-5 sm:flex-row sm:items-center">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#3b71f6] text-white">
                      <LayoutGrid className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="text-sm font-bold text-[#14213d]">
                        Base de datos Neon lista — carga tu equipo de Entotap
                      </h2>
                      <p className="mt-0.5 text-xs text-[#6b7a99]">
                        Importa automáticamente tus 15 técnicos, tarifas BCV, turnos B2 12×12 y recibos SEM50.
                      </p>
                    </div>
                  </div>
                  <Button
                    className="rounded-full bg-[#3b71f6] px-5 text-xs text-white hover:bg-[#2563eb]"
                    disabled={seeding}
                    onClick={handleSeedEntotap}
                  >
                    {seeding ? "Cargando..." : "Cargar Datos Entotap"}
                  </Button>
                </div>
              )}

              {activeTab === "overview" && (
                <OverviewTab
                  kpis={data.kpis}
                  settings={data.settings}
                  employees={data.employees}
                  overtime={data.overtime}
                  webhookEvents={data.webhookEvents}
                  onNavigateTab={setActiveTab}
                />
              )}

              {activeTab === "overtime" && (
                <OvertimeTab
                  overtime={data.overtime}
                  employees={data.employees}
                  onOpenNew={() => setExtraModalOpen(true)}
                  onRefresh={fetchDashboard}
                />
              )}

              {activeTab === "shifts" && (
                <ShiftsTab
                  shifts={data.shifts}
                  employees={data.employees}
                  onRefresh={fetchDashboard}
                />
              )}

              {activeTab === "payroll" && (
                <PayrollTab
                  payroll={data.payroll}
                  employees={data.employees}
                  overtime={data.overtime}
                  settings={data.settings}
                  onRefresh={fetchDashboard}
                />
              )}

              {activeTab === "employees" && (
                <EmployeesTab
                  employees={
                    quickSearch.trim()
                      ? data.employees.filter(
                          (e) =>
                            e.nombre.toLowerCase().includes(quickSearch.toLowerCase()) ||
                            e.cargo.toLowerCase().includes(quickSearch.toLowerCase()) ||
                            e.grupo.toLowerCase().includes(quickSearch.toLowerCase())
                        )
                      : data.employees
                  }
                  onRefresh={fetchDashboard}
                />
              )}

              {activeTab === "webhooks" && (
                <WebhooksTab
                  settings={data.settings}
                  webhookEvents={data.webhookEvents}
                  onRefresh={fetchDashboard}
                />
              )}
            </div>
          ) : null}
        </main>
      </div>

      {/* MODAL NOTIFICACIONES Y TRAZABILIDAD */}
      <NotificationsModal
        open={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
        logs={data?.activityLogs ?? []}
        unreadCount={unreadNotificationsCount}
        onMarkAllRead={handleMarkAllNotificationsRead}
      />

      {/* DIALOG GLOBAL REGISTRAR HORAS EXTRAS */}
      <Dialog open={extraModalOpen} onOpenChange={setExtraModalOpen}>
        <DialogContent className="rounded-3xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-[#14213d]">Registrar Horas Extras</DialogTitle>
            <DialogDescription>
              Calcula automáticamente pago al técnico, monto facturable y Orden de Compra.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <div className="space-y-1">
              <Label>Técnico</Label>
              <Select
                value={extraEmpId}
                onValueChange={(v) => v && setExtraEmpId(v)}
              >
                <SelectTrigger className="w-full rounded-xl">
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
                  <SelectTrigger className="w-full rounded-xl">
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
                  className="rounded-xl"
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
                  className="rounded-xl"
                  value={extraFecha}
                  onChange={(e) => setExtraFecha(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Inicio</Label>
                <Input
                  className="rounded-xl"
                  value={extraHoraInicio}
                  onChange={(e) => setExtraHoraInicio(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Fin</Label>
                <Input
                  className="rounded-xl"
                  value={extraHoraFin}
                  onChange={(e) => setExtraHoraFin(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label>Razón / Motivo</Label>
              <Textarea
                rows={3}
                className="rounded-xl"
                value={extraRazon}
                onChange={(e) => setExtraRazon(e.target.value)}
                placeholder="Ej. Reparación eléctrica urgente en bomba principal..."
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              className="rounded-full"
              onClick={() => setExtraModalOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              disabled={savingExtra || !extraRazon.trim()}
              className="rounded-full bg-[#3b71f6] px-5 text-white hover:bg-[#2563eb]"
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
