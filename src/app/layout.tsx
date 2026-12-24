import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "@/app/providers";
import { ThemeProvider } from "@/components/layout/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { env } from "@/lib/env";
import { NavigationGuardProvider } from "next-navigation-guard";
import Script from "next/script";

export const metadata: Metadata = {
  title: "ds-lms-demo",
  description: "プログラミング学習を支援するアプリケーション",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja" suppressHydrationWarning>
      <body className="antialiased">
        <NavigationGuardProvider>
          <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
            <Providers>
              <main>
                {children}
                <Toaster richColors />
              </main>
            </Providers>
          </ThemeProvider>
        </NavigationGuardProvider>
        <Script async src="https://cloud.umami.is/script.js" data-website-id={env.NEXT_PUBLIC_UMAMI_WEBSITE_ID} />
      </body>
    </html>
  );
}
