import { Link } from "react-router-dom";
import { useHistory } from "@/api/hooks/fill";
import { ErrorBox } from "@/components/ErrorBox";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate, formatDateTime } from "@/lib/time";
import { TopBarPath } from "@/components/layout/TopBarPath";

/** Operator: my entries of the last 7 days. */
export default function History() {
  const q = useHistory();
  return (
    <div className="space-y-4">
      <TopBarPath title="My entries" details="Logsheets you filled in the last 7 days. Tap one to open it." />
      {q.isError ? (
        <ErrorBox error={q.error} onRetry={() => q.refetch()} />
      ) : (
        <Table className="text-base">
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Shift</TableHead>
              <TableHead>Machine</TableHead>
              <TableHead>Logsheet</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Submitted</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {q.isPending && <TableRow><TableCell colSpan={6} className="py-8 text-center text-muted-foreground">Loading…</TableCell></TableRow>}
            {q.data?.length === 0 && <TableRow><TableCell colSpan={6} className="py-8 text-center text-muted-foreground">No entries in the last 7 days.</TableCell></TableRow>}
            {q.data?.map((h) => (
              <TableRow key={h.id}>
                <TableCell>{formatDate(h.entry_date)}</TableCell>
                <TableCell>{h.shift_code}</TableCell>
                <TableCell>{h.machine_code}</TableCell>
                <TableCell>
                  <Link to={`/fill/entries/${h.id}`} className="text-primary underline-offset-4 hover:underline">{h.logsheet_name}</Link>
                  <span className="ml-2 text-sm text-muted-foreground">Rev {h.rev}</span>
                </TableCell>
                <TableCell><Badge variant={h.status === "submitted" ? "success" : "secondary"} className="capitalize">{h.status}</Badge></TableCell>
                <TableCell className="text-muted-foreground">{h.submitted_at ? formatDateTime(h.submitted_at) : "—"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
