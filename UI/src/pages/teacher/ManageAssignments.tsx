import React, { useEffect, useState, useCallback, ChangeEvent, FormEvent } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import axios from "axios";
import { useAuth } from "../../context/useAuth";

import {
  Users, ClipboardList, Plus, Trash2, Eye, Download, FileText, Clock,
  CheckCircle2, XCircle, AlertTriangle, User as UserIcon, Sparkles, Inbox,
  CalendarClock, BookOpen, Award, ArrowLeft, ListChecks,
} from "lucide-react";
import {
  createAssignment, getAllAssignments, deleteAssignment,
  getSubmissions, reviewSubmission, getCourses,
} from '../../services/api';

// ─── Types ────────────────────────────────────────────────────────────────────

interface Assignment {
  _id: string; title: string; subject: string;
  description: string; deadline: string; total_marks: number;
}
interface StudentInfo { _id: string; name: string; email: string; course: string; semester: string; }
interface Submission {
  _id: string; student_id: StudentInfo; file_name: string; file_path: string;
  submitted_at: string; reviewed_at?: string; status: string;
  is_late: boolean; marks_obtained?: number; feedback?: string;
}
interface EvalForm { marks: string | number; feedback: string; }
interface FormData {
  title: string; subject: string; description: string; deadline: string;
  total_marks: string; target_department: string; target_course: string; target_semester: string;
}

interface Subject {
  _id: string;
  name: string;
  code: string;
  semester: number;
}

interface SubjectAssignment {
  subjectCode: string;
  subjectName: string;
  semester: number;
}

interface AssignedCourse {
  _id: string;
  name: string;
  code: string;
  department: string;
  totalSemesters: number;
  subjects: Subject[];
  assignedTeachers: {
    teacherId: string;
    teacherName: string;
    subjectAssignments: SubjectAssignment[];
  }[];
}

// ─── Constants ────────────────────────────────────────────────────────────────

const inputBase =
  "w-full rounded-xl bg-input/60 border border-border px-4 py-3 text-foreground placeholder:text-muted-foreground outline-none transition-all duration-200 focus:border-brand focus:bg-input focus:ring-4 focus:ring-brand/20 hover:border-brand/40";
const labelBase = "mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted-foreground";

// ─── Component ────────────────────────────────────────────────────────────────

