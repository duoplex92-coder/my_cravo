import { createContext, useContext, useEffect, useMemo, useState, type PropsWithChildren } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { getTenantFromHost } from "@/lib/tenant";
import type { UserRole } from "@/types/domain";

type AppSessionValue = {
  session: Session | null;
  tenantSlug: string | null;
  role: UserRole | null;
  loading: boolean;
  refreshRole: () => Promise<void>;
};

const AppSessionContext = createContext<AppSessionValue | undefined>(undefined);

export function AppSessionProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<UserRole | null>(null);
  const [loading, setLoading] = useState(true);

  const tenantSlug = useMemo(() => getTenantFromHost(window.location.hostname), []);

  const loadRole = async (userId: string | undefined) => {
    if (!userId) {
      setRole(null);
      return;
    }

    const { data } = await supabase.from("profiles").select("role").eq("id", userId).maybeSingle();
    if (!data?.role) {
      setRole(null);
      return;
    }

    if (data.role === "restaurant_owner") {
      setRole("restaurant");
      return;
    }

    if (data.role === "admin" || data.role === "client") {
      setRole(data.role);
      return;
    }

    setRole(null);
  };

  useEffect(() => {
    let mounted = true;

    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (mounted) {
          setSession(data.session ?? null);
          await loadRole(data.session?.user?.id);
          setLoading(false);
        }
      })
      .catch(() => {
        if (mounted) {
          setLoading(false);
        }
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      setSession(nextSession);
      await loadRole(nextSession?.user?.id);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  return (
    <AppSessionContext.Provider
      value={{ session, tenantSlug, role, loading, refreshRole: () => loadRole(session?.user?.id) }}
    >
      {children}
    </AppSessionContext.Provider>
  );
}

export function useAppSession() {
  const context = useContext(AppSessionContext);
  if (!context) {
    throw new Error("useAppSession must be used inside AppSessionProvider.");
  }
  return context;
}
