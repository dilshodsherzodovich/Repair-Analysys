import api from "../axios";
import { PaginatedData } from "../types/general";
import {
  PurchaseChoices,
  PurchaseContract,
  PurchaseContractPayload,
  PurchaseListParams,
  PurchaseSummary,
  PurchaseSummaryParams,
} from "../types/purchase";

const BASE = "/purchase/contracts";

/** Drops empty filters so they are not sent as `?x=`. */
const clean = <T extends object>(params: T) =>
  Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== ""),
  );

export const purchaseService = {
  async getChoices(): Promise<PurchaseChoices> {
    const response = await api.get<PurchaseChoices>(`${BASE}/choices/`);
    return response.data;
  },

  async getContracts(
    params?: PurchaseListParams,
  ): Promise<PaginatedData<PurchaseContract>> {
    const response = await api.get<PaginatedData<PurchaseContract>>(
      `${BASE}/`,
      { params: clean(params ?? {}) },
    );
    return response.data;
  },

  /** One contract. (The API also takes an array of up to 500 — all or nothing.) */
  async createContract(
    payload: PurchaseContractPayload,
  ): Promise<PurchaseContract> {
    const response = await api.post<PurchaseContract>(`${BASE}/`, payload);
    return response.data;
  },

  async updateContract(
    id: number | string,
    payload: Partial<PurchaseContractPayload>,
  ): Promise<PurchaseContract> {
    const response = await api.patch<PurchaseContract>(
      `${BASE}/${id}/`,
      payload,
    );
    return response.data;
  },

  async deleteContract(id: number | string): Promise<void> {
    await api.delete(`${BASE}/${id}/`);
  },

  async getMonthlySummary(
    params: PurchaseSummaryParams,
  ): Promise<PurchaseSummary> {
    const response = await api.get<PurchaseSummary>(
      `${BASE}/monthly-summary/`,
      { params: clean(params) },
    );
    return response.data;
  },

  /** Appendix 4 as an .xlsx file; same params and filters as the summary. */
  async exportMonthlySummary(params: PurchaseSummaryParams): Promise<Blob> {
    const response = await api.get<Blob>(`${BASE}/monthly-summary/export/`, {
      params: clean(params),
      responseType: "blob",
    });
    return response.data;
  },
};

export default purchaseService;
