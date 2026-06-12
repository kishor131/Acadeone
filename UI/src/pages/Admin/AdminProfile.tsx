import React, { useState, ChangeEvent } from "react";
import { motion } from "framer-motion";
import {
  Shield,
  User as UserIcon,
  Mail,
  Phone,
  Pencil,
  Save,
  X,
  ShieldCheck,
  Camera,
  KeyRound,
  Users,
  BookOpen,
  Activity,
  Lock,
  Building2,
  CalendarClock,
  Sparkles,
} from "lucide-react";

/**
 * Single self-contained Admin Profile page.
 * Admins don't register — fields are minimal & operational.
 * Matches the brand/violet theme used across ManageAssignments / Registration.
 */

type AdminProfile = {
  fullName: string;
  adminId: string;
  email: string;
  phone: string;
  role: "Super Admin" | "Admin" | "Moderator";
  institution: string;
  lastLogin: string;
  twoFactor: boolean;
};

const INITIAL: AdminProfile = {
  fullName: "Rohan Verma",
  adminId: "ADM-0001",
  email: "rohan.verma@university.edu",
  phone: "+91 91234 56789",
  role: "Super Admin",
  institution: "Northfield University",
  lastLogin: "May 14, 2026 · 09:42 IST",
  twoFactor: true,
};

