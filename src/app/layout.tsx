import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/manrope";
import "./globals.css";

export const metadata: Metadata = {
  title: "anomea.vip",
  description: "Закрытое сообщество. Доступ только по приглашению.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ru">
      <body className="min-h-screen bg-[#111110] text-[#ece6db] antialiased">{children}</body>
    </html>
  );
}
