import { AppHeader } from "@/components/ui/AppHeader";
import { AppRouter } from "@/routes/AppRouter";
import { useAppSession } from "@/context/AppSessionContext";

export function App() {
  const { tenantSlug, loading, session, role } = useAppSession();

  return (
    <div className="min-h-screen bg-transparent">
      <AppHeader tenantSlug={tenantSlug} isLoggedIn={Boolean(session)} role={role} />
      {loading ? (
        <div className="mx-auto max-w-7xl px-4 py-6 text-sm text-slate-300 md:px-8">
          Connecting session...
        </div>
      ) : null}
      <AppRouter />
    </div>
  );
}
