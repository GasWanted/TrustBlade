import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import NavbarWrapper from "@/components/NavbarWrapper";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "TrustBlade - Credibility Scores for Twitter/X",
  description: "AI-powered fact-checking and credibility scoring for Twitter/X profiles",
  keywords: ["fact-check", "twitter", "x", "credibility", "trust score", "misinformation"],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${inter.variable} font-sans antialiased bg-background text-foreground`}>
        <NavbarWrapper />
        {children}
      </body>
    </html>
  );
}
