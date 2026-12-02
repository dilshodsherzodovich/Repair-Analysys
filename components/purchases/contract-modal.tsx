"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { format } from "date-fns";
import { Modal, ModalFooter } from "@/ui/modal";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/ui/select";
import { Button } from "@/ui/button";
import { Input } from "@/ui/input";
import { Textarea } from "@/ui/textarea";
import { DatePicker } from "@/ui/date-picker";
import { Field, FieldGrid } from "@/ui/field";
import { useSnackbar } from "@/providers/snackbar-provider";
import { usePurchaseChoices } from "@/api/hooks/use-purchase";
import type {
  PurchaseChoice,
  PurchaseContract,
  PurchaseContractPayload,
} from "@/api/types/purchase";

type FormState = {
  supplier_name: string;
  supplier_inn: string;
  supplier_category: string;
  contract_number: string;
  contract_date?: Date;
  initial_amount: string;
  contract_amount: string;
  paid_amount: string;
  unit_price: string;
  unit: string;
  quantity: string;
  lot_number: string;
  purchase_type: string;
  manufacturer_type: string;
  operator: string;
  subject: string;
  initiator: string;
};

const EMPTY: FormState = {
  supplier_name: "",
  supplier_inn: "",
  supplier_category: "",
  contract_number: "",
  contract_date: undefined,
  initial_amount: "",
  contract_amount: "",
  paid_amount: "0",
  unit_price: "",
  unit: "",
  quantity: "",
  lot_number: "",
  purchase_type: "",
  manufacturer_type: "",
  operator: "",
  subject: "",
  initiator: "",
};

const fromContract = (c: PurchaseContract): FormState => ({
  supplier_name: c.supplier_name,
  supplier_inn: c.supplier_inn,
  supplier_category: c.supplier_category,
  contract_number: c.contract_number,
  contract_date: c.contract_date ? new Date(c.contract_date) : undefined,
  initial_amount: c.initial_amount,
  contract_amount: c.contract_amount,
  paid_amount: c.paid_amount,
  unit_price: c.unit_price,
  unit: c.unit,
  quantity: c.quantity,
  lot_number: c.lot_number ?? "",
  purchase_type: c.purchase_type,
  manufacturer_type: c.manufacturer_type,
  operator: c.operator,
  subject: c.subject,
  initiator: c.initiator,
});

/** "210000000.00" -> "210 000 000.00" (display only; the state keeps the raw digits). */
function groupDigits(raw: string) {
  const [int, dec] = raw.split(".");
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return dec === undefined ? grouped : `${grouped}.${dec}`;
}

/** Keeps digits and one dot, at most `decimals` places. */
function parseAmount(input: string, decimals: number) {
  const cleaned = input.replace(/[^\d.,]/g, "").replace(",", ".");
  const [int, ...rest] = cleaned.split(".");
  if (!rest.length) return int;
  return `${int}.${rest.join("").slice(0, decimals)}`;
}

interface ContractModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (payload: PurchaseContractPayload) => void;
  contract?: PurchaseContract | null;
  mode: "create" | "edit";
  isPending: boolean;
}

