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

/** Roles allowed on /sriv/locomotives/ — everyone else gets 403 there. */
const SRIV_LOCOMOTIVE_ROLES = ["admin", "sriv_admin", "sriv_moderator"];

/**
 * Locomotive options for the Sriv module. Delays may involve a locomotive that
 * was deactivated since, so Sriv roles get all of them (inactive marked and
 * listed last). Other roles fall back to the general, active-only list.
 */
export function useSrivLocomotiveOptions(
  inactiveLabel: string,
  enabled: boolean = true,
) {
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

  const toLabel = (name: string, model?: string | null) =>
    model ? `${name} — ${model}` : name;

  const options = canUseSriv
    ? [...(sriv.data ?? [])]
        // stable sort keeps the backend's name order inside each part
        .sort((a, b) => Number(b.is_active) - Number(a.is_active))
        .map((loc) => {
          const label = toLabel(loc.name, loc.locomotive_model?.name);
          return {
            value: String(loc.id),
            label: loc.is_active ? label : `${label} (${inactiveLabel})`,
          };
        })
    : (general.data?.results ?? []).map((loc) => ({
        value: String(loc.id),
        label: toLabel(loc.name, loc.model_name),
      }));

  return {
    options,
    isLoading: canUseSriv ? sriv.isLoading : general.isLoading,
  };
}
