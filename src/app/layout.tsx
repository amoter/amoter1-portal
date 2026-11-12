import type { Metadata, Viewport } from "next";
import { SiteProviders } from "@/components/site-providers";
import "./globals.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#f5f3ef",
};

export const metadata: Metadata = {
  title: "amoter1.com",
  description: "雪泥鸿爪",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "amoter",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="zh-CN" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-(--bg-paper) text-(--fg-ink)">
        <SiteProviders>{children}</SiteProviders>
      </body>
    </html>
  );
}
