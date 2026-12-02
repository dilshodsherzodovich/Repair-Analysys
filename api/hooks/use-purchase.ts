import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { purchaseService } from "../services/purchase.service";
import { queryKeys } from "../querykey";
import {
  PurchaseContractPayload,
  PurchaseListParams,
  PurchaseSummaryParams,
} from "../types/purchase";

export function usePurchaseChoices(enabled: boolean = true) {
  return useQuery({
    queryKey: [queryKeys.purchase.choices],
    queryFn: () => purchaseService.getChoices(),
    staleTime: 60 * 60 * 1000,
    enabled,
  });
}

export function usePurchaseContracts(params?: PurchaseListParams) {
  return useQuery({
    queryKey: [queryKeys.purchase.contracts, params],
    queryFn: () => purchaseService.getContracts(params),
    staleTime: 60 * 1000,
  });
}

export function usePurchaseSummary(params: PurchaseSummaryParams) {
  return useQuery({
    queryKey: [queryKeys.purchase.summary, params],
    queryFn: () => purchaseService.getMonthlySummary(params),
    staleTime: 60 * 1000,
  });
}

/** The summary is calculated from the contracts, so both refresh together. */
function useInvalidatePurchase() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: [queryKeys.purchase.contracts] });
    queryClient.invalidateQueries({ queryKey: [queryKeys.purchase.summary] });
  };
}

export function useCreatePurchaseContract() {
  const invalidate = useInvalidatePurchase();
  return useMutation({
    mutationFn: (payload: PurchaseContractPayload) =>
      purchaseService.createContract(payload),
    onSuccess: invalidate,
  });
}

export function useUpdatePurchaseContract() {
  const invalidate = useInvalidatePurchase();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: number | string;
      payload: Partial<PurchaseContractPayload>;
    }) => purchaseService.updateContract(id, payload),
    onSuccess: invalidate,
  });
}

export function useDeletePurchaseContract() {
  const invalidate = useInvalidatePurchase();
  return useMutation({
    mutationFn: (id: number | string) => purchaseService.deleteContract(id),
    onSuccess: invalidate,
  });
}
