"use client";

import { useCallback, useMemo, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { PageHeader } from "@/ui/page-header";
import { PaginatedTable, type TableColumn } from "@/ui/paginated-table";
import PageFilters from "@/ui/filters";
import { AddButton } from "@/ui/add-button";
import { Badge } from "@/ui/badge";
import { useFilterParams } from "@/lib/hooks/useFilterParams";
import { getPageCount } from "@/lib/utils";
import { formatDate, formatNumber } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import { authService } from "@/api/services/auth.service";
import { useSnackbar } from "@/providers/snackbar-provider";
import { useOrganizations } from "@/api/hooks/use-organizations";
import {
  useCreatePurchaseContract,
  useDeletePurchaseContract,
  usePurchaseChoices,
  usePurchaseContracts,
  useUpdatePurchaseContract,
} from "@/api/hooks/use-purchase";
import type {
  PurchaseContract,
  PurchaseContractPayload,
} from "@/api/types/purchase";
import { ContractModal } from "./contract-modal";

const money = (v: string) => formatNumber(v, { digits: 2 });

/** DRF errors are `{field: [messages]}`; show the first message with its field. */
export function apiErrorMessage(error: any, fallback: string): string {
  const data = error?.response?.data;
  if (typeof data?.detail === "string") return data.detail;
  if (data && typeof data === "object") {
    const [field, msgs] = Object.entries(data)[0] ?? [];
    const first = Array.isArray(msgs) ? msgs[0] : msgs;
    if (field && typeof first === "string") return `${field}: ${first}`;
  }
  return error?.message || fallback;
}

export function currentYearOptions(allLabel: string) {
  const year = new Date().getFullYear();
  return [
    { value: "", label: allLabel },
    ...Array.from({ length: 6 }, (_, i) => String(year - i)).map((y) => ({
      value: y,
      label: y,
    })),
  ];
}

export function ContractsTab({ tabSwitch }: { tabSwitch: ReactNode }) {
  const t = useTranslations("PurchasePage");
  const { getAllQueryValues } = useFilterParams();
  const {
    q,
    page,
    pageSize,
    year,
    month,
    supplier_category,
    purchase_type,
    organization,
    start_date,
    end_date,
  } = getAllQueryValues();
  const { showSuccess, showError } = useSnackbar();

  const user = authService.getUser();
  const canChooseOrganization = hasPermission(user, "choose_organization");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [mode, setMode] = useState<"create" | "edit">("create");
  const [selected, setSelected] = useState<PurchaseContract | null>(null);

  const currentPage = page ? parseInt(page) : 1;
  const itemsPerPage = pageSize ? parseInt(pageSize) : 10;

  const { data, isLoading, error: apiError } = usePurchaseContracts({
    page: currentPage,
    page_size: itemsPerPage,
    search: q || undefined,
    year: year || undefined,
    month: month || undefined,
    date_from: start_date || undefined,
    date_to: end_date || undefined,
    supplier_category: supplier_category || undefined,
    purchase_type: purchase_type || undefined,
    organization: canChooseOrganization ? organization || undefined : undefined,
  });
  const { data: choices } = usePurchaseChoices();
  const { data: organizations, isLoading: isLoadingOrganizations } =
    useOrganizations();

  const createMutation = useCreatePurchaseContract();
  const updateMutation = useUpdatePurchaseContract();
  const deleteMutation = useDeletePurchaseContract();

  const rows = data?.results ?? [];
  const totalPages = getPageCount(data?.count ?? 0, itemsPerPage) || 1;
  const error =
    apiError instanceof Error
      ? apiError
      : apiError
        ? new Error(t("errors.generic"))
        : null;

  const handleCreate = useCallback(() => {
    setSelected(null);
    setMode("create");
    setIsModalOpen(true);
  }, []);

  const handleEdit = useCallback((row: PurchaseContract) => {
    setSelected(row);
    setMode("edit");
    setIsModalOpen(true);
  }, []);

  const closeModal = useCallback(() => {
    setIsModalOpen(false);
    setSelected(null);
  }, []);

  const handleSave = useCallback(
    (payload: PurchaseContractPayload) => {
      if (mode === "create") {
        createMutation.mutate(payload, {
          onSuccess: () => {
            showSuccess(t("messages.create_success"));
            closeModal();
          },
          onError: (e) =>
            showError(t("errors.generic"), apiErrorMessage(e, t("errors.create"))),
        });
      } else if (selected) {
        updateMutation.mutate(
          { id: selected.id, payload },
          {
            onSuccess: () => {
              showSuccess(t("messages.update_success"));
              closeModal();
            },
            onError: (e) =>
              showError(t("errors.generic"), apiErrorMessage(e, t("errors.update"))),
          },
        );
      }
    },
    [mode, selected, createMutation, updateMutation, showSuccess, showError, closeModal, t],
  );

  const handleDelete = useCallback(
    async (row: PurchaseContract) => {
      try {
        await deleteMutation.mutateAsync(row.id);
        showSuccess(t("messages.delete_success"));
      } catch (e) {
        showError(t("errors.generic"), apiErrorMessage(e, t("errors.delete")));
        throw e;
      }
    },
    [deleteMutation, showSuccess, showError, t],
  );

  const columns: TableColumn<PurchaseContract>[] = [
    {
      key: "contract_date",
      header: t("columns.contract_date"),
      accessor: (r) => formatDate(r.contract_date),
    },
    ...(canChooseOrganization
      ? [
          {
            key: "organization_name",
            header: t("columns.organization"),
            accessor: (r: PurchaseContract) => r.organization_name,
          },
        ]
      : []),
    {
      key: "contract_number",
      header: t("columns.contract_number"),
      accessor: (r) => (
        <div>
          <div className="font-medium text-foreground">{r.contract_number}</div>
          {r.lot_number && (
            <div className="text-xs text-foreground-subtle">
              LOT {r.lot_number}
            </div>
          )}
        </div>
      ),
    },
    {
      key: "supplier_name",
      header: t("columns.supplier"),
      accessor: (r) => (
        <div>
          <div className="font-medium text-foreground">{r.supplier_name}</div>
          <div className="text-xs text-foreground-subtle">
            {t("columns.inn")}: {r.supplier_inn}
          </div>
        </div>
      ),
    },
    {
      key: "supplier_category",
      header: t("columns.category"),
      accessor: (r) => (
        <Badge variant={r.supplier_category === "uty_system" ? "success" : "primary"}>
          {t(`category.${r.supplier_category}`)}
        </Badge>
      ),
    },
    {
      key: "contract_amount",
      header: t("columns.contract_amount"),
      accessor: (r) => (
        <span className="whitespace-nowrap tabular-nums">
          {money(r.contract_amount)}
        </span>
      ),
    },
    {
      key: "paid_amount",
      header: t("columns.paid_amount"),
      accessor: (r) => (
        <span className="whitespace-nowrap tabular-nums">{money(r.paid_amount)}</span>
      ),
    },
    {
      key: "purchase_type",
      header: t("columns.purchase_type"),
      accessor: (r) => r.purchase_type_display,
    },
    {
      key: "subject",
      header: t("columns.subject"),
      accessor: (r) => (
        <div className="max-w-[320px] whitespace-pre-wrap break-words">
          {r.subject}
        </div>
      ),
    },
    {
      key: "initiator",
      header: t("columns.initiator"),
      accessor: (r) => r.initiator,
    },
  ];

  const choiceOptions = useCallback(
    (list: { value: string; label: string }[] | undefined, allLabel: string) => [
      { value: "", label: allLabel },
      ...(list ?? []),
    ],
    [],
  );

  const organizationOptions = useMemo(
    () => [
      { value: "", label: t("filters.all_organizations") },
      ...(Array.isArray(organizations) ? organizations : []).map((o) => ({
        value: String(o.id),
        label: o.name || `#${o.id}`,
      })),
    ],
    [organizations, t],
  );

  const monthOptions = useMemo(
    () => [
      { value: "", label: t("filters.all_months") },
      ...Array.from({ length: 12 }, (_, i) => ({
        value: String(i + 1),
        label: t(`months.${i + 1}`),
      })),
    ],
    [t],
  );

  return (
    <>
      <PageHeader
        title={t("title")}
        description={t("description")}
        breadcrumbs={[
          { label: t("breadcrumbs_home"), href: "/" },
          { label: t("title"), current: true },
        ]}
        filters={
          <PageFilters
            hasSearch
            searchPlaceholder={t("search_placeholder")}
            hasDateRangePicker
            filters={[
              {
                name: "year",
                primary: true,
                label: t("filters.year"),
                isSelect: true,
                options: currentYearOptions(t("filters.all_years")),
                placeholder: t("filters.year"),
                searchable: false,
              },
              {
                name: "month",
                label: t("filters.month"),
                isSelect: true,
                options: monthOptions,
                placeholder: t("filters.month"),
                searchable: false,
              },
              {
                name: "supplier_category",
                primary: true,
                label: t("filters.category"),
                isSelect: true,
                options: [
                  { value: "", label: t("filters.all_categories") },
                  { value: "external", label: t("category.external") },
                  { value: "uty_system", label: t("category.uty_system") },
                ],
                placeholder: t("filters.category"),
                searchable: false,
              },
              {
                name: "purchase_type",
                label: t("filters.purchase_type"),
                isSelect: true,
                options: choiceOptions(choices?.purchase_type, t("filters.all_purchase_types")),
                placeholder: t("filters.purchase_type"),
                searchable: true,
              },
              ...(canChooseOrganization
                ? [
                    {
                      name: "organization",
                      label: t("filters.organization"),
                      isSelect: true,
                      options: organizationOptions,
                      placeholder: t("filters.organization"),
                      searchable: true,
                      loading: isLoadingOrganizations,
                    },
                  ]
                : []),
            ]}
          />
        }
        actions={
          <>
            {tabSwitch}
            <AddButton onClick={handleCreate} permission="create_purchase" />
          </>
        }
      />

      <PaginatedTable
        columns={columns}
        data={rows}
        getRowId={(r) => r.id}
        isLoading={isLoading}
        error={error}
        totalPages={totalPages}
        totalItems={data?.count ?? 0}
        updateQueryParams
        onEdit={handleEdit}
        onDelete={handleDelete}
        isDeleting={deleteMutation.isPending}
        editPermission="edit_purchase"
        deletePermission="delete_purchase"
        emptyTitle={t("empty_title")}
        emptyDescription={t("empty_description")}
      />

      <ContractModal
        isOpen={isModalOpen}
        onClose={closeModal}
        onSave={handleSave}
        contract={selected}
        mode={mode}
        isPending={createMutation.isPending || updateMutation.isPending}
      />
    </>
  );
}
