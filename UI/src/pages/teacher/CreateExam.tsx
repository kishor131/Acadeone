import React, { useState, useEffect, ChangeEvent, FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import axios from "axios";
import { useAuth } from '../../context/useAuth';
import { createExam, getTeacherAssignedCourses, getCourses } from '../../services/api';
import { toast } from 'sonner';
import {
  ClipboardList, Plus, Trash2, Rocket, AlertTriangle,
  CheckCircle2, HelpCircle, Sparkles, ListChecks,
  Clock, BookOpen, CalendarRange, Users,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Option { option_id: string; option_text: string; }
interface Question { question_text: string; options: Option[]; correct_answer: string; marks: string; }
interface ExamData {
  title: string; subject: string; duration: string;
  start_time: string; end_time: string;
  target_department: string; target_course: string; target_semester: string;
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

// ─── Helpers ──────────────────────────────────────────────────────────────────

const inputBase =
  "w-full rounded-xl bg-input/60 border border-border px-4 py-3 text-foreground placeholder:text-muted-foreground outline-none transition-all duration-200 focus:border-brand focus:bg-input focus:ring-4 focus:ring-brand/20 hover:border-brand/40";

const SEMESTERS = Array.from({ length: 8 }, (_, i) => `Semester ${i + 1}`);

// ─── Component ────────────────────────────────────────────────────────────────

const CreateExam: React.FC = () => {
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [assignedCourses, setAssignedCourses] = useState<AssignedCourse[]>([]);
  const [loadingCourses, setLoadingCourses] = useState(true);

  const [examData, setExamData] = useState<ExamData>({
    title: "", subject: "", duration: "", start_time: "", end_time: "",
    target_department: "", target_course: "", target_semester: "",
  });

  const [questions, setQuestions] = useState<Question[]>([
    {
      question_text: "",
      options: [
        { option_id: "a", option_text: "" },
        { option_id: "b", option_text: "" },
        { option_id: "c", option_text: "" },
        { option_id: "d", option_text: "" },
      ],
      correct_answer: "a",
      marks: "",
    },
  ]);

  // ── Fetch teacher's assigned courses on mount ──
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

  // ── Derived options (chained) ──────────────────────────────────────────────

  const departments = Array.from(new Set(assignedCourses.map(c => c.department)));

  const coursesForDept = assignedCourses.filter(
    c => c.department === examData.target_department
  );

  const selectedCourse = coursesForDept.find(c => c.name === examData.target_course) ?? null;

  // Extract semester numbers from course's subjects (e.g., 1, 2, 3, 4)
  const availableSemesters = selectedCourse
    ? Array.from(new Set(selectedCourse.subjects.map(s => s.semester))).sort((a, b) => a - b)
    : [];

  // Get teacher's subject assignments for selected course
  const teacherAssignment = selectedCourse?.assignedTeachers.find(
    at => at.teacherId === user?._id
  );

  // Filter to subjects the teacher is assigned to AND that match the selected semester
  const semesterNumber = examData.target_semester 
    ? parseInt(examData.target_semester.replace("Semester ", ""))
    : null;

  const subjectsForTeacher = selectedCourse && teacherAssignment && semesterNumber
    ? teacherAssignment.subjectAssignments
        .filter(assignment => assignment.semester === semesterNumber)
        .map(assignment => assignment.subjectName)
    : [];

  // ── Handlers ──────────────────────────────────────────────────────────────

  const handleExamChange = (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>): void => {
    const { name, value } = e.target;

    if (name === "target_department") {
      setExamData(prev => ({ ...prev, target_department: value, target_course: "", target_semester: "", subject: "" }));
      return;
    }
    if (name === "target_course") {
      setExamData(prev => ({ ...prev, target_course: value, target_semester: "", subject: "" }));
      return;
    }
    if (name === "target_semester") {
      setExamData(prev => ({ ...prev, target_semester: value, subject: "" }));
      return;
    }

    setExamData(prev => ({ ...prev, [name]: value }));
  };

  const handleQuestionChange = (index: number, field: keyof Question, value: string): void => {
    const updated = [...questions];
    updated[index][field] = value as never;
    setQuestions(updated);
  };

  const handleOptionChange = (qIndex: number, oIndex: number, value: string): void => {
    const updated = [...questions];
    updated[qIndex].options[oIndex].option_text = value;
    setQuestions(updated);
  };

  const addQuestion = (): void => {
    setQuestions([...questions, {
      question_text: "",
      options: [
        { option_id: "a", option_text: "" },
        { option_id: "b", option_text: "" },
        { option_id: "c", option_text: "" },
        { option_id: "d", option_text: "" },
      ],
      correct_answer: "a",
      marks: "",
    }]);
  };

  const removeQuestion = (index: number): void => {
    if (questions.length === 1) return;
    setQuestions(questions.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setSuccess("");

    try {
      if (!examData.title.trim()) { setError("Exam title is required"); return; }
      if (!examData.subject.trim()) { setError("Subject is required"); return; }
      if (!examData.duration || Number(examData.duration) <= 0) { setError("Duration must be greater than 0"); return; }
      if (!examData.start_time) { setError("Start time is required"); return; }
      if (!examData.end_time) { setError("End time is required"); return; }
      if (!examData.target_department) { setError("Please select a department"); return; }
      if (!examData.target_course) { setError("Please select a course"); return; }
      if (!examData.target_semester) { setError("Please select a semester"); return; }

      const startDate = new Date(examData.start_time);
      const endDate = new Date(examData.end_time);

      if (isNaN(startDate.getTime())) { setError("Invalid start time format"); return; }
      if (isNaN(endDate.getTime())) { setError("Invalid end time format"); return; }
      if (endDate <= startDate) { setError("End time must be after start time"); return; }
      if (questions.length === 0) { setError("At least one question is required"); return; }

      for (let i = 0; i < questions.length; i++) {
        const q = questions[i];
        if (!q.question_text.trim()) { setError(`Question ${i + 1}: Question text is required`); return; }
        if (!q.marks || Number(q.marks) <= 0) { setError(`Question ${i + 1}: Marks must be greater than 0`); return; }
        if (q.options.some(opt => !opt.option_text.trim())) { setError(`Question ${i + 1}: All options must be filled`); return; }
      }

      const total_marks = questions.reduce((sum, q) => sum + Number(q.marks), 0);
      const payload = {
        title: examData.title.trim(),
        subject: examData.subject.trim(),
        created_by: user!._id,
        duration: Number(examData.duration),
        target_department: examData.target_department,
        target_course: examData.target_course,
        target_semester: examData.target_semester,
        start_time: startDate.toISOString(),
        end_time: endDate.toISOString(),
        total_marks,
        questions: questions.map(q => ({
          question_text: q.question_text.trim(),
          options: q.options.map(opt => ({ option_id: opt.option_id, option_text: opt.option_text.trim() })),
          correct_answer: q.correct_answer,
          marks: Number(q.marks),
        })),
      };

      const response = await createExam(payload);
      if (response.data?.success) {
        toast.success("Exam created successfully!", { duration: 2000 });
        setSuccess("Exam created successfully!");
        setTimeout(() => navigate("/teacher/manage-exams"), 1500);
      } else {
        throw new Error("Exam creation failed - no success flag in response");
      }
    } catch (err: unknown) {
      let errorMessage = "Failed to create exam";
      if (axios.isAxiosError(err)) {
        errorMessage = err.response?.data?.message || err.response?.data?.error || err.response?.statusText || err.message || errorMessage;
      } else if (err instanceof Error) {
        errorMessage = err.message;
      }
      setError(errorMessage);
      toast.error(errorMessage, { duration: 3000 });
    } finally {
      setLoading(false);
    }
  };

  const totalMarks = questions.reduce((sum, q) => sum + Number(q.marks || 0), 0);

  if (!isAuthenticated || !user || !user._id) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-8 max-w-md text-center">
          <AlertTriangle className="h-12 w-12 text-destructive mx-auto mb-4" />
          <h2 className="text-lg font-semibold text-destructive mb-2">Authentication Required</h2>
          <p className="text-sm text-muted-foreground mb-6">You must be logged in to create an exam.</p>
          <button onClick={() => navigate("/login")} className="px-4 py-2 rounded-lg bg-brand text-brand-foreground font-medium hover:bg-brand/90 transition-colors">
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen px-4 py-8 md:py-12">
      <motion.div
        initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="mx-auto max-w-7xl"
      >
        {/* Hero Banner */}
        <div className="mb-8 overflow-hidden rounded-3xl border border-border bg-gradient-to-br from-brand/10 via-card/60 to-[var(--accent-violet)]/10 p-6 md:p-8 backdrop-blur">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-brand to-[var(--accent-violet)] text-brand-foreground shadow-lg shadow-brand/30">
                <ClipboardList className="h-8 w-8" />
              </div>
              <div>
                <h1 className="font-serif text-3xl font-semibold tracking-tight text-slate-700 md:text-4xl">Create Exam</h1>
                <p className="mt-1 text-sm text-muted-foreground">Build, schedule and publish your exam in minutes</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:flex sm:items-center sm:gap-3">
              <StatPill icon={<ListChecks className="h-4 w-4 text-brand" />} label="Questions" value={questions.length} />
              <StatPill icon={<Sparkles className="h-4 w-4 text-brand" />} label="Total Marks" value={totalMarks} />
            </div>
          </div>
        </div>

        {/* Alerts */}
        {error && (
          <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
            className="mb-6 flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" /><span>{error}</span>
          </motion.div>
        )}
        {success && (
          <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
            className="mb-6 flex items-start gap-3 rounded-xl border border-brand/30 bg-brand/10 px-4 py-3 text-sm text-foreground">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-brand" /><span>{success}</span>
          </motion.div>
        )}

        {!loadingCourses && assignedCourses.length === 0 && (
          <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
            className="mb-6 flex items-start gap-3 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-700">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
            <span>You have no subjects assigned yet. Please contact the admin to get subjects assigned to your account.</span>
          </motion.div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_320px]">
            {/* MAIN COLUMN */}
            <div className="space-y-6">
              <motion.section
                initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.05 }}
                className="rounded-2xl border border-border bg-card/80 shadow-sm backdrop-blur"
              >
                <SectionHeader icon={<ClipboardList className="h-5 w-5" />} title="Exam Details" subtitle="Basic information and schedule" />

                <div className="grid grid-cols-1 gap-5 p-6 md:grid-cols-2 md:p-8 md:pt-6">
                  <FormField label="Title" icon={<BookOpen className="h-3.5 w-3.5" />} className="md:col-span-2">
                    <input className={inputBase} name="title" placeholder="e.g. Mid Term Exam"
                      value={examData.title} onChange={handleExamChange} required />
                  </FormField>

                  {/* ── Target Audience (chained) ── */}
                  <div className="md:col-span-2">
                    <div className="mb-3 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                      <Users className="h-3.5 w-3.5" /> Target Audience
                    </div>

                    {loadingCourses ? (
                      <div className="flex items-center gap-2 text-sm text-muted-foreground py-3">
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-brand/30 border-t-brand" />
                        Loading your assigned courses...
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
                        {/* Department */}
                        <FormField label="Department">
                          <select className={inputBase} name="target_department"
                            value={examData.target_department} onChange={handleExamChange} required
                            disabled={departments.length === 0}>
                            <option value="">Select Department</option>
                            {departments.map(d => <option key={d} value={d}>{d}</option>)}
                          </select>
                        </FormField>

                        {/* Course — filtered by department */}
                        <FormField label="Course">
                          <select className={inputBase} name="target_course"
                            value={examData.target_course} onChange={handleExamChange} required
                            disabled={!examData.target_department || coursesForDept.length === 0}>
                            <option value="">
                              {!examData.target_department ? "Select Department first" : "Select Course"}
                            </option>
                            {coursesForDept.map(c => (
                              <option key={c._id} value={c.name}>{c.name}</option>
                            ))}
                          </select>
                        </FormField>

                        {/* Semester — filtered by available semesters in course */}
                        <FormField label="Semester">
                          <select className={inputBase} name="target_semester"
                            value={examData.target_semester} onChange={handleExamChange} required
                            disabled={!examData.target_course || availableSemesters.length === 0}>
                            <option value="">
                              {!examData.target_course ? "Select Course first" : "Select Semester"}
                            </option>
                            {availableSemesters.map(s => (
                              <option key={s} value={`Semester ${s}`}>Semester {s}</option>
                            ))}
                          </select>
                        </FormField>
                      </div>
                    )}
                  </div>

                  {/* ── Subject — only teacher's assigned subjects for selected semester ── */}
                  <FormField label="Subject" icon={<BookOpen className="h-3.5 w-3.5" />}>
                    {subjectsForTeacher.length > 0 ? (
                      <select className={inputBase} name="subject"
                        value={examData.subject} onChange={handleExamChange} required
                        disabled={!examData.target_semester}>
                        <option value="">
                          {!examData.target_semester ? "Select Semester first" : "Select Subject"}
                        </option>
                        {subjectsForTeacher.map(s => <option key={s} value={s}>{s}</option>)}
                      </select>
                    ) : (
                      <input className={inputBase} name="subject"
                        placeholder={examData.target_semester ? "No subjects assigned for this semester" : "Select Department, Course & Semester first"}
                        value={examData.subject}
                        onChange={handleExamChange}
                        disabled={!examData.target_semester || subjectsForTeacher.length === 0}
                        required />
                    )}
                  </FormField>

                  <FormField label="Duration (minutes)" icon={<Clock className="h-3.5 w-3.5" />}>
                    <input className={inputBase} name="duration" type="number" placeholder="e.g. 60"
                      value={examData.duration} onChange={handleExamChange} required />
                  </FormField>

                  {/* Schedule */}
                  <div className="md:col-span-2">
                    <div className="mb-3 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                      <CalendarRange className="h-3.5 w-3.5" /> Schedule Window
                    </div>
                    <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                      <FormField label="Start Time">
                        <input className={inputBase} name="start_time" type="datetime-local"
                          value={examData.start_time} onChange={handleExamChange} required />
                      </FormField>
                      <FormField label="End Time">
                        <input className={inputBase} name="end_time" type="datetime-local"
                          value={examData.end_time} onChange={handleExamChange} required />
                      </FormField>
                    </div>
                  </div>
                </div>
              </motion.section>

              {/* Questions header */}
              <div className="flex items-center justify-between px-1 pt-2">
                <div className="flex items-center gap-2">
                  <ListChecks className="h-4 w-4 text-brand" />
                  <h2 className="font-serif text-lg font-semibold text-slate-700">
                    Questions <span className="text-muted-foreground">({questions.length})</span>
                  </h2>
                </div>
                <button type="button" onClick={addQuestion}
                  className="group inline-flex items-center gap-1.5 rounded-lg border border-brand/40 bg-brand/5 px-3 py-1.5 text-xs font-medium text-brand transition-all hover:bg-brand/10">
                  <Plus className="h-3.5 w-3.5 transition-transform group-hover:rotate-90" /> Add
                </button>
              </div>

              {/* Questions */}
              {questions.map((q, qIndex) => (
                <motion.section key={qIndex} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4 }} id={`question-${qIndex}`}
                  className="overflow-hidden rounded-2xl border border-border bg-card/80 shadow-sm backdrop-blur">
                  <div className="flex items-center justify-between gap-3 border-b border-border bg-linear-to-r from-brand/5 to-transparent px-6 py-4">
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-linear-to-br from-brand to-accent-violet text-sm font-bold text-brand-foreground shadow-md shadow-brand/30">
                        {qIndex + 1}
                      </span>
                      <div>
                        <h3 className="font-serif text-base font-semibold text-slate-700">Question {qIndex + 1}</h3>
                        <p className="text-xs text-muted-foreground">{q.marks ? `${q.marks} marks` : "Marks not set"}</p>
                      </div>
                    </div>
                    <button type="button" onClick={() => removeQuestion(qIndex)} disabled={questions.length === 1}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs font-medium text-destructive transition-colors hover:bg-destructive/10 disabled:cursor-not-allowed disabled:opacity-40">
                      <Trash2 className="h-3.5 w-3.5" /> Remove
                    </button>
                  </div>

                  <div className="space-y-6 p-6 md:p-8">
                    <FormField label="Question">
                      <textarea className={`${inputBase} min-h-[90px] resize-y`}
                        placeholder="Enter your question here..."
                        value={q.question_text}
                        onChange={(e) => handleQuestionChange(qIndex, "question_text", e.target.value)} required />
                    </FormField>

                    <div>
                      <div className="mb-3 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                        <HelpCircle className="h-3.5 w-3.5" /> Answer Options · select the correct one below
                      </div>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {q.options.map((opt, oIndex) => {
                          const isCorrect = q.correct_answer === opt.option_id;
                          return (
                            <label key={oIndex}
                              className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 transition-all focus-within:ring-4 focus-within:ring-brand/20 ${isCorrect ? "border-brand bg-brand/10" : "border-border bg-input/40 hover:border-brand/40"}`}>
                              <input type="radio" name={`correct-${qIndex}`} value={opt.option_id}
                                checked={isCorrect}
                                onChange={(e) => handleQuestionChange(qIndex, "correct_answer", e.target.value)}
                                className="sr-only" />
                              <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-bold ring-1 ${isCorrect ? "bg-gradient-to-br from-brand to-[var(--accent-violet)] text-brand-foreground ring-brand" : "bg-gradient-to-br from-brand/20 to-[var(--accent-violet)]/20 text-brand ring-brand/30"}`}>
                                {opt.option_id.toUpperCase()}
                              </span>
                              <input className="flex-1 bg-transparent text-foreground placeholder:text-muted-foreground outline-none"
                                placeholder={`Option ${opt.option_id.toUpperCase()}`}
                                value={opt.option_text}
                                onChange={(e) => handleOptionChange(qIndex, oIndex, e.target.value)} required />
                              {isCorrect && <CheckCircle2 className="h-4 w-4 shrink-0 text-brand" />}
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-5 border-t border-border pt-6 md:grid-cols-2">
                      <FormField label="Correct Answer">
                        <select className={inputBase} value={q.correct_answer}
                          onChange={(e) => handleQuestionChange(qIndex, "correct_answer", e.target.value)}>
                          <option value="a">Option A</option>
                          <option value="b">Option B</option>
                          <option value="c">Option C</option>
                          <option value="d">Option D</option>
                        </select>
                      </FormField>
                      <FormField label="Marks for this question">
                        <input className={inputBase} type="number" placeholder="e.g. 5"
                          value={q.marks}
                          onChange={(e) => handleQuestionChange(qIndex, "marks", e.target.value)} required />
                      </FormField>
                    </div>
                  </div>
                </motion.section>
              ))}

              <button type="button" onClick={addQuestion}
                className="group flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-brand/40 bg-brand/5 px-6 py-4 text-sm font-medium text-brand transition-all hover:border-brand hover:bg-brand/10">
                <Plus className="h-4 w-4 transition-transform group-hover:rotate-90" /> Add Another Question
              </button>
            </div>

            {/* SIDEBAR */}
            <aside className="lg:sticky lg:top-6 lg:self-start">
              <div className="space-y-4 rounded-2xl border border-border bg-card/80 p-6 shadow-sm backdrop-blur">
                <div>
                  <h3 className="font-serif text-base font-semibold text-slate-700">Exam Summary</h3>
                  <p className="text-xs text-muted-foreground">Live preview of your exam</p>
                </div>
                <div className="space-y-3">
                  <SummaryRow label="Title" value={examData.title || "—"} />
                  <SummaryRow label="Subject" value={examData.subject || "—"} />
                  <SummaryRow label="Department" value={examData.target_department || "—"} />
                  <SummaryRow label="Course" value={examData.target_course || "—"} />
                  <SummaryRow label="Semester" value={examData.target_semester || "—"} />
                  <SummaryRow label="Duration" value={examData.duration ? `${examData.duration} min` : "—"} />
                  <SummaryRow label="Questions" value={String(questions.length)} />
                  <SummaryRow label="Total Marks" value={String(totalMarks)} highlight />
                </div>

                <div className="border-t border-border pt-4">
                  <div className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">Jump to question</div>
                  <div className="flex flex-wrap gap-2">
                    {questions.map((_, i) => (
                      <a key={i} href={`#question-${i}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-input/40 text-xs font-semibold text-foreground transition-colors hover:border-brand hover:bg-brand/10 hover:text-brand">
                        {i + 1}
                      </a>
                    ))}
                  </div>
                </div>

                <button type="submit" disabled={loading || assignedCourses.length === 0}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand to-[var(--accent-violet)] px-6 py-3 font-semibold text-brand-foreground shadow-lg shadow-brand/30 transition-all hover:shadow-xl hover:shadow-brand/40 disabled:cursor-not-allowed disabled:opacity-60">
                  {loading ? (
                    <><span className="h-4 w-4 animate-spin rounded-full border-2 border-brand-foreground/30 border-t-brand-foreground" /> Creating...</>
                  ) : (
                    <><Rocket className="h-4 w-4" /> Create Exam</>
                  )}
                </button>
              </div>
            </aside>
          </div>
        </form>
      </motion.div>
    </div>
  );
};

/* ─── Helpers ─────────────────────────────────────────────────────────────── */

const SectionHeader: React.FC<{ icon: React.ReactNode; title: string; subtitle: string }> = ({ icon, title, subtitle }) => (
  <div className="flex items-center gap-3 border-b border-border px-6 py-5 md:px-8">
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

const SummaryRow: React.FC<{ label: string; value: string; highlight?: boolean }> = ({ label, value, highlight }) => (
  <div className="flex items-center justify-between gap-3 text-sm">
    <span className="text-muted-foreground">{label}</span>
    <span className={`truncate font-medium ${highlight ? "text-brand" : "text-foreground"}`}>{value}</span>
  </div>
);

interface FormFieldProps { label: string; children: React.ReactNode; icon?: React.ReactNode; className?: string; }
const FormField: React.FC<FormFieldProps> = ({ label, children, icon, className = "" }) => (
  <label className={`block ${className}`}>
    <span className="mb-1.5 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
      {icon}{label}
    </span>
    {children}
  </label>
);

export default CreateExam;