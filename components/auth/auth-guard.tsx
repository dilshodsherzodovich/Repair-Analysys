"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { authService } from "@/api/services/auth.service";
import { storeAuth } from "@/api/hooks/use-auth";
import type { LoginResponse, UserData } from "@/api/types/auth";
import { isEchAccount } from "@/lib/permissions";

interface AuthGuardProps {
  children: React.ReactNode;
  publicRoutes?: string[];
}

const DEFAULT_PUBLIC_ROUTES = ["/login", "/auth/callback"];
const ECH_DEFAULT_ROUTE = "/defective-works";
const PUBLIC_DEFECT_CREATE_ROUTE = "/defective-works/create";

// Map organization_id to EMM depo_id (stored on the user as `emm_depo_id`,
// read by the TU-137 pages).
const ORG_TO_DEPO_ID: Record<number, number> = {
  1: 1,
  2: 2,
  3: 7,
  4: 6,
  5: 3,
  6: 4,
  7: 8,
  8: 5,
};

// Codes already acted on (stored + navigated). Module-level so StrictMode's
// double effect and later re-renders never handle the same code twice.
const handledAuthCodes = new Set<string>();

// Only accept same-origin absolute paths for the portal's `page` param.
function isSafeInternalPath(path: string): boolean {
  return /^\/(?![\/\\])/.test(path);
}

function isEchAllowedRoute(pathname: string): boolean {
  return (
    pathname === ECH_DEFAULT_ROUTE ||
    pathname.startsWith(`${ECH_DEFAULT_ROUTE}/`)
  );
}

function getDefaultRouteForRole(user: UserData | null): string {
  if (!user || !user.role) return "/";

  if (isEchAccount(user)) return ECH_DEFAULT_ROUTE;

  const role = user.role.toLowerCase();

  if (role === "sriv_moderator" || role === "sriv_admin") {
    return "/delays";
  }

  if (
    role === "payroll" ||
    role === "payroll_admin" ||
    role === "accountant"
  ) {
    return "/recovery";
  }

  if (role === "repair_staff") {
    return `/duty-uzel/${user?.branch?.organization?.id}`;
  }

  if (role === "passport_staff") {
    return `/depo/${user?.branch?.organization?.id}`;
  }

  return "/";
}

export function AuthGuard({ children, publicRoutes }: AuthGuardProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [isClient, setIsClient] = useState(false);
  const searchParams = useSearchParams();

  // One-time SSO hand-off code from the portal (?auth_code=...). While it is in
  // the URL we are mid-exchange: no other guard redirects may run.
  const authCode = searchParams.get("auth_code") || "";

  const safePublicRoutes = useMemo(
    () => publicRoutes || DEFAULT_PUBLIC_ROUTES,
    [publicRoutes],
  );
  const isLoginPage = pathname === "/login";
  const isPublicRoute = safePublicRoutes.includes(pathname);

  useEffect(() => {
    setIsClient(true);
  }, []);

  useEffect(() => {
    if (!isClient || !authCode) return;

    // SSO hand-off: exchange the one-time code for tokens + user, store them
    // exactly like the username/password login, then route by role.
    authService
      .exchangeHandoffCode(authCode)
      .then((data) => {
        if (handledAuthCodes.has(authCode)) return;
        handledAuthCodes.add(authCode);

        const orgId = data.branch?.organization?.id;
        const authData = {
          ...data,
          ...(orgId && ORG_TO_DEPO_ID[orgId]
            ? { emm_depo_id: ORG_TO_DEPO_ID[orgId] }
            : {}),
        } as LoginResponse;
        storeAuth(authData);

        const params = new URLSearchParams(window.location.search);
        params.delete("auth_code");
        const page = params.get("page") || "";
        const usePage = !isEchAccount(authData) && isSafeInternalPath(page);
        if (usePage) params.delete("page");

        const target = isEchAccount(authData)
          ? ECH_DEFAULT_ROUTE
          : usePage
            ? page
            : getDefaultRouteForRole(authData);
        // Keep any other params, minus auth_code (and `page` once consumed).
        const query = params.toString();
        router.replace(
          query ? `${target}${target.includes("?") ? "&" : "?"}${query}` : target,
        );
      })
      .catch((error) => {
        if (handledAuthCodes.has(authCode)) return;
        handledAuthCodes.add(authCode);

        // Expired / used / invalid code: treat as not logged in.
        console.error("Failed to exchange auth code", error);
        authService.clearStorage();
        router.replace("/login");
      });
  }, [authCode, isClient, router]);

  useEffect(() => {
    if (!isClient || authCode) return;

    const isAuthenticated = authService.isAuthenticated();

    if (!isAuthenticated && !isPublicRoute) {
      router.push("/login");
      return;
    }

    if (isAuthenticated) {
      const storedUser = authService.getUser();
      const defaultRoute = getDefaultRouteForRole(storedUser);

      if (
        isEchAccount(storedUser) &&
        pathname === PUBLIC_DEFECT_CREATE_ROUTE
      ) {
        router.replace(ECH_DEFAULT_ROUTE);
        return;
      }

      // ECH is a stricter account scope than role. Even an admin ECH account
      // cannot navigate to non-revision pages by entering their URL directly.
      if (
        isEchAccount(storedUser) &&
        !isPublicRoute &&
        !isEchAllowedRoute(pathname)
      ) {
        router.replace(ECH_DEFAULT_ROUTE);
        return;
      }

      // If on login page, redirect to default route
      if (isLoginPage) {
        router.push(defaultRoute);
        return;
      }

      // If on root path and user should be on a different default route, redirect
      if (pathname === "/" && defaultRoute !== "/") {
        router.replace(defaultRoute);
        return;
      }
    }
  }, [authCode, isClient, isLoginPage, isPublicRoute, pathname, router]);

  if (!isClient || authCode) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Yuklanmoqda...</p>
        </div>
      </div>
    );
  }

  if (!isPublicRoute && !authService.isAuthenticated()) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">
            Avtorizatsiya sahifasiga yo'naltirilmoqda...
          </p>
        </div>
      </div>
    );
  }

  if (!isPublicRoute && authService.isAuthenticated()) {
    const storedUser = authService.getUser();
    if (
      isEchAccount(storedUser) &&
      !isEchAllowedRoute(pathname)
    ) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Yo'naltirilmoqda...</p>
          </div>
        </div>
      );
    }
  }


  if (
    isPublicRoute &&
    pathname === PUBLIC_DEFECT_CREATE_ROUTE &&
    authService.isAuthenticated() &&
    isEchAccount(authService.getUser())
  ) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Yo'naltirilmoqda...</p>
        </div>
      </div>
    );
  }

  if (isLoginPage && authService.isAuthenticated()) {
    const storedUser = authService.getUser();
    const defaultRoute = getDefaultRouteForRole(storedUser);
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Bosh sahifaga yo'naltirilmoqda...</p>
        </div>
      </div>
    );
  }

  // Check if authenticated user is on root but should be on a different default route
  if (authService.isAuthenticated() && pathname === "/") {
    const storedUser = authService.getUser();
    const defaultRoute = getDefaultRouteForRole(storedUser);
    if (defaultRoute !== "/") {
      return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Yo'naltirilmoqda...</p>
          </div>
        </div>
      );
    }
  }

  return <>{children}</>;
}
