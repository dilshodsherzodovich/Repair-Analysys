"use client";
import {
  QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { authService } from "../services/auth.service";
import { LoginCredentials, LoginResponse, UserData } from "../types/auth";
import { queryKeys } from "../querykey";
import { isEchAccount } from "@/lib/permissions";

/** Persist only the session tokens from a login/hand-off response. */
export function storeAuth(data: LoginResponse): void {
  const { access, refresh } = data;
  const expiryDate = authService.getTokenExpiry(access);
  authService.storeAuth(access, refresh, expiryDate?.toISOString());
}

/**
 * `/account/auth/me/`, also kept as `authService`'s in-memory user so code
 * outside React can read it synchronously. The only place that user is set.
 */
async function fetchMe(): Promise<UserData> {
  const user = await authService.getMe();
  authService.setUser(user);
  return user;
}

/**
 * Fetch the current user from the server (`/account/auth/me/`) into the
 * `useMe` cache, bypassing anything cached for a previous session. Call after
 * storing new tokens; route on the returned user, never on the login JSON.
 */
export async function loadMe(queryClient: QueryClient): Promise<UserData> {
  // Drop any in-flight request made with the previous token.
  await queryClient.cancelQueries({ queryKey: [queryKeys.auth.me] });
  return queryClient.fetchQuery({
    queryKey: [queryKeys.auth.me],
    queryFn: fetchMe,
    staleTime: 0,
  });
}

/**
 * The current user (identity, role, organization, branch) as returned by the
 * server. Single source of truth for every UI/role decision; kept in memory
 * only. Disabled while there is no access token.
 */
export function useMe(options?: { enabled?: boolean }) {
  const hasToken =
    typeof window !== "undefined" && !!authService.getToken();

  return useQuery({
    queryKey: [queryKeys.auth.me],
    queryFn: fetchMe,
    enabled: hasToken && (options?.enabled ?? true),
  });
}

/**
 * Hook for login mutation
 */
export function useLogin() {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: async (credentials: LoginCredentials) => {
      // Store the tokens, then take the user from the server.
      storeAuth(await authService.login(credentials));
      return loadMe(queryClient);
    },
    onSuccess: (user) => {
      // Invalidate auth queries
      queryClient.invalidateQueries({ queryKey: [queryKeys.auth.login] });

      // Redirect based on user role (case-insensitive)
      const roleLower = user.role?.toLowerCase() || "";
      if (isEchAccount(user)) {
        router.push("/defective-works");
      } else if (roleLower === "observer") {
        router.push("/bulletins");
      } else {
        router.push("/");
      }
    },
    onError: (error: Error) => {
      console.error("Login failed:", error.message);
    },
  });
}

/** Credentials login dedicated to the ECH entry point. The token is only
 * persisted after the backend profile proves that this is an ECH account. */
export function useEchLogin() {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: async (credentials: LoginCredentials) => {
      const data = await authService.login(credentials);
      const user = await authService.getMe(data.access);
      if (!isEchAccount(user)) {
        throw new Error("Bu hisob ECH foydalanuvchisi emas");
      }
      return { data, user };
    },
    onSuccess: ({ data, user }) => {
      storeAuth(data);
      authService.setUser(user);
      queryClient.setQueryData([queryKeys.auth.me], user);
      queryClient.invalidateQueries({ queryKey: [queryKeys.auth.login] });
      router.replace("/defective-works");
    },
  });
}

export function useSsoCallback() {
  const router = useRouter();
  const queryClient = useQueryClient();

  return useMutation<UserData, Error, { code: string; state?: string }>({
    mutationFn: async ({ code, state }) => {
      storeAuth(await authService.oauthCallback(code, state));
      return loadMe(queryClient);
    },
    onSuccess: (user: UserData) => {
      queryClient.invalidateQueries({ queryKey: [queryKeys.auth.login] });

      const role = user.role?.toLowerCase() || "";
      const orgId = user.branch?.organization?.id;

      if (isEchAccount(user)) {
        router.replace("/defective-works");
      } else if (role === "sriv_moderator" || role === "sriv_admin") {
        router.replace("/delays");
      } else if (role === "repair_staff") {
        router.replace(`/duty-uzel/${orgId}`);
      } else if (role === "passport_staff") {
        router.replace(`/depo/${orgId}`);
      } else {
        router.replace("/");
      }
    },
  });
}

/**
 * Hook for logout mutation
 */
export function useLogout() {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: () => authService.logout({ revoke: true }),
    onSuccess: () => {
      // Clear all queries
      queryClient.clear();

      // Redirect to login
      router.push("/login");
    },
  });
}
