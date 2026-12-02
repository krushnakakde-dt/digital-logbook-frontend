import { ArrowLeft, Ban, Download, History, Loader2, RotateCcw } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import { downloadEntry } from "@/api/hooks/reports";
import { useAdminEntry, useEntryLog, useReopenEntry, useVoidEntry, type LogItem } from "@/api/hooks/entries";
import { ErrorBox } from "@/components/ErrorBox";
import { FormRenderer } from "@/components/FormRenderer";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { toEngineForm } from "@/lib/defs";
import type { Context, Data, Form } from "@/lib/engine";
import { ApiError, errorMessage } from "@/lib/errors";
import { formatDate, formatDateTime } from "@/lib/time";

/** Admin: one entry, read-only, with its change log. Reopen or void from here. */
export default function EntryView() {
  const id = Number(useParams().id);
  const q = useAdminEntry(id);
  const log = useEntryLog(id);
  const [action, setAction] = useState<"reopen" | "void" | null>(null);
  const forms = useMemo(() => (q.data?.forms ?? []).map(toEngineForm), [q.data?.forms]);

  if (q.isError) return <ErrorBox error={q.error} onRetry={() => q.refetch()} />;
  if (q.isPending) return <p className="text-muted-foreground">Loading…</p>;
  const e = q.data;
  const shownStatus = e.status === "draft" && e.reopen_reason ? "reopened" : e.status;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link to="/admin/entries" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-4" /> Entries
          </Link>
          <div className="mt-1 flex items-center gap-3">
            <h1 className="text-2xl font-semibold">{e.logsheet_name}</h1>
            <StatusBadge status={shownStatus} className="text-sm" />
          </div>
          <p className="text-sm text-muted-foreground">
            {e.logsheet_code} · Rev {e.rev} · {e.machine_code} · {e.shift_name} · {formatDate(e.entry_date)}
          </p>
          <p className="text-sm text-muted-foreground">
            Started by {e.created_by_name} · {formatDateTime(e.created_at)}
            {e.submitted_at && ` · Submitted by ${e.submitted_by_name} · ${formatDateTime(e.submitted_at)}`}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => downloadEntry(id).catch((err) => toast.error(errorMessage(err)))}><Download /> Excel</Button>
          {e.status === "submitted" && (
            <Button variant="outline" onClick={() => setAction("reopen")}><RotateCcw /> Reopen</Button>
          )}
          {e.status !== "void" && (
            <Button variant="outline" className="text-destructive hover:text-destructive" onClick={() => setAction("void")}><Ban /> Void</Button>
          )}
        </div>
      </div>

      {e.reopen_reason && e.status === "draft" && (
        <div className="rounded-lg border border-amber-400 bg-amber-50 p-3 text-amber-900">Reopened: {e.reopen_reason}. Waiting for the operator to submit again.</div>
      )}
      {e.status === "void" && <div className="rounded-lg border bg-muted p-3">Void: {e.void_reason}</div>}

      <div className="grid grid-cols-1 gap-5 2xl:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-5">
          {forms.map((f) => (
            <ReadOnlyForm key={f.code} form={f} data={e.data as Data} context={e.context as Context} lookups={e.lookups} />
          ))}
        </div>
        <aside className="space-y-3">
          <h2 className="flex items-center gap-2 font-semibold"><History className="size-4" /> Change log</h2>
          {log.isError ? (
            <ErrorBox error={log.error} onRetry={() => log.refetch()} />
          ) : log.isPending ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : (
            <ol className="space-y-2">
              {log.data.map((it) => (
                <LogLine key={it.id} it={it} forms={forms} />
              ))}
            </ol>
          )}
        </aside>
      </div>

      <ReasonDialog entryId={e.id} action={action} onClose={() => setAction(null)} />
    </div>
  );
}

function ReadOnlyForm({ form, data, context, lookups }: { form: Form; data: Data; context: Context; lookups: Record<string, { code: string; label: string }[]> }) {
  return (
    <section className="rounded-xl border p-5">
      <h2 className="mb-4 text-lg font-semibold">
        <span className="mr-2 font-mono text-sm text-muted-foreground">{form.code}</span>
        {form.name}
      </h2>
      <FormRenderer form={form} data={data} onChange={() => {}} context={context} issues={[]} lookups={lookups} readOnly />
    </section>
  );
}