const AdminProfilePage: React.FC = () => {
  const [profile, setProfile] = useState<AdminProfile>(INITIAL);
  const [draft, setDraft] = useState<AdminProfile>(INITIAL);
  const [editing, setEditing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const onChange = (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setDraft((d) => ({ ...d, [name]: value }));
  };

  const startEdit = () => {
    setDraft(profile);
    setEditing(true);
  };
  const cancelEdit = () => {
    setDraft(profile);
    setEditing(false);
  };
  const save = () => {
    setProfile(draft);
    setEditing(false);
    setToast("Admin profile updated");
    setTimeout(() => setToast(null), 2200);
  };

  const initials = profile.fullName
    .split(" ")
    .map((s) => s[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="pointer-events-none fixed inset-0 -z-10">
        <div className="absolute -top-40 -left-40 h-[28rem] w-[28rem] rounded-full bg-brand/20 blur-3xl" />
        <div className="absolute -bottom-40 -right-40 h-[28rem] w-[28rem] rounded-full bg-accent-violet/20 blur-3xl" />
      </div>

      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        {/* Hero */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="relative overflow-hidden rounded-3xl border border-border bg-surface-elevated p-6 shadow-sm sm:p-8"
        >
          <div className="absolute inset-0 -z-10 bg-gradient-to-br from-brand/10 via-transparent to-accent-violet/10" />
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-5">
              <div className="relative">
                <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-brand to-accent-violet text-2xl font-semibold text-brand-foreground shadow-lg shadow-brand/20">
                  {initials}
                </div>
                <button className="absolute -bottom-1 -right-1 inline-flex h-7 w-7 items-center justify-center rounded-full border border-border bg-background text-muted-foreground hover:text-brand">
                  <Camera className="h-3.5 w-3.5" />
                </button>
              </div>
              <div>
                <p className="inline-flex items-center gap-1.5 rounded-full border border-brand/30 bg-brand/10 px-2.5 py-0.5 text-xs font-medium text-brand">
                  <Shield className="h-3 w-3" /> {profile.role}
                </p>
                <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight sm:text-4xl">{profile.fullName}</h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  {profile.adminId} · {profile.institution}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {!editing ? (
                <button
                  onClick={startEdit}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand to-accent-violet px-4 py-2 text-sm font-medium text-brand-foreground shadow-md shadow-brand/20 hover:opacity-95"
                >
                  <Pencil className="h-4 w-4" /> Edit Profile
                </button>
              ) : (
                <>
                  <button onClick={cancelEdit} className="inline-flex items-center gap-2 rounded-xl border border-border bg-background px-4 py-2 text-sm font-medium hover:bg-muted">
                    <X className="h-4 w-4" /> Cancel
                  </button>
                  <button onClick={save} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand to-accent-violet px-4 py-2 text-sm font-medium text-brand-foreground shadow-md shadow-brand/20 hover:opacity-95">
                    <Save className="h-4 w-4" /> Save Changes
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Operational stats */}
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat icon={<Users className="h-4 w-4" />} label="Total Users" value="2,348" />
            <Stat icon={<BookOpen className="h-4 w-4" />} label="Courses" value="142" />
            <Stat icon={<Activity className="h-4 w-4" />} label="Active Today" value="486" />
            <Stat icon={<ShieldCheck className="h-4 w-4" />} label="Status" value="Verified" tone="brand" />
          </div>
        </motion.div>

        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-4 rounded-xl border border-brand/30 bg-brand/10 px-4 py-2 text-sm text-brand"
          >
            {toast}
          </motion.div>
        )}

        {/* Sections */}
        <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Section title="Account Information" icon={<UserIcon className="h-4 w-4" />}>
            <Field label="Full Name" name="fullName" value={editing ? draft.fullName : profile.fullName} editing={editing} onChange={onChange} icon={<UserIcon className="h-4 w-4" />} />
            <Field label="Admin ID" name="adminId" value={editing ? draft.adminId : profile.adminId} editing={editing} onChange={onChange} icon={<KeyRound className="h-4 w-4" />} />
            <Field label="Institutional Email" name="email" type="email" value={editing ? draft.email : profile.email} editing={editing} onChange={onChange} icon={<Mail className="h-4 w-4" />} />
            <Field label="Phone Number" name="phone" value={editing ? draft.phone : profile.phone} editing={editing} onChange={onChange} icon={<Phone className="h-4 w-4" />} />
          </Section>

          <Section title="Role & Organization" icon={<Shield className="h-4 w-4" />}>
            <SelectField label="Role" name="role" value={editing ? draft.role : profile.role} editing={editing} onChange={onChange} options={["Super Admin", "Admin", "Moderator"]} />
            <Field label="Institution" name="institution" value={editing ? draft.institution : profile.institution} editing={editing} onChange={onChange} icon={<Building2 className="h-4 w-4" />} />
            <ReadOnly label="Last Login" value={profile.lastLogin} icon={<CalendarClock className="h-4 w-4" />} full />
          </Section>

          <Section title="Permissions" icon={<Sparkles className="h-4 w-4" />} className="lg:col-span-2">
            <div className="sm:col-span-2 flex flex-wrap gap-2">
              {[
                "Manage Users",
                "Manage Courses",
                "Manage Exams",
                "Manage Assignments",
                "View Analytics",
                "System Settings",
                "Billing",
              ].map((p) => (
                <span
                  key={p}
                  className="inline-flex items-center gap-1.5 rounded-full border border-accent-violet/30 bg-accent-violet/10 px-3 py-1 text-xs font-medium"
                  style={{ color: "var(--accent-violet)" }}
                >
                  <ShieldCheck className="h-3 w-3" /> {p}
                </span>
              ))}
            </div>
          </Section>

          <Section title="Security" icon={<Lock className="h-4 w-4" />} className="lg:col-span-2">
            <div className="sm:col-span-2 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-border bg-background/40 p-4">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand/10 text-brand">
                  <ShieldCheck className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-medium">Two-Factor Authentication</p>
                  <p className="text-xs text-muted-foreground">
                    {profile.twoFactor ? "Enabled — extra layer of protection on every login." : "Disabled — enable for higher account security."}
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  const next = !profile.twoFactor;
                  setProfile({ ...profile, twoFactor: next });
                  setToast(next ? "2FA enabled" : "2FA disabled");
                  setTimeout(() => setToast(null), 2000);
                }}
                className={`rounded-xl px-4 py-2 text-sm font-medium transition ${
                  profile.twoFactor
                    ? "border border-border bg-background hover:bg-muted"
                    : "bg-gradient-to-r from-brand to-accent-violet text-brand-foreground hover:opacity-95"
                }`}
              >
                {profile.twoFactor ? "Disable 2FA" : "Enable 2FA"}
              </button>
            </div>

            <div className="sm:col-span-2 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-border bg-background/40 p-4">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-violet/10" style={{ color: "var(--accent-violet)" }}>
                  <KeyRound className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-medium">Password</p>
                  <p className="text-xs text-muted-foreground">Last changed 28 days ago.</p>
                </div>
              </div>
              <button className="rounded-xl border border-border bg-background px-4 py-2 text-sm font-medium hover:bg-muted">
                Change password
              </button>
            </div>
          </Section>
        </div>
      </div>
    </div>
  );
};

