"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Bar, CartesianGrid, ComposedChart, Legend, XAxis, YAxis } from "recharts";
import { BarChart3, CheckCircle2, Clock, Layers, XCircle } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/ui/chart";
import type { ChartConfig } from "@/ui/chart";
import { cn } from "@/lib/utils";
import { useMprStatistics } from "@/api/hooks/use-statistics";
import { STAT_MONTHS } from "@/api/types/statistics";
import type {
  JournalStatisticsParams,
  MprOrgStatistics,
} from "@/api/types/statistics";
import type { ConfirmStatus } from "@/api/types/orders";
import { StatCard, type StatTone } from "@/ui/stat-card";
import { DisclosureTrigger } from "@/ui/disclosure-trigger";
import { LoadingState, ErrorState } from "@/ui/empty-state";
import { formatNumber } from "@/lib/format";

/** The panel has no filters of its own; it follows the page's filters. */
interface MprStatusStatsProps {
  title: string;
  /** Currently applied list filter (confirm_status query value or ""). */
  activeStatus: string;
  /** Called with a status, or "" to clear the filter. */
  onStatusSelect: (status: string) => void;
  /** The page's journal type filter (mpr | invalid | defect, or "" for all). */
  journalType?: string;
  /** The page's locomotive filter, as a locomotive id. */
  locomotiveId?: number;
  /** The page's organization filter, as an organization id ("" for all). */
  organizationId?: string;
}

/** Each status: tile tone and chart colour, all tokens. */
const STATUS_META: Record<
  ConfirmStatus,
  { tone: StatTone; chart: string; icon: LucideIcon }
> = {
  pending: { tone: "warning", chart: "var(--warning)", icon: Clock },
  confirmed: { tone: "success", chart: "var(--success)", icon: CheckCircle2 },
  rejected: { tone: "danger", chart: "var(--destructive)", icon: XCircle },
};

const STATUSES: ConfirmStatus[] = ["pending", "confirmed", "rejected"];

const formatCount = (v: number) => formatNumber(v ?? 0);
const formatMoney = (value: number) => {
  const v = Number(value) || 0;
  if (Math.abs(v) >= 1_000_000_000) return `${(v / 1_000_000_000).toFixed(1)} mlrd`;
  if (Math.abs(v) >= 1_000_000) return `${(v / 1_000_000).toFixed(1)} mln`;
  if (Math.abs(v) >= 1_000) return `${(v / 1_000).toFixed(0)} ming`;
  return formatNumber(v);
};

type JournalType = "mpr" | "invalid" | "defect";

interface StatusTotals {
  mpr: number;
  invalid: number;
  defect: number;
  damage: number;
  /** Monthly counts per journal type — MPR, Brak and Defekt are never added up. */
  months: Record<JournalType, number[]>;
}

const emptyTotals = (): StatusTotals => ({
  mpr: 0,
  invalid: 0,
  defect: 0,
  damage: 0,
  months: {
    mpr: new Array(STAT_MONTHS.length).fill(0),
    invalid: new Array(STAT_MONTHS.length).fill(0),
    defect: new Array(STAT_MONTHS.length).fill(0),
  },
});

const JOURNAL_TYPES: JournalType[] = ["mpr", "invalid", "defect"];

const isJournalType = (value?: string): value is JournalType =>
  JOURNAL_TYPES.includes(value as JournalType);

/** Sums the orgs; with a journal type only that type's counts are kept. */
function summarize(orgs: MprOrgStatistics[], journalType?: JournalType): StatusTotals {
  const acc = emptyTotals();
  const keep = (type: JournalType, n: unknown) =>
    !journalType || journalType === type ? Number(n ?? 0) : 0;
  for (const o of orgs) {
    acc.mpr += keep("mpr", o.total_mpr);
    acc.invalid += keep("invalid", o.total_invalid);
    acc.defect += keep("defect", o.total_defect);
    acc.damage += Number(o.total_damage_amount ?? 0);
    STAT_MONTHS.forEach((m, i) => {
      const c = o.months?.[m];
      acc.months.mpr[i] += keep("mpr", c?.mpr);
      acc.months.invalid[i] += keep("invalid", c?.invalid);
      acc.months.defect[i] += keep("defect", c?.defect);
    });
  }
  return acc;
}

