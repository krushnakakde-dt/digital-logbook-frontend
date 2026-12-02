import type { Data, Form, Issue } from "@/lib/engine";

export type Option = { code: string; label: string };
export type Lookups = Record<string, Option[]>;

/** Props shared by the form renderer parts. */
export type PartProps = {
  form: Form;
  /** Values as the user typed them (inputs read these). */
  raw: Data;
  /** The same data after compute (formulas, totals, app values). */
  computed: Data;
  issues: Map<string, string>;
  lookups: Lookups;
  readOnly: boolean;
  size: "md" | "lg";
  setValue: (path: (string | number)[], value: unknown) => void;
  addRow?: () => void;
  removeRow?: (index: number) => void;
  hideAuto?: boolean;
};

export function issueMap(issues: Issue[]): Map<string, string> {
  const m = new Map<string, string>();
  for (const i of issues) if (!m.has(i.path)) m.set(i.path, i.message);
  return m;
}
