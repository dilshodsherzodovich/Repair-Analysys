"use client";

import { useTranslations } from "next-intl";
import { Page } from "@/ui/page";
import { SegmentedTabs } from "@/ui/segmented-tabs";
import { useFilterParams } from "@/lib/hooks/useFilterParams";
import { authService } from "@/api/services/auth.service";
import { canAccessSection } from "@/lib/permissions";
import UnauthorizedPage from "../unauthorized/page";
import { ContractsTab } from "@/components/purchases/contracts-tab";
import { SummaryTab } from "@/components/purchases/summary-tab";

type Tab = "contracts" | "summary";

export default function PurchasesPage() {
  const t = useTranslations("PurchasePage");
  const { getQueryValue, updateQuery } = useFilterParams();
  const tab = (getQueryValue("tab") === "summary" ? "summary" : "contracts") as Tab;
  const currentUser = authService.getUser();

  if (!currentUser || !canAccessSection(currentUser, "purchase")) {
    return <UnauthorizedPage />;
  }

  // switching tabs drops the other tab's filters and paging
  const tabSwitch = (
    <SegmentedTabs
      value={tab}
      onValueChange={(v) =>
        updateQuery({
          tab: v === "summary" ? "summary" : null,
          page: null,
          q: null,
          month: null,
          supplier_category: null,
        })
      }
      options={[
        { value: "contracts", label: t("tab_contracts") },
        { value: "summary", label: t("tab_summary") },
      ]}
    />
  );

  return (
    <Page>
      {tab === "summary" ? (
        <SummaryTab tabSwitch={tabSwitch} />
      ) : (
        <ContractsTab tabSwitch={tabSwitch} />
      )}
    </Page>
  );
}