export function MprStatusStats({
  title,
  activeStatus,
  onStatusSelect,
  journalType: journalTypeFilter,
  locomotiveId,
  organizationId,
}: MprStatusStatsProps) {
  const t = useTranslations("OrdersPage");
  const tc = useTranslations("JournalStatistics");

  const [chartOpen, setChartOpen] = useState(true);
  // The chart shows one journal type at a time; a type picked in the page
  // filters wins.
  const [chartType, setChartType] = useState<JournalType>("mpr");

  const journalType = isJournalType(journalTypeFilter) ? journalTypeFilter : undefined;

  const base = useMemo<JournalStatisticsParams>(
    () => ({
      locomotive: locomotiveId,
      // Lets the backend narrow the damage sum too; counts are narrowed below
      type_of_journal: journalType,
    }),
    [locomotiveId, journalType],
  );

  const pending = useMprStatistics({ ...base, confirm_status: "pending" });
  const confirmed = useMprStatistics({ ...base, confirm_status: "confirmed" });
  const rejected = useMprStatistics({ ...base, confirm_status: "rejected" });
  const queries = { pending, confirmed, rejected };

  const isLoading = STATUSES.some((s) => queries[s].isLoading);
  const hasError = STATUSES.some((s) => queries[s].error);

  const totals = useMemo(() => {
    const pick = (orgs?: MprOrgStatistics[]) =>
      summarize(
        (orgs ?? []).filter(
          (o) => !organizationId || String(o.organization_id) === organizationId,
        ),
        journalType,
      );
    return {
      pending: pick(pending.data),
      confirmed: pick(confirmed.data),
      rejected: pick(rejected.data),
    } satisfies Record<ConfirmStatus, StatusTotals>;
  }, [pending.data, confirmed.data, rejected.data, organizationId, journalType]);

  const grand = useMemo(() => {
    const g = emptyTotals();
    for (const s of STATUSES) {
      const x = totals[s];
      g.mpr += x.mpr;
      g.invalid += x.invalid;
      g.defect += x.defect;
      g.damage += x.damage;
    }
    return g;
  }, [totals]);

  const chartConfig = useMemo<ChartConfig>(
    () => ({
      pending: { label: t("status_pending"), color: STATUS_META.pending.chart },
      confirmed: { label: t("status_confirmed"), color: STATUS_META.confirmed.chart },
      rejected: { label: t("status_not_confirmed"), color: STATUS_META.rejected.chart },
    }),
    [t],
  );

  const activeChartType: JournalType = journalType ?? chartType;
  const chartData = useMemo(
    () =>
      STAT_MONTHS.map((month, i) => ({
        month: tc(`months.${month}`),
        pending: totals.pending.months[activeChartType][i],
        confirmed: totals.confirmed.months[activeChartType][i],
        rejected: totals.rejected.months[activeChartType][i],
      })),
    [totals, tc, activeChartType],
  );

  const statusLabel = (s: ConfirmStatus) =>
    s === "pending"
      ? t("status_pending")
      : s === "confirmed"
        ? t("status_confirmed")
        : t("status_not_confirmed");

  const labels = {
    mpr: t("statistics.mpr"),
    invalid: t("statistics.invalid"),
    defect: t("statistics.defect"),
    damage: t("statistics.damage_amount"),
  };

  return (
    <>
      <section className="space-y-4">
        <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
          <BarChart3 className="size-5 text-primary" />
          {title}
        </h2>
        {isLoading ? (
          <LoadingState shape="cards" />
        ) : hasError ? (
          <ErrorState title={tc("error")} />
        ) : (
          <>
            {/* Status tiles: a click filters the list by that status */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatusTile
                label={t("statistics.all_statuses")}
                icon={Layers}
                tone="neutral"
                selected={activeStatus === ""}
                totals={grand}
                labels={labels}
                journalType={journalType}
                onClick={() => onStatusSelect("")}
              />
              {STATUSES.map((s) => (
                <StatusTile
                  key={s}
                  label={statusLabel(s)}
                  icon={STATUS_META[s].icon}
                  tone={STATUS_META[s].tone}
                  selected={activeStatus === s}
                  totals={totals[s]}
                  labels={labels}
                  journalType={journalType}
                  onClick={() => onStatusSelect(activeStatus === s ? "" : s)}
                />
              ))}
            </div>

            {/* Monthly dynamics, stacked by status */}
            <div className="rounded-xl border border-border bg-background shadow-sm">
              <DisclosureTrigger
                open={chartOpen}
                chevronSide="end"
                onClick={() => setChartOpen((v) => !v)}
                className="justify-between px-4 py-2.5 text-sm font-medium text-foreground-secondary"
              >
                {tc("monthly_dynamics")}
              </DisclosureTrigger>
              {chartOpen && (
                <div className="px-2 pb-3 pt-1">
                  {!journalType && (
                    <div className="flex gap-1 px-2 pb-2" role="tablist">
                      {JOURNAL_TYPES.map((type) => (
                        <button
                          key={type}
                          type="button"
                          role="tab"
                          aria-selected={chartType === type}
                          onClick={() => setChartType(type)}
                          className={cn(
                            "rounded-md px-3 py-1 text-xs font-medium transition-colors",
                            chartType === type
                              ? "bg-primary text-primary-foreground"
                              : "bg-muted text-muted-foreground hover:text-foreground",
                          )}
                        >
                          {labels[type]}
                        </button>
                      ))}
                    </div>
                  )}
                  <ChartContainer config={chartConfig} className="aspect-auto h-[320px] w-full">
                    <ComposedChart data={chartData} margin={{ top: 8, left: 4, right: 4, bottom: 0 }}>
                      <CartesianGrid
                        vertical={false}
                        stroke="currentColor"
                        className="text-foreground-subtle"
                      />
                      <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={10} className="text-xs" />
                      <YAxis tickLine={false} axisLine={false} width={36} allowDecimals={false} className="text-xs" />
                      <ChartTooltip cursor={{ fill: "var(--muted)" }} content={<ChartTooltipContent />} />
                      <Legend verticalAlign="top" height={32} iconType="circle" wrapperStyle={{ fontSize: 12 }} />
                      {STATUSES.map((s, i) => (
                        <Bar
                          key={s}
                          dataKey={s}
                          name={statusLabel(s)}
                          stackId="status"
                          fill={STATUS_META[s].chart}
                          radius={i === STATUSES.length - 1 ? [4, 4, 0, 0] : 0}
                          maxBarSize={34}
                        />
                      ))}
                    </ComposedChart>
                  </ChartContainer>
                </div>
              )}
            </div>
          </>
        )}
      </section>
    </>
  );
}

/**
 * A StatCard for one status. MPR, Brak and Defekt are separate things, so the
 * tile shows each count on its own — never a sum — plus the damage amount.
 */
function StatusTile({
  label,
  icon,
  tone,
  selected,
  totals,
  labels,
  journalType,
  onClick,
}: {
  label: string;
  icon: LucideIcon;
  tone: StatTone;
  selected: boolean;
  totals: StatusTotals;
  labels: { mpr: string; invalid: string; defect: string; damage: string };
  /** Journal type picked in the page filters; then only that count is shown. */
  journalType?: JournalType;
  onClick: () => void;
}) {
  const types = journalType ? [journalType] : JOURNAL_TYPES;
  return (
    <StatCard
      label={label}
      icon={icon}
      tone={tone}
      selected={selected}
      onClick={onClick}
      className="gap-3 py-4"
      value={
        <span
          className={cn(
            "grid gap-2",
            types.length === 1 ? "grid-cols-1" : "grid-cols-3",
          )}
        >
          {types.map((type) => (
            <span key={type} className="flex flex-col">
              <span className="tabular-nums">{formatCount(totals[type])}</span>
              <span className="text-2xs font-medium text-muted-foreground">
                {labels[type]}
              </span>
            </span>
          ))}
        </span>
      }
      caption={
        <span className="flex items-center justify-between rounded-md bg-surface-muted px-2.5 py-1.5 text-xs">
          <span className="text-muted-foreground">{labels.damage}</span>
          <span
            className="font-semibold tabular-nums text-foreground"
            title={formatNumber(totals.damage)}
          >
            {formatMoney(totals.damage)}
          </span>
        </span>
      }
    />
  );
}

export default MprStatusStats;
