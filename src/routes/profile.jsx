import { pageMetadata } from "@/lib/page-metadata";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { backend } from "@/lib/backend/adapter";
import { useAuth } from "@/lib/auth";
import { errMsg } from "@/lib/api";
import { inr } from "@/lib/orders";
import { Guard } from "@/components/Guard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Coins, Wallet, Store, ShoppingBag, ChefHat } from "lucide-react";

export const Route = createFileRoute("/profile")({
  head: () =>
    pageMetadata("My profile — Tiffin & Co.", "Manage your name, phone, delivery address, and partner status."),
  component: () => (
    <Guard>
      <Profile />
    </Guard>
  ),
});

function Profile() {
  const { user, refreshMe, isVendor, isAdmin } = useAuth();
  const [f, setF] = useState({ fullName: "", phone: "", address: "" });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user) {
      setF({
        fullName: user.fullName ?? "",
        phone: user.phone ?? "",
        address: user.address ?? "",
      });
    }
  }, [user]);

  const save = async (e) => {
    e.preventDefault();
    if (f.fullName.trim().length < 2) {
      toast.error("Name must be at least 2 characters.");
      return;
    }
    setBusy(true);
    const { error } = await backend.updateProfile({
      fullName: f.fullName.trim(),
      phone: f.phone.trim(),
      address: f.address.trim(),
    });
    setBusy(false);
    if (error) {
      toast.error(errMsg(error));
    } else {
      await refreshMe();
      toast.success("Profile saved");
    }
  };

  const apps = user?.vendorApplications ?? [];

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-5">
        <div>
          <h1 className="text-4xl font-semibold">My Profile</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {user?.email} · Role: <span className="font-semibold text-foreground">{user?.role}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link to="/dashboard">Customer Dashboard</Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/wallet">
              <Wallet className="mr-1.5 h-4 w-4" /> Wallet &amp; Rewards
            </Link>
          </Button>
          {(isVendor || isAdmin) && (
            <Button asChild size="sm">
              <Link to={isAdmin ? "/admin" : "/vendor"}>
                <Store className="mr-1.5 h-4 w-4" /> {isAdmin ? "Admin Console" : "Vendor Portal"}
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* Wallet & Coins quick summary */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border bg-card p-5 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Tiffin Coins</p>
            <p className="mt-1 text-2xl font-bold">{user?.coinBalance ?? 0} coins</p>
          </div>
          <Coins className="h-7 w-7 text-amber-500" />
        </div>
        <div className="rounded-2xl border bg-card p-5 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-muted-foreground">Wallet Cash Balance</p>
            <p className="mt-1 text-2xl font-bold">{inr(user?.cashBalance ?? 0)}</p>
          </div>
          <ShoppingBag className="h-7 w-7 text-primary" />
        </div>
      </div>

      {/* Profile Form */}
      <form onSubmit={save} className="rounded-2xl border bg-card p-6 shadow-xs space-y-4">
        <h2 className="text-xl font-semibold">Account Details</h2>
        <div className="space-y-1.5">
          <Label htmlFor="n">Full name</Label>
          <Input
            id="n"
            value={f.fullName}
            onChange={(e) => setF({ ...f, fullName: e.target.value })}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="p">Phone</Label>
          <Input
            id="p"
            value={f.phone}
            onChange={(e) => setF({ ...f, phone: e.target.value })}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="a">Default delivery address</Label>
          <Textarea
            id="a"
            rows={3}
            value={f.address}
            onChange={(e) => setF({ ...f, address: e.target.value })}
          />
        </div>
        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : "Save changes"}
        </Button>
      </form>

      {/* Home Chef / Vendor Application Status */}
      <div className="rounded-2xl border bg-card p-6 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-semibold">
              <ChefHat className="h-5 w-5 text-primary" /> Kitchen / Home Chef Partner Status
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Sell home-cooked food or tiffins to local customers on Tiffin &amp; Co.
            </p>
          </div>
          {!isVendor && (
            <Button asChild variant="outline" size="sm">
              <Link to="/vendor">Apply as Home Chef / Vendor</Link>
            </Button>
          )}
        </div>

        {apps.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            You haven&apos;t submitted a kitchen or home chef application yet.
          </p>
        ) : (
          <div className="divide-y rounded-xl border">
            {apps.map((app) => (
              <div key={app.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-semibold">{app.businessName}</p>
                  <p className="text-xs text-muted-foreground">
                    {app.businessType} · {app.businessAddress}
                  </p>
                  {app.adminRemarks && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      Remarks: {app.adminRemarks}
                    </p>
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
      </div>
    </div>
  );
}