const ManageAssignments: React.FC = () => {
  const { user, isAuthenticated } = useAuth();

  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const [assignedCourses, setAssignedCourses] = useState<AssignedCourse[]>([]);
  const [loadingCourses, setLoadingCourses] = useState(true);

  const [form, setForm] = useState<FormData>({
    title: "", subject: "", description: "", deadline: "",
    total_marks: "", target_department: "", target_course: "", target_semester: "",
  });
  const [selectedAssignment, setSelectedAssignment] = useState<Assignment | null>(null);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [evalForms, setEvalForms] = useState<{ [key: string]: EvalForm }>({});

  // ── Fetch teacher's assigned courses ──────────────────────────────────────
  useEffect(() => {
    const fetchAssignedCourses = async () => {
      try {
        setLoadingCourses(true);
        const res = await getCourses();
        const allCourses: AssignedCourse[] = res?.data?.data || res?.data || [];
        
        // Filter to only courses where this teacher is assigned
        const teacherCourses = Array.isArray(allCourses) 
          ? allCourses.filter(course =>
              course.assignedTeachers?.some(at => at.teacherId === user?._id)
            )
          : [];
        
        setAssignedCourses(teacherCourses);
      } catch (err) {
        console.error("Failed to fetch assigned courses:", err);
        toast.error("Could not load your assigned courses");
      } finally {
        setLoadingCourses(false);
      }
    };
    if (isAuthenticated && user?._id) fetchAssignedCourses();
  }, [isAuthenticated, user?._id]);

  // ── Derived chained options ───────────────────────────────────────────────

  const departments = Array.from(new Set(assignedCourses.map(c => c.department)));

  const coursesForDept = assignedCourses.filter(c => c.department === form.target_department);

  const selectedCourse = coursesForDept.find(c => c.name === form.target_course) ?? null;

  // Extract semester numbers from course's subjects
  const availableSemesters = selectedCourse
    ? Array.from(new Set(selectedCourse.subjects.map(s => s.semester))).sort((a, b) => a - b)
    : [];

  // Get teacher's subject assignments for selected course
  const teacherAssignment = selectedCourse?.assignedTeachers.find(
    at => at.teacherId === user?._id
  );

  // Filter to subjects the teacher is assigned to AND that match the selected semester
  const semesterNumber = form.target_semester 
    ? parseInt(form.target_semester.replace("Semester ", ""))
    : null;

  const subjectsForTeacher = selectedCourse && teacherAssignment && semesterNumber
    ? teacherAssignment.subjectAssignments
        .filter(assignment => assignment.semester === semesterNumber)
        .map(assignment => assignment.subjectName)
    : [];

  // ── Form field change — cascade reset downstream ──────────────────────────

  const handleFormChange = (
    e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;

    if (name === "target_department") {
      setForm(prev => ({ ...prev, target_department: value, target_course: "", target_semester: "", subject: "" }));
      return;
    }
    if (name === "target_course") {
      setForm(prev => ({ ...prev, target_course: value, target_semester: "", subject: "" }));
      return;
    }
    if (name === "target_semester") {
      setForm(prev => ({ ...prev, target_semester: value, subject: "" }));
      return;
    }
    setForm(prev => ({ ...prev, [name]: value }));
  };

  // ── Fetch assignments ─────────────────────────────────────────────────────

  const fetchAssignments = useCallback(async (isRefresh = false): Promise<void> => {
    try {
      if (isRefresh) setRefreshing(true); else setLoading(true);
      setError("");
      const response = await getAllAssignments();
      const assignmentsData = response?.data?.data || response?.data || [];
      setAssignments(Array.isArray(assignmentsData) ? assignmentsData : []);
    } catch (err) {
      console.error("Failed to fetch assignments:", err);
      let errorMsg = "Failed to load assignments";
      if (axios.isAxiosError(err)) errorMsg = err.response?.data?.message || errorMsg;
      setError(errorMsg);
      toast.error(errorMsg);
      setAssignments([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { fetchAssignments(); }, [fetchAssignments]);

  // ── Auth guard ────────────────────────────────────────────────────────────

  if (!isAuthenticated || !user || !user._id) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-8 max-w-md text-center">
          <AlertTriangle className="h-12 w-12 text-destructive mx-auto mb-4" />
          <h2 className="text-lg font-semibold text-destructive mb-2">Authentication Required</h2>
          <p className="text-sm text-muted-foreground">You must be logged in to manage assignments.</p>
        </div>
      </div>
    );
  }

  // ── Create ────────────────────────────────────────────────────────────────

  const handleCreate = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    setSubmitting(true);
    setError("");

    try {
      if (!form.title.trim())          { setError("Title is required"); return; }
      if (!form.subject.trim())        { setError("Subject is required"); return; }
      if (!form.deadline)              { setError("Deadline is required"); return; }
      if (!form.total_marks || Number(form.total_marks) <= 0) { setError("Total marks must be greater than 0"); return; }
      if (!form.description.trim())   { setError("Description is required"); return; }
      if (!form.target_department)    { setError("Please select a department"); return; }
      if (!form.target_course)        { setError("Please select a course"); return; }
      if (!form.target_semester)      { setError("Please select a semester"); return; }

      const deadlineDate = new Date(form.deadline);
      if (isNaN(deadlineDate.getTime())) { setError("Invalid deadline format"); return; }

      const payload = {
        title: form.title.trim(),
        subject: form.subject.trim(),
        description: form.description.trim(),
        deadline: deadlineDate.toISOString(),
        total_marks: Number(form.total_marks),
        created_by: user._id,
        target_department: form.target_department,
        target_course: form.target_course,
        target_semester: form.target_semester,
      };

      await createAssignment(payload);
      toast.success("Assignment created successfully!");
      setForm({
        title: "", subject: "", description: "", deadline: "",
        total_marks: "", target_department: "", target_course: "", target_semester: "",
      });
      await fetchAssignments(true);
    } catch (err) {
      console.error("Failed to create assignment:", err);
      let errorMsg = "Failed to create assignment";
      if (axios.isAxiosError(err)) errorMsg = err.response?.data?.message || err.message || errorMsg;
      else if (err instanceof Error) errorMsg = err.message;
      setError(errorMsg);
      toast.error(errorMsg);
    } finally {
      setSubmitting(false);
    }
  };

  // ── Delete / Submissions / Review ─────────────────────────────────────────

  const handleDelete = async (id: string): Promise<void> => {
    if (!window.confirm("Delete this assignment?")) return;
    try {
      await deleteAssignment(id);
      setAssignments(assignments.filter(a => a._id !== id));
      if (selectedAssignment?._id === id) { setSelectedAssignment(null); setSubmissions([]); }
      toast.success("Assignment deleted");
    } catch (err) {
      console.error(err);
      let errorMsg = "Failed to delete assignment";
      if (axios.isAxiosError(err)) errorMsg = err.response?.data?.message || errorMsg;
      toast.error(errorMsg);
    }
  };

  const handleViewSubmissions = async (assignment: Assignment): Promise<void> => {
    try {
      const response = await getSubmissions(assignment._id);
      const subs = response?.data?.data || response?.data || [];
      setSubmissions(Array.isArray(subs) ? subs : []);
      setSelectedAssignment(assignment);
      const forms: { [key: string]: EvalForm } = {};
      (Array.isArray(subs) ? subs : []).forEach((s: Submission) => {
        forms[s._id] = { marks: s.marks_obtained || "", feedback: s.feedback || "" };
      });
      setEvalForms(forms);
    } catch (err) {
      console.error("Failed to fetch submissions:", err);
      let errorMsg = "Failed to load submissions";
      if (axios.isAxiosError(err)) errorMsg = err.response?.data?.message || errorMsg;
      toast.error(errorMsg);
    }
  };

  const handleEvalChange = (submissionId: string, field: string, value: string): void => {
    setEvalForms(prev => ({ ...prev, [submissionId]: { ...prev[submissionId], [field]: value } }));
  };

  const handleReview = async (submissionId: string, status: string, requireMarks = true): Promise<void> => {
    const { marks, feedback } = evalForms[submissionId] || {};
    if (requireMarks && status === "accepted" && !marks) { toast.error("Please enter marks before accepting."); return; }
    try {
      await reviewSubmission(submissionId, {
        status: status as 'pending' | 'accepted' | 'rejected',
        marks_obtained: marks ? Number(marks) : undefined,
        feedback: feedback || undefined,
      });
      toast.success("Submission reviewed successfully!");
      if (selectedAssignment) await handleViewSubmissions(selectedAssignment);
    } catch (err) {
      console.error("Failed to review submission:", err);
      let errorMsg = "Failed to review submission";
      if (axios.isAxiosError(err)) errorMsg = err.response?.data?.message || errorMsg;
      toast.error(errorMsg);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="flex items-center gap-3 text-muted-foreground">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-brand/30 border-t-brand" />
          Loading assignments...
        </div>
      </div>
    );
  }

  const statusBadge = (status: string) => {
    const s = status.toLowerCase();
    if (s === "accepted") return "border-brand/30 bg-brand/10 text-brand";
    if (s === "rejected") return "border-destructive/30 bg-destructive/10 text-destructive";
    return "border-amber-400/30 bg-amber-400/10 text-amber-600";
  };

  const totalSubs = submissions.length;
  const pendingCount = submissions.filter(s => s.status.toLowerCase() === "pending").length;
  const reviewedCount = submissions.filter(s => s.status.toLowerCase() !== "pending").length;
  const totalMarksAcrossAssignments = assignments.reduce((sum, a) => sum + (a.total_marks || 0), 0);

  return (
    <div className="min-h-screen px-4 py-8 md:py-12">
      <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="mx-auto max-w-7xl space-y-8">

        {/* Error Banner */}
        {error && (
          <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
            className="flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" /><span>{error}</span>
          </motion.div>
        )}

        {/* No assignments warning */}
        {!loadingCourses && assignedCourses.length === 0 && (
          <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
            className="flex items-start gap-3 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-700">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
            <span>You have no subjects assigned yet. Please contact the admin to get subjects assigned to your account.</span>
          </motion.div>
        )}

        {/* HERO */}
        <div className="overflow-hidden rounded-3xl border border-border bg-gradient-to-br from-brand/10 via-card/60 to-[var(--accent-violet)]/10 p-6 md:p-8 backdrop-blur">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-brand to-[var(--accent-violet)] text-brand-foreground shadow-lg shadow-brand/30">
                <ClipboardList className="h-8 w-8" />
              </div>
              <div>
                <h1 className="font-serif text-3xl font-semibold tracking-tight text-slate-700 md:text-4xl">Manage Assignments</h1>
                <p className="mt-1 text-sm text-muted-foreground">Create assignments, review student submissions, and grade work</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:flex sm:items-center">
              <StatPill icon={<ListChecks className="h-4 w-4 text-brand" />} label="Assignments" value={assignments.length} />
              <StatPill icon={<Award className="h-4 w-4 text-brand" />} label="Total Marks" value={totalMarksAcrossAssignments} />
            </div>
          </div>
        </div>

        {/* MAIN GRID */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[420px_1fr]">
          {/* CREATE FORM */}
          <motion.section initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}
            className="h-fit overflow-hidden rounded-2xl border border-border bg-card/80 shadow-sm backdrop-blur lg:sticky lg:top-6">
            <SectionHeader icon={<Plus className="h-5 w-5" />} title="Create Assignment" subtitle="Publish a new assignment" />

            <form onSubmit={handleCreate} className="space-y-5 p-6 md:p-8 md:pt-6">
              <label className="block">
                <span className={labelBase}>Title</span>
                <input className={inputBase} name="title" placeholder="e.g. Algebra Worksheet 1"
                  value={form.title} onChange={handleFormChange} required disabled={submitting} />
              </label>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <label className="block">
                  <span className={labelBase}>Total Marks</span>
                  <input className={inputBase} name="total_marks" type="number" placeholder="100"
                    value={form.total_marks} onChange={handleFormChange} required disabled={submitting} />
                </label>
                <label className="block">
                  <span className={labelBase}>Deadline</span>
                  <input className={inputBase} name="deadline" type="datetime-local"
                    value={form.deadline} onChange={handleFormChange} required disabled={submitting} />
                </label>
              </div>

              {/* ── Target Audience (chained) ── */}
              <div>
                <div className="mb-3 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  <Users className="h-3.5 w-3.5" /> Target Audience
                </div>

                {loadingCourses ? (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground py-2">
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-brand/30 border-t-brand" />
                    Loading your assigned courses...
                  </div>
                ) : (
                  <div className="space-y-3">
                    {/* Department */}
                    <label className="block">
                      <span className={labelBase}>Department</span>
                      <select className={inputBase} name="target_department"
                        value={form.target_department} onChange={handleFormChange} required
                        disabled={submitting || departments.length === 0}>
                        <option value="">Select Department</option>
                        {departments.map(d => <option key={d} value={d}>{d}</option>)}
                      </select>
                    </label>

                    {/* Course — filtered by department */}
                    <label className="block">
                      <span className={labelBase}>Course</span>
                      <select className={inputBase} name="target_course"
                        value={form.target_course} onChange={handleFormChange} required
                        disabled={submitting || !form.target_department || coursesForDept.length === 0}>
                        <option value="">
                          {!form.target_department ? "Select Department first" : "Select Course"}
                        </option>
                        {coursesForDept.map(c => (
                          <option key={c._id} value={c.name}>{c.name}</option>
                        ))}
                      </select>
                    </label>

                    {/* Semester — filtered by available semesters in course */}
                    <label className="block">
                      <span className={labelBase}>Semester</span>
                      <select className={inputBase} name="target_semester"
                        value={form.target_semester} onChange={handleFormChange} required
                        disabled={submitting || !form.target_course || availableSemesters.length === 0}>
                        <option value="">
                          {!form.target_course ? "Select Course first" : "Select Semester"}
                        </option>
                        {availableSemesters.map(s => (
                          <option key={s} value={`Semester ${s}`}>Semester {s}</option>
                        ))}
                      </select>
                    </label>

                    {/* Subject — only teacher's assigned subjects for selected semester */}
                    <label className="block">
                      <span className={labelBase}>Subject</span>
                      {subjectsForTeacher.length > 0 ? (
                        <select className={inputBase} name="subject"
                          value={form.subject} onChange={handleFormChange} required
                          disabled={submitting || !form.target_semester}>
                          <option value="">
                            {!form.target_semester ? "Select Semester first" : "Select Subject"}
                          </option>
                          {subjectsForTeacher.map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                      ) : (
                        <input className={inputBase} name="subject"
                          placeholder={form.target_semester ? "No subjects assigned for this semester" : "Select Department, Course & Semester first"}
                          value={form.subject} onChange={handleFormChange}
                          disabled={submitting || !form.target_semester || subjectsForTeacher.length === 0}
                          required />
                      )}
                    </label>
                  </div>
                )}
              </div>

              <label className="block">
                <span className={labelBase}>Description</span>
                <textarea className={`${inputBase} min-h-[110px] resize-y`} name="description"
                  placeholder="Brief description and instructions..."
                  value={form.description} onChange={handleFormChange} required disabled={submitting} />
              </label>

              <button type="submit" disabled={submitting || assignedCourses.length === 0}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand to-[var(--accent-violet)] px-6 py-3 font-semibold text-brand-foreground shadow-lg shadow-brand/30 transition-all hover:shadow-xl hover:shadow-brand/40 disabled:cursor-not-allowed disabled:opacity-60">
                {submitting ? (
                  <><span className="h-4 w-4 animate-spin rounded-full border-2 border-brand-foreground/30 border-t-brand-foreground" /> Creating...</>
                ) : (
                  <><Sparkles className="h-4 w-4" /> Create Assignment</>
                )}
              </button>
            </form>
          </motion.section>

          {/* ASSIGNMENTS LIST */}
          <motion.section initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="space-y-4">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <ListChecks className="h-4 w-4 text-brand" />
                <h2 className="font-serif text-lg font-semibold text-slate-700">All Assignments</h2>
              </div>
              <div className="flex items-center gap-2">
                {refreshing && <span className="h-4 w-4 animate-spin rounded-full border-2 border-brand/30 border-t-brand" />}
                <span className="rounded-full border border-brand/30 bg-brand/10 px-3 py-1 text-xs font-medium text-brand">
                  {assignments.length} total
                </span>
              </div>
            </div>

            {assignments.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border bg-card/40 py-16 text-center">
                <ClipboardList className="h-10 w-10 text-muted-foreground/50" />
                <p className="text-sm text-muted-foreground">No assignments yet</p>
                <p className="text-xs text-muted-foreground/70">Create one using the form on the left</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {assignments.map(a => {
                  const isSelected = selectedAssignment?._id === a._id;
                  return (
                    <div key={a._id}
                      className={`group flex flex-col gap-3 rounded-2xl border bg-card/80 p-5 shadow-sm backdrop-blur transition-all hover:shadow-md ${isSelected ? "border-brand ring-2 ring-brand/20" : "border-border hover:border-brand/40"}`}>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand/20 to-[var(--accent-violet)]/20 text-brand ring-1 ring-brand/30">
                          <FileText className="h-5 w-5" />
                        </div>
                        <span className="rounded-full border border-brand/30 bg-brand/5 px-2.5 py-0.5 text-xs font-medium text-brand">
                          {a.total_marks} pts
                        </span>
                      </div>
                      <div>
                        <h3 className="font-serif text-base font-semibold text-slate-700 line-clamp-1">{a.title}</h3>
                        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                          <BookOpen className="h-3 w-3" />{a.subject}
                        </p>
                      </div>
                      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <CalendarClock className="h-3.5 w-3.5" />{new Date(a.deadline).toLocaleString()}
                      </p>
                      <div className="mt-1 flex gap-2 border-t border-border pt-3">
                        <button onClick={() => handleViewSubmissions(a)}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-brand/30 bg-brand/5 px-3 py-1.5 text-xs font-medium text-brand transition-colors hover:bg-brand/10">
                          <Inbox className="h-3.5 w-3.5" /> Submissions
                        </button>
                        <button onClick={() => handleDelete(a._id)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-1.5 text-xs font-medium text-destructive transition-colors hover:bg-destructive/10">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </motion.section>
        </div>

        {/* SUBMISSIONS PANEL */}
        <AnimatePresence>
          {selectedAssignment && (
            <motion.section initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
              className="overflow-hidden rounded-2xl border border-border bg-card/80 shadow-sm backdrop-blur">
              <div className="flex flex-col gap-4 border-b border-border bg-gradient-to-r from-brand/5 to-transparent px-6 py-5 md:flex-row md:items-center md:justify-between md:px-8">
                <div className="flex items-center gap-3">
                  <button onClick={() => { setSelectedAssignment(null); setSubmissions([]); }}
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-input/40 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  <div>
                    <p className="text-xs uppercase tracking-wider text-muted-foreground">Submissions</p>
                    <h2 className="font-serif text-xl font-semibold text-slate-700">{selectedAssignment.title}</h2>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <MiniStat label="Total" value={totalSubs} />
                  <MiniStat label="Pending" value={pendingCount} tone="amber" />
                  <MiniStat label="Reviewed" value={reviewedCount} tone="brand" />
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-brand/30 bg-gradient-to-r from-brand/10 to-[var(--accent-violet)]/10 px-3 py-1 text-xs">
                    <Sparkles className="h-3.5 w-3.5 text-brand" />
                    <strong className="text-foreground">{selectedAssignment.total_marks}</strong>
                    <span className="text-muted-foreground">marks</span>
                  </span>
                </div>
              </div>

              <div className="p-6 md:p-8">
                {submissions.length === 0 ? (
                  <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border py-12 text-center">
                    <Inbox className="h-10 w-10 text-muted-foreground/50" />
                    <p className="text-sm text-muted-foreground">No submissions yet</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {submissions.map(s => (
                      <div key={s._id} className="overflow-hidden rounded-2xl border border-border bg-surface-elevated/60 shadow-sm">
                        <div className="flex flex-col gap-4 border-b border-border bg-input/20 px-5 py-4 md:flex-row md:items-center md:justify-between">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand/20 to-[var(--accent-violet)]/20 text-brand ring-1 ring-brand/30">
                              <UserIcon className="h-5 w-5" />
                            </div>
                            <div className="space-y-0.5">
                              <p className="text-sm font-semibold text-foreground">{s.student_id.name}</p>
                              <p className="text-xs text-muted-foreground">{s.student_id.email}</p>
                              <p className="text-xs text-muted-foreground">{s.student_id.course} · {s.student_id.semester}</p>
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${s.is_late ? "border-amber-400/30 bg-amber-400/10 text-amber-600" : "border-brand/30 bg-brand/10 text-brand"}`}>
                              {s.is_late ? <><AlertTriangle className="h-3 w-3" /> Late</> : <><CheckCircle2 className="h-3 w-3" /> On Time</>}
                            </span>
                            <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium uppercase tracking-wider ${statusBadge(s.status)}`}>
                              {s.status}
                            </span>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-5 p-5 md:grid-cols-[260px_1fr]">
                          <div className="space-y-3 rounded-xl border border-border bg-input/30 p-4">
                            <div className="flex items-center gap-2">
                              <FileText className="h-4 w-4 text-brand" />
                              <p className="truncate text-sm font-medium text-foreground" title={s.file_name}>{s.file_name}</p>
                            </div>
                            <div className="space-y-1 text-xs text-muted-foreground">
                              <p className="flex items-center gap-1.5"><Clock className="h-3 w-3" />{new Date(s.submitted_at).toLocaleString()}</p>
                              {s.reviewed_at && (
                                <p className="flex items-center gap-1.5"><CheckCircle2 className="h-3 w-3 text-brand" /> Reviewed: {new Date(s.reviewed_at).toLocaleString()}</p>
                              )}
                            </div>
                            <div className="flex flex-wrap gap-2 pt-1">
                              <a href={"http://localhost:5000/" + s.file_path} target="_blank" rel="noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-accent">
                                <Eye className="h-3.5 w-3.5" /> View
                              </a>
                              <a href={"http://localhost:5000/" + s.file_path} download={s.file_name}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-brand/30 bg-brand/5 px-3 py-1.5 text-xs font-medium text-brand transition-colors hover:bg-brand/10">
                                <Download className="h-3.5 w-3.5" /> Download
                              </a>
                            </div>
                          </div>

                          <div>
                            {s.status === "rejected" ? (
                              <div className="flex h-full items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                                <XCircle className="h-4 w-4" /> This submission has been rejected
                              </div>
                            ) : s.is_late && s.status === "pending" ? (
                              <div className="space-y-3 rounded-xl border border-amber-400/30 bg-amber-400/10 p-4">
                                <p className="text-sm text-amber-700">Submitted after the deadline. Accept to proceed with evaluation, or reject it.</p>
                                <div className="flex flex-wrap gap-2">
                                  <button onClick={() => handleReview(s._id, "accepted", false)}
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-brand to-[var(--accent-violet)] px-4 py-2 text-xs font-semibold text-brand-foreground shadow-md shadow-brand/30 transition-all hover:shadow-lg">
                                    <CheckCircle2 className="h-3.5 w-3.5" /> Accept Late
                                  </button>
                                  <button onClick={() => handleReview(s._id, "rejected", false)}
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-2 text-xs font-semibold text-destructive transition-colors hover:bg-destructive/10">
                                    <XCircle className="h-3.5 w-3.5" /> Reject
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="space-y-4">
                                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                  <label className="block">
                                    <span className={labelBase}>Marks (out of {selectedAssignment.total_marks})</span>
                                    <input className={inputBase} type="number" min="0" max={selectedAssignment.total_marks}
                                      placeholder="Enter marks" value={evalForms[s._id]?.marks || ""}
                                      onChange={(e: ChangeEvent<HTMLInputElement>) => handleEvalChange(s._id, "marks", e.target.value)} />
                                  </label>
                                  <label className="block">
                                    <span className={labelBase}>Feedback (optional)</span>
                                    <input className={inputBase} type="text" placeholder="Enter feedback"
                                      value={evalForms[s._id]?.feedback || ""}
                                      onChange={(e: ChangeEvent<HTMLInputElement>) => handleEvalChange(s._id, "feedback", e.target.value)} />
                                  </label>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                  <button onClick={() => handleReview(s._id, "accepted")}
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-brand to-[var(--accent-violet)] px-4 py-2 text-xs font-semibold text-brand-foreground shadow-md shadow-brand/30 transition-all hover:shadow-lg">
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    {s.marks_obtained != null ? "Update Evaluation" : "Submit Evaluation"}
                                  </button>
                                  {s.status === "pending" && (
                                    <button onClick={() => handleReview(s._id, "rejected", false)}
                                      className="inline-flex items-center gap-1.5 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-2 text-xs font-semibold text-destructive transition-colors hover:bg-destructive/10">
                                      <XCircle className="h-3.5 w-3.5" /> Reject
                                    </button>
                                  )}
                                </div>
                                {s.marks_obtained != null && (
                                  <div className="flex flex-wrap gap-x-6 gap-y-2 rounded-xl border border-brand/20 bg-gradient-to-r from-brand/5 to-[var(--accent-violet)]/5 px-4 py-3 text-sm">
                                    <span className="flex items-center gap-2 text-foreground">
                                      <Sparkles className="h-4 w-4 text-brand" />
                                      Current Marks: <strong className="text-brand">{s.marks_obtained} / {selectedAssignment.total_marks}</strong>
                                    </span>
                                    {s.feedback && <span className="text-muted-foreground">💬 {s.feedback}</span>}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.section>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
};

/* ─── Helpers ─────────────────────────────────────────────────────────────── */

const SectionHeader: React.FC<{ icon: React.ReactNode; title: string; subtitle: string }> = ({ icon, title, subtitle }) => (
  <div className="flex items-center gap-3 border-b border-border bg-gradient-to-r from-brand/5 to-transparent px-6 py-5 md:px-8">
    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand/30 to-[var(--accent-violet)]/30 text-brand ring-1 ring-brand/30">{icon}</div>
    <div>
      <h2 className="font-serif text-xl font-semibold text-slate-700">{title}</h2>
      <p className="text-xs text-muted-foreground">{subtitle}</p>
    </div>
  </div>
);

const StatPill: React.FC<{ icon: React.ReactNode; label: string; value: number }> = ({ icon, label, value }) => (
  <div className="inline-flex items-center gap-2 rounded-full border border-brand/30 bg-card/60 px-4 py-2 text-sm">
    {icon}<span className="text-muted-foreground">{label}:</span>
    <strong className="font-semibold text-foreground">{value}</strong>
  </div>
);

const MiniStat: React.FC<{ label: string; value: number; tone?: "brand" | "amber" }> = ({ label, value, tone }) => {
  const toneCls = tone === "amber" ? "border-amber-400/30 bg-amber-400/10 text-amber-600"
    : tone === "brand" ? "border-brand/30 bg-brand/10 text-brand"
    : "border-border bg-input/40 text-foreground";
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${toneCls}`}>
      {label}: <strong>{value}</strong>
    </span>
  );
};

export default ManageAssignments;