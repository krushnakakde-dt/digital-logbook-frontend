import { LogOut } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useLogout, type Me } from "@/api/hooks/auth";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/lib/errors";

/** Name and log out. `vertical` stacks them for a sidebar. */
export function UserMenu({ me, vertical = false }: { me: Me; vertical?: boolean }) {
  const logout = useLogout();
  const navigate = useNavigate();
  return (
    <div className={vertical ? "flex flex-col gap-3" : "flex items-center gap-3"}>
      <div className={vertical ? "text-sm leading-tight" : "text-right text-sm leading-tight"}>
        <div className="font-medium">{me.full_name || me.username}</div>
        <div className="text-xs text-muted-foreground capitalize">{me.role}</div>
      </div>
      <Button
        variant="outline"
        size="sm"
        className={vertical ? "w-full justify-start" : undefined}
        disabled={logout.isPending}
        onClick={() =>
          logout.mutate(undefined, {
            onSuccess: () => navigate("/login", { replace: true }),
            onError: (e) => toast.error(errorMessage(e)),
          })
        }
      >
        <LogOut /> Log out
      </Button>
    </div>
  );
}
