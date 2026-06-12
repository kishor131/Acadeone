import React, { useEffect, useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus, Trash2, X, BookOpen, Users, Code2,
  UserCog, Loader2, Pencil, Check,
} from "lucide-react";
import {
  getCourses, getDepartments, createCourse,
  updateCourse, deleteCourse,
  assignTeacherToCourse, removeTeacherFromCourse,
  getAllUsers,
} from "../../services/api";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Subject { 
  name: string; 
  code: string; 
  semester: number;  // NEW: which semester this subject belongs to
}

interface AssignedTeacher { 
  teacherId: string; 
  teacherName: string; 
  subjects?: string[];  // Old format fallback
  subjectAssignments?: {  // NEW: more detailed structure
    subjectCode: string;
    subjectName: string;
    semester: number;
  }[];
}

interface Course {
  _id: string; 
  name: string; 
  code: string; 
  department: string;
  totalSemesters: number;  // NEW: how many semesters in this course (e.g., 4 for BCA)
  subjects: Subject[]; 
  assignedTeachers: AssignedTeacher[];
  totalStudents: number;
}

interface Teacher { 
  _id: string; 
  name: string; 
  department?: string; 
}

const inputBase =
  "w-full rounded-xl border border-border bg-input/50 px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-all focus:border-brand focus:ring-4 focus:ring-brand/20";

// ─── Helper: Generate Subject Code ────────────────────────────────────────────
function generateSubjectCode(subjectName: string, semester: number, existingCodes: string[]): string {
  // Extract first 1-4 letters as prefix
  const prefix = subjectName
    .split(/\s+/)
    .map(word => word[0].toUpperCase())
    .join("")
    .substring(0, 4);

  // Count existing codes with this prefix
  const count = existingCodes.filter(code => code.startsWith(prefix)).length + 1;
  
  return `${prefix}S${semester}${String(count).padStart(2, "0")}`; // e.g., "DS101", "MATH202"
}

