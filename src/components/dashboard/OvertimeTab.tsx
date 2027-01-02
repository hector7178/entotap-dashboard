"use client";

import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Download,
  Plus,
  Smartphone,
  Trash2,
  Globe,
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatUsd } from "@/lib/rates";
import type { EmployeeItem, OvertimeItem } from "@/types/dashboard";

interface OvertimeTabProps {
  overtime: OvertimeItem[];
  employees: EmployeeItem[];
  onOpenNew: () => void;
  onRefresh: () => Promise<void>;
}

export function OvertimeTab({
  overtime,
  employees,
  onOpenNew,
  onRefresh,
}: OvertimeTabProps) {
  const [empFilter, setEmpFilter] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [busyId, setBusyId] = useState<number | null>(null);

  const filtered = useMemo(() => {
    return overtime.filter((row) => {
      if (empFilter !== "ALL" && String(row.employeeId) !== empFilter) return false;
      if (statusFilter !== "ALL" && row.estado !== statusFilter) return false;
      return true;
    });
  }, [overtime, empFilter, statusFilter]);

  const totals = useMemo(() => {
    return filtered.reduce(
      (acc, r) => ({
        horas: acc.horas + r.horas,
        tec: acc.tec + r.montoTecnicoUsd,
        cli: acc.cli + r.montoFacturableUsd,
      }),
      { horas: 0, tec: 0, cli: 0 }
    );
  }, [filtered]);

  const handleStatusChange = async (id: number, estado: "Pendiente" | "Aprobado" | "Pagado") => {
    setBusyId(id);
    try {
      await fetch(`/api/overtime/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ estado }),
      });
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm("¿Eliminar este registro de horas extras?")) return;
    setBusyId(id);
    try {
      await fetch(`/api/overtime/${id}`, { method: "DELETE" });
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      "ID",
      "Fecha",
      "HoraInicio",
      "HoraFin",
      "Tecnico",
      "Tipo",
      "Horas",
      "Razon",
      "OC",
      "PagoTecnicoUSD",
      "FacturableClienteUSD",
      "Estado",
      "Origen",
    ];
    const rows = filtered.map((r) => [
      r.id,
      r.fecha,
      r.horaInicio,
      r.horaFin,
      `"${r.empleadoNombre}"`,
      `"${r.tipo}"`,
      r.horas,
      `"${r.razon.replace(/"/g, '""')}"`,
      r.ordenCompra,
      r.montoTecnicoUsd,
      r.montoFacturableUsd,
      r.estado,
      r.source,
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `horas_extras_entotap_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Card className="bento-card border-[#edf2fa] bg-white shadow-none">
      <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="text-lg font-bold text-[#14213d]">
            Registro de Horas Extras, Sáb/Dom y Feriados
          </CardTitle>
          <CardDescription className="text-[#7c8ba6]">
            Reemplaza el conteo manual por colores (contarcolorfreddy) con horas exactas y sincronización desde la app Android
          </CardDescription>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" className="rounded-full" onClick={handleExportCsv}>
            <Download className="h-4 w-4" />
            Exportar CSV
          </Button>
          <Button
            size="sm"
            className="rounded-full bg-[#3b71f6] px-4 text-white hover:bg-[#2563eb]"
            onClick={onOpenNew}
          >
            <Plus className="h-4 w-4" />
            Registrar Horas Extras
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* FILTROS Y RESUMEN */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={empFilter}
              onValueChange={(v) => v && setEmpFilter(v)}
            >
              <SelectTrigger className="w-48 rounded-full bg-white">
                <span className="truncate text-xs font-semibold text-[#14213d]">
                  {empFilter === "ALL"
                    ? "Todos los técnicos"
                    : employees.find((e) => String(e.id) === empFilter)?.nombre ?? "Técnico"}
                </span>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Todos los técnicos</SelectItem>
                {employees.map((e) => (
                  <SelectItem key={e.id} value={String(e.id)}>
                    {e.nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={statusFilter}
              onValueChange={(v) => v && setStatusFilter(v)}
            >
              <SelectTrigger className="w-40 rounded-full bg-white">
                <span className="truncate text-xs font-semibold text-[#14213d]">
                  {statusFilter === "ALL" ? "Todos los estados" : statusFilter}
                </span>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Todos los estados</SelectItem>
                <SelectItem value="Pendiente">Pendiente</SelectItem>
                <SelectItem value="Aprobado">Aprobado</SelectItem>
                <SelectItem value="Pagado">Pagado</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs">
            <div>
              <span className="text-slate-500">Total Horas: </span>
              <strong className="font-mono text-slate-950">{totals.horas} h</strong>
            </div>
            <div>
              <span className="text-slate-500">Técnicos: </span>
              <strong className="font-mono text-orange-700">{formatUsd(totals.tec)}</strong>
            </div>
            <div>
              <span className="text-slate-500">Facturable: </span>
              <strong className="font-mono text-blue-700">{formatUsd(totals.cli)}</strong>
            </div>
          </div>
        </div>

        {/* TABLA */}
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50">
                <TableHead>Fecha / Hora</TableHead>
                <TableHead>Técnico</TableHead>
                <TableHead>Tipo / OC</TableHead>
                <TableHead className="text-right">Horas</TableHead>
                <TableHead>Razón / Incidencia</TableHead>
                <TableHead className="text-right">Pago Téc.</TableHead>
                <TableHead className="text-right">Facturable</TableHead>
                <TableHead>Origen</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={10} className="py-10 text-center text-slate-500">
                    No hay registros de horas extras para los filtros seleccionados.
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="whitespace-nowrap">
                      <div className="font-mono text-xs font-semibold text-slate-900">
                        {row.fecha}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {row.horaInicio && row.horaFin
                          ? `${row.horaInicio}–${row.horaFin}`
                          : row.horaRegistro || "--:--"}
                      </div>
                    </TableCell>
                    <TableCell className="font-semibold text-slate-900">
                      {row.empleadoNombre}
                    </TableCell>
                    <TableCell>
                      <div className="text-xs font-medium text-slate-800">{row.tipo}</div>
                      <div className="font-mono text-[11px] text-slate-500">
                        OC {row.ordenCompra}
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-mono font-bold text-orange-700">
                      +{row.horas}h
                    </TableCell>
                    <TableCell className="max-w-xs text-xs text-slate-600">
                      {row.razon}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs font-semibold text-slate-800">
                      {formatUsd(row.montoTecnicoUsd)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs font-semibold text-blue-700">
                      {formatUsd(row.montoFacturableUsd)}
                    </TableCell>
                    <TableCell>
                      {row.source === "mobile" ? (
                        <Badge className="gap-1 bg-indigo-50 text-indigo-700 hover:bg-indigo-50">
                          <Smartphone className="h-3 w-3" />
                          App
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="gap-1 text-slate-600">
                          <Globe className="h-3 w-3" />
                          Web
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge
                        className={
                          row.estado === "Pagado"
                            ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-50"
                            : row.estado === "Aprobado"
                            ? "bg-blue-50 text-blue-700 hover:bg-blue-50"
                            : "bg-amber-50 text-amber-700 hover:bg-amber-50"
                        }
                      >
                        {row.estado}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        {row.estado === "Pendiente" && (
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            disabled={busyId === row.id}
                            title="Aprobar horas extras"
                            onClick={() => handleStatusChange(row.id, "Aprobado")}
                          >
                            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                          </Button>
                        )}
                        {row.estado === "Aprobado" && (
                          <Button
                            size="xs"
                            variant="outline"
                            disabled={busyId === row.id}
                            onClick={() => handleStatusChange(row.id, "Pagado")}
                          >
                            Pagado
                          </Button>
                        )}
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          disabled={busyId === row.id}
                          title="Eliminar"
                          onClick={() => handleDelete(row.id)}
                        >
                          <Trash2 className="h-4 w-4 text-slate-400 hover:text-red-600" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
