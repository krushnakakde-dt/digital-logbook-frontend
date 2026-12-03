import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, CloudOff, Loader2, Lock, Save, Send } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { saveEntry, useEntry, type EntryDetail } from "@/api/hooks/fill";
import { ErrorBox } from "@/components/ErrorBox";
import { FormRenderer } from "@/components/FormRenderer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toEngineForm } from "@/lib/defs";
import { compute, validate, type Context, type Data, type Issue } from "@/lib/engine";
import { ApiError, errorMessage } from "@/lib/errors";
import { load, remove, save } from "@/lib/storage";
import { formatDateTime } from "@/lib/time";
import { cn } from "@/lib/utils";
import { CheckPage } from "./CheckPage";

const AUTOSAVE_MS = 3_000; // save this long after the last keystroke
const RETRY_MS = 10_000;
const backupKey = (id: number) => `logsheet.entry.${id}`;

/** Operator: fill one logsheet, one form at a time. */
export default function Fill() {
  const id = Number(useParams().id);
  const q = useEntry(id);
  if (q.isError) return <ErrorBox error={q.error} onRetry={() => q.refetch()} />;
  if (q.isPending) return <p className="text-lg text-muted-foreground">Loading…</p>;
  return <FillEditor key={q.data.id} entry={q.data} />;
}

type SaveState = "saved" | "dirty" | "saving" | "offline" | "stale";

function isNetworkError(e: unknown) {
  return e instanceof TypeError || (e instanceof ApiError && (e.status === 0 || e.status === 502 || e.status === 503 || e.status === 504));
}

