import type { Metadata } from "next";
import { IBM_Plex_Mono, Space_Grotesk } from "next/font/google";
import "./globals.css";
import { WalletBar } from "@/components/research/WalletBar";

const headingFont = Space_Grotesk({
  variable: "--font-heading",
  subsets: ["latin"],
});

const monoFont = IBM_Plex_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
});

export const metadata: Metadata = {
  title: "Ark-Agent",
  description: "An AI research agent whose memory lives as Arkiv entities — owned by your wallet.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${headingFont.variable} ${monoFont.variable} h-full antialiased`}
    >
      <body className="h-full overflow-hidden bg-[var(--page-bg)] text-slate-950">
        <div className="flex h-full flex-col overflow-hidden">
          <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/85 backdrop-blur">
            <div className="mx-auto flex max-w-[1600px] items-center justify-between px-6 py-4">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-slate-400">
                  Powered by Arkiv
                </p>
                <h1 className="font-[family:var(--font-heading)] text-lg font-semibold tracking-tight text-slate-900">
                  Ark-Agent
                </h1>
              </div>
              <WalletBar />
            </div>
          </header>
          <main className="mx-auto flex min-h-0 w-full max-w-[1600px] flex-1 overflow-hidden py-5">
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}
