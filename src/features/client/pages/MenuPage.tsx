import { useEffect, useState } from "react";
import { restaurant } from "@/data/mock";
import { Pill, ShellCard } from "@/components/ui/ShellCard";
import { useAppSession } from "@/context/AppSessionContext";
import {
  getPublicDealsByTenantSlug,
  getPublicMenuByTenantSlug,
  getPublicRestaurantProfileByTenantSlug,
} from "@/lib/api";
import type { MenuItem } from "@/types/domain";

export function MenuPage() {
  const { tenantSlug } = useAppSession();
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [dealItems, setDealItems] = useState<
    Array<{ id: string; title: string; description: string; badge: string; dealPrice: number; dishNames: string[] }>
  >([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [cart, setCart] = useState<Array<{ id: string; name: string; quantity: number; unitPrice: number }>>([]);
  const [restaurantProfile, setRestaurantProfile] = useState({
    name: restaurant.name,
    openHours: restaurant.openHours,
    deliveryEtaMinutes: restaurant.averageDeliveryMinutes,
    deliveryPrice: 250,
    phone: "",
    email: "",
    address: "",
    brandLogoUrl: "",
  });

  useEffect(() => {
    const cartRaw = localStorage.getItem("cravo_client_cart");
    if (!cartRaw) return;
    try {
      const parsed = JSON.parse(cartRaw) as Array<{ id: string; name: string; quantity: number; unitPrice: number }>;
      if (Array.isArray(parsed)) {
        setCart(parsed);
      }
    } catch {
      // ignore invalid local cart payload
    }
  }, []);

  useEffect(() => {
    if (!tenantSlug) {
      return;
    }

    setLoadError(null);
    setLoading(true);
    void getPublicMenuByTenantSlug(tenantSlug).then((remoteItems) => {
      setMenuItems(remoteItems);
    });

    void getPublicRestaurantProfileByTenantSlug(tenantSlug).then((result) => {
      if (!result.error && result.data) {
        setRestaurantProfile(result.data);
        if (result.data.phone) {
          localStorage.setItem("cravo_restaurant_phone", result.data.phone);
        }
        localStorage.setItem("cravo_restaurant_delivery_price", String(Number(result.data.deliveryPrice ?? 250)));
        return;
      }
      setLoadError(result.error ?? "Unable to load restaurant data.");
    });

    void getPublicDealsByTenantSlug(tenantSlug).then((remoteDeals) => {
      setDealItems(remoteDeals);
      setLoading(false);
    });
  }, [tenantSlug]);

  useEffect(() => {
    localStorage.setItem("cravo_client_cart", JSON.stringify(cart));
    window.dispatchEvent(new Event("cravo-cart-updated"));
  }, [cart]);

  const addToCart = (item: { id: string; name: string; unitPrice: number }) => {
    setCart((current) => {
      const exists = current.find((row) => row.id === item.id);
      if (exists) {
        return current.map((row) =>
          row.id === item.id
            ? {
                ...row,
                quantity: row.quantity + 1,
              }
            : row,
        );
      }
      return [...current, { id: item.id, name: item.name, quantity: 1, unitPrice: item.unitPrice }];
    });
  };

  const getItemQty = (id: string) => cart.find((item) => item.id === id)?.quantity ?? 0;

  return (
    <main className="mx-auto grid max-w-7xl gap-6 px-4 py-8 md:px-8">
      <ShellCard className="bg-gradient-to-r from-slate-900 to-indigo-950">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            {restaurantProfile.brandLogoUrl ? (
              <img
                src={restaurantProfile.brandLogoUrl}
                alt={`${restaurantProfile.name} logo`}
                className="h-16 w-16 rounded-xl border border-white/20 object-cover"
              />
            ) : null}
            <div>
            <p className="text-sm text-slate-300">Subdomain Experience</p>
            <h1 className="text-3xl font-semibold">{restaurantProfile.name}</h1>
            <p className="mt-2 text-sm text-slate-300">
              {restaurantProfile.openHours} • Avg delivery {restaurantProfile.deliveryEtaMinutes} min • Delivery PKR{" "}
              {restaurantProfile.deliveryPrice.toFixed(0)}
            </p>
            {restaurantProfile.address ? <p className="mt-1 text-sm text-slate-300">{restaurantProfile.address}</p> : null}
            <p className="mt-1 text-xs text-slate-400">
              {restaurantProfile.phone ? `Phone: ${restaurantProfile.phone}` : ""}
              {restaurantProfile.phone && restaurantProfile.email ? " • " : ""}
              {restaurantProfile.email ? `Email: ${restaurantProfile.email}` : ""}
            </p>
            </div>
          </div>
        </div>
      </ShellCard>

      {loadError ? <p className="text-sm text-rose-300">{loadError}</p> : null}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-white">Single Meals</h2>
        <p className="text-sm text-slate-400">Freshly prepared single meal options.</p>
      </section>
      <section className="grid gap-4 md:grid-cols-3">
        {menuItems.map((item) => (
          <ShellCard key={item.id} className="p-0">
            <img src={item.image} alt={item.name} className="h-40 w-full rounded-t-2xl object-cover" />
            <div className="space-y-2 p-4">
              <p className="text-xs uppercase tracking-wider text-slate-400">{item.category}</p>
              <h3 className="font-semibold">{item.name}</h3>
              <p className="text-sm text-slate-300">{item.description}</p>
              <div className="flex items-center justify-between pt-2">
                <span className="font-semibold">PKR {item.price}</span>
                <button
                  type="button"
                  onClick={() => addToCart({ id: `meal-${item.id}`, name: item.name, unitPrice: item.price })}
                  className="rounded-full border border-violet-300/40 px-3 py-1 text-sm text-violet-100"
                >
                  {getItemQty(`meal-${item.id}`) > 0 ? `Added (${getItemQty(`meal-${item.id}`)})` : "Add"}
                </button>
              </div>
            </div>
          </ShellCard>
        ))}
      </section>
      {!loadError && !loading && menuItems.length === 0 ? (
        <p className="text-sm text-slate-400">No available menu items for this restaurant yet.</p>
      ) : null}

      <section className="space-y-3 pt-2">
        <h2 className="text-lg font-semibold text-white">Deals</h2>
        <p className="text-sm text-slate-400">Special combos and discounted meal bundles.</p>
      </section>
      <section className="grid gap-4 md:grid-cols-2">
        {dealItems.map((deal) => (
          <ShellCard key={deal.id}>
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-lg font-semibold">{deal.title}</h3>
              <Pill label={deal.badge} />
            </div>
            <p className="mt-2 text-sm text-slate-300">{deal.description || "Special deal available now."}</p>
            <p className="mt-2 text-xs text-violet-200">
              Includes: {deal.dishNames.length > 0 ? deal.dishNames.join(", ") : "Dishes not listed"}
            </p>
            <div className="mt-3 flex items-center justify-between">
              <span className="font-semibold text-emerald-200">PKR {deal.dealPrice}</span>
              <button
                type="button"
                onClick={() =>
                  addToCart({ id: `deal-${deal.id}`, name: `Deal: ${deal.title}`, unitPrice: Number(deal.dealPrice ?? 0) })
                }
                className="rounded-full border border-violet-300/40 px-3 py-1 text-sm text-violet-100"
              >
                {getItemQty(`deal-${deal.id}`) > 0 ? `Added (${getItemQty(`deal-${deal.id}`)})` : "Add"}
              </button>
            </div>
          </ShellCard>
        ))}
      </section>
      {!loadError && !loading && dealItems.length === 0 ? (
        <p className="text-sm text-slate-400">No active deals for this restaurant yet.</p>
      ) : null}
    </main>
  );
}
