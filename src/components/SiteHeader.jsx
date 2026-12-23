import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ShoppingBag,
  UtensilsCrossed,
  LogOut,
  User,
  LayoutDashboard,
  Search,
  Moon,
  Sun,
  Menu,
  X,
  Wallet,
  Store,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { cartQuery } from "@/lib/api";
import { Button } from "@/components/ui/button";

export function SiteHeader() {
  const { user, isAdmin, isVendor, signOut } = useAuth();
  const navigate = useNavigate();

  const { data: cart } = useQuery({
    ...cartQuery(user?.id ?? ""),
    enabled: !!user && !isAdmin,
  });

  const count = cart?.reduce((s, i) => s + i.quantity, 0) ?? 0;

  const link =
    "text-sm font-medium text-muted-foreground hover:text-foreground transition-colors whitespace-nowrap";

  const [searchQuery, setSearchQuery] = useState("");
  const [dark, setDark] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("theme");
    const isDark = saved === "dark";
    setDark(isDark);
    document.documentElement.classList.toggle("dark", isDark);
  }, []);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen]);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("theme", next ? "dark" : "light");
  };

  const handleSearch = (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setDrawerOpen(false);
    navigate({
      to: "/menu",
      search: { q: searchQuery.trim() },
    });
  };

  const drawerLinkClass =
    "flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors";
  const drawerActiveClass = `${drawerLinkClass} bg-muted text-foreground font-semibold`;

  return (
    <>
      <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-full items-center gap-4 px-4 sm:px-8 lg:px-16">
          {/* Side drawer trigger + Logo */}
          <div className="flex shrink-0 items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-full"
            >
              <Menu className="h-4 w-4" />
            </Button>

            <Link
              to={isAdmin ? "/admin" : isVendor ? "/vendor" : "/"}
              className="flex shrink-0 items-center gap-2 font-display text-xl font-semibold"
            >
              <span className="grid h-9 w-9 place-items-center rounded-full bg-primary text-primary-foreground">
                <UtensilsCrossed className="h-4 w-4" />
              </span>
              Tiffin &amp; Co.
            </Link>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden items-center gap-5 md:flex">
            {isAdmin ? (
              <>
                <Link to="/admin" className={link} activeProps={{ className: "text-foreground font-semibold" }}>
                  Admin Console
                </Link>
                <Link
                  to="/admin"
                  search={{ section: "VENDORS" }}
                  className={link}
                  activeProps={{ className: "text-foreground font-semibold" }}
                >
                  Vendors &amp; Chefs
                </Link>
                <Link
                  to="/admin"
                  search={{ section: "ORDERS" }}
                  className={link}
                  activeProps={{ className: "text-foreground font-semibold" }}
                >
                  Orders
                </Link>
                <Link
                  to="/admin"
                  search={{ section: "COUPONS_LOYALTY" }}
                  className={link}
                  activeProps={{ className: "text-foreground font-semibold" }}
                >
                  Coupons &amp; Loyalty
                </Link>
              </>
            ) : (
              <>
                <Link to="/menu" className={link} activeProps={{ className: "text-foreground font-semibold" }}>
                  Menu
                </Link>
                <Link to="/restaurants" className={link} activeProps={{ className: "text-foreground font-semibold" }}>
                  Kitchens
                </Link>
                <Link to="/specials" className={link} activeProps={{ className: "text-foreground font-semibold" }}>
                  Specials
                </Link>
                {user && (
                  <>
                    <Link to="/group-orders" className={link} activeProps={{ className: "text-foreground font-semibold" }}>
                      Group Order
                    </Link>
                    <Link to="/play" className={link} activeProps={{ className: "text-foreground font-semibold" }}>
                      Play &amp; Earn
                    </Link>
                    {isVendor && (
                      <Link to="/vendor" className={link} activeProps={{ className: "text-foreground font-semibold" }}>
                        Vendor Portal
                      </Link>
                    )}
                  </>
                )}
              </>
            )}
          </nav>

          {/* Search */}
          {!isAdmin && (
            <form onSubmit={handleSearch} className="relative ml-auto hidden shrink-0 lg:block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search dishes or chefs…"
                className="h-9 w-44 rounded-full border border-input bg-card pl-9 pr-4 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-all focus:w-60 focus:ring-2 focus:ring-ring"
              />
            </form>
          )}

          {/* Right-side actions */}
          <div className={`flex shrink-0 items-center gap-1.5 ${isAdmin ? "ml-auto" : "ml-auto lg:ml-0"}`}>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="rounded-full"
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>

            {user ? (
              <>
                {isAdmin && (
                  <Button asChild variant="ghost" size="icon" className="rounded-full md:hidden">
                    <Link to="/admin" aria-label="Admin">
                      <LayoutDashboard className="h-4 w-4" />
                    </Link>
                  </Button>
                )}

                {!isAdmin && (
                  <Button asChild variant="ghost" size="icon" className="rounded-full">
                    <Link to="/wallet" aria-label="Wallet">
                      <Wallet className="h-4 w-4" />
                    </Link>
                  </Button>
                )}

                {isVendor && !isAdmin && (
                  <Button asChild variant="ghost" size="icon" className="rounded-full md:hidden">
                    <Link to="/vendor" aria-label="Vendor Portal">
                      <Store className="h-4 w-4" />
                    </Link>
                  </Button>
                )}

                <Button asChild variant="ghost" size="icon" className="rounded-full">
                  <Link to="/profile" aria-label="Profile">
                    <User className="h-4 w-4" />
                  </Link>
                </Button>

                {!isAdmin && (
                  <Button asChild variant="ghost" size="icon" className="relative rounded-full">
                    <Link to="/cart" aria-label={`Cart, ${count} items`}>
                      <ShoppingBag className="h-4 w-4" />
                      {count > 0 && (
                        <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                          {count}
                        </span>
                      )}
                    </Link>
                  </Button>
                )}

                <Button
                  variant="ghost"
                  size="icon"
                  className="rounded-full"
                  aria-label="Log out"
                  onClick={async () => {
                    await signOut();
                    navigate({ to: "/" });
                  }}
                >
                  <LogOut className="h-4 w-4" />
                </Button>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <Button asChild variant="ghost" size="sm">
                  <Link to="/login">Log in</Link>
                </Button>
                <Button asChild size="sm" className="rounded-full px-4">
                  <Link to="/register">Sign up</Link>
                </Button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Side Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
            onClick={() => setDrawerOpen(false)}
          />

          <aside className="relative z-10 flex h-full w-72 max-w-[82vw] flex-col border-r bg-background p-5 shadow-xl">
            <div className="flex items-center justify-between border-b pb-4">
              <div className="flex items-center gap-2 font-display text-lg font-semibold">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-primary text-primary-foreground">
                  <UtensilsCrossed className="h-4 w-4" />
                </span>
                Tiffin &amp; Co.
              </div>

              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close menu"
                className="rounded-full"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            <nav className="mt-4 flex flex-col gap-1 overflow-y-auto">
              {isAdmin ? (
                <>
                  <Link to="/admin" onClick={() => setDrawerOpen(false)} className={drawerLinkClass} activeProps={{ className: drawerActiveClass }}>
                    Admin Overview
                  </Link>
                  <Link to="/admin" search={{ section: "VENDORS" }} onClick={() => setDrawerOpen(false)} className={drawerLinkClass}>
                    Vendors &amp; Home Chefs
                  </Link>
                  <Link to="/admin" search={{ section: "FOODS" }} onClick={() => setDrawerOpen(false)} className={drawerLinkClass}>
                    Foods &amp; Categories
                  </Link>
                  <Link to="/admin" search={{ section: "USERS" }} onClick={() => setDrawerOpen(false)} className={drawerLinkClass}>
                    Users
                  </Link>
                  <Link to="/admin" search={{ section: "ORDERS" }} onClick={() => setDrawerOpen(false)} className={drawerLinkClass}>
                    Orders
                  </Link>
                  <Link to="/admin" search={{ section: "SPECIALS_DEALS" }} onClick={() => setDrawerOpen(false)} className={drawerLinkClass}>
                    Specials &amp; Deals
                  </Link>
                  <Link to="/admin" search={{ section: "COUPONS_LOYALTY" }} onClick={() => setDrawerOpen(false)} className={drawerLinkClass}>
                    Coupons &amp; Loyalty Rules
                  </Link>
                  <Link to="/admin" search={{ section: "MONITOR" }} onClick={() => setDrawerOpen(false)} className={drawerLinkClass}>
                    Wallet &amp; Group Monitor
                  </Link>
                </>
              ) : (
                <>
                  <Link to="/" onClick={() => setDrawerOpen(false)} className={drawerLinkClass} activeProps={{ className: drawerActiveClass }}>
                    Home
                  </Link>
                  <Link to="/menu" onClick={() => setDrawerOpen(false)} className={drawerLinkClass} activeProps={{ className: drawerActiveClass }}>
                    Menu
                  </Link>
                  <Link to="/restaurants" onClick={() => setDrawerOpen(false)} className={drawerLinkClass} activeProps={{ className: drawerActiveClass }}>
                    Kitchens &amp; Home Chefs
                  </Link>
                  <Link to="/specials" onClick={() => setDrawerOpen(false)} className={drawerLinkClass} activeProps={{ className: drawerActiveClass }}>
                    Today&apos;s Special
                  </Link>
                  <Link to="/deals" onClick={() => setDrawerOpen(false)} className={drawerLinkClass} activeProps={{ className: drawerActiveClass }}>
                    Last-Minute Deals
                  </Link>
                  <Link to="/subscriptions" onClick={() => setDrawerOpen(false)} className={drawerLinkClass} activeProps={{ className: drawerActiveClass }}>
                    Meal Subscriptions
                  </Link>

                  {user && (
                    <>
                      <div className="my-2 border-t" />
                      <Link to="/dashboard" onClick={() => setDrawerOpen(false)} className={drawerLinkClass} activeProps={{ className: drawerActiveClass }}>
                        Customer Dashboard
                      </Link>
                      <Link to="/group-orders" onClick={() => setDrawerOpen(false)} className={drawerLinkClass} activeProps={{ className: drawerActiveClass }}>
                        Community Group Orders
                      </Link>
                      <Link to="/play" onClick={() => setDrawerOpen(false)} className={drawerLinkClass} activeProps={{ className: drawerActiveClass }}>
                        Play &amp; Earn
                      </Link>
                      <Link to="/wallet" onClick={() => setDrawerOpen(false)} className={drawerLinkClass} activeProps={{ className: drawerActiveClass }}>
                        Wallet &amp; Rewards
                      </Link>
                      <Link to="/orders" onClick={() => setDrawerOpen(false)} className={drawerLinkClass} activeProps={{ className: drawerActiveClass }}>
                        My Orders
                      </Link>
                      <Link to="/vendor" onClick={() => setDrawerOpen(false)} className={drawerLinkClass} activeProps={{ className: drawerActiveClass }}>
                        {isVendor ? "Vendor Portal" : "Become a Home Chef / Vendor"}
                      </Link>
                      <Link to="/cart" onClick={() => setDrawerOpen(false)} className={drawerLinkClass} activeProps={{ className: drawerActiveClass }}>
                        <span>My Cart</span>
                        {count > 0 && (
                          <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-bold text-primary-foreground">
                            {count}
                          </span>
                        )}
                      </Link>
                    </>
                  )}
                </>
              )}
            </nav>
          </aside>
        </div>
      )}
    </>
  );
}

