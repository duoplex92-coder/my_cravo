import { Link } from "react-router-dom";
import { ShellCard } from "@/components/ui/ShellCard";
import { useAppSession } from "@/context/AppSessionContext";

export function CustomerDashboardPage() {
  const { tenantSlug } = useAppSession();
  const profileRaw = localStorage.getItem("cravo_client_profile");
  let fullName = "Customer";
  if (profileRaw) {
    try {
      const parsed = JSON.parse(profileRaw) as { fullName?: string };
      fullName = parsed.fullName || "Customer";
    } catch {
      fullName = "Customer";
    }
  }

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-10 md:px-8">
      <ShellCard>
        <h1 className="text-2xl font-semibold">Customer Dashboard</h1>
        <p className="mt-2 text-sm text-slate-300">Welcome back, {fullName}.</p>
        <p className="mt-1 text-xs text-slate-400">
          {tenantSlug ? `Ordering from: ${tenantSlug}` : "Tenant subdomain not detected."}
        </p>
      </ShellCard>

      <div className="grid gap-4 md:grid-cols-3">
        <ShellCard>
          <p className="text-sm font-semibold text-white">Browse Menu</p>
          <p className="mt-2 text-xs text-slate-400">View meals and active deals.</p>
          <Link to="/" className="mt-4 inline-block rounded-lg bg-violet-500 px-3 py-2 text-xs font-semibold text-white hover:bg-violet-400">
            Open Menu
          </Link>
        </ShellCard>
        <ShellCard>
          <p className="text-sm font-semibold text-white">Checkout</p>
          <p className="mt-2 text-xs text-slate-400">Review cart and place your order.</p>
          <Link to="/client/checkout" className="mt-4 inline-block rounded-lg border border-violet-300/40 px-3 py-2 text-xs font-semibold text-violet-100 hover:bg-violet-500/20">
            Go to Checkout
          </Link>
        </ShellCard>
        <ShellCard>
          <p className="text-sm font-semibold text-white">Order Tracking</p>
          <p className="mt-2 text-xs text-slate-400">Track your most recent order status.</p>
          <Link to="/client/order-status" className="mt-4 inline-block rounded-lg border border-white/20 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/5">
            Track Order
          </Link>
        </ShellCard>
      </div>
    </main>
  );
}
