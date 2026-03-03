import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import "./theme-forms.css";
import { ThemeProvider } from "@/context/ThemeContext";
import { GlobalApiLoading } from "@/components/common/GlobalApiLoading";
import { MonitoringProvider } from "@/components/common/MonitoringProvider";
import { AppDialogProvider } from "@/components/common/AppDialogProvider";
import { SystemStateProvider } from "@/context/SystemStateContext";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "vmbillx",
  description: "vmbillx billing platform",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="theme-dark" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased min-h-screen overflow-x-hidden`}
        suppressHydrationWarning
      >
        {/* App shell that guarantees height + scroll */}
        <div className="min-h-[100dvh] flex flex-col w-full">
          <ThemeProvider>
            <SystemStateProvider>
              <MonitoringProvider>
                <AppDialogProvider>
                  {/* Main scrolling region */}
                  <main className="flex-1 w-full overflow-auto">
                    <GlobalApiLoading>{children}</GlobalApiLoading>
                  </main>
                </AppDialogProvider>
              </MonitoringProvider>
            </SystemStateProvider>
          </ThemeProvider>
        </div>
      </body>
    </html>
  );
}