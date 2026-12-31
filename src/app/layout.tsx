import SaveSignal from "@/components/SaveSignal";
import type { Metadata, Viewport } from "next";
import { Great_Vibes, Nunito_Sans, Playfair_Display } from "next/font/google";
import Link from "next/link";
import "./globals.css";
import Voice from "@/components/Voice";
import AppLock from "@/components/AppLock";
import StayFresh from "@/components/StayFresh";
import ClearBadge from "@/components/ClearBadge";
import { cookies } from "next/headers";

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
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#d9598a", colorScheme: "light" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Only a quick look for the sign-in cookie: the lock screen is for signed-in members.
  const signedIn = (await cookies()).getAll().some((c) => c.name.startsWith("sb-") && c.name.includes("auth-token"));
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable} ${script.variable}`}>
      <body>
        <header className="top">
          <Link href="/" className="brand">Comeback<b>QUEEN</b></Link>
          <span>Recover · Revive · Rise</span>
        </header>
        {children}
        <SaveSignal />
        <Voice />
        <AppLock signedIn={signedIn} />
        <StayFresh />
        {signedIn && <ClearBadge />}
      </body>
    </html>
  );
}
