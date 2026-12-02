import { AlertTriangle, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { Me } from "@/api/hooks/auth";
import { useOverview } from "@/api/hooks/entries";
import { usePlants } from "@/api/hooks/masters";
import { ErrorBox } from "@/components/ErrorBox";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { load, save } from "@/lib/storage";
import { formatDate, plantDate } from "@/lib/time";
import { cn } from "@/lib/utils";

const PLANT_KEY = "logsheet.overview.plant";
const ORDER = ["missing", "reopened", "draft", "todo", "submitted"] as const;

/** Admin home: machine × shift grid for a date, plus setup warnings. */
export default function Overview({ me }: { me: Me }) {
  const plants = usePlants();
  const [plantId, setPlantId] = useState<number | null>(null);
  const [date, setDate] = useState(plantDate());

  useEffect(() => {
    if (!plants.data || plantId) return;
    const saved = load<number>(PLANT_KEY);
    const pick = plants.data.find((p) => p.id === saved) ?? plants.data.find((p) => p.code === "LDC") ?? plants.data[0];
    if (pick) setPlantId(pick.id);
  }, [plants.data, plantId]);

  const q = useOverview(plantId, date);
  const ov = q.data;
  const total = ov ? Object.values(ov.counts).reduce((a, b) => a + b, 0) : 0;
  const done = ov?.counts.submitted ?? 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Overview</h1>
          <p className="text-sm text-muted-foreground">Welcome, {me.full_name || me.username}. Logsheets per machine and shift for {formatDate(date)}. The page refreshes by itself every minute.</p>
        </div>
        <div className="flex items-center gap-2">
          <NativeSelect
            className="w-56"
            value={plantId ?? ""}
            onChange={(e) => {
              const id = Number(e.target.value);
              setPlantId(id);
              save(PLANT_KEY, id);
            }}
          >
            {plants.data?.map((p) => (
              <option key={p.id} value={p.id}>{p.code} – {p.name}</option>
            ))}
          </NativeSelect>
          <input type="date" max={plantDate()} className="h-9 rounded-md border border-input bg-background px-2 text-sm" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
          <Button size="icon" variant="outline" title="Refresh" onClick={() => q.refetch()}><RefreshCw /></Button>
        </div>
      </div>

      {plants.isError && <ErrorBox error={plants.error} onRetry={() => plants.refetch()} />}
      {q.isError && <ErrorBox error={q.error} onRetry={() => q.refetch()} />}
      {q.isPending && plantId && <p className="text-muted-foreground">Loading…</p>}

      {ov && (
        <>
          <div className="flex flex-wrap gap-2">
            {ORDER.map((s) => {
              const box = "flex items-center gap-2 rounded-lg border px-3 py-2 text-sm";
              const inner = (
                <>
                  <StatusBadge status={s} />
                  <span className="text-lg font-semibold">{ov.counts[s] ?? 0}</span>
                </>
              );
              // Missing and to-do have no entry to open, so they are plain boxes.
              return s === "missing" || s === "todo" ? (
                <div key={s} className={box}>{inner}</div>
              ) : (
                <Link key={s} to={`/admin/entries?plant_id=${ov.plant_id}&date_from=${ov.date}&date_to=${ov.date}&status=${s}`} className={cn(box, "hover:bg-muted")}>
                  {inner}
                </Link>
              );
            })}
          </div>
          {total > 0 && (
            <div className="space-y-1.5" aria-label="Progress of the day">
              <div className="flex items-baseline justify-between text-sm">
                <span><b>{done}</b> of {total} logsheets submitted</span>
                <span className="text-muted-foreground">{Math.round((done / total) * 100)}%</span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${(done / total) * 100}%` }} />
              </div>
              {(ov.counts.missing ?? 0) > 0 && (
                <p className="text-sm text-red-700">{ov.counts.missing} logsheet{ov.counts.missing === 1 ? " was" : "s were"} not filled in a shift that is over. Look for the red “Missing” tags below.</p>
              )}
            </div>
          )}

          {ov.rows.length === 0 ? (
            <p className="rounded-lg border border-dashed p-6 text-center text-muted-foreground">This plant has no machines yet. Add them in pgAdmin.</p>
          ) : (
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="px-3 py-2 text-left font-medium">Machine</th>
                    {ov.shifts.map((s) => (
                      <th key={s.id} className="px-3 py-2 text-left font-medium">
                        {s.name} <span className="font-normal text-muted-foreground">{s.start_time}–{s.end_time}</span>
                        {s.ended && <span className="ml-1 text-xs font-normal text-muted-foreground">(over)</span>}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {ov.rows.map((r) => (
                    <tr key={r.machine_id} className="border-t align-top">
                      <td className="px-3 py-2">
                        <div className="font-medium">{r.code}</div>
                        <div className="text-xs text-muted-foreground">{r.name}</div>
                      </td>
                      {r.cells.map((c) => (
                        <td key={c.shift_id} className="px-3 py-2">
                          {c.items.length === 0 ? (
                            <span className="text-xs text-muted-foreground">No logsheet</span>
                          ) : (
                            <ul className="space-y-1">
                              {c.items.map((it) => (
                                <li key={it.logsheet_id} className="flex items-center gap-2">
                                  <StatusBadge status={it.status} />
                                  {it.entry_id ? (
                                    <Link to={`/admin/entries/${it.entry_id}`} className="text-primary hover:underline">{it.code}</Link>
                                  ) : (
                                    <span className={cn(it.status === "missing" && "text-red-700")}>{it.code}</span>
                                  )}
                                </li>
                              ))}
                            </ul>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {ov.warnings.length > 0 && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm">
              <div className="mb-2 flex items-center gap-2 font-medium text-amber-900">
                <AlertTriangle className="size-4" /> Setup warnings ({ov.warnings.length})
              </div>
              <ul className="space-y-1 text-amber-900">
                {ov.warnings.map((w, i) => (
                  <li key={i}>
                    {w.logsheet_id ? <Link to={`/admin/logsheets/${w.logsheet_id}`} className="hover:underline">{w.message}</Link> : w.message}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  );
}
