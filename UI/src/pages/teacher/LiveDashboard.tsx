import { useState, useEffect, useRef, useCallback } from "react";
import { io, Socket } from "socket.io-client";
import { motion, AnimatePresence } from "framer-motion";
import {
  Radio, ChevronRight, Users, AlertTriangle, ShieldCheck,
  ShieldAlert, ShieldOff, X, Loader2, Building2, BookOpen,
  GraduationCap, Layers, ClipboardList, Camera, Ban, StopCircle,
} from "lucide-react";
import {
  getActiveExams, getCourses,
} from "../../services/api";
import { useAuth } from "../../context/useAuth";
import API from "../../services/api";

const SOCKET_URL = import.meta.env.VITE_API_URL?.replace("/api", "") || "http://localhost:5000";

/* ───── Types ───── */
interface AssignedCourse {
  _id: string; name: string; code: string; department: string;
  totalSemesters: number;
  subjects: { _id: string; name: string; code: string; semester: number }[];
  assignedTeachers: {
    teacherId: string; teacherName: string;
    subjectAssignments: { subjectCode: string; subjectName: string; semester: number }[];
  }[];
}
interface Exam {
  _id: string; title: string; subject: string; duration: number;
  total_marks?: number; start_time?: string; questions?: unknown[];
  target_department?: string; target_course?: string; target_semester?: string;
}
interface LiveStudent {
  studentId: string; name: string; email: string;
  trustScore: number; violationCount: number; status: string;
  latestViolation?: { type: string };
}
interface Warning {
  type: string; severity: string; action: string;
  timestamp: number; detail?: string; trustScore?: number;
}
interface Snapshot {
  snapshot: string; timestamp: number; type: string;
}
interface ConfirmAction {
  type: "force_submit" | "disqualify";
  studentId: string; name: string;
}

/* ───── Helpers ───── */
const getRisk = (score: number) => {
  if (score >= 70) return {
    label: "Clean", tone: "text-emerald-400", dot: "bg-emerald-400",
    bar: "bg-emerald-400", border: "border-t-emerald-400",
    badge: "bg-emerald-500/10 text-emerald-400",
  };
  if (score >= 40) return {
    label: "Moderate", tone: "text-amber-400", dot: "bg-amber-400",
    bar: "bg-amber-400", border: "border-t-amber-400",
    badge: "bg-amber-500/10 text-amber-400",
  };
  return {
    label: "Risky", tone: "text-rose-400", dot: "bg-rose-400",
    bar: "bg-rose-400", border: "border-t-rose-400",
    badge: "bg-rose-500/10 text-rose-400",
  };
};

const getStatus = (status: string) => {
  const map: Record<string, { label: string; cls: string }> = {
    active:          { label: "Active",          cls: "text-emerald-400" },
    force_submitted: { label: "Force Submitted", cls: "text-amber-400"   },
    disqualified:    { label: "Disqualified",    cls: "text-rose-400"    },
    submitted:       { label: "Submitted",       cls: "text-muted-foreground" },
  };
  return map[status] || { label: status, cls: "text-muted-foreground" };
};

const formatTime = (ts: number) =>
  new Date(ts * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });

const formatType = (t: string) =>
  t.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

const selectClass =
  "w-full rounded-lg border border-border/60 bg-input/30 px-3 py-2 text-sm text-foreground outline-none transition focus:border-brand/60 focus:ring-2 focus:ring-brand/30 disabled:opacity-40 disabled:cursor-not-allowed";

