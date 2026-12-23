import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouterState } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Check, Bike, Recycle, Clock, Store } from "lucide-react";
import { backend } from "@/lib/backend/adapter";
import { errMsg } from "@/lib/api";
import { ORDER_FLOW, ALLOWED_TRANSITIONS, canCustomerCancel, canPay, inr, statusLabel } from "@/lib/orders";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const PAYMENT_LABELS = {
  COD: "Cash on Delivery",
  UPI: "UPI",
  CARD: "Card",
  WALLET: "Wallet",
  SPLIT: "Group Split",
};

export function OrderDetail({ orderId, mode }) {
  const qc = useQueryClient();
  const routerState = useRouterState({ select: (s) => s.location.state });
  const key = ["order", orderId];

  const [method, setMethod] = useState("UPI");
  const [upiId, setUpiId] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [mpin, setMpin] = useState("");
  const [payError, setPayError] = useState("");
  const [paying, setPaying] = useState(false);

  const { data, isLoading, error } = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data, error } = await backend.orderDetail(orderId);
      if (error) throw error;
      return data;
    },
    refetchInterval: (query) => {
      const st = query.state.data?.order_status;
      return st && !["DELIVERED", "CANCELLED"].includes(st) ? 10000 : false;
    },
  });

  const run = async (fn, okMsg) => {
    const { error: err } = await fn();
    if (err) toast.error(errMsg(err));
    else toast.success(okMsg);
    qc.invalidateQueries({ queryKey: key });
    qc.invalidateQueries({ queryKey: ["my-orders"] });
    qc.invalidateQueries({ queryKey: ["wallet"] });
  };

  const handlePay = async (e) => {
    e.preventDefault();
    setPayError("");

    if (method === "UPI" && !/^[\w.\-]+@[a-zA-Z0-9]+$/.test(upiId.trim())) {
      return setPayError("Enter a valid UPI ID.");
    } else if (method === "CARD") {
      const digits = cardNumber.replace(/\D/g, "");
      if (digits.length < 12 || digits.length > 19) return setPayError("Enter a valid card number.");
      if (!/^\d{4,6}$/.test(mpin.trim())) return setPayError("Enter a valid MPIN (4 to 6 digits).");
    }

    setPaying(true);
    const { error: err } = await backend.mockPay(orderId, true, method);
    setPaying(false);
    if (err) {
      setPayError(errMsg(err));
      return;
    }
    toast.success(`Paid via ${PAYMENT_LABELS[method] || method}`);
    qc.invalidateQueries({ queryKey: key });
  };

  if (isLoading) return <p className="py-8 text-muted-foreground">Loading order…</p>;
  if (error) return <p className="py-8 text-destructive">{errMsg(error)}</p>;
  if (!data) return <p className="py-8 text-muted-foreground">Order not found.</p>;

  const status = data.order_status;
  const pay = data.payment_status;
  const step = ORDER_FLOW.indexOf(status);
  const history = [...(data.order_status_history ?? [])].sort((a, b) =>
    String(a.changed_at).localeCompare(String(b.changed_at))
  );
  const activeMethodCode = data.payment_method || routerState?.payment?.method || null;
  const activeMethodLabel = activeMethodCode
    ? PAYMENT_LABELS[activeMethodCode] || activeMethodCode
    : null;

  return (
    <div className="space-y-8 py-2">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-4xl font-semibold">{data.order_number}</h1>
          <StatusBadge status={status} />
          <StatusBadge status={pay} />
        </div>
        <p className="text-sm text-muted-foreground">
          Placed {new Date(data.created_at).toLocaleString("en-IN")} · {data.fulfillment_type}:{" "}
          {data.delivery_address} · {data.phone}
          {activeMethodLabel ? ` · Payment: ${activeMethodLabel}` : ""}
        </p>

        <div className="flex flex-wrap gap-3 pt-1 text-xs text-muted-foreground">
          {data.restaurant_name && (
            <span className="inline-flex items-center gap-1 rounded-full border bg-card px-2.5 py-1 font-medium text-foreground">
              <Store className="h-3.5 w-3.5 text-primary" /> {data.restaurant_name}
            </span>
          )}
          {data.pickup_slot && (
            <span className="inline-flex items-center gap-1 rounded-full border bg-card px-2.5 py-1">
              <Clock className="h-3.5 w-3.5 text-primary" /> {data.pickup_slot}
            </span>
          )}
          {data.container_type === "REUSABLE_TIFFIN" && (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-emerald-700 dark:text-emerald-300">
              <Recycle className="h-3.5 w-3.5" /> Reusable Tiffin (
              {data.container_returned ? "Returned" : "Active"})
            </span>
          )}
          {data.delivery_person_name && (
            <span className="inline-flex items-center gap-1 rounded-full border bg-card px-2.5 py-1">
              <Bike className="h-3.5 w-3.5 text-primary" /> Rider: {data.delivery_person_name}{" "}
              {data.delivery_person_phone ? `(${data.delivery_person_phone})` : ""}
            </span>
          )}
        </div>
      </div>

      {status !== "CANCELLED" && (
        <ol className="grid grid-cols-5 gap-3 rounded-2xl border bg-card p-5">
          {ORDER_FLOW.map((s, i) => (
            <li key={s} className="flex flex-col items-center gap-2 text-center text-xs">
              <span
                className={`grid h-8 w-8 place-items-center rounded-full ${
                  i <= step ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                }`}
              >
                {i <= step ? <Check className="h-4 w-4" /> : i + 1}
              </span>
              <span className={i <= step ? "font-semibold" : "text-muted-foreground"}>
                {statusLabel(s)}
              </span>
            </li>
          ))}
        </ol>
      )}

      <div className="rounded-2xl border bg-card">
        <ul className="divide-y">
          {data.order_items.map((it) => (
            <li key={it.id} className="flex justify-between px-6 py-4 text-sm">
              <span>
                {it.quantity} × {it.food_name_snapshot}{" "}
                <span className="text-muted-foreground">@ {inr(it.unit_price_snapshot)}</span>
              </span>
              <span className="font-semibold">{inr(it.line_total)}</span>
            </li>
          ))}
        </ul>
        <div className="space-y-1.5 border-t px-6 py-4 text-sm">
          {Number(data.coupon_discount) > 0 && (
            <div className="flex justify-between text-emerald-600">
              <span>Coupon ({data.coupon_code})</span>
              <span>−{inr(data.coupon_discount)}</span>
            </div>
          )}
          {Number(data.coin_discount) > 0 && (
            <div className="flex justify-between text-amber-600">
              <span>Tiffin Coins ({data.coins_redeemed} pts)</span>
              <span>−{inr(data.coin_discount)}</span>
            </div>
          )}
          <div className="flex justify-between pt-1 text-lg font-bold">
            <span>Total</span>
            <span>{inr(data.total_amount)}</span>
          </div>
        </div>
      </div>

      {mode === "customer" && canPay(status, pay) && (
        <form onSubmit={handlePay} className="space-y-4 rounded-2xl border bg-card p-6" noValidate>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Complete Payment Online</h2>
            <span className="text-sm font-semibold">{inr(data.total_amount)}</span>
          </div>

          <div className="flex flex-wrap gap-2">
            {["UPI", "CARD"].map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => {
                  setMethod(code);
                  setPayError("");
                }}
                className={`rounded-lg border px-4 py-2 text-sm font-medium transition ${
                  method === code
                    ? "border-primary bg-primary text-primary-foreground"
                    : "bg-background hover:bg-muted/50"
                }`}
              >
                {PAYMENT_LABELS[code]}
              </button>
            ))}
          </div>

          {method === "UPI" && (
            <div className="space-y-1.5">
              <Label htmlFor="orderUpi">UPI ID</Label>
              <Input
                id="orderUpi"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="name@upi"
              />
            </div>
          )}

          {method === "CARD" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="orderCard">Card number</Label>
                <Input
                  id="orderCard"
                  value={cardNumber}
                  onChange={(e) => setCardNumber(e.target.value)}
                  placeholder="1234 5678 9012 3456"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="orderMpin">MPIN</Label>
                <Input
                  id="orderMpin"
                  type="password"
                  value={mpin}
                  onChange={(e) => setMpin(e.target.value)}
                  placeholder="••••"
                />
              </div>
            </div>
          )}

          {payError && (
            <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
              {payError}
            </p>
          )}

          <Button type="submit" disabled={paying}>
            {paying ? "Processing…" : "Accept & pay"}
          </Button>
        </form>
      )}

      <div className="flex flex-wrap gap-2">
        {mode === "customer" && canCustomerCancel(status) && (
          <Button
            variant="destructive"
            onClick={() =>
              confirm("Cancel this order? Any redeemed coins or paid wallet balance will be refunded.") &&
              run(() => backend.cancelOrder(orderId), "Order cancelled")
            }
          >
            Cancel order
          </Button>
        )}
        {mode === "admin" &&
          (ALLOWED_TRANSITIONS[status] ?? []).map((s) => (
            <Button
              key={s}
              variant={s === "CANCELLED" ? "destructive" : "default"}
              onClick={() => run(() => backend.adminSetStatus(orderId, s), `Marked ${statusLabel(s)}`)}
            >
              Mark {statusLabel(s)}
            </Button>
          ))}
      </div>

      <div className="pt-1">
        <h2 className="text-xl font-semibold">Status history</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {history.map((h) => (
            <li key={h.id} className="flex gap-4">
              <span className="w-44 text-muted-foreground">
                {new Date(h.changed_at).toLocaleString("en-IN")}
              </span>
              <span>{statusLabel(h.status)}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
