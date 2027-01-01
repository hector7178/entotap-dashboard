"use client";

import { useState } from "react";
import { Pencil, Plus, Trash2, Users } from "lucide-react";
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
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EMPLOYEE_GROUPS, formatUsd, SHIFT_TYPES } from "@/lib/rates";
import type { EmployeeItem } from "@/types/dashboard";

interface EmployeesTabProps {
  employees: EmployeeItem[];
  onRefresh: () => Promise<void>;
}

export function EmployeesTab({ employees, onRefresh }: EmployeesTabProps) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<EmployeeItem | null>(null);
  const [saving, setSaving] = useState(false);

  const [nombre, setNombre] = useState("");
  const [cedula, setCedula] = useState("");
  const [cargo, setCargo] = useState("Técnico Mecánico");
  const [grupo, setGrupo] = useState("Grupo 1");
  const [telefono, setTelefono] = useState("");
  const [turnoHabitual, setTurnoHabitual] = useState("B2 12x12 Diurno");
  const [salarioSemanal, setSalarioSemanal] = useState("241.25");
  const [tarifaHoraExtra, setTarifaHoraExtra] = useState("5");
  const [deudaPendienteUsd, setDeudaPendienteUsd] = useState("0");
  const [activo, setActivo] = useState(true);

  const openNew = () => {
    setEditing(null);
    setNombre("");
    setCedula("");
    setCargo("Técnico Mecánico");
    setGrupo("Grupo 1");
    setTelefono("");
    setTurnoHabitual("B2 12x12 Diurno");
    setSalarioSemanal("241.25");
    setTarifaHoraExtra("5");
    setDeudaPendienteUsd("0");
    setActivo(true);
    setDialogOpen(true);
  };

  const openEdit = (e: EmployeeItem) => {
    setEditing(e);
    setNombre(e.nombre);
    setCedula(e.cedula);
    setCargo(e.cargo);
    setGrupo(e.grupo);
    setTelefono(e.telefono);
    setTurnoHabitual(e.turnoHabitual);
    setSalarioSemanal(String(e.salarioSemanal));
    setTarifaHoraExtra(String(e.tarifaHoraExtra));
    setDeudaPendienteUsd(String(e.deudaPendienteUsd));
    setActivo(e.activo);
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!nombre.trim()) return;
    setSaving(true);
    try {
      const payload = {
        nombre: nombre.trim(),
        cedula: cedula.trim(),
        cargo: cargo.trim(),
        grupo,
        telefono: telefono.trim(),
        turnoHabitual,
        salarioSemanal: Number(salarioSemanal || 0),
        tarifaHoraExtra: Number(tarifaHoraExtra || 5),
        deudaPendienteUsd: Number(deudaPendienteUsd || 0),
        activo,
      };
      const url = editing ? `/api/employees/${editing.id}` : "/api/employees";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setDialogOpen(false);
        await onRefresh();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (e: EmployeeItem) => {
    if (!window.confirm(`¿Eliminar a ${e.nombre} y todos sus registros asociados?`)) return;
    await fetch(`/api/employees/${e.id}`, { method: "DELETE" });
    await onRefresh();
  };

  return (
    <>
      <Card className="bento-card border-[#edf2fa] bg-white shadow-none">
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg font-bold text-[#14213d]">
              <Users className="h-5 w-5 text-[#3b71f6]" />
              Catálogo de Personal ({employees.length})
            </CardTitle>
            <CardDescription className="text-[#7c8ba6]">
              Nombres normalizados, salarios base semanales, grupos de guardia y saldo de deudas/adelantos
            </CardDescription>
          </div>
          <Button
            size="sm"
            className="rounded-full bg-[#3b71f6] px-4 text-white hover:bg-[#2563eb]"
            onClick={openNew}
          >
            <Plus className="h-4 w-4" />
            Nuevo Técnico
          </Button>
        </CardHeader>

        <CardContent>
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50">
                  <TableHead>Nombre</TableHead>
                  <TableHead>Cargo</TableHead>
                  <TableHead>Grupo</TableHead>
                  <TableHead>Turno Habitual</TableHead>
                  <TableHead className="text-right">Semanal ($)</TableHead>
                  <TableHead className="text-right">Extra ($/h)</TableHead>
                  <TableHead className="text-right">Deuda ($)</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {employees.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell>
                      <div className="font-semibold text-slate-900">{e.nombre}</div>
                      {e.cedula && (
                        <div className="font-mono text-[11px] text-slate-500">
                          C.I. {e.cedula}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-xs text-slate-600">{e.cargo}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{e.grupo}</Badge>
                    </TableCell>
                    <TableCell className="text-xs font-medium text-slate-700">
                      {e.turnoHabitual}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs font-bold">
                      {formatUsd(e.salarioSemanal)}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs">
                      ${e.tarifaHoraExtra}/h
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs">
                      {e.deudaPendienteUsd > 0 ? (
                        <span className="font-bold text-red-600">
                          {formatUsd(e.deudaPendienteUsd)}
                        </span>
                      ) : (
                        <span className="text-slate-400">$0.00</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge
                        className={
                          e.activo
                            ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-50"
                            : "bg-slate-100 text-slate-500 hover:bg-slate-100"
                        }
                      >
                        {e.activo ? "Activo" : "Inactivo"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          onClick={() => openEdit(e)}
                        >
                          <Pencil className="h-4 w-4 text-slate-500" />
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          onClick={() => handleDelete(e)}
                        >
                          <Trash2 className="h-4 w-4 text-slate-400 hover:text-red-600" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? "Editar Técnico" : "Nuevo Técnico"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label>Nombre Completo</Label>
                <Input value={nombre} onChange={(e) => setNombre(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Cédula</Label>
                <Input value={cedula} onChange={(e) => setCedula(e.target.value)} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label>Cargo</Label>
                <Input value={cargo} onChange={(e) => setCargo(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Grupo de Guardia</Label>
                <Select value={grupo} onValueChange={(v) => v && setGrupo(v)}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {EMPLOYEE_GROUPS.map((g) => (
                      <SelectItem key={g} value={g}>
                        {g}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label>Turno Habitual</Label>
                <Select
                  value={turnoHabitual}
                  onValueChange={(v) => v && setTurnoHabitual(v)}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SHIFT_TYPES.filter((t) => t !== "Descanso").map((t) => (
                      <SelectItem key={t} value={t}>
                        {t}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Teléfono</Label>
                <Input value={telefono} onChange={(e) => setTelefono(e.target.value)} />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <Label>Semanal ($)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={salarioSemanal}
                  onChange={(e) => setSalarioSemanal(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Extra ($/h)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={tarifaHoraExtra}
                  onChange={(e) => setTarifaHoraExtra(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Deuda ($)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={deudaPendienteUsd}
                  onChange={(e) => setDeudaPendienteUsd(e.target.value)}
                />
              </div>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2">
              <Label>Técnico Activo</Label>
              <Switch checked={activo} onCheckedChange={setActivo} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancelar
            </Button>
            <Button disabled={saving} onClick={handleSave}>
              {saving ? "Guardando..." : "Guardar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
