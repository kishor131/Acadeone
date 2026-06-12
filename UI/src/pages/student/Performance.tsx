import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import {
  BarChart3,
  ClipboardList,
  Target,
  CheckCircle2,
  XCircle,
  FileText,
  Clock,
  TrendingUp,
  BookOpen,
  Trophy,
  AlertTriangle,
} from "lucide-react";
/* ===== Mocked auth + API (logic preserved from original) ===== */
const useAuth = () => ({ User: { _id: "demo" } as { _id: string } });

const getStudentPerformance = async (_id: string) => {
  await new Promise((r) => setTimeout(r, 400));

  return {
    data: {
      data: {
        summary: {
          total_exams: 12,
          overall_percentage: 84,
          passed_exams: 10,
          failed_exams: 2,
          total_assignments: 18,
          on_time_submissions: 15,
        },

        graph_data: {
          weekly: [
            { period: "W1", avg_percentage: 72 },
            { period: "W2", avg_percentage: 78 },
            { period: "W3", avg_percentage: 81 },
            { period: "W4", avg_percentage: 88 },
          ],

          monthly: [
            { period: "Jan", avg_percentage: 70 },
            { period: "Feb", avg_percentage: 76 },
            { period: "Mar", avg_percentage: 82 },
            { period: "Apr", avg_percentage: 79 },
            { period: "May", avg_percentage: 88 },
            { period: "Jun", avg_percentage: 91 },
          ],

          yearly: [
            { period: "2022", avg_percentage: 68 },
            { period: "2023", avg_percentage: 77 },
            { period: "2024", avg_percentage: 84 },
          ],

          by_subject: [
            { subject: "Math", avg_percentage: 88 },
            { subject: "Physics", avg_percentage: 75 },
            { subject: "Chemistry", avg_percentage: 82 },
            { subject: "Biology", avg_percentage: 79 },
            { subject: "English", avg_percentage: 90 },
          ],
        },

        exam_performance: [
          {
            exam_title: "Algebra Mid Term",
            subject: "Math",
            marks_obtained: 45,
            total_marks: 50,
            percentage: 90,
            status: "pass" as const,
            date: "2025-03-12",
          },

          {
            exam_title: "Newtonian Mechanics",
            subject: "Physics",
            marks_obtained: 32,
            total_marks: 50,
            percentage: 64,
            status: "pass" as const,
            date: "2025-04-02",
          },

          {
            exam_title: "Organic Chemistry",
            subject: "Chemistry",
            marks_obtained: 22,
            total_marks: 50,
            percentage: 44,
            status: "fail" as const,
            date: "2025-04-18",
          },
        ],

        assignment_performance: [
          {
            assignment_title: "Quadratic Worksheet",
            subject: "Math",
            marks_obtained: 18,
            total_marks: 20,
            submitted_on_time: true,
            date: "2025-03-05",
          },

          {
            assignment_title: "Lab Report #2",
            subject: "Physics",
            marks_obtained: 14,
            total_marks: 20,
            submitted_on_time: false,
            date: "2025-03-22",
          },

          {
            assignment_title: "Essay: Hamlet",
            subject: "English",
            marks_obtained: null,
            total_marks: 25,
            submitted_on_time: true,
            date: "2025-04-10",
          },
        ],
      },
    },
  };
};

/* ===== Types ===== */

interface Summary {
  total_exams: number;
  overall_percentage: number;
  passed_exams: number;
  failed_exams: number;
  total_assignments: number;
  on_time_submissions: number;
}

interface GraphItem {
  period?: string;
  subject?: string;
  avg_percentage: number;
}

interface ExamPerformance {
  exam_title: string;
  subject: string;
  marks_obtained: number;
  total_marks: number;
  percentage: number;
  status: "pass" | "fail";
  date: string;
}

interface AssignmentPerformance {
  assignment_title: string;
  subject: string;
  marks_obtained: number | null;
  total_marks: number;
  submitted_on_time: boolean;
  date: string;
}

interface GraphData {
  weekly: GraphItem[];
  monthly: GraphItem[];
  yearly: GraphItem[];
  by_subject: GraphItem[];
}

interface PerformanceData {
  summary: Summary;
  exam_performance: ExamPerformance[];
  assignment_performance: AssignmentPerformance[];
  graph_data: GraphData;
}

type ViewType = "weekly" | "monthly" | "yearly";

/* ===== Component ===== */

