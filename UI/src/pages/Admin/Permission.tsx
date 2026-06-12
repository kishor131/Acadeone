import React, { useState, useEffect,useCallback } from "react";
import { motion } from "framer-motion";
import { ShieldCheck, Check, X, Clock, UserCheck, Mail, Phone, MapPin } from "lucide-react";
import { toast } from "sonner";
import { getPendingTeachers, approveTeacher, rejectTeacher } from "../../services/api";

interface Teacher {
  _id: string;
  name: string;
  email: string;
  phone: string;
  currentAddress: string;
  department: string;
  institution: string;
  designation: string;
  subjects: string[];
  dob: string;
  gender: string;
  nationality: string;
  teacherId?: string;
  createdAt: string;
}

function StatCard({
  label,
  value,
  icon,
  variant = "blue",
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
  variant?: "amber" | "green" | "blue" | "violet";
}) {
  const variants = {
    blue: {
      card: "border-brand/20 bg-gradient-to-br from-brand/10 to-brand/5",
      icon: "bg-brand/15 text-brand",
    },
    green: {
      card: "border-emerald-500/20 bg-gradient-to-br from-emerald-500/10 to-emerald-500/5",
      icon: "bg-emerald-500/15 text-emerald-600",
    },
    amber: {
      card: "border-amber-500/20 bg-gradient-to-br from-amber-500/10 to-amber-500/5",
      icon: "bg-amber-500/15 text-amber-600",
    },
    violet: {
      card: "border-accent-violet/20 bg-gradient-to-br from-accent-violet/10 to-accent-violet/5",
      icon: "bg-accent-violet/15 text-accent-violet",
    },
  };

  return (
    <div
      className={`rounded-2xl border p-4 shadow-sm backdrop-blur transition-all hover:shadow-md ${variants[variant].card}`}
    >
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-muted-foreground">{label}</p>

        <div
          className={`flex h-10 w-10 items-center justify-center rounded-xl ${variants[variant].icon}`}
        >
          {icon}
        </div>
      </div>

      <p className="mt-3 text-3xl font-bold text-foreground">{value}</p>
    </div>
  );
}

