import { motion } from "framer-motion";
import { ChevronRight, BookOpen, ClipboardList, BarChart3, Calendar } from "lucide-react";
import { useNavigate } from "react-router-dom";

const stats = [
  { label: "Enrolled Courses", value: "6",    delta: "+1 this term" },
  { label: "Pending Tasks",    value: "4",    delta: "2 due this week" },
  { label: "Attendance",       value: "94%",  delta: "+2% vs last month" },
  { label: "GPA",              value: "3.8",  delta: "On track" },
];

const activity = [
  { title: "Submitted: Calculus Assignment 3",    time: "2h ago" },
  { title: "New grade posted: Physics Lab",       time: "Yesterday" },
  { title: "Joined study group: Data Structures", time: "2d ago" },
];

const quickActions = [
  { label: "My Courses",   icon: BookOpen,     path: "/student/courses" },
  { label: "Assignments",  icon: ClipboardList, path: "/student/submit-assignment" },
  { label: "Grades",       icon: BarChart3,    path: "/student/grades" },
  { label: "Schedule",     icon: Calendar,     path: "/student/schedule" },
];

export default function StudentOverview() {
  const navigate = useNavigate();

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}
        className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-xs font-medium uppercase tracking-wider text-brand">Student · Overview</div>
          <h1 className="mt-1 text-2xl font-semibold text-foreground sm:text-3xl">Welcome back, Alex 👋</h1>
          <p className="mt-1 text-sm text-muted-foreground">Here's what's happening with your learning today.</p>
        </div>
        <button onClick={() => navigate("/student/courses")}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand to-accent-violet px-4 py-2.5 text-sm font-medium text-brand-foreground shadow-lg shadow-brand/30 transition hover:opacity-95">
          Continue Learning <ChevronRight className="h-4 w-4" />
        </button>
      </motion.div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((s, i) => (
          <motion.div key={s.label} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }}
            className="rounded-2xl border border-border/60 bg-surface-elevated/70 p-5 backdrop-blur-xl">
            <div className="text-xs font-medium text-muted-foreground">{s.label}</div>
            <div className="mt-2 text-2xl font-semibold text-foreground">{s.value}</div>
            <div className="mt-1 text-xs text-brand">{s.delta}</div>
          </motion.div>
        ))}
      </div>

      <div>
        <h2 className="mb-3 text-sm font-semibold text-foreground">Quick Actions</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {quickActions.map((a, i) => {
            const Icon = a.icon;
            return (
              <motion.button key={a.label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 + i * 0.06 }} onClick={() => navigate(a.path)}
                className="flex flex-col items-center gap-2 rounded-2xl border border-border/60 bg-surface-elevated/70 p-4 text-sm font-medium text-foreground transition hover:border-brand/40 hover:bg-brand/5">
                <Icon className="h-5 w-5 text-brand" />
                {a.label}
              </motion.button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-border/60 bg-surface-elevated/70 p-5 backdrop-blur-xl lg:col-span-2">
          <div className="text-sm font-semibold text-foreground">Recent Activity</div>
          <ul className="mt-4 space-y-3">
            {activity.map((a, i) => (
              <li key={i} className="flex items-center justify-between rounded-xl border border-border/40 bg-input/30 px-4 py-3 text-sm">
                <span className="text-foreground">{a.title}</span>
                <span className="text-xs text-muted-foreground">{a.time}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-2xl border border-border/60 bg-linear-to-br from-brand/10 to-accent-violet/10 p-5 backdrop-blur-xl">
          <div className="text-sm font-semibold text-foreground">Quick Tip</div>
          <p className="mt-2 text-sm text-muted-foreground">Block 25-minute focus sessions to ace your next assignment.</p>
        </div>
      </div>
    </div>
  );
}