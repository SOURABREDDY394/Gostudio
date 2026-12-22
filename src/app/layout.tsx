import type { Metadata } from "next";
import { EB_Garamond, Josefin_Sans, Source_Sans_3 } from "next/font/google";
import "./globals.css";

/**
 * Type from Sourab's Forma library, Sage & Stone / Kuro templates:
 * EB Garamond for display, Josefin Sans for labels, Source Sans 3 body.
 * Light weights only — regular headings, medium controls at most.
 */
const display = EB_Garamond({ subsets: ["latin"], weight: ["400", "500"], style: ["normal", "italic"], variable: "--font-display" });
const body = Source_Sans_3({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-body" });
const label = Josefin_Sans({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-label" });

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
