"use client";

import { useEffect, useState } from "react";
import { ensureSignedIn } from "@/lib/supabase/client";

/** Ensures an (anonymous) session exists and returns the user id. */
export function useSession() {
  const [userId, setUserId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    ensureSignedIn()
      .then((id) => active && setUserId(id))
      .catch((e) => active && setError((e as Error).message));
    return () => {
      active = false;
    };
  }, []);

  return { userId, error };
}
