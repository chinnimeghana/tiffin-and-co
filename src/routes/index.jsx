import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, ChefHat, Flame, Gamepad2, Users } from "lucide-react";
import hero from "@/assets/hero.jpg";
import { Button } from "@/components/ui/button";
import { pageMetadata } from "@/lib/page-metadata";

export const Route = createFileRoute("/")({
  head: () =>
    pageMetadata(
      "Tiffin & Co. — Welcome",
      "Home-style food, delivered hot. Explore dishes from local tiffin centres, restaurants, and home chefs."
    ),
  component: Home,
});

function Home() {
  return (
    <>
      <section className="relative overflow-hidden bg-ink">
        <img
          src={hero}
          alt="Biryani, curries, naan and pizza from Tiffin & Co."
          width={1600}
          height={912}
          fetchPriority="high"
          className="absolute inset-0 h-full w-full object-cover"
        />

        <div className="absolute inset-0 bg-ink/40 bg-hero-fade sm:bg-transparent" />

        <div className="relative mx-auto flex min-h-[500px] max-w-full items-center px-6 py-20 sm:min-h-[560px] sm:px-20 sm:py-24">
          <div className="max-w-lg">
            <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-ink-foreground/85">
              Local Tiffin Centres · Small Restaurants · Home Chefs
            </p>

            <h1 className="text-5xl font-semibold leading-tight text-ink-foreground sm:text-6xl">
              Tiffin &amp; Co.
            </h1>

            <p className="mt-4 max-w-sm font-display text-3xl leading-snug text-ink-foreground">
              Home-style food,
              <br />
              delivered hot.
            </p>

            <p className="mt-4 max-w-md text-base leading-relaxed text-ink-foreground/85">
              Discover authentic homemade meals, reserve Today&apos;s Specials, coordinate hostel or office group orders, and earn Tiffin Coins as you play.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg" className="h-12 px-7">
                <Link to="/browse">
                  Get started <ArrowRight />
                </Link>
              </Button>
              <Button asChild size="lg" variant="secondary" className="h-12 px-6">
                <Link to="/specials">Today&apos;s Specials</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12 space-y-12">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Link to="/restaurants" className="rounded-2xl border bg-card p-5 shadow-xs hover:border-primary/40 transition">
            <ChefHat className="h-6 w-6 text-primary" />
            <h2 className="mt-3 text-lg font-semibold">Verified Home Chefs</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Fresh, hygienic homemade meals from approved neighbourhood kitchens.
            </p>
          </Link>
          <Link to="/specials" className="rounded-2xl border bg-card p-5 shadow-xs hover:border-primary/40 transition">
            <Flame className="h-6 w-6 text-orange-500" />
            <h2 className="mt-3 text-lg font-semibold">Today&apos;s Specials</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Small-batch daily specials with live remaining portion tracking.
            </p>
          </Link>
          <Link to="/group-orders" className="rounded-2xl border bg-card p-5 shadow-xs hover:border-primary/40 transition">
            <Users className="h-6 w-6 text-emerald-600" />
            <h2 className="mt-3 text-lg font-semibold">Group Ordering</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Order together via invite code and split bills or pay as one group.
            </p>
          </Link>
          <Link to="/play" className="rounded-2xl border bg-card p-5 shadow-xs hover:border-primary/40 transition">
            <Gamepad2 className="h-6 w-6 text-amber-500" />
            <h2 className="mt-3 text-lg font-semibold">Play &amp; Earn Coins</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Play Catch the Coins and redeem earned loyalty coins at checkout.
            </p>
          </Link>
        </div>

        <div>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-primary">From our kitchens</p>
              <h2 className="mt-1 text-3xl font-semibold">A little of everything you love.</h2>
            </div>

            <Button asChild variant="link" className="px-0">
              <Link to="/browse">
                Explore our dishes <ArrowRight />
              </Link>
            </Button>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6">
            {[
              { name: "Biryani", image: "/images/biryani.jpg" },
              { name: "Curries", image: "/images/paneer.jpg" },
              { name: "Desserts", image: "/images/dessert.jpg" },
            ].map((dish) => (
              <div key={dish.name}>
                <img
                  src={dish.image}
                  alt={dish.name}
                  width={944}
                  height={704}
                  loading="lazy"
                  className="aspect-[4/3] w-full rounded-xl object-cover"
                />
                <h3 className="mt-3 text-xl font-semibold">{dish.name}</h3>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
