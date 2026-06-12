import React, { useState, ChangeEvent, useEffect } from "react";
import { motion } from "framer-motion";
import {
  User as UserIcon,
  Mail,
  Phone,
  MapPin,
  CalendarDays,
  Globe2,
  BookOpen,
  Pencil,
  Save,
  Sparkles,
  ShieldCheck,
  Camera,
  Briefcase,
  Building2,
  GraduationCap,
  Tags,
} from "lucide-react";
import { useAuth } from "../../context/useAuth";
import { toast } from "sonner";
import { updateUserProfile, fetchUserProfile } from "../../services/api";

type TeacherProfile = {
  fullName: string;
  dob: string;
  gender: string;
  nationality: string;
  email: string;
  phone: string;
  currentAddress: string;
  institution: string;
  department: string;
  designation: string;
  subjects: string[];
  avatarUrl?: string;
};

const inputBase =
  "w-full rounded-xl border border-border bg-input/50 px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-all duration-200 focus:border-brand focus:ring-4 focus:ring-brand/20 hover:border-brand/40";

const TeacherProfile: React.FC = () => {
  const { user } = useAuth();
  const [profile, setProfile] = useState<TeacherProfile | null>(null);
  const [draft, setDraft] = useState<TeacherProfile | null>(null);
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const loadProfile = async () => {
      try {
        setLoading(true);
        if (user?._id) {
          const response = await fetchUserProfile();
          const data = response.data;

          const profileData: TeacherProfile = {
            fullName: data.name || "",
            dob: data.dob || "",
            gender: data.gender || "",
            nationality: data.nationality || "",
            email: data.email || "",
            phone: data.phone || "",
            currentAddress: data.currentAddress || "",
            institution: data.institution || "",
            department: data.department || "",
            designation: data.designation || "",
            subjects: data.subjects || [],
            avatarUrl: data.avatarUrl,
          };

          setProfile(profileData);
          setDraft(profileData);
        }
      } catch (error: unknown) {
        console.error("Failed to load profile:", error);
        toast.error("Failed to load profile");
      } finally {
        setLoading(false);
      }
    };

    loadProfile();
  }, [user]);

  const onChange = (
    e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setDraft((d) => (d ? { ...d, [name]: value } : null));
  };

  const onSubjectToggle = (subject: string) => {
    setDraft((d) => {
      if (!d) return null;
      const has = d.subjects.includes(subject);
      return {
        ...d,
        subjects: has
          ? d.subjects.filter((s) => s !== subject)
          : [...d.subjects, subject],
      };
    });
  };

  const startEdit = () => {
    if (profile) {
      setDraft(profile);
      setEditing(true);
    }
  };

  const cancelEdit = () => {
    if (profile) setDraft(profile);
    setEditing(false);
  };

  const save = async () => {
    if (!draft) return;
    try {
      setSaving(true);
      const updateData = {
        name: draft.fullName,
        dob: draft.dob,
        gender: draft.gender,
        nationality: draft.nationality,
        phone: draft.phone,
        currentAddress: draft.currentAddress,
        institution: draft.institution,
       
        
      
      };
      await updateUserProfile(updateData);
      setProfile(draft);
      setEditing(false);
      toast.success("Profile updated successfully!");
    } catch (error: unknown) {
      console.error("Failed to update profile:", error);
      toast.error("Failed to update profile");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-brand mx-auto" />
          <p className="mt-4 text-muted-foreground">Loading profile...</p>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-muted-foreground">Failed to load profile</p>
      </div>
    );
  }

  const initials =
    profile.fullName
      .split(" ")
      .map((s) => s[0])
      .slice(0, 2)
      .join("")
      .toUpperCase() || "T";

  const currentSubjects = editing ? draft?.subjects ?? [] : profile.subjects;

  return (
    <div className="min-h-screen px-4 py-8 md:px-6 md:py-10">
      <div className="mx-auto max-w-7xl">
        {/* HERO */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mb-8 overflow-hidden rounded-3xl border border-border bg-gradient-to-br from-brand/10 via-card/70 to-[var(--accent-violet)]/10 p-6 shadow-sm backdrop-blur md:p-8"
        >
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            {/* Avatar + name */}
            <div className="flex items-center gap-5">
              <div className="relative">
                <div className="flex h-24 w-24 items-center justify-center rounded-3xl bg-gradient-to-br from-brand to-[var(--accent-violet)] text-3xl font-bold text-white shadow-lg shadow-brand/30">
                  {initials}
                </div>
                <button
                  type="button"
                  className="absolute -bottom-1 -right-1 flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-brand to-[var(--accent-violet)] text-white shadow-lg shadow-brand/30 transition-all hover:scale-105"
                >
                  <Camera className="h-4 w-4" />
                </button>
              </div>

              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full border border-brand/20 bg-brand/10 px-3 py-1 text-xs font-medium text-brand">
                  <Sparkles className="h-3 w-3" />
                  Teacher Profile
                </div>
                <h1 className="mt-3 font-serif text-3xl font-bold tracking-tight text-slate-800 md:text-4xl">
                  {profile.fullName || "Teacher"}
                </h1>
                <p className="mt-2 text-sm text-muted-foreground">
                  {profile.designation || "—"} · {profile.department || "—"}
                </p>
              </div>
            </div>

            {/* Edit / Save buttons */}
            <div className="flex items-center gap-3">
              {!editing ? (
                <button
                  onClick={startEdit}
                  className="flex items-center gap-2 rounded-2xl bg-gradient-to-r from-brand to-[var(--accent-violet)] px-5 py-3 font-semibold text-white shadow-lg shadow-brand/30 transition-all hover:shadow-xl hover:shadow-brand/40"
                >
                  <Pencil className="h-4 w-4" />
                  Edit Profile
                </button>
              ) : (
                <>
                  <button
                    onClick={cancelEdit}
                    disabled={saving}
                    className="rounded-2xl border border-border bg-input/40 px-5 py-3 text-sm font-medium text-foreground transition-all hover:border-brand/30 hover:bg-brand/5 disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={save}
                    disabled={saving}
                    className="flex items-center gap-2 rounded-2xl bg-gradient-to-r from-brand to-[var(--accent-violet)] px-5 py-3 font-semibold text-white shadow-lg shadow-brand/30 transition-all hover:shadow-xl hover:shadow-brand/40 disabled:opacity-50"
                  >
                    <Save className="h-4 w-4" />
                    {saving ? "Saving..." : "Save Changes"}
                  </button>
                </>
              )}
            </div>
          </div>

          {/* STATS */}
          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Stat
              icon={<Building2 className="h-4 w-4 text-brand" />}
              label="Institution"
              value={profile.institution || "—"}
            />
            <Stat
              icon={<BookOpen className="h-4 w-4 text-[var(--accent-violet)]" />}
              label="Department"
              value={profile.department || "—"}
            />
            <Stat
              icon={<Briefcase className="h-4 w-4 text-violet-500" />}
              label="Designation"
              value={profile.designation || "—"}
            />
            <Stat
              icon={<ShieldCheck className="h-4 w-4 text-green-500" />}
              label="Status"
              value="Active"
            />
          </div>
        </motion.div>

        {/* SECTIONS GRID */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Personal Information */}
          <Section title="Personal Information" icon={<UserIcon className="h-5 w-5" />}>
            <Field
              label="Full Name"
              name="fullName"
              value={editing ? draft?.fullName || "" : profile.fullName}
              editing={editing}
              onChange={onChange}
              icon={<UserIcon className="h-4 w-4" />}
            />
            <Field
              label="Date of Birth"
              name="dob"
              type="date"
              value={editing ? draft?.dob || "" : profile.dob}
              editing={editing}
              onChange={onChange}
              icon={<CalendarDays className="h-4 w-4" />}
            />
            <SelectField
              label="Gender"
              name="gender"
              value={editing ? draft?.gender || "" : profile.gender}
              editing={editing}
              onChange={onChange}
              options={["Male", "Female", "Other", "Prefer not to say"]}
            />
            <Field
              label="Nationality"
              name="nationality"
              value={editing ? draft?.nationality || "" : profile.nationality}
              editing={editing}
              onChange={onChange}
              icon={<Globe2 className="h-4 w-4" />}
            />
          </Section>

          {/* Contact Details */}
          <Section title="Contact Details" icon={<Mail className="h-5 w-5" />}>
            <Field
              label="Email"
              name="email"
              type="email"
              value={profile.email}
              editing={false}
              onChange={onChange}
              icon={<Mail className="h-4 w-4" />}
            />
            <Field
              label="Phone Number"
              name="phone"
              value={editing ? draft?.phone || "" : profile.phone}
              editing={editing}
              onChange={onChange}
              icon={<Phone className="h-4 w-4" />}
            />
            <TextareaField
              label="Current Address"
              name="currentAddress"
              value={editing ? draft?.currentAddress || "" : profile.currentAddress}
              editing={editing}
              onChange={onChange}
              icon={<MapPin className="h-4 w-4" />}
              full
            />
          </Section>

          {/* Professional Information — full width */}
          <Section
            title="Professional Information"
            icon={<Briefcase className="h-5 w-5" />}
            className="lg:col-span-2"
          >
            <Field
              label="Institution"
              name="institution"
              value={editing ? draft?.institution || "" : profile.institution}
              editing={editing}
              onChange={onChange}
              icon={<Building2 className="h-4 w-4" />}
              full
            />
            <Field
              label="Department"
              name="department"
              value={profile.department}
              editing={false}
              onChange={onChange}
              icon={<BookOpen className="h-4 w-4" />}
            />
              <Field
                label="Designation"
                name="designation"
                value={profile.designation}
                editing={false}
                onChange={onChange}
                icon={<Briefcase className="h-4 w-4" />}
              />

            {/* Subjects */}
            <div className="md:col-span-2">
              <label className="mb-2 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                <Tags className="h-4 w-4" />
                Subjects Taught
              </label>

             <div className="flex flex-wrap gap-2">
              {profile.subjects.length > 0 ? (
                profile.subjects.map((s) => (
                  <span
                    key={s}
                    className="inline-flex items-center gap-1.5 rounded-full border border-brand/30 bg-brand/10 px-3 py-1 text-xs font-medium text-brand"
                  >
                    <GraduationCap className="h-3 w-3" />
                    {s}
                  </span>
                ))
              ) : (
                <div className="rounded-2xl border border-border bg-input/30 px-4 py-3 text-sm text-foreground">
                  —
                </div>
              )}
            </div>
            </div>
          </Section>
        </div>
      </div>
    </div>
  );
};

