import { pageMetadata } from "@/lib/page-metadata";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Minus, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { backend } from "@/lib/backend/adapter";
import { useAuth } from "@/lib/auth";
import { cartQuery, errMsg } from "@/lib/api";
import { inr } from "@/lib/orders";
import { Guard } from "@/components/Guard";
import { Button } from "@/components/ui/button";
export const Route = createFileRoute("/cart")({
    head: () => pageMetadata("Your cart — Tiffin & Co.", "Review your selected dishes before checkout."),
    component: () => <Guard><Cart /></Guard>,
});
export function useCart() {
    const { user } = useAuth();
    const q = useQuery({ ...cartQuery(user.id) });
    const items = q.data ?? [];
    const subtotal = items.reduce((s, i) => s + Number(i.food_items?.price ?? 0) * i.quantity, 0);
    return { ...q, items, subtotal };
}
function Cart() {
    const qc = useQueryClient();
    const { items, subtotal, isLoading, error } = useCart();
    const refresh = () => qc.invalidateQueries({ queryKey: ["cart"] });
    const setQty = async (id, qty) => {
        const { error } = await backend.setCartQuantity(id, qty);
        if (error)
            toast.error(errMsg(error));
        refresh();
    };
    const clear = async () => {
        const { error } = await backend.clearCart();
        if (error)
            toast.error(errMsg(error));
        refresh();
    };
    if (isLoading)
        return <div className="mx-auto max-w-4xl px-4 py-16 text-muted-foreground">Loading cart…</div>;
    if (error)
        return <div className="mx-auto max-w-4xl px-4 py-16 text-destructive">{errMsg(error)}</div>;
    if (!items.length)
        return (<div className="mx-auto max-w-md px-4 py-20 text-center">
        <h1 className="text-3xl font-semibold">Your cart is empty</h1>
        <p className="mt-2 text-muted-foreground">Add something delicious from the menu.</p>
        <Button asChild className="mt-6"><Link to="/menu">Browse menu</Link></Button>
      </div>);
    const unavailable = items.some((i) => !i.food_items?.available);
    return (<div className="mx-auto grid max-w-5xl gap-8 px-4 py-10 lg:grid-cols-[1fr_320px]">
      <section>
        <div className="flex items-center justify-between">
          <h1 className="text-4xl font-semibold">Your cart</h1>
          <Button variant="ghost" size="sm" onClick={clear}>Clear cart</Button>
        </div>
        <ul className="mt-6 divide-y rounded-2xl border bg-card">
          {items.map((i) => (<li key={i.id} className="flex items-center gap-4 p-4">
              {i.food_items?.image_url && <img src={i.food_items.image_url} alt="" loading="lazy" width={944} height={704} className="h-16 w-20 rounded-lg object-cover"/>}
              <div className="flex-1">
                <p className="font-semibold">{i.food_items?.name}</p>
                <p className="text-sm text-muted-foreground">{inr(i.food_items?.price ?? 0)} each</p>
                {!i.food_items?.available && <p className="text-sm text-destructive">No longer available — please remove</p>}
              </div>
              <div className="flex items-center gap-1">
                <Button variant="outline" size="icon" aria-label="Decrease" onClick={() => setQty(i.id, i.quantity - 1)}><Minus /></Button>
                <span className="w-8 text-center font-semibold">{i.quantity}</span>
                <Button variant="outline" size="icon" aria-label="Increase" onClick={() => setQty(i.id, i.quantity + 1)} disabled={i.quantity >= 50}><Plus /></Button>
              </div>
              <span className="w-20 text-right font-semibold">{inr(Number(i.food_items?.price ?? 0) * i.quantity)}</span>
              <Button variant="ghost" size="icon" aria-label="Remove" onClick={() => setQty(i.id, 0)}><Trash2 /></Button>
            </li>))}
        </ul>
      </section>
      <aside className="h-fit rounded-2xl border bg-card p-6 shadow-card">
        <h2 className="text-xl font-semibold">Summary</h2>
        <div className="mt-4 flex justify-between text-sm"><span>Subtotal</span><span>{inr(subtotal)}</span></div>
        <div className="mt-2 flex justify-between text-sm"><span>Delivery</span><span>Free</span></div>
        <div className="mt-4 flex justify-between border-t pt-4 text-lg font-bold"><span>Total</span><span>{inr(subtotal)}</span></div>
        <p className="mt-2 text-xs text-muted-foreground">Final total is recalculated by the kitchen at checkout.</p>
        <Button asChild className="mt-6 w-full" disabled={unavailable}><Link to="/checkout">Proceed to checkout</Link></Button>
      </aside>
    </div>);
}
