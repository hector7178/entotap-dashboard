import type { Metadata } from "next";
import { Geist_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Entotap Control HH | Dashboard de Turnos, Horas Extras y Nómina",
  description:
    "Panel moderno y responsive para gestión de horas hombre, turnos B2 12×12, horas extras, nómina USD/Bs (BCV) y webhooks con la app móvil Android.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      className={`${plusJakarta.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#eaeff7] font-sans text-[#14213d]">
        {children}
      </body>
    </html>
  );
}
