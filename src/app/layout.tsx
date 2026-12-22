import type { Metadata } from "next";
import { Barlow, Barlow_Condensed, Comfortaa } from "next/font/google";
import "./globals.css";

/**
 * Type from Sourab's Forma template library, Neon template:
 * Comfortaa for display, Barlow Condensed for labels, Barlow for body.
 * Light weights only (regular headings, medium controls).
 */
const display = Comfortaa({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-display" });
const body = Barlow({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-body" });
const label = Barlow_Condensed({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-label" });

export const metadata: Metadata = {
  title: "Creative Agent — GoStudio assignment",
  description: "AI creative agent chat built on the fal Agent SDK",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${label.variable}`}>
      <body>{children}</body>
    </html>
  );
}
