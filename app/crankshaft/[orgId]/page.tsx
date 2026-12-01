"use client";

import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import PageFilters, { FiltersQuery } from "@/ui/filters";
import { PageHeader } from "@/ui/page-header";
import { TableBody, TableCell, TableHead, TableHeader, TableRow, Table } from "@/ui/table";
import { TableSkeleton } from "@/ui/table-skeleton";
import { useSnackbar } from "@/providers/snackbar-provider";
import { cn } from "@/lib/utils";
import { useGetLocomotiveModels, useGetLocomotives } from "@/api/hooks/use-locomotives";
import { useUpdateSpecialComponent } from "@/api/hooks/use-special-components";
import { SpecialComponent } from "@/api/types/locomotive";
import { UserData } from "@/api/types/auth";
import { canAccessSection, canEditOrganization, hasPermission } from "@/lib/permissions";
import UnauthorizedPage from "@/app/unauthorized/page";
import { CellInput, EditActions, firstMessage } from "@/ui/inline-edit";
import { authService } from "@/api/services/auth.service";
import { Check } from "lucide-react";
import { exportCrankshaftExcel } from "@/utils/crankshaft-excel-export";
import { Alert, AlertDescription } from "@/ui/alert";
import { ExportActions } from "@/ui/export-actions";
import { Page } from "@/ui/page";

import { EmptyState, TableStateRow } from "@/ui/empty-state";
import { Badge } from "@/ui/badge";
import { useFilterParams } from "@/lib/hooks/useFilterParams";
import { useOrganizationFilter } from "@/lib/hooks/useOrganizationFilter";
import { CrankshaftGroupCards } from "./components/crankshaft-group-cards";
import { CrankshaftServiceCards } from "./components/crankshaft-service-cards";
import {
  MISSING_VALUE,
  ServiceKind,
  compareComponents,
  crankshaftGroupKey,
  isMissingValue,
  isServiceKind,
  positionLabel,
  sectionLabel,
  serviceKind,
} from "./crankshaft-groups";
/** Edited input text per component id, then per field. */
type Drafts = Record<number, Record<string, string>>;
/** 400 messages per component id, keyed by field name like the API returns them. */
type RowErrors = Record<number, Record<string, string | undefined>>;

// Trailing number of a field ("koren_12" -> 12); unnumbered fields sort last
const getFieldNumber = (fieldName: string): number => {
  const match = fieldName.match(/(\d+)$/);
  return match ? Number(match[1]) : Number.POSITIVE_INFINITY;
};

const byFieldNumber = (a: string, b: string) =>
  getFieldNumber(a) - getFieldNumber(b) || a.localeCompare(b);

const formatValue = (value: unknown) =>
  value === null || value === undefined || value === ""
    ? "—"
    : String(value);

/** Year and factory number are edited like the measurements. */
const INFO_FIELDS = ["year_of_manufacture", "factory_number"] as const;

/** How long the cells changed by a save stay highlighted. */
const SAVED_HIGHLIGHT_MS = 5000;

// Tinted headers so the koren and shatun blocks read apart at a glance
const korenHead = "bg-primary-subtle";
const shatunHead = "bg-warning-subtle";

const toInputValue = (value: unknown) =>
  typeof value === "string" || typeof value === "number" ? String(value) : "";

// №, locomotive and section stay pinned on horizontal scroll. Fixed widths so
// each column's left offset is the sum of the widths before it.
const stickyNo = "sticky left-0 w-[48px] min-w-[48px] max-w-[48px]";
const stickyLocomotive =
  "sticky left-[48px] w-[160px] min-w-[160px] max-w-[160px] whitespace-normal break-words";
const stickySection =
  "sticky left-[208px] w-[96px] min-w-[96px] max-w-[96px] shadow-pin-start";

interface LocomotiveGroup {
  locomotiveId: number;
  index: number;
  name: string;
  modelName: string;
  serviceType?: string | null;
  components: SpecialComponent[];
}

