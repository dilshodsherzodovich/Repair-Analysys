"use client";

import { Fragment, useCallback, useMemo, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { PageHeader } from "@/ui/page-header";
import PageFilters from "@/ui/filters";
import { ExportActions } from "@/ui/export-actions";
import { LoadingState, ErrorState } from "@/ui/empty-state";
import { useFilterParams } from "@/lib/hooks/useFilterParams";
import { formatNumber } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import { authService } from "@/api/services/auth.service";
import { useSnackbar } from "@/providers/snackbar-provider";
import { useOrganizations } from "@/api/hooks/use-organizations";
import { usePurchaseChoices, usePurchaseSummary } from "@/api/hooks/use-purchase";
import { purchaseService } from "@/api/services/purchase.service";
import type {
  PurchaseSummaryCell,
  PurchaseSummaryParams,
} from "@/api/types/purchase";
import { apiErrorMessage, currentYearOptions } from "./contracts-tab";

const money = (v: string) => formatNumber(v, { digits: 2 });

const GROUPS = ["total", "external", "uty_system"] as const;

const cell = "border border-border-strong px-2 py-1.5";

function Cells({ cell: c, bold }: { cell: PurchaseSummaryCell; bold?: boolean }) {
  const cls = `${cell} text-right tabular-nums ${bold ? "font-bold" : ""}`;
  return (
    <>
      <td className={cls}>{formatNumber(c.count)}</td>
      <td className={cls}>{money(c.amount)}</td>
      <td className={cls}>{money(c.paid)}</td>
    </>
  );
}

export function SummaryTab({ tabSwitch }: { tabSwitch: ReactNode }) {
  const t = useTranslations("PurchasePage");
  const { getAllQueryValues } = useFilterParams();
  const { year, purchase_type, organization, start_date, end_date } =
    getAllQueryValues();
  const { showError } = useSnackbar();
  const [isExporting, setIsExporting] = useState(false);

  const user = authService.getUser();
  const canChooseOrganization = hasPermission(user, "choose_organization");

  // the summary needs a year; the current one until another is picked
  const params: PurchaseSummaryParams = useMemo(
    () => ({
      year: year || new Date().getFullYear(),
      purchase_type: purchase_type || undefined,
      organization: canChooseOrganization ? organization || undefined : undefined,
      date_from: start_date || undefined,
      date_to: end_date || undefined,
    }),
    [year, purchase_type, organization, start_date, end_date, canChooseOrganization],
  );

  const { data, isLoading, error } = usePurchaseSummary(params);
  const { data: choices } = usePurchaseChoices();
  const { data: organizations, isLoading: isLoadingOrganizations } =
    useOrganizations();

  const handleExport = useCallback(async () => {
    setIsExporting(true);
    try {
      const blob = await purchaseService.exportMonthlySummary(params);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `4-ilova_${params.year}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (e: any) {
      // errors come back as a JSON blob, not a file
      let message = e?.message;
      try {
        const text = await e?.response?.data?.text?.();
        const json = text ? JSON.parse(text) : null;
        message = json ? apiErrorMessage({ response: { data: json } }, message) : message;
      } catch {
        /* keep the generic message */
      }
      showError(t("errors.generic"), message || t("errors.export"));
    } finally {
      setIsExporting(false);
    }
  }, [params, showError, t]);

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

  const yearOptions = currentYearOptions(String(new Date().getFullYear())).slice(1);

  return (
    <>
      <PageHeader
        title={t("summary_title")}
        description={t("summary_description")}
        breadcrumbs={[
          { label: t("breadcrumbs_home"), href: "/" },
          { label: t("title"), href: "/purchases" },
          { label: t("summary_title"), current: true },
        ]}
        filters={
          <PageFilters
            hasSearch={false}
            hasDateRangePicker
            filters={[
              {
                name: "year",
                primary: true,
                label: t("filters.year"),
                isSelect: true,
                options: yearOptions,
                placeholder: String(new Date().getFullYear()),
                searchable: false,
                clearable: false,
              },
              {
                name: "purchase_type",
                primary: true,
                label: t("filters.purchase_type"),
                isSelect: true,
                options: [
                  { value: "", label: t("filters.all_purchase_types") },
                  ...(choices?.purchase_type ?? []),
                ],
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
            <ExportActions
              onExcel={handleExport}
              busy={isExporting ? "excel" : null}
              disabled={isLoading || !data}
            />
          </>
        }
      />

      {isLoading ? (
        <LoadingState />
      ) : error || !data ? (
        <ErrorState
          title={t("errors.generic")}
          message={apiErrorMessage(error, t("errors.load"))}
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border-strong bg-background">
          {/* A plain bordered grid, laid out like the Appendix 4 Excel template */}
          <table className="w-full min-w-[960px] table-fixed border-collapse text-sm">
            <colgroup>
              <col className="w-12" />
              <col className="w-28" />
              {Array.from({ length: 9 }, (_, i) => (
                <col key={i} />
              ))}
            </colgroup>
            <thead className="bg-surface-muted text-center font-semibold text-foreground">
              <tr>
                <th rowSpan={2} className={cell}>
                  {t("summary.number")}
                </th>
                <th rowSpan={2} className={cell}>
                  {t("summary.month")}
                </th>
                {GROUPS.map((g) => (
                  <th key={g} colSpan={3} className={cell}>
                    {t(`summary.${g}`)}
                  </th>
                ))}
              </tr>
              <tr>
                {GROUPS.map((g) => (
                  <Fragment key={g}>
                    <th className={cell}>{t("summary.count")}</th>
                    <th className={cell}>{t("summary.amount")}</th>
                    <th className={cell}>{t("summary.paid")}</th>
                  </Fragment>
                ))}
              </tr>
            </thead>
            <tbody className="text-foreground-secondary">
              {data.months.map((m) => (
                <tr key={m.month}>
                  <td className={`${cell} text-center`}>{m.month}</td>
                  <td className={`${cell} font-medium text-foreground`}>
                    {m.month_name}
                  </td>
                  {GROUPS.map((g) => (
                    <Cells key={g} cell={m[g]} />
                  ))}
                </tr>
              ))}
              <tr className="bg-surface-muted font-bold text-foreground">
                <td className={cell} />
                <td className={cell}>{t("summary.jami")}</td>
                {GROUPS.map((g) => (
                  <Cells key={g} cell={data.total[g]} bold />
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
