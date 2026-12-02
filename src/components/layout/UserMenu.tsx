import { LogOut } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useLogout, type Me } from "@/api/hooks/auth";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/lib/errors";

export function UserMenu({ me }: { me: Me }) {
  const logout = useLogout();
  const navigate = useNavigate();
  return (
    <div className="flex items-center gap-3">
      <div className="text-right text-sm leading-tight">
        <div className="font-medium">{me.full_name || me.username}</div>
        <div className="text-xs text-muted-foreground capitalize">{me.role}</div>
      </div>
      <Button
        variant="outline"
        size="sm"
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