// ─── Error Helper ─────────────────────────────────────────────────────────────
function getErrorMessage(e: unknown, fallback = "An error occurred") {
  function isErr(obj: unknown): obj is { response?: { data?: { message?: string } }; message?: string } {
    return typeof obj === "object" && obj !== null && ("response" in obj || "message" in obj);
  }
  if (typeof e === "string") return e;
  if (isErr(e)) {
    return e.response?.data?.message ?? e.message ?? fallback;
  }
  return fallback;
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function CoursesPage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [departments, setDepartments] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Course | null>(null);
  const [assigning, setAssigning] = useState<Course | null>(null);
  const [assigningLoading, setAssigningLoading] = useState(false);
  const [viewingDetail, setViewingDetail] = useState<Course | null>(null);
  const [filterDept, setFilterDept] = useState("all");

  const fetchAll = async () => {
    try {
      setLoading(true);
      const [coursesRes, deptsRes, teachersRes] = await Promise.all([
        getCourses(),
        getDepartments(),
        getAllUsers({ role: "teacher" }),
      ]);
      setCourses(coursesRes.data.data || []);
      setDepartments(deptsRes.data.data || []);
      setTeachers((teachersRes.data.data || []).filter((t: any) => t.status === "approved"));
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const filtered = useMemo(
    () => (filterDept === "all" ? courses : courses.filter(c => c.department === filterDept)),
    [courses, filterDept]
  );

  const handleDelete = async (id: string) => {
    if (!window.confirm("Delete this course and all its semesters permanently?")) return;
    try {
      await deleteCourse(id);
      setCourses(prev => prev.filter(c => c._id !== id));
    } catch {
      alert("Failed to delete course.");
    }
  };

  const handleOpenAllocate = async (course: Course) => {
    setAssigningLoading(true);
    try {
      // Get fresh course data to ensure subjects are loaded
      const freshCourses = await getCourses();
      const freshCourse = freshCourses.data.data.find((c: Course) => c._id === course._id);
      if (freshCourse) {
        setAssigning(freshCourse);
      } else {
        setAssigning(course);
      }
    } catch (err) {
      console.error("Error fetching fresh course data", err);
      setAssigning(course);
    } finally {
      setAssigningLoading(false);
    }
  };

  const handleCreated = (course: Course) => {
    setCourses(prev => [course, ...prev]);
    if (!departments.includes(course.department)) {
      setDepartments(prev => [...prev, course.department].sort());
    }
    setAdding(false);
    // Refresh to ensure all data is consistent
    setTimeout(() => fetchAll(), 500);
  };

  const handleUpdated = (course: Course) => {
    setCourses(prev => prev.map(c => (c._id === course._id ? course : c)));
    setEditing(null);
  };

  const totalStudents = courses.reduce((a, c) => a + (c.totalStudents || 0), 0);
  const totalSubjects = courses.reduce((a, c) => a + c.subjects.length, 0);

  return (
    <div className="space-y-6">
      {/* HERO */}
      <div className="overflow-hidden rounded-3xl border border-border bg-gradient-to-br from-cyan-500/10 via-card/70 to-brand/10 p-6 backdrop-blur md:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="font-serif text-3xl font-bold tracking-tight text-slate-800 md:text-4xl">
              Courses & Semesters
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage departments, courses, semesters, subjects and teacher allocations.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Stat label="Courses" value={courses.length} variant="blue" />
            <Stat label="Subjects" value={totalSubjects} variant="green" />
            <Stat label="Students" value={totalStudents} variant="violet" />
          </div>
        </div>
      </div>

      {/* CONTROLS */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex flex-wrap gap-2">
          {["all", ...departments].map(d => (
            <button
              key={d}
              onClick={() => setFilterDept(d)}
              className={`rounded-xl px-3 py-1.5 text-xs font-medium capitalize transition-all ${
                filterDept === d
                  ? "bg-gradient-to-r from-brand to-accent-violet text-white shadow-md shadow-brand/30"
                  : "border border-border bg-input/40 text-muted-foreground hover:text-foreground"
              }`}
            >
              {d === "all" ? "All Departments" : d}
            </button>
          ))}
        </div>
        <button
          onClick={() => setAdding(true)}
          className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-brand to-accent-violet px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-brand/30 transition hover:opacity-95"
        >
          <Plus className="h-4 w-4" /> Add Course
        </button>
      </div>

      {/* COURSE LIST */}
      {loading ? (
        <div className="flex items-center justify-center gap-3 rounded-3xl border border-border bg-card/60 py-20 text-muted-foreground">
          <Loader2 className="h-6 w-6 animate-spin text-brand" /> Loading courses...
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-dashed border-border bg-card/60 py-20 text-center">
          <BookOpen className="h-12 w-12 text-muted-foreground/30" />
          <p className="text-sm text-muted-foreground">No courses found. Add one to get started.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {filtered.map(c => (
            <motion.div
              key={c._id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              onClick={() => setViewingDetail(c)}
              className="rounded-3xlborderborder-brand/10bg-gradient-to-brfrom-cardvia-cardto-brand/5p-6shadow-smbackdrop-blurtransition-allcursor-pointerhover:border-brand/30hover:shadow-lghover:shadow-brand/10
"
            >
              {/* Course Header */}
              <div className="flex items-start justify-between gap-4 mb-6">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-serif text-xl font-semibold text-slate-800">{c.name}</h3>
                    <span className="rounded-full bg-brand/10 px-2.5 py-0.5 font-mono text-xs text-brand ring-1 ring-brand/20">
                      {c.code}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{c.department}</p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleOpenAllocate(c);
                    }}
                    disabled={assigningLoading}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-brand/30 bg-brand/10 px-3 py-2 text-xs font-medium text-brand transition hover:bg-brand/20 disabled:opacity-50"
                  >
                    {assigningLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UserCog className="h-3.5 w-3.5" />} Allocate
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditing(c);
                    }}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-input/40 text-muted-foreground transition hover:border-brand/40 hover:text-brand"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDelete(c._id);
                    }}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-input/40 text-muted-foreground transition hover:border-destructive/40 hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Semesters & Subjects */}
              {c.subjects.length > 0 && (
                <div className="space-y-5 mb-6">
                  {Array.from({ length: c.totalSemesters }, (_, i) => i + 1).map(sem => {
                    const semesterSubjects = c.subjects.filter(s => s.semester === sem);
                    if (semesterSubjects.length === 0) return null;
                    
                    return (
                      <div key={sem}>
                        <div className="mb-3 flex items-center gap-2">
                          <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-violet-500 to-blue-500 flex items-center justify-center text-white text-xs font-bold">
                            {sem}
                          </div>
                          <p className="text-sm font-semibold text-foreground">Semester {sem}</p>
                          <span className="text-xs text-muted-foreground ml-auto">
                            {semesterSubjects.length} subject{semesterSubjects.length !== 1 ? "s" : ""}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-2 ml-10">
                          {semesterSubjects.map(subj => (
                            <div
                              key={subj.code}
                              className="rounded-lgborderborder-brand/20bg-brand/5px-3py-2" >
                              <p className="text-xs text-brand/70 font-mono mt-0.5">{subj.name}</p>
                              <p className="text-xs text-cyan-600/70 font-mono mt-0.5">{subj.code}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Assigned Teachers by Semester */}
              {c.assignedTeachers && c.assignedTeachers.length > 0 && (
                <div className="mb-6">
                  <p className="mb-3 text-xs font-semibold text-muted-foreground uppercase">Teacher Allocations</p>
                  <div className="space-y-3">
                    {c.assignedTeachers.map(t => (
                      <div key={t.teacherId} className="rounded-xlborderborder-brand/20bg-gradient-to-rfrom-brand/10to-accent-violet/5p-3">
                        <p className="text-sm font-medium text-brand mb-2">{t.teacherName}</p>
                        {t.subjectAssignments && t.subjectAssignments.length > 0 ? (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 ml-2">
                            {t.subjectAssignments.map((assignment, idx) => (
                              <div key={idx} className="text-xs text-muted-foreground bg-white/40 rounded px-2 py-1">
                                <span className="font-mono font-semibold text-brand">Sem {assignment.semester}:</span> {assignment.subjectName}
                              </div>
                            ))}
                          </div>
                        ) : t.subjects ? (
                          <p className="text-xs text-muted-foreground">{t.subjects.join(", ")}</p>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Stats */}
              <div className="flex items-center gap-3 pt-4 border-t border-border/50">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-brand/20 bg-brand/10 px-3 py-1 text-xs font-medium text-brand">
                  <Users className="h-3 w-3" /> {c.totalStudents} Students
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-input/40 px-3 py-1 text-xs text-muted-foreground">
                  <Code2 className="h-3 w-3" /> {c.totalSemesters} Semester{c.totalSemesters !== 1 ? "s" : ""}
                </span>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* Modals */}
      <AnimatePresence>
        {viewingDetail && (
          <Modal title={`${viewingDetail.name} - Full Details`} onClose={() => setViewingDetail(null)}>
            <CourseDetailView course={viewingDetail} />
          </Modal>
        )}
        {adding && (
          <Modal title="Add Course" onClose={() => setAdding(false)}>
            <CourseForm onSave={handleCreated} onCancel={() => setAdding(false)} departments={departments} />
          </Modal>
        )}
        {editing && (
          <Modal title="Edit Course" onClose={() => setEditing(null)}>
            <CourseForm
              course={editing}
              onSave={handleUpdated}
              onCancel={() => setEditing(null)}
              departments={departments}
            />
          </Modal>
        )}
        {assigning && (
          <Modal title="Allocate Teachers to Semesters" onClose={() => { setAssigning(null); fetchAll(); }}>
            {assigningLoading ? (
              <div className="flex items-center justify-center gap-3 py-12">
                <Loader2 className="h-6 w-6 animate-spin text-brand" />
                <span className="text-sm text-muted-foreground">Loading course subjects...</span>
              </div>
            ) : (
              <AssignTeacherForm
                course={assigning}
                teachers={teachers}
                onDone={() => { setAssigning(null); fetchAll(); }}
              />
            )}
          </Modal>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Course Detail View ──────────────────────────────────────────────────────

const CourseDetailView: React.FC<{ course: Course }> = ({ course }) => (
  <div className="space-y-6 max-h-[70vh] overflow-y-auto pr-2">
    {/* Course Overview */}
    <div className="rounded-2xl border border-border bg-card/70 p-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <p className="text-xs font-semibold text-muted-foreground uppercase">Course Name</p>
          <p className="mt-1 text-sm font-semibold text-foreground">{course.name}</p>
        </div>
        <div>
          <p className="text-xs font-semibold text-muted-foreground uppercase">Course Code</p>
          <p className="mt-1 text-sm font-semibold text-foreground">{course.code}</p>
        </div>
        <div>
          <p className="text-xs font-semibold text-muted-foreground uppercase">Department</p>
          <p className="mt-1 text-sm font-semibold text-foreground">{course.department}</p>
        </div>
        <div>
          <p className="text-xs font-semibold text-muted-foreground uppercase">Total Semesters</p>
          <p className="mt-1 text-sm font-semibold text-foreground">{course.totalSemesters}</p>
        </div>
      </div>
    </div>

    {/* Semesters & Subjects */}
    <div>
      <p className="mb-3 text-sm font-bold text-foreground">Subjects by Semester</p>
      <div className="space-y-4">
        {Array.from({ length: course.totalSemesters }, (_, i) => i + 1).map(sem => {
          const semesterSubjects = course.subjects.filter(s => s.semester === sem);
          if (semesterSubjects.length === 0) return null;

          return (
            <div key={sem} className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-4">
              <div className="mb-3 flex items-center gap-2">
                <div className="h-8w-8rounded-lgbg-gradient-to-brfrom-brandto-accent-violetshadow-mdshadow-brand/20
">
                  {sem}
                </div>
                <p className="text-sm font-semibold text-foreground">Semester {sem}</p>
                <span className="text-xs text-muted-foreground ml-auto">
                  {semesterSubjects.length} subject{semesterSubjects.length !== 1 ? "s" : ""}
                </span>
              </div>
              <div className="space-y-2">
                {semesterSubjects.map(subj => (
                  <div key={subj.code} className="rounded-lg border border-cyan-600/40 bg-white/50 dark:bg-white/10 px-3 py-2">
                    <p className="text-xs font-medium text-cyan-900 dark:text-cyan-200">{subj.name}</p>
                    <p className="text-xs text-cyan-700/70 dark:text-cyan-300/70 font-mono">{subj.code}</p>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>

    {/* Teacher Allocations */}
    {course.assignedTeachers && course.assignedTeachers.length > 0 && (
      <div>
        <p className="mb-3 text-sm font-bold text-foreground">Teacher Allocations</p>
        <div className="space-y-3">
          {course.assignedTeachers.map(teacher => (
            <div key={teacher.teacherId} className="rounded-xl border border-brand/30 bg-brand/10 p-4">
              <p className="text-sm font-semibold text-brand mb-3">{teacher.teacherName}</p>
              <div className="space-y-2">
                {teacher.subjectAssignments && teacher.subjectAssignments.length > 0 ? (
                  teacher.subjectAssignments.map((assignment, idx) => (
                    <div key={idx} className="flex items-center gap-2 rounded-lg bg-white/60 dark:bg-white/10 px-3 py-2">
                      <div className="h-6 w-6 rounded-full bg-gradient-to-br from-violet-500 to-blue-500 flex items-center justify-center text-white text-xs font-bold">
                        {assignment.semester}
                      </div>
                      <div className="flex-1">
                        <p className="text-xs font-medium text-foreground">{assignment.subjectName}</p>
                        <p className="text-xs text-muted-foreground font-mono">{assignment.subjectCode}</p>
                      </div>
                    </div>
                  ))
                ) : teacher.subjects ? (
                  <p className="text-xs text-muted-foreground">{teacher.subjects.join(", ")}</p>
                ) : (
                  <p className="text-xs text-muted-foreground italic">No subjects assigned</p>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    )}

    {/* Stats */}
    <div className="grid grid-cols-3 gap-2 rounded-xl border border-border bg-card/70 p-3">
      <div className="text-center">
        <p className="text-xs text-muted-foreground uppercase font-semibold">Subjects</p>
        <p className="mt-1 text-lg font-bold text-foreground">{course.subjects.length}</p>
      </div>
      <div className="text-center">
        <p className="text-xs text-muted-foreground uppercase font-semibold">Teachers</p>
        <p className="mt-1 text-lg font-bold text-foreground">{course.assignedTeachers?.length || 0}</p>
      </div>
      <div className="text-center">
        <p className="text-xs text-muted-foreground uppercase font-semibold">Students</p>
        <p className="mt-1 text-lg font-bold text-foreground">{course.totalStudents}</p>
      </div>
    </div>
  </div>
);

// ─── Course Form (Add / Edit) ─────────────────────────────────────────────────

const CourseForm: React.FC<{
  course?: Course;
  departments: string[];
  onSave: (c: Course) => void;
  onCancel: () => void;
}> = ({ course, departments, onSave, onCancel }) => {
  const [name, setName] = useState(course?.name || "");
  const [code, setCode] = useState(course?.code || "");
  const [department, setDepartment] = useState(course?.department || "");
  const [newDept, setNewDept] = useState("");
  const [totalSemesters, setTotalSemesters] = useState(course?.totalSemesters || 4); // NEW: semester count
  const [subjects, setSubjects] = useState<Subject[]>(course?.subjects || []);
  const [newSubjectName, setNewSubjectName] = useState("");
  const [newSubjectSemester, setNewSubjectSemester] = useState<number>(1); // NEW: semester selection
  const [loading, setLoading] = useState(false);

  const effectiveDept = department === "__new__" ? newDept : department;

  const addSubject = () => {
    if (!newSubjectName.trim()) {
      alert("Enter subject name.");
      return;
    }
    const existingCodes = subjects.map(s => s.code);
    const newCode = generateSubjectCode(newSubjectName, newSubjectSemester, existingCodes);
    
    if (existingCodes.includes(newCode)) {
      alert(`Subject code ${newCode} already exists.`);
      return;
    }
    
    setSubjects(prev => [...prev, { name: newSubjectName, code: newCode, semester: newSubjectSemester }]);
    setNewSubjectName("");
  };

  const removeSubject = (code: string) => {
    setSubjects(prev => prev.filter(s => s.code !== code));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !code || !effectiveDept) {
      alert("Name, code and department are required.");
      return;
    }
    if (subjects.length === 0) {
      alert("Add at least one subject.");
      return;
    }
    try {
      setLoading(true);
      const payload = { name, code, department: effectiveDept, totalSemesters, subjects };
      let res;
      if (course?._id) {
        res = await updateCourse(course._id, payload);
      } else {
        res = await createCourse(payload);
      }
      onSave(res.data.data);
    } catch (err: any) {
      alert(err?.response?.data?.message || "Failed to save course.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5 max-h-[70vh] overflow-y-auto pr-1">
      {/* Course Info */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Course Name
          </label>
          <input
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="e.g. BCA"
            className={inputBase}
            required
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Course Code
          </label>
          <input
            value={code}
            onChange={e => setCode(e.target.value)}
            placeholder="e.g. BCA2026"
            className={inputBase}
            required
          />
        </div>
      </div>

      {/* NEW: Total Semesters */}
      <div>
        <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Total Semesters in This Course
        </label>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTotalSemesters(prev => Math.max(1, prev - 1))}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-input/40 text-muted-foreground hover:border-brand/40 hover:text-brand transition"
          >
            −
          </button>
          <input
            type="number"
            min="1"
            max="8"
            value={totalSemesters}
            onChange={e => {
              const val = e.target.value;
              if (val === "") setTotalSemesters(1);
              else {
                const num = parseInt(val, 10);
                if (!isNaN(num) && num >= 1 && num <= 8) setTotalSemesters(num);
              }
            }}
            className="w-20 rounded-xl border border-border bg-input/50 px-3 py-2.5 text-center text-sm text-foreground outline-none transition-all focus:border-brand focus:ring-4 focus:ring-brand/20"
            required
          />
          <button
            type="button"
            onClick={() => setTotalSemesters(prev => Math.min(8, prev + 1))}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-input/40 text-muted-foreground hover:border-brand/40 hover:text-brand transition"
          >
            +
          </button>
          <span className="text-xs text-muted-foreground ml-2">(1-8 semesters)</span>
        </div>
      </div>

      {/* Department */}
      <div>
        <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Department
        </label>
        <select
          value={department}
          onChange={e => setDepartment(e.target.value)}
          className={inputBase}
          required
        >
          <option value="">Select Department</option>
          {departments.map(d => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
          <option value="__new__">+ Add New Department</option>
        </select>
        {department === "__new__" && (
          <input
            value={newDept}
            onChange={e => setNewDept(e.target.value)}
            placeholder="New department name"
            className={`${inputBase} mt-2`}
            required
          />
        )}
      </div>

      {/* Subjects with Semester Selection */}
      <div>
        <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Subjects <span className="normal-case font-normal text-muted-foreground/70">(assign to semesters)</span>
        </p>

        {/* Add Subject */}
        <div className="mb-3 space-y-2">
          <input
            value={newSubjectName}
            onChange={e => setNewSubjectName(e.target.value)}
            placeholder="e.g. Data Structures"
            className={inputBase}
            onKeyDown={e => e.key === "Enter" && (e.preventDefault(), addSubject())}
          />
          <div className="grid grid-cols-3 gap-2">
            <select
              value={newSubjectSemester}
              onChange={e => setNewSubjectSemester(parseInt(e.target.value))}
              className={inputBase}
            >
              {Array.from({ length: totalSemesters }, (_, i) => i + 1).map(sem => (
                <option key={sem} value={sem}>
                  Semester {sem}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={addSubject}
              className="col-span-2 rounded-xl bg-gradient-to-r from-brand to-accent-violet px-4 py-3 text-white transition hover:opacity-95 font-medium text-sm flex items-center justify-center gap-2"
            >
              <Plus className="h-4 w-4" /> Add Subject
            </button>
          </div>
        </div>

        {/* Subject List by Semester */}
        <div className="space-y-4">
          {Array.from({ length: totalSemesters }, (_, i) => i + 1).map(sem => {
            const semSubjects = subjects.filter(s => s.semester === sem);
            if (semSubjects.length === 0) return null;
            
            return (
              <div key={sem}>
                <p className="mb-2 text-xs font-semibold text-brand/80">Semester {sem}</p>
                <div className="space-y-2 ml-3">
                  {semSubjects.map(subj => (
                    <div
                      key={subj.code}
                      className="flex items-center justify-between rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-4 py-3"
                    >
                      <div>
                        <p className="text-sm font-medium text-cyan-900">{subj.name}</p>
                        <p className="text-xs text-cyan-700/70 font-mono">{subj.code}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeSubject(subj.code)}
                        className="text-red-500 hover:text-red-700"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Submit */}
      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl border border-border px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-accent"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand to-accent-violet px-4 py-2 text-sm font-medium text-white shadow-md transition hover:opacity-95 disabled:opacity-60"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
          {course ? "Save Changes" : "Create Course"}
        </button>
      </div>
    </form>
  );
};

// ─── Assign Teacher Form ──────────────────────────────────────────────────────

const AssignTeacherForm: React.FC<{
  course: Course;
  teachers: Teacher[];
  onDone: () => void;
}> = ({ course, teachers, onDone }) => {
  const [selectedTeacher, setSelectedTeacher] = useState("");
  const [selectedSubjects, setSelectedSubjects] = useState<{ code: string; semester: number }[]>([]);
  const [loading, setLoading] = useState<string | null>(null);

  const toggleSubject = (code: string, semester: number) => {
    setSelectedSubjects(prev => {
      const exists = prev.some(s => s.code === code && s.semester === semester);
      if (exists) {
        return prev.filter(s => !(s.code === code && s.semester === semester));
      } else {
        return [...prev, { code, semester }];
      }
    });
  };

  const handleAssign = async () => {
    if (!selectedTeacher || !selectedSubjects.length) {
      alert("Select a teacher and at least one subject.");
      return;
    }
    try {
      setLoading("assign");
      await assignTeacherToCourse(course._id, {
        teacherId: selectedTeacher,
        subjects: selectedSubjects,
      });
      onDone();
    } catch (err: any) {
      alert(err?.response?.data?.message || "Failed to assign teacher.");
    } finally {
      setLoading(null);
    }
  };

  const handleRemove = async (teacherId: string) => {
    if (!window.confirm("Remove this teacher from the course?")) return;
    try {
      setLoading(teacherId);
      await removeTeacherFromCourse(course._id, teacherId);
      onDone();
    } catch {
      alert("Failed to remove teacher.");
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="space-y-5 max-h-[70vh] overflow-y-auto pr-1">
      {/* Debug Info - Always at top */}
      {(!course.subjects || course.subjects.length === 0) && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 space-y-3">
          <p className="text-sm font-bold text-red-700 dark:text-red-300">
            ❌ No subjects found for this course
          </p>
          <div className="text-xs text-red-600 dark:text-red-400 space-y-2 font-mono">
            <p><strong>Course Name:</strong> {course.name}</p>
            <p><strong>Course Code:</strong> {course.code}</p>
            <p><strong>Total Semesters:</strong> {course.totalSemesters}</p>
            <p><strong>Subjects Count:</strong> {course.subjects ? course.subjects.length : "undefined"}</p>
          </div>
          <p className="text-xs text-red-600 dark:text-red-400">
            ⚠️ Please go back and edit this course to add subjects before allocating teachers.
          </p>
        </div>
      )}

      {/* If subjects exist, show them with details */}
      {course.subjects && course.subjects.length > 0 && (
        <div className="rounded-lg border border-green-500/30 bg-green-500/10 p-3 space-y-2">
          <p className="text-xs text-green-700 dark:text-green-300 font-semibold">
            ✅ Found {course.subjects.length} subject(s)
          </p>
          <div className="text-xs text-green-600 dark:text-green-400 space-y-1 font-mono max-h-24 overflow-y-auto">
            {course.subjects.map((s, idx) => (
              <div key={idx} className="bg-black/20 rounded px-2 py-1">
                <p>{s.name} ({s.code})</p>
                <p className="text-green-600/70 dark:text-green-400/70">
                  Semester: {s.semester || "❌ NOT SET"}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
      {/* Current Allocations */}
      {course.assignedTeachers && course.assignedTeachers.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Currently Allocated Teachers
          </p>
          <div className="space-y-2">
            {course.assignedTeachers.map(t => (
              <div
                key={t.teacherId}
                className="flex items-center justify-between rounded-xl border border-border bg-input/30 px-4 py-3"
              >
                <div>
                  <p className="text-sm font-medium text-foreground">{t.teacherName}</p>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {t.subjectAssignments && t.subjectAssignments.length > 0 ? (
                      t.subjectAssignments.map((assignment, idx) => (
                        <span key={idx} className="inline-block rounded bg-brand/20 px-2 py-0.5 text-xs text-brand">
                          Sem {assignment.semester}: {assignment.subjectName}
                        </span>
                      ))
                    ) : t.subjects ? (
                      <span className="text-xs text-muted-foreground">{t.subjects.join(", ")}</span>
                    ) : null}
                  </div>
                </div>
                <button
                  onClick={() => handleRemove(t.teacherId)}
                  disabled={loading === t.teacherId}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-destructive/30 text-destructive transition hover:bg-destructive/10"
                >
                  {loading === t.teacherId ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <X className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* New Teacher Selection */}
      <div>
        <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Select Teacher
        </label>
        <select
          value={selectedTeacher}
          onChange={e => setSelectedTeacher(e.target.value)}
          className={inputBase}
        >
          <option value="">Choose a teacher...</option>
          {teachers.map(t => (
            <option key={t._id} value={t._id}>
              {t.name}
            </option>
          ))}
        </select>
      </div>

      {/* Subject Selection by Semester */}
      {course.subjects && course.subjects.length > 0 ? (
        <div>
          <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Assign Subjects by Semester
          </p>
          <div className="space-y-4">
            {Array.from({ length: course.totalSemesters }, (_, i) => i + 1).map(sem => {
              // Handle subjects that may not have semester set - default to semester 1
              const semSubjects = course.subjects.filter(s => (s.semester || 1) === sem);
              
              return (
                <div key={sem}>
                  <div className="mb-2 flex items-center gap-2">
                    <div className="h-6 w-6 rounded bg-gradient-to-br from-violet-500 to-blue-500 flex items-center justify-center text-white text-xs font-bold">
                      {sem}
                    </div>
                    <p className="text-sm font-semibold text-foreground">Semester {sem}</p>
                    <span className="text-xs text-muted-foreground ml-auto">
                      {semSubjects.length > 0 ? `${semSubjects.length} subject(s)` : "No subjects"}
                    </span>
                  </div>
                  {semSubjects.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 ml-8">
                      {semSubjects.map(s => (
                        <label
                          key={s.code}
                          className="flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-input/30 px-3 py-2 text-sm transition hover:border-brand/40"
                        >
                          <input
                            type="checkbox"
                            checked={selectedSubjects.some(x => x.code === s.code && x.semester === (s.semester || 1))}
                            onChange={() => toggleSubject(s.code, s.semester || 1)}
                            className="h-4 w-4 rounded accent-[var(--brand)]"
                          />
                          <div>
                            <p className="text-foreground font-medium">{s.name}</p>
                            <p className="text-xs text-muted-foreground font-mono">{s.code}</p>
                          </div>
                        </label>
                      ))}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
          <p className="text-sm text-amber-700 dark:text-amber-300">
            ℹ️ No subjects to assign for this semester.
          </p>
        </div>
      )}

      {/* Submit */}
      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <button
          type="button"
          onClick={onDone}
          className="rounded-xl border border-border px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-accent"
        >
          Done
        </button>
        <button
          onClick={handleAssign}
          disabled={loading === "assign"}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand to-accent-violet px-4 py-2 text-sm font-medium text-white shadow-md transition hover:opacity-95 disabled:opacity-60"
        >
          {loading === "assign" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <UserCog className="h-4 w-4" />
          )}
          Allocate Teacher
        </button>
      </div>
    </div>
  );
};

// ─── Shared ───────────────────────────────────────────────────────────────────

const Stat = ({
  label,
  value,
  variant = "blue",
}: {
  label: string;
  value: number;
  variant?: "blue" | "green" | "violet";
}) => {
  const styles = {
    blue: {
      card:
        "bg-gradient-to-br from-brand/10 via-card to-brand/5 border-brand/20",
      text: "text-brand",
    },
    green: {
      card:
        "bg-gradient-to-br from-emerald-500/10 via-card to-emerald-500/5 border-emerald-500/20",
      text: "text-emerald-600",
    },
    violet: {
      card:
        "bg-gradient-to-br from-violet-500/10 via-card to-violet-500/5 border-violet-500/20",
      text: "text-violet-600",
    },
  };

  return (
    <div
      className={`rounded-2xl border px-5 py-4 shadow-sm backdrop-blur text-center ${styles[variant].card}`}
    >
      <p className="text-xs uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
      <p className={`mt-1 text-2xl font-bold ${styles[variant].text}`}>
        {value}
      </p>
    </div>
  );
};

const Modal: React.FC<{ title: string; onClose: () => void; children: React.ReactNode }> = ({
  title,
  onClose,
  children,
}) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
    <motion.div
      initial={{ opacity: 0, y: 16, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8, scale: 0.98 }}
      transition={{ duration: 0.25 }}
      className="w-full max-w-2xl overflow-hidden rounded-3xl border border-border bg-card shadow-xl"
    >
      <div className="flex items-center justify-between border-b border-border bg-gradient-to-r from-brand/10 to-accent-violet/10 px-6 py-4">
        <h2 className="font-serif text-lg font-semibold text-slate-700">{title}</h2>
        <button
          onClick={onClose}
          className="rounded-lg p-1 text-muted-foreground transition hover:bg-accent hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="p-6">{children}</div>
    </motion.div>
  </div>
);