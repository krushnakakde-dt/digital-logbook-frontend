import { ChevronRight } from "lucide-react";
import { Fragment, useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";

export const TOP_BAR_PATH_ID = "admin-top-bar-path";
export const TOP_BAR_ACTIONS_ID = "admin-top-bar-actions";

export type PathPart = { label: string; to?: string };

type Props = { parts?: PathPart[]; title: string; badge?: ReactNode; details?: ReactNode; actions?: ReactNode };

/**
 * The page heading, shown in the admin top bar (not in the page itself).
 * Left, line 1: parent links, then the bold title and an optional badge.
 * Left, line 2: a short details line.
 * Right: `actions` (the page's main buttons and filters).
 */
export function TopBarPath({ parts = [], title, badge, details, actions }: Props) {
  const [targets, setTargets] = useState<{ left: HTMLElement | null; right: HTMLElement | null }>({ left: null, right: null });
  useEffect(() => {
    setTargets({ left: document.getElementById(TOP_BAR_PATH_ID), right: document.getElementById(TOP_BAR_ACTIONS_ID) });
  }, []);

  const heading = (
    <div className="min-w-0 leading-tight">
      <div className="flex min-w-0 items-center gap-1.5">
        {parts.map((p, i) => (
          <Fragment key={i}>
            {p.to ? (
              <Link to={p.to} className="shrink-0 text-sm text-muted-foreground hover:text-foreground">{p.label}</Link>
            ) : (
              <span className="shrink-0 text-sm text-muted-foreground">{p.label}</span>
            )}
            <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" />
          </Fragment>
        ))}
        <h1 className="truncate text-lg font-bold tracking-tight">{title}</h1>
        {badge && <div className="flex shrink-0 items-center gap-1.5">{badge}</div>}
      </div>
      {details && <div className="truncate text-xs text-muted-foreground">{details}</div>}
    </div>
  );

  return (
    <>
      {targets.left && createPortal(heading, targets.left)}
      {actions && targets.right && createPortal(<div className="flex items-center gap-2">{actions}</div>, targets.right)}
    </>
  );
}
