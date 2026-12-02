import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import api from "../axios";
import { queryKeys } from "../querykey";
import { authService } from "../services/auth.service";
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
  is_active: boolean;
}

/** Roles allowed on /sriv/locomotives/ — everyone else gets 403 there. */
const SRIV_LOCOMOTIVE_ROLES = ["admin", "sriv_admin", "sriv_moderator"];

/**
 * All locomotives, inactive ones included, for dropdowns whose records may
 * point at a deactivated locomotive (delays, MPR journal). Roles without access
 * to /sriv/locomotives/ fall back to the general, active-only list. Active
 * locomotives come first.
 */
export function useSrivLocomotives(enabled: boolean = true) {
  const role = authService.getUser()?.role ?? "";
  const canUseSriv = SRIV_LOCOMOTIVE_ROLES.includes(role);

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
  });

  const general = useGetLocomotives(enabled && !canUseSriv);

  const items = useMemo<LocomotiveItem[]>(() => {
    if (canUseSriv) {
      return (sriv.data ?? [])
        .map((l) => ({
          id: l.id,
          name: l.name,
          model: l.locomotive_model?.name ?? null,
          is_active: l.is_active,
        }))
        .sort((a, b) => Number(b.is_active) - Number(a.is_active));
    }
    return (general.data?.results ?? []).map((l) => ({
      id: l.id,
      name: l.name,
      model: l.model_name ?? null,
      is_active: true,
    }));
  }, [canUseSriv, sriv.data, general.data]);

  return {
    items,
    isLoading: canUseSriv ? sriv.isLoading : general.isLoading,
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
