import { useState, useEffect } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Clock, Sparkles, MapPin, AlertCircle, ShoppingBag, Utensils } from "lucide-react";
import { backend } from "@/lib/backend/adapter";
import { dealsQuery, errMsg } from "@/lib/api";
import { pageMetadata } from "@/lib/page-metadata";
import { inr } from "@/lib/orders";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export const Route = createFileRoute("/deals")({
  head: () =>
    pageMetadata(
      "Last-Minute Food Deals | Tiffin & Co.",
      "Rescue delicious surplus meals from neighbourhood tiffin centres and home chefs at discounted prices."
    ),
  component: DealsPage,
});

function DealsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  const { data: deals = [], isLoading, error } = useQuery({
    ...dealsQuery,
    refetchInterval: 15000,
    retry: false,
  });

  const claimMutation = useMutation({
    mutationFn: async (dealId) => {
      if (!user) {
        navigate({ to: "/login" });
        return null;
      }
      const { data, error: err } = await backend.claimDeal(dealId);
      if (err) throw err;
      return data;
    },
    onSuccess: async (res) => {
      if (!res) return;
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["last-minute-deals"] }),
        qc.invalidateQueries({ queryKey: ["cart"] }),
      ]);
      toast.success("Deal claimed and added to your cart!");
    },
    onError: (err) => toast.error(errMsg(err)),
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="relative overflow-hidden rounded-3xl border border-primary/20 bg-gradient-to-r from-amber-500/10 via-primary/10 to-orange-500/10 p-6 sm:p-10">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/20 px-3 py-1 text-xs font-bold text-amber-700 dark:text-amber-300">
            <Sparkles className="h-3.5 w-3.5" /> Save Food · Beat Food Waste
          </span>
          <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Last-Minute Fresh Deals
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-base">
            Near closing time, neighbourhood home chefs and tiffin centres offer their remaining fresh portions at discounted prices.
          </p>
        </div>
      </div>

      <div className="mt-10">
        <div className="flex items-center justify-between border-b pb-4">
          <h2 className="flex items-center gap-2 font-display text-xl font-bold text-foreground">
            <Clock className="h-5 w-5 text-primary" /> Active Deals Ending Soon
          </h2>
          <span className="text-xs font-medium text-muted-foreground">
            {deals.length} {deals.length === 1 ? "deal" : "deals"} available right now
          </span>
        </div>

        {isLoading ? (
          <div className="mt-12 text-center text-muted-foreground">Loading active deals…</div>
        ) : error ? (
          <div className="mt-8 rounded-xl border border-destructive/20 bg-destructive/10 p-4 text-center text-sm text-destructive">
            Failed to load deals ({errMsg(error)}).
          </div>
        ) : deals.length === 0 ? (
          <div className="mt-12 rounded-2xl border border-dashed p-12 text-center">
            <Utensils className="mx-auto h-10 w-10 text-muted-foreground/40" />
            <h3 className="mt-4 font-semibold text-foreground">No active deals right now</h3>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
              Vendors and home chefs post surplus deals before closing hours. Check back soon or explore regular menus!
            </p>
            <Button asChild variant="outline" className="mt-6">
              <Link to="/menu">Explore regular menu</Link>
            </Button>
          </div>
        ) : (
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {deals.map((deal) => {
              const expireTime = deal.expiresAt ? new Date(deal.expiresAt).getTime() : now + 30 * 60000;
              const diffMinutes = Math.max(0, Math.floor((expireTime - now) / 60000));
              const originalPrice = Number(deal.originalPrice ?? 0);
              const discountedPrice = Number(deal.discountedPrice ?? originalPrice);
              const hasDiscount = originalPrice > 0 && discountedPrice < originalPrice;
              const discountPercent = hasDiscount
                ? Math.max(1, Math.min(95, Math.round(((originalPrice - discountedPrice) / originalPrice) * 100)))
                : 0;
              const portionsLeft = Math.max(0, Number(deal.remainingPortions ?? 0));

              return (
                <div
                  key={deal.id}
                  className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border bg-card p-5 shadow-sm transition hover:border-primary/40 hover:shadow-md"
                >
                  <div className="flex items-center justify-between gap-2">
                    {hasDiscount ? (
                      <span className="rounded-full bg-emerald-500 px-2.5 py-0.5 text-xs font-bold text-white shadow-xs">
                        {discountPercent}% OFF
                      </span>
                    ) : (
                      <span className="rounded-full bg-primary/15 px-2.5 py-0.5 text-xs font-bold text-primary">
                        Fresh Deal
                      </span>
                    )}

                    <span className="flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
                      <Clock className="h-3.5 w-3.5" /> Ends in {diffMinutes}m
                    </span>
                  </div>

                  <div className="mt-4">
                    <h3 className="font-display text-lg font-bold text-foreground transition-colors group-hover:text-primary">
                      {deal.title}
                    </h3>
                    <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                      <MapPin className="h-3.5 w-3.5 shrink-0" /> {deal.restaurantName || "Local Kitchen"}
                    </p>
                    {deal.description && (
                      <p className="mt-1.5 text-xs text-muted-foreground line-clamp-2">{deal.description}</p>
                    )}
                  </div>

                  <div className="mt-4 flex items-center gap-1.5 rounded-lg bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    Only {portionsLeft} {portionsLeft === 1 ? "portion" : "portions"} remaining!
                  </div>

                  <div className="mt-6 flex items-center justify-between border-t pt-4">
                    <div>
                      {hasDiscount && (
                        <span className="block text-xs text-muted-foreground line-through">
                          {inr(originalPrice)}
                        </span>
                      )}
                      <span className="text-xl font-bold text-foreground">{inr(discountedPrice)}</span>
                    </div>

                    <Button
                      size="sm"
                      className="rounded-xl"
                      disabled={claimMutation.isPending || portionsLeft <= 0}
                      onClick={() => claimMutation.mutate(deal.id)}
                    >
                      <ShoppingBag className="mr-1.5 h-3.5 w-3.5" /> Claim Deal
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
