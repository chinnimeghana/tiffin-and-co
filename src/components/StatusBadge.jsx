import { statusLabel } from "@/lib/orders";
const tone = {
    PLACED: "bg-secondary text-secondary-foreground",
    CONFIRMED: "bg-accent/40 text-accent-foreground",
    PREPARING: "bg-accent text-accent-foreground",
    OUT_FOR_DELIVERY: "bg-primary/15 text-primary",
    DELIVERED: "bg-success/15 text-success",
    CANCELLED: "bg-destructive/15 text-destructive",
    PENDING: "bg-muted text-muted-foreground",
    PAID: "bg-success/15 text-success",
    FAILED: "bg-destructive/15 text-destructive",
    REFUNDED: "bg-secondary text-secondary-foreground",
};
export function StatusBadge({ status }) {
    return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${tone[status] ?? "bg-muted"}`}>{statusLabel(status)}</span>;
}
