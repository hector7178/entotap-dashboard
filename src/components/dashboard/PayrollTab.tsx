"use client";

import { useEffect, useMemo, useState } from "react";
import { Banknote, Plus, Printer, Trash2 } from "lucide-react";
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
import { computePayrollTotals, formatBs, formatUsd } from "@/lib/rates";
import type {
  EmployeeItem,
  OvertimeItem,
  PayrollItem,
  SettingsData,
} from "@/types/dashboard";

interface PayrollTabProps {
  payroll: PayrollItem[];
  employees: EmployeeItem[];
  overtime: OvertimeItem[];
  settings: SettingsData;
  onRefresh: () => Promise<void>;
}

export function PayrollTab({
  payroll,
  employees,
  overtime,
  settings,
  onRefresh,
}: PayrollTabProps) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [receiptItem, setReceiptItem] = useState<PayrollItem | null>(null);
  const [saving, setSaving] = useState(false);

  const [employeeId, setEmployeeId] = useState<string>("");
  const [semanaLabel, setSemanaLabel] = useState("SEM51");
  const [fechaPago, setFechaPago] = useState("");
  const [salarioBase, setSalarioBase] = useState("241.25");

  useEffect(() => {
    setFechaPago(new Date().toISOString().slice(0, 10));
  }, []);
  const [sobretiempo, setSobretiempo] = useState("0");
  const [feriados, setFeriados] = useState("0");
  const [combustible, setCombustible] = useState("0");
  const [deduccionCaja, setDeduccionCaja] = useState("0");
  const [adelantoDeuda, setAdelantoDeuda] = useState("0");
  const [tasaBcv, setTasaBcv] = useState(String(settings.tasaBcv));
  const [notas, setNotas] = useState("");

  const handleSelectEmployee = (idStr: string) => {
    setEmployeeId(idStr);
    const emp = employees.find((e) => String(e.id) === idStr);
    if (!emp) return;
    setSalarioBase(String(emp.salarioSemanal));

    // Precargar automáticamente horas extras y feriados no pagados del técnico
    const unpaid = overtime.filter(
      (o) => o.employeeId === emp.id && o.estado !== "Pagado"
    );
    const stUsd = unpaid
      .filter((o) => !o.tipo.includes("Feriado") && !o.tipo.includes("Sáb"))
      .reduce((acc, o) => acc + o.montoTecnicoUsd, 0);
    const ferUsd = unpaid
      .filter((o) => o.tipo.includes("Feriado") || o.tipo.includes("Sáb"))
      .reduce((acc, o) => acc + o.montoTecnicoUsd, 0);

    setSobretiempo(String(Number(stUsd.toFixed(2))));
    setFeriados(String(Number(ferUsd.toFixed(2))));
    setTasaBcv(String(settings.tasaBcv));
  };

  const previewTotals = useMemo(() => {
    return computePayrollTotals({
      salarioBaseUsd: Number(salarioBase || 0),
      sobretiempoUsd: Number(sobretiempo || 0),
      feriadosUsd: Number(feriados || 0),
      combustibleRefrigerioUsd: Number(combustible || 0),
      deduccionCajaUsd: Number(deduccionCaja || 0),
      adelantoDeudaUsd: Number(adelantoDeuda || 0),
      tasaBcv: Number(tasaBcv || settings.tasaBcv),
    });
  }, [
    salarioBase,
    sobretiempo,
    feriados,
    combustible,
    deduccionCaja,
    adelantoDeuda,
    tasaBcv,
    settings.tasaBcv,
  ]);

  const handleCreate = async () => {
    const empId = Number(employeeId);
    if (!empId) return;
    setSaving(true);
    try {
      const res = await fetch("/api/payroll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: empId,
          semanaLabel,
          fechaPago,
          salarioBaseUsd: Number(salarioBase || 0),
          sobretiempoUsd: Number(sobretiempo || 0),
          feriadosUsd: Number(feriados || 0),
          combustibleRefrigerioUsd: Number(combustible || 0),
          deduccionCajaUsd: Number(deduccionCaja || 0),
          adelantoDeudaUsd: Number(adelantoDeuda || 0),
          tasaBcv: Number(tasaBcv || settings.tasaBcv),
          notas,
          estado: "Pagado",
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
    if (!window.confirm("¿Eliminar este recibo de pago?")) return;
    await fetch(`/api/payroll/${id}`, { method: "DELETE" });
    await onRefresh();
  };

  const totalPagadoUsd = payroll.reduce((a, p) => a + p.totalUsd, 0);
  const totalPagadoBs = payroll.reduce((a, p) => a + p.totalBs, 0);

  return (
    <>
      <Card className="bento-card border-[#edf2fa] bg-white shadow-none">
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg font-bold text-[#14213d]">
              <Banknote className="h-5 w-5 text-[#3b71f6]" />
              Control de Pagos Semanales y Recibos (USD / Bs BCV)
            </CardTitle>
            <CardDescription className="text-[#7c8ba6]">
              Reemplaza CONTROL PAGO y RELACION PAGO sin errores #REF! ni tasas desactualizadas
            </CardDescription>
          </div>
          <Button
            size="sm"
            className="rounded-full bg-[#3b71f6] px-4 text-white hover:bg-[#2563eb]"
            onClick={() => {
              if (employees[0]) handleSelectEmployee(String(employees[0].id));
              setDialogOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Generar Pago Semanal
          </Button>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="text-xs font-medium text-slate-500">Tasa BCV Vigente</div>
              <div className="mt-1 font-mono text-xl font-bold text-slate-950">
                Bs. {settings.tasaBcv}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="text-xs font-medium text-slate-500">Total Nómina (USD)</div>
              <div className="mt-1 font-mono text-xl font-bold text-emerald-700">
                {formatUsd(totalPagadoUsd)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="text-xs font-medium text-slate-500">Total Nómina (Bs)</div>
              <div className="mt-1 font-mono text-xl font-bold text-slate-950">
                {formatBs(totalPagadoBs)}
              </div>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50">
                  <TableHead>Semana / Fecha</TableHead>
                  <TableHead>Técnico</TableHead>
                  <TableHead className="text-right">Base</TableHead>
                  <TableHead className="text-right">ST + Fer.</TableHead>
                  <TableHead className="text-right">Comb/Ref</TableHead>
                  <TableHead className="text-right">Deduc.</TableHead>
                  <TableHead className="text-right">Total USD</TableHead>
                  <TableHead className="text-right">Total Bs</TableHead>
                  <TableHead className="text-right">Recibo</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payroll.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="py-10 text-center text-slate-500">
                      No hay pagos semanales registrados aún.
                    </TableCell>
                  </TableRow>
                ) : (
                  payroll.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell>
                        <Badge variant="outline" className="font-mono font-bold">
                          {p.semanaLabel}
                        </Badge>
                        <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                          {p.fechaPago}
                        </div>
                      </TableCell>
                      <TableCell className="font-semibold text-slate-900">
                        {p.empleadoNombre}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs">
                        {formatUsd(p.salarioBaseUsd)}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs text-orange-700">
                        {formatUsd(p.sobretiempoUsd + p.feriadosUsd)}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs">
                        {formatUsd(p.combustibleRefrigerioUsd)}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs text-red-600">
                        -{formatUsd(p.deduccionCajaUsd + p.adelantoDeudaUsd)}
                      </TableCell>
                      <TableCell className="text-right font-mono font-bold text-emerald-700">
                        {formatUsd(p.totalUsd)}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs font-bold text-slate-900">
                        {formatBs(p.totalBs)}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            size="xs"
                            variant="outline"
                            onClick={() => setReceiptItem(p)}
                          >
                            <Printer className="h-3.5 w-3.5" />
                            Recibo
                          </Button>
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            onClick={() => handleDelete(p.id)}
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

      {/* DIALOG NUEVO PAGO SEMANAL */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Generar Pago Semanal</DialogTitle>
            <DialogDescription>
              Al seleccionar el técnico se precarga su salario semanal y horas extras pendientes.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <div className="space-y-1">
              <Label>Técnico</Label>
              <Select
                value={employeeId}
                onValueChange={(v) => v && handleSelectEmployee(v)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Selecciona técnico" />
                </SelectTrigger>
                <SelectContent>
                  {employees.map((e) => (
                    <SelectItem key={e.id} value={String(e.id)}>
                      {e.nombre} (Base ${e.salarioSemanal})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <Label>Semana</Label>
                <Input
                  value={semanaLabel}
                  onChange={(e) => setSemanaLabel(e.target.value)}
                  placeholder="SEM51"
                />
              </div>
              <div className="space-y-1">
                <Label>Fecha Pago</Label>
                <Input
                  type="date"
                  value={fechaPago}
                  onChange={(e) => setFechaPago(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Tasa BCV</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={tasaBcv}
                  onChange={(e) => setTasaBcv(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <Label>Base ($)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={salarioBase}
                  onChange={(e) => setSalarioBase(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Sobretiempo ($)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={sobretiempo}
                  onChange={(e) => setSobretiempo(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Feriados/FDS ($)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={feriados}
                  onChange={(e) => setFeriados(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <Label>Comb./Refrig. ($)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={combustible}
                  onChange={(e) => setCombustible(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Deduc. Caja ($)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={deduccionCaja}
                  onChange={(e) => setDeduccionCaja(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Abono Deuda ($)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={adelantoDeuda}
                  onChange={(e) => setAdelantoDeuda(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label>Notas / Incidencias</Label>
              <Input
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
                placeholder="Ej. Pago completo + 1 guardia dominical"
              />
            </div>

            <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 p-3">
              <div>
                <div className="text-xs font-semibold text-emerald-800">Total a Pagar</div>
                <div className="font-mono text-lg font-bold text-emerald-950">
                  {formatUsd(previewTotals.totalUsd)}
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs font-semibold text-emerald-800">Equivalente Bs</div>
                <div className="font-mono text-lg font-bold text-emerald-950">
                  {formatBs(previewTotals.totalBs)}
                </div>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancelar
            </Button>
            <Button
              disabled={saving}
              className="bg-emerald-600 text-white hover:bg-emerald-700"
              onClick={handleCreate}
            >
              {saving ? "Guardando..." : "Registrar Pago"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* DIALOG RECIBO IMPRIMIBLE (REEMPLAZA RELACION PAGO) */}
      <Dialog open={Boolean(receiptItem)} onOpenChange={(o) => !o && setReceiptItem(null)}>
        <DialogContent className="sm:max-w-md">
          {receiptItem && (
            <div className="space-y-4">
              <div className="border-b border-slate-200 pb-3">
                <div className="text-xs font-bold uppercase tracking-wider text-orange-600">
                  {settings.companyName} · Entotap@gmail.com
                </div>
                <h3 className="text-lg font-extrabold text-slate-950">
                  Recibo de Pago Semanal ({receiptItem.semanaLabel})
                </h3>
                <p className="text-xs text-slate-500">
                  Fecha de emisión: {receiptItem.fechaPago}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-3 text-xs">
                <div>
                  <span className="text-slate-500">Técnico:</span>
                  <div className="font-bold text-slate-900">{receiptItem.empleadoNombre}</div>
                </div>
                <div>
                  <span className="text-slate-500">Cargo / C.I.:</span>
                  <div className="font-semibold text-slate-800">
                    {receiptItem.empleadoCargo} {receiptItem.empleadoCedula && `· ${receiptItem.empleadoCedula}`}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-600">Salario Semanal Base</span>
                  <span className="font-mono font-semibold">
                    {formatUsd(receiptItem.salarioBaseUsd)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Sobretiempo / Extendido</span>
                  <span className="font-mono font-semibold">
                    {formatUsd(receiptItem.sobretiempoUsd)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Feriados / Sáb-Dom</span>
                  <span className="font-mono font-semibold">
                    {formatUsd(receiptItem.feriadosUsd)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Combustible y Refrigerio</span>
                  <span className="font-mono font-semibold">
                    {formatUsd(receiptItem.combustibleRefrigerioUsd)}
                  </span>
                </div>
                {(receiptItem.deduccionCajaUsd > 0 || receiptItem.adelantoDeudaUsd > 0) && (
                  <div className="flex justify-between text-red-600">
                    <span>Deducciones / Abono Deuda</span>
                    <span className="font-mono font-semibold">
                      -{formatUsd(receiptItem.deduccionCajaUsd + receiptItem.adelantoDeudaUsd)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-950">
                  <span>TOTAL USD</span>
                  <span className="font-mono">{formatUsd(receiptItem.totalUsd)}</span>
                </div>
                <div className="flex justify-between text-xs text-slate-500">
                  <span>Tasa BCV aplicada</span>
                  <span className="font-mono">Bs. {receiptItem.tasaBcv}</span>
                </div>
                <div className="flex justify-between rounded-lg bg-slate-900 px-3 py-2 text-sm font-bold text-white">
                  <span>TOTAL A PAGAR BS</span>
                  <span className="font-mono">{formatBs(receiptItem.totalBs)}</span>
                </div>
              </div>

              {receiptItem.notas && (
                <p className="text-xs text-slate-500">Notas: {receiptItem.notas}</p>
              )}

              <div className="border-t border-dashed border-slate-300 pt-6 text-center text-xs text-slate-500">
                Recibí conforme — Firma del Técnico
              </div>

              <DialogFooter className="print:hidden">
                <Button variant="outline" onClick={() => setReceiptItem(null)}>
                  Cerrar
                </Button>
                <Button onClick={() => window.print()}>
                  <Printer className="h-4 w-4" />
                  Imprimir Recibo
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
