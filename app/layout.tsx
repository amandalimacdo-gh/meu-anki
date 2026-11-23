import type { Metadata, Viewport } from "next";
import "./globals.css";
import Nav from "@/components/Nav";
import SwRegister from "@/components/SwRegister";

export const metadata: Metadata = {
  title: "Meu Anki",
  description: "Flashcards com repetição espaçada",
  manifest: "/manifest.webmanifest",
  icons: { apple: "/icons/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Anki", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#3b6cf6",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <link
          rel="icon"
          href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ctext y='.9em' font-size='90'%3E🗂️%3C/text%3E%3C/svg%3E"
        />
      </head>
      <body>
        <Nav />
        {children}
        <SwRegister />
      </body>
    </html>
  );
}
