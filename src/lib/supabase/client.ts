import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;
let lastKey = "";

export function getBrowserSupabase(url?: string, anonKey?: string): SupabaseClient | null {
  const sbUrl = (url || process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim().replace(/\/$/, "");
  const sbAnon = (anonKey || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();
  if (!sbUrl || !sbAnon) return null;
  const sig = `${sbUrl}|${sbAnon}`;
  if (!client || lastKey !== sig) {
    client = createBrowserClient(sbUrl, sbAnon);
    lastKey = sig;
  }
  return client;
}
