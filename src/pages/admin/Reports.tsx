import { Download, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Bar, BarChart, CartesianGrid, ComposedChart, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useMachines, usePlants } from "@/api/hooks/masters";
import { downloadReport, useReport, type Report, type ReportName } from "@/api/hooks/reports";
import { ErrorBox } from "@/components/ErrorBox";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dropdown } from "@/components/ui/dropdown";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { errorMessage } from "@/lib/errors";
import { plantDate } from "@/lib/time";
import { TopBarPath } from "@/components/layout/TopBarPath";

const TABS: { name: ReportName; label: string; groups?: { v: string; l: string }[] }[] = [
  {
    name: "production",
    label: "Production",
    groups: [
      { v: "machine", l: "Machine" },
      { v: "process", l: "Process" },
      { v: "shift", l: "Shift" },
      { v: "operator", l: "Operator" },
      { v: "size", l: "Size" },
      { v: "day", l: "Day" },
    ],
  },
  {
    name: "downtime",
    label: "Downtime",
    groups: [
      { v: "reason", l: "Reason (Pareto)" },
      { v: "machine", l: "Machine" },
      { v: "shift", l: "Shift" },
      { v: "day", l: "Day (trend)" },
    ],
  },
  {
    name: "scrap",
    label: "Scrap",
    groups: [
      { v: "type", l: "Scrap type" },
      { v: "machine", l: "Machine" },
      { v: "shift", l: "Shift" },
      { v: "day", l: "Day" },
    ],
  },
  { name: "compliance", label: "Compliance" },
  { name: "readings", label: "Parameter trends" },
];

const COLORS = ["#2563eb", "#dc2626", "#16a34a", "#d97706"];

function shiftDays(day: string, n: number) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function num(v: unknown) {
  return typeof v === "number" ? Math.round(v * 100) / 100 : v;
}

