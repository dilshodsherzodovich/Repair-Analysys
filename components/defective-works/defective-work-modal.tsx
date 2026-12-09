"use client";

import { useEffect, useMemo, useState, type FormEvent, useRef } from "react";
import { useTranslations } from "next-intl";
import { Modal, ModalFooter } from "@/ui/modal";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  SearchableSelect,
} from "@/ui/select";
import { Button } from "@/ui/button";
import { FormField } from "@/ui/form-field";
import { DatePicker } from "@/ui/date-picker";
import { TimePicker } from "@/ui/time-picker";
import {
  DefectiveWorkEntry,
  DefectiveWorkCreatePayload,
  DefectiveWorkUpdatePayload,
} from "@/api/types/defective-works";
import {
  useSrivLocomotives,
  locomotiveLabel,
  type LocomotiveItem,
} from "@/api/hooks/use-sriv-locomotives";
import { useGetInspectionTypes } from "@/api/hooks/use-inspection-types";
import { useOrganizations } from "@/api/hooks/use-organizations";
import { useLocomotiveModels } from "@/api/hooks/use-locomotive-models";
import { useEchRemarkGroups, useRevisionRemarkGroups } from "@/api/hooks/use-defective-works";
import { InspectionType } from "@/api/types/inspectionTypes";
import { useSnackbar } from "@/providers/snackbar-provider";
import { isEchAccount } from "@/lib/permissions";
import { useCurrentUser } from "@/hooks/use-current-user";

import { Field, FieldGrid } from "@/ui/field";
type LocomotiveOption = {
  id: number;
  label: string;
  value: string;
};

interface DefectiveWorkModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (
    payload: DefectiveWorkCreatePayload | DefectiveWorkUpdatePayload
  ) => void;
  entry?: DefectiveWorkEntry | null;
  mode: "create" | "edit";
  isPending: boolean;
}

type FormData = {
  locomotive: string;
  inspection_type: string;
  train_driver: string;
  table_number: string;
  issue: string;
  code: string;
};

const INITIAL_FORM_DATA: FormData = {
  locomotive: "",
  inspection_type: "",
  train_driver: "",
  table_number: "",
  issue: "",
  code: "",
};

function LocomotiveSelectField({
  name,
  defaultValue,
  locomotives,
  inactiveLabel,
  isLoading,
  label,
  placeholder,
  loadingText,
  emptyText,
  searchPlaceholder = "Qidirish...",
  noResultsText = "Natija topilmadi",
  onSelect,
}: {
  name: string;
  defaultValue?: string;
  locomotives: LocomotiveItem[];
  inactiveLabel: string;
  isLoading: boolean;
  label: string;
  placeholder: string;
  loadingText: string;
  emptyText: string;
  searchPlaceholder?: string;
  noResultsText?: string;
  onSelect?: (id: string) => void;
}) {
  const [selectedValue, setSelectedValue] = useState(defaultValue ?? "");

  // Sync selectedValue when defaultValue changes (e.g. form reset / edit mode)
  useEffect(() => {
    setSelectedValue(defaultValue ?? "");
  }, [defaultValue]);

  const options = useMemo(
    () =>
      locomotives.map((loc) => ({
        value: loc.id.toString(),
        label: locomotiveLabel(loc, inactiveLabel),
      })),
    [locomotives, inactiveLabel]
  );

  return (
    <Field label={label} htmlFor="locomotive">
      <SearchableSelect
        name={name}
        searchable
        loading={isLoading}
        value={selectedValue}
        onValueChange={(id) => {
          setSelectedValue(id);
          onSelect?.(id);
        }}
        options={options}
        placeholder={isLoading ? loadingText : placeholder}
        searchPlaceholder={searchPlaceholder}
        emptyMessage={locomotives.length ? noResultsText : emptyText}
      />
    </Field>
  );
}

function InspectionTypesSelectField({
  name,
  defaultValue,
  inspectionTypes,
  isLoading,
  label,
  placeholder,
  loadingText,
  emptyText,
}: {
  name: string;
  defaultValue?: string;
  inspectionTypes: InspectionType[];
  isLoading: boolean;
  label: string;
  placeholder: string;
  loadingText: string;
  emptyText: string;
}) {
  return (
    <Field label={label} htmlFor="inspection-types">
      <Select name={name} defaultValue={defaultValue} disabled={isLoading}>
        <SelectTrigger id="inspection-types">
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {isLoading ? (
            <SelectItem value="loading" disabled>
              {loadingText}
            </SelectItem>
          ) : inspectionTypes.length ? (
            inspectionTypes.map((option) => (
              <SelectItem key={option.id} value={option.id.toString()}>
                {option.name}
              </SelectItem>
            ))
          ) : (
            <SelectItem value="empty" disabled>
              {emptyText}
            </SelectItem>
          )}
        </SelectContent>
      </Select>
    </Field>
  );
}

