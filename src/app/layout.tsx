import { GeistSans } from "geist/font/sans";
import type { Metadata, Viewport } from "next";

import { DESCRIPCION_APP, NOMBRE_APP } from "@/lib/marca";

import "./globals.css";

export const metadata: Metadata = {
  title: { default: NOMBRE_APP, template: `%s · ${NOMBRE_APP}` },
  description: DESCRIPCION_APP,
  applicationName: NOMBRE_APP,
  appleWebApp: { capable: true, title: NOMBRE_APP, statusBarStyle: "default" },
  formatDetection: { telephone: false },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-CO" className={`${GeistSans.variable} h-full`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
