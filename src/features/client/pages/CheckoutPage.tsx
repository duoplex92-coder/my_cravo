import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ShellCard } from "@/components/ui/ShellCard";
import { useAppSession } from "@/context/AppSessionContext";
import { placeClientOrder } from "@/lib/api";

const cartItems = [
  { name: "Truffle Chicken Biryani", quantity: 1, unitPrice: 1450 },
  { name: "Smoked Beef Burger", quantity: 1, unitPrice: 1250 },
];

export function CheckoutPage() {
  const navigate = useNavigate();
  const { tenantSlug } = useAppSession();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const subtotal = cartItems.reduce((acc, item) => acc + item.quantity * item.unitPrice, 0);
  const delivery = 250;
  const total = subtotal + delivery;

  const confirmOrder = async () => {
    setError(null);
    if (!tenantSlug) {
      setError("Tenant subdomain not detected. Open this from restaurant subdomain.");
      return;
    }

    const profileRaw = localStorage.getItem("cravo_client_profile");
    if (!profileRaw) {
      setError("Please complete your client profile first.");
      return;
    }
    const profile = JSON.parse(profileRaw) as {
      fullName: string;
      phone: string;
      email: string;
      address: string;
    };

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

    navigate("/client/order-status", {
      state: { orderNumber: result.orderNumber, etaMinutes: 35 },
    });
  };

  return (
    <main className="mx-auto grid max-w-5xl gap-6 px-4 py-8 md:grid-cols-[2fr_1fr] md:px-8">
      <ShellCard>
        <h1 className="text-2xl font-semibold">Review Order & Payment</h1>
        <div className="mt-5 space-y-4">
          <div className="flex justify-between border-b border-white/10 pb-3 text-sm">
            <span>Truffle Chicken Biryani x1</span>
            <span>PKR 1,450</span>
          </div>
          <div className="flex justify-between border-b border-white/10 pb-3 text-sm">
            <span>Smoked Beef Burger x1</span>
            <span>PKR 1,250</span>
          </div>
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
            <span>PKR {delivery}</span>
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
          {loading ? "Placing order..." : "Confirm order & pay"}
        </button>
      </ShellCard>
    </main>
  );
}
