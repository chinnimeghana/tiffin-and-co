import { pageMetadata } from "@/lib/page-metadata";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { backend } from "@/lib/backend/adapter";
import { errMsg } from "@/lib/api";
import { inr } from "@/lib/orders";
import { VegMark } from "@/components/FoodCard";
import { Guard } from "@/components/Guard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export const Route = createFileRoute("/admin/foods")({
  head: () => pageMetadata("Food items — Tiffin & Co.", "Manage dishes, prices and availability."),
  component: Foods,
});

const empty = {
  name: "",
  description: "",
  price: "",
  image_url: "",
  category_id: "",
  restaurant_id: "",
  vegetarian: true,
  available: true,
};

function Foods() {
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [confirming, setConfirming] = useState(null);

  const { data: foods } = useQuery({
    queryKey: ["admin-foods"],
    queryFn: async () => (await backend.adminFoods()).data ?? [],
  });
  const { data: cats } = useQuery({
    queryKey: ["admin-categories"],
    queryFn: async () => (await backend.adminCategories()).data ?? [],
  });
  const { data: rests } = useQuery({
    queryKey: ["restaurants"],
    queryFn: async () => (await backend.restaurants()).data ?? [],
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["admin-foods"] });
    qc.invalidateQueries({ queryKey: ["foods"] });
  };

  const save = async (e) => {
    e.preventDefault();
    if (!form) return;
    const er = {};
    const price = Number(form.price);
    if (form.name.trim().length < 2) er.name = "Name is required (min 2 characters).";
    if (!(price > 0)) er.price = "Price must be greater than 0.";
    if (!form.category_id) er.category_id = "Choose a category.";
    if (!form.restaurant_id) er.restaurant_id = "Choose a restaurant.";
    setErrors(er);
    if (Object.keys(er).length) return;

    const row = {
      name: form.name.trim(),
      description: form.description.trim(),
      price: Math.round(price * 100) / 100,
      image_url: form.image_url.trim() || null,
      category_id: form.category_id,
      restaurant_id: form.restaurant_id,
      vegetarian: form.vegetarian,
      available: form.available,
    };
    const { error } = await backend.saveFood(row, form.id ?? null);
    if (error) {
      toast.error(errMsg(error));
      return;
    }
    toast.success(form.id ? "Item updated" : "Item added");
    setForm(null);
    refresh();
  };

  const toggle = async (id, available) => {
    const { error } = await backend.setFoodAvailable(id, available);
    if (error) toast.error(errMsg(error));
    refresh();
  };

  const remove = async (id) => {
    const { error } = await backend.deleteFood(id);
    if (error) return toast.error(errMsg(error));
    toast.success("Item deleted");
    setConfirming(null);
    refresh();
  };

  const list = (foods ?? []).filter((f) => f.name.toLowerCase().includes(q.toLowerCase()));

  return (
    <Guard admin>
      <div>
        <div className="flex flex-wrap items-center gap-4">
          <h1 className="flex-1 text-4xl font-semibold">Food items</h1>
          <Input
            aria-label="Search items"
            placeholder="Search…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="w-56"
          />
          <Button
            onClick={() => {
              setErrors({});
              setForm({ ...empty, category_id: cats?.[0]?.id ?? "" });
            }}
          >
            Add item
          </Button>
        </div>

        <div className="mt-6 overflow-x-auto rounded-2xl border bg-card">
          <table className="w-full text-sm">
            <thead className="bg-muted text-left">
              <tr>
                <th className="p-3">Item</th>
                <th className="p-3">Category</th>
                <th className="p-3">Price</th>
                <th className="p-3">Available</th>
                <th className="p-3"></th>
              </tr>
            </thead>
            <tbody>
              {list.map((f) => (
                <tr key={f.id} className="border-t">
                  <td className="p-3">
                    <div className="flex items-center gap-3">
                      {f.image_url && (
                        <img
                          src={f.image_url}
                          alt=""
                          className="h-10 w-12 rounded object-cover"
                          loading="lazy"
                        />
                      )}
                      <VegMark veg={f.vegetarian} />
                      <span className="font-semibold">{f.name}</span>
                    </div>
                  </td>
                  <td className="p-3">{f.categories?.name}</td>
                  <td className="p-3">{inr(f.price)}</td>
                  <td className="p-3">
                    <Switch
                      checked={f.available}
                      onCheckedChange={(v) => toggle(f.id, v)}
                      aria-label="Available"
                    />
                  </td>
                  <td className="p-3 text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setErrors({});
                          setForm({
                            id: f.id,
                            name: f.name,
                            description: f.description,
                            price: String(f.price),
                            image_url: f.image_url ?? "",
                            category_id: f.category_id ?? "",
                            restaurant_id: f.restaurant_id ?? "",
                            vegetarian: f.vegetarian,
                            available: f.available,
                          });
                        }}
                      >
                        Edit
                      </Button>
                      {confirming === f.id ? (
                        <>
                          <Button variant="destructive" size="sm" onClick={() => remove(f.id)}>
                            Confirm delete
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => setConfirming(null)}>
                            Cancel
                          </Button>
                        </>
                      ) : (
                        <Button variant="outline" size="sm" onClick={() => setConfirming(f.id)}>
                          Delete
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <Dialog open={!!form} onOpenChange={(o) => !o && setForm(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{form?.id ? "Edit item" : "New item"}</DialogTitle>
            </DialogHeader>
            {form && (
              <form onSubmit={save} className="space-y-3" noValidate>
                <div className="space-y-1">
                  <Label htmlFor="fn">Name</Label>
                  <Input
                    id="fn"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                  {errors.name && <p className="text-sm text-destructive">{errors.name}</p>}
                </div>
                <div className="space-y-1">
                  <Label htmlFor="fd">Description</Label>
                  <Textarea
                    id="fd"
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label htmlFor="fp">Price (₹)</Label>
                    <Input
                      id="fp"
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={form.price}
                      onChange={(e) => setForm({ ...form, price: e.target.value })}
                    />
                    {errors.price && <p className="text-sm text-destructive">{errors.price}</p>}
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="fc">Category</Label>
                    <select
                      id="fc"
                      value={form.category_id}
                      onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                      className="h-9 w-full rounded-md border bg-background px-2 text-sm"
                    >
                      <option value="">Select…</option>
                      {cats?.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    {errors.category_id && (
                      <p className="text-sm text-destructive">{errors.category_id}</p>
                    )}
                  </div>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="fr">Kitchen</Label>
                  <select
                    id="fr"
                    value={form.restaurant_id}
                    onChange={(e) => setForm({ ...form, restaurant_id: e.target.value })}
                    className="h-9 w-full rounded-md border bg-background px-2 text-sm"
                  >
                    <option value="">Select…</option>
                    {rests?.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                  {errors.restaurant_id && (
                    <p className="text-sm text-destructive">{errors.restaurant_id}</p>
                  )}
                </div>
                <div className="space-y-1">
                  <Label htmlFor="fi">Image URL</Label>
                  <Input
                    id="fi"
                    value={form.image_url}
                    onChange={(e) => setFoodFormImage(e.target.value, setForm, form)}
                    placeholder="https://…"
                  />
                </div>
                <div className="flex gap-6">
                  <label className="flex items-center gap-2 text-sm">
                    <Switch
                      checked={form.vegetarian}
                      onCheckedChange={(v) => setForm({ ...form, vegetarian: v })}
                    />
                    Vegetarian
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <Switch
                      checked={form.available}
                      onCheckedChange={(v) => setForm({ ...form, available: v })}
                    />
                    Available
                  </label>
                </div>
                <Button type="submit" className="w-full">
                  Save
                </Button>
              </form>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </Guard>
  );
}

function setFoodFormImage(val, setForm, form) {
  setForm({ ...form, image_url: val });
}
