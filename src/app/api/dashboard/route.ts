import { desc } from "drizzle-orm";
import { connection, NextResponse } from "next/server";
import { getDb, isDatabaseConfigured } from "@/db";
import { ensureSchema, getOrCreateSettings } from "@/db/bootstrap";
import {
  activityLogs,
  employees,
  overtimeLogs,
  payrollPayments,
  shifts,
  webhookEvents,
} from "@/db/schema";


export async function GET() {
  await connection();
  if (!isDatabaseConfigured()) {
    return NextResponse.json({
      ok: true,
      dbConfigured: false,
      settings: null,
      employees: [],
      shifts: [],
      overtime: [],
      payroll: [],
      webhookEvents: [],
      activityLogs: [],
      unreadNotificationsCount: 0,
      kpis: null,
    });
  }

  try {
    await ensureSchema();
    const db = getDb();
    const [
      settings,
      empList,
      shiftList,
      overtimeList,
      payrollList,
      eventsList,
      activityList,
    ] = await Promise.all([
      getOrCreateSettings(),
      db.select().from(employees).orderBy(employees.nombre),
      db.select().from(shifts).orderBy(desc(shifts.fecha), desc(shifts.id)).limit(400),
      db
        .select()
        .from(overtimeLogs)
        .orderBy(desc(overtimeLogs.fecha), desc(overtimeLogs.id))
        .limit(300),
      db
        .select()
        .from(payrollPayments)
        .orderBy(desc(payrollPayments.fechaPago), desc(payrollPayments.id))
        .limit(200),
      db.select().from(webhookEvents).orderBy(desc(webhookEvents.id)).limit(50),
      db.select().from(activityLogs).orderBy(desc(activityLogs.id)).limit(120),
    ]);

    const empMap = new Map(empList.map((e) => [e.id, e]));

    const enrichedShifts = shiftList.map((s) => ({
      ...s,
      empleadoNombre: empMap.get(s.employeeId)?.nombre ?? `ID #${s.employeeId}`,
      empleadoGrupo: empMap.get(s.employeeId)?.grupo ?? "",
    }));

    const enrichedOvertime = overtimeList.map((o) => ({
      ...o,
      empleadoNombre: empMap.get(o.employeeId)?.nombre ?? `ID #${o.employeeId}`,
      empleadoCargo: empMap.get(o.employeeId)?.cargo ?? "",
    }));

    const enrichedPayroll = payrollList.map((p) => ({
      ...p,
      empleadoNombre: empMap.get(p.employeeId)?.nombre ?? `ID #${p.employeeId}`,
      empleadoCedula: empMap.get(p.employeeId)?.cedula ?? "",
      empleadoCargo: empMap.get(p.employeeId)?.cargo ?? "",
    }));

    const totalHorasTurnos = shiftList.reduce((acc, s) => acc + s.horas, 0);
    const totalHorasExtras = overtimeList.reduce((acc, o) => acc + o.horas, 0);
    const facturableTurnosUsd = shiftList.reduce((acc, s) => acc + s.montoFacturableUsd, 0);
    const facturableExtrasUsd = overtimeList.reduce((acc, o) => acc + o.montoFacturableUsd, 0);
    const totalFacturableUsd = Number((facturableTurnosUsd + facturableExtrasUsd).toFixed(2));

    const costoExtrasTecnicosUsd = overtimeList.reduce((acc, o) => acc + o.montoTecnicoUsd, 0);
    const totalNominaPagadaUsd = payrollList.reduce((acc, p) => acc + p.totalUsd, 0);
    const costoEstimadoTecnicosUsd =
      totalNominaPagadaUsd > 0
        ? totalNominaPagadaUsd
        : Number(
            (
              empList.filter((e) => e.activo).reduce((a, e) => a + e.salarioSemanal, 0) +
              costoExtrasTecnicosUsd
            ).toFixed(2)
          );

    const gananciaNetaUsd = Number((totalFacturableUsd - costoEstimadoTecnicosUsd).toFixed(2));
    const margenPct =
      totalFacturableUsd > 0
        ? Number(((gananciaNetaUsd / totalFacturableUsd) * 100).toFixed(1))
        : 0;

    // Resumen por Orden de Compra (OC)
    const poMap = new Map<string, { code: string; horas: number; facturableUsd: number }>();
    for (const s of shiftList) {
      const curr = poMap.get(s.ordenCompra) || { code: s.ordenCompra, horas: 0, facturableUsd: 0 };
      curr.horas += s.horas;
      curr.facturableUsd = Number((curr.facturableUsd + s.montoFacturableUsd).toFixed(2));
      poMap.set(s.ordenCompra, curr);
    }
    for (const o of overtimeList) {
      const curr = poMap.get(o.ordenCompra) || { code: o.ordenCompra, horas: 0, facturableUsd: 0 };
      curr.horas += o.horas;
      curr.facturableUsd = Number((curr.facturableUsd + o.montoFacturableUsd).toFixed(2));
      poMap.set(o.ordenCompra, curr);
    }

    // Resumen por técnico para gráfica
    const byEmployee = empList
      .filter((e) => e.activo)
      .map((emp) => {
        const empShifts = shiftList.filter((s) => s.employeeId === emp.id);
        const empExtras = overtimeList.filter((o) => o.employeeId === emp.id);
        const horasTurnos = empShifts.reduce((a, s) => a + s.horas, 0);
        const horasExtras = empExtras.reduce((a, o) => a + o.horas, 0);
        const facturable = Number(
          (
            empShifts.reduce((a, s) => a + s.montoFacturableUsd, 0) +
            empExtras.reduce((a, o) => a + o.montoFacturableUsd, 0)
          ).toFixed(2)
        );
        const costoTec = Number(
          (
            emp.salarioSemanal + empExtras.reduce((a, o) => a + o.montoTecnicoUsd, 0)
          ).toFixed(2)
        );
        return {
          id: emp.id,
          nombre: emp.nombre,
          shortName: emp.nombre.split(" ")[0],
          grupo: emp.grupo,
          horasTurnos,
          horasExtras,
          facturableUsd: facturable,
          costoTecnicoUsd: costoTec,
        };
      });

    return NextResponse.json({
      ok: true,
      dbConfigured: true,
      settings,
      employees: empList,
      shifts: enrichedShifts,
      overtime: enrichedOvertime,
      payroll: enrichedPayroll,
      webhookEvents: eventsList,
      activityLogs: activityList,
      unreadNotificationsCount: activityList.filter((a) => !a.read).length,
      kpis: {
        activeEmployees: empList.filter((e) => e.activo).length,
        totalHorasTurnos,
        totalHorasExtras,
        facturableTurnosUsd: Number(facturableTurnosUsd.toFixed(2)),
        facturableExtrasUsd: Number(facturableExtrasUsd.toFixed(2)),
        totalFacturableUsd,
        ivaUsd: Number(((totalFacturableUsd * settings.ivaPct) / 100).toFixed(2)),
        islrUsd: Number(((totalFacturableUsd * settings.islrPct) / 100).toFixed(2)),
        costoExtrasTecnicosUsd: Number(costoExtrasTecnicosUsd.toFixed(2)),
        totalNominaPagadaUsd: Number(totalNominaPagadaUsd.toFixed(2)),
        gananciaNetaUsd,
        margenPct,
        pendingOvertimeCount: overtimeList.filter((o) => o.estado === "Pendiente").length,
        purchaseOrders: Array.from(poMap.values()),
        byEmployee,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, dbConfigured: true, error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
