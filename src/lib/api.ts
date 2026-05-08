import { supabase } from "@/lib/supabase";
import type { MenuItem } from "@/types/domain";

type SetupItem = {
  key: "logo" | "menu" | "timings" | "deals" | "delivery" | "subdomain_qr";
  label: string;
  completed: boolean;
  hint: string;
};

export type RestaurantSchedule = {
  openingDays: string[];
  openingTime: string;
  closingTime: string;
  deliveryEtaMinutes: number;
  /** Flat delivery fee in PKR (saved inside schedule JSON). */
  deliveryPrice: number;
  /** Editable location/address from onboarding. */
  restaurantAddress: string;
};

const SCHEDULE_PREFIX = "json:";
const MENU_META_PREFIX = "menu_json:";
const DEAL_META_PREFIX = "deal_json:";

function createUuid() {
  const maybeRandomUuid = globalThis.crypto?.randomUUID;
  if (typeof maybeRandomUuid === "function") {
    return maybeRandomUuid.call(globalThis.crypto);
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
    const rand = Math.floor(Math.random() * 16);
    const value = char === "x" ? rand : (rand & 0x3) | 0x8;
    return value.toString(16);
  });
}

function parseRestaurantSchedule(openHours: string | null, deliveryEtaMinutes: number | null): RestaurantSchedule {
  const defaultDeliveryPrice = 250;
  const fallback: RestaurantSchedule = {
    openingDays: [],
    openingTime: "",
    closingTime: "",
    deliveryEtaMinutes: deliveryEtaMinutes ?? 35,
    deliveryPrice: defaultDeliveryPrice,
    restaurantAddress: "",
  };

  if (!openHours) {
    return fallback;
  }

  if (openHours.startsWith(SCHEDULE_PREFIX)) {
    try {
      const parsed = JSON.parse(openHours.slice(SCHEDULE_PREFIX.length)) as Partial<RestaurantSchedule>;
      const fromJson =
        parsed.deliveryPrice != null && Number.isFinite(Number(parsed.deliveryPrice))
          ? Number(parsed.deliveryPrice)
          : defaultDeliveryPrice;
      return {
        openingDays: Array.isArray(parsed.openingDays) ? parsed.openingDays : [],
        openingTime: parsed.openingTime ?? "",
        closingTime: parsed.closingTime ?? "",
        deliveryEtaMinutes: deliveryEtaMinutes ?? parsed.deliveryEtaMinutes ?? 35,
        deliveryPrice: Math.min(1_000_000, Math.max(0, fromJson)),
        restaurantAddress: "",
      };
    } catch {
      return fallback;
    }
  }

  // Legacy compatibility for old "open - close" text value.
  const [openingTime = "", closingTime = ""] = openHours.split("-").map((part) => part.trim());
  return {
    openingDays: [],
    openingTime,
    closingTime,
    deliveryEtaMinutes: deliveryEtaMinutes ?? 35,
    deliveryPrice: defaultDeliveryPrice,
    restaurantAddress: "",
  };
}

function serializeRestaurantSchedule(schedule: RestaurantSchedule) {
  const payload = JSON.stringify({
    openingDays: schedule.openingDays,
    openingTime: schedule.openingTime,
    closingTime: schedule.closingTime,
    deliveryEtaMinutes: schedule.deliveryEtaMinutes,
    deliveryPrice: schedule.deliveryPrice,
  });
  return `${SCHEDULE_PREFIX}${payload}`;
}

type MenuItemOption = { label: string };

function parseMenuItemDetails(description: string | null) {
  const raw = (description ?? "").trim();
  if (!raw.startsWith(MENU_META_PREFIX)) {
    return { description: description ?? "", options: [] as MenuItemOption[] };
  }
  try {
    const parsed = JSON.parse(raw.slice(MENU_META_PREFIX.length)) as {
      description?: string;
      options?: Array<{ label?: string }>;
    };
    const options = (parsed.options ?? [])
      .map((row) => ({ label: String(row?.label ?? "").trim() }))
      .filter((row) => row.label.length > 0);
    return {
      description: parsed.description ?? "",
      options,
    };
  } catch {
    return { description: description ?? "", options: [] as MenuItemOption[] };
  }
}

function serializeMenuItemDetails(input: { description: string; options: MenuItemOption[] }) {
  const cleanDescription = input.description.trim();
  const cleanOptions = input.options
    .map((row) => ({ label: String(row.label ?? "").trim() }))
    .filter((row) => row.label.length > 0);

  if (cleanOptions.length === 0) {
    return cleanDescription || null;
  }
  return `${MENU_META_PREFIX}${JSON.stringify({
    description: cleanDescription,
    options: cleanOptions,
  })}`;
}

function parseDealDetails(description: string | null) {
  const raw = (description ?? "").trim();
  if (!raw.startsWith(DEAL_META_PREFIX)) {
    return {
      description: description ?? "",
      lineQuantities: {} as Record<string, number>,
      lineOptionRules: {} as Record<string, { mode: "all" | "selected"; optionLabels: string[] }>,
    };
  }
  try {
    const parsed = JSON.parse(raw.slice(DEAL_META_PREFIX.length)) as {
      description?: string;
      lineQuantities?: Record<string, number>;
      lineOptionRules?: Record<string, { mode?: string; optionLabels?: string[] }>;
    };
    const lineQuantities: Record<string, number> = {};
    const lineOptionRules: Record<string, { mode: "all" | "selected"; optionLabels: string[] }> = {};
    for (const [menuItemId, qty] of Object.entries(parsed.lineQuantities ?? {})) {
      const n = Number(qty);
      if (Number.isFinite(n) && n > 0) {
        lineQuantities[menuItemId] = Math.max(1, Math.round(n));
      }
    }
    for (const [menuItemId, rule] of Object.entries(parsed.lineOptionRules ?? {})) {
      const mode = rule?.mode === "selected" ? "selected" : "all";
      const optionLabels = ((rule?.optionLabels ?? []) as string[])
        .map((row) => String(row ?? "").trim())
        .filter((row) => row.length > 0);
      lineOptionRules[menuItemId] = { mode, optionLabels };
    }
    return {
      description: parsed.description ?? "",
      lineQuantities,
      lineOptionRules,
    };
  } catch {
    return {
      description: description ?? "",
      lineQuantities: {} as Record<string, number>,
      lineOptionRules: {} as Record<string, { mode: "all" | "selected"; optionLabels: string[] }>,
    };
  }
}

function serializeDealDetails(input: {
  description: string;
  lineQuantities: Record<string, number>;
  lineOptionRules: Record<string, { mode: "all" | "selected"; optionLabels: string[] }>;
}) {
  const cleanDescription = input.description.trim();
  const cleanQuantities: Record<string, number> = {};
  const cleanOptionRules: Record<string, { mode: "all" | "selected"; optionLabels: string[] }> = {};
  for (const [menuItemId, qty] of Object.entries(input.lineQuantities)) {
    const n = Number(qty);
    if (Number.isFinite(n) && n > 0) {
      cleanQuantities[menuItemId] = Math.max(1, Math.round(n));
    }
  }
  for (const [menuItemId, rule] of Object.entries(input.lineOptionRules)) {
    const mode = rule.mode === "selected" ? "selected" : "all";
    const optionLabels = (rule.optionLabels ?? [])
      .map((label) => String(label ?? "").trim())
      .filter((label) => label.length > 0);
    cleanOptionRules[menuItemId] = { mode, optionLabels };
  }
  if (Object.keys(cleanQuantities).length === 0 && Object.keys(cleanOptionRules).length === 0) {
    return cleanDescription || null;
  }
  return `${DEAL_META_PREFIX}${JSON.stringify({
    description: cleanDescription,
    lineQuantities: cleanQuantities,
    lineOptionRules: cleanOptionRules,
  })}`;
}