export function DefectiveWorkModal({
  isOpen,
  onClose,
  onSave,
  entry,
  mode,
  isPending,
}: DefectiveWorkModalProps) {
  const t = useTranslations("DefectiveWorkModal");
  const tCommon = useTranslations("Common");
  const [formDefaults, setFormDefaults] = useState<FormData>(INITIAL_FORM_DATA);
  const [formKey, setFormKey] = useState(0);
  const formRef = useRef<HTMLFormElement | null>(null);
  const [selectedDate, setSelectedDate] = useState<Date>();
  const [selectedLocomotive, setSelectedLocomotive] = useState("");
  const [selectedEchGroup, setSelectedEchGroup] = useState("");
  const [selectedDepot, setSelectedDepot] = useState("");
  const [selectedGroup, setSelectedGroup] = useState("");
  const [selectedRemark, setSelectedRemark] = useState("");
  const { showError } = useSnackbar();
  const isEchUser = isEchAccount(useCurrentUser());

  const { items: locomotiveItems, isLoading: isLoadingLocomotives } =
    useSrivLocomotives(isOpen);

  // ECH journal: depot (TCh) is required; only electric locos / EMUs allowed
  const { data: depots = [], isPending: isLoadingDepots } = useOrganizations();
  const { data: electricLocoModels = [] } = useLocomotiveModels(
    isOpen && isEchUser,
    { locomotive_type: "electric_loco" },
  );
  const { data: electricTrainModels = [] } = useLocomotiveModels(
    isOpen && isEchUser,
    { locomotive_type: "electric_train" },
  );
  const allowedLocomotives = useMemo(() => {
    const all = locomotiveItems;
    if (!isEchUser) return all;
    const ids = new Set(
      [...electricLocoModels, ...electricTrainModels].map((m) => String(m.id)),
    );
    return all.filter((loc) => loc.model_id != null && ids.has(loc.model_id));
  }, [locomotiveItems, isEchUser, electricLocoModels, electricTrainModels]);

  const { data: inspectionTypes, isPending: isLoadingInspectionTypes } =
    useGetInspectionTypes(isOpen);

  const { data: echGroups = [], isFetching: isLoadingEchGroups } =
    useEchRemarkGroups(
      { only_active: true, no_page: true, ordering: "order" },
      { enabled: isOpen && isEchUser },
    );
  const { data: remarkGroups = [], isFetching: isLoadingRemarkGroups } =
    useRevisionRemarkGroups(
      {
        locomotive: selectedLocomotive || undefined,
        only_active: true,
        no_page: true,
      },
      { enabled: isOpen && !isEchUser && !!selectedLocomotive },
    );
  const activeRemarkGroup = remarkGroups.find(
    (group) => String(group.id) === selectedGroup,
  );
  const remarkOptions = activeRemarkGroup?.remarks ?? [];

  useEffect(() => {
    if (!isOpen) return;

    if (entry && mode === "edit") {
      const defaults = {
        locomotive: entry.locomotive ? String(entry.locomotive) : "",
        inspection_type: entry.inspection_type
          ? String(entry.inspection_type)
          : "",
        train_driver: entry.train_driver ?? "",
        table_number: entry.table_number ?? "",
        issue: entry.issue ?? "",
        code: entry.code ?? "",
      };
      setFormDefaults(defaults);
      setSelectedDate(entry.date ? new Date(entry.date) : undefined);
      setSelectedLocomotive(entry.locomotive ? String(entry.locomotive) : "");
      setSelectedEchGroup(
        entry.ech_remark_group ? String(entry.ech_remark_group) : "",
      );
      setSelectedDepot(
        entry.organization_info?.id ? String(entry.organization_info.id) : "",
      );
      setSelectedGroup(entry.remark_group ? String(entry.remark_group) : "");
      setSelectedRemark(entry.remark ? String(entry.remark) : "");
    } else {
      setFormDefaults(INITIAL_FORM_DATA);
      setSelectedDate(undefined);
      setSelectedLocomotive("");
      setSelectedEchGroup("");
      setSelectedDepot("");
      setSelectedGroup("");
      setSelectedRemark("");
    }
    setFormKey((prev) => prev + 1);
  }, [entry, mode, isOpen]);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const formElement = event.currentTarget as HTMLFormElement;
    const data = new FormData(formElement);
    const locomotive = (data.get("locomotive") as string) || "";
    const inspectionType = (data.get("inspection_type") as string) || "";
    const trainDriver = (data.get("train_driver") as string) || "";
    const tableNumber = (data.get("table_number") as string) || "";
    const issue = (data.get("issue") as string) || "";
    const code = (data.get("code") as string) || "";
    if (!locomotive || !inspectionType) {
      showError(t("error_loco_inspection"));
      return;
    }
    if (isEchUser && !selectedEchGroup) {
      showError(t("error_group_ech_required"));
      return;
    }
    if (isEchUser && !selectedDepot) {
      showError(t("error_depot_required"));
      return;
    }

    const payload = {
      locomotive: Number(locomotive),
      inspection_type: Number(inspectionType),
      train_driver: trainDriver.trim(),
      table_number: tableNumber.trim(),
      issue: issue.trim(),
      code: code.trim(),
      date: selectedDate?.toISOString() || "",
      ...(isEchUser && selectedDepot
        ? { organization_id: Number(selectedDepot) }
        : {}),
      ...(selectedEchGroup
        ? { ech_remark_group: Number(selectedEchGroup) }
        : {}),
      ...(!isEchUser && selectedGroup
        ? { remark_group: Number(selectedGroup) }
        : {}),
      ...(!isEchUser && selectedRemark
        ? { remark: Number(selectedRemark) }
        : {}),
    };

    onSave(payload);
  };

  const handleClose = () => {
    setFormDefaults(INITIAL_FORM_DATA);
    setSelectedDate(undefined);
    setSelectedLocomotive("");
    setSelectedEchGroup("");
    setSelectedDepot("");
    setSelectedGroup("");
    setSelectedRemark("");
    setFormKey((prev) => prev + 1);
    formRef.current?.reset();
    onClose();
  };

  const modalTexts = useMemo(
    () => ({
      title: mode === "create" ? t("title_create") : t("title_edit"),
      submit: mode === "create" ? t("submit_create") : t("submit_edit"),
      pending: mode === "create" ? t("pending_create") : t("pending_edit"),
    }),
    [mode, t]
  );

  // ECH accounts do not create or alter report details. Their only mutation
  // is resolving an assigned problem by supplying its table number.
  if (isEchUser && mode === "edit") {
    return (
      <Modal
        isOpen={isOpen}
        onClose={handleClose}
        title={modalTexts.title}
        size="sm"
      >
        <form
            key={formKey}
            onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              const tableNumber = String(data.get("table_number") ?? "").trim();
              if (!tableNumber) return;
              onSave({ table_number: tableNumber });
            }}
            className="space-y-5"
          >
            <FormField
              id="table_number"
              name="table_number"
              label={t("table_number")}
              defaultValue={formDefaults.table_number}
              placeholder={t("table_number_placeholder")}
              required
            />

            <ModalFooter>
              <Button
                type="button"
                variant="outline"
                onClick={handleClose}
                disabled={isPending}
              >
                {t("cancel")}
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? modalTexts.pending : modalTexts.submit}
              </Button>
            </ModalFooter>
          </form>
      </Modal>
    );
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={modalTexts.title}
      size="lg"
    >
      <form
          key={formKey}
          ref={formRef}
          onSubmit={handleSubmit}
          className="space-y-2"
        >
          <FieldGrid columns={2}>
            <LocomotiveSelectField
              name="locomotive"
              defaultValue={formDefaults.locomotive}
              locomotives={allowedLocomotives}
              inactiveLabel={tCommon("inactive")}
              isLoading={isLoadingLocomotives}
              label={t("locomotive")}
              placeholder={t("locomotive_placeholder")}
              loadingText={t("locomotive_loading")}
              emptyText={t("locomotive_empty")}
              onSelect={(id) => {
                setSelectedLocomotive(id);
                setSelectedGroup("");
                setSelectedRemark("");
              }}
            />

            <InspectionTypesSelectField
              name="inspection_type"
              defaultValue={formDefaults.inspection_type}
              inspectionTypes={inspectionTypes || []}
              isLoading={isLoadingInspectionTypes}
              label={t("inspection_type")}
              placeholder={t("inspection_type_placeholder")}
              loadingText={t("locomotive_loading")}
              emptyText={t("inspection_type_empty")}
            />

            {/* Depot (TCh) — required for ECH journal */}
            {isEchUser && (
              <Field label={t("depot")} htmlFor="depot" className="mb-4">
                <Select
                  value={selectedDepot}
                  onValueChange={setSelectedDepot}
                  disabled={isLoadingDepots}
                >
                  <SelectTrigger id="depot">
                    <SelectValue
                      placeholder={
                        isLoadingDepots
                          ? t("locomotive_loading")
                          : t("depot_placeholder")
                      }
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {(Array.isArray(depots) ? depots : []).map((d) => (
                      <SelectItem key={d.id} value={String(d.id)}>
                        {d.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            )}

            {/* ECH group */}
            {isEchUser && <Field label={t("group_ech")} htmlFor="group_ech" className="mb-4">
              <Select
                value={selectedEchGroup}
                onValueChange={setSelectedEchGroup}
                disabled={isLoadingEchGroups}
              >
                <SelectTrigger id="group_ech">
                  <SelectValue
                    placeholder={
                      isLoadingEchGroups
                        ? t("group_ech_loading")
                        : echGroups.length === 0
                          ? t("group_ech_empty")
                          : t("group_ech_placeholder")
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {echGroups.map((g) => (
                    <SelectItem key={g.id} value={String(g.id)}>
                      {g.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>}

            {!isEchUser && (
              <>
                <Field label={t("remark_group")} htmlFor="remark_group" className="mb-4">
                  <Select
                    value={selectedGroup}
                    onValueChange={(value) => {
                      setSelectedGroup(value);
                      setSelectedRemark("");
                    }}
                    disabled={!selectedLocomotive || isLoadingRemarkGroups}
                  >
                    <SelectTrigger id="remark_group">
                      <SelectValue
                        placeholder={
                          !selectedLocomotive
                            ? t("remark_group_pick_locomotive")
                            : isLoadingRemarkGroups
                              ? t("locomotive_loading")
                              : remarkGroups.length === 0
                                ? t("remark_group_empty")
                                : t("remark_group_placeholder")
                        }
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {remarkGroups.map((group) => (
                        <SelectItem key={group.id} value={String(group.id)}>
                          {group.code
                            ? `${group.code} — ${group.name}`
                            : group.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>

                <Field label={t("remark")} htmlFor="remark" className="mb-4">
                  <Select
                    value={selectedRemark}
                    onValueChange={setSelectedRemark}
                    disabled={!selectedGroup || remarkOptions.length === 0}
                  >
                    <SelectTrigger id="remark">
                      <SelectValue
                        placeholder={
                          !selectedGroup
                            ? t("remark_pick_group")
                            : remarkOptions.length === 0
                              ? t("remark_empty")
                              : t("remark_placeholder")
                        }
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {remarkOptions.map((remark) => (
                        <SelectItem key={remark.id} value={String(remark.id)}>
                          {remark.code
                            ? `${remark.code} — ${remark.name}`
                            : remark.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              </>
            )}

            <FormField
              id="train_driver"
              name="train_driver"
              label={t("train_driver")}
              defaultValue={formDefaults.train_driver}
              placeholder={t("train_driver_placeholder")}
              required
            />

            <FormField
              id="table_number"
              name="table_number"
              label={t("table_number")}
              defaultValue={formDefaults.table_number}
              placeholder={t("table_number_placeholder")}
            />

            <FormField
              id="code"
              name="code"
              label={t("code")}
              defaultValue={formDefaults.code}
              placeholder={t("code_placeholder")}
              required
            />

            <DatePicker
              label={t("date")}
              value={selectedDate}
              onValueChange={(date) => {
                if (!date) {
                  setSelectedDate(undefined);
                  return;
                }
                const prev = selectedDate ?? new Date();
                const next = new Date(date);
                next.setHours(prev.getHours(), prev.getMinutes(), 0, 0);
                setSelectedDate(next);
              }}
              placeholder="DD.MM.YYYY"
            />
            <TimePicker
              label={t("time")}
              value={selectedDate}
              onValueChange={(date) => setSelectedDate(date)}
            />
          </FieldGrid>

          <FormField
            id="issue"
            name="issue"
            label={t("issue")}
            type="textarea"
            rows={4}
            defaultValue={formDefaults.issue}
            placeholder={t("issue_placeholder")}
            required
          />

          <ModalFooter>
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isPending}
            >
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? modalTexts.pending : modalTexts.submit}
            </Button>
          </ModalFooter>
        </form>
    </Modal>
  );
}