/**
 * One locomotive's section rows. Drafts live here, not in the page, so typing
 * re-renders only the locomotive being edited; memo keeps the others still
 * when the edited locomotive changes.
 */
const LocomotiveRows = memo(function LocomotiveRows({
  group,
  valueFields,
  hasPositions,
  canEdit,
  isEditing,
  onEdit,
  onDone,
  activeGroup,
}: {
  group: LocomotiveGroup;
  valueFields: string[];
  /** Some listed locomotive is 2ТЭ-10М-series: the Верх / Низ column shows. */
  hasPositions: boolean;
  canEdit: boolean;
  isEditing: boolean;
  onEdit: (locomotiveId: number) => void;
  onDone: () => void;
  /** The value group picked in the cards: its cells stand out, others fade. */
  activeGroup: string | null;
}) {
  const t = useTranslations("CrankshaftPage");
  const tModal = useTranslations("SpecialComponentsModal");
  const { showSuccess, showError } = useSnackbar();
  const { mutateAsync: updateSpecialComponent } = useUpdateSpecialComponent();

  const [drafts, setDrafts] = useState<Drafts>({});
  const [errors, setErrors] = useState<RowErrors>({});
  const [isSaving, setIsSaving] = useState(false);
  /** Cells ("id-field") changed by the last save, highlighted for a while. */
  const [savedCells, setSavedCells] = useState<Set<string> | null>(null);

  useEffect(() => {
    if (!savedCells) return;
    const timer = setTimeout(() => setSavedCells(null), SAVED_HIGHLIGHT_MS);
    return () => clearTimeout(timer);
  }, [savedCells]);

  // Editing again ends the highlight
  useEffect(() => {
    if (isEditing) setSavedCells(null);
  }, [isEditing]);

  // Leaving edit mode (cancel, save, or editing another locomotive) drops edits
  useEffect(() => {
    if (!isEditing) {
      setDrafts({});
      setErrors({});
    }
  }, [isEditing]);

  const cancelEdit = () => {
    if (!isSaving) onDone();
  };

  const handleChange = (id: number, field: string, value: string) => {
    setDrafts((prev) => ({ ...prev, [id]: { ...prev[id], [field]: value } }));
    setErrors((prev) => {
      if (!prev[id]?.[field] && !prev[id]?.detail) return prev;
      const { [field]: _removed, detail: _detail, ...rest } = prev[id];
      return { ...prev, [id]: rest };
    });
  };

  const handleSave = async () => {
    if (isSaving) return;

    // Only the fields whose value actually differs from the loaded one;
    // an emptied input clears the value
    const changes: {
      component: SpecialComponent;
      payload: Record<string, string | null>;
    }[] = [];
    group.components.forEach((component) => {
      const draft = drafts[component.id];
      if (!draft) return;
      const payload: Record<string, string | null> = {};
      Object.entries(draft).forEach(([field, value]) => {
        if (value.trim() === toInputValue(component[field]).trim()) return;
        payload[field] = value.trim() === "" ? null : value.trim();
      });
      if (Object.keys(payload).length) changes.push({ component, payload });
    });

    if (!changes.length) {
      onDone();
      return;
    }

    setIsSaving(true);
    const results = await Promise.allSettled(
      changes.map(({ component, payload }) =>
        updateSpecialComponent({ id: component.id, payload }),
      ),
    );
    setIsSaving(false);

    const nextErrors: RowErrors = {};
    const savedIds: number[] = [];
    const saved = new Set<string>();
    results.forEach((result, index) => {
      const { component, payload } = changes[index];
      if (result.status === "fulfilled") {
        savedIds.push(component.id);
        Object.keys(payload).forEach((field) =>
          saved.add(`${component.id}-${field}`),
        );
        return;
      }
      const body = (result.reason as any)?.response?.data;
      const fieldErrors: Record<string, string | undefined> = {};
      Object.keys(payload).forEach((field) => {
        const message = firstMessage(body?.[field]);
        if (message) fieldErrors[field] = message;
      });
      if (!Object.keys(fieldErrors).length) {
        fieldErrors.detail =
          firstMessage(body?.detail) ||
          firstMessage(body?.message) ||
          t("error_save");
      }
      nextErrors[component.id] = fieldErrors;
    });

    if (!Object.keys(nextErrors).length) {
      setSavedCells(saved);
      onDone();
      showSuccess(t("success_updated"));
      return;
    }

    // Saved sections fall back to the refetched values; failed ones keep their edits
    setDrafts((prev) => {
      const next = { ...prev };
      savedIds.forEach((id) => delete next[id]);
      return next;
    });
    setErrors(nextErrors);
    const firstError = Object.values(nextErrors)[0];
    showError(t("error_save"), Object.values(firstError ?? {}).find(Boolean));
  };

  const fieldLabel = (field: string) =>
    (INFO_FIELDS as readonly string[]).includes(field)
      ? tModal(field)
      : `${field.includes("koren") ? tModal("koren_prefix") : tModal("shatun_prefix")}-${getFieldNumber(field)}`;

  const span = group.components.length;
  let isFirstInput = true;
  const justSaved = !!savedCells;
  // Pinned cells need a solid background or scrolled cells show through
  const stickyBg = isEditing
    ? "bg-primary-subtle"
    : justSaved
      ? "bg-success-subtle"
      : "bg-background group-hover:bg-row-hover";
  // Every line is a plain row (no merged cells), so hover, borders and pinned
  // columns behave like any table. No, locomotive and the edit button show on
  // the locomotive's first line; below them those cells stay empty with no
  // line between, and a darker line closes each locomotive. Hovering any
  // line highlights the whole locomotive (its <tbody> is the hover group).
  const isLast = (index: number) => index === span - 1;
  const groupCell = (index: number) => !isLast(index) && "border-b-transparent";

  return (
    <TableBody className="group">
      {group.components.map((component, componentIndex) => (
        <TableRow
          key={component.id}
          className={cn(
            // The hovered line takes the same colour as the rest of its locomotive
            "hover:bg-row-hover group-hover:bg-row-hover",
            isLast(componentIndex) && "[&>td]:border-b-border-strong",
            isEditing && "bg-primary-subtle hover:bg-primary-subtle group-hover:bg-primary-subtle",
            justSaved && "bg-success-subtle hover:bg-success-subtle group-hover:bg-success-subtle",
          )}
        >
          <TableCell
            className={cn(
              stickyNo,
              stickyBg,
              "z-[5]",
              groupCell(componentIndex),
            )}
          >
            {componentIndex === 0 && group.index}
          </TableCell>
          <TableCell
            className={cn(
              stickyLocomotive,
              stickyBg,
              "z-[5] font-medium",
              groupCell(componentIndex),
              justSaved && "border-l-success",
            )}
          >
            {componentIndex === 0 && (
              <>
                {group.name}-{group.modelName}
                {justSaved && (
                  <Badge variant="success" className="mt-1 w-fit">
                    <Check className="h-3 w-3" />
                    {t("just_saved")}
                  </Badge>
                )}
              </>
            )}
          </TableCell>
          <TableCell
            className={cn(
              stickySection,
              stickyBg,
              "z-[5]",
            )}
          >
            {component.section?.name ??
              `${tModal("section")} ${componentIndex + 1}`}
          </TableCell>
          {/* 2ТЭ-10М series: a top and a bottom crankshaft per section */}
          {hasPositions && (
            <TableCell className="text-center">
              {positionLabel(component, tModal) ?? "—"}
            </TableCell>
          )}
          {[...INFO_FIELDS, ...valueFields].map((field) => {
            const isInfo = (INFO_FIELDS as readonly string[]).includes(field);
            const editable = isEditing && (isInfo || field in component);
            const autoFocus = editable && isFirstInput;
            if (editable) isFirstInput = false;
            const wasSaved = !!savedCells?.has(`${component.id}-${field}`);
            const value =
              drafts[component.id]?.[field] ?? toInputValue(component[field]);
            const isMissing = !isInfo && isMissingValue(value);
            const inActiveGroup =
              !isInfo &&
              !!activeGroup &&
              crankshaftGroupKey(component[field]) === activeGroup;
            return (
              <TableCell
                key={field}
                className={cn(
                  "duration-700",
                  isInfo ? "" : "text-center",
                  !editable && isMissing && "text-foreground-subtle",
                  !editable &&
                    !isInfo &&
                    !isMissing &&
                    activeGroup &&
                    (inActiveGroup
                      ? "bg-primary-subtle font-semibold text-primary-hover"
                      : "text-foreground-subtle"),
                  // Changed values stand out while the highlight lasts
                  wasSaved && "bg-success-subtle font-semibold text-success",
                )}
              >
                {editable ? (
                  <CellInput
                    value={value}
                    onChange={(value) =>
                      handleChange(component.id, field, value)
                    }
                    onSave={handleSave}
                    onCancel={cancelEdit}
                    error={
                      errors[component.id]?.[field] ||
                      errors[component.id]?.detail
                    }
                    disabled={isSaving}
                    autoFocus={autoFocus}
                    label={`${sectionLabel(component, componentIndex, tModal)} ${fieldLabel(field)}`}
                    missing={
                      isInfo
                        ? undefined
                        : {
                            active: isMissing,
                            onToggle: () =>
                              handleChange(
                                component.id,
                                field,
                                // Brought back positions start at 0, not empty
                                isMissing ? "0" : MISSING_VALUE,
                              ),
                            text: tModal("missing"),
                            markLabel: tModal("mark_missing"),
                            restoreLabel: tModal("restore_value"),
                          }
                    }
                  />
                ) : isMissing ? (
                  tModal("missing")
                ) : (
                  formatValue(component[field])
                )}
              </TableCell>
            );
          })}
          {canEdit && (
            <TableCell className={cn("text-center", groupCell(componentIndex))}>
              {componentIndex === 0 && (
                <EditActions
                  isEditing={isEditing}
                  isSaving={isSaving}
                  onEdit={() => onEdit(group.locomotiveId)}
                  onSave={handleSave}
                  onCancel={cancelEdit}
                  labels={{
                    edit: t("edit"),
                    save: t("save"),
                    cancel: t("cancel"),
                  }}
                />
              )}
            </TableCell>
          )}
        </TableRow>
      ))}
    </TableBody>
  );
});

