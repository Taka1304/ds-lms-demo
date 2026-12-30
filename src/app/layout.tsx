import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "@/app/providers";
import { ThemeProvider } from "@/components/layout/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { NavigationGuardProvider } from "next-navigation-guard";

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
      </body>
    </html>
  );
}
