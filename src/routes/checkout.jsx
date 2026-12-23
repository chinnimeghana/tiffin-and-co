import { pageMetadata } from "@/lib/page-metadata";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Coins, Tag, Wallet, Truck, Clock, Recycle, CheckCircle2, X } from "lucide-react";
import { backend } from "@/lib/backend/adapter";
import { useAuth } from "@/lib/auth";
import { errMsg, walletQuery } from "@/lib/api";
import { inr } from "@/lib/orders";
import { Guard } from "@/components/Guard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { useCart } from "./cart";

export const Route = createFileRoute("/checkout")({
  head: () =>
    pageMetadata("Checkout — Tiffin & Co.", "Apply coupons, redeem coins, and place your order."),
  component: () => (
    <Guard>
      <Checkout />
    </Guard>
  ),
});

const PICKUP_SLOTS = [
  "ASAP (30-40 mins)",
  "Lunch: 12:30 PM - 1:30 PM",
  "Evening: 5:30 PM - 6:30 PM",
  "Dinner: 7:30 PM - 8:30 PM",
];

function Checkout() {
  const { user, refreshMe } = useAuth();
  const { items, subtotal, isLoading } = useCart();
  const qc = useQueryClient();
  const navigate = useNavigate();

  const [fulfillmentType, setFulfillmentType] = useState("DELIVERY");
  const [pickupSlot, setPickupSlot] = useState(PICKUP_SLOTS[0]);
  const [reusableContainer, setReusableContainer] = useState(false);
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [paymentMode, setPaymentMode] = useState("COD");
  const [upiId, setUpiId] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [mpin, setMpin] = useState("");

  // Coupons & Loyalty Coins
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponBusy, setCouponBusy] = useState(false);
  const [useCoins, setUseCoins] = useState(false);
  const [coinsToUse, setCoinsToUse] = useState(0);

  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user) {
      if (user.address && !address) setAddress(user.address);
      if (user.phone && !phone) setPhone(user.phone);
    }
  }, [user]);

  const { data: walletData } = useQuery({
    ...walletQuery(user?.id ?? ""),
    enabled: Boolean(user?.id),
  });

  const { data: availableCoupons = [] } = useQuery({
    queryKey: ["available-coupons"],
    queryFn: async () => (await backend.availableCoupons()).data ?? [],
  });

  const coinBalance = Number(walletData?.coinBalance ?? user?.coinBalance ?? 0);
  const cashBalance = Number(walletData?.cashBalance ?? user?.cashBalance ?? 0);
  const coinsPerRupee = Number(walletData?.coinsPerRupee ?? 10);
  const maxRedemptionPct = Number(walletData?.maxRedemptionPercent ?? 50);
  const minOrderForCoins = Number(walletData?.minOrderForRedemption ?? 99);
  const minCoinsToRedeem = Number(walletData?.minCoinsToRedeem ?? 10);

  const couponDiscount = Number(appliedCoupon?.discountAmount ?? 0);
  const afterCoupon = Math.max(0, subtotal - couponDiscount);

  const maxCoinRupees = Math.floor((afterCoupon * maxRedemptionPct) / 100);
  const maxUsableCoins = Math.min(coinBalance, maxCoinRupees * coinsPerRupee);
  const eligibleForCoins =
    subtotal >= minOrderForCoins &&
    coinBalance >= minCoinsToRedeem &&
    maxUsableCoins >= coinsPerRupee;

  useEffect(() => {
    if (useCoins && eligibleForCoins) {
      const snapped = Math.floor(maxUsableCoins / coinsPerRupee) * coinsPerRupee;
      setCoinsToUse(snapped);
    } else if (!useCoins) {
      setCoinsToUse(0);
    }
  }, [useCoins, eligibleForCoins, maxUsableCoins, coinsPerRupee]);

  const coinDiscount = useCoins ? Math.floor(coinsToUse / coinsPerRupee) : 0;
  const finalTotal = Math.max(0, afterCoupon - coinDiscount);

  const applyCoupon = async (codeOverride) => {
    const code = String(codeOverride ?? couponInput).trim().toUpperCase();
    if (!code) return toast.error("Enter a coupon code");
    setCouponBusy(true);
    const { data, error: err } = await backend.validateCoupon(code, subtotal);
    setCouponBusy(false);
    if (err) {
      toast.error(errMsg(err));
      return;
    }
    setCouponInput(data.code);
    setAppliedCoupon(data);
    toast.success(`Coupon ${data.code} applied! Saved ${inr(data.discountAmount)}`);
  };

  const place = async (e) => {
    e.preventDefault();
    setError("");

    if (fulfillmentType === "DELIVERY" && address.trim().length < 10) {
      return setError("Delivery address must be at least 10 characters.");
    }
    if (!/^[0-9+\-\s]{7,15}$/.test(phone.trim())) {
      return setError("Enter a valid phone number.");
    }
    if (paymentMode === "UPI" && !/^[\w.\-]+@[a-zA-Z0-9]+$/.test(upiId.trim())) {
      return setError("Enter a valid UPI ID (e.g. name@upi).");
    }
    if (paymentMode === "CARD") {
      const digits = cardNumber.replace(/\D/g, "");
      if (digits.length < 12 || digits.length > 19) return setError("Enter a valid card number.");
      if (!/^\d{4,6}$/.test(mpin.trim())) return setError("Enter a valid MPIN (4 to 6 digits).");
    }
    if (paymentMode === "WALLET" && cashBalance < finalTotal) {
      return setError(
        `Insufficient wallet cash balance (${inr(cashBalance)}). Top up your wallet or pick another payment method.`
      );
    }

    setBusy(true);
    const { data: orderId, error: orderErr } = await backend.placeOrder({
      address: fulfillmentType === "DELIVERY" ? address.trim() : "Self Pickup",
      phone: phone.trim(),
      paymentMethod: paymentMode,
      fulfillmentType,
      pickupSlot,
      containerType: reusableContainer ? "REUSABLE_TIFFIN" : "STANDARD",
      couponCode: appliedCoupon?.code ?? null,
      coinsToUse: useCoins ? coinsToUse : 0,
    });

    if (orderErr) {
      setBusy(false);
      return setError(errMsg(orderErr));
    }

    if (paymentMode === "UPI" || paymentMode === "CARD") {
      await backend.mockPay(orderId, true, paymentMode);
    }

    setBusy(false);
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["cart"] }),
      qc.invalidateQueries({ queryKey: ["wallet"] }),
      qc.invalidateQueries({ queryKey: ["my-orders"] }),
      refreshMe(),
    ]);
    toast.success(`Order placed (${paymentMode})`);
    navigate({ to: "/orders/$orderId", params: { orderId } });
  };

  if (isLoading) {
    return <div className="mx-auto max-w-4xl px-4 py-16 text-muted-foreground">Loading…</div>;
  }
  if (!items.length) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <h1 className="text-3xl font-semibold">Nothing to check out</h1>
        <Button asChild className="mt-6">
          <Link to="/menu">Browse menu</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto grid max-w-5xl gap-8 px-4 py-10 lg:grid-cols-[1fr_360px]">
      <form onSubmit={place} className="space-y-6" noValidate>
        <h1 className="text-4xl font-semibold">Checkout</h1>

        {/* Fulfillment & Slot */}
        <div className="rounded-2xl border bg-card p-5 space-y-4">
          <h2 className="text-lg font-semibold">Delivery or Pickup</h2>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setFulfillmentType("DELIVERY")}
              className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium ${
                fulfillmentType === "DELIVERY"
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-background"
              }`}
            >
              <Truck className="h-4 w-4" /> Doorstep Delivery
            </button>
            <button
              type="button"
              onClick={() => setFulfillmentType("PICKUP")}
              className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium ${
                fulfillmentType === "PICKUP"
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-background"
              }`}
            >
              <Clock className="h-4 w-4" /> Self Pickup
            </button>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="slot">Preferred Time Slot</Label>
            <select
              id="slot"
              value={pickupSlot}
              onChange={(e) => setPickupSlot(e.target.value)}
              className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
            >
              {PICKUP_SLOTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          {fulfillmentType === "DELIVERY" && (
            <div className="space-y-1.5">
              <Label htmlFor="addr">Delivery address</Label>
              <Textarea
                id="addr"
                rows={3}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Flat, street, area, city, PIN"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="phone">Phone</Label>
            <Input
              id="phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="9876543210"
            />
          </div>

          <div className="flex items-center justify-between rounded-xl border bg-muted/40 p-3">
            <div className="flex items-center gap-2.5">
              <Recycle className="h-4 w-4 text-emerald-600" />
              <div>
                <p className="text-sm font-medium">Reusable Steel Tiffin Box</p>
                <p className="text-xs text-muted-foreground">
                  Eco-friendly tiffin carrier tracked for return
                </p>
              </div>
            </div>
            <Switch checked={reusableContainer} onCheckedChange={setReusableContainer} />
          </div>
        </div>

        {/* Payment Option */}
        <div className="rounded-2xl border bg-card p-5 space-y-4">
          <h2 className="text-lg font-semibold">Payment Option</h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { id: "COD", label: "Cash on Delivery" },
              { id: "UPI", label: "UPI" },
              { id: "CARD", label: "Card" },
              { id: "WALLET", label: `Wallet (${inr(cashBalance)})` },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setPaymentMode(opt.id);
                  setError("");
                }}
                className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                  paymentMode === opt.id
                    ? "border-primary bg-primary text-primary-foreground"
                    : "bg-background hover:bg-muted/50"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {paymentMode === "UPI" && (
            <div className="space-y-1.5">
              <Label htmlFor="upi">UPI ID</Label>
              <Input
                id="upi"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="name@upi"
              />
            </div>
          )}

          {paymentMode === "CARD" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="card">Card number</Label>
                <Input
                  id="card"
                  value={cardNumber}
                  onChange={(e) => setCardNumber(e.target.value)}
                  placeholder="1234 5678 9012 3456"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="mpin">MPIN</Label>
                <Input
                  id="mpin"
                  type="password"
                  value={mpin}
                  onChange={(e) => setMpin(e.target.value)}
                  placeholder="••••"
                />
              </div>
            </div>
          )}

          {paymentMode === "WALLET" && cashBalance < finalTotal && (
            <p className="text-xs text-amber-700 dark:text-amber-300">
              Your wallet cash balance is {inr(cashBalance)}.{" "}
              <Link to="/wallet" className="font-semibold underline">
                Top up wallet
              </Link>
            </p>
          )}
        </div>

        {error && (
          <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
            {error}
          </p>
        )}

        <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={busy}>
          {busy ? "Placing order…" : `Place order · ${inr(finalTotal)}`}
        </Button>
      </form>

      {/* Right Sidebar: Coupons, Coins & Summary */}
      <aside className="space-y-5">
        {/* Coupon Box */}
        <div className="rounded-2xl border bg-card p-5 shadow-xs space-y-3">
          <h3 className="flex items-center gap-2 text-base font-semibold">
            <Tag className="h-4 w-4 text-primary" /> Apply Coupon
          </h3>
          {appliedCoupon ? (
            <div className="flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <div>
                  <span className="font-bold">{appliedCoupon.code}</span>
                  <p className="text-xs text-emerald-700 dark:text-emerald-300">
                    Saved {inr(appliedCoupon.discountAmount)}
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => {
                  setAppliedCoupon(null);
                  setCouponInput("");
                }}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <>
              <div className="flex gap-2">
                <Input
                  placeholder="Enter coupon code"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                />
                <Button
                  type="button"
                  variant="secondary"
                  disabled={couponBusy}
                  onClick={() => applyCoupon()}
                >
                  Apply
                </Button>
              </div>
              {availableCoupons.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <p className="text-[11px] font-medium text-muted-foreground">Available offers:</p>
                  <div className="flex flex-wrap gap-1.5">
                    {availableCoupons.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => applyCoupon(c.code)}
                        className="rounded-lg border border-dashed border-primary/50 bg-primary/5 px-2.5 py-1 text-xs font-semibold text-primary hover:bg-primary/10"
                      >
                        {c.code}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Loyalty Coins Redemption */}
        <div className="rounded-2xl border bg-card p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-base font-semibold">
              <Coins className="h-4 w-4 text-amber-500" /> Redeem Tiffin Coins
            </h3>
            <span className="text-xs font-bold text-amber-600">{coinBalance} coins</span>
          </div>

          {eligibleForCoins ? (
            <div className="space-y-2">
              <label className="flex items-center justify-between text-sm cursor-pointer">
                <span>Use up to {Math.floor(maxUsableCoins / coinsPerRupee) * coinsPerRupee} coins (Save {inr(Math.floor(maxUsableCoins / coinsPerRupee))})</span>
                <Switch checked={useCoins} onCheckedChange={setUseCoins} />
              </label>
              <p className="text-[11px] text-muted-foreground">
                Rate: {coinsPerRupee} coins = ₹1 · Max {maxRedemptionPct}% of order
              </p>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              {subtotal < minOrderForCoins
                ? `Add items worth ${inr(minOrderForCoins)} or more to unlock coin redemption.`
                : `Earn at least ${minCoinsToRedeem} coins in Play & Earn to redeem discounts.`}
            </p>
          )}
        </div>

        {/* Order Summary */}
        <div className="rounded-2xl border bg-card p-6 shadow-card">
          <h2 className="text-xl font-semibold">Order summary</h2>
          <ul className="mt-4 space-y-2 text-sm">
            {items.map((i) => (
              <li key={i.id} className="flex justify-between">
                <span>
                  {i.quantity} × {i.food_items?.name}
                </span>
                <span>{inr(Number(i.food_items?.price) * i.quantity)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 space-y-1.5 border-t pt-3 text-sm">
            <div className="flex justify-between text-muted-foreground">
              <span>Subtotal</span>
              <span>{inr(subtotal)}</span>
            </div>
            {couponDiscount > 0 && (
              <div className="flex justify-between text-emerald-600 font-medium">
                <span>Coupon ({appliedCoupon?.code})</span>
                <span>−{inr(couponDiscount)}</span>
              </div>
            )}
            {coinDiscount > 0 && (
              <div className="flex justify-between text-amber-600 font-medium">
                <span>Tiffin Coins ({coinsToUse} pts)</span>
                <span>−{inr(coinDiscount)}</span>
              </div>
            )}
            <div className="flex justify-between text-muted-foreground">
              <span>Delivery</span>
              <span>Free</span>
            </div>
          </div>
          <div className="mt-4 flex justify-between border-t pt-4 text-lg font-bold">
            <span>Total Payable</span>
            <span>{inr(finalTotal)}</span>
          </div>
        </div>
      </aside>
    </div>
  );
}
