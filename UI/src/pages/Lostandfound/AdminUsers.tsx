import React, { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  GraduationCap,
  Shield,
  Search,
  Trash2,
  UserCheck,
  UserX,
  Users as UsersIcon,
} from "lucide-react";



type UserRole = "Student" | "Teacher" | "Admin";
type UserStatus = "Active" | "Banned";

interface User {
  _id: string;
  UserId: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  itemCount?: number;
}

const demoUsers: User[] = [
  {
    _id: "1",
    UserId: "STU102",
    name: "Alex Morgan",
    email: "alex@student.edu",
    role: "Student",
    status: "Active",
    itemCount: 4,
  },
  {
    _id: "2",
    UserId: "TCH221",
    name: "Sarah Johnson",
    email: "sarah@teacher.edu",
    role: "Teacher",
    status: "Active",
    itemCount: 2,
  },
  {
    _id: "3",
    UserId: "ADM001",
    name: "Michael Scott",
    email: "admin@acadeone.edu",
    role: "Admin",
    status: "Banned",
    itemCount: 0,
  },
  {
    _id: "4",
    UserId: "STU145",
    name: "Priya Nair",
    email: "priya@student.edu",
    role: "Student",
    status: "Active",
    itemCount: 7,
  },
  {
    _id: "5",
    UserId: "TCH318",
    name: "Daniel Reyes",
    email: "daniel@teacher.edu",
    role: "Teacher",
    status: "Active",
    itemCount: 1,
  },
];

