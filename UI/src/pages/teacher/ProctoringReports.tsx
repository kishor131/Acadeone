import { useEffect, useState } from "react";
import axios from "axios";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { motion, AnimatePresence } from "framer-motion";
import {
  ShieldCheck,
  FileText,
  Eye,
  Download,
  Loader2,
  X,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
} from "lucide-react";

const API_URL =
  (import.meta as any).env?.VITE_API_URL || "http://localhost:5000";

/* ───── Types ───── */
interface Exam {
  _id: string;
  title: string;
  subject: string;
  duration: number;
  total_marks?: number;
  start_time?: string;
  questions?: unknown[];
}
interface Violation {
  type: string;
  severity: "low" | "medium" | "high";
  action: "warning" | "penalty";
  timestamp: number;
  detail?: string;
  trustScore: number | null;
}
interface StudentReport {
  studentId: string;
  name: string;
  email: string;
  trustScore: number;
  violationCount: number;
  violations: Violation[];
  marksObtained: number | null;
  totalMarks: number | null;
  percentage: number | null;
  examStatus: string | null;
  isAutoSubmitted: boolean;
  submittedAt: string | null;
}
interface Snapshot {
  snapshot: string;
  timestamp: number;
  type: string;
}
interface ResultData {
  student_id: { _id: string } | string;
  total_marks_obtained?: number;
  total_marks?: number;
  percentage?: number;
  status?: string;
  is_auto_submitted?: boolean;
  submitted_at?: string;
}

/* ───── Helpers ───── */
const getRisk = (score: number) => {
  if (score >= 70)
    return { label: "Clean", tone: "text-emerald-400", dot: "bg-emerald-400" };
  if (score >= 40)
    return { label: "Moderate", tone: "text-amber-400", dot: "bg-amber-400" };
  return { label: "Risky", tone: "text-rose-400", dot: "bg-rose-400" };
};
const formatTime = (ts: number): string =>
  new Date(ts * 1000).toLocaleTimeString();
const formatType = (t: string): string =>
  t.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

