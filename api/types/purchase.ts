export type SupplierCategory = "external" | "uty_system";

/** A purchase contract (Appendix 3). Money and quantities are decimal strings. */
export interface PurchaseContract {
  id: number;
  organization: number;
  organization_name: string;
  organization_inn: string;
  supplier_name: string;
  supplier_inn: string;
  supplier_category: SupplierCategory;
  supplier_category_display: string;
  contract_number: string;
  contract_date: string;
  initial_amount: string;
  contract_amount: string;
  paid_amount: string;
  unit_price: string;
  unit: string;
  unit_display: string;
  quantity: string;
  lot_number: string;
  purchase_type: string;
  purchase_type_display: string;
  manufacturer_type: string;
  manufacturer_type_display: string;
  operator: string;
  operator_display: string;
  subject: string;
  initiator: string;
  created_by: number;
  created_by_name: string;
  created_time: string;
  last_updated_time: string;
}

/** The depot is taken from the user on the backend and is never sent. */
export interface PurchaseContractPayload {
  supplier_name: string;
  supplier_inn: string;
  supplier_category: SupplierCategory;
  contract_number: string;
  contract_date: string;
  initial_amount: string;
  contract_amount: string;
  paid_amount?: string;
  unit_price: string;
  unit: string;
  quantity: string;
  lot_number?: string;
  purchase_type: string;
  manufacturer_type: string;
  operator: string;
  subject: string;
  initiator: string;
}

export interface PurchaseFilters {
  organization?: number | string;
  year?: number | string;
  month?: number | string;
  date_from?: string;
  date_to?: string;
  supplier_category?: string;
  purchase_type?: string;
  operator?: string;
  manufacturer_type?: string;
  unit?: string;
  supplier_inn?: string;
  search?: string;
}

export interface PurchaseListParams extends PurchaseFilters {
  page?: number;
  page_size?: number;
  no_page?: boolean;
}

export interface PurchaseChoice {
  value: string;
  label: string;
}

export interface PurchaseChoices {
  unit: PurchaseChoice[];
  purchase_type: PurchaseChoice[];
  manufacturer_type: PurchaseChoice[];
  operator: PurchaseChoice[];
  supplier_category: PurchaseChoice[];
}

export interface PurchaseSummaryCell {
  count: number;
  amount: string;
  paid: string;
}

export interface PurchaseSummaryRow {
  external: PurchaseSummaryCell;
  uty_system: PurchaseSummaryCell;
  total: PurchaseSummaryCell;
}

export interface PurchaseSummaryMonth extends PurchaseSummaryRow {
  month: number;
  month_name: string;
}

/** Appendix 4: always 12 months plus the year total. */
export interface PurchaseSummary {
  year: number;
  months: PurchaseSummaryMonth[];
  total: PurchaseSummaryRow;
}

export interface PurchaseSummaryParams extends PurchaseFilters {
  year: number | string;
}
