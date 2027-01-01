"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarDays, Plus, Trash2 } from "lucide-react";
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

export function ShiftsTab({ shifts, employees, onRefresh }: ShiftsTabProps) {
  const [groupFilter, setGroupFilter] = useState("ALL");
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
    setFecha(new Date().toISOString().slice(0, 10));
  }, []);

  const filtered = useMemo(() => {
    if (groupFilter === "ALL") return shifts;
    return shifts.filter((s) => s.empleadoGrupo === groupFilter);
  }, [shifts, groupFilter]);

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

  return (
    <>
      <Card className="bento-card border-[#edf2fa] bg-white shadow-none">
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg font-bold text-[#14213d]">
              <CalendarDays className="h-5 w-5 text-[#3b71f6]" />
              Programación de Turnos y Guardias B2 12×12
            </CardTitle>
            <CardDescription className="text-[#7c8ba6]">
              Reemplaza la hoja calendario y Hoja1 con facturación automática por OC (4600076275 / 4600074434)
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={groupFilter}
              onValueChange={(v) => v && setGroupFilter(v)}
            >
              <SelectTrigger className="w-44 rounded-full bg-white">
                <SelectValue placeholder="Filtrar grupo" />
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
              onClick={() => {
                if (!employeeId && employees[0]) setEmployeeId(String(employees[0].id));
                setDialogOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Asignar Turno
            </Button>
          </div>
        </CardHeader>

        <CardContent>
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50">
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
                {filtered.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="py-10 text-center text-slate-500">
                      No hay turnos registrados.
                    </TableCell>
                  </TableRow>
                ) : (
                  filtered.slice(0, 120).map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-mono text-xs font-semibold">
                        {s.fecha}
                      </TableCell>
                      <TableCell className="font-semibold text-slate-900">
                        {s.empleadoNombre}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{s.empleadoGrupo || "—"}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge
                          className={
                            s.tipoTurno.includes("Nocturno")
                              ? "bg-indigo-50 text-indigo-700 hover:bg-indigo-50"
                              : s.tipoTurno.includes("Diurno")
                              ? "bg-amber-50 text-amber-800 hover:bg-amber-50"
                              : "bg-blue-50 text-blue-700 hover:bg-blue-50"
                          }
                        >
                          {s.tipoTurno}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-xs text-slate-600">
                        {s.horaInicio}–{s.horaFin}
                      </TableCell>
                      <TableCell className="text-right font-mono font-semibold">
                        {s.horas}h
                      </TableCell>
                      <TableCell className="font-mono text-xs text-slate-600">
                        {s.ordenCompra}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs font-semibold text-blue-700">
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
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Asignar Turno</DialogTitle>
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
                <SelectTrigger className="w-full">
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
                  <SelectTrigger className="w-full">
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
                <Input value={horaInicio} onChange={(e) => setHoraInicio(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Fin</Label>
                <Input value={horaFin} onChange={(e) => setHoraFin(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Horas</Label>
                <Input
                  type="number"
                  value={horas}
                  onChange={(e) => setHoras(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Notas / Área</Label>
              <Input
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
                placeholder="Ej. Planta norte, revisión bombas"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancelar
            </Button>
            <Button
              disabled={saving}
              className="bg-blue-600 text-white hover:bg-blue-700"
              onClick={handleCreate}
            >
              {saving ? "Guardando..." : "Guardar Turno"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
