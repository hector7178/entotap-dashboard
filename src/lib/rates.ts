import type { AppSettingsRow } from "../db/schema";

export const SHIFT_TYPES = [
  "B2 12x12 Diurno",
  "B2 12x12 Nocturno",
  "Administrativo 8h",
  "Sábado/Domingo 8h",
  "Feriado",
  "Descanso",
] as const;

export const OVERTIME_TYPES = [
  "Extendido Diurno",
  "Extendido Nocturno",
  "Sáb/Dom",
  "Feriado",
] as const;

export const EMPLOYEE_GROUPS = [
  "Grupo 1",
  "Grupo 2",
  "Grupo 3",
  "Administrativo",
] as const;

export const PURCHASE_ORDERS = [
  { code: "4600076275", label: "OC 4600076275 (B2 12×12 Diurno / Nocturno)" },
  { code: "4600074434", label: "OC 4600074434 (Adm / Extendido / Sáb-Dom / Feriado)" },
] as const;

export function getDefaultPurchaseOrder(tipo: string): string {
  const lower = tipo.toLowerCase();
  if (lower.includes("b2") || lower.includes("12x12")) {
    return "4600076275";
  }
  return "4600074434";
}

export function computeShiftBillable(
  tipoTurno: string,
  horas: number,
  settings: Pick<
    AppSettingsRow,
    "tarifaClienteBase" | "tarifaClienteDiurno" | "tarifaClienteNocturno"
  >
): number {
  const lower = tipoTurno.toLowerCase();
  if (lower.includes("descanso")) return 0;
  if (
    lower.includes("noct") ||
    lower.includes("noche") ||
    lower.includes("feriado") ||
    lower.includes("sáb") ||
    lower.includes("sab") ||
    lower.includes("dom")
  ) {
    return Number((horas * settings.tarifaClienteNocturno).toFixed(2));
  }
  if (lower.includes("b2") || lower.includes("12x12") || lower.includes("tarde")) {
    return Number((horas * settings.tarifaClienteDiurno).toFixed(2));
  }
  // Administrativo / Base / Mañana
  return Number((horas * settings.tarifaClienteBase).toFixed(2));
}

export function computeOvertimeAmounts(
  tipo: string,
  horas: number,
  settings: Pick<
    AppSettingsRow,
    | "costoHoraExtraTec"
    | "costoDiaFeriadoTec"
    | "tarifaClienteDiurno"
    | "tarifaClienteNocturno"
  >,
  employeeHourlyRate?: number
): { montoTecnicoUsd: number; montoFacturableUsd: number } {
  const lower = tipo.toLowerCase();
  const isWeekendOrHoliday =
    lower.includes("feriado") || lower.includes("sáb") || lower.includes("sab") || lower.includes("dom");
  const isNight = lower.includes("noct") || lower.includes("noche");

  const techRate =
    employeeHourlyRate && employeeHourlyRate > 0
      ? employeeHourlyRate
      : settings.costoHoraExtraTec;

  const montoTecnicoUsd = isWeekendOrHoliday
    ? Number(((horas / 8) * settings.costoDiaFeriadoTec).toFixed(2))
    : Number((horas * techRate).toFixed(2));

  const clientRate =
    isWeekendOrHoliday || isNight
      ? settings.tarifaClienteNocturno
      : settings.tarifaClienteDiurno;

  const montoFacturableUsd = Number((horas * clientRate).toFixed(2));

  return { montoTecnicoUsd, montoFacturableUsd };
}

export function computePayrollTotals(params: {
  salarioBaseUsd: number;
  sobretiempoUsd: number;
  feriadosUsd: number;
  combustibleRefrigerioUsd: number;
  deduccionCajaUsd: number;
  adelantoDeudaUsd: number;
  tasaBcv: number;
}): { totalUsd: number; totalBs: number } {
  const totalUsd = Number(
    (
      params.salarioBaseUsd +
      params.sobretiempoUsd +
      params.feriadosUsd +
      params.combustibleRefrigerioUsd -
      params.deduccionCajaUsd -
      params.adelantoDeudaUsd
    ).toFixed(2)
  );
  const totalBs = Number((totalUsd * params.tasaBcv).toFixed(2));
  return { totalUsd, totalBs };
}

export function formatUsd(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatBs(value: number): string {
  return (
    "Bs. " +
    new Intl.NumberFormat("es-VE", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value)
  );
}
