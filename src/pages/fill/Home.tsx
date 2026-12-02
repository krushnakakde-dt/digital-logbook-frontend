import { CheckCircle2, ChevronRight, CircleDashed, FileEdit, Loader2, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import type { Me } from "@/api/hooks/auth";
import { useFillSetup, useOpenEntry, useToday, type TodayItem } from "@/api/hooks/fill";
import { ErrorBox } from "@/components/ErrorBox";
import { Badge } from "@/components/ui/badge";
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

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Hello, {me.full_name || me.username}</h1>

      <div className="grid grid-cols-3 gap-4 rounded-xl border bg-muted/30 p-4">
        <div className="space-y-2">
          <Label htmlFor="machine" className="text-base">Machine</Label>
          <NativeSelect id="machine" className="h-12 text-base" value={choice.machineId ?? ""} onChange={(e) => update({ machineId: e.target.value ? Number(e.target.value) : null })}>
            <option value="">— Choose your machine —</option>
            {machines.map((m) => (
              <option key={m.id} value={m.id}>{m.code} – {m.name}</option>
            ))}
          </NativeSelect>
        </div>
        <div className="space-y-2">
          <Label htmlFor="shift" className="text-base">Shift</Label>
          <NativeSelect id="shift" className="h-12 text-base" value={choice.shiftId ?? ""} onChange={(e) => update({ shiftId: e.target.value ? Number(e.target.value) : null })}>
            <option value="">— Choose —</option>
            {shifts.map((s) => (
              <option key={s.id} value={s.id}>{s.name} ({s.start_time}–{s.end_time})</option>
            ))}
          </NativeSelect>
        </div>
        <div className="space-y-2">
          <Label htmlFor="date" className="text-base">Date</Label>
          <input
            id="date"
            type="date"
            max={current.today}
            className="h-12 w-full rounded-md border border-input bg-background px-3 text-base shadow-sm"
            value={choice.date}
            onChange={(e) => update({ date: e.target.value })}
          />
        </div>
      </div>

      {machines.length === 0 && <p className="text-lg">You have no machines yet. Ask the admin.</p>}

      {choice.machineId && choice.shiftId && choice.date && (
        <div className="space-y-3">
          <h2 className="text-lg font-semibold">
            Logsheets for {machines.find((m) => m.id === choice.machineId)?.code} · {shifts.find((s) => s.id === choice.shiftId)?.name} · {formatDate(choice.date)}
          </h2>
          {today.isError && <ErrorBox error={today.error} onRetry={() => today.refetch()} />}
          {today.isPending && <p className="text-muted-foreground">Loading…</p>}
          {today.data?.length === 0 && <p className="rounded-lg border border-dashed p-6 text-center text-muted-foreground">No live logsheets on this machine yet.</p>}
          <ul className="space-y-2">
            {today.data?.map((it) => {
              const st = STATUS[it.status];
              const busy = open.isPending && open.variables?.logsheet_id === it.logsheet_id;
              return (
                <li key={it.logsheet_id}>
                  <button
                    onClick={() => start(it)}
                    disabled={open.isPending}
                    className={cn(
                      "flex w-full items-center gap-4 rounded-xl border p-4 text-left transition-colors hover:bg-muted/60",
                      it.status === "reopened" && "border-amber-400 bg-amber-50",
                    )}
                  >
                    <st.icon className={cn("size-6 shrink-0", it.status === "submitted" ? "text-emerald-600" : "text-muted-foreground")} />
                    <div className="flex-1">
                      <div className="text-lg font-medium">{it.name}</div>
                      <div className="text-sm text-muted-foreground">
                        {it.code} · Rev {it.rev}
                        {it.updated_at && ` · last saved ${formatDateTime(it.updated_at)}`}
                      </div>
                      {it.status === "reopened" && <div className="mt-1 text-sm text-amber-800">Reopened by admin: {it.reopen_reason}</div>}
                    </div>
                    <Badge variant={st.badge} className="text-sm">{st.label}</Badge>
                    {busy ? <Loader2 className="size-5 animate-spin" /> : <ChevronRight className="size-5 text-muted-foreground" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
