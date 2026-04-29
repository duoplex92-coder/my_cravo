import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { ChevronDown, Pencil, Trash2 } from "lucide-react";
import { NavLink } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ShellCard } from "@/components/ui/ShellCard";
import {
  deleteRestaurantMenuItemForOwner,
  deleteRestaurantDealForOwner,
  getRestaurantBrandLogoForOwner,
  getRestaurantDealsForOwner,
  getRestaurantMenuItemsForOwner,
  getRestaurantSchedule,
  getRestaurantSetupProgress,
  insertRestaurantDeal,
  insertRestaurantMenuItem,
  updateRestaurantBrandLogoForOwner,
  updateRestaurantMenuItemForOwner,
  updateRestaurantDealForOwner,
  uploadRestaurantBrandLogo,
  uploadRestaurantMenuImage,
  type RestaurantSchedule,
  updateRestaurantSchedule,
} from "@/lib/api";

const weekDays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

const timeOptions = Array.from({ length: 48 }, (_, index) => {
  const hour = Math.floor(index / 2)
    .toString()
    .padStart(2, "0");
  const minute = index % 2 === 0 ? "00" : "30";
  const value = `${hour}:${minute}`;
  return { value, label: value };
});

export function RestaurantOnboardingPage() {
  const [items, setItems] = useState<
    Array<{ key: string; label: string; completed: boolean; hint: string }>
  >([]);
  const [progress, setProgress] = useState({ completed: 0, total: 5, percentage: 0 });
  const [error, setError] = useState<string | null>(null);

  const [scheduleForm, setScheduleForm] = useState<RestaurantSchedule>({
    openingDays: [],
    openingTime: "",
    closingTime: "",
    deliveryEtaMinutes: 35,
    deliveryPrice: 250,
    restaurantAddress: "",
  });
  const [brandLogoFile, setBrandLogoFile] = useState<File | null>(null);
  const [brandLogoUrl, setBrandLogoUrl] = useState("");
  const [isScheduleEditing, setIsScheduleEditing] = useState(true);
  const [menuForm, setMenuForm] = useState({ name: "", price: "", description: "", isAvailable: true });
  const [menuImageFile, setMenuImageFile] = useState<File | null>(null);
  const [addedMenuItems, setAddedMenuItems] = useState<
    Array<{ id: string; imageUrl: string; name: string; price: number; description: string; isAvailable: boolean }>
  >([]);
  const [editingMenuItemId, setEditingMenuItemId] = useState<string | null>(null);
  const [dealForm, setDealForm] = useState({
    title: "",
    menuItemIds: [] as string[],
    dealPrice: "",
    description: "",
    isActive: true,
  });
  const [addedDeals, setAddedDeals] = useState<
    Array<{
      id: string;
      title: string;
      dealPrice: number;
      description: string;
      dishIds: string[];
      dishNames: string[];
      isActive: boolean;
    }>
  >([]);
  const [editingDealId, setEditingDealId] = useState<string | null>(null);
  const [dealDishDropdownOpen, setDealDishDropdownOpen] = useState(false);

  const [scheduleMsg, setScheduleMsg] = useState<string | null>(null);
  const [brandLogoMsg, setBrandLogoMsg] = useState<string | null>(null);
  const [menuMsg, setMenuMsg] = useState<string | null>(null);
  const [dealMsg, setDealMsg] = useState<string | null>(null);

  const menuImagePreviewUrl = useMemo(() => {
    if (!menuImageFile) {
      return "";
    }
    return URL.createObjectURL(menuImageFile);
  }, [menuImageFile]);

  const brandLogoPreviewUrl = useMemo(() => {
    if (!brandLogoFile) {
      return "";
    }
    return URL.createObjectURL(brandLogoFile);
  }, [brandLogoFile]);

  const loadProgress = useCallback(() => {
    void getRestaurantSetupProgress().then((result) => {
      if (result.error || !result.data) {
        setError(result.error ?? "Unable to load setup progress.");
        return;
      }
      setError(null);
      setItems(result.data.items);
      setProgress(result.data.progress);
    });
  }, []);

  const loadMenuItems = useCallback(() => {
    void getRestaurantMenuItemsForOwner({ includeUnavailable: true }).then((result) => {
      if (!result.error) {
        setAddedMenuItems(result.data);
      }
    });
  }, []);

  const loadDeals = useCallback(() => {
    void getRestaurantDealsForOwner().then((result) => {
      if (!result.error) {
        setAddedDeals(result.data);
      }
    });
  }, []);

  useEffect(() => {
    loadProgress();
  }, [loadProgress]);

  useEffect(() => {
    loadMenuItems();
  }, [loadMenuItems]);

  useEffect(() => {
    loadDeals();
  }, [loadDeals]);

  useEffect(() => {
    void getRestaurantSchedule().then((result) => {
      if (result.error || !result.data) {
        return;
      }
      setScheduleForm(result.data);
      const hasSavedData =
        result.data.restaurantAddress.trim().length > 0 ||
        result.data.openingDays.length > 0 ||
        result.data.openingTime.length > 0 ||
        result.data.closingTime.length > 0;
      setIsScheduleEditing(!hasSavedData);
    });
  }, []);

  useEffect(() => {
    void getRestaurantBrandLogoForOwner().then((result) => {
      if (result.error) return;
      setBrandLogoUrl(result.data ?? "");
    });
  }, []);

  useEffect(() => {
    return () => {
      if (menuImagePreviewUrl) {
        URL.revokeObjectURL(menuImagePreviewUrl);
      }
      if (brandLogoPreviewUrl) {
        URL.revokeObjectURL(brandLogoPreviewUrl);
      }
    };
  }, [menuImagePreviewUrl, brandLogoPreviewUrl]);

  const selectedDaysLabel = useMemo(() => {
    if (scheduleForm.openingDays.length === 0) {
      return "No days selected";
    }
    return scheduleForm.openingDays.join(", ");
  }, [scheduleForm.openingDays]);

  const onSaveSchedule = async (e: FormEvent) => {
    e.preventDefault();
    setScheduleMsg(null);
    if (scheduleForm.openingDays.length === 0) {
      setScheduleMsg("Select at least one opening day.");
      return;
    }
    if (!scheduleForm.openingTime || !scheduleForm.closingTime) {
      setScheduleMsg("Select both opening and closing times.");
      return;
    }
    if (scheduleForm.openingTime === scheduleForm.closingTime) {
      setScheduleMsg("Opening and closing time cannot be the same.");
      return;
    }
    const eta = Number(scheduleForm.deliveryEtaMinutes);
    if (!Number.isFinite(eta) || eta < 1) {
      setScheduleMsg("Enter a valid delivery ETA in minutes.");
      return;
    }
    if (!scheduleForm.restaurantAddress.trim()) {
      setScheduleMsg("Enter restaurant location/address.");
      return;
    }
    const deliveryPrice = Number(scheduleForm.deliveryPrice);
    if (!Number.isFinite(deliveryPrice) || deliveryPrice < 0 || deliveryPrice > 1_000_000) {
      setScheduleMsg("Enter a valid delivery price in PKR (0 or more).");
      return;
    }
    const result = await updateRestaurantSchedule({
      openingDays: scheduleForm.openingDays,
      openingTime: scheduleForm.openingTime,
      closingTime: scheduleForm.closingTime,
      deliveryEtaMinutes: Math.round(eta),
      deliveryPrice: Math.round(deliveryPrice * 100) / 100,
      restaurantAddress: scheduleForm.restaurantAddress.trim(),
    });
    if (result.error) {
      setScheduleMsg(result.error);
      return;
    }
    setScheduleMsg("Saved.");
    setIsScheduleEditing(false);
    loadProgress();
  };

  const onAddMenuItem = async (e: FormEvent) => {
    e.preventDefault();
    setMenuMsg(null);
    if (!menuImageFile) {
      setMenuMsg("Dish picture is required.");
      return;
    }
    const price = Number(menuForm.price);
    if (!menuForm.name.trim()) {
      setMenuMsg("Name is required.");
      return;
    }
    if (!Number.isFinite(price) || price < 0) {
      setMenuMsg("Enter a valid price.");
      return;
    }

    const uploadResult = await uploadRestaurantMenuImage(menuImageFile);
    if (uploadResult.error || !uploadResult.imageUrl) {
      setMenuMsg(uploadResult.error ?? "Unable to upload image.");
      return;
    }

    const result = await insertRestaurantMenuItem({
      imageUrl: uploadResult.imageUrl,
      name: menuForm.name.trim(),
      price,
      description: menuForm.description.trim(),
      isAvailable: menuForm.isAvailable,
    });
    if (result.error) {
      setMenuMsg(result.error);
      return;
    }
    setMenuMsg("Menu item added.");
    setMenuForm({ name: "", price: "", description: "", isAvailable: true });
    setMenuImageFile(null);
    loadProgress();
    loadMenuItems();
  };

  const onSaveBrandLogo = async (e: FormEvent) => {
    e.preventDefault();
    setBrandLogoMsg(null);
    if (!brandLogoFile) {
      setBrandLogoMsg("Select a logo image first.");
      return;
    }

    const uploadResult = await uploadRestaurantBrandLogo(brandLogoFile);
    if (uploadResult.error || !uploadResult.imageUrl) {
      setBrandLogoMsg(uploadResult.error ?? "Unable to upload logo.");
      return;
    }

    const updateResult = await updateRestaurantBrandLogoForOwner(uploadResult.imageUrl);
    if (updateResult.error) {
      setBrandLogoMsg(updateResult.error);
      return;
    }

    setBrandLogoUrl(uploadResult.imageUrl);
    setBrandLogoFile(null);
    setBrandLogoMsg("Brand logo saved.");
    loadProgress();
  };

  const onAddDeal = async (e: FormEvent) => {
    e.preventDefault();
    setDealMsg(null);
    if (!dealForm.title.trim()) {
      setDealMsg("Title is required.");
      return;
    }
    if (dealForm.menuItemIds.length === 0) {
      setDealMsg("Select at least one dish for this deal.");
      return;
    }
    const dealPrice = Number(dealForm.dealPrice);
    if (!Number.isFinite(dealPrice) || dealPrice < 0) {
      setDealMsg("Enter a valid deal price.");
      return;
    }
    const result = await insertRestaurantDeal({
      title: dealForm.title.trim(),
      menuItemIds: dealForm.menuItemIds,
      dealPrice,
      description: dealForm.description.trim(),
      isActive: dealForm.isActive,
    });
    if (result.error) {
      setDealMsg(result.error);
      return;
    }
    setDealMsg("Deal added.");
    setDealForm({ title: "", menuItemIds: [], dealPrice: "", description: "", isActive: true });
    setEditingDealId(null);
    setDealDishDropdownOpen(false);
    loadProgress();
    loadDeals();
  };

  const onEditDeal = (deal: {
    id: string;
    title: string;
    dealPrice: number;
    description: string;
    dishIds: string[];
    isActive: boolean;
  }) => {
    setEditingDealId(deal.id);
    setDealForm({
      title: deal.title,
      menuItemIds: deal.dishIds,
      dealPrice: String(deal.dealPrice),
      description: deal.description,
      isActive: deal.isActive,
    });
    setDealMsg("Editing selected deal. Update fields, then click Save changes.");
  };

  const onSaveEditedDeal = async () => {
    if (!editingDealId) return;
    if (!dealForm.title.trim()) {
      setDealMsg("Title is required.");
      return;
    }
    if (dealForm.menuItemIds.length === 0) {
      setDealMsg("Select at least one dish for this deal.");
      return;
    }
    const dealPrice = Number(dealForm.dealPrice);
    if (!Number.isFinite(dealPrice) || dealPrice < 0) {
      setDealMsg("Enter a valid deal price.");
      return;
    }

    const result = await updateRestaurantDealForOwner({
      id: editingDealId,
      title: dealForm.title.trim(),
      dealPrice,
      description: dealForm.description.trim(),
      menuItemIds: dealForm.menuItemIds,
      isActive: dealForm.isActive,
    });
    if (result.error) {
      setDealMsg(result.error);
      return;
    }
    setDealMsg("Deal updated.");
    setEditingDealId(null);
    setDealForm({ title: "", menuItemIds: [], dealPrice: "", description: "", isActive: true });
    setDealDishDropdownOpen(false);
    loadDeals();
  };

  const onRemoveDeal = async (id: string, title: string) => {
    const confirmed = window.confirm(`Remove "${title}" deal?`);
    if (!confirmed) return;
    const result = await deleteRestaurantDealForOwner(id);
    if (result.error) {
      setDealMsg(result.error);
      return;
    }
    setDealMsg("Deal removed.");
    if (editingDealId === id) {
      setEditingDealId(null);
      setDealForm({ title: "", menuItemIds: [], dealPrice: "", description: "", isActive: true });
    }
    loadDeals();
    loadProgress();
  };

  const onRemoveMenuItem = async (id: string, name: string) => {
    const confirmed = window.confirm(`Remove "${name}" from menu?`);
    if (!confirmed) {
      return;
    }

    const result = await deleteRestaurantMenuItemForOwner(id);
    if (result.error) {
      setMenuMsg(result.error);
      return;
    }
    if (editingMenuItemId === id) {
      setEditingMenuItemId(null);
    }
    setMenuMsg("Menu item removed from added items.");
    loadMenuItems();
    loadProgress();
  };

  const onEditMenuItem = (item: {
    id: string;
    name: string;
    price: number;
    description: string;
    isAvailable: boolean;
  }) => {
    setEditingMenuItemId(item.id);
    setMenuForm({
      name: item.name,
      price: String(item.price),
      description: item.description,
      isAvailable: item.isAvailable,
    });
    setMenuMsg("Editing selected item. Update fields, then click Save changes.");
  };

  const onSaveEditedMenuItem = async () => {
    if (!editingMenuItemId) {
      return;
    }
    const price = Number(menuForm.price);
    if (!menuForm.name.trim()) {
      setMenuMsg("Name is required.");
      return;
    }
    if (!Number.isFinite(price) || price < 0) {
      setMenuMsg("Enter a valid price.");
      return;
    }

    const result = await updateRestaurantMenuItemForOwner({
      id: editingMenuItemId,
      name: menuForm.name.trim(),
      price,
      description: menuForm.description.trim(),
      isAvailable: menuForm.isAvailable,
    });
    if (result.error) {
      setMenuMsg(result.error);
      return;
    }
    setMenuMsg("Menu item updated.");
    setEditingMenuItemId(null);
    setMenuForm({ name: "", price: "", description: "", isAvailable: true });
    loadMenuItems();
  };

  const setupComplete = progress.completed === progress.total && progress.total > 0;

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-10 md:px-8">
      <ShellCard>
        <h1 className="text-2xl font-semibold">Restaurant setup wizard</h1>
        <p className="mt-2 text-sm text-slate-300">
          Configure menu, timings, delivery window, deals, and your branded subdomain.
        </p>
        <div className="mt-5 rounded-xl border border-violet-300/20 bg-violet-500/10 p-4">
          <div className="mb-2 flex items-center justify-between text-sm">
            <span className="text-violet-100">Setup Progress</span>
            <span className="text-violet-100">
              {progress.completed}/{progress.total} completed
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-900">
            <div className="h-full bg-violet-400" style={{ width: `${progress.percentage}%` }} />
          </div>
        </div>
        {setupComplete ? (
          <p className="mt-4 text-sm text-emerald-300">
            All steps complete.{" "}
            <NavLink to="/restaurant/dashboard" className="font-semibold text-emerald-200 underline">
              Open dashboard
            </NavLink>
          </p>
        ) : null}
        {error ? <p className="mt-3 text-sm text-rose-300">{error}</p> : null}
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {items.map((item) => (
            <div key={item.key} className="rounded-xl border border-white/10 bg-slate-950 p-4 text-sm">
              <div className="flex items-center justify-between">
                <span>{item.label}</span>
                <span
                  className={`rounded-full px-2 py-1 text-xs ${
                    item.completed ? "bg-emerald-500/20 text-emerald-200" : "bg-amber-500/20 text-amber-200"
                  }`}
                >
                  {item.completed ? "Done" : "Pending"}
                </span>
              </div>
              <p className="mt-2 text-xs text-slate-400">{item.hint}</p>
            </div>
          ))}
        </div>
      </ShellCard>

      <ShellCard>
        <h2 className="text-lg font-semibold">Quick actions</h2>
          <p className="mt-1 text-sm text-slate-400">Save each section below; progress updates automatically.</p>

        <div className="mt-6 grid gap-6 xl:grid-cols-2">
          <form
            onSubmit={onSaveBrandLogo}
            className="grid content-start gap-3 rounded-xl border border-white/10 bg-slate-950/80 p-4"
          >
            <h3 className="text-sm font-semibold text-white">Brand logo (Step 1)</h3>
            <label className="grid gap-1 text-xs text-slate-400">
              Restaurant logo
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setBrandLogoFile(e.target.files?.[0] ?? null)}
                className="rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white outline-none ring-violet-400 focus:ring"
              />
            </label>
            <div className="rounded-lg border border-white/10 bg-slate-900 p-2">
              {brandLogoPreviewUrl || brandLogoUrl ? (
                <img
                  src={brandLogoPreviewUrl || brandLogoUrl}
                  alt="Brand logo preview"
                  className="h-14 w-14 rounded object-cover"
                />
              ) : (
                <div className="h-14 w-14 rounded bg-slate-800" />
              )}
            </div>
            {brandLogoMsg ? (
              <p className={`text-xs ${brandLogoMsg === "Brand logo saved." ? "text-emerald-300" : "text-rose-300"}`}>
                {brandLogoMsg}
              </p>
            ) : null}
            <button
              type="submit"
              className="w-fit rounded-lg border border-violet-300/40 bg-violet-500/20 px-4 py-2 text-sm font-semibold text-violet-100 hover:bg-violet-500/30"
            >
              Save logo
            </button>
          </form>

          <form onSubmit={onSaveSchedule} className="grid content-start gap-4 rounded-xl border border-white/10 bg-slate-950/80 p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Restaurant hours & delivery</h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsScheduleEditing(true);
                    setScheduleMsg(null);
                  }}
                  className="rounded-lg border border-white/20 px-3 py-1.5 text-xs text-slate-200 hover:bg-white/5"
                >
                  Edit
                </button>
                <button
                  type="submit"
                  disabled={!isScheduleEditing}
                  className="rounded-lg bg-violet-500 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
                >
                  Save
                </button>
              </div>
            </div>

            <div className="grid gap-2">
              <p className="text-xs text-slate-400">Restaurant opening days</p>
              <div className="flex flex-wrap gap-2">
                {weekDays.map((day) => {
                  const selected = scheduleForm.openingDays.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      disabled={!isScheduleEditing}
                      onClick={() =>
                        setScheduleForm((s) => ({
                          ...s,
                          openingDays: selected
                            ? s.openingDays.filter((d) => d !== day)
                            : [...s.openingDays, day],
                        }))
                      }
                      className={`rounded-full border px-3 py-1 text-xs transition ${
                        selected
                          ? "border-violet-300/40 bg-violet-500/20 text-violet-100"
                          : "border-white/20 text-slate-300"
                      } disabled:opacity-60`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-slate-500">{selectedDaysLabel}</p>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <label className="grid gap-1 text-xs text-slate-400">
                Opening time
                <select
                  value={scheduleForm.openingTime}
                  disabled={!isScheduleEditing}
                  onChange={(e) => setScheduleForm((s) => ({ ...s, openingTime: e.target.value }))}
                  className="rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white outline-none ring-violet-400 focus:ring disabled:opacity-60"
                >
                  <option value="">Select opening time</option>
                  {timeOptions.map((time) => (
                    <option key={time.value} value={time.value}>
                      {time.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="grid gap-1 text-xs text-slate-400">
                Closing time
                <select
                  value={scheduleForm.closingTime}
                  disabled={!isScheduleEditing}
                  onChange={(e) => setScheduleForm((s) => ({ ...s, closingTime: e.target.value }))}
                  className="rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white outline-none ring-violet-400 focus:ring disabled:opacity-60"
                >
                  <option value="">Select closing time</option>
                  {timeOptions.map((time) => (
                    <option key={time.value} value={time.value}>
                      {time.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="grid gap-1 text-xs text-slate-400">
              Restaurant location / address
              <input
                type="text"
                value={scheduleForm.restaurantAddress}
                disabled={!isScheduleEditing}
                onChange={(e) => setScheduleForm((s) => ({ ...s, restaurantAddress: e.target.value }))}
                placeholder="e.g. Gulberg 3, Lahore"
                className="rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white outline-none ring-violet-400 focus:ring disabled:opacity-60"
              />
            </label>

            <label className="grid gap-1 text-xs text-slate-400">
              Average delivery time (minutes)
              <input
                type="number"
                min={1}
                value={scheduleForm.deliveryEtaMinutes}
                disabled={!isScheduleEditing}
                onChange={(e) =>
                  setScheduleForm((s) => ({ ...s, deliveryEtaMinutes: Number(e.target.value) || 0 }))
                }
                className="rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white outline-none ring-violet-400 focus:ring disabled:opacity-60"
              />
            </label>

            <label className="grid gap-1 text-xs text-slate-400">
              Delivery price (PKR)
              <input
                type="number"
                min={0}
                step={1}
                value={scheduleForm.deliveryPrice}
                disabled={!isScheduleEditing}
                onChange={(e) =>
                  setScheduleForm((s) => ({ ...s, deliveryPrice: Number(e.target.value) || 0 }))
                }
                className="rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white outline-none ring-violet-400 focus:ring disabled:opacity-60"
              />
              <span className="text-[11px] text-slate-500">Charged once per order at checkout (0 = free delivery).</span>
            </label>

            {scheduleMsg ? (
              <p className={`text-xs ${scheduleMsg === "Saved." ? "text-emerald-300" : "text-rose-300"}`}>
                {scheduleMsg}
              </p>
            ) : null}
          </form>

          <form onSubmit={onAddMenuItem} className="grid content-start gap-3 rounded-xl border border-white/10 bg-slate-950/80 p-4">
            <h3 className="text-sm font-semibold text-white">Add menu item</h3>
            <label className="grid gap-1 text-xs text-slate-400">
              Dish picture
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setMenuImageFile(e.target.files?.[0] ?? null)}
                className="rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white outline-none ring-violet-400 focus:ring"
              />
            </label>
            <div className="rounded-lg border border-white/10 bg-slate-900 p-2">
              {menuImagePreviewUrl ? (
                <img
                  src={menuImagePreviewUrl}
                  alt="Dish preview"
                  className="h-10 w-10 rounded object-cover"
                />
              ) : (
                <div className="h-10 w-10 rounded bg-slate-800" />
              )}
            </div>
            <label className="grid gap-1 text-xs text-slate-400">
              Name
              <input
                value={menuForm.name}
                onChange={(e) => setMenuForm((s) => ({ ...s, name: e.target.value }))}
                className="rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white outline-none ring-violet-400 focus:ring"
                placeholder="Dish name"
              />
            </label>
            <label className="grid gap-1 text-xs text-slate-400">
              Price
              <input
                type="number"
                min={0}
                step="0.01"
                value={menuForm.price}
                onChange={(e) => setMenuForm((s) => ({ ...s, price: e.target.value }))}
                className="rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white outline-none ring-violet-400 focus:ring"
                placeholder="0"
              />
            </label>
            <label className="grid gap-1 text-xs text-slate-400">
              Description
              <input
                value={menuForm.description}
                onChange={(e) => setMenuForm((s) => ({ ...s, description: e.target.value }))}
                className="rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white outline-none ring-violet-400 focus:ring"
                placeholder="Short description"
              />
            </label>
            <label className="flex items-center justify-between rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-xs text-slate-300">
              <span>Available on menu</span>
              <button
                type="button"
                onClick={() => setMenuForm((s) => ({ ...s, isAvailable: !s.isAvailable }))}
                className={`rounded-full px-2 py-1 text-[11px] font-semibold ${
                  menuForm.isAvailable
                    ? "bg-emerald-500/20 text-emerald-200"
                    : "bg-amber-500/20 text-amber-200"
                }`}
              >
                {menuForm.isAvailable ? "Available" : "Unavailable"}
              </button>
            </label>
            {menuMsg ? (
              <p
                className={`text-xs ${
                  menuMsg.endsWith("added.") || menuMsg.endsWith("updated.") || menuMsg.includes("marked")
                    ? "text-emerald-300"
                    : "text-rose-300"
                }`}
              >
                {menuMsg}
              </p>
            ) : null}
            <button
              type={editingMenuItemId ? "button" : "submit"}
              onClick={editingMenuItemId ? () => void onSaveEditedMenuItem() : undefined}
              className="rounded-lg bg-teal-500 px-3 py-2 text-sm font-semibold text-slate-900 hover:bg-teal-400"
            >
              {editingMenuItemId ? "Save changes" : "Add item"}
            </button>

            <div className="mt-2 rounded-lg border border-white/10 bg-slate-900/60 p-3">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-200">Added items</p>
                <p className="text-xs text-slate-400">Total: {addedMenuItems.length}</p>
              </div>
              {addedMenuItems.length === 0 ? (
                <p className="text-xs text-slate-500">No menu item added yet.</p>
              ) : (
                <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                  {addedMenuItems.map((item) => (
                    <div
                      key={item.id}
                      className="group flex items-start gap-2 rounded-md border border-white/10 bg-slate-950 p-2"
                    >
                      {item.imageUrl ? (
                        <img src={item.imageUrl} alt={item.name} className="h-10 w-10 rounded object-cover" />
                      ) : (
                        <div className="h-10 w-10 rounded bg-slate-800" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-slate-100">{item.name}</p>
                        <p className="text-xs text-slate-300">PKR {item.price}</p>
                        <p className="truncate text-xs text-slate-500">{item.description || "No description"}</p>
                        <p className={`text-[11px] ${item.isAvailable ? "text-emerald-300" : "text-amber-300"}`}>
                          {item.isAvailable ? "Available" : "Unavailable"}
                        </p>
                      </div>
                      <div className="ml-auto flex items-center gap-1">
                        <button
                          type="button"
                          onClick={async () => {
                            const result = await updateRestaurantMenuItemForOwner({
                              id: item.id,
                              name: item.name,
                              price: item.price,
                              description: item.description,
                              isAvailable: !item.isAvailable,
                            });
                            if (result.error) {
                              setMenuMsg(result.error);
                              return;
                            }
                            setMenuMsg(`Menu item "${item.name}" marked ${!item.isAvailable ? "available" : "unavailable"}.`);
                            loadMenuItems();
                            loadProgress();
                          }}
                          className={`rounded-full px-2 py-1 text-[11px] font-semibold ${
                            item.isAvailable
                              ? "text-amber-200 hover:bg-amber-500/20"
                              : "text-emerald-200 hover:bg-emerald-500/20"
                          }`}
                        >
                          {item.isAvailable ? "Set unavailable" : "Set available"}
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditMenuItem(item)}
                          className="rounded p-1 text-slate-300 hover:bg-white/10 hover:text-white"
                          aria-label="Edit menu item"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onRemoveMenuItem(item.id, item.name)}
                          className="rounded p-1 text-rose-300 hover:bg-rose-500/20 hover:text-rose-100"
                          aria-label="Remove menu item"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </form>

          <form
            onSubmit={onAddDeal}
            className="grid content-start gap-3 rounded-xl border border-white/10 bg-slate-950/80 p-4"
          >
            <h3 className="text-sm font-semibold text-white">Add deal</h3>
            <div className="grid gap-3">
              <label className="grid gap-1 text-xs text-slate-400">
                Deal name / title
                <input
                  value={dealForm.title}
                  onChange={(e) => setDealForm((s) => ({ ...s, title: e.target.value }))}
                  className="rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white outline-none ring-violet-400 focus:ring"
                  placeholder="Lunch combo"
                />
              </label>
              <label className="grid gap-1 text-xs text-slate-400">
                Dish (multiple selection)
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setDealDishDropdownOpen((open) => !open)}
                    className="flex w-full items-center justify-between rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-left text-sm text-white outline-none ring-violet-400 focus:ring"
                  >
                    <span className="truncate">
                      {dealForm.menuItemIds.length > 0
                        ? `${dealForm.menuItemIds.length} dish(es) selected`
                        : "Select dishes"}
                    </span>
                    <ChevronDown size={14} className={dealDishDropdownOpen ? "rotate-180 transition" : "transition"} />
                  </button>
                  {dealDishDropdownOpen ? (
                    <div className="absolute z-20 mt-2 max-h-52 w-full overflow-y-auto rounded-lg border border-white/10 bg-slate-950 p-2 shadow-xl">
                      <div className="flex flex-wrap gap-2">
                        {addedMenuItems.map((item) => {
                          const selected = dealForm.menuItemIds.includes(item.id);
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() =>
                                setDealForm((s) => ({
                                  ...s,
                                  menuItemIds: selected
                                    ? s.menuItemIds.filter((id) => id !== item.id)
                                    : [...s.menuItemIds, item.id],
                                }))
                              }
                              className={`rounded-full border px-3 py-1 text-xs transition ${
                                selected
                                  ? "border-violet-300/40 bg-violet-500/20 text-violet-100"
                                  : "border-white/20 text-slate-300"
                              }`}
                            >
                              {item.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}
                </div>
                <span className="text-[11px] text-slate-500">
                  Click dish tags to select or unselect.
                </span>
              </label>
              <label className="grid gap-1 text-xs text-slate-400">
                Deal price
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={dealForm.dealPrice}
                  onChange={(e) => setDealForm((s) => ({ ...s, dealPrice: e.target.value }))}
                  className="rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white outline-none ring-violet-400 focus:ring"
                  placeholder="0"
                />
              </label>
              <label className="grid gap-1 text-xs text-slate-400">
                Description
                <input
                  value={dealForm.description}
                  onChange={(e) => setDealForm((s) => ({ ...s, description: e.target.value }))}
                  className="rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white outline-none ring-violet-400 focus:ring"
                  placeholder="What’s included"
                />
              </label>
              <label className="flex items-center justify-between rounded-lg border border-white/10 bg-slate-900 px-3 py-2 text-xs text-slate-300">
                <span>Deal availability</span>
                <button
                  type="button"
                  onClick={() => setDealForm((s) => ({ ...s, isActive: !s.isActive }))}
                  className={`rounded-full px-2 py-1 text-[11px] font-semibold ${
                    dealForm.isActive
                      ? "bg-emerald-500/20 text-emerald-200"
                      : "bg-amber-500/20 text-amber-200"
                  }`}
                >
                  {dealForm.isActive ? "Available" : "Unavailable"}
                </button>
              </label>
            </div>
            {dealMsg ? (
              <p
                className={`text-xs ${
                  dealMsg.endsWith("added.") || dealMsg.endsWith("updated.") || dealMsg.includes("marked")
                    ? "text-emerald-300"
                    : "text-rose-300"
                }`}
              >
                {dealMsg}
              </p>
            ) : null}
            <button
              type={editingDealId ? "button" : "submit"}
              onClick={editingDealId ? () => void onSaveEditedDeal() : undefined}
              className="w-fit rounded-lg border border-amber-300/40 bg-amber-500/20 px-4 py-2 text-sm font-semibold text-amber-100 hover:bg-amber-500/30"
            >
              {editingDealId ? "Save changes" : "Add deal"}
            </button>

            <div className="mt-2 rounded-lg border border-white/10 bg-slate-900/60 p-3">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-200">Added deals</p>
                <p className="text-xs text-slate-400">Total: {addedDeals.length}</p>
              </div>
              {addedDeals.length === 0 ? (
                <p className="text-xs text-slate-500">No deal added yet.</p>
              ) : (
                <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                  {addedDeals.map((deal) => (
                    <div key={deal.id} className="group flex items-start gap-2 rounded-md border border-white/10 bg-slate-950 p-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-slate-100">{deal.title}</p>
                        <p className="text-xs text-slate-300">PKR {deal.dealPrice}</p>
                        <p className="truncate text-xs text-slate-500">{deal.description || "No description"}</p>
                        <p className="truncate text-[11px] text-violet-300">{deal.dishNames.join(", ") || "No dishes"}</p>
                        <p className={`text-[11px] ${deal.isActive ? "text-emerald-300" : "text-amber-300"}`}>
                          {deal.isActive ? "Available" : "Unavailable"}
                        </p>
                      </div>
                      <div className="ml-auto flex items-center gap-1">
                        <button
                          type="button"
                          onClick={async () => {
                            const result = await updateRestaurantDealForOwner({
                              id: deal.id,
                              title: deal.title,
                              dealPrice: deal.dealPrice,
                              description: deal.description,
                              menuItemIds: deal.dishIds,
                              isActive: !deal.isActive,
                            });
                            if (result.error) {
                              setDealMsg(result.error);
                              return;
                            }
                            setDealMsg(`Deal "${deal.title}" marked ${!deal.isActive ? "available" : "unavailable"}.`);
                            loadDeals();
                            loadProgress();
                          }}
                          className={`rounded-full px-2 py-1 text-[11px] font-semibold ${
                            deal.isActive
                              ? "text-amber-200 hover:bg-amber-500/20"
                              : "text-emerald-200 hover:bg-emerald-500/20"
                          }`}
                        >
                          {deal.isActive ? "Set unavailable" : "Set available"}
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditDeal(deal)}
                          className="rounded p-1 text-slate-300 hover:bg-white/10 hover:text-white"
                          aria-label="Edit deal"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onRemoveDeal(deal.id, deal.title)}
                          className="rounded p-1 text-rose-300 hover:bg-rose-500/20 hover:text-rose-100"
                          aria-label="Remove deal"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </form>
        </div>
      </ShellCard>
    </main>
  );
}
