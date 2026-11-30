import type { Metadata } from "next";
import { JetBrains_Mono, Newsreader, Plus_Jakarta_Sans } from "next/font/google";
import type { ReactNode } from "react";
import { AuthProvider } from "@/components/auth/AuthProvider";
import { AppFooter } from "@/components/layout/AppFooter";
import { AppNavbar } from "@/components/layout/AppNavbar";
import { THEME_INIT_SCRIPT, ThemeProvider } from "@/components/theme/ThemeProvider";
import "katex/dist/katex.min.css";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin", "vietnamese"],
  variable: "--font-jakarta",
  display: "swap"
});

const newsreader = Newsreader({
  subsets: ["latin", "vietnamese"],
  variable: "--font-newsreader",
  display: "swap"
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin", "vietnamese"],
  variable: "--font-jetbrains",
  display: "swap"
});

export const metadata: Metadata = {
  title: {
    default: "The Ecosystem | Cổng Tri Thức Mở",
    template: "%s | The Ecosystem"
  },
  description:
    "Nền tảng thư viện tri thức phân tầng, không gian ghi chú cá nhân ngoại tuyến và phòng học cộng tác thời gian thực."
};

export default function RootLayout({ children }: { children: ReactNode }) {
  const runtimeSignalRBase =
    process.env.NEXT_PUBLIC_API_BASE_URL ||
    process.env.API_INTERNAL_BASE_URL ||
    undefined;

  return (
    <html
      lang="vi"
      suppressHydrationWarning
      data-api-base={runtimeSignalRBase}
      className={`${plusJakarta.variable} ${newsreader.variable} ${jetbrainsMono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="flex min-h-screen flex-col bg-[var(--bg-canvas)] font-sans text-[var(--text-primary)] antialiased">
        <a
          href="#main-content"
          className="sr-only fixed top-3 left-3 z-50 rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-[var(--accent-on-primary)] focus:not-sr-only"
        >
          Chuyển tới nội dung chính
        </a>
        <ThemeProvider>
          <AuthProvider>
            <AppNavbar />
            <main id="main-content" className="flex-1">
              {children}
            </main>
            <AppFooter />
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
