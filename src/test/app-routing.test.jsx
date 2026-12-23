import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";
import { routeTree } from "@/routeTree.gen";

describe("App routing", () => {
  it("matches / and /browse without falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    expect(router.matchRoutes("/").at(-1)?.routeId).not.toBe(rootRouteId);
    expect(router.matchRoutes("/browse").at(-1)?.routeId).toBe("/browse");
  });

  it("matches customer, vendor, and admin routes", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    expect(router.matchRoutes("/restaurants").at(-1)?.routeId).toBe("/restaurants/");
    expect(router.matchRoutes("/restaurants/abc").at(-1)?.routeId).toBe("/restaurants/$id");
    expect(router.matchRoutes("/dashboard").at(-1)?.routeId).toBe("/dashboard");
    expect(router.matchRoutes("/wallet").at(-1)?.routeId).toBe("/wallet");
    expect(router.matchRoutes("/vendor").at(-1)?.routeId).toBe("/vendor");
    expect(router.matchRoutes("/admin").at(-1)?.routeId).toBe("/admin/");
    expect(router.matchRoutes("/admin/login").at(-1)?.routeId).toBe("/admin/login");
    expect(router.matchRoutes("/specials").at(-1)?.routeId).toBe("/specials");
    expect(router.matchRoutes("/deals").at(-1)?.routeId).toBe("/deals");
    expect(router.matchRoutes("/group-orders").at(-1)?.routeId).toBe("/group-orders");
    expect(router.matchRoutes("/subscriptions").at(-1)?.routeId).toBe("/subscriptions");
    expect(router.matchRoutes("/play").at(-1)?.routeId).toBe("/play");
  });
});
