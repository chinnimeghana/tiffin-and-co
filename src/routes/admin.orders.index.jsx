import { pageMetadata } from "@/lib/page-metadata";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { backend } from "@/lib/backend/adapter";
import { inr, statusLabel } from "@/lib/orders";
import { StatusBadge } from "@/components/StatusBadge";
import { Guard } from "@/components/Guard";

export const Route = createFileRoute("/admin/orders/")({
    head: () => pageMetadata("All orders — Tiffin & Co.", "Review and manage kitchen orders."), component: AdminOrders
});
const FILTERS = ["ALL", "PLACED", "CONFIRMED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED"];
function AdminOrders() {
    const [f, setF] = useState("ALL");
    const { data, isLoading } = useQuery({
        queryKey: ["admin-orders"],
        queryFn: async () => {
            const { data, error } = await backend.adminOrders();
            if (error)
                throw error;
            return data;
        },
    });
    const list = (data ?? []).filter((o) => f === "ALL" || o.order_status === f);
    return (<Guard admin><div>
      <h1 className="text-4xl font-semibold">Orders</h1>
      <div className="mt-4 flex flex-wrap gap-2">
        {FILTERS.map((s) => (<button key={s} onClick={() => setF(s)} className={`rounded-full border px-3 py-1 text-sm ${f === s ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`}>{s === "ALL" ? "All" : statusLabel(s)}</button>))}
      </div>
      {isLoading && <p className="mt-6 text-muted-foreground">Loading…</p>}
      <div className="mt-6 overflow-x-auto rounded-2xl border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted text-left"><tr><th className="p-3">Order</th><th className="p-3">Date</th><th className="p-3">Payment</th><th className="p-3">Status</th><th className="p-3 text-right">Total</th></tr></thead>
          <tbody>
            {list.map((o) => (<tr key={o.id} className="border-t hover:bg-muted/50">
                <td className="p-3 font-semibold"><Link to="/admin/orders/$orderId" params={{ orderId: o.id }} className="text-primary">{o.order_number}</Link></td>
                <td className="p-3">{new Date(o.created_at).toLocaleString("en-IN")}</td>
                <td className="p-3"><StatusBadge status={o.payment_status}/></td>
                <td className="p-3"><StatusBadge status={o.order_status}/></td>
                <td className="p-3 text-right">{inr(o.total_amount)}</td>
              </tr>))}
            {!isLoading && !list.length && <tr><td colSpan={5} className="p-6 text-center text-muted-foreground">No orders.</td></tr>}
          </tbody>
        </table>
      </div>
    </div></Guard>);
}
