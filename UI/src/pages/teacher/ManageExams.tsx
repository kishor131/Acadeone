import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  ClipboardList,
  Plus,
  Trash2,
  BarChart3,
  Clock,
  CalendarDays,
  FileText,
  Search,
  Inbox,
  Sparkles,
  CheckCircle2,
  Timer,
  CalendarClock,
} from "lucide-react";
import { getAllExams, deleteExam } from "../../services/api";

interface Question {
  _id?: string;
}

interface Exam {
  _id: string;
  title: string;
  subject: string;
  duration: number;
  total_marks: number;
  questions: Question[];
  start_time: string;
  end_time: string;
}

type ExamStatus = "upcoming" | "active" | "completed";

const inputBase =
  "w-full rounded-xl bg-input/60 border border-border px-4 py-3 text-foreground placeholder:text-muted-foreground outline-none transition-all duration-200 focus:border-brand focus:bg-input focus:ring-4 focus:ring-brand/20 hover:border-brand/40";

const getExamStatus = (exam: Exam): ExamStatus => {
  const now = new Date();
  const start = new Date(exam.start_time);
  const end = new Date(exam.end_time);

  if (now < start) return "upcoming";
  if (now > end) return "completed";

  return "active";
};

const ManageExams: React.FC = () => {
  const navigate = useNavigate();

  const [exams, setExams] = useState<Exam[]>([]);
  const [filter, setFilter] = useState<"all" | ExamStatus>("all");
  const [query, setQuery] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const response = await getAllExams();
        // Handle different response formats
        const examsData = response?.data?.data || response?.data || response || [];
        // Ensure it's an array
        setExams(Array.isArray(examsData) ? examsData : []);
        console.log('Exams loaded:', examsData);
      } catch (e) {
        console.error('Failed to fetch exams:', e);
        // Set empty array on error to prevent .forEach error
        setExams([]);
      }
    })();
  }, []);

  const handleDelete = async (id: string) => {
    if (!window.confirm("Delete this exam? This cannot be undone.")) {
      return;
    }

    try {
      await deleteExam(id);
      setExams((prev) => prev.filter((x) => x._id !== id));
    } catch (e) {
      console.error(e);
    }
  };

  const counts = useMemo(() => {
    const c = {
      upcoming: 0,
      active: 0,
      completed: 0,
    };

    exams.forEach((e) => {
      c[getExamStatus(e)]++;
    });

    return c;
  }, [exams]);

  const visibleExams = useMemo(() => {
    const q = query.trim().toLowerCase();

    return exams.filter((e) => {
      const matchStatus =
        filter === "all" || getExamStatus(e) === filter;

      const matchQuery =
        !q ||
        e.title.toLowerCase().includes(q) ||
        e.subject.toLowerCase().includes(q);

      return matchStatus && matchQuery;
    });
  }, [exams, filter, query]);

  return (
    <div className="min-h-screen px-4 py-8 md:py-12">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="mx-auto max-w-7xl"
      >
        {/* HERO */}
        <div className="mb-8 overflow-hidden rounded-3xl border border-border bg-gradient-to-br from-brand/10 via-card/60 to-[var(--accent-violet)]/10 p-6 md:p-8 backdrop-blur">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">

            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-brand to-[var(--accent-violet)] text-brand-foreground shadow-lg shadow-brand/30">
                <ClipboardList className="h-8 w-8" />
              </div>

              <div>
                <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  <Sparkles className="h-3.5 w-3.5" />
                  Exams
                </div>

                <h1 className="font-serif text-3xl font-semibold tracking-tight text-slate-700 md:text-4xl">
                  Manage Exams
                </h1>

                <p className="mt-1 text-sm text-muted-foreground">
                  Create, monitor and review every exam in one place.
                </p>
              </div>
            </div>

            <button
              onClick={() => navigate("/teacher/create-exam")}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand to-[var(--accent-violet)] px-5 py-3 font-semibold text-brand-foreground shadow-lg shadow-brand/30 transition-all hover:shadow-xl hover:shadow-brand/40"
            >
              <Plus className="h-4 w-4" />
              Create Exam
            </button>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
            <StatPill
              icon={<CalendarClock className="h-4 w-4 text-brand" />}
              label="Upcoming"
              value={counts.upcoming}
            />

            <StatPill
              icon={<Timer className="h-4 w-4 text-brand" />}
              label="Active"
              value={counts.active}
            />

            <StatPill
              icon={<CheckCircle2 className="h-4 w-4 text-brand" />}
              label="Completed"
              value={counts.completed}
            />

            <StatPill
              icon={<FileText className="h-4 w-4 text-brand" />}
              label="Total"
              value={exams.length}
            />
          </div>
        </div>

        {/* TOOLBAR */}
        <div className="mb-6 flex flex-col gap-4 rounded-2xl border border-border bg-card/80 p-4 shadow-sm backdrop-blur md:flex-row md:items-center md:justify-between">

          <div className="flex flex-wrap gap-2">
            {(["all", "upcoming", "active", "completed"] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`rounded-xl px-4 py-2 text-xs font-medium capitalize transition-all ${
                  filter === f
                    ? "bg-gradient-to-r from-brand to-[var(--accent-violet)] text-brand-foreground shadow-md"
                    : "border border-border bg-input/40 text-muted-foreground hover:border-brand/40 hover:bg-brand/5"
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          <div className="relative md:w-80">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />

            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by title or subject..."
              className={`${inputBase} pl-11`}
            />
          </div>
        </div>

        {/* EMPTY */}
        {visibleExams.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-4 rounded-3xl border border-dashed border-border bg-card/80 p-14 text-center backdrop-blur">

            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand/10 text-brand">
              <Inbox className="h-8 w-8" />
            </div>

            <div>
              <p className="text-base font-semibold text-foreground">
                No exams found
              </p>

              <p className="mt-1 text-sm text-muted-foreground">
                {exams.length === 0
                  ? 'Click "Create Exam" to get started.'
                  : "Try a different filter or search term."}
              </p>
            </div>

            {exams.length === 0 && (
              <button
                onClick={() => navigate("/teacher/create-exam")}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand to-[var(--accent-violet)] px-4 py-2 text-sm font-semibold text-brand-foreground shadow-lg shadow-brand/30"
              >
                <Plus className="h-4 w-4" />
                Create Exam
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">

            <AnimatePresence mode="popLayout">

              {visibleExams.map((exam) => {

                const status = getExamStatus(exam);

                return (
                  <motion.div
                    key={exam._id}
                    layout
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.97 }}
                    className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card/80 shadow-sm backdrop-blur transition-all hover:shadow-lg"
                  >

                    <div className="flex items-start justify-between gap-3 border-b border-border bg-gradient-to-r from-brand/5 to-transparent p-5">

                      <div className="min-w-0">
                        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                          {exam.subject}
                        </p>

                        <h3 className="truncate font-serif text-lg font-semibold text-slate-700">
                          {exam.title}
                        </h3>
                      </div>

                      <StatusBadge status={status} />
                    </div>

                    <div className="grid grid-cols-3 gap-3 p-5">

                      <Meta
                        icon={<Clock className="h-3.5 w-3.5" />}
                        label="Duration"
                        value={`${exam.duration}m`}
                      />

                      <Meta
                        icon={<BarChart3 className="h-3.5 w-3.5" />}
                        label="Marks"
                        value={exam.total_marks}
                      />

                      <Meta
                        icon={<FileText className="h-3.5 w-3.5" />}
                        label="Questions"
                        value={exam.questions?.length ?? 0}
                      />
                    </div>

                    <div className="space-y-2 px-5 pb-5">

                      <TimeRow
                        label="Starts"
                        value={new Date(
                          exam.start_time
                        ).toLocaleString()}
                      />

                      <TimeRow
                        label="Ends"
                        value={new Date(
                          exam.end_time
                        ).toLocaleString()}
                      />
                    </div>

                    <div className="mt-auto flex items-center gap-3 border-t border-border p-4">

                      <button
                        onClick={() =>
                          navigate(
                            `/teacher/exam/${exam._id}/reports`
                          )
                        }
                        className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-brand/30 bg-brand/10 px-4 py-2 text-sm font-medium text-brand transition-all hover:bg-brand/15"
                      >
                        <BarChart3 className="h-4 w-4" />
                        Reports
                      </button>

                      <button
                        onClick={() =>
                          handleDelete(exam._id)
                        }
                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-2 text-sm font-medium text-destructive transition-all hover:bg-destructive/20"
                      >
                        <Trash2 className="h-4 w-4" />
                        Delete
                      </button>

                    </div>
                  </motion.div>
                );
              })}

            </AnimatePresence>
          </div>
        )}
      </motion.div>
    </div>
  );
};

interface StatPillProps {
  icon: React.ReactNode;
  label: string;
  value: number | string;
}

const StatPill: React.FC<StatPillProps> = ({
  icon,
  label,
  value,
}) => (
  <div className="inline-flex items-center gap-3 rounded-2xl border border-brand/30 bg-card/60 px-4 py-3 text-sm backdrop-blur">
    {icon}

    <div>
      <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </p>

      <p className="text-lg font-semibold text-foreground">
        {value}
      </p>
    </div>
  </div>
);

const StatusBadge: React.FC<{
  status: ExamStatus;
}> = ({ status }) => {

  const map = {
    upcoming:
      "border-blue-500/20 bg-blue-500/10 text-blue-600",
    active:
      "border-brand/30 bg-brand/10 text-brand",
    completed:
      "border-border bg-muted/50 text-muted-foreground",
  } as const;

  return (
    <span
      className={`rounded-full border px-3 py-1 text-[10px] font-semibold uppercase tracking-wider ${map[status]}`}
    >
      {status}
    </span>
  );
};

const Meta: React.FC<{
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
}> = ({ icon, label, value }) => (
  <div className="rounded-xl bg-input/40 p-3">
    <div className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
      {icon}
      {label}
    </div>

    <p className="mt-1 text-sm font-semibold text-foreground">
      {value}
    </p>
  </div>
);

const TimeRow: React.FC<{
  label: string;
  value: string;
}> = ({ label, value }) => (
  <div className="flex items-center justify-between gap-3 text-sm">
    <span className="flex items-center gap-2 text-muted-foreground">
      <CalendarDays className="h-4 w-4" />
      {label}
    </span>

    <span className="truncate font-medium text-foreground">
      {value}
    </span>
  </div>
);

export default ManageExams;