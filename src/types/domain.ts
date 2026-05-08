export type UserRole = "admin" | "restaurant" | "client";

export interface MenuItem {
  id: string;
  name: string;
  description: string;
  price: number;
  image: string;
  category: string;
  options?: Array<{ label: string }>;
}

export interface Deal {
  id: string;
  title: string;
  description: string;
  badge: string;
}

export interface RestaurantProfile {
  id: string;
  name: string;
  slug: string;
  phone: string;
  address: string;
  subscriptionPlan: "starter" | "growth" | "enterprise";
  openHours: string;
  averageDeliveryMinutes: number;
}