function Chart({ rep }: { rep: Report }) {
  const c = rep.chart;
  if (!c || rep.rows.length === 0) return null;
  const rows = rep.rows;
  const label = (k: string) => rep.columns.find((x) => x.key === k)?.label ?? k;
  return (
    <div className="h-72 rounded-lg border p-3">
      <ResponsiveContainer width="100%" height="100%">
        {c.kind === "line" ? (
          <LineChart data={rows}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey={c.x} tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} domain={["auto", "auto"]} />
            <Tooltip />
            <Legend />
            <Line type="monotone" dataKey="value" name={label("value")} stroke={COLORS[0]} dot />
            <Line type="stepAfter" dataKey="min" name={label("min")} stroke={COLORS[1]} strokeDasharray="5 4" dot={false} connectNulls />
            <Line type="stepAfter" dataKey="max" name={label("max")} stroke={COLORS[1]} strokeDasharray="5 4" dot={false} connectNulls />
          </LineChart>
        ) : c.kind === "pareto" ? (
          <ComposedChart data={rows}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey={c.x} tick={{ fontSize: 11 }} />
            <YAxis yAxisId="l" tick={{ fontSize: 11 }} />
            <YAxis yAxisId="r" orientation="right" domain={[0, 100]} unit="%" tick={{ fontSize: 11 }} />
            <Tooltip />
            <Legend />
            <Bar yAxisId="l" dataKey={c.y[0] ?? ""} name={label(c.y[0] ?? "")} fill={COLORS[0]} />
            <Line yAxisId="r" type="monotone" dataKey={c.y[1] ?? ""} name={label(c.y[1] ?? "")} stroke={COLORS[3]} />
          </ComposedChart>
        ) : (
          <BarChart data={rows}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey={c.x} tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip />
            {c.y.length > 1 && <Legend />}
            {c.y.map((k, i) => (
              <Bar key={k} dataKey={k} name={label(k)} fill={COLORS[i % COLORS.length]} />
            ))}
          </BarChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}

/** Admin: reports on production, downtime, scrap, compliance and parameter trends. */
export default function Reports() {
  const today = plantDate();
  const [name, setName] = useState<ReportName>("production");
  const [from, setFrom] = useState(shiftDays(today, -6));
  const [to, setTo] = useState(today);
  const [plantId, setPlantId] = useState<number | undefined>();
  const [machineId, setMachineId] = useState<number | undefined>();
  const [groupBy, setGroupBy] = useState<Record<string, string>>({});
  const [parameter, setParameter] = useState("");
  const [exporting, setExporting] = useState(false);

  const tab = TABS.find((t) => t.name === name) ?? TABS[0]!;
  const plants = usePlants();
  const machines = useMachines({ plantId: plantId ?? null });

  const base = { from, to, plant_id: plantId, machine_id: machineId };
  const filter = { ...base, group_by: tab.groups ? (groupBy[name] ?? tab.groups[0]?.v) : undefined, parameter: name === "readings" ? parameter || undefined : undefined };
  const report = useReport(name, filter);
  // The parameter list of the readings tab comes from the summary (a call without a parameter).
  const summary = useReport("readings", base);
  const parameters = name === "readings" ? [...new Set((summary.data?.rows ?? []).map((r) => String(r.parameter)))] : [];

  const data = report.data;
  const bad = from > to;

  return (
    <div className="space-y-4">
      <TopBarPath title="Reports" details="Production, downtime, scrap, compliance and parameter trends from filled logsheets." />

      <div className="flex gap-1 border-b">
        {TABS.map((t) => (
          <button
            key={t.name}
            onClick={() => setName(t.name)}
            className={`-mb-px border-b-2 px-4 py-2 text-sm ${name === t.name ? "border-primary font-medium" : "border-transparent text-muted-foreground hover:text-foreground"}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-end gap-3 rounded-lg border bg-muted/30 p-3">
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">Quick range</Label>
          <div className="flex gap-1">
            {[
              { l: "Today", f: today, t: today },
              { l: "7 days", f: shiftDays(today, -6), t: today },
              { l: "30 days", f: shiftDays(today, -29), t: today },
              { l: "This month", f: `${today.slice(0, 8)}01`, t: today },
            ].map((r) => (
              <Button key={r.l} size="sm" variant={from === r.f && to === r.t ? "default" : "outline"} onClick={() => { setFrom(r.f); setTo(r.t); }}>
                {r.l}
              </Button>
            ))}
          </div>
        </div>
        <div className="space-y-1">
          <Label htmlFor="rp-from" className="text-xs text-muted-foreground">From</Label>
          <Input id="rp-from" type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="rp-to" className="text-xs text-muted-foreground">To</Label>
          <Input id="rp-to" type="date" value={to} min={from} max={today} onChange={(e) => setTo(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">Plant</Label>
          <Dropdown
            value={plantId ?? ""}
            onChange={(e) => {
              setPlantId(e.target.value ? Number(e.target.value) : undefined);
              setMachineId(undefined);
            }}
          >
            <option value="">All plants</option>
            {(plants.data ?? []).map((p) => (
              <option key={p.id} value={p.id}>{p.code}</option>
            ))}
          </Dropdown>
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">Machine</Label>
          <Dropdown value={machineId ?? ""} onChange={(e) => setMachineId(e.target.value ? Number(e.target.value) : undefined)}>
            <option value="">All machines</option>
            {(machines.data ?? []).map((m) => (
              <option key={m.id} value={m.id}>{m.code}</option>
            ))}
          </Dropdown>
        </div>
        {tab.groups && (
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Group by</Label>
            <Dropdown value={filter.group_by} onChange={(e) => setGroupBy({ ...groupBy, [name]: e.target.value })}>
              {tab.groups.map((g) => (
                <option key={g.v} value={g.v}>{g.l}</option>
              ))}
            </Dropdown>
          </div>
        )}
        {name === "readings" && (
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Parameter</Label>
            <Dropdown value={parameter} onChange={(e) => setParameter(e.target.value)}>
              <option value="">All (summary)</option>
              {parameters.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </Dropdown>
          </div>
        )}
        <Button
          variant="outline"
          className="ml-auto"
          disabled={exporting || bad || !data}
          onClick={async () => {
            setExporting(true);
            try {
              await downloadReport(name, filter);
            } catch (err) {
              toast.error(errorMessage(err));
            } finally {
              setExporting(false);
            }
          }}
        >
          {exporting ? <Loader2 className="animate-spin" /> : <Download />} Excel
        </Button>
      </div>

      {bad && <p className="text-sm text-destructive">The end date must not be before the start date.</p>}
      {report.isError && <ErrorBox error={report.error} onRetry={() => report.refetch()} />}
      {report.isPending && !report.isError && (
        <div className="flex items-center gap-2 text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Loading…</div>
      )}

      {data && !report.isError && (
        <div className="space-y-3">
          <div>
            <h2 className="text-lg font-semibold">{data.title}</h2>
            <p className="text-xs text-muted-foreground">{data.from} to {data.to}</p>
          </div>
          {name === "readings" && !parameter && data.rows.length > 0 && (
            <p className="text-xs text-muted-foreground">Choose a parameter to see its trend against min and max.</p>
          )}
          <Chart rep={data} />
          <Table>
            <TableHeader>
              <TableRow>
                {data.columns.map((c) => (
                  <TableHead key={c.key} className={c.numeric ? "text-right" : ""}>{c.label}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.rows.map((r, i) => (
                <TableRow key={i}>
                  {data.columns.map((c) => {
                    const v = r[c.key === "group" ? "group" : c.key];
                    const out = c.key === "out_of_range" && (v === true || (typeof v === "number" && v > 0));
                    return (
                      <TableCell key={c.key} className={`${c.numeric ? "text-right tabular-nums" : ""} ${out ? "font-medium text-red-700" : ""}`}>
                        {v === true ? "Yes" : v === false || v === null || v === undefined ? "" : String(num(v))}
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))}
              {data.rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={data.columns.length} className="py-8 text-center text-muted-foreground">
                    No data for this period. Reports use submitted logsheets whose fields have a report tag.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
