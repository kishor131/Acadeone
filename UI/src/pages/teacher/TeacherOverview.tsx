import { motion } from "framer-motion";
import {
  ChevronRight,
  PlusCircle,
  ClipboardList,
  BarChart3,
  Users,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/useAuth";
import { useEffect, useState } from "react";
import { getCourses, getAllExams } from "../../services/api";

type Activity = {
  _id: string;
  action: string;
  description: string;
  timestamp: Date;
};

const quickActions = [
  {
    label: "Create Exam",
    icon: PlusCircle,
    path: "/teacher/create-exam",
  },
  {
    label: "Manage Assignments",
    icon: ClipboardList,
    path: "/teacher/manage-assignments",
  },
  {
    label: "View Reports",
    icon: BarChart3,
    path: "/teacher/reports",
  },
  {
    label: "Subjects",
    icon: Users,
    path: "/teacher/subjects",
  },
];

export default function TeacherOverview() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [stats, setStats] = useState({
    activeExams: 0,
    subjectCount: 0,
  });

  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?._id) return;
    fetchDashboardData();
  }, [user?._id]);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);

      // =========================
      // SUBJECT COUNT
      // =========================
      const coursesRes = await getCourses();
      const courses = coursesRes?.data?.data || [];

      let subjectCount = 0;

      courses.forEach((course: any) => {
        const teacherAllocation = course.assignedTeachers?.find(
          (t: any) => t.teacherId === user?._id
        );

        if (teacherAllocation) {
          subjectCount +=
            teacherAllocation.subjectAssignments?.length || 0;
        }
      });

      // =========================
      // ACTIVE EXAMS COUNT
      // =========================
      const examsRes = await getAllExams();

      const exams =
        examsRes?.data?.data ||
        examsRes?.data ||
        [];

      const now = new Date();

      const activeExams = Array.isArray(exams)
        ? exams.filter((exam: any) => {
            const start = new Date(exam.start_time);
            const end = new Date(exam.end_time);

            return now >= start && now <= end;
          }).length
        : 0;

      setStats({
        activeExams,
        subjectCount,
      });

      // =========================
      // RECENT ACTIVITIES
      // =========================
      try {
        const activitiesRes = await fetch(
          `/api/teacher/${user?._id}/activities?limit=5`
        );

        const activitiesData = await activitiesRes.json();

        setActivities(
          activitiesData.activities || []
        );
      } catch {
        setActivities([]);
      }
    } catch (error) {
      console.error(
        "Error fetching dashboard data:",
        error
      );
    } finally {
      setLoading(false);
    }
  };

  const formatTime = (timestamp: Date) => {
    const now = new Date();
    const diff =
      now.getTime() -
      new Date(timestamp).getTime();

    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;

    return new Date(timestamp).toLocaleDateString();
  };

  return (
    <div className="space-y-6">
      {/* HERO */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="overflow-hidden rounded-3xl border border-border bg-gradient-to-br from-brand/10 via-card/60 to-[var(--accent-violet)]/10 p-6 md:p-8 backdrop-blur"
      >
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Teacher Overview
            </div>

            <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-slate-700 md:text-4xl">
              Welcome back, {user?.name} 👋
            </h1>

            <p className="mt-1 text-sm text-muted-foreground">
              Here's an overview of your exams and subjects.
            </p>
          </div>

          <button
            onClick={() =>
              navigate("/teacher/create-exam")
            }
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand to-[var(--accent-violet)] px-5 py-3 font-semibold text-brand-foreground shadow-lg shadow-brand/30 transition-all hover:shadow-xl hover:shadow-brand/40"
          >
            Create Exam
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </motion.div>

      {/* STATS */}
      <div className="grid gap-4 sm:grid-cols-2">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0 }}
          className="rounded-2xl border border-border/60 bg-surface-elevated/70 p-5 backdrop-blur-xl"
        >
          <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Active Exams
          </div>

          <div className="mt-2 text-2xl font-semibold text-foreground">
            {loading ? "..." : stats.activeExams}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.07 }}
          className="rounded-2xl border border-border/60 bg-surface-elevated/70 p-5 backdrop-blur-xl"
        >
          <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Subjects Teaching
          </div>

          <div className="mt-2 text-2xl font-semibold text-foreground">
            {loading ? "..." : stats.subjectCount}
          </div>
        </motion.div>
      </div>

      {/* QUICK ACTIONS */}
      <div>
        <h2 className="mb-3 font-serif text-lg font-semibold text-slate-700">
          Quick Actions
        </h2>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {quickActions.map((a, i) => {
            const Icon = a.icon;

            return (
              <motion.button
                key={a.label}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  delay: 0.2 + i * 0.06,
                }}
                onClick={() =>
                  navigate(a.path)
                }
                className="flex flex-col items-center gap-2 rounded-2xl border border-border/60 bg-surface-elevated/70 p-4 text-sm font-medium text-foreground transition hover:border-brand/40 hover:bg-brand/5"
              >
                <Icon className="h-5 w-5 text-brand" />
                {a.label}
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* RECENT ACTIVITY */}
      <div className="rounded-2xl border border-border/60 bg-surface-elevated/70 p-5 backdrop-blur-xl">
        <div className="font-serif text-lg font-semibold text-slate-700">
          Recent Activity
        </div>

        <ul className="mt-4 space-y-3">
          {loading ? (
            <li className="text-sm text-muted-foreground">
              Loading activities...
            </li>
          ) : activities.length === 0 ? (
            <li className="text-sm text-muted-foreground">
              No activities yet. Start creating exams or assignments!
            </li>
          ) : (
            activities.map((a) => (
              <li
                key={a._id}
                className="flex items-center justify-between rounded-xl border border-border/40 bg-input/30 px-4 py-3 text-sm"
              >
                <span className="text-foreground">
                  {a.description}
                </span>

                <span className="text-xs text-muted-foreground">
                  {formatTime(a.timestamp)}
                </span>
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  );
}