function FillEditor({ entry }: { entry: EntryDetail }) {
  const navigate = useNavigate();
  const forms = useMemo(() => entry.forms.map(toEngineForm), [entry.forms]);
  const schema = useMemo(() => ({ forms }), [forms]);
  const context = entry.context as Context;
  const readOnly = entry.status !== "draft";

  // Typed values. Filled once; a save never replaces them, so typing is never lost.
  const [data, setData] = useState<Data>(() => {
    const b = load<{ lock: number; data: Data }>(backupKey(entry.id));
    if (!readOnly && b && b.lock === entry.lock_version && JSON.stringify(b.data) !== JSON.stringify(entry.data)) {
      setTimeout(() => toast.info("Restored values that were not saved yet."), 0);
      return b.data;
    }
    return entry.data as Data;
  });
  const dataRef = useRef(data);
  const lockRef = useRef(entry.lock_version);
  const dirtyRef = useRef(false);
  const savingRef = useRef(false);
  const [state, setState] = useState<SaveState>("saved");
  const [savedAt, setSavedAt] = useState<string>(entry.updated_at);
  const [step, setStep] = useState(0); // 0..forms.length-1, forms.length = check page
  const [visited, setVisited] = useState<Set<number>>(() => new Set([0]));
  const [serverIssues, setServerIssues] = useState<Issue[]>([]);

  // Mark restored values as unsaved.
  useEffect(() => {
    if (dataRef.current !== entry.data) {
      dirtyRef.current = true;
      setState("dirty");
    }
  }, [entry.data]);

  const onChange = (next: Data) => {
    dataRef.current = next;
    dirtyRef.current = true;
    setData(next);
    setServerIssues([]);
    setState((s) => (s === "offline" || s === "stale" ? s : "dirty"));
    save(backupKey(entry.id), { lock: lockRef.current, data: next });
  };

  const doSave = useCallback(async (): Promise<boolean> => {
    if (readOnly || !dirtyRef.current) return true;
    if (savingRef.current) return false;
    savingRef.current = true;
    const snapshot = dataRef.current;
    setState((s) => (s === "stale" ? s : "saving"));
    try {
      const res = await saveEntry(entry.id, snapshot, lockRef.current);
      lockRef.current = res.lock_version;
      setSavedAt(res.updated_at);
      if (dataRef.current === snapshot) {
        dirtyRef.current = false;
        remove(backupKey(entry.id));
        setState("saved");
      } else {
        save(backupKey(entry.id), { lock: lockRef.current, data: dataRef.current });
        setState("dirty");
      }
      return true;
    } catch (e) {
      if (isNetworkError(e)) setState("offline");
      else if (e instanceof ApiError && e.status === 409) {
        setState("stale");
        toast.error(e.message);
      } else {
        setState("dirty");
        toast.error(errorMessage(e));
      }
      return false;
    } finally {
      savingRef.current = false;
    }
  }, [entry.id, readOnly]);

  // Save AUTOSAVE_MS after the operator stops typing (every change restarts the timer).
  useEffect(() => {
    if (readOnly || state === "stale" || state === "offline" || state === "saving") return;
    if (!dirtyRef.current) return;
    const t = setTimeout(() => void doSave(), AUTOSAVE_MS);
    return () => clearTimeout(t);
  }, [data, doSave, readOnly, state]);

  // Retry every 10 s when the connection is lost.
  useEffect(() => {
    if (readOnly || state !== "offline") return;
    const t = setInterval(() => {
      if (dirtyRef.current) void doSave();
    }, RETRY_MS);
    return () => clearInterval(t);
  }, [doSave, readOnly, state]);

  // Warn before closing the tab with unsaved values.
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => {
      if (dirtyRef.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, []);

  const computed = useMemo(() => compute(schema, data, context), [schema, data, context]);
  const draftIssues = useMemo(() => validate(schema, computed, context, "draft"), [schema, computed, context]);
  const submitIssues = useMemo(() => validate(schema, computed, context, "submit"), [schema, computed, context]);
  const issuesHere = step === forms.length ? submitIssues : serverIssues.length ? serverIssues : draftIssues;

  const go = async (to: number) => {
    void doSave(); // save on every Next / Back; typing continues while it runs
    setVisited((v) => new Set(v).add(to));
    setStep(to);
    window.scrollTo({ top: 0 });
  };

  const jumpTo = (issue: Issue) => {
    const i = forms.findIndex((f) => f.code === issue.form);
    if (i < 0) return;
    setVisited((v) => new Set(v).add(i));
    setStep(i);
    setTimeout(() => {
      const el = document.querySelector<HTMLElement>(`[data-path="${CSS.escape(issue.path)}"]`);
      el?.scrollIntoView({ block: "center" });
      el?.focus();
    }, 50);
  };

  const form = forms[step];
  const countFor = (code: string) => (step === forms.length ? submitIssues : draftIssues).filter((i) => i.form === code).length;

  return (
    <div className="space-y-5">
      {/* The logsheet name and its save status. The machine, shift, date and operator are on the Common step. */}
      <section className="rounded-2xl border bg-card p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Link to="/fill" className="inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground">
              <ArrowLeft className="size-4" /> Home
            </Link>
            <h1 className="text-2xl font-semibold">{entry.logsheet_name}</h1>
            <span className="rounded-full border bg-muted/50 px-2.5 py-0.5 text-sm font-medium">{entry.logsheet_code} · Rev {entry.rev}</span>
          </div>
          <SaveBadge state={state} savedAt={savedAt} readOnly={readOnly} onSave={() => void doSave()} />
        </div>
      </section>

      {state === "offline" && (
        <div role="alert" className="flex items-center gap-3 rounded-lg border border-amber-400 bg-amber-50 p-3 text-amber-900">
          <CloudOff className="size-5" /> Connection lost. Your values are kept on this computer and will be saved when the server is back.
        </div>
      )}
      {state === "stale" && (
        <div role="alert" className="flex items-center gap-3 rounded-lg border border-destructive/40 bg-destructive/5 p-3">
          <AlertTriangle className="size-5 text-destructive" /> Someone else saved this logsheet. Your values are kept on this computer.
          <Button size="sm" variant="outline" onClick={() => window.location.reload()}>Reload</Button>
        </div>
      )}
      {readOnly && (
        <div className="flex items-center gap-3 rounded-lg border bg-muted/50 p-3">
          <Lock className="size-5" />
          {entry.status === "submitted"
            ? `Submitted by ${entry.submitted_by_name ?? "—"} on ${entry.submitted_at ? formatDateTime(entry.submitted_at) : "—"}. It is locked.`
            : "This entry is void."}
        </div>
      )}
      {entry.reopen_reason && !readOnly && (
        <div className="rounded-lg border border-amber-400 bg-amber-50 p-3 text-amber-900">Reopened by admin: {entry.reopen_reason}</div>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      {/* Steps: a list on the left (a row on small screens) */}
      {(() => {
        // A form counts as done only after the operator has opened it and it has no problems.
        const isDone = (i: number) => (readOnly || visited.has(i)) && submitIssues.every((x) => x.form !== forms[i]!.code);
        const doneCount = forms.filter((_, i) => isDone(i)).length;
        return (
          <aside className="flex min-w-0 flex-wrap items-center gap-2">
            {!readOnly && (
              <span className="mr-1 shrink-0 text-sm font-medium text-muted-foreground">
                {step < forms.length ? `Step ${step + 1} of ${forms.length}` : "Last step"}
              </span>
            )}
            <nav className="contents" aria-label="Forms">
              {forms.map((f, i) => {
                const n = countFor(f.code);
                const here = i === step;
                const ok = !here && isDone(i);
                return (
                  <button
                    key={f.code}
                    onClick={() => go(i)}
                    aria-current={here ? "step" : undefined}
                    className={cn(
                      "flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm transition-colors",
                      here ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted",
                      !here && n > 0 && "border-destructive/50",
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                        here ? "bg-primary-foreground text-primary" : ok ? "bg-emerald-100 text-emerald-700" : "bg-muted text-muted-foreground",
                      )}
                    >
                      {ok ? <CheckCircle2 className="size-4" /> : i + 1}
                    </span>
                    <span className="max-w-40 truncate">{f.name}</span>
                    {n > 0 && <span className="rounded-full bg-destructive px-1.5 text-xs text-white">{n}</span>}
                  </button>
                );
              })}
              {!readOnly && (
                <button
                  onClick={() => go(forms.length)}
                  aria-current={step === forms.length ? "step" : undefined}
                  className={cn(
                    "flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors",
                    step === forms.length ? "border-primary bg-primary text-primary-foreground" : "border-dashed bg-card hover:bg-muted",
                  )}
                >
                  <Send className="size-4" /> Check & submit
                </button>
              )}
            </nav>
            {!readOnly && <span className="ml-auto shrink-0 text-sm text-muted-foreground">{doneCount} of {forms.length} checked</span>}
          </aside>
        );
      })()}

      <div className="min-w-0 space-y-5">

      {step < forms.length && form ? (
        <div className="rounded-xl border p-5">
          <h2 className="mb-4 text-xl font-semibold">{form.name}</h2>
          <FormRenderer form={form} data={data} onChange={onChange} context={context} issues={issuesHere} lookups={entry.lookups} readOnly={readOnly} size="lg" />
        </div>
      ) : (
        <CheckPage
          entry={entry}
          forms={forms}
          data={data}
          lockVersion={lockRef}
          issues={submitIssues}
          onJump={jumpTo}
          onServerIssues={(is) => {
            setServerIssues(is);
            if (is[0]) jumpTo(is[0]);
          }}
          beforeSubmit={() => doSave()}
          onSubmitted={() => {
            dirtyRef.current = false;
            remove(backupKey(entry.id));
            toast.success("Logsheet submitted.");
            navigate("/fill");
          }}
        />
      )}

      <div className="sticky bottom-0 flex items-center justify-between gap-3 rounded-xl border bg-background/95 px-4 py-3 shadow-sm backdrop-blur">
        <Button size="lg" variant="outline" className="h-12 text-base" disabled={step === 0} onClick={() => go(step - 1)}>
          <ArrowLeft /> Back
        </Button>
        <span className="hidden text-sm text-muted-foreground sm:block">
          {step < forms.length ? `${form?.name ?? ""} · ${step + 1} of ${forms.length}` : "Check and submit"}
        </span>
        {step < forms.length - 1 ? (
          <Button size="lg" className="h-12 text-base" onClick={() => go(step + 1)}>
            Next: {forms[step + 1]?.name} <ArrowRight />
          </Button>
        ) : step === forms.length - 1 && !readOnly ? (
          <Button size="lg" className="h-12 text-base" onClick={() => go(forms.length)}>
            Check and submit <ArrowRight />
          </Button>
        ) : (
          <span />
        )}
      </div>
      </div>
      </div>
    </div>
  );
}

function SaveBadge({ state, savedAt, readOnly, onSave }: { state: SaveState; savedAt: string; readOnly: boolean; onSave: () => void }) {
  if (readOnly) return <Badge variant="success" className="text-sm">Submitted</Badge>;
  return (
    <div className="flex items-center gap-2 text-sm">
      {state === "saving" && <span className="flex items-center gap-1 text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Saving…</span>}
      {state === "saved" && <span className="text-muted-foreground">Draft saved {formatDateTime(savedAt)}</span>}
      {state === "dirty" && <span className="text-amber-700">Not saved yet</span>}
      {state === "offline" && <span className="text-amber-700">Offline</span>}
      <Button size="sm" variant="outline" onClick={onSave} disabled={state === "saved" || state === "saving"}>
        <Save /> Save
      </Button>
    </div>
  );
}
