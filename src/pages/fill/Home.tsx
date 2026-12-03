import { CheckCircle2, ChevronRight, CircleDashed, ClipboardList, FileEdit, Loader2, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import type { Me } from "@/api/hooks/auth";
import { useFillSetup, useOpenEntry, useToday, type TodayItem } from "@/api/hooks/fill";
import { ErrorBox } from "@/components/ErrorBox";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Dropdown } from "@/components/ui/dropdown";
import { errorMessage } from "@/lib/errors";
import { load, save } from "@/lib/storage";
import { formatDate, formatDateTime } from "@/lib/time";
import { cn } from "@/lib/utils";
import { TopBarPath } from "@/components/layout/TopBarPath";

type Choice = { machineId: number | null; shiftId: number | null; date: string };
const CHOICE_KEY = "logsheet.fill.choice";

const STATUS: Record<TodayItem["status"], { label: string; icon: typeof CheckCircle2; badge: "success" | "outline" | "secondary" | "default" }> = {
  reopened: { label: "Reopened", icon: RotateCcw, badge: "default" },
  draft: { label: "Draft", icon: FileEdit, badge: "secondary" },
  todo: { label: "To do", icon: CircleDashed, badge: "outline" },
  submitted: { label: "Submitted", icon: CheckCircle2, badge: "success" },
};

