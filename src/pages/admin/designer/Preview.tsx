import { RotateCcw } from "lucide-react";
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
export function Preview({ version, selectedFormId }: { version: VersionDetail; selectedFormId: number | null }) {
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
  const startIdx = Math.max(0, version.forms.findIndex((f) => f.id === selectedFormId));
  const [idx, setIdx] = useState(startIdx);
  const form = forms[Math.min(idx, forms.length - 1)];

  const issues = useMemo(() => validate(schema, compute(schema, data, context), context, submitCheck ? "submit" : "draft"), [schema, data, context, submitCheck]);

  if (!form) return <p className="text-muted-foreground">Add a form to see the preview.</p>;
  const count = (code: string) => issues.filter((i) => i.form === code).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {forms.map((f, i) => (
          <button
            key={f.code}
            onClick={() => setIdx(i)}
            className={cn(
              "rounded-full border px-3 py-1 text-sm",
              i === idx ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted",
            )}
          >
            {i + 1}. {f.name}
            {count(f.code) > 0 && <span className="ml-1.5 rounded-full bg-destructive px-1.5 text-xs text-white">{count(f.code)}</span>}
          </button>
        ))}
      </div>
      <div className="flex items-center justify-between rounded-md bg-muted/50 px-3 py-2 text-sm">
        <label className="flex items-center gap-2">
          <Checkbox checked={submitCheck} onCheckedChange={(c) => setSubmitCheck(c === true)} />
          Check as on submit (required fields too)
        </label>
        <div className="flex items-center gap-3">
          <span className={issues.length ? "text-destructive" : "text-emerald-700"}>
            {issues.length ? `${issues.length} problem${issues.length > 1 ? "s" : ""}` : "No problems"}
          </span>
          <Button size="sm" variant="outline" onClick={() => setData(initial(schema, context))}>
            <RotateCcw /> Clear test values
          </Button>
        </div>
      </div>
      <div className="rounded-lg border p-5">
        <h2 className="mb-4 text-lg font-semibold">{form.name}</h2>
        <FormRenderer form={form} data={data} onChange={setData} context={context} issues={issues} lookups={version.lookups} size="lg" />
      </div>
    </div>
  );
}