function Section({
  icon,
  title,
  subtitle,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-border bg-card/80 shadow-sm backdrop-blur">
      <div className="flex items-center gap-3 px-6 py-4 md:px-8">
        <span className="text-muted-foreground">{icon}</span>
        <div>
          <h2 className="font-serif text-lg font-semibold text-foreground">{title}</h2>
          <p className="text-xs text-muted-foreground">{subtitle}</p>
        </div>
      </div>
      {children}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    pending: "bg-amber-500/15 text-amber-600 ring-amber-500/30",
    approved: "bg-emerald-500/15 text-emerald-600 ring-emerald-500/30",
    rejected: "bg-destructive/15 text-destructive ring-destructive/30",
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ring-1 ${styles[status]}`}>
      {status}
    </span>
  );
}

// Rejection Modal
function RejectionModal({
  isOpen,
  teacher,
  onClose,
  onSubmit,
  isSubmitting,
}: {
  isOpen: boolean;
  teacher: Teacher | null;
  onClose: () => void;
  onSubmit: (remarks: string) => void;
  isSubmitting: boolean;
}) {
  const [remarks, setRemarks] = useState("");

  const handleSubmit = () => {
    if (!remarks.trim()) {
      toast.error("Please enter rejection remarks");
      return;
    }
    onSubmit(remarks);
    setRemarks("");
  };

  if (!isOpen || !teacher) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="w-full max-w-md rounded-3xl border border-border bg-card/95 p-6 shadow-xl backdrop-blur md:p-8"
      >
        <h3 className="text-xl font-semibold text-foreground">Reject Application</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Rejecting application for <strong>{teacher.name}</strong>
        </p>

        <div className="mt-6 space-y-4">
          <div>
            <label className="mb-2 block text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Rejection Remarks
            </label>
            <textarea
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Explain why you're rejecting this application..."
              className="w-full rounded-xl border border-border bg-input/60 px-4 py-3 text-foreground placeholder:text-muted-foreground outline-none transition-all focus:border-brand focus:ring-4 focus:ring-brand/20 disabled:opacity-50"
              rows={5}
              disabled={isSubmitting}
            />
            <p className="mt-1 text-xs text-muted-foreground">
              This will be sent to the teacher's email
            </p>
          </div>

          <div className="flex gap-3 pt-4">
            <button
              onClick={onClose}
              disabled={isSubmitting}
              className="flex-1 rounded-xl border border-border bg-input/40 px-4 py-2.5 font-medium text-foreground transition hover:border-brand/30 hover:bg-brand/5 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={isSubmitting}
              className="flex-1 rounded-xl bg-destructive px-4 py-2.5 font-medium text-white transition hover:opacity-95 disabled:opacity-50"
            >
              {isSubmitting ? "Rejecting..." : "Confirm Rejection"}
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

// Teacher Detail Modal
function TeacherDetailModal({
  isOpen,
  teacher,
  onClose,
  onApprove,
  onReject,
  isSubmitting,
}: {
  isOpen: boolean;
  teacher: Teacher | null;
  onClose: () => void;
  onApprove: () => void;
  onReject: () => void;
  isSubmitting: boolean;
}) {
  if (!isOpen || !teacher) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="w-full max-h-[90vh] max-w-2xl overflow-y-auto rounded-3xl border border-border bg-card/95 shadow-xl backdrop-blur"
      >
        {/* Header */}
        <div className="sticky top-0 flex items-center justify-between border-b border-border bg-card/95 px-6 py-4 md:px-8">
          <div>
            <h2 className="text-xl font-semibold text-foreground">{teacher.name}</h2>
            <p className="text-sm text-muted-foreground">{teacher.email}</p>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
            ✕
          </button>
        </div>

        {/* Content */}
        <div className="space-y-6 p-6 md:p-8">
          {/* Personal Info */}
          <div>
            <h3 className="mb-4 font-serif text-lg font-semibold text-foreground">Personal Information</h3>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-xl bg-input/30 p-4">
                <p className="text-xs uppercase tracking-wider text-muted-foreground">Full Name</p>
                <p className="mt-1 font-medium text-foreground">{teacher.name}</p>
              </div>
              <div className="rounded-xl bg-input/30 p-4">
                <p className="text-xs uppercase tracking-wider text-muted-foreground">Date of Birth</p>
                <p className="mt-1 font-medium text-foreground">{teacher.dob || "—"}</p>
              </div>
              <div className="rounded-xl bg-input/30 p-4">
                <p className="text-xs uppercase tracking-wider text-muted-foreground">Gender</p>
                <p className="mt-1 font-medium text-foreground">{teacher.gender || "—"}</p>
              </div>
              <div className="rounded-xl bg-input/30 p-4">
                <p className="text-xs uppercase tracking-wider text-muted-foreground">Nationality</p>
                <p className="mt-1 font-medium text-foreground">{teacher.nationality || "—"}</p>
              </div>
            </div>
          </div>

          {/* Contact Info */}
          <div>
            <h3 className="mb-4 font-serif text-lg font-semibold text-foreground">Contact Information</h3>
            <div className="space-y-3">
              <div className="flex items-start gap-3 rounded-xl bg-input/30 p-4">
                <Mail className="mt-0.5 h-4 w-4 text-brand" />
                <div>
                  <p className="text-xs uppercase tracking-wider text-muted-foreground">Email</p>
                  <p className="mt-1 font-medium text-foreground">{teacher.email}</p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-xl bg-input/30 p-4">
                <Phone className="mt-0.5 h-4 w-4 text-brand" />
                <div>
                  <p className="text-xs uppercase tracking-wider text-muted-foreground">Phone</p>
                  <p className="mt-1 font-medium text-foreground">{teacher.phone || "—"}</p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-xl bg-input/30 p-4">
                <MapPin className="mt-0.5 h-4 w-4 text-brand" />
                <div>
                  <p className="text-xs uppercase tracking-wider text-muted-foreground">Current Address</p>
                  <p className="mt-1 font-medium text-foreground">{teacher.currentAddress || "—"}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Professional Info */}
          <div>
            <h3 className="mb-4 font-serif text-lg font-semibold text-foreground">Professional Information</h3>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-xl bg-input/30 p-4">
                <p className="text-xs uppercase tracking-wider text-muted-foreground">Institution</p>
                <p className="mt-1 font-medium text-foreground">{teacher.institution || "—"}</p>
              </div>
              <div className="rounded-xl bg-input/30 p-4">
                <p className="text-xs uppercase tracking-wider text-muted-foreground">Department</p>
                <p className="mt-1 font-medium text-foreground">{teacher.department || "—"}</p>
              </div>
              <div className="rounded-xl bg-input/30 p-4">
                <p className="text-xs uppercase tracking-wider text-muted-foreground">Designation</p>
                <p className="mt-1 font-medium text-foreground">{teacher.designation || "—"}</p>
              </div>
              <div className="rounded-xl bg-input/30 p-4">
                <p className="text-xs uppercase tracking-wider text-muted-foreground">Subjects</p>
                <div className="mt-1 flex flex-wrap gap-1">
                  {teacher.subjects && teacher.subjects.length > 0 ? (
                    teacher.subjects.map((subject) => (
                      <span key={subject} className="inline-block rounded-full bg-brand/20 px-2.5 py-0.5 text-xs font-medium text-brand">
                        {subject}
                      </span>
                    ))
                  ) : (
                    <p className="text-foreground">—</p>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Applied At */}
          <div className="rounded-xl bg-input/30 p-4">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">Applied At</p>
            <p className="mt-1 font-medium text-foreground">
              {new Date(teacher.createdAt).toLocaleDateString()} at {new Date(teacher.createdAt).toLocaleTimeString()}
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="sticky bottom-0 flex gap-3 border-t border-border bg-card/95 p-6 md:p-8">
          <button
            onClick={onClose}
            disabled={isSubmitting}
            className="flex-1 rounded-xl border border-border bg-input/40 px-4 py-2.5 font-medium text-foreground transition hover:border-brand/30 hover:bg-brand/5 disabled:opacity-50"
          >
            Close
          </button>
          <button
            onClick={onReject}
            disabled={isSubmitting}
            className="flex items-center justify-center gap-2 rounded-xl bg-destructive px-6 py-2.5 font-medium text-white transition hover:opacity-95 disabled:opacity-50"
          >
            <X className="h-4 w-4" />
            Reject
          </button>
          <button
            onClick={onApprove}
            disabled={isSubmitting}
            className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand to-accent-violet px-6 py-2.5 font-medium text-brand-foreground shadow-lg shadow-brand/30 transition hover:opacity-95 disabled:opacity-50"
          >
            <Check className="h-4 w-4" />
            {isSubmitting ? "Processing..." : "Approve"}
          </button>
        </div>
      </motion.div>
    </div>
  );
}

export default function AdminDashboard() {
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTeacher, setSelectedTeacher] = useState<Teacher | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [showRejectionModal, setShowRejectionModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

 const loadTeachers = useCallback(async () => {
  try {
    setLoading(true);
    const response = await getPendingTeachers();
    
    // Handle the response format
    const data = Array.isArray(response.data) ? response.data : response.data.teachers || [];
    
    console.log('Teachers data:', data); // Debug log
    setTeachers(data);
  } catch (error: unknown) {
    console.error("Failed to load teachers:", error);
    toast.error("Failed to load teachers");
  } finally {
    setLoading(false);
  }
}, []);
  useEffect(() => {
    // Defer initial load to avoid calling setState synchronously inside the effect
    const id = window.setTimeout(() => {
      loadTeachers();
    }, 0);
    return () => window.clearTimeout(id);
  }, []);

  const handleApprove = async () => {
    if (!selectedTeacher) return;

    try {
      setIsSubmitting(true);
      await approveTeacher(selectedTeacher._id);
      toast.success("Teacher approved! Email sent.");
      setShowDetailModal(false);
      setSelectedTeacher(null);
      await loadTeachers();
    } catch (error: unknown) {
      console.error("Failed to approve:", error);
      toast.error("Failed to approve teacher");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReject = async (remarks: string) => {
    if (!selectedTeacher) return;

    try {
      setIsSubmitting(true);
      await rejectTeacher(selectedTeacher._id, remarks);
      toast.success("Teacher rejected! Email sent with remarks.");
      setShowDetailModal(false);
      setShowRejectionModal(false);
      setSelectedTeacher(null);
      await loadTeachers();
    } catch (error: unknown) {
      console.error("Failed to reject:", error);
      toast.error("Failed to reject teacher");
    } finally {
      setIsSubmitting(false);
    }
  };

  const pendingCount = teachers.length;

  return (
    <div className="space-y-6">
<div className="grid grid-cols-2 gap-4 md:grid-cols-4">
  <StatCard
    label="Pending Approvals"
    value={pendingCount}
    icon={<Clock className="h-5 w-5" />}
    variant="amber"
  />

  <StatCard
    label="Total Teachers"
    value={teachers.length}
    icon={<UserCheck className="h-5 w-5" />}
    variant="blue"
  />
</div>

          <Section
            icon={<ShieldCheck className="h-5 w-5 text-brand" />}
            title="Pending Teacher Applications"
            subtitle="Review and approve or reject teacher registrations"
          >
        <div className="px-6 pb-6 md:px-8">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <p className="text-muted-foreground">Loading teachers...</p>
            </div>
          ) : teachers.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border py-12 text-center text-sm text-muted-foreground">
              No pending applications
            </div>
          ) : (
            <div className="space-y-3">
              {teachers.map((teacher) => (
                <div
                  key={teacher._id}
                  className="flex flex-col gap-4 rounded-2xl border border-border bg-gradient-to-r from-card/90 to-brand/5 p-4 shadow-sm backdrop-blur transition-all hover:border-brand/40 hover:shadow-md hover:shadow-brand/10 md:flex-row md:items-center md:justify-between"
                >
                  <div className="flex items-start gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand to-accent-violet text-lg font-semibold text-brand-foreground">
                      {teacher.name.charAt(0)}
                    </div>
                    <div>
                      <h3 className="font-serif text-lg font-semibold text-slate-700">{teacher.name}</h3>
                      <p className="text-sm text-muted-foreground">{teacher.email}</p>
                      <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span>
                          Department: <strong className="text-foreground">{teacher.department}</strong>
                        </span>
                        <span>
                          Designation: <strong className="text-foreground">{teacher.designation}</strong>
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      setSelectedTeacher(teacher);
                      setShowDetailModal(true);
                    }}
                    className="rounded-xl bg-gradient-to-r from-brand to-accent-violet px-6 py-2 font-medium text-brand-foreground shadow-lg shadow-brand/30 transition hover:opacity-95"
                  >
                    Review Application
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </Section>

      {/* Modals */}
      <TeacherDetailModal
        isOpen={showDetailModal}
        teacher={selectedTeacher}
        onClose={() => setShowDetailModal(false)}
        onApprove={handleApprove}
        onReject={() => setShowRejectionModal(true)}
        isSubmitting={isSubmitting}
      />

      <RejectionModal
        isOpen={showRejectionModal}
        teacher={selectedTeacher}
        onClose={() => setShowRejectionModal(false)}
        onSubmit={handleReject}
        isSubmitting={isSubmitting}
      />
    </div>
  );
}