import { pageMetadata } from "@/lib/page-metadata";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Guard } from "@/components/Guard";
import { OrderDetail } from "@/components/OrderDetail";
export const Route = createFileRoute("/orders/$orderId")({
    head: () => pageMetadata("Order details — Tiffin & Co.", "Track your order and view payment status."),
    component: Page,
});
function Page() {
    const { orderId } = Route.useParams();
    return (<Guard>
      <div className="mx-auto max-w-4xl px-4 py-10">
        <Link to="/orders" className="text-sm font-semibold text-primary">← All orders</Link>
        <div className="mt-4"><OrderDetail orderId={orderId} mode="customer"/></div>
      </div>
    </Guard>);
}
