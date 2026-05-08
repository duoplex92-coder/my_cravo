import { useEffect, useState } from "react";
import { restaurant } from "@/data/mock";
import { Pill, ShellCard } from "@/components/ui/ShellCard";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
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
    Array<{
      id: string;
      title: string;
      description: string;
      badge: string;
      dealPrice: number;
      dishNames: string[];
      lines: Array<{ menuItemId: string; itemName: string; quantity: number; options: Array<{ label: string }> }>;
    }>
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
  const [optionModalOpen, setOptionModalOpen] = useState(false);
  const [optionModalTitle, setOptionModalTitle] = useState("");
  const [optionModalEntries, setOptionModalEntries] = useState<
    Array<{ key: string; label: string; options: Array<{ label: string }> }>
  >([]);
  const [optionChoices, setOptionChoices] = useState<Record<string, string>>({});
  const [optionModalError, setOptionModalError] = useState<string | null>(null);
  const [pendingCartItem, setPendingCartItem] = useState<{ idBase: string; nameBase: string; unitPrice: number } | null>(
    null,
  );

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

  const openOptionModal = (input: {
    title: string;
    entries: Array<{ key: string; label: string; options: Array<{ label: string }> }>;
    pendingCartItem: { idBase: string; nameBase: string; unitPrice: number };
  }) => {
    const defaults = Object.fromEntries(
      input.entries.map((entry) => [entry.key, entry.options[0]?.label ?? ""]),
    ) as Record<string, string>;
    setOptionModalTitle(input.title);
    setOptionModalEntries(input.entries);
    setOptionChoices(defaults);
    setOptionModalError(null);
    setPendingCartItem(input.pendingCartItem);
    setOptionModalOpen(true);
  };

  const closeOptionModal = () => {
    setOptionModalOpen(false);
    setOptionModalEntries([]);
    setOptionChoices({});
    setOptionModalError(null);
    setPendingCartItem(null);
  };

  const confirmOptionModal = () => {
    if (!pendingCartItem) {
      return;
    }
    for (const entry of optionModalEntries) {
      if (!optionChoices[entry.key]) {
        setOptionModalError("Please choose all required options.");
        return;
      }
    }
    const selections = optionModalEntries.map((entry) => `${entry.label}: ${optionChoices[entry.key]}`);
    const suffix = selections.length > 0 ? ` (${selections.join(" | ")})` : "";
    const safeIdSuffix = selections.join("|").toLowerCase().replace(/[^a-z0-9|]/g, "");
    addToCart({
      id: safeIdSuffix ? `${pendingCartItem.idBase}-${safeIdSuffix}` : pendingCartItem.idBase,
      name: `${pendingCartItem.nameBase}${suffix}`,
      unitPrice: pendingCartItem.unitPrice,
    });
    closeOptionModal();
  };

  const startAddMeal = (item: MenuItem) => {
    const options = item.options ?? [];
    if (options.length === 0) {
      addToCart({ id: `meal-${item.id}`, name: item.name, unitPrice: item.price });
      return;
    }
    openOptionModal({
      title: item.name,
      entries: [{ key: `meal-${item.id}-1`, label: item.name, options }],
      pendingCartItem: { idBase: `meal-${item.id}`, nameBase: item.name, unitPrice: item.price },
    });
  };

  const startAddDeal = (deal: {
    id: string;
    title: string;
    dealPrice: number;
    lines: Array<{ itemName: string; quantity: number; options: Array<{ label: string }> }>;
  }) => {
    const entries = deal.lines.flatMap((line, lineIndex) => {
      const qty = Math.max(1, Number(line.quantity) || 1);
      if (line.options.length === 0) {
        return [];
      }
      return Array.from({ length: qty }, (_, i) => ({
        key: `deal-${deal.id}-${lineIndex}-${i + 1}`,
        label: `${line.itemName} #${i + 1}`,
        options: line.options,
      }));
    });
    if (entries.length === 0) {
      addToCart({
        id: `deal-${deal.id}`,
        name: `Deal: ${deal.title}`,
        unitPrice: Number(deal.dealPrice ?? 0),
      });
      return;
    }
    openOptionModal({
      title: `Deal: ${deal.title}`,
      entries,
      pendingCartItem: {
        idBase: `deal-${deal.id}`,
        nameBase: `Deal: ${deal.title}`,
        unitPrice: Number(deal.dealPrice ?? 0),
      },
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
                  onClick={() => startAddMeal(item)}
                  className="rounded-full border border-violet-300/40 px-3 py-1 text-sm text-violet-100"
                >
                  {cart.some((row) => row.id.startsWith(`meal-${item.id}`))
                    ? `Added (${cart
                        .filter((row) => row.id.startsWith(`meal-${item.id}`))
                        .reduce((sum, row) => sum + row.quantity, 0)})`
                    : "Add"}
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
                onClick={() => startAddDeal(deal)}
                className="rounded-full border border-violet-300/40 px-3 py-1 text-sm text-violet-100"
              >
                {cart.some((item) => item.id.startsWith(`deal-${deal.id}`))
                  ? `Added (${cart
                      .filter((item) => item.id.startsWith(`deal-${deal.id}`))
                      .reduce((sum, item) => sum + item.quantity, 0)})`
                  : "Add"}
              </button>
            </div>
          </ShellCard>
        ))}
      </section>
      {!loadError && !loading && dealItems.length === 0 ? (
        <p className="text-sm text-slate-400">No active deals for this restaurant yet.</p>
      ) : null}

      <Dialog open={optionModalOpen} onOpenChange={(open) => (!open ? closeOptionModal() : null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{optionModalTitle || "Choose options"}</DialogTitle>
            <DialogDescription>Select required options before adding to cart.</DialogDescription>
          </DialogHeader>
          <div className="max-h-[60vh] space-y-3 overflow-y-auto pr-1">
            {optionModalEntries.map((entry) => (
              <div key={entry.key} className="rounded-lg border border-white/10 bg-slate-900/70 p-3">
                <p className="text-sm font-semibold">{entry.label}</p>
                <div className="mt-2 space-y-1">
                  {entry.options.map((option) => (
                    <label key={`${entry.key}-${option.label}`} className="flex items-center gap-2 text-sm">
                      <input
                        type="radio"
                        name={entry.key}
                        checked={optionChoices[entry.key] === option.label}
                        onChange={() =>
                          setOptionChoices((prev) => ({
                            ...prev,
                            [entry.key]: option.label,
                          }))
                        }
                      />
                      <span>{option.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
          {optionModalError ? <p className="text-sm text-rose-300">{optionModalError}</p> : null}
          <DialogFooter>
            <button
              type="button"
              onClick={closeOptionModal}
              className="rounded-md border border-white/20 px-3 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmOptionModal}
              className="rounded-md bg-violet-500 px-3 py-2 text-sm font-semibold text-white"
            >
              Add to cart
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
}
