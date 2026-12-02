import { AlertTriangle } from "lucide-react";
import { ApiError, errorMessage } from "@/lib/errors";
import { Button } from "@/components/ui/button";

/** Shows a failed query. Never show 0 or an empty list when a query failed. */
export function ErrorBox({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex items-start gap-3 rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm">
      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" />
      <div className="flex-1 space-y-2">
        <p>{errorMessage(error)}</p>
        {error instanceof ApiError && error.fieldErrors.length > 0 && (
          <ul className="list-disc pl-5">
            {error.fieldErrors.map((f, i) => (
              <li key={i}>{f.message}</li>
            ))}
          </ul>
        )}
        {onRetry && (
          <Button size="sm" variant="outline" onClick={onRetry}>
            Try again
          </Button>
        )}
      </div>
    </div>
  );
}
