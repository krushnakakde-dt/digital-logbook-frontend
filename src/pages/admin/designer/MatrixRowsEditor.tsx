import { ArrowDown, ArrowUp, ListPlus, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { api, unwrap } from "@/api/client";
import { useMasterLists } from "@/api/hooks/defs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import type { MatrixRow } from "@/lib/engine";
import { errorMessage } from "@/lib/errors";

/** A row key from a label: "Mech. Maintenance" → "MECH_MAINTENANCE". Same as the backend. */
export function rowKey(label: string) {
  return label.toUpperCase().replace(/[^A-Z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40);
}

/**
 * Edits the fixed rows of a matrix form (for example downtime reasons).
 * Keys are kept once set, so entry data stays linked when a label changes.
 */
export function MatrixRowsEditor({ rows, onChange, disabled, plantId }: { rows: MatrixRow[]; onChange: (r: MatrixRow[]) => void; disabled: boolean; plantId: number }) {
  const lists = useMasterLists();
  const [listCode, setListCode] = useState("");

  const set = (i: number, patch: Partial<MatrixRow>) => onChange(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const move = (i: number, d: number) => {
    const next = [...rows];
    const [x] = next.splice(i, 1);
    next.splice(i + d, 0, x!);
    onChange(next);
  };

  const fillFromList = async () => {
    if (!listCode) return;
    try {
      const items = await unwrap(api.GET("/api/masters/lists/{code}/items", { params: { path: { code: listCode }, query: { plant_id: plantId } } }));
      const have = new Set(rows.map((r) => r.key));
      const add = items.filter((i) => !have.has(i.code)).map((i) => ({ key: i.code, label: i.label }));
      onChange([...rows, ...add]);
      toast.success(`Added ${add.length} rows from the list.`);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <div className="space-y-2">
      <div className="overflow-hidden rounded-md border">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left text-muted-foreground">
            <tr>
              <th className="px-2 py-1.5 font-medium">Row label</th>
              <th className="px-2 py-1.5 font-medium">Key</th>
              <th className="w-28" />
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr><td colSpan={3} className="px-2 py-3 text-center text-muted-foreground">No rows yet.</td></tr>
            )}
            {rows.map((r, i) => (
              <tr key={i} className="border-t">
                <td className="p-1">
                  <Input
                    value={r.label}
                    disabled={disabled}
                    onChange={(e) => set(i, { label: e.target.value })}
                    onBlur={() => !r.key && set(i, { key: rowKey(r.label) })}
                  />
                </td>
                <td className="p-1">
                  <Input value={r.key} disabled={disabled} className="font-mono text-xs" onChange={(e) => set(i, { key: e.target.value.toUpperCase() })} />
                </td>
                <td className="p-1">
                  <div className="flex justify-end">
                    <Button type="button" size="icon" variant="ghost" disabled={disabled || i === 0} onClick={() => move(i, -1)} title="Up"><ArrowUp /></Button>
                    <Button type="button" size="icon" variant="ghost" disabled={disabled || i === rows.length - 1} onClick={() => move(i, 1)} title="Down"><ArrowDown /></Button>
                    <Button type="button" size="icon" variant="ghost" disabled={disabled} onClick={() => onChange(rows.filter((_, j) => j !== i))} title="Remove"><Trash2 /></Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!disabled && (
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" variant="outline" onClick={() => onChange([...rows, { key: "", label: "" }])}>
            <Plus /> Add row
          </Button>
          <span className="text-sm text-muted-foreground">or</span>
          <NativeSelect className="h-8 w-56" value={listCode} onChange={(e) => setListCode(e.target.value)}>
            <option value="">— Pick a master list —</option>
            {lists.data?.map((l) => (
              <option key={l.code} value={l.code}>{l.name} ({l.item_count})</option>
            ))}
          </NativeSelect>
          <Button type="button" size="sm" variant="outline" disabled={!listCode} onClick={fillFromList}>
            <ListPlus /> Add rows from list
          </Button>
        </div>
      )}
    </div>
  );
}
