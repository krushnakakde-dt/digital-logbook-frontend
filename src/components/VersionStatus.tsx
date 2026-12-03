import { Badge } from "@/components/ui/badge";

type Status = "draft" | "published" | "retired";

const LOOK: Record<Status, { label: string; variant: "warning" | "success" | "muted"; dot: string }> = {
  draft: { label: "Draft", variant: "warning", dot: "bg-amber-500" },
  published: { label: "Live", variant: "success", dot: "bg-emerald-500" },
  retired: { label: "Retired", variant: "muted", dot: "bg-muted-foreground/50" },
};

/** One badge for a version status. "published" shows as "Live". */
export function VersionStatus({ status, rev }: { status: Status; rev?: number }) {
  const look = LOOK[status];
  return (
    <Badge variant={look.variant} className="gap-1.5">
      <span className={`size-1.5 rounded-full ${look.dot}`} />
      {rev != null && `Rev ${rev} · `}
      {look.label}
    </Badge>
  );
}
