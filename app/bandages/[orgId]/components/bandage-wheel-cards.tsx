"use client";

import { useMemo, type ElementType } from "react";
import { useTranslations } from "next-intl";
import { CircleDot, Disc, Disc3, Ruler } from "lucide-react";
import { Skeleton } from "@/ui/skeleton";
import { StatCard, StatGrid } from "@/ui/stat-card";
import { formatNumber } from "@/lib/format";
import { WheelKind, wheelKind } from "../bandage-groups";
import type { BandageCardLocomotive } from "./bandage-group-cards";

/**
 * Filled KPs out of all, the bandajli / quyma split (by locomotive model) and
 * the average bandage size over every left and right value. The bandajli and quyma
 * cards filter the page; clicking the selected one clears it.
 */
export function BandageWheelCards({
  locomotives,
  activeWheel,
  onSelect,
  isLoading,
}: {
  /** Locomotives listed by the filters, before the wheel filter. */
  locomotives: BandageCardLocomotive[];
  activeWheel: WheelKind | null;
  onSelect: (wheel: WheelKind | null) => void;
  isLoading?: boolean;
}) {
  const t = useTranslations("BandagesPage");

  const stats = useMemo(() => {
    const empty = () => ({ kps: 0, filled: 0, locomotives: 0 });
    const result = { bandaged: empty(), cast: empty() };
    // Left and right are separate values; empty sides are left out
    let sizeSum = 0;
    let sizeCount = 0;
    locomotives.forEach((locomotive) => {
      const bucket = result[wheelKind(locomotive.modelId)];
      bucket.kps += locomotive.bandages.length;
      bucket.locomotives += 1;
      locomotive.bandages.forEach((bandage) => {
        // A KP is filled once either side has a value
        let isFilled = false;
        [bandage.left, bandage.right].forEach((value) => {
          if (typeof value !== "number" || !Number.isFinite(value)) return;
          sizeSum += value;
          sizeCount += 1;
          isFilled = true;
        });
        if (isFilled) bucket.filled += 1;
      });
    });
    return {
      ...result,
      total: {
        kps: result.bandaged.kps + result.cast.kps,
        filled: result.bandaged.filled + result.cast.filled,
        locomotives: result.bandaged.locomotives + result.cast.locomotives,
      },
      average: sizeCount ? sizeSum / sizeCount : null,
    };
  }, [locomotives]);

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
    stats.total.kps ? Math.round((count / stats.total.kps) * 100) : 0;

  const wheelCard = (
    kind: WheelKind,
    icon: ElementType,
    tone: "primary" | "warning",
  ) => {
    const stat = stats[kind];
    const isActive = activeWheel === kind;
    return (
      <StatCard
        label={t(kind)}
        icon={icon}
        tone={tone}
        value={formatNumber(stat.filled)}
        total={formatNumber(stat.kps)}
        caption={`${share(stat.kps)}% · ${t("group_locomotives_count", {
          count: stat.locomotives,
        })}`}
        selected={isActive}
        muted={stat.kps === 0}
        onClick={() => onSelect(isActive ? null : kind)}
      />
    );
  };

  return (
    <StatGrid columns={4}>
      <StatCard
        label={t("total_kp")}
        icon={Disc3}
        value={formatNumber(stats.total.filled)}
        total={formatNumber(stats.total.kps)}
        caption={t("group_locomotives_count", {
          count: stats.total.locomotives,
        })}
      />
      {wheelCard("bandaged", CircleDot, "primary")}
      {wheelCard("cast", Disc, "warning")}
      <StatCard
        label={t("average_size")}
        icon={Ruler}
        tone="violet"
        value={formatNumber(stats.average, { digits: 2 })}
      />
    </StatGrid>
  );
}
