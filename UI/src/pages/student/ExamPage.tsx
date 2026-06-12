import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  getActiveExamsForStudent,
  getUpcomingExamsForStudent,
  getCompletedExamsForStudent,
} from "../../services/api";
import {
  BookOpen,
  Clock,
  ListChecks,
  CalendarClock,
  Play,
  Lock,
  CheckCircle2,
  Sparkles,
  Loader2,
  Flame,
  CalendarDays,
  Archive,
} from "lucide-react";

interface Question {
  _id: string;
}

interface Exam {
  _id: string;
  title: string;
  subject: string;
  duration: number;
  questions: Question[];
  start_time: string;
  end_time: string;
}

const ExamPage: React.FC = () => {
  const navigate = useNavigate();
  const [activeExams, setActiveExams] = useState<Exam[]>([]);
  const [upcomingExams, setUpcomingExams] = useState<Exam[]>([]);
  const [completedExams, setCompletedExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
   

const fetchData = async (): Promise<void> => {
  try {
const [activeRes, upcomingRes, completedRes] = await Promise.all([
  getActiveExamsForStudent(),
  getUpcomingExamsForStudent(),
  getCompletedExamsForStudent(),
]);
    
    // Fix data structure - API returns { success: true, data: [] }
    setActiveExams(activeRes.data.data || []);
    setUpcomingExams(upcomingRes.data.data || []);
    setCompletedExams(completedRes.data.data || []);
  } catch (err) {
    console.error('Failed to load exams:', err);
  } finally {
    setLoading(false);
  }
}; fetchData();
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="flex items-center gap-3 rounded-2xl border border-border/60 bg-surface-elevated/70 px-6 py-4 backdrop-blur-xl">
          <Loader2 className="h-5 w-5 animate-spin text-brand" />
          <span className="text-sm font-medium text-foreground">
            Loading exams…
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      {/* Header */}
<motion.div
  initial={{ opacity: 0, y: 16 }}
  animate={{ opacity: 1, y: 0 }}
  transition={{ duration: 0.5 }}
  className="overflow-hidden rounded-3xl border border-border bg-gradient-to-br from-brand/10 via-card/60 to-[var(--accent-violet)]/10 p-6 md:p-8 backdrop-blur"
>
  <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
    <div>
      <div className="inline-flex items-center gap-1.5 rounded-full border border-brand/20 bg-brand/10 px-3 py-1 text-xs font-medium text-brand">
        <Sparkles className="h-3 w-3" />
        Student Exams
      </div>

      <h1 className="mt-3 font-serif text-3xl font-bold tracking-tight text-slate-800 md:text-4xl">
        Your Exams
      </h1>

      <p className="mt-2 text-sm text-muted-foreground">
        Jump into active sessions, prep for what's coming, and review past attempts.
      </p>
    </div>

    <div className="flex flex-wrap items-center gap-2">
      <StatPill
        icon={Flame}
        label="Active"
        value={activeExams.length}
        tone="brand"
      />

      <StatPill
        icon={CalendarDays}
        label="Upcoming"
        value={upcomingExams.length}
        tone="violet"
      />

      <StatPill
        icon={Archive}
        label="Completed"
        value={completedExams.length}
        tone="muted"
      />
    </div>
  </div>
</motion.div>

      {/* Active */}
      <Section
        title="Active exams"
        subtitle="In session right now — start before time runs out."
        icon={Flame}
        accent="brand"
      >
        {activeExams.length === 0 ? (
          <EmptyState text="No active exams right now" />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {activeExams.map((exam, i) => (
              <ExamCard key={exam._id} delay={i * 0.05}>
                <CardHeader title={exam.title} subject={exam.subject} tone="brand" />
                <MetaRow duration={exam.duration} count={exam.questions.length} />
                <TimeRow icon={Clock} label="Ends" value={exam.end_time} tone="brand" />
                <button
                  onClick={() => navigate(`/student/exam/${exam._id}`)}
                  className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand to-accent-violet px-4 py-2.5 text-sm font-semibold text-brand-foreground shadow-lg shadow-brand/30 transition hover:opacity-95"
                >
                  <Play className="h-4 w-4" /> Start exam
                </button>
              </ExamCard>
            ))}
          </div>
        )}
      </Section>

      {/* Upcoming */}
      <Section
        title="Upcoming exams"
        subtitle="Scheduled ahead — get ready in time."
        icon={CalendarDays}
        accent="violet"
      >
        {upcomingExams.length === 0 ? (
          <EmptyState text="No upcoming exams" />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {upcomingExams.map((exam, i) => (
              <ExamCard key={exam._id} delay={i * 0.05}>
                <CardHeader title={exam.title} subject={exam.subject} tone="violet" />
                <MetaRow duration={exam.duration} count={exam.questions.length} />
                <TimeRow icon={CalendarClock} label="Starts" value={exam.start_time} tone="violet" />
                <button
                  disabled
                  className="mt-4 inline-flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-border bg-input/40 px-4 py-2.5 text-sm font-medium text-muted-foreground"
                >
                  <Lock className="h-4 w-4" /> Not started yet
                </button>
              </ExamCard>
            ))}
          </div>
        )}
      </Section>

      {/* Completed */}
      <Section
        title="Completed exams"
        subtitle="Wrapped up — review when you need to."
        icon={Archive}
        accent="muted"
      >
        {completedExams.length === 0 ? (
          <EmptyState text="No completed exams" />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {completedExams.map((exam, i) => (
              <ExamCard key={exam._id} delay={i * 0.05} muted>
                <CardHeader title={exam.title} subject={exam.subject} tone="muted" />
                <TimeRow icon={CheckCircle2} label="Ended" value={exam.end_time} tone="muted" />
                <button
                  disabled
                  className="mt-4 inline-flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-border bg-input/40 px-4 py-2.5 text-sm font-medium text-muted-foreground"
                >
                  <CheckCircle2 className="h-4 w-4" /> Exam over
                </button>
              </ExamCard>
            ))}
          </div>
        )}
      </Section>
    </div>
  );
};

