"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  X,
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EMPLOYEE_GROUPS, formatUsd, SHIFT_TYPES } from "@/lib/rates";
import type { EmployeeItem, ShiftItem } from "@/types/dashboard";

interface ShiftsTabProps {
  shifts: ShiftItem[];
  employees: EmployeeItem[];
  onRefresh: () => Promise<void>;
}

const WEEKDAYS_SHORT = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const MONTHS_ES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

function pad2(n: number) {
  return n < 10 ? `0${n}` : `${n}`;
}

function toISO(d: Date) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function parseISO(iso: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return new Date(2026, 11, 14, 12, 0, 0);
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0);
}

function addDays(iso: string, delta: number) {
  const d = parseISO(iso);
  d.setDate(d.getDate() + delta);
  return toISO(d);
}

function getMondayOf(iso: string) {
  const d = parseISO(iso);
  const dow = d.getDay(); // 0=Sun..6=Sat
  const diff = dow === 0 ? -6 : 1 - dow;
  d.setDate(d.getDate() + diff);
  return toISO(d);
}

function getShiftVisual(tipoTurno: string) {
  const l = tipoTurno.toLowerCase();
  if (l.includes("noct")) {
    return {
      short: "B2 Noct.",
      pill: "bg-indigo-50 text-indigo-700 border-indigo-200",
      dot: "bg-indigo-600",
    };
  }
  if (l.includes("diurn") || l.includes("b2")) {
    return {
      short: "B2 Diurno",
      pill: "bg-amber-50 text-amber-800 border-amber-200",
      dot: "bg-amber-500",
    };
  }
  if (l.includes("sáb") || l.includes("sab") || l.includes("feriad")) {
    return {
      short: l.includes("feriad") ? "Feriado" : "Sáb/Dom",
      pill: "bg-violet-50 text-violet-700 border-violet-200",
      dot: "bg-violet-600",
    };
  }
  if (l.includes("descans")) {
    return {
      short: "Descanso",
      pill: "bg-slate-100 text-slate-600 border-slate-200",
      dot: "bg-slate-400",
    };
  }
  return {
    short: "Adm 8h",
    pill: "bg-[#eef4ff] text-[#2563eb] border-[#dce7fb]",
    dot: "bg-[#3b71f6]",
  };
}

