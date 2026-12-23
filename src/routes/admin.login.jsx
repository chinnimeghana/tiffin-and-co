import { pageMetadata } from "@/lib/page-metadata";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordField } from "@/components/PasswordField";
import { AuthCard } from "./login";

export const Route = createFileRoute("/admin/login")({
  head: () =>
    pageMetadata(
      "Admin log in — Tiffin & Co.",
      "Administrators sign in to manage users, vendors, menu, and orders."
    ),
  component: AdminLogin,
});

function AdminLogin() {
  const navigate = useNavigate();
  const { user, isAdmin, loading, login, signOut } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && user && isAdmin) {
      navigate({ to: "/admin", replace: true });
    }
  }, [loading, user, isAdmin, navigate]);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Enter a valid email address.");
    if (!password) return setError("Enter your password.");

    setBusy(true);
    try {
      const authRes = await login({ email: email.trim(), password });
      if (!authRes?.isAdmin) {
        await signOut();
        setBusy(false);
        return setError("This account is not an administrator. Use the regular log in page.");
      }
      setBusy(false);
      navigate({ to: "/admin", replace: true });
    } catch (err) {
      setBusy(false);
      const msg = err instanceof Error ? err.message : "Login failed.";
      setError(/invalid|credentials|401/i.test(msg) ? "Incorrect email or password." : msg);
    }
  };

  return (
    <AuthCard
      title="Admin log in"
      subtitle={
        <>
          Not an admin?{" "}
          <Link to="/login" className="font-semibold text-primary">
            Log in here
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="admin-email">Email</Label>
          <Input
            id="admin-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <PasswordField
          id="admin-password"
          label="Password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="text-right">
          <Link to="/forgot-password" className="text-sm font-semibold text-primary">
            Forgot password?
          </Link>
        </div>
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? "Logging in…" : "Log in as admin"}
        </Button>
      </form>
    </AuthCard>
  );
}