const ProctoringReports = () => {
  const [exams, setExams] = useState<Exam[]>([]);
  const [selectedExam, setSelectedExam] = useState<Exam | null>(null);
  const [report, setReport] = useState<StudentReport[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<StudentReport | null>(null);
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [enlargedSnap, setEnlargedSnap] = useState<Snapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [threshold, setThreshold] = useState(40);
  const [sortOrder, setSortOrder] = useState<"risky" | "clean">("risky");
  const [generatingPdf, setGeneratingPdf] = useState(false);

  useEffect(() => {
    axios
      .get(`${API_URL}/api/exams`)
      .then((res) => setExams(res.data.data || []))
      .catch((err) => console.error("[Report] exams:", err));
  }, []);

  const fetchReport = async (exam: Exam) => {
    setLoading(true);
    setSelectedStudent(null);
    setReport([]);
    setSelectedExam(exam);
    try {
      const procRes = await axios.get(`${API_URL}/internal/report/${exam._id}`);
      const procData: StudentReport[] = procRes.data;
      const resultsRes = await axios.get(`${API_URL}/api/results/exam/${exam._id}`);
      const results: ResultData[] = resultsRes.data.data || [];
      const merged: StudentReport[] = procData.map((student) => {
        const result = results.find(
          (r) =>
            (typeof r.student_id === "object" ? r.student_id._id : r.student_id) ===
            student.studentId,
        );
        return {
          ...student,
          marksObtained: result?.total_marks_obtained ?? null,
          totalMarks: result?.total_marks ?? exam.total_marks ?? null,
          percentage: result?.percentage ?? null,
          examStatus: result?.status ?? null,
          isAutoSubmitted: result?.is_auto_submitted ?? false,
          submittedAt: result?.submitted_at ?? null,
        };
      });
      setReport(merged);
    } catch (err) {
      console.error("[Report] fetch:", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchSnapshots = async (examId: string, studentId: string) => {
    try {
      const res = await axios.get(
        `${API_URL}/internal/report/${examId}/${studentId}/snapshots`,
      );
      setSnapshots(res.data);
    } catch (err) {
      console.error("[Report] snapshots:", err);
    }
  };

  const handleStudentSelect = (student: StudentReport) => {
    setSelectedStudent(student);
    if (selectedExam) fetchSnapshots(selectedExam._id, student.studentId);
  };

  const isPass = (percentage: number | null) =>
    percentage !== null && percentage >= threshold;

  const sortedReport = [...report].sort((a, b) =>
    sortOrder === "risky"
      ? a.trustScore - b.trustScore
      : b.trustScore - a.trustScore,
  );

  const generatePDF = async (student: StudentReport) => {
    setGeneratingPdf(true);
    try {
      const doc = new jsPDF();
      const risk = getRisk(student.trustScore);
      const pass = isPass(student.percentage);
      doc.text("AI Proctoring Report", 14, 20);
      autoTable(doc, {
        startY: 30,
        head: [["Field", "Value"]],
        body: [
          ["Student", student.name],
          ["Email", student.email],
          [
            "Marks",
            student.marksObtained !== null
              ? `${student.marksObtained}/${student.totalMarks}`
              : "N/A",
          ],
          [
            "Percentage",
            student.percentage !== null
              ? `${student.percentage.toFixed(1)}%`
              : "N/A",
          ],
          ["Result", pass ? "PASS" : "FAIL"],
          ["Trust Score", `${student.trustScore}/100`],
          ["Risk", risk.label],
          ["Violations", String(student.violationCount)],
        ],
      });
      autoTable(doc, {
        startY: (doc as any).lastAutoTable.finalY + 20,
        head: [["Time", "Type", "Severity", "Action", "Detail"]],
        body: student.violations.map((v) => [
          formatTime(v.timestamp),
          formatType(v.type),
          v.severity,
          v.action,
          v.detail || "-",
        ]),
      });
      doc.save(`proctoring_${student.name}.pdf`);
    } catch (err) {
      console.error("[PDF] generation error:", err);
    } finally {
      setGeneratingPdf(false);
    }
  };

  const selectClass =
    "w-full rounded-lg border border-border/60 bg-input/30 px-3 py-2 text-sm text-foreground outline-none transition focus:border-brand/60 focus:ring-2 focus:ring-brand/30";

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-7xl px-6 py-10">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <p className="text-xs uppercase tracking-[0.2em] text-brand">
            Teacher · Proctoring
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">
            AI Proctoring Reports
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Review trust scores, violations, and snapshots for every student.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[320px_1fr]">
          {/* Exam list */}
          <motion.div
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            className="rounded-2xl border border-border/60 bg-surface-elevated p-5"
          >
            <div className="mb-4 flex items-center gap-2">
              <ClipboardList className="h-4 w-4 text-brand" />
              <h2 className="text-sm font-semibold uppercase tracking-wider">
                Select Exam
              </h2>
            </div>
            {exams.length === 0 && (
              <p className="text-sm text-muted-foreground">No exams found.</p>
            )}
            <div className="space-y-2">
              {exams.map((exam) => {
                const active = selectedExam?._id === exam._id;
                return (
                  <button
                    key={exam._id}
                    onClick={() => fetchReport(exam)}
                    className={`group w-full rounded-xl border p-3 text-left transition ${
                      active
                        ? "border-brand/50 bg-gradient-to-br from-brand/10 to-accent-violet/10"
                        : "border-border/50 bg-input/20 hover:border-brand/40 hover:bg-input/40"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                          {exam.title}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {exam.subject}
                        </p>
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          {exam.duration} mins ·{" "}
                          {exam.questions?.length || 0} questions
                        </p>
                      </div>
                      <ChevronRight
                        className={`h-4 w-4 shrink-0 transition ${
                          active
                            ? "text-brand"
                            : "text-muted-foreground group-hover:translate-x-0.5 group-hover:text-brand"
                        }`}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </motion.div>

          {/* Right panel */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl border border-border/60 bg-surface-elevated p-6"
          >
            {!selectedExam && (
              <div className="flex h-full min-h-[400px] flex-col items-center justify-center text-center">
                <ShieldCheck className="mb-4 h-12 w-12 text-brand/60" />
                <p className="text-sm text-muted-foreground">
                  Select an exam to view the proctoring report.
                </p>
              </div>
            )}

            {selectedExam && (
              <>
                {/* Controls */}
                <div className="mb-6 flex flex-wrap items-end gap-4 border-b border-border/50 pb-5">
                  <div>
                    <label className="mb-1 block text-xs uppercase tracking-wider text-muted-foreground">
                      Passing Threshold (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={threshold}
                      onChange={(e) => setThreshold(Number(e.target.value))}
                      className={`${selectClass} w-28`}
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setSortOrder("risky")}
                      className={`rounded-lg px-3 py-2 text-xs font-medium transition ${
                        sortOrder === "risky"
                          ? "bg-gradient-to-r from-brand to-accent-violet text-brand-foreground"
                          : "border border-border/60 bg-input/30 text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      Risky First
                    </button>
                    <button
                      onClick={() => setSortOrder("clean")}
                      className={`rounded-lg px-3 py-2 text-xs font-medium transition ${
                        sortOrder === "clean"
                          ? "bg-gradient-to-r from-brand to-accent-violet text-brand-foreground"
                          : "border border-border/60 bg-input/30 text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      Clean First
                    </button>
                  </div>
                </div>

                {loading && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Loading report...
                  </div>
                )}

                {!loading && sortedReport.length > 0 && (
                  <div className="overflow-x-auto rounded-xl border border-border/50">
                    <table className="w-full text-sm">
                      <thead className="bg-input/30 text-xs uppercase tracking-wider text-muted-foreground">
                        <tr>
                          <th className="px-4 py-3 text-left">Student</th>
                          <th className="px-4 py-3 text-left">Score</th>
                          <th className="px-4 py-3 text-left">%</th>
                          <th className="px-4 py-3 text-left">Result</th>
                          <th className="px-4 py-3 text-left">Trust</th>
                          <th className="px-4 py-3 text-left">Risk</th>
                          <th className="px-4 py-3 text-left">Violations</th>
                          <th className="px-4 py-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {sortedReport.map((student) => {
                          const risk = getRisk(student.trustScore);
                          const pass = isPass(student.percentage);
                          return (
                            <tr
                              key={student.studentId}
                              className="border-t border-border/40 hover:bg-input/20"
                            >
                              <td className="px-4 py-3">
                                <p className="font-medium">{student.name}</p>
                                <p className="text-xs text-muted-foreground">
                                  {student.email}
                                </p>
                              </td>
                              <td className="px-4 py-3 text-muted-foreground">
                                {student.marksObtained !== null
                                  ? `${student.marksObtained}/${student.totalMarks}`
                                  : "—"}
                              </td>
                              <td className="px-4 py-3 text-muted-foreground">
                                {student.percentage !== null
                                  ? `${student.percentage.toFixed(1)}%`
                                  : "—"}
                              </td>
                              <td className="px-4 py-3">
                                {student.percentage !== null ? (
                                  <span
                                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs ${
                                      pass
                                        ? "bg-emerald-500/10 text-emerald-400"
                                        : "bg-rose-500/10 text-rose-400"
                                    }`}
                                  >
                                    {pass ? "Pass" : "Fail"}
                                  </span>
                                ) : (
                                  "—"
                                )}
                              </td>
                              <td className="px-4 py-3">
                                {student.trustScore}/100
                              </td>
                              <td className="px-4 py-3">
                                <span
                                  className={`inline-flex items-center gap-1.5 text-xs ${risk.tone}`}
                                >
                                  <span
                                    className={`h-1.5 w-1.5 rounded-full ${risk.dot}`}
                                  />
                                  {risk.label}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-muted-foreground">
                                {student.violationCount}
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex justify-end gap-2">
                                  <button
                                    onClick={() => handleStudentSelect(student)}
                                    className="inline-flex items-center gap-1 rounded-md border border-border/60 bg-input/30 px-2.5 py-1 text-xs hover:border-brand/40 hover:text-brand"
                                  >
                                    <Eye className="h-3.5 w-3.5" />
                                    View
                                  </button>
                                  <button
                                    disabled={generatingPdf}
                                    onClick={() => generatePDF(student)}
                                    className="inline-flex items-center gap-1 rounded-md bg-gradient-to-r from-brand to-accent-violet px-2.5 py-1 text-xs font-medium text-brand-foreground shadow-sm shadow-brand/20 disabled:opacity-50"
                                  >
                                    {generatingPdf ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                      <Download className="h-3.5 w-3.5" />
                                    )}
                                    PDF
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                {!loading && sortedReport.length === 0 && selectedExam && (
                  <p className="text-sm text-muted-foreground">
                    No proctoring data found for this exam.
                  </p>
                )}

                {/* Student detail */}
                <AnimatePresence>
                  {selectedStudent && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="mt-8 rounded-2xl border border-border/60 bg-gradient-to-br from-brand/5 to-accent-violet/5 p-6"
                    >
                      <div className="mb-5 flex items-center justify-between gap-3">
                        <div>
                          <p className="text-xs uppercase tracking-wider text-brand">
                            Violation Log
                          </p>
                          <h3 className="mt-1 text-lg font-semibold">
                            {selectedStudent.name}
                          </h3>
                        </div>
                        <button
                          disabled={generatingPdf}
                          onClick={() => generatePDF(selectedStudent)}
                          className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-brand to-accent-violet px-4 py-2 text-sm font-medium text-brand-foreground shadow shadow-brand/30 disabled:opacity-50"
                        >
                          {generatingPdf ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <FileText className="h-4 w-4" />
                          )}
                          {generatingPdf ? "Generating..." : "Download PDF"}
                        </button>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        {selectedStudent.violations.map((v, i) => {
                          const snap = snapshots.find(
                            (s) => Math.abs(s.timestamp - v.timestamp) < 2,
                          );
                          const isAudio =
                            v.type === "sustained_speech" ||
                            v.type === "conversation_detected";
                          return (
                            <div
                              key={i}
                              className="rounded-xl border border-border/50 bg-surface-elevated p-4"
                            >
                              <div className="mb-2 flex items-center justify-between">
                                <p className="flex items-center gap-2 text-sm font-medium">
                                  <AlertTriangle className="h-4 w-4 text-amber-400" />
                                  {formatType(v.type)}
                                </p>
                                <span className="text-[11px] uppercase tracking-wider text-muted-foreground">
                                  {formatTime(v.timestamp)}
                                </span>
                              </div>
                              <div className="grid grid-cols-2 gap-y-1 text-xs text-muted-foreground">
                                <span>Severity: <span className="text-foreground">{v.severity}</span></span>
                                <span>Action: <span className="text-foreground">{v.action}</span></span>
                                {v.trustScore !== null && (
                                  <span className="col-span-2">
                                    Score after:{" "}
                                    <span className="text-foreground">
                                      {v.trustScore}
                                    </span>
                                  </span>
                                )}
                                {v.detail && (
                                  <span className="col-span-2">{v.detail}</span>
                                )}
                              </div>
                              {isAudio && (
                                <p className="mt-3 inline-flex items-center gap-1 rounded-md border border-brand/30 bg-brand/10 px-2 py-1 text-[11px] text-brand">
                                  <CheckCircle2 className="h-3 w-3" />
                                  Audio only violation
                                </p>
                              )}
                              {!isAudio && snap && (
                                <div className="mt-3">
                                  <img
                                    src={`data:image/jpeg;base64,${snap.snapshot}`}
                                    alt={v.type}
                                    onClick={() => setEnlargedSnap(snap)}
                                    className="w-full cursor-pointer rounded-lg ring-1 ring-inset ring-brand/20 transition hover:ring-brand/50"
                                  />
                                  <p className="mt-1 text-[11px] text-muted-foreground">
                                    Click to enlarge
                                  </p>
                                </div>
                              )}
                              {!isAudio && !snap && (
                                <p className="mt-3 text-[11px] text-muted-foreground">
                                  No snapshot captured
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </>
            )}
          </motion.div>
        </div>
      </div>

      {/* Modal */}
      <AnimatePresence>
        {enlargedSnap && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setEnlargedSnap(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          >
            <motion.div
              initial={{ scale: 0.95 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.95 }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-3xl rounded-2xl border border-border/60 bg-surface-elevated p-4"
            >
              <button
                onClick={() => setEnlargedSnap(null)}
                className="absolute right-3 top-3 rounded-full bg-background/70 p-1.5 text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
              <img
                src={`data:image/jpeg;base64,${enlargedSnap.snapshot}`}
                alt="snapshot"
                className="w-full rounded-lg ring-1 ring-inset ring-brand/20"
              />
              <p className="mt-3 text-sm text-muted-foreground">
                {formatType(enlargedSnap.type)} —{" "}
                {formatTime(enlargedSnap.timestamp)}
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ProctoringReports;