/* ───── Component ───── */
const LiveDashboard = () => {
  const { user, isAuthenticated } = useAuth();

  /* ── Filter state ── */
  const [assignedCourses, setAssignedCourses] = useState<AssignedCourse[]>([]);
  const [loadingCourses,  setLoadingCourses]  = useState(true);
  const [selDept,    setSelDept]    = useState("");
  const [selCourse,  setSelCourse]  = useState("");
  const [selSem,     setSelSem]     = useState("");
  const [selSubject, setSelSubject] = useState("");

  /* ── Exam / student state ── */
  const [allActiveExams, setAllActiveExams] = useState<Exam[]>([]);
  const [filteredExams,  setFilteredExams]  = useState<Exam[]>([]);
  const [examsLoading,   setExamsLoading]   = useState(false);
  const [selectedExam,   setSelectedExam]   = useState<Exam | null>(null);
  const [students,       setStudents]       = useState<LiveStudent[]>([]);
  const [studentsLoading,setStudentsLoading]= useState(false);

  /* ── Modal state ── */
  const [modalStudent,  setModalStudent]  = useState<LiveStudent | null>(null);
  const [modalWarnings, setModalWarnings] = useState<Warning[]>([]);
  const [modalSnaps,    setModalSnaps]    = useState<Snapshot[]>([]);
  const [modalLoading,  setModalLoading]  = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [actionMsg,     setActionMsg]     = useState("");
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);

  const socketRef = useRef<Socket | null>(null);
  const pollRef   = useRef<ReturnType<typeof setInterval> | null>(null);

  /* ── Socket setup ── */
  useEffect(() => {
    const socket = io(SOCKET_URL);
    socketRef.current = socket;

    socket.on("student_score_update", ({ studentId, trustScore }: { studentId: string; trustScore: number }) => {
      setStudents(prev => prev.map(s =>
        s.studentId === studentId ? { ...s, trustScore } : s
      ));
      // Also update modal student if open
      setModalStudent(prev =>
        prev?.studentId === studentId ? { ...prev, trustScore } : prev
      );
    });

    return () => { socket.disconnect(); };
  }, []);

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
      } catch (e) { console.error("[LiveDashboard] courses:", e); }
      finally { setLoadingCourses(false); }
    };
    load();
  }, [isAuthenticated, user?._id]);

  /* ── Fetch active exams once ── */
  useEffect(() => {
    const load = async () => {
      try {
        setExamsLoading(true);
        const res = await getActiveExams();
        const list: Exam[] = Array.isArray(res.data) ? res.data : res.data.data || [];
        setAllActiveExams(list);
      } catch (e) { console.error("[LiveDashboard] active exams:", e); }
      finally { setExamsLoading(false); }
    };
    load();
  }, []);

  /* ── Filter exams when subject selected ── */
  useEffect(() => {
    if (!selSubject) { setFilteredExams([]); setSelectedExam(null); setStudents([]); return; }
    const filtered = allActiveExams.filter(e =>
      e.target_department === selDept &&
      e.target_course     === selCourse &&
      e.target_semester   === selSem &&
      e.subject           === selSubject
    );
    setFilteredExams(filtered);
    setSelectedExam(null);
    setStudents([]);
  }, [selSubject, allActiveExams]);

  /* ── Derived filter options ── */
  const departments    = Array.from(new Set(assignedCourses.map(c => c.department)));
  const coursesForDept = assignedCourses.filter(c => c.department === selDept);
  const selectedCourse = coursesForDept.find(c => c.name === selCourse) ?? null;
  const availableSems  = selectedCourse
    ? Array.from(new Set(selectedCourse.subjects.map(s => s.semester))).sort((a, b) => a - b)
    : [];
  const teacherAssignment = selectedCourse?.assignedTeachers.find(at => at.teacherId === user?._id);
  const semNumber = selSem ? parseInt(selSem.replace("Semester ", "")) : null;
  const subjectsForTeacher = selectedCourse && teacherAssignment && semNumber
    ? teacherAssignment.subjectAssignments
        .filter(a => a.semester === semNumber)
        .map(a => a.subjectName)
    : [];

  /* ── Cascade reset handlers ── */
  const handleDeptChange = (v: string) => {
    setSelDept(v); setSelCourse(""); setSelSem(""); setSelSubject("");
    setSelectedExam(null); setStudents([]);
  };
  const handleCourseChange = (v: string) => {
    setSelCourse(v); setSelSem(""); setSelSubject("");
    setSelectedExam(null); setStudents([]);
  };
  const handleSemChange = (v: string) => {
    setSelSem(v); setSelSubject("");
    setSelectedExam(null); setStudents([]);
  };

  /* ── Fetch live students ── */
  const fetchStudents = useCallback(async (examId: string) => {
    try {
      const res = await API.get(`/internal/live-students/${examId}`);
      setStudents(res.data || []);
    } catch (e) { console.error("[LiveDashboard] students:", e); }
  }, []);

  /* ── Open exam ── */
  const openExam = useCallback(async (exam: Exam) => {
    // Leave previous room
    if (socketRef.current && selectedExam) {
      socketRef.current.emit("leave_exam_room", { examId: selectedExam._id });
    }
    if (pollRef.current) clearInterval(pollRef.current);

    setSelectedExam(exam);
    setStudents([]);
    setModalStudent(null);
    setStudentsLoading(true);

    socketRef.current?.emit("join_exam_room", { examId: exam._id });

    await fetchStudents(exam._id);
    setStudentsLoading(false);

    pollRef.current = setInterval(() => fetchStudents(exam._id), 10000);
  }, [selectedExam, fetchStudents]);

  /* ── Go back to exam list ── */
  const goBack = useCallback(() => {
    if (socketRef.current && selectedExam) {
      socketRef.current.emit("leave_exam_room", { examId: selectedExam._id });
    }
    if (pollRef.current) clearInterval(pollRef.current);
    setSelectedExam(null);
    setStudents([]);
    setModalStudent(null);
  }, [selectedExam]);

  useEffect(() => () => {
    if (pollRef.current) clearInterval(pollRef.current);
  }, []);

  /* ── Open student modal ── */
  const openStudent = async (student: LiveStudent) => {
    setModalStudent(student);
    setModalWarnings([]);
    setModalSnaps([]);
    setModalLoading(true);
    setActionMsg("");
    setConfirmAction(null);
    try {
      const [warnRes, snapRes] = await Promise.all([
        API.get(`/internal/warnings/${selectedExam!._id}/${student.studentId}`),
        API.get(`/internal/report/${selectedExam!._id}/${student.studentId}/snapshots`),
      ]);
      setModalWarnings(warnRes.data || []);
      setModalSnaps(snapRes.data || []);
    } catch (e) { console.error("[LiveDashboard] modal:", e); }
    finally { setModalLoading(false); }
  };

  /* ── Force Submit ── */
  const handleForceSubmit = async (studentId: string) => {
    setActionLoading(true);
    try {
      await API.post(`/internal/force-submit/${selectedExam!._id}/${studentId}`);
      setActionMsg("✅ Exam force submitted. Student has been notified.");
      setStudents(prev => prev.map(s =>
        s.studentId === studentId ? { ...s, status: "force_submitted" } : s
      ));
      socketRef.current?.emit("terminate_student", {
        targetStudentId: studentId,
        reason: "force_submit",
        message: "Your exam has been force submitted by the teacher.",
      });
    } catch { setActionMsg("❌ Failed to force submit. Try again."); }
    finally { setActionLoading(false); setConfirmAction(null); }
  };

  /* ── Disqualify ── */
  const handleDisqualify = async (studentId: string) => {
    setActionLoading(true);
    try {
      await API.post(`/internal/disqualify/${selectedExam!._id}/${studentId}`);
      setActionMsg("✅ Student disqualified. Their exam has been terminated.");
      setStudents(prev => prev.map(s =>
        s.studentId === studentId ? { ...s, status: "disqualified" } : s
      ));
      socketRef.current?.emit("terminate_student", {
        targetStudentId: studentId,
        reason: "disqualified",
        message: "You have been disqualified from this exam.",
      });
    } catch { setActionMsg("❌ Failed to disqualify. Try again."); }
    finally { setActionLoading(false); setConfirmAction(null); }
  };

  /* ── Stats ── */
  const activeCount = students.filter(s => (s.status || "active") === "active").length;
  const riskyCount  = students.filter(s => s.trustScore < 40).length;

  /* ───── Render ───── */
  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-7xl px-6 py-10">

        {/* Header */}
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
          <div className="flex items-center gap-3">
            <span className="flex h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_2px_rgba(52,211,153,0.6)]" />
            <p className="text-xs uppercase tracking-[0.2em] text-brand">Teacher · Live Monitoring</p>
          </div>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">Live Exam Dashboard</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Monitor students in real-time during active exams.
          </p>
        </motion.div>

        {/* ── Filter Strip ── */}
        <motion.div
          initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
          className="mb-6 grid grid-cols-2 gap-3 rounded-2xl border border-border/60 bg-surface-elevated p-4 md:grid-cols-4"
        >
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
              <Building2 className="h-3 w-3" /> Department
            </label>
            {loadingCourses ? (
              <div className="flex items-center gap-2 py-2 text-xs text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading...
              </div>
            ) : (
              <select className={selectClass} value={selDept}
                onChange={e => handleDeptChange(e.target.value)}
                disabled={departments.length === 0}>
                <option value="">Select Department</option>
                {departments.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
            )}
          </div>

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

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
              <Layers className="h-3 w-3" /> Subject
            </label>
            <select className={selectClass} value={selSubject}
              onChange={e => { setSelSubject(e.target.value); setSelectedExam(null); setStudents([]); }}
              disabled={!selSem || subjectsForTeacher.length === 0}>
              <option value="">{!selSem ? "Select semester first" : "Select Subject"}</option>
              {subjectsForTeacher.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
        </motion.div>

        {/* ── Main Layout ── */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[300px_1fr]">

          {/* ── Exam List ── */}
          <motion.div
            initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}
            className="rounded-2xl border border-border/60 bg-surface-elevated p-5"
          >
            <div className="mb-4 flex items-center gap-2">
              <Radio className="h-4 w-4 text-brand" />
              <h2 className="text-sm font-semibold uppercase tracking-wider">Active Exams</h2>
            </div>

            {!selSubject && (
              <p className="text-sm text-muted-foreground">Select a subject above to see active exams.</p>
            )}

            {selSubject && examsLoading && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading...
              </div>
            )}

            {selSubject && !examsLoading && filteredExams.length === 0 && (
              <p className="text-sm text-muted-foreground">No active exams for this subject right now.</p>
            )}

            <div className="space-y-2">
              {filteredExams.map(exam => {
                const active = selectedExam?._id === exam._id;
                return (
                  <button key={exam._id} onClick={() => openExam(exam)}
                    className={`group w-full rounded-xl border p-3 text-left transition ${
                      active
                        ? "border-brand/50 bg-gradient-to-br from-brand/10 to-accent-violet/10"
                        : "border-border/50 bg-input/20 hover:border-brand/40 hover:bg-input/40"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          {active && <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)]" />}
                          <p className="truncate text-sm font-medium">{exam.title}</p>
                        </div>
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

          {/* ── Right Panel ── */}
          <div>
            {!selectedExam && (
              <motion.div
                initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                className="flex h-full min-h-[400px] flex-col items-center justify-center rounded-2xl border border-border/60 bg-surface-elevated text-center"
              >
                <ShieldCheck className="mb-4 h-12 w-12 text-brand/40" />
                <p className="text-sm text-muted-foreground">
                  {!selSubject
                    ? "Select dept, course, semester and subject to get started."
                    : "Select an active exam to monitor students."}
                </p>
              </motion.div>
            )}

            {selectedExam && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>

                {/* Exam header bar */}
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/60 bg-surface-elevated px-5 py-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]" />
                      <h2 className="font-semibold">{selectedExam.title}</h2>
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">{selectedExam.subject}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-400">
                      <Users className="h-3.5 w-3.5" /> {activeCount} Active
                    </span>
                    {riskyCount > 0 && (
                      <span className="flex items-center gap-1.5 rounded-full bg-rose-500/10 px-3 py-1 text-xs font-medium text-rose-400">
                        <ShieldAlert className="h-3.5 w-3.5" /> {riskyCount} Risky
                      </span>
                    )}
                    <button onClick={goBack}
                      className="rounded-lg border border-border/60 bg-input/30 px-3 py-1.5 text-xs font-medium hover:border-brand/40 hover:text-brand transition">
                      ← Exams
                    </button>
                  </div>
                </div>

                {/* Students */}
                {studentsLoading && (
                  <div className="flex items-center justify-center gap-2 py-20 text-sm text-muted-foreground">
                    <Loader2 className="h-5 w-5 animate-spin" /> Loading students...
                  </div>
                )}

                {!studentsLoading && students.length === 0 && (
                  <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-border/60 bg-surface-elevated py-20 text-center">
                    <ClipboardList className="h-10 w-10 text-muted-foreground/40" />
                    <p className="text-sm text-muted-foreground">No students have started this exam yet.</p>
                  </div>
                )}

                {!studentsLoading && students.length > 0 && (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {students.map(student => {
                      const risk = getRisk(student.trustScore);
                      const st   = getStatus(student.status || "active");
                      return (
                        <motion.button
                          key={student.studentId}
                          initial={{ opacity: 0, scale: 0.97 }}
                          animate={{ opacity: 1, scale: 1 }}
                          onClick={() => openStudent(student)}
                          className={`group rounded-2xl border-t-4 border border-border/50 bg-surface-elevated p-4 text-left transition hover:border-brand/30 hover:shadow-md ${risk.border}`}
                        >
                          {/* Name + status */}
                          <div className="mb-1 flex items-start justify-between gap-2">
                            <p className="truncate text-sm font-semibold">{student.name}</p>
                            <span className={`shrink-0 text-[10px] font-semibold uppercase tracking-wide ${st.cls}`}>
                              {st.label}
                            </span>
                          </div>
                          <p className="mb-3 truncate text-xs text-muted-foreground">{student.email}</p>

                          {/* Trust score */}
                          <div className="mb-1.5 flex items-center justify-between">
                            <span className={`inline-flex items-center gap-1 text-xs font-medium ${risk.tone}`}>
                              <span className={`h-1.5 w-1.5 rounded-full ${risk.dot}`} />
                              {risk.label}
                            </span>
                            <span className={`text-sm font-bold ${risk.tone}`}>
                              {student.trustScore}/100
                            </span>
                          </div>

                          {/* Bar */}
                          <div className="mb-3 h-1.5 w-full overflow-hidden rounded-full bg-border/40">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${risk.bar}`}
                              style={{ width: `${student.trustScore}%` }}
                            />
                          </div>

                          {/* Stats */}
                          <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                            <span className="flex items-center gap-1">
                              <AlertTriangle className="h-3 w-3 text-amber-400" />
                              {student.violationCount} violations
                            </span>
                            {student.latestViolation && (
                              <span className="max-w-[110px] truncate text-rose-400">
                                {formatType(student.latestViolation.type)}
                              </span>
                            )}
                          </div>

                          <p className="mt-2 text-[11px] text-brand opacity-0 transition group-hover:opacity-100">
                            Click to view details →
                          </p>
                        </motion.button>
                      );
                    })}
                  </div>
                )}
              </motion.div>
            )}
          </div>
        </div>
      </div>

      {/* ── Student Modal ── */}
      <AnimatePresence>
        {modalStudent && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => { setModalStudent(null); setConfirmAction(null); setActionMsg(""); }}
            className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/80 p-6"
          >
            <motion.div
              initial={{ scale: 0.96, y: 10 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.96 }}
              onClick={e => e.stopPropagation()}
              className="relative w-full max-w-2xl rounded-2xl border border-border/60 bg-surface-elevated shadow-2xl"
            >
              {/* Modal Header */}
              {(() => {
                const risk = getRisk(modalStudent.trustScore);
                const st   = getStatus(modalStudent.status || "active");
                const isActive = (modalStudent.status || "active") === "active";
                return (
                  <>
                    <div className="flex items-start justify-between gap-4 border-b border-border/50 px-6 py-5">
                      <div>
                        <h2 className="text-lg font-semibold">{modalStudent.name}</h2>
                        <p className="text-xs text-muted-foreground">{modalStudent.email}</p>
                        <div className="mt-2 flex items-center gap-3">
                          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${risk.badge}`}>
                            <span className={`h-1.5 w-1.5 rounded-full ${risk.dot}`} />
                            {risk.label} — {modalStudent.trustScore}/100
                          </span>
                          <span className={`text-xs font-semibold ${st.cls}`}>{st.label}</span>
                        </div>
                      </div>
                      <button onClick={() => { setModalStudent(null); setConfirmAction(null); setActionMsg(""); }}
                        className="rounded-full bg-input/40 p-1.5 text-muted-foreground transition hover:bg-input hover:text-foreground">
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    {/* Action message */}
                    {actionMsg && (
                      <div className={`px-6 py-3 text-sm font-medium border-b border-border/50 ${
                        actionMsg.startsWith("✅") ? "bg-emerald-500/10 text-emerald-400" : "bg-rose-500/10 text-rose-400"
                      }`}>
                        {actionMsg}
                      </div>
                    )}

                    {/* Action buttons */}
                    {isActive && !actionMsg && (
                      <div className="flex gap-3 border-b border-border/50 px-6 py-4">
                        <button
                          onClick={() => setConfirmAction({ type: "force_submit", studentId: modalStudent.studentId, name: modalStudent.name })}
                          className="inline-flex items-center gap-2 rounded-lg border border-amber-400/30 bg-amber-400/10 px-4 py-2 text-sm font-medium text-amber-400 transition hover:bg-amber-400/20"
                        >
                          <StopCircle className="h-4 w-4" /> Force Submit
                        </button>
                        <button
                          onClick={() => setConfirmAction({ type: "disqualify", studentId: modalStudent.studentId, name: modalStudent.name })}
                          className="inline-flex items-center gap-2 rounded-lg border border-rose-400/30 bg-rose-400/10 px-4 py-2 text-sm font-medium text-rose-400 transition hover:bg-rose-400/20"
                        >
                          <Ban className="h-4 w-4" /> Disqualify
                        </button>
                      </div>
                    )}

                    {/* Modal body */}
                    {modalLoading ? (
                      <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
                        <Loader2 className="h-5 w-5 animate-spin" /> Loading student data...
                      </div>
                    ) : (
                      <div className="max-h-[65vh] overflow-y-auto px-6 py-5">

                        {/* Snapshots */}
                        <div className="mb-6">
                          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
                            <Camera className="h-4 w-4 text-brand" />
                            Snapshots
                            <span className="rounded-full bg-brand/10 px-2 py-0.5 text-xs text-brand">
                              {modalSnaps.length}
                            </span>
                          </h3>
                          {modalSnaps.length === 0 ? (
                            <p className="text-xs text-muted-foreground italic">No snapshots captured yet.</p>
                          ) : (
                            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                              {modalSnaps.map((s, i) => (
                                <div key={i} className="overflow-hidden rounded-xl border border-border/50">
                                  <img
                                    src={`data:image/jpeg;base64,${s.snapshot}`}
                                    alt={`snap-${i}`}
                                    className="h-[80px] w-full object-cover"
                                  />
                                  <div className="bg-input/30 px-2 py-1">
                                    <p className="truncate text-[10px] font-medium">{formatType(s.type)}</p>
                                    <p className="text-[10px] text-muted-foreground">{formatTime(s.timestamp)}</p>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Violation Log */}
                        <div>
                          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold">
                            <ShieldOff className="h-4 w-4 text-rose-400" />
                            Violation Log
                            <span className="rounded-full bg-rose-500/10 px-2 py-0.5 text-xs text-rose-400">
                              {modalWarnings.filter(w => w.action === "penalty").length} penalties
                            </span>
                          </h3>
                          {modalWarnings.length === 0 ? (
                            <p className="text-xs text-muted-foreground italic">No violations recorded yet.</p>
                          ) : (
                            <div className="flex flex-col gap-2">
                              {modalWarnings.map((w, i) => (
                                <div key={i}
                                  className={`rounded-xl border-l-4 bg-input/20 px-4 py-3 ${
                                    w.action === "penalty" ? "border-l-rose-400" : "border-l-amber-400"
                                  }`}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <p className="text-sm font-medium">{formatType(w.type)}</p>
                                    <div className="flex items-center gap-2">
                                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                                        w.action === "penalty"
                                          ? "bg-rose-500/10 text-rose-400"
                                          : "bg-amber-500/10 text-amber-400"
                                      }`}>
                                        {w.action}
                                      </span>
                                      <span className="text-[11px] text-muted-foreground">{formatTime(w.timestamp)}</span>
                                    </div>
                                  </div>
                                  {w.detail && (
                                    <p className="mt-1 text-xs text-muted-foreground">{w.detail}</p>
                                  )}
                                  {w.trustScore !== undefined && (
                                    <p className="mt-1 text-[11px] text-muted-foreground">
                                      Score after: <span className="text-foreground">{Math.round(w.trustScore)}</span>
                                    </p>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </>
                );
              })()}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Confirm Dialog ── */}
      <AnimatePresence>
        {confirmAction && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4"
          >
            <motion.div
              initial={{ scale: 0.95 }} animate={{ scale: 1 }} exit={{ scale: 0.95 }}
              className="w-full max-w-sm rounded-2xl border border-border/60 bg-surface-elevated p-6 shadow-2xl"
            >
              <h3 className="mb-2 text-base font-semibold">
                {confirmAction.type === "disqualify" ? "Disqualify Student?" : "Force Submit Exam?"}
              </h3>
              <p className="mb-6 text-sm text-muted-foreground leading-relaxed">
                {confirmAction.type === "disqualify"
                  ? `This will terminate ${confirmAction.name}'s exam and mark them as disqualified. This cannot be undone.`
                  : `This will immediately submit ${confirmAction.name}'s current answers. This cannot be undone.`}
              </p>
              <div className="flex justify-end gap-3">
                <button onClick={() => setConfirmAction(null)}
                  className="rounded-lg border border-border/60 bg-input/30 px-4 py-2 text-sm font-medium transition hover:bg-input">
                  Cancel
                </button>
                <button
                  disabled={actionLoading}
                  onClick={() => confirmAction.type === "disqualify"
                    ? handleDisqualify(confirmAction.studentId)
                    : handleForceSubmit(confirmAction.studentId)
                  }
                  className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium text-white disabled:opacity-50 ${
                    confirmAction.type === "disqualify"
                      ? "bg-rose-500 hover:bg-rose-600"
                      : "bg-amber-500 hover:bg-amber-600"
                  }`}
                >
                  {actionLoading && <Loader2 className="h-4 w-4 animate-spin" />}
                  {confirmAction.type === "disqualify" ? "Yes, Disqualify" : "Yes, Force Submit"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default LiveDashboard;