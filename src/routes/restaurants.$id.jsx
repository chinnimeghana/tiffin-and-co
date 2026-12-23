import { pageMetadata } from "@/lib/page-metadata";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { MapPin, Star, Clock, Phone, MessageSquarePlus } from "lucide-react";
import { backend } from "@/lib/backend/adapter";
import { useAuth } from "@/lib/auth";
import { errMsg } from "@/lib/api";
import { FoodCard } from "@/components/FoodCard";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

export const Route = createFileRoute("/restaurants/$id")({
  head: () =>
    pageMetadata("Kitchen Menu — Tiffin & Co.", "Explore dishes, prices, and customer reviews."),
  component: RestaurantDetailPage,
});

function RestaurantDetailPage() {
  const { id } = Route.useParams();
  const { user } = useAuth();
  const qc = useQueryClient();

  const [q, setQ] = useState("");
  const [vegOnly, setVegOnly] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");

  const { data: place, isLoading, error } = useQuery({
    queryKey: ["restaurant-detail", id],
    queryFn: async () => {
      const { data, error } = await backend.restaurantDetail(id);
      if (error) throw error;
      return data;
    },
  });

  const reviewMutation = useMutation({
    mutationFn: async (e) => {
      e.preventDefault();
      if (!user) throw new Error("Please log in to leave a review.");
      const { data, error } = await backend.submitReview({
        restaurantId: id,
        rating,
        comment: comment.trim(),
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      setComment("");
      setRating(5);
      qc.invalidateQueries({ queryKey: ["restaurant-detail", id] });
      toast.success("Thank you for your review!");
    },
    onError: (err) => toast.error(errMsg(err)),
  });

  if (isLoading) {
    return <div className="mx-auto max-w-6xl px-4 py-12 text-muted-foreground">Loading kitchen…</div>;
  }

  if (error || !place) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 space-y-4">
        <p className="text-sm text-destructive">{errMsg(error) || "Failed to load kitchen."}</p>
        <Button asChild variant="outline" size="sm">
          <Link to="/restaurants">← Back to Kitchens</Link>
        </Button>
      </div>
    );
  }

  const dishes = (place.dishes ?? []).filter((d) => {
    const matchesQ = !q.trim() || (d.name ?? "").toLowerCase().includes(q.trim().toLowerCase());
    const matchesVeg = !vegOnly || d.vegetarian;
    return matchesQ && matchesVeg;
  });

  const reviews = place.reviews ?? [];

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 space-y-8">
      {/* Banner */}
      <div className="rounded-3xl border bg-card p-6 shadow-card">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline">
                {place.vendor_type === "HOME_CHEF"
                  ? "Home Chef"
                  : place.vendor_type === "TIFFIN_CENTRE"
                  ? "Tiffin Centre"
                  : "Restaurant"}
              </Badge>
              <Badge variant={place.active ? "success" : "secondary"}>
                {place.active ? "Open Now" : "Closed"}
              </Badge>
              {place.rating_count > 0 && (
                <Badge variant="secondary" className="gap-1">
                  <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                  {Number(place.rating_avg).toFixed(1)} ({place.rating_count} reviews)
                </Badge>
              )}
            </div>

            <h1 className="font-display text-3xl font-bold sm:text-4xl">{place.name}</h1>
            {place.description && (
              <p className="max-w-2xl text-sm text-muted-foreground">{place.description}</p>
            )}

            <div className="flex flex-wrap gap-4 pt-1 text-xs text-muted-foreground">
              {place.address && (
                <span className="flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" /> {place.address}
                </span>
              )}
              {place.operating_hours && (
                <span className="flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" /> {place.operating_hours}
                </span>
              )}
              {place.contact_number && (
                <span className="flex items-center gap-1">
                  <Phone className="h-3.5 w-3.5" /> {place.contact_number}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2 self-start">
            <Button asChild variant="outline" size="sm">
              <Link to="/group-orders">Start Group Order</Link>
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link to="/restaurants">← All Kitchens</Link>
            </Button>
          </div>
        </div>
      </div>

      {/* Menu Filters */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <Input
          placeholder="Search dishes in this kitchen…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="sm:max-w-xs"
        />
        <div className="flex items-center gap-2">
          <Switch id="rest-veg" checked={vegOnly} onCheckedChange={setVegOnly} />
          <Label htmlFor="rest-veg">Vegetarian only</Label>
        </div>
      </div>

      {/* Dishes Grid */}
      {dishes.length === 0 ? (
        <div className="rounded-2xl border border-dashed p-10 text-center">
          <p className="font-medium">No dishes match your filter in this kitchen.</p>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {dishes.map((dish) => (
            <FoodCard key={dish.id} food={{ ...dish, restaurant_id: place.id, restaurants: { name: place.name } }} />
          ))}
        </div>
      )}

      {/* Customer Reviews Section */}
      <section className="grid gap-6 border-t pt-8 lg:grid-cols-[1fr_360px]">
        <div className="space-y-4">
          <h2 className="text-2xl font-semibold">Customer Reviews ({reviews.length})</h2>
          {reviews.length === 0 ? (
            <p className="text-sm text-muted-foreground">No reviews yet. Be the first to review!</p>
          ) : (
            <div className="space-y-3">
              {reviews.map((rv) => (
                <div key={rv.id} className="rounded-2xl border bg-card p-4 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-sm">{rv.userName}</span>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-600">
                      <Star className="h-3.5 w-3.5 fill-current" /> {rv.rating}/5
                    </span>
                  </div>
                  {rv.comment && <p className="mt-1.5 text-sm text-muted-foreground">{rv.comment}</p>}
                  {rv.createdAt && (
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {new Date(rv.createdAt).toLocaleDateString("en-IN")}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <form onSubmit={(e) => reviewMutation.mutate(e)} className="h-fit rounded-2xl border bg-card p-5 shadow-xs space-y-4">
          <h3 className="flex items-center gap-2 text-lg font-semibold">
            <MessageSquarePlus className="h-5 w-5 text-primary" /> Leave a Review
          </h3>
          <div>
            <Label>Rating</Label>
            <div className="mt-1.5 flex gap-1.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRating(n)}
                  className={`rounded-lg border px-3 py-1.5 text-sm font-semibold ${
                    rating >= n
                      ? "border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300"
                      : "bg-background text-muted-foreground"
                  }`}
                >
                  ★ {n}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rev-comment">Your feedback</Label>
            <Textarea
              id="rev-comment"
              rows={3}
              placeholder="How was the food quality, packaging, and taste?"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
          </div>
          <Button type="submit" className="w-full" disabled={reviewMutation.isPending}>
            {reviewMutation.isPending ? "Submitting…" : "Post Review"}
          </Button>
        </form>
      </section>
    </div>
  );
}
