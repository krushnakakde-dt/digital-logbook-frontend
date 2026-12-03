import { AlertTriangle, CheckCircle2, Loader2, Send } from "lucide-react";
import { useState, type MutableRefObject } from "react";
import { useSubmitEntry, type EntryDetail } from "@/api/hooks/fill";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Data, Form, Issue } from "@/lib/engine";
import { ApiError, errorMessage } from "@/lib/errors";

type Props = {
  entry: EntryDetail;
  forms: Form[];
  data: Data;
  lockVersion: MutableRefObject<number>;
  issues: Issue[];
  onJump: (i: Issue) => void;
  onServerIssues: (i: Issue[]) => void;
  beforeSubmit: () => Promise<boolean>;
  onSubmitted: () => void;
};

/** Lists every problem (click to jump). Submit is blocked while any remain. */
export function CheckPage({ entry, forms, data, lockVersion, issues, onJump, onServerIssues, beforeSubmit, onSubmitted }: Props) {
  const [open, setOpen] = useState(false);
  const label = (i: Issue) => {
    const f = forms.find((x) => x.code === i.form);
    const fl = f?.fields.find((x) => x.key === i.field);
    const row = i.row === undefined ? "" : f?.matrix_rows?.find((r) => r.key === i.row)?.label ?? `row ${Number(i.row) + 1}`;
    return { form: f?.name ?? i.form, field: fl?.label ?? i.field, row };
  };

  return (
    <div className="space-y-4 rounded-xl border p-5">
      <h2 className="text-lg font-semibold">Check & submit</h2>
      {issues.length === 0 ? (
        <div className="flex items-center gap-3 rounded-lg bg-emerald-50 p-4 text-emerald-900">
          <CheckCircle2 className="size-6" /> Everything looks right. You can submit.
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex items-center gap-2 font-medium text-destructive">
            <AlertTriangle className="size-5" /> Fix {issues.length} problem{issues.length > 1 ? "s" : ""} before you submit. Click one to go there.
          </div>
          <ul className="divide-y rounded-lg border">
            {issues.map((i, n) => {
              const l = label(i);
              return (
                <li key={n}>
                  <button className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm hover:bg-muted" onClick={() => onJump(i)}>
                    <span className="w-48 shrink-0 text-muted-foreground">{l.form}</span>
                    <span className="flex-1">
                      <b>{l.field}</b>
                      {l.row && <span className="text-muted-foreground"> · {l.row}</span>}
                    </span>
                    <span className="text-destructive">{i.message}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <Button size="lg" disabled={issues.length > 0} onClick={() => setOpen(true)}>
        <Send /> Submit logsheet
      </Button>
      <SubmitDialog
        open={open}
        onOpenChange={setOpen}
        entry={entry}
        data={data}
        lockVersion={lockVersion}
        beforeSubmit={beforeSubmit}
        onServerIssues={(is) => {
          setOpen(false);
          onServerIssues(is);
        }}
        onSubmitted={onSubmitted}
      />
    </div>
  );
}

function SubmitDialog({
  open, onOpenChange, entry, data, lockVersion, beforeSubmit, onServerIssues, onSubmitted,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  entry: EntryDetail;
  data: Data;
  lockVersion: MutableRefObject<number>;
  beforeSubmit: () => Promise<boolean>;
  onServerIssues: (i: Issue[]) => void;
  onSubmitted: () => void;
}) {
  const submit = useSubmitEntry(entry.id);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const go = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    await beforeSubmit(); // bring lock_version up to date first
    submit.mutate(
      { data, lock_version: lockVersion.current, password },
      {
        onSuccess: () => {
          setPassword("");
          onOpenChange(false);
          onSubmitted();
        },
        onError: (err) => {
          if (err instanceof ApiError && err.status === 422) {
            const pw = err.fieldErrors.find((f) => f.field === "password");
            if (pw) return setError(pw.message);
            onServerIssues(
              err.fieldErrors.map((f) => {
                const parts = f.field.split(".");
                const isRow = parts[1] === "rows";
                return { path: f.field, form: parts[0] ?? "", field: parts[parts.length - 1] ?? "", row: isRow ? parts[2] : undefined, message: f.message };
              }),
            );
            return;
          }
          setError(errorMessage(err));
        },
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <form onSubmit={go} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Submit logsheet</DialogTitle>
            <DialogDescription>Enter your password to sign. After this the logsheet is locked.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="submit-password">Your password</Label>
            <Input id="submit-password" type="password" autoFocus autoComplete="current-password" className="h-11" value={password} onChange={(e) => setPassword(e.target.value)} />
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={!password || submit.isPending}>
              {submit.isPending && <Loader2 className="animate-spin" />} Sign and submit
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
