import React, { useState, useEffect, useRef, ChangeEvent, FormEvent } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';
import axios from 'axios';
import { useAuth } from '../../context/useAuth';
import {
  getCourses,
  uploadNote,
  getTeacherNotes,
  deleteNote,
} from '../../services/api';
import {
  BookOpen, Upload, FileText, Trash2, AlertTriangle, Plus,
  FolderOpen, Clock, Eye, Download, Sparkles, Users, ChevronDown,
  File, FileImage, FileSpreadsheet, Presentation, X,
} from 'lucide-react';

// ─── Types ────────────────────────────────────────────────────────────────────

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

interface Note {
  _id: string;
  title: string;
  description?: string;
  subject: string;
  department: string;
  course: string;
  semester: string;
  file_name: string;
  file_path: string;
  file_type: string;
  file_size: number;
  teacher_name: string;
  createdAt: string;
}

interface FormState {
  title: string;
  description: string;
  target_department: string;
  target_course: string;
  target_semester: string;
  subject: string;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const inputBase =
  'w-full rounded-xl bg-input/60 border border-border px-4 py-3 text-foreground placeholder:text-muted-foreground outline-none transition-all duration-200 focus:border-brand focus:bg-input focus:ring-4 focus:ring-brand/20 hover:border-brand/40';
const labelBase = 'mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted-foreground';

const FILE_ICONS: Record<string, React.ReactNode> = {
  'application/pdf': <FileText className="h-5 w-5 text-red-500" />,
  'image/jpeg': <FileImage className="h-5 w-5 text-blue-500" />,
  'image/png': <FileImage className="h-5 w-5 text-blue-500" />,
  'application/vnd.ms-powerpoint': <Presentation className="h-5 w-5 text-orange-500" />,
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': <Presentation className="h-5 w-5 text-orange-500" />,
  'application/vnd.ms-excel': <FileSpreadsheet className="h-5 w-5 text-green-600" />,
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': <FileSpreadsheet className="h-5 w-5 text-green-600" />,
};

const getFileIcon = (type: string) => FILE_ICONS[type] ?? <File className="h-5 w-5 text-muted-foreground" />;

const formatSize = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

// ─── Component ────────────────────────────────────────────────────────────────

const TeacherNotes: React.FC = () => {
  const { user, isAuthenticated } = useAuth();

  const [assignedCourses, setAssignedCourses] = useState<AssignedCourse[]>([]);
  const [loadingCourses, setLoadingCourses] = useState(true);
  const [notes, setNotes] = useState<Note[]>([]);
  const [loadingNotes, setLoadingNotes] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [filterSubject, setFilterSubject] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState<FormState>({
    title: '',
    description: '',
    target_department: '',
    target_course: '',
    target_semester: '',
    subject: '',
  });

  // ── Fetch assigned courses ─────────────────────────────────────────────────
  useEffect(() => {
    if (!isAuthenticated || !user?._id) return;
    (async () => {
      try {
        setLoadingCourses(true);
        const res = await getCourses();
        const allCourses: AssignedCourse[] = res?.data?.data || res?.data || [];
        
        // Filter to only courses where this teacher is assigned
        const teacherCourses = Array.isArray(allCourses)
          ? allCourses.filter(course =>
              course.assignedTeachers?.some(at => at.teacherId === user._id)
            )
          : [];
        
        setAssignedCourses(teacherCourses);
      } catch {
        toast.error('Could not load assigned courses');
      } finally {
        setLoadingCourses(false);
      }
    })();
  }, [isAuthenticated, user?._id]);

  // ── Fetch teacher's notes ──────────────────────────────────────────────────
  const fetchNotes = async () => {
    try {
      setLoadingNotes(true);
      const res = await getTeacherNotes();
      const data: Note[] = res?.data?.data || res?.data || [];
      setNotes(Array.isArray(data) ? data : []);
    } catch {
      toast.error('Could not load notes');
    } finally {
      setLoadingNotes(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated) fetchNotes();
  }, [isAuthenticated]);

  // ── Chained derived options ────────────────────────────────────────────────
  const departments = Array.from(new Set(assignedCourses.map(c => c.department)));

  const coursesForDept = assignedCourses.filter(
    c => c.department === form.target_department
  );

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
    ? parseInt(form.target_semester.replace('Semester ', ''))
    : null;

  const subjectsForTeacher = selectedCourse && teacherAssignment && semesterNumber
    ? teacherAssignment.subjectAssignments
        .filter(assignment => assignment.semester === semesterNumber)
        .map(assignment => assignment.subjectName)
    : [];

  // ── Form handlers ─────────────────────────────────────────────────────────
  const handleFormChange = (
    e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;

    if (name === 'target_department') {
      setForm(p => ({ ...p, target_department: value, target_course: '', target_semester: '', subject: '' }));
    } else if (name === 'target_course') {
      setForm(p => ({ ...p, target_course: value, target_semester: '', subject: '' }));
    } else if (name === 'target_semester') {
      setForm(p => ({ ...p, target_semester: value, subject: '' }));
    } else {
      setForm(p => ({ ...p, [name]: value }));
    }
  };

  const handleFileSelect = (file: File) => setSelectedFile(file);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFileSelect(file);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      toast.error('Please select a file to upload');
      return;
    }
    if (!form.title.trim()) {
      toast.error('Title is required');
      return;
    }
    if (!form.target_department) {
      toast.error('Please select a department');
      return;
    }
    if (!form.target_course) {
      toast.error('Please select a course');
      return;
    }
    if (!form.target_semester) {
      toast.error('Please select a semester');
      return;
    }
    if (!form.subject) {
      toast.error('Please select a subject');
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('file', selectedFile);
      fd.append('title', form.title.trim());
      fd.append('description', form.description.trim());
      fd.append('department', form.target_department);
      fd.append('course', form.target_course);
      fd.append('semester', form.target_semester);
      fd.append('subject', form.subject);

      await uploadNote(fd);
      toast.success('Note uploaded successfully!');
      setForm({
        title: '',
        description: '',
        target_department: '',
        target_course: '',
        target_semester: '',
        subject: '',
      });
      setSelectedFile(null);
      await fetchNotes();
    } catch (err) {
      let msg = 'Failed to upload note';
      if (axios.isAxiosError(err)) msg = err.response?.data?.message || msg;
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this note?')) return;
    try {
      await deleteNote(id);
      setNotes(n => n.filter(x => x._id !== id));
      toast.success('Note deleted');
    } catch (err) {
      let msg = 'Failed to delete note';
      if (axios.isAxiosError(err)) msg = err.response?.data?.message || msg;
      toast.error(msg);
    }
  };