async function resolveRestaurantOwnerTenantId(): Promise<{ tenantId: string } | { error: string }> {
  const sessionQuery = await supabase.auth.getSession();
  const userId = sessionQuery.data.session?.user?.id;
  if (!userId) {
    return { error: "Not authenticated." };
  }

  const membershipQuery = await supabase
    .from("tenant_memberships")
    .select("tenant_id")
    .eq("user_id", userId)
    .eq("membership_role", "owner")
    .maybeSingle();

  if (membershipQuery.error || !membershipQuery.data?.tenant_id) {
    return { error: membershipQuery.error?.message ?? "No tenant membership found." };
  }

  return { tenantId: membershipQuery.data.tenant_id };
}

export async function updateRestaurantSchedule(input: RestaurantSchedule) {
  const res = await resolveRestaurantOwnerTenantId();
  if ("error" in res) {
    return { error: res.error };
  }

  const { error } = await supabase
    .from("restaurants")
    .update({
      open_hours: serializeRestaurantSchedule(input),
      delivery_eta_minutes: input.deliveryEtaMinutes,
      address: input.restaurantAddress.trim() || null,
    })
    .eq("tenant_id", res.tenantId);

  if (error) {
    return { error: error.message };
  }
  return { error: null as null };
}

export async function getRestaurantBrandLogoForOwner() {
  const res = await resolveRestaurantOwnerTenantId();
  if ("error" in res) {
    return { error: res.error, data: null as string | null };
  }

  const { data, error } = await supabase
    .from("restaurants")
    .select("brand_logo_url")
    .eq("tenant_id", res.tenantId)
    .maybeSingle();

  if (error) {
    return { error: error.message, data: null as string | null };
  }
  return { error: null as null, data: (data?.brand_logo_url as string | null) ?? null };
}

export async function updateRestaurantBrandLogoForOwner(brandLogoUrl: string) {
  const res = await resolveRestaurantOwnerTenantId();
  if ("error" in res) {
    return { error: res.error };
  }

  const { error } = await supabase
    .from("restaurants")
    .update({
      brand_logo_url: brandLogoUrl || null,
    })
    .eq("tenant_id", res.tenantId);

  if (error) {
    return { error: error.message };
  }
  return { error: null as null };
}

export async function getRestaurantSchedule() {
  const res = await resolveRestaurantOwnerTenantId();
  if ("error" in res) {
    return { error: res.error, data: null as null };
  }

  const { data, error } = await supabase
    .from("restaurants")
    .select("open_hours,delivery_eta_minutes,address")
    .eq("tenant_id", res.tenantId)
    .maybeSingle();

  if (error || !data) {
    return { error: error?.message ?? "Unable to load schedule.", data: null as null };
  }

  return {
    error: null,
    data: {
      ...parseRestaurantSchedule(data.open_hours, data.delivery_eta_minutes),
      restaurantAddress: (data.address as string | null) ?? "",
    },
  };
}

export async function insertRestaurantMenuItem(input: {
  imageUrl: string;
  name: string;
  price: number;
  description: string;
  isAvailable: boolean;
  categoryId: string | null;
  options: Array<{ label: string }>;
}) {
  const res = await resolveRestaurantOwnerTenantId();
  if ("error" in res) {
    return { error: res.error };
  }

  const payload = {
    tenant_id: res.tenantId,
    category_id: input.categoryId,
    image_url: input.imageUrl || null,
    name: input.name,
    price: input.price,
    description: serializeMenuItemDetails({ description: input.description, options: input.options }),
    is_available: input.isAvailable,
  };

  const { error } = await supabase.from("menu_items").insert(payload);

  if (error) {
    return { error: error.message };
  }
  return { error: null as null };
}

export async function getRestaurantMenuCategoriesForOwner() {
  const res = await resolveRestaurantOwnerTenantId();
  if ("error" in res) {
    return { error: res.error, data: [] as Array<{ id: string; name: string }> };
  }

  const { data, error } = await supabase
    .from("menu_categories")
    .select("id,name")
    .eq("tenant_id", res.tenantId)
    .order("name", { ascending: true });

  if (error || !data) {
    return { error: error?.message ?? "Unable to load categories.", data: [] as Array<{ id: string; name: string }> };
  }

  return {
    error: null as null,
    data: data.map((row: any) => ({
      id: row.id as string,
      name: row.name as string,
    })),
  };
}

export async function createRestaurantMenuCategoryForOwner(name: string) {
  const res = await resolveRestaurantOwnerTenantId();
  if ("error" in res) {
    return { error: res.error, data: null as null | { id: string; name: string } };
  }

  const cleanName = name.trim();
  if (!cleanName) {
    return { error: "Category name is required.", data: null as null | { id: string; name: string } };
  }

  const existing = await supabase
    .from("menu_categories")
    .select("id,name")
    .eq("tenant_id", res.tenantId)
    .ilike("name", cleanName)
    .maybeSingle();

  if (existing.error) {
    return { error: existing.error.message, data: null as null | { id: string; name: string } };
  }
  if (existing.data?.id) {
    return {
      error: null as null,
      data: { id: existing.data.id as string, name: (existing.data.name as string) ?? cleanName },
    };
  }

  const insert = await supabase
    .from("menu_categories")
    .insert({
      tenant_id: res.tenantId,
      name: cleanName,
    })
    .select("id,name")
    .single();

  if (insert.error || !insert.data) {
    return { error: insert.error?.message ?? "Unable to create category.", data: null as null | { id: string; name: string } };
  }

  return {
    error: null as null,
    data: {
      id: insert.data.id as string,
      name: insert.data.name as string,
    },
  };
}

export async function getRestaurantMenuItemsForOwner(options?: { includeUnavailable?: boolean }) {
  const res = await resolveRestaurantOwnerTenantId();
  if ("error" in res) {
    return {
      error: res.error,
      data: [] as Array<{
        id: string;
        imageUrl: string;
        name: string;
        price: number;
        description: string;
        isAvailable: boolean;
        categoryId: string | null;
        categoryName: string;
        options: Array<{ label: string }>;
      }>,
    };
  }

  let query = supabase
    .from("menu_items")
    .select("id,image_url,name,price,description,is_available,category_id,menu_categories(name)")
    .eq("tenant_id", res.tenantId);
  if (!options?.includeUnavailable) {
    query = query.eq("is_available", true);
  }
  const menuQuery = await query.order("created_at", { ascending: true });
  const { data, error } = menuQuery;

  if (error || !data) {
    return {
      error: error?.message ?? "Unable to load menu items.",
      data: [] as Array<{
        id: string;
        imageUrl: string;
        name: string;
        price: number;
        description: string;
        isAvailable: boolean;
        categoryId: string | null;
        categoryName: string;
        options: Array<{ label: string }>;
      }>,
    };
  }

  return {
    error: null,
    data: data.map((item: any) => {
      const parsed = parseMenuItemDetails((item.description as string | null) ?? "");
      return {
        id: item.id as string,
        imageUrl: (item.image_url as string | null) ?? "",
        name: item.name as string,
        price: Number(item.price),
        description: parsed.description,
        isAvailable: Boolean(item.is_available),
        categoryId: (item.category_id as string | null) ?? null,
        categoryName: (item.menu_categories?.name as string | null) ?? "Uncategorized",
        options: parsed.options,
      };
    }),
  };
}