function AdminUsers() {
  const [users, setUsers] = useState<User[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterRole, setFilterRole] = useState<
    "all" | "student" | "teacher" | "admin"
  >("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        setLoading(true);
        // REAL API: const response = await api.get("/Users"); setUsers(response.data.data);
        setTimeout(() => {
          setUsers(demoUsers);
          setLoading(false);
        }, 700);
      } catch (error) {
        console.error("Error fetching Users", error);
        setLoading(false);
      }
    };
    fetchUsers();
  }, []);

  const filteredUsers = useMemo(() => {
    return users.filter((user) => {
      const q = searchTerm.trim().toLowerCase();
      const matchesSearch =
        q.length === 0 ||
        user.name.toLowerCase().includes(q) ||
        user.email.toLowerCase().includes(q) ||
        user.UserId.toLowerCase().includes(q);
      const matchesRole =
        filterRole === "all" || user.role.toLowerCase() === filterRole;
      return matchesSearch && matchesRole;
    });
  }, [users, searchTerm, filterRole]);

  const handleStatusChange = (id: string, newStatus: UserStatus) => {
    setUsers((prev) =>
      prev.map((u) => (u._id === id ? { ...u, status: newStatus } : u)),
    );
  };

  const handleDelete = (id: string) => {
    if (!window.confirm("Delete this user permanently?")) return;
    setUsers((prev) => prev.filter((u) => u._id !== id));
  };

  const stats = [
    { label: "Total Users", value: users.length, icon: UsersIcon },
    {
      label: "Students",
      value: users.filter((u) => u.role === "Student").length,
      icon: GraduationCap,
    },
    {
      label: "Admins",
      value: users.filter((u) => u.role === "Admin").length,
      icon: Shield,
    },
    {
      label: "Active",
      value: users.filter((u) => u.status === "Active").length,
      icon: UserCheck,
    },
  ];

  const roleStyles = (role: UserRole) => {
    switch (role) {
      case "Admin":
        return "bg-brand/15 text-brand ring-1 ring-brand/30";
      case "Teacher":
        return "bg-sky-500/10 text-sky-600 ring-1 ring-sky-500/20";
      default:
        return "bg-emerald-500/10 text-emerald-600 ring-1 ring-emerald-500/20";
    }
  };

  const statusStyles = (status: UserStatus) =>
    status === "Active"
      ? "bg-emerald-500/15 text-emerald-600 ring-1 ring-emerald-500/30"
      : "bg-destructive/15 text-destructive ring-1 ring-destructive/30";

  return (
    <div className="space-y-6">
      {/* HERO */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="overflow-hidden rounded-3xl border border-border bg-gradient-to-br from-brand/10 via-card/60 to-accent-violet/10 p-6 backdrop-blur md:p-8"
      >
        <div className="flex items-start gap-4">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand to-accent-violet text-brand-foreground shadow-lg shadow-brand/30">
            <UsersIcon className="h-7 w-7" />
          </div>
          <div>
            <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-brand/20 bg-brand/10 px-3 py-1 text-xs font-medium text-brand">
              <Shield className="h-3.5 w-3.5" />
              User Administration
            </div>
            <h1 className="font-serif text-3xl font-semibold tracking-tight text-foreground md:text-4xl">
              Manage Users
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Monitor and manage all users inside the Lost &amp; Found module.
            </p>
          </div>
        </div>
      </motion.div>

      {/* STATS */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex items-center gap-4 rounded-2xl border border-border bg-card/70 p-4 shadow-sm backdrop-blur transition hover:border-brand/40"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-brand/15 to-accent-violet/15 text-brand">
                <Icon className="h-5 w-5" />
              </div>
              <div>
                <div className="font-serif text-2xl font-semibold text-slate-700">
                  {stat.value}
                </div>
                <div className="text-xs uppercase tracking-wider text-muted-foreground">
                  {stat.label}
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* FILTERS */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.08 }}
        className="rounded-3xl border border-border/60 bg-card/60 p-5 shadow-xl backdrop-blur-xl"
      >
        <div className="flex flex-col gap-4 lg:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search by name, email, or User ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full rounded-2xl border border-border bg-input/40 py-3 pl-11 pr-4 text-sm text-foreground outline-none transition focus:border-brand focus:ring-4 focus:ring-brand/20"
            />
          </div>

          <div className="inline-flex rounded-2xl border border-border bg-input/40 p-1">
            {(["all", "student", "teacher", "admin"] as const).map((r) => (
              <button
                key={r}
                onClick={() => setFilterRole(r)}
                className={`rounded-xl px-4 py-2 text-xs font-medium capitalize transition-all ${
                  filterRole === r
                    ? "bg-gradient-to-r from-brand to-accent-violet text-brand-foreground shadow-md shadow-brand/30"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {r === "all" ? "All Roles" : `${r}s`}
              </button>
            ))}
          </div>
        </div>
      </motion.div>

      {/* TABLE */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15 }}
        className="overflow-hidden rounded-3xl border border-border/60 bg-card/60 shadow-2xl shadow-brand/5 backdrop-blur-xl"
      >
        <div className="flex items-center justify-between border-b border-border/60 px-6 py-4">
          <h2 className="font-serif text-lg font-semibold text-slate-700">
            All Users
          </h2>
          <span className="text-xs text-muted-foreground">
            Showing{" "}
            <strong className="text-foreground">{filteredUsers.length}</strong>{" "}
            user{filteredUsers.length === 1 ? "" : "s"}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="border-b border-border/50 bg-gradient-to-r from-brand/5 to-accent-violet/5">
              <tr>
                {["User", "Role", "Reports", "Status"].map((h) => (
                  <th
                    key={h}
                    className="px-6 py-4 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground"
                  >
                    {h}
                  </th>
                ))}
                <th className="px-6 py-4 text-right text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Actions
                </th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-6 py-16 text-center text-sm text-muted-foreground"
                  >
                    Loading Users...
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-16 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <UsersIcon className="h-12 w-12 text-muted-foreground/40" />
                      <div>
                        <h3 className="font-serif text-lg font-semibold text-foreground">
                          No Users Found
                        </h3>
                        <p className="text-sm text-muted-foreground">
                          Try adjusting your search or filters.
                        </p>
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredUsers.map((user, index) => (
                  <motion.tr
                    key={user._id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.04 }}
                    className="border-b border-border/40 transition-colors hover:bg-brand/5"
                  >
                    <td className="px-6 py-5">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand to-accent-violet text-xs font-semibold text-brand-foreground shadow-md shadow-brand/30">
                          {user.name
                            .split(" ")
                            .map((n) => n[0])
                            .join("")
                            .slice(0, 2)
                            .toUpperCase()}
                        </div>
                        <div>
                          <div className="font-medium text-foreground">
                            {user.name}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {user.email}
                          </div>
                          <div className="mt-0.5 font-mono text-[11px] text-brand">
                            {user.UserId}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="px-6 py-5">
                      <span
                        className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${roleStyles(user.role)}`}
                      >
                        {user.role}
                      </span>
                    </td>

                    <td className="px-6 py-5">
                      <span className="rounded-full border border-border bg-input/40 px-2.5 py-1 text-xs text-muted-foreground">
                        {user.itemCount || 0} reports
                      </span>
                    </td>

                    <td className="px-6 py-5">
                      <span
                        className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${statusStyles(user.status)}`}
                      >
                        {user.status}
                      </span>
                    </td>

                    <td className="px-6 py-5">
                      <div className="flex items-center justify-end gap-2">
                        {user.status === "Active" ? (
                          <button
                            onClick={() =>
                              handleStatusChange(user._id, "Banned")
                            }
                            className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-xs font-medium text-destructive transition hover:border-destructive/40 hover:bg-destructive/10"
                          >
                            <UserX className="h-3.5 w-3.5" />
                            Ban
                          </button>
                        ) : (
                          <button
                            onClick={() =>
                              handleStatusChange(user._id, "Active")
                            }
                            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-brand to-accent-violet px-3 py-2 text-xs font-medium text-brand-foreground shadow-md shadow-brand/30 transition hover:opacity-95"
                          >
                            <UserCheck className="h-3.5 w-3.5" />
                            Activate
                          </button>
                        )}

                        <button
                          onClick={() => handleDelete(user._id)}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-input/40 text-muted-foreground transition hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
                          aria-label="Delete user"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </motion.tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </motion.div>
    </div>
  );
}

export default AdminUsers;