  // ── Filter notes ───────────────────────────────────────────────────────────
  const filteredNotes = filterSubject ? notes.filter(n => n.subject === filterSubject) : notes;
  const allSubjectsInNotes = Array.from(new Set(notes.map(n => n.subject)));

  if (!isAuthenticated || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-8 max-w-md text-center">
          <AlertTriangle className="h-12 w-12 text-destructive mx-auto mb-4" />
          <h2 className="text-lg font-semibold text-destructive">Authentication Required</h2>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen px-4 py-8 md:py-12">
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="mx-auto max-w-7xl space-y-8"
      >
        {/* HERO */}
        <div className="overflow-hidden rounded-3xl border border-border bg-gradient-to-br from-brand/10 via-card/60 to-[var(--accent-violet)]/10 p-6 md:p-8 backdrop-blur">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-brand to-[var(--accent-violet)] text-brand-foreground shadow-lg shadow-brand/30">
                <BookOpen className="h-8 w-8" />
              </div>
              <div>
                <h1 className="font-serif text-3xl font-semibold tracking-tight text-slate-700 md:text-4xl">
                  Upload Notes
                </h1>
                <p className="mt-1 text-sm text-muted-foreground">Share study materials with your students</p>
              </div>
            </div>
            <div className="inline-flex items-center gap-2 rounded-full border border-brand/30 bg-card/60 px-4 py-2 text-sm">
              <Sparkles className="h-4 w-4 text-brand" />
              <span className="text-muted-foreground">Uploaded:</span>
              <strong className="font-semibold text-foreground">{notes.length}</strong>
            </div>
          </div>
        </div>

        {/* No assignments warning */}
        {!loadingCourses && assignedCourses.length === 0 && (
          <div className="flex items-start gap-3 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-sm text-amber-700">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
            <span>You have no subjects assigned yet. Contact the admin to get subjects allocated to your account.</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[420px_1fr]">
          {/* ── UPLOAD FORM ── */}
          <motion.section
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
            className="h-fit overflow-hidden rounded-2xl border border-border bg-card/80 shadow-sm backdrop-blur lg:sticky lg:top-6"
          >
            <div className="flex items-center gap-3 border-b border-border bg-gradient-to-r from-brand/5 to-transparent px-6 py-5 md:px-8">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand/30 to-[var(--accent-violet)]/30 text-brand ring-1 ring-brand/30">
                <Upload className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-serif text-xl font-semibold text-slate-700">Upload Note</h2>
                <p className="text-xs text-muted-foreground">PDF, Word, PPT, Excel, Images</p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5 p-6 md:p-8 md:pt-6">
              {/* Title */}
              <label className="block">
                <span className={labelBase}>Title</span>
                <input
                  className={inputBase}
                  name="title"
                  placeholder="e.g. Chapter 3 - Arrays"
                  value={form.title}
                  onChange={handleFormChange}
                  required
                  disabled={submitting}
                />
              </label>

              {/* Target Audience */}
              <div>
                <div className="mb-3 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  <Users className="h-3.5 w-3.5" /> Target Audience
                </div>
                {loadingCourses ? (
                  <div className="flex items-center gap-2 py-2 text-sm text-muted-foreground">
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-brand/30 border-t-brand" />
                    Loading assigned courses...
                  </div>
                ) : (
                  <div className="space-y-3">
                    {/* Department */}
                    <label className="block">
                      <span className={labelBase}>Department</span>
                      <select
                        className={inputBase}
                        name="target_department"
                        value={form.target_department}
                        onChange={handleFormChange}
                        required
                        disabled={submitting || departments.length === 0}
                      >
                        <option value="">Select Department</option>
                        {departments.map(d => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </label>

                    {/* Course */}
                    <label className="block">
                      <span className={labelBase}>Course</span>
                      <select
                        className={inputBase}
                        name="target_course"
                        value={form.target_course}
                        onChange={handleFormChange}
                        required
                        disabled={submitting || !form.target_department || coursesForDept.length === 0}
                      >
                        <option value="">
                          {!form.target_department ? 'Select Department first' : 'Select Course'}
                        </option>
                        {coursesForDept.map(c => (
                          <option key={c._id} value={c.name}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </label>

                    {/* Semester — filtered by available semesters in course */}
                    <label className="block">
                      <span className={labelBase}>Semester</span>
                      <select
                        className={inputBase}
                        name="target_semester"
                        value={form.target_semester}
                        onChange={handleFormChange}
                        required
                        disabled={submitting || !form.target_course || availableSemesters.length === 0}
                      >
                        <option value="">
                          {!form.target_course ? 'Select Course first' : 'Select Semester'}
                        </option>
                        {availableSemesters.map(s => (
                          <option key={s} value={`Semester ${s}`}>
                            Semester {s}
                          </option>
                        ))}
                      </select>
                    </label>

                    {/* Subject — only teacher's assigned subjects for selected semester */}
                    <label className="block">
                      <span className={labelBase}>Subject</span>
                      {subjectsForTeacher.length > 0 ? (
                        <select
                          className={inputBase}
                          name="subject"
                          value={form.subject}
                          onChange={handleFormChange}
                          required
                          disabled={submitting || !form.target_semester}
                        >
                          <option value="">
                            {!form.target_semester ? 'Select Semester first' : 'Select Subject'}
                          </option>
                          {subjectsForTeacher.map(s => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          className={inputBase}
                          name="subject"
                          placeholder={
                            form.target_semester
                              ? 'No subjects assigned for this semester'
                              : 'Select Department, Course & Semester first'
                          }
                          value={form.subject}
                          onChange={handleFormChange}
                          disabled={submitting || !form.target_semester || subjectsForTeacher.length === 0}
                          required
                        />
                      )}
                    </label>
                  </div>
                )}
              </div>

              {/* Description */}
              <label className="block">
                <span className={labelBase}>Description (optional)</span>
                <textarea
                  className={`${inputBase} min-h-[80px] resize-y`}
                  name="description"
                  placeholder="Brief description of the note..."
                  value={form.description}
                  onChange={handleFormChange}
                  disabled={submitting}
                />
              </label>

              {/* File Drop Zone */}
              <div>
                <span className={labelBase}>File</span>
                <div
                  onDragOver={e => {
                    e.preventDefault();
                    setDragOver(true);
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`relative cursor-pointer rounded-xl border-2 border-dashed px-4 py-6 text-center transition-all ${
                    dragOver
                      ? 'border-brand bg-brand/10'
                      : 'border-border hover:border-brand/50 hover:bg-brand/5'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    className="sr-only"
                    accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.jpg,.jpeg,.png,.gif,.txt"
                    onChange={e => {
                      if (e.target.files?.[0]) handleFileSelect(e.target.files[0]);
                    }}
                  />

                  {selectedFile ? (
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {getFileIcon(selectedFile.type)}
                        <div className="min-w-0 text-left">
                          <p className="truncate text-sm font-medium text-foreground">{selectedFile.name}</p>
                          <p className="text-xs text-muted-foreground">{formatSize(selectedFile.size)}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          setSelectedFile(null);
                        }}
                        className="shrink-0 rounded-lg border border-destructive/30 bg-destructive/5 p-1.5 text-destructive hover:bg-destructive/10"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-2">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand/10 text-brand">
                        <Upload className="h-5 w-5" />
                      </div>
                      <p className="text-sm font-medium text-foreground">Drop file here or click to browse</p>
                      <p className="text-xs text-muted-foreground">
                        PDF, Word, PPT, Excel, Images · Max 50 MB
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || assignedCourses.length === 0}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand to-[var(--accent-violet)] px-6 py-3 font-semibold text-brand-foreground shadow-lg shadow-brand/30 transition-all hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-brand-foreground/30 border-t-brand-foreground" />{' '}
                    Uploading...
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4" /> Upload Note
                  </>
                )}
              </button>
            </form>
          </motion.section>

          {/* ── NOTES LIST ── */}
          <motion.section
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="space-y-4"
          >
            {/* Filter bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-1">
              <div className="flex items-center gap-2">
                <FolderOpen className="h-4 w-4 text-brand" />
                <h2 className="font-serif text-lg font-semibold text-slate-700">Your Notes</h2>
                <span className="rounded-full border border-brand/30 bg-brand/10 px-3 py-0.5 text-xs font-medium text-brand">
                  {filteredNotes.length}
                </span>
              </div>

              {allSubjectsInNotes.length > 0 && (
                <div className="relative">
                  <select
                    value={filterSubject}
                    onChange={e => setFilterSubject(e.target.value)}
                    className="appearance-none rounded-lg border border-border bg-input/60 pl-3 pr-8 py-2 text-xs font-medium text-foreground outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
                  >
                    <option value="">All Subjects</option>
                    {allSubjectsInNotes.map(s => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                </div>
              )}
            </div>

            {loadingNotes ? (
              <div className="flex items-center justify-center gap-3 py-16 text-muted-foreground">
                <span className="h-5 w-5 animate-spin rounded-full border-2 border-brand/30 border-t-brand" />
                Loading notes...
              </div>
            ) : filteredNotes.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border bg-card/40 py-16 text-center">
                <BookOpen className="h-10 w-10 text-muted-foreground/50" />
                <p className="text-sm text-muted-foreground">No notes uploaded yet</p>
                <p className="text-xs text-muted-foreground/70">Upload one using the form on the left</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <AnimatePresence>
                  {filteredNotes.map(note => (
                    <motion.div
                      key={note._id}
                      initial={{ opacity: 0, scale: 0.97 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      layout
                      className="group flex flex-col gap-3 rounded-2xl border border-border bg-card/80 p-5 shadow-sm backdrop-blur transition-all hover:border-brand/40 hover:shadow-md"
                    >
                      {/* Header */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand/20 to-[var(--accent-violet)]/20 ring-1 ring-brand/30">
                          {getFileIcon(note.file_type)}
                        </div>
                        <button
                          onClick={() => handleDelete(note._id)}
                          className="shrink-0 rounded-lg border border-destructive/30 bg-destructive/5 p-2 text-destructive opacity-0 transition-all group-hover:opacity-100 hover:bg-destructive/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {/* Info */}
                      <div className="flex-1">
                        <h3 className="font-serif text-base font-semibold text-slate-700 line-clamp-1">
                          {note.title}
                        </h3>
                        {note.description && (
                          <p className="mt-0.5 text-xs text-muted-foreground line-clamp-2">
                            {note.description}
                          </p>
                        )}
                      </div>

                      {/* Tags */}
                      <div className="flex flex-wrap gap-1.5">
                        <span className="rounded-full bg-brand/10 px-2 py-0.5 text-[11px] font-medium text-brand">
                          {note.subject}
                        </span>
                        <span className="rounded-full bg-input/60 px-2 py-0.5 text-[11px] text-muted-foreground">
                          {note.course}
                        </span>
                        <span className="rounded-full bg-input/60 px-2 py-0.5 text-[11px] text-muted-foreground">
                          {note.semester}
                        </span>
                      </div>

                      {/* Footer */}
                      <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <Clock className="h-3 w-3" />
                          {new Date(note.createdAt).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                          <span className="mx-1">·</span>
                          {formatSize(note.file_size)}
                        </div>
                        <div className="flex gap-1.5">
                          <a
                            href={`http://localhost:5000/${note.file_path}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-accent"
                          >
                            <Eye className="h-3.5 w-3.5" /> View
                          </a>
                          <a
                            href={`http://localhost:5000/${note.file_path}`}
                            download={note.file_name}
                            className="inline-flex items-center gap-1 rounded-lg border border-brand/30 bg-brand/5 px-2.5 py-1.5 text-xs font-medium text-brand transition-colors hover:bg-brand/10"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </a>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            )}
          </motion.section>
        </div>
      </motion.div>
    </div>
  );
};

export default TeacherNotes;