import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { ChevronDown, Pencil, Trash2 } from "lucide-react";
import { NavLink } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { ShellCard } from "@/components/ui/ShellCard";
import {
  createRestaurantMenuCategoryForOwner,
  deleteRestaurantMenuItemForOwner,
  deleteRestaurantDealForOwner,
  getRestaurantBrandLogoForOwner,
  getRestaurantDealsForOwner,
  getRestaurantMenuCategoriesForOwner,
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
  const [menuForm, setMenuForm] = useState({
    name: "",
    price: "",
    description: "",
    isAvailable: true,
    categoryId: "",
    newCategoryName: "",
    options: [] as Array<{ id: string; label: string }>,
  });
  const [menuCategories, setMenuCategories] = useState<Array<{ id: string; name: string }>>([]);
  const [menuImageFile, setMenuImageFile] = useState<File | null>(null);
  const [addedMenuItems, setAddedMenuItems] = useState<
    Array<{
      id: string;
      imageUrl: string;
      name: string;
      price: number;
      description: string;
      isAvailable: boolean;
      categoryId: string | null;
      categoryName: string;
      options: Array<{ label: string }>;
    }>
  >([]);
  const [editingMenuItemId, setEditingMenuItemId] = useState<string | null>(null);
  const [dealForm, setDealForm] = useState({
    title: "",
    menuLines: [] as Array<{
      menuItemId: string;
      quantity: number;
      optionMode: "all" | "selected";
      selectedOptionLabels: string[];
    }>,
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
      menuLines: Array<{
        menuItemId: string;
        itemName: string;
        quantity: number;
        optionMode: "all" | "selected";
        selectedOptionLabels: string[];
      }>;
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

  const loadMenuCategories = useCallback(() => {
    void getRestaurantMenuCategoriesForOwner().then((result) => {
      if (!result.error) {
        setMenuCategories(result.data);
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
    loadMenuCategories();
  }, [loadMenuCategories]);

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

    let categoryId: string | null = menuForm.categoryId || null;
    if (menuForm.categoryId === "__new__") {
      if (!menuForm.newCategoryName.trim()) {
        setMenuMsg("Enter a new category name.");
        return;
      }
      const categoryResult = await createRestaurantMenuCategoryForOwner(menuForm.newCategoryName);
      if (categoryResult.error || !categoryResult.data) {
        setMenuMsg(categoryResult.error ?? "Unable to create category.");
        return;
      }
      categoryId = categoryResult.data.id;
      loadMenuCategories();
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
      categoryId,
      options: menuForm.options,
    });
    if (result.error) {
      setMenuMsg(result.error);
      return;
    }
    setMenuMsg("Menu item added.");
    setMenuForm({
      name: "",
      price: "",
      description: "",
      isAvailable: true,
      categoryId: "",
      newCategoryName: "",
      options: [],
    });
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
    if (dealForm.menuLines.length === 0) {
      setDealMsg("Select at least one dish for this deal.");
      return;
    }
    if (dealForm.menuLines.some((line) => !line.menuItemId || line.quantity < 1)) {
      setDealMsg("Each selected dish must have quantity 1 or more.");
      return;
    }
    const invalidOptionsLine = dealForm.menuLines.find((line) => {
      if (line.optionMode !== "selected") return false;
      const linked = addedMenuItems.find((item) => item.id === line.menuItemId);
      const hasOptions = (linked?.options ?? []).length > 0;
      return hasOptions && line.selectedOptionLabels.length === 0;
    });
    if (invalidOptionsLine) {
      setDealMsg("Select at least one option or choose All options for each configurable dish.");
      return;
    }
    const dealPrice = Number(dealForm.dealPrice);
    if (!Number.isFinite(dealPrice) || dealPrice < 0) {
      setDealMsg("Enter a valid deal price.");
      return;
    }
    const result = await insertRestaurantDeal({
      title: dealForm.title.trim(),
      menuLines: dealForm.menuLines,
      dealPrice,
      description: dealForm.description.trim(),
      isActive: dealForm.isActive,
    });
    if (result.error) {
      setDealMsg(result.error);
      return;
    }
    setDealMsg("Deal added.");
    setDealForm({ title: "", menuLines: [], dealPrice: "", description: "", isActive: true });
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
    menuLines: Array<{
      menuItemId: string;
      itemName: string;
      quantity: number;
      optionMode: "all" | "selected";
      selectedOptionLabels: string[];
    }>;
    isActive: boolean;
  }) => {
    setEditingDealId(deal.id);
    setDealForm({
      title: deal.title,
      menuLines: deal.menuLines.map((line) => ({
        menuItemId: line.menuItemId,
        quantity: line.quantity,
        optionMode: line.optionMode ?? "all",
        selectedOptionLabels: line.selectedOptionLabels ?? [],
      })),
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
    if (dealForm.menuLines.length === 0) {
      setDealMsg("Select at least one dish for this deal.");
      return;
    }
    if (dealForm.menuLines.some((line) => !line.menuItemId || line.quantity < 1)) {
      setDealMsg("Each selected dish must have quantity 1 or more.");
      return;
    }
    const invalidOptionsLine = dealForm.menuLines.find((line) => {
      if (line.optionMode !== "selected") return false;
      const linked = addedMenuItems.find((item) => item.id === line.menuItemId);
      const hasOptions = (linked?.options ?? []).length > 0;
      return hasOptions && line.selectedOptionLabels.length === 0;
    });
    if (invalidOptionsLine) {
      setDealMsg("Select at least one option or choose All options for each configurable dish.");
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
      menuLines: dealForm.menuLines,
      isActive: dealForm.isActive,
    });
    if (result.error) {
      setDealMsg(result.error);
      return;
    }
    setDealMsg("Deal updated.");
    setEditingDealId(null);
    setDealForm({ title: "", menuLines: [], dealPrice: "", description: "", isActive: true });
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
      setDealForm({ title: "", menuLines: [], dealPrice: "", description: "", isActive: true });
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
    categoryId: string | null;
    options: Array<{ label: string }>;
  }) => {
    setEditingMenuItemId(item.id);
    setMenuForm({
      name: item.name,
      price: String(item.price),
      description: item.description,
      isAvailable: item.isAvailable,
      categoryId: item.categoryId ?? "",
      newCategoryName: "",
      options: item.options.map((option, index) => ({
        id: `${item.id}-${index}`,
        label: option.label,
      })),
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

    let categoryId: string | null = menuForm.categoryId || null;
    if (menuForm.categoryId === "__new__") {
      if (!menuForm.newCategoryName.trim()) {
        setMenuMsg("Enter a new category name.");
        return;
      }
      const categoryResult = await createRestaurantMenuCategoryForOwner(menuForm.newCategoryName);
      if (categoryResult.error || !categoryResult.data) {
        setMenuMsg(categoryResult.error ?? "Unable to create category.");
        return;
      }
      categoryId = categoryResult.data.id;
      loadMenuCategories();
    }

    const result = await updateRestaurantMenuItemForOwner({
      id: editingMenuItemId,
      name: menuForm.name.trim(),
      price,
      description: menuForm.description.trim(),
      isAvailable: menuForm.isAvailable,
      categoryId,
      options: menuForm.options,
    });
    if (result.error) {
      setMenuMsg(result.error);
      return;
    }
    setMenuMsg("Menu item updated.");
    setEditingMenuItemId(null);
    setMenuForm({
      name: "",
      price: "",
      description: "",
      isAvailable: true,
      categoryId: "",
      newCategoryName: "",
      options: [],
    });
    loadMenuItems();
  };

  const setupComplete = progress.completed === progress.total && progress.total > 0;

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-10 md:px-8">
      <ShellCard>
        <h1 className="text-2xl font-semibold">Restaurant setup wizard</h1>
        <p className="mt-2 text-sm">
          Configure menu, timings, delivery window, deals, and your branded subdomain.
        </p>
        <div className="mt-5 rounded-xl border border-neutral-250 bg-neutral-200 p-4">
          <div className="mb-2 flex items-center justify-between text-sm">
            <span className="text-black">Setup Progress</span>
            <span className="text-black">
              {progress.completed}/{progress.total} completed
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-neutral-300">
            <div className="h-full bg-orange-500" style={{ width: `${progress.percentage}%` }} />
          </div>
        </div>
        {setupComplete ? (
          <p className="mt-4 text-sm text-orange-500">
            All steps complete.{" "}
            <NavLink to="/restaurant/dashboard" className="font-semibold text-emerald-200 underline">
              Open dashboard
            </NavLink>
          </p>
        ) : null}
        {error ? <p className="mt-3 text-sm text-rose-300">{error}</p> : null}
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {items.map((item) => (
            <div key={item.key} className="rounded-xl border border-neutral-250 bg-neutral-200 p-4 text-sm">
              <div className="flex items-center justify-between">
                <span>{item.label}</span>
                <span
                  className={`rounded-full px-2 py-1 text-xs ${
                    item.completed ? "bg-emerald-200 text-emerald-700" : "bg-amber-200 text-amber-700"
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
          <p className="mt-1 text-sm">Save each section below; progress updates automatically.</p>

        <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
          <div className="grid content-start gap-6">
            <form
              onSubmit={onSaveBrandLogo}
              className="grid content-start gap-3 rounded-xl border border-neutral-250 bg-neutral-200 p-4"
            >
              <h3 className="text-sm font-semibold text-black">Brand logo (Step 1)</h3>
              <div className="flex items-center gap-3">
              <div className="gap-3 rounded-lg border border-neutral-150 bg-neutral-100 p-2">
                {brandLogoPreviewUrl || brandLogoUrl ? (
                  <img
                    src={brandLogoPreviewUrl || brandLogoUrl}
                    alt="Brand logo preview"
                    className="h-14 w-14 rounded object-cover"
                  />
                ) : (
                  <div className="h-14 w-14 rounded bg-neutral-200" />
                )}
              </div>
              <label className="grid gap-1 text-xs">
                Restaurant logo
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setBrandLogoFile(e.target.files?.[0] ?? null)}
                  className="rounded-lg border border-orange-200 bg-orange-100 px-3 py-2 text-sm text-black outline-none ring-orange-500 focus:ring"
                />
              </label>
              {brandLogoMsg ? (
                <p className={`text-xs ${brandLogoMsg === "Brand logo saved." ? "text-emerald-300" : "text-rose-300"}`}>
                  {brandLogoMsg}
                </p>
              ) : null}
              </div>
              <button
                type="submit"
                className="w-fit rounded-lg bg-orange-500 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-600"
              >
                Save logo
              </button>
            </form>

            <form onSubmit={onSaveSchedule} className="grid content-start gap-4 rounded-xl border border-neutral-250 bg-neutral-200 p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Restaurant hours & delivery</h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
      
                  onClick={() => {
                    setIsScheduleEditing(true);
                    setScheduleMsg(null);
                  }}
                  className="rounded-lg border border-orange-500 px-3 py-1.5 text-xs text-orange-500 hover:bg-orange-100"
                >
                  Edit
                </button>
                <button
                  type="submit"
                  disabled={!isScheduleEditing}
                  className="rounded-lg bg-orange-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-orange-600 disabled:opacity-60"
                >
                  Save
                </button>
              </div>
            </div>

            <div className="grid gap-2">
              <p className="text-xs">Restaurant opening days</p>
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
                          ? "border-orange-500 bg-orange-500/20 text-orange-500"
                          : "border-orange-500"
                      } disabled:opacity-60`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
              <p className="text-xs">{selectedDaysLabel}</p>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <label className="grid gap-1 text-xs">
                Opening time
                <select
                  value={scheduleForm.openingTime}
                  disabled={!isScheduleEditing}
                  onChange={(e) => setScheduleForm((s) => ({ ...s, openingTime: e.target.value }))}
                  className="rounded-lg border border-neutral-200 bg-neutral-100 px-3 py-2 text-sm outline-none ring-orange-500 focus:ring disabled:opacity-60"
                >
                  <option value="">Select opening time</option>
                  {timeOptions.map((time) => (
                    <option key={time.value} value={time.value}>
                      {time.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="grid gap-1 text-xs">
                Closing time
                <select
                  value={scheduleForm.closingTime}
                  disabled={!isScheduleEditing}
                  onChange={(e) => setScheduleForm((s) => ({ ...s, closingTime: e.target.value }))}
                  className="rounded-lg border border-neutral-200 bg-neutral-100 px-3 py-2 text-sm outline-none ring-orange-500 focus:ring disabled:opacity-60"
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

            <label className="grid gap-1 text-xs">
              Restaurant location / address
              <input
                type="text"
                value={scheduleForm.restaurantAddress}
                disabled={!isScheduleEditing}
                onChange={(e) => setScheduleForm((s) => ({ ...s, restaurantAddress: e.target.value }))}
                placeholder="e.g. Gulberg 3, Lahore"
                className="rounded-lg border border-neutral-100 bg-neutral-100 px-3 py-2 text-sm outline-none ring-orange-500 focus:ring disabled:opacity-60"
              />
            </label>

            <label className="grid gap-1 text-xs">
              Average delivery time (minutes)
              <input
                type="number"
                min={1}
                value={scheduleForm.deliveryEtaMinutes}
                disabled={!isScheduleEditing}
                onChange={(e) =>
                  setScheduleForm((s) => ({ ...s, deliveryEtaMinutes: Number(e.target.value) || 0 }))
                }
                className="rounded-lg border border-neutral-200 bg-neutral-100 px-3 py-2 text-sm text-black outline-none ring-orange-500 focus:ring disabled:opacity-60"
              />
            </label>

            <label className="grid gap-1 text-xs">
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
                className="rounded-lg border border-neutral-200 bg-neutral-100 px-3 py-2 text-sm text-black outline-none ring-orange-500 focus:ring disabled:opacity-60"
              />
              <span className="text-[11px] text-slate-500">Charged once per order at checkout (0 = free delivery).</span>
            </label>

            {scheduleMsg ? (
              <p className={`text-xs ${scheduleMsg === "Saved." ? "text-emerald-300" : "text-rose-300"}`}>
                {scheduleMsg}
              </p>
            ) : null}
            </form>

            <form
              onSubmit={onAddDeal}
              className="grid content-start gap-3 rounded-xl border border-neutral-250 bg-neutral-200 p-4"
            >
              <h3 className="text-sm font-semibold">Add deal</h3>
              <div className="grid gap-3">
              <label className="grid gap-1 text-xs">
                Deal name / title
                <input
                  value={dealForm.title}
                  onChange={(e) => setDealForm((s) => ({ ...s, title: e.target.value }))}
                  className="rounded-lg border border-neutral-200 bg-neutral-100 px-3 py-2 text-sm text-black outline-none ring-orange-500 focus:ring"
                  placeholder="Lunch combo"
                />
              </label>
              <label className="grid gap-1 text-xs">
                Dish (multiple selection)
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setDealDishDropdownOpen((open) => !open)}
                    className="flex w-full items-center justify-between rounded-lg border border-neutral-200 bg-neutral-100 px-3 py-2 text-left text-sm text-black outline-none ring-orange-500 focus:ring"
                  >
                    <span className="truncate">
                      {dealForm.menuLines.length > 0
                        ? `${dealForm.menuLines.length} dish(es) selected`
                        : "Select dishes"}
                    </span>
                    <ChevronDown size={14} className={dealDishDropdownOpen ? "rotate-180 transition" : "transition"} />
                  </button>
                  {dealDishDropdownOpen ? (
                    <div className="absolute z-20 mt-2 max-h-52 w-full overflow-y-auto rounded-lg border border-neutral-200 bg-neutral-100 p-2 shadow-xl">
                      <div className="flex flex-wrap gap-2">
                        {addedMenuItems.map((item) => {
                          const selected = dealForm.menuLines.some((line) => line.menuItemId === item.id);
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() =>
                                setDealForm((s) => ({
                                  ...s,
                                  menuLines: selected
                                    ? s.menuLines.filter((line) => line.menuItemId !== item.id)
                                    : [
                                        ...s.menuLines,
                                        {
                                          menuItemId: item.id,
                                          quantity: 1,
                                          optionMode: "all",
                                          selectedOptionLabels: [],
                                        },
                                      ],
                                }))
                              }
                              className={`rounded-full border px-3 py-1 text-xs transition ${
                                selected
                                  ? "border-orange-500 bg-orange-100"
                                  : "border-orange-500"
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
                <span className="text-[11px]">
                  Click dish tags to select or unselect.
                </span>
              </label>
              {dealForm.menuLines.length > 0 ? (
                <div className="grid gap-2 rounded-lg border border-neutral-250 bg-neutral-100 p-2">
                  <p className="text-[11px] font-semibold text-slate-600">Dish quantities</p>
                  {dealForm.menuLines.map((line) => {
                    const linkedItem = addedMenuItems.find((item) => item.id === line.menuItemId);
                    const itemOptions = linkedItem?.options ?? [];
                    return (
                      <div key={line.menuItemId} className="grid gap-2 rounded border border-neutral-300 bg-white p-2">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs text-black">{linkedItem?.name ?? "Dish"}</p>
                          <input
                            type="number"
                            min={1}
                            value={line.quantity}
                            onChange={(e) =>
                              setDealForm((s) => ({
                                ...s,
                                menuLines: s.menuLines.map((row) =>
                                  row.menuItemId === line.menuItemId
                                    ? { ...row, quantity: Math.max(1, Number(e.target.value) || 1) }
                                    : row,
                                ),
                              }))
                            }
                            className="w-20 rounded border border-neutral-300 bg-white px-2 py-1 text-xs text-black outline-none ring-orange-500 focus:ring"
                          />
                        </div>
                        {itemOptions.length > 0 ? (
                          <div className="grid gap-1">
                            <div className="flex items-center justify-between">
                              <p className="text-[11px] font-semibold text-slate-700">Allowed options in this deal</p>
                              <label className="flex items-center gap-1 text-[11px] text-slate-700">
                                <input
                                  type="checkbox"
                                  checked={line.optionMode === "all"}
                                  onChange={(e) =>
                                    setDealForm((s) => ({
                                      ...s,
                                      menuLines: s.menuLines.map((row) =>
                                        row.menuItemId === line.menuItemId
                                          ? {
                                              ...row,
                                              optionMode: e.target.checked ? "all" : "selected",
                                              selectedOptionLabels: e.target.checked ? [] : row.selectedOptionLabels,
                                            }
                                          : row,
                                      ),
                                    }))
                                  }
                                />
                                All options
                              </label>
                            </div>
                            {line.optionMode === "selected" ? (
                              <div className="flex flex-wrap gap-1">
                                {itemOptions.map((option) => {
                                  const selected = line.selectedOptionLabels.includes(option.label);
                                  return (
                                    <button
                                      key={option.label}
                                      type="button"
                                      onClick={() =>
                                        setDealForm((s) => ({
                                          ...s,
                                          menuLines: s.menuLines.map((row) =>
                                            row.menuItemId === line.menuItemId
                                              ? {
                                                  ...row,
                                                  selectedOptionLabels: selected
                                                    ? row.selectedOptionLabels.filter((label) => label !== option.label)
                                                    : [...row.selectedOptionLabels, option.label],
                                                }
                                              : row,
                                          ),
                                        }))
                                      }
                                      className={`rounded-full border px-2 py-0.5 text-[11px] ${
                                        selected ? "border-orange-500 bg-orange-100 text-orange-700" : "border-neutral-300 text-slate-700"
                                      }`}
                                    >
                                      {option.label}
                                    </button>
                                  );
                                })}
                              </div>
                            ) : (
                              <p className="text-[11px] text-slate-500">Customer can choose from all options.</p>
                            )}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              ) : null}
              <label className="grid gap-1 text-xs">
                Deal price
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={dealForm.dealPrice}
                  onChange={(e) => setDealForm((s) => ({ ...s, dealPrice: e.target.value }))}
                  className="rounded-lg border border-neutral-200 bg-neutral-100 px-3 py-2 text-sm text-black outline-none ring-orange-500 focus:ring"
                  placeholder="0"
                />
              </label>
              <label className="grid gap-1 text-xs">
                Description
                <input
                  value={dealForm.description}
                  onChange={(e) => setDealForm((s) => ({ ...s, description: e.target.value }))}
                  className="rounded-lg border border-neutral-200 bg-neutral-100 px-3 py-2 text-sm text-black outline-none ring-orange-500 focus:ring"
                  placeholder="What’s included"
                />
              </label>
              <div className="flex items-center justify-between gap-3 rounded-lg border border-orange-500 bg-white px-3 py-2 text-xs">
                <span
                  className={`font-semibold ${dealForm.isActive ? "text-emerald-700" : "text-amber-700"}`}
                  id="deal-available-label"
                >
                  {dealForm.isActive ? "Available" : "Not available"}
                </span>
                <Switch
                  size="sm"
                  checked={dealForm.isActive}
                  onCheckedChange={(checked) => setDealForm((s) => ({ ...s, isActive: checked }))}
                  aria-labelledby="deal-available-label"
                />
              </div>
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
                className="w-fit rounded-lg border border-orange-500 bg-orange-500 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-400"
              >
                {editingDealId ? "Save changes" : "Add deal"}
              </button>
            </form>

            <div className="rounded-xl border border-neutral-250 bg-neutral-100 p-4">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-sm font-semibold">Added items</p>
                <p className="text-xs text-slate-700">Total: {addedMenuItems.length}</p>
              </div>
              {addedMenuItems.length === 0 ? (
                <p className="text-xs text-slate-700">No menu item added yet.</p>
              ) : (
                <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                  {addedMenuItems.map((item) => (
                    <div
                      key={item.id}
                      className="group flex items-start gap-2 rounded-md border border-neutral-300 bg-white p-2"
                    >
                      {item.imageUrl ? (
                        <img src={item.imageUrl} alt={item.name} className="h-20 w-20 rounded object-cover" />
                      ) : (
                        <div className="h-20 w-20 rounded bg-white" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold">{item.name}</p>
                        <p className="text-[11px] text-orange-600">{item.categoryName}</p>
                        <p className="text-xs text-emerald-700">PKR {item.price}</p>
                        <p className="truncate text-xs text-slate-700">{item.description || "No description"}</p>
                        {item.options.length > 0 ? (
                          <p className="mt-1 truncate text-[11px] text-slate-500">
                            Options: {item.options.map((option) => option.label).join(", ")}
                          </p>
                        ) : null}
                      </div>
                      <div className="ml-auto flex shrink-0 items-center gap-2">
                        <div className="flex flex-col items-end gap-0.5">
                          <span className="text-[10px] font-medium">Available</span>
                          <Switch
                            size="sm"
                            checked={item.isAvailable}
                            onCheckedChange={(checked) => {
                              if (checked === item.isAvailable) {
                                return;
                              }
                              const payload = {
                                id: item.id,
                                name: item.name,
                                price: item.price,
                                description: item.description,
                                isAvailable: checked,
                                categoryId: item.categoryId,
                                options: item.options,
                              };
                              const prevAvailable = item.isAvailable;
                              setAddedMenuItems((rows) =>
                                rows.map((row) =>
                                  row.id === payload.id ? { ...row, isAvailable: checked } : row,
                                ),
                              );
                              void (async () => {
                                const result = await updateRestaurantMenuItemForOwner(payload);
                                if (result.error) {
                                  setAddedMenuItems((rows) =>
                                    rows.map((row) =>
                                      row.id === payload.id ? { ...row, isAvailable: prevAvailable } : row,
                                    ),
                                  );
                                  setMenuMsg(result.error);
                                  return;
                                }
                                setMenuMsg(
                                  `Menu item "${payload.name}" marked ${checked ? "available" : "unavailable"}.`,
                                );
                                loadMenuItems();
                                loadProgress();
                              })();
                            }}
                            aria-label={`${item.name} availability`}
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => onEditMenuItem(item)}
                          className="rounded p-1 text-slate-500 hover:bg-black/10 hover:text-black"
                          aria-label="Edit menu item"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onRemoveMenuItem(item.id, item.name)}
                          className="rounded p-1 text-rose-500 hover:bg-rose-500/20 hover:text-rose-700"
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
          </div>

          <div className="grid content-start gap-4">
            <form onSubmit={onAddMenuItem} className="grid content-start gap-3 rounded-xl border border-neutral-250 bg-neutral-200 p-4">
              <h3 className="text-sm font-semibold text-black">Add new menu item</h3>
              <div className="flex items-center gap-3">
              <div className="rounded-lg border border-neutral-200 bg-neutral-150 p-2">
                {menuImagePreviewUrl ? (
                  <img
                    src={menuImagePreviewUrl}
                    alt="Dish preview"
                    className="h-40 w-40 rounded object-cover"
                  />
                ) : (
                  <div className="h-40 w-40 rounded bg-neutral-100" />
                )}
              </div>
              <label className="grid gap-1 text-xs">
                Dish picture
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setMenuImageFile(e.target.files?.[0] ?? null)}
                  className="rounded-lg border border-orange-200 bg-orange-100 px-3 py-2 text-sm outline-none ring-orange-500 focus:ring"
                />
              </label>
              </div>
              <label className="grid gap-1 text-xs">
                Name
                <input
                  value={menuForm.name}
                  onChange={(e) => setMenuForm((s) => ({ ...s, name: e.target.value }))}
                  className="rounded-lg border border-neutral-200 bg-neutral-100 px-3 py-2 text-sm text-black outline-none ring-orange-500 focus:ring"
                  placeholder="Dish name"
                />
              </label>
              <label className="grid gap-1 text-xs">
                Price
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={menuForm.price}
                  onChange={(e) => setMenuForm((s) => ({ ...s, price: e.target.value }))}
                  className="rounded-lg border border-neutral-200 bg-neutral-100 px-3 py-2 text-sm text-black outline-none ring-orange-500 focus:ring"
                  placeholder="0"
                />
              </label>
              <label className="grid gap-1 text-xs">
                Description
                <input
                  value={menuForm.description}
                  onChange={(e) => setMenuForm((s) => ({ ...s, description: e.target.value }))}
                  className="rounded-lg border border-neutral-200 bg-neutral-100 px-3 py-2 text-sm text-black outline-none ring-orange-500 focus:ring"
                  placeholder="Short description"
                />
              </label>
              <label className="grid gap-1 text-xs">
                Category
                <select
                  value={menuForm.categoryId}
                  onChange={(e) => setMenuForm((s) => ({ ...s, categoryId: e.target.value }))}
                  className="rounded-lg border border-neutral-200 bg-neutral-100 px-3 py-2 text-sm text-black outline-none ring-orange-500 focus:ring"
                >
                  <option value="">Select category</option>
                  {menuCategories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                  <option value="__new__">+ Add new category</option>
                </select>
              </label>
              {menuForm.categoryId === "__new__" ? (
                <label className="grid gap-1 text-xs">
                  New category name
                  <input
                    value={menuForm.newCategoryName}
                    onChange={(e) => setMenuForm((s) => ({ ...s, newCategoryName: e.target.value }))}
                    className="rounded-lg border border-neutral-200 bg-neutral-100 px-3 py-2 text-sm text-black outline-none ring-orange-500 focus:ring"
                    placeholder="e.g. Burgers"
                  />
                </label>
              ) : null}
              <div className="grid gap-2 rounded-lg border border-orange-200 bg-orange-50 p-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-black">Options (e.g. Pizza flavours)</p>
                  <button
                    type="button"
                    onClick={() =>
                      setMenuForm((s) => ({
                        ...s,
                        options: [...s.options, { id: crypto.randomUUID?.() ?? `${Date.now()}-${s.options.length}`, label: "" }],
                      }))
                    }
                    className="rounded-md border border-orange-500 px-2 py-1 text-[11px] font-semibold text-orange-600 hover:bg-orange-100"
                  >
                    + Add option
                  </button>
                </div>
                {menuForm.options.length === 0 ? (
                  <p className="text-[11px] text-slate-600">No options added. Use button to add flavours/options.</p>
                ) : (
                  <div className="space-y-2">
                    {menuForm.options.map((option) => (
                      <div key={option.id} className="flex items-center gap-2">
                        <input
                          value={option.label}
                          onChange={(e) =>
                            setMenuForm((s) => ({
                              ...s,
                              options: s.options.map((row) =>
                                row.id === option.id ? { ...row, label: e.target.value } : row,
                              ),
                            }))
                          }
                          className="flex-1 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm text-black outline-none ring-orange-500 focus:ring"
                          placeholder="Option name (e.g. Tikka, Fajita)"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setMenuForm((s) => ({
                              ...s,
                              options: s.options.filter((row) => row.id !== option.id),
                            }))
                          }
                          className="rounded-md border border-rose-400 px-2 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-100"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex items-center justify-between gap-3 rounded-lg border border-orange-500 bg-white px-3 py-2 text-xs">
                <span
                  className={`font-semibold ${
                    menuForm.isAvailable ? "text-emerald-700" : "text-amber-700"
                  }`}
                  id="menu-item-available-label"
                >
                  {menuForm.isAvailable ? "Available" : "Not available"}
                </span>
                <Switch
                  size="sm"
                  checked={menuForm.isAvailable}
                  onCheckedChange={(checked) =>
                    setMenuForm((s) => ({ ...s, isAvailable: checked }))
                  }
                  aria-labelledby="menu-item-available-label"
                />
              </div>
              {menuMsg ? (
                <p
                  className={`text-xs ${
                    menuMsg.endsWith("added.") || menuMsg.endsWith("updated.") || menuMsg.includes("marked")
                      ? "text-emerald-700"
                      : "text-rose-700"
                  }`}
                >
                  {menuMsg}
                </p>
              ) : null}
              <button
                type={editingMenuItemId ? "button" : "submit"}
                onClick={editingMenuItemId ? () => void onSaveEditedMenuItem() : undefined}
                className="rounded-lg bg-orange-500 px-3 py-2 text-sm font-semibold text-white hover:bg-orange-400"
              >
                {editingMenuItemId ? "Save changes" : "Add item"}
              </button>
            </form>

            <div className="rounded-xl border border-neutral-250 bg-neutral-100 p-4">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-sm font-semibold">Added deals</p>
                <p className="text-xs text-slate-700">Total: {addedDeals.length}</p>
              </div>
              {addedDeals.length === 0 ? (
                <p className="text-xs text-slate-700">No deal added yet.</p>
              ) : (
                <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                  {addedDeals.map((deal) => (
                    <div key={deal.id} className="group flex items-start gap-2 rounded-md border border-neutral-300 bg-white p-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold">{deal.title}</p>
                        <p className="text-xs text-emerald-700">PKR {deal.dealPrice}</p>
                        <p className="truncate text-xs text-slate-700">{deal.description || "No description"}</p>
                        <p className="truncate text-[11px]">{deal.dishNames.join(", ") || "No dishes"}</p>
                        <p className={`text-[11px] ${deal.isActive ? "text-emerald-700" : "text-amber-700"}`}>
                          {deal.isActive ? "Available" : "Unavailable"}
                        </p>
                      </div>
                      <div className="ml-auto flex items-center gap-2">
                        <div className="flex flex-col items-end gap-0.5">
                          <span className="text-[10px] font-medium">Available</span>
                          <Switch
                            size="sm"
                            checked={deal.isActive}
                            onCheckedChange={(checked) => {
                              if (checked === deal.isActive) {
                                return;
                              }
                              const payload = {
                                id: deal.id,
                                title: deal.title,
                                dealPrice: deal.dealPrice,
                                description: deal.description,
                                menuLines: deal.menuLines.map((line) => ({
                                  menuItemId: line.menuItemId,
                                  quantity: line.quantity,
                                  optionMode: line.optionMode,
                                  selectedOptionLabels: line.selectedOptionLabels,
                                })),
                                isActive: checked,
                              };
                              const prevActive = deal.isActive;
                              setAddedDeals((rows) =>
                                rows.map((row) => (row.id === payload.id ? { ...row, isActive: checked } : row)),
                              );
                              void (async () => {
                                const result = await updateRestaurantDealForOwner(payload);
                                if (result.error) {
                                  setAddedDeals((rows) =>
                                    rows.map((row) =>
                                      row.id === payload.id ? { ...row, isActive: prevActive } : row,
                                    ),
                                  );
                                  setDealMsg(result.error);
                                  return;
                                }
                                setDealMsg(`Deal "${payload.title}" marked ${checked ? "available" : "unavailable"}.`);
                                loadDeals();
                                loadProgress();
                              })();
                            }}
                            aria-label={`${deal.title} availability`}
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => onEditDeal(deal)}
                          className="rounded p-1 text-slate-500 hover:bg-black/10 hover:text-black"
                          aria-label="Edit deal"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onRemoveDeal(deal.id, deal.title)}
                          className="rounded p-1 text-rose-500 hover:bg-rose-500/20 hover:text-rose-700"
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
          </div>
        </div>
      </ShellCard>
    </main>
  );
}
