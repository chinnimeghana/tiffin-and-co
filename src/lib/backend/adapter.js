// Tiffin & Co. Spring Boot REST API Client & Shape Mappers
export const SPRING_BASE_URL = String(
  import.meta.env?.VITE_API_BASE_URL ?? "http://localhost:8081"
).replace(/\/+$/, "");

export const backendMode = "spring";
export const AUTH_TOKEN_KEY = "tiffinco_auth_token";
export const AUTH_USER_KEY = "tiffinco_auth_user";

export function getStoredToken() {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(AUTH_TOKEN_KEY) || "";
  } catch {
    return "";
  }
}

export function setStoredAuth(token, user) {
  if (typeof window === "undefined") return;
  try {
    if (token) {
      window.localStorage.setItem(AUTH_TOKEN_KEY, token);
    } else {
      window.localStorage.removeItem(AUTH_TOKEN_KEY);
    }
    if (user) {
      window.localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
    } else {
      window.localStorage.removeItem(AUTH_USER_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function resolveMediaUrl(url) {
  if (!url) return null;
  const trimmed = String(url).trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/uploads/")) {
    return `${SPRING_BASE_URL}${trimmed}`;
  }
  return trimmed;
}

const ok = (data) => ({ data, error: null });
const fail = (e) => ({ data: null, error: e instanceof Error ? e : new Error(String(e)) });

export async function apiCall(path, { method = "GET", body, auth = true } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (auth) {
    const token = getStoredToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }
  const res = await fetch(`${SPRING_BASE_URL}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (res.status === 204) return null;
  const text = await res.text();
  let payload = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = text;
    }
  }
  if (!res.ok) {
    const msg =
      payload && typeof payload === "object"
        ? payload.message ?? payload.error
        : typeof payload === "string"
        ? payload
        : null;
    const err = new Error(typeof msg === "string" && msg ? msg : `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return payload;
}

export async function uploadImageFile(file) {
  const formData = new FormData();
  formData.append("file", file);
  const token = getStoredToken();
  const res = await fetch(`${SPRING_BASE_URL}/api/uploads`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.message || data?.error || `Upload failed (${res.status})`);
  }
  return resolveMediaUrl(data.url);
}

// ---- Shape mappers (Spring camelCase -> unified frontend snake_case + camelCase) ----
export function mapFood(f) {
  if (!f) return f;
  return {
    id: f.id,
    name: f.name,
    description: f.description ?? "",
    price: f.price,
    image_url: resolveMediaUrl(f.imageUrl ?? f.image_url),
    available: f.available ?? true,
    vegetarian: f.isVeg ?? f.vegetarian ?? true,
    category_id: f.categoryId ?? f.category_id ?? null,
    categories: f.categoryName ? { name: f.categoryName } : null,
    restaurant_id: f.restaurantId ?? f.restaurant_id ?? null,
    restaurant_name: f.restaurantName ?? f.restaurant_name ?? null,
    restaurants: f.restaurantName ? { name: f.restaurantName } : null,
    vendor_type: f.vendorType ?? f.vendor_type ?? null,
    restaurant_active: f.restaurantActive ?? true,
    dietary_tags: f.dietaryTags ?? f.dietary_tags ?? "",
    allergens: f.allergens ?? "",
    prep_time_mins: f.prepTimeMins ?? f.prep_time_mins ?? 20,
  };
}

export function mapCategory(c) {
  return c && { id: c.id, name: c.name, description: c.description ?? "", active: c.active ?? true };
}

export function mapRestaurant(r) {
  if (!r) return r;
  return {
    id: r.id,
    owner_user_id: r.ownerUserId ?? r.owner_user_id ?? null,
    name: r.name,
    description: r.description ?? "",
    cuisine: r.cuisine ?? "",
    image_url: resolveMediaUrl(r.imageUrl ?? r.image_url),
    address: r.address ?? "",
    active: r.active ?? true,
    approved: r.approved ?? true,
    vendor_type: r.vendorType ?? r.vendor_type ?? "RESTAURANT",
    contact_number: r.contactNumber ?? r.contact_number ?? "",
    service_area: r.serviceArea ?? r.service_area ?? "",
    operating_hours: r.operatingHours ?? r.operating_hours ?? "",
    delivery_options: r.deliveryOptions ?? r.delivery_options ?? "",
    rating_avg: Number(r.ratingAvg ?? r.rating_avg ?? 0),
    rating_count: Number(r.ratingCount ?? r.rating_count ?? 0),
    dish_count: Number(r.dishCount ?? r.dish_count ?? 0),
  };
}

export function mapCartLine(l) {
  return l && { id: l.id, quantity: l.quantity, food_items: mapFood(l.foodItem ?? l.food_item) };
}

export function mapOrder(o) {
  if (!o) return o;
  return {
    id: o.id,
    user_id: o.userId ?? o.user_id,
    restaurant_id: o.restaurantId ?? o.restaurant_id ?? null,
    restaurant_name: o.restaurantName ?? o.restaurant_name ?? null,
    order_number: o.orderNumber ?? o.order_number,
    created_at: o.createdAt ?? o.created_at,
    payment_status: o.paymentStatus ?? o.payment_status,
    payment_method: o.paymentMethod ?? o.payment_method ?? "COD",
    order_status: o.orderStatus ?? o.order_status,
    subtotal_amount: o.subtotalAmount ?? o.subtotal_amount ?? o.totalAmount ?? o.total_amount,
    total_amount: o.totalAmount ?? o.total_amount,
    coins_redeemed: o.coinsRedeemed ?? o.coins_redeemed ?? 0,
    coin_discount: o.coinDiscount ?? o.coin_discount ?? 0,
    coupon_code: o.couponCode ?? o.coupon_code ?? null,
    coupon_discount: o.couponDiscount ?? o.coupon_discount ?? 0,
    delivery_address: o.deliveryAddress ?? o.delivery_address ?? "",
    phone: o.phone ?? "",
    fulfillment_type: o.fulfillmentType ?? o.fulfillment_type ?? "DELIVERY",
    pickup_slot: o.pickupSlot ?? o.pickup_slot ?? null,
    container_type: o.containerType ?? o.container_type ?? "STANDARD",
    container_returned: Boolean(o.containerReturned ?? o.container_returned),
    delivery_person_name: o.deliveryPersonName ?? o.delivery_person_name ?? null,
    delivery_person_phone: o.deliveryPersonPhone ?? o.delivery_person_phone ?? null,
    group_order_id: o.groupOrderId ?? o.group_order_id ?? null,
  };
}

const mapOrderItem = (it) =>
  it && {
    id: it.id,
    quantity: it.quantity,
    food_name_snapshot: it.foodNameSnapshot ?? it.food_name_snapshot,
    unit_price_snapshot: it.unitPriceSnapshot ?? it.unit_price_snapshot,
    line_total: it.lineTotal ?? it.line_total,
  };

const mapHistory = (h) =>
  h && {
    id: h.id,
    changed_at: h.changedAt ?? h.changed_at,
    status: h.status,
  };

export function mapOrderDetail(payload) {
  if (!payload) return payload;
  const o = payload.order ?? payload;
  return {
    ...mapOrder(o),
    order_items: (payload.items ?? o.order_items ?? []).map(mapOrderItem),
    order_status_history: (payload.statusHistory ?? o.order_status_history ?? []).map(mapHistory),
  };
}

const mapSpringUser = (u) => ({
  id: u.id,
  email: u.email ?? "",
  full_name: u.fullName ?? u.full_name ?? "Unnamed",
  phone: u.phone ?? "",
  address: u.address ?? "",
  account_type: u.accountType ?? u.account_type ?? "CUSTOMER",
  roles: u.roles ?? [],
  isAdmin: Boolean(u.isAdmin),
  approved: Boolean(u.approved),
  coin_balance: u.coinBalance ?? 0,
  created_at: u.createdAt ?? u.created_at ?? null,
});

const toSpringFood = (row) => ({
  name: row.name,
  description: row.description ?? "",
  price: row.price,
  imageUrl: row.image_url ?? row.imageUrl ?? null,
  categoryId: row.category_id ?? row.categoryId ?? null,
  restaurantId: row.restaurant_id ?? row.restaurantId ?? null,
  vegetarian: row.vegetarian !== false,
  isVeg: row.vegetarian !== false,
  available: row.available !== false,
  dietaryTags: row.dietary_tags ?? row.dietaryTags ?? null,
  allergens: row.allergens ?? null,
});

export const backend = {
  mode: "spring",

  // Auth & Profile
  me: async () => {
    try {
      return ok(await apiCall("/api/auth/me"));
    } catch (e) {
      return fail(e);
    }
  },
  updateProfile: async (body) => {
    try {
      return ok(await apiCall("/api/auth/profile", { method: "PATCH", body }));
    } catch (e) {
      return fail(e);
    }
  },
  forgotPassword: async (email) => {
    try {
      return ok(await apiCall("/api/auth/forgot-password", { method: "POST", body: { email }, auth: false }));
    } catch (e) {
      return fail(e);
    }
  },
  resetPassword: async (token, password) => {
    try {
      return ok(await apiCall("/api/auth/reset-password", { method: "POST", body: { token, password }, auth: false }));
    } catch (e) {
      return fail(e);
    }
  },

  // Public Catalog
  categories: async () => {
    try {
      return ok(((await apiCall("/api/categories", { auth: false })) ?? []).map(mapCategory));
    } catch (e) {
      return fail(e);
    }
  },
  foods: async (params = {}) => {
    try {
      const qs = new URLSearchParams();
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
      });
      const suffix = qs.toString() ? `?${qs.toString()}` : "";
      return ok(((await apiCall(`/api/foods${suffix}`, { auth: false })) ?? []).map(mapFood));
    } catch (e) {
      return fail(e);
    }
  },
  restaurants: async (params = {}) => {
    try {
      const qs = new URLSearchParams();
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
      });
      const suffix = qs.toString() ? `?${qs.toString()}` : "";
      return ok(((await apiCall(`/api/restaurants${suffix}`, { auth: false })) ?? []).map(mapRestaurant));
    } catch (e) {
      return fail(e);
    }
  },
  restaurantDetail: async (id) => {
    try {
      const data = await apiCall(`/api/restaurants/${id}`, { auth: false });
      return ok({
        ...mapRestaurant(data),
        dishes: (data.dishes ?? []).map(mapFood),
        reviews: data.reviews ?? [],
      });
    } catch (e) {
      return fail(e);
    }
  },
  submitReview: async (payload) => {
    try {
      return ok(await apiCall("/api/reviews", { method: "POST", body: payload }));
    } catch (e) {
      return fail(e);
    }
  },
  approvedVendors: async () => {
    try {
      return ok((await apiCall("/api/vendors/approved", { auth: false })) ?? []);
    } catch (e) {
      return fail(e);
    }
  },

  // Specials & Deals
  todaysSpecials: async () => {
    try {
      return ok((await apiCall("/api/specials/today", { auth: false })) ?? []);
    } catch (e) {
      return fail(e);
    }
  },
  reserveSpecial: async (specialId, quantity = 1) => {
    try {
      return ok(await apiCall(`/api/specials/${specialId}/reserve`, { method: "POST", body: { quantity } }));
    } catch (e) {
      return fail(e);
    }
  },
  activeDeals: async () => {
    try {
      return ok((await apiCall("/api/deals/last-minute", { auth: false })) ?? []);
    } catch (e) {
      return fail(e);
    }
  },
  claimDeal: async (dealId) => {
    try {
      return ok(await apiCall(`/api/deals/${dealId}/claim`, { method: "POST" }));
    } catch (e) {
      return fail(e);
    }
  },

  // Cart
  cart: async () => {
    try {
      return ok(((await apiCall("/api/cart")) ?? []).map(mapCartLine));
    } catch (e) {
      return fail(e);
    }
  },
  addToCart: async (_userId, foodItemId, quantity = 1) => {
    try {
      return ok(await apiCall("/api/cart/items", { method: "POST", body: { foodItemId, quantity } }));
    } catch (e) {
      return fail(e);
    }
  },
  setCartQuantity: async (id, quantity) => {
    try {
      if (quantity <= 0) {
        await apiCall(`/api/cart/items/${id}`, { method: "DELETE" });
        return ok(null);
      }
      return ok(await apiCall(`/api/cart/items/${id}`, { method: "PATCH", body: { quantity } }));
    } catch (e) {
      return fail(e);
    }
  },
  clearCart: async () => {
    try {
      await apiCall("/api/cart", { method: "DELETE" });
      return ok(true);
    } catch (e) {
      return fail(e);
    }
  },

  // Coupons & Orders
  availableCoupons: async () => {
    try {
      return ok((await apiCall("/api/coupons/available", { auth: false })) ?? []);
    } catch (e) {
      return fail(e);
    }
  },
  validateCoupon: async (code, subtotal) => {
    try {
      return ok(await apiCall("/api/coupons/validate", { method: "POST", body: { code, subtotal } }));
    } catch (e) {
      return fail(e);
    }
  },
  placeOrder: async (payloadOrAddress, phone) => {
    try {
      const body =
        typeof payloadOrAddress === "object" && payloadOrAddress !== null
          ? payloadOrAddress
          : { paymentMethod: "COD", address: payloadOrAddress, phone };
      const order = await apiCall("/api/orders", { method: "POST", body });
      return ok(order?.id ?? null);
    } catch (e) {
      return fail(e);
    }
  },
  mockPay: async (orderId, succeed = true, paymentMethod) => {
    try {
      return ok(
        await apiCall(`/api/orders/${orderId}/mock-pay`, {
          method: "POST",
          body: { succeed, ...(paymentMethod ? { paymentMethod } : {}) },
        })
      );
    } catch (e) {
      return fail(e);
    }
  },
  cancelOrder: async (orderId) => {
    try {
      return ok(await apiCall(`/api/orders/${orderId}/cancel`, { method: "POST" }));
    } catch (e) {
      return fail(e);
    }
  },
  myOrders: async () => {
    try {
      return ok(((await apiCall("/api/orders")) ?? []).map(mapOrder));
    } catch (e) {
      return fail(e);
    }
  },
  orderDetail: async (orderId) => {
    try {
      return ok(mapOrderDetail(await apiCall(`/api/orders/${orderId}`)));
    } catch (e) {
      return fail(e);
    }
  },

  // Wallet & Game
  wallet: {
    get: async () => {
      try {
        return ok(await apiCall("/api/wallet"));
      } catch (e) {
        return fail(e);
      }
    },
    topUp: async (amount) => {
      try {
        return ok(await apiCall("/api/wallet/topup", { method: "POST", body: { amount } }));
      } catch (e) {
        return fail(e);
      }
    },
  },
  game: {
    createSession: async () => {
      try {
        return ok(await apiCall("/api/game/sessions", { method: "POST", body: {} }));
      } catch (e) {
        return fail(e);
      }
    },
    claim: async (sessionId, score) => {
      try {
        return ok(await apiCall(`/api/game/sessions/${sessionId}/claim`, { method: "POST", body: { score } }));
      } catch (e) {
        return fail(e);
      }
    },
  },

  // Group Orders
  groupOrders: {
    my: async () => {
      try {
        return ok((await apiCall("/api/group-orders/my")) ?? []);
      } catch (e) {
        return fail(e);
      }
    },
    create: async (body) => {
      try {
        return ok(await apiCall("/api/group-orders", { method: "POST", body }));
      } catch (e) {
        return fail(e);
      }
    },
    join: async (groupCode) => {
      try {
        return ok(await apiCall("/api/group-orders/join", { method: "POST", body: { groupCode } }));
      } catch (e) {
        return fail(e);
      }
    },
    get: async (code) => {
      try {
        return ok(await apiCall(`/api/group-orders/${encodeURIComponent(code)}`));
      } catch (e) {
        return fail(e);
      }
    },
    addItem: async (code, foodItemId, quantity = 1) => {
      try {
        return ok(
          await apiCall(`/api/group-orders/${encodeURIComponent(code)}/items`, {
            method: "POST",
            body: { foodItemId, quantity },
          })
        );
      } catch (e) {
        return fail(e);
      }
    },
    setItemQty: async (code, itemId, quantity) => {
      try {
        return ok(
          await apiCall(`/api/group-orders/${encodeURIComponent(code)}/items/${itemId}`, {
            method: "PATCH",
            body: { quantity },
          })
        );
      } catch (e) {
        return fail(e);
      }
    },
    setPaymentMode: async (code, paymentMode) => {
      try {
        return ok(
          await apiCall(`/api/group-orders/${encodeURIComponent(code)}/payment-mode`, {
            method: "PATCH",
            body: { paymentMode },
          })
        );
      } catch (e) {
        return fail(e);
      }
    },
    payShare: async (code, paymentMethod = "UPI") => {
      try {
        return ok(
          await apiCall(`/api/group-orders/${encodeURIComponent(code)}/pay-share`, {
            method: "POST",
            body: { paymentMethod },
          })
        );
      } catch (e) {
        return fail(e);
      }
    },
    checkout: async (code, body = {}) => {
      try {
        return ok(
          await apiCall(`/api/group-orders/${encodeURIComponent(code)}/checkout`, {
            method: "POST",
            body,
          })
        );
      } catch (e) {
        return fail(e);
      }
    },
    cancel: async (code) => {
      try {
        return ok(await apiCall(`/api/group-orders/${encodeURIComponent(code)}/cancel`, { method: "POST" }));
      } catch (e) {
        return fail(e);
      }
    },
  },

  // Subscriptions
  subscriptions: {
    list: async () => {
      try {
        return ok((await apiCall("/api/subscriptions")) ?? []);
      } catch (e) {
        return fail(e);
      }
    },
    create: async (body) => {
      try {
        return ok(await apiCall("/api/subscriptions", { method: "POST", body }));
      } catch (e) {
        return fail(e);
      }
    },
    setStatus: async (id, status) => {
      try {
        return ok(await apiCall(`/api/subscriptions/${id}/status`, { method: "PATCH", body: { status } }));
      } catch (e) {
        return fail(e);
      }
    },
  },

  // Vendor Portal & Applications
  vendorApply: async (body) => {
    try {
      return ok(await apiCall("/api/vendors/apply", { method: "POST", body }));
    } catch (e) {
      return fail(e);
    }
  },
  myVendorApplications: async () => {
    try {
      return ok((await apiCall("/api/vendors/my-applications")) ?? []);
    } catch (e) {
      return fail(e);
    }
  },
  vendor: {
    dashboard: async () => {
      try {
        return ok(await apiCall("/api/vendor/dashboard"));
      } catch (e) {
        return fail(e);
      }
    },
    updateRestaurant: async (body) => {
      try {
        return ok(await apiCall("/api/vendor/restaurant", { method: "PATCH", body }));
      } catch (e) {
        return fail(e);
      }
    },
    foods: async () => {
      try {
        return ok(((await apiCall("/api/vendor/foods")) ?? []).map(mapFood));
      } catch (e) {
        return fail(e);
      }
    },
    addFood: async (body) => {
      try {
        return ok(await apiCall("/api/vendor/foods", { method: "POST", body }));
      } catch (e) {
        return fail(e);
      }
    },
    updateFood: async (id, body) => {
      try {
        return ok(await apiCall(`/api/vendor/foods/${id}`, { method: "PATCH", body }));
      } catch (e) {
        return fail(e);
      }
    },
    deleteFood: async (id) => {
      try {
        await apiCall(`/api/vendor/foods/${id}`, { method: "DELETE" });
        return ok(true);
      } catch (e) {
        return fail(e);
      }
    },
    orders: async () => {
      try {
        return ok((await apiCall("/api/vendor/orders")) ?? []);
      } catch (e) {
        return fail(e);
      }
    },
    updateOrderStatus: async (id, body) => {
      try {
        return ok(await apiCall(`/api/vendor/orders/${id}/status`, { method: "PATCH", body }));
      } catch (e) {
        return fail(e);
      }
    },
    specials: async () => {
      try {
        return ok((await apiCall("/api/vendor/specials")) ?? []);
      } catch (e) {
        return fail(e);
      }
    },
    addSpecial: async (body) => {
      try {
        return ok(await apiCall("/api/vendor/specials", { method: "POST", body }));
      } catch (e) {
        return fail(e);
      }
    },
    updateSpecial: async (id, body) => {
      try {
        return ok(await apiCall(`/api/vendor/specials/${id}`, { method: "PATCH", body }));
      } catch (e) {
        return fail(e);
      }
    },
    deals: async () => {
      try {
        return ok((await apiCall("/api/vendor/deals")) ?? []);
      } catch (e) {
        return fail(e);
      }
    },
    addDeal: async (body) => {
      try {
        return ok(await apiCall("/api/vendor/deals", { method: "POST", body }));
      } catch (e) {
        return fail(e);
      }
    },
  },

  // Admin Console
  adminStats: async () => {
    try {
      return ok(await apiCall("/api/admin/stats"));
    } catch (e) {
      return fail(e);
    }
  },
  adminOrders: async () => {
    try {
      return ok(((await apiCall("/api/admin/orders")) ?? []).map(mapOrder));
    } catch (e) {
      return fail(e);
    }
  },
  adminSetStatus: async (orderId, status) => {
    try {
      return ok(await apiCall(`/api/admin/orders/${orderId}/status`, { method: "PATCH", body: { status } }));
    } catch (e) {
      return fail(e);
    }
  },
  adminFoods: async () => {
    try {
      return ok(((await apiCall("/api/admin/foods")) ?? []).map(mapFood));
    } catch (e) {
      return fail(e);
    }
  },
  saveFood: async (row, id = null) => {
    try {
      return ok(
        await apiCall(id ? `/api/admin/foods/${id}` : "/api/admin/foods", {
          method: id ? "PATCH" : "POST",
          body: toSpringFood(row),
        })
      );
    } catch (e) {
      return fail(e);
    }
  },
  setFoodAvailable: async (id, available) => {
    try {
      return ok(await apiCall(`/api/admin/foods/${id}`, { method: "PATCH", body: { available } }));
    } catch (e) {
      return fail(e);
    }
  },
  deleteFood: async (id) => {
    try {
      await apiCall(`/api/admin/foods/${id}`, { method: "DELETE" });
      return ok(true);
    } catch (e) {
      return fail(e);
    }
  },
  adminUsers: async () => {
    try {
      return ok(((await apiCall("/api/admin/users")) ?? []).map(mapSpringUser));
    } catch (e) {
      return fail(e);
    }
  },
  adminToggleUserApproval: async (id) => {
    try {
      return ok(await apiCall(`/api/admin/users/${id}/toggle-approval`, { method: "PATCH" }));
    } catch (e) {
      return fail(e);
    }
  },
  adminDeleteUser: async (id) => {
    try {
      await apiCall(`/api/admin/users/${id}`, { method: "DELETE" });
      return ok(true);
    } catch (e) {
      return fail(e);
    }
  },
  adminVendors: async () => {
    try {
      return ok((await apiCall("/api/admin/vendors")) ?? []);
    } catch (e) {
      return fail(e);
    }
  },
  adminReviewVendor: async (id, status, adminRemarks = "") => {
    try {
      return ok(await apiCall(`/api/admin/vendors/${id}/review`, { method: "PUT", body: { status, adminRemarks } }));
    } catch (e) {
      return fail(e);
    }
  },
  adminQuickCreateVendor: async (body) => {
    try {
      return ok(await apiCall("/api/vendors/quick-create", { method: "POST", body }));
    } catch (e) {
      return fail(e);
    }
  },
  adminRestaurants: async () => {
    try {
      return ok(((await apiCall("/api/admin/restaurants")) ?? []).map(mapRestaurant));
    } catch (e) {
      return fail(e);
    }
  },
  adminToggleRestaurantActive: async (id) => {
    try {
      return ok(await apiCall(`/api/admin/restaurants/${id}/toggle-active`, { method: "PATCH" }));
    } catch (e) {
      return fail(e);
    }
  },
  adminCategories: async () => {
    try {
      return ok(((await apiCall("/api/admin/categories")) ?? []).map(mapCategory));
    } catch (e) {
      return fail(e);
    }
  },
  adminSaveCategory: async (row, id = null) => {
    try {
      return ok(
        await apiCall(id ? `/api/admin/categories/${id}` : "/api/admin/categories", {
          method: id ? "PATCH" : "POST",
          body: row,
        })
      );
    } catch (e) {
      return fail(e);
    }
  },
  adminDeleteCategory: async (id) => {
    try {
      await apiCall(`/api/admin/categories/${id}`, { method: "DELETE" });
      return ok(true);
    } catch (e) {
      return fail(e);
    }
  },
  adminDeals: async () => {
    try {
      return ok((await apiCall("/api/admin/deals")) ?? []);
    } catch (e) {
      return fail(e);
    }
  },
  adminCreateDeal: async (body) => {
    try {
      return ok(await apiCall("/api/admin/deals", { method: "POST", body }));
    } catch (e) {
      return fail(e);
    }
  },
  adminUpdateDeal: async (id, body) => {
    try {
      return ok(await apiCall(`/api/admin/deals/${id}`, { method: "PATCH", body }));
    } catch (e) {
      return fail(e);
    }
  },
  adminSpecials: async () => {
    try {
      return ok((await apiCall("/api/admin/specials")) ?? []);
    } catch (e) {
      return fail(e);
    }
  },
  adminCreateSpecial: async (body) => {
    try {
      return ok(await apiCall("/api/admin/specials", { method: "POST", body }));
    } catch (e) {
      return fail(e);
    }
  },
  adminUpdateSpecial: async (id, body) => {
    try {
      return ok(await apiCall(`/api/admin/specials/${id}`, { method: "PATCH", body }));
    } catch (e) {
      return fail(e);
    }
  },
  adminCoupons: async () => {
    try {
      return ok((await apiCall("/api/admin/coupons")) ?? []);
    } catch (e) {
      return fail(e);
    }
  },
  adminCreateCoupon: async (body) => {
    try {
      return ok(await apiCall("/api/admin/coupons", { method: "POST", body }));
    } catch (e) {
      return fail(e);
    }
  },
  adminToggleCoupon: async (id, active) => {
    try {
      return ok(await apiCall(`/api/admin/coupons/${id}`, { method: "PATCH", body: { active } }));
    } catch (e) {
      return fail(e);
    }
  },
  adminDeleteCoupon: async (id) => {
    try {
      await apiCall(`/api/admin/coupons/${id}`, { method: "DELETE" });
      return ok(true);
    } catch (e) {
      return fail(e);
    }
  },
  adminLoyaltyConfig: async () => {
    try {
      return ok(await apiCall("/api/admin/loyalty-config"));
    } catch (e) {
      return fail(e);
    }
  },
  adminUpdateLoyaltyConfig: async (body) => {
    try {
      return ok(await apiCall("/api/admin/loyalty-config", { method: "PUT", body }));
    } catch (e) {
      return fail(e);
    }
  },
  adminWalletTransactions: async () => {
    try {
      return ok((await apiCall("/api/admin/wallet-transactions")) ?? []);
    } catch (e) {
      return fail(e);
    }
  },
  adminGroupOrders: async () => {
    try {
      return ok((await apiCall("/api/admin/group-orders")) ?? []);
    } catch (e) {
      return fail(e);
    }
  },
};
