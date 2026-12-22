// Server-side Supabase clients for Next.js route handlers.
//
//  * `getRouteClient()` is scoped to the caller's cookies/JWT and respects RLS.
//    Use it only to identify the authenticated user.
//  * `getServiceClient()` uses the service-role key and BYPASSES RLS. It is the
//    single authoritative writer of game state. Never expose it to the client.
import { createServerClient } from "@supabase/ssr";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { SUPABASE_URL, SUPABASE_ANON_KEY, requireServiceRoleKey } from "./env";

/** Request-scoped client (reads the user's session cookies). RLS applies. */
export async function getRouteClient(): Promise<SupabaseClient> {
  const cookieStore = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (toSet) => {
        try {
          toSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // called from a context where cookies can't be set; safe to ignore.
        }
      },
    },
  });
}

let serviceClient: SupabaseClient | null = null;

/** Service-role client. Bypasses RLS. Server use only. */
export function getServiceClient(): SupabaseClient {
  if (!serviceClient) {
    serviceClient = createClient(SUPABASE_URL, requireServiceRoleKey(), {
      auth: { autoRefreshToken: false, persistSession: false },
    });
  }
  return serviceClient;
}

/** The authenticated user id, or null if not signed in. */
export async function getUserId(): Promise<string | null> {
  const supabase = await getRouteClient();
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? null;
}