function Performance() {
  const { User } = useAuth();

  const [data, setData] = useState<PerformanceData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>("");
  const [view, setView] = useState<ViewType>("monthly");

  useEffect(() => {
    fetchPerformance();
  }, []);

  const fetchPerformance = async (): Promise<void> => {
    try {
      const res = await getStudentPerformance(User._id);
      setData(res.data.data);
    } catch (err) {
      setError("Failed to load performance data.");
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex items-center gap-3 text-muted-foreground">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-brand/30 border-t-brand" />
          Loading performance...
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-muted-foreground">
        No performance data available.
      </div>
    );
  }

  const {
    summary,
    exam_performance,
    assignment_performance,
    graph_data,
  } = data;

  const chartData =
    view === "weekly"
      ? graph_data.weekly
      : view === "monthly"
      ? graph_data.monthly
      : graph_data.yearly;

  return (
    <div
      className="min-h-screen bg-background px-4 py-8 md:py-12"
      style={{
        backgroundImage:
          "radial-gradient(circle at top right, rgba(124,58,237,0.08), transparent 30%)",
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="mx-auto max-w-7xl"
      >
        {/* Hero Banner */}

        <div className="mb-8 overflow-hidden rounded-3xl border border-border bg-gradient-to-br from-brand/10 via-card/60 to-[var(--accent-violet)]/10 p-6 md:p-8 backdrop-blur-xl">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-brand to-[var(--accent-violet)] text-brand-foreground shadow-lg shadow-brand/30">
                <BarChart3 className="h-8 w-8" />
              </div>

              <div>
                <h1 className="font-serif text-3xl font-semibold tracking-tight text-foreground md:text-4xl">
                  My Performance
                </h1>

                <p className="mt-1 text-sm text-muted-foreground">
                  Track your exam results and progress
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:flex sm:items-center sm:gap-3">
              <StatPill
                icon={<Trophy className="h-4 w-4 text-brand" />}
                label="Avg Score"
                value={`${summary.overall_percentage}%`}
              />

              <StatPill
                icon={<ClipboardList className="h-4 w-4 text-brand" />}
                label="Exams"
                value={summary.total_exams}
              />
            </div>
          </div>
        </div>

        {/* Summary Cards */}

        <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
          <StatCard
            label="Exams Taken"
            value={summary.total_exams}
            icon={<ClipboardList className="h-5 w-5" />}
          />

          <StatCard
            label="Avg Score"
            value={`${summary.overall_percentage}%`}
            icon={<Target className="h-5 w-5" />}
          />

          <StatCard
            label="Passed"
            value={summary.passed_exams}
            icon={<CheckCircle2 className="h-5 w-5" />}
          />

          <StatCard
            label="Failed"
            value={summary.failed_exams}
            icon={<XCircle className="h-5 w-5" />}
          />

          <StatCard
            label="Assignments"
            value={summary.total_assignments}
            icon={<FileText className="h-5 w-5" />}
          />

          <StatCard
            label="On Time"
            value={summary.on_time_submissions}
            icon={<Clock className="h-5 w-5" />}
          />
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Score Trend */}

          <Section
            icon={<TrendingUp className="h-5 w-5" />}
            title="Score Trend"
            subtitle="Your performance over time"
          >
            <div className="px-6 pb-6 md:px-8">
              <div className="mb-4 inline-flex rounded-xl border border-border bg-input/40 p-1">
                {(["weekly", "monthly", "yearly"] as ViewType[]).map(
                  (v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setView(v)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition-all duration-300 ease-out ${
                        view === v
                          ? "bg-gradient-to-r from-brand to-[var(--accent-violet)] text-brand-foreground shadow-md shadow-brand/30"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {v}
                    </button>
                  )
                )}
              </div>

              <ResponsiveContainer width="100%" height={280}>
                <LineChart
                  data={chartData}
                  margin={{ top: 10, right: 20, left: 0, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="oklch(0.92 0.013 255 / 0.6)"
                  />

                  <XAxis
                    dataKey="period"
                    tick={{
                      fontSize: 12,
                      fill: "oklch(0.554 0.046 257)",
                    }}
                  />

                  <YAxis
                    domain={[0, 100]}
                    tick={{
                      fontSize: 12,
                      fill: "oklch(0.554 0.046 257)",
                    }}
                    unit="%"
                  />

                  <Tooltip
                    contentStyle={{
                      borderRadius: 12,
                      border: "1px solid var(--border)",
                      background: "oklch(0.205 0 0 / 0.95)",
                    }}
                    formatter={(val: number) => [`${val}%`, "Avg Score"]}
                  />

                  <Legend />

                  <Line
                    type="monotone"
                    dataKey="avg_percentage"
                    name="Avg Score"
                    stroke="var(--brand)"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: "var(--brand)" }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Section>

          {/* Subject Performance */}

          <Section
            icon={<BookOpen className="h-5 w-5" />}
            title="Performance by Subject"
            subtitle="Average score across subjects"
          >
            <div className="px-6 pb-6 pt-2 md:px-8">
              <ResponsiveContainer width="100%" height={300}>
                <BarChart
                  data={graph_data.by_subject}
                  margin={{ top: 10, right: 20, left: 0, bottom: 0 }}
                >
                  <defs>
                    <linearGradient
                      id="barGrad"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop offset="0%" stopColor="var(--brand)" />
                      <stop
                        offset="100%"
                        stopColor="var(--accent-violet)"
                      />
                    </linearGradient>
                  </defs>

                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="oklch(0.92 0.013 255 / 0.6)"
                  />

                  <XAxis
                    dataKey="subject"
                    tick={{
                      fontSize: 12,
                      fill: "oklch(0.554 0.046 257)",
                    }}
                  />

                  <YAxis
                    domain={[0, 100]}
                    tick={{
                      fontSize: 12,
                      fill: "oklch(0.554 0.046 257)",
                    }}
                    unit="%"
                  />

                  <Tooltip
                    contentStyle={{
                      borderRadius: 12,
                      border: "1px solid var(--border)",
                      background: "oklch(0.205 0 0 / 0.95)",
                    }}
                    formatter={(val: number) => [`${val}%`, "Avg Score"]}
                  />

                  <Bar
                    dataKey="avg_percentage"
                    name="Avg Score"
                    fill="url(#barGrad)"
                    radius={[8, 8, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Section>
        </div>
      </motion.div>
    </div>
  );
}

/* ===== Helpers ===== */

const Section: React.FC<{
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  children: React.ReactNode;
}> = ({ icon, title, subtitle, children }) => (
  <motion.section
    initial={{ opacity: 0, y: 16 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.5, delay: 0.05 }}
    className="overflow-hidden rounded-2xl border border-border bg-card/80 shadow-sm backdrop-blur-xl transition-all hover:border-brand/30 hover:shadow-lg hover:shadow-brand/10"
  >
    <div className="flex items-center gap-3 border-b border-border px-6 py-5 md:px-8">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand/30 to-[var(--accent-violet)]/30 text-brand ring-1 ring-brand/30">
        {icon}
      </div>

      <div>
        <h2 className="font-serif text-xl font-semibold text-foreground">
          {title}
        </h2>

        <p className="text-xs text-muted-foreground">{subtitle}</p>
      </div>
    </div>

    {children}
  </motion.section>
);

const StatPill: React.FC<{
  icon: React.ReactNode;
  label: string;
  value: string | number;
}> = ({ icon, label, value }) => (
  <div className="inline-flex items-center gap-2 rounded-full border border-brand/30 bg-card/60 px-4 py-2 text-sm backdrop-blur-xl">
    {icon}

    <span className="text-muted-foreground">{label}:</span>

    <strong className="font-semibold text-foreground">{value}</strong>
  </div>
);

const StatCard: React.FC<{
  label: string;
  value: string | number;
  icon: React.ReactNode;
}> = ({ label, value, icon }) => (
  <motion.div
    initial={{ opacity: 0, y: 12 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.4 }}
    className="group rounded-2xl border border-border bg-card/80 p-4 shadow-sm backdrop-blur-xl transition-all duration-300 ease-out hover:-translate-y-1 hover:border-brand/40 hover:shadow-lg hover:shadow-brand/20"
  >
    <div className="flex items-center gap-3">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand/20 to-[var(--accent-violet)]/20 text-brand ring-1 ring-brand/30">
        {icon}
      </div>

      <div className="min-w-0">
        <h2 className="font-serif text-2xl font-semibold leading-none text-foreground">
          {value}
        </h2>

        <p className="mt-1 truncate text-xs text-muted-foreground">
          {label}
        </p>
      </div>
    </div>
  </motion.div>
);

export default Performance;