import { PenLine } from "lucide-react";
import type { Field } from "@/lib/engine";
import { isComputed } from "@/lib/engine";
import { Dropdown } from "@/components/ui/dropdown";
import { cn } from "@/lib/utils";
import { fmtNumber } from "../paths";
import type { Lookups } from "../types";

type Props = {
  field: Field;
  value: unknown;
  onChange: (v: unknown) => void;
  error?: string;
  readOnly: boolean;
  lookups: Lookups;
  size: "md" | "lg";
  path: string;
  /** In a table cell: no label, tighter. */
  compact?: boolean;
};

const base =
  "w-full rounded-md border border-input bg-background px-2.5 shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-70 aria-[invalid=true]:border-destructive aria-[invalid=true]:bg-destructive/5";

/** One input for one field. Computed fields are shown read-only. */
export function FieldInput({ field, value, onChange, error, readOnly, lookups, size, path, compact }: Props) {
  const h = size === "lg" ? "h-11 text-base" : "h-9 text-sm";
  const common = {
    id: path,
    "data-field-input": "",
    "data-path": path,
    "aria-invalid": !!error,
    "aria-label": field.label,
    className: cn(base, h, compact && "min-w-24"),
  };
  const str = value === null || value === undefined ? "" : typeof value === "object" ? "" : String(value);

  // Values the app sets: show them, never edit them.
  if (isComputed(field) || field.read_only) {
    let shown = str;
    if (field.type === "signature") {
      const sig = value as { name?: string; at?: string } | null;
      shown = sig?.name ? `${sig.name} · ${sig.at?.slice(0, 16).replace("T", " ") ?? ""}` : "Signed on submit";
    } else if (field.type === "lookup") {
      shown = lookups[field.master_ref ?? ""]?.find((o) => o.code === str)?.label ?? str;
    } else if (typeof value === "number") {
      shown = fmtNumber(value);
    }
    return (
      <div
        data-path={path}
        aria-invalid={!!error}
        className={cn(
          "flex items-center gap-1.5 rounded-md border border-dashed bg-muted/50 px-2.5 text-muted-foreground aria-[invalid=true]:border-destructive",
          h,
          compact && "min-w-20",
        )}
        title="Filled in by the app"
      >
        {field.type === "signature" && <PenLine className="size-3.5 shrink-0" />}
        <span className="truncate text-foreground/80">{shown || "—"}</span>
      </div>
    );
  }

  switch (field.type) {
    case "number":
      return <input {...common} inputMode="decimal" autoComplete="off" value={str} disabled={readOnly} onChange={(e) => onChange(e.target.value)} />;
    case "date":
      return <input {...common} type="date" value={str} disabled={readOnly} onChange={(e) => onChange(e.target.value)} />;
    case "time":
      return <input {...common} type="time" step={60} value={str} disabled={readOnly} onChange={(e) => onChange(e.target.value)} />;
    case "dropdown":
    case "lookup": {
      const opts =
        field.type === "dropdown"
          ? (field.options ?? []).map((o) => ({ code: o, label: o }))
          : (lookups[field.master_ref ?? ""] ?? []);
      const known = str === "" || opts.some((o) => o.code === str);
      return (
        <Dropdown
          id={path}
          data-field-input=""
          data-path={path}
          aria-invalid={!!error}
          aria-label={field.label}
          className={cn(compact && "min-w-24")}
          triggerClassName={cn(h, "bg-background px-2.5")}
          value={str}
          disabled={readOnly}
          onChange={(e) => onChange(e.target.value || null)}
        >
          <option value="">—</option>
          {!known && <option value={str}>{str} (not in list)</option>}
          {opts.map((o) => (
            <option key={o.code} value={o.code}>{o.label}</option>
          ))}
        </Dropdown>
      );
    }
    case "ok_notok":
    case "yes_no": {
      const choices = field.type === "ok_notok" ? [["OK", "OK"], ["NOT_OK", "Not OK"]] : [["YES", "Yes"], ["NO", "No"]];
      return (
        <div
          role="radiogroup"
          aria-label={field.label}
          aria-invalid={!!error}
          data-path={path}
          className={cn("inline-flex overflow-hidden rounded-md border aria-[invalid=true]:border-destructive", h)}
        >
          {choices.map(([v, label]) => {
            const on = value === v;
            const bad = v === "NOT_OK" || v === "NO";
            return (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={on}
                disabled={readOnly}
                onClick={() => onChange(on ? null : v)}
                className={cn(
                  "whitespace-nowrap px-3 font-medium transition-colors first:border-r disabled:cursor-not-allowed",
                  on ? (bad ? "bg-amber-500 text-white" : "bg-emerald-600 text-white") : "bg-background hover:bg-muted",
                )}
              >
                {label}
              </button>
            );
          })}
        </div>
      );
    }
    default:
      return (
        <input
          {...common}
          autoComplete="off"
          maxLength={field.type === "alnum" ? 100 : 500}
          value={str}
          disabled={readOnly}
          onChange={(e) => onChange(e.target.value)}
        />
      );
  }
}