export async function updateRestaurantMenuItemForOwner(input: {
  id: string;
  name: string;
  price: number;
  description: string;
  isAvailable: boolean;
  categoryId: string | null;
  options: Array<{ label: string }>;
}) {
  const res = await resolveRestaurantOwnerTenantId();
  if ("error" in res) {
    return { error: res.error };
  }

  const { error } = await supabase
    .from("menu_items")
    .update({
      name: input.name,
      price: input.price,
      description: serializeMenuItemDetails({ description: input.description, options: input.options }),
      is_available: input.isAvailable,
      category_id: input.categoryId,
    })
    .eq("id", input.id)
    .eq("tenant_id", res.tenantId);

  if (error) {
    return { error: error.message };
  }
  return { error: null as null };
}

export async function updateRestaurantMenuItemOrderForOwner(input: {
  orderedIds: string[];
}) {
  void input;
  return { error: null as null };
}

export async function deleteRestaurantMenuItemForOwner(id: string) {
  const res = await resolveRestaurantOwnerTenantId();
  if ("error" in res) {
    return { error: res.error };
  }

  // Soft delete behavior: keep historical rows and keep item in owner list,
  // but hide from public menu by marking unavailable.
  const { error } = await supabase
    .from("menu_items")
    .update({ is_available: false })
    .eq("id", id)
    .eq("tenant_id", res.tenantId);

  if (error) {
    return { error: error.message };
  }
  return { error: null as null };
}

export async function uploadRestaurantMenuImage(file: File) {
  const res = await resolveRestaurantOwnerTenantId();
  if ("error" in res) {
    return { error: res.error, imageUrl: null as string | null };
  }

  const bucket = import.meta.env.VITE_SUPABASE_MENU_BUCKET || "menu-images";
  const extension = file.name.split(".").pop()?.toLowerCase() || "jpg";
  const safeExt = extension.replace(/[^a-z0-9]/g, "") || "jpg";
  const filePath = `${res.tenantId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${safeExt}`;

  const upload = await supabase.storage.from(bucket).upload(filePath, file, {
    cacheControl: "3600",
    upsert: false,
  });

  if (upload.error) {
    const bucketMissing = /bucket.*not.*found/i.test(upload.error.message ?? "");
    return {
      error:
        bucketMissing
          ? "Storage bucket `menu-images` not found. Run the latest `supabase/schema.sql` in Supabase SQL editor."
          : upload.error.message ||
            "Image upload failed. Ensure storage bucket exists and upload policy allows authenticated users.",
      imageUrl: null as string | null,
    };
  }

  const publicUrl = supabase.storage.from(bucket).getPublicUrl(filePath).data.publicUrl;
  return { error: null, imageUrl: publicUrl };
}

export async function uploadRestaurantBrandLogo(file: File) {
  const res = await resolveRestaurantOwnerTenantId();
  if ("error" in res) {
    return { error: res.error, imageUrl: null as string | null };
  }

  const bucket = import.meta.env.VITE_SUPABASE_BRANDING_BUCKET || "restaurant-branding";
  const extension = file.name.split(".").pop()?.toLowerCase() || "png";
  const safeExt = extension.replace(/[^a-z0-9]/g, "") || "png";
  const filePath = `${res.tenantId}/brand-logo-${Date.now()}.${safeExt}`;

  const upload = await supabase.storage.from(bucket).upload(filePath, file, {
    cacheControl: "3600",
    upsert: true,
  });

  if (upload.error) {
    const bucketMissing = /bucket.*not.*found/i.test(upload.error.message ?? "");
    return {
      error:
        bucketMissing
          ? "Storage bucket `restaurant-branding` not found. Run the latest `supabase/schema.sql` in Supabase SQL editor."
          : upload.error.message || "Brand logo upload failed.",
      imageUrl: null as string | null,
    };
  }

  const publicUrl = supabase.storage.from(bucket).getPublicUrl(filePath).data.publicUrl;
  return { error: null, imageUrl: publicUrl };
}

export async function insertRestaurantDeal(input: {
  title: string;
  menuLines: Array<{ menuItemId: string; quantity: number; optionMode: "all" | "selected"; selectedOptionLabels: string[] }>;
  dealPrice: number;
  description: string;
  isActive: boolean;
}) {
  const res = await resolveRestaurantOwnerTenantId();
  if ("error" in res) {
    return { error: res.error };
  }

  const dealInsert = await supabase
    .from("deals")
    .insert({
      tenant_id: res.tenantId,
      // Keep legacy column populated for backward compatibility.
      menu_item_id: input.menuLines[0]?.menuItemId ?? null,
      title: input.title,
      deal_price: input.dealPrice,
      description: serializeDealDetails({
        description: input.description,
        lineQuantities: Object.fromEntries(
          input.menuLines.map((line) => [line.menuItemId, Math.max(1, Math.round(line.quantity))]),
        ),
        lineOptionRules: Object.fromEntries(
          input.menuLines.map((line) => [
            line.menuItemId,
            {
              mode: line.optionMode,
              optionLabels: line.selectedOptionLabels,
            },
          ]),
        ),
      }),
      discount_label: null,
      is_active: input.isActive,
    })
    .select("id")
    .single();

  if (dealInsert.error || !dealInsert.data) {
    return { error: dealInsert.error?.message ?? "Unable to create deal." };
  }

  const dealItemsInsert = await supabase.from("deal_items").insert(
    input.menuLines.map((line) => ({
      deal_id: dealInsert.data.id,
      menu_item_id: line.menuItemId,
    })),
  );

  if (dealItemsInsert.error) {
    return { error: dealItemsInsert.error.message };
  }
  return { error: null as null };
}

export async function getRestaurantDealsForOwner() {
  const res = await resolveRestaurantOwnerTenantId();
  if ("error" in res) {
    return {
      error: res.error,
      data: [] as Array<{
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
      }>,
    };
  }

  const [dealsQuery, dealItemsQuery] = await Promise.all([
    supabase
      .from("deals")
      .select("id,title,deal_price,description,is_active")
      .eq("tenant_id", res.tenantId)
      .order("created_at", { ascending: false }),
    supabase
      .from("deal_items")
      .select("deal_id,menu_item_id,menu_items(name)")
      .order("created_at", { ascending: true }),
  ]);

  if (dealsQuery.error || !dealsQuery.data) {
    return { error: dealsQuery.error?.message ?? "Unable to load deals.", data: [] };
  }
  if (dealItemsQuery.error || !dealItemsQuery.data) {
    return { error: dealItemsQuery.error?.message ?? "Unable to load deal items.", data: [] };
  }

  const grouped = new Map<string, { dishIds: string[]; dishNames: string[] }>();
  for (const row of dealItemsQuery.data as Array<any>) {
    const current = grouped.get(row.deal_id) ?? { dishIds: [], dishNames: [] };
    current.dishIds.push(row.menu_item_id);
    current.dishNames.push(row.menu_items?.name ?? "Dish");
    grouped.set(row.deal_id, current);
  }

  return {
    error: null,
    data: dealsQuery.data.map((deal: any) => {
      const linked = grouped.get(deal.id) ?? { dishIds: [], dishNames: [] };
      const parsedDeal = parseDealDetails((deal.description as string | null) ?? "");
      const menuLines = linked.dishIds.map((dishId, index) => ({
        menuItemId: dishId,
        itemName: linked.dishNames[index] ?? "Dish",
        quantity: parsedDeal.lineQuantities[dishId] ?? 1,
        optionMode: parsedDeal.lineOptionRules[dishId]?.mode ?? "all",
        selectedOptionLabels: parsedDeal.lineOptionRules[dishId]?.optionLabels ?? [],
      }));
      return {
        id: deal.id as string,
        title: deal.title as string,
        dealPrice: Number(deal.deal_price ?? 0),
        description: parsedDeal.description,
        dishIds: linked.dishIds,
        dishNames: linked.dishNames,
        menuLines,
        isActive: Boolean(deal.is_active),
      };
    }),
  };
}

