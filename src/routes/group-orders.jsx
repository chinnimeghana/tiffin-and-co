import { pageMetadata } from "@/lib/page-metadata";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { backend } from "@/lib/backend/adapter";
import { restaurantsQuery, errMsg } from "@/lib/api";
import { inr } from "@/lib/orders";
import { useAuth } from "@/lib/auth";
import { Guard } from "@/components/Guard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  Users,
  Plus,
  Key,
  Copy,
  CheckCircle2,
  Minus,
  Trash2,
  Clock,
  CreditCard,
  Share2,
} from "lucide-react";

const searchSchema = z.object({
  code: z.string().optional().catch(undefined),
});

export const Route = createFileRoute("/group-orders")({
  validateSearch: searchSchema,
  head: () =>
    pageMetadata(
      "Group Orders — Tiffin & Co.",
      "Create or join a community group order, add your own dishes, and split or pay together."
    ),
  component: () => (
    <Guard>
      <GroupOrders />
    </Guard>
  ),
});

function GroupOrders() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { code: urlCode } = Route.useSearch();

  const [joinCode, setJoinCode] = useState(urlCode ? urlCode.toUpperCase() : "");
  const [activeCode, setActiveCode] = useState(urlCode ? urlCode.toUpperCase() : "");
  const [createOpen, setCreateOpen] = useState(false);
  const [checkoutMethod, setCheckoutMethod] = useState("COD");
  const [couponCode, setCouponCode] = useState("");

  const [form, setForm] = useState({
    title: "Team Lunch",
    restaurantId: "",
    minutes: "45",
    address: "",
    paymentMode: "SPLIT_INDIVIDUAL",
    minOrderAmount: "0",
  });

  useEffect(() => {
    if (urlCode) {
      const norm = urlCode.trim().toUpperCase();
      setJoinCode(norm);
      setActiveCode(norm);
    }
  }, [urlCode]);

  const { data: restaurants = [] } = useQuery({
    ...restaurantsQuery,
    retry: false,
  });
  const activeRestaurants = restaurants.filter((r) => r.active && r.approved);

  const { data: myGroups = [] } = useQuery({
    queryKey: ["my-group-orders", user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => (await backend.groupOrders.my()).data ?? [],
  });

  const {
    data: activeGroup,
    isLoading: loadingGroup,
    error: groupError,
  } = useQuery({
    queryKey: ["group-order", activeCode],
    enabled: Boolean(activeCode),
    queryFn: async () => {
      const { data, error } = await backend.groupOrders.get(activeCode);
      if (error) throw error;
      return data;
    },
    refetchInterval: 10000,
    retry: false,
  });

  const { data: kitchenDetail } = useQuery({
    queryKey: ["group-kitchen-menu", activeGroup?.restaurantId],
    enabled: Boolean(activeGroup?.restaurantId),
    queryFn: async () => {
      const { data, error } = await backend.restaurantDetail(activeGroup.restaurantId);
      if (error) throw error;
      return data;
    },
  });

  const invalidateGroup = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["group-order", activeCode] }),
      qc.invalidateQueries({ queryKey: ["my-group-orders"] }),
    ]);
  };

  const createMutation = useMutation({
    mutationFn: async () => {
      if (!form.restaurantId) throw new Error("Please select a kitchen.");
      const { data, error } = await backend.groupOrders.create({
        title: form.title.trim() || "Team Lunch",
        restaurantId: form.restaurantId,
        closingMinutes: Math.max(5, parseInt(form.minutes, 10) || 45),
        deliveryAddress: form.address.trim() || user?.address || "Local Delivery",
        paymentMode: form.paymentMode,
        minOrderAmount: Number(form.minOrderAmount || 0),
      });
      if (error) throw error;
      return data;
    },
    onSuccess: async (created) => {
      setCreateOpen(false);
      const code = created?.groupCode;
      if (code) {
        setActiveCode(code);
        setJoinCode(code);
        toast.success(`Group created! Invite code: ${code}`);
      }
      await qc.invalidateQueries({ queryKey: ["my-group-orders"] });
    },
    onError: (err) => toast.error(errMsg(err)),
  });

  const joinMutation = useMutation({
    mutationFn: async (code) => {
      const trimmed = code.trim().toUpperCase();
      if (trimmed.length < 4) throw new Error("Enter a valid invite code");
      const { data, error } = await backend.groupOrders.join(trimmed);
      if (error) throw error;
      return data;
    },
    onSuccess: async (joined) => {
      setActiveCode(joined.groupCode);
      await invalidateGroup();
      toast.success(`Joined "${joined.title}"`);
    },
    onError: (err) => toast.error(errMsg(err)),
  });

  const addItemMutation = useMutation({
    mutationFn: async (foodItemId) => {
      const { data, error } = await backend.groupOrders.addItem(activeCode, foodItemId, 1);
      if (error) throw error;
      return data;
    },
    onSuccess: async () => {
      await invalidateGroup();
      toast.success("Dish added to your group cart");
    },
    onError: (err) => toast.error(errMsg(err)),
  });

  const setQtyMutation = useMutation({
    mutationFn: async ({ itemId, quantity }) => {
      const { data, error } = await backend.groupOrders.setItemQty(activeCode, itemId, quantity);
      if (error) throw error;
      return data;
    },
    onSuccess: invalidateGroup,
    onError: (err) => toast.error(errMsg(err)),
  });

  const payShareMutation = useMutation({
    mutationFn: async (method) => {
      const { data, error } = await backend.groupOrders.payShare(activeCode, method);
      if (error) throw error;
      return data;
    },
    onSuccess: async () => {
      await Promise.all([invalidateGroup(), qc.invalidateQueries({ queryKey: ["wallet"] })]);
      toast.success("Your individual share is paid!");
    },
    onError: (err) => toast.error(errMsg(err)),
  });

  const checkoutMutation = useMutation({
    mutationFn: async () => {
      const { data, error } = await backend.groupOrders.checkout(activeCode, {
        paymentMethod: checkoutMethod,
        couponCode: couponCode.trim() || null,
      });
      if (error) throw error;
      return data;
    },
    onSuccess: async (res) => {
      await Promise.all([
        invalidateGroup(),
        qc.invalidateQueries({ queryKey: ["wallet"] }),
        qc.invalidateQueries({ queryKey: ["my-orders"] }),
      ]);
      toast.success("Combined group order placed!");
      if (res?.placedOrderId) {
        navigate({ to: "/orders/$orderId", params: { orderId: res.placedOrderId } });
      }
    },
    onError: (err) => toast.error(errMsg(err)),
  });

  const copyInvite = async (code, asLink = false) => {
    const value = asLink ? `${window.location.origin}/group-orders?code=${code}` : code;
    try {
      await navigator.clipboard.writeText(value);
      toast.success(asLink ? "Shareable invite link copied!" : "Invite code copied!");
    } catch {
      toast.info(`Invite: ${value}`);
    }
  };

  const members = activeGroup?.members ?? [];
  const myMember = members.find((m) => m.isMe);
  const availableDishes = (kitchenDetail?.dishes ?? []).filter((d) => d.available);
  const isOpen = activeGroup?.status === "OPEN";

  return (
    <div className="container mx-auto max-w-6xl space-y-8 px-4 py-8">
      {/* Header */}
      <div className="flex flex-col items-start justify-between gap-4 border-b pb-6 sm:flex-row sm:items-center">
        <div>
          <h1 className="flex items-center gap-2 text-3xl font-extrabold">
            <Users className="h-8 w-8 text-primary" /> Community Group Ordering
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Create a shared group order, invite friends or colleagues via code/link, let everyone pick their own dishes, and pay individually or together.
          </p>
        </div>

        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-1.5 h-4 w-4" /> Start Group Order
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create a Group Order</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-2">
              <div className="space-y-1.5">
                <Label>Group Title</Label>
                <Input
                  placeholder="e.g. Block B Hostel Dinner"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Select Kitchen / Home Chef</Label>
                <select
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={form.restaurantId}
                  onChange={(e) => setForm({ ...form, restaurantId: e.target.value })}
                >
                  <option value="">-- Choose kitchen --</option>
                  {activeRestaurants.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Deadline (Minutes)</Label>
                  <Input
                    type="number"
                    min={5}
                    value={form.minutes}
                    onChange={(e) => setForm({ ...form, minutes: e.target.value })}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Min Order (₹)</Label>
                  <Input
                    type="number"
                    min={0}
                    value={form.minOrderAmount}
                    onChange={(e) => setForm({ ...form, minOrderAmount: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label>Payment Option</Label>
                <select
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={form.paymentMode}
                  onChange={(e) => setForm({ ...form, paymentMode: e.target.value })}
                >
                  <option value="SPLIT_INDIVIDUAL">Participants pay their individual share</option>
                  <option value="CREATOR_PAYS_ALL">Creator pays complete group bill</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label>Delivery Drop Location</Label>
                <Input
                  placeholder="e.g. Hostel Reception / Office Pantry"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                />
              </div>

              <Button
                className="w-full"
                disabled={createMutation.isPending}
                onClick={() => createMutation.mutate()}
              >
                {createMutation.isPending ? "Creating…" : "Create Group & Get Invite Code"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Join by Code + My Groups */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="flex flex-col justify-between gap-4 rounded-2xl border bg-card p-6 shadow-xs">
          <div className="space-y-1">
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <Key className="h-4 w-4 text-primary" /> Join a Group Order
            </h2>
            <p className="text-xs text-muted-foreground">
              Enter the invite code shared by your coordinator to join and add your dishes.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Input
              placeholder="e.g. TF89X2"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              className="font-mono uppercase tracking-widest"
              maxLength={12}
            />
            <Button
              disabled={joinMutation.isPending}
              onClick={() => joinMutation.mutate(joinCode)}
            >
              {joinMutation.isPending ? "Joining…" : "Join Group"}
            </Button>
          </div>
        </div>

        <div className="rounded-2xl border bg-card p-6 shadow-xs">
          <h2 className="text-lg font-semibold mb-3">My Group Orders</h2>
          {myGroups.length === 0 ? (
            <p className="text-xs text-muted-foreground">You haven&apos;t joined or created any group orders yet.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {myGroups.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => {
                    setJoinCode(g.groupCode);
                    setActiveCode(g.groupCode);
                  }}
                  className={`rounded-xl border px-3 py-2 text-left text-xs transition ${
                    activeCode === g.groupCode
                      ? "border-primary bg-primary/10 font-semibold"
                      : "bg-background hover:border-primary/50"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-primary">{g.groupCode}</span>
                    <Badge variant="outline" className="text-[10px]">
                      {g.status}
                    </Badge>
                  </div>
                  <div className="mt-0.5 text-muted-foreground">{g.title} · {g.restaurantName}</div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Active Group Workspace */}
      {activeCode && (
        <div className="space-y-6">
          {loadingGroup ? (
            <div className="p-12 text-center text-muted-foreground">Fetching group details…</div>
          ) : groupError ? (
            <div className="rounded-xl bg-destructive/10 p-6 text-center text-sm text-destructive">
              {errMsg(groupError)}
            </div>
          ) : activeGroup ? (
            <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
              {/* Left: Group Header + Kitchen Menu to Add Own Items */}
              <div className="space-y-6">
                <div className="rounded-2xl border bg-card p-6 shadow-xs space-y-4">
                  <div className="flex flex-col justify-between gap-4 border-b pb-4 sm:flex-row sm:items-center">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-2xl font-bold">{activeGroup.title}</h2>
                        <Badge variant={isOpen ? "success" : "secondary"}>{activeGroup.status}</Badge>
                        <Badge variant="outline">
                          {activeGroup.paymentMode === "CREATOR_PAYS_ALL"
                            ? "Creator Pays All"
                            : "Split Individual"}
                        </Badge>
                      </div>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Kitchen: <strong className="text-foreground">{activeGroup.restaurantName}</strong> · Drop:{" "}
                        {activeGroup.deliveryAddress}
                      </p>
                      {activeGroup.joinDeadline && (
                        <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                          <Clock className="h-3.5 w-3.5" /> Ordering deadline:{" "}
                          {new Date(activeGroup.joinDeadline).toLocaleString("en-IN")}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="rounded-lg bg-primary/10 px-3 py-1.5 font-mono text-lg font-bold tracking-widest text-primary">
                        {activeGroup.groupCode}
                      </span>
                      <Button
                        variant="outline"
                        size="icon"
                        title="Copy invite code"
                        onClick={() => copyInvite(activeGroup.groupCode, false)}
                      >
                        <Copy className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="icon"
                        title="Copy share link"
                        onClick={() => copyInvite(activeGroup.groupCode, true)}
                      >
                        <Share2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  {activeGroup.placedOrderId && (
                    <div className="flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm">
                      <span>
                        Combined order placed! Current status:{" "}
                        <strong>{activeGroup.placedOrderStatus || "PLACED"}</strong>
                      </span>
                      <Button asChild size="sm">
                        <Link to="/orders/$orderId" params={{ orderId: activeGroup.placedOrderId }}>
                          Track Combined Order →
                        </Link>
                      </Button>
                    </div>
                  )}

                  {/* Add dishes from kitchen (only when OPEN and user hasn't locked share) */}
                  {isOpen ? (
                    <div className="space-y-3">
                      <h3 className="text-base font-semibold">
                        Add Dishes to Your Own Selection ({activeGroup.restaurantName})
                      </h3>
                      {availableDishes.length === 0 ? (
                        <p className="text-sm text-muted-foreground">No available dishes found for this kitchen.</p>
                      ) : (
                        <div className="grid gap-3 sm:grid-cols-2">
                          {availableDishes.map((dish) => (
                            <div
                              key={dish.id}
                              className="flex items-center justify-between gap-3 rounded-xl border bg-background p-3"
                            >
                              <div className="min-w-0">
                                <p className="truncate font-semibold text-sm">{dish.name}</p>
                                <p className="text-xs text-muted-foreground">{inr(dish.price)}</p>
                              </div>
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={addItemMutation.isPending || myMember?.paymentStatus === "PAID"}
                                onClick={() => addItemMutation.mutate(dish.id)}
                              >
                                <Plus className="mr-1 h-3.5 w-3.5" /> Add
                              </Button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="rounded-xl bg-muted/50 p-3 text-xs text-muted-foreground">
                      This group order is {activeGroup.status}. Item changes are locked.
                    </p>
                  )}
                </div>
              </div>

              {/* Right: Participant Breakdown + Payment + Creator Checkout */}
              <aside className="space-y-5">
                <div className="rounded-2xl border bg-card p-5 shadow-xs space-y-4">
                  <h3 className="text-lg font-semibold">Participants ({members.length})</h3>

                  <div className="space-y-3">
                    {members.map((m) => (
                      <div key={m.id} className="rounded-xl border bg-background p-3.5 space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-sm">
                              {m.memberName} {m.isMe && "(You)"}
                            </span>
                            {m.isCreator && (
                              <Badge variant="outline" className="text-[10px]">
                                Host
                              </Badge>
                            )}
                          </div>
                          <Badge variant={m.paymentStatus === "PAID" ? "success" : "secondary"}>
                            {m.paymentStatus}
                          </Badge>
                        </div>

                        {m.items.length === 0 ? (
                          <p className="text-xs text-muted-foreground">No dishes added yet</p>
                        ) : (
                          <ul className="space-y-1.5 text-xs">
                            {m.items.map((it) => (
                              <li key={it.id} className="flex items-center justify-between gap-2">
                                <span className="truncate">
                                  {it.quantity} × {it.foodName}
                                </span>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  {m.isMe && isOpen && m.paymentStatus !== "PAID" && (
                                    <>
                                      <button
                                        type="button"
                                        aria-label="Decrease"
                                        onClick={() =>
                                          setQtyMutation.mutate({
                                            itemId: it.id,
                                            quantity: it.quantity - 1,
                                          })
                                        }
                                        className="rounded border p-0.5 hover:bg-muted"
                                      >
                                        <Minus className="h-3 w-3" />
                                      </button>
                                      <button
                                        type="button"
                                        aria-label="Increase"
                                        onClick={() =>
                                          setQtyMutation.mutate({
                                            itemId: it.id,
                                            quantity: it.quantity + 1,
                                          })
                                        }
                                        className="rounded border p-0.5 hover:bg-muted"
                                      >
                                        <Plus className="h-3 w-3" />
                                      </button>
                                      <button
                                        type="button"
                                        aria-label="Remove"
                                        onClick={() =>
                                          setQtyMutation.mutate({ itemId: it.id, quantity: 0 })
                                        }
                                        className="rounded p-0.5 text-destructive hover:bg-destructive/10"
                                      >
                                        <Trash2 className="h-3 w-3" />
                                      </button>
                                    </>
                                  )}
                                  <span className="font-semibold">{inr(it.lineTotal)}</span>
                                </div>
                              </li>
                            ))}
                          </ul>
                        )}

                        <div className="flex justify-between border-t pt-2 text-xs font-semibold">
                          <span>Participant Subtotal</span>
                          <span>{inr(m.subtotal)}</span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Individual Share Pay Button */}
                  {activeGroup.paymentMode === "SPLIT_INDIVIDUAL" &&
                    myMember &&
                    myMember.paymentStatus !== "PAID" &&
                    Number(myMember.subtotal) > 0 &&
                    activeGroup.status !== "CANCELLED" && (
                      <div className="rounded-xl border border-primary/25 bg-primary/5 p-3 space-y-2">
                        <p className="text-xs font-semibold">
                          Your Share: {inr(myMember.subtotal)}
                        </p>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            className="flex-1 text-xs"
                            disabled={payShareMutation.isPending}
                            onClick={() => payShareMutation.mutate("UPI")}
                          >
                            <CreditCard className="mr-1 h-3.5 w-3.5" /> Pay Share (UPI)
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="flex-1 text-xs"
                            disabled={payShareMutation.isPending}
                            onClick={() => payShareMutation.mutate("WALLET")}
                          >
                            Pay via Wallet
                          </Button>
                        </div>
                      </div>
                    )}

                  {/* Combined Total & Creator Checkout */}
                  <div className="border-t pt-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">Combined Order Total</span>
                      <span className="text-2xl font-bold">{inr(activeGroup.combinedTotal)}</span>
                    </div>

                    {Number(activeGroup.minOrderAmount) > 0 && (
                      <p className="text-xs text-muted-foreground">
                        Minimum order required: {inr(activeGroup.minOrderAmount)}
                      </p>
                    )}

                    {activeGroup.isCreator &&
                      (activeGroup.status === "OPEN" || activeGroup.status === "CLOSED") && (
                        <div className="space-y-3 pt-1">
                          <Input
                            placeholder="Optional coupon code"
                            value={couponCode}
                            onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                          />
                          {activeGroup.paymentMode === "CREATOR_PAYS_ALL" && (
                            <select
                              value={checkoutMethod}
                              onChange={(e) => setCheckoutMethod(e.target.value)}
                              className="h-9 w-full rounded-lg border border-input bg-background px-3 text-xs font-medium"
                            >
                              <option value="COD">Pay Combined Bill: Cash on Delivery</option>
                              <option value="UPI">Pay Combined Bill: UPI</option>
                              <option value="WALLET">Pay Combined Bill: Wallet</option>
                            </select>
                          )}
                          <Button
                            className="w-full"
                            disabled={checkoutMutation.isPending}
                            onClick={() => checkoutMutation.mutate()}
                          >
                            <CheckCircle2 className="mr-1.5 h-4 w-4" />
                            {checkoutMutation.isPending
                              ? "Placing Combined Order…"
                              : "Place Combined Group Order"}
                          </Button>
                        </div>
                      )}
                  </div>
                </div>
              </aside>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
