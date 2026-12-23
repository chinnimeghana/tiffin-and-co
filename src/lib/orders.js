export const ORDER_FLOW = ["PLACED", "CONFIRMED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED"];
/** Mirrors the database rule in update_order_status. */
export const ALLOWED_TRANSITIONS = {
    PLACED: ["CONFIRMED", "CANCELLED"],
    CONFIRMED: ["PREPARING", "CANCELLED"],
    PREPARING: ["OUT_FOR_DELIVERY"],
    OUT_FOR_DELIVERY: ["DELIVERED"],
    DELIVERED: [],
    CANCELLED: [],
};
export const canCustomerCancel = (s) => s === "PLACED" || s === "CONFIRMED";
export const canPay = (o, p) => o !== "CANCELLED" && (p === "PENDING" || p === "FAILED");
export const statusLabel = (s) => s.replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
/** One restaurant per order: the restaurant of the first cart line that has one, or null. */
export const cartRestaurantId = (cart) => cart?.find((i) => i.food_items?.restaurant_id)?.food_items?.restaurant_id ?? null;
/** True when the cart already holds dishes from a different restaurant. */
export const needsRestaurantSwitch = (cart, restaurantId) => {
    const current = cartRestaurantId(cart);
    return !!current && !!restaurantId && current !== restaurantId;
};
export const inr = (n) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(Number(n));
