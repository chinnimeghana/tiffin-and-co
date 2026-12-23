import { pageMetadata } from "@/lib/page-metadata";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { backend } from "@/lib/backend/adapter";
import { errMsg, specialsQuery } from "@/lib/api";
import { inr } from "@/lib/orders";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Flame, Clock, Store, AlertCircle, ShoppingBag } from "lucide-react";

export const Route = createFileRoute("/specials")({
  head: () =>
    pageMetadata(
      "Today's Specials — Tiffin & Co.",
      "Live limited-portion dishes prepared today by local kitchens and home chefs."
    ),
  component: TodaysSpecials,
});

function formatTimeShort(val) {
  if (!val) return null;
  const s = String(val).trim();
  return s.length >= 5 ? s.slice(0, 5) : s;
}

function TodaysSpecials() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { user } = useAuth();

  const { data: specials = [], isLoading, error } = useQuery({
    ...specialsQuery,
    retry: false,
  });

  const reserveMutation = useMutation({
    mutationFn: async (specialItem) => {
      const { data, error: err } = await backend.reserveSpecial(specialItem.id, 1);
      if (err) throw err;
      return data;
    },
    onSuccess: async (res) => {
      if (!res) return;
      await Promise.all([
        qc.invalidateQueries({ queryKey: specialsQuery.queryKey ?? ["todays-specials"] }),
        qc.invalidateQueries({ queryKey: ["cart"] }),
      ]);
      toast.success("1 portion reserved and added to your cart!");
    },
    onError: (err) => toast.error(errMsg(err) || "Failed to reserve portion"),
  });

  const handleReserve = (specialItem) => {
    if (!user) {
      navigate({ to: "/login" });
      return;
    }
    reserveMutation.mutate(specialItem);
  };

  return (
    <div className="container mx-auto max-w-6xl space-y-6 px-4 py-8">
      <div className="flex flex-col justify-between gap-4 border-b pb-6 md:flex-row md:items-center">
        <div>
          <div className="flex items-center gap-2 font-bold text-primary">
            <Flame className="h-6 w-6 text-orange-500" />
            <span className="text-xs uppercase tracking-wider">Fresh Batches Today</span>
          </div>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight">Today&apos;s Special Dishes</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Handcrafted in small batches for today only. Once a batch sells out or expires, it disappears automatically.
          </p>
        </div>
        <Badge variant="outline" className="self-start px-3 py-1.5 text-xs font-semibold md:self-auto">
          Date:{" "}
          {new Date().toLocaleDateString("en-IN", {
            weekday: "short",
            day: "numeric",
            month: "short",
          })}
        </Badge>
      </div>

      {isLoading ? (
        <div className="py-16 text-center text-muted-foreground">Loading fresh batches…</div>
      ) : error ? (
        <div className="rounded-xl border border-dashed p-12 text-center space-y-3">
          <AlertCircle className="mx-auto h-10 w-10 text-destructive/70" />
          <h3 className="text-lg font-semibold">Unable to load today&apos;s specials</h3>
          <p className="mx-auto max-w-md text-sm text-muted-foreground">{errMsg(error)}</p>
          <Button asChild variant="outline" className="mt-2">
            <Link to="/menu">Browse full menu</Link>
          </Button>
        </div>
      ) : specials.length === 0 ? (
        <div className="rounded-xl border border-dashed p-12 text-center space-y-3">
          <AlertCircle className="mx-auto h-10 w-10 text-muted-foreground/60" />
          <h3 className="text-lg font-semibold">No specials listed for today yet</h3>
          <p className="mx-auto max-w-md text-sm text-muted-foreground">
            Home chefs and tiffin centres publish daily lunch and dinner specials here. Check back soon or explore regular menus!
          </p>
          <Button asChild variant="outline" className="mt-2">
            <Link to="/restaurants">Browse regular menus</Link>
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {specials.map((item) => {
            const totalPortions = Math.max(1, Number(item.totalPortions ?? 1));
            const portionsLeft = Math.max(0, Number(item.remainingPortions ?? item.availablePortions ?? 0));
            const isSoldOut = Boolean(item.isSoldOut) || portionsLeft <= 0;
            const pctLeft = Math.min(100, Math.max(0, Math.round((portionsLeft / totalPortions) * 100)));
            const startTime = formatTimeShort(item.startTime);
            const endTime = formatTimeShort(item.endTime);

            return (
              <div
                key={item.id}
                className={`relative flex flex-col justify-between rounded-2xl border bg-card p-5 shadow-sm transition-all hover:shadow-md ${
                  isSoldOut ? "opacity-65 grayscale-[30%]" : ""
                }`}
              >
                <div>
                  {item.imageUrl && (
                    <img
                      src={item.imageUrl}
                      alt={item.dishName}
                      className="mb-3 h-40 w-full rounded-xl object-cover bg-muted"
                    />
                  )}
                  <div className="mb-2 flex items-start justify-between gap-2">
                    <span className="flex items-center gap-1 text-xs font-semibold text-primary">
                      <Store className="h-3.5 w-3.5" />
                      {item.restaurantName || "Local Kitchen"}
                    </span>
                    <Badge variant={isSoldOut ? "destructive" : portionsLeft <= 5 ? "warning" : "secondary"}>
                      {isSoldOut ? "SOLD OUT" : `${portionsLeft} left`}
                    </Badge>
                  </div>

                  <h3 className="text-lg font-bold">{item.dishName}</h3>
                  {item.description && (
                    <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{item.description}</p>
                  )}

                  {(startTime || endTime) && (
                    <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
                      <Clock className="h-3.5 w-3.5" />
                      <span>
                        Serving: {startTime ?? "--:--"} – {endTime ?? "--:--"}
                      </span>
                    </div>
                  )}

                  <div className="mt-4 space-y-1">
                    <div className="flex justify-between text-[11px] text-muted-foreground">
                      <span>Available portions</span>
                      <span className="font-semibold">
                        {portionsLeft} / {totalPortions}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className={`h-full transition-all ${
                          portionsLeft <= 5
                            ? "bg-red-500"
                            : portionsLeft <= 15
                            ? "bg-amber-500"
                            : "bg-emerald-500"
                        }`}
                        style={{ width: `${pctLeft}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-6 flex items-center justify-between border-t pt-4">
                  <div>
                    <span className="block text-xs text-muted-foreground">Today&apos;s Price</span>
                    <span className="text-xl font-extrabold text-foreground">
                      {inr(item.specialPrice)}
                    </span>
                  </div>

                  <Button
                    disabled={isSoldOut || reserveMutation.isPending}
                    onClick={() => handleReserve(item)}
                    variant={isSoldOut ? "outline" : "default"}
                    title={isSoldOut ? "This batch is marked sold out" : "Reserve 1 portion"}
                  >
                    {reserveMutation.isPending ? (
                      "Reserving…"
                    ) : isSoldOut ? (
                      "Sold Out"
                    ) : (
                      <>
                        <ShoppingBag className="mr-1.5 h-4 w-4" /> Reserve Now
                      </>
                    )}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}