export function ContractModal({
  isOpen,
  onClose,
  onSave,
  contract,
  mode,
  isPending,
}: ContractModalProps) {
  const t = useTranslations("PurchasePage");
  const { showError } = useSnackbar();
  const [form, setForm] = useState<FormState>(EMPTY);
  const { data: choices, isLoading: isLoadingChoices } =
    usePurchaseChoices(isOpen);

  useEffect(() => {
    if (!isOpen) return;
    setForm(mode === "edit" && contract ? fromContract(contract) : EMPTY);
  }, [isOpen, mode, contract]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();

    const required: (keyof FormState)[] = [
      "supplier_name",
      "supplier_inn",
      "supplier_category",
      "contract_number",
      "contract_date",
      "initial_amount",
      "contract_amount",
      "unit_price",
      "unit",
      "quantity",
      "purchase_type",
      "manufacturer_type",
      "operator",
      "subject",
      "initiator",
    ];
    if (required.some((k) => !form[k])) {
      showError(t("errors.required"));
      return;
    }
    if (!/^(\d{9}|\d{14})$/.test(form.supplier_inn.trim())) {
      showError(t("errors.inn"));
      return;
    }
    // amounts stay strings; the compare is only a client-side hint
    if (Number(form.paid_amount || 0) > Number(form.contract_amount)) {
      showError(t("errors.paid_exceeds"));
      return;
    }

    onSave({
      supplier_name: form.supplier_name.trim(),
      supplier_inn: form.supplier_inn.trim(),
      supplier_category: form.supplier_category as PurchaseContractPayload["supplier_category"],
      contract_number: form.contract_number.trim(),
      contract_date: format(form.contract_date as Date, "yyyy-MM-dd"),
      initial_amount: form.initial_amount,
      contract_amount: form.contract_amount,
      paid_amount: form.paid_amount || "0",
      unit_price: form.unit_price,
      unit: form.unit,
      quantity: form.quantity,
      lot_number: form.lot_number.trim(),
      purchase_type: form.purchase_type,
      manufacturer_type: form.manufacturer_type,
      operator: form.operator,
      subject: form.subject.trim(),
      initiator: form.initiator.trim(),
    });
  };

  const text = (
    key: keyof FormState,
    label: string,
    opts: { required?: boolean; placeholder?: string; onChange?: (v: string) => string } = {},
  ) => (
    <Field label={label} htmlFor={key} required={opts.required}>
      <Input
        id={key}
        value={form[key] as string}
        placeholder={opts.placeholder}
        onChange={(e) =>
          set(key, (opts.onChange ? opts.onChange(e.target.value) : e.target.value) as never)
        }
      />
    </Field>
  );

  // amounts are typed with spaces between thousands but kept as plain digits
  const amount = (
    key: "initial_amount" | "contract_amount" | "paid_amount" | "unit_price" | "quantity",
    label: string,
    decimals: number,
    required = true,
  ) => (
    <Field label={label} htmlFor={key} required={required}>
      <Input
        id={key}
        inputMode="decimal"
        value={groupDigits(form[key])}
        onChange={(e) => set(key, parseAmount(e.target.value, decimals))}
      />
    </Field>
  );

  const choiceSelect = (
    key: "supplier_category" | "unit" | "purchase_type" | "manufacturer_type" | "operator",
    label: string,
    options: PurchaseChoice[] | undefined,
  ) => (
    <Field label={label} htmlFor={key} required>
      <Select
        value={form[key]}
        onValueChange={(v) => set(key, v)}
        disabled={isLoadingChoices}
      >
        <SelectTrigger id={key}>
          <SelectValue placeholder={t("form.select_placeholder")} />
        </SelectTrigger>
        <SelectContent>
          {(options ?? []).map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );

  // the backend's category labels are long sentences; use the short ones
  const categoryChoices: PurchaseChoice[] = [
    { value: "external", label: t("category.external") },
    { value: "uty_system", label: t("category.uty_system") },
  ];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={mode === "create" ? t("form.title_create") : t("form.title_edit")}
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <FieldGrid columns={2}>
          {text("supplier_name", t("form.supplier_name"), { required: true })}
          {text("supplier_inn", t("form.supplier_inn"), {
            required: true,
            placeholder: t("form.inn_hint"),
            onChange: (v) => v.replace(/\D/g, "").slice(0, 14),
          })}
          {choiceSelect("supplier_category", t("form.supplier_category"), categoryChoices)}
          {text("contract_number", t("form.contract_number"), { required: true })}
          <DatePicker
            label={t("form.contract_date")}
            value={form.contract_date}
            onValueChange={(d) => set("contract_date", d)}
            placeholder="DD.MM.YYYY"
          />
          {text("lot_number", t("form.lot_number"))}
          {amount("initial_amount", t("form.initial_amount"), 2)}
          {amount("contract_amount", t("form.contract_amount"), 2)}
          {amount("paid_amount", t("form.paid_amount"), 2, false)}
          {amount("unit_price", t("form.unit_price"), 2)}
          {choiceSelect("unit", t("form.unit"), choices?.unit)}
          {amount("quantity", t("form.quantity"), 3)}
          {choiceSelect("purchase_type", t("form.purchase_type"), choices?.purchase_type)}
          {choiceSelect("manufacturer_type", t("form.manufacturer_type"), choices?.manufacturer_type)}
          {choiceSelect("operator", t("form.operator"), choices?.operator)}
          {text("initiator", t("form.initiator"), { required: true })}
          <Field label={t("form.subject")} htmlFor="subject" required span="full">
            <Textarea
              id="subject"
              rows={3}
              value={form.subject}
              onChange={(e) => set("subject", e.target.value)}
            />
          </Field>
        </FieldGrid>

        <ModalFooter>
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isPending}
          >
            {t("form.cancel")}
          </Button>
          <Button type="submit" disabled={isPending}>
            {isPending
              ? t("form.saving")
              : mode === "create"
                ? t("form.submit_create")
                : t("form.submit_edit")}
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
