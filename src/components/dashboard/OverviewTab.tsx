"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowUpRight,
  Clock,
  DollarSign,
  FileSpreadsheet,
  TrendingUp,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatBs, formatUsd } from "@/lib/rates";
import type { DashboardKpis, SettingsData } from "@/types/dashboard";

interface OverviewTabProps {
  kpis: DashboardKpis;
  settings: SettingsData;
}

export function OverviewTab({ kpis, settings }: OverviewTabProps) {
  return (
    <div className="space-y-6">
      {/* KPI GRID */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="border-slate-200 bg-white">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Facturable Cliente
            </CardTitle>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <DollarSign className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="font-mono text-2xl font-bold text-slate-950">
              {formatUsd(kpis.totalFacturableUsd)}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Turnos {formatUsd(kpis.facturableTurnosUsd)} · Extras{" "}
              {formatUsd(kpis.facturableExtrasUsd)}
            </p>
          </CardContent>
        </Card>

        <Card className="border-slate-200 bg-white">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Ganancia Estimada
            </CardTitle>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <TrendingUp className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-2xl font-bold text-emerald-700">
                {formatUsd(kpis.gananciaNetaUsd)}
              </span>
              <Badge className="bg-emerald-50 text-emerald-700 hover:bg-emerald-50">
                {kpis.margenPct}%
              </Badge>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              IVA ({settings.ivaPct}%): {formatUsd(kpis.ivaUsd)} · ISLR (
              {settings.islrPct}%): {formatUsd(kpis.islrUsd)}
            </p>
          </CardContent>
        </Card>

        <Card className="border-slate-200 bg-white">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Horas Extras / Feriados
            </CardTitle>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-50 text-orange-600">
              <Clock className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-2xl font-bold text-slate-950">
                {kpis.totalHorasExtras} h
              </span>
              {kpis.pendingOvertimeCount > 0 && (
                <Badge className="bg-amber-50 text-amber-700 hover:bg-amber-50">
                  {kpis.pendingOvertimeCount} pendientes
                </Badge>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Pago a técnicos: {formatUsd(kpis.costoExtrasTecnicosUsd)}
            </p>
          </CardContent>
        </Card>

        <Card className="border-slate-200 bg-white">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Personal & Nómina BCV
            </CardTitle>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <Users className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="font-mono text-2xl font-bold text-slate-950">
              {kpis.activeEmployees} técnicos
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Tasa BCV: <strong className="font-mono">{settings.tasaBcv}</strong>{" "}
              · Pagado: {formatBs(kpis.totalNominaPagadaUsd * settings.tasaBcv)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* CHART + PURCHASE ORDERS */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="border-slate-200 bg-white lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base font-bold text-slate-900">
              Facturación vs. Costo por Técnico (USD)
            </CardTitle>
            <CardDescription>
              Reemplaza la matriz manual de CONTROL HH y DIC con cálculo exacto por hora real
            </CardDescription>
          </CardHeader>
          <CardContent>
            {kpis.byEmployee.length === 0 ? (
              <div className="flex h-64 items-center justify-center text-sm text-slate-500">
                Sin datos para graficar todavía.
              </div>
            ) : (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={kpis.byEmployee.slice(0, 12)}
                    margin={{ top: 8, right: 8, left: 0, bottom: 8 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis
                      dataKey="shortName"
                      tick={{ fontSize: 11, fill: "#475569" }}
                      interval={0}
                    />
                    <YAxis tick={{ fontSize: 11, fill: "#475569" }} />
                    <Tooltip
                      formatter={(val) => formatUsd(Number(val || 0))}
                      contentStyle={{
                        borderRadius: 10,
                        borderColor: "#E2E8F0",
                        fontSize: 12,
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar
                      dataKey="facturableUsd"
                      name="Facturable Cliente ($)"
                      fill="#2563EB"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="costoTecnicoUsd"
                      name="Costo Técnico ($)"
                      fill="#EA580C"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-slate-200 bg-white">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base font-bold text-slate-900">
              <FileSpreadsheet className="h-4 w-4 text-orange-600" />
              Órdenes de Compra (OC)
            </CardTitle>
            <CardDescription>
              Facturación agrupada por contrato y tarifa vigente
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {kpis.purchaseOrders.length === 0 ? (
              <p className="text-sm text-slate-500">
                No hay horas asignadas a órdenes de compra aún.
              </p>
            ) : (
              kpis.purchaseOrders.map((po) => (
                <div
                  key={po.code}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-3.5"
                >
                  <div className="flex items-center justify-between">
                    <Badge variant="outline" className="font-mono font-bold text-slate-900">
                      OC {po.code}
                    </Badge>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                      <ArrowUpRight className="h-3.5 w-3.5" />
                      {po.horas} HH
                    </span>
                  </div>
                  <div className="mt-2 font-mono text-xl font-bold text-slate-950">
                    {formatUsd(po.facturableUsd)}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {po.code === "4600076275"
                      ? "Guardias B2 12×12 Diurno / Nocturno"
                      : "Administrativa, Extendido, Sáb/Dom y Feriados"}
                  </p>
                </div>
              ))
            )}

            <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs space-y-1.5">
              <div className="font-semibold text-slate-800">
                Tarifario Activo (Excel Entotap)
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Base / Adm (Cliente)</span>
                <span className="font-mono font-semibold">${settings.tarifaClienteBase}/h</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>B2 Diurno / Extendido (Cliente)</span>
                <span className="font-mono font-semibold">${settings.tarifaClienteDiurno}/h</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>B2 Nocturno / FDS / Feriado</span>
                <span className="font-mono font-semibold">${settings.tarifaClienteNocturno}/h</span>
              </div>
              <div className="flex justify-between border-t border-slate-100 pt-1.5 text-orange-700">
                <span>Pago Técnico (Extra / Feriado)</span>
                <span className="font-mono font-semibold">
                  ${settings.costoHoraExtraTec}/h · ${settings.costoDiaFeriadoTec}/día
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
