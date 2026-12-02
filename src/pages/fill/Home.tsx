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
import { NativeSelect } from "@/components/ui/native-select";
import { errorMessage } from "@/lib/errors";
import { load, save } from "@/lib/storage";
import { formatDate, formatDateTime } from "@/lib/time";
import { cn } from "@/lib/utils";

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
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold">Hello, {me.full_name || me.username}</h1>
          <p className="text-base text-muted-foreground">Choose your machine and shift, then fill in the logsheets.</p>
        </div>
        <div className="space-y-1">
          <Label htmlFor="date" className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Date</Label>
          <input
            id="date"
            type="date"
            max={current.today}
            className="block h-12 rounded-lg border border-input bg-background px-3 text-base shadow-sm"
            value={choice.date}
            onChange={(e) => update({ date: e.target.value })}
          />
        </div>
      </div>

      <div className="grid gap-5 rounded-2xl border bg-card p-5 shadow-sm md:grid-cols-[1fr_auto] md:gap-10">
        <div className="space-y-2">
          <Label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Machine</Label>
          {machines.length <= 8 ? (
            <div className="flex flex-wrap gap-2">
              {machines.map((m) => (
                <Choice key={m.id} active={choice.machineId === m.id} onClick={() => update({ machineId: m.id })} title={m.code} sub={m.name} />
              ))}
            </div>
          ) : (
            <NativeSelect id="machine" className="h-12 text-base" value={choice.machineId ?? ""} onChange={(e) => update({ machineId: e.target.value ? Number(e.target.value) : null })}>
              <option value="">— Choose your machine —</option>
              {machines.map((m) => (
                <option key={m.id} value={m.id}>{m.code} – {m.name}</option>
              ))}
            </NativeSelect>
          )}
        </div>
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
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed py-14 text-center text-muted-foreground">
          <ClipboardList className="size-10" />
          <p className="text-lg">Tap your machine above to see the logsheets for this shift.</p>
        </div>
      )}

      {ready && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-semibold">
              {machine?.code} <span className="font-normal text-muted-foreground">· {shift?.name} · {formatDate(choice.date)}</span>
            </h2>
            {items.length > 0 && (
              <div className="flex items-center gap-3" aria-label="Progress">
                <div className="h-2.5 w-40 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${(done / items.length) * 100}%` }} />
                </div>
                <span className={cn("text-sm font-medium", done === items.length ? "text-emerald-700" : "text-muted-foreground")}>
                  {done === items.length ? "All submitted" : `${done} of ${items.length} submitted`}
                </span>
              </div>
            )}
          </div>

          {today.isError && <ErrorBox error={today.error} onRetry={() => today.refetch()} />}
          {today.isPending && <p className="text-muted-foreground">Loading…</p>}
          {today.data?.length === 0 && <p className="rounded-xl border border-dashed p-8 text-center text-muted-foreground">No live logsheets on this machine yet. Ask the admin.</p>}
          {items.length > 0 && done === items.length && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-emerald-900">
              <CheckCircle2 className="size-5" /> All done for this shift. Thank you!
            </div>
          )}

          <ul className="grid gap-4 md:grid-cols-2">
            {items.map((it) => (
              <li key={it.logsheet_id}>
                <LogsheetCard it={it} isNext={it.logsheet_id === nextId} busy={open.isPending && open.variables?.logsheet_id === it.logsheet_id} disabled={open.isPending} onOpen={() => start(it)} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

const ACTION: Record<TodayItem["status"], string> = { reopened: "Fix and submit again", draft: "Continue", todo: "Start", submitted: "View" };
const STRIPE: Record<TodayItem["status"], string> = {
  reopened: "bg-amber-400",
  draft: "bg-sky-400",
  todo: "bg-zinc-300",
  submitted: "bg-emerald-500",
};

/** One logsheet of the shift: what it is, where it stands, and one clear button. */
function LogsheetCard({ it, isNext, busy, disabled, onOpen }: { it: TodayItem; isNext: boolean; busy: boolean; disabled: boolean; onOpen: () => void }) {
  const st = STATUS[it.status];
  return (
    <div className={cn("relative flex h-full flex-col overflow-hidden rounded-2xl border bg-card shadow-sm", isNext && "ring-2 ring-primary", it.status === "reopened" && "bg-amber-50")}>
      <div className={cn("h-1.5", STRIPE[it.status])} />
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <st.icon className={cn("mt-0.5 size-6 shrink-0", it.status === "submitted" ? "text-emerald-600" : "text-muted-foreground")} />
            <div>
              <div className="text-xl font-semibold leading-tight">{it.name}</div>
              <div className="text-sm text-muted-foreground">{it.code} · Rev {it.rev}</div>
            </div>
          </div>
          <Badge variant={st.badge} className="shrink-0 text-sm">{st.label}</Badge>
        </div>
        {it.status === "reopened" && (
          <p className="rounded-lg bg-amber-100 p-2 text-sm text-amber-900">Admin asked for a change: {it.reopen_reason}</p>
        )}
        <p className="text-sm text-muted-foreground">
          {it.updated_at ? `Last saved ${formatDateTime(it.updated_at)}` : "Not started yet"}
        </p>
        <Button
          size="lg"
          variant={isNext ? "default" : "outline"}
          className="mt-auto h-12 justify-between text-base"
          disabled={disabled}
          onClick={onOpen}
        >
          {ACTION[it.status]}
          {busy ? <Loader2 className="animate-spin" /> : <ChevronRight />}
        </Button>
      </div>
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
        "min-h-14 min-w-32 rounded-xl border-2 px-4 py-2 text-left shadow-sm transition-colors",
        active ? "border-primary bg-primary text-primary-foreground" : "bg-background hover:bg-muted",
      )}
    >
      <div className="text-lg font-semibold leading-tight">{title}</div>
      {sub && <div className={cn("text-xs", active ? "text-primary-foreground/80" : "text-muted-foreground")}>{sub}</div>}
    </button>
  );
}
