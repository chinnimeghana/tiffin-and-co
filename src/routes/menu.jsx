import { pageMetadata } from "@/lib/page-metadata";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { Search, ArrowLeft } from "lucide-react";
import { categoriesQuery, foodsQuery, restaurantsQuery } from "@/lib/api";
import { FoodCard } from "@/components/FoodCard";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

const searchSchema = z.object({
  q: z.string().optional().catch(undefined),
  category: z.string().optional().catch(undefined),
  veg: z.boolean().optional().catch(undefined),
  availableOnly: z.boolean().optional().catch(undefined),
  dietary: z.string().optional().catch(undefined),
  vendor: z.string().optional().catch(undefined),
});

export const Route = createFileRoute("/menu")({
  validateSearch: searchSchema,
  head: () =>
    pageMetadata(
      "Menu — Tiffin & Co.",
      "Search dishes by category, kitchen type, availability, and dietary preference."
    ),
  component: Menu,
});

const GROUP_STYLES = {
  RESTAURANT: {
    title: "Small Restaurants",
    badgeLabel: "Restaurant",
    badgeClass: "bg-amber-100 text-amber-900 border-amber-300",
    cardBorderClass: "border-amber-200/80 hover:border-amber-500",
    ctaClass: "text-amber-700",
    defaultImage: "/images/pizza.jpg",
  },
  HOME_CHEF: {
    title: "Home Chefs",
    badgeLabel: "Home Chef",
    badgeClass: "bg-emerald-100 text-emerald-900 border-emerald-300",
    cardBorderClass: "border-emerald-200/80 hover:border-emerald-500",
    ctaClass: "text-emerald-700",
    defaultImage: "/images/paneer.jpg",
  },
  TIFFIN_CENTRE: {
    title: "Tiffin Centres & Street Stalls",
    badgeLabel: "Tiffin Centre",
    badgeClass: "bg-rose-100 text-rose-900 border-rose-300",
    cardBorderClass: "border-rose-200/80 hover:border-rose-500",
    ctaClass: "text-rose-700",
    defaultImage: "/images/biryani.jpg",
  },
};

