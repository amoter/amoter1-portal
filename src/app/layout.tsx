import type { Metadata, Viewport } from "next";
import { LaunchSplash } from "@/components/launch-splash";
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

const THEME_INIT_SCRIPT = `(function(){try{if(localStorage.getItem("amoter_theme")==="night"){document.documentElement.dataset.theme="night";var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content","#18191d");}if(!("AmoterBridge" in window)&&!sessionStorage.getItem("amoter_splash_done")&&!(window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches)){var pool=["fangsheng","moongate","begonia"],last="";try{last=localStorage.getItem("amoter_splash_last")||"";}catch(e){}var choices=pool.filter(function(x){return x!==last;});var v=choices[Math.floor(Math.random()*choices.length)]||"moongate";try{localStorage.setItem("amoter_splash_last",v);}catch(e){}document.documentElement.dataset.splash="active";document.documentElement.dataset.splashVariant=v;}}catch(e){}})();`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="zh-CN" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col bg-(--bg-paper) text-(--fg-ink)">
        <LaunchSplash />
        <SiteProviders>{children}</SiteProviders>
      </body>
    </html>
  );
}
