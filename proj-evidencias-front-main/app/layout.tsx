import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "App Evidências - FADERGS",
  description: "Gestão profissional de eventos acadêmicos e evidências."
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
