import { pageMetadata } from "@/lib/page-metadata";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { z } from "zod";
import { MapPin, Star, ChefHat, Store, Utensils, Clock } from "lucide-react";
import { restaurantsQuery } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

const searchSchema = z.object({
  q: z.string().optional().catch(undefined),
  tab: z
    .enum(["ALL", "RESTAURANT", "HOME_CHEF", "TIFFIN_CENTRE"])
    .optional()
    .catch(undefined),
});

export const Route = createFileRoute("/restaurants/")({
  validateSearch: searchSchema,
  head: () =>
    pageMetadata(
      "Kitchens & Home Chefs — Tiffin & Co.",
      "Explore verified restaurants, local tiffin centres, and neighbourhood home chefs."
    ),
  component: Restaurants,
});

const PLACE_TABS = [
  { id: "ALL", label: "All Kitchens" },
  { id: "HOME_CHEF", label: "Home Chefs" },
  { id: "TIFFIN_CENTRE", label: "Tiffin Centres" },
  { id: "RESTAURANT", label: "Restaurants" },
];

const DEFAULT_COVERS = {
  HOME_CHEF: "/images/paneer.jpg",
  TIFFIN_CENTRE: "/images/biryani.jpg",
  RESTAURANT: "/images/pizza.jpg",
};

const chip = (on) =>
  `rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ${
    on ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-primary"
  }`;

function Restaurants() {
  const searchParams = Route.useSearch();
  const [q, setQ] = useState(searchParams?.q ?? "");
  const [placeTab, setPlaceTab] = useState(searchParams?.tab ?? "ALL");
  const [cuisine, setCuisine] = useState("");
  const [openOnly, setOpenOnly] = useState(false);

  useEffect(() => {
    if (searchParams?.q !== undefined) setQ(searchParams.q || "");
    if (searchParams?.tab) setPlaceTab(searchParams.tab);
  }, [searchParams?.q, searchParams?.tab]);

  const { data: restaurants = [], isLoading, error } = useQuery({
    ...restaurantsQuery,
    retry: false,
  });

  const cuisines = [...new Set(restaurants.map((r) => r.cuisine).filter(Boolean))];

  const list = restaurants.filter((r) => {
    const vType = r.vendor_type || "RESTAURANT";
    const matchesTab = placeTab === "ALL" || vType === placeTab;
    const matchesCuisine = !cuisine || r.cuisine === cuisine;
    const matchesOpen = !openOnly || r.active;
    const matchesSearch = `${r.name ?? ""} ${r.cuisine ?? ""} ${r.address ?? ""} ${r.service_area ?? ""}`
      .toLowerCase()
      .includes(q.trim().toLowerCase());
    return matchesTab && matchesCuisine && matchesOpen && matchesSearch;
  });

  const hasFilters = Boolean(q.trim() || placeTab !== "ALL" || cuisine || openOnly);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="flex flex-col gap-2 border-b pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-4xl font-semibold">Restaurants, Tiffin Centres &amp; Home Chefs</h1>
          <p className="mt-2 text-muted-foreground">
            Every kitchen shown here is verified and approved. Pick one to explore its freshly prepared menu.
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link to="/register">Partner as a Home Chef / Vendor</Link>
        </Button>
      </div>

      {/* Category Tabs */}
      <div className="mt-6 flex flex-wrap gap-2">
        {PLACE_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={chip(placeTab === t.id)}
            onClick={() => setPlaceTab(t.id)}
          >
            {t.label}
          </button>
        ))}
        <button
          type="button"
          className={chip(openOnly)}
          onClick={() => setOpenOnly((v) => !v)}
        >
          Open Now Only
        </button>
      </div>

      {/* Search & Cuisines */}
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <Input
          aria-label="Search kitchens"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by kitchen name, area, or cuisine…"
          className="sm:max-w-sm"
        />
      </div>

      {cuisines.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" className={chip(!cuisine)} onClick={() => setCuisine("")}>
            All Cuisines
          </button>
          {cuisines.map((c) => (
            <button
              key={c}
              type="button"
              className={chip(cuisine === c)}
              onClick={() => setCuisine(c)}
            >
              {c}
            </button>
          ))}
        </div>
      )}

      {isLoading ? (
        <p className="mt-16 text-center text-muted-foreground">Loading kitchens…</p>
      ) : error ? (
        <div className="mt-12 rounded-2xl border border-destructive/20 bg-destructive/10 p-6 text-center text-sm text-destructive">
          Could not load kitchens: {error.message}
        </div>
      ) : (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((r) => {
            const isOpen = r.active ?? true;
            const vType = r.vendor_type || "RESTAURANT";
            const cover = r.image_url || DEFAULT_COVERS[vType] || "/images/biryani.jpg";
            const TypeIcon = vType === "HOME_CHEF" ? ChefHat : vType === "TIFFIN_CENTRE" ? Utensils : Store;

            return (
              <article
                key={r.id}
                className="group flex flex-col overflow-hidden rounded-2xl border bg-card shadow-card transition hover:-translate-y-0.5 hover:border-primary/40"
              >
                <div className="relative aspect-[4/3] overflow-hidden bg-muted">
                  <img
                    src={cover}
                    alt={r.name}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <span
                    className={`absolute left-3 top-3 rounded-full px-3 py-1 text-xs font-semibold ${
                      isOpen ? "bg-success text-white" : "bg-ink/80 text-ink-foreground"
                    }`}
                  >
                    {isOpen ? "Open" : "Closed"}
                  </span>
                  <Badge variant="secondary" className="absolute right-3 top-3 gap-1 bg-background/90 backdrop-blur">
                    <TypeIcon className="h-3 w-3" />
                    {vType === "HOME_CHEF"
                      ? "Home Chef"
                      : vType === "TIFFIN_CENTRE"
                      ? "Tiffin Centre"
                      : "Restaurant"}
                  </Badge>
                </div>

                <div className="flex flex-1 flex-col justify-between gap-3 p-5">
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-lg font-semibold leading-tight">{r.name}</h2>
                      {r.rating_count > 0 && (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-bold text-amber-700 dark:text-amber-300">
                          <Star className="h-3 w-3 fill-current" />
                          {Number(r.rating_avg).toFixed(1)}
                        </span>
                      )}
                    </div>

                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      {r.cuisine || vType.replace("_", " ")}
                    </p>

                    {r.address && (
                      <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                        <MapPin className="h-3.5 w-3.5 shrink-0" />
                        <span className="line-clamp-1">{r.address}</span>
                      </p>
                    )}

                    {r.operating_hours && (
                      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Clock className="h-3.5 w-3.5 shrink-0" />
                        {r.operating_hours}
                      </p>
                    )}

                    {r.description && (
                      <p className="line-clamp-2 text-sm text-muted-foreground">{r.description}</p>
                    )}
                  </div>

                  <div className="flex items-center justify-between border-t pt-3">
                    <span className="text-xs font-medium text-muted-foreground">
                      {r.dish_count} {r.dish_count === 1 ? "dish" : "dishes"}
                    </span>
                    <Button asChild size="sm" variant={isOpen ? "default" : "outline"}>
                      <Link to="/restaurants/$id" params={{ id: String(r.id) }}>
                        View menu →
                      </Link>
                    </Button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {!isLoading && !error && list.length === 0 && (
        <div className="mt-12 space-y-3 text-center">
          <p className="text-muted-foreground">No kitchens match your search or filter.</p>
          {hasFilters && (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setQ("");
                setPlaceTab("ALL");
                setCuisine("");
                setOpenOnly(false);
              }}
            >
              Clear filters
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
