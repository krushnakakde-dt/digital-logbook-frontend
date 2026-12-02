import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const STYLE: Record<string, string> = {
  submitted: "bg-emerald-100 text-emerald-800",
  draft: "bg-sky-100 text-sky-800",
  reopened: "bg-amber-100 text-amber-900",
  todo: "bg-muted text-muted-foreground",
  missing: "bg-red-100 text-red-800",
  void: "bg-zinc-200 text-zinc-600 line-through",
};

const LABEL: Record<string, string> = {
  submitted: "Submitted",
  draft: "Draft",
  reopened: "Reopened",
  todo: "To do",
  missing: "Missing",
  void: "Void",
};

/** One colour per entry status, used on Entries and Overview. */
export function StatusBadge({ status, className }: { status: string; className?: string }) {
  return <Badge className={cn("border-transparent", STYLE[status] ?? "", className)}>{LABEL[status] ?? status}</Badge>;
}
