import Link from "next/link";
import { SITE } from "@/config/site";
import type { Metadata, Viewport } from "next";
import { Archivo, Bebas_Neue, JetBrains_Mono } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";
import "./game.css";
import "./card.css";
import "./home.css";
import "./scout.css";
import "./training.css";
import "./duel.css";
import BallCursor from "@/components/BallCursor";

// Only the player cards and share images still use Bebas.
const display = Bebas_Neue({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-bebas",
});

// One family for the whole interface. The width axis does the shouting:
// expanded for headlines, normal for text, condensed for numbers.
const sans = Archivo({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-inter",
});

// The match log, which is written as a git log.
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

const TITLE = "Commit XI: your GitHub is a footballer";
const DESCRIPTION =
  "Type a GitHub username and get a rated player card made from real stats. Then send it into a penalty shootout, or build a team around it.";
export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: TITLE,
  description: DESCRIPTION,
  keywords: ["GitHub game", "football game", "developer cards", "GitHub stats", "FUT card", "rate my GitHub", "Commit XI"],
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
  themeColor: "#070a18",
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
        <header className="top">
          <Link href="/" className="logo">Commit&nbsp;XI</Link>
          <nav>
            <Link href="/">Cards</Link>
            <Link href="/#duel">1v1</Link>
            <Link href="/squad">Team</Link>
            <Link href="/match">Match</Link>
          </nav>
        </header>
        {children}
        <footer className="foot">
          <span>
            By <a href="https://www.abrarpriom.com/">Abrar Fahim Priom</a>, based on{" "}
            <a href="https://github.com/Younesfdj/gitfut">GitFut</a>
          </span>
          <a href="https://github.com/abrar-fahim-priom/gitfut">Source on GitHub</a>
        </footer>
        <BallCursor />
      </body>
    </html>
  );
}
