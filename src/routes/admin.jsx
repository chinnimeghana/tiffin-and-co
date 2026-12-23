import { Outlet, createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/admin")({
  component: () => (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <Outlet />
    </div>
  ),
});
