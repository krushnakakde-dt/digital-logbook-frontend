import { AlertTriangle, ArrowDown, ArrowLeft, ArrowUp, BarChart3, CheckCircle2, Eye, Loader2, Pencil, Plus, Rocket } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { useDesigner, useVersion, type Issue } from "@/api/hooks/defs";
import { ErrorBox } from "@/components/ErrorBox";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LAYOUT_LABELS } from "@/lib/defs";
import { ApiError, errorMessage } from "@/lib/errors";
import { cn } from "@/lib/utils";
import { AddFormDialog } from "./designer/AddFormDialog";
import { FieldsTable } from "./designer/FieldsTable";
import { FormSettings } from "./designer/FormSettings";
import { Preview } from "./designer/Preview";

/** Admin: design one version (forms + fields), preview it, check and publish. */
export default function Designer() {
  const versionId = Number(useParams().id);
  const q = useVersion(versionId);
  const d = useDesigner(versionId);
  const [selected, setSelected] = useState<number | null>(null);
  const [mode, setMode] = useState<"design" | "preview">("design");
  const [addOpen, setAddOpen] = useState(false);
  const [issues, setIssues] = useState<Issue[] | null>(null);

  const issueMap = useMemo(() => new Map((issues ?? []).map((i) => [i.path, i.message])), [issues]);

  if (q.isError) return <ErrorBox error={q.error} onRetry={() => q.refetch()} />;
  if (q.isPending) return <p className="text-muted-foreground">Loading…</p>;
  const v = q.data;
  const readOnly = v.status !== "draft";
  const form = v.forms.find((f) => f.id === selected) ?? v.forms[0];
  const allFields = v.forms.flatMap((f) => f.fields);
  const fieldCount = allFields.length;
  const taggedCount = allFields.filter((x) => x.report_tag).length;

  const runCheck = () =>
    d.check.mutate(undefined, {
      onSuccess: (r) => {
        setIssues(r.issues);
        if (r.issues.length === 0) toast.success("No problems. Ready to publish.");
      },
      onError: (e) => toast.error(errorMessage(e)),
    });

  const publish = () => {
    if (!confirm(`Publish Rev ${v.rev} of ${v.logsheet.code}? It becomes the live version${v.logsheet.live_rev ? ` and Rev ${v.logsheet.live_rev} is retired` : ""}. A published version cannot change.`)) return;
    d.publish.mutate(undefined, {
      onSuccess: () => {
        setIssues(null);
        toast.success(`Rev ${v.rev} is live.`);
      },
      onError: (e) => {
        if (e instanceof ApiError && e.status === 422) {
          setIssues(e.fieldErrors.map((f) => ({ path: f.field, form: f.field.split(".")[0] ?? "", field: f.field.split(".")[1] ?? "", message: f.message })));
          toast.error("Fix the problems first.");
        } else toast.error(errorMessage(e));
      },
    });
  };

  const moveForm = (i: number, dir: number) => {
    const ids = v.forms.map((f) => f.id);
    const [x] = ids.splice(i, 1);
    ids.splice(i + dir, 0, x!);
    d.reorderForms.mutate(ids, { onError: (e) => toast.error(errorMessage(e)) });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link to={`/admin/logsheets/${v.logsheet_id}`} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-4" /> {v.logsheet.code}
          </Link>
          <div className="mt-1 flex items-center gap-3">
            <h1 className="text-2xl font-semibold">{v.logsheet.name}</h1>
            <Badge variant={v.status === "published" ? "success" : v.status === "draft" ? "outline" : "muted"} className="capitalize">
              Rev {v.rev} · {v.status}
            </Badge>
          </div>
          {readOnly && <p className="text-sm text-muted-foreground">This version is {v.status}. It cannot change. Start a new revision on the logsheet page.</p>}
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-md border p-0.5">
            <Button size="sm" variant={mode === "design" ? "default" : "ghost"} onClick={() => setMode("design")}><Pencil /> Design</Button>
            <Button size="sm" variant={mode === "preview" ? "default" : "ghost"} onClick={() => setMode("preview")}><Eye /> Preview</Button>
          </div>
          {!readOnly && (
            <>
              <Button variant="outline" onClick={runCheck} disabled={d.check.isPending}>
                {d.check.isPending ? <Loader2 className="animate-spin" /> : <CheckCircle2 />} Check
              </Button>
              <Button onClick={publish} disabled={d.publish.isPending}>
                {d.publish.isPending ? <Loader2 className="animate-spin" /> : <Rocket />} Publish
              </Button>
            </>
          )}
        </div>
      </div>

      {issues && issues.length > 0 && (
        <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm">
          <div className="mb-2 flex items-center gap-2 font-medium text-destructive">
            <AlertTriangle className="size-4" /> {issues.length} problem{issues.length > 1 ? "s" : ""} to fix before publishing
          </div>
          <ul className="space-y-1">
            {issues.map((i, n) => {
              const f = v.forms.find((x) => x.code === i.form);
              return (
                <li key={n}>
                  <button className="text-left hover:underline" onClick={() => { if (f) { setSelected(f.id); setMode("design"); } }}>
                    <span className="font-mono text-xs">{i.path || "version"}</span> — {i.message}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {!readOnly && taggedCount === 0 && fieldCount > 0 && (
        <div className="flex items-start gap-2 rounded-lg border border-sky-300 bg-sky-50 p-3 text-sm text-sky-900">
          <BarChart3 className="mt-0.5 size-4 shrink-0" />
          <span>
            No field has a <b>report tag</b> yet, so reports will stay empty for this logsheet. Open a field and choose a tag
            (for example “Production quantity” or “Downtime hours”).
          </span>
        </div>
      )}

      {mode === "preview" ? (
        <Preview key={JSON.stringify(v.forms.map((f) => [f.id, f.fields.length]))} version={v} selectedFormId={form?.id ?? null} />
      ) : (
        <div className="grid grid-cols-[16rem_1fr] gap-5">
          <aside className="space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Forms</h2>
              {!readOnly && (
                <Button size="sm" variant="outline" onClick={() => setAddOpen(true)}><Plus /> Add</Button>
              )}
            </div>
            {v.forms.length === 0 && <p className="text-sm text-muted-foreground">No forms yet. Add the first one, for example "Common".</p>}
            <ul className="space-y-1">
              {v.forms.map((f, i) => (
                <li key={f.id}>
                  <div
                    className={cn(
                      "group flex items-center gap-1 rounded-md border px-2 py-1.5",
                      form?.id === f.id ? "border-primary bg-primary/5" : "border-transparent hover:bg-muted",
                    )}
                  >
                    <button className="flex-1 text-left" onClick={() => setSelected(f.id)}>
                      <div className="text-sm font-medium">
                        <span className="font-mono text-xs text-muted-foreground">{f.code}</span> {f.name}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {LAYOUT_LABELS[f.layout]?.split(" (")[0]} · {f.fields.length} fields
                        {issueMap.has(f.code) && <span className="text-destructive"> · problem</span>}
                      </div>
                    </button>
                    {!readOnly && (
                      <div className="flex flex-col opacity-0 group-hover:opacity-100">
                        <button title="Move up" disabled={i === 0} onClick={() => moveForm(i, -1)} className="disabled:opacity-30"><ArrowUp className="size-3.5" /></button>
                        <button title="Move down" disabled={i === v.forms.length - 1} onClick={() => moveForm(i, 1)} className="disabled:opacity-30"><ArrowDown className="size-3.5" /></button>
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </aside>

          <section className="min-w-0 space-y-5">
            {form ? (
              <>
                <FormSettings
                  key={`${form.id}-${form.code}-${form.name}-${form.layout}-${JSON.stringify(form.matrix_rows)}-${form.min_rows}`}
                  form={form}
                  versionId={versionId}
                  readOnly={readOnly}
                  plantId={v.logsheet.plant_id}
                  onDeleted={() => setSelected(null)}
                />
                {issueMap.get(form.code) && <p className="text-sm text-destructive">{issueMap.get(form.code)}</p>}
                <FieldsTable form={form} versionId={versionId} readOnly={readOnly} issues={issueMap} />
              </>
            ) : (
              <div className="rounded-lg border border-dashed p-10 text-center text-muted-foreground">Add a form to start.</div>
            )}
          </section>
        </div>
      )}

      <AddFormDialog versionId={versionId} open={addOpen} onOpenChange={setAddOpen} onCreated={(f) => setSelected(f.id)} />
    </div>
  );
}
