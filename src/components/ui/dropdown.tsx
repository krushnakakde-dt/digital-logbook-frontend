import { Check, ChevronDown, Search } from "lucide-react";
import * as React from "react";
import { cn } from "@/lib/utils";

type Opt = { value: string; label: string; disabled: boolean };

/** Reads the <option> children (also inside fragments and arrays) into a plain list. */
function readOptions(children: React.ReactNode, out: Opt[] = []): Opt[] {
  React.Children.forEach(children, (c) => {
    if (!React.isValidElement(c)) return;
    const p = c.props as { value?: unknown; children?: React.ReactNode; disabled?: boolean };
    if (c.type === React.Fragment) {
      readOptions(p.children, out);
    } else if (c.type === "option") {
      const label = React.Children.toArray(p.children).join("");
      out.push({ value: p.value === undefined ? label : String(p.value), label, disabled: !!p.disabled });
    }
  });
  return out;
}

const SEARCH_FROM = 8; // show the search box when there are more options than this

type SelectProps = Pick<React.ComponentProps<"select">, "value" | "defaultValue" | "name" | "required" | "form" | "onChange" | "onBlur">;

type Props = Omit<React.ComponentPropsWithoutRef<"button">, keyof SelectProps | "type" | "children"> &
  SelectProps & {
  children?: React.ReactNode;
  /** Text shown when the empty option is selected and has no label of its own. */
  placeholder?: string;
  /** Extra classes for the button itself (height, text size). `className` styles the wrapper (width). */
  triggerClassName?: string;
};

/**
 * The one dropdown for the whole app. Use it exactly like a <select>:
 *   <Dropdown value={x} onChange={(e) => set(e.target.value)}><option value="a">A</option></Dropdown>
 * It also works with react-hook-form's register(): a hidden native <select> holds the value,
 * so refs, names, onChange and onBlur behave as before. The visible part is a button and a
 * popup list with keyboard support (arrows, Enter, Esc) and a search box for long lists.
 * Extra props (id, aria-*, data-*, className) go on the button.
 */
