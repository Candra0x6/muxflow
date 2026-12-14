import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import "./globals.css";
import { WalletProvider } from "@/components/WalletProvider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument-serif",
  weight: "400",
  style: ["normal", "italic"],
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  weight: ["400", "500", "600"],
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "MuxFlow — CAP-84 W… Treasury Routing & Blend v2.1 Auto-Yield",
  description:
    "Developer infrastructure and merchant treasury OS for Stellar Protocol 30 (CAP-84) W... muxed contract addresses, automatic Blend v2.1 yield, and signed ERP webhooks.",
  applicationName: "MuxFlow",
};

export const viewport: Viewport = {
  themeColor: "#f5f5f5",
  colorScheme: "light",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${instrumentSerif.variable} ${geistMono.variable}`}
    >
      <body className="min-h-dvh bg-arche-bg text-black antialiased selection:bg-arche-accent/15 selection:text-black">
        <WalletProvider>{children}</WalletProvider>
      </body>
    </html>
  );
}
