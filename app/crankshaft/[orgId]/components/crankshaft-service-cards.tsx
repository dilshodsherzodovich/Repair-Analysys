"use client";

import { useMemo, type ElementType } from "react";
import { useTranslations } from "next-intl";
import { ArrowLeftRight, Cog, Ruler, TrainFront } from "lucide-react";
import { Skeleton } from "@/ui/skeleton";
import { StatCard, StatGrid } from "@/ui/stat-card";
import { formatNumber } from "@/lib/format";
import { SpecialComponent } from "@/api/types/locomotive";
import {
  ServiceKind,
  crankshaftValue,
  serviceKind,
} from "../crankshaft-groups";
import type { CrankshaftCardLocomotive } from "./crankshaft-group-cards";

/**
 * The crankshaft count (only ones with a valid value), the magistral / manyovr split and
 * the average of every koren and shatun value. The magistral and manyovr
 * cards filter the page; clicking the selected one clears it.
 */
export function CrankshaftServiceCards({
  locomotives,
  valueFields,
  activeService,
  onSelect,
  isLoading,
}: {
  /** Locomotives listed by the filters, before the service filter. */
  locomotives: CrankshaftCardLocomotive[];
  valueFields: string[];
  activeService: ServiceKind | null;
  onSelect: (service: ServiceKind | null) => void;
  isLoading?: boolean;
}) {
  const t = useTranslations("CrankshaftPage");

  const stats = useMemo(() => {
    const empty = () => ({ crankshafts: 0, locomotives: 0 });
    const result = { mainline: empty(), switcher: empty() };
    // Cells that aren't numbers don't exist: a crankshaft counts only with a
    // koren / shatun number, a locomotive only with such a crankshaft
    let valueSum = 0;
    let valueCount = 0;
    locomotives.forEach((locomotive) => {
      const bucket = result[serviceKind(locomotive.serviceType)];
      let crankshafts = 0;
      locomotive.components.forEach((component) => {
        let hasValue = false;
        valueFields.forEach((field) => {
          const value = crankshaftValue(
            component[field as keyof SpecialComponent],
          );
          if (value === null) return;
          valueSum += value;
          valueCount += 1;
          hasValue = true;
        });
        if (hasValue) crankshafts += 1;
      });
      if (!crankshafts) return;
      bucket.crankshafts += crankshafts;
      bucket.locomotives += 1;
    });
    return {
      ...result,
      total: {
        crankshafts: result.mainline.crankshafts + result.switcher.crankshafts,
        locomotives: result.mainline.locomotives + result.switcher.locomotives,
      },
      average: valueCount ? valueSum / valueCount : null,
    };
  }, [locomotives, valueFields]);

  if (isLoading) {
    return (
      <StatGrid columns={4}>
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[92px] w-full rounded-xl" />
        ))}
      </StatGrid>
    );
  }

  const share = (count: number) =>
    stats.total.crankshafts
      ? Math.round((count / stats.total.crankshafts) * 100)
      : 0;

  const serviceCard = (
    kind: ServiceKind,
    icon: ElementType,
    tone: "primary" | "warning",
  ) => {
    const stat = stats[kind];
    const isActive = activeService === kind;
    return (
      <StatCard
        label={t(kind)}
        icon={icon}
        tone={tone}
        value={formatNumber(stat.crankshafts)}
        caption={`${share(stat.crankshafts)}% · ${t("locomotives_count", {
          count: stat.locomotives,
        })}`}
        selected={isActive}
        muted={stat.crankshafts === 0}
        onClick={() => onSelect(isActive ? null : kind)}
      />
    );
  };

  return (
    <StatGrid columns={4}>
      <StatCard
        label={t("total_crankshafts")}
        icon={Cog}
        value={formatNumber(stats.total.crankshafts)}
        caption={t("locomotives_count", { count: stats.total.locomotives })}
      />
      {serviceCard("mainline", TrainFront, "primary")}
      {serviceCard("switcher", ArrowLeftRight, "warning")}
      <StatCard
        label={t("average_value")}
        icon={Ruler}
        tone="violet"
        value={formatNumber(stats.average, { digits: 2 })}
      />
    </StatGrid>
  );
}
