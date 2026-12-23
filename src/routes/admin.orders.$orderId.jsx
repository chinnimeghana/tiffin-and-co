import { pageMetadata } from "@/lib/page-metadata";
import { createFileRoute, Link } from "@tanstack/react-router";
import { OrderDetail } from "@/components/OrderDetail";
import { Guard } from "@/components/Guard";

export const Route = createFileRoute("/admin/orders/$orderId")({
    head: () => pageMetadata("Manage order — Tiffin & Co.", "Manage an order and its delivery status."), component: Page
});
function Page() {
    const { orderId } = Route.useParams();
    return (<Guard admin><div>
      <Link to="/admin/orders" className="text-sm font-semibold text-primary">← All orders</Link>
      <div className="mt-4"><OrderDetail orderId={orderId} mode="admin"/></div>
    </div></Guard>);
}