const ACTION_LABEL: Record<string, string> = { create: "Started", save: "Saved", submit: "Submitted", reopen: "Reopened", void: "Voided" };

/** Turns a data path (F02.rows.0.weight) into words (Production Details · row 1 · Net Weight). */
function pathLabel(path: string, forms: Form[]) {
  const p = path.split(".");
  const f = forms.find((x) => x.code === p[0]);
  if (!f) return path;
  const key = p[p.length - 1];
  const field = f.fields.find((x) => x.key === key)?.label ?? key;
  let row = "";
  if (p[1] === "rows" && p[2] !== undefined) {
    row = /^\d+$/.test(p[2]) ? `row ${Number(p[2]) + 1}` : (f.matrix_rows?.find((r) => r.key === p[2])?.label ?? p[2]);
  }
  return [f.name, row, field].filter(Boolean).join(" · ");
}

function show(v: unknown) {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "object") return "signed";
  return String(v);
}

function LogLine({ it, forms }: { it: LogItem; forms: Form[] }) {
  const [open, setOpen] = useState(false);
  return (
    <li className="rounded-lg border p-3 text-sm">
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium">{ACTION_LABEL[it.action] ?? it.action}</span>
        <span className="text-xs text-muted-foreground">{formatDateTime(it.at)}</span>
      </div>
      <div className="text-muted-foreground">{it.user_name}</div>
      {it.reason && <div className="mt-1">Reason: {it.reason}</div>}
      {it.changes.length > 0 && (
        <button className="mt-1 text-xs text-primary hover:underline" onClick={() => setOpen(!open)}>
          {open ? "Hide" : "Show"} {it.changes.length} change{it.changes.length > 1 ? "s" : ""}
        </button>
      )}
      {open && (
        <ul className="mt-2 space-y-1 border-t pt-2 text-xs">
          {it.changes.map((c, i) => (
            <li key={i}>
              <div className="text-muted-foreground">{pathLabel(c.path, forms)}</div>
              <div>
                <span className="line-through opacity-60">{show(c.old)}</span> → <b>{show(c.new)}</b>
              </div>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

function ReasonDialog({ entryId, action, onClose }: { entryId: number; action: "reopen" | "void" | null; onClose: () => void }) {
  return (
    <Dialog open={!!action} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">{action && <ReasonForm key={action} entryId={entryId} action={action} onDone={onClose} />}</DialogContent>
    </Dialog>
  );
}

function ReasonForm({ entryId, action, onDone }: { entryId: number; action: "reopen" | "void"; onDone: () => void }) {
  const reopen = useReopenEntry(entryId);
  const voidE = useVoidEntry(entryId);
  const m = action === "reopen" ? reopen : voidE;
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    setError(null);
    m.mutate(reason, {
      onSuccess: () => {
        toast.success(action === "reopen" ? "Entry reopened. The operator can fix it now." : "Entry voided.");
        onDone();
      },
      onError: (err) => setError(err instanceof ApiError && err.fieldErrors[0] ? err.fieldErrors[0].message : errorMessage(err)),
    });
  };
  return (
    <form onSubmit={submit} className="space-y-4">
      <DialogHeader>
        <DialogTitle>{action === "reopen" ? "Reopen entry" : "Void entry"}</DialogTitle>
        <DialogDescription>
          {action === "reopen"
            ? "It goes back to draft. The operator sees your reason, fixes the values and submits again."
            : "Use this for a wrong or duplicate entry. It is kept but marked void, and the slot is free to fill again."}
        </DialogDescription>
      </DialogHeader>
      <div className="space-y-2">
        <Label htmlFor="reason">Reason</Label>
        <textarea
          id="reason"
          autoFocus
          rows={3}
          className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>Cancel</Button>
        <Button type="submit" variant={action === "void" ? "destructive" : "default"} disabled={!reason.trim() || m.isPending}>
          {m.isPending && <Loader2 className="animate-spin" />} {action === "reopen" ? "Reopen" : "Void"}
        </Button>
      </DialogFooter>
    </form>
  );
}
