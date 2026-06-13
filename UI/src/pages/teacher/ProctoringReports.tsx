import { useEffect, useState } from "react";
import axios from "axios";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { motion, AnimatePresence } from "framer-motion";
import {
  ShieldCheck, FileText, Eye, Download, Loader2, X,
  AlertTriangle, CheckCircle2, ChevronRight, ClipboardList,
  Building2, BookOpen, GraduationCap, Layers,
} from "lucide-react";
import { getCourses } from "../../services/api";
import { useAuth } from "../../context/useAuth";

const API_URL = (import.meta as any).env?.VITE_API_URL || "http://localhost:5000";

/* ───── Types ───── */
interface Subject { _id: string; name: string; code: string; semester: number; }
interface SubjectAssignment { subjectCode: string; subjectName: string; semester: number; }
interface AssignedCourse {
  _id: string; name: string; code: string; department: string;
  totalSemesters: number; subjects: Subject[];
  assignedTeachers: {
    teacherId: string; teacherName: string;
    subjectAssignments: SubjectAssignment[];
  }[];
}
interface Exam {
  _id: string; title: string; subject: string; duration: number;
  total_marks?: number; start_time?: string; questions?: unknown[];
  target_department?: string; target_course?: string; target_semester?: string;
}
interface Violation {
  type: string; severity: "low" | "medium" | "high";
  action: "warning" | "penalty"; timestamp: number;
  detail?: string; trustScore: number | null;
}
interface StudentReport {
  studentId: string; name: string; email: string;
  trustScore: number; violationCount: number; violations: Violation[];
  marksObtained: number | null; totalMarks: number | null;
  percentage: number | null; examStatus: string | null;
  isAutoSubmitted: boolean; submittedAt: string | null;
}
interface Snapshot { snapshot: string; timestamp: number; type: string; }
interface ResultData {
  student_id: { _id: string } | string;
  total_marks_obtained?: number; total_marks?: number;
  percentage?: number; status?: string;
  is_auto_submitted?: boolean; submitted_at?: string;
}

/* ───── Helpers ───── */
const getRisk = (score: number) => {
  if (score >= 70) return { label: "Clean",    tone: "text-emerald-400", dot: "bg-emerald-400" };
  if (score >= 40) return { label: "Moderate", tone: "text-amber-400",   dot: "bg-amber-400"   };
  return               { label: "Risky",    tone: "text-rose-400",    dot: "bg-rose-400"    };
};
const formatTime = (ts: number) => new Date(ts * 1000).toLocaleTimeString();
const formatType = (t: string) =>
  t.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

const selectClass =
  "w-full rounded-lg border border-border/60 bg-input/30 px-3 py-2 text-sm text-foreground outline-none transition focus:border-brand/60 focus:ring-2 focus:ring-brand/30 disabled:opacity-40 disabled:cursor-not-allowed";

