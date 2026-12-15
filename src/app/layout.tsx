import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ToastProvider } from "@/features/common/components/ui/Toast";
import { ErrorBoundary } from "@/features/common/components/ErrorBoundary";

export const metadata: Metadata = {
  title: "Avametric",
  description: "Analytics dashboard for Avametric",
  // An internal tool behind a login: search engines must not list it or quote its pages.
  robots: { index: false, follow: false, nocache: true },
  icons: {
    icon: "/logo-new.svg",
    shortcut: "/logo-new.svg",
    apple: "/logo-new.svg",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ru">
      <body className="antialiased">
        <ErrorBoundary>
          <ToastProvider>{children}</ToastProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}