async function ensureWalkInCustomer(tenantId: string) {
  const existing = await supabase
    .from("customers")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("full_name", "Walk-in Customer")
    .is("auth_user_id", null)
    .maybeSingle();

  if (existing.data?.id) {
    return { error: null as null, customerId: existing.data.id as string };
  }

  const created = await supabase
    .from("customers")
    .insert({
      tenant_id: tenantId,
      full_name: "Walk-in Customer",
      phone: "-",
      email: null,
      address: "Counter order",
      auth_user_id: null,
    })
    .select("id")
    .single();

  if (created.error || !created.data?.id) {
    return { error: created.error?.message ?? "Unable to create walk-in customer.", customerId: null as string | null };
  }

  return { error: null as null, customerId: created.data.id as string };
}

async function generateTenantOrderNumber(tenantId: string) {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const orderNumber = `CRV-${Math.floor(100000 + Math.random() * 900000)}`;
    const existing = await supabase
      .from("orders")
      .select("id")
      .eq("tenant_id", tenantId)
      .eq("order_number", orderNumber)
      .maybeSingle();
    if (!existing.data?.id) {
      return orderNumber;
    }
  }
  return `CRV-${Date.now().toString().slice(-6)}`;
}

export async function createRestaurantOrderForOwner(input: {
  menuLines: Array<{ id: string; quantity: number }>;
  dealLines: Array<{ id: string; quantity: number }>;
}) {
  const res = await resolveRestaurantOwnerTenantId();
  if ("error" in res) {
    return { error: res.error, orderNumber: null as string | null };
  }

  const clampQty = (n: number) => Math.min(99, Math.max(1, Math.floor(Number(n) || 1)));

  const menuLines = (input.menuLines ?? []).filter((row) => row.id && row.quantity > 0);
  const dealLines = (input.dealLines ?? []).filter((row) => row.id && row.quantity > 0);

  if (menuLines.length === 0 && dealLines.length === 0) {
    return { error: "Select at least one menu item or deal.", orderNumber: null as string | null };
  }

  const menuQtyById = new Map(menuLines.map((row) => [row.id, clampQty(row.quantity)]));
  const dealQtyById = new Map(dealLines.map((row) => [row.id, clampQty(row.quantity)]));
  const menuIds = [...menuQtyById.keys()];
  const dealIds = [...dealQtyById.keys()];

  const [menuQuery, dealsQuery] = await Promise.all([
    menuIds.length > 0
      ? supabase
          .from("menu_items")
          .select("id,name,price")
          .eq("tenant_id", res.tenantId)
          .in("id", menuIds)
      : Promise.resolve({ data: [], error: null } as any),
    dealIds.length > 0
      ? supabase
          .from("deals")
          .select("id,title,deal_price,deal_items(menu_items(name))")
          .eq("tenant_id", res.tenantId)
          .in("id", dealIds)
      : Promise.resolve({ data: [], error: null } as any),
  ]);

  if (menuQuery.error) {
    return { error: menuQuery.error.message, orderNumber: null as string | null };
  }
  if (dealsQuery.error) {
    return { error: dealsQuery.error.message, orderNumber: null as string | null };
  }

  const menuRows = (menuQuery.data ?? []) as Array<{ id: string; name: string; price: number }>;
  const dealRows = (dealsQuery.data ?? []) as Array<{
    id: string;
    title: string;
    deal_price: number | null;
    deal_items: Array<{ menu_items: { name: string } | null }> | null;
  }>;

  const lineItems = [
    ...menuRows.map((item) => ({
      menu_item_id: item.id,
      item_name: item.name,
      quantity: menuQtyById.get(item.id) ?? 1,
      unit_price: Number(item.price ?? 0),
    })),
    ...dealRows.map((deal) => {
      const included = (deal.deal_items ?? [])
        .map((row) => row.menu_items?.name ?? "Dish")
        .filter(Boolean)
        .join(", ");
      return {
        menu_item_id: null as string | null,
        item_name: included.length > 0 ? `Deal: ${deal.title} (${included})` : `Deal: ${deal.title}`,
        quantity: dealQtyById.get(deal.id) ?? 1,
        unit_price: Number(deal.deal_price ?? 0),
      };
    }),
  ];

  if (lineItems.length === 0) {
    return { error: "Selected items were not found.", orderNumber: null as string | null };
  }

  const customerRes = await ensureWalkInCustomer(res.tenantId);
  if (customerRes.error || !customerRes.customerId) {
    return { error: customerRes.error ?? "Unable to assign customer.", orderNumber: null as string | null };
  }

  const totalAmount = lineItems.reduce((sum, row) => sum + row.unit_price * row.quantity, 0);
  const orderNumber = await generateTenantOrderNumber(res.tenantId);

  const orderInsert = await supabase
    .from("orders")
    .insert({
      tenant_id: res.tenantId,
      customer_id: customerRes.customerId,
      order_number: orderNumber,
      status: "confirmed",
      payment_status: "pending",
      total_amount: totalAmount,
      delivery_eta_minutes: 35,
    })
    .select("id")
    .single();

  if (orderInsert.error || !orderInsert.data?.id) {
    return { error: orderInsert.error?.message ?? "Unable to create order.", orderNumber: null as string | null };
  }

  const orderItemsInsert = await supabase.from("order_items").insert(
    lineItems.map((item) => ({
      order_id: orderInsert.data.id,
      menu_item_id: item.menu_item_id,
      item_name: item.item_name,
      quantity: item.quantity,
      unit_price: item.unit_price,
    })),
  );

  if (orderItemsInsert.error) {
    return { error: orderItemsInsert.error.message, orderNumber: null as string | null };
  }

  return { error: null as null, orderNumber };
}

