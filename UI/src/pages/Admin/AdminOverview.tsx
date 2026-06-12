import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  ChevronRight,
  Users,
  BookOpen,
  Shield,
  Loader2,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { getAllUsers } from "../../services/api";

interface Stat {
  label: string;
  value: number;
  delta: string;
}

const activity = [
  { title: "12 new student registrations", time: "30m ago" },
  { title: "Course 'AI Basics' published", time: "2h ago" },
  { title: "System backup completed", time: "Yesterday" },
];

const quickActions = [
  { label: "Users", icon: Users, path: "/admin/Users" },
  { label: "Courses", icon: BookOpen, path: "/admin/courses" },
  { label: "Permissions", icon: Shield, path: "/admin/permissions" },
];

export default function AdminOverview() {
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [totalUsers, setTotalUsers] = useState(0);
  const [totalCourses, setTotalCourses] = useState(0);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setLoading(true);

        // Users
        const usersRes = await getAllUsers();
        setTotalUsers(usersRes?.data?.data?.length || 0);

        // Courses
        const coursesRes = await fetch(
          `${
            import.meta.env.VITE_API_URL ||
            "http://localhost:5000/api"
          }/courses`
        );

        const coursesData = await coursesRes.json();

        setTotalCourses(coursesData?.data?.length || 0);
      } catch (error) {
        console.error("Dashboard fetch error:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  const stats: Stat[] = [
    {
      label: "Total Users",
      value: totalUsers,
      delta: "Registered users",
    },
    {
      label: "Total Courses",
      value: totalCourses,
      delta: "Available courses",
    },
  ];

  return (
    <div className="space-y-8">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="flex flex-wrap items-end justify-between gap-4"
      >
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-brand">
            Admin Dashboard
          </div>

          <h1 className="mt-2 font-serif text-3xl font-bold text-slate-700 sm:text-4xl">
            Welcome Back 👋
          </h1>

          <p className="mt-2 text-sm text-muted-foreground">
            Monitor users, courses, and manage your institution from one place.
          </p>
        </div>

        <button
          onClick={() => navigate("/admin/Users")}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand to-accent-violet px-4 py-2.5 text-sm font-medium text-white shadow-lg shadow-brand/30 transition hover:opacity-95"
        >
          Manage Users
          <ChevronRight className="h-4 w-4" />
        </button>
      </motion.div>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2">
        {loading ? (
          <div className="col-span-full flex items-center justify-center rounded-2xl border border-border bg-card/70 p-8">
            <Loader2 className="h-6 w-6 animate-spin text-brand" />
          </div>
        ) : (
          stats.map((stat, index) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              className="rounded-2xl border border-border bg-card/80 p-6 shadow-sm backdrop-blur"
            >
              <p className="text-sm font-medium text-muted-foreground">
                {stat.label}
              </p>

              <h2 className="mt-2 font-serif text-4xl font-bold text-slate-700">
                {stat.value}
              </h2>

              <p className="mt-2 text-xs font-medium text-brand">
                {stat.delta}
              </p>
            </motion.div>
          ))
        )}
      </div>

      {/* Quick Actions */}
      <div>
        <h2 className="mb-4 font-serif text-xl font-semibold text-slate-700">
          Quick Actions
        </h2>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {quickActions.map((action, index) => {
            const Icon = action.icon;

            return (
              <motion.button
                key={action.label}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15 + index * 0.06 }}
                onClick={() => navigate(action.path)}
                className="flex flex-col items-center gap-3 rounded-2xl border border-border bg-card/80 p-5 transition-all hover:border-brand/40 hover:bg-brand/5 hover:shadow-md"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-brand/15 to-accent-violet/15">
                  <Icon className="h-5 w-5 text-brand" />
                </div>

                <span className="text-sm font-medium text-foreground">
                  {action.label}
                </span>
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* Recent Activity */}
      <div className="rounded-2xl border border-border bg-card/80 p-6 shadow-sm backdrop-blur">
        <h2 className="font-serif text-xl font-semibold text-slate-700">
          Recent Activity
        </h2>

        <ul className="mt-5 space-y-3">
          {activity.map((item, index) => (
            <motion.li
              key={index}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: index * 0.08 }}
              className="flex items-center justify-between rounded-xl border border-border bg-input/30 px-4 py-3"
            >
              <span className="text-sm text-foreground">
                {item.title}
              </span>

              <span className="text-xs text-muted-foreground">
                {item.time}
              </span>
            </motion.li>
          ))}
        </ul>
      </div>
    </div>
  );
}