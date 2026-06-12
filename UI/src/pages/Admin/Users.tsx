import React, { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  User, Search, Pencil, Trash2, Eye, GraduationCap,
  UserCog, ShieldCheck, X, CheckCircle2, XCircle,
  Loader2, Phone, MapPin, BookOpen, Building2,
  Calendar, Users as UsersIcon, Clock, AlertTriangle,
} from "lucide-react";
import {
  getAllUsers, adminUpdateUser, adminDeleteUser,
  getPendingTeachers, approveTeacher, rejectTeacher,
} from "../../services/api";

// ─── Types ───────────────────────────────────────────────────────────────────

type Role   = "student" | "teacher" | "admin";
type Status = "active" | "pending" | "approved" | "rejected";

interface UserData {
  _id:            string;
  name:           string;
  email:          string;
  role:           Role;
  status:         Status;
  studentId?:     string;
  teacherId?:     string;
  adminId?:       string;
  phone?:         string;
  dob?:           string;
  gender?:        string;
  nationality?:   string;
  currentAddress?:string;
  department?:    string;
  course?:        string;
  semester?:      string;
  institution?:   string;
  designation?:   string;
  subjects?:      string[];
  createdAt?:     string;
}

interface PendingTeacher extends UserData {
  teacherId: string;
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function UsersPage() {
  const [users,           setUsers]           = useState<UserData[]>([]);
  const [pendingTeachers, setPendingTeachers] = useState<PendingTeacher[]>([]);
  const [loading,         setLoading]         = useState(true);
  const [pendingLoading,  setPendingLoading]  = useState(true);
  const [query,           setQuery]           = useState("");
  const [filter,          setFilter]          = useState<Role | "all">("all");
  const [filterDepartment, setFilterDepartment] = useState("");
  const [filterCourse,    setFilterCourse]    = useState("");
  const [deptOptions,     setDeptOptions]     = useState<string[]>([]);
  const [courseOptions,   setCourseOptions]   = useState<{ name: string; _id: string }[]>([]);
  const [viewing,         setViewing]         = useState<UserData | null>(null);
  const [editing,         setEditing]         = useState<UserData | null>(null);
  const [rejectingId,     setRejectingId]     = useState<string | null>(null);
  const [rejectReason,    setRejectReason]    = useState("");
  const [actionLoading,   setActionLoading]   = useState<string | null>(null);
  const [error,           setError]           = useState("");

  // ── Fetch all users ───────────────────────────────────────────────────────
  const fetchUsers = async () => {
    try {
      setLoading(true);
      const res = await getAllUsers();
      setUsers(res.data.data || []);
    } catch (err) {
      setError("Failed to load users.");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // ── Fetch pending teachers ────────────────────────────────────────────────
  const fetchPendingTeachers = async () => {
    try {
      setPendingLoading(true);
      const res = await getPendingTeachers();
      setPendingTeachers(res.data.teachers || []);
    } catch (err) {
      console.error(err);
    } finally {
      setPendingLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
    fetchPendingTeachers();
    // Fetch departments for filter
    fetch(`${import.meta.env.VITE_API_URL || "http://localhost:5000/api"}/courses/departments`)
      .then(res => res.json())
      .then(data => setDeptOptions(data?.data || []))
      .catch(err => console.error("Failed to load departments", err));
  }, []);

  // Fetch courses when filter department changes
  useEffect(() => {
    if (!filterDepartment) {
      setCourseOptions([]);
      setFilterCourse("");
      return;
    }
    fetch(`${import.meta.env.VITE_API_URL || "http://localhost:5000/api"}/courses?department=${filterDepartment}`)
      .then(res => res.json())
      .then(data => {
        const courses = data?.data || [];
        setCourseOptions(courses.map((c: any) => ({ name: c.name, _id: c._id })));
      })
      .catch(err => console.error("Failed to load courses", err));
  }, [filterDepartment]);

  // ── Filtered list ─────────────────────────────────────────────────────────
  const filtered = useMemo(() =>
    users.filter(u =>
      (filter === "all" || u.role === filter) &&
      (filterDepartment === "" || u.department === filterDepartment) &&
      (filterCourse === "" || u.course === filterCourse) &&
      (
        u.name.toLowerCase().includes(query.toLowerCase()) ||
        u.email.toLowerCase().includes(query.toLowerCase()) ||
        (u.studentId || "").toLowerCase().includes(query.toLowerCase()) ||
        (u.teacherId || "").toLowerCase().includes(query.toLowerCase())
      )
    ),
    [users, query, filter, filterDepartment, filterCourse]
  );

  const counts = {
    all:     users.length,
    student: users.filter(u => u.role === "student").length,
    teacher: users.filter(u => u.role === "teacher").length,
    admin:   users.filter(u => u.role === "admin").length,
  };

  // ── Handlers ──────────────────────────────────────────────────────────────
  const handleDelete = async (id: string) => {
    if (!window.confirm("Delete this user permanently?")) return;
    try {
      setActionLoading(id);
      await adminDeleteUser(id);
      setUsers(prev => prev.filter(u => u._id !== id));
    } catch (err) {
      alert("Failed to delete user.");
      console.error(err);
    } finally {
      setActionLoading(null);
    }
  };

  const handleSave = async (updated: UserData) => {
    try {
      setActionLoading(updated._id);
      const res = await adminUpdateUser(updated._id, updated as unknown as Record<string, unknown>);
      const savedUser = res.data.data;
      setUsers(prev => prev.map(u => u._id === savedUser._id ? savedUser : u));
      setEditing(null);
    } catch (err) {
      alert("Failed to update user.");
      console.error(err);
    } finally {
      setActionLoading(null);
    }
  };

  const handleApprove = async (teacherId: string) => {
    try {
      setActionLoading(teacherId);
      await approveTeacher(teacherId);
      setPendingTeachers(prev => prev.filter(t => t._id !== teacherId));
      fetchUsers(); // Refresh user list
    } catch (err) {
      alert("Failed to approve teacher.");
      console.error(err);
    } finally {
      setActionLoading(null);
    }
  };

  const handleReject = async () => {
    if (!rejectingId || !rejectReason.trim()) {
      alert("Please provide a rejection reason.");
      return;
    }
    try {
      setActionLoading(rejectingId);
      await rejectTeacher(rejectingId, rejectReason);
      setPendingTeachers(prev => prev.filter(t => t._id !== rejectingId));
      setRejectingId(null);
      setRejectReason("");
    } catch (err) {
      alert("Failed to reject teacher.");
      console.error(err);
    } finally {
      setActionLoading(null);
    }
  };

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-8">

      {/* ── Stats ── */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
       <StatCard
  label="Total Users"
  value={counts.all}
  icon={<UsersIcon className="h-5 w-5" />}
  variant="blue"
/>

<StatCard
  label="Students"
  value={counts.student}
  icon={<GraduationCap className="h-5 w-5" />}
  variant="green"
/>

<StatCard
  label="Teachers"
  value={counts.teacher}
  icon={<UserCog className="h-5 w-5" />}
  variant="violet"
/>

<StatCard
  label="Admins"
  value={counts.admin}
  icon={<ShieldCheck className="h-5 w-5" />}
  variant="amber"
/>
      </div>

      {/* ── Pending Teacher Approvals ── */}
      {(pendingTeachers.length > 0 || pendingLoading) && (
        <Section
          icon={<Clock className="h-5 w-5" />}
          title="Pending Teacher Approvals"
          subtitle="New teacher registrations awaiting your review"
          accent="amber"
        >
          <div className="px-6 pb-6 md:px-8">
            {pendingLoading ? (
              <div className="flex items-center justify-center gap-3 py-8 text-muted-foreground">
                <Loader2 className="h-5 w-5 animate-spin text-brand" /> Loading...
              </div>
            ) : (
              <div className="space-y-3">
                {pendingTeachers.map(teacher => (
                  <motion.div
                    key={teacher._id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex flex-col gap-4 rounded-2xl border border-amber-400/30 bg-amber-400/5 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-brand to-accent-violet text-sm font-semibold text-white">
                        {teacher.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="font-medium text-foreground">{teacher.name}</p>
                        <p className="text-xs text-muted-foreground">{teacher.email}</p>
                        {teacher.designation && (
                          <p className="text-xs text-brand">{teacher.designation} · {teacher.institution}</p>
                        )}
                        {teacher.subjects && teacher.subjects.length > 0 && (
                          <p className="text-xs text-muted-foreground">
                            Subjects: {teacher.subjects.join(", ")}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <button
                        onClick={() => setViewing(teacher)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-input/40 px-3 py-2 text-xs font-medium text-muted-foreground transition hover:border-brand/40 hover:text-brand"
                      >
                        <Eye className="h-3.5 w-3.5" /> View
                      </button>
                      <button
                        onClick={() => handleApprove(teacher._id)}
                        disabled={actionLoading === teacher._id}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 px-3 py-2 text-xs font-medium text-white shadow-md transition hover:opacity-95 disabled:opacity-60"
                      >
                        {actionLoading === teacher._id
                          ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          : <CheckCircle2 className="h-3.5 w-3.5" />}
                        Approve
                      </button>
                      <button
                        onClick={() => { setRejectingId(teacher._id); setRejectReason(""); }}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive transition hover:bg-destructive/20"
                      >
                        <XCircle className="h-3.5 w-3.5" /> Reject
                      </button>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </div>
        </Section>
      )}

      {/* ── All Users Table ── */}
      <Section
        icon={<User className="h-5 w-5" />}
        title="All Users"
        subtitle="View, edit, or remove user profiles"
      >
        <div className="px-6 pb-6 md:px-8">
          {/* Controls */}
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-xs">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Search name, email, ID…"
                className="w-full rounded-xl border border-border bg-input/40 py-2 pl-9 pr-3 text-sm outline-none transition focus:border-brand/50 focus:ring-2 focus:ring-brand/20"
              />
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-2">
              {/* Department Filter */}
              <select
                value={filterDepartment}
                onChange={e => {
                  setFilterDepartment(e.target.value);
                  setFilterCourse("");
                }}
                className="rounded-xl border border-border bg-input/40 px-3 py-2 text-sm outline-none transition focus:border-brand/50 focus:ring-2 focus:ring-brand/20">
                <option value="">All Departments</option>
                {deptOptions.map((dept) => (
                  <option key={dept} value={dept}>{dept}</option>
                ))}
              </select>

              {/* Course Filter */}
              <select
                value={filterCourse}
                onChange={e => setFilterCourse(e.target.value)}
                disabled={!filterDepartment || courseOptions.length === 0}
                className="rounded-xl border border-border bg-input/40 px-3 py-2 text-sm outline-none transition focus:border-brand/50 focus:ring-2 focus:ring-brand/20 disabled:opacity-50">
                <option value="">All Courses</option>
                {courseOptions.map((course) => (
                  <option key={course._id} value={course.name}>{course.name}</option>
                ))}
              </select>

              {/* Role Filter */}
              <div className="inline-flex rounded-xl border border-border bg-input/40 p-1">
                {(["all", "student", "teacher", "admin"] as const).map(r => (
                  <button key={r} onClick={() => setFilter(r)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition-all ${
                      filter === r
                        ? "bg-gradient-to-r from-brand to-accent-violet text-white shadow-md shadow-brand/30"
                        : "text-muted-foreground hover:text-foreground"
                    }`}>
                    {r}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Error */}
          {error && (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
              <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
            </div>
          )}

          {/* Table */}
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-sm">
              <thead className="bg-gradient-to-r from-brand/10 to-accent-violet/10 text-left text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">ID</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center">
                      <div className="flex items-center justify-center gap-3 text-muted-foreground">
                        <Loader2 className="h-5 w-5 animate-spin text-brand" /> Loading users...
                      </div>
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center text-sm text-muted-foreground">
                      No users found
                    </td>
                  </tr>
                ) : filtered.map(u => (
                  <tr key={u._id} className="border-t border-border transition hover:bg-brand/5">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-brand to-accent-violet text-xs font-semibold text-white">
                          {u.name.charAt(0).toUpperCase()}
                        </div>
                        <span className="font-medium text-foreground">{u.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{u.email}</td>
                    <td className="px-4 py-3 font-mono text-xs text-brand">
                      {u.studentId || u.teacherId || u.adminId || "—"}
                    </td>
                    <td className="px-4 py-3"><RoleBadge role={u.role} /></td>
                    <td className="px-4 py-3"><StatusBadge status={u.status} /></td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {u.department || u.designation || "—"}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <IconBtn onClick={() => setViewing(u)} title="View Profile">
                          <Eye className="h-4 w-4" />
                        </IconBtn>
                        {u.role !== "admin" && (
                          <IconBtn onClick={() => setEditing(u)} title="Edit Profile">
                            <Pencil className="h-4 w-4" />
                          </IconBtn>
                        )}
                        <IconBtn onClick={() => handleDelete(u._id)} title="Delete" danger
                          disabled={actionLoading === u._id}>
                          {actionLoading === u._id
                            ? <Loader2 className="h-4 w-4 animate-spin" />
                            : <Trash2 className="h-4 w-4" />}
                        </IconBtn>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </Section>

      {/* ── View Profile Modal ── */}
      <AnimatePresence>
        {viewing && (
          <Modal onClose={() => setViewing(null)} title="User Profile">
            <ProfileView user={viewing} />
          </Modal>
        )}
      </AnimatePresence>

      {/* ── Edit Modal ── */}
      <AnimatePresence>
        {editing && (
          <Modal onClose={() => setEditing(null)} title="Edit User" wide>
            <EditForm
              user={editing}
              loading={actionLoading === editing._id}
              onSave={handleSave}
              onCancel={() => setEditing(null)}
            />
          </Modal>
        )}
      </AnimatePresence>

      {/* ── Reject Reason Modal ── */}
      <AnimatePresence>
        {rejectingId && (
          <Modal onClose={() => { setRejectingId(null); setRejectReason(""); }} title="Reject Teacher">
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Please provide a reason for rejection. This will be sent to the teacher via email.
              </p>
              <textarea
                value={rejectReason}
                onChange={e => setRejectReason(e.target.value)}
                placeholder="e.g. Incomplete credentials, invalid institution..."
                rows={4}
                className="w-full rounded-xl border border-border bg-input/40 px-3 py-2.5 text-sm outline-none resize-none focus:border-brand/50 focus:ring-2 focus:ring-brand/20"
              />
              <div className="flex justify-end gap-2">
                <button onClick={() => { setRejectingId(null); setRejectReason(""); }}
                  className="rounded-xl border border-border px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-accent">
                  Cancel
                </button>
                <button onClick={handleReject} disabled={!rejectReason.trim() || !!actionLoading}
                  className="inline-flex items-center gap-2 rounded-xl bg-destructive px-4 py-2 text-sm font-medium text-white transition hover:opacity-95 disabled:opacity-60">
                  {actionLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <XCircle className="h-4 w-4" />}
                  Reject Teacher
                </button>
              </div>
            </div>
          </Modal>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Profile View ─────────────────────────────────────────────────────────────

const ProfileView: React.FC<{ user: UserData }> = ({ user }) => (
  <div className="space-y-5">
    {/* Header */}
    <div className="flex items-center gap-4">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-brand to-accent-violet text-2xl font-semibold text-white shadow-lg shadow-brand/30">
        {user.name.charAt(0).toUpperCase()}
      </div>
      <div>
        <h3 className="font-serif text-xl font-semibold text-slate-700">{user.name}</h3>
        <div className="mt-1 flex items-center gap-2">
          <RoleBadge role={user.role} />
          <StatusBadge status={user.status} />
        </div>
        {(user.studentId || user.teacherId || user.adminId) && (
          <p className="mt-1 font-mono text-xs text-brand">
            {user.studentId || user.teacherId || user.adminId}
          </p>
        )}
      </div>
    </div>

    {/* Basic Info */}
    <ProfileSection title="Basic Information">
      <ProfileField icon={<User      className="h-3.5 w-3.5" />} label="Email"       value={user.email} />
      <ProfileField icon={<Phone     className="h-3.5 w-3.5" />} label="Phone"       value={user.phone} />
      <ProfileField icon={<Calendar  className="h-3.5 w-3.5" />} label="Date of Birth" value={user.dob} />
      <ProfileField icon={<User      className="h-3.5 w-3.5" />} label="Gender"      value={user.gender} />
      <ProfileField icon={<User      className="h-3.5 w-3.5" />} label="Nationality" value={user.nationality} />
      <ProfileField icon={<MapPin    className="h-3.5 w-3.5" />} label="Address"     value={user.currentAddress} />
    </ProfileSection>

    {/* Student fields */}
    {user.role === "student" && (
      <ProfileSection title="Academic Information">
        <ProfileField icon={<Building2 className="h-3.5 w-3.5" />} label="Department" value={user.department} />
        <ProfileField icon={<BookOpen  className="h-3.5 w-3.5" />} label="Course"     value={user.course} />
        <ProfileField icon={<BookOpen  className="h-3.5 w-3.5" />} label="Semester"   value={user.semester} />
      </ProfileSection>
    )}

    {/* Teacher fields */}
    {user.role === "teacher" && (
      <ProfileSection title="Professional Information">
        <ProfileField icon={<Building2 className="h-3.5 w-3.5" />} label="Institution" value={user.institution} />
        <ProfileField icon={<UserCog   className="h-3.5 w-3.5" />} label="Designation" value={user.designation} />
        <ProfileField icon={<Building2 className="h-3.5 w-3.5" />} label="Department"  value={user.department} />
        {user.subjects && user.subjects.length > 0 && (
          <div className="col-span-2 rounded-xl border border-border bg-card/60 px-4 py-3">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">Subjects</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {user.subjects.map(s => (
                <span key={s} className="rounded-full bg-brand/10 px-2.5 py-0.5 text-xs font-medium text-brand ring-1 ring-brand/20">{s}</span>
              ))}
            </div>
          </div>
        )}
      </ProfileSection>
    )}
  </div>
);

// ─── Edit Form ────────────────────────────────────────────────────────────────

const EditForm: React.FC<{
  user: UserData;
  loading: boolean;
  onSave: (u: UserData) => void;
  onCancel: () => void;
}> = ({ user, loading, onSave, onCancel }) => {
  const [form, setForm] = useState<UserData>(user);
  const set = (key: keyof UserData, value: any) => setForm(p => ({ ...p, [key]: value }));

  // Dependent dropdown states
  const [departments, setDepartments] = useState<string[]>([]);
  const [coursesForDept, setCoursesForDept] = useState<{ name: string; totalSemesters: number }[]>([]);
  const [loadingDepts, setLoadingDepts] = useState(false);
  const [loadingCourses, setLoadingCourses] = useState(false);

  // Derived — get semester count from selected course
  const semesterCount =
    coursesForDept.find((c) => c.name === form.course)?.totalSemesters ?? 0;

  // Fetch departments on mount
  useEffect(() => {
    setLoadingDepts(true);
    fetch(`${import.meta.env.VITE_API_URL || "http://localhost:5000/api"}/courses/departments`)
      .then(res => res.json())
      .then(data => setDepartments(data?.data || []))
      .catch(err => console.error("Failed to load departments", err))
      .finally(() => setLoadingDepts(false));
  }, []);

  // Fetch courses when department changes
  useEffect(() => {
    if (!form.department) {
      setCoursesForDept([]);
      set("course", "");
      set("semester", "");
      return;
    }
    setLoadingCourses(true);
    fetch(`${import.meta.env.VITE_API_URL || "http://localhost:5000/api"}/courses?department=${form.department}`)
      .then(res => res.json())
      .then(data => {
        const courses = data?.data || [];
        setCoursesForDept(courses.map((c: any) => ({ name: c.name, totalSemesters: c.totalSemesters })));
      })
      .catch(err => console.error("Failed to load courses", err))
      .finally(() => setLoadingCourses(false));
  }, [form.department]);

  return (
    <form onSubmit={e => { e.preventDefault(); onSave(form); }} className="space-y-6">
      {/* Basic Info - Restricted Fields */}
      <fieldset>
        <legend className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Basic Information</legend>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <EditField label="Full Name"    value={form.name}           onChange={v => set("name", v)} />
          <EditField label="Date of Birth" value={form.dob || ""}    onChange={v => set("dob", v)} type="date" />
          <div>
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted-foreground">Gender</label>
            <select value={form.gender || ""} onChange={e => set("gender", e.target.value)}
              className="w-full rounded-xl border border-border bg-input/40 px-3 py-2 text-sm outline-none focus:border-brand/50 focus:ring-2 focus:ring-brand/20">
              <option value="">Select gender</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
              <option value="Prefer not to say">Prefer not to say</option>
            </select>
          </div>
        </div>
      </fieldset>

      {/* Student fields */}
      {form.role === "student" && (
        <fieldset>
          <legend className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Academic Information</legend>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {/* Department Dropdown */}
            <div>
              <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted-foreground">Department</label>
              <select 
                value={form.department || ""} 
                onChange={e => {
                  set("department", e.target.value);
                  set("course", "");
                  set("semester", "");
                }}
                disabled={loadingDepts}
                className="w-full rounded-xl border border-border bg-input/40 px-3 py-2 text-sm outline-none focus:border-brand/50 focus:ring-2 focus:ring-brand/20 disabled:opacity-50">
                <option value="">{loadingDepts ? "Loading..." : "Select Department"}</option>
                {departments.map((dept) => (
                  <option key={dept} value={dept}>{dept}</option>
                ))}
              </select>
            </div>

            {/* Course Dropdown - Dependent on Department */}
            <div>
              <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted-foreground">Course</label>
              <select 
                value={form.course || ""} 
                onChange={e => {
                  set("course", e.target.value);
                  set("semester", "");
                }}
                disabled={!form.department || loadingCourses || coursesForDept.length === 0}
                className="w-full rounded-xl border border-border bg-input/40 px-3 py-2 text-sm outline-none focus:border-brand/50 focus:ring-2 focus:ring-brand/20 disabled:opacity-50">
                <option value="">
                  {!form.department 
                    ? "Select department first" 
                    : loadingCourses 
                    ? "Loading courses..." 
                    : coursesForDept.length === 0 
                    ? "No courses available" 
                    : "Select Course"}
                </option>
                {coursesForDept.map((course: any) => (
                  <option key={course.name} value={course.name}>{course.name}</option>
                ))}
              </select>
            </div>

            {/* Semester Dropdown - Dependent on Course */}
            <div>
              <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted-foreground">Semester</label>
              <select 
                value={form.semester || ""} 
                onChange={e => set("semester", e.target.value)}
                disabled={!form.course || semesterCount === 0}
                className="w-full rounded-xl border border-border bg-input/40 px-3 py-2 text-sm outline-none focus:border-brand/50 focus:ring-2 focus:ring-brand/20 disabled:opacity-50">
                <option value="">
                  {!form.course 
                    ? "Select course first" 
                    : semesterCount === 0 
                    ? "No semesters available" 
                    : "Select Semester"}
                </option>
                {Array.from({ length: semesterCount }, (_, i) => (
                  <option key={i + 1} value={`Semester ${i + 1}`}>
                    Semester {i + 1}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </fieldset>
      )}

      {/* Teacher fields */}
      {form.role === "teacher" && (
        <fieldset>
          <legend className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Professional Information</legend>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <EditField label="Institution"  value={form.institution  || ""} onChange={v => set("institution", v)} />
            <div>
              <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted-foreground">Designation</label>
              <select value={form.designation || ""} onChange={e => set("designation", e.target.value)}
                className="w-full rounded-xl border border-border bg-input/40 px-3 py-2 text-sm outline-none focus:border-brand/50 focus:ring-2 focus:ring-brand/20">
                <option value="">Select designation</option>
                <option value="Assistant Professor">Assistant Professor</option>
                <option value="Associate Professor">Associate Professor</option>
                <option value="Professor">Professor</option>
                <option value="Lecturer">Lecturer</option>
                <option value="Instructor">Instructor</option>
              </select>
            </div>
          </div>
        </fieldset>
      )}

      {/* Actions */}
      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <button type="button" onClick={onCancel}
          className="rounded-xl border border-border px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-accent">
          Cancel
        </button>
        <button type="submit" disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand to-accent-violet px-4 py-2 text-sm font-medium text-white shadow-md shadow-brand/30 transition hover:opacity-95 disabled:opacity-60">
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Save Changes
        </button>
      </div>
    </form>
  );
};

// ─── Shared Sub-components ────────────────────────────────────────────────────

const RoleBadge: React.FC<{ role: Role }> = ({ role }) => {
  const styles: Record<Role, string> = {
    admin:   "bg-accent-violet/15 text-accent-violet ring-accent-violet/30",
    teacher: "bg-brand/15 text-brand ring-brand/30",
    student: "bg-emerald-500/15 text-emerald-600 ring-emerald-500/30",
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ring-1 ${styles[role]}`}>
      {role}
    </span>
  );
};

const StatusBadge: React.FC<{ status: Status }> = ({ status }) => {
  const styles: Record<Status, string> = {
    active:   "bg-emerald-500/15 text-emerald-600 ring-emerald-500/30",
    approved: "bg-emerald-500/15 text-emerald-600 ring-emerald-500/30",
    pending:  "bg-amber-500/15 text-amber-600 ring-amber-500/30",
    rejected: "bg-destructive/15 text-destructive ring-destructive/30",
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ring-1 ${styles[status]}`}>
      {status}
    </span>
  );
};

const IconBtn: React.FC<{
  children: React.ReactNode;
  onClick: () => void;
  title?: string;
  danger?: boolean;
  disabled?: boolean;
}> = ({ children, onClick, title, danger, disabled }) => (
  <button type="button" onClick={onClick} title={title} disabled={disabled}
    className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border transition hover:shadow-sm disabled:opacity-50 ${
      danger
        ? "text-destructive hover:border-destructive/40 hover:bg-destructive/10"
        : "text-muted-foreground hover:border-brand/40 hover:bg-brand/10 hover:text-brand"
    }`}>
    {children}
  </button>
);

const EditField: React.FC<{ label: string; value: string; onChange: (v: string) => void; type?: string }> = ({
  label, value, onChange, type = "text",
}) => (
  <div>
    <label className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted-foreground">{label}</label>
    <input type={type} value={value} onChange={e => onChange(e.target.value)}
      className="w-full rounded-xl border border-border bg-input/40 px-3 py-2 text-sm outline-none focus:border-brand/50 focus:ring-2 focus:ring-brand/20" />
  </div>
);

const ProfileSection: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div>
    <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{title}</h4>
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">{children}</div>
  </div>
);

const ProfileField: React.FC<{ icon: React.ReactNode; label: string; value?: string }> = ({ icon, label, value }) => (
  <div className="flex items-start gap-3 rounded-xl border border-border bg-card/60 px-4 py-3">
    <span className="mt-0.5 text-brand">{icon}</span>
    <div>
      <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-sm text-foreground">{value || "—"}</p>
    </div>
  </div>
);

const StatCard: React.FC<{
  label: string;
  value: number;
  icon: React.ReactNode;
  variant?: "blue" | "green" | "violet" | "amber";
}> = ({
  label,
  value,
  icon,
  variant = "blue",
}) => {

  const styles = {
    blue: {
      card:
        "bg-gradient-to-br from-brand/10 via-card to-brand/5 border-brand/20 hover:border-brand/40 hover:shadow-brand/10",
      icon:
        "bg-brand/15 text-brand ring-brand/30",
    },

    green: {
      card:
        "bg-gradient-to-br from-emerald-500/10 via-card to-emerald-500/5 border-emerald-500/20 hover:border-emerald-500/40 hover:shadow-emerald-500/10",
      icon:
        "bg-emerald-500/15 text-emerald-600 ring-emerald-500/30",
    },

    violet: {
      card:
        "bg-gradient-to-br from-violet-500/10 via-card to-violet-500/5 border-violet-500/20 hover:border-violet-500/40 hover:shadow-violet-500/10",
      icon:
        "bg-violet-500/15 text-violet-600 ring-violet-500/30",
    },

    amber: {
      card:
        "bg-gradient-to-br from-amber-500/10 via-card to-amber-500/5 border-amber-500/20 hover:border-amber-500/40 hover:shadow-amber-500/10",
      icon:
        "bg-amber-500/15 text-amber-600 ring-amber-500/30",
    },
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className={`
        group
        rounded-2xl
        border
        p-4
        shadow-sm
        backdrop-blur
        transition-all
        hover:shadow-lg
        ${styles[variant].card}
      `}
    >
      <div className="flex items-center gap-3">
        <div
          className={`
            flex h-10 w-10 items-center justify-center
            rounded-xl
            ring-1
            ${styles[variant].icon}
          `}
        >
          {icon}
        </div>

        <div className="min-w-0">
          <h2 className="font-serif text-2xl font-semibold leading-none text-slate-700">
            {value}
          </h2>

          <p className="mt-1 truncate text-xs text-muted-foreground">
            {label}
          </p>
        </div>
      </div>
    </motion.div>
  );
};

const Section: React.FC<{
  icon: React.ReactNode; title: string; subtitle: string;
  children: React.ReactNode; accent?: "brand" | "amber";
}> = ({ icon, title, subtitle, children, accent = "brand" }) => (
  <motion.section initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.05 }}
    className={`overflow-hidden rounded-2xl border bg-card/80 shadow-sm backdrop-blur ${
      accent === "amber" ? "border-amber-400/40" : "border-border"
    }`}>
    <div className={`flex items-center gap-3 border-b px-6 py-5 md:px-8 ${
      accent === "amber" ? "border-amber-400/30 bg-amber-400/5" : "border-border"
    }`}>
      <div className={`flex h-10 w-10 items-center justify-center rounded-xl ring-1 ${
        accent === "amber"
          ? "bg-amber-400/15 text-amber-600 ring-amber-400/30"
          : "bg-gradient-to-br from-brand/30 to-accent-violet/30 text-brand ring-brand/30"
      }`}>
        {icon}
      </div>
      <div>
        <h2 className="font-serif text-xl font-semibold text-slate-700">{title}</h2>
        <p className="text-xs text-muted-foreground">{subtitle}</p>
      </div>
    </div>
    {children}
  </motion.section>
);

const Modal: React.FC<{ title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }> = ({
  title, onClose, children, wide,
}) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
    <motion.div initial={{ opacity: 0, y: 16, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8, scale: 0.98 }} transition={{ duration: 0.25 }}
      className={`w-full overflow-hidden rounded-3xl border border-border bg-card shadow-xl ${wide ? "max-w-2xl" : "max-w-md"}`}>
      <div className="flex items-center justify-between border-b border-border bg-gradient-to-r from-brand/10 to-accent-violet/10 px-6 py-4">
        <h2 className="font-serif text-lg font-semibold text-slate-700">{title}</h2>
        <button onClick={onClose}
          className="rounded-lg p-1 text-muted-foreground transition hover:bg-accent hover:text-foreground">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="max-h-[80vh] overflow-y-auto p-6">{children}</div>
    </motion.div>
  </div>
);