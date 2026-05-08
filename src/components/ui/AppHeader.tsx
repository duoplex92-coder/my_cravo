import { useEffect, useState } from "react";
import { Phone } from "lucide-react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { signOut } from "@/lib/auth";
import { getClientOrderProgress, getRestaurantOrdersForOwner } from "@/lib/api";
import type { UserRole } from "@/types/domain";

const restaurantLinks = [
  { to: "/restaurant/onboarding", label: "Restaurant Setup" },
  { to: "/restaurant/dashboard", label: "Restaurant Dashboard" },
  { to: "/restaurant/orders", label: "Orders" },
];

const customerLinks = [
  { to: "/", label: "Home" },
  { to: "/client/order-status", label: "My order" },
];

type AppHeaderProps = {
  tenantSlug: string | null;
  isLoggedIn: boolean;
  role: UserRole | null;
};

export function AppHeader({ tenantSlug, isLoggedIn, role }: AppHeaderProps) {
  const navigate = useNavigate();
  const links = role === "restaurant" ? restaurantLinks : [];
  const isCustomerSubdomain = Boolean(tenantSlug) && role !== "restaurant" && role !== "admin";
  const navLinks = isCustomerSubdomain ? customerLinks : links;
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [cartQty, setCartQty] = useState(0);
  const [cartItems, setCartItems] = useState<Array<{ id: string; name: string; quantity: number; unitPrice: number }>>([]);
  const [restaurantPhone, setRestaurantPhone] = useState("");
  const [ongoingOrderCount, setOngoingOrderCount] = useState(0);

  useEffect(() => {
    const readCartQty = () => {
      setRestaurantPhone(localStorage.getItem("cravo_restaurant_phone") ?? "");

      const raw = localStorage.getItem("cravo_client_cart");
      if (!raw) {
        setCartQty(0);
        setCartItems([]);
        return;
      }
      try {
        const parsed = JSON.parse(raw) as Array<{
          id?: string;
          name?: string;
          quantity?: number;
          unitPrice?: number;
        }>;
        if (!Array.isArray(parsed)) {
          setCartQty(0);
          setCartItems([]);
          return;
        }
        setCartItems(
          parsed.map((item) => ({
            id: String(item.id ?? ""),
            name: String(item.name ?? "Item"),
            quantity: Math.max(0, Number(item.quantity ?? 0)),
            unitPrice: Math.max(0, Number(item.unitPrice ?? 0)),
          })),
        );
        setCartQty(parsed.reduce((sum, item) => sum + Math.max(0, Number(item.quantity ?? 0)), 0));
      } catch {
        setCartQty(0);
        setCartItems([]);
      }
    };

    readCartQty();
    const onCartUpdate = () => readCartQty();
    window.addEventListener("storage", onCartUpdate);
    window.addEventListener("cravo-cart-updated", onCartUpdate as EventListener);
    return () => {
      window.removeEventListener("storage", onCartUpdate);
      window.removeEventListener("cravo-cart-updated", onCartUpdate as EventListener);
    };
  }, []);

  useEffect(() => {
    if (role === "restaurant") {
      let mounted = true;

      const refreshRestaurantOngoingOrders = async () => {
        const result = await getRestaurantOrdersForOwner();
        if (!mounted) return;
        if (result.error) {
          setOngoingOrderCount(0);
          return;
        }
        const active = result.data.filter(
          (order) => !["delivered", "cancelled"].includes(String(order.status ?? "").toLowerCase()),
        ).length;
        setOngoingOrderCount(active);
      };

      void refreshRestaurantOngoingOrders();
      const interval = window.setInterval(() => {
        void refreshRestaurantOngoingOrders();
      }, 15000);
      const onFocus = () => {
        void refreshRestaurantOngoingOrders();
      };
      window.addEventListener("focus", onFocus);

      return () => {
        mounted = false;
        window.clearInterval(interval);
        window.removeEventListener("focus", onFocus);
      };
    }

    if (!isCustomerSubdomain) {
      setOngoingOrderCount(0);
      return;
    }

    let mounted = true;

    const refreshOngoingOrders = async () => {
      const historyRaw = localStorage.getItem("cravo_client_orders");
      if (!historyRaw) {
        if (mounted) setOngoingOrderCount(0);
        return;
      }
      let orderNumbers: string[] = [];
      try {
        const parsed = JSON.parse(historyRaw) as unknown;
        orderNumbers = Array.isArray(parsed)
          ? parsed.filter((item): item is string => typeof item === "string").slice(0, 20)
          : [];
      } catch {
        orderNumbers = [];
      }
      if (orderNumbers.length === 0) {
        if (mounted) setOngoingOrderCount(0);
        return;
      }

      const profileRaw = localStorage.getItem("cravo_client_profile");
      let customerEmail = "";
      if (profileRaw) {
        try {
          const parsed = JSON.parse(profileRaw) as { email?: string };
          customerEmail = parsed.email ?? "";
        } catch {
          customerEmail = "";
        }
      }

      const results = await Promise.all(orderNumbers.map((orderNumber) => getClientOrderProgress(orderNumber, customerEmail)));
      const resolved = results.filter((result) => !result.error && result.data);
      const active = resolved.filter(
        (result) => result.data && !["delivered", "cancelled"].includes(result.data.status),
      ).length;
      // Fallback: if status lookups fail (e.g. guest/RLS edge cases), still show pending history count.
      const safeCount = resolved.length === 0 ? orderNumbers.length : active;
      if (mounted) {
        setOngoingOrderCount(safeCount);
      }
    };

    void refreshOngoingOrders();
    const interval = window.setInterval(() => {
      void refreshOngoingOrders();
    }, 20000);
    const onFocus = () => {
      void refreshOngoingOrders();
    };
    window.addEventListener("focus", onFocus);

    return () => {
      mounted = false;
      window.clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [isCustomerSubdomain, role]);

  const cartTotal = cartItems.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-white/10 bg-slate-100 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 md:px-8">
          <div className="flex items-center gap-3">
            <Link to={isCustomerSubdomain ? "/" : "/restaurant/dashboard"} className="text-lg font-semibold text-black">
              Cravo Prime
            </Link>
            {tenantSlug ? (
              <span className="rounded-full border border-orange-300/30 bg-orange-500/15 px-3 py-1 text-xs font-semibold text-teal-100">
                tenant: {tenantSlug}
              </span>
            ) : null}
            {role ? (
              <span className="rounded-full border border-orange-300/30 bg-orange-500/15 px-3 py-1 text-xs font-semibold text-orange-500">
                role: {role}
              </span>
            ) : null}
          </div>
          <nav className="flex items-center gap-2 overflow-x-auto">
            {navLinks.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                className={({ isActive }) =>
                  `whitespace-nowrap rounded-full px-3 py-1.5 text-sm transition ${
                    isActive
                      ? "bg-orange-100 text-orange-700"
                      : "text-slate-300 hover:bg-orange-500/5"
                  }`
                }
              >
                <span className="inline-flex items-center gap-1">
                  <span>{link.label}</span>
                  {link.to === "/restaurant/orders" && ongoingOrderCount > 0 ? (
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-semibold text-white">
                      {ongoingOrderCount}
                    </span>
                  ) : null}
                </span>
              </NavLink>
            ))}
            {isCustomerSubdomain ? (
              <>
                {restaurantPhone ? (
                  <a
                    href={`tel:${restaurantPhone}`}
                    className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-emerald-300/40 px-3 py-1.5 text-sm text-emerald-100 hover:bg-emerald-500/20"
                    aria-label="Call restaurant"
                    title={`Call ${restaurantPhone}`}
                  >
                    <Phone size={14} />
                    <span>Call {restaurantPhone}</span>
                  </a>
                ) : null}
              </>
            ) : null}
            {isCustomerSubdomain ? (
              <button
                type="button"
                onClick={() => setIsCartOpen(true)}
                className="whitespace-nowrap rounded-full border border-violet-300/40 px-3 py-1.5 text-sm text-violet-100 hover:bg-violet-500/20"
              >
                Cart ({cartQty})
              </button>
            ) : null}
            {!isCustomerSubdomain && isLoggedIn ? (
              <button
                type="button"
                onClick={() => void signOut()}
                className="whitespace-nowrap rounded-full border border-orange-500/50 px-3 py-1.5 text-sm text-black hover:bg-orange-100"
              >
                Logout
              </button>
            ) : !isCustomerSubdomain ? (
              <>
                <Link
                  to="/auth/login"
                  className="whitespace-nowrap rounded-full border border-violet-300/40 px-3 py-1.5 text-sm text-violet-100 hover:bg-violet-500/20"
                >
                  Login
                </Link>
                <Link
                  to="/auth/signup"
                  className="whitespace-nowrap rounded-full border border-emerald-300/40 px-3 py-1.5 text-sm text-emerald-100 hover:bg-emerald-500/20"
                >
                  Signup
                </Link>
              </>
            ) : null}
          </nav>
        </div>
      </header>

      {isCustomerSubdomain ? (
        <div
          className={`fixed inset-0 z-40 transition ${isCartOpen ? "pointer-events-auto" : "pointer-events-none"}`}
          aria-hidden={!isCartOpen}
        >
          <div
            className={`absolute inset-0 bg-black/50 transition-opacity ${isCartOpen ? "opacity-100" : "opacity-0"}`}
            onClick={() => setIsCartOpen(false)}
          />
          <aside
            className={`fixed right-0 top-0 h-full w-full max-w-md border-l border-white/10 bg-slate-950 p-4 transform-gpu transition-transform duration-300 ${
              isCartOpen ? "translate-x-0" : "translate-x-full"
            }`}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white">Your Cart</h2>
              <button
                type="button"
                onClick={() => setIsCartOpen(false)}
                className="rounded border border-white/20 px-2 py-1 text-xs text-slate-200 hover:bg-white/5"
              >
                Close
              </button>
            </div>

            <div className="max-h-[70vh] space-y-2 overflow-y-auto pr-1">
              {cartItems.length === 0 ? (
                <p className="text-sm text-slate-400">Your cart is empty.</p>
              ) : (
                cartItems.map((item) => (
                  <div key={item.id} className="rounded-lg border border-white/10 bg-slate-900/70 p-3">
                    <p className="text-sm font-semibold text-slate-100">{item.name}</p>
                    <p className="mt-1 text-xs text-slate-300">
                      Qty: {item.quantity} • PKR {(item.unitPrice * item.quantity).toFixed(0)}
                    </p>
                  </div>
                ))
              )}
            </div>

            <div className="absolute bottom-4 left-4 right-4">
              <div className="mb-3 flex items-center justify-between rounded-lg border border-white/10 bg-slate-900/70 px-3 py-2 text-sm">
                <span className="text-slate-300">Total</span>
                <span className="font-semibold text-emerald-200">PKR {cartTotal.toFixed(0)}</span>
              </div>
              <button
                type="button"
                disabled={cartItems.length === 0}
                onClick={() => {
                  setIsCartOpen(false);
                  navigate("/client/checkout");
                }}
                className="w-full rounded-lg bg-violet-500 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-400 disabled:opacity-60"
              >
                Proceed to checkout
              </button>
            </div>
          </aside>
        </div>
      ) : null}
    </>
  );
}
