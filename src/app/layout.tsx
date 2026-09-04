import type { Metadata } from "next";
import Script from "next/script";
import type { ReactNode } from "react";
import { Noto_Serif_SC } from "next/font/google";
import "./globals.css";

export const metadata: Metadata = {
  title: "amoter1.com",
  description: "amoter 的私人空间",
  icons: {
    icon: [
      { url: "/favicon-feather-v1-16.png", type: "image/png", sizes: "16x16" },
      { url: "/favicon-feather-v1-32.png", type: "image/png", sizes: "32x32" },
      { url: "/favicon-feather-v1-48.png", type: "image/png", sizes: "48x48" },
      { url: "/favicon-feather-v1-96.png", type: "image/png", sizes: "96x96" },
    ],
    shortcut: ["/favicon-feather-v1-32.png"],
    apple: [{ url: "/favicon-feather-v1-96.png", type: "image/png", sizes: "96x96" }],
  },
  robots: { index: false, follow: false },
};
const themeScript = `(() => { try { const saved = localStorage.getItem("amoter1-theme"); const theme = saved === "dark" || saved === "light" ? saved : (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"); document.documentElement.dataset.theme = theme; } catch {} })()`;
const serif = Noto_Serif_SC({
  subsets: ["latin", "chinese-simplified"],
  weight: ["400", "700"],
  display: "swap",
  variable: "--font-serif",
});

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN" className={serif.variable} suppressHydrationWarning>
      <body>
        {children}
        <Script id="theme-init" strategy="beforeInteractive">
          {themeScript}
        </Script>
      </body>
    </html>
  );
}
