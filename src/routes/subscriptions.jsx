import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Calendar, Clock, Utensils, PauseCircle, PlayCircle, ShieldCheck, Truck } from "lucide-react";
import { backend } from "@/lib/backend/adapter";
import { errMsg, restaurantsQuery } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { pageMetadata } from "@/lib/page-metadata";
import { inr } from "@/lib/orders";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

export const Route = createFileRoute("/subscriptions")({
  head: () =>
    pageMetadata(
      "Meal Subscription Plans | Tiffin & Co.",
      "Subscribe to daily home-style lunch and dinner tiffins from approved home chefs and tiffin centres."
    ),
  component: SubscriptionsPage,
});

const PRESET_PLANS = [
  {
    id: "weekly",
    name: "Weekly Tiffin Pass",
    daysCount: 5,
    tag: "Most Flexible",
    pricePerMeal: 110,
    description: "5 homemade meals delivered Monday to Friday. Perfect for students & working professionals.",
  },
  {
    id: "monthly",
    name: "Monthly Ghar Ka Khana",
    daysCount: 20,
    tag: "Best Value",
    pricePerMeal: 95,
    description: "20 delicious hot meals across the month with pause & resume flexibility.",
  },
];

function SubscriptionsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [selectedPlan, setSelectedPlan] = useState(PRESET_PLANS[0]);
  const [selectedRestaurant, setSelectedRestaurant] = useState("");
  const [preference, setPreference] = useState("Veg");
  const [fulfillment, setFulfillment] = useState("DELIVERY");
  const [slot, setSlot] = useState("LUNCH");
  const [address, setAddress] = useState("");

  const { data: restaurants = [] } = useQuery({
    ...restaurantsQuery,
    retry: false,
  });

  const activeVendors = restaurants.filter((r) => r.active && r.approved);

  const { data: mySubscriptions = [], isLoading } = useQuery({
    queryKey: ["my-subscriptions", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await backend.subscriptions.list();
      if (error) throw error;
      return data ?? [];
    },
    retry: false,
  });

  const createSubMutation = useMutation({
    mutationFn: async () => {
      if (!user) {
        navigate({ to: "/login" });
        return null;
      }
      if (!selectedRestaurant) throw new Error("Please select a kitchen / home chef.");
      if (fulfillment === "DELIVERY" && address.trim().length < 8) {
        throw new Error("Please enter a complete delivery address.");
      }

      const totalAmount = selectedPlan.pricePerMeal * selectedPlan.daysCount;
      const startDate = new Date();
      startDate.setDate(startDate.getDate() + 1);
      const endDate = new Date(startDate);
      endDate.setDate(startDate.getDate() + Math.ceil(selectedPlan.daysCount * 1.5));

      const { data, error } = await backend.subscriptions.create({
        restaurantId: selectedRestaurant,
        planName: selectedPlan.name,
        totalMeals: selectedPlan.daysCount,
        mealPreference: preference,
        fulfillmentType: fulfillment,
        deliverySlot: slot,
        deliveryAddress: fulfillment === "DELIVERY" ? address.trim() : null,
        totalAmount,
        startDate: startDate.toISOString().split("T")[0],
        endDate: endDate.toISOString().split("T")[0],
      });
      if (error) throw error;
      return data;
    },
    onSuccess: async (created) => {
      if (!created) return;
      toast.success("Meal subscription started!");
      await queryClient.invalidateQueries({ queryKey: ["my-subscriptions", user?.id] });
      setAddress("");
    },
    onError: (err) => toast.error(errMsg(err) || "Failed to create subscription"),
  });

  const togglePauseMutation = useMutation({
    mutationFn: async ({ id, newStatus }) => {
      const { data, error } = await backend.subscriptions.setStatus(id, newStatus);
      if (error) throw error;
      return data;
    },
    onSuccess: async (_, variables) => {
      toast.success(variables.newStatus === "PAUSED" ? "Subscription paused." : "Subscription resumed!");
      await queryClient.invalidateQueries({ queryKey: ["my-subscriptions", user?.id] });
    },
    onError: (err) => toast.error(errMsg(err)),
  });

  const totalPayable = selectedPlan.pricePerMeal * selectedPlan.daysCount;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-8">
        <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold uppercase text-primary">
          Homemade Daily Tiffin
        </span>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          Meal Subscription Plans
        </h1>
        <p className="mt-2 text-muted-foreground">
          Fresh, hot meals cooked daily by approved local home chefs and tiffin centres.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className="rounded-2xl border bg-card p-6 shadow-sm">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
              <Calendar className="h-5 w-5 text-primary" /> 1. Choose your plan
            </h2>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {PRESET_PLANS.map((plan) => {
                const isSelected = selectedPlan.id === plan.id;
                return (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => setSelectedPlan(plan)}
                    className={`relative rounded-xl border p-5 text-left transition-all ${
                      isSelected
                        ? "border-primary bg-primary/5 shadow-md ring-2 ring-primary/20"
                        : "border-border hover:border-muted-foreground/30"
                    }`}
                  >
                    <span className="absolute right-3 top-3 rounded-md bg-secondary px-2 py-0.5 text-[10px] font-bold text-secondary-foreground">
                      {plan.tag}
                    </span>
                    <h3 className="font-semibold text-foreground">{plan.name}</h3>
                    <p className="mt-1 text-xs text-muted-foreground">{plan.description}</p>
                    <div className="mt-4 flex items-baseline gap-1">
                      <span className="text-2xl font-bold text-foreground">
                        {inr(plan.pricePerMeal * plan.daysCount)}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        ({inr(plan.pricePerMeal)} / meal · {plan.daysCount} meals)
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="rounded-2xl border bg-card p-6 shadow-sm">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
              <Utensils className="h-5 w-5 text-primary" /> 2. Kitchen &amp; Preferences
            </h2>

            <div className="mt-4 space-y-4">
              <div>
                <label className="text-sm font-medium text-foreground">
                  Select Home Chef / Tiffin Centre
                </label>
                <select
                  value={selectedRestaurant}
                  onChange={(e) => setSelectedRestaurant(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="">-- Choose an approved provider --</option>
                  {activeVendors.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} {r.address ? `(${r.address})` : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-sm font-medium text-foreground">Meal Preference</label>
                  <div className="mt-1.5 flex gap-2">
                    {["Veg", "Non-Veg", "Jain"].map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setPreference(type)}
                        className={`flex-1 rounded-lg border py-2 text-xs font-semibold transition ${
                          preference === type
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-input bg-background hover:bg-muted"
                        }`}
                      >
                        {type}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-sm font-medium text-foreground">Meal Time Slot</label>
                  <div className="mt-1.5 flex gap-2">
                    {[
                      { id: "LUNCH", label: "Lunch (12:30 - 1:30 PM)" },
                      { id: "DINNER", label: "Dinner (7:30 - 8:30 PM)" },
                    ].map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSlot(s.id)}
                        className={`flex-1 rounded-lg border py-2 text-[11px] font-semibold transition ${
                          slot === s.id
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-input bg-background hover:bg-muted"
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="text-sm font-medium text-foreground">Fulfillment</label>
                <div className="mt-1.5 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setFulfillment("DELIVERY")}
                    className={`flex items-center justify-center gap-1.5 rounded-lg border px-4 py-2 text-xs font-medium ${
                      fulfillment === "DELIVERY"
                        ? "border-primary bg-primary/10 font-bold text-primary"
                        : "border-input bg-background"
                    }`}
                  >
                    <Truck className="h-4 w-4" /> Doorstep Delivery
                  </button>
                  <button
                    type="button"
                    onClick={() => setFulfillment("PICKUP")}
                    className={`flex items-center justify-center gap-1.5 rounded-lg border px-4 py-2 text-xs font-medium ${
                      fulfillment === "PICKUP"
                        ? "border-primary bg-primary/10 font-bold text-primary"
                        : "border-input bg-background"
                    }`}
                  >
                    <Clock className="h-4 w-4" /> Self Pickup
                  </button>
                </div>
              </div>

              {fulfillment === "DELIVERY" && (
                <div>
                  <label className="text-sm font-medium text-foreground">Delivery Address</label>
                  <Input
                    placeholder="Flat/House No., Street, Landmark"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="mt-1.5"
                  />
                </div>
              )}
            </div>
          </section>
        </div>

        <div className="space-y-6">
          <div className="rounded-2xl border bg-card p-6 shadow-sm">
            <h3 className="font-display text-base font-semibold">Subscription Summary</h3>
            <div className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between text-muted-foreground">
                <span>Selected Plan</span>
                <span className="font-medium text-foreground">{selectedPlan.name}</span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>Total Meals</span>
                <span className="font-medium text-foreground">{selectedPlan.daysCount} Meals</span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>Rate per meal</span>
                <span className="font-medium text-foreground">{inr(selectedPlan.pricePerMeal)}</span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>Preference</span>
                <span className="font-medium text-foreground">{preference}</span>
              </div>
              <div className="flex justify-between border-t pt-3 text-base font-bold text-foreground">
                <span>Total Payable</span>
                <span className="text-primary">{inr(totalPayable)}</span>
              </div>
            </div>

            <Button
              className="mt-6 w-full"
              size="lg"
              disabled={createSubMutation.isPending}
              onClick={() => createSubMutation.mutate()}
            >
              {createSubMutation.isPending ? "Starting plan…" : "Subscribe Now"}
            </Button>
            <p className="mt-2 flex items-center justify-center gap-1 text-center text-[11px] text-muted-foreground">
              <ShieldCheck className="h-3.5 w-3.5" /> Pause or resume meals anytime.
            </p>
          </div>

          <div className="rounded-2xl border bg-card p-6 shadow-sm">
            <h3 className="font-display text-base font-semibold">My Subscriptions</h3>
            {isLoading ? (
              <p className="mt-4 text-xs text-muted-foreground">Loading your plans…</p>
            ) : mySubscriptions.length === 0 ? (
              <p className="mt-4 text-xs text-muted-foreground">No meal subscriptions yet.</p>
            ) : (
              <div className="mt-4 space-y-4">
                {mySubscriptions.map((sub) => {
                  const status = String(sub.status ?? "ACTIVE").toUpperCase();
                  const isPaused = status === "PAUSED";
                  return (
                    <div key={sub.id} className="rounded-xl border border-border bg-background p-4">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-foreground">{sub.planName}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            isPaused ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"
                          }`}
                        >
                          {status}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">Kitchen: {sub.restaurantName}</p>
                      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                        <div className="rounded-lg bg-muted/50 p-2">
                          <span className="block text-[10px] text-muted-foreground">Meals Left</span>
                          <span className="text-sm font-bold text-foreground">
                            {sub.remainingMeals} / {sub.totalMeals}
                          </span>
                        </div>
                        <div className="rounded-lg bg-muted/50 p-2">
                          <span className="block text-[10px] text-muted-foreground">Slot</span>
                          <span className="text-sm font-bold text-foreground">{sub.deliverySlot}</span>
                        </div>
                      </div>
                      <div className="mt-4">
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full text-xs"
                          disabled={togglePauseMutation.isPending}
                          onClick={() =>
                            togglePauseMutation.mutate({
                              id: sub.id,
                              newStatus: isPaused ? "ACTIVE" : "PAUSED",
                            })
                          }
                        >
                          {isPaused ? (
                            <>
                              <PlayCircle className="mr-1 h-3.5 w-3.5 text-emerald-600" /> Resume
                            </>
                          ) : (
                            <>
                              <PauseCircle className="mr-1 h-3.5 w-3.5 text-amber-600" /> Pause Plan
                            </>
                          )}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