/* ─── Inline components ───────────────────────────────────────────────────── */

const Stat: React.FC<{ icon: React.ReactNode; label: string; value: string }> = ({
  icon,
  label,
  value,
}) => (
  <div className="rounded-2xl border border-border bg-card/70 p-4 shadow-sm backdrop-blur">
    <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
      {icon}
      {label}
    </div>
    <p className="mt-2 text-sm font-semibold text-foreground">{value}</p>
  </div>
);

const Section: React.FC<{
  title: string;
  icon: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}> = ({ title, icon, className, children }) => (
  <motion.section
    initial={{ opacity: 0, y: 10 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.4 }}
    className={`overflow-hidden rounded-3xl border border-border bg-card/80 shadow-sm backdrop-blur ${className ?? ""}`}
  >
    <div className="flex items-center gap-3 border-b border-border px-6 py-5">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-brand/20 to-[var(--accent-violet)]/20 text-brand ring-1 ring-brand/20">
        {icon}
      </div>
      <h2 className="font-serif text-xl font-semibold text-slate-800">{title}</h2>
    </div>
    <div className="grid grid-cols-1 gap-5 p-6 md:grid-cols-2 md:p-8">{children}</div>
  </motion.section>
);

type FieldProps = {
  label: string;
  name: string;
  value: string;
  editing: boolean;
  onChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => void;
  type?: string;
  icon?: React.ReactNode;
  full?: boolean;
};

