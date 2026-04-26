import { ShellCard } from "@/components/ui/ShellCard";

export function AdminDashboardPage() {
  return (
    <main className="mx-auto max-w-7xl px-4 py-8 md:px-8">
      <ShellCard>
        <h1 className="text-2xl font-semibold">Admin Control Center</h1>
        <p className="mt-2 text-sm text-slate-300">
          Monitor restaurants, subscriptions, platform GMV, and support queue.
        </p>
        <div className="mt-6 grid gap-4 md:grid-cols-4">
          {[
            ["Total Restaurants", "212"],
            ["Active Subscriptions", "186"],
            ["Monthly GMV", "PKR 12.4M"],
            ["Open Tickets", "08"],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl border border-white/10 bg-slate-950 p-4">
              <p className="text-xs text-slate-400">{label}</p>
              <p className="mt-1 text-lg font-semibold">{value}</p>
            </div>
          ))}
        </div>
      </ShellCard>
    </main>
  );
}
