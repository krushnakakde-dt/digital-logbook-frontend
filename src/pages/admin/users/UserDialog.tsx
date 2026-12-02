import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { useEmployees, useMachines, usePlants } from "@/api/hooks/masters";
import { useCreateUser, useUpdateUser, type User } from "@/api/hooks/users";
import { ErrorBox } from "@/components/ErrorBox";
import { FieldError } from "@/components/FieldError";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { applyFieldErrors, errorMessage } from "@/lib/errors";

const schema = z
  .object({
    mode: z.enum(["create", "edit"]),
    username: z.string().trim(),
    full_name: z.string().trim().min(1, "Enter the full name."),
    role: z.enum(["admin", "operator"]),
    plant_id: z.string(),
    employee_id: z.string(),
    machine_ids: z.array(z.number()),
    password: z.string(),
    active: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (v.mode === "create") {
      if (v.username.length < 3) ctx.addIssue({ code: "custom", path: ["username"], message: "Use at least 3 characters." });
      if (v.password.length < 8) ctx.addIssue({ code: "custom", path: ["password"], message: "Use at least 8 characters." });
    }
    if (v.role === "operator" && !v.plant_id)
      ctx.addIssue({ code: "custom", path: ["plant_id"], message: "An operator needs a plant." });
  });
type Values = z.infer<typeof schema>;
const serverFields = ["username", "full_name", "role", "plant_id", "employee_id", "machine_ids", "password", "active"] as const;

function initialValues(user: User | null, defaultPlantId?: number): Values {
  return {
    mode: user ? "edit" : "create",
    username: user?.username ?? "",
    full_name: user?.full_name ?? "",
    role: user?.role ?? "operator",
    plant_id: String(user ? (user.plant_id ?? "") : (defaultPlantId ?? "")),
    employee_id: user?.employee_id ? String(user.employee_id) : "",
    machine_ids: user?.machine_ids ?? [],
    password: "",
    active: user?.active ?? true,
  };
}

/**
 * Add or edit a user. `user` null = add. The form is filled once when it opens,
 * so a background refetch never resets what the admin is typing.
 */
