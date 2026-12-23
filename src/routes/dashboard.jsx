import { pageMetadata } from "@/lib/page-metadata";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ShoppingBag,
  Coins,
  Wallet,
  Users,
  Calendar,
  Flame,
  Gamepad2,
  Sparkles,
  ArrowRight,
} from "lucide-react";
import { backend } from "@/lib/backend/adapter";
import { walletQuery } from "@/lib/api";
import { inr } from "@/lib/orders";
import { useAuth } from "@/lib/auth";
import { Guard } from "@/components/Guard";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/dashboard")({
  head: () =>
    pageMetadata("Dashboard — Tiffin & Co.", "Your orders, Tiffin Coins, wallet, group orders, and meal plans."),
  component: () => (
    <Guard>
      <CustomerDashboard />
    </Guard>
  ),
});

function CustomerDashboard() {
  const { user } = useAuth();

  const { data: orders = [] } = useQuery({
    queryKey: ["my-orders", user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => (await backend.myOrders()).data ?? [],
  });

  const { data: wallet } = useQuery({
    ...walletQuery(user?.id ?? ""),
    enabled: Boolean(user?.id),
  });

  const { data: groups = [] } = useQuery({
    queryKey: ["my-group-orders", user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => (await backend.groupOrders.my()).data ?? [],
  });

  const { data: subs = [] } = useQuery({
    queryKey: ["my-subscriptions", user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => (await backend.subscriptions.list()).data ?? [],
  });

  const activeOrders = orders.filter((o) => !["DELIVERED", "CANCELLED"].includes(o.order_status));
  const coinBalance = Number(wallet?.coinBalance ?? user?.coinBalance ?? 0);
  const cashBalance = Number(wallet?.cashBalance ?? user?.cashBalance ?? 0);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-6">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-primary">Customer Dashboard</p>
          <h1 className="mt-1 text-3xl font-semibold sm:text-4xl">
            Welcome back, {user?.fullName || "Foodie"}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <Link to="/menu">Order Food</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/specials">
              <Flame className="mr-1.5 h-4 w-4 text-orange-500" /> Today&apos;s Specials
            </Link>
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link to="/orders" className="rounded-2xl border bg-card p-5 shadow-xs hover:border-primary/40">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Total Orders</span>
            <ShoppingBag className="h-4 w-4 text-primary" />
          </div>
          <p className="mt-2 text-2xl font-bold">{orders.length}</p>
          <p className="mt-1 text-xs text-muted-foreground">{activeOrders.length} active right now</p>
        </Link>

        <Link to="/wallet" className="rounded-2xl border bg-card p-5 shadow-xs hover:border-primary/40">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Tiffin Coins</span>
            <Coins className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 text-2xl font-bold">{coinBalance}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Worth {inr(Math.floor(coinBalance / Number(wallet?.coinsPerRupee ?? 10)))} discount
          </p>
        </Link>

        <Link to="/wallet" className="rounded-2xl border bg-card p-5 shadow-xs hover:border-primary/40">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Wallet Cash</span>
            <Wallet className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold">{inr(cashBalance)}</p>
          <p className="mt-1 text-xs text-muted-foreground">Tap to top up or view ledger</p>
        </Link>

        <Link to="/group-orders" className="rounded-2xl border bg-card p-5 shadow-xs hover:border-primary/40">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Group Orders</span>
            <Users className="h-4 w-4 text-primary" />
          </div>
          <p className="mt-2 text-2xl font-bold">{groups.length}</p>
          <p className="mt-1 text-xs text-muted-foreground">{subs.length} meal subscriptions</p>
        </Link>
      </div>

      {/* Quick Feature Shortcuts */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Link
          to="/play"
          className="flex items-center justify-between rounded-2xl border bg-gradient-to-br from-amber-500/10 to-orange-500/5 p-5 hover:border-primary/40"
        >
          <div>
            <p className="flex items-center gap-1.5 font-semibold">
              <Gamepad2 className="h-4 w-4 text-primary" /> Play &amp; Earn Coins
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Play Catch the Coins to unlock discounts
            </p>
          </div>
          <ArrowRight className="h-4 w-4 text-primary" />
        </Link>

        <Link
          to="/deals"
          className="flex items-center justify-between rounded-2xl border bg-gradient-to-br from-emerald-500/10 to-teal-500/5 p-5 hover:border-primary/40"
        >
          <div>
            <p className="flex items-center gap-1.5 font-semibold">
              <Sparkles className="h-4 w-4 text-emerald-600" /> Last-Minute Deals
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Fresh surplus meals at discounted prices
            </p>
          </div>
          <ArrowRight className="h-4 w-4 text-emerald-600" />
        </Link>

        <Link
          to="/subscriptions"
          className="flex items-center justify-between rounded-2xl border bg-gradient-to-br from-primary/10 to-rose-500/5 p-5 hover:border-primary/40"
        >
          <div>
            <p className="flex items-center gap-1.5 font-semibold">
              <Calendar className="h-4 w-4 text-primary" /> Daily Tiffin Plans
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Weekly &amp; monthly homemade meal passes
            </p>
          </div>
          <ArrowRight className="h-4 w-4 text-primary" />
        </Link>
      </div>

      {/* Recent Orders */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-semibold">Recent Orders</h2>
          <Link to="/orders" className="text-sm font-semibold text-primary">
            View all →
          </Link>
        </div>
        {orders.length === 0 ? (
          <div className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
            No orders yet. Explore local kitchens to place your first tiffin order!
          </div>
        ) : (
          <div className="divide-y rounded-2xl border bg-card">
            {orders.slice(0, 5).map((o) => (
              <Link
                key={o.id}
                to="/orders/$orderId"
                params={{ orderId: o.id }}
                className="flex flex-wrap items-center justify-between gap-3 p-4 hover:bg-muted/40"
              >
                <div>
                  <p className="font-semibold">{o.order_number}</p>
                  <p className="text-xs text-muted-foreground">
                    {o.restaurant_name || "Kitchen"} · {new Date(o.created_at).toLocaleString("en-IN")}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={o.payment_status} />
                  <StatusBadge status={o.order_status} />
                  <span className="w-20 text-right font-bold">{inr(o.total_amount)}</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
