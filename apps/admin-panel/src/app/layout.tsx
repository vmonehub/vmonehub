import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import "./theme-forms.css";
import "@/styles/theme.css";
import "@/styles/typography.css";
import "@/styles/animations.css";
import "@/styles/mobile-utils.css";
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
  title: "admin-panel",
  description: "admin control panel",
  icons: {
    icon: [
      { url: "/icon.png?v=5", type: "image/png" },
    ],
    shortcut: "/icon.png?v=5",
    apple: "/icon.png?v=5",
  },
};

const authStorageIsolationScript = `
(() => {
  try {
    if (typeof window === 'undefined') return;
    if (window.__VM_AUTH_STORAGE_PATCHED__) return;
    window.__VM_AUTH_STORAGE_PATCHED__ = true;

    const AUTH_KEYS = new Set(['token', 'user', 'admin_token', 'admin_user']);
    const storageProto = Storage.prototype;
    const nativeGetItem = storageProto.getItem;
    const nativeSetItem = storageProto.setItem;
    const nativeRemoveItem = storageProto.removeItem;
    const nativeClear = storageProto.clear;

    const local = window.localStorage;
    const session = window.sessionStorage;

    AUTH_KEYS.forEach((key) => {
      const sessionValue = nativeGetItem.call(session, key);
      const localValue = nativeGetItem.call(local, key);

      // Never restore auth from shared localStorage; it can leak credentials
      // across tabs/accounts. Keep only tab-scoped session auth.
      if (sessionValue === null && localValue !== null) {
        nativeRemoveItem.call(local, key);
        return;
      }

      nativeRemoveItem.call(local, key);
    });

    storageProto.getItem = function getItemPatched(key) {
      const keyName = String(key);
      if (this === local && AUTH_KEYS.has(keyName)) {
        return nativeGetItem.call(session, keyName);
      }
      return nativeGetItem.call(this, keyName);
    };

    storageProto.setItem = function setItemPatched(key, value) {
      const keyName = String(key);
      if (this === local && AUTH_KEYS.has(keyName)) {
        nativeSetItem.call(session, keyName, String(value));
        nativeRemoveItem.call(local, keyName);
        return;
      }
      nativeSetItem.call(this, keyName, String(value));
    };

    storageProto.removeItem = function removeItemPatched(key) {
      const keyName = String(key);
      if (this === local && AUTH_KEYS.has(keyName)) {
        nativeRemoveItem.call(session, keyName);
        nativeRemoveItem.call(local, keyName);
        return;
      }
      nativeRemoveItem.call(this, keyName);
    };

    storageProto.clear = function clearPatched() {
      if (this === local) {
        AUTH_KEYS.forEach((key) => nativeRemoveItem.call(session, key));
      }
      nativeClear.call(this);
    };
  } catch (error) {
    // Ignore patching errors and fall back to native storage behavior.
  }
})();
`;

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
        <Script
          id="auth-storage-isolation"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{ __html: authStorageIsolationScript }}
        />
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
