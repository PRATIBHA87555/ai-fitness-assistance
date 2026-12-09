import { NextResponse } from "next/server";
import { getRazorpayConfig, getSupabaseConfig, hasAiConfigured } from "@/lib/env";

export async function GET() {
  const sb = getSupabaseConfig();
  const rzp = getRazorpayConfig();
  return NextResponse.json(
    {
      supabaseUrl: sb.url,
      supabaseAnonKey: sb.anonKey,
      supabaseEnabled: sb.enabled,
      razorpayKeyId: rzp.keyId,
      razorpayEnabled: rzp.enabled,
      aiEnabled: hasAiConfigured()
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
