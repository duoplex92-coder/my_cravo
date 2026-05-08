import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { jsPDF } from "jspdf";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  completeRestaurantOrderForOwner,
  deleteRestaurantOrderForOwner,
  getRestaurantBrandLogoForOwner,
  getRestaurantDealsForOwner,
  getRestaurantMenuItemsForOwner,
  getRestaurantOrdersForOwner,
  getRestaurantProfileForOwner,
  updateRestaurantOrderItemsForOwner,
} from "@/lib/api";

export function RestaurantOrdersPage() {
  const location = useLocation();
  const createdOrderNumber = (location.state as { createdOrderNumber?: string } | null)?.createdOrderNumber;
  const [orders, setOrders] = useState<
    Array<{
      id: string;
      orderNumber: string;
      status: string;
      paymentStatus: string;
      totalAmount: number;
      createdAt: string;
      customerName?: string;
      customerPhone?: string;
      customerEmail?: string;
      customerAddress?: string;
      isDeliveryOrder?: boolean;
      items: Array<{ itemName: string; quantity: number; unitPrice: number }>;
    }>
  >([]);
  const [error, setError] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [editingItems, setEditingItems] = useState<Array<{ itemName: string; quantity: number; unitPrice: number }>>([]);
  const [availableMenuItems, setAvailableMenuItems] = useState<Array<{ id: string; name: string; price: number }>>([]);
  const [availableDeals, setAvailableDeals] = useState<Array<{ id: string; title: string; dealPrice: number }>>([]);
  const [selectedMenuToAdd, setSelectedMenuToAdd] = useState("");
  const [selectedDealToAdd, setSelectedDealToAdd] = useState("");
  const [restaurantProfile, setRestaurantProfile] = useState({
    name: "Restaurant",
    phone: "",
    email: "",
  });
  const [restaurantLogoUrl, setRestaurantLogoUrl] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"newest" | "oldest" | "amount_high" | "amount_low">("newest");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "completed">("all");
  const [activeOrderTab, setActiveOrderTab] = useState<"all" | "live" | "delivery">("all");
  const [salesRange, setSalesRange] = useState<"daily" | "weekly" | "monthly">("daily");
  const [nowMs, setNowMs] = useState(() => Date.now());

  const loadOrders = () => {
    void getRestaurantOrdersForOwner().then((result) => {
      if (result.error) {
        setError(result.error);
        return;
      }
      setError(null);
      setOrders(result.data);
    });
  };

  useEffect(() => {
    loadOrders();
    void getRestaurantMenuItemsForOwner().then((result) => {
      if (!result.error) {
        setAvailableMenuItems(
          result.data.filter((item: any) => item.isAvailable).map((item: any) => ({
            id: item.id,
            name: item.name,
            price: item.price,
          })),
        );
      }
    });
    void getRestaurantDealsForOwner().then((result) => {
      if (!result.error) {
        setAvailableDeals(
          result.data.filter((deal) => deal.isActive).map((deal) => ({
            id: deal.id,
            title: deal.title,
            dealPrice: deal.dealPrice,
          })),
        );
      }
    });
    void getRestaurantProfileForOwner().then((result) => {
      if (!result.error && result.data) {
        setRestaurantProfile(result.data);
      }
    });
    void getRestaurantBrandLogoForOwner().then((result) => {
      if (!result.error) {
        setRestaurantLogoUrl(result.data ?? "");
      }
    });
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const totalOrders = orders.length;
  const { salesWindowStartMs, salesWindowEndMs } = (() => {
    const now = new Date(nowMs);
    if (salesRange === "daily") {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
      const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
      return { salesWindowStartMs: start, salesWindowEndMs: end };
    }
    if (salesRange === "weekly") {
      const day = now.getDay();
      const diffToMonday = day === 0 ? 6 : day - 1;
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToMonday).getTime();
      const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToMonday + 7).getTime();
      return { salesWindowStartMs: start, salesWindowEndMs: end };
    }
    const start = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 1).getTime();
    return { salesWindowStartMs: start, salesWindowEndMs: end };
  })();
  const totalSales = orders
    .filter((order) => {
      const orderMs = new Date(order.createdAt).getTime();
      return Number.isFinite(orderMs) && orderMs >= salesWindowStartMs && orderMs < salesWindowEndMs;
    })
    .reduce((sum, order) => sum + order.totalAmount, 0);

  const onEditOrder = (order: {
    id: string;
    orderNumber: string;
    items: Array<{ itemName: string; quantity: number; unitPrice: number }>;
  }) => {
    if (editingOrderId === order.id) {
      setEditingOrderId(null);
      setEditingItems([]);
      return;
    }
    setEditingOrderId(order.id);
    setEditingItems(order.items.map((item) => ({ ...item })));
    setActionMsg(`Editing order #${order.orderNumber}. Add/remove items and save.`);
  };

  const onDeleteOrder = async (order: { id: string; orderNumber: string }) => {
    const confirmed = window.confirm(`Delete order #${order.orderNumber}?`);
    if (!confirmed) return;
    const result = await deleteRestaurantOrderForOwner(order.id);
    if (result.error) {
      setActionMsg(result.error);
      return;
    }
    setActionMsg(`Order #${order.orderNumber} deleted.`);
    loadOrders();
  };

  const onCompleteOrder = async (order: { id: string; orderNumber: string }) => {
    const result = await completeRestaurantOrderForOwner(order.id);
    if (result.error) {
      setActionMsg(result.error);
      return;
    }
    setActionMsg(`Order #${order.orderNumber} marked complete.`);
    loadOrders();
  };

  const onSaveEditedItems = async (order: { id: string; orderNumber: string }) => {
    if (editingItems.length === 0) {
      setActionMsg("Order must contain at least one item.");
      return;
    }
    const sanitized = editingItems
      .filter((item) => item.itemName.trim().length > 0)
      .map((item) => ({
        itemName: item.itemName.trim(),
        quantity: Math.max(1, Math.round(Number(item.quantity) || 1)),
        unitPrice: Math.max(0, Number(item.unitPrice) || 0),
      }));
    if (sanitized.length === 0) {
      setActionMsg("Order must contain at least one valid item.");
      return;
    }
    const result = await updateRestaurantOrderItemsForOwner({
      orderId: order.id,
      items: sanitized,
    });
    if (result.error) {
      setActionMsg(result.error);
      return;
    }
    const updatedTotal = sanitized.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
    setOrders((current) =>
      current.map((row) =>
        row.id === order.id
          ? {
              ...row,
              items: sanitized,
              totalAmount: updatedTotal,
            }
          : row,
      ),
    );
    setActionMsg(`Order #${order.orderNumber} updated.`);
    setEditingOrderId(null);
    setEditingItems([]);
    setSelectedMenuToAdd("");
    setSelectedDealToAdd("");
    loadOrders();
  };

  const onPrintOrder = (order: {
    orderNumber: string;
    status: string;
    paymentStatus: string;
    createdAt: string;
    totalAmount: number;
    customerName?: string;
    customerPhone?: string;
    customerEmail?: string;
    customerAddress?: string;
    isDeliveryOrder?: boolean;
    items: Array<{ itemName: string; quantity: number; unitPrice: number }>;
  }) => {
    const estimatedHeight = Math.max(160, 90 + order.items.length * 8);
    const doc = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: [80, estimatedHeight],
    });
    const pageHeight = doc.internal.pageSize.getHeight();
    const pageWidth = doc.internal.pageSize.getWidth();
    let y = 8;

    doc.setFontSize(12);
    doc.text(restaurantProfile.name || "Restaurant", 14, y);
    y += 5;
    doc.setFontSize(8);
    if (restaurantProfile.phone) {
      doc.text(`Phone: ${restaurantProfile.phone}`, 14, y);
      y += 4;
    }
    if (restaurantProfile.email) {
      doc.text(`Email: ${restaurantProfile.email}`, 14, y);
      y += 4;
    }

    y += 1;
    doc.setFontSize(11);
    doc.text(`Order #${order.orderNumber}`, 14, y);
    y += 5;
    doc.setFontSize(8);
    doc.text(`Date: ${new Date(order.createdAt).toLocaleString()}`, 14, y);
    y += 4;
    doc.text(`Status: ${order.status} | Payment: ${order.paymentStatus}`, 14, y);
    y += 5;
    if (order.isDeliveryOrder) {
      doc.setFontSize(9);
      doc.text("Delivery Info", 14, y);
      y += 4;
      doc.setFontSize(8);
      doc.text(`Customer: ${order.customerName?.trim() || "-"}`, 14, y);
      y += 4;
      doc.text(`Phone: ${order.customerPhone?.trim() || "-"}`, 14, y);
      y += 4;
      if ((order.customerEmail ?? "").trim()) {
        doc.text(`Email: ${order.customerEmail?.trim()}`, 14, y);
        y += 4;
      }
      doc.text(`Address: ${order.customerAddress?.trim() || "-"}`, 14, y);
      y += 5;
    }

    doc.setFontSize(9);
    doc.text("Items", 14, y);
    y += 4;

    doc.setFontSize(8);
    doc.text("Item", 14, y);
    const qtyColumnX = pageWidth - 24;
    const amountColumnX = pageWidth - 8;
    doc.text("Qty", qtyColumnX, y, { align: "right" });
    doc.text("Amount", amountColumnX, y, { align: "right" });
    y += 1;
    doc.line(14, y, pageWidth - 14, y);
    y += 4;

    for (const item of order.items) {
      const amount = (item.unitPrice * item.quantity).toFixed(2);
      const wrappedName = doc.splitTextToSize(item.itemName, pageWidth - 40);
      const rowHeight = Math.max(4, wrappedName.length * 4);

      if (y + rowHeight > pageHeight - 14) {
        doc.addPage();
        y = 8;
      }

      doc.text(wrappedName, 14, y);
      doc.text(String(item.quantity), qtyColumnX, y, { align: "right" });
      doc.text(`PKR ${amount}`, amountColumnX, y, { align: "right" });
      y += rowHeight;
    }

    y += 2;
    if (y > pageHeight - 14) {
      doc.addPage();
      y = 8;
    }
    doc.line(14, y, pageWidth - 14, y);
    y += 5;
    doc.setFontSize(10);
    doc.text(`Total: PKR ${order.totalAmount.toFixed(2)}`, pageWidth - 14, y, { align: "right" });

    doc.setFontSize(9);
    doc.text("Thank you!", pageWidth / 2, pageHeight - 6, { align: "center" });

    doc.save(`order-${order.orderNumber}.pdf`);
    setActionMsg(`PDF downloaded for order #${order.orderNumber}.`);
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const searchedOrders = orders.filter((order) => {
    if (!normalizedQuery) return true;
    const inOrderNo = order.orderNumber.toLowerCase().includes(normalizedQuery);
    const inStatus = order.status.toLowerCase().includes(normalizedQuery);
    const inPayment = order.paymentStatus.toLowerCase().includes(normalizedQuery);
    const inCustomer = `${order.customerName ?? ""} ${order.customerPhone ?? ""} ${order.customerEmail ?? ""} ${order.customerAddress ?? ""}`
      .toLowerCase()
      .includes(normalizedQuery);
    const inItems = order.items.some((item) => item.itemName.toLowerCase().includes(normalizedQuery));
    return inOrderNo || inStatus || inPayment || inCustomer || inItems;
  });

  const filteredByStatus = searchedOrders.filter((order) => {
    if (statusFilter === "all") return true;
    if (statusFilter === "active") return order.status !== "delivered";
    return order.status === "delivered";
  });

  const sortedOrders = [...filteredByStatus].sort((a, b) => {
    if (sortBy === "oldest") {
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    }
    if (sortBy === "amount_high") {
      return b.totalAmount - a.totalAmount;
    }
    if (sortBy === "amount_low") {
      return a.totalAmount - b.totalAmount;
    }
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  const activeOrders = sortedOrders.filter((order) => order.status !== "delivered");
  const liveOrders = activeOrders.filter((order) => !order.isDeliveryOrder);
  const deliveryOrders = activeOrders.filter((order) => Boolean(order.isDeliveryOrder));
  const completedOrders = sortedOrders.filter((order) => order.status === "delivered");
  const formatOrderDate = (value: string) =>
    new Date(value).toLocaleString([], {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  const getOrderTimerLabel = (createdAt: string) => {
    const createdAtMs = new Date(createdAt).getTime();
    if (!Number.isFinite(createdAtMs)) {
      return "Delay";
    }
    const remainingMs = createdAtMs + 25 * 60 * 1000 - nowMs;
    if (remainingMs <= 0) {
      return "Delay";
    }
    const remainingSeconds = Math.floor(remainingMs / 1000);
    const mins = Math.floor(remainingSeconds / 60);
    const secs = remainingSeconds % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  };
  const getOrderTimerStyleClass = (createdAt: string) => {
    const createdAtMs = new Date(createdAt).getTime();
    if (!Number.isFinite(createdAtMs)) {
      return "bg-rose-100 text-rose-700";
    }
    const remainingMs = createdAtMs + 25 * 60 * 1000 - nowMs;
    if (remainingMs <= 0 || remainingMs <= 10 * 60 * 1000) {
      return "bg-rose-100 text-rose-700";
    }
    return "bg-emerald-100 text-emerald-700";
  };

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 md:px-8">
      <Card className="p-4 md:p-5">
        <div className="flex items-center gap-3">
          {restaurantLogoUrl ? (
            <img
              src={restaurantLogoUrl}
              alt={`${restaurantProfile.name} logo`}
              className="h-12 w-12 rounded-lg border border-white/10 object-cover"
            />
          ) : (
            <div className="h-12 w-12 rounded-lg border border-white/10 bg-slate-800" />
          )}
          <div>
            <h1 className="text-2xl font-semibold">{restaurantProfile.name}</h1>
            <p className="text-xs text-slate-700">Restaurant Orders</p>
          </div>
        </div>
        <p className="mt-2 text-sm text-slate-700">
          All generated orders with order number and full menu/deal item details.
        </p>
        {createdOrderNumber ? (
          <div className="mt-3 inline-flex items-center gap-2 rounded-lg border border-emerald-300 bg-emerald-100 px-3 py-2 text-sm font-medium text-emerald-800">
            <span
              className="h-2.5 w-2.5 rounded-full bg-emerald-600 animate-pulse"
              style={{ animationDuration: "2s" }}
              aria-hidden
            />
            <span>New order created: #{createdOrderNumber}</span>
          </div>
        ) : null}
        {error ? <p className="mt-3 text-sm text-rose-700">{error}</p> : null}
        {actionMsg ? (
          <p className={`mt-3 text-sm ${actionMsg.includes("Invalid") || actionMsg.includes("Unable") ? "text-rose-300" : "text-emerald-300"}`}>
            {actionMsg}
          </p>
        ) : null}
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <div className="rounded-xl border border-neutral-200 bg-neutral-100 p-4">
            <p className="text-xs">Total Orders</p>
            <p className="mt-1 text-xl font-semibold">{totalOrders}</p>
          </div>
          <div className="rounded-xl border border-neutral-200 bg-neutral-100 p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs">Total Sales</p>
              <select
                value={salesRange}
                onChange={(e) => setSalesRange(e.target.value as "daily" | "weekly" | "monthly")}
                className="rounded-md border border-neutral-200 bg-white px-2 py-1 text-[11px] font-medium text-black outline-none ring-orange-500 focus:ring"
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </div>
            <p className="mt-1 text-xl font-semibold text-emerald-700">PKR {totalSales.toFixed(2)}</p>
          </div>
        </div>
      </Card>

      <Card className="p-4 md:p-5">
        <h2 className="text-sm font-semibold">Search & Filters</h2>
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by order #, status, payment, item..."
            className="rounded-lg border border-neutral-200 bg-neutral-100 px-3 py-2 text-sm text-black outline-none ring-orange-500 focus:ring"
          />
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as "newest" | "oldest" | "amount_high" | "amount_low")}
            className="rounded-lg border border-neutral-200 bg-neutral-100 px-3 py-2 text-sm text-black outline-none ring-orange-500 focus:ring"
          >
            <option value="newest">Sort: Newest first</option>
            <option value="oldest">Sort: Oldest first</option>
            <option value="amount_high">Sort: Amount high to low</option>
            <option value="amount_low">Sort: Amount low to high</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "all" | "active" | "completed")}
            className="rounded-lg border border-neutral-200 bg-neutral-100 px-3 py-2 text-sm text-black outline-none ring-orange-500 focus:ring"
          >
            <option value="all">Filter: All orders</option>
            <option value="active">Filter: Active only</option>
            <option value="completed">Filter: Completed only</option>
          </select>
        </div>
      </Card>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold">Active Orders</h2>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            onClick={() => setActiveOrderTab("all")}
            variant="outline"
            size="sm"
            className={`rounded-full px-3 py-1 text-xs ${
              activeOrderTab === "all"
                ? "border-orange-500 bg-orange-100 text-orange-500"
                : "border-neutral-200 text-slate-700"
            }`}
          >
            All
          </Button>
          <Button
            type="button"
            onClick={() => setActiveOrderTab("live")}
            variant="outline"
            size="sm"
            className={`rounded-full px-3 py-1 text-xs ${
              activeOrderTab === "live"
                ? "border-orange-500 bg-orange-100 text-orange-500"
                : "border-neutral-200 text-slate-700"
            }`}
          >
            Live order
          </Button>
          <Button
            type="button"
            onClick={() => setActiveOrderTab("delivery")}
            variant="outline"
            size="sm"
            className={`rounded-full px-3 py-1 text-xs ${
              activeOrderTab === "delivery"
                ? "border-orange-500 bg-orange-100 text-orange-500"
                : "border-neutral-200 text-slate-700"
            }`}
          >
            Delivery order
          </Button>
        </div>
        </div>

        {activeOrderTab === "all" && activeOrders.length === 0 ? (
          <Card className="p-4">
            <p className="text-sm">No active orders.</p>
          </Card>
        ) : null}

        {(activeOrderTab === "all" || activeOrderTab === "live") ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          <h3 className="col-span-full text-xs font-semibold uppercase tracking-wide text-emerald-700">1. Live order</h3>
          {liveOrders.length === 0 ? (
            <Card className="p-4">
              <p className="text-sm text-slate-700">No live orders.</p>
            </Card>
          ) : (
            liveOrders.map((order) => (
              <Card key={order.id} className="border border-neutral-200 bg-white p-4 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-base font-semibold text-black">Order #{order.orderNumber}</p>
                    <p className="text-xs text-slate-500">{formatOrderDate(order.createdAt)}</p>
                  </div>
                  <div
                    className={`flex min-w-[64px] items-center justify-center rounded-full px-2 py-1 text-xs font-semibold ${getOrderTimerStyleClass(order.createdAt)}`}
                    title="25 minute order timer"
                  >
                    {getOrderTimerLabel(order.createdAt)}
                  </div>
                </div>
                <div className="mt-3 rounded-xl border border-neutral-200 bg-white p-3">
                  <div className="mb-2 flex items-center gap-2">
                    <Button type="button" variant="outline" size="xs" onClick={() => void onEditOrder(order)} className="text-[11px] text-slate-700">
                      {editingOrderId === order.id ? "Cancel edit" : "Edit"}
                    </Button>
                    <Button type="button" variant="outline" size="xs" onClick={() => onPrintOrder(order)} className="border-sky-300/40 text-[11px] text-sky-500 hover:bg-sky-500/20">Print</Button>
                    <span className="ml-auto" />
                    <Button type="button" variant="outline" size="xs" onClick={() => void onDeleteOrder(order)} className="border-rose-300/40 text-[11px] text-rose-500 hover:bg-rose-500/20">Delete</Button>
                    <Button type="button" variant="outline" size="xs" onClick={() => void onCompleteOrder(order)} className="border-emerald-300/40 text-[11px] text-emerald-500 hover:bg-emerald-500/20">Complete</Button>
                  </div>
                  <p className="mb-2 text-xs font-semibold">Items</p>
                  <div className="space-y-1">
                    {(editingOrderId === order.id ? editingItems : order.items).map((item, index) => (
                      <div key={`${order.id}-${index}`} className="flex items-center justify-between text-xs">
                        {editingOrderId === order.id ? (
                          <div className="grid w-full gap-2 md:grid-cols-[1fr_100px_120px_auto]">
                            <Input value={item.itemName} onChange={(e) => setEditingItems((current) => current.map((row, rowIndex) => (rowIndex === index ? { ...row, itemName: e.target.value } : row)))} className="h-8 rounded border border-white/10 bg-slate-900 px-2 py-1 text-xs" />
                            <Input type="number" min={1} value={item.quantity} onChange={(e) => setEditingItems((current) => current.map((row, rowIndex) => (rowIndex === index ? { ...row, quantity: Number(e.target.value) || 1 } : row)))} className="h-8 rounded border border-white/10 bg-slate-900 px-2 py-1 text-xs text-white" />
                            <Input type="number" min={0} step="0.01" value={item.unitPrice} onChange={(e) => setEditingItems((current) => current.map((row, rowIndex) => (rowIndex === index ? { ...row, unitPrice: Number(e.target.value) || 0 } : row)))} className="h-8 rounded border border-white/10 bg-slate-900 px-2 py-1 text-xs text-white" />
                            <Button type="button" variant="outline" size="xs" onClick={() => setEditingItems((current) => current.filter((_, rowIndex) => rowIndex !== index))} className="h-8 border-rose-300/40 text-[11px] text-rose-200 hover:bg-rose-500/20">Remove</Button>
                          </div>
                        ) : (
                          <div className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                            <span className="truncate pr-2" title={`${item.itemName} x${item.quantity}`}>
                              {item.itemName} x{item.quantity}
                            </span>
                            <span className="whitespace-nowrap text-right">PKR {(item.unitPrice * item.quantity).toFixed(2)}</span>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                  {editingOrderId === order.id ? (
                    <div className="mt-3 space-y-2 rounded-lg border border-white/10 bg-slate-900/50 p-2">
                      <div className="grid gap-2 md:grid-cols-[1fr_auto]">
                        <select value={selectedMenuToAdd} onChange={(e) => setSelectedMenuToAdd(e.target.value)} className="rounded border border-white/10 bg-slate-900 px-2 py-1 text-xs text-white">
                          <option value="">Select menu item to add</option>
                          {availableMenuItems.map((item) => (
                            <option key={item.id} value={item.id}>{item.name} - PKR {item.price}</option>
                          ))}
                        </select>
                        <Button type="button" variant="outline" size="xs" onClick={() => { const target = availableMenuItems.find((item) => item.id === selectedMenuToAdd); if (!target) return; setEditingItems((current) => [...current, { itemName: target.name, quantity: 1, unitPrice: Number(target.price ?? 0) }]); setSelectedMenuToAdd(""); }} className="border-violet-300/40 text-[11px] text-violet-200 hover:bg-violet-500/20">Add menu item</Button>
                      </div>
                      <div className="grid gap-2 md:grid-cols-[1fr_auto]">
                        <select value={selectedDealToAdd} onChange={(e) => setSelectedDealToAdd(e.target.value)} className="rounded border border-white/10 bg-slate-900 px-2 py-1 text-xs text-white">
                          <option value="">Select deal to add</option>
                          {availableDeals.map((deal) => (
                            <option key={deal.id} value={deal.id}>{deal.title} - PKR {deal.dealPrice}</option>
                          ))}
                        </select>
                        <Button type="button" variant="outline" size="xs" onClick={() => { const target = availableDeals.find((deal) => deal.id === selectedDealToAdd); if (!target) return; setEditingItems((current) => [...current, { itemName: `Deal: ${target.title}`, quantity: 1, unitPrice: Number(target.dealPrice ?? 0) }]); setSelectedDealToAdd(""); }} className="border-amber-300/40 text-[11px] text-amber-200 hover:bg-amber-500/20">Add deal</Button>
                      </div>
                      <Button type="button" size="sm" onClick={() => void onSaveEditedItems(order)} className="bg-emerald-500 text-xs font-semibold text-slate-900 hover:bg-emerald-400">Save updated items</Button>
                      <div className="border-t border-white/10 pt-2 text-right text-sm font-semibold text-amber-200">Editing total: PKR {editingItems.reduce((sum, item) => sum + Math.max(0, Number(item.unitPrice) || 0) * Math.max(1, Math.round(Number(item.quantity) || 1)), 0).toFixed(2)}</div>
                    </div>
                  ) : null}
                  <div className="mt-3 border-t border-black/10 pt-2 text-right text-sm font-semibold text-emerald-700">Total: PKR {order.totalAmount.toFixed(2)}</div>
                </div>
              </Card>
            ))
          )}
        </div>
        ) : null}

        {(activeOrderTab === "all" || activeOrderTab === "delivery") ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          <h3 className="col-span-full text-xs font-semibold uppercase tracking-wide text-amber-500">2. Delivery order</h3>
          {deliveryOrders.length === 0 ? (
            <Card className="p-4">
              <p className="text-sm text-slate-700">No delivery orders.</p>
            </Card>
          ) : (
            deliveryOrders.map((order) => (
              <Card key={order.id} className="border border-neutral-200 bg-white p-4 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-base font-semibold text-black">Order #{order.orderNumber}</p>
                    <p className="text-xs text-slate-500">{formatOrderDate(order.createdAt)}</p>
                  </div>
                  <div
                    className={`flex min-w-[64px] items-center justify-center rounded-full px-2 py-1 text-xs font-semibold ${getOrderTimerStyleClass(order.createdAt)}`}
                    title="25 minute order timer"
                  >
                    {getOrderTimerLabel(order.createdAt)}
                  </div>
                </div>
                <div className="mt-3 space-y-1.5 rounded-xl border border-orange-300 bg-orange-100 p-3 text-xs text-slate-700">
                  <p><span className="text-slate-600">Customer:</span> {order.customerName || "-"}</p>
                  <p><span className="text-slate-600">Phone:</span> {order.customerPhone || "-"}</p>
                  <p><span className="text-slate-600">Email:</span> {order.customerEmail || "-"}</p>
                  <p><span className="text-slate-600">Address:</span> {order.customerAddress || "-"}</p>
                </div>
                <div className="mt-3 rounded-xl border border-neutral-200 bg-white p-3">
                  <div className="mb-2 flex items-center gap-2">
                    <Button type="button" variant="outline" size="xs" onClick={() => void onEditOrder(order)} className="text-[11px] text-slate-700">{editingOrderId === order.id ? "Cancel edit" : "Edit"}</Button>
                    <Button type="button" variant="outline" size="xs" onClick={() => onPrintOrder(order)} className="border-sky-300/40 text-[11px] text-sky-500 hover:bg-sky-500/20">Print</Button>
                    <span className="ml-auto" />
                    <Button type="button" variant="outline" size="xs" onClick={() => void onDeleteOrder(order)} className="border-rose-300/40 text-[11px] text-rose-500 hover:bg-rose-500/20">Delete</Button>
                    <Button type="button" variant="outline" size="xs" onClick={() => void onCompleteOrder(order)} className="border-emerald-300/40 text-[11px] text-emerald-500 hover:bg-emerald-500/20">Complete</Button>
                  </div>
                  <p className="mb-2 text-xs font-semibold">Items</p>
                  <div className="space-y-1">
                    {(editingOrderId === order.id ? editingItems : order.items).map((item, index) => (
                      <div key={`${order.id}-${index}`} className="flex items-center justify-between text-xs">
                        {editingOrderId === order.id ? (
                          <div className="grid w-full gap-2 md:grid-cols-[1fr_100px_120px_auto]">
                            <Input value={item.itemName} onChange={(e) => setEditingItems((current) => current.map((row, rowIndex) => (rowIndex === index ? { ...row, itemName: e.target.value } : row)))} className="h-8 rounded border border-white/10 bg-slate-900 px-2 py-1 text-xs text-white" />
                            <Input type="number" min={1} value={item.quantity} onChange={(e) => setEditingItems((current) => current.map((row, rowIndex) => (rowIndex === index ? { ...row, quantity: Number(e.target.value) || 1 } : row)))} className="h-8 rounded border border-white/10 bg-slate-900 px-2 py-1 text-xs text-white" />
                            <Input type="number" min={0} step="0.01" value={item.unitPrice} onChange={(e) => setEditingItems((current) => current.map((row, rowIndex) => (rowIndex === index ? { ...row, unitPrice: Number(e.target.value) || 0 } : row)))} className="h-8 rounded border border-white/10 bg-slate-900 px-2 py-1 text-xs text-white" />
                            <Button type="button" variant="outline" size="xs" onClick={() => setEditingItems((current) => current.filter((_, rowIndex) => rowIndex !== index))} className="h-8 border-rose-300/40 text-[11px] text-rose-200 hover:bg-rose-500/20">Remove</Button>
                          </div>
                        ) : (
                          <div className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                            <span className="truncate pr-2" title={`${item.itemName} x${item.quantity}`}>
                              {item.itemName} x{item.quantity}
                            </span>
                            <span className="whitespace-nowrap text-right">PKR {(item.unitPrice * item.quantity).toFixed(2)}</span>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                  {editingOrderId === order.id ? (
                    <div className="mt-3 space-y-2 rounded-lg border border-white/10 bg-slate-900/50 p-2">
                      <div className="grid gap-2 md:grid-cols-[1fr_auto]">
                        <select value={selectedMenuToAdd} onChange={(e) => setSelectedMenuToAdd(e.target.value)} className="rounded border border-white/10 bg-slate-900 px-2 py-1 text-xs text-white">
                          <option value="">Select menu item to add</option>
                          {availableMenuItems.map((item) => (
                            <option key={item.id} value={item.id}>{item.name} - PKR {item.price}</option>
                          ))}
                        </select>
                        <Button type="button" variant="outline" size="xs" onClick={() => { const target = availableMenuItems.find((item) => item.id === selectedMenuToAdd); if (!target) return; setEditingItems((current) => [...current, { itemName: target.name, quantity: 1, unitPrice: Number(target.price ?? 0) }]); setSelectedMenuToAdd(""); }} className="border-violet-300/40 text-[11px] text-violet-200 hover:bg-violet-500/20">Add menu item</Button>
                      </div>
                      <div className="grid gap-2 md:grid-cols-[1fr_auto]">
                        <select value={selectedDealToAdd} onChange={(e) => setSelectedDealToAdd(e.target.value)} className="rounded border border-white/10 bg-slate-900 px-2 py-1 text-xs text-white">
                          <option value="">Select deal to add</option>
                          {availableDeals.map((deal) => (
                            <option key={deal.id} value={deal.id}>{deal.title} - PKR {deal.dealPrice}</option>
                          ))}
                        </select>
                        <Button type="button" variant="outline" size="xs" onClick={() => { const target = availableDeals.find((deal) => deal.id === selectedDealToAdd); if (!target) return; setEditingItems((current) => [...current, { itemName: `Deal: ${target.title}`, quantity: 1, unitPrice: Number(target.dealPrice ?? 0) }]); setSelectedDealToAdd(""); }} className="border-amber-300/40 text-[11px] text-amber-200 hover:bg-amber-500/20">Add deal</Button>
                      </div>
                      <Button type="button" size="sm" onClick={() => void onSaveEditedItems(order)} className="bg-emerald-500 text-xs font-semibold text-slate-900 hover:bg-emerald-400">Save updated items</Button>
                      <div className="border-t border-white/10 pt-2 text-right text-sm font-semibold text-amber-200">Editing total: PKR {editingItems.reduce((sum, item) => sum + Math.max(0, Number(item.unitPrice) || 0) * Math.max(1, Math.round(Number(item.quantity) || 1)), 0).toFixed(2)}</div>
                    </div>
                  ) : null}
                  <div className="mt-3 border-t border-black/10 pt-2 text-right text-sm font-semibold text-emerald-700">Total: PKR {order.totalAmount.toFixed(2)}</div>
                </div>
              </Card>
            ))
          )}
        </div>
        ) : null}
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-slate-200">Completed Archive</h2>
        {completedOrders.length === 0 ? (
          <Card className="p-4">
            <p className="text-sm text-slate-400">No completed orders archived yet.</p>
          </Card>
        ) : (
          completedOrders.map((order) => (
            <Card key={order.id} className="p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-emerald-100">Order #{order.orderNumber}</p>
                <p className="text-xs text-slate-400">
                  {new Date(order.createdAt).toLocaleString()} • {order.status} • {order.paymentStatus}
                </p>
              </div>
              <div className="mt-3 rounded-xl border-neutral-100 bg-neutral-200 p-3">
                <div className="mb-2 flex items-center gap-2">
                  <Button
                    type="button"
                    onClick={() => onPrintOrder(order)}
                    variant="outline"
                    size="xs"
                    className="border-sky-300/40 text-[11px] text-sky-200 hover:bg-sky-500/20"
                  >
                    Print
                  </Button>
                </div>
                <p className="mb-2 text-xs font-semibold">Items</p>
                <div className="space-y-1">
                  {order.items.map((item, index) => (
                    <div key={`${order.id}-${index}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 text-xs">
                      <span className="truncate pr-2" title={`${item.itemName} x${item.quantity}`}>
                        {item.itemName} x{item.quantity}
                      </span>
                      <span className="whitespace-nowrap text-right">PKR {(item.unitPrice * item.quantity).toFixed(2)}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-3 border-t border-neutral-200 pt-2 text-right text-sm font-semibold text-emerald-700">
                  Total: PKR {order.totalAmount.toFixed(2)}
                </div>
              </div>
            </Card>
          ))
        )}
      </section>
    </main>
  );
}