/** Operator home: pick machine, shift and date; see this shift's logsheets. */
export default function Home({ me }: { me: Me }) {
  const setup = useFillSetup();
  const navigate = useNavigate();
  const open = useOpenEntry();
  const [choice, setChoice] = useState<Choice>({ machineId: null, shiftId: null, date: "" });

  // Start from the remembered machine and the shift running now.
  useEffect(() => {
    if (!setup.data) return;
    const saved = load<{ machineId: number }>(CHOICE_KEY);
    const machines = setup.data.machines;
    const machineId = machines.some((m) => m.id === saved?.machineId) ? saved!.machineId : machines.length === 1 ? machines[0]!.id : null;
    setChoice({ machineId, shiftId: setup.data.current.shift_id, date: setup.data.current.date });
  }, [setup.data]);

  const today = useToday(choice.machineId, choice.shiftId, choice.date);
  const update = (patch: Partial<Choice>) => {
    const next = { ...choice, ...patch };
    setChoice(next);
    if (patch.machineId !== undefined) save(CHOICE_KEY, { machineId: next.machineId });
  };

  if (setup.isError) return <ErrorBox error={setup.error} onRetry={() => setup.refetch()} />;
  if (setup.isPending) return <p className="text-lg text-muted-foreground">Loading…</p>;
  const { machines, shifts, current } = setup.data;

  const start = (it: TodayItem) => {
    if (!choice.machineId || !choice.shiftId) return;
    open.mutate(
      { logsheet_id: it.logsheet_id, machine_id: choice.machineId, shift_id: choice.shiftId, date: choice.date },
      { onSuccess: (e) => navigate(`/fill/entries/${e.id}`), onError: (e) => toast.error(errorMessage(e)) },
    );
  };

  const machine = machines.find((m) => m.id === choice.machineId);
  const shift = shifts.find((s) => s.id === choice.shiftId);
  const ready = !!(choice.machineId && choice.shiftId && choice.date);
  const items = today.data ?? [];
  // The next thing to do: reopened first (the admin asked for a fix), then drafts, then new ones.
  const nextId = ["reopened", "draft", "todo"].map((s) => items.find((i) => i.status === s)).find(Boolean)?.logsheet_id;
  const done = items.filter((i) => i.status === "submitted").length;

  return (
    <div className="space-y-6">
      <TopBarPath
        title={`Hello, ${me.full_name || me.username}`}
        details="Choose your machine and shift, then fill in the logsheets."
        actions={
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            Date
            <input
              id="date"
              type="date"
              max={current.today}
              className="h-10 rounded-md border border-input bg-background px-3 text-base text-foreground shadow-sm"
              value={choice.date}
              onChange={(e) => update({ date: e.target.value })}
            />
          </label>
        }
      />

      <div className="flex flex-wrap items-stretch gap-x-8 gap-y-5 rounded-xl border bg-card p-5 shadow-sm">
        <div className="min-w-0 space-y-2">
          <Label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Machine</Label>
          {machines.length <= 8 ? (
            <div className="flex flex-wrap gap-2">
              {machines.map((m) => (
                <Choice key={m.id} active={choice.machineId === m.id} onClick={() => update({ machineId: m.id })} title={m.code} sub={m.name} />
              ))}
            </div>
          ) : (
            <Dropdown id="machine" className="h-12 text-base" value={choice.machineId ?? ""} onChange={(e) => update({ machineId: e.target.value ? Number(e.target.value) : null })}>
              <option value="">— Choose your machine —</option>
              {machines.map((m) => (
                <option key={m.id} value={m.id}>{m.code} – {m.name}</option>
              ))}
            </Dropdown>
          )}
        </div>
        <div className="hidden w-px bg-border md:block" />
        <div className="space-y-2">
          <Label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Shift</Label>
          <div className="flex flex-wrap gap-2">
            {shifts.map((s) => (
              <Choice
                key={s.id}
                active={choice.shiftId === s.id}
                onClick={() => update({ shiftId: s.id })}
                title={s.name}
                sub={`${s.start_time}–${s.end_time}${s.id === current.shift_id ? " · now" : ""}`}
              />
            ))}
          </div>
        </div>
      </div>

      {machines.length === 0 && <p className="text-lg">You have no machines yet. Ask the admin.</p>}
      {machines.length > 0 && !ready && (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed bg-card py-14 text-center text-muted-foreground">
          <ClipboardList className="size-10" />
          <p className="text-lg">Tap your machine above to see the logsheets for this shift.</p>
        </div>
      )}

      {ready && (
        <section className="overflow-hidden rounded-xl border bg-card shadow-sm">
          <ShiftHeader
            title={`${machine?.code ?? ""} · ${shift?.name ?? ""}`}
            sub={`${machine?.name ?? ""} · ${shift ? `${shift.start_time}–${shift.end_time}` : ""} · ${formatDate(choice.date)}`}
            done={done}
            total={items.length}
          />
          {today.isError && <div className="p-5"><ErrorBox error={today.error} onRetry={() => today.refetch()} /></div>}
          {today.isPending && <p className="p-5 text-muted-foreground">Loading…</p>}
          {today.data?.length === 0 && <p className="p-10 text-center text-muted-foreground">No live logsheets on this machine yet. Ask the admin.</p>}
          {items.length > 0 && (
            <ul className="divide-y">
              {items.map((it) => (
                <li key={it.logsheet_id}>
                  <LogsheetRow
                    it={it}
                    isNext={it.logsheet_id === nextId}
                    busy={open.isPending && open.variables?.logsheet_id === it.logsheet_id}
                    disabled={open.isPending}
                    onOpen={() => start(it)}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}

/** Top of the shift panel: which machine and shift, and how many logsheets are submitted. */
function ShiftHeader({ title, sub, done, total }: { title: string; sub: string; done: number; total: number }) {
  const all = total > 0 && done === total;
  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-4 border-b px-5 py-4", all && "bg-emerald-50")}>
      <div className="flex items-center gap-3">
        {all && <CheckCircle2 className="size-7 shrink-0 text-emerald-600" />}
        <div>
          <h2 className="text-lg font-semibold leading-tight">{title}</h2>
          <p className={cn("text-sm", all ? "text-emerald-800" : "text-muted-foreground")}>
            {all ? "All done for this shift. Thank you!" : sub}
          </p>
        </div>
      </div>
      {total > 0 && (
        <div className="flex items-center gap-3" aria-label="Progress">
          <span className={cn("text-sm font-medium tabular-nums", all ? "text-emerald-700" : "text-muted-foreground")}>
            {done} of {total} submitted
          </span>
          <div className="h-2 w-32 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${(done / total) * 100}%` }} />
          </div>
        </div>
      )}
    </div>
  );
}

const ACTION: Record<TodayItem["status"], string> = { reopened: "Fix and submit again", draft: "Continue", todo: "Start", submitted: "View" };
const ICON_TONE: Record<TodayItem["status"], string> = {
  reopened: "bg-amber-100 text-amber-700",
  draft: "bg-sky-100 text-sky-700",
  todo: "bg-muted text-muted-foreground",
  submitted: "bg-emerald-100 text-emerald-700",
};

/** One logsheet of the shift as a row: what it is, where it stands, and one clear button. */
function LogsheetRow({ it, isNext, busy, disabled, onOpen }: { it: TodayItem; isNext: boolean; busy: boolean; disabled: boolean; onOpen: () => void }) {
  const st = STATUS[it.status];
  return (
    <div className={cn("relative flex flex-wrap items-center gap-4 px-5 py-4", isNext && "bg-primary/[0.03]", it.status === "reopened" && "bg-amber-50/60")}>
      {isNext && <span className="absolute inset-y-0 left-0 w-1 bg-primary" />}
      <div className={cn("flex size-11 shrink-0 items-center justify-center rounded-full", ICON_TONE[it.status])}>
        <st.icon className="size-5" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-lg font-semibold leading-tight">{it.name}</span>
          <Badge variant={st.badge}>{st.label}</Badge>
          {isNext && <span className="text-xs font-medium text-primary">Next to do</span>}
        </div>
        <div className="text-sm text-muted-foreground">
          {it.code} · Rev {it.rev} · {it.updated_at ? `Last saved ${formatDateTime(it.updated_at)}` : "Not started yet"}
        </div>
        {it.status === "reopened" && (
          <p className="mt-2 rounded-md bg-amber-100 px-2.5 py-1.5 text-sm text-amber-900">Admin asked for a change: {it.reopen_reason}</p>
        )}
      </div>
      <Button size="lg" variant={isNext ? "default" : "outline"} className="h-11 min-w-36 justify-between text-base" disabled={disabled} onClick={onOpen}>
        {ACTION[it.status]}
        {busy ? <Loader2 className="animate-spin" /> : <ChevronRight />}
      </Button>
    </div>
  );
}

/** A big tap target for one choice (machine or shift). */
function Choice({ active, onClick, title, sub }: { active: boolean; onClick: () => void; title: string; sub?: string }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "min-h-14 min-w-32 rounded-lg border px-4 py-2 text-left transition-colors",
        active ? "border-primary bg-primary text-primary-foreground shadow-sm" : "bg-background hover:border-foreground/30 hover:bg-muted/50",
      )}
    >
      <div className="text-lg font-semibold leading-tight">{title}</div>
      {sub && <div className={cn("text-xs", active ? "text-primary-foreground/80" : "text-muted-foreground")}>{sub}</div>}
    </button>
  );
}
