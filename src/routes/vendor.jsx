import { pageMetadata } from "@/lib/page-metadata";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ChefHat,
  Plus,
  Trash2,
  Pencil,
  Flame,
  Sparkles,
  TrendingUp,
  Upload,
  Recycle,
} from "lucide-react";
import { backend, resolveMediaUrl, uploadImageFile } from "@/lib/backend/adapter";
import { categoriesQuery, errMsg } from "@/lib/api";
import { inr, ALLOWED_TRANSITIONS, statusLabel } from "@/lib/orders";
import { useAuth } from "@/lib/auth";
import { Guard } from "@/components/Guard";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";

export const Route = createFileRoute("/vendor")({
  head: () =>
    pageMetadata(
      "Vendor & Home Chef Portal — Tiffin & Co.",
      "Apply as a home chef or vendor and manage your kitchen, menu, specials, and orders."
    ),
  component: () => (
    <Guard>
      <VendorPortal />
    </Guard>
  ),
});

function VendorPortal() {
  const { user, refreshMe } = useAuth();
  const qc = useQueryClient();
  const [tab, setTab] = useState("OVERVIEW");
  const [uploading, setUploading] = useState(false);

  const { data: dashboard, isLoading: dashLoading } = useQuery({
    queryKey: ["vendor-dashboard", user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data, error } = await backend.vendor.dashboard();
      if (error) throw error;
      return data;
    },
    retry: false,
  });

  const { data: myApps = [] } = useQuery({
    queryKey: ["my-vendor-apps", user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => (await backend.myVendorApplications()).data ?? [],
  });

  const { data: categories = [] } = useQuery({ ...categoriesQuery });

  const restaurant = dashboard?.restaurant ?? null;

  const { data: myFoods = [] } = useQuery({
    queryKey: ["vendor-foods", restaurant?.id],
    enabled: Boolean(restaurant?.id),
    queryFn: async () => (await backend.vendor.foods()).data ?? [],
  });

  const { data: myOrders = [] } = useQuery({
    queryKey: ["vendor-orders", restaurant?.id],
    enabled: Boolean(restaurant?.id),
    queryFn: async () => (await backend.vendor.orders()).data ?? [],
    refetchInterval: 10000,
  });

  const { data: mySpecials = [] } = useQuery({
    queryKey: ["vendor-specials", restaurant?.id],
    enabled: Boolean(restaurant?.id),
    queryFn: async () => (await backend.vendor.specials()).data ?? [],
  });

  const { data: myDeals = [] } = useQuery({
    queryKey: ["vendor-deals", restaurant?.id],
    enabled: Boolean(restaurant?.id),
    queryFn: async () => (await backend.vendor.deals()).data ?? [],
  });

  // Application form (if no approved restaurant yet)
  const [appForm, setAppForm] = useState({
    businessName: "",
    businessType: "HOME_CHEF",
    businessAddress: "",
    serviceArea: "",
    contactNumber: user?.phone || "",
    cuisine: "",
    specialties: "",
    operatingHours: "8:00 AM - 9:00 PM",
    deliveryOptions: "Delivery & Pickup",
    imageUrl: "",
  });

  // Kitchen profile edit
  const [kitchenForm, setKitchenForm] = useState({
    name: "",
    description: "",
    cuisine: "",
    address: "",
    serviceArea: "",
    contactNumber: "",
    operatingHours: "",
    deliveryOptions: "",
    imageUrl: "",
  });

  useEffect(() => {
    if (restaurant) {
      setKitchenForm({
        name: restaurant.name ?? "",
        description: restaurant.description ?? "",
        cuisine: restaurant.cuisine ?? "",
        address: restaurant.address ?? "",
        serviceArea: restaurant.serviceArea ?? "",
        contactNumber: restaurant.contactNumber ?? "",
        operatingHours: restaurant.operatingHours ?? "",
        deliveryOptions: restaurant.deliveryOptions ?? "",
        imageUrl: restaurant.imageUrl ?? "",
      });
    }
  }, [restaurant]);

  // Menu form
  const [editingFoodId, setEditingFoodId] = useState(null);
  const [foodForm, setFoodForm] = useState({
    name: "",
    price: "",
    description: "",
    categoryId: "",
    imageUrl: "",
    vegetarian: true,
    available: true,
    dietaryTags: "",
    allergens: "",
  });

  // Special form
  const [specialForm, setSpecialForm] = useState({
    dishName: "",
    description: "",
    specialPrice: "",
    availablePortions: "20",
    startTime: "11:30",
    endTime: "15:00",
    imageUrl: "",
    foodItemId: "",
  });

  // Deal form
  const [dealForm, setDealForm] = useState({
    title: "",
    description: "",
    originalPrice: "",
    discountedPrice: "",
    remainingPortions: "5",
    hoursValid: "3",
  });

  const handleFileUpload = async (file, onUrl) => {
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadImageFile(file);
      onUrl(url);
      toast.success("Image uploaded!");
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setUploading(false);
    }
  };

  const applyMutation = useMutation({
    mutationFn: async (e) => {
      e.preventDefault();
      const { data, error } = await backend.vendorApply(appForm);
      if (error) throw error;
      return data;
    },
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["my-vendor-apps"] }),
        qc.invalidateQueries({ queryKey: ["vendor-dashboard"] }),
        refreshMe(),
      ]);
      toast.success("Application submitted! An admin will review it shortly.");
    },
    onError: (err) => toast.error(errMsg(err)),
  });

  const updateKitchenMutation = useMutation({
    mutationFn: async (payload) => {
      const { data, error } = await backend.vendor.updateRestaurant(payload);
      if (error) throw error;
      return data;
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["vendor-dashboard"] });
      toast.success("Kitchen profile updated");
    },
    onError: (err) => toast.error(errMsg(err)),
  });

  const saveFoodMutation = useMutation({
    mutationFn: async (e) => {
      e.preventDefault();
      const payload = {
        ...foodForm,
        price: Number(foodForm.price),
      };
      const { data, error } = editingFoodId
        ? await backend.vendor.updateFood(editingFoodId, payload)
        : await backend.vendor.addFood(payload);
      if (error) throw error;
      return data;
    },
    onSuccess: async () => {
      setEditingFoodId(null);
      setFoodForm({
        name: "",
        price: "",
        description: "",
        categoryId: "",
        imageUrl: "",
        vegetarian: true,
        available: true,
        dietaryTags: "",
        allergens: "",
      });
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["vendor-foods"] }),
        qc.invalidateQueries({ queryKey: ["foods"] }),
      ]);
      toast.success(editingFoodId ? "Dish updated" : "Dish added to your menu");
    },
    onError: (err) => toast.error(errMsg(err)),
  });

  const deleteFoodMutation = useMutation({
    mutationFn: async (id) => {
      const { error } = await backend.vendor.deleteFood(id);
      if (error) throw error;
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["vendor-foods"] });
      toast.success("Dish removed");
    },
    onError: (err) => toast.error(errMsg(err)),
  });

  const addSpecialMutation = useMutation({
    mutationFn: async (e) => {
      e.preventDefault();
      const { data, error } = await backend.vendor.addSpecial({
        ...specialForm,
        specialPrice: Number(specialForm.specialPrice),
        availablePortions: Number(specialForm.availablePortions),
      });
      if (error) throw error;
      return data;
    },
    onSuccess: async () => {
      setSpecialForm({
        dishName: "",
        description: "",
        specialPrice: "",
        availablePortions: "20",
        startTime: "11:30",
        endTime: "15:00",
        imageUrl: "",
        foodItemId: "",
      });
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["vendor-specials"] }),
        qc.invalidateQueries({ queryKey: ["todays-specials"] }),
      ]);
      toast.success("Today's Special published!");
    },
    onError: (err) => toast.error(errMsg(err)),
  });

  const addDealMutation = useMutation({
    mutationFn: async (e) => {
      e.preventDefault();
      const { data, error } = await backend.vendor.addDeal({
        ...dealForm,
        originalPrice: Number(dealForm.originalPrice),
        discountedPrice: Number(dealForm.discountedPrice),
        remainingPortions: Number(dealForm.remainingPortions),
        hoursValid: Number(dealForm.hoursValid),
      });
      if (error) throw error;
      return data;
    },
    onSuccess: async () => {
      setDealForm({
        title: "",
        description: "",
        originalPrice: "",
        discountedPrice: "",
        remainingPortions: "5",
        hoursValid: "3",
      });
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["vendor-deals"] }),
        qc.invalidateQueries({ queryKey: ["last-minute-deals"] }),
      ]);
      toast.success("Last-minute deal published!");
    },
    onError: (err) => toast.error(errMsg(err)),
  });

  const updateOrderMutation = useMutation({
    mutationFn: async ({ id, body }) => {
      const { data, error } = await backend.vendor.updateOrderStatus(id, body);
      if (error) throw error;
      return data;
    },
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["vendor-orders"] }),
        qc.invalidateQueries({ queryKey: ["vendor-dashboard"] }),
      ]);
      toast.success("Order updated");
    },
    onError: (err) => toast.error(errMsg(err)),
  });

  if (dashLoading) {
    return <div className="mx-auto max-w-6xl px-4 py-12 text-muted-foreground">Loading vendor portal…</div>;
  }

  // If no approved restaurant yet -> show Application Status + Application Form
  if (!restaurant) {
    const pendingApp = myApps.find((a) => a.applicationStatus === "PENDING");
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 space-y-8">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            <ChefHat className="h-3.5 w-3.5" /> Partner With Tiffin & Co.
          </span>
          <h1 className="mt-2 text-3xl font-semibold sm:text-4xl">
            Home Chef & Vendor Onboarding
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Apply to sell homemade food, daily tiffins, or restaurant meals. Once approved by an admin, your full kitchen portal unlocks here.
          </p>
        </div>

        {myApps.length > 0 && (
          <div className="rounded-2xl border bg-card p-5 space-y-3">
            <h2 className="text-lg font-semibold">Your Application Status</h2>
            {myApps.map((app) => (
              <div key={app.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4">
                <div>
                  <p className="font-semibold">{app.businessName}</p>
                  <p className="text-xs text-muted-foreground">
                    {app.businessType} · {app.businessAddress}
                  </p>
                  {app.adminRemarks && (
                    <p className="mt-1 text-xs text-muted-foreground">Admin notes: {app.adminRemarks}</p>
                  )}
                </div>
                <Badge
                  variant={
                    app.applicationStatus === "APPROVED"
                      ? "success"
                      : app.applicationStatus === "REJECTED"
                      ? "destructive"
                      : "secondary"
                  }
                >
                  {app.applicationStatus}
                </Badge>
              </div>
            ))}
          </div>
        )}

        {!pendingApp && (
          <form onSubmit={(e) => applyMutation.mutate(e)} className="rounded-2xl border bg-card p-6 shadow-xs space-y-4">
            <h2 className="text-xl font-semibold">Submit Kitchen / Home Chef Application</h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Partner Type</Label>
                <select
                  value={appForm.businessType}
                  onChange={(e) => setAppForm({ ...appForm, businessType: e.target.value })}
                  className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
                >
                  <option value="HOME_CHEF">Home Chef</option>
                  <option value="TIFFIN_CENTRE">Tiffin Centre</option>
                  <option value="RESTAURANT">Small Restaurant</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Kitchen / Business Name</Label>
                <Input
                  required
                  placeholder="e.g. Amma's Homestyle Kitchen"
                  value={appForm.businessName}
                  onChange={(e) => setAppForm({ ...appForm, businessName: e.target.value })}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Contact Number</Label>
                <Input
                  required
                  placeholder="10-digit phone"
                  value={appForm.contactNumber}
                  onChange={(e) => setAppForm({ ...appForm, contactNumber: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Service Area</Label>
                <Input
                  placeholder="e.g. Kukatpally, Miyapur"
                  value={appForm.serviceArea}
                  onChange={(e) => setAppForm({ ...appForm, serviceArea: e.target.value })}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Cuisine</Label>
                <Input
                  placeholder="e.g. Andhra Homestyle"
                  value={appForm.cuisine}
                  onChange={(e) => setAppForm({ ...appForm, cuisine: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Operating Hours</Label>
                <Input
                  value={appForm.operatingHours}
                  onChange={(e) => setAppForm({ ...appForm, operatingHours: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Specialties & Food Categories</Label>
              <Input
                required
                placeholder="e.g. Daily Veg Tiffins, Pesarattu, Gongura Rice"
                value={appForm.specialties}
                onChange={(e) => setAppForm({ ...appForm, specialties: e.target.value })}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Kitchen Address</Label>
              <Textarea
                required
                rows={2}
                placeholder="Full address for pickup / delivery dispatch"
                value={appForm.businessAddress}
                onChange={(e) => setAppForm({ ...appForm, businessAddress: e.target.value })}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Kitchen Photo URL or Upload</Label>
              <div className="flex gap-2">
                <Input
                  placeholder="https://... or upload image"
                  value={appForm.imageUrl}
                  onChange={(e) => setAppForm({ ...appForm, imageUrl: e.target.value })}
                />
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border bg-background px-3 text-xs font-medium hover:bg-muted">
                  <Upload className="h-3.5 w-3.5" />
                  {uploading ? "Uploading…" : "Upload"}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) =>
                      handleFileUpload(e.target.files?.[0], (url) =>
                        setAppForm((prev) => ({ ...prev, imageUrl: url }))
                      )
                    }
                  />
                </label>
              </div>
            </div>

            <Button type="submit" disabled={applyMutation.isPending}>
              {applyMutation.isPending ? "Submitting…" : "Submit Application"}
            </Button>
          </form>
        )}
      </div>
    );
  }

  const TABS = [
    { id: "OVERVIEW", label: "Overview & Analytics" },
    { id: "MENU", label: `Menu (${myFoods.length})` },
    { id: "SPECIALS", label: `Today's Specials (${mySpecials.length})` },
    { id: "DEALS", label: `Deals (${myDeals.length})` },
    { id: "ORDERS", label: `Orders (${myOrders.length})` },
    { id: "PROFILE", label: "Kitchen Profile" },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border bg-card p-6 shadow-xs sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <Badge variant="outline">
              {restaurant.vendorType === "HOME_CHEF" ? "Home Chef" : restaurant.vendorType}
            </Badge>
            <Badge variant={restaurant.active ? "success" : "secondary"}>
              {restaurant.active ? "Accepting Orders" : "Closed"}
            </Badge>
          </div>
          <h1 className="mt-2 font-display text-3xl font-bold">{restaurant.name}</h1>
          <p className="text-xs text-muted-foreground">{restaurant.address}</p>
        </div>

        <div className="flex items-center gap-3">
          <Label htmlFor="kitchen-open" className="text-xs font-semibold">
            {restaurant.active ? "Kitchen Open" : "Kitchen Closed"}
          </Label>
          <Switch
            id="kitchen-open"
            checked={Boolean(restaurant.active)}
            onCheckedChange={(v) => updateKitchenMutation.mutate({ active: v })}
          />
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition ${
              tab === t.id ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-primary"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "OVERVIEW" && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border bg-card p-5">
              <p className="text-xs text-muted-foreground">Total Sales</p>
              <p className="mt-1 text-2xl font-bold">{inr(dashboard?.totalRevenue ?? 0)}</p>
            </div>
            <div className="rounded-2xl border bg-card p-5">
              <p className="text-xs text-muted-foreground">Total Orders</p>
              <p className="mt-1 text-2xl font-bold">{dashboard?.ordersCount ?? 0}</p>
            </div>
            <div className="rounded-2xl border bg-card p-5">
              <p className="text-xs text-muted-foreground">Pending / In Kitchen</p>
              <p className="mt-1 text-2xl font-bold text-primary">{dashboard?.pendingOrdersCount ?? 0}</p>
            </div>
            <div className="rounded-2xl border bg-card p-5">
              <p className="text-xs text-muted-foreground">Active Menu Dishes</p>
              <p className="mt-1 text-2xl font-bold">{dashboard?.foodsCount ?? 0}</p>
            </div>
          </div>

          <div className="rounded-2xl border bg-card p-6">
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <TrendingUp className="h-5 w-5 text-primary" /> Demand Insights (Top Selling Dishes)
            </h2>
            {(dashboard?.topDishes ?? []).length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">
                Once orders come in, your most popular dishes will appear here.
              </p>
            ) : (
              <div className="mt-4 space-y-2">
                {dashboard.topDishes.map((d) => (
                  <div key={d.name} className="flex items-center justify-between rounded-xl border p-3 text-sm">
                    <span className="font-medium">{d.name}</span>
                    <Badge variant="secondary">{d.quantitySold} sold</Badge>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "MENU" && (
        <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
          <form onSubmit={(e) => saveFoodMutation.mutate(e)} className="h-fit rounded-2xl border bg-card p-5 space-y-3">
            <h2 className="text-lg font-semibold">
              {editingFoodId ? "Edit Dish" : "Add New Dish"}
            </h2>
            <Input
              required
              placeholder="Dish name"
              value={foodForm.name}
              onChange={(e) => setFoodForm({ ...foodForm, name: e.target.value })}
            />
            <div className="grid grid-cols-2 gap-2">
              <Input
                required
                type="number"
                step="0.01"
                placeholder="Price (₹)"
                value={foodForm.price}
                onChange={(e) => setFoodForm({ ...foodForm, price: e.target.value })}
              />
              <select
                value={foodForm.categoryId}
                onChange={(e) => setFoodForm({ ...foodForm, categoryId: e.target.value })}
                className="h-9 rounded-md border border-input bg-background px-2 text-xs"
              >
                <option value="">-- Category --</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <Textarea
              rows={2}
              placeholder="Short description"
              value={foodForm.description}
              onChange={(e) => setFoodForm({ ...foodForm, description: e.target.value })}
            />
            <div className="flex gap-2">
              <Input
                placeholder="Image URL or upload"
                value={foodForm.imageUrl}
                onChange={(e) => setFoodForm({ ...foodForm, imageUrl: e.target.value })}
              />
              <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border px-2.5 text-xs hover:bg-muted">
                <Upload className="h-3.5 w-3.5" />
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) =>
                    handleFileUpload(e.target.files?.[0], (url) =>
                      setFoodForm((p) => ({ ...p, imageUrl: url }))
                    )
                  }
                />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Input
                placeholder="Dietary tags (e.g. JAIN, GF)"
                value={foodForm.dietaryTags}
                onChange={(e) => setFoodForm({ ...foodForm, dietaryTags: e.target.value })}
              />
              <Input
                placeholder="Allergens (e.g. NUTS)"
                value={foodForm.allergens}
                onChange={(e) => setFoodForm({ ...foodForm, allergens: e.target.value })}
              />
            </div>
            <div className="flex items-center justify-between text-xs">
              <label className="flex items-center gap-2">
                <Switch
                  checked={foodForm.vegetarian}
                  onCheckedChange={(v) => setFoodForm({ ...foodForm, vegetarian: v })}
                />
                Vegetarian
              </label>
              <label className="flex items-center gap-2">
                <Switch
                  checked={foodForm.available}
                  onCheckedChange={(v) => setFoodForm({ ...foodForm, available: v })}
                />
                Available
              </label>
            </div>
            <div className="flex gap-2">
              <Button type="submit" className="flex-1" disabled={saveFoodMutation.isPending}>
                <Plus className="mr-1 h-4 w-4" />
                {editingFoodId ? "Save Changes" : "Add Dish"}
              </Button>
              {editingFoodId && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setEditingFoodId(null);
                    setFoodForm({
                      name: "",
                      price: "",
                      description: "",
                      categoryId: "",
                      imageUrl: "",
                      vegetarian: true,
                      available: true,
                      dietaryTags: "",
                      allergens: "",
                    });
                  }}
                >
                  Cancel
                </Button>
              )}
            </div>
          </form>

          <div className="grid gap-4 sm:grid-cols-2">
            {myFoods.map((f) => (
              <div key={f.id} className="rounded-2xl border bg-card p-4 flex flex-col justify-between gap-3">
                <div className="flex items-start gap-3">
                  {f.image_url && (
                    <img src={f.image_url} alt={f.name} className="h-16 w-16 rounded-xl object-cover border" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-semibold text-sm">{f.name}</h3>
                      <span className="font-bold text-primary text-sm">{inr(f.price)}</span>
                    </div>
                    <p className="text-xs text-muted-foreground line-clamp-2">{f.description}</p>
                  </div>
                </div>
                <div className="flex items-center justify-between border-t pt-3">
                  <label className="flex items-center gap-2 text-xs">
                    <Switch
                      checked={f.available}
                      onCheckedChange={async (v) => {
                        const { error } = await backend.vendor.updateFood(f.id, { available: v });
                        if (error) {
                          toast.error(errMsg(error));
                          return;
                        }
                        await qc.invalidateQueries({ queryKey: ["vendor-foods"] });
                      }}
                    />
                    {f.available ? "Available" : "Sold out"}
                  </label>
                  <div className="flex gap-1">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setEditingFoodId(f.id);
                        setFoodForm({
                          name: f.name,
                          price: String(f.price),
                          description: f.description || "",
                          categoryId: f.category_id || "",
                          imageUrl: f.image_url || "",
                          vegetarian: f.vegetarian,
                          available: f.available,
                          dietaryTags: f.dietary_tags || "",
                          allergens: f.allergens || "",
                        });
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-destructive"
                      onClick={() => deleteFoodMutation.mutate(f.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "SPECIALS" && (
        <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
          <form onSubmit={(e) => addSpecialMutation.mutate(e)} className="h-fit rounded-2xl border bg-card p-5 space-y-3">
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <Flame className="h-5 w-5 text-orange-500" /> Publish Today's Special
            </h2>
            <select
              value={specialForm.foodItemId}
              onChange={(e) => {
                const f = myFoods.find((x) => x.id === e.target.value);
                setSpecialForm({
                  ...specialForm,
                  foodItemId: e.target.value,
                  dishName: f ? f.name : specialForm.dishName,
                  description: f ? f.description : specialForm.description,
                  specialPrice: f ? String(f.price) : specialForm.specialPrice,
                  imageUrl: f?.image_url || specialForm.imageUrl,
                });
              }}
              className="h-9 w-full rounded-md border border-input bg-background px-2 text-xs"
            >
              <option value="">-- Optional: Link to menu dish --</option>
              {myFoods.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({inr(f.price)})
                </option>
              ))}
            </select>
            <Input
              required
              placeholder="Special dish name"
              value={specialForm.dishName}
              onChange={(e) => setSpecialForm({ ...specialForm, dishName: e.target.value })}
            />
            <div className="grid grid-cols-2 gap-2">
              <Input
                required
                type="number"
                placeholder="Special Price (₹)"
                value={specialForm.specialPrice}
                onChange={(e) => setSpecialForm({ ...specialForm, specialPrice: e.target.value })}
              />
              <Input
                required
                type="number"
                placeholder="Portions"
                value={specialForm.availablePortions}
                onChange={(e) => setSpecialForm({ ...specialForm, availablePortions: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Input
                placeholder="Start (e.g. 11:30)"
                value={specialForm.startTime}
                onChange={(e) => setSpecialForm({ ...specialForm, startTime: e.target.value })}
              />
              <Input
                placeholder="End (e.g. 15:00)"
                value={specialForm.endTime}
                onChange={(e) => setSpecialForm({ ...specialForm, endTime: e.target.value })}
              />
            </div>
            <Textarea
              rows={2}
              placeholder="Description"
              value={specialForm.description}
              onChange={(e) => setSpecialForm({ ...specialForm, description: e.target.value })}
            />
            <Button type="submit" className="w-full" disabled={addSpecialMutation.isPending}>
              Publish for Today
            </Button>
          </form>

          <div className="space-y-3">
            {mySpecials.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-4">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-semibold">{s.dishName}</p>
                    <Badge variant={s.isSoldOut ? "destructive" : "success"}>
                      {s.isSoldOut ? "Sold Out" : `${s.remainingPortions} left`}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Date: {s.specialDate} · {inr(s.specialPrice)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      backend.vendor
                        .updateSpecial(s.id, { availablePortions: 0, available: false })
                        .then(() => qc.invalidateQueries({ queryKey: ["vendor-specials"] }))
                    }
                  >
                    Mark Sold Out
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "DEALS" && (
        <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
          <form onSubmit={(e) => addDealMutation.mutate(e)} className="h-fit rounded-2xl border bg-card p-5 space-y-3">
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <Sparkles className="h-5 w-5 text-primary" /> Post Last-Minute Deal
            </h2>
            <Input
              required
              placeholder="Deal title"
              value={dealForm.title}
              onChange={(e) => setDealForm({ ...dealForm, title: e.target.value })}
            />
            <div className="grid grid-cols-2 gap-2">
              <Input
                required
                type="number"
                placeholder="Original ₹"
                value={dealForm.originalPrice}
                onChange={(e) => setDealForm({ ...dealForm, originalPrice: e.target.value })}
              />
              <Input
                required
                type="number"
                placeholder="Offer ₹"
                value={dealForm.discountedPrice}
                onChange={(e) => setDealForm({ ...dealForm, discountedPrice: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Input
                type="number"
                placeholder="Portions"
                value={dealForm.remainingPortions}
                onChange={(e) => setDealForm({ ...dealForm, remainingPortions: e.target.value })}
              />
              <Input
                type="number"
                placeholder="Valid Hours"
                value={dealForm.hoursValid}
                onChange={(e) => setDealForm({ ...dealForm, hoursValid: e.target.value })}
              />
            </div>
            <Button type="submit" className="w-full" disabled={addDealMutation.isPending}>
              Publish Deal
            </Button>
          </form>

          <div className="space-y-3">
            {myDeals.map((d) => (
              <div key={d.id} className="flex items-center justify-between rounded-2xl border bg-card p-4">
                <div>
                  <p className="font-semibold">{d.title}</p>
                  <p className="text-xs text-muted-foreground">
                    {inr(d.discountedPrice)} (was {inr(d.originalPrice)}) · {d.remainingPortions} left
                  </p>
                </div>
                <Badge variant={d.active ? "success" : "secondary"}>{d.active ? "Active" : "Ended"}</Badge>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "ORDERS" && (
        <div className="space-y-4">
          {myOrders.length === 0 ? (
            <p className="rounded-2xl border border-dashed p-10 text-center text-sm text-muted-foreground">
              No incoming orders yet.
            </p>
          ) : (
            myOrders.map((o) => {
              const nextOptions = ALLOWED_TRANSITIONS[o.orderStatus] ?? [];
              return (
                <div key={o.id} className="rounded-2xl border bg-card p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold">{o.orderNumber}</span>
                        <StatusBadge status={o.orderStatus} />
                        <StatusBadge status={o.paymentStatus} />
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {o.fulfillmentType} · {o.deliveryAddress} · {o.phone}
                        {o.pickupSlot ? ` · Slot: ${o.pickupSlot}` : ""}
                      </p>
                    </div>
                    <span className="text-lg font-bold">{inr(o.totalAmount)}</span>
                  </div>

                  <ul className="space-y-1 rounded-xl bg-muted/40 p-3 text-xs">
                    {(o.items ?? []).map((it) => (
                      <li key={it.id} className="flex justify-between">
                        <span>
                          {it.quantity} × {it.foodNameSnapshot}
                        </span>
                        <span>{inr(it.lineTotal)}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {nextOptions.length === 0 ? (
                        <Badge variant="secondary">Completed</Badge>
                      ) : (
                        nextOptions.map((st) => (
                          <Button
                            key={st}
                            size="sm"
                            variant={st === "CANCELLED" ? "destructive" : "default"}
                            disabled={updateOrderMutation.isPending}
                            onClick={() => updateOrderMutation.mutate({ id: o.id, body: { status: st } })}
                          >
                            {st === "CONFIRMED"
                              ? "Accept Order"
                              : st === "CANCELLED"
                              ? "Reject / Cancel"
                              : `Mark ${statusLabel(st)}`}
                          </Button>
                        ))
                      )}
                    </div>

                    {o.containerType === "REUSABLE_TIFFIN" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          updateOrderMutation.mutate({
                            id: o.id,
                            body: { containerReturned: !o.containerReturned },
                          })
                        }
                      >
                        <Recycle className="mr-1.5 h-3.5 w-3.5 text-emerald-600" />
                        {o.containerReturned ? "Tiffin Returned ✓" : "Mark Tiffin Returned"}
                      </Button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === "PROFILE" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateKitchenMutation.mutate(kitchenForm);
          }}
          className="max-w-xl rounded-2xl border bg-card p-6 space-y-4"
        >
          <h2 className="text-xl font-semibold">Edit Kitchen Profile</h2>
          <div className="space-y-1.5">
            <Label>Kitchen Name</Label>
            <Input
              value={kitchenForm.name}
              onChange={(e) => setKitchenForm({ ...kitchenForm, name: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Cuisine</Label>
              <Input
                value={kitchenForm.cuisine}
                onChange={(e) => setKitchenForm({ ...kitchenForm, cuisine: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Contact Number</Label>
              <Input
                value={kitchenForm.contactNumber}
                onChange={(e) => setKitchenForm({ ...kitchenForm, contactNumber: e.target.value })}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Address</Label>
            <Input
              value={kitchenForm.address}
              onChange={(e) => setKitchenForm({ ...kitchenForm, address: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Operating Hours</Label>
              <Input
                value={kitchenForm.operatingHours}
                onChange={(e) => setKitchenForm({ ...kitchenForm, operatingHours: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Service Area</Label>
              <Input
                value={kitchenForm.serviceArea}
                onChange={(e) => setKitchenForm({ ...kitchenForm, serviceArea: e.target.value })}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Description</Label>
            <Textarea
              rows={3}
              value={kitchenForm.description}
              onChange={(e) => setKitchenForm({ ...kitchenForm, description: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Kitchen Cover Image</Label>
            <div className="flex gap-2">
              <Input
                value={kitchenForm.imageUrl}
                onChange={(e) => setKitchenForm({ ...kitchenForm, imageUrl: e.target.value })}
              />
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs hover:bg-muted">
                <Upload className="h-3.5 w-3.5" />
                Upload
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) =>
                    handleFileUpload(e.target.files?.[0], (url) =>
                      setKitchenForm((p) => ({ ...p, imageUrl: resolveMediaUrl(url) || url }))
                    )
                  }
                />
              </label>
            </div>
          </div>
          <Button type="submit" disabled={updateKitchenMutation.isPending}>
            Save Kitchen Profile
          </Button>
        </form>
      )}
    </div>
  );
}