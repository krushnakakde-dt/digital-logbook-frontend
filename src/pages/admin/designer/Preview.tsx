import { ChevronLeft, ChevronRight, RotateCcw } from "lucide-react";
import { useMemo, useState } from "react";
import type { VersionDetail } from "@/api/hooks/defs";
import { FormRenderer } from "@/components/FormRenderer";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { toEngineForm } from "@/lib/defs";
import { compute, initial, validate, type Context, type Data } from "@/lib/engine";
import { plantDate } from "@/lib/time";
import { cn } from "@/lib/utils";

/**
 * Draws the forms exactly as the operator sees them. "Test fill" runs the same checks
 * and formulas as the fill page. Nothing is saved.
 */
export function Preview({ version, formId, onSelect }: { version: VersionDetail; formId: number | null; onSelect: (id: number) => void }) {
  const forms = useMemo(() => version.forms.map(toEngineForm), [version.forms]);
  const schema = useMemo(() => ({ forms }), [forms]);
  const context: Context = useMemo(
    () => ({
      date: plantDate(),
      machine: version.lookups.machines?.[0]?.code ?? "MACHINE",
      shift: version.lookups.shifts?.[0]?.code ?? "1",
      operator: "Preview User",
      lookups: Object.fromEntries(Object.entries(version.lookups).map(([k, v]) => [k, v.map((o) => o.code)])),
    }),
    [version.lookups],
  );
  const [data, setData] = useState<Data>(() => initial(schema, context));
  const [submitCheck, setSubmitCheck] = useState(false);
  const idx = Math.max(0, version.forms.findIndex((f) => f.id === formId));
  const form = forms[idx];

  const issues = useMemo(() => validate(schema, compute(schema, data, context), context, submitCheck ? "submit" : "draft"), [schema, data, context, submitCheck]);

  if (!form) return <p className="text-muted-foreground">Add a form to see the preview.</p>;
  const here = issues.filter((i) => i.form === form.code).length;
  const go = (i: number) => onSelect(version.forms[i]!.id);

  return (
    <div className="space-y-3">
      <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-background/95 px-3 py-2 text-sm backdrop-blur">
        <label className="flex items-center gap-2">
          <Checkbox checked={submitCheck} onCheckedChange={(c) => setSubmitCheck(c === true)} />
          Check as on submit (required fields too)
        </label>
        <div className="flex items-center gap-3">
          <span className={cn("inline-flex items-center gap-1.5", issues.length ? "text-destructive" : "text-emerald-700")}>
            <span className={cn("size-1.5 rounded-full", issues.length ? "bg-destructive" : "bg-emerald-500")} />
            {issues.length ? `${issues.length} problem${issues.length > 1 ? "s" : ""} in all forms` : "No problems"}
          </span>
          <Button size="sm" variant="ghost" onClick={() => setData(initial(schema, context))}>
            <RotateCcw /> Clear test values
          </Button>
        </div>
      </div>

      <div className="rounded-lg border bg-card">
        <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
          <div className="min-w-0">
            <div className="text-xs text-muted-foreground">Step {idx + 1} of {forms.length} · <span className="font-mono">{form.code}</span></div>
            <h2 className="truncate font-semibold">{form.name}</h2>
          </div>
          {here > 0 && <span className="shrink-0 rounded-full bg-destructive/10 px-2 py-0.5 text-xs text-destructive">{here} problem{here > 1 ? "s" : ""} here</span>}
        </div>
        <div className="p-4">
          <FormRenderer form={form} data={data} onChange={setData} context={context} issues={issues} lookups={version.lookups} size="md" />
        </div>
        <div className="flex items-center justify-between border-t px-4 py-3">
          <Button size="sm" variant="outline" disabled={idx === 0} onClick={() => go(idx - 1)}>
            <ChevronLeft /> Back
          </Button>
          <div className="flex gap-1">
            {forms.map((f, i) => (
              <button
                key={f.code}
                title={f.name}
                onClick={() => go(i)}
                className={cn("h-1.5 rounded-full transition-all", i === idx ? "w-5 bg-primary" : "w-1.5 bg-muted-foreground/30 hover:bg-muted-foreground/60")}
              />
            ))}
          </div>
          <Button size="sm" disabled={idx === forms.length - 1} onClick={() => go(idx + 1)}>
            Next <ChevronRight />
          </Button>
        </div>
      </div>
    </div>
  );
}
