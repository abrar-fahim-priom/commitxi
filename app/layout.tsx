import Link from "next/link";
import { SITE } from "@/config/site";
import type { Metadata, Viewport } from "next";
import { Bebas_Neue, Inter, JetBrains_Mono } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";
import "./xi.css";
import { Layers } from "lucide-react";

// Display — ultra-condensed all-caps for the WC26 "tournament" impact.
const display = Bebas_Neue({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-bebas",
});

// UI / body — clean and legible at small sizes.
const sans = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

// The "@handle" / dev signal.
const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
});

// FUT card fonts (DINPro suite) ported from the Python generator — used by the
// player card overlays. (Champions-*.otf/ttf are also bundled in ./fonts for
// future use but not wired here.)
const dinCond = localFont({
  src: "./fonts/DINPro-Cond.otf",
  variable: "--font-din-cond",
  display: "swap",
});
const dinBold = localFont({
  src: "./fonts/DINPro-CondBold.otf",
  variable: "--font-din-bold",
  display: "swap",
});
const dinMedium = localFont({
  src: "./fonts/DINPro-CondMedium.otf",
  variable: "--font-din-medium",
  display: "swap",
});

const TITLE = "Commit XI — Developer trading cards";
const DESCRIPTION =
  "Turn public GitHub activity into a football card. Customize your edition, build a collection and challenge friends.";
export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: TITLE,
  description: DESCRIPTION,
  keywords: [
    "GitHub profile card",
    "rate my GitHub",
    "GitHub stats",
    "developer trading card",
    "FUT card",
    "GitHub rating",
    "World Cup",
    "Commit XI",
  ],
  alternates: { canonical: "/" },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: SITE,
    siteName: "Commit XI",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
  },
};

export const viewport: Viewport = {
  themeColor: "#10110f",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${display.variable} ${sans.variable} ${mono.variable} ${dinCond.variable} ${dinBold.variable} ${dinMedium.variable} antialiased`}
    >
      <body>
        <header className="xi-wrap xi-head">
          <Link href="/" className="xi-logo">
            COMMIT <i>XI</i>
          </Link>
          <nav>
            <Link href="/#editions">Editions</Link>
            <Link href="/#rules">How it works</Link>
            <Link href="/vault">
              <Layers size={17} /> Vault
            </Link>
          </nav>
        </header>
        {children}
        <footer className="xi-wrap xi-foot">
          <Link href="/">COMMIT XI</Link>
          <span>
            By <Link href="https://www.abrarpriom.com/">Abrar Fahim Priom</Link> ·
            Based on <Link href="https://github.com/Younesfdj/gitfut">GitFut</Link>
          </span>
          <Link href="https://github.com/abrar-fahim-priom/gitfut">Source ↗</Link>
        </footer>
      </body>
    </html>
  );
}
