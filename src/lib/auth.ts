import { supabase } from "@/lib/supabase";
import type { UserRole } from "@/types/domain";

type SignupInput = {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  role: UserRole;
  restaurantName?: string;
};

function profileRole(role: UserRole): "admin" | "restaurant_owner" | "client" {
  if (role === "restaurant") {
    return "restaurant_owner";
  }
  return role;
}

export async function signupWithRole(input: SignupInput) {
  try {
    const { data, error } = await supabase.auth.signUp({
      email: input.email,
      password: input.password,
      options: {
        data: {
          full_name: input.fullName,
          phone: input.phone,
        },
      },
    });
    if (error) {
      const isRateLimit = error.status === 429 || /rate limit/i.test(error.message);
      if (isRateLimit) {
        return {
          error: "Too many signup attempts. Please wait a few minutes and try again.",
          needsEmailVerification: false,
        };
      }
      return { error: error.message, needsEmailVerification: false };
    }

    const userId = data.user?.id;
    const hasSession = Boolean(data.session);

    if (userId && hasSession) {
      const { error: profileError } = await supabase.from("profiles").upsert({
        id: userId,
        full_name: input.fullName,
        phone: input.phone,
        role: profileRole(input.role),
      });

      if (profileError) {
        return { error: profileError.message, needsEmailVerification: false };
      }

      if (input.role === "restaurant") {
        const workspace = await createRestaurantWorkspace({
          ownerUserId: userId,
          contactEmail: input.email,
          contactPhone: input.phone,
          fallbackName: input.restaurantName || input.fullName,
        });

        if (workspace.error) {
          return { error: workspace.error, needsEmailVerification: false };
        }
      }
    }

    return { error: null, needsEmailVerification: !hasSession };
  } catch (error) {
    return {
      error:
        error instanceof Error
          ? `Network error: ${error.message}. Check internet/firewall/VPN and Supabase URL.`
          : "Network error during signup. Check internet/firewall/VPN and Supabase URL.",
      needsEmailVerification: false,
    };
  }
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 40);
}

async function createRestaurantWorkspace(input: {
  ownerUserId: string;
  contactEmail: string;
  contactPhone: string;
  fallbackName: string;
}) {
  const rootDomain = import.meta.env.VITE_ROOT_DOMAIN || "mycravo.com";
  const base = slugify(input.fallbackName || "restaurant") || "restaurant";

  let tenantId: string | null = null;
  let subdomainSlug: string | null = null;

  for (let attempt = 0; attempt < 6; attempt += 1) {
    const seed = Math.floor(10000 + Math.random() * 90000);
    const slugCandidate = `${base}-${seed}`;

    const tenantInsert = await supabase
      .from("tenants")
      .insert({
        name: input.fallbackName,
        slug: slugCandidate,
        subdomain: slugCandidate,
        status: "active",
      })
      .select("id")
      .single();

    if (!tenantInsert.error && tenantInsert.data) {
      tenantId = tenantInsert.data.id;
      subdomainSlug = slugCandidate;
      break;
    }

    const isDuplicate = tenantInsert.error?.code === "23505";
    if (!isDuplicate) {
      return { error: tenantInsert.error?.message ?? "Failed to create tenant." };
    }
  }

  if (!tenantId || !subdomainSlug) {
    return { error: "Could not generate a unique subdomain. Please try again." };
  }

  const memberInsert = await supabase.from("tenant_memberships").insert({
    tenant_id: tenantId,
    user_id: input.ownerUserId,
    membership_role: "owner",
  });

  if (memberInsert.error) {
    return { error: memberInsert.error.message };
  }

  const subdomainUrl = `https://${subdomainSlug}.${rootDomain}`;
  const qrCodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=320x320&data=${encodeURIComponent(subdomainUrl)}`;

  const restaurantInsert = await supabase.from("restaurants").insert({
    tenant_id: tenantId,
    name: input.fallbackName,
    phone: input.contactPhone,
    email: input.contactEmail,
    address: "Update address from onboarding",
    open_hours: "10:00 AM - 10:00 PM",
    delivery_eta_minutes: 35,
    qr_code_url: qrCodeUrl,
  });

  if (restaurantInsert.error) {
    return { error: restaurantInsert.error.message };
  }

  return { error: null };
}

export async function loginWithPassword(email: string, password: string) {
  try {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      return { error: error.message, role: null as UserRole | null };
    }

    const userId = data.user?.id;
    if (!userId) {
      return { error: null, role: null as UserRole | null };
    }

    const profileQuery = await supabase.from("profiles").select("role").eq("id", userId).maybeSingle();
    const dbRole = profileQuery.data?.role;

    if (dbRole === "restaurant_owner") {
      return { error: null, role: "restaurant" as UserRole };
    }
    if (dbRole === "admin" || dbRole === "client") {
      return { error: null, role: dbRole as UserRole };
    }

    return { error: null, role: null as UserRole | null };
  } catch (error) {
    return {
      error:
        error instanceof Error
          ? `Network error: ${error.message}. Check internet/firewall/VPN and Supabase URL.`
          : "Network error during login. Check internet/firewall/VPN and Supabase URL.",
      role: null as UserRole | null,
    };
  }
}

export async function signOut() {
  await supabase.auth.signOut();
}
