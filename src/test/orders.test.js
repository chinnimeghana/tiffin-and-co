import { describe, it, expect } from "vitest";
import { ALLOWED_TRANSITIONS, canCustomerCancel, canPay, cartRestaurantId, needsRestaurantSwitch } from "@/lib/orders";
const line = (rid) => ({ food_items: { restaurant_id: rid } });
describe("one restaurant per order", () => {
    it("an empty cart has no restaurant", () => {
        expect(cartRestaurantId([])).toBeNull();
        expect(cartRestaurantId(undefined)).toBeNull();
    });
    it("detects the restaurant already in the cart", () => {
        expect(cartRestaurantId([line("a")])).toBe("a");
    });
    it("only asks to switch when the cart holds a different restaurant", () => {
        expect(needsRestaurantSwitch([], "a")).toBe(false);
        expect(needsRestaurantSwitch([line("a")], "a")).toBe(false);
        expect(needsRestaurantSwitch([line("a")], "b")).toBe(true);
        expect(needsRestaurantSwitch([line("a")], null)).toBe(false);
    });
});
describe("order rules", () => {
    it("customers can cancel only before preparation begins", () => {
        expect(canCustomerCancel("PLACED")).toBe(true);
        expect(canCustomerCancel("CONFIRMED")).toBe(true);
        expect(canCustomerCancel("PREPARING")).toBe(false);
        expect(canCustomerCancel("DELIVERED")).toBe(false);
    });
    it("delivered and cancelled orders are final", () => {
        expect(ALLOWED_TRANSITIONS.DELIVERED).toEqual([]);
        expect(ALLOWED_TRANSITIONS.CANCELLED).toEqual([]);
    });
    it("cannot skip from placed straight to delivered", () => {
        expect(ALLOWED_TRANSITIONS.PLACED).not.toContain("DELIVERED");
    });
    it("payment allowed only when pending or failed and not cancelled", () => {
        expect(canPay("PLACED", "PENDING")).toBe(true);
        expect(canPay("PLACED", "PAID")).toBe(false);
        expect(canPay("CANCELLED", "PENDING")).toBe(false);
    });
});
