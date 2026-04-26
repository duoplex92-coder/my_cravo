import type { Deal, MenuItem, RestaurantProfile } from "@/types/domain";

export const restaurant: RestaurantProfile = {
  id: "r-1",
  name: "Saffron & Stone",
  slug: "saffron-stone",
  phone: "+92 300 0000000",
  address: "Gulberg, Lahore",
  subscriptionPlan: "growth",
  openHours: "10:00 AM - 11:00 PM",
  averageDeliveryMinutes: 35,
};

export const menuItems: MenuItem[] = [
  {
    id: "m-1",
    name: "Truffle Chicken Biryani",
    description: "Aromatic basmati, saffron chicken, and truffle raita.",
    price: 1450,
    image:
      "https://images.unsplash.com/photo-1701579231305-d84d8af9a3fd?auto=format&fit=crop&w=900&q=80",
    category: "Chef Signature",
  },
  {
    id: "m-2",
    name: "Smoked Beef Burger",
    description: "Charcoal bun, smoked cheddar, and house aioli.",
    price: 1250,
    image:
      "https://images.unsplash.com/photo-1553979459-d2229ba7433b?auto=format&fit=crop&w=900&q=80",
    category: "Burgers",
  },
  {
    id: "m-3",
    name: "Pesto Pasta",
    description: "Fresh basil pesto, parmesan, and toasted pine nuts.",
    price: 990,
    image:
      "https://images.unsplash.com/photo-1621996346565-e3dbc646d9a9?auto=format&fit=crop&w=900&q=80",
    category: "Pasta",
  },
];

export const deals: Deal[] = [
  {
    id: "d-1",
    title: "Family Feast",
    description: "2 mains + 2 sides + 1 drink pitcher",
    badge: "Save 20%",
  },
  {
    id: "d-2",
    title: "Lunch Express",
    description: "Any burger + fries + drink before 4 PM",
    badge: "Popular",
  },
];
