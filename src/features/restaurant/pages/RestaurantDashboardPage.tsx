import { useEffect, useMemo, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  createRestaurantOrderForOwner,
  getRestaurantDealsForOwner,
  getRestaurantMenuItemsForOwner,
  getRestaurantSetupProgress,
  getRestaurantWorkspace,
} from "@/lib/api";

export function RestaurantDashboardPage() {
  const navigate = useNavigate();
  const [workspace, setWorkspace] = useState<{
    name: string;
    subdomain: string;
    subdomainUrl: string;
    qrCodeUrl: string | null;
  } | null>(null);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [setupProgress, setSetupProgress] = useState({ completed: 0, total: 6, percentage: 0 });
  const [menuItems, setMenuItems] = useState<Array<{ id: string; name: string; price: number; isAvailable: boolean }>>([]);
  const [deals, setDeals] = useState<Array<{ id: string; title: string; dealPrice: number; isActive: boolean }>>([]);
  /** Quantity per id (0 = not in order). Max 99 per line. */
  const [menuQty, setMenuQty] = useState<Record<string, number>>({});
  const [dealQty, setDealQty] = useState<Record<string, number>>({});
  const [orderMsg, setOrderMsg] = useState<string | null>(null);
  const [creatingOrder, setCreatingOrder] = useState(false);

  useEffect(() => {
    void getRestaurantWorkspace().then((result) => {
      if (result.error) {
        setWorkspaceError(result.error);
        return;
      }
      setWorkspace(result.data);
    });
    void getRestaurantSetupProgress().then((result) => {
      if (!result.error && result.data) {
        setSetupProgress(result.data.progress);
      }
    });
    void getRestaurantMenuItemsForOwner().then((result) => {
      if (!result.error) {
        setMenuItems(result.data);
      }
    });
    void getRestaurantDealsForOwner().then((result) => {
      if (!result.error) {
        setDeals(result.data);
      }
    });
  }, []);

  const selectedCount =
    Object.values(menuQty).reduce((a, b) => a + b, 0) + Object.values(dealQty).reduce((a, b) => a + b, 0);
  const selectedTotal = useMemo(() => {
    const menuTotal = menuItems.reduce((sum, item) => {
      const q = menuQty[item.id] ?? 0;
      return sum + q * Number(item.price ?? 0);
    }, 0);
    const dealsTotal = deals.reduce((sum, deal) => {
      const q = dealQty[deal.id] ?? 0;
      return sum + q * Number(deal.dealPrice ?? 0);
    }, 0);
    return menuTotal + dealsTotal;
  }, [deals, dealQty, menuItems, menuQty]);

  const onCreateOrder = async () => {
    setOrderMsg(null);
    if (selectedCount === 0) {
      setOrderMsg("Select at least one menu item or deal.");
      return;
    }
    setCreatingOrder(true);
    const menuLines = Object.entries(menuQty)
      .filter(([, q]) => q > 0)
      .map(([id, quantity]) => ({ id, quantity }));
    const dealLines = Object.entries(dealQty)
      .filter(([, q]) => q > 0)
      .map(([id, quantity]) => ({ id, quantity }));

    const result = await createRestaurantOrderForOwner({
      menuLines,
      dealLines,
    });
    setCreatingOrder(false);
    if (result.error || !result.orderNumber) {
      setOrderMsg(result.error ?? "Unable to create order.");
      return;
    }
    setOrderMsg(`Order ${result.orderNumber} created.`);
    navigate("/restaurant/orders", { state: { createdOrderNumber: result.orderNumber } });
  };

  return (
    <main className="mx-auto grid max-w-7xl gap-6 px-4 py-8 md:grid-cols-12 md:px-8">
      <Card className="p-4 md:col-span-9 md:p-5">
        <h1 className="text-2xl font-semibold">Restaurant Operations Dashboard</h1>
        <p className="mt-2 text-sm text-slate-300">
          Manage live orders, kitchen queue, and delivery riders.
        </p>
        <div className="mt-5 grid gap-3 md:grid-cols-3">
          {[
            ["Today Orders", "124"],
            ["Active Deliveries", "12"],
            ["Revenue", "PKR 324,900"],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl border border-neutral-150 bg-neutral-100 p-4">
              <p className="text-xs text-orange-100">{label}</p>
              <p className="mt-1 text-lg font-semibold ">{value}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 rounded-xl border border-neutral-150 bg-neutral-100 p-4">
          <div className="mb-2 flex items-center justify-between text-sm text-orange-500">
            <span>Setup Completion</span>
            <span>
              {setupProgress.completed}/{setupProgress.total}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-900">
            <div className="h-full bg-orange-500" style={{ width: `${setupProgress.percentage}%` }} />
          </div>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-neutral-150 bg-neutral-100 p-4">
            <h2 className="text-sm font-semibold text-white">Menu items</h2>
            <p className="mt-1 text-xs text-slate-400">
              Tap a card to add (qty 1). Use + / − to change quantity (max 99).
            </p>
            <div className="mt-3 max-h-80 space-y-2 overflow-y-auto pr-1">
              {menuItems.filter((item) => item.isAvailable).map((item) => {
                const qty = menuQty[item.id] ?? 0;
                const selected = qty > 0;
                return (
                  <div
                    key={item.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      setMenuQty((prev) => {
                        const current = prev[item.id] ?? 0;
                        if (current > 0) {
                          const { [item.id]: _, ...rest } = prev;
                          return rest;
                        }
                        return { ...prev, [item.id]: 1 };
                      });
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        (e.currentTarget as HTMLDivElement).click();
                      }
                    }}
                    className={`w-full cursor-pointer rounded-xl border p-3 text-left ${
                      selected ? "border-orange-500/50 bg-orange-100" : "border-slate-100/10 bg-white"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold !text-black">{item.name}</p>
                        <p className="text-xs !text-black">PKR {item.price} each</p>
                      </div>
                      {selected ? (
                        <div
                          className="flex shrink-0 items-center gap-1 rounded-lg border border-slate-100 bg-white px-1 py-0.5"
                          onClick={(e) => e.stopPropagation()}
                          onKeyDown={(e) => e.stopPropagation()}
                        >
                          <Button
                            type="button"
                            aria-label="Decrease quantity"
                            variant="ghost"
                            size="icon-xs"
                            className="text-black hover:bg-white/10"
                            onClick={() => {
                              setMenuQty((prev) => {
                                const current = prev[item.id] ?? 0;
                                if (current <= 1) {
                                  const { [item.id]: _, ...rest } = prev;
                                  return rest;
                                }
                                return { ...prev, [item.id]: current - 1 };
                              });
                            }}
                          >
                            <Minus size={14} />
                          </Button>
                          <span className="min-w-[1.25rem] text-center text-xs font-semibold text-black">{qty}</span>
                          <Button
                            type="button"
                            aria-label="Increase quantity"
                            variant="ghost"
                            size="icon-xs"
                            className="text-black hover:bg-white/10"
                            onClick={() => {
                              setMenuQty((prev) => ({
                                ...prev,
                                [item.id]: Math.min(99, (prev[item.id] ?? 0) + 1),
                              }));
                            }}
                          >
                            <Plus size={14} />
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl border border-neutral-150 bg-neutral-100 p-4">
            <h2 className="text-sm font-semibold text-white">Deals</h2>
            <p className="mt-1 text-xs text-slate-400">
              Tap a deal to add (qty 1). Use + / − to change quantity (max 99).
            </p>
            <div className="mt-3 max-h-80 space-y-2 overflow-y-auto pr-1">
              {deals.filter((deal) => deal.isActive).map((deal) => {
                const qty = dealQty[deal.id] ?? 0;
                const selected = qty > 0;
                return (
                  <div
                    key={deal.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      setDealQty((prev) => {
                        const current = prev[deal.id] ?? 0;
                        if (current > 0) {
                          const { [deal.id]: _, ...rest } = prev;
                          return rest;
                        }
                        return { ...prev, [deal.id]: 1 };
                      });
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        (e.currentTarget as HTMLDivElement).click();
                      }
                    }}
                    className={`w-full cursor-pointer rounded-xl border p-3 text-left ${
                      selected ? "border-orange-500/50 bg-orange-100" : "border-slate-100 bg-white"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold !text-black">{deal.title}</p>
                        <p className="text-xs !text-black">PKR {deal.dealPrice} each</p>
                      </div>
                      {selected ? (
                        <div
                          className="flex shrink-0 items-center gap-1 rounded-lg border border-white/15 bg-white px-1 py-0.5"
                          onClick={(e) => e.stopPropagation()}
                          onKeyDown={(e) => e.stopPropagation()}
                        >
                          <Button
                            type="button"
                            aria-label="Decrease quantity"
                            variant="ghost"
                            size="icon-xs"
                            className="text-black hover:bg-white/10"
                            onClick={() => {
                              setDealQty((prev) => {
                                const current = prev[deal.id] ?? 0;
                                if (current <= 1) {
                                  const { [deal.id]: _, ...rest } = prev;
                                  return rest;
                                }
                                return { ...prev, [deal.id]: current - 1 };
                              });
                            }}
                          >
                            <Minus size={14} />
                          </Button>
                          <span className="min-w-[1.25rem] text-center text-xs font-semibold text-black">{qty}</span>
                          <Button
                            type="button"
                            aria-label="Increase quantity"
                            variant="ghost"
                            size="icon-xs"
                            className="text-black hover:bg-white/10"
                            onClick={() => {
                              setDealQty((prev) => ({
                                ...prev,
                                [deal.id]: Math.min(99, (prev[deal.id] ?? 0) + 1),
                              }));
                            }}
                          >
                            <Plus size={14} />
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </Card>

      <Card className="fixed right-38 top-22 p-4 md:col-span-2 md:p-5">
        <h2 className="font-semibold">Subdomain & QR</h2>
        <p className="mt-2 break-all text-sm text-slate-300">
          {workspace ? workspace.subdomainUrl : "Loading subdomain..."}
        </p>
        {workspaceError ? <p className="mt-2 text-sm text-rose-300">{workspaceError}</p> : null}
        <div className="mt-4 rounded-xl border border-dashed border-white/20 p-4 text-center text-sm text-slate-300">
          {workspace?.qrCodeUrl ? (
            <img
              src={workspace.qrCodeUrl}
              alt="Restaurant QR code"
              className="mx-auto h-52 w-52 rounded-lg border border-white/10 bg-white p-2"
            />
          ) : (
            "QR code will appear here"
          )}
        </div>

        <div className="mt-6 rounded-xl border border-orange-500/50 bg-orange-100 p-4">
          <h3 className="text-sm font-semibold text-black">Create new order</h3>
          <p className="mt-2 text-xs text-black/70">Total units (sum of quantities): {selectedCount}</p>
          <p className="text-xs text-black/70">Estimated total: PKR {selectedTotal.toFixed(2)}</p>
          {orderMsg ? (
            <p className={`mt-2 text-xs ${orderMsg.includes("created") ? "!text-red-500" : "!text-blue-500"}`}>
              {orderMsg}
            </p>
          ) : null}
          <Button
            type="button"
            variant="default"
            onClick={() => void onCreateOrder()}
            disabled={creatingOrder}
            className="mt-3 w-full text-sm font-semibold text-white"
          >
            {creatingOrder ? "Creating..." : "Create order and open orders"}
          </Button>
        </div>
      </Card>
    </main>
  );
}
