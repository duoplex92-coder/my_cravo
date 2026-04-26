import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { deals, menuItems as fallbackMenuItems, restaurant } from "@/data/mock";
import { Pill, ShellCard } from "@/components/ui/ShellCard";
import { useAppSession } from "@/context/AppSessionContext";
import { getPublicMenuByTenantSlug } from "@/lib/api";
import type { MenuItem } from "@/types/domain";

export function MenuPage() {
  const { tenantSlug } = useAppSession();
  const [menuItems, setMenuItems] = useState<MenuItem[]>(fallbackMenuItems);

  useEffect(() => {
    if (!tenantSlug) {
      return;
    }

    void getPublicMenuByTenantSlug(tenantSlug).then((remoteItems) => {
      if (remoteItems.length > 0) {
        setMenuItems(remoteItems);
      }
    });
  }, [tenantSlug]);

  return (
    <main className="mx-auto grid max-w-7xl gap-6 px-4 py-8 md:px-8">
      <ShellCard className="bg-gradient-to-r from-slate-900 to-indigo-950">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm text-slate-300">Subdomain Experience</p>
            <h1 className="text-3xl font-semibold">{restaurant.name}</h1>
            <p className="mt-2 text-sm text-slate-300">
              {restaurant.openHours} • Avg delivery {restaurant.averageDeliveryMinutes} min
            </p>
          </div>
          <Link
            to="/client/auth"
            className="rounded-full bg-violet-500 px-5 py-2 font-medium text-white hover:bg-violet-400"
          >
            Continue to Order
          </Link>
        </div>
      </ShellCard>

      <section className="grid gap-4 md:grid-cols-2">
        {deals.map((deal) => (
          <ShellCard key={deal.id}>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">{deal.title}</h2>
              <Pill label={deal.badge} />
            </div>
            <p className="mt-2 text-sm text-slate-300">{deal.description}</p>
          </ShellCard>
        ))}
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
                <button className="rounded-full border border-violet-300/40 px-3 py-1 text-sm text-violet-100">
                  Add
                </button>
              </div>
            </div>
          </ShellCard>
        ))}
      </section>
    </main>
  );
}
