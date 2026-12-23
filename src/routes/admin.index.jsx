import { pageMetadata } from "@/lib/page-metadata";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Bell,
  Check,
  ChefHat,
  Coins,
  Layers,
  PackageCheck,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Store,
  Tag,
  Trash2,
  TrendingUp,
  Upload,
  Users,
  UtensilsCrossed,
  Wallet,
  X,
} from "lucide-react";
import { backend, uploadImageFile } from "@/lib/backend/adapter";
import { errMsg } from "@/lib/api";
import { inr } from "@/lib/orders";
import { Guard } from "@/components/Guard";
import { StatusBadge } from "@/components/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

const VALID_SECTIONS = [
  "OVERVIEW",
  "VENDORS",
  "FOODS",
  "USERS",
  "ORDERS",
  "SPECIALS_DEALS",
  "COUPONS_LOYALTY",
  "MONITOR",
];

const ORDER_STATUSES = [
  "PLACED",
  "CONFIRMED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
];

export const Route = createFileRoute("/admin/")({
  validateSearch: (search) => {
    const raw = String(search?.section ?? "").toUpperCase().trim();
    const mapped = raw === "DEALS_STOCK" ? "SPECIALS_DEALS" : raw;
    return {
      section: VALID_SECTIONS.includes(mapped) ? mapped : undefined,
    };
  },
  head: () =>
    pageMetadata(
      "Admin Console — Tiffin & Co.",
      "Manage users, vendors, home chefs, menus, orders, coupons, and loyalty rules."
    ),
  component: () => (
    <Guard admin>
      <AdminDashboard />
    </Guard>
  ),
});

