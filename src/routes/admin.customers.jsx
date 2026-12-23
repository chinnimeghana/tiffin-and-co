import { pageMetadata } from "@/lib/page-metadata";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { backend } from "@/lib/backend/adapter";
import { errMsg } from "@/lib/api";
import { Guard } from "@/components/Guard";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/admin/customers")({
  head: () => pageMetadata("Users — Tiffin & Co.", "Approve or remove customer accounts."),
  component: Users,
});

function Users() {
  const qc = useQueryClient();
  const [confirming, setConfirming] = useState(null);

  const { data, isLoading } = useQuery({
    queryKey: ["admin-customers"],
    queryFn: async () => (await backend.adminUsers()).data ?? [],
  });

  const refresh = () => qc.invalidateQueries({ queryKey: ["admin-customers"] });

  const toggleApproval = async (id) => {
    const { error } = await backend.adminToggleUserApproval(id);
    if (error) return toast.error(errMsg(error));
    toast.success("Account approval updated");
    refresh();
  };

  const remove = async (id) => {
    const { error } = await backend.adminDeleteUser(id);
    if (error) return toast.error(errMsg(error));
    toast.success("User deleted");
    setConfirming(null);
    refresh();
  };

  return (
    <Guard admin>
      <div>
        <h1 className="text-4xl font-semibold">Users</h1>
        <p className="mt-1 text-muted-foreground">
          Manage customer and vendor account access.
        </p>
        {isLoading && <p className="mt-6 text-muted-foreground">Loading…</p>}
        <div className="mt-6 overflow-x-auto rounded-2xl border bg-card">
          <table className="w-full text-sm">
            <thead className="bg-muted text-left">
              <tr>
                <th className="p-3">Name</th>
                <th className="p-3">Email</th>
                <th className="p-3">Phone</th>
                <th className="p-3">Role</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {data?.map((c) => (
                <tr key={c.id} className="border-t">
                  <td className="p-3 font-semibold">
                    {c.full_name || "—"}
                    {c.isAdmin && (
                      <span className="ml-2 rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">
                        Admin
                      </span>
                    )}
                  </td>
                  <td className="p-3">{c.email}</td>
                  <td className="p-3">{c.phone || "—"}</td>
                  <td className="p-3">{c.account_type}</td>
                  <td className="p-3">
                    {c.isAdmin || c.approved ? (
                      "Approved"
                    ) : (
                      <span className="font-semibold text-warning">Pending</span>
                    )}
                  </td>
                  <td className="p-3 text-right">
                    <div className="flex justify-end gap-2">
                      {!c.isAdmin && (
                        <>
                          <Button
                            variant={c.approved ? "outline" : "default"}
                            size="sm"
                            onClick={() => toggleApproval(c.id)}
                          >
                            {c.approved ? "Revoke" : "Approve"}
                          </Button>
                          {confirming === c.id ? (
                            <>
                              <Button variant="destructive" size="sm" onClick={() => remove(c.id)}>
                                Confirm delete
                              </Button>
                              <Button variant="ghost" size="sm" onClick={() => setConfirming(null)}>
                                Cancel
                              </Button>
                            </>
                          ) : (
                            <Button variant="outline" size="sm" onClick={() => setConfirming(c.id)}>
                              Delete
                            </Button>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {data && !data.length && (
                <tr>
                  <td className="p-4 text-muted-foreground" colSpan={6}>
                    No users yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </Guard>
  );
}
