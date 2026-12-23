import { pageMetadata } from "@/lib/page-metadata";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
import { backend } from "@/lib/backend/adapter";
import { errMsg } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordField } from "@/components/PasswordField";
import { AuthCard } from "./login";

const searchSchema = z.object({
  token: z.string().optional().catch(undefined),
});

export const Route = createFileRoute("/reset-password")({
  validateSearch: searchSchema,
  head: () =>
    pageMetadata("Reset password — Tiffin & Co.", "Set a new password for your account."),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const { token: initialToken = "" } = Route.useSearch();
  const [token, setToken] = useState(initialToken);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (!token.trim()) return setError("Reset token is required.");
    if (password.length < 8) return setError("Password must be at least 8 characters.");
    if (password !== confirm) return setError("Passwords do not match.");

    setBusy(true);
    const { error: err } = await backend.resetPassword(token.trim(), password);
    setBusy(false);
    if (err) return setError(errMsg(err));
    setDone(true);
  };

  return (
    <AuthCard
      title="Reset password"
      subtitle={
        <>
          No link?{" "}
          <Link to="/forgot-password" className="font-semibold text-primary">
            Request a new one
          </Link>
        </>
      }
    >
      {done ? (
        <div className="space-y-4">
          <p role="status" className="rounded-lg bg-primary/10 p-3 text-sm">
            Password updated. You can now log in with your new password.
          </p>
          <Button className="w-full" onClick={() => navigate({ to: "/login" })}>
            Log in
          </Button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="rp-token">Reset Token</Label>
            <Input
              id="rp-token"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Paste your reset token"
            />
          </div>
          <PasswordField
            id="rp-password"
            label="New password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <PasswordField
            id="rp-confirm"
            label="Confirm new password"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? "Updating…" : "Set new password"}
          </Button>
        </form>
      )}
    </AuthCard>
  );
}
