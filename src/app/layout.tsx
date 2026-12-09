import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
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

const inter = Inter({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-inter" });
const plusJakarta = Plus_Jakarta_Sans({ subsets: ["latin"], weight: ["600", "700", "800"], variable: "--font-jakarta" });

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "FitSaathi | AI fitness coach that knows your body",
  description: "Adaptive workouts, Indian nutrition, clinical meal photo scanner, live posture AI, and nearby specialists.",
  manifest: "/manifest.json",
  icons: { icon: "/assets/icon.svg" }
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#2563EB"
};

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
    <html lang="en" className={`${inter.variable} ${plusJakarta.variable}`} suppressHydrationWarning>
      <body>
        <AppProvider initialConfig={initialConfig} initialSession={initialSession}>
          <Navbar />
          <main>{children}</main>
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
