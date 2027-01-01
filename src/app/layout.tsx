import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Entotap Control HH | Gestión de Turnos, Horas Extras y Nómina",
  description:
    "Panel administrativo de horas hombre, guardias B2 12×12, horas extras, nómina USD/Bs (BCV), facturación por OC y webhooks con la app móvil Android.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-slate-50 text-slate-950 font-sans">
        {children}
      </body>
    </html>
  );
}
