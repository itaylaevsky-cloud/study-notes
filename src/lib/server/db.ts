// Supabase client for the app's server only. It uses the same project as Recipe Book, but only the
// separate "study" schema. The secret key lives in Vercel (SUPABASE_URL, SUPABASE_SECRET_KEY) and never
// reaches the phone.
import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient<any, "study"> | null = null; // eslint-disable-line @typescript-eslint/no-explicit-any

export class NotConfiguredError extends Error {
  constructor() {
    super("השרת עוד לא מחובר ל-Supabase (חסרים SUPABASE_URL או SUPABASE_SECRET_KEY ב-Vercel)");
  }
}

export function dbConfigured(): boolean {
  return !!(process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY);
}

export function db() {
  if (client) return client;
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new NotConfiguredError();
  // Forgive a trailing slash or a pasted "/rest/v1".
  const base = url.trim().replace(/\/(rest|auth)\/v1\/?$/, "").replace(/\/+$/, "");
  client = createClient(base, key.trim(), {
    db: { schema: "study" },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return client;
}

/** Throw on a Supabase error, return the data otherwise. */
export function must<T>(res: { data: T; error: { message: string; code?: string } | null }): T {
  if (res.error) {
    const e = new Error(res.error.message) as Error & { code?: string };
    e.code = res.error.code;
    throw e;
  }
  return res.data;
}

/** A Supabase error that means the "study" schema isn't in the Data API's exposed schemas yet. */
export function isSchemaNotExposed(e: unknown): boolean {
  const msg = e instanceof Error ? e.message : String(e);
  return /schema must be one of|Invalid schema|PGRST106/i.test(msg) || (e as { code?: string })?.code === "PGRST106";
}
