import { useEffect, useState, useCallback, ChangeEvent } from "react";
import { motion } from "framer-motion";
import {
  ClipboardList,
  Upload,
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileText,
  Sparkles,
  Loader2,
  Calendar,
  Award,
  XCircle,
} from "lucide-react";
import {
  getActiveAssignmentsForStudents,
  getMySubmissions,
  submitAssignment,
} from "../../services/api";
import { useAuth } from "../../context/useAuth";
import { toast } from "sonner";
import axios from "axios";

interface Assignment {
  _id: string;
  title: string;
  subject: string;
  description: string;
  deadline: string;
  total_marks: number;
}

interface Submission {
  _id: string;
  assignment_id?: Assignment;
  is_late: boolean;
  status: string;
  file_name: string;
  submitted_at: string;
  marks_obtained?: number | null;
  feedback?: string;
}

const SubmitAssignment = () => {
  const { user, isAuthenticated } = useAuth();
  const [pendingAssignments, setPendingAssignments] = useState<Assignment[]>([]);
  const [mySubmissions, setMySubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedFile, setSelectedFile] = useState<{ [key: string]: File | null }>({});
  const [submitting, setSubmitting] = useState<string | null>(null);
  const [message, setMessage] = useState<string>("");
  const [error, setError] = useState<string>("");

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      if (!user) {
        setError("User not authenticated");
        return;
      }

      const assignRes = await getActiveAssignmentsForStudents();
      console.log("assignRes:", assignRes);
      const allAssignments: Assignment[] = assignRes?.data?.data || assignRes?.data || [];

      const submissionsRes = await getMySubmissions(user._id);
      console.log("submissionsRes:", submissionsRes);
      const submissions: Submission[] = submissionsRes?.data?.data || submissionsRes?.data || [];

      const submittedIds = new Set(submissions.map((s) => s.assignment_id?._id));
      const pending = allAssignments.filter((a) => !submittedIds.has(a._id));

      setPendingAssignments(pending);
      setMySubmissions(submissions);
    } catch (err) {
      console.error("Failed to fetch assignments:", err);
      let errorMsg = "Failed to load assignments";
      if (axios.isAxiosError(err)) {
        errorMsg = err.response?.data?.message || errorMsg;
      }
      setError(errorMsg);
      toast.error(errorMsg);
    } finally {
      setLoading(false);
    }
  }, [user?._id]);

  useEffect(() => {
     void fetchData();
  }, [fetchData]);

  const handleFileChange = (assignmentId: string, file: File | null) => {
    setSelectedFile((prev) => ({ ...prev, [assignmentId]: file }));
  };

  const handleSubmit = async (assignment: Assignment) => {
    const file = selectedFile[assignment._id];
    if (!file) {
      toast.error("Please select a file first.");
      return;
    }

    if (!user?._id) {
      toast.error("User not authenticated");
      return;
    }

    setSubmitting(assignment._id);
    setMessage("");
    setError("");

    try {
      const formData = new FormData();
      formData.append("assignment_id", assignment._id);
      formData.append("student_id", user._id);
      formData.append("file", file);

      await submitAssignment(formData);

      const isLate = new Date() > new Date(assignment.deadline);
      const successMsg = isLate ? "⚠️ Submitted late!" : "✅ Submitted successfully!";
      setMessage(successMsg);
      toast.success(successMsg);

      await fetchData();
      setSelectedFile((prev) => ({ ...prev, [assignment._id]: null }));
    } catch (err: unknown) {
      console.error("Submission error:", err);
      let errorMsg = "Submission failed!";
      if (axios.isAxiosError(err)) {
        errorMsg = err.response?.data?.message || errorMsg;
      }
      const fullMsg = `❌ ${errorMsg}`;
      setMessage(fullMsg);
      toast.error(errorMsg);
    } finally {
      setSubmitting(null);
    }
  };

  const isOverdue = (deadline: string): boolean => new Date() > new Date(deadline);

  if (!isAuthenticated || !user?._id) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-8 max-w-md text-center">
          <AlertTriangle className="h-12 w-12 text-destructive mx-auto mb-4" />
          <h2 className="text-lg font-semibold text-destructive mb-2">Authentication Required</h2>
          <p className="text-sm text-muted-foreground">Please log in to view your assignments.</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="flex items-center gap-3 rounded-2xl border border-border/60 bg-surface-elevated/70 px-6 py-4 backdrop-blur-xl">
          <Loader2 className="h-5 w-5 animate-spin text-brand" />
          <span className="text-sm text-muted-foreground">Loading assignments…</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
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
        Student Assignments
      </div>

      <h1 className="mt-3 font-serif text-3xl font-bold tracking-tight text-slate-800 md:text-4xl">
        Your Assignments
      </h1>

      <p className="mt-2 text-sm text-muted-foreground">
        Submit pending work and track your evaluations.
      </p>
    </div>

    <div className="flex flex-wrap gap-2">
      <div className="flex items-center gap-2 rounded-xl border border-border/60 bg-surface-elevated/70 px-3 py-2 backdrop-blur-xl">
        <ClipboardList className="h-4 w-4 text-brand" />
        <span className="text-xs text-muted-foreground">Pending</span>
        <span className="text-sm font-semibold text-foreground">
          {pendingAssignments.length}
        </span>
      </div>

      <div className="flex items-center gap-2 rounded-xl border border-border/60 bg-surface-elevated/70 px-3 py-2 backdrop-blur-xl">
        <FileText className="h-4 w-4 text-accent-violet" />
        <span className="text-xs text-muted-foreground">Submitted</span>
        <span className="text-sm font-semibold text-foreground">
          {mySubmissions.length}
        </span>
      </div>
    </div>
  </div>
