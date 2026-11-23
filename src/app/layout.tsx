import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Stockroom · Grupo Dtech",
  description: "Inventario, proyectos y trazabilidad compartida",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
