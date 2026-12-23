import { pageMetadata } from "@/lib/page-metadata";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { backend } from "@/lib/backend/adapter";
import { errMsg } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Guard } from "@/components/Guard";

export const Route = createFileRoute("/admin/categories")({
  head: () => pageMetadata("Categories — Tiffin & Co.", "Manage food categories and menu visibility."),
  component: Categories,
});

function Categories() {
  const qc = useQueryClient();
  const { data } = useQuery({
    queryKey: ["admin-categories"],
    queryFn: async () => (await backend.adminCategories()).data ?? [],
  });
  const [editing, setEditing] = useState({ name: "", description: "" });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["admin-categories"] });
    qc.invalidateQueries({ queryKey: ["categories"] });
  };

  const save = async (e) => {
    e.preventDefault();
    if (editing.name.trim().length < 2) {
      toast.error("Name must be at least 2 characters.");
      return;
    }
    const row = { name: editing.name.trim(), description: editing.description.trim() };
    const { error } = await backend.adminSaveCategory(row, editing.id ?? null);
    if (error) {
      toast.error(errMsg(error));
      return;
    }
    toast.success(editing.id ? "Category updated" : "Category added");
    setEditing({ name: "", description: "" });
    refresh();
  };

  return (
    <Guard admin>
      <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
        <div>
          <h1 className="text-4xl font-semibold">Categories</h1>
          <ul className="mt-6 divide-y rounded-2xl border bg-card">
            {data?.map((c) => (
              <li key={c.id} className="flex items-center gap-4 p-4">
                <div className="flex-1">
                  <p className="font-semibold">{c.name}</p>
                  <p className="text-sm text-muted-foreground">{c.description}</p>
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <Switch
                    checked={c.active}
                    onCheckedChange={async (v) => {
                      const { error } = await backend.adminSaveCategory({ active: v }, c.id);
                      if (error) toast.error(errMsg(error));
                      refresh();
                    }}
                  />
                  {c.active ? "Active" : "Hidden"}
                </label>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setEditing({ id: c.id, name: c.name, description: c.description || "" })
                  }
                >
                  Edit
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={async () => {
                    if (!confirm(`Delete ${c.name}?`)) return;
                    const { error } = await backend.adminDeleteCategory(c.id);
                    if (error) toast.error(errMsg(error));
                    else toast.success("Deleted");
                    refresh();
                  }}
                >
                  Delete
                </Button>
              </li>
            ))}
          </ul>
        </div>
        <form onSubmit={save} className="h-fit space-y-3 rounded-2xl border bg-card p-6 shadow-card">
          <h2 className="text-xl font-semibold">{editing.id ? "Edit category" : "New category"}</h2>
          <Input
            aria-label="Name"
            placeholder="Name"
            value={editing.name}
            onChange={(e) => setEditing({ ...editing, name: e.target.value })}
          />
          <Input
            aria-label="Description"
            placeholder="Description"
            value={editing.description}
            onChange={(e) => setEditing({ ...editing, description: e.target.value })}
          />
          <div className="flex gap-2">
            <Button type="submit">{editing.id ? "Save" : "Add"}</Button>
            {editing.id && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => setEditing({ name: "", description: "" })}
              >
                Cancel
              </Button>
            )}
          </div>
        </form>
      </div>
    </Guard>
  );
}