</motion.div>

      {/* Error Message */}
      {error && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive flex items-start gap-3"
        >
          <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </motion.div>
      )}

      {/* Flash message */}
      {message && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl border border-border/60 bg-gradient-to-r from-brand/10 to-accent-violet/10 px-4 py-3 text-sm text-foreground backdrop-blur-xl"
        >
          {message}
        </motion.div>
      )}

      {/* Pending Assignments */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <ClipboardList className="h-4 w-4 text-brand" />
          <h2 className="font-serif text-xl font-semibold text-slate-800"> Pending Assignments</h2>
          <span className="ml-1 rounded-full border border-border/60 bg-input/40 px-2 py-0.5 text-[11px] text-muted-foreground">
            {pendingAssignments.length}
          </span>
        </div>

        {pendingAssignments.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border/60 bg-surface-elevated/60 p-8 text-center text-sm text-muted-foreground backdrop-blur-xl">
            No pending assignments. You're all caught up. 🎉
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {pendingAssignments.map((a) => {
              const overdue = isOverdue(a.deadline);
              return (
                <motion.div
                  key={a._id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="group relative overflow-hidden rounded-2xl border border-border/60 bg-surface-elevated/70 p-5 backdrop-blur-xl transition hover:border-brand/40"
                >
                  <div className="pointer-events-none absolute -top-16 -right-16 h-40 w-40 rounded-full bg-brand/10 blur-3xl transition group-hover:bg-brand/20" />

                  <div className="relative">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="truncate text-base font-semibold text-foreground">
                          {a.title}
                        </h3>
                        <p className="mt-0.5 text-xs font-medium uppercase tracking-wide text-brand">
                          {a.subject}
                        </p>
                      </div>
                      {overdue && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-destructive/30 bg-destructive/10 px-2.5 py-1 text-[11px] font-medium text-destructive">
                          <AlertTriangle className="h-3 w-3" /> Overdue
                        </span>
                      )}
                    </div>

                    <p className="mt-3 line-clamp-3 text-sm text-muted-foreground">
                      {a.description}
                    </p>

                    <div className="mt-4 flex flex-wrap gap-2 text-xs">
                      <span className="inline-flex items-center gap-1.5 rounded-lg border border-border/60 bg-input/40 px-2.5 py-1 text-muted-foreground">
                        <Calendar className="h-3.5 w-3.5" />
                        {new Date(a.deadline).toLocaleString()}
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-lg border border-border/60 bg-input/40 px-2.5 py-1 text-muted-foreground">
                        <Award className="h-3.5 w-3.5" />
                        {a.total_marks} marks
                      </span>
                    </div>

                    <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-center">
                      <label className="group/file flex flex-1 cursor-pointer items-center gap-2 rounded-xl border border-dashed border-border bg-input/40 px-3 py-2.5 text-sm text-muted-foreground transition hover:border-brand/40 hover:text-foreground">
                        <Upload className="h-4 w-4 text-brand" />
                        <span className="truncate">
                          {selectedFile[a._id]?.name || "Choose a file…"}
                        </span>
                        <input
                          type="file"
                          className="hidden"
                          onChange={(e: ChangeEvent<HTMLInputElement>) =>
                            handleFileChange(a._id, e.target.files?.[0] || null)
                          }
                        />
                      </label>

                      <button
                        onClick={() => handleSubmit(a)}
                        disabled={submitting === a._id || !selectedFile[a._id]}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand to-accent-violet px-4 py-2.5 text-sm font-medium text-brand-foreground shadow-lg shadow-brand/30 transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {submitting === a._id ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Submitting…
                          </>
                        ) : overdue ? (
                          "Submit Late"
                        ) : (
                          "Submit"
                        )}
                      </button>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </section>

      {/* My Submissions */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-accent-violet" />
          <h2 className="font-serif text-xl font-semibold text-slate-800"> My Submissions</h2>
          <span className="ml-1 rounded-full border border-border/60 bg-input/40 px-2 py-0.5 text-[11px] text-muted-foreground">
            {mySubmissions.length}
          </span>
        </div>

        {mySubmissions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border/60 bg-surface-elevated/60 p-8 text-center text-sm text-muted-foreground backdrop-blur-xl">
            No submissions yet.
          </div>
        ) : (
          <div className="space-y-3">
            {mySubmissions.map((s) => (
              <motion.div
                key={s._id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-2xl border border-border/60 bg-surface-elevated/70 p-5 backdrop-blur-xl"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate text-base font-semibold text-foreground">
                      {s.assignment_id?.title || "Assignment"}
                    </h3>
                    <p className="mt-0.5 text-xs font-medium uppercase tracking-wide text-brand">
                      {s.assignment_id?.subject}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium ${
                        s.is_late
                          ? "border border-destructive/30 bg-destructive/10 text-destructive"
                          : "border border-brand/30 bg-brand/10 text-brand"
                      }`}
                    >
                      <Clock className="h-3 w-3" />
                      {s.is_late ? "Late" : "On Time"}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium ${
                        s.status.toLowerCase() === "rejected"
                          ? "border border-destructive/30 bg-destructive/10 text-destructive"
                          : s.status.toLowerCase() === "accepted"
                            ? "border border-brand/30 bg-brand/10 text-brand"
                            : "border border-amber-400/30 bg-amber-400/10 text-amber-600"
                      }`}
                    >
                      {s.status.toLowerCase() === "rejected" ? (
                        <><XCircle className="h-3 w-3" /> Rejected</>
                      ) : s.status.toLowerCase() === "accepted" ? (
                        <><CheckCircle2 className="h-3 w-3" /> Graded</>
                      ) : (
                        <><Loader2 className="h-3 w-3 animate-spin" /> Pending</>
                      )}
                    </span>
                  </div>
                </div>

                <div className="mt-4 grid gap-2 text-xs text-muted-foreground sm:grid-cols-2">
                  <div className="flex items-center gap-2 rounded-xl border border-border/40 bg-input/30 px-3 py-2">
                    <FileText className="h-3.5 w-3.5 text-brand" />
                    <span className="truncate">File: {s.file_name}</span>
                  </div>
                  <div className="flex items-center gap-2 rounded-xl border border-border/40 bg-input/30 px-3 py-2">
                    <Calendar className="h-3.5 w-3.5 text-accent-violet" />
                    <span className="truncate">
                      Submitted: {new Date(s.submitted_at).toLocaleString()}
                    </span>
                  </div>
                </div>

                {s.status.toLowerCase() === "rejected" ? (
                  <div className="mt-4 rounded-xl border border-destructive/30 bg-destructive/10 p-4">
                    <div className="flex items-center gap-2 text-sm text-destructive font-medium">
                      <XCircle className="h-4 w-4" />
                      This submission has been rejected
                    </div>
                    {s.feedback && (
                      <p className="mt-2 text-xs text-muted-foreground">
                        <span className="font-medium text-foreground">Feedback:</span> {s.feedback}
                      </p>
                    )}
                  </div>
                ) : s.marks_obtained != null ? (
                  <div className="mt-4 rounded-xl border border-brand/30 bg-gradient-to-r from-brand/10 to-accent-violet/10 p-4">
                    <div className="flex items-center gap-2 text-sm text-foreground">
                      <CheckCircle2 className="h-4 w-4 text-brand" />
                      Marks:{" "}
                      <strong className="ml-1">
                        {s.marks_obtained} / {s.assignment_id?.total_marks}
                      </strong>
                    </div>
                    {s.feedback && (
                      <p className="mt-2 text-xs text-muted-foreground">
                        <span className="font-medium text-foreground">Remarks:</span> {s.feedback}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="mt-4 inline-flex items-center gap-2 text-xs text-muted-foreground">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Evaluation pending…
                  </p>
                )}
              </motion.div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export default SubmitAssignment;