export function UserDialog({ user, open, onOpenChange }: { user: User | null; open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        {open && <UserForm key={user?.id ?? "new"} user={user} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function UserForm({ user, onDone }: { user: User | null; onDone: () => void }) {
  const plants = usePlants();
  const create = useCreateUser();
  const update = useUpdateUser();
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    setValue,
    watch,
    control,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: initialValues(user, plants.data?.length === 1 ? plants.data[0]?.id : undefined),
  });

  const role = watch("role");
  const plantId = watch("plant_id") ? Number(watch("plant_id")) : null;
  const employees = useEmployees({ plantId }, plantId !== null);
  const machines = useMachines({ plantId }, plantId !== null && role === "operator");
  const pending = create.isPending || update.isPending;

  const onSubmit = handleSubmit((v) => {
    setFormError(null);
    const common = {
      full_name: v.full_name,
      role: v.role,
      plant_id: v.plant_id ? Number(v.plant_id) : null,
      employee_id: v.employee_id ? Number(v.employee_id) : null,
      machine_ids: v.role === "operator" ? v.machine_ids : [],
    };
    const onError = (err: unknown) => {
      if (!applyFieldErrors(err, setError, serverFields)) setFormError(errorMessage(err));
    };
    if (user) {
      update.mutate(
        { id: user.id, body: { ...common, active: v.active } },
        { onSuccess: (u) => { toast.success(`Saved ${u.username}.`); onDone(); }, onError },
      );
    } else {
      create.mutate(
        { ...common, username: v.username, password: v.password },
        { onSuccess: (u) => { toast.success(`User ${u.username} created.`); onDone(); }, onError },
      );
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <DialogHeader>
        <DialogTitle>{user ? `Edit ${user.username}` : "Add user"}</DialogTitle>
        <DialogDescription>
          {user ? "The username cannot change." : "Only users you create here can log in."}
        </DialogDescription>
      </DialogHeader>

      {plants.isError && <ErrorBox error={plants.error} onRetry={() => plants.refetch()} />}

      <div className="grid grid-cols-2 gap-4">
        {!user && (
          <div className="space-y-2">
            <Label htmlFor="username">Username</Label>
            <Input id="username" autoComplete="off" aria-invalid={!!errors.username} {...register("username")} />
            <FieldError message={errors.username?.message} />
          </div>
        )}
        <div className={user ? "col-span-2 space-y-2" : "space-y-2"}>
          <Label htmlFor="full_name">Full name</Label>
          <Input id="full_name" aria-invalid={!!errors.full_name} {...register("full_name")} />
          <FieldError message={errors.full_name?.message} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="role">Role</Label>
          <NativeSelect id="role" aria-invalid={!!errors.role} {...register("role")}>
            <option value="operator">Operator</option>
            <option value="admin">Admin</option>
          </NativeSelect>
          <FieldError message={errors.role?.message} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="plant_id">Plant{role === "admin" && " (optional)"}</Label>
          <NativeSelect
            id="plant_id"
            aria-invalid={!!errors.plant_id}
            {...register("plant_id", {
              onChange: () => {
                setValue("employee_id", "");
                setValue("machine_ids", []);
              },
            })}
          >
            <option value="">— No plant —</option>
            {plants.data?.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} – {p.name}
              </option>
            ))}
          </NativeSelect>
          <FieldError message={errors.plant_id?.message} />
        </div>

        <div className="col-span-2 space-y-2">
          <Label htmlFor="employee_id">Linked employee (optional)</Label>
          <NativeSelect id="employee_id" disabled={plantId === null} aria-invalid={!!errors.employee_id} {...register("employee_id")}>
            <option value="">— None —</option>
            {employees.data?.map((e) => (
              <option key={e.id} value={e.id}>
                {e.code} – {e.name} {e.designation && `(${e.designation})`}
              </option>
            ))}
          </NativeSelect>
          {employees.isError && <p className="text-sm text-destructive">{errorMessage(employees.error)}</p>}
          <FieldError message={errors.employee_id?.message} />
        </div>

        {role === "operator" && (
          <div className="col-span-2 space-y-2">
            <Label>Allowed machines</Label>
            <p className="text-xs text-muted-foreground">None ticked = all machines of the plant.</p>
            {plantId === null ? (
              <p className="text-sm text-muted-foreground">Choose a plant first.</p>
            ) : machines.isError ? (
              <ErrorBox error={machines.error} onRetry={() => machines.refetch()} />
            ) : machines.isPending ? (
              <p className="text-sm text-muted-foreground">Loading machines…</p>
            ) : (
              <Controller
                control={control}
                name="machine_ids"
                render={({ field }) => (
                  <div className="grid grid-cols-2 gap-2 rounded-md border p-3 sm:grid-cols-3">
                    {machines.data.map((m) => {
                      const checked = field.value.includes(m.id);
                      return (
                        <label key={m.id} className="flex cursor-pointer items-center gap-2 text-sm">
                          <Checkbox
                            checked={checked}
                            onCheckedChange={(c) =>
                              field.onChange(c ? [...field.value, m.id] : field.value.filter((x) => x !== m.id))
                            }
                          />
                          <span>
                            {m.code} <span className="text-muted-foreground">{m.process}</span>
                          </span>
                        </label>
                      );
                    })}
                    {machines.data.length === 0 && <p className="col-span-3 text-sm text-muted-foreground">This plant has no machines.</p>}
                  </div>
                )}
              />
            )}
            <FieldError message={errors.machine_ids?.message} />
          </div>
        )}

        {!user && (
          <div className="col-span-2 space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input id="password" type="password" autoComplete="new-password" aria-invalid={!!errors.password} {...register("password")} />
            <p className="text-xs text-muted-foreground">At least 8 characters. Give it to the user.</p>
            <FieldError message={errors.password?.message} />
          </div>
        )}

        {user && (
          <div className="col-span-2 space-y-1">
            <Controller
              control={control}
              name="active"
              render={({ field }) => (
                <label className="flex cursor-pointer items-center gap-2 text-sm">
                  <Checkbox checked={field.value} onCheckedChange={(c) => field.onChange(c === true)} />
                  Active (can log in)
                </label>
              )}
            />
            <FieldError message={errors.active?.message} />
          </div>
        )}
      </div>

      {formError && <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{formError}</p>}

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />}
          {user ? "Save" : "Create user"}
        </Button>
      </DialogFooter>
    </form>
  );
}