const Dropdown = React.forwardRef<HTMLSelectElement, Props>(function Dropdown(
  { children, className, triggerClassName, placeholder = "Select…", value, defaultValue, name, disabled, required, onChange, onBlur, form, ...buttonProps },
  forwardedRef,
) {
  const selectRef = React.useRef<HTMLSelectElement | null>(null);
  const setRefs = (el: HTMLSelectElement | null) => {
    selectRef.current = el;
    if (typeof forwardedRef === "function") forwardedRef(el);
    else if (forwardedRef) forwardedRef.current = el;
  };
  const rootRef = React.useRef<HTMLDivElement>(null);
  const searchRef = React.useRef<HTMLInputElement>(null);
  const listRef = React.useRef<HTMLUListElement>(null);
  const listId = React.useId();

  const options = readOptions(children);
  const controlled = value !== undefined;

  // The shown value. Controlled: from props. Otherwise (register()): read it from the hidden select.
  const [inner, setInner] = React.useState(() => (defaultValue === undefined ? "" : String(defaultValue)));
  React.useLayoutEffect(() => {
    if (controlled) return;
    const v = selectRef.current?.value ?? "";
    if (v !== inner) setInner(v);
  });
  const current = controlled ? (value === null ? "" : String(value)) : inner;
  const selected = options.find((o) => o.value === current);

  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [active, setActive] = React.useState(0);
  const [up, setUp] = React.useState(false);
  const searchable = options.length > SEARCH_FROM;
  const shown = query ? options.filter((o) => o.label.toLowerCase().includes(query.toLowerCase())) : options;

  const close = (refocus = true) => {
    setOpen(false);
    setQuery("");
    if (refocus) rootRef.current?.querySelector<HTMLButtonElement>("button[aria-haspopup]")?.focus();
    const sel = selectRef.current;
    if (sel) onBlur?.({ target: sel, currentTarget: sel, type: "blur" } as unknown as React.FocusEvent<HTMLSelectElement>);
  };

  const openList = () => {
    if (disabled) return;
    const r = rootRef.current?.getBoundingClientRect();
    if (r) setUp(window.innerHeight - r.bottom < 280 && r.top > window.innerHeight - r.bottom);
    const i = shown.findIndex((o) => o.value === current);
    setActive(i >= 0 ? i : 0);
    setOpen(true);
  };

  const choose = (o: Opt) => {
    if (o.disabled) return;
    const sel = selectRef.current;
    if (sel && sel.value !== o.value) {
      sel.value = o.value; // then tell React and register() about it, like a real change
      sel.dispatchEvent(new Event("change", { bubbles: true }));
    }
    if (!controlled) setInner(o.value);
    close();
  };

  // Close on a click outside.
  React.useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) close(false);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  });

  // Esc closes only the list, not a dialog around it. The window sees the key before the dialog does.
  React.useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      close();
    };
    window.addEventListener("keydown", h, true);
    return () => window.removeEventListener("keydown", h, true);
  });

  React.useEffect(() => {
    if (open && searchable) searchRef.current?.focus();
  }, [open, searchable]);

  React.useEffect(() => {
    if (open) listRef.current?.querySelector<HTMLElement>('[data-active="true"]')?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openList();
      }
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, shown.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === "Home") {
      e.preventDefault();
      setActive(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setActive(shown.length - 1);
    } else if (e.key === "Enter" || (e.key === " " && !searchable)) {
      e.preventDefault();
      const o = shown[active];
      if (o) choose(o);
    } else if (e.key === "Tab") {
      close(false);
    }
  };

  const empty = !selected || selected.value === "";
  return (
    <div ref={rootRef} className={cn("relative w-full", className)} onKeyDown={onKeyDown}>
      {/* The real value lives here, so forms and register() keep working. */}
      <select
        ref={setRefs}
        name={name}
        form={form}
        required={required}
        disabled={disabled}
        tabIndex={-1}
        aria-hidden
        className="pointer-events-none absolute size-0 opacity-0"
        {...(controlled ? { value } : { defaultValue })}
        onChange={onChange}
      >
        {children}
      </select>

      <button
        type="button"
        {...buttonProps}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        disabled={disabled}
        onClick={() => (open ? close() : openList())}
        className={cn(
          "flex h-9 w-full items-center justify-between gap-2 rounded-md border border-input bg-background px-3 py-1 text-left text-base shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-destructive md:text-sm",
          triggerClassName,
        )}
      >
        <span className={cn("truncate", empty && "text-muted-foreground")}>{selected?.label || placeholder}</span>
        <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden />
      </button>

      {open && (
        <div
          className={cn(
            "absolute left-0 z-50 w-full min-w-40 overflow-hidden rounded-md border bg-card text-card-foreground shadow-md",
            up ? "bottom-full mb-1" : "top-full mt-1",
          )}
        >
          {searchable && (
            <div className="flex items-center gap-2 border-b px-2.5">
              <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              <input
                ref={searchRef}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActive(0);
                }}
                placeholder="Search…"
                aria-label="Search options"
                className="h-9 w-full bg-transparent text-sm outline-none"
              />
            </div>
          )}
          <ul ref={listRef} id={listId} role="listbox" className="max-h-60 overflow-auto p-1">
            {shown.length === 0 && <li className="px-2.5 py-2 text-sm text-muted-foreground">No matches</li>}
            {shown.map((o, i) => (
              <li
                key={o.value + i}
                role="option"
                aria-selected={o.value === current}
                aria-disabled={o.disabled || undefined}
                data-active={i === active}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(o)}
                className={cn(
                  "flex cursor-pointer items-center justify-between gap-2 rounded-sm px-2.5 py-2 text-sm",
                  i === active && "bg-accent text-accent-foreground",
                  o.disabled && "cursor-not-allowed opacity-50",
                  o.value === "" && "text-muted-foreground",
                )}
              >
                <span className="truncate">{o.label || placeholder}</span>
                {o.value === current && <Check className="size-4 shrink-0" aria-hidden />}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
});
Dropdown.displayName = "Dropdown";

export { Dropdown };
