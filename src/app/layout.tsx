import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { BRAND } from "@/lib/brand";
import "./globals.css";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist", display: "swap" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono", display: "swap" });

export const metadata: Metadata = {
  title: { default: `${BRAND.name}: ${BRAND.tagline}`, template: `%s · ${BRAND.name}` },
  description: "Order ahead. Cook against demand. Collect without guesswork. Campus food pre-ordering with verified payment, capacity-aware pickup windows and a kitchen production planner.",
  applicationName: BRAND.name,
};

export const viewport: Viewport = { themeColor: "#12624E", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-NG" className={`${geist.variable} ${geistMono.variable}`}>
      <body className="min-h-dvh font-sans">
        <a href="#main" className="sr-only-focusable fixed left-4 top-4 z-50 rounded-control bg-primary px-4 py-2 text-sm font-medium text-white">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
