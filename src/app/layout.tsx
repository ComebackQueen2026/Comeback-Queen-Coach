import type { Metadata, Viewport } from "next";
import { Great_Vibes, Nunito_Sans, Playfair_Display } from "next/font/google";
import Link from "next/link";
import "./globals.css";
import Voice from "@/components/Voice";

const serif = Playfair_Display({ subsets: ["latin"], variable: "--serif" });
const script = Great_Vibes({ weight: "400", subsets: ["latin"], variable: "--script" });
const sans = Nunito_Sans({ subsets: ["latin"], variable: "--sans" });

export const metadata: Metadata = {
  title: "Comeback Queen Coach",
  description: "Your Comeback Queen accountability coach.",
  robots: { index: false },
  applicationName: "Comeback Queen",
  icons: { icon: [{ url: "/favicon-32.png", sizes: "32x32" }, { url: "/icon-192.png", sizes: "192x192" }], apple: "/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Comeback Queen", statusBarStyle: "default" },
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
        <Voice />
      </body>
    </html>
  );
}