function Menu() {
  const { q = "", category, veg, availableOnly, dietary, vendor } = Route.useSearch();
  const navigate = useNavigate({ from: "/menu" });

  const { data: foods = [], isLoading: foodsLoading, error: foodsError } = useQuery({
    ...foodsQuery,
    retry: false,
  });
  const { data: cats = [], isLoading: catsLoading } = useQuery({
    ...categoriesQuery,
    retry: false,
  });
  const { data: restaurants = [] } = useQuery({
    ...restaurantsQuery,
    retry: false,
  });

  const restMap = new Map(restaurants.map((r) => [String(r.id), r]));
  const selectedKitchen = vendor ? restMap.get(String(vendor)) ?? null : null;

  const list = foods.filter((f) => {
    const matchesCat = !category || String(f.category_id) === String(category);
    const matchesKitchen = !selectedKitchen || String(f.restaurant_id) === String(selectedKitchen.id);
    const matchesVeg = !veg || Boolean(f.vegetarian);
    const matchesAvail = !availableOnly || Boolean(f.available);
    const matchesDietary =
      !dietary || (f.dietary_tags || "").toLowerCase().includes(dietary.toLowerCase());
    const matchesSearch =
      !q.trim() ||
      (f.name || "").toLowerCase().includes(q.toLowerCase()) ||
      (f.description || "").toLowerCase().includes(q.toLowerCase()) ||
      (f.restaurant_name || "").toLowerCase().includes(q.toLowerCase());
    return matchesCat && matchesKitchen && matchesVeg && matchesAvail && matchesDietary && matchesSearch;
  });

  const showAllDishesMode = Boolean(q.trim() || category || veg || availableOnly || dietary || selectedKitchen);

  const chip = (on) =>
    `rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ${
      on ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-primary"
    }`;

  const renderKitchenGrid = (groupKey, items) => {
    if (items.length === 0) return null;
    const style = GROUP_STYLES[groupKey] || GROUP_STYLES.RESTAURANT;

    return (
      <section className="mt-10">
        <div className="flex items-center justify-between border-b pb-2.5">
          <h2 className="text-xl font-semibold">{style.title}</h2>
          <span className="text-xs font-medium text-muted-foreground">
            {items.length} {items.length === 1 ? "kitchen" : "kitchens"}
          </span>
        </div>
        <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((kitchen) => {
            const kitchenFoods = foods.filter((f) => String(f.restaurant_id) === String(kitchen.id));
            const coverImg =
              kitchen.image_url ||
              kitchenFoods.find((f) => f.image_url)?.image_url ||
              style.defaultImage;

            return (
              <button
                key={kitchen.id}
                type="button"
                onClick={() => navigate({ search: (s) => ({ ...s, vendor: kitchen.id }) })}
                className={`group flex flex-col overflow-hidden rounded-2xl border bg-card text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${style.cardBorderClass}`}
              >
                <div className="relative h-36 w-full overflow-hidden bg-muted">
                  <img
                    src={coverImg}
                    alt={kitchen.name}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  {!kitchen.active && (
                    <span className="absolute right-2.5 top-2.5 rounded-full bg-ink/80 px-2.5 py-0.5 text-[11px] font-semibold text-ink-foreground">
                      Closed
                    </span>
                  )}
                </div>
                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <span
                      className={`inline-block rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${style.badgeClass}`}
                    >
                      {style.badgeLabel}
                    </span>
                    <p className="mt-2 text-base font-semibold transition-colors group-hover:text-primary">
                      {kitchen.name}
                    </p>
                    {kitchen.address && (
                      <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">
                        {kitchen.address}
                      </p>
                    )}
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t pt-3 text-xs font-semibold">
                    <span className="text-muted-foreground">
                      {kitchenFoods.length} {kitchenFoods.length === 1 ? "dish" : "dishes"}
                    </span>
                    <span className={style.ctaClass}>View menu →</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    );
  };

  const approvedActive = restaurants.filter((r) => r.approved);
  const smallRestaurants = approvedActive.filter((r) => (r.vendor_type || "RESTAURANT") === "RESTAURANT");
  const homeChefs = approvedActive.filter((r) => r.vendor_type === "HOME_CHEF");
  const tiffinCentres = approvedActive.filter((r) => r.vendor_type === "TIFFIN_CENTRE");

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-semibold">Our menu</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Browse local kitchens or search directly across all fresh dishes.
          </p>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline" size="sm">
            <Link to="/specials">Today&apos;s Specials</Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/deals">Last-Minute Deals</Link>
          </Button>
        </div>
      </div>

      {/* Search & Toggles */}
      <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label="Search dishes or kitchens"
            value={q}
            onChange={(e) =>
              navigate({
                search: (s) => ({ ...s, q: e.target.value || undefined }),
                replace: true,
              })
            }
            placeholder="Search dishes, tiffins, or kitchens…"
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <Switch
              id="veg"
              checked={!!veg}
              onCheckedChange={(v) => navigate({ search: (s) => ({ ...s, veg: v || undefined }) })}
            />
            <Label htmlFor="veg">Veg only</Label>
          </div>
          <div className="flex items-center gap-2">
            <Switch
              id="avail"
              checked={!!availableOnly}
              onCheckedChange={(v) =>
                navigate({ search: (s) => ({ ...s, availableOnly: v || undefined }) })
              }
            />
            <Label htmlFor="avail">Available now</Label>
          </div>
        </div>
      </div>

      {/* Category Chips */}
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          className={chip(!category)}
          onClick={() => navigate({ search: (s) => ({ ...s, category: undefined }) })}
        >
          All Categories
        </button>
        {cats.map((c) => (
          <button
            key={c.id}
            className={chip(String(category) === String(c.id))}
            onClick={() => navigate({ search: (s) => ({ ...s, category: String(c.id) }) })}
          >
            {c.name}
          </button>
        ))}
      </div>

      {foodsLoading || catsLoading ? (
        <p className="mt-16 text-center text-muted-foreground">Loading menu…</p>
      ) : foodsError ? (
        <p className="mt-16 text-center text-destructive">
          Menu items could not be loaded ({foodsError.message}).
        </p>
      ) : !showAllDishesMode ? (
        <>
          {renderKitchenGrid("HOME_CHEF", homeChefs)}
          {renderKitchenGrid("TIFFIN_CENTRE", tiffinCentres)}
          {renderKitchenGrid("RESTAURANT", smallRestaurants)}
          {approvedActive.length === 0 && (
            <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {foods.map((f) => (
                <FoodCard key={f.id} food={f} />
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="mt-8">
          {selectedKitchen && (
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-4">
              <div>
                <h2 className="text-2xl font-semibold">{selectedKitchen.name}</h2>
                {selectedKitchen.address && (
                  <p className="text-sm text-muted-foreground">{selectedKitchen.address}</p>
                )}
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => navigate({ search: (s) => ({ ...s, vendor: undefined }) })}
              >
                <ArrowLeft className="mr-2 h-4 w-4" />
                All Kitchens
              </Button>
            </div>
          )}

          {list.length === 0 ? (
            <div className="mt-12 text-center space-y-3">
              <p className="text-muted-foreground">No dishes match your search or filters.</p>
              <Button
                variant="outline"
                onClick={() =>
                  navigate({
                    search: {},
                  })
                }
              >
                Reset filters
              </Button>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {list.map((f) => (
                <FoodCard key={f.id} food={f} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
