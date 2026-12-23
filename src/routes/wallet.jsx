import { pageMetadata } from "@/lib/page-metadata";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Coins, Wallet as WalletIcon, ArrowUpRight, ArrowDownLeft, Gamepad2, Plus } from "lucide-react";
import { backend } from "@/lib/backend/adapter";
import { errMsg, walletQuery } from "@/lib/api";
import { inr } from "@/lib/orders";
import { useAuth } from "@/lib/auth";
import { Guard } from "@/components/Guard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/wallet")({
  head: () =>
    pageMetadata(
      "Wallet & Rewards — Tiffin & Co.",
      "View your wallet cash balance, Tiffin Coins, and full transaction history."
    ),
  component: () => (
    <Guard>
      <WalletPage />
    </Guard>
  ),
});

function WalletPage() {
  const { user, refreshMe } = useAuth();
  const qc = useQueryClient();
  const [topUpAmt, setTopUpAmt] = useState("200");
  const [filter, setFilter] = useState("ALL");

  const { data, isLoading, error } = useQuery({
    ...walletQuery(user?.id ?? ""),
    enabled: Boolean(user?.id),
  });

  const topUpMutation = useMutation({
    mutationFn: async (e) => {
      e.preventDefault();
      const amt = Number(topUpAmt);
      if (!amt || amt < 10) throw new Error("Enter at least ₹10 to top up.");
      const { data: res, error: err } = await backend.wallet.topUp(amt);
      if (err) throw err;
      return res;
    },
    onSuccess: async () => {
      await Promise.all([qc.invalidateQueries({ queryKey: ["wallet"] }), refreshMe()]);
      toast.success("Wallet topped up!");
    },
    onError: (err) => toast.error(errMsg(err)),
  });

  if (isLoading) return <div className="mx-auto max-w-5xl px-4 py-12 text-muted-foreground">Loading wallet…</div>;
  if (error) return <div className="mx-auto max-w-5xl px-4 py-12 text-destructive">{errMsg(error)}</div>;

  const coinBalance = Number(data?.coinBalance ?? 0);
  const cashBalance = Number(data?.cashBalance ?? 0);
  const coinsPerRupee = Number(data?.coinsPerRupee ?? 10);
  const txs = data?.transactions ?? [];

  const filteredTxs = txs.filter((tx) => {
    if (filter === "GAME") return tx.reason === "GAME_REWARD";
    if (filter === "REDEMPTION") return tx.reason === "ORDER_REDEMPTION" || tx.reason === "ORDER_COIN_REFUND";
    if (filter === "CASH") return tx.currencyType === "INR";
    return true;
  });

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-5">
        <div>
          <h1 className="text-4xl font-semibold">Wallet &amp; Loyalty Rewards</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Track earned Tiffin Coins, checkout redemptions, wallet top-ups, and refunds.
          </p>
        </div>
        <Button asChild>
          <Link to="/play">
            <Gamepad2 className="mr-1.5 h-4 w-4" /> Earn More Coins
          </Link>
        </Button>
      </div>

      {/* Balances & Top-up */}
      <div className="grid gap-5 md:grid-cols-3">
        <div className="rounded-2xl border bg-card p-6 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Tiffin Coins Available</span>
            <Coins className="h-5 w-5 text-amber-500" />
          </div>
          <p className="mt-2 text-3xl font-extrabold">{coinBalance} coins</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Worth {inr(Math.floor(coinBalance / coinsPerRupee))} ({coinsPerRupee} coins = ₹1) · Earned:{" "}
            {data?.totalEarnedCoins ?? 0} · Redeemed: {data?.totalRedeemedCoins ?? 0}
          </p>
        </div>

        <div className="rounded-2xl border bg-card p-6 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Wallet Cash Balance</span>
            <WalletIcon className="h-5 w-5 text-primary" />
          </div>
          <p className="mt-2 text-3xl font-extrabold">{inr(cashBalance)}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Usable for instant checkout and group order share payments.
          </p>
        </div>

        <form onSubmit={(e) => topUpMutation.mutate(e)} className="rounded-2xl border bg-card p-6 shadow-xs space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Simulated Wallet Top-up
          </p>
          <div className="flex gap-2">
            <Input
              type="number"
              min="10"
              max="10000"
              value={topUpAmt}
              onChange={(e) => setTopUpAmt(e.target.value)}
            />
            <Button type="submit" disabled={topUpMutation.isPending}>
              <Plus className="mr-1 h-4 w-4" /> Add
            </Button>
          </div>
          <div className="flex gap-1.5">
            {["100", "250", "500"].map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setTopUpAmt(amt)}
                className="rounded-lg border px-2.5 py-1 text-xs hover:border-primary"
              >
                +₹{amt}
              </button>
            ))}
          </div>
        </form>
      </div>

      {/* Transaction History */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl font-semibold">Transaction History</h2>
          <div className="flex flex-wrap gap-2">
            {[
              { id: "ALL", label: "All" },
              { id: "GAME", label: "Game Rewards" },
              { id: "REDEMPTION", label: "Coin Redemptions & Refunds" },
              { id: "CASH", label: "Wallet Cash (₹)" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded-full border px-3.5 py-1 text-xs font-medium ${
                  filter === tab.id ? "border-primary bg-primary text-primary-foreground" : "bg-card"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border bg-card">
          {filteredTxs.length === 0 ? (
            <p className="p-8 text-center text-sm text-muted-foreground">
              No transactions in this category yet.
            </p>
          ) : (
            <div className="divide-y">
              {filteredTxs.map((tx) => {
                const isCredit = tx.txType === "CREDIT" || tx.amount > 0;
                const isInr = tx.currencyType === "INR";
                const displayAmt = isInr
                  ? `${isCredit ? "+" : "−"}${inr(Math.abs(Number(tx.cashAmount || tx.amount)))}`
                  : `${isCredit ? "+" : "−"}${Math.abs(tx.amount)} coins`;

                return (
                  <div key={tx.id} className="flex items-center justify-between gap-4 p-4 text-sm">
                    <div className="flex items-center gap-3">
                      <span
                        className={`grid h-9 w-9 place-items-center rounded-full ${
                          isCredit
                            ? "bg-emerald-500/15 text-emerald-600"
                            : "bg-rose-500/15 text-rose-600"
                        }`}
                      >
                        {isCredit ? (
                          <ArrowDownLeft className="h-4 w-4" />
                        ) : (
                          <ArrowUpRight className="h-4 w-4" />
                        )}
                      </span>
                      <div>
                        <p className="font-semibold">{tx.description || tx.reason}</p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(tx.createdAt).toLocaleString("en-IN")} ·{" "}
                          <Badge variant="outline" className="text-[10px]">
                            {tx.reason}
                          </Badge>
                        </p>
                      </div>
                    </div>
                    <span className={`font-bold ${isCredit ? "text-emerald-600" : "text-rose-600"}`}>
                      {displayAmt}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
