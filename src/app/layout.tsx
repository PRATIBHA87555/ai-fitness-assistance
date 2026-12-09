import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Mukta } from "next/font/google";
import "./globals.css";
import { AppProvider } from "@/context/AppContext";
import { getRazorpayConfig, getSupabaseConfig, hasAiConfigured } from "@/lib/env";
import { getInitialServerSession } from "@/lib/supabase/server";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import AuthModal from "@/components/AuthModal";
import UpgradeModal from "@/components/UpgradeModal";
import VideoModal from "@/components/VideoModal";
import PostureCoachModal from "@/components/PostureCoachModal";
import AssistantWidget from "@/components/AssistantWidget";
import ToastContainer from "@/components/ToastContainer";

const display = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: "variable",
  variable: "--font-bricolage",
  display: "swap"
});
const body = Mukta({
  subsets: ["latin", "devanagari"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mukta",
  display: "swap"
});

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "FitSaathi: AI fitness coach that knows your body", template: "%s | FitSaathi" },
  description:
    "Workouts that adapt to knee pain, BP and diabetes, Indian meal plans, a food photo scanner, a camera form coach and a Hindi and English voice coach.",
  manifest: "/manifest.json",
  icons: { icon: "/assets/icon.svg", apple: "/assets/icon.svg" },
  appleWebApp: { capable: true, title: "FitSaathi", statusBarStyle: "default" },
  openGraph: {
    title: "FitSaathi: AI fitness coach that knows your body",
    description: "Safe workouts, Indian meals and a Hindi and English voice coach.",
    type: "website",
    locale: "en_IN"
  }
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f7fb" },
    { media: "(prefers-color-scheme: dark)", color: "#0e1022" }
  ]
};

// Applies the saved theme before first paint so dark-mode users don't see a white flash.
const themeScript = `try{var t=localStorage.getItem("fs_theme");if(t!=="dark"&&t!=="light"){t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}document.documentElement.dataset.theme=t}catch(e){}`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const sb = getSupabaseConfig();
  const rzp = getRazorpayConfig();
  const initialSession = await getInitialServerSession();

  const initialConfig = {
    supabaseUrl: sb.url,
    supabaseAnonKey: sb.anonKey,
    supabaseEnabled: sb.enabled,
    razorpayKeyId: rzp.keyId,
    razorpayEnabled: rzp.enabled,
    aiEnabled: hasAiConfigured()
  };

  return (
    <html lang="en-IN" className={`${display.variable} ${body.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <AppProvider initialConfig={initialConfig} initialSession={initialSession}>
          <Navbar />
          <main id="main">{children}</main>
          <Footer />
          <AuthModal />
          <UpgradeModal />
          <VideoModal />
          <PostureCoachModal />
          <AssistantWidget />
          <ToastContainer />
        </AppProvider>
      </body>
    </html>
  );
}
