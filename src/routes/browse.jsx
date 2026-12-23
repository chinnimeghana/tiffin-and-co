import { pageMetadata } from "@/lib/page-metadata";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Search } from "lucide-react";
import hero from "@/assets/hero.jpg";
import { categoriesQuery, foodsQuery } from "@/lib/api";
import { FoodCard } from "@/components/FoodCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
export const Route = createFileRoute("/browse")({
    head: () => pageMetadata("Order food — Tiffin & Co.", "Browse categories and popular dishes from our kitchen."),
    loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(foodsQuery), context.queryClient.ensureQueryData(categoriesQuery)]),
    component: Browse,
});
function Browse() {
    const { data: foods } = useSuspenseQuery(foodsQuery);
    const { data: cats } = useSuspenseQuery(categoriesQuery);
    const [q, setQ] = useState("");
    const navigate = useNavigate();
    const featured = foods.filter((f) => f.available).slice(0, 6);
    return (<>
      <section className="relative overflow-hidden bg-ink">
        <img src={hero} alt="A spread of biryani, curries, naan and pizza" width={1600} height={912} className="absolute inset-0 h-full w-full object-cover"/>
        <div className="absolute inset-0 bg-hero-fade"/>
        <div className="relative mx-auto max-w-6xl px-4 py-24 sm:py-32">
          <h1 className="max-w-xl text-5xl font-semibold leading-[1.05] text-ink-foreground sm:text-6xl">Home-style food, delivered hot.</h1>
          <p className="mt-4 max-w-md text-lg text-ink-foreground/80">Order from our kitchen and follow your meal from the stove to your door.</p>
          <form className="mt-8 flex max-w-md gap-2" onSubmit={(e) => { e.preventDefault(); navigate({ to: "/menu", search: { q } }); }}>
            <label htmlFor="hero-search" className="sr-only">Search dishes</label>
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"/>
              <Input id="hero-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search biryani, pizza…" className="h-12 bg-card pl-9"/>
            </div>
            <Button type="submit" size="lg" className="h-12">Search</Button>
          </form>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pt-14">
        <h2 className="text-2xl font-semibold">Categories</h2>
        <div className="mt-4 flex flex-wrap gap-2">
          {cats.map((c) => (<Link key={c.id} to="/menu" search={{ category: c.id }} className="rounded-full border bg-card px-4 py-2 text-sm font-medium hover:border-primary hover:text-primary">{c.name}</Link>))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pt-12">
        <div className="flex items-end justify-between">
          <h2 className="text-2xl font-semibold">Popular right now</h2>
          <Link to="/menu" className="text-sm font-semibold text-primary">Full menu →</Link>
        </div>
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map((f) => <FoodCard key={f.id} food={f}/>)}
        </div>
      </section>
    </>);
}
