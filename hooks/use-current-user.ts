"use client";

import { useMe } from "@/api/hooks/use-auth";
import type { UserData } from "@/api/types/auth";

/**
 * Current user as returned by the server (`/account/auth/me/`), or null while
 * it is not loaded. `AuthGuard` only renders protected pages once it is, so
 * pages can rely on it synchronously. Never read the user from storage.
 */
export function useCurrentUser(): UserData | null {
  return useMe().data ?? null;
}
