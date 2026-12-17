import type { Metadata, Viewport } from "next";
import { DM_Serif_Display, Nunito_Sans } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const serif = DM_Serif_Display({ weight: "400", subsets: ["latin"], variable: "--serif" });
const sans = Nunito_Sans({ subsets: ["latin"], variable: "--sans" });

export const metadata: Metadata = {
  title: "Comeback Queen Coach",
  description: "Your Comeback Queen accountability coach.",
  robots: { index: false },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#5b1a3a" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable}`}>
      <body>
        <header className="top">
          <Link href="/" className="brand">Comeback Queen</Link>
          <span>Recover · Revive · Rise</span>
        </header>
        {children}
      </body>
    </html>
  );
}
