"use client";

import { useMemo, useState } from "react";
import {
  Banknote,
  Bell,
  CalendarDays,
  CheckCheck,
  Clock,
  Globe,
  Settings,
  Smartphone,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import type { ActivityLogItem } from "@/types/dashboard";

interface NotificationsModalProps {
  open: boolean;
  onClose: () => void;
  logs: ActivityLogItem[];
  unreadCount: number;
  onMarkAllRead: () => Promise<void>;
}

const FILTERS = [
  { id: "ALL", label: "Todos" },
  { id: "mobile", label: "App Móvil" },
  { id: "web", label: "Web" },
  { id: "overtime", label: "Horas Extras" },
  { id: "employee", label: "Personal" },
  { id: "shift", label: "Turnos" },
  { id: "payroll", label: "Nómina" },
] as const;

function getEventIcon(category: string, action: string) {
  if (action === "deleted") {
    if (category === "employee") {
      return {
        icon: UserMinus,
        bg: "bg-red-50 text-red-600",
      };
    }
    return {
      icon: Trash2,
      bg: "bg-red-50 text-red-600",
    };
  }
  if (category === "employee") {
    return {
      icon: action === "created" ? UserPlus : Users,
      bg: "bg-emerald-50 text-emerald-600",
    };
  }
  if (category === "overtime") {
    return {
      icon: Clock,
      bg: "bg-[#eef4ff] text-[#2563eb]",
    };
  }
  if (category === "shift") {
    return {
      icon: CalendarDays,
      bg: "bg-indigo-50 text-indigo-600",
    };
  }
  if (category === "payroll") {
    return {
      icon: Banknote,
      bg: "bg-emerald-50 text-emerald-700",
    };
  }
  return {
    icon: Settings,
    bg: "bg-slate-100 text-slate-600",
  };
}

function formatEventDateTime(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { date: iso, time: "" };
  return {
    date: d.toLocaleDateString("es-VE", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }),
    time: d.toLocaleTimeString("es-VE", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    }),
  };
}

export function NotificationsModal({
  open,
  onClose,
  logs,
  unreadCount,
  onMarkAllRead,
}: NotificationsModalProps) {
  const [filter, setFilter] = useState<string>("ALL");
  const [marking, setMarking] = useState(false);

  const filteredLogs = useMemo(() => {
    if (filter === "ALL") return logs;
    if (filter === "mobile" || filter === "web") {
      return logs.filter((l) => l.source === filter);
    }
    return logs.filter((l) => l.category === filter);
  }, [logs, filter]);

  const handleMarkRead = async () => {
    setMarking(true);
    try {
      await onMarkAllRead();
    } finally {
      setMarking(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[88vh] w-[95vw] max-w-2xl overflow-hidden rounded-[26px] border border-[#edf2fa] bg-white p-0 shadow-2xl sm:max-w-2xl"
      >
        {/* HEADER */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#edf2fa] bg-[#f7faff] px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#eef4ff] text-[#3b71f6]">
              <Bell className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-extrabold text-[#14213d]">
                  Notificaciones y Trazabilidad
                </h2>
                {unreadCount > 0 && (
                  <span className="rounded-full bg-[#3b71f6] px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                    {unreadCount} nuevas
                  </span>
                )}
              </div>
              <p className="text-xs text-[#7c8ba6]">
                Registro histórico de cambios realizados desde la Web y la App Android
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <Button
                variant="outline"
                size="xs"
                disabled={marking}
                onClick={handleMarkRead}
                className="rounded-full border-[#dce7fb] bg-white text-[#2563eb] hover:bg-[#eef4ff]"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                {marking ? "Marcando..." : "Marcar leídas"}
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={onClose}
              className="rounded-full text-[#6b7a99] hover:bg-[#eef4ff]"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* FILTROS */}
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto border-b border-[#edf2fa] bg-white px-5 py-2.5">
          {FILTERS.map((f) => {
            const active = filter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition ${
                  active
                    ? "bg-[#3b71f6] text-white"
                    : "bg-[#f4f7fc] text-[#5f6e8c] hover:text-[#14213d]"
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>

        {/* TIMELINE DE EVENTOS */}
        <div className="max-h-[58vh] overflow-y-auto px-5 py-4">
          {filteredLogs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#f4f7fc] text-[#8b98b2]">
                <Bell className="h-5 w-5" />
              </div>
              <p className="mt-3 text-sm font-bold text-[#14213d]">
                Sin eventos registrados todavía
              </p>
              <p className="mt-1 max-w-sm text-xs text-[#7c8ba6]">
                Cada técnico agregado o eliminado, turno asignado, hora extra o pago desde la Web o la App Android aparecerá aquí con su fecha y hora exacta.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredLogs.map((log) => {
                const { icon: Icon, bg } = getEventIcon(log.category, log.action);
                const dt = formatEventDateTime(log.createdAt);
                return (
                  <div
                    key={log.id}
                    className={`flex items-start gap-3 rounded-2xl border p-3.5 transition ${
                      !log.read
                        ? "border-[#dce7fb] bg-[#f7faff]"
                        : "border-[#edf2fa] bg-white"
                    }`}
                  >
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${bg}`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-[#14213d] sm:text-sm">
                            {log.title}
                          </span>
                          {!log.read && (
                            <span className="h-2 w-2 rounded-full bg-[#3b71f6]" />
                          )}
                        </div>

                        {log.source === "mobile" ? (
                          <Badge className="gap-1 rounded-full bg-indigo-50 text-[10px] text-indigo-700 hover:bg-indigo-50">
                            <Smartphone className="h-3 w-3" />
                            App Móvil
                          </Badge>
                        ) : (
                          <Badge
                            variant="outline"
                            className="gap-1 rounded-full border-[#dce7fb] text-[10px] text-[#3b71f6]"
                          >
                            <Globe className="h-3 w-3" />
                            Web
                          </Badge>
                        )}
                      </div>

                      <p className="mt-1 text-xs leading-relaxed text-[#5f6e8c]">
                        {log.description}
                      </p>

                      <div className="mt-2 flex items-center gap-1.5 font-mono text-[11px] font-medium text-[#8b98b2]">
                        <Clock className="h-3 w-3 text-[#3b71f6]" />
                        <span>{dt.date}</span>
                        <span>·</span>
                        <span className="font-semibold text-[#475569]">{dt.time}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
