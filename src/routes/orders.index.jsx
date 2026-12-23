import { pageMetadata } from "@/lib/page-metadata";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { backend } from "@/lib/backend/adapter";
import { errMsg } from "@/lib/api";
import { inr } from "@/lib/orders";
import { useAuth } from "@/lib/auth";
import { Guard } from "@/components/Guard";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
export const Route = createFileRoute("/orders/")({
    head: () => pageMetadata("My orders — Tiffin & Co.", "View your order history and live delivery status."),
    component: () => <Guard><Orders /></Guard>,
});
function Orders() {
    const { user } = useAuth();
    const { data, isLoading, error } = useQuery({
        queryKey: ["my-orders", user.id],
        queryFn: async () => {
            const { data, error } = await backend.myOrders(user.id);
            if (error)
                throw error;
            return data;
        },
    });
    return (<div className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="text-4xl font-semibold">My orders</h1>
      {isLoading && <p className="mt-6 text-muted-foreground">Loading…</p>}
      {error && <p className="mt-6 text-destructive">{errMsg(error)}</p>}
      {data && !data.length && <div className="mt-10 text-center"><p className="text-muted-foreground">You haven't ordered yet.</p><Button asChild className="mt-4"><Link to="/menu">Browse menu</Link></Button></div>}
      <ul className="mt-6 space-y-3">
        {data?.map((o) => (<li key={o.id}>
            <Link to="/orders/$orderId" params={{ orderId: o.id }} className="flex flex-wrap items-center gap-4 rounded-2xl border bg-card p-4 hover:border-primary">
              <div className="flex-1">
                <p className="font-semibold">{o.order_number}</p>
                <p className="text-sm text-muted-foreground">{new Date(o.created_at).toLocaleString("en-IN")}</p>
              </div>
              <StatusBadge status={o.payment_status}/>
              <StatusBadge status={o.order_status}/>
              <span className="w-24 text-right font-bold">{inr(o.total_amount)}</span>
            </Link>
          </li>))}
      </ul>
    </div>);
}
