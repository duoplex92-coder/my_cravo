import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ShellCard } from "@/components/ui/ShellCard";
import { useAppSession } from "@/context/AppSessionContext";
import { getPublicRestaurantProfileByTenantSlug, placeClientOrder } from "@/lib/api";

export function CheckoutPage() {
  const navigate = useNavigate();
  const { tenantSlug } = useAppSession();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deliveryFee, setDeliveryFee] = useState(() => {
    const cached = Number(localStorage.getItem("cravo_restaurant_delivery_price") ?? 250);
    return Number.isFinite(cached) ? cached : 250;
  });
  const [profile, setProfile] = useState(() => {
    const raw = localStorage.getItem("cravo_client_profile");
    if (!raw) {
      return { fullName: "", phone: "", email: "", address: "" };
    }
    try {
      const parsed = JSON.parse(raw) as {
        fullName?: string;
        phone?: string;
        email?: string;
        address?: string;
      };
      return {
        fullName: parsed.fullName ?? "",
        phone: parsed.phone ?? "",
        email: parsed.email ?? "",
        address: parsed.address ?? "",
      };
    } catch {
      return { fullName: "", phone: "", email: "", address: "" };
    }
  });
  const cartRaw = localStorage.getItem("cravo_client_cart");
  let cartItems: Array<{ id: string; name: string; quantity: number; unitPrice: number }> = [];
  if (cartRaw) {
    try {
      const parsed = JSON.parse(cartRaw) as Array<{ id: string; name: string; quantity: number; unitPrice: number }>;
      if (Array.isArray(parsed)) {
        cartItems = parsed;
      }
    } catch {
      cartItems = [];
    }
  }

  const subtotal = cartItems.reduce((acc, item) => acc + item.quantity * item.unitPrice, 0);
  const total = subtotal + deliveryFee;

  useEffect(() => {
    if (!tenantSlug) return;
    void getPublicRestaurantProfileByTenantSlug(tenantSlug).then((result) => {
      if (!result.error && result.data) {
        const fee = Number(result.data.deliveryPrice ?? 250);
        setDeliveryFee(fee);
        localStorage.setItem("cravo_restaurant_delivery_price", String(fee));
      }
    });
  }, [tenantSlug]);

  const confirmOrder = async () => {
    setError(null);
    if (!tenantSlug) {
      setError("Tenant subdomain not detected. Open this from restaurant subdomain.");
      return;
    }
    if (cartItems.length === 0) {
      setError("Cart is empty. Please add items first.");
      return;
    }

    if (!profile.fullName.trim() || !profile.phone.trim() || !profile.email.trim() || !profile.address.trim()) {
      setError("Please fill customer name, phone, email and address.");
      return;
    }
    localStorage.setItem("cravo_client_profile", JSON.stringify(profile));

    setLoading(true);
    const result = await placeClientOrder({
      tenantSlug,
      profile,
      cartItems,
    });
    setLoading(false);

    if (result.error) {
      setError(result.error);
      return;
    }
    localStorage.removeItem("cravo_client_cart");
    window.dispatchEvent(new Event("cravo-cart-updated"));
    const historyRaw = localStorage.getItem("cravo_client_orders");
    let history: string[] = [];
    if (historyRaw) {
      try {
        const parsed = JSON.parse(historyRaw) as unknown;
        history = Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === "string") : [];
      } catch {
        history = [];
      }
    }
    const nextHistory = [result.orderNumber, ...history.filter((item) => item !== result.orderNumber)].slice(0, 20);
    localStorage.setItem("cravo_client_orders", JSON.stringify(nextHistory));

    navigate("/client/order-status", {
      state: {
        orderNumber: result.orderNumber,
        etaMinutes: result.deliveryEtaMinutes ?? 35,
        customerEmail: profile.email,
        emailSent: result.emailSent,
        emailError: result.emailError ?? null,
      },
    });
  };

  return (
    <main className="mx-auto grid max-w-5xl gap-6 px-4 py-8 md:grid-cols-[2fr_1fr] md:px-8">
      <ShellCard>
        <h1 className="text-2xl font-semibold">Review Order & Payment</h1>
        <div className="mt-5 grid gap-3 rounded-xl border border-white/10 bg-slate-950/60 p-3">
          <p className="text-sm font-semibold text-slate-100">Customer details</p>
          <input
            value={profile.fullName}
            onChange={(e) => setProfile((prev) => ({ ...prev, fullName: e.target.value }))}
            placeholder="Customer name"
            className="rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white outline-none ring-violet-400 focus:ring"
          />
          <input
            value={profile.phone}
            onChange={(e) => setProfile((prev) => ({ ...prev, phone: e.target.value }))}
            placeholder="Phone"
            className="rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white outline-none ring-violet-400 focus:ring"
          />
          <input
            type="email"
            value={profile.email}
            onChange={(e) => setProfile((prev) => ({ ...prev, email: e.target.value }))}
            placeholder="Email"
            className="rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white outline-none ring-violet-400 focus:ring"
          />
          <input
            value={profile.address}
            onChange={(e) => setProfile((prev) => ({ ...prev, address: e.target.value }))}
            placeholder="Address"
            className="rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white outline-none ring-violet-400 focus:ring"
          />
        </div>
        <div className="mt-5 space-y-4">
          {cartItems.length === 0 ? (
            <p className="text-sm text-slate-400">No item in cart.</p>
          ) : (
            cartItems.map((item) => (
              <div key={item.id} className="flex justify-between border-b border-white/10 pb-3 text-sm">
                <span>
                  {item.name} x{item.quantity}
                </span>
                <span>PKR {(item.unitPrice * item.quantity).toFixed(0)}</span>
              </div>
            ))
          )}
          <div className="rounded-xl border border-emerald-300/20 bg-emerald-500/10 p-3 text-sm text-emerald-100">
            Delivery ETA: 30-40 minutes
          </div>
        </div>
      </ShellCard>
      <ShellCard>
        <h2 className="font-semibold">Payment Summary</h2>
        <div className="mt-4 space-y-2 text-sm text-slate-300">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span>PKR {subtotal}</span>
          </div>
          <div className="flex justify-between">
            <span>Delivery</span>
            <span>PKR {deliveryFee.toFixed(0)}</span>
          </div>
          <div className="flex justify-between text-white">
            <span>Total</span>
            <span>PKR {total}</span>
          </div>
        </div>
        {error ? <p className="mt-4 text-sm text-rose-300">{error}</p> : null}
        <button
          type="button"
          disabled={loading}
          onClick={() => void confirmOrder()}
          className="mt-5 block w-full rounded-xl bg-teal-500 px-4 py-3 text-center font-semibold text-slate-900 disabled:opacity-60"
        >
          {loading ? "Placing order..." : "Place order & get receipt"}
        </button>
      </ShellCard>
    </main>
  );
}
