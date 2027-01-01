import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const db = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false }
});

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json; charset=utf-8"
};

function reply(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

function getClientIp(req: Request): string | null {
  // Prefer an address supplied by the hosting proxy. Do not trust a client-supplied
  // X-Forwarded-For value as the visitor's identity because it can be spoofed.
  const direct = req.headers.get("cf-connecting-ip") || req.headers.get("x-real-ip");
  return direct && direct.trim() ? direct.trim() : null;
}

function maskIp(ip: string | null): string | null {
  if (!ip) return null;
  if (ip.includes(".")) {
    const parts = ip.split(".");
    if (parts.length === 4) return parts.slice(0, 3).join(".") + ".×";
    return "IPv4";
  }
  const parts = ip.split(":").filter(Boolean);
  return parts.length ? parts.slice(0, 2).join(":") + "::/32" : "IPv6";
}

async function sha256(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, "0")).join("");
}

async function lookupApproximateArea(ip: string | null) {
  if (!ip) return { country: null, region: null, city: null };
  try {
    const response = await fetch("https://ipwho.is/" + encodeURIComponent(ip), {
      signal: AbortSignal.timeout(4000),
      headers: { "Accept": "application/json" }
    });
    if (!response.ok) return { country: null, region: null, city: null };
    const data = await response.json();
    if (!data || data.success !== true) return { country: null, region: null, city: null };
    return {
      country: typeof data.country === "string" ? data.country.slice(0, 80) : null,
      region: typeof data.region === "string" ? data.region.slice(0, 80) : null,
      city: typeof data.city === "string" ? data.city.slice(0, 80) : null
    };
  } catch {
    return { country: null, region: null, city: null };
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply(405, { ok: false, error: "POST only" });
  if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
    return reply(500, { ok: false, error: "Server configuration is incomplete" });
  }

  try {
    const body = await req.json();
    const sessionId = typeof body.sessionId === "string" ? body.sessionId.trim() : "";
    if (!/^[A-Za-z0-9_-]{16,80}$/.test(sessionId)) {
      return reply(400, { ok: false, error: "Invalid session id" });
    }

    const sessionKey = await sha256("access-monitor-v1:" + sessionId);
    const pagePath = typeof body.path === "string"
      ? body.path.replace(/[\u0000-\u001f]/g, "").slice(0, 160)
      : "/";

    const { data: existing, error: findError } = await db
      .from("visits")
      .select("id")
      .eq("session_key", sessionKey)
      .maybeSingle();

    if (findError) throw findError;

    if (existing) {
      const { error: updateError } = await db
        .from("visits")
        .update({ last_seen: new Date().toISOString(), page_path: pagePath })
        .eq("session_key", sessionKey);
      if (updateError) throw updateError;
    } else {
      const ip = getClientIp(req);
      const area = await lookupApproximateArea(ip);
      const { error: insertError } = await db.from("visits").insert({
        session_key: sessionKey,
        ip_masked: maskIp(ip),
        country: area.country,
        region: area.region,
        city: area.city,
        page_path: pagePath
      });
      if (insertError) throw insertError;
    }

    const cutoff = new Date(Date.now() - 90_000).toISOString();
    const [totalResult, onlineResult] = await Promise.all([
      db.from("visits").select("id", { count: "exact", head: true }),
      db.from("visits").select("id", { count: "exact", head: true }).gte("last_seen", cutoff)
    ]);

    if (totalResult.error) throw totalResult.error;
    if (onlineResult.error) throw onlineResult.error;

    return reply(200, {
      ok: true,
      total: totalResult.count ?? 0,
      online: onlineResult.count ?? 0,
      updatedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error("Access tracking error:", error);
    return reply(500, { ok: false, error: "Access tracking failed" });
  }
});
