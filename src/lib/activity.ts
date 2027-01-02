import { getDb } from "@/db";
import { activityLogs } from "@/db/schema";

export type ActivityCategory =
  | "employee"
  | "shift"
  | "overtime"
  | "payroll"
  | "settings"
  | "system";

export type ActivityAction =
  | "created"
  | "updated"
  | "deleted"
  | "approved"
  | "paid"
  | "synced";

export async function logActivity(params: {
  category: ActivityCategory;
  action: ActivityAction;
  title: string;
  description: string;
  source?: "web" | "mobile";
  entityId?: string | number;
}) {
  try {
    await getDb().insert(activityLogs).values({
      category: params.category,
      action: params.action,
      title: params.title,
      description: params.description,
      source: params.source ?? "web",
      entityId: params.entityId !== undefined ? String(params.entityId) : "",
      read: false,
    });
  } catch {
    // Nunca interrumpir la operación principal si falla la auditoría
  }
}