/* ---------- Inline UI primitives ---------- */

const Stat: React.FC<{ icon: React.ReactNode; label: string; value: string; tone?: "brand" | "default" }> = ({ icon, label, value, tone = "default" }) => (
  <div className={`rounded-2xl border p-3 ${tone === "brand" ? "border-brand/30 bg-brand/10" : "border-border bg-background/60 backdrop-blur"}`}>
    <div className="flex items-center gap-2 text-xs text-muted-foreground">
      <span className={tone === "brand" ? "text-brand" : "text-accent-violet"}>{icon}</span>
      {label}
    </div>
    <p className="mt-1 truncate text-sm font-medium">{value}</p>
  </div>
);

const Section: React.FC<{ title: string; icon: React.ReactNode; className?: string; children: React.ReactNode }> = ({ title, icon, className, children }) => (
  <motion.section
    initial={{ opacity: 0, y: 10 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.4 }}
    className={`rounded-3xl border border-border bg-surface-elevated p-6 shadow-sm ${className ?? ""}`}
  >
    <div className="mb-5 flex items-center gap-2">
      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand/10 text-brand">{icon}</span>
      <h2 className="font-serif text-lg font-semibold tracking-tight">{title}</h2>
    </div>
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{children}</div>
  </motion.section>
);

type FieldProps = {
  label: string;
  name: string;
  value: string;
  editing: boolean;
  onChange: (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => void;
  type?: string;
  icon?: React.ReactNode;
  full?: boolean;
};

const Field: React.FC<FieldProps> = ({ label, name, value, editing, onChange, type = "text", icon, full }) => (
  <div className={full ? "sm:col-span-2" : ""}>
    <label className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</label>
    {editing ? (
      <div className="relative">
        {icon && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">{icon}</span>}
        <input
          name={name}
          type={type}
          value={value}
          onChange={onChange}
          className={`w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none ring-brand/30 transition focus:border-brand focus:ring-2 ${icon ? "pl-9" : ""}`}
        />
      </div>
    ) : (
      <div className="flex items-center gap-2 rounded-xl border border-border/60 bg-background/40 px-3 py-2.5 text-sm">
        {icon && <span className="text-accent-violet">{icon}</span>}
        <span className="truncate">{value}</span>
      </div>
    )}
  </div>
);

const SelectField: React.FC<{ label: string; name: string; value: string; editing: boolean; onChange: FieldProps["onChange"]; options: string[] }> = ({ label, name, value, editing, onChange, options }) => (
  <div>
    <label className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</label>
    {editing ? (
      <select
        name={name}
        value={value}
        onChange={onChange}
        className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none ring-brand/30 transition focus:border-brand focus:ring-2"
      >
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    ) : (
      <div className="rounded-xl border border-border/60 bg-background/40 px-3 py-2.5 text-sm">{value}</div>
    )}
  </div>
);

const ReadOnly: React.FC<{ label: string; value: string; icon?: React.ReactNode; full?: boolean }> = ({ label, value, icon, full }) => (
  <div className={full ? "sm:col-span-2" : ""}>
    <label className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</label>
    <div className="flex items-center gap-2 rounded-xl border border-border/60 bg-background/40 px-3 py-2.5 text-sm">
      {icon && <span className="text-accent-violet">{icon}</span>}
      <span>{value}</span>
    </div>
  </div>
);

export default AdminProfilePage;
