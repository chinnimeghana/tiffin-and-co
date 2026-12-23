import { pageMetadata } from "@/lib/page-metadata";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PasswordField } from "@/components/PasswordField";
import { ChefHat, Store, User, Sparkles, Utensils } from "lucide-react";

export const Route = createFileRoute("/register")({
  head: () =>
    pageMetadata(
      "Sign up — Tiffin & Co.",
      "Register as a customer, home chef, tiffin centre, or local restaurant."
    ),
  component: Register,
});

const ACCOUNT_TYPES = [
  { id: "CUSTOMER", label: "Customer", icon: User, desc: "Order fresh home food & tiffins" },
  { id: "HOME_CHEF", label: "Home Chef", icon: ChefHat, desc: "Sell home-cooked meals" },
  { id: "TIFFIN_CENTRE", label: "Tiffin Centre", icon: Utensils, desc: "Daily tiffins & street food" },
  { id: "RESTAURANT", label: "Restaurant", icon: Store, desc: "Small restaurant kitchen" },
];

const REGISTER_FOOD_IMAGE =
  "https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=1200&q=85";

function RegisterShell({ title, subtitle, children }) {
  return (
    <div className="grid min-h-[calc(100vh-4rem)] w-full md:grid-cols-2">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-neutral-950 p-10 text-white lg:p-14 md:flex">
        <img
          src={REGISTER_FOOD_IMAGE}
          alt="Authentic Indian homemade thali"
          className="absolute inset-0 h-full w-full object-cover object-bottom"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-black/45" />

        <div className="relative z-10">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-primary-foreground shadow-md">
            <Sparkles className="h-3.5 w-3.5" /> Homemade Goodness
          </span>
        </div>

        <div className="relative z-10 max-w-lg space-y-2.5 rounded-2xl border border-white/20 bg-neutral-950/85 p-6 shadow-2xl backdrop-blur-md">
          <blockquote className="font-display text-2xl font-semibold leading-snug text-white lg:text-3xl">
            “Good food brings people together. Every meal feels like home.”
          </blockquote>
          <p className="text-sm leading-relaxed text-neutral-200">
            Join Tiffin &amp; Co. to order daily home-cooked meals or share your kitchen&apos;s signature recipes with the neighbourhood.
          </p>
        </div>
      </div>

      <div className="flex items-center justify-center bg-background px-4 py-10 sm:px-8">
        <div className="w-full max-w-lg rounded-2xl border bg-card p-6 shadow-card sm:p-9">
          <div className="mb-6">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              {title}
            </h1>
            {subtitle && <p className="mt-1.5 text-sm text-muted-foreground">{subtitle}</p>}
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}

function Register() {
  const { register } = useAuth();
  const [accountType, setAccountType] = useState("CUSTOMER");
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    phone: "",
    address: "",
    businessName: "",
    kitchenAddress: "",
    serviceArea: "",
    cuisine: "",
    specialties: "",
    operatingHours: "8:00 AM - 9:00 PM",
    deliveryOptions: "Delivery & Pickup",
  });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [sentMessage, setSentMessage] = useState("");

  const isVendor = accountType !== "CUSTOMER";

  const submit = async (e) => {
    e.preventDefault();
    const er = {};

    if (form.name.trim().length < 2) er.name = "Name must be at least 2 characters.";
    if (!/^\S+@\S+\.\S+$/.test(form.email)) er.email = "Enter a valid email address.";
    if (form.password.length < 8) er.password = "Password must be at least 8 characters.";
    if (form.phone.trim() && form.phone.trim().length < 10) {
      er.phone = "Enter a valid 10-digit phone number.";
    }

    if (isVendor) {
      if (!form.phone.trim() || form.phone.trim().length < 10) {
        er.phone = "Enter a valid 10-digit contact phone number.";
      }
      if (!form.businessName.trim()) {
        er.businessName = "Kitchen / business name is required.";
      }
      if (!form.kitchenAddress.trim() || form.kitchenAddress.trim().length < 10) {
        er.kitchenAddress = "Full kitchen address must be at least 10 characters.";
      }
      if (!form.specialties.trim()) {
        er.specialties = "Specify your main food specialties.";
      }
    }

    setErrors(er);
    if (Object.keys(er).length) return;

    setBusy(true);
    try {
      const resp = await register({
        fullName: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        phone: form.phone.trim(),
        address: isVendor ? form.kitchenAddress.trim() : form.address.trim(),
        role: accountType,
        ...(isVendor
          ? {
              businessName: form.businessName.trim(),
              businessType: accountType,
              kitchenAddress: form.kitchenAddress.trim(),
              serviceArea: form.serviceArea.trim(),
              cuisine: form.cuisine.trim(),
              specialties: form.specialties.trim(),
              operatingHours: form.operatingHours.trim(),
              deliveryOptions: form.deliveryOptions.trim(),
            }
          : {}),
      });
      setBusy(false);
      setSentMessage(
        resp?.message ||
          (isVendor
            ? "Your vendor/home chef application has been submitted! Log in to track approval status."
            : "Your account has been created. You can now log in.")
      );
    } catch (err) {
      setBusy(false);
      const msg = err instanceof Error ? err.message : "Registration failed.";
      setErrors({ form: msg });
    }
  };

  if (sentMessage) {
    return (
      <RegisterShell
        title={isVendor ? "Application submitted" : "Account created"}
        subtitle={sentMessage}
      >
        <Button asChild className="w-full">
          <Link to="/login">Go to log in</Link>
        </Button>
      </RegisterShell>
    );
  }

  return (
    <RegisterShell
      title="Create your account"
      subtitle={
        <>
          Already have one?{" "}
          <Link to="/login" className="font-semibold text-primary">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div className="space-y-2">
          <Label>I want to register as</Label>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {ACCOUNT_TYPES.map((t) => {
              const Icon = t.icon;
              const active = accountType === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setAccountType(t.id)}
                  className={`flex flex-col items-center justify-center rounded-lg border p-2.5 text-center transition-colors ${
                    active
                      ? "border-primary bg-primary/10 text-primary font-semibold"
                      : "border-border hover:bg-muted/50"
                  }`}
                >
                  <Icon className="mb-1 h-5 w-5" />
                  <span className="text-xs">{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="name">Full name</Label>
          <Input
            id="name"
            autoComplete="name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            aria-invalid={!!errors.name}
          />
          {errors.name && <p className="text-sm text-destructive">{errors.name}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            aria-invalid={!!errors.email}
          />
          {errors.email && <p className="text-sm text-destructive">{errors.email}</p>}
        </div>

        <PasswordField
          id="password"
          label="Password"
          autoComplete="new-password"
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          invalid={!!errors.password}
        />
        {errors.password && <p className="text-sm text-destructive">{errors.password}</p>}

        <div className="space-y-1.5">
          <Label htmlFor="phone">Phone {isVendor ? "(Required)" : "(Optional)"}</Label>
          <Input
            id="phone"
            type="tel"
            placeholder="10-digit mobile number"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            aria-invalid={!!errors.phone}
          />
          {errors.phone && <p className="text-sm text-destructive">{errors.phone}</p>}
        </div>

        {!isVendor && (
          <div className="space-y-1.5">
            <Label htmlFor="address">Default Delivery Address (Optional)</Label>
            <Input
              id="address"
              placeholder="Flat, street, area"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
          </div>
        )}

        {isVendor && (
          <div className="space-y-3.5 border-t pt-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {accountType === "HOME_CHEF"
                ? "Home Chef Kitchen Application"
                : accountType === "TIFFIN_CENTRE"
                ? "Tiffin Centre Application"
                : "Restaurant Partner Application"}
            </h4>

            <div className="space-y-1.5">
              <Label htmlFor="businessName">
                {accountType === "HOME_CHEF" ? "Chef / Kitchen Name" : "Kitchen / Restaurant Name"}
              </Label>
              <Input
                id="businessName"
                placeholder={
                  accountType === "HOME_CHEF"
                    ? "e.g. Amma's Homestyle Kitchen"
                    : "e.g. Sri Balaji Tiffin Centre"
                }
                value={form.businessName}
                onChange={(e) => setForm({ ...form, businessName: e.target.value })}
                aria-invalid={!!errors.businessName}
              />
              {errors.businessName && (
                <p className="text-sm text-destructive">{errors.businessName}</p>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="cuisine">Cuisine / Style</Label>
                <Input
                  id="cuisine"
                  placeholder="e.g. Andhra Homestyle"
                  value={form.cuisine}
                  onChange={(e) => setForm({ ...form, cuisine: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="serviceArea">Service Area</Label>
                <Input
                  id="serviceArea"
                  placeholder="e.g. Madhapur, Kondapur"
                  value={form.serviceArea}
                  onChange={(e) => setForm({ ...form, serviceArea: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="specialties">Food Categories &amp; Specialties</Label>
              <Input
                id="specialties"
                placeholder="e.g. Andhra Veg Meals, Soft Idlis, Pesarattu"
                value={form.specialties}
                onChange={(e) => setForm({ ...form, specialties: e.target.value })}
                aria-invalid={!!errors.specialties}
              />
              {errors.specialties && (
                <p className="text-sm text-destructive">{errors.specialties}</p>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="operatingHours">Operating Hours</Label>
                <Input
                  id="operatingHours"
                  value={form.operatingHours}
                  onChange={(e) => setForm({ ...form, operatingHours: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="deliveryOptions">Fulfillment</Label>
                <Input
                  id="deliveryOptions"
                  value={form.deliveryOptions}
                  onChange={(e) => setForm({ ...form, deliveryOptions: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="kitchenAddress">Kitchen / Store Address</Label>
              <Textarea
                id="kitchenAddress"
                rows={2}
                placeholder="Full address for customer pickup / dispatch"
                value={form.kitchenAddress}
                onChange={(e) => setForm({ ...form, kitchenAddress: e.target.value })}
                aria-invalid={!!errors.kitchenAddress}
              />
              {errors.kitchenAddress && (
                <p className="text-sm text-destructive">{errors.kitchenAddress}</p>
              )}
            </div>
          </div>
        )}

        {errors.form && (
          <p role="alert" className="text-sm text-destructive">
            {errors.form}
          </p>
        )}
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? "Submitting…" : isVendor ? "Submit for Admin Approval" : "Sign up"}
        </Button>
      </form>
    </RegisterShell>
  );
}
