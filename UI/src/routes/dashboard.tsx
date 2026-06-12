import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import DashboardLayout from "../../src/components/layout/DashboardLayout";

export const Route = createFileRoute("/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — Acadeone" },
      { name: "description", content: "Role-aware dashboard for students, teachers and admins." },
    ],
  }),
  component: DashboardPage,
});

type Role = "student" | "teacher" | "admin";

function DashboardPage() {
  const [role, setRole] = useState<Role>("student");

  return (
    <div>
      {/* Demo role switcher — remove in your project */}
      <div className="fixed right-4 top-20 z-40 flex gap-1 rounded-xl border border-border bg-surface-elevated/80 p-1 backdrop-blur-xl">
        {(["student", "teacher", "admin"] as Role[]).map((r) => (
          <button
            key={r}
            onClick={() => setRole(r)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition ${
              role === r
                ? "bg-gradient-to-r from-brand to-accent-violet text-brand-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {r}
          </button>
        ))}
      </div>
      <DashboardLayout role={role} />
    </div>
  );
}
