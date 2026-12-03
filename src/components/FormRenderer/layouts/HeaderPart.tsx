import { Lock } from "lucide-react";
import { partFields } from "@/lib/engine";
import { FieldInput } from "../fields/FieldInput";
import { getIn, headerPath, pathKey } from "../paths";
import type { PartProps } from "../types";

/** Single fields, in a grid, grouped by section. */
export function HeaderPart({ form, raw, computed, issues, lookups, readOnly, size, setValue, hideAuto }: PartProps) {
  const all = partFields(form, "header");
  if (all.length === 0) return null;

  // On the operator screen the values the app fills (machine, date, shift, operator) are one calm strip,
  // not four big inputs. The operator only needs to see them, not type.
  const autoFields = size === "lg" && !readOnly ? all.filter((f) => !!f.auto_fill) : [];
  const fields = all.filter((f) => !autoFields.includes(f));
  const strip =
    autoFields.length > 0 && !hideAuto ? (
      <div className="rounded-lg border bg-muted/40 px-4 py-3">
        <div className="mb-2 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
          <Lock className="size-3.5" /> Filled in by the app
        </div>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 md:grid-cols-4">
          {autoFields.map((f) => {
            const p = headerPath(form, f.key);
            const raw0 = getIn(computed, p);
            const text = f.type === "lookup" ? (lookups[f.master_ref ?? ""]?.find((o) => o.code === String(raw0))?.label ?? String(raw0 ?? "")) : String(raw0 ?? "");
            return (
              <div key={f.key} data-path={pathKey(p)}>
                <dt className="text-xs text-muted-foreground">{f.label}</dt>
                <dd className="text-sm font-semibold">{text || "—"}</dd>
              </div>
            );
          })}
        </dl>
      </div>
    ) : null;
  if (fields.length === 0) {
    return (
      <div className="space-y-4">
        {strip}
        {autoFields.length > 0 && <p className="text-base text-muted-foreground">Nothing to type on this page. Check the details above, then press Next.</p>}
      </div>
    );
  }

  // Group consecutive fields with the same section.
  const groups: { section: string; fields: typeof fields }[] = [];
  for (const f of fields) {
    const sec = f.section ?? "";
    const last = groups[groups.length - 1];
    if (last && last.section === sec) last.fields.push(f);
    else groups.push({ section: sec, fields: [f] });
  }

  return (
    <div className="space-y-5">
      {strip}
      {groups.map((g, gi) => (
        <fieldset key={gi} className="space-y-3">
          {g.section && <legend className="mb-2 text-sm font-semibold text-muted-foreground">{g.section}</legend>}
          <div className={size === "lg" ? "grid grid-cols-2 gap-x-5 gap-y-3 xl:grid-cols-3" : "grid grid-cols-2 gap-x-4 gap-y-3 xl:grid-cols-3"}>
            {g.fields.map((f) => {
              const p = headerPath(form, f.key);
              const key = pathKey(p);
              const err = issues.get(key);
              const useComputed = f.type === "calc" || f.type === "duration" || !!f.auto_fill || f.type === "signature";
              return (
                <div key={f.key} className="space-y-1.5">
                  <label htmlFor={key} className={size === "lg" ? "block text-sm font-medium" : "block text-sm font-medium"}>
                    {f.label}
                    {f.required && <span className="text-destructive"> *</span>}
                    {f.unit && <span className="ml-1 font-normal text-muted-foreground">({f.unit})</span>}
                  </label>
                  <FieldInput
                    field={f}
                    value={getIn(useComputed ? computed : raw, p)}
                    onChange={(v) => setValue(p, v)}
                    error={err}
                    readOnly={readOnly}
                    lookups={lookups}
                    size={size}
                    path={key}
                  />
                  {err && <p className="text-sm text-destructive">{err}</p>}
                  {!err && f.min != null && f.max != null && f.type === "number" && (
                    <p className="text-xs text-muted-foreground">{f.min} – {f.max}</p>
                  )}
                </div>
              );
            })}
          </div>
        </fieldset>
      ))}
    </div>
  );
}