/* ───── Component ───── */
const ProctoringReports = () => {
  const { user, isAuthenticated } = useAuth();

  // Filter state
  const [assignedCourses, setAssignedCourses] = useState<AssignedCourse[]>([]);
  const [loadingCourses, setLoadingCourses]   = useState(true);
  const [selDept,    setSelDept]    = useState("");
  const [selCourse,  setSelCourse]  = useState("");
  const [selSem,     setSelSem]     = useState("");
  const [selSubject, setSelSubject] = useState("");

  // Report state
  const [exams,           setExams]           = useState<Exam[]>([]);
  const [loadingExams,    setLoadingExams]    = useState(false);
  const [selectedExam,    setSelectedExam]    = useState<Exam | null>(null);
  const [report,          setReport]          = useState<StudentReport[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<StudentReport | null>(null);
  const [snapshots,       setSnapshots]       = useState<Snapshot[]>([]);
  const [enlargedSnap,    setEnlargedSnap]    = useState<Snapshot | null>(null);
  const [loading,         setLoading]         = useState(false);
  const [threshold,       setThreshold]       = useState(40);
  const [sortOrder,       setSortOrder]       = useState<"risky" | "clean">("risky");
  const [generatingPdf,   setGeneratingPdf]   = useState(false);

  /* ── Fetch assigned courses ── */
  useEffect(() => {
    if (!isAuthenticated || !user?._id) return;
    const load = async () => {
      try {
        setLoadingCourses(true);
        const res = await getCourses();
        const all: AssignedCourse[] = res?.data?.data || res?.data || [];
        const mine = Array.isArray(all)
          ? all.filter(c => c.assignedTeachers?.some(at => at.teacherId === user._id))
          : [];
        setAssignedCourses(mine);
      } catch (e) {
        console.error("[Report] courses:", e);
      } finally {
        setLoadingCourses(false);
      }
    };
    load();
  }, [isAuthenticated, user?._id]);

  /* ── Derived filter options ── */
  const departments = Array.from(new Set(assignedCourses.map(c => c.department)));

  const coursesForDept = assignedCourses.filter(c => c.department === selDept);

  const selectedCourse = coursesForDept.find(c => c.name === selCourse) ?? null;

  const availableSems = selectedCourse
    ? Array.from(new Set(selectedCourse.subjects.map(s => s.semester))).sort((a, b) => a - b)
    : [];

  const teacherAssignment = selectedCourse?.assignedTeachers.find(
    at => at.teacherId === user?._id
  );
  const semNumber = selSem ? parseInt(selSem.replace("Semester ", "")) : null;
  const subjectsForTeacher = selectedCourse && teacherAssignment && semNumber
    ? teacherAssignment.subjectAssignments
        .filter(a => a.semester === semNumber)
        .map(a => a.subjectName)
    : [];

  /* ── Fetch exams when subject selected ── */
  useEffect(() => {
  if (!selSubject) { setExams([]); setSelectedExam(null); setReport([]); return; }
  const load = async () => {
    try {
      setLoadingExams(true);
      const token = localStorage.getItem("token");
      const res = await axios.get(`${API_URL}/api/exams`, {
        headers: { Authorization: `Bearer ${token}` },
      });
        const all: Exam[] = res.data.data || [];
        // Filter by dept + course + sem + subject
        const filtered = all.filter(e =>
          e.target_department === selDept &&
          e.target_course     === selCourse &&
          e.target_semester   === selSem &&
          e.subject           === selSubject
        );
        setExams(filtered);
        setSelectedExam(null);
        setReport([]);
        setSelectedStudent(null);
      } catch (e) {
        console.error("[Report] exams:", e);
      } finally {
        setLoadingExams(false);
      }
    };
    load();
  }, [selSubject]);

  /* ── Reset chain on parent change ── */
  const handleDeptChange = (v: string) => {
    setSelDept(v); setSelCourse(""); setSelSem(""); setSelSubject("");
    setExams([]); setSelectedExam(null); setReport([]); setSelectedStudent(null);
  };
  const handleCourseChange = (v: string) => {
    setSelCourse(v); setSelSem(""); setSelSubject("");
    setExams([]); setSelectedExam(null); setReport([]); setSelectedStudent(null);
  };
  const handleSemChange = (v: string) => {
    setSelSem(v); setSelSubject("");
    setExams([]); setSelectedExam(null); setReport([]); setSelectedStudent(null);
  };
  const handleSubjectChange = (v: string) => {
    setSelSubject(v);
    setSelectedExam(null); setReport([]); setSelectedStudent(null);
  };

  /* ── Fetch report ── */
  const fetchReport = async (exam: Exam) => {
    setLoading(true);
    setSelectedStudent(null);
    setReport([]);
    setSelectedExam(exam);
    try {
      const token = localStorage.getItem("token");
const headers = { Authorization: `Bearer ${token}` };
const procRes    = await axios.get(`${API_URL}/internal/report/${exam._id}`, { headers });
const procData: StudentReport[] = procRes.data;
const resultsRes = await axios.get(`${API_URL}/api/results/exam/${exam._id}`, { headers });
      const results: ResultData[] = resultsRes.data.data || [];
      const merged: StudentReport[] = procData.map(student => {
        const result = results.find(r =>
          (typeof r.student_id === "object" ? r.student_id._id : r.student_id) === student.studentId
        );
        return {
          ...student,
          marksObtained:  result?.total_marks_obtained ?? null,
          totalMarks:     result?.total_marks ?? exam.total_marks ?? null,
          percentage:     result?.percentage ?? null,
          examStatus:     result?.status ?? null,
          isAutoSubmitted: result?.is_auto_submitted ?? false,
          submittedAt:    result?.submitted_at ?? null,
        };
      });
      setReport(merged);
    } catch (e) {
      console.error("[Report] fetch:", e);
    } finally {
      setLoading(false);
    }
  };

  const fetchSnapshots = async (examId: string, studentId: string) => {
    try {
      const token = localStorage.getItem("token");
const res = await axios.get(
  `${API_URL}/internal/report/${examId}/${studentId}/snapshots`,
  { headers: { Authorization: `Bearer ${token}` } }
);
      setSnapshots(res.data);
    } catch (e) {
      console.error("[Report] snapshots:", e);
    }
  };

  const handleStudentSelect = (student: StudentReport) => {
    setSelectedStudent(student);
    if (selectedExam) fetchSnapshots(selectedExam._id, student.studentId);
  };

  const isPass = (pct: number | null) => pct !== null && pct >= threshold;

  const sortedReport = [...report].sort((a, b) =>
    sortOrder === "risky" ? a.trustScore - b.trustScore : b.trustScore - a.trustScore
  );

  /* ── PDF ── */
  const generatePDF = async (student: StudentReport) => {
    if (!selectedExam) return;
    setGeneratingPdf(true);
    try {
      const doc   = new jsPDF();
      const risk  = getRisk(student.trustScore);
      const pass  = isPass(student.percentage);
      const pageW = doc.internal.pageSize.getWidth();

      doc.setFillColor(67, 97, 238);
      doc.rect(0, 0, pageW, 38, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(18); doc.setFont("helvetica", "bold");
      doc.text("AI Proctoring System", 14, 14);
      doc.setFontSize(11); doc.setFont("helvetica", "normal");
      doc.text("Exam Proctoring Report", 14, 22);
      doc.setFontSize(9);
      doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 30);

      let y = 48;

      doc.setTextColor(0, 0, 0);
      doc.setFontSize(13); doc.setFont("helvetica", "bold");
      doc.text("Exam Information", 14, y); y += 7;
      autoTable(doc, {
        startY: y,
        body: [
          ["Exam Title",   selectedExam.title],
          ["Subject",      selectedExam.subject],
          ["Department",   selDept],
          ["Course",       selCourse],
          ["Semester",     selSem],
          ["Date",         selectedExam.start_time ? new Date(selectedExam.start_time).toLocaleDateString() : "N/A"],
          ["Duration",     `${selectedExam.duration} minutes`],
        ],
        theme: "grid",
        styles: { fontSize: 10, cellPadding: 3 },
        columnStyles: { 0: { fontStyle: "bold", cellWidth: 50 } },
        margin: { left: 14, right: 14 },
      });
      y = (doc as any).lastAutoTable.finalY + 10;

      doc.setFontSize(13); doc.setFont("helvetica", "bold");
      doc.text("Student Information", 14, y); y += 7;
      autoTable(doc, {
        startY: y,
        body: [
          ["Name",           student.name],
          ["Email",          student.email],
          ["Submitted At",   student.submittedAt ? new Date(student.submittedAt).toLocaleString() : "N/A"],
          ["Auto Submitted", student.isAutoSubmitted ? "Yes" : "No"],
        ],
        theme: "grid",
        styles: { fontSize: 10, cellPadding: 3 },
        columnStyles: { 0: { fontStyle: "bold", cellWidth: 50 } },
        margin: { left: 14, right: 14 },
      });
      y = (doc as any).lastAutoTable.finalY + 10;

      doc.setFontSize(13); doc.setFont("helvetica", "bold");
      doc.text("Score Summary", 14, y); y += 7;
      autoTable(doc, {
        startY: y,
        body: [
          ["Marks Obtained",    student.marksObtained !== null ? `${student.marksObtained} / ${student.totalMarks}` : "N/A"],
          ["Percentage",        student.percentage !== null ? `${student.percentage.toFixed(1)}%` : "N/A"],
          ["Result",            pass ? "PASS ✓" : "FAIL ✗"],
          ["Passing Threshold", `${threshold}%`],
          ["Trust Score",       `${student.trustScore} / 100`],
          ["Risk Level",        risk.label],
          ["Total Violations",  String(student.violationCount)],
        ],
        theme: "grid",
        styles: { fontSize: 10, cellPadding: 3 },
        columnStyles: { 0: { fontStyle: "bold", cellWidth: 50 } },
        margin: { left: 14, right: 14 },
        didParseCell: (data) => {
          if (data.column.index === 1) {
            if (data.row.index === 2) {
              data.cell.styles.textColor = pass ? [22, 163, 74] : [220, 38, 38];
              data.cell.styles.fontStyle = "bold";
            }
            if (data.row.index === 4) {
              const r = getRisk(student.trustScore);
              data.cell.styles.textColor =
                r.label === "Clean" ? [22, 163, 74] : r.label === "Moderate" ? [202, 138, 4] : [220, 38, 38];
              data.cell.styles.fontStyle = "bold";
            }
          }
        },
      });
      y = (doc as any).lastAutoTable.finalY + 10;

      // Violation summary
      doc.setFontSize(13); doc.setFont("helvetica", "bold");
      doc.text("Violation Summary", 14, y); y += 7;
      const typeCounts: Record<string, number> = {};
      student.violations.forEach(v => { typeCounts[v.type] = (typeCounts[v.type] || 0) + 1; });
      autoTable(doc, {
        startY: y,
        head: [["Violation Type", "Count", "Action"]],
        body: Object.entries(typeCounts).map(([type, count]) => {
          const sample = student.violations.find(v => v.type === type);
          return [formatType(type), count, sample?.action || "warning"];
        }),
        theme: "striped",
        headStyles: { fillColor: [67, 97, 238], textColor: 255, fontStyle: "bold" },
        styles: { fontSize: 10, cellPadding: 3 },
        margin: { left: 14, right: 14 },
      });
      y = (doc as any).lastAutoTable.finalY + 10;

      // Violation log
      doc.setFontSize(13); doc.setFont("helvetica", "bold");
      doc.text("Violation Log", 14, y); y += 7;
      autoTable(doc, {
        startY: y,
        head: [["Time", "Type", "Severity", "Action", "Detail", "Score After"]],
        body: student.violations.map(v => [
          formatTime(v.timestamp), formatType(v.type),
          v.severity.toUpperCase(),
          v.action === "penalty" ? "Penalty" : "Warning",
          v.detail || "-",
          v.trustScore !== null ? v.trustScore : "-",
        ]),
        theme: "striped",
        headStyles: { fillColor: [67, 97, 238], textColor: 255, fontStyle: "bold" },
        styles: { fontSize: 8, cellPadding: 2 },
        columnStyles: { 0:{cellWidth:18},1:{cellWidth:32},2:{cellWidth:18},3:{cellWidth:18},4:{cellWidth:60},5:{cellWidth:18} },
        margin: { left: 14, right: 14 },
        didParseCell: (data) => {
          if (data.section === "body" && data.column.index === 3)
            data.cell.styles.textColor = data.cell.raw === "Penalty" ? [220, 38, 38] : [202, 138, 4];
        },
      });
      y = (doc as any).lastAutoTable.finalY + 10;

      // Snapshots (no audio violations)
      const visualSnapshots = snapshots.filter(snap => {
        const matching = student.violations.find(
          v => Math.abs(v.timestamp - snap.timestamp) < 2
        );
        const isAudio = matching?.type === "sustained_speech" || matching?.type === "conversation_detected";
        return !isAudio;
      });

      if (visualSnapshots.length > 0) {
        if (y > 220) { doc.addPage(); y = 20; }
        doc.setFontSize(13); doc.setFont("helvetica", "bold");
        doc.text("Violation Snapshots", 14, y); y += 8;
        const imgW = 85, imgH = 55, gap = 8;
        let col = 0;
        for (const snap of visualSnapshots) {
          try {
            if (y + imgH + 14 > doc.internal.pageSize.getHeight() - 10) {
              doc.addPage(); y = 20; col = 0;
            }
            const x = 14 + col * (imgW + gap);
            doc.addImage(`data:image/jpeg;base64,${snap.snapshot}`, "JPEG", x, y, imgW, imgH);
            doc.setFontSize(7); doc.setFont("helvetica", "normal");
            doc.setTextColor(100, 100, 100);
            doc.text(formatType(snap.type), x, y + imgH + 4);
            doc.text(formatTime(snap.timestamp), x, y + imgH + 9);
            doc.setTextColor(0, 0, 0);
            col++;
            if (col >= 2) { col = 0; y += imgH + 16; }
          } catch (e) { console.warn("[PDF] snap:", e); }
        }
        if (col > 0) y += imgH + 16;
      }

      // Footer
      const totalPages = doc.internal.getNumberOfPages();
      for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i);
        doc.setFontSize(8); doc.setTextColor(150, 150, 150);
        doc.text(
          `Page ${i} of ${totalPages} — AI Proctoring System`,
          pageW / 2, doc.internal.pageSize.getHeight() - 8,
          { align: "center" }
        );
      }
      doc.save(`proctoring_${student.name.replace(/\s+/g, "_")}_${selectedExam.title.replace(/\s+/g, "_")}.pdf`);
    } catch (e) {
      console.error("[PDF] error:", e);
    } finally {
      setGeneratingPdf(false);
    }
  };

  /* ───── Render ───── */
  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-7xl px-6 py-10">

        {/* Header */}
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
          <p className="text-xs uppercase tracking-[0.2em] text-brand">Teacher · Proctoring</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">AI Proctoring Reports</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Review trust scores, violations, and snapshots for every student.
          </p>
        </motion.div>

        {/* ── Filter Strip ── */}
        <motion.div
          initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
          className="mb-6 grid grid-cols-2 gap-3 rounded-2xl border border-border/60 bg-surface-elevated p-4 md:grid-cols-4"
        >
          {/* Department */}
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
              <Building2 className="h-3 w-3" /> Department
            </label>
            {loadingCourses ? (
              <div className="flex items-center gap-2 text-xs text-muted-foreground py-2">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading...
              </div>
            ) : (
              <select className={selectClass} value={selDept} onChange={e => handleDeptChange(e.target.value)}
                disabled={departments.length === 0}>
                <option value="">Select Department</option>
                {departments.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
            )}
          </div>

          {/* Course */}
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
              <BookOpen className="h-3 w-3" /> Course
            </label>
            <select className={selectClass} value={selCourse}
              onChange={e => handleCourseChange(e.target.value)}
              disabled={!selDept || coursesForDept.length === 0}>
              <option value="">{!selDept ? "Select dept first" : "Select Course"}</option>
              {coursesForDept.map(c => <option key={c._id} value={c.name}>{c.name}</option>)}
            </select>
          </div>

          {/* Semester */}
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
              <GraduationCap className="h-3 w-3" /> Semester
            </label>
            <select className={selectClass} value={selSem}
              onChange={e => handleSemChange(e.target.value)}
              disabled={!selCourse || availableSems.length === 0}>
              <option value="">{!selCourse ? "Select course first" : "Select Semester"}</option>
              {availableSems.map(s => <option key={s} value={`Semester ${s}`}>Semester {s}</option>)}
            </select>
          </div>

          {/* Subject */}
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
              <Layers className="h-3 w-3" /> Subject
            </label>
            <select className={selectClass} value={selSubject}
              onChange={e => handleSubjectChange(e.target.value)}
              disabled={!selSem || subjectsForTeacher.length === 0}>
              <option value="">{!selSem ? "Select semester first" : "Select Subject"}</option>
              {subjectsForTeacher.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
        </motion.div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[320px_1fr]">

          {/* ── Exam List ── */}
          <motion.div
            initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}
            className="rounded-2xl border border-border/60 bg-surface-elevated p-5"
          >
            <div className="mb-4 flex items-center gap-2">
              <ClipboardList className="h-4 w-4 text-brand" />
              <h2 className="text-sm font-semibold uppercase tracking-wider">Exams</h2>
            </div>

            {!selSubject && (
              <p className="text-sm text-muted-foreground">
                Select a subject above to see exams.
              </p>
            )}

            {selSubject && loadingExams && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading exams...
              </div>
            )}

            {selSubject && !loadingExams && exams.length === 0 && (
              <p className="text-sm text-muted-foreground">No exams found for this subject.</p>
            )}

            <div className="space-y-2">
              {exams.map(exam => {
                const active = selectedExam?._id === exam._id;
                return (
                  <button key={exam._id} onClick={() => fetchReport(exam)}
                    className={`group w-full rounded-xl border p-3 text-left transition ${
                      active
                        ? "border-brand/50 bg-gradient-to-br from-brand/10 to-accent-violet/10"
                        : "border-border/50 bg-input/20 hover:border-brand/40 hover:bg-input/40"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{exam.title}</p>
                        <p className="truncate text-xs text-muted-foreground">{exam.subject}</p>
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          {exam.duration} mins · {exam.questions?.length || 0} questions
                        </p>
                      </div>
                      <ChevronRight className={`h-4 w-4 shrink-0 transition ${
                        active ? "text-brand" : "text-muted-foreground group-hover:translate-x-0.5 group-hover:text-brand"
                      }`} />
                    </div>
                  </button>
                );
              })}
            </div>
          </motion.div>

          {/* ── Report Panel ── */}
          <motion.div
            initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl border border-border/60 bg-surface-elevated p-6"
          >
            {!selectedExam && (
              <div className="flex h-full min-h-[400px] flex-col items-center justify-center text-center">
                <ShieldCheck className="mb-4 h-12 w-12 text-brand/60" />
                <p className="text-sm text-muted-foreground">
                  {!selSubject
                    ? "Select department, course, semester and subject to get started."
                    : "Select an exam to view the proctoring report."}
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
                    <input type="number" min={0} max={100} value={threshold}
                      onChange={e => setThreshold(Number(e.target.value))}
                      className="w-28 rounded-lg border border-border/60 bg-input/30 px-3 py-2 text-sm outline-none focus:border-brand/60 focus:ring-2 focus:ring-brand/30"
                    />
                  </div>
                  <div className="flex gap-2">
                    {(["risky", "clean"] as const).map(order => (
                      <button key={order} onClick={() => setSortOrder(order)}
                        className={`rounded-lg px-3 py-2 text-xs font-medium transition ${
                          sortOrder === order
                            ? "bg-gradient-to-r from-brand to-accent-violet text-brand-foreground"
                            : "border border-border/60 bg-input/30 text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {order === "risky" ? "Risky First" : "Clean First"}
                      </button>
                    ))}
                  </div>
                </div>

                {loading && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" /> Loading report...
                  </div>
                )}

                {/* Student Table */}
                {!loading && sortedReport.length > 0 && (
                  <div className="overflow-x-auto rounded-xl border border-border/50">
                    <table className="w-full text-sm">
                      <thead className="bg-input/30 text-xs uppercase tracking-wider text-muted-foreground">
                        <tr>
                          {["Student","Score","%","Result","Trust","Risk","Violations","Action"].map(h => (
                            <th key={h} className={`px-4 py-3 ${h === "Action" ? "text-right" : "text-left"}`}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {sortedReport.map(student => {
                          const risk = getRisk(student.trustScore);
                          const pass = isPass(student.percentage);
                          return (
                            <tr key={student.studentId} className="border-t border-border/40 hover:bg-input/20">
                              <td className="px-4 py-3">
                                <p className="font-medium">{student.name}</p>
                                <p className="text-xs text-muted-foreground">{student.email}</p>
                              </td>
                              <td className="px-4 py-3 text-muted-foreground">
                                {student.marksObtained !== null ? `${student.marksObtained}/${student.totalMarks}` : "—"}
                              </td>
                              <td className="px-4 py-3 text-muted-foreground">
                                {student.percentage !== null ? `${student.percentage.toFixed(1)}%` : "—"}
                              </td>
                              <td className="px-4 py-3">
                                {student.percentage !== null ? (
                                  <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs ${
                                    pass ? "bg-emerald-500/10 text-emerald-400" : "bg-rose-500/10 text-rose-400"
                                  }`}>
                                    {pass ? "Pass" : "Fail"}
                                  </span>
                                ) : "—"}
                              </td>
                              <td className="px-4 py-3">{student.trustScore}/100</td>
                              <td className="px-4 py-3">
                                <span className={`inline-flex items-center gap-1.5 text-xs ${risk.tone}`}>
                                  <span className={`h-1.5 w-1.5 rounded-full ${risk.dot}`} />
                                  {risk.label}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-muted-foreground">{student.violationCount}</td>
                              <td className="px-4 py-3">
                                <div className="flex justify-end gap-2">
                                  <button onClick={() => handleStudentSelect(student)}
                                    className="inline-flex items-center gap-1 rounded-md border border-border/60 bg-input/30 px-2.5 py-1 text-xs hover:border-brand/40 hover:text-brand">
                                    <Eye className="h-3.5 w-3.5" /> View
                                  </button>
                                  <button disabled={generatingPdf} onClick={() => generatePDF(student)}
                                    className="inline-flex items-center gap-1 rounded-md bg-gradient-to-r from-brand to-accent-violet px-2.5 py-1 text-xs font-medium text-brand-foreground shadow-sm shadow-brand/20 disabled:opacity-50">
                                    {generatingPdf ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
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

                {!loading && sortedReport.length === 0 && (
                  <p className="text-sm text-muted-foreground">No proctoring data found for this exam.</p>
                )}

                {/* Student Detail */}
                <AnimatePresence>
                  {selectedStudent && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                      className="mt-8 rounded-2xl border border-border/60 bg-gradient-to-br from-brand/5 to-accent-violet/5 p-6"
                    >
                      <div className="mb-5 flex items-center justify-between gap-3">
                        <div>
                          <p className="text-xs uppercase tracking-wider text-brand">Violation Log</p>
                          <h3 className="mt-1 text-lg font-semibold">{selectedStudent.name}</h3>
                          <p className="text-xs text-muted-foreground">
                            {selectedStudent.violations.length} events
                          </p>
                        </div>
                        <button disabled={generatingPdf} onClick={() => generatePDF(selectedStudent)}
                          className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-brand to-accent-violet px-4 py-2 text-sm font-medium text-brand-foreground shadow shadow-brand/30 disabled:opacity-50">
                          {generatingPdf ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
                          {generatingPdf ? "Generating..." : "Download PDF"}
                        </button>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        {selectedStudent.violations.map((v, i) => {
                          const snap = snapshots.find(s => Math.abs(s.timestamp - v.timestamp) < 2);
                          const isAudio = v.type === "sustained_speech" || v.type === "conversation_detected";
                          return (
                            <div key={i} className="rounded-xl border border-border/50 bg-surface-elevated p-4">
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
                                <span>Action: <span className={v.action === "penalty" ? "text-rose-400" : "text-amber-400"}>{v.action}</span></span>
                                {v.trustScore !== null && (
                                  <span className="col-span-2">Score after: <span className="text-foreground">{v.trustScore}</span></span>
                                )}
                                {v.detail && <span className="col-span-2">{v.detail}</span>}
                              </div>

                              {/* Audio violation — no snapshot */}
                              {isAudio && (
                                <p className="mt-3 inline-flex items-center gap-1 rounded-md border border-brand/30 bg-brand/10 px-2 py-1 text-[11px] text-brand">
                                  <CheckCircle2 className="h-3 w-3" /> Audio only violation
                                </p>
                              )}

                              {/* Visual violation — always show snapshot if exists */}
                              {!isAudio && snap && (
                                <div className="mt-3">
                                  <img
                                    src={`data:image/jpeg;base64,${snap.snapshot}`}
                                    alt={v.type}
                                    onClick={() => setEnlargedSnap(snap)}
                                    className="w-full cursor-pointer rounded-lg ring-1 ring-inset ring-brand/20 transition hover:ring-brand/50"
                                  />
                                  <p className="mt-1 text-[11px] text-muted-foreground">Click to enlarge</p>
                                </div>
                              )}
                              {!isAudio && !snap && (
                                <p className="mt-3 text-[11px] text-muted-foreground">No snapshot captured</p>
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

      {/* Enlarged Snapshot Modal */}
      <AnimatePresence>
        {enlargedSnap && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => setEnlargedSnap(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          >
            <motion.div
              initial={{ scale: 0.95 }} animate={{ scale: 1 }} exit={{ scale: 0.95 }}
              onClick={e => e.stopPropagation()}
              className="relative max-w-3xl rounded-2xl border border-border/60 bg-surface-elevated p-4"
            >
              <button onClick={() => setEnlargedSnap(null)}
                className="absolute right-3 top-3 rounded-full bg-background/70 p-1.5 text-muted-foreground hover:text-foreground">
                <X className="h-4 w-4" />
              </button>
              <img
                src={`data:image/jpeg;base64,${enlargedSnap.snapshot}`}
                alt="snapshot"
                className="w-full rounded-lg ring-1 ring-inset ring-brand/20"
              />
              <p className="mt-3 text-sm text-muted-foreground">
                {formatType(enlargedSnap.type)} — {formatTime(enlargedSnap.timestamp)}
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ProctoringReports;