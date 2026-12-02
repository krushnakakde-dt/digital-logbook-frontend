import { Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useDesigner, useMasterLists, type FieldDef, type FieldInput, type FormDef } from "@/api/hooks/defs";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { AUTO_FILL_LABELS, keyFromLabel, REPORT_TAGS, TYPE_LABELS } from "@/lib/defs";
import { ALL_TYPES, PARTS_FOR, isComputed, validFieldKey, type Part } from "@/lib/engine";
import { ApiError, errorMessage } from "@/lib/errors";

type State = {
  label: string;
  key: string;
  type: FieldInput["type"];
  part: Part;
  section: string;
  unit: string;
  required: boolean;
  min: string;
  max: string;
  options: string;
  master_ref: string;
  default_value: string;
  formula: string;
  auto_fill: NonNullable<FieldInput["auto_fill"]>;
  show_total: boolean;
  report_tag: string;
};

function initial(field: FieldDef | null, form: FormDef): State {
  const parts = PARTS_FOR[form.layout];
  return {
    label: field?.label ?? "",
    key: field?.key ?? "",
    type: field?.type ?? "number",
    part: field?.part ?? parts[parts.length - 1]!,
    section: field?.section ?? "",
    unit: field?.unit ?? "",
    required: field?.required ?? false,
    min: field?.min != null ? String(field.min) : "",
    max: field?.max != null ? String(field.max) : "",
    options: (field?.options ?? []).join("\n"),
    master_ref: field?.master_ref ?? "",
    default_value: field?.default_value ?? "",
    formula: field?.formula ?? "",
    auto_fill: field?.auto_fill ?? "",
    show_total: field?.show_total ?? false,
    report_tag: field?.report_tag ?? "",
  };
}

