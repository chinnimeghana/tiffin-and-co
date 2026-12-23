import { pageMetadata } from "@/lib/page-metadata";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Gamepad2, Wallet } from "lucide-react";
import { CatchTheCoins } from "@/components/CatchTheCoins";
import { useAuth } from "@/lib/auth";
import { walletQuery } from "@/lib/api";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/play")({
  head: () =>
    pageMetadata(
      "Play & Earn — Tiffin & Co.",
      "Play Catch the Coins, earn Tiffin Coins, and redeem them for real discounts at checkout."
    ),
  component: PlayEarn,
});

function PlayEarn() {
  const { user } = useAuth();
  const qc = useQueryClient();

  const { data: wallet } = useQuery({
    ...walletQuery(user?.id ?? ""),
    enabled: Boolean(user?.id),
  });

  const savedCoins = Number(wallet?.coinBalance ?? user?.coinBalance ?? 0);
  const coinsPerRupee = Number(wallet?.coinsPerRupee ?? 10);
  const pointsPerCoin = Number(wallet?.config?.pointsPerGameScoreDivisor ?? 10);

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-primary/10 text-primary">
            <Gamepad2 className="h-6 w-6" />
          </span>
          <div>
            <h1 className="text-3xl font-semibold">Play &amp; Earn Tiffin Coins</h1>
            <p className="text-sm text-muted-foreground">
              Every {pointsPerCoin} points = 1 coin · {coinsPerRupee} coins = ₹1 discount on your food orders.
            </p>
          </div>
        </div>
        {user && (
          <Button asChild variant="outline" size="sm">
            <Link to="/wallet">
              <Wallet className="mr-1.5 h-4 w-4" /> My Wallet
            </Link>
          </Button>
        )}
      </div>

      {!user && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm">
          You&apos;re playing in guest mode.{" "}
          <Link to="/login" className="font-semibold underline">
            Log in
          </Link>{" "}
          to save earned coins to your wallet and redeem them at checkout!
        </div>
      )}

      <CatchTheCoins
        savedCoins={savedCoins}
        coinsPerRupee={coinsPerRupee}
        pointsPerCoin={pointsPerCoin}
        onCoinsUpdated={() => qc.invalidateQueries({ queryKey: ["wallet"] })}
      />
    </div>
  );
}