export function SiteFooter() {
  const { user, isAdmin, isVendor } = useAuth();

  return (
    <footer className="mt-12 border-t bg-ink text-ink-foreground">
      <div className="mx-auto flex max-w-full flex-col items-center justify-between gap-3 px-6 py-5 text-xs sm:flex-row sm:px-10 lg:px-16">
        <div className="flex items-center gap-2 font-medium">
          <UtensilsCrossed className="h-3.5 w-3.5 text-primary" />
          <span>Tiffin &amp; Co.</span>
          <span className="opacity-60">· © {new Date().getFullYear()} Fresh local kitchens &amp; home chefs.</span>
        </div>

        <div className="flex flex-wrap items-center gap-4 opacity-80">
          {isAdmin ? (
            <Link to="/admin" className="transition hover:text-primary hover:opacity-100">
              Admin Console
            </Link>
          ) : (
            <>
              <Link to="/menu" className="transition hover:text-primary hover:opacity-100">
                Menu
              </Link>
              <Link to="/restaurants" className="transition hover:text-primary hover:opacity-100">
                Kitchens
              </Link>
              <Link to="/specials" className="transition hover:text-primary hover:opacity-100">
                Today&apos;s Special
              </Link>
              {user && (
                <Link to={isVendor ? "/vendor" : "/dashboard"} className="transition hover:text-primary hover:opacity-100">
                  {isVendor ? "Vendor Portal" : "Dashboard"}
                </Link>
              )}
            </>
          )}
        </div>
      </div>
    </footer>
  );
}
