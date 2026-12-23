import { Link } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";

export function Guard({ children, admin, vendor }) {
  const { user, isAdmin, isVendor, loading } = useAuth();
  if (loading) {
    return <div className="mx-auto max-w-6xl px-4 py-20 text-muted-foreground">Loading…</div>;
  }
  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <h1 className="text-3xl font-semibold">{admin ? "Admin log in" : "Please log in"}</h1>
        <p className="mt-2 text-muted-foreground">
          {admin
            ? "This area is only for administrators."
            : vendor
            ? "Sign in with your vendor or home chef account to access your kitchen dashboard."
            : "You need an account to view this page."}
        </p>
        <Button asChild className="mt-6">
          <Link to={admin ? "/admin/login" : "/login"}>
            {admin ? "Admin log in" : "Log in"}
          </Link>
        </Button>
      </div>
    );
  }
  if (admin && !isAdmin) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <h1 className="text-3xl font-semibold">Access denied</h1>
        <p className="mt-2 text-muted-foreground">This area is for administrators only.</p>
        <Button asChild variant="outline" className="mt-6">
          <Link to="/menu">Back to menu</Link>
        </Button>
      </div>
    );
  }
  if (vendor && !isVendor && !isAdmin) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <h1 className="text-3xl font-semibold">Vendor access required</h1>
        <p className="mt-2 text-muted-foreground">
          Apply as a Restaurant, Tiffin Centre, or Home Chef to open your kitchen portal.
        </p>
        <Button asChild className="mt-6">
          <Link to="/register">Apply as Home Chef / Vendor</Link>
        </Button>
      </div>
    );
  }
  return <>{children}</>;
}
