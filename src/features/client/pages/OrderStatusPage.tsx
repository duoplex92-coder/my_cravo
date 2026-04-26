import { ShellCard } from "@/components/ui/ShellCard";
import { useLocation } from "react-router-dom";

const steps = [
  "Order confirmed",
  "Kitchen preparing",
  "Rider assigned",
  "Out for delivery",
  "Delivered",
];

export function OrderStatusPage() {
  const location = useLocation();
  const orderNumber = location.state?.orderNumber ?? "CRV-1094";
  const etaMinutes = location.state?.etaMinutes ?? 28;

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 md:px-8">
      <ShellCard>
        <h1 className="text-2xl font-semibold">Track your order</h1>
        <p className="mt-2 text-sm text-slate-300">
          Order #{orderNumber} • Estimated {etaMinutes} minutes left
        </p>
        <ol className="mt-6 grid gap-3">
          {steps.map((step, index) => (
            <li
              key={step}
              className={`rounded-xl border px-4 py-3 text-sm ${
                index <= 2
                  ? "border-teal-400/40 bg-teal-500/10 text-teal-100"
                  : "border-white/10 bg-slate-900/60 text-slate-300"
              }`}
            >
              {step}
            </li>
          ))}
        </ol>
      </ShellCard>
    </main>
  );
}
