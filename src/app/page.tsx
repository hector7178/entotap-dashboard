import { Suspense } from "react";
import { EntotapDashboard } from "@/components/dashboard/EntotapDashboard";

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
          Cargando panel Entotap Control HH...
        </div>
      }
    >
      <EntotapDashboard />
    </Suspense>
  );
}
