import { queryOptions } from "@tanstack/react-query";
import { backend } from "@/lib/backend/adapter";

export const categoriesQuery = queryOptions({
  queryKey: ["categories"],
  queryFn: async () => {
    const { data, error } = await backend.categories();
    if (error) throw error;
    return data ?? [];
  },
});

export const foodsQuery = queryOptions({
  queryKey: ["foods"],
  queryFn: async () => {
    const { data, error } = await backend.foods();
    if (error) throw error;
    return data ?? [];
  },
});

export const restaurantsQuery = queryOptions({
  queryKey: ["restaurants"],
  queryFn: async () => {
    const { data, error } = await backend.restaurants();
    if (error) throw error;
    return data ?? [];
  },
});

export const specialsQuery = queryOptions({
  queryKey: ["todays-specials"],
  queryFn: async () => {
    const { data, error } = await backend.todaysSpecials();
    if (error) throw error;
    return data ?? [];
  },
});

export const dealsQuery = queryOptions({
  queryKey: ["last-minute-deals"],
  queryFn: async () => {
    const { data, error } = await backend.activeDeals();
    if (error) throw error;
    return data ?? [];
  },
});

export const walletQuery = (userId) =>
  queryOptions({
    queryKey: ["wallet", userId],
    queryFn: async () => {
      const { data, error } = await backend.wallet.get();
      if (error) throw error;
      return data;
    },
  });

export const cartQuery = (userId) =>
  queryOptions({
    queryKey: ["cart", userId],
    queryFn: async () => {
      const { data, error } = await backend.cart(userId);
      if (error) throw error;
      return data ?? [];
    },
  });

export async function addToCart(userId, foodId, qty = 1) {
  const { error } = await backend.addToCart(userId, foodId, qty);
  if (error) throw error;
}

export const errMsg = (e) =>
  e && typeof e === "object" && "message" in e ? String(e.message) : "Something went wrong";
