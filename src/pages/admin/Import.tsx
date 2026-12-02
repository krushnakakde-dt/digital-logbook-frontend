import { CheckCircle2, FileSpreadsheet, Loader2, TriangleAlert, XCircle } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { useImportApply, useImportPreview, type ImportResult } from "@/api/hooks/import";
import { ErrorBox } from "@/components/ErrorBox";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

const ROW_STYLE: Record<string, string> = {
  ok: "text-emerald-700",
  warning: "text-amber-700",
  error: "text-red-700",
};

function StatusIcon({ status }: { status: string }) {
  if (status === "ok") return <CheckCircle2 className="size-4 text-emerald-600" />;
  if (status === "warning") return <TriangleAlert className="size-4 text-amber-600" />;
  return <XCircle className="size-4 text-red-600" />;
}

const ACTION_TEXT: Record<string, string> = { create: "Create", add_to_draft: "Add to draft", skip: "Skip" };

/** Admin: load logsheets from the Field Dictionary workbook. Check first, then import. */
export default function Import() {
  const preview = useImportPreview();
  const apply = useImportApply();
  const [file, setFile] = useState<File | null>(null);
  const [plant, setPlant] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState<"all" | "warning" | "error">("all");
  const [result, setResult] = useState<ImportResult | null>(null);

  const data = preview.data;

  const check = (f: File, p?: string) => {
    setResult(null);
    preview.mutate(
      { file: f, plant: p },
      {
        onSuccess: (d) => {
          setPlant(d.plant);
          setPicked(new Set(d.logsheets.filter((l) => l.action !== "skip").map((l) => l.code)));
        },
      },
    );
  };

  const runImport = () => {
    if (!file || !data) return;
    apply.mutate(
      { file, plant: data.plant, logsheets: [...picked] },
      {
        onSuccess: (r) => {
          setResult(r);
          toast.success("Import done.");
          check(file, data.plant); // show the new state
        },
      },
    );
  };

  const rows = (data?.rows ?? []).filter((r) => filter === "all" || r.status === filter);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold">Import</h1>
        <p className="text-sm text-muted-foreground">
          Load logsheets from the Field Dictionary (.xlsx). First you see a check table. Nothing is saved until you press Import.
          Imported logsheets are drafts: open each one in the designer, check it, then publish.
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-4 rounded-lg border bg-muted/30 p-4">
        <div className="space-y-1">
          <Label htmlFor="imp-file">Field Dictionary file</Label>
          <input
            id="imp-file"
            type="file"
            accept=".xlsx"
            className="block text-sm file:mr-3 file:rounded-md file:border file:bg-background file:px-3 file:py-1.5 file:text-sm"
            onChange={(e) => {
              const f = e.target.files?.[0] ?? null;
              setFile(f);
              if (f) check(f);
            }}
          />
        </div>
        {data && data.plants.length > 1 && (
          <div className="space-y-1">
            <Label htmlFor="imp-plant">Plant</Label>
            <NativeSelect
              id="imp-plant"
              value={plant}
              onChange={(e) => {
                setPlant(e.target.value);
                if (file) check(file, e.target.value);
              }}
            >
              {data.plants.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </NativeSelect>
          </div>
        )}
        {preview.isPending && (
          <span className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Checking…
          </span>
        )}
      </div>

      {preview.isError && <ErrorBox error={preview.error} onRetry={file ? () => check(file, plant) : undefined} />}
      {!data && !preview.isPending && !preview.isError && (
        <div className="flex items-center gap-2 rounded-lg border border-dashed p-6 text-sm text-muted-foreground">
          <FileSpreadsheet className="size-5" /> Choose the .xlsx file to start.
        </div>
      )}

      {data && (
        <>
          <div className="grid max-w-2xl grid-cols-4 gap-3 text-center">
            {[
              ["Rows", data.summary.rows, ""],
              ["OK", data.summary.ok, "text-emerald-700"],
              ["Warnings", data.summary.warnings, "text-amber-700"],
              ["Errors", data.summary.errors, "text-red-700"],
            ].map(([label, n, cls]) => (
              <div key={label as string} className="rounded-lg border p-3">
                <div className={cn("text-2xl font-semibold", cls as string)}>{n}</div>
                <div className="text-xs text-muted-foreground">{label}</div>
              </div>
            ))}
          </div>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold">Logsheets in the file ({data.plant})</h2>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10" />
                  <TableHead>Code</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead className="text-right">Forms</TableHead>
                  <TableHead className="text-right">Fields</TableHead>
                  <TableHead className="text-right">Rows with errors</TableHead>
                  <TableHead>What happens</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.logsheets.map((l) => (
                  <TableRow key={l.code}>
                    <TableCell>
                      <Checkbox
                        aria-label={`Import ${l.code}`}
                        disabled={l.action === "skip"}
                        checked={picked.has(l.code)}
                        onCheckedChange={(c) => {
                          const next = new Set(picked);
                          if (c === true) next.add(l.code);
                          else next.delete(l.code);
                          setPicked(next);
                        }}
                      />
                    </TableCell>
                    <TableCell className="font-mono text-xs">{l.code}</TableCell>
                    <TableCell>{l.name}</TableCell>
                    <TableCell className="text-right">{l.forms}</TableCell>
                    <TableCell className="text-right">{l.fields}</TableCell>
                    <TableCell className={cn("text-right", l.errors > 0 && "font-medium text-red-700")}>{l.errors}</TableCell>
                    <TableCell>
                      <Badge variant={l.action === "skip" ? "outline" : "secondary"}>{ACTION_TEXT[l.action] ?? l.action}</Badge>
                      {l.message && <span className="ml-2 text-xs text-muted-foreground">{l.message}</span>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <div className="flex items-center gap-3">
              <Button disabled={picked.size === 0 || apply.isPending} onClick={runImport}>
                {apply.isPending && <Loader2 className="animate-spin" />}
                Import {picked.size} {picked.size === 1 ? "logsheet" : "logsheets"}
              </Button>
              <span className="text-xs text-muted-foreground">Rows with errors are left out. A published version is never changed.</span>
            </div>
            {apply.isError && <ErrorBox error={apply.error} />}
          </section>

          {result && (
            <section className="space-y-2 rounded-lg border border-emerald-300 bg-emerald-50 p-4 text-sm">
              <h2 className="font-semibold">Import result</h2>
              <ul className="space-y-2">
                {result.logsheets.map((r) => (
                  <li key={r.code}>
                    <span className="font-mono text-xs">{r.code}</span> · {r.status} · {r.message}
                    {(r.problems ?? []).map((p) => (
                      <div key={p} className="ml-4 text-amber-800">• {p}</div>
                    ))}
                  </li>
                ))}
              </ul>
              <Link to="/admin/logsheets" className="inline-block font-medium underline">Open the logsheets list</Link>
            </section>
          )}

          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Check table</h2>
              <div className="flex gap-1">
                {(["all", "warning", "error"] as const).map((f) => (
                  <Button key={f} size="sm" variant={filter === f ? "default" : "outline"} onClick={() => setFilter(f)}>
                    {f === "all" ? "All" : f === "warning" ? "Warnings" : "Errors"}
                  </Button>
                ))}
              </div>
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10" />
                  <TableHead>Excel row</TableHead>
                  <TableHead>Logsheet</TableHead>
                  <TableHead>Form</TableHead>
                  <TableHead>Field</TableHead>
                  <TableHead>What the importer found</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.row}>
                    <TableCell><StatusIcon status={r.status} /></TableCell>
                    <TableCell className="text-muted-foreground">{r.row}</TableCell>
                    <TableCell className="font-mono text-xs">{r.logsheet}</TableCell>
                    <TableCell className="font-mono text-xs">{r.form}</TableCell>
                    <TableCell>{r.label}</TableCell>
                    <TableCell className={ROW_STYLE[r.status]}>{r.message}</TableCell>
                  </TableRow>
                ))}
                {rows.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="py-6 text-center text-muted-foreground">Nothing to show for this filter.</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </section>
        </>
      )}
    </div>
  );
}