export function ShiftsTab({ shifts, employees, onRefresh }: ShiftsTabProps) {
  const [groupFilter, setGroupFilter] = useState("ALL");
  const [calendarMode, setCalendarMode] = useState<"week" | "month">("week");
  const [anchorDate, setAnchorDate] = useState<string>("");
  const [selectedDateFilter, setSelectedDateFilter] = useState<string | null>(null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [employeeId, setEmployeeId] = useState<string>(
    employees[0] ? String(employees[0].id) : ""
  );
  const [fecha, setFecha] = useState<string>("");
  const [tipoTurno, setTipoTurno] = useState<string>("B2 12x12 Diurno");
  const [horaInicio, setHoraInicio] = useState("07:00");
  const [horaFin, setHoraFin] = useState("19:00");
  const [horas, setHoras] = useState("12");
  const [notas, setNotas] = useState("");

  useEffect(() => {
    const latestShiftDate = shifts[0]?.fecha;
    const today = toISO(new Date());
    setFecha(today);
    setAnchorDate((prev) => prev || latestShiftDate || today);
  }, [shifts]);

  const activeEmployees = useMemo(() => {
    const list = employees.filter((e) => e.activo);
    if (groupFilter === "ALL") return list;
    return list.filter((e) => e.grupo === groupFilter);
  }, [employees, groupFilter]);

  const filteredShifts = useMemo(() => {
    return shifts.filter((s) => {
      if (groupFilter !== "ALL" && s.empleadoGrupo !== groupFilter) return false;
      if (selectedDateFilter && s.fecha !== selectedDateFilter) return false;
      return true;
    });
  }, [shifts, groupFilter, selectedDateFilter]);

  // Mapa rápido: `${employeeId}_${fecha}` -> ShiftItem
  const shiftByEmpDate = useMemo(() => {
    const map = new Map<string, ShiftItem>();
    for (const s of shifts) {
      map.set(`${s.employeeId}_${s.fecha}`, s);
    }
    return map;
  }, [shifts]);

  // Mapa rápido para vista mensual: `fecha` -> ShiftItem[]
  const shiftsByDate = useMemo(() => {
    const map = new Map<string, ShiftItem[]>();
    for (const s of shifts) {
      if (groupFilter !== "ALL" && s.empleadoGrupo !== groupFilter) continue;
      const arr = map.get(s.fecha) || [];
      arr.push(s);
      map.set(s.fecha, arr);
    }
    return map;
  }, [shifts, groupFilter]);

  const safeAnchor = anchorDate || "2026-12-14";

  // 7 días de la semana activa (Lun - Dom)
  const weekDays = useMemo(() => {
    const mon = getMondayOf(safeAnchor);
    return Array.from({ length: 7 }, (_, i) => {
      const iso = addDays(mon, i);
      const d = parseISO(iso);
      return {
        iso,
        dayName: WEEKDAYS_SHORT[i],
        dayNum: d.getDate(),
        monthShort: MONTHS_ES[d.getMonth()].slice(0, 3),
      };
    });
  }, [safeAnchor]);

  // Grilla del mes activo (Lun - Dom)
  const monthGrid = useMemo(() => {
    const d = parseISO(safeAnchor);
    const year = d.getFullYear();
    const month = d.getMonth();
    const firstOfMonth = new Date(year, month, 1, 12, 0, 0);
    const firstDow = firstOfMonth.getDay(); // 0=Sun..6=Sat
    const leading = firstDow === 0 ? 6 : firstDow - 1;
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: Array<{ iso: string; dayNum: number; inMonth: boolean }> = [];
    for (let i = leading - 1; i >= 0; i--) {
      const prev = new Date(year, month, -i, 12, 0, 0);
      cells.push({ iso: toISO(prev), dayNum: prev.getDate(), inMonth: false });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const cur = new Date(year, month, day, 12, 0, 0);
      cells.push({ iso: toISO(cur), dayNum: day, inMonth: true });
    }
    while (cells.length % 7 !== 0) {
      const nextDay = cells.length - (leading + daysInMonth) + 1;
      const nxt = new Date(year, month + 1, nextDay, 12, 0, 0);
      cells.push({ iso: toISO(nxt), dayNum: nxt.getDate(), inMonth: false });
    }
    return {
      title: `${MONTHS_ES[month]} ${year}`,
      cells,
    };
  }, [safeAnchor]);

  const handleSelectShiftType = (val: string) => {
    setTipoTurno(val);
    if (val === "B2 12x12 Diurno") {
      setHoraInicio("07:00");
      setHoraFin("19:00");
      setHoras("12");
    } else if (val === "B2 12x12 Nocturno") {
      setHoraInicio("19:00");
      setHoraFin("07:00");
      setHoras("12");
    } else if (val === "Administrativo 8h") {
      setHoraInicio("07:30");
      setHoraFin("15:30");
      setHoras("8");
    } else if (val === "Sábado/Domingo 8h" || val === "Feriado") {
      setHoraInicio("08:00");
      setHoraFin("16:00");
      setHoras("8");
    } else {
      setHoraInicio("--:--");
      setHoraFin("--:--");
      setHoras("0");
    }
  };

  const openAssignDialog = (presetEmpId?: number, presetDate?: string) => {
    const emp =
      (presetEmpId ? employees.find((e) => e.id === presetEmpId) : employees[0]) ||
      null;
    if (emp) {
      setEmployeeId(String(emp.id));
      handleSelectShiftType(emp.turnoHabitual || "B2 12x12 Diurno");
    }
    if (presetDate) {
      setFecha(presetDate);
    }
    setDialogOpen(true);
  };

  const handleCreate = async () => {
    const empId = Number(employeeId || employees[0]?.id);
    if (!empId) return;
    setSaving(true);
    try {
      const res = await fetch("/api/shifts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: empId,
          fecha,
          tipoTurno,
          horaInicio,
          horaFin,
          horas: Number(horas || 0),
          estado: "Programado",
          notas,
        }),
      });
      if (res.ok) {
        setDialogOpen(false);
        setNotas("");
        await onRefresh();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm("¿Eliminar este turno?")) return;
    await fetch(`/api/shifts/${id}`, { method: "DELETE" });
    await onRefresh();
  };

  const handlePrevPeriod = () => {
    if (calendarMode === "week") {
      setAnchorDate(addDays(safeAnchor, -7));
    } else {
      const d = parseISO(safeAnchor);
      d.setMonth(d.getMonth() - 1);
      d.setDate(1);
      setAnchorDate(toISO(d));
    }
  };

  const handleNextPeriod = () => {
    if (calendarMode === "week") {
      setAnchorDate(addDays(safeAnchor, 7));
    } else {
      const d = parseISO(safeAnchor);
      d.setMonth(d.getMonth() + 1);
      d.setDate(1);
      setAnchorDate(toISO(d));
    }
  };

  return (
    <div className="space-y-5">
      {/* ==================== 1. CALENDARIO VISUAL DE TURNOS ==================== */}
      <Card className="bento-card border-[#edf2fa] bg-white shadow-none">
        <CardHeader className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg font-bold text-[#14213d]">
              <CalendarDays className="h-5 w-5 text-[#3b71f6]" />
              Calendario de Turnos por Trabajador
            </CardTitle>
            <CardDescription className="text-[#7c8ba6]">
              Visualiza cada técnico en su turno asignado. Haz clic en cualquier celda vacía para asignar un turno al instante.
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Switcher Semanal / Mensual */}
            <div className="inline-flex rounded-full bg-[#f4f7fc] p-1">
              <button
                type="button"
                onClick={() => setCalendarMode("week")}
                className={`rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                  calendarMode === "week"
                    ? "bg-[#3b71f6] text-white shadow-xs"
                    : "text-[#5f6e8c] hover:text-[#14213d]"
                }`}
              >
                Semana por Técnico
              </button>
              <button
                type="button"
                onClick={() => setCalendarMode("month")}
                className={`rounded-full px-3.5 py-1 text-xs font-semibold transition ${
                  calendarMode === "month"
                    ? "bg-[#3b71f6] text-white shadow-xs"
                    : "text-[#5f6e8c] hover:text-[#14213d]"
                }`}
              >
                Mes Completo
              </button>
            </div>

            <Select
              value={groupFilter}
              onValueChange={(v) => v && setGroupFilter(v)}
            >
              <SelectTrigger className="w-44 rounded-full bg-white">
                <span className="truncate text-xs font-semibold text-[#14213d]">
                  {groupFilter === "ALL" ? "Todos los grupos" : groupFilter}
                </span>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Todos los grupos</SelectItem>
                {EMPLOYEE_GROUPS.map((g) => (
                  <SelectItem key={g} value={g}>
                    {g}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Button
              size="sm"
              className="rounded-full bg-[#3b71f6] px-4 text-white hover:bg-[#2563eb]"
              onClick={() => openAssignDialog()}
            >
              <Plus className="h-4 w-4" />
              Asignar Turno
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Navegación del período + Leyenda */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#edf2fa] bg-[#f7faff] px-3.5 py-2.5">
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="icon-sm"
                className="rounded-full bg-white"
                onClick={handlePrevPeriod}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <div className="min-w-[175px] text-center text-xs font-bold text-[#14213d] sm:text-sm">
                {calendarMode === "week"
                  ? `${weekDays[0].dayNum} ${weekDays[0].monthShort} – ${weekDays[6].dayNum} ${weekDays[6].monthShort}`
                  : monthGrid.title}
              </div>
              <Button
                variant="outline"
                size="icon-sm"
                className="rounded-full bg-white"
                onClick={handleNextPeriod}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
              <button
                type="button"
                onClick={() => {
                  const target = shifts[0]?.fecha || toISO(new Date());
                  setAnchorDate(target);
                }}
                className="rounded-full border border-[#dce7fb] bg-white px-3 py-1 text-[11px] font-semibold text-[#3b71f6] hover:bg-[#eef4ff]"
              >
                Últimos turnos
              </button>
            </div>

            {/* Leyenda de colores */}
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-amber-800">
                <span className="h-2 w-2 rounded-full bg-amber-500" />
                B2 Diurno
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-indigo-700">
                <span className="h-2 w-2 rounded-full bg-indigo-600" />
                B2 Nocturno
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#eef4ff] px-2.5 py-0.5 text-[#2563eb]">
                <span className="h-2 w-2 rounded-full bg-[#3b71f6]" />
                Adm 8h
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-50 px-2.5 py-0.5 text-violet-700">
                <span className="h-2 w-2 rounded-full bg-violet-600" />
                Sáb/Dom · Feriado
              </span>
            </div>
          </div>

          {/* MODO 1: MATRIZ SEMANAL POR TRABAJADOR */}
          {calendarMode === "week" ? (
            <div className="overflow-x-auto rounded-2xl border border-[#edf2fa]">
              <table className="w-full min-w-[780px] border-collapse text-xs">
                <thead>
                  <tr className="bg-[#f6f9fe]">
                    <th className="sticky left-0 z-10 w-48 border-b border-r border-[#edf2fa] bg-[#f6f9fe] px-3.5 py-2.5 text-left font-bold text-[#14213d]">
                      Trabajador
                    </th>
                    {weekDays.map((day) => {
                      const isSelected = selectedDateFilter === day.iso;
                      return (
                        <th
                          key={day.iso}
                          className="border-b border-[#edf2fa] px-2 py-2 text-center"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedDateFilter(isSelected ? null : day.iso)
                            }
                            className={`mx-auto flex flex-col items-center rounded-xl px-2.5 py-1 transition ${
                              isSelected
                                ? "bg-[#3b71f6] text-white"
                                : "text-[#14213d] hover:bg-[#eef4ff]"
                            }`}
                          >
                            <span
                              className={`text-[10px] font-semibold ${
                                isSelected ? "text-blue-100" : "text-[#8b98b2]"
                              }`}
                            >
                              {day.dayName}
                            </span>
                            <span className="font-mono text-xs font-extrabold">
                              {day.dayNum} {day.monthShort}
                            </span>
                          </button>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f0f4fa]">
                  {activeEmployees.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-10 text-center text-[#7c8ba6]">
                        No hay técnicos activos en este grupo.
                      </td>
                    </tr>
                  ) : (
                    activeEmployees.map((emp) => (
                      <tr key={emp.id} className="hover:bg-[#fafcff]">
                        <td className="sticky left-0 z-10 border-r border-[#edf2fa] bg-white px-3.5 py-2.5">
                          <div className="font-bold text-[#14213d]">{emp.nombre}</div>
                          <div className="text-[10px] text-[#8b98b2]">
                            {emp.grupo} · {emp.cargo}
                          </div>
                        </td>
                        {weekDays.map((day) => {
                          const s = shiftByEmpDate.get(`${emp.id}_${day.iso}`);
                          if (!s) {
                            return (
                              <td key={day.iso} className="p-1.5 text-center">
                                <button
                                  type="button"
                                  onClick={() => openAssignDialog(emp.id, day.iso)}
                                  title={`Asignar turno a ${emp.nombre} el ${day.iso}`}
                                  className="flex h-11 w-full items-center justify-center rounded-xl border border-dashed border-transparent text-[#cbd5e1] transition hover:border-[#3b71f6]/40 hover:bg-[#eef4ff]/60 hover:text-[#3b71f6]"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                </button>
                              </td>
                            );
                          }
                          const vis = getShiftVisual(s.tipoTurno);
                          return (
                            <td key={day.iso} className="p-1.5">
                              <button
                                type="button"
                                onClick={() => setSelectedDateFilter(day.iso)}
                                className={`flex w-full flex-col items-center justify-center rounded-xl border px-1.5 py-1.5 text-center transition hover:opacity-90 ${vis.pill}`}
                              >
                                <span className="text-[11px] font-bold leading-tight">
                                  {vis.short}
                                </span>
                                <span className="mt-0.5 font-mono text-[10px] opacity-80">
                                  {s.horaInicio}–{s.horaFin}
                                </span>
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            /* MODO 2: CALENDARIO MENSUAL */
            <div className="overflow-x-auto">
              <div className="min-w-[680px]">
                <div className="grid grid-cols-7 gap-1.5 pb-2 text-center text-[11px] font-bold text-[#7c8ba6]">
                  {WEEKDAYS_SHORT.map((d) => (
                    <div key={d}>{d}</div>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-1.5">
                  {monthGrid.cells.map((cell) => {
                    const dayItems = shiftsByDate.get(cell.iso) || [];
                    const isSelected = selectedDateFilter === cell.iso;
                    return (
                      <div
                        key={cell.iso}
                        onClick={() =>
                          setSelectedDateFilter(isSelected ? null : cell.iso)
                        }
                        className={`min-h-[96px] cursor-pointer rounded-2xl border p-2 transition ${
                          isSelected
                            ? "border-[#3b71f6] bg-[#eef4ff]/60 ring-2 ring-[#3b71f6]/20"
                            : cell.inMonth
                            ? "border-[#edf2fa] bg-white hover:border-[#dce7fb]"
                            : "border-transparent bg-[#f7fafe] opacity-55"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className={`font-mono text-xs font-bold ${
                              isSelected ? "text-[#2563eb]" : "text-[#14213d]"
                            }`}
                          >
                            {cell.dayNum}
                          </span>
                          {dayItems.length > 0 && (
                            <span className="rounded-full bg-[#eef4ff] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#3b71f6]">
                              {dayItems.length}
                            </span>
                          )}
                        </div>
                        <div className="mt-1.5 space-y-1">
                          {dayItems.slice(0, 3).map((s) => {
                            const vis = getShiftVisual(s.tipoTurno);
                            return (
                              <div
                                key={s.id}
                                className={`truncate rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${vis.pill}`}
                              >
                                {s.empleadoNombre.split(" ")[0]} · {vis.short}
                              </div>
                            );
                          })}
                          {dayItems.length > 3 && (
                            <div className="text-center text-[10px] font-bold text-[#3b71f6]">
                              +{dayItems.length - 3} técnicos más
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ==================== 2. LISTA DETALLADA DE TURNOS ==================== */}
      <Card className="bento-card border-[#edf2fa] bg-white shadow-none">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base font-bold text-[#14213d]">
              Detalle de Turnos Programados ({filteredShifts.length})
            </CardTitle>
            <CardDescription className="text-[#7c8ba6]">
              Facturación automática por Orden de Compra (4600076275 / 4600074434)
            </CardDescription>
          </div>
          {selectedDateFilter && (
            <button
              type="button"
              onClick={() => setSelectedDateFilter(null)}
              className="inline-flex items-center gap-1.5 self-start rounded-full bg-[#eef4ff] px-3 py-1.5 text-xs font-bold text-[#2563eb] hover:bg-[#dce7fb]"
            >
              Filtrando día: <span className="font-mono">{selectedDateFilter}</span>
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </CardHeader>

        <CardContent>
          <div className="overflow-x-auto rounded-2xl border border-[#edf2fa]">
            <Table>
              <TableHeader>
                <TableRow className="bg-[#f6f9fe]">
                  <TableHead>Fecha</TableHead>
                  <TableHead>Técnico</TableHead>
                  <TableHead>Grupo</TableHead>
                  <TableHead>Turno</TableHead>
                  <TableHead>Horario</TableHead>
                  <TableHead className="text-right">Horas</TableHead>
                  <TableHead>OC</TableHead>
                  <TableHead className="text-right">Facturable</TableHead>
                  <TableHead className="text-right">Acción</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredShifts.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="py-10 text-center text-[#7c8ba6]">
                      No hay turnos registrados para el filtro seleccionado.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredShifts.slice(0, 120).map((s) => {
                    const vis = getShiftVisual(s.tipoTurno);
                    return (
                      <TableRow key={s.id}>
                        <TableCell className="font-mono text-xs font-semibold">
                          {s.fecha}
                        </TableCell>
                        <TableCell className="font-semibold text-[#14213d]">
                          {s.empleadoNombre}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{s.empleadoGrupo || "—"}</Badge>
                        </TableCell>
                        <TableCell>
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${vis.pill}`}
                          >
                            {s.tipoTurno}
                          </span>
                        </TableCell>
                        <TableCell className="font-mono text-xs text-[#5f6e8c]">
                          {s.horaInicio}–{s.horaFin}
                        </TableCell>
                        <TableCell className="text-right font-mono font-semibold">
                          {s.horas}h
                        </TableCell>
                        <TableCell className="font-mono text-xs text-[#5f6e8c]">
                          {s.ordenCompra}
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs font-semibold text-[#2563eb]">
                          {formatUsd(s.montoFacturableUsd)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            onClick={() => handleDelete(s.id)}
                          >
                            <Trash2 className="h-4 w-4 text-slate-400 hover:text-red-600" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* DIALOG ASIGNAR TURNO */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="rounded-3xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-[#14213d]">Asignar Turno</DialogTitle>
            <DialogDescription>
              El costo facturable y la Orden de Compra se calculan automáticamente.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <div className="space-y-1">
              <Label>Técnico</Label>
              <Select
                value={employeeId}
                onValueChange={(v) => v && setEmployeeId(v)}
              >
                <SelectTrigger className="w-full rounded-xl">
                  <SelectValue placeholder="Selecciona técnico" />
                </SelectTrigger>
                <SelectContent>
                  {employees
                    .filter((e) => e.activo)
                    .map((e) => (
                      <SelectItem key={e.id} value={String(e.id)}>
                        {e.nombre} ({e.grupo})
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Fecha</Label>
                <Input
                  type="date"
                  className="rounded-xl"
                  value={fecha}
                  onChange={(e) => setFecha(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Tipo de Turno</Label>
                <Select
                  value={tipoTurno}
                  onValueChange={(v) => v && handleSelectShiftType(v)}
                >
                  <SelectTrigger className="w-full rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SHIFT_TYPES.map((t) => (
                      <SelectItem key={t} value={t}>
                        {t}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <Label>Inicio</Label>
                <Input
                  className="rounded-xl"
                  value={horaInicio}
                  onChange={(e) => setHoraInicio(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Fin</Label>
                <Input
                  className="rounded-xl"
                  value={horaFin}
                  onChange={(e) => setHoraFin(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Horas</Label>
                <Input
                  type="number"
                  className="rounded-xl"
                  value={horas}
                  onChange={(e) => setHoras(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Notas / Área</Label>
              <Input
                className="rounded-xl"
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
                placeholder="Ej. Planta norte, revisión bombas"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              className="rounded-full"
              onClick={() => setDialogOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              disabled={saving}
              className="rounded-full bg-[#3b71f6] px-5 text-white hover:bg-[#2563eb]"
              onClick={handleCreate}
            >
              {saving ? "Guardando..." : "Guardar Turno"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
