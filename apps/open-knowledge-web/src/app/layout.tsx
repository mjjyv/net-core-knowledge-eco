import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AuthProvider } from "@/components/auth/AuthProvider";
import { AppFooter } from "@/components/layout/AppFooter";
import { AppNavbar } from "@/components/layout/AppNavbar";
import "katex/dist/katex.min.css";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "The Ecosystem | Open Knowledge Web Portal",
    template: "%s | The Ecosystem"
  },
  description:
    "Cổng thư viện tri thức mở 4 cấp độ, đồng bộ Local-First PKM và cộng tác thời gian thực trên nền ASP.NET Core 8 & Next.js 15."
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi">
      <body className="flex min-h-screen flex-col font-sans antialiased">
        <AuthProvider>
          <AppNavbar />
          <main className="flex-1">{children}</main>
          <AppFooter />
        </AuthProvider>
      </body>
    </html>
  );
}