/* ---------------- helpers ---------------- */

function StatPill({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: number;
  tone: "brand" | "violet" | "muted";
}) {
  const toneCls =
    tone === "brand"
      ? "text-brand"
      : tone === "violet"
        ? "text-accent-violet"
        : "text-muted-foreground";
  return (
    <div className="flex items-center gap-2 rounded-xl border border-border/60 bg-surface-elevated/70 px-3 py-2 backdrop-blur-xl">
      <Icon className={`h-4 w-4 ${toneCls}`} />
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-sm font-semibold text-foreground">{value}</span>
    </div>
  );
}

function Section({
  title,
  subtitle,
  icon: Icon,
  accent,
  children,
}: {
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: "brand" | "violet" | "muted";
  children: React.ReactNode;
}) {
  const dot =
    accent === "brand"
      ? "from-brand to-brand-glow"
      : accent === "violet"
        ? "from-accent-violet to-brand"
        : "from-muted-foreground/60 to-muted-foreground/30";
  return (
    <section>
      <div className="mb-3 flex items-center gap-3">
        <div className={`flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br ${dot} text-brand-foreground shadow-md`}>
          <Icon className="h-4 w-4" />
        </div>
        <div>
          <h2 className="font-serif text-xl font-semibold text-slate-800">
  {title}
</h2>
          <p className="text-xs text-muted-foreground">{subtitle}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

function ExamCard({
  children,
  delay = 0,
  muted = false,
}: {
  children: React.ReactNode;
  delay?: number;
  muted?: boolean;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay }}
      className={`relative overflow-hidden rounded-2xl border border-border/60 bg-surface-elevated/70 p-5 backdrop-blur-xl transition hover:border-brand/40 ${
        muted ? "opacity-90" : ""
      }`}
    >
      <div className="pointer-events-none absolute -top-16 -right-16 h-40 w-40 rounded-full bg-gradient-to-br from-brand/20 to-accent-violet/20 blur-3xl" />
      <div className="relative">{children}</div>
    </motion.div>
  );
}

function CardHeader({
  title,
  subject,
  tone,
}: {
  title: string;
  subject: string;
  tone: "brand" | "violet" | "muted";
}) {
  const badge =
    tone === "brand"
      ? "bg-brand/10 text-brand"
      : tone === "violet"
        ? "bg-accent-violet/10 text-accent-violet"
        : "bg-input/60 text-muted-foreground";
  return (
    <div className="space-y-1.5">
      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${badge}`}>
        <BookOpen className="h-3 w-3" /> {subject}
      </span>
      <h3 className="text-base font-semibold text-foreground">{title}</h3>
    </div>
  );
}

function MetaRow({ duration, count }: { duration: number; count: number }) {
  return (
    <div className="mt-3 flex items-center gap-3 text-xs text-muted-foreground">
      <span className="inline-flex items-center gap-1.5 rounded-lg border border-border/60 bg-input/40 px-2 py-1">
        <Clock className="h-3.5 w-3.5" /> {duration} mins
      </span>
      <span className="inline-flex items-center gap-1.5 rounded-lg border border-border/60 bg-input/40 px-2 py-1">
        <ListChecks className="h-3.5 w-3.5" /> {count} questions
      </span>
    </div>
  );
}

function TimeRow({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  tone: "brand" | "violet" | "muted";
}) {
  const toneCls =
    tone === "brand"
      ? "text-brand"
      : tone === "violet"
        ? "text-accent-violet"
        : "text-muted-foreground";
  return (
    <div className="mt-3 flex items-center justify-between rounded-xl border border-dashed border-border bg-input/30 px-3 py-2 text-xs">
      <span className="inline-flex items-center gap-1.5 text-muted-foreground">
        <Icon className={`h-3.5 w-3.5 ${toneCls}`} /> {label}
      </span>
      <span className="font-medium text-foreground">
        {new Date(value).toLocaleString()}
      </span>
    </div>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="flex items-center justify-center rounded-2xl border border-dashed border-border bg-input/20 px-6 py-10 text-sm text-muted-foreground">
      {text}
    </div>
  );
}

export default ExamPage;
