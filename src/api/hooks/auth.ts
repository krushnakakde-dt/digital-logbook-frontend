import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, unwrap } from "@/api/client";
import type { components } from "@/api/schema.gen";
import { ApiError } from "@/lib/errors";
import { setPlantTimeZone } from "@/lib/time";

export type Me = components["schemas"]["Me"];
export type LoginRequest = components["schemas"]["LoginRequest"];

export const meKey = ["auth", "me"] as const;

/**
 * The logged-in user. `data` is null when nobody is logged in (401).
 * Other errors (server down) stay errors, so the page can show them.
 */
export function useMe() {
  return useQuery({
    queryKey: meKey,
    queryFn: async (): Promise<Me | null> => {
      try {
        const me = await unwrap(api.GET("/api/auth/me"));
        setPlantTimeZone(me.time_zone);
        return me;
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) return null;
        throw err;
      }
    },
    retry: false,
    staleTime: 5 * 60_000,
  });
}

export function useLogin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: LoginRequest) => unwrap(api.POST("/api/auth/login", { body })),
    onSuccess: (me) => {
      setPlantTimeZone(me.time_zone);
      removeOtherUserData(qc);
      qc.setQueryData(meKey, me);
    },
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => unwrap(api.POST("/api/auth/logout")),
    onSettled: () => {
      // Do not call qc.clear(): it cuts the mounted useMe() off from the cache,
      // so the screen would keep showing the old user. Set "me" to null instead.
      qc.setQueryData(meKey, null);
      removeOtherUserData(qc);
    },
  });
}

/** Drops cached data of the previous user, but keeps the "me" query. */
function removeOtherUserData(qc: ReturnType<typeof useQueryClient>) {
  qc.removeQueries({ predicate: (q) => q.queryKey[0] !== meKey[0] });
}
