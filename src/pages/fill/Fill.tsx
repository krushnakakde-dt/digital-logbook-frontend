import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, CloudOff, Loader2, Lock, Save } from "lucide-react";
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
import { formatDate, formatDateTime } from "@/lib/time";
import { cn } from "@/lib/utils";
import { CheckPage } from "./CheckPage";

const AUTOSAVE_MS = 30_000;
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

  // Save every 30 s while typing; retry every 10 s when the connection is lost.
  useEffect(() => {
    if (readOnly) return;
    const t = setInterval(() => {
      if (dirtyRef.current && state !== "stale") void doSave();
    }, state === "offline" ? RETRY_MS : AUTOSAVE_MS);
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
    setStep(to);
    window.scrollTo({ top: 0 });
  };

  const jumpTo = (issue: Issue) => {
    const i = forms.findIndex((f) => f.code === issue.form);
    if (i < 0) return;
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
      {/* Who, what, where — filled by the app. */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link to="/fill" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-4" /> Home
          </Link>
          <h1 className="text-2xl font-semibold">{entry.logsheet_name}</h1>
          <p className="text-base text-muted-foreground">
            {entry.machine_code} · {entry.shift_name} · {formatDate(entry.entry_date)} · Rev {entry.rev}
          </p>
        </div>
        <SaveBadge state={state} savedAt={savedAt} readOnly={readOnly} onSave={() => void doSave()} />
      </div>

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

      {/* Steps */}
      <nav className="flex flex-wrap gap-2">
        {forms.map((f, i) => (
          <button
            key={f.code}
            onClick={() => go(i)}
            className={cn("rounded-full border px-3 py-1.5 text-sm", i === step ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted")}
          >
            {i + 1}. {f.name}
            {countFor(f.code) > 0 && <span className="ml-1.5 rounded-full bg-destructive px-1.5 text-xs text-white">{countFor(f.code)}</span>}
          </button>
        ))}
        {!readOnly && (
          <button
            onClick={() => go(forms.length)}
            className={cn("rounded-full border px-3 py-1.5 text-sm", step === forms.length ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted")}
          >
            <CheckCircle2 className="mr-1 inline size-4" /> Check & submit
          </button>
        )}
      </nav>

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

      <div className="flex justify-between">
        <Button size="lg" variant="outline" disabled={step === 0} onClick={() => go(step - 1)}>
          <ArrowLeft /> Back
        </Button>
        {step < forms.length - 1 || (readOnly && step < forms.length - 1) ? (
          <Button size="lg" onClick={() => go(step + 1)}>
            Next <ArrowRight />
          </Button>
        ) : step === forms.length - 1 && !readOnly ? (
          <Button size="lg" onClick={() => go(forms.length)}>
            Check <ArrowRight />
          </Button>
        ) : (
          <span />
        )}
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
