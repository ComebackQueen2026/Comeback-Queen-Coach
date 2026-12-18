import type { Metadata, Viewport } from "next";
import { Great_Vibes, Nunito_Sans, Playfair_Display } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const serif = Playfair_Display({ subsets: ["latin"], variable: "--serif" });
const script = Great_Vibes({ weight: "400", subsets: ["latin"], variable: "--script" });
const sans = Nunito_Sans({ subsets: ["latin"], variable: "--sans" });

export const metadata: Metadata = {
  title: "Comeback Queen Coach",
  description: "Your Comeback Queen accountability coach.",
  robots: { index: false },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#d9598a" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable} ${script.variable}`}>
      <body>
        <header className="top">
          <Link href="/" className="brand">Comeback<b>QUEEN</b></Link>
          <span>Recover · Revive · Rise</span>
        </header>
        {children}
      </body>
    </html>
  );
}