const Field: React.FC<FieldProps> = ({
  label,
  name,
  value,
  editing,
  onChange,
  type = "text",
  icon,
  full,
}) => (
  <div className={full ? "md:col-span-2" : ""}>
    <label className="mb-2 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
      {icon}
      {label}
    </label>
    {editing ? (
      <input name={name} type={type} value={value} onChange={onChange} className={inputBase} />
    ) : (
      <div className="rounded-2xl border border-border bg-input/30 px-4 py-3 text-sm text-foreground">
        {value || "—"}
      </div>
    )}
  </div>
);

const TextareaField: React.FC<FieldProps> = ({
  label,
  name,
  value,
  editing,
  onChange,
  icon,
  full,
}) => (
  <div className={full ? "md:col-span-2" : ""}>
    <label className="mb-2 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
      {icon}
      {label}
    </label>
    {editing ? (
      <textarea
        name={name}
        value={value}
        onChange={onChange}
        rows={4}
        className={`${inputBase} resize-none`}
      />
    ) : (
      <div className="rounded-2xl border border-border bg-input/30 px-4 py-3 text-sm text-foreground">
        {value || "—"}
      </div>
    )}
  </div>
);

const SelectField: React.FC<{
  label: string;
  name: string;
  value: string;
  editing: boolean;
  onChange: FieldProps["onChange"];
  options: string[];
}> = ({ label, name, value, editing, onChange, options }) => (
  <div>
    <label className="mb-2 block text-xs font-medium uppercase tracking-wider text-muted-foreground">
      {label}
    </label>
    {editing ? (
      <select name={name} value={value} onChange={onChange} className={inputBase}>
        <option value="">Select {label}</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    ) : (
      <div className="rounded-2xl border border-border bg-input/30 px-4 py-3 text-sm text-foreground">
        {value || "—"}
      </div>
    )}
  </div>
);

export default TeacherProfile;