"use client";

import { Printer, X } from "lucide-react";
import { useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import type { PayrollItem, SettingsData } from "@/types/dashboard";

interface PayrollReceiptModalProps {
  receipt: PayrollItem | null;
  settings: SettingsData;
  onClose: () => void;
}

interface ConceptRow {
  code: string;
  description: string;
  auxValue: string;
  asignacion: number;
  deduccion: number;
}

function fmtNum(val: number): string {
  return new Intl.NumberFormat("es-VE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(val);
}

function fmtDateDMY(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || "");
  if (!m) return iso || "";
  return `${m[3]}/${m[2]}/${m[1]}`;
}

export function PayrollReceiptModal({
  receipt,
  settings,
  onClose,
}: PayrollReceiptModalProps) {
  const rows = useMemo<ConceptRow[]>(() => {
    if (!receipt) return [];
    const list: ConceptRow[] = [];

    list.push({
      code: "A001",
      description: "Salario Semanal Base",
      auxValue: "1,00 Semana",
      asignacion: receipt.salarioBaseUsd,
      deduccion: 0,
    });

    if (receipt.sobretiempoUsd > 0) {
      const estHrs =
        settings.costoHoraExtraTec > 0
          ? receipt.sobretiempoUsd / settings.costoHoraExtraTec
          : 0;
      list.push({
        code: "A002",
        description: "Sobretiempo / Jornada Extendida",
        auxValue: estHrs > 0 ? `${fmtNum(estHrs)} Horas` : "Horas extras",
        asignacion: receipt.sobretiempoUsd,
        deduccion: 0,
      });
    }

    if (receipt.feriadosUsd > 0) {
      const estDays =
        settings.costoDiaFeriadoTec > 0
          ? receipt.feriadosUsd / settings.costoDiaFeriadoTec
          : 0;
      list.push({
        code: "A003",
        description: "Días Feriados y Guardias Sáb/Dom",
        auxValue: estDays > 0 ? `${fmtNum(estDays)} Días` : "Guardias FDS",
        asignacion: receipt.feriadosUsd,
        deduccion: 0,
      });
    }

    if (receipt.combustibleRefrigerioUsd > 0) {
      list.push({
        code: "A004",
        description: "Asignación por Combustible y Refrigerio",
        auxValue: "Viáticos",
        asignacion: receipt.combustibleRefrigerioUsd,
        deduccion: 0,
      });
    }

    if (receipt.deduccionCajaUsd > 0) {
      list.push({
        code: "R001",
        description: "Deducción de Caja",
        auxValue: "Retención",
        asignacion: 0,
        deduccion: receipt.deduccionCajaUsd,
      });
    }

    if (receipt.adelantoDeudaUsd > 0) {
      list.push({
        code: "R002",
        description: "Adelanto / Abono a Deuda",
        auxValue: "Descuento",
        asignacion: 0,
        deduccion: receipt.adelantoDeudaUsd,
      });
    }

    return list;
  }, [receipt, settings.costoHoraExtraTec, settings.costoDiaFeriadoTec]);

  if (!receipt) return null;

  const receiptNumber = String(receipt.id).padStart(9, "0");
  const empCode = String(receipt.employeeId).padStart(6, "0");
  const todayFormatted = fmtDateDMY(new Date().toISOString().slice(0, 10));
  const emissionFormatted = fmtDateDMY(receipt.fechaPago);

  const totalAsignacionesUsd = rows.reduce((acc, r) => acc + r.asignacion, 0);
  const totalDeduccionesUsd = rows.reduce((acc, r) => acc + r.deduccion, 0);
  const netoUsd = receipt.totalUsd;
  const netoBs = receipt.totalBs;

  const handlePrintPdf = () => {
    const printWin = window.open("", "_blank", "width=900,height=1050");
    if (!printWin) {
      window.print();
      return;
    }

    const tableRowsHtml = rows
      .map(
        (r) => `
        <tr>
          <td class="mono">${r.code}</td>
          <td>${r.description}</td>
          <td class="right muted">${r.auxValue}</td>
          <td class="right mono">${fmtNum(r.asignacion)}</td>
          <td class="right mono ${r.deduccion > 0 ? "deduc" : ""}">${
          r.deduccion > 0 ? "-" + fmtNum(r.deduccion) : "0,00"
        }</td>
        </tr>`
      )
      .join("");

    const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>Recibo de Pago #${receiptNumber} - ${receipt.empleadoNombre}</title>
  <style>
    @page { size: letter portrait; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      font-family: "Segoe UI", Arial, Helvetica, sans-serif;
      color: #111827;
      background: #ffffff;
      font-size: 12px;
      line-height: 1.4;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .page {
      max-width: 760px;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      min-height: 94vh;
    }
    .top-grid {
      display: grid;
      grid-template-columns: 1.35fr 1fr;
      gap: 12px;
      align-items: stretch;
    }
    .box {
      border: 1.25px solid #334155;
      border-radius: 8px;
      padding: 10px 14px;
    }
    .company-box {
      display: flex;
      align-items: center;
      gap: 14px;
    }
    .logo {
      width: 56px;
      height: 56px;
      border-radius: 10px;
      border: 2.5px solid #1d4ed8;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #1d4ed8;
      font-weight: 900;
      font-size: 22px;
      flex-shrink: 0;
      letter-spacing: -1px;
    }
    .company-name { font-weight: 800; font-size: 14px; color: #0f172a; }
    .meta-line { font-size: 11px; color: #334155; margin-top: 2px; }
    .meta-label { font-weight: 700; color: #0f172a; display: inline-block; min-width: 64px; }
    .receipt-head {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .receipt-title {
      text-align: center;
      font-weight: 800;
      font-size: 16px;
      letter-spacing: 0.6px;
      color: #0f172a;
      margin: 2px 0 8px 0;
    }
    .head-dates {
      display: grid;
      grid-template-columns: 1fr auto;
      row-gap: 4px;
      padding: 0 8px;
      font-size: 11.5px;
    }
    .number-box {
      margin-top: 8px;
      border: 1.25px solid #334155;
      border-radius: 8px;
      padding: 5px 12px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-weight: 700;
      font-size: 12px;
    }
    .emp-box {
      margin-top: 10px;
      display: grid;
      grid-template-columns: 1.3fr 1fr 1fr;
      row-gap: 6px;
      column-gap: 12px;
      font-size: 11.5px;
    }
    .emp-span2 { grid-column: span 2; }
    .emp-lbl { color: #475569; margin-right: 6px; }
    .emp-val { font-weight: 700; color: #0f172a; }
    .table-wrap { margin-top: 12px; }
    table { width: 100%; border-collapse: collapse; }
    thead tr {
      border: 1.25px solid #334155;
      background: #f8fafc;
    }
    thead th {
      padding: 7px 8px;
      text-align: left;
      font-size: 11.5px;
      font-weight: 700;
      color: #0f172a;
      border-top: 1.25px solid #334155;
      border-bottom: 1.25px solid #334155;
    }
    thead th:first-child { border-left: 1.25px solid #334155; border-top-left-radius: 6px; border-bottom-left-radius: 6px; }
    thead th:last-child { border-right: 1.25px solid #334155; border-top-right-radius: 6px; border-bottom-right-radius: 6px; }
    tbody td {
      padding: 7px 8px;
      font-size: 11.5px;
      border-bottom: 1px solid #f1f5f9;
    }
    tbody tr:last-child td { border-bottom: 1.5px solid #334155; }
    .right { text-align: right; }
    .mono { font-family: Consolas, "Courier New", monospace; }
    .muted { color: #475569; }
    .deduc { color: #b91c1c; }
    .totals-row {
      display: grid;
      grid-template-columns: 1fr 120px 120px;
      padding: 8px 8px 4px 8px;
      font-weight: 700;
      font-size: 12px;
    }
    .net-wrap {
      display: flex;
      justify-content: flex-end;
      margin-top: 8px;
    }
    .net-box {
      width: 340px;
      border: 1.5px solid #1e293b;
      border-radius: 8px;
      padding: 9px 14px;
      background: #f8fafc;
    }
    .net-line {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      font-weight: 800;
      font-size: 14px;
      color: #0f172a;
    }
    .net-bs {
      margin-top: 6px;
      padding-top: 6px;
      border-top: 1px dashed #cbd5e1;
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      font-size: 12px;
      color: #1e3a8a;
      font-weight: 700;
    }
    .spacer { flex: 1; min-height: 48px; }
    .obs-box {
      margin-top: 18px;
      min-height: 54px;
      font-size: 11.5px;
    }
    .sig-grid {
      margin-top: 32px;
      display: grid;
      grid-template-columns: 200px 1fr;
      align-items: start;
      gap: 20px;
    }
    .sig-title {
      font-weight: 800;
      font-size: 13px;
      text-align: right;
      padding-top: 4px;
    }
    .sig-lines {
      max-width: 280px;
    }
    .sig-item {
      border-top: 1.25px solid #334155;
      text-align: center;
      font-size: 11px;
      color: #334155;
      padding-top: 3px;
      margin-bottom: 24px;
    }
    .doc-footer {
      margin-top: 10px;
      border-top: 1px solid #cbd5e1;
      padding-top: 6px;
      display: flex;
      justify-content: space-between;
      font-size: 10px;
      color: #64748b;
    }
  </style>
</head>
<body>
  <div class="page">
    <div class="top-grid">
      <div class="box company-box">
        <div class="logo">EN</div>
        <div>
          <div class="company-name">${settings.companyName}</div>
          <div class="meta-line"><span class="meta-label">Correo:</span> Entotap@gmail.com</div>
          <div class="meta-line"><span class="meta-label">Servicio:</span> Contratista de Mantenimiento Industrial</div>
          <div class="meta-line"><span class="meta-label">Moneda:</span> USD / Bolívares (Tasa BCV ${fmtNum(receipt.tasaBcv)})</div>
        </div>
      </div>

      <div class="receipt-head">
        <div>
          <div class="receipt-title">RECIBO DE PAGO</div>
          <div class="head-dates">
            <span>Fecha Impresión:</span><span class="mono">${todayFormatted}</span>
            <span>Fecha Emisión:</span><span class="mono">${emissionFormatted}</span>
          </div>
        </div>
        <div class="number-box">
          <span>Número</span>
          <span class="mono">${receiptNumber}</span>
        </div>
      </div>
    </div>

    <div class="box emp-box">
      <div class="emp-span2">
        <span class="emp-lbl">Empleado:</span>
        <span class="emp-val">${empCode} &nbsp; ${receipt.empleadoNombre.toUpperCase()}</span>
      </div>
      <div>
        <span class="emp-lbl">Nómina:</span>
        <span class="emp-val">${receipt.semanaLabel}</span>
      </div>
      <div>
        <span class="emp-lbl">Cédula:</span>
        <span class="emp-val">${receipt.empleadoCedula || "No registrada"}</span>
      </div>
      <div>
        <span class="emp-lbl">Cargo:</span>
        <span class="emp-val">${receipt.empleadoCargo || "Técnico de Mantenimiento"}</span>
      </div>
      <div>
        <span class="emp-lbl">Tasa BCV:</span>
        <span class="emp-val mono">Bs. ${fmtNum(receipt.tasaBcv)}</span>
      </div>
      <div>
        <span class="emp-lbl">Sueldo Base:</span>
        <span class="emp-val mono">$ ${fmtNum(receipt.salarioBaseUsd)}</span>
      </div>
      <div class="emp-span2">
        <span class="emp-lbl">Fecha de Pago:</span>
        <span class="emp-val mono">${emissionFormatted}</span>
      </div>
    </div>

    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th style="width: 78px;">Concepto</th>
            <th>Descripción</th>
            <th class="right" style="width: 115px;">Valor Auxiliar</th>
            <th class="right" style="width: 110px;">Asignación ($)</th>
            <th class="right" style="width: 110px;">Deduc/Reten ($)</th>
          </tr>
        </thead>
        <tbody>
          ${tableRowsHtml}
        </tbody>
      </table>

      <div class="totals-row">
        <div class="right" style="padding-right: 12px;">Total:</div>
        <div class="right mono">${fmtNum(totalAsignacionesUsd)}</div>
        <div class="right mono ${totalDeduccionesUsd > 0 ? "deduc" : ""}">${
      totalDeduccionesUsd > 0 ? "-" + fmtNum(totalDeduccionesUsd) : "0,00"
    }</div>
      </div>

      <div class="net-wrap">
        <div class="net-box">
          <div class="net-line">
            <span>Neto a Pagar (USD):</span>
            <span class="mono">$ ${fmtNum(netoUsd)}</span>
          </div>
          <div class="net-bs">
            <span>Equivalente Bs (BCV ${fmtNum(receipt.tasaBcv)}):</span>
            <span class="mono">Bs. ${fmtNum(netoBs)}</span>
          </div>
        </div>
      </div>
    </div>

    <div class="spacer"></div>

    <div class="box obs-box">
      <strong>Observaciones:</strong> Recibo de Nómina ${receipt.semanaLabel} #${receiptNumber}${
      receipt.notas ? ` — ${receipt.notas}` : ""
    }.
    </div>

    <div class="sig-grid">
      <div class="sig-title">Recibe conforme:</div>
      <div class="sig-lines">
        <div class="sig-item">Firma</div>
        <div class="sig-item">C.I.</div>
        <div class="sig-item" style="margin-bottom: 0;">Fecha</div>
      </div>
    </div>

    <div class="doc-footer">
      <span>https://entotap-dashboard.vercel.app</span>
      <span>${settings.companyName} · Control de Nómina</span>
      <span>Recibo #${receiptNumber}</span>
    </div>
  </div>
  <script>
    window.onload = function() {
      window.focus();
      setTimeout(function() { window.print(); }, 250);
    };
  </script>
</body>
</html>`;

    printWin.document.open();
    printWin.document.write(html);
    printWin.document.close();
  };

  return (
    <Dialog open={Boolean(receipt)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[94vh] w-[96vw] max-w-4xl overflow-hidden rounded-2xl border border-slate-300 bg-[#e6eaf0] p-0 shadow-2xl sm:max-w-4xl"
      >
        {/* BARRA SUPERIOR ESTILO VISOR PDF */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-300 bg-[#f3f5f8] px-4 py-2.5 text-slate-700">
          <div className="flex items-center gap-2.5">
            <span className="rounded bg-white px-2 py-0.5 font-mono text-xs font-bold text-slate-700 shadow-xs ring-1 ring-slate-200">
              1 / 1
            </span>
            <span className="text-xs font-semibold text-slate-700 sm:text-sm">
              Recibo_Pago_{receipt.semanaLabel}_{receipt.empleadoNombre.replace(/\s+/g, "_")}.pdf
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Button
              size="sm"
              className="rounded-full bg-[#3b71f6] px-4 text-xs font-semibold text-white hover:bg-[#2563eb]"
              onClick={handlePrintPdf}
            >
              <Printer className="h-3.5 w-3.5" />
              Imprimir / Guardar PDF
            </Button>
            <Button
              size="icon-sm"
              variant="ghost"
              className="rounded-full text-slate-600 hover:bg-slate-200"
              onClick={onClose}
              title="Cerrar vista previa"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* LIENZO GRIS + HOJA CARTA BLANCA (ESTILO ERP PROFESIONAL) */}
        <div className="max-h-[calc(94vh-56px)] overflow-y-auto p-3 sm:p-6">
          <div className="mx-auto max-w-[780px] rounded-sm border border-slate-300 bg-white p-5 text-slate-900 shadow-lg sm:p-9">
            {/* FILA SUPERIOR: EMPRESA + TÍTULO Y NÚMERO */}
            <div className="grid gap-3 md:grid-cols-[1.35fr_1fr]">
              {/* Recuadro Empresa */}
              <div className="flex items-center gap-3.5 rounded-lg border border-slate-700 px-3.5 py-3">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border-[2.5px] border-[#1d4ed8] bg-white text-xl font-black tracking-tighter text-[#1d4ed8]">
                  EN
                </div>
                <div className="min-w-0 text-[11px] leading-relaxed text-slate-700">
                  <div className="text-sm font-extrabold text-slate-950">
                    {settings.companyName}
                  </div>
                  <div>
                    <span className="font-bold text-slate-900">Correo:</span>{" "}
                    Entotap@gmail.com
                  </div>
                  <div>
                    <span className="font-bold text-slate-900">Área:</span>{" "}
                    Mantenimiento Industrial
                  </div>
                  <div>
                    <span className="font-bold text-slate-900">Tasa BCV:</span>{" "}
                    <span className="font-mono">Bs. {fmtNum(receipt.tasaBcv)}</span>
                  </div>
                </div>
              </div>

              {/* Bloque derecho RECIBO DE PAGO */}
              <div className="flex flex-col justify-between">
                <div>
                  <div className="text-center text-base font-extrabold tracking-wide text-slate-950">
                    RECIBO DE PAGO
                  </div>
                  <div className="mt-2 grid grid-cols-[1fr_auto] gap-y-1 px-2 text-xs text-slate-700">
                    <span>Fecha Impresión:</span>
                    <span className="font-mono font-medium text-slate-900">
                      {todayFormatted}
                    </span>
                    <span>Fecha Emisión:</span>
                    <span className="font-mono font-medium text-slate-900">
                      {emissionFormatted}
                    </span>
                  </div>
                </div>

                <div className="mt-2.5 flex items-center justify-between rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-bold text-slate-950">
                  <span>Número</span>
                  <span className="font-mono tracking-wider">{receiptNumber}</span>
                </div>
              </div>
            </div>

            {/* RECUADRO DATOS DEL EMPLEADO */}
            <div className="mt-3 grid gap-x-4 gap-y-1.5 rounded-lg border border-slate-700 px-3.5 py-2.5 text-xs sm:grid-cols-3">
              <div className="sm:col-span-2">
                <span className="text-slate-600">Empleado: </span>
                <span className="font-bold text-slate-950">
                  <span className="font-mono">{empCode}</span>{" "}
                  {receipt.empleadoNombre.toUpperCase()}
                </span>
              </div>
              <div>
                <span className="text-slate-600">Nómina: </span>
                <span className="font-bold text-slate-950">{receipt.semanaLabel}</span>
              </div>

              <div>
                <span className="text-slate-600">Cédula: </span>
                <span className="font-bold text-slate-950">
                  {receipt.empleadoCedula || "No registrada"}
                </span>
              </div>
              <div className="sm:col-span-2">
                <span className="text-slate-600">Cargo: </span>
                <span className="font-bold text-slate-950">
                  {receipt.empleadoCargo || "Técnico de Mantenimiento"}
                </span>
              </div>

              <div>
                <span className="text-slate-600">Sueldo Base: </span>
                <span className="font-mono font-bold text-slate-950">
                  $ {fmtNum(receipt.salarioBaseUsd)}
                </span>
              </div>
              <div>
                <span className="text-slate-600">Fecha Pago: </span>
                <span className="font-mono font-bold text-slate-950">
                  {emissionFormatted}
                </span>
              </div>
              <div>
                <span className="text-slate-600">Estado: </span>
                <span className="font-bold text-emerald-700">{receipt.estado}</span>
              </div>
            </div>

            {/* TABLA FORMAL DE CONCEPTOS */}
            <div className="mt-3.5 overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50">
                    <th className="rounded-l-md border-y border-l border-slate-700 px-2.5 py-2 text-left font-bold text-slate-950">
                      Concepto
                    </th>
                    <th className="border-y border-slate-700 px-2.5 py-2 text-left font-bold text-slate-950">
                      Descripción
                    </th>
                    <th className="border-y border-slate-700 px-2.5 py-2 text-right font-bold text-slate-950">
                      Valor Auxiliar
                    </th>
                    <th className="border-y border-slate-700 px-2.5 py-2 text-right font-bold text-slate-950">
                      Asignación ($)
                    </th>
                    <th className="rounded-r-md border-y border-r border-slate-700 px-2.5 py-2 text-right font-bold text-slate-950">
                      Deduc/Reten ($)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 border-b-[1.5px] border-slate-700">
                  {rows.map((r) => (
                    <tr key={r.code}>
                      <td className="px-2.5 py-2 font-mono font-semibold text-slate-800">
                        {r.code}
                      </td>
                      <td className="px-2.5 py-2 text-slate-900">{r.description}</td>
                      <td className="px-2.5 py-2 text-right font-mono text-slate-600">
                        {r.auxValue}
                      </td>
                      <td className="px-2.5 py-2 text-right font-mono font-medium text-slate-950">
                        {fmtNum(r.asignacion)}
                      </td>
                      <td
                        className={`px-2.5 py-2 text-right font-mono font-medium ${
                          r.deduccion > 0 ? "text-red-700" : "text-slate-700"
                        }`}
                      >
                        {r.deduccion > 0 ? `-${fmtNum(r.deduccion)}` : "0,00"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* SUBTOTALES */}
              <div className="mt-2 grid grid-cols-[1fr_105px_105px] items-center px-2.5 text-xs font-bold text-slate-950">
                <div className="pr-3 text-right">Total:</div>
                <div className="text-right font-mono">
                  {fmtNum(totalAsignacionesUsd)}
                </div>
                <div
                  className={`text-right font-mono ${
                    totalDeduccionesUsd > 0 ? "text-red-700" : "text-slate-900"
                  }`}
                >
                  {totalDeduccionesUsd > 0
                    ? `-${fmtNum(totalDeduccionesUsd)}`
                    : "0,00"}
                </div>
              </div>

              {/* CAJA ENMARCADA NETO A PAGAR */}
              <div className="mt-3 flex justify-end">
                <div className="w-full max-w-[350px] rounded-lg border-[1.5px] border-slate-800 bg-slate-50/70 px-4 py-2.5">
                  <div className="flex items-baseline justify-between text-sm font-extrabold text-slate-950">
                    <span>Neto a Pagar (USD):</span>
                    <span className="font-mono text-base">$ {fmtNum(netoUsd)}</span>
                  </div>
                  <div className="mt-1.5 flex items-baseline justify-between border-t border-dashed border-slate-300 pt-1.5 text-xs font-bold text-[#1e3a8a]">
                    <span>Equivalente Bs (BCV {fmtNum(receipt.tasaBcv)}):</span>
                    <span className="font-mono">Bs. {fmtNum(netoBs)}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* OBSERVACIONES */}
            <div className="mt-10 min-h-[54px] rounded-lg border border-slate-700 px-3.5 py-2.5 text-xs text-slate-800">
              <span className="font-bold text-slate-950">Observaciones: </span>
              Recibo de Nómina {receipt.semanaLabel} #{receiptNumber}
              {receipt.notas ? ` — ${receipt.notas}` : ""}.
            </div>

            {/* BLOQUE DE FIRMAS CENTRADO (IDÉNTICO AL FORMATO ERP) */}
            <div className="mt-8 grid items-start gap-6 sm:grid-cols-[180px_1fr]">
              <div className="pt-1 text-left text-xs font-extrabold text-slate-950 sm:text-right">
                Recibe conforme:
              </div>
              <div className="max-w-[290px] space-y-6">
                <div className="border-t border-slate-700 pt-1 text-center text-[11px] text-slate-700">
                  Firma
                </div>
                <div className="border-t border-slate-700 pt-1 text-center text-[11px] text-slate-700">
                  C.I.
                </div>
                <div className="border-t border-slate-700 pt-1 text-center text-[11px] text-slate-700">
                  Fecha
                </div>
              </div>
            </div>

            {/* PIE DE PÁGINA FORMAL */}
            <div className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-slate-300 pt-2 text-[10px] text-slate-500">
              <span>https://entotap-dashboard.vercel.app</span>
              <span>{settings.companyName} · Nómina Semanal</span>
              <span className="font-mono">Recibo #{receiptNumber}</span>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