export async function getRestaurantOrdersForOwner() {
  const res = await resolveRestaurantOwnerTenantId();
  if ("error" in res) {
    return { error: res.error, data: [] as any[] };
  }

  const ordersQuery = await supabase
    .from("orders")
    .select(
      "id,order_number,status,payment_status,total_amount,created_at,customers(full_name,phone,email,address,auth_user_id)",
    )
    .eq("tenant_id", res.tenantId)
    .order("created_at", { ascending: false });

  if (ordersQuery.error || !ordersQuery.data) {
    return { error: ordersQuery.error?.message ?? "Unable to load orders.", data: [] as any[] };
  }

  const orderIds = ordersQuery.data.map((row) => row.id as string);
  if (orderIds.length === 0) {
    return { error: null as null, data: [] as any[] };
  }

  const itemsQuery = await supabase
    .from("order_items")
    .select("order_id,item_name,quantity,unit_price")
    .in("order_id", orderIds)
    .order("created_at", { ascending: true });

  if (itemsQuery.error || !itemsQuery.data) {
    return { error: itemsQuery.error?.message ?? "Unable to load order items.", data: [] as any[] };
  }

  const grouped = new Map<string, Array<{ itemName: string; quantity: number; unitPrice: number }>>();
  for (const row of itemsQuery.data as Array<any>) {
    const current = grouped.get(row.order_id) ?? [];
    current.push({
      itemName: row.item_name as string,
      quantity: Number(row.quantity ?? 0),
      unitPrice: Number(row.unit_price ?? 0),
    });
    grouped.set(row.order_id, current);
  }

  return {
    error: null as null,
    data: ordersQuery.data.map((order: any) => ({
      id: order.id as string,
      orderNumber: order.order_number as string,
      status: order.status as string,
      paymentStatus: order.payment_status as string,
      totalAmount: Number(order.total_amount ?? 0),
      createdAt: order.created_at as string,
      customerName: (order.customers?.full_name as string | null) ?? "",
      customerPhone: (order.customers?.phone as string | null) ?? "",
      customerEmail: (order.customers?.email as string | null) ?? "",
      customerAddress: (order.customers?.address as string | null) ?? "",
      isDeliveryOrder: (() => {
        const customerName = ((order.customers?.full_name as string | null) ?? "").trim().toLowerCase();
        const customerAddress = ((order.customers?.address as string | null) ?? "").trim().toLowerCase();
        const isWalkIn = customerName === "walk-in customer" || customerAddress === "counter order";
        return !isWalkIn;
      })(),
      items: grouped.get(order.id as string) ?? [],
    })),
  };
}

export async function updateRestaurantOrderForOwner(input: {
  id: string;
  status: "confirmed" | "preparing" | "assigned" | "on_the_way" | "delivered" | "cancelled";
  paymentStatus: "pending" | "paid" | "failed" | "refunded";
}) {
  const res = await resolveRestaurantOwnerTenantId();
  if ("error" in res) {
    return { error: res.error };
  }

  const { error } = await supabase
    .from("orders")
    .update({
      status: input.status,
      payment_status: input.paymentStatus,
    })
    .eq("id", input.id)
    .eq("tenant_id", res.tenantId);

  if (error) {
    return { error: error.message };
  }
  return { error: null as null };
}

export async function completeRestaurantOrderForOwner(id: string) {
  const res = await resolveRestaurantOwnerTenantId();
  if ("error" in res) {
    return { error: res.error };
  }

  const { error } = await supabase
    .from("orders")
    .update({
      status: "delivered",
      payment_status: "paid",
    })
    .eq("id", id)
    .eq("tenant_id", res.tenantId);

  if (error) {
    return { error: error.message };
  }
  return { error: null as null };
}

export async function deleteRestaurantOrderForOwner(id: string) {
  const res = await resolveRestaurantOwnerTenantId();
  if ("error" in res) {
    return { error: res.error };
  }

  const { error } = await supabase
    .from("orders")
    .delete()
    .eq("id", id)
    .eq("tenant_id", res.tenantId);

  if (error) {
    return { error: error.message };
  }
  return { error: null as null };
}

export async function updateRestaurantOrderItemsForOwner(input: {
  orderId: string;
  items: Array<{ itemName: string; quantity: number; unitPrice: number }>;
}) {
  const res = await resolveRestaurantOwnerTenantId();
  if ("error" in res) {
    return { error: res.error };
  }

  if (input.items.length === 0) {
    return { error: "Order must contain at least one item." };
  }

  const orderCheck = await supabase
    .from("orders")
    .select("id")
    .eq("id", input.orderId)
    .eq("tenant_id", res.tenantId)
    .maybeSingle();

  if (orderCheck.error || !orderCheck.data?.id) {
    return { error: orderCheck.error?.message ?? "Order not found." };
  }

  const deleteOldItems = await supabase.from("order_items").delete().eq("order_id", input.orderId);
  if (deleteOldItems.error) {
    return { error: deleteOldItems.error.message };
  }

  const insertItems = await supabase.from("order_items").insert(
    input.items.map((item) => ({
      order_id: input.orderId,
      menu_item_id: null,
      item_name: item.itemName,
      quantity: Math.max(1, Math.round(item.quantity)),
      unit_price: Number(item.unitPrice),
    })),
  );
  if (insertItems.error) {
    return { error: insertItems.error.message };
  }

  const totalAmount = input.items.reduce((sum, item) => sum + Number(item.unitPrice) * Math.max(1, Math.round(item.quantity)), 0);
  const updateOrder = await supabase
    .from("orders")
    .update({ total_amount: totalAmount })
    .eq("id", input.orderId)
    .eq("tenant_id", res.tenantId);

  if (updateOrder.error) {
    return { error: updateOrder.error.message };
  }

  return { error: null as null };
}

export async function updateRestaurantDealForOwner(input: {
  id: string;
  title: string;
  dealPrice: number;
  description: string;
  menuLines: Array<{ menuItemId: string; quantity: number; optionMode: "all" | "selected"; selectedOptionLabels: string[] }>;
  isActive: boolean;
}) {
  const res = await resolveRestaurantOwnerTenantId();
  if ("error" in res) {
    return { error: res.error };
  }

  const updateDeal = await supabase
    .from("deals")
    .update({
      title: input.title,
      deal_price: input.dealPrice,
      description: serializeDealDetails({
        description: input.description,
        lineQuantities: Object.fromEntries(
          input.menuLines.map((line) => [line.menuItemId, Math.max(1, Math.round(line.quantity))]),
        ),
        lineOptionRules: Object.fromEntries(
          input.menuLines.map((line) => [
            line.menuItemId,
            {
              mode: line.optionMode,
              optionLabels: line.selectedOptionLabels,
            },
          ]),
        ),
      }),
      menu_item_id: input.menuLines[0]?.menuItemId ?? null,
      is_active: input.isActive,
    })
    .eq("id", input.id)
    .eq("tenant_id", res.tenantId);

  if (updateDeal.error) {
    return { error: updateDeal.error.message };
  }

  const deleteOldLinks = await supabase.from("deal_items").delete().eq("deal_id", input.id);
  if (deleteOldLinks.error) {
    return { error: deleteOldLinks.error.message };
  }

  const insertLinks = await supabase.from("deal_items").insert(
    input.menuLines.map((line) => ({
      deal_id: input.id,
      menu_item_id: line.menuItemId,
    })),
  );
  if (insertLinks.error) {
    return { error: insertLinks.error.message };
  }

  return { error: null as null };
}

export async function deleteRestaurantDealForOwner(id: string) {
  const res = await resolveRestaurantOwnerTenantId();
  if ("error" in res) {
    return { error: res.error };
  }

  const { error } = await supabase
    .from("deals")
    .delete()
    .eq("id", id)
    .eq("tenant_id", res.tenantId);

  if (error) {
    return { error: error.message };
  }
  return { error: null as null };
}

