import { AlertTriangle, ArrowDown, ArrowUp, BarChart3, CheckCircle2, Copy, Eye, Loader2, Lock, Pencil, PencilRuler, Plus, Rocket } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { useDesigner, useNewRevision, useVersion, type Issue } from "@/api/hooks/defs";
import { ErrorBox } from "@/components/ErrorBox";
import { TopBarPath } from "@/components/layout/TopBarPath";
import { VersionStatus } from "@/components/VersionStatus";
import { Button } from "@/components/ui/button";
import { LAYOUT_LABELS } from "@/lib/defs";
import { ApiError, errorMessage } from "@/lib/errors";
import { cn } from "@/lib/utils";
import { AddFormDialog } from "./designer/AddFormDialog";
import { FieldsTable } from "./designer/FieldsTable";
import { FixedRowsCard } from "./designer/FixedRowsCard";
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
  const newRev = useNewRevision(q.data?.logsheet_id ?? 0);
  const navigate = useNavigate();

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

  const notices = (
    <>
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
    </>
  );

  return (
    // Three parts: the top stays, the form list on the left stays, only the main part scrolls.
    <div className="flex h-full min-h-0 flex-col gap-5">
      <div className="shrink-0 space-y-4">
      <div className="contents">
        <TopBarPath
          parts={[
            { label: "Logsheets", to: "/admin/logsheets" },
            { label: v.logsheet.code, to: `/admin/logsheets/${v.logsheet_id}` },
          ]}
          title={v.logsheet.name}
          badge={<VersionStatus status={v.status} rev={v.rev} />}
          details={`${v.forms.length} form${v.forms.length === 1 ? "" : "s"} · ${fieldCount} field${fieldCount === 1 ? "" : "s"} · ${taggedCount} with a report tag`}
        actions={
          <>
          <div className="flex rounded-lg bg-muted p-1">
            {(["design", "preview"] as const).map((m) => (
              <button
                key={m}
                onClick={() => setMode(m)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium capitalize transition-colors",
                  mode === m ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {m === "design" ? <Pencil className="size-4" /> : <Eye className="size-4" />} {m}
              </button>
            ))}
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
          </>
        }
      />
      </div>

      {readOnly && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/40 px-4 py-3 text-sm">
          <div className="flex items-start gap-2">
            <Lock className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <span>
              <b>Rev {v.rev} is {v.status === "published" ? "live" : "retired"} and locked.</b>{" "}
              <span className="text-muted-foreground">To change the form, work in a new revision. Operators keep using the live version until you publish.</span>
            </span>
          </div>
          {v.logsheet.draft_version_id ? (
            <Button size="sm" asChild>
              <Link to={`/admin/versions/${v.logsheet.draft_version_id}`}><PencilRuler /> Open Rev {v.logsheet.draft_rev} draft</Link>
            </Button>
          ) : (
            <Button
              size="sm"
              disabled={newRev.isPending}
              onClick={() =>
                newRev.mutate(v.id, {
                  onSuccess: (nv) => {
                    toast.success(`Rev ${nv.rev} started as a copy of Rev ${v.rev}.`);
                    navigate(`/admin/versions/${nv.id}`);
                  },
                  onError: (e) => toast.error(errorMessage(e)),
                })
              }
            >
              {newRev.isPending ? <Loader2 className="animate-spin" /> : <Copy />} New revision from Rev {v.rev}
            </Button>
          )}
        </div>
      )}

      </div>

        <div className="grid min-h-0 flex-1 grid-cols-[17rem_1fr] gap-6">
          <aside className="min-h-0 space-y-2 overflow-y-auto pr-1">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Forms ({v.forms.length})</h2>
              {!readOnly && (
                <Button size="sm" variant="ghost" onClick={() => setAddOpen(true)}><Plus /> Add</Button>
              )}
            </div>
            {v.forms.length === 0 && <p className="px-1 text-sm text-muted-foreground">No forms yet. Add the first one, for example "Common".</p>}
            <ul className="space-y-0.5">
              {v.forms.map((f, i) => {
                const active = form?.id === f.id;
                const hasProblem = [...issueMap.keys()].some((k) => k === f.code || k.startsWith(`${f.code}.`));
                return (
                  <li key={f.id}>
                    <div
                      className={cn(
                        "group relative flex items-center gap-2 rounded-md px-2 py-2 transition-colors",
                        active ? "bg-accent" : "hover:bg-muted/60",
                      )}
                    >
                      {active && <span className="absolute inset-y-1.5 left-0 w-0.5 rounded-full bg-primary" />}
                      <button className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => setSelected(f.id)}>
                        <span
                          className={cn(
                            "flex size-7 shrink-0 items-center justify-center rounded-md border font-mono text-[11px]",
                            active ? "border-primary bg-primary text-primary-foreground" : "bg-background text-muted-foreground",
                          )}
                        >
                          {i + 1}
                        </span>
                        <span className="min-w-0">
                          <span className={cn("block truncate text-sm", active && "font-medium")}>{f.name}</span>
                          <span className="block truncate text-xs text-muted-foreground">
                            <span className="font-mono">{f.code}</span> · {LAYOUT_LABELS[f.layout]?.split(" (")[0]} · {f.fields.length}
                          </span>
                        </span>
                        {hasProblem && <AlertTriangle className="ml-auto size-4 shrink-0 text-destructive" />}
                      </button>
                      {!readOnly && (
                        <div className="flex flex-col opacity-0 transition-opacity group-hover:opacity-100">
                          <button title="Move up" disabled={i === 0} onClick={() => moveForm(i, -1)} className="rounded hover:bg-background disabled:opacity-30"><ArrowUp className="size-3.5" /></button>
                          <button title="Move down" disabled={i === v.forms.length - 1} onClick={() => moveForm(i, 1)} className="rounded hover:bg-background disabled:opacity-30"><ArrowDown className="size-3.5" /></button>
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </aside>

          {mode === "preview" ? (
            <section className="min-h-0 min-w-0 space-y-4 overflow-y-auto pr-1">
              {notices}
              <Preview
                key={JSON.stringify(v.forms.map((f) => [f.id, f.fields.length]))}
                version={v}
                formId={form?.id ?? null}
                onSelect={setSelected}
              />
            </section>
          ) : (
          <section className="flex min-h-0 min-w-0 flex-col gap-5">
            {form ? (
              <>
                {/* The form card stays in place. Only the fields below it scroll. */}
                <div className="shrink-0 space-y-2">
                  <FormSettings
                    key={`${form.id}-${form.code}-${form.name}-${form.layout}-${form.min_rows}`}
                    form={form}
                    versionId={versionId}
                    readOnly={readOnly}
                    onDeleted={() => setSelected(null)}
                  />
                  {issueMap.get(form.code) && <p className="text-sm text-destructive">{issueMap.get(form.code)}</p>}
                </div>
                {/* key: start at the top when another form is picked. */}
                <div key={form.id} className="min-h-0 flex-1 space-y-5 overflow-y-auto pr-1">
                  {notices}
                  {(form.layout === "matrix" || form.layout === "matrix_header") && (
                    <FixedRowsCard
                      key={`${form.id}-${JSON.stringify(form.matrix_rows)}`}
                      form={form}
                      versionId={versionId}
                      readOnly={readOnly}
                      plantId={v.logsheet.plant_id}
                    />
                  )}
                  <FieldsTable form={form} versionId={versionId} readOnly={readOnly} issues={issueMap} />
                </div>
              </>
            ) : (
              <div className="min-h-0 flex-1 space-y-5 overflow-y-auto pr-1">
                {notices}
                <div className="rounded-lg border border-dashed p-10 text-center text-muted-foreground">Add a form to start.</div>
              </div>
            )}
          </section>
          )}
        </div>

      <AddFormDialog versionId={versionId} open={addOpen} onOpenChange={setAddOpen} onCreated={(f) => setSelected(f.id)} />
    </div>
  );
}