function AdminDashboard() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { section: searchSection } = Route.useSearch();
  const [section, setSection] = useState(
    searchSection && VALID_SECTIONS.includes(searchSection) ? searchSection : "OVERVIEW"
  );

  useEffect(() => {
    if (searchSection && VALID_SECTIONS.includes(searchSection)) {
      setSection(searchSection);
    }
  }, [searchSection]);

  const changeSection = (next) => {
    setSection(next);
    navigate({
      to: "/admin",
      search: (prev) => ({ ...prev, section: next }),
      replace: true,
    });
  };

  // Queries
  const { data: stats } = useQuery({
    queryKey: ["admin", "stats"],
    queryFn: async () => (await backend.adminStats()).data,
    refetchInterval: 15000,
  });

  const { data: users = [] } = useQuery({
    queryKey: ["admin", "users"],
    queryFn: async () => (await backend.adminUsers()).data ?? [],
  });

  const { data: vendorApps = [] } = useQuery({
    queryKey: ["admin", "vendors"],
    queryFn: async () => (await backend.adminVendors()).data ?? [],
  });

  const { data: restaurants = [] } = useQuery({
    queryKey: ["admin", "restaurants"],
    queryFn: async () => (await backend.adminRestaurants()).data ?? [],
  });

  const { data: categories = [] } = useQuery({
    queryKey: ["admin", "categories"],
    queryFn: async () => (await backend.adminCategories()).data ?? [],
  });

  const { data: foods = [] } = useQuery({
    queryKey: ["admin", "foods"],
    queryFn: async () => (await backend.adminFoods()).data ?? [],
  });

  const { data: orders = [] } = useQuery({
    queryKey: ["admin", "orders"],
    queryFn: async () => (await backend.adminOrders()).data ?? [],
    refetchInterval: 10000,
  });

  const { data: specials = [] } = useQuery({
    queryKey: ["admin", "specials"],
    queryFn: async () => (await backend.adminSpecials()).data ?? [],
  });

  const { data: deals = [] } = useQuery({
    queryKey: ["admin", "deals"],
    queryFn: async () => (await backend.adminDeals()).data ?? [],
  });

  const { data: coupons = [] } = useQuery({
    queryKey: ["admin", "coupons"],
    queryFn: async () => (await backend.adminCoupons()).data ?? [],
  });

  const { data: loyaltyCfg } = useQuery({
    queryKey: ["admin", "loyalty-config"],
    queryFn: async () => (await backend.adminLoyaltyConfig()).data,
  });

  const { data: walletTxs = [] } = useQuery({
    queryKey: ["admin", "wallet-txs"],
    enabled: section === "MONITOR",
    queryFn: async () => (await backend.adminWalletTransactions()).data ?? [],
  });

  const { data: groupOrders = [] } = useQuery({
    queryKey: ["admin", "group-orders"],
    enabled: section === "MONITOR",
    queryFn: async () => (await backend.adminGroupOrders()).data ?? [],
  });

  // Local Form States
  const [profitMarginPct, setProfitMarginPct] = useState(25);
  const [foodSearch, setFoodSearch] = useState("");
  const [vendorFilter, setVendorFilter] = useState("ALL");
  const [editingFoodId, setEditingFoodId] = useState(null);
  const [foodForm, setFoodForm] = useState({
    name: "",
    price: "",
    description: "",
    categoryId: "",
    restaurantId: "",
    imageUrl: "",
    vegetarian: true,
    available: true,
  });

  const [catForm, setCatForm] = useState({ id: null, name: "", description: "" });

  const [quickVendor, setQuickVendor] = useState({
    businessName: "",
    businessType: "RESTAURANT",
    businessAddress: "",
    contactNumber: "",
    description: "",
  });

  const [specialForm, setSpecialForm] = useState({
    restaurantId: "",
    dishName: "",
    specialPrice: "",
    availablePortions: "20",
    description: "",
  });

  const [dealForm, setDealForm] = useState({
    restaurantId: "",
    title: "",
    originalPrice: "",
    discountedPrice: "",
    remainingPortions: "5",
    hoursValid: "3",
  });

  const [couponForm, setCouponForm] = useState({
    code: "",
    description: "",
    discountType: "PERCENTAGE",
    discountValue: "20",
    minOrderAmount: "149",
    maxDiscountAmount: "100",
    usageLimit: "100",
    perUserLimit: "1",
    validUntil: "",
  });

  const [cfgForm, setCfgForm] = useState({
    pointsPerGameScoreDivisor: "10",
    maxCoinsPerGameRound: "100",
    coinsPerRupee: "10",
    maxRedemptionPercent: "50",
    minOrderForRedemption: "99",
    minCoinsToRedeem: "10",
    refundCoinsOnCancel: true,
  });

  useEffect(() => {
    if (loyaltyCfg) {
      setCfgForm({
        pointsPerGameScoreDivisor: String(loyaltyCfg.pointsPerGameScoreDivisor ?? 10),
        maxCoinsPerGameRound: String(loyaltyCfg.maxCoinsPerGameRound ?? 100),
        coinsPerRupee: String(loyaltyCfg.coinsPerRupee ?? 10),
        maxRedemptionPercent: String(loyaltyCfg.maxRedemptionPercent ?? 50),
        minOrderForRedemption: String(loyaltyCfg.minOrderForRedemption ?? 99),
        minCoinsToRedeem: String(loyaltyCfg.minCoinsToRedeem ?? 10),
        refundCoinsOnCancel: Boolean(loyaltyCfg.refundCoinsOnCancel ?? true),
      });
    }
  }, [loyaltyCfg]);

  // Mutations
  const reviewVendorMut = useMutation({
    mutationFn: async ({ id, status, remarks }) => {
      const { error } = await backend.adminReviewVendor(id, status, remarks);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin"] });
      qc.invalidateQueries({ queryKey: ["restaurants"] });
      toast.success("Vendor application updated");
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  const quickCreateVendorMut = useMutation({
    mutationFn: async (e) => {
      e.preventDefault();
      if (!quickVendor.businessName.trim()) throw new Error("Enter kitchen name");
      const { error } = await backend.adminQuickCreateVendor(quickVendor);
      if (error) throw error;
    },
    onSuccess: () => {
      setQuickVendor({
        businessName: "",
        businessType: "RESTAURANT",
        businessAddress: "",
        contactNumber: "",
        description: "",
      });
      qc.invalidateQueries({ queryKey: ["admin"] });
      toast.success("Kitchen created & approved!");
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  const saveFoodMut = useMutation({
    mutationFn: async (e) => {
      e.preventDefault();
      const row = {
        name: foodForm.name.trim(),
        price: Number(foodForm.price),
        description: foodForm.description.trim(),
        category_id: foodForm.categoryId || null,
        restaurant_id: foodForm.restaurantId || null,
        image_url: foodForm.imageUrl.trim() || null,
        vegetarian: foodForm.vegetarian,
        available: foodForm.available,
      };
      const { error } = await backend.saveFood(row, editingFoodId);
      if (error) throw error;
    },
    onSuccess: () => {
      setEditingFoodId(null);
      setFoodForm({
        name: "",
        price: "",
        description: "",
        categoryId: "",
        restaurantId: "",
        imageUrl: "",
        vegetarian: true,
        available: true,
      });
      qc.invalidateQueries({ queryKey: ["admin", "foods"] });
      toast.success(editingFoodId ? "Dish updated" : "Dish added");
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  const saveCatMut = useMutation({
    mutationFn: async (e) => {
      e.preventDefault();
      const { error } = await backend.adminSaveCategory(
        { name: catForm.name.trim(), description: catForm.description.trim() },
        catForm.id
      );
      if (error) throw error;
    },
    onSuccess: () => {
      setCatForm({ id: null, name: "", description: "" });
      qc.invalidateQueries({ queryKey: ["admin", "categories"] });
      toast.success("Category saved");
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  const createSpecialMut = useMutation({
    mutationFn: async (e) => {
      e.preventDefault();
      const { error } = await backend.adminCreateSpecial({
        ...specialForm,
        specialPrice: Number(specialForm.specialPrice),
        availablePortions: Number(specialForm.availablePortions),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setSpecialForm({ restaurantId: "", dishName: "", specialPrice: "", availablePortions: "20", description: "" });
      qc.invalidateQueries({ queryKey: ["admin", "specials"] });
      toast.success("Today's Special added!");
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  const createDealMut = useMutation({
    mutationFn: async (e) => {
      e.preventDefault();
      const { error } = await backend.adminCreateDeal({
        ...dealForm,
        originalPrice: Number(dealForm.originalPrice),
        discountedPrice: Number(dealForm.discountedPrice),
        remainingPortions: Number(dealForm.remainingPortions),
        hoursValid: Number(dealForm.hoursValid),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setDealForm({ restaurantId: "", title: "", originalPrice: "", discountedPrice: "", remainingPortions: "5", hoursValid: "3" });
      qc.invalidateQueries({ queryKey: ["admin", "deals"] });
      toast.success("Deal published!");
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  const createCouponMut = useMutation({
    mutationFn: async (e) => {
      e.preventDefault();
      const { error } = await backend.adminCreateCoupon({
        ...couponForm,
        discountValue: Number(couponForm.discountValue),
        minOrderAmount: Number(couponForm.minOrderAmount || 0),
        maxDiscountAmount: couponForm.maxDiscountAmount ? Number(couponForm.maxDiscountAmount) : null,
        usageLimit: couponForm.usageLimit ? Number(couponForm.usageLimit) : null,
        perUserLimit: couponForm.perUserLimit ? Number(couponForm.perUserLimit) : 1,
        validUntil: couponForm.validUntil || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setCouponForm({
        code: "",
        description: "",
        discountType: "PERCENTAGE",
        discountValue: "20",
        minOrderAmount: "149",
        maxDiscountAmount: "100",
        usageLimit: "100",
        perUserLimit: "1",
        validUntil: "",
      });
      qc.invalidateQueries({ queryKey: ["admin", "coupons"] });
      toast.success("Coupon created!");
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  const saveLoyaltyCfgMut = useMutation({
    mutationFn: async (e) => {
      e.preventDefault();
      const { error } = await backend.adminUpdateLoyaltyConfig({
        pointsPerGameScoreDivisor: Number(cfgForm.pointsPerGameScoreDivisor),
        maxCoinsPerGameRound: Number(cfgForm.maxCoinsPerGameRound),
        coinsPerRupee: Number(cfgForm.coinsPerRupee),
        maxRedemptionPercent: Number(cfgForm.maxRedemptionPercent),
        minOrderForRedemption: Number(cfgForm.minOrderForRedemption),
        minCoinsToRedeem: Number(cfgForm.minCoinsToRedeem),
        refundCoinsOnCancel: cfgForm.refundCoinsOnCancel,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "loyalty-config"] });
      toast.success("Loyalty & game reward rules updated!");
    },
    onError: (e) => toast.error(errMsg(e)),
  });

  const totalSales = Number(stats?.totalRevenue ?? 0);
  const estimatedProfit = Math.round((totalSales * Number(profitMarginPct || 0)) / 100);
  const pendingAppsCount = vendorApps.filter((v) => v.applicationStatus === "PENDING").length;

  const filteredFoods = foods.filter((f) => {
    const matchesSearch =
      !foodSearch.trim() ||
      (f.name || "").toLowerCase().includes(foodSearch.toLowerCase()) ||
      (f.restaurant_name || "").toLowerCase().includes(foodSearch.toLowerCase());
    const matchesVendor =
      vendorFilter === "ALL" || String(f.restaurant_id) === String(vendorFilter);
    return matchesSearch && matchesVendor;
  });

  const NAV_TABS = [
    { id: "OVERVIEW", label: "Overview", icon: TrendingUp },
    { id: "VENDORS", label: `Vendors & Home Chefs${pendingAppsCount ? ` (${pendingAppsCount})` : ""}`, icon: ChefHat },
    { id: "FOODS", label: "Foods & Categories", icon: UtensilsCrossed },
    { id: "USERS", label: "Users", icon: Users },
    { id: "ORDERS", label: "Orders", icon: PackageCheck },
    { id: "SPECIALS_DEALS", label: "Specials & Deals", icon: Sparkles },
    { id: "COUPONS_LOYALTY", label: "Coupons & Loyalty", icon: Tag },
    { id: "MONITOR", label: "Wallet & Groups", icon: Wallet },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-2xl border bg-gradient-to-r from-amber-500/10 via-card to-orange-500/5 p-5 shadow-xs">
        <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
          Operations &amp; Governance
        </span>
        <h1 className="font-display text-3xl font-bold mt-0.5">Tiffin &amp; Co. Admin Console</h1>
        <div className="mt-4 flex flex-wrap gap-2">
          {NAV_TABS.map((t) => {
            const Icon = t.icon;
            return (
              <Button
                key={t.id}
                size="sm"
                variant={section === t.id ? "default" : "outline"}
                className="rounded-xl text-xs"
                onClick={() => changeSection(t.id)}
              >
                <Icon className="mr-1.5 h-3.5 w-3.5" />
                {t.label}
              </Button>
            );
          })}
        </div>
      </div>

      {/* OVERVIEW */}
      {section === "OVERVIEW" && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="rounded-2xl border bg-card p-5">
              <p className="text-xs text-muted-foreground">Total Revenue</p>
              <p className="mt-1 text-2xl font-bold">{inr(totalSales)}</p>
            </div>
            <div className="rounded-2xl border bg-card p-5">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Est. Profit ({profitMarginPct}%)</span>
                <Input
                  type="number"
                  min="0"
                  max="100"
                  value={profitMarginPct}
                  onChange={(e) => setProfitMarginPct(e.target.value)}
                  className="h-6 w-14 px-1.5 text-xs"
                />
              </div>
              <p className="mt-1 text-2xl font-bold text-emerald-600">{inr(estimatedProfit)}</p>
            </div>
            <div className="rounded-2xl border bg-card p-5">
              <p className="text-xs text-muted-foreground">Orders</p>
              <p className="mt-1 text-2xl font-bold">{stats?.totalOrders ?? orders.length}</p>
              <p className="text-xs text-muted-foreground">{stats?.activeOrders ?? 0} active</p>
            </div>
            <div className="rounded-2xl border bg-card p-5">
              <p className="text-xs text-muted-foreground">Kitchens &amp; Pending Apps</p>
              <p className="mt-1 text-2xl font-bold">{stats?.totalRestaurants ?? restaurants.length}</p>
              <p className="text-xs text-amber-600 font-semibold">{pendingAppsCount} pending review</p>
            </div>
            <div className="rounded-2xl border bg-card p-5">
              <p className="text-xs text-muted-foreground">Users &amp; Menu Items</p>
              <p className="mt-1 text-2xl font-bold">{stats?.totalUsers ?? users.length} users</p>
              <p className="text-xs text-muted-foreground">{stats?.totalFoods ?? foods.length} dishes</p>
            </div>
          </div>

          <div className="rounded-2xl border bg-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold">Recent Orders</h2>
              <Button size="sm" variant="ghost" onClick={() => changeSection("ORDERS")}>
                Manage all orders →
              </Button>
            </div>
            <div className="divide-y">
              {orders.slice(0, 6).map((o) => (
                <Link
                  key={o.id}
                  to="/admin/orders/$orderId"
                  params={{ orderId: o.id }}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 hover:bg-muted/30 px-2 rounded-lg"
                >
                  <div>
                    <span className="font-semibold">{o.order_number}</span>
                    <span className="ml-2 text-xs text-muted-foreground">
                      {o.restaurant_name || "Kitchen"}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={o.payment_status} />
                    <StatusBadge status={o.order_status} />
                    <span className="font-bold">{inr(o.total_amount)}</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* VENDORS & HOME CHEFS */}
      {section === "VENDORS" && (
        <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
          <div className="space-y-6">
            <div className="rounded-2xl border bg-card p-5 space-y-3">
              <h2 className="text-xl font-semibold">Vendor &amp; Home Chef Applications</h2>
              <div className="divide-y">
                {vendorApps.map((v) => (
                  <div key={v.id} className="py-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{v.businessName}</span>
                        <Badge variant="outline">{v.businessType}</Badge>
                        <Badge
                          variant={
                            v.applicationStatus === "APPROVED"
                              ? "success"
                              : v.applicationStatus === "REJECTED"
                              ? "destructive"
                              : "secondary"
                          }
                        >
                          {v.applicationStatus}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {v.businessAddress} · {v.contactNumber}
                      </p>
                      {v.specialties && <p className="text-xs text-muted-foreground">Specialties: {v.specialties}</p>}
                    </div>
                    <div className="flex gap-2">
                      {v.applicationStatus !== "APPROVED" && (
                        <Button
                          size="sm"
                          onClick={() =>
                            reviewVendorMut.mutate({
                              id: v.id,
                              status: "APPROVED",
                              remarks: "Approved by admin",
                            })
                          }
                        >
                          <Check className="mr-1 h-3.5 w-3.5" /> Approve
                        </Button>
                      )}
                      {v.applicationStatus !== "REJECTED" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            const remarks = window.prompt("Optional rejection reason:", v.adminRemarks || "") ?? "";
                            reviewVendorMut.mutate({
                              id: v.id,
                              status: "REJECTED",
                              remarks,
                            });
                          }}
                        >
                          <X className="mr-1 h-3.5 w-3.5 text-destructive" /> Reject
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border bg-card p-5 space-y-3">
              <h2 className="text-xl font-semibold">All Restaurants &amp; Kitchens ({restaurants.length})</h2>
              <div className="divide-y max-h-96 overflow-y-auto">
                {restaurants.map((r) => (
                  <div key={r.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold text-sm">{r.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {r.vendor_type} · {r.address}
                      </p>
                    </div>
                    <label className="flex items-center gap-2 text-xs font-medium">
                      <Switch
                        checked={r.active}
                        onCheckedChange={() =>
                          backend.adminToggleRestaurantActive(r.id).then(() =>
                            qc.invalidateQueries({ queryKey: ["admin", "restaurants"] })
                          )
                        }
                      />
                      {r.active ? "Open" : "Inactive"}
                    </label>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <form onSubmit={(e) => quickCreateVendorMut.mutate(e)} className="h-fit rounded-2xl border bg-card p-5 space-y-3">
            <h2 className="text-lg font-semibold">Quick-Create Approved Kitchen</h2>
            <Input
              required
              placeholder="Kitchen / Home Chef Name"
              value={quickVendor.businessName}
              onChange={(e) => setQuickVendor({ ...quickVendor, businessName: e.target.value })}
            />
            <select
              value={quickVendor.businessType}
              onChange={(e) => setQuickVendor({ ...quickVendor, businessType: e.target.value })}
              className="h-9 w-full rounded-md border border-input bg-background px-2 text-xs"
            >
              <option value="RESTAURANT">Small Restaurant</option>
              <option value="TIFFIN_CENTRE">Tiffin Centre</option>
              <option value="HOME_CHEF">Home Chef</option>
            </select>
            <Input
              placeholder="Phone"
              value={quickVendor.contactNumber}
              onChange={(e) => setQuickVendor({ ...quickVendor, contactNumber: e.target.value })}
            />
            <Input
              placeholder="Address"
              value={quickVendor.businessAddress}
              onChange={(e) => setQuickVendor({ ...quickVendor, businessAddress: e.target.value })}
            />
            <Input
              placeholder="Description / Specialties"
              value={quickVendor.description}
              onChange={(e) => setQuickVendor({ ...quickVendor, description: e.target.value })}
            />
            <Button type="submit" className="w-full" disabled={quickCreateVendorMut.isPending}>
              <Plus className="mr-1 h-4 w-4" /> Create Kitchen
            </Button>
          </form>
        </div>
      )}

      {/* FOODS & CATEGORIES */}
      {section === "FOODS" && (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
            <div className="space-y-6">
              <form onSubmit={(e) => saveFoodMut.mutate(e)} className="rounded-2xl border bg-card p-5 space-y-3">
                <h2 className="text-lg font-semibold">{editingFoodId ? "Edit Dish" : "Add Dish"}</h2>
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
                <select
                  value={foodForm.restaurantId}
                  onChange={(e) => setFoodForm({ ...foodForm, restaurantId: e.target.value })}
                  className="h-9 w-full rounded-md border border-input bg-background px-2 text-xs"
                >
                  <option value="">-- Kitchen / Home Chef --</option>
                  {restaurants.filter((r) => r.approved).map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
                <div className="flex gap-2">
                  <Input
                    placeholder="Image URL or upload"
                    value={foodForm.imageUrl}
                    onChange={(e) => setFoodForm({ ...foodForm, imageUrl: e.target.value })}
                  />
                  <label className="inline-flex cursor-pointer items-center rounded-md border px-2.5 hover:bg-muted">
                    <Upload className="h-3.5 w-3.5" />
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          const url = await uploadImageFile(file);
                          setFoodForm((p) => ({ ...p, imageUrl: url }));
                          toast.success("Uploaded");
                        } catch (err) {
                          toast.error(errMsg(err));
                        }
                      }}
                    />
                  </label>
                </div>
                <Input
                  placeholder="Description"
                  value={foodForm.description}
                  onChange={(e) => setFoodForm({ ...foodForm, description: e.target.value })}
                />
                <div className="flex justify-between text-xs">
                  <label className="flex items-center gap-2">
                    <Switch
                      checked={foodForm.vegetarian}
                      onCheckedChange={(v) => setFoodForm({ ...foodForm, vegetarian: v })}
                    />
                    Veg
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
                  <Button type="submit" className="flex-1" disabled={saveFoodMut.isPending}>
                    {editingFoodId ? "Save Changes" : "Add Dish"}
                  </Button>
                  {editingFoodId && (
                    <Button type="button" variant="ghost" onClick={() => setEditingFoodId(null)}>
                      Cancel
                    </Button>
                  )}
                </div>
              </form>

              {/* Category Manager */}
              <div className="rounded-2xl border bg-card p-5 space-y-3">
                <h2 className="text-lg font-semibold">Categories ({categories.length})</h2>
                <form onSubmit={(e) => saveCatMut.mutate(e)} className="flex gap-2">
                  <Input
                    placeholder="Category name"
                    value={catForm.name}
                    onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
                  />
                  <Button type="submit" size="sm">
                    {catForm.id ? "Save" : "Add"}
                  </Button>
                </form>
                <div className="divide-y">
                  {categories.map((c) => (
                    <div key={c.id} className="flex items-center justify-between py-2 text-xs">
                      <span className="font-medium">{c.name}</span>
                      <div className="flex items-center gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setCatForm({ id: c.id, name: c.name, description: c.description || "" })}
                        >
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-destructive"
                          onClick={() =>
                            backend.adminDeleteCategory(c.id).then(({ error }) => {
                              if (error) toast.error(errMsg(error));
                              else qc.invalidateQueries({ queryKey: ["admin", "categories"] });
                            })
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Search dishes…"
                    value={foodSearch}
                    onChange={(e) => setFoodSearch(e.target.value)}
                    className="pl-9"
                  />
                </div>
                <select
                  value={vendorFilter}
                  onChange={(e) => setVendorFilter(e.target.value)}
                  className="h-10 rounded-md border border-input bg-background px-3 text-xs font-medium"
                >
                  <option value="ALL">All Kitchens</option>
                  {restaurants.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {filteredFoods.map((f) => (
                  <div key={f.id} className="rounded-2xl border bg-card p-4 space-y-3">
                    <div className="flex items-start gap-3">
                      {f.image_url && (
                        <img src={f.image_url} alt={f.name} className="h-14 w-14 rounded-xl object-cover border" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-sm">{f.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {inr(f.price)} · {f.restaurant_name || "Unassigned"}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between border-t pt-2.5">
                      <Switch
                        checked={f.available}
                        onCheckedChange={(v) =>
                          backend.setFoodAvailable(f.id, v).then(() =>
                            qc.invalidateQueries({ queryKey: ["admin", "foods"] })
                          )
                        }
                      />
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
                              restaurantId: f.restaurant_id || "",
                              imageUrl: f.image_url || "",
                              vegetarian: f.vegetarian,
                              available: f.available,
                            });
                          }}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-destructive"
                          onClick={() =>
                            backend.deleteFood(f.id).then(() =>
                              qc.invalidateQueries({ queryKey: ["admin", "foods"] })
                            )
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* USERS */}
      {section === "USERS" && (
        <div className="rounded-2xl border bg-card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted text-left">
              <tr>
                <th className="p-3">User</th>
                <th className="p-3">Role</th>
                <th className="p-3">Coins</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-t">
                  <td className="p-3">
                    <p className="font-semibold">{u.full_name}</p>
                    <p className="text-xs text-muted-foreground">{u.email}</p>
                  </td>
                  <td className="p-3">
                    <Badge variant="outline">{u.account_type}</Badge>
                  </td>
                  <td className="p-3">{u.coin_balance ?? 0}</td>
                  <td className="p-3">
                    <Badge variant={u.approved ? "success" : "secondary"}>
                      {u.approved ? "Approved" : "Suspended"}
                    </Badge>
                  </td>
                  <td className="p-3 text-right space-x-2">
                    {!u.isAdmin && (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            backend.adminToggleUserApproval(u.id).then(({ error }) => {
                              if (error) toast.error(errMsg(error));
                              else qc.invalidateQueries({ queryKey: ["admin", "users"] });
                            })
                          }
                        >
                          {u.approved ? "Revoke" : "Approve"}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-destructive"
                          onClick={() =>
                            confirm(`Delete ${u.email}?`) &&
                            backend.adminDeleteUser(u.id).then(({ error }) => {
                              if (error) toast.error(errMsg(error));
                              else {
                                toast.success("User deleted");
                                qc.invalidateQueries({ queryKey: ["admin", "users"] });
                              }
                            })
                          }
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ORDERS */}
      {section === "ORDERS" && (
        <div className="rounded-2xl border bg-card divide-y">
          {orders.map((o) => (
            <div key={o.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
              <div>
                <Link to="/admin/orders/$orderId" params={{ orderId: o.id }} className="font-bold text-primary">
                  {o.order_number}
                </Link>
                <p className="text-xs text-muted-foreground">
                  {o.restaurant_name || "Kitchen"} · {o.delivery_address} · {inr(o.total_amount)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={o.payment_status} />
                <select
                  value={o.order_status}
                  onChange={(e) =>
                    backend.adminSetStatus(o.id, e.target.value).then(({ error }) => {
                      if (error) toast.error(errMsg(error));
                      else {
                        toast.success("Status updated");
                        qc.invalidateQueries({ queryKey: ["admin", "orders"] });
                      }
                    })
                  }
                  className="h-9 rounded-lg border border-input bg-background px-2.5 text-xs font-medium"
                >
                  {ORDER_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* SPECIALS & DEALS */}
      {section === "SPECIALS_DEALS" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4">
            <form onSubmit={(e) => createSpecialMut.mutate(e)} className="rounded-2xl border bg-card p-5 space-y-3">
              <h2 className="text-lg font-semibold">Add Today&apos;s Special</h2>
              <select
                value={specialForm.restaurantId}
                onChange={(e) => setSpecialForm({ ...specialForm, restaurantId: e.target.value })}
                className="h-9 w-full rounded-md border border-input bg-background px-2 text-xs"
              >
                <option value="">-- Kitchen --</option>
                {restaurants.filter((r) => r.approved).map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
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
                  type="number"
                  placeholder="Portions"
                  value={specialForm.availablePortions}
                  onChange={(e) => setSpecialForm({ ...specialForm, availablePortions: e.target.value })}
                />
              </div>
              <Button type="submit" className="w-full" disabled={createSpecialMut.isPending}>
                Publish Today&apos;s Special
              </Button>
            </form>

            <div className="rounded-2xl border bg-card p-5 divide-y max-h-80 overflow-y-auto">
              {specials.map((s) => (
                <div key={s.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-semibold">{s.dishName}</p>
                    <p className="text-muted-foreground">
                      {s.specialDate} · {s.restaurantName} · {inr(s.specialPrice)}
                    </p>
                  </div>
                  <Badge variant={s.isSoldOut ? "destructive" : "secondary"}>
                    {s.remainingPortions} left
                  </Badge>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <form onSubmit={(e) => createDealMut.mutate(e)} className="rounded-2xl border bg-card p-5 space-y-3">
              <h2 className="text-lg font-semibold">Post Last-Minute Deal</h2>
              <select
                value={dealForm.restaurantId}
                onChange={(e) => setDealForm({ ...dealForm, restaurantId: e.target.value })}
                className="h-9 w-full rounded-md border border-input bg-background px-2 text-xs"
              >
                <option value="">-- Kitchen --</option>
                {restaurants.filter((r) => r.approved).map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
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
              <Button type="submit" className="w-full" disabled={createDealMut.isPending}>
                Publish Deal
              </Button>
            </form>

            <div className="rounded-2xl border bg-card p-5 divide-y max-h-80 overflow-y-auto">
              {deals.map((d) => (
                <div key={d.id} className="py-2.5 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-semibold">{d.title}</p>
                    <p className="text-muted-foreground">
                      {inr(d.discountedPrice)} (was {inr(d.originalPrice)}) · {d.remainingPortions} left
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      backend
                        .adminUpdateDeal(d.id, { remainingPortions: Math.max(0, d.remainingPortions - 1) })
                        .then(() => qc.invalidateQueries({ queryKey: ["admin", "deals"] }))
                    }
                  >
                    -1
                  </Button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* COUPONS & LOYALTY CONFIG */}
      {section === "COUPONS_LOYALTY" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4">
            <form onSubmit={(e) => createCouponMut.mutate(e)} className="rounded-2xl border bg-card p-5 space-y-3">
              <h2 className="flex items-center gap-2 text-lg font-semibold">
                <Tag className="h-5 w-5 text-primary" /> Create Promotion Coupon
              </h2>
              <div className="grid grid-cols-2 gap-2">
                <Input
                  required
                  placeholder="CODE (e.g. TIFFIN20)"
                  value={couponForm.code}
                  onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value.toUpperCase() })}
                />
                <select
                  value={couponForm.discountType}
                  onChange={(e) => setCouponForm({ ...couponForm, discountType: e.target.value })}
                  className="h-9 rounded-md border border-input bg-background px-2 text-xs"
                >
                  <option value="PERCENTAGE">Percentage (%)</option>
                  <option value="FLAT">Flat Discount (₹)</option>
                </select>
              </div>
              <Input
                placeholder="Description"
                value={couponForm.description}
                onChange={(e) => setCouponForm({ ...couponForm, description: e.target.value })}
              />
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <Label className="text-[11px]">Discount Value</Label>
                  <Input
                    type="number"
                    value={couponForm.discountValue}
                    onChange={(e) => setCouponForm({ ...couponForm, discountValue: e.target.value })}
                  />
                </div>
                <div>
                  <Label className="text-[11px]">Min Order (₹)</Label>
                  <Input
                    type="number"
                    value={couponForm.minOrderAmount}
                    onChange={(e) => setCouponForm({ ...couponForm, minOrderAmount: e.target.value })}
                  />
                </div>
                <div>
                  <Label className="text-[11px]">Max Discount (₹)</Label>
                  <Input
                    type="number"
                    value={couponForm.maxDiscountAmount}
                    onChange={(e) => setCouponForm({ ...couponForm, maxDiscountAmount: e.target.value })}
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <Label className="text-[11px]">Total Uses Limit</Label>
                  <Input
                    type="number"
                    value={couponForm.usageLimit}
                    onChange={(e) => setCouponForm({ ...couponForm, usageLimit: e.target.value })}
                  />
                </div>
                <div>
                  <Label className="text-[11px]">Per User Limit</Label>
                  <Input
                    type="number"
                    value={couponForm.perUserLimit}
                    onChange={(e) => setCouponForm({ ...couponForm, perUserLimit: e.target.value })}
                  />
                </div>
                <div>
                  <Label className="text-[11px]">Valid Until</Label>
                  <Input
                    type="date"
                    value={couponForm.validUntil}
                    onChange={(e) => setCouponForm({ ...couponForm, validUntil: e.target.value })}
                  />
                </div>
              </div>
              <Button type="submit" className="w-full" disabled={createCouponMut.isPending}>
                Create Coupon
              </Button>
            </form>

            <div className="rounded-2xl border bg-card p-5 divide-y">
              {coupons.map((c) => (
                <div key={c.id} className="py-3 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-mono font-bold text-primary">{c.code}</span>
                    <span className="ml-2 font-medium">
                      {c.discountType === "PERCENTAGE" ? `${c.discountValue}% off` : `₹${c.discountValue} off`}
                    </span>
                    <p className="text-muted-foreground">
                      Min {inr(c.minOrderAmount)} · Used {c.usedCount}/{c.usageLimit ?? "∞"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={c.active}
                      onCheckedChange={(v) =>
                        backend.adminToggleCoupon(c.id, v).then(() =>
                          qc.invalidateQueries({ queryKey: ["admin", "coupons"] })
                        )
                      }
                    />
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-destructive"
                      onClick={() =>
                        backend.adminDeleteCoupon(c.id).then(() =>
                          qc.invalidateQueries({ queryKey: ["admin", "coupons"] })
                        )
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <form onSubmit={(e) => saveLoyaltyCfgMut.mutate(e)} className="h-fit rounded-2xl border bg-card p-5 space-y-4">
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <Coins className="h-5 w-5 text-amber-500" /> Loyalty &amp; Game Reward Rules
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Game Points per 1 Coin</Label>
                <Input
                  type="number"
                  value={cfgForm.pointsPerGameScoreDivisor}
                  onChange={(e) => setCfgForm({ ...cfgForm, pointsPerGameScoreDivisor: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Max Coins per Game Round</Label>
                <Input
                  type="number"
                  value={cfgForm.maxCoinsPerGameRound}
                  onChange={(e) => setCfgForm({ ...cfgForm, maxCoinsPerGameRound: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Coins per ₹1 Discount</Label>
                <Input
                  type="number"
                  value={cfgForm.coinsPerRupee}
                  onChange={(e) => setCfgForm({ ...cfgForm, coinsPerRupee: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Max Discount % per Order</Label>
                <Input
                  type="number"
                  value={cfgForm.maxRedemptionPercent}
                  onChange={(e) => setCfgForm({ ...cfgForm, maxRedemptionPercent: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Min Order for Coins (₹)</Label>
                <Input
                  type="number"
                  value={cfgForm.minOrderForRedemption}
                  onChange={(e) => setCfgForm({ ...cfgForm, minOrderForRedemption: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Min Coins to Redeem</Label>
                <Input
                  type="number"
                  value={cfgForm.minCoinsToRedeem}
                  onChange={(e) => setCfgForm({ ...cfgForm, minCoinsToRedeem: e.target.value })}
                />
              </div>
            </div>
            <label className="flex items-center justify-between rounded-xl border p-3 text-sm">
              <span>Refund redeemed coins when order is cancelled</span>
              <Switch
                checked={cfgForm.refundCoinsOnCancel}
                onCheckedChange={(v) => setCfgForm({ ...cfgForm, refundCoinsOnCancel: v })}
              />
            </label>
            <Button type="submit" className="w-full" disabled={saveLoyaltyCfgMut.isPending}>
              Save Loyalty Rules
            </Button>
          </form>
        </div>
      )}

      {/* MONITOR WALLET & GROUP ORDERS */}
      {section === "MONITOR" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border bg-card p-5 space-y-3">
            <h2 className="text-lg font-semibold">Wallet &amp; Reward Transactions</h2>
            <div className="divide-y max-h-96 overflow-y-auto">
              {walletTxs.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">No transactions recorded yet.</p>
              ) : (
                walletTxs.map((tx) => (
                  <div key={tx.id} className="py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold">{tx.userEmail}</p>
                      <p className="text-muted-foreground">
                        {tx.reason} · {tx.description}
                      </p>
                    </div>
                    <span className={tx.txType === "CREDIT" ? "font-bold text-emerald-600" : "font-bold text-rose-600"}>
                      {tx.currencyType === "INR" ? inr(tx.cashAmount) : `${tx.amount} coins`}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-2xl border bg-card p-5 space-y-3">
            <h2 className="text-lg font-semibold">Community Group Orders ({groupOrders.length})</h2>
            <div className="divide-y max-h-96 overflow-y-auto">
              {groupOrders.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">No group orders yet.</p>
              ) : (
                groupOrders.map((g) => (
                  <div key={g.id} className="py-3 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold">
                        {g.title} <span className="font-mono text-primary">({g.groupCode})</span>
                      </p>
                      <p className="text-muted-foreground">
                        {g.restaurantName} · {(g.members ?? []).length} members · {inr(g.combinedTotal)}
                      </p>
                    </div>
                    <div className="flex gap-1.5">
                      <Badge variant="outline">{g.status}</Badge>
                      <Badge variant="secondary">{g.paymentStatus}</Badge>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