async function resolvePublicTenantIdByKey(key: string) {
  const safeKey = key.replace(/,/g, "").trim().toLowerCase();
  if (!safeKey) {
    return { error: "Tenant key is missing.", tenantId: null as string | null };
  }

  // Prefer subdomain match first (primary key used in hosted URLs),
  // then fallback to legacy slug match.
  const bySubdomain = await supabase
    .from("tenants")
    .select("id,name")
    .eq("subdomain", safeKey)
    .limit(1);
  if (bySubdomain.error) {
    return { error: bySubdomain.error.message, tenantId: null as string | null, tenantName: "" };
  }
  if ((bySubdomain.data ?? []).length > 0) {
    return {
      error: null as null,
      tenantId: bySubdomain.data?.[0]?.id as string,
      tenantName: (bySubdomain.data?.[0]?.name as string | null) ?? "",
    };
  }

  const bySlug = await supabase
    .from("tenants")
    .select("id,name")
    .eq("slug", safeKey)
    .limit(1);
  if (bySlug.error) {
    return { error: bySlug.error.message, tenantId: null as string | null, tenantName: "" };
  }
  if ((bySlug.data ?? []).length > 0) {
    return {
      error: null as null,
      tenantId: bySlug.data?.[0]?.id as string,
      tenantName: (bySlug.data?.[0]?.name as string | null) ?? "",
    };
  }

  return { error: "Tenant not found.", tenantId: null as string | null, tenantName: "" };
}

export async function getPublicMenuByTenantSlug(slug: string): Promise<MenuItem[]> {
  const tenantRes = await resolvePublicTenantIdByKey(slug);
  if (tenantRes.error || !tenantRes.tenantId) {
    return [];
  }

  const menuQuery = await supabase
    .from("menu_items")
    .select("id,name,description,price,image_url,menu_categories(name)")
    .eq("tenant_id", tenantRes.tenantId)
    .eq("is_available", true)
    .order("created_at", { ascending: true });

  if (menuQuery.error || !menuQuery.data) {
    return [];
  }

  return menuQuery.data.map((item: any) => ({
    ...(() => {
      const parsed = parseMenuItemDetails(item.description as string | null);
      return {
        description: parsed.description,
        options: parsed.options,
      };
    })(),
    id: item.id,
    name: item.name,
    price: Number(item.price),
    image: item.image_url ?? "",
    category: item.menu_categories?.name ?? "Menu",
  }));
}

export async function getPublicRestaurantProfileByTenantSlug(slug: string) {
  const tenantRes = await resolvePublicTenantIdByKey(slug);
  if (tenantRes.error || !tenantRes.tenantId) {
    return { error: tenantRes.error ?? "Tenant not found.", data: null as null };
  }

  const profileQuery = await supabase
    .from("restaurants")
    .select("name,phone,email,address,open_hours,delivery_eta_minutes,brand_logo_url")
    .eq("tenant_id", tenantRes.tenantId)
    .maybeSingle();

  if (profileQuery.error || !profileQuery.data) {
    // If restaurant row is not publicly readable (RLS) or missing, still return tenant name
    // so customer page does not fallback to mock brand.
    return {
      error: null as null,
      data: {
        name: tenantRes.tenantName || "Restaurant",
        phone: "",
        email: "",
        address: "",
        openHours: "Open hours not available",
        deliveryEtaMinutes: 35,
        deliveryPrice: 250,
        brandLogoUrl: "",
      },
    };
  }

  const parsedSchedule = parseRestaurantSchedule(
    (profileQuery.data.open_hours as string | null) ?? "",
    profileQuery.data.delivery_eta_minutes as number | null,
  );
  const openHoursText =
    parsedSchedule.openingDays.length > 0 && parsedSchedule.openingTime && parsedSchedule.closingTime
      ? `${parsedSchedule.openingDays.join(", ")} • ${parsedSchedule.openingTime} - ${parsedSchedule.closingTime}`
      : (profileQuery.data.open_hours as string | null) ?? "Open hours not available";

  return {
    error: null as null,
    data: {
      name: (profileQuery.data.name as string | null) ?? "Restaurant",
      phone: (profileQuery.data.phone as string | null) ?? "",
      email: (profileQuery.data.email as string | null) ?? "",
      address: (profileQuery.data.address as string | null) ?? "",
      openHours: openHoursText,
      deliveryEtaMinutes: Number(profileQuery.data.delivery_eta_minutes ?? 35),
      deliveryPrice: parsedSchedule.deliveryPrice,
      brandLogoUrl: (profileQuery.data.brand_logo_url as string | null) ?? "",
    },
  };
}

export async function getPublicDealsByTenantSlug(slug: string) {
  const tenantRes = await resolvePublicTenantIdByKey(slug);
  if (tenantRes.error || !tenantRes.tenantId) {
    return [];
  }

  const dealsQuery = await supabase
    .from("deals")
    .select("id,title,description,deal_price,discount_label,deal_items(menu_item_id,menu_items(name,description))")
    .eq("tenant_id", tenantRes.tenantId)
    .eq("is_active", true)
    .order("created_at", { ascending: false });

  if (dealsQuery.error || !dealsQuery.data) {
    return [];
  }

  return dealsQuery.data.map((deal: any) => {
    const parsedDeal = parseDealDetails((deal.description as string | null) ?? "");
    const lines = ((deal.deal_items as Array<any> | null) ?? []).map((row) => {
      const parsedMenu = parseMenuItemDetails((row.menu_items?.description as string | null) ?? "");
      const menuItemId = (row.menu_item_id as string | null) ?? "";
      const optionRule = parsedDeal.lineOptionRules[menuItemId] ?? { mode: "all" as const, optionLabels: [] as string[] };
      const allowedOptions =
        optionRule.mode === "selected"
          ? parsedMenu.options.filter((option) => optionRule.optionLabels.includes(option.label))
          : parsedMenu.options;
      return {
        menuItemId,
        itemName: (row.menu_items?.name as string | null) ?? "Dish",
        quantity: parsedDeal.lineQuantities[menuItemId] ?? 1,
        options: allowedOptions,
      };
    });
    return {
      id: deal.id as string,
      title: (deal.title as string) ?? "Deal",
      description: parsedDeal.description,
      dealPrice: Number(deal.deal_price ?? 0),
      badge: (deal.discount_label as string | null) ?? "Active deal",
      dishNames: lines.map((line) => `${line.quantity}x ${line.itemName}`),
      lines,
    };
  });
}

type PlaceOrderInput = {
  tenantSlug: string;
  profile: {
    fullName: string;
    phone: string;
    email: string;
    address: string;
  };
  cartItems: Array<{ name: string; quantity: number; unitPrice: number }>;
};

type SendOrderEmailInput = {
  toEmail: string;
  customerName: string;
  orderNumber: string;
  tenantName: string;
  totalAmount: number;
  etaMinutes: number;
  items: Array<{ name: string; quantity: number; unitPrice: number }>;
};

async function sendOrderReceiptEmail(input: SendOrderEmailInput) {
  const { data, error } = await supabase.functions.invoke("send-order-confirmation", {
    body: {
      toEmail: input.toEmail,
      customerName: input.customerName,
      orderNumber: input.orderNumber,
      tenantName: input.tenantName,
      totalAmount: input.totalAmount,
      etaMinutes: input.etaMinutes,
      items: input.items,
    },
  });
  let httpDetail: string | null = null;
  if (error && typeof error === "object" && "context" in error) {
    try {
      const context = (error as { context?: { text?: () => Promise<string> } }).context;
      if (context && typeof context.text === "function") {
        httpDetail = await context.text();
      }
    } catch {
      httpDetail = null;
    }
  }
  const detail =
    httpDetail ||
    (error as { message?: string } | null)?.message ||
    (data as { error?: string; detail?: string } | null)?.error ||
    (data as { error?: string; detail?: string } | null)?.detail ||
    null;
  return { error, detail };
}

