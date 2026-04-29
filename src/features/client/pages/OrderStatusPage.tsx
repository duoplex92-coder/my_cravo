import { useEffect, useState } from "react";
import { ShellCard } from "@/components/ui/ShellCard";
import { useLocation } from "react-router-dom";
import { getClientOrderProgress } from "@/lib/api";

export function OrderStatusPage() {
  const location = useLocation();
  const orderNumber = (location.state as { orderNumber?: string } | null)?.orderNumber ?? "CRV-1094";
  const profileRaw = localStorage.getItem("cravo_client_profile");
  let profileEmail = "";
  if (profileRaw) {
    try {
      const parsed = JSON.parse(profileRaw) as { email?: string };
      profileEmail = parsed.email ?? "";
    } catch {
      profileEmail = "";
    }
  }
  const customerEmail = (location.state as { customerEmail?: string } | null)?.customerEmail ?? profileEmail;
  const emailSent = Boolean((location.state as { emailSent?: boolean } | null)?.emailSent);
  const emailError = (location.state as { emailError?: string | null } | null)?.emailError ?? null;
  const [orders, setOrders] = useState<
    Array<{
      id: string;
      orderNumber: string;
      status: string;
      paymentStatus: string;
      totalAmount: number;
      etaMinutes: number;
      createdAt: string;
    }>
  >([]);
  const [order, setOrder] = useState<{
    orderNumber: string;
    status: string;
    paymentStatus: string;
    totalAmount: number;
    etaMinutes: number;
    createdAt: string;
    restaurantPhone: string;
    items: Array<{ itemName: string; quantity: number; unitPrice: number }>;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const cachedRestaurantPhone = localStorage.getItem("cravo_restaurant_phone") ?? "";

  useEffect(() => {
    let mounted = true;

    const load = async () => {
      const result = await getClientOrderProgress(orderNumber, customerEmail);
      if (!mounted) return;
      if (result.error || !result.data) {
        setError(result.error ?? "Unable to load order status.");
        return;
      }
      setError(null);
      setOrder(result.data);
    };

    void load();
    const interval = window.setInterval(() => {
      void load();
    }, 15000);

    return () => {
      mounted = false;
      window.clearInterval(interval);
    };
  }, [orderNumber, customerEmail]);

  useEffect(() => {
    const historyRaw = localStorage.getItem("cravo_client_orders");
    if (!historyRaw) return;
    let history: string[] = [];
    try {
      const parsed = JSON.parse(historyRaw) as unknown;
      history = Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
    } catch {
      history = [];
    }
    if (history.length === 0) return;

    void Promise.all(history.map((id) => getClientOrderProgress(id, customerEmail))).then((results) => {
      const hydrated = results
        .filter((entry) => !entry.error && entry.data)
        .map((entry, index) => ({
          id: `${history[index]}-${index}`,
          orderNumber: entry.data!.orderNumber,
          status: entry.data!.status,
          paymentStatus: entry.data!.paymentStatus,
          totalAmount: entry.data!.totalAmount,
          etaMinutes: entry.data!.etaMinutes,
          createdAt: entry.data!.createdAt,
        }));
      setOrders(hydrated);
    });
  }, [customerEmail]);

  const activeOrders = orders.filter((item) => !["delivered", "cancelled"].includes(item.status));
  const pastOrders = orders.filter((item) => ["delivered", "cancelled"].includes(item.status));

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 md:px-8">
      <ShellCard>
        <h1 className="text-2xl font-semibold">Track your order</h1>
        <p className="mt-2 text-sm text-slate-300">
          Order #{order?.orderNumber ?? orderNumber} • Estimated {order?.etaMinutes ?? 35} minutes left
        </p>
        {customerEmail ? (
          <p className={`mt-2 text-sm ${emailSent ? "text-emerald-300" : "text-amber-300"}`}>
            {emailSent
              ? `Receipt email sent to ${customerEmail}.`
              : `Order placed, but receipt email failed for ${customerEmail}.${emailError ? ` (${emailError})` : ""}`}
          </p>
        ) : null}
        {error ? <p className="mt-2 text-sm text-rose-300">{error}</p> : null}
        {order ? (
          <div className="mt-4 rounded-xl border border-amber-300/30 bg-amber-500/10 p-4 text-sm text-slate-200">
            <p className="text-sm font-semibold text-amber-100">Your order is preparing.</p>
            <p className="mt-1 text-xs text-slate-300">
              Need help? Call restaurant:{" "}
              {order.restaurantPhone || cachedRestaurantPhone ? (
                <a
                  href={`tel:${order.restaurantPhone || cachedRestaurantPhone}`}
                  className="font-semibold text-amber-200 underline"
                >
                  {order.restaurantPhone || cachedRestaurantPhone}
                </a>
              ) : (
                "Not available"
              )}
            </p>
          </div>
        ) : null}
        {order ? (
          <div className="mt-4 rounded-xl border border-white/10 bg-slate-900/60 p-3 text-sm text-slate-300">
            <div className="flex items-center justify-between">
              <span>Status: {order.status}</span>
              <span>Payment: {order.paymentStatus}</span>
            </div>
            <p className="mt-2 text-xs text-slate-400">
              {order.createdAt ? `Placed: ${new Date(order.createdAt).toLocaleString()}` : ""}
            </p>
            <div className="mt-3 space-y-1">
              {order.items.map((item, index) => (
                <div key={`${item.itemName}-${index}`} className="flex items-center justify-between text-xs">
                  <span>
                    {item.itemName} x{item.quantity}
                  </span>
                  <span>PKR {(item.unitPrice * item.quantity).toFixed(0)}</span>
                </div>
              ))}
            </div>
            <p className="mt-3 text-right font-semibold text-emerald-200">Total: PKR {order.totalAmount.toFixed(0)}</p>
          </div>
        ) : null}
      </ShellCard>

      <section className="mt-6 space-y-4">
        <ShellCard>
          <h2 className="text-sm font-semibold text-white">Active Orders</h2>
          <div className="mt-3 space-y-2">
            {activeOrders.length === 0 ? (
              <p className="text-sm text-slate-400">No active orders.</p>
            ) : (
              activeOrders.map((item) => (
                <div key={item.id} className="rounded-xl border border-white/10 bg-slate-900/60 p-3 text-xs">
                  <p className="font-semibold text-slate-100">Order #{item.orderNumber}</p>
                  <p className="mt-1 text-slate-300">
                    Status: {item.status} • Payment: {item.paymentStatus}
                  </p>
                  <p className="text-slate-400">
                    {new Date(item.createdAt).toLocaleString()} • PKR {item.totalAmount.toFixed(0)}
                  </p>
                </div>
              ))
            )}
          </div>
        </ShellCard>

        <ShellCard>
          <h2 className="text-sm font-semibold text-white">Past Orders</h2>
          <div className="mt-3 space-y-2">
            {pastOrders.length === 0 ? (
              <p className="text-sm text-slate-400">No past orders.</p>
            ) : (
              pastOrders.map((item) => (
                <div key={item.id} className="rounded-xl border border-white/10 bg-slate-900/60 p-3 text-xs">
                  <p className="font-semibold text-slate-100">Order #{item.orderNumber}</p>
                  <p className="mt-1 text-slate-300">
                    Status: {item.status} • Payment: {item.paymentStatus}
                  </p>
                  <p className="text-slate-400">
                    {new Date(item.createdAt).toLocaleString()} • PKR {item.totalAmount.toFixed(0)}
                  </p>
                </div>
              ))
            )}
          </div>
        </ShellCard>
      </section>
    </main>
  );
}
