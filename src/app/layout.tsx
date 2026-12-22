import type { Metadata } from "next";
import { Fraunces, Karla } from "next/font/google";
import "./globals.css";

/**
 * Type from Sourab's Forma library, Marigold Kitchen template
 * (catalogue 2026-12-17): Fraunces display + Karla body.
 * Light weights only — regular headings, medium controls at most.
 */
const display = Fraunces({
  subsets: ["latin"],
  weight: ["400", "500"],
  style: ["normal", "italic"],
  variable: "--font-display",
});
const body = Karla({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-body",
});

export const metadata: Metadata = {
  title: "Creative Agent — GoStudio assignment",
  description: "AI creative agent chat built on the fal Agent SDK",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}