export async function placeClientOrder(input: PlaceOrderInput) {
  const tenantResult = await resolvePublicTenantIdByKey(input.tenantSlug);
  if (tenantResult.error || !tenantResult.tenantId) {
    return {
      error: tenantResult.error ?? "Tenant not found.",
      orderNumber: null as string | null,
      emailSent: false,
      emailError: null as string | null,
      deliveryEtaMinutes: 0,
      deliveryFee: 0,
    };
  }
  const tenantId = tenantResult.tenantId as string;

  const customerId = createUuid();
  const customerInsert = await supabase
    .from("customers")
    .insert({
      id: customerId,
      tenant_id: tenantId,
      full_name: input.profile.fullName,
      phone: input.profile.phone,
      email: input.profile.email,
      address: input.profile.address,
      auth_user_id: null,
    });

  if (customerInsert.error) {
    return {
      error: customerInsert.error?.message ?? "Unable to create customer.",
      orderNumber: null,
      emailSent: false,
      emailError: null as string | null,
      deliveryEtaMinutes: 0,
      deliveryFee: 0,
    };
  }

  const restaurantRow = await supabase
    .from("restaurants")
    .select("open_hours,delivery_eta_minutes")
    .eq("tenant_id", tenantId)
    .maybeSingle();
  const scheduleForOrder = parseRestaurantSchedule(
    (restaurantRow.data?.open_hours as string | null) ?? null,
    (restaurantRow.data?.delivery_eta_minutes as number | null) ?? null,
  );
  const deliveryFee = scheduleForOrder.deliveryPrice;
  const deliveryEtaMinutes = scheduleForOrder.deliveryEtaMinutes;

  const subtotal = input.cartItems.reduce((acc, item) => acc + item.quantity * item.unitPrice, 0);
  const total = subtotal + deliveryFee;
  const orderNumber = `CRV-${Math.floor(100000 + Math.random() * 900000)}`;

  const orderId = createUuid();
  const orderInsert = await supabase
    .from("orders")
    .insert({
      id: orderId,
      tenant_id: tenantId,
      customer_id: customerId,
      order_number: orderNumber,
      status: "confirmed",
      payment_status: "pending",
      total_amount: total,
      delivery_eta_minutes: deliveryEtaMinutes,
    });

  if (orderInsert.error) {
    return {
      error: orderInsert.error?.message ?? "Unable to create order.",
      orderNumber: null,
      emailSent: false,
      emailError: null as string | null,
      deliveryEtaMinutes: 0,
      deliveryFee: 0,
    };
  }

  const orderItemsInsert = await supabase.from("order_items").insert(
    input.cartItems.map((item) => ({
      order_id: orderId,
      menu_item_id: null,
      item_name: item.name,
      quantity: item.quantity,
      unit_price: item.unitPrice,
    })),
  );

  if (orderItemsInsert.error) {
    return {
      error: orderItemsInsert.error.message,
      orderNumber: null,
      emailSent: false,
      emailError: null as string | null,
      deliveryEtaMinutes: 0,
      deliveryFee: 0,
    };
  }

  let emailSent = false;
  let emailError: string | null = null;
  if (input.profile.email.trim()) {
    const emailResult = await sendOrderReceiptEmail({
      toEmail: input.profile.email.trim(),
      customerName: input.profile.fullName,
      orderNumber,
      tenantName: tenantResult.tenantName || "Restaurant",
      totalAmount: total,
      etaMinutes: deliveryEtaMinutes,
      items: input.cartItems,
    });
    emailSent = !emailResult.error;
    emailError = emailResult.error ? emailResult.detail ?? "Receipt email is not configured." : null;
  }

  return { error: null, orderNumber, emailSent, emailError, deliveryEtaMinutes, deliveryFee };
}

export async function getClientOrderProgress(orderNumber: string, customerEmail?: string) {
  if (customerEmail?.trim()) {
    const guestQuery = await supabase.rpc("get_guest_order_progress", {
      p_order_number: orderNumber,
      p_customer_email: customerEmail.trim(),
    });
    const row = ((guestQuery.data as Array<any> | null) ?? [])[0];
    if (!guestQuery.error && row) {
      return {
        error: null as null,
        data: {
          orderNumber: (row.order_number as string) ?? orderNumber,
          status: (row.status as string) ?? "confirmed",
          paymentStatus: (row.payment_status as string) ?? "pending",
          totalAmount: Number(row.total_amount ?? 0),
          etaMinutes: Number(row.delivery_eta_minutes ?? 35),
          createdAt: (row.created_at as string) ?? "",
          restaurantPhone: (row.restaurant_phone as string) ?? "",
          items: ((row.items as Array<any> | null) ?? []).map((item) => ({
            itemName: (item.item_name as string) ?? "Item",
            quantity: Number(item.quantity ?? 1),
            unitPrice: Number(item.unit_price ?? 0),
          })),
        },
      };
    }
  }

  const orderQuery = await supabase
    .from("orders")
    .select(
      "id,tenant_id,order_number,status,payment_status,total_amount,delivery_eta_minutes,created_at,customers(auth_user_id),order_items(item_name,quantity,unit_price)",
    )
    .eq("order_number", orderNumber)
    .maybeSingle();

  if (orderQuery.error || !orderQuery.data) {
    return { error: orderQuery.error?.message ?? "Order not found.", data: null as null };
  }

  const restaurantQuery = await supabase
    .from("restaurants")
    .select("phone")
    .eq("tenant_id", orderQuery.data.tenant_id as string)
    .maybeSingle();
  const restaurantPhone = restaurantQuery.error ? "" : ((restaurantQuery.data?.phone as string | null) ?? "");

  return {
    error: null as null,
    data: {
      orderNumber: orderQuery.data.order_number as string,
      status: (orderQuery.data.status as string) ?? "confirmed",
      paymentStatus: (orderQuery.data.payment_status as string) ?? "pending",
      totalAmount: Number(orderQuery.data.total_amount ?? 0),
      etaMinutes: Number(orderQuery.data.delivery_eta_minutes ?? 35),
      createdAt: (orderQuery.data.created_at as string) ?? "",
      restaurantPhone,
      items: ((orderQuery.data.order_items as Array<any> | null) ?? []).map((item) => ({
        itemName: (item.item_name as string) ?? "Item",
        quantity: Number(item.quantity ?? 1),
        unitPrice: Number(item.unit_price ?? 0),
      })),
    },
  };
}

export async function getClientOrdersForCustomer() {
  const sessionQuery = await supabase.auth.getSession();
  const authUserId = sessionQuery.data.session?.user?.id ?? null;
  if (!authUserId) {
    return { error: "You need to login first.", data: [] as any[] };
  }

  const customerQuery = await supabase
    .from("customers")
    .select("id")
    .eq("auth_user_id", authUserId)
    .order("created_at", { ascending: false });

  if (customerQuery.error || !customerQuery.data || customerQuery.data.length === 0) {
    return { error: customerQuery.error?.message ?? "No customer profile found.", data: [] as any[] };
  }

  const customerIds = customerQuery.data.map((row) => row.id as string);
  const ordersQuery = await supabase
    .from("orders")
    .select("id,order_number,status,payment_status,total_amount,delivery_eta_minutes,created_at")
    .in("customer_id", customerIds)
    .order("created_at", { ascending: false });

  if (ordersQuery.error || !ordersQuery.data) {
    return { error: ordersQuery.error?.message ?? "Unable to load orders.", data: [] as any[] };
  }

  return {
    error: null as null,
    data: ordersQuery.data.map((row: any) => ({
      id: row.id as string,
      orderNumber: row.order_number as string,
      status: (row.status as string) ?? "confirmed",
      paymentStatus: (row.payment_status as string) ?? "pending",
      totalAmount: Number(row.total_amount ?? 0),
      etaMinutes: Number(row.delivery_eta_minutes ?? 35),
      createdAt: (row.created_at as string) ?? "",
    })),
  };
}

