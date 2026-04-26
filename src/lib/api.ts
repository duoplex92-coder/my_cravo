import { supabase } from "@/lib/supabase";
import type { MenuItem } from "@/types/domain";

type SetupItem = {
  key: "menu" | "timings" | "deals" | "delivery" | "subdomain_qr";
  label: string;
  completed: boolean;
  hint: string;
};

export type RestaurantSchedule = {
  openingDays: string[];
  openingTime: string;
  closingTime: string;
  deliveryEtaMinutes: number;
};

const SCHEDULE_PREFIX = "json:";

function parseRestaurantSchedule(openHours: string | null, deliveryEtaMinutes: number | null): RestaurantSchedule {
  const fallback: RestaurantSchedule = {
    openingDays: [],
    openingTime: "",
    closingTime: "",
    deliveryEtaMinutes: deliveryEtaMinutes ?? 35,
  };

  if (!openHours) {
    return fallback;
  }

  if (openHours.startsWith(SCHEDULE_PREFIX)) {
    try {
      const parsed = JSON.parse(openHours.slice(SCHEDULE_PREFIX.length)) as Partial<RestaurantSchedule>;
      return {
        openingDays: Array.isArray(parsed.openingDays) ? parsed.openingDays : [],
        openingTime: parsed.openingTime ?? "",
        closingTime: parsed.closingTime ?? "",
        deliveryEtaMinutes: deliveryEtaMinutes ?? parsed.deliveryEtaMinutes ?? 35,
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
  };
}

function serializeRestaurantSchedule(schedule: RestaurantSchedule) {
  const payload = JSON.stringify({
    openingDays: schedule.openingDays,
    openingTime: schedule.openingTime,
    closingTime: schedule.closingTime,
    deliveryEtaMinutes: schedule.deliveryEtaMinutes,
  });
  return `${SCHEDULE_PREFIX}${payload}`;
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
    .select("open_hours,delivery_eta_minutes")
    .eq("tenant_id", res.tenantId)
    .maybeSingle();

  if (error || !data) {
    return { error: error?.message ?? "Unable to load schedule.", data: null as null };
  }

  return {
    error: null,
    data: parseRestaurantSchedule(data.open_hours, data.delivery_eta_minutes),
  };
}

export async function insertRestaurantMenuItem(input: {
  imageUrl: string;
  name: string;
  price: number;
  description: string;
}) {
  const res = await resolveRestaurantOwnerTenantId();
  if ("error" in res) {
    return { error: res.error };
  }

  const { error } = await supabase.from("menu_items").insert({
    tenant_id: res.tenantId,
    image_url: input.imageUrl || null,
    name: input.name,
    price: input.price,
    description: input.description || null,
    is_available: true,
  });

  if (error) {
    return { error: error.message };
  }
  return { error: null as null };
}

export async function getRestaurantMenuItemsForOwner() {
  const res = await resolveRestaurantOwnerTenantId();
  if ("error" in res) {
    return { error: res.error, data: [] as Array<{ id: string; imageUrl: string; name: string; price: number; description: string }> };
  }

  const { data, error } = await supabase
    .from("menu_items")
    .select("id,image_url,name,price,description")
    .eq("tenant_id", res.tenantId)
    .order("created_at", { ascending: false });

  if (error || !data) {
    return {
      error: error?.message ?? "Unable to load menu items.",
      data: [] as Array<{ id: string; imageUrl: string; name: string; price: number; description: string }>,
    };
  }

  return {
    error: null,
    data: data.map((item) => ({
      id: item.id as string,
      imageUrl: (item.image_url as string | null) ?? "",
      name: item.name as string,
      price: Number(item.price),
      description: (item.description as string | null) ?? "",
    })),
  };
}

export async function updateRestaurantMenuItemForOwner(input: {
  id: string;
  name: string;
  price: number;
  description: string;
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
      description: input.description || null,
    })
    .eq("id", input.id)
    .eq("tenant_id", res.tenantId);

  if (error) {
    return { error: error.message };
  }
  return { error: null as null };
}

export async function deleteRestaurantMenuItemForOwner(id: string) {
  const res = await resolveRestaurantOwnerTenantId();
  if ("error" in res) {
    return { error: res.error };
  }

  const { error } = await supabase
    .from("menu_items")
    .delete()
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

export async function insertRestaurantDeal(input: {
  title: string;
  menuItemIds: string[];
  dealPrice: number;
  description: string;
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
      menu_item_id: input.menuItemIds[0] ?? null,
      title: input.title,
      deal_price: input.dealPrice,
      description: input.description || null,
      discount_label: null,
      is_active: true,
    })
    .select("id")
    .single();

  if (dealInsert.error || !dealInsert.data) {
    return { error: dealInsert.error?.message ?? "Unable to create deal." };
  }

  const dealItemsInsert = await supabase.from("deal_items").insert(
    input.menuItemIds.map((menuItemId) => ({
      deal_id: dealInsert.data.id,
      menu_item_id: menuItemId,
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
      }>,
    };
  }

  const [dealsQuery, dealItemsQuery] = await Promise.all([
    supabase
      .from("deals")
      .select("id,title,deal_price,description")
      .eq("tenant_id", res.tenantId)
      .eq("is_active", true)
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
      return {
        id: deal.id as string,
        title: deal.title as string,
        dealPrice: Number(deal.deal_price ?? 0),
        description: (deal.description as string | null) ?? "",
        dishIds: linked.dishIds,
        dishNames: linked.dishNames,
      };
    }),
  };
}

export async function updateRestaurantDealForOwner(input: {
  id: string;
  title: string;
  dealPrice: number;
  description: string;
  menuItemIds: string[];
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
      description: input.description || null,
      menu_item_id: input.menuItemIds[0] ?? null,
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
    input.menuItemIds.map((menuItemId) => ({
      deal_id: input.id,
      menu_item_id: menuItemId,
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

export async function getPublicMenuByTenantSlug(slug: string): Promise<MenuItem[]> {
  const tenantQuery = await supabase.from("tenants").select("id").eq("slug", slug).single();
  if (tenantQuery.error || !tenantQuery.data) {
    return [];
  }

  const menuQuery = await supabase
    .from("menu_items")
    .select("id,name,description,price,image_url,menu_categories(name)")
    .eq("tenant_id", tenantQuery.data.id)
    .eq("is_available", true)
    .order("created_at", { ascending: false });

  if (menuQuery.error || !menuQuery.data) {
    return [];
  }

  return menuQuery.data.map((item: any) => ({
    id: item.id,
    name: item.name,
    description: item.description ?? "",
    price: Number(item.price),
    image: item.image_url ?? "",
    category: item.menu_categories?.name ?? "Menu",
  }));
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

export async function placeClientOrder(input: PlaceOrderInput) {
  const tenantQuery = await supabase.from("tenants").select("id").eq("slug", input.tenantSlug).single();
  if (tenantQuery.error || !tenantQuery.data) {
    return { error: "Tenant not found.", orderNumber: null as string | null };
  }
  const tenantId = tenantQuery.data.id as string;

  const sessionQuery = await supabase.auth.getSession();
  const authUserId = sessionQuery.data.session?.user?.id ?? null;
  if (!authUserId) {
    return { error: "You need to login first.", orderNumber: null as string | null };
  }

  let customerId: string | null = null;

  const customerExisting = await supabase
    .from("customers")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("auth_user_id", authUserId)
    .maybeSingle();

  if (customerExisting.data?.id) {
    customerId = customerExisting.data.id;
  } else {
    const customerInsert = await supabase
      .from("customers")
      .insert({
        tenant_id: tenantId,
        full_name: input.profile.fullName,
        phone: input.profile.phone,
        email: input.profile.email,
        address: input.profile.address,
        auth_user_id: authUserId,
      })
      .select("id")
      .single();

    if (customerInsert.error || !customerInsert.data) {
      return { error: customerInsert.error?.message ?? "Unable to create customer.", orderNumber: null };
    }

    customerId = customerInsert.data.id;
  }

  const subtotal = input.cartItems.reduce((acc, item) => acc + item.quantity * item.unitPrice, 0);
  const delivery = 250;
  const total = subtotal + delivery;
  const orderNumber = `CRV-${Math.floor(100000 + Math.random() * 900000)}`;

  const orderInsert = await supabase
    .from("orders")
    .insert({
      tenant_id: tenantId,
      customer_id: customerId,
      order_number: orderNumber,
      status: "confirmed",
      payment_status: "pending",
      total_amount: total,
      delivery_eta_minutes: 35,
    })
    .select("id")
    .single();

  if (orderInsert.error || !orderInsert.data) {
    return { error: orderInsert.error?.message ?? "Unable to create order.", orderNumber: null };
  }

  const orderItemsInsert = await supabase.from("order_items").insert(
    input.cartItems.map((item) => ({
      order_id: orderInsert.data.id,
      menu_item_id: null,
      item_name: item.name,
      quantity: item.quantity,
      unit_price: item.unitPrice,
    })),
  );

  if (orderItemsInsert.error) {
    return { error: orderItemsInsert.error.message, orderNumber: null };
  }

  return { error: null, orderNumber };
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
      .select("name,address,open_hours,delivery_eta_minutes,qr_code_url")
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
      label: "Set delivery estimate",
      completed: deliveryEtaMinutes > 0,
      hint: deliveryEtaMinutes > 0 ? `${deliveryEtaMinutes} minutes` : "Set average delivery ETA",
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
