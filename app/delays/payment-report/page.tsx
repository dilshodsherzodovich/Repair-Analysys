"use client";

import { useTranslations } from "next-intl";
import { PageHeader } from "@/ui/page-header";
import { canAccessSection } from "@/lib/permissions";
import UnauthorizedPage from "@/app/unauthorized/page";
import { SrivPaymentReport } from "@/components/delays/sriv-payment-report";
import { useCurrentUser } from "@/hooks/use-current-user";

export default function SrivPaymentReportPage() {
  const t = useTranslations("SrivPaymentReportPage");

  const currentUser = useCurrentUser();
  if (!currentUser || !canAccessSection(currentUser, "sriv-payment-report")) {
    return <UnauthorizedPage />;
  }

  const breadcrumbs = [
    { label: t("breadcrumbs.home"), href: "/" },
    { label: t("breadcrumbs.current"), current: true },
  ];

  return (
    <div className="min-h-screen">
      <PageHeader
        title={t("title")}
        description={t("description")}
        breadcrumbs={breadcrumbs}
      />
      <SrivPaymentReport />
    </div>
  );
}
