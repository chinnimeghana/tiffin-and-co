import { useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { useAuth } from "@/lib/auth";
import { addToCart, cartQuery, errMsg } from "@/lib/api";
import { inr, needsRestaurantSwitch } from "@/lib/orders";
import { backend } from "@/lib/backend/adapter";

export function VegMark({ veg }) {
    return (<span title={veg ? "Vegetarian" : "Non-vegetarian"} className={`inline-grid h-4 w-4 place-items-center rounded-sm border-2 ${veg ? "border-success" : "border-destructive"}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${veg ? "bg-success" : "bg-destructive"}`}/>
    </span>);
}

export function FoodCard({ food }) {
    const { user, approved } = useAuth();
    const navigate = useNavigate();
    const qc = useQueryClient();
    const [busy, setBusy] = useState(false);
    const [switching, setSwitching] = useState(false);

    const { data: cartItems = [] } = useQuery({
        ...(user?.id ? cartQuery(user.id) : { queryKey: ["cart", "guest"], queryFn: async () => [] }),
        enabled: Boolean(user?.id),
    });

    const cartItem = Array.isArray(cartItems)
        ? cartItems.find((item) => String(item.food_items?.id ?? item.food_item_id) === String(food.id))
        : null;

    const doAdd = async () => {
        setBusy(true);
        try {
            await addToCart(user.id, food.id);
            await qc.invalidateQueries({ queryKey: ["cart"] });
            toast.success(`${food.name} added to cart`);
        }
        catch (e) {
            toast.error(errMsg(e));
        }
        finally {
            setBusy(false);
        }
    };

    const add = async () => {
        if (!user)
            return navigate({ to: "/login" });
        if (approved === false) {
            toast.error("Your account is awaiting admin approval — you can browse the menu meanwhile.");
            return;
        }
        let cart = qc.getQueryData(["cart", user.id]);
        if (!cart) {
            try {
                cart = await qc.fetchQuery(cartQuery(user.id));
            }
            catch {
                cart = undefined;
            }
        }
        if (needsRestaurantSwitch(cart, food.restaurant_id)) {
            setSwitching(true);
            return;
        }
        await doAdd();
    };

    const changeQty = async (nextQty) => {
        if (!cartItem) return;
        setBusy(true);
        try {
            const { error } = await backend.setCartQuantity(cartItem.id, nextQty);
            if (error) {
                toast.error(errMsg(error));
                return;
            }
            await qc.invalidateQueries({ queryKey: ["cart"] });
        }
        catch (e) {
            toast.error(errMsg(e));
        }
        finally {
            setBusy(false);
        }
    };

    const switchCart = async () => {
        setSwitching(false);
        setBusy(true);
        try {
            await backend.clearCart();
            await addToCart(user.id, food.id);
            await qc.invalidateQueries({ queryKey: ["cart"] });
            toast.success("Cart switched — dish added to your new order");
        }
        catch (e) {
            toast.error(errMsg(e));
        }
        finally {
            setBusy(false);
        }
    };

    return (<article className="group overflow-hidden rounded-2xl border bg-card shadow-card">
      <div className="relative aspect-[4/3] overflow-hidden bg-muted">
        {food.image_url && <img src={food.image_url} alt={food.name} loading="lazy" width={944} height={704} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"/>}
        {!food.available && <div className="absolute inset-0 grid place-items-center bg-ink/60 font-semibold text-ink-foreground">Sold out</div>}
      </div>
      <div className="flex flex-col gap-2 p-4">
        <div className="flex items-center gap-2 text-xs text-muted-foreground"><VegMark veg={food.vegetarian}/>{food.restaurants?.name ?? food.categories?.name}</div>
        <h3 className="text-lg font-semibold leading-tight">{food.name}</h3>
        <p className="line-clamp-2 text-sm text-muted-foreground">{food.description}</p>
        <div className="mt-2 flex items-center justify-between">
          <span className="text-lg font-bold">{inr(food.price)}</span>
          {cartItem && cartItem.quantity > 0 ? (
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-8 w-8"
                aria-label={`Decrease quantity of ${food.name}`}
                disabled={busy}
                onClick={() => changeQty(cartItem.quantity - 1)}
              >
                <Minus className="h-3.5 w-3.5" />
              </Button>
              <span className="w-7 text-center text-sm font-semibold">{cartItem.quantity}</span>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-8 w-8"
                aria-label={`Increase quantity of ${food.name}`}
                disabled={!food.available || busy || cartItem.quantity >= 50}
                onClick={() => changeQty(cartItem.quantity + 1)}
              >
                <Plus className="h-3.5 w-3.5" />
              </Button>
            </div>
          ) : (
            <Button size="sm" onClick={add} disabled={!food.available || busy}><Plus /> Add</Button>
          )}
        </div>
      </div>
      <Dialog open={switching} onOpenChange={setSwitching}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Start a new order?</DialogTitle>
            <DialogDescription>Your cart already has dishes from another restaurant. One order can only include dishes from a single restaurant — clearing the cart will remove them.</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setSwitching(false)}>Keep current cart</Button>
            <Button variant="destructive" onClick={switchCart} disabled={busy}>Clear cart &amp; add this dish</Button>
          </DialogFooter>
        </DialogContent>

      </Dialog>
    </article>);
}