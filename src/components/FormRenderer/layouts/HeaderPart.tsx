import { partFields } from "@/lib/engine";
import { FieldInput } from "../fields/FieldInput";
import { getIn, headerPath, pathKey } from "../paths";
import type { PartProps } from "../types";

/** Single fields, in a grid, grouped by section. */
export function HeaderPart({ form, raw, computed, issues, lookups, readOnly, size, setValue }: PartProps) {
  const fields = partFields(form, "header");
  if (fields.length === 0) return null;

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
      {groups.map((g, gi) => (
        <fieldset key={gi} className="space-y-3">
          {g.section && <legend className="mb-2 text-sm font-semibold text-muted-foreground">{g.section}</legend>}
          <div className={size === "lg" ? "grid grid-cols-2 gap-x-6 gap-y-4" : "grid grid-cols-2 gap-x-4 gap-y-3 xl:grid-cols-3"}>
            {g.fields.map((f) => {
              const p = headerPath(form, f.key);
              const key = pathKey(p);
              const err = issues.get(key);
              const useComputed = f.type === "calc" || f.type === "duration" || !!f.auto_fill || f.type === "signature";
              return (
                <div key={f.key} className="space-y-1.5">
                  <label htmlFor={key} className={size === "lg" ? "block text-base font-medium" : "block text-sm font-medium"}>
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
