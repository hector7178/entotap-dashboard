# Entotap Control HH — Dashboard Web (Next.js + shadcn/ui + Neon Postgres)

Dashboard administrativo para gestión de personal de mantenimiento, turnos B2 12×12 / Administrativos, registro exacto de horas extras, facturación por Órdenes de Compra (OC), nómina semanal en USD/Bs (Tasa BCV), recibos imprimibles y comunicación bidireccional por **webhooks** con la app Android de Expo (`AppFreddy`).

## Stack
- **Next.js 16 (App Router)** + **TypeScript** + **Tailwind CSS v4**
- **shadcn/ui** + **Recharts** + **Lucide Icons**
- **Neon Postgres** (`@neondatabase/serverless`) + **Drizzle ORM**
- **Webhooks API** (`/api/webhooks/mobile`) con autenticación `x-webhook-secret` / `token`

## Variables de entorno
```env
DATABASE_URL=postgresql://...
WEBHOOK_SECRET=FREDDY_MANT_2026
APPS_SCRIPT_WEBHOOK_URL=https://script.google.com/macros/s/.../exec
```

## Endpoints Webhook (App Móvil)
- `GET /api/webhooks/mobile?token=<SECRET>&action=ping` — Probar conexión
- `GET /api/webhooks/mobile?token=<SECRET>&action=sync` — Sincronizar personal, turnos, horas extras y pagos
- `POST /api/webhooks/mobile` — Recibir eventos `add_extra`, `update_extra_estado`, `delete_extra`, `upsert_empleado`, `upsert_turno`, `add_pago`
