import { useEffect, useState } from "react";
import { ShellCard } from "@/components/ui/ShellCard";
import { getRestaurantSetupProgress, getRestaurantWorkspace } from "@/lib/api";

export function RestaurantDashboardPage() {
  const [workspace, setWorkspace] = useState<{
    name: string;
    subdomain: string;
    subdomainUrl: string;
    qrCodeUrl: string | null;
  } | null>(null);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [setupProgress, setSetupProgress] = useState({ completed: 0, total: 5, percentage: 0 });

  useEffect(() => {
    void getRestaurantWorkspace().then((result) => {
      if (result.error) {
        setWorkspaceError(result.error);
        return;
      }
      setWorkspace(result.data);
    });
    void getRestaurantSetupProgress().then((result) => {
      if (!result.error && result.data) {
        setSetupProgress(result.data.progress);
      }
    });
  }, []);

  return (
    <main className="mx-auto grid max-w-7xl gap-6 px-4 py-8 md:grid-cols-3 md:px-8">
      <ShellCard className="md:col-span-2">
        <h1 className="text-2xl font-semibold">Restaurant Operations Dashboard</h1>
        <p className="mt-2 text-sm text-slate-300">
          Manage live orders, kitchen queue, and delivery riders.
        </p>
        <div className="mt-5 grid gap-3 md:grid-cols-3">
          {[
            ["Today Orders", "124"],
            ["Active Deliveries", "12"],
            ["Revenue", "PKR 324,900"],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl border border-white/10 bg-slate-950 p-4">
              <p className="text-xs text-slate-400">{label}</p>
              <p className="mt-1 text-lg font-semibold">{value}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 rounded-xl border border-violet-300/20 bg-violet-500/10 p-4">
          <div className="mb-2 flex items-center justify-between text-sm text-violet-100">
            <span>Setup Completion</span>
            <span>
              {setupProgress.completed}/{setupProgress.total}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-900">
            <div className="h-full bg-violet-400" style={{ width: `${setupProgress.percentage}%` }} />
          </div>
        </div>
      </ShellCard>
      <ShellCard>
        <h2 className="font-semibold">Subdomain & QR</h2>
        <p className="mt-2 break-all text-sm text-slate-300">
          {workspace ? workspace.subdomainUrl : "Loading subdomain..."}
        </p>
        {workspaceError ? <p className="mt-2 text-sm text-rose-300">{workspaceError}</p> : null}
        <div className="mt-4 rounded-xl border border-dashed border-white/20 p-4 text-center text-sm text-slate-300">
          {workspace?.qrCodeUrl ? (
            <img
              src={workspace.qrCodeUrl}
              alt="Restaurant QR code"
              className="mx-auto h-52 w-52 rounded-lg border border-white/10 bg-white p-2"
            />
          ) : (
            "QR code will appear here"
          )}
        </div>
      </ShellCard>
    </main>
  );
}
