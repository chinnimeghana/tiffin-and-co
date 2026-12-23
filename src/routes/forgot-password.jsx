import { pageMetadata } from "@/lib/page-metadata";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { backend } from "@/lib/backend/adapter";
import { errMsg } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthCard } from "./login";

export const Route = createFileRoute("/forgot-password")({
  head: () =>
    pageMetadata(
      "Forgot password — Tiffin & Co.",
      "Request a password reset link for your account."
    ),
  component: ForgotPassword,
});

function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Enter a valid email address.");

    setBusy(true);
    const { error: err } = await backend.forgotPassword(email.trim());
    setBusy(false);
    if (err) return setError(errMsg(err));
    setSent(true);
  };

  return (
    <AuthCard
      title="Forgot password"
      subtitle={
        <>
          Remembered it?{" "}
          <Link to="/login" className="font-semibold text-primary">
            Log in here
          </Link>
        </>
      }
    >
      {sent ? (
        <div className="space-y-4">
          <p role="status" className="rounded-lg bg-primary/10 p-3 text-sm">
            If an account exists for <strong>{email}</strong>, a password reset token has been generated.
          </p>
          <Button asChild variant="outline" className="w-full">
            <Link to="/login">Back to log in</Link>
          </Button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="fp-email">Email</Label>
            <Input
              id="fp-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? "Sending…" : "Send reset link"}
          </Button>
        </form>
      )}
    </AuthCard>
  );
}
