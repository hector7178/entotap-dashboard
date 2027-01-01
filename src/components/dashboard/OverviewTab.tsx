"use client";

import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Calendar,
  Check,
  MoreHorizontal,
  QrCode,
  Sparkles,
  Wrench,
} from "lucide-react";
import { formatBs, formatUsd } from "@/lib/rates";
import type {
  DashboardKpis,
  EmployeeItem,
  OvertimeItem,
  SettingsData,
  WebhookEventItem,
} from "@/types/dashboard";

interface OverviewTabProps {
  kpis: DashboardKpis;
  settings: SettingsData;
  employees: EmployeeItem[];
  overtime: OvertimeItem[];
  webhookEvents: WebhookEventItem[];
  onNavigateTab: (tab: string) => void;
}

const AVATAR_TONES = [
  "bg-blue-100 text-blue-700",
  "bg-indigo-100 text-indigo-700",
  "bg-sky-100 text-sky-700",
  "bg-cyan-100 text-cyan-700",
  "bg-violet-100 text-violet-700",
];

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

export function OverviewTab({
  kpis,
  settings,
  employees,
  overtime,
  webhookEvents,
  onNavigateTab,
}: OverviewTabProps) {
  const [slideIdx, setSlideIdx] = useState(0);
  const [copiedWebhook, setCopiedWebhook] = useState(false);

  // Datos para Card 1: Curvas suaves de Horas Extras (Aprobadas vs Pendientes)
  const overtimeCurveData = useMemo(() => {
    const grouped = new Map<string, { label: string; aprobadas: number; pendientes: number }>();
    const sorted = [...overtime].sort((a, b) => a.fecha.localeCompare(b.fecha));
    for (const item of sorted) {
      const label = item.fecha.slice(5); // MM-DD
      const curr = grouped.get(label) || { label, aprobadas: 0, pendientes: 0 };
      if (item.estado === "Pendiente") {
        curr.pendientes += item.horas;
      } else {
        curr.aprobadas += item.horas;
      }
      grouped.set(label, curr);
    }
    const arr = Array.from(grouped.values());
    if (arr.length >= 3) return arr.slice(-6);
    // Fallback suave si hay pocos días
    return [
      { label: "Sem 1", aprobadas: 12, pendientes: 4 },
      { label: "Sem 2", aprobadas: 18, pendientes: 6 },
      { label: "Sem 3", aprobadas: Math.max(10, kpis.totalHorasExtras - kpis.pendingOvertimeCount * 3), pendientes: kpis.pendingOvertimeCount * 3 },
      { label: "Hoy", aprobadas: kpis.totalHorasExtras, pendientes: kpis.pendingOvertimeCount * 2 },
    ];
  }, [overtime, kpis.totalHorasExtras, kpis.pendingOvertimeCount]);

  // Datos para Card 2: Slides del Hero Azul
  const heroSlides = useMemo(
    () => [
      {
        pill: "Resumen Hoy",
        title: "Facturación y Ganancia",
        body: `Acumulado facturable de ${formatUsd(kpis.totalFacturableUsd)} con ganancia neta estimada de ${formatUsd(kpis.gananciaNetaUsd)} (${kpis.margenPct}% de margen) sobre ${kpis.totalHorasTurnos + kpis.totalHorasExtras} HH.`,
      },
      {
        pill: `BCV ${settings.tasaBcv}`,
        title: "Control de Nómina Activo",
        body: `Tasa BCV vigente en Bs. ${settings.tasaBcv}. Nómina pagada registrada: ${formatUsd(kpis.totalNominaPagadaUsd)} (${formatBs(kpis.totalNominaPagadaUsd * settings.tasaBcv)}).`,
      },
      {
        pill: "App Android",
        title: "Webhooks en Tiempo Real",
        body: `${webhookEvents.length} evento(s) registrados entre la app móvil Expo y Neon Postgres. Las horas extras de obra se reflejan aquí al instante.`,
      },
      {
        pill: "Órdenes OC",
        title: "Contratos 4600076275 / 4434",
        body: `Desglose automático por OC sin macros de color: B2 12×12 a $${settings.tarifaClienteDiurno}/$${settings.tarifaClienteNocturno} y Adm/Extendido con horas exactas.`,
      },
    ],
    [kpis, settings, webhookEvents.length]
  );

  // Datos para Card 3: Tendencia escalonada (Margen / Avance semanal)
  const trendData = useMemo(() => {
    const base = Math.max(40, Math.round(kpis.margenPct));
    return [
      { day: "Lun", val: Math.max(30, base - 24) },
      { day: "Mar", val: Math.max(38, base - 14) },
      { day: "Mié", val: Math.max(45, base - 8) },
      { day: "Jue", val: Math.max(52, base - 3) },
      { day: "Vie", val: base },
    ];
  }, [kpis.margenPct]);

  // Datos para Card 6 (Centro inferior): Facturación por Técnico con barras redondeadas
  const barChartData = useMemo(() => {
    return kpis.byEmployee.slice(0, 7).map((emp, idx) => ({
      name: emp.shortName,
      fullName: emp.nombre,
      facturable: emp.facturableUsd,
      costo: emp.costoTecnicoUsd,
      horas: emp.horasTurnos + emp.horasExtras,
      highlighted: idx === 1 || idx === 4 || emp.horasExtras > 0,
    }));
  }, [kpis.byEmployee]);

  const avgBilling = useMemo(() => {
    if (barChartData.length === 0) return 500;
    const sum = barChartData.reduce((a, b) => a + b.facturable, 0);
    return Math.round(sum / barChartData.length);
  }, [barChartData]);

  const approvedCount = overtime.filter((o) => o.estado !== "Pendiente").length;
  const pendingCount = overtime.filter((o) => o.estado === "Pendiente").length;

  const activeSlide = heroSlides[slideIdx] || heroSlides[0];

  const handleCopyWebhook = async () => {
    if (typeof window === "undefined") return;
    await navigator.clipboard.writeText(`${window.location.origin}/api/webhooks/mobile`);
    setCopiedWebhook(true);
    setTimeout(() => setCopiedWebhook(false), 2000);
  };

  return (
    <div className="space-y-5">
      {/* ==================== ROW 1: 4 BENTO CARDS ==================== */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
        {/* CARD 1: Horas Extras Pendientes (Dual smooth curve) */}
        <div className="bento-card flex flex-col justify-between p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-bold tracking-tight text-[#14213d]">
              Horas Extras Pendientes
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab("overtime")}
              className="rounded-full border border-[#dce7fb] bg-[#f7faff] px-3 py-1 text-xs font-semibold text-[#3b71f6] transition hover:bg-[#ebf2ff]"
            >
              Reporte
            </button>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[#1e3a8a] px-2.5 py-0.5 text-[11px] font-semibold text-white">
              {approvedCount} Aprobadas
            </span>
            <span className="rounded-full bg-[#edf4ff] px-2.5 py-0.5 text-[11px] font-semibold text-[#3b71f6]">
              {pendingCount} Pendientes
            </span>
          </div>

          <div className="mt-2 h-32 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={overtimeCurveData} margin={{ top: 8, right: 6, left: -26, bottom: 0 }}>
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: "#8b98b2" }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 10, fill: "#9aa6be" }}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: 14,
                    border: "none",
                    backgroundColor: "#1e3a8a",
                    color: "#fff",
                    fontSize: 11,
                    padding: "6px 10px",
                  }}
                  itemStyle={{ color: "#e0ecff" }}
                  labelStyle={{ color: "#93c5fd", fontWeight: 700 }}
                />
                <Line
                  type="monotone"
                  dataKey="aprobadas"
                  name="Aprobadas (h)"
                  stroke="#1e3a8a"
                  strokeWidth={2.2}
                  dot={false}
                  activeDot={{ r: 4, fill: "#3b71f6", stroke: "#fff", strokeWidth: 2 }}
                />
                <Line
                  type="monotone"
                  dataKey="pendientes"
                  name="Pendientes (h)"
                  stroke="#93c5fd"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* CARD 2: Featured Royal Blue Gradient Card */}
        <div className="relative flex flex-col justify-between overflow-hidden rounded-[24px] bg-gradient-to-b from-[#2563eb] via-[#3b76f6] to-[#5d92fa] p-5 text-white shadow-[0_12px_32px_rgba(37,99,235,0.28)]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-[#2563eb] shadow-sm">
              <Sparkles className="h-5 w-5" />
            </div>
            <span className="rounded-full bg-white px-3.5 py-1 text-xs font-bold text-[#2563eb] shadow-sm">
              {activeSlide.pill}
            </span>
          </div>

          <div className="my-4">
            <h3 className="text-lg font-bold leading-snug tracking-tight">
              {activeSlide.title}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-blue-50/95">
              {activeSlide.body}
            </p>
          </div>

          {/* 4 interactive progress indicators like reference */}
          <div className="flex items-center gap-2 pt-1">
            {heroSlides.map((_, idx) => (
              <button
                key={idx}
                type="button"
                aria-label={`Ver destacado ${idx + 1}`}
                onClick={() => setSlideIdx(idx)}
                className={`h-1.5 flex-1 rounded-full transition-all ${
                  idx === slideIdx ? "bg-white" : "bg-white/35 hover:bg-white/55"
                }`}
              />
            ))}
          </div>
        </div>

        {/* CARD 3: Margen & Tendencia (Stepped blue area chart) */}
        <div className="bento-card flex flex-col justify-between p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-bold tracking-tight text-[#14213d]">
              Margen Operativo
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab("payroll")}
              className="flex h-7 w-7 items-center justify-center rounded-full border border-[#edf2fa] text-[#8b98b2] hover:bg-[#f4f7fc] hover:text-[#14213d]"
              title="Ver nómina y márgenes"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="font-mono text-3xl font-extrabold tracking-tight text-[#14213d]">
              {kpis.margenPct}%
            </span>
            <span className="rounded-full bg-[#edf4ff] px-2.5 py-0.5 font-mono text-xs font-bold text-[#3b71f6]">
              +{formatUsd(kpis.gananciaNetaUsd)}
            </span>
          </div>

          <div className="mt-2 h-28 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{ top: 8, right: 4, left: 4, bottom: 0 }}>
                <defs>
                  <linearGradient id="marginAreaFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b71f6" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#3b71f6" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <XAxis
                  dataKey="day"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 11, fill: "#8b98b2" }}
                />
                <Tooltip
                  formatter={(v) => [`${v}%`, "Margen"]}
                  contentStyle={{
                    borderRadius: 12,
                    border: "none",
                    backgroundColor: "#1e3a8a",
                    color: "#fff",
                    fontSize: 11,
                  }}
                />
                <Area
                  type="stepAfter"
                  dataKey="val"
                  stroke="#2563eb"
                  strokeWidth={2}
                  fill="url(#marginAreaFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* CARD 4: Avance por Orden de Compra (like Checkup progress) */}
        <div className="bento-card flex flex-col justify-between p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-bold tracking-tight text-[#14213d]">
              Órdenes de Compra
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab("shifts")}
              className="flex h-7 w-7 items-center justify-center rounded-full border border-[#edf2fa] text-[#8b98b2] hover:bg-[#f4f7fc] hover:text-[#14213d]"
              title="Ver turnos por OC"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4 flex flex-1 flex-col justify-center space-y-5">
            {(kpis.purchaseOrders.length > 0
              ? kpis.purchaseOrders
              : [
                  { code: "4600076275", horas: 0, facturableUsd: 0 },
                  { code: "4600074434", horas: 0, facturableUsd: 0 },
                ]
            )
              .slice(0, 2)
              .map((po, idx) => {
                const maxTarget = po.code === "4600076275" ? 1200 : 600;
                const pct = Math.min(100, Math.max(12, Math.round((po.horas / maxTarget) * 100)));
                return (
                  <div key={po.code} className="flex items-center gap-3.5">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#eef4ff] text-[#3b71f6]">
                      <Calendar className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-xs font-bold text-[#14213d]">
                          OC {po.code}
                        </span>
                        <span className="font-mono text-xs font-bold text-[#3b71f6]">
                          {formatUsd(po.facturableUsd)}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#7c8ba6]">
                        {po.horas} HH · {idx === 0 ? "Guardias B2 12×12" : "Adm / Extras / FDS"}
                      </div>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#edf2fa]">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#2563eb] to-[#60a5fa] transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      </div>

      {/* ==================== ROW 2: 3 ASYMMETRIC BENTO CARDS ==================== */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* LEFT (3 cols): Información Operativa (like Medical Information) */}
        <div className="bento-card flex flex-col justify-between p-5 lg:col-span-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-bold tracking-tight text-[#14213d]">
              Información Operativa
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab("webhooks")}
              className="rounded-full border border-[#dce7fb] bg-[#f7faff] px-3 py-1 text-xs font-semibold text-[#3b71f6] transition hover:bg-[#ebf2ff]"
            >
              Ajustes
            </button>
          </div>

          {/* Mini Profile + Webhook QR button */}
          <div className="mt-4 flex items-center justify-between gap-3 border-b border-[#f0f4fa] pb-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#2563eb] to-[#60a5fa] text-white shadow-sm">
                <Wrench className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-bold text-[#14213d]">
                  {settings.companyName}
                </div>
                <div className="text-xs text-[#7c8ba6]">
                  {kpis.activeEmployees} técnicos activos
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={handleCopyWebhook}
              title="Copiar URL Webhook App Móvil"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#e3ecfb] bg-[#f7faff] text-[#1e3a8a] transition hover:bg-[#e8f0fe]"
            >
              {copiedWebhook ? (
                <Check className="h-5 w-5 text-emerald-600" />
              ) : (
                <QrCode className="h-5 w-5" />
              )}
            </button>
          </div>

          {/* 2x2 Operational Metadata Grid */}
          <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-4 text-xs">
            <div>
              <div className="text-[#8b98b2]">Tasa BCV</div>
              <div className="mt-1 font-mono text-sm font-bold text-[#14213d]">
                Bs. {settings.tasaBcv}
              </div>
            </div>
            <div>
              <div className="text-[#8b98b2]">Pago Extra Téc.</div>
              <div className="mt-1 font-mono text-sm font-bold text-[#14213d]">
                ${settings.costoHoraExtraTec}/h · ${settings.costoDiaFeriadoTec}
              </div>
            </div>
            <div>
              <div className="text-[#8b98b2]">Tarifas Cliente</div>
              <div className="mt-1 font-mono text-sm font-bold text-[#14213d]">
                ${settings.tarifaClienteDiurno} / ${settings.tarifaClienteNocturno}
              </div>
            </div>
            <div>
              <div className="text-[#8b98b2]">IVA / ISLR</div>
              <div className="mt-1 font-mono text-sm font-bold text-[#14213d]">
                {settings.ivaPct}% · {settings.islrPct}%
              </div>
            </div>
          </div>
        </div>

        {/* CENTER (6 cols): Facturación por Técnico (like Patient health report) */}
        <div className="bento-card flex flex-col justify-between p-5 lg:col-span-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-bold tracking-tight text-[#14213d]">
                Reporte de Facturación por Técnico
              </h2>
              <p className="text-xs text-[#8b98b2]">
                Total facturable: <strong className="font-mono text-[#14213d]">{formatUsd(kpis.totalFacturableUsd)}</strong> · Horas turno: <strong className="font-mono text-[#14213d]">{kpis.totalHorasTurnos}h</strong>
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="hidden items-center gap-3 text-xs text-[#6b7a99] sm:flex">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full border border-[#cbd5e1] bg-[#f1f5fb]" />
                  Base
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#3b71f6]" />
                  Con Extras / Destacado
                </span>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab("payroll")}
                className="rounded-full border border-[#dce7fb] bg-[#f7faff] px-3 py-1 text-xs font-semibold text-[#3b71f6] transition hover:bg-[#ebf2ff]"
              >
                Ver Detalles
              </button>
            </div>
          </div>

          <div className="mt-4 h-60 w-full">
            {barChartData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-[#8b98b2]">
                Aún no hay técnicos o turnos registrados.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={barChartData}
                  margin={{ top: 16, right: 8, left: -16, bottom: 0 }}
                  barCategoryGap="22%"
                >
                  <defs>
                    <linearGradient id="cobaltPillBar" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#2563eb" stopOpacity={1} />
                      <stop offset="100%" stopColor="#7aa5fb" stopOpacity={0.85} />
                    </linearGradient>
                  </defs>
                  <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 12, fill: "#6b7a99", fontWeight: 500 }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fontSize: 11, fill: "#9aa6be" }}
                    tickFormatter={(v) => `$${v}`}
                  />
                  <ReferenceLine
                    y={avgBilling}
                    stroke="#60a5fa"
                    strokeDasharray="5 5"
                    strokeWidth={1.5}
                  />
                  <Tooltip
                    cursor={{ fill: "rgba(59, 113, 246, 0.05)", radius: 12 }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const d = payload[0].payload as (typeof barChartData)[number];
                      return (
                        <div className="rounded-2xl bg-[#1e3a8a] px-3.5 py-2.5 text-xs text-white shadow-xl">
                          <div className="font-bold text-blue-100">{d.fullName}</div>
                          <div className="mt-1 flex items-center gap-1.5">
                            <span className="h-2 w-2 rounded-full bg-blue-400" />
                            <span>Facturable:</span>
                            <strong className="font-mono">{formatUsd(d.facturable)}</strong>
                          </div>
                          <div className="mt-0.5 flex items-center gap-1.5 text-blue-200">
                            <span className="h-2 w-2 rounded-full bg-sky-300" />
                            <span>Costo técnico:</span>
                            <strong className="font-mono">{formatUsd(d.costo)}</strong>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="facturable" radius={[14, 14, 8, 8]} maxBarSize={46}>
                    {barChartData.map((entry, idx) => (
                      <Cell
                        key={entry.name + idx}
                        fill={entry.highlighted ? "url(#cobaltPillBar)" : "#f3f6fc"}
                        stroke={entry.highlighted ? "#2563eb" : "#dbe4f3"}
                        strokeWidth={entry.highlighted ? 0 : 1}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* RIGHT (3 cols): Personal Destacado (like My Doctor) */}
        <div className="bento-card flex flex-col justify-between p-5 lg:col-span-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-bold tracking-tight text-[#14213d]">
              Mi Equipo
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab("employees")}
              className="rounded-full border border-[#dce7fb] bg-[#f7faff] px-3 py-1 text-xs font-semibold text-[#3b71f6] transition hover:bg-[#ebf2ff]"
            >
              Ver Todos
            </button>
          </div>

          <div className="mt-4 flex flex-1 flex-col justify-center divide-y divide-[#f2f5fb]">
            {employees.slice(0, 4).map((emp, idx) => {
              const stat = kpis.byEmployee.find((b) => b.id === emp.id);
              return (
                <div
                  key={emp.id}
                  className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                        AVATAR_TONES[idx % AVATAR_TONES.length]
                      }`}
                    >
                      {getInitials(emp.nombre)}
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-[#14213d]">
                        {emp.nombre}
                      </div>
                      <div className="truncate text-xs text-[#8b98b2]">
                        {emp.cargo} · {emp.grupo}
                      </div>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-[#eef4ff] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#3b71f6]">
                    {stat ? `${stat.horasExtras}h` : `$${emp.salarioSemanal}`}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