function CrankshaftPageContent({
  user,
  organizationId,
}: {
  user: UserData;
  organizationId: number;
}) {
  const t = useTranslations("CrankshaftPage");
  const tModal = useTranslations("SpecialComponentsModal");
  const { showError } = useSnackbar();
  const searchParams = useSearchParams();
  const { q, locModel } = Object.fromEntries(searchParams.entries());
  const activeGroup = searchParams.get("group") || null;
  const serviceParam = searchParams.get("service");
  const activeService = isServiceKind(serviceParam) ? serviceParam : null;
  const { updateQuery } = useFilterParams();
  const { filter: organizationFilter, allOrganizations } =
    useOrganizationFilter("crankshaft", organizationId, {
      label: t("organization_label"),
      allLabel: t("all"),
    });

  // Editing is limited to the user's own organization
  const canEdit =
    hasPermission(user, "edit_crankshaft") &&
    canEditOrganization(user, organizationId);

  const { data: locomotiveModelsData, isPending: loadingModels } =
    useGetLocomotiveModels({ no_page: true });

  const { data, isPending, isError } = useGetLocomotives(true, undefined, {
    no_page: true,
    locomotive_model: +locModel || undefined,
    search: q || undefined,
    registered_organization: allOrganizations ? undefined : organizationId,
  });

  const [editingId, setEditingId] = useState<number | null>(null);
  // Stable so memoized rows don't re-render when the page does
  const handleEdit = useCallback((id: number) => setEditingId(id), []);
  const handleDone = useCallback(() => setEditingId(null), []);
  const handleGroupSelect = useCallback(
    (key: string | null) => {
      setEditingId(null);
      updateQuery({ group: key });
    },
    [updateQuery],
  );
  const handleServiceSelect = useCallback(
    (service: ServiceKind | null) => {
      setEditingId(null);
      updateQuery({ service });
    },
    [updateQuery],
  );

  // Only locomotives that have a crankshaft; one table row per section
  const { groups, korenFields, shatunFields, valueFields } = useMemo(() => {
    const koren = new Set<string>();
    const shatun = new Set<string>();
    const result: LocomotiveGroup[] = [];

    (data?.results ?? []).forEach((locomotive) => {
      if (!locomotive.special_components?.length) return;
      const components = [...locomotive.special_components].sort(compareComponents);
      components.forEach((component) => {
        Object.keys(component).forEach((key) => {
          if (key.includes("koren")) koren.add(key);
          else if (key.includes("shatun")) shatun.add(key);
        });
      });
      result.push({
        locomotiveId: locomotive.id,
        index: result.length + 1,
        name: locomotive.name,
        modelName: locomotive.model_name,
        serviceType: locomotive.service_type,
        components,
      });
    });

    const korenSorted = Array.from(koren).sort(byFieldNumber);
    const shatunSorted = Array.from(shatun).sort(byFieldNumber);
    return {
      groups: result,
      korenFields: korenSorted,
      shatunFields: shatunSorted,
      valueFields: [...korenSorted, ...shatunSorted],
    };
  }, [data]);

  // Magistral / manyovr narrows the group cards and the table; the service
  // cards keep counting both so the split stays visible
  const serviceGroups = useMemo(
    () =>
      activeService
        ? groups.filter((group) => serviceKind(group.serviceType) === activeService)
        : groups,
    [groups, activeService],
  );

  // Cards count what the filters left; the table also narrows to the picked group
  const visibleGroups = useMemo(
    () =>
      (activeGroup
        ? serviceGroups
            .filter((group) =>
              group.components.some((component) =>
                valueFields.some(
                  (field) =>
                    crankshaftGroupKey(component[field as keyof SpecialComponent]) ===
                    activeGroup,
                ),
              ),
            )
        : serviceGroups
      ).map((group, i) => ({ ...group, index: i + 1 })),
    [serviceGroups, valueFields, activeGroup],
  );

  const [isExporting, setIsExporting] = useState(false);

  const handleExport = useCallback(async () => {
    setIsExporting(true);
    try {
      // The table as shown: filters, magistral / manyovr and the picked group
      await exportCrankshaftExcel(
        { groups: visibleGroups, korenFields, shatunFields },
        { t, tModal, activeGroup, activeService },
      );
    } catch (error) {
      console.error("Error exporting crankshaft:", error);
      showError(t("excel.error"));
    } finally {
      setIsExporting(false);
    }
  }, [
    visibleGroups,
    korenFields,
    shatunFields,
    t,
    tModal,
    activeGroup,
    activeService,
    showError,
  ]);

  const pageFilters: FiltersQuery[] = useMemo(
    () => [
      organizationFilter,
      {
        name: "locModel",
        label: t("locModel_label"),
        isSelect: true,
        options: [
          { label: t("all"), value: "" },
          ...(locomotiveModelsData?.results?.map((model) => ({
            label: model?.name,
            value: String(model.id),
          })) || []),
        ],
        placeholder: t("locModel_placeholder"),
        searchable: true,
        clearable: true,
        loading: loadingModels,
      },
    ],
    [organizationFilter, t, locomotiveModelsData, loadingModels],
  );

  const hasPositions = visibleGroups.some((group) =>
    group.components.some((component) => component.position),
  );
  const columnCount =
    5 + (hasPositions ? 1 : 0) + valueFields.length + (canEdit ? 1 : 0);

  return (
    <Page>
      <PageHeader
        title={t("title")}
        description={t("description")}
        filters={
          <PageFilters
            filters={pageFilters}
            hasSearch={true}
            searchPlaceholder={t("search_placeholder")}
          />
        }
        actions={<ExportActions onExcel={isPending ? undefined : handleExport} busy={isExporting ? "excel" : null} />}
      />

      {isError && (
        <Alert variant="destructive"><AlertDescription>
          {t("error_load")}
        </AlertDescription></Alert>
      )}

      <CrankshaftServiceCards
        locomotives={groups}
        valueFields={valueFields}
        activeService={activeService}
        onSelect={handleServiceSelect}
        isLoading={isPending}
      />

      <CrankshaftGroupCards
        locomotives={serviceGroups}
        valueFields={valueFields}
        activeGroup={activeGroup}
        onSelect={handleGroupSelect}
        isLoading={isPending}
      />

      <Table frame maxHeight="75vh" bordered>
          {/* Header stays pinned while the rows scroll inside the box */}
          <TableHeader className="sticky top-0 z-10">
            <TableRow>
              <TableHead rowSpan={2} className={`${stickyNo} z-20`}>
                {t("columns.no")}
              </TableHead>
              <TableHead
                rowSpan={2}
                className={`${stickyLocomotive} z-20`}
              >
                {t("columns.locomotive")}
              </TableHead>
              <TableHead
                rowSpan={2}
                className={`${stickySection} z-20`}
              >
                {t("columns.section")}
              </TableHead>
              {hasPositions && (
                <TableHead rowSpan={2}>{t("columns.position")}</TableHead>
              )}
              <TableHead rowSpan={2}>
                {tModal("year_of_manufacture")}
              </TableHead>
              <TableHead rowSpan={2}>
                {tModal("factory_number")}
              </TableHead>
              {korenFields.length > 0 && (
                <TableHead
                  colSpan={korenFields.length}
                  className={cn(korenHead, "text-center")}
                >
                  {tModal("koren_prefix")}
                </TableHead>
              )}
              {shatunFields.length > 0 && (
                <TableHead
                  colSpan={shatunFields.length}
                  className={cn(shatunHead, "text-center")}
                >
                  {tModal("shatun_prefix")}
                </TableHead>
              )}
              {canEdit && (
                <TableHead
                  rowSpan={2}
                  className={`text-center`}
                >
                  {t("columns.actions")}
                </TableHead>
              )}
            </TableRow>
            <TableRow>
              {valueFields.map((field) => (
                <TableHead
                  key={field}
                  className={cn(
                    "text-center",
                    field.includes("koren") ? korenHead : shatunHead,
                    canEdit && "last:border-r",
                  )}
                >
                  {getFieldNumber(field) === Number.POSITIVE_INFINITY
                    ? field
                    : getFieldNumber(field)}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>

          {isPending || visibleGroups.length === 0 ? (
            <TableBody>
              {isPending ? (
              <TableSkeleton
                rows={8}
                columns={Math.max(columnCount, 6)}
                cellClassName="py-3 px-3"
              />
              ) : (
              <TableStateRow colSpan={columnCount}><EmptyState title={t("empty")} size="compact" /></TableStateRow>
              )}
            </TableBody>
          ) : (
              visibleGroups.map((group) => (
                <LocomotiveRows
                  key={group.locomotiveId}
                  group={group}
                  valueFields={valueFields}
                  hasPositions={hasPositions}
                  canEdit={canEdit}
                  isEditing={editingId === group.locomotiveId}
                  onEdit={handleEdit}
                  onDone={handleDone}
                  activeGroup={activeGroup}
                />
              ))
          )}
        </Table>
    </Page>
  );
}

export default function CrankshaftPage() {
  const params = useParams();
  const organizationId = Number(params.orgId) || undefined;
  const [user, setUser] = useState<UserData | null | undefined>(undefined);

  useEffect(() => {
    try {
      setUser(authService.getUser());
    } catch {
      setUser(null);
    }
  }, []);

  if (user === undefined) return null;
  if (!user || !canAccessSection(user, "depo")) {
    return <UnauthorizedPage />;
  }

  if (!organizationId) return <UnauthorizedPage />;

  // Keyed so switching organizations drops any edit in progress
  return (
    <CrankshaftPageContent
      key={organizationId}
      user={user}
      organizationId={organizationId}
    />
  );
}
