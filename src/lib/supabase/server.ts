import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import crypto from "crypto";
import { getSupabaseConfig } from "@/lib/env";

export async function createServerSupabase() {
  const { url, anonKey } = getSupabaseConfig();
  if (!url || !anonKey) return null;
  const cookieStore = await cookies();
  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Called inside Server Component render where cookies are read-only
        }
      }
    }
  });
}

export async function getAuthenticatedUser(req?: NextRequest | Request) {
  const { url, anonKey } = getSupabaseConfig();
  if (!url || !anonKey) return null;

  // 1. Check Bearer JWT header first (sent by authenticated API calls)
  if (req) {
    const auth = req.headers.get("authorization") || "";
    const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
    if (token) {
      try {
        const r = await fetch(`${url}/auth/v1/user`, {
          headers: { apikey: anonKey, Authorization: `Bearer ${token}` },
          cache: "no-store"
        });
        if (r.ok) return await r.json();
      } catch {}
    }
  }

  // 2. Fallback to Supabase SSR session cookie
  try {
    const sb = await createServerSupabase();
    if (!sb) return null;
    const { data } = await sb.auth.getUser();
    return data?.user || null;
  } catch {
    return null;
  }
}

export async function supabaseAdmin(
  path: string,
  options: { method?: string; body?: unknown; prefer?: string } = {}
) {
  const { url, serviceRoleKey } = getSupabaseConfig();
  if (!url || !serviceRoleKey) return { ok: false, status: 0, data: null };
  const headers: Record<string, string> = {
    apikey: serviceRoleKey,
    Authorization: `Bearer ${serviceRoleKey}`,
    "Content-Type": "application/json"
  };
  if (options.prefer) headers.Prefer = options.prefer;
  try {
    const r = await fetch(`${url}/rest/v1/${path}`, {
      method: options.method || "GET",
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
      cache: "no-store"
    });
    let data: any = null;
    try { data = await r.json(); } catch {}
    return { ok: r.ok, status: r.status, data };
  } catch {
    return { ok: false, status: 502, data: null };
  }
}

export async function isAdminUser(user: { id?: string; email?: string } | null) {
  if (!user || !user.id) return false;
  const adminEmails = (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map(s => s.trim().toLowerCase())
    .filter(Boolean);
  if (user.email && adminEmails.includes(String(user.email).toLowerCase())) {
    return true;
  }
  const prof = await supabaseAdmin(`profiles?id=eq.${encodeURIComponent(user.id)}&select=is_admin`);
  if (Array.isArray(prof.data) && prof.data[0]?.is_admin === true) {
    return true;
  }
  return false;
}

export function timingSafeEqualHex(a: string, b: string) {
  if (!a || !b || a.length !== b.length) return false;
  return crypto.timingSafeEqual(Buffer.from(a, "utf8"), Buffer.from(b, "utf8"));
}