/** Add or edit one field. Only the settings that fit the chosen type are shown. */
export function FieldDialog({ form, field, versionId, open, onOpenChange }: { form: FormDef; field: FieldDef | null; versionId: number; open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        {open && <FieldForm key={field?.id ?? "new"} form={form} field={field} versionId={versionId} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function FieldForm({ form, field, versionId, onDone }: { form: FormDef; field: FieldDef | null; versionId: number; onDone: () => void }) {
  const d = useDesigner(versionId);
  const lists = useMasterLists();
  const [s, setS] = useState<State>(() => initial(field, form));
  const [keyTouched, setKeyTouched] = useState(!!field);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const parts = PARTS_FOR[form.layout];
  const numeric = s.type === "number" || s.type === "calc" || s.type === "duration";
  const hasFormula = s.type === "calc" || s.type === "duration";
  const computed = isComputed({ ...s, key: s.key, label: s.label } as never) || s.auto_fill !== "";
  const pending = d.createField.isPending || d.updateField.isPending;
  const set = (patch: Partial<State>) => setS((cur) => ({ ...cur, ...patch }));

  const otherKeys = form.fields.filter((f) => f.id !== field?.id && (f.part === s.part || f.part === "header")).map((f) => f.key);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!s.label.trim()) errs.label = "Enter a label.";
    if (!validFieldKey(s.key)) errs.key = "Start with a small letter; use small letters, digits or _.";
    const num = (v: string) => (v.trim() === "" ? null : Number(v));
    const min = num(s.min);
    const max = num(s.max);
    if (min !== null && Number.isNaN(min)) errs.min = "Enter a number.";
    if (max !== null && Number.isNaN(max)) errs.max = "Enter a number.";
    setErrors(errs);
    if (Object.keys(errs).length) return;

    const body: FieldInput = {
      key: s.key.trim(),
      label: s.label.trim(),
      type: s.type,
      part: s.part,
      section: s.section,
      unit: s.unit,
      required: s.required,
      min,
      max,
      options: s.options.split("\n").map((o) => o.trim()).filter(Boolean),
      master_ref: s.master_ref,
      default_value: s.default_value,
      formula: s.formula,
      auto_fill: s.part === "header" ? s.auto_fill : "",
      show_total: s.show_total,
      report_tag: s.report_tag,
    };
    const onError = (err: unknown) => {
      if (err instanceof ApiError && err.fieldErrors.length) setErrors(Object.fromEntries(err.fieldErrors.map((f) => [f.field, f.message])));
      else toast.error(errorMessage(err));
    };
    const onSuccess = () => {
      toast.success(field ? "Field saved." : `Field "${body.label}" added.`);
      onDone();
    };
    if (field) d.updateField.mutate({ id: field.id, body }, { onSuccess, onError });
    else d.createField.mutate({ formId: form.id, body }, { onSuccess, onError });
  };

  const err = (k: string) => errors[k] && <p className="text-xs text-destructive">{errors[k]}</p>;

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <DialogHeader>
        <DialogTitle>{field ? `Edit field ${field.label}` : `Add field to ${form.name}`}</DialogTitle>
        <DialogDescription>The key is stored with every entry. Do not change it after the logsheet is in use.</DialogDescription>
      </DialogHeader>

      <div className="grid grid-cols-6 gap-3">
        <div className="col-span-3 space-y-1.5">
          <Label htmlFor="fd-label">Label</Label>
          <Input
            id="fd-label"
            autoFocus
            value={s.label}
            onChange={(e) => set({ label: e.target.value, ...(keyTouched ? {} : { key: keyFromLabel(e.target.value) }) })}
          />
          {err("label")}
        </div>
        <div className="col-span-3 space-y-1.5">
          <Label htmlFor="fd-key">Key</Label>
          <Input id="fd-key" className="font-mono" value={s.key} onChange={(e) => { setKeyTouched(true); set({ key: e.target.value }); }} />
          {err("key")}
        </div>

        <div className="col-span-3 space-y-1.5">
          <Label htmlFor="fd-type">Type</Label>
          <NativeSelect id="fd-type" value={s.type} onChange={(e) => set({ type: e.target.value as State["type"] })}>
            {ALL_TYPES.map((t) => (
              <option key={t} value={t}>{TYPE_LABELS[t]}</option>
            ))}
          </NativeSelect>
          {err("type")}
        </div>
        {parts.length > 1 ? (
          <div className="col-span-3 space-y-1.5">
            <Label htmlFor="fd-part">Part of the form</Label>
            <NativeSelect id="fd-part" value={s.part} onChange={(e) => set({ part: e.target.value as Part })}>
              {parts.map((p) => (
                <option key={p} value={p}>{p === "header" ? "Header (single field)" : p === "table" ? "Table column" : "Matrix column"}</option>
              ))}
            </NativeSelect>
            {err("part")}
          </div>
        ) : (
          <div className="col-span-3 space-y-1.5">
            <Label>Part of the form</Label>
            <p className="pt-2 text-sm text-muted-foreground">{s.part === "header" ? "Single field" : s.part === "table" ? "Table column" : "Matrix column"}</p>
          </div>
        )}

        <div className="col-span-3 space-y-1.5">
          <Label htmlFor="fd-section">Section (optional)</Label>
          <Input id="fd-section" placeholder="e.g. Baskets Condition" value={s.section} onChange={(e) => set({ section: e.target.value })} />
        </div>
        {numeric && (
          <div className="col-span-3 space-y-1.5">
            <Label htmlFor="fd-unit">Unit</Label>
            <Input id="fd-unit" placeholder="kg, m/s, °C, %" value={s.unit} onChange={(e) => set({ unit: e.target.value })} />
          </div>
        )}

        {numeric && (
          <>
            <div className="col-span-2 space-y-1.5">
              <Label htmlFor="fd-min">Min</Label>
              <Input id="fd-min" inputMode="decimal" value={s.min} onChange={(e) => set({ min: e.target.value })} />
              {err("min")}
            </div>
            <div className="col-span-2 space-y-1.5">
              <Label htmlFor="fd-max">Max</Label>
              <Input id="fd-max" inputMode="decimal" value={s.max} onChange={(e) => set({ max: e.target.value })} />
              {err("max")}
            </div>
          </>
        )}

        {hasFormula && (
          <div className="col-span-6 space-y-1.5">
            <Label htmlFor="fd-formula">Formula</Label>
            <Input id="fd-formula" className="font-mono" placeholder={s.type === "duration" ? "duration(from, to)" : "hrs * rate"} value={s.formula} onChange={(e) => set({ formula: e.target.value })} />
            <p className="text-xs text-muted-foreground">
              Use field keys with + − * / ( ). Functions: duration(from, to) gives hours (crossing midnight works), round(x, 2), min, max, abs.
              {otherKeys.length > 0 && <> Keys you can use: <span className="font-mono">{otherKeys.join(", ")}</span></>}
            </p>
            {err("formula")}
          </div>
        )}

        {s.type === "dropdown" && (
          <div className="col-span-6 space-y-1.5">
            <Label htmlFor="fd-options">Options (one per line)</Label>
            <textarea
              id="fd-options"
              rows={4}
              className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              value={s.options}
              onChange={(e) => set({ options: e.target.value })}
            />
            {err("options")}
          </div>
        )}

        {s.type === "lookup" && (
          <div className="col-span-6 space-y-1.5">
            <Label htmlFor="fd-ref">Master list</Label>
            <NativeSelect id="fd-ref" value={s.master_ref} onChange={(e) => set({ master_ref: e.target.value })}>
              <option value="">— Choose —</option>
              <option value="machines">Machines</option>
              <option value="shifts">Shifts</option>
              <option value="employees">Employees</option>
              {lists.data?.map((l) => (
                <option key={l.code} value={`list:${l.code}`}>{l.name}</option>
              ))}
            </NativeSelect>
            {err("master_ref")}
          </div>
        )}

        {s.part === "header" && (
          <div className="col-span-3 space-y-1.5">
            <Label htmlFor="fd-auto">Filled by the app</Label>
            <NativeSelect id="fd-auto" value={s.auto_fill} onChange={(e) => set({ auto_fill: e.target.value as State["auto_fill"] })}>
              {Object.entries(AUTO_FILL_LABELS).map(([k, label]) => (
                <option key={k} value={k}>{label}</option>
              ))}
            </NativeSelect>
            {err("auto_fill")}
          </div>
        )}

        {!computed && s.type !== "signature" && s.type !== "auto_number" && (
          <div className="col-span-3 space-y-1.5">
            <Label htmlFor="fd-default">Default value</Label>
            <Input id="fd-default" value={s.default_value} onChange={(e) => set({ default_value: e.target.value })} />
          </div>
        )}

        <div className="col-span-3 space-y-1.5">
          <Label htmlFor="fd-tag">Report tag (optional)</Label>
          <NativeSelect id="fd-tag" value={s.report_tag} onChange={(e) => set({ report_tag: e.target.value })}>
            <option value="">None</option>
            {REPORT_TAGS.map((t) => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </NativeSelect>
        </div>

        <div className="col-span-6 flex flex-wrap gap-6 pt-1">
          {!computed && s.type !== "signature" && (
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={s.required} onCheckedChange={(c) => set({ required: c === true })} /> Required
            </label>
          )}
          {numeric && s.part !== "header" && (
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={s.show_total} onCheckedChange={(c) => set({ show_total: c === true })} /> Show total under this column
            </label>
          )}
        </div>
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>Cancel</Button>
        <Button type="submit" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />}
          {field ? "Save field" : "Add field"}
        </Button>
      </DialogFooter>
    </form>
  );
}