export async function getRestaurantWorkspace() {
  const sessionQuery = await supabase.auth.getSession();
  const userId = sessionQuery.data.session?.user?.id;
  if (!userId) {
    return { error: "Not authenticated.", data: null as null };
  }

  const membershipQuery = await supabase
    .from("tenant_memberships")
    .select("tenant_id")
    .eq("user_id", userId)
    .eq("membership_role", "owner")
    .maybeSingle();

  if (membershipQuery.error || !membershipQuery.data?.tenant_id) {
    return { error: membershipQuery.error?.message ?? "No tenant membership found.", data: null as null };
  }

  const tenantId = membershipQuery.data.tenant_id;

  const tenantQuery = await supabase
    .from("tenants")
    .select("id,subdomain")
    .eq("id", tenantId)
    .maybeSingle();

  if (tenantQuery.error || !tenantQuery.data) {
    return { error: tenantQuery.error?.message ?? "Unable to load tenant.", data: null as null };
  }

  const restaurantQuery = await supabase
    .from("restaurants")
    .select("name,address,open_hours,qr_code_url")
    .eq("tenant_id", tenantId)
    .maybeSingle();

  if (restaurantQuery.error || !restaurantQuery.data) {
    return { error: restaurantQuery.error?.message ?? "Unable to load restaurant.", data: null as null };
  }

  const rootDomain = import.meta.env.VITE_ROOT_DOMAIN || "mycravo.com";
  return {
    error: null,
    data: {
      name: restaurantQuery.data.name,
      address: restaurantQuery.data.address ?? "",
      openHours: restaurantQuery.data.open_hours ?? "",
      subdomain: tenantQuery.data.subdomain,
      subdomainUrl: `https://${tenantQuery.data.subdomain}.${rootDomain}`,
      qrCodeUrl: restaurantQuery.data.qr_code_url as string | null,
    },
  };
}

export async function getRestaurantProfileForOwner() {
  const res = await resolveRestaurantOwnerTenantId();
  if ("error" in res) {
    return { error: res.error, data: null as null };
  }

  const { data, error } = await supabase
    .from("restaurants")
    .select("name,phone,email")
    .eq("tenant_id", res.tenantId)
    .maybeSingle();

  if (error || !data) {
    return { error: error?.message ?? "Unable to load restaurant profile.", data: null as null };
  }

  return {
    error: null as null,
    data: {
      name: (data.name as string | null) ?? "Restaurant",
      phone: (data.phone as string | null) ?? "",
      email: (data.email as string | null) ?? "",
    },
  };
}

export async function getRestaurantPostLoginRoute() {
  const setup = await getRestaurantSetupProgress();
  if (setup.error || !setup.data) {
    return "/restaurant/onboarding";
  }
  if (setup.data.progress.completed === setup.data.progress.total) {
    return "/restaurant/dashboard";
  }
  return "/restaurant/onboarding";
}

export async function getRestaurantSetupProgress() {
  const sessionQuery = await supabase.auth.getSession();
  const userId = sessionQuery.data.session?.user?.id;
  if (!userId) {
    return { error: "Not authenticated.", data: null as null };
  }

  const membershipQuery = await supabase
    .from("tenant_memberships")
    .select("tenant_id")
    .eq("user_id", userId)
    .eq("membership_role", "owner")
    .maybeSingle();

  if (membershipQuery.error || !membershipQuery.data?.tenant_id) {
    return { error: membershipQuery.error?.message ?? "No tenant membership found.", data: null as null };
  }

  const tenantId = membershipQuery.data.tenant_id;

  const [tenantQuery, restaurantQuery, menuCountQuery, dealsCountQuery] = await Promise.all([
    supabase.from("tenants").select("subdomain,status").eq("id", tenantId).maybeSingle(),
    supabase
      .from("restaurants")
      .select("name,address,open_hours,delivery_eta_minutes,qr_code_url,brand_logo_url")
      .eq("tenant_id", tenantId)
      .maybeSingle(),
    supabase
      .from("menu_items")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", tenantId)
      .eq("is_available", true),
    supabase
      .from("deals")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", tenantId)
      .eq("is_active", true),
  ]);

  if (tenantQuery.error || !tenantQuery.data) {
    return { error: tenantQuery.error?.message ?? "Unable to load tenant.", data: null as null };
  }
  if (restaurantQuery.error || !restaurantQuery.data) {
    return { error: restaurantQuery.error?.message ?? "Unable to load restaurant.", data: null as null };
  }

  const menuCount = menuCountQuery.count ?? 0;
  const dealsCount = dealsCountQuery.count ?? 0;
  const address = restaurantQuery.data.address ?? "";
  const openHours = restaurantQuery.data.open_hours ?? "";
  const deliveryEtaMinutes = restaurantQuery.data.delivery_eta_minutes ?? 0;
  const parsedSchedule = parseRestaurantSchedule(openHours, deliveryEtaMinutes);

  const items: SetupItem[] = [
    {
      key: "logo",
      label: "Upload brand logo",
      completed: (restaurantQuery.data.brand_logo_url ?? "").trim().length > 0,
      hint:
        (restaurantQuery.data.brand_logo_url ?? "").trim().length > 0
          ? "Brand logo uploaded"
          : "Upload your restaurant brand logo",
    },
    {
      key: "menu",
      label: "Create public menu",
      completed: menuCount > 0,
      hint: menuCount > 0 ? `${menuCount} item(s) published` : "Add at least one active menu item",
    },
    {
      key: "timings",
      label: "Set operating hours",
      completed:
        parsedSchedule.openingDays.length > 0 &&
        parsedSchedule.openingTime.trim().length > 0 &&
        parsedSchedule.closingTime.trim().length > 0,
      hint:
        parsedSchedule.openingDays.length > 0
          ? `${parsedSchedule.openingDays.join(", ")} • ${parsedSchedule.openingTime} - ${parsedSchedule.closingTime}`
          : "Select days and set opening/closing time",
    },
    {
      key: "deals",
      label: "Create offers and deals",
      completed: dealsCount > 0,
      hint: dealsCount > 0 ? `${dealsCount} active deal(s)` : "Add at least one active deal",
    },
    {
      key: "delivery",
      label: "Set delivery estimate & fee",
      completed: deliveryEtaMinutes > 0,
      hint:
        deliveryEtaMinutes > 0
          ? `${deliveryEtaMinutes} min • PKR ${parsedSchedule.deliveryPrice.toFixed(0)} delivery`
          : "Set average delivery time and delivery price",
    },
    {
      key: "subdomain_qr",
      label: "Generate subdomain + QR",
      completed:
        tenantQuery.data.subdomain.trim().length > 0 &&
        (restaurantQuery.data.qr_code_url ?? "").trim().length > 0,
      hint:
        tenantQuery.data.subdomain && restaurantQuery.data.qr_code_url
          ? `${tenantQuery.data.subdomain}.${import.meta.env.VITE_ROOT_DOMAIN || "mycravo.com"}`
          : "Subdomain or QR still missing",
    },
  ];

  const completed = items.filter((item) => item.completed).length;
  return {
    error: null,
    data: {
      items,
      progress: {
        completed,
        total: items.length,
        percentage: Math.round((completed / items.length) * 100),
      },
    },
  };
}
