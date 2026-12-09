import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import api from "../axios";
import { queryKeys } from "../querykey";
import { authService } from "../services/auth.service";
import { hasAnyPermission } from "@/lib/permissions";
import { PaginatedData } from "../types/general";
import { useGetLocomotives } from "./use-locomotives";

export interface SrivLocomotive {
  id: number;
  name: string;
  locomotive_model: { id: number; name: string } | null;
  is_active: boolean;
}

/** Normalised item, the same for the Sriv endpoint and the general fallback. */
export interface LocomotiveItem {
  id: number;
  name: string;
  model: string | null;
  model_id: string | null;
  is_active: boolean;
}

/**
 * Permissions that grant access to a module whose records may reference a
 * deactivated locomotive (MPR, Pantograf, Sriv/delays, Nosozliklar/defective
 * works). Anyone who can see one of these gets the inactive-inclusive list
 * from /sriv/locomotives/; the backend grants the endpoint to the same roles.
 */
const SRIV_LOCOMOTIVE_PERMISSIONS = [
  "view_orders",
  "view_pantograf",
  "view_delays",
  "view_defective_works",
] as const;

/**
 * All locomotives, inactive ones included, for dropdowns whose records may
 * point at a deactivated locomotive. Users without access to the modules above
 * (or whom the backend still rejects with 403) fall back to the general,
 * active-only list. Active locomotives come first.
 */
export function useSrivLocomotives(enabled: boolean = true) {
  const user = authService.getUser();
  const canUseSriv = hasAnyPermission(user, [...SRIV_LOCOMOTIVE_PERMISSIONS]);

  const sriv = useQuery({
    queryKey: [queryKeys.locomotives.list, "sriv"],
    queryFn: async () => {
      const response = await api.get<PaginatedData<SrivLocomotive>>(
        "/sriv/locomotives/",
        { params: { no_page: true } },
      );
      return response.data.results;
    },
    enabled: enabled && canUseSriv,
    staleTime: 30 * 60 * 1000,
    // A 403 means the backend has not granted this role the endpoint yet;
    // don't retry, just fall back to the general active-only list below.
    retry: (failureCount, error: any) =>
      error?.response?.status === 403 ? false : failureCount < 2,
  });

  // Use the Sriv list when the user may and the backend allowed it; otherwise
  // fall back to the general active-only list (so nothing breaks on a 403).
  const usingSriv = canUseSriv && !sriv.isError;
  const general = useGetLocomotives(enabled && !usingSriv);

  const items = useMemo<LocomotiveItem[]>(() => {
    if (usingSriv) {
      return (sriv.data ?? [])
        .map((l) => ({
          id: l.id,
          name: l.name,
          model: l.locomotive_model?.name ?? null,
          model_id:
            l.locomotive_model?.id != null ? String(l.locomotive_model.id) : null,
          is_active: l.is_active,
        }))
        .sort((a, b) => Number(b.is_active) - Number(a.is_active));
    }
    return (general.data?.results ?? []).map((l) => ({
      id: l.id,
      name: l.name,
      model: l.model_name ?? null,
      model_id: l.model_id ?? null,
      is_active: true,
    }));
  }, [usingSriv, sriv.data, general.data]);

  return {
    items,
    isLoading: usingSriv ? sriv.isLoading : general.isLoading,
  };
}

/** "0769 — 2ВЛ-80С", with the inactive label appended for inactive ones. */
export function locomotiveLabel(l: LocomotiveItem, inactiveLabel: string) {
  const base = l.model ? `${l.name} — ${l.model}` : l.name;
  return l.is_active ? base : `${base} (${inactiveLabel})`;
}

/** Id-valued options, used by the Sriv delay form and list filter. */
export function useSrivLocomotiveOptions(
  inactiveLabel: string,
  enabled: boolean = true,
) {
  const { items, isLoading } = useSrivLocomotives(enabled);
  const options = useMemo(
    () =>
      items.map((l) => ({
        value: String(l.id),
        label: locomotiveLabel(l, inactiveLabel),
      })),
    [items, inactiveLabel],
  );
  return { options, isLoading };
}
