import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Link, useNavigate } from "react-router-dom";
import {
  GraduationCap,
  Mail,
  BookOpen,
  Lock,
  Sparkles,
  Briefcase,
  Users,
  Eye,
  EyeOff,
  Clock,
} from "lucide-react";
import { toast } from "sonner";
import { sendOTPEmail, verifyOTPAndRegister } from "../services/api";
import axios from "axios";

// ─── API base ─────────────────────────────────────────────────────────────
const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

type Role = "student" | "teacher";

type StudentData = {
  name: string;
  dob: string;
  gender: string;
  nationality: string;
  email: string;
  phone: string;
  currentAddress: string;
  permanentAddress: string;
  department: string;
  course: string;
  semester: string;
  password: string;
  confirmPassword: string;
};

type TeacherData = {
  name: string;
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
  password: string;
  confirmPassword: string;
};

const initialStudent: StudentData = {
  name: "",
  dob: "",
  gender: "",
  nationality: "",
  email: "",
  phone: "",
  currentAddress: "",
  permanentAddress: "",
  department: "",
  course: "",
  semester: "",
  password: "",
  confirmPassword: "",
};

const initialTeacher: TeacherData = {
  name: "",
  dob: "",
  gender: "",
  nationality: "",
  email: "",
  phone: "",
  currentAddress: "",
  institution: "",
  department: "",
  designation: "",
  subjects: [],
  password: "",
  confirmPassword: "",
};

// ─── Static options ────────────────────────────────────────────────────────
const designations = [
  "Assistant Professor",
  "Lecturer",
  "HOD",
  "Instructor",
  "Professor",
  "Senior Professor",
];

const teacherDepartments = [
  "Computer Science",
  "Electronics",
  "Mechanical",
  "Civil",
  "Electrical",
  "Chemical",
];

const subjectsList = [
  "Data Structures",
  "Algorithms",
  "Database Management",
  "Web Development",
  "Machine Learning",
  "Cloud Computing",
  "Operating Systems",
  "Network Security",
];

// ─── Animation variants ────────────────────────────────────────────────────
const sectionVariants = {
  hidden: { opacity: 0, y: 16 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: {
      delay: 0.08 * i,
      duration: 0.5,
      ease: [0.22, 1, 0.36, 1] as const,
    },
  }),
};

const inputBase =
  "w-full rounded-xl bg-input/60 border border-border px-4 py-3 text-foreground placeholder:text-muted-foreground outline-none transition-all duration-200 focus:border-brand focus:bg-input focus:ring-4 focus:ring-brand/20 hover:border-brand/40";

// ─── Shared UI components ──────────────────────────────────────────────────
function Field({
  label,
  children,
  span,
  hint,
}: {
  label: string;
  children: React.ReactNode;
  span?: string;
  hint?: string;
}) {
  return (
    <label className={`block ${span ?? ""}`}>
      <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </span>
      {children}
      {hint && (
        <span className="mt-1 block text-[11px] text-muted-foreground">
          {hint}
        </span>
      )}
    </label>
  );
}

function PasswordInput({
  name,
  value,
  onChange,
  placeholder = "••••••••",
  disabled = false,
}: {
  name: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string;
  disabled?: boolean;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        type={show ? "text" : "password"}
        name={name}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        disabled={disabled}
        className={`${inputBase} pr-12 disabled:opacity-50 disabled:cursor-not-allowed`}
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        aria-label={show ? "Hide password" : "Show password"}
        disabled={disabled}
        className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground transition-colors hover:text-foreground focus:outline-none focus:ring-2 focus:ring-brand/40 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

function SectionHeader({
  icon: Icon,
  title,
  subtitle,
}: {
  icon: typeof Users;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="mb-6 flex items-center gap-3">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand/30 to-[var(--accent-violet)]/30 text-brand ring-1 ring-brand/30">
        <Icon className="h-5 w-5" />
      </div>
      <div>
        <h2 className="text-xl font-semibold text-foreground font-serif text-slate-700">
          {title}
        </h2>
        <p className="text-xs text-muted-foreground">{subtitle}</p>
      </div>
    </div>
  );
}

// ─── Main Component ────────────────────────────────────────────────────────
export default function StudentRegister() {
  const navigate = useNavigate();

  const [role, setRole] = useState<Role>("student");
  const [step, setStep] = useState<"otp" | "form">("otp");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [studentData, setStudentData] = useState<StudentData>(initialStudent);
  const [teacherData, setTeacherData] = useState<TeacherData>(initialTeacher);
  const [submitting, setSubmitting] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otpTimer, setOtpTimer] = useState(0);

  // ─── Dynamic data from DB ──────────────────────────────────────────────
  const [departments, setDepartments] = useState<string[]>([]);
  const [coursesForDept, setCoursesForDept] = useState<
    { name: string; totalSemesters: number }[]
  >([]);
  const [loadingDepts, setLoadingDepts] = useState(false);
  const [loadingCourses, setLoadingCourses] = useState(false);

  // Derived — no extra state or API call needed
  const semesterCount =
    coursesForDept.find((c) => c.name === studentData.course)
      ?.totalSemesters ?? 0;

  // Fetch departments on mount
  useEffect(() => {
    setLoadingDepts(true);
    axios
      .get(`${API_BASE}/courses/departments`)
      .then((res) => setDepartments(res.data?.data || []))
      .catch(() => toast.error("Failed to load departments"))
      .finally(() => setLoadingDepts(false));
  }, []);

  // Fetch courses whenever student's department changes
  useEffect(() => {
    if (!studentData.department) {
      setCoursesForDept([]);
      return;
    }
    setLoadingCourses(true);
    axios
      .get(`${API_BASE}/courses`, {
        params: { department: studentData.department },
      })
      .then((res) => {
        const data: { name: string; totalSemesters: number }[] =
          res.data?.data || [];
        setCoursesForDept(
          data.map((c) => ({ name: c.name, totalSemesters: c.totalSemesters }))
        );
      })
      .catch(() => toast.error("Failed to load courses"))
      .finally(() => setLoadingCourses(false));
  }, [studentData.department]);

  // ─── Handlers ─────────────────────────────────────────────────────────
  const handleStudentChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >
  ) => {
    const { name, value } = e.target;
    setStudentData((prev) => ({
      ...prev,
      [name]: value,
      // Reset downstream fields when parent selection changes
      ...(name === "department" ? { course: "", semester: "" } : {}),
      ...(name === "course" ? { semester: "" } : {}),
    }));
  };

  const handleTeacherChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >
  ) => setTeacherData({ ...teacherData, [e.target.name]: e.target.value });

  const handleSendOTP = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      toast.error("Please enter your email");
      return;
    }
    setSubmitting(true);
    try {
      await sendOTPEmail({ email, role });
      toast.success("OTP sent to your email!");
      setOtpSent(true);
      setOtpTimer(600);
      setStudentData({ ...studentData, email });
      setTeacherData({ ...teacherData, email });
    } catch (error: unknown) {
      const err = error as {
        response?: { data?: { message?: string } };
        message?: string;
      };
      toast.error(err.response?.data?.message || "Failed to send OTP");
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOTP = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otp) {
      toast.error("Please enter OTP");
      return;
    }
    setSubmitting(true);
    try {
      if (otp.length !== 6) {
        toast.error("OTP must be 6 digits");
        return;
      }
      setStep("form");
      toast.success("Email verified! Complete your registration.");
    } catch (error: unknown) {
      const err = error as {
        response?: { data?: { message?: string } };
        message?: string;
      };
      toast.error(err.response?.data?.message || "Invalid OTP");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const data = role === "student" ? studentData : teacherData;
    if (data.password !== data.confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }
    if (!data.name || !data.password || !data.department) {
      toast.error("Please fill in all required fields");
      return;
    }
    setSubmitting(true);
    try {
      await verifyOTPAndRegister({ otp, role, ...data });
      if (role === "teacher") {
        toast.success("Registration Submitted!", {
          description:
            "Your application is pending admin approval. Check your email for updates.",
        });
        setTimeout(() => navigate("/pending-approval"), 1500);
      } else {
        toast.success("Registration Successful!", {
          description:
            "Welcome! You can now login with your email or Student ID.",
        });
        setTimeout(() => navigate("/"), 1500);
      }
    } catch (error: unknown) {
      const err = error as {
        response?: { data?: { message?: string } };
        message?: string;
      };
      toast.error("Registration Failed", {
        description:
          err.response?.data?.message ||
          err.message ||
          "Registration failed. Please try again.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  // ─── Render ────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen px-4 py-10 md:py-16">
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className="mx-auto max-w-5xl"
      >
        {/* ── Header ── */}
        <div className="relative overflow-hidden rounded-3xl border border-border bg-card/60 backdrop-blur-xl shadow-2xl">
          <div className="absolute inset-0 bg-gradient-to-br from-brand/15 via-transparent to-[var(--accent-violet)]/20 pointer-events-none" />
          <div className="absolute -top-24 -right-20 h-72 w-72 rounded-full bg-brand/30 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-32 -left-20 h-80 w-80 rounded-full bg-[var(--accent-violet)]/30 blur-3xl pointer-events-none" />
          <div className="relative px-8 py-10 md:px-12 md:py-12">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.2em] text-brand">
              <Sparkles className="h-3.5 w-3.5" />
              Acadeone
            </div>
            <h1 className="mt-3 text-4xl md:text-5xl font-bold tracking-tight text-foreground">
              {role === "teacher"
                ? "Teacher Registration"
                : "Student Registration"}
            </h1>
            <p className="mt-3 max-w-xl text-base text-muted-foreground">
              {step === "otp"
                ? "Verify your email with OTP to get started"
                : role === "teacher"
                ? "Complete your profile. Admin approval required to activate your account."
                : "Complete your profile in minutes."}
            </p>
            {step === "otp" && (
              <div className="mt-6 inline-flex rounded-2xl border border-border bg-surface-elevated/60 p-1">
                {(
                  [
                    { key: "student", label: "Student", Icon: GraduationCap },
                    { key: "teacher", label: "Teacher", Icon: Users },
                  ] as const
                ).map(({ key, label, Icon }) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setRole(key)}
                    disabled={submitting}
                    className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-all disabled:opacity-50 ${
                      role === key
                        ? "bg-gradient-to-r from-brand to-[var(--accent-violet)] text-brand-foreground shadow"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ── OTP Step ── */}
        {step === "otp" && (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-6"
          >
            <div className="rounded-3xl border border-border bg-card/60 backdrop-blur-xl p-6 md:p-8 shadow-lg">
              <SectionHeader
                icon={Mail}
                title="Email Verification"
                subtitle="Verify your email with OTP"
              />
              {!otpSent ? (
                <form onSubmit={handleSendOTP} className="space-y-4">
                  <Field label="Email Address">
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Enter your email"
                      className={inputBase}
                      disabled={submitting}
                    />
                  </Field>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full rounded-xl bg-gradient-to-r from-brand to-[var(--accent-violet)] px-6 py-3 font-semibold text-brand-foreground shadow-lg hover:shadow-xl disabled:opacity-70 disabled:cursor-not-allowed transition-all"
                  >
                    {submitting ? "Sending OTP..." : "Send OTP"}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerifyOTP} className="space-y-4">
                  <p className="text-sm text-muted-foreground">
                    OTP has been sent to <strong>{email}</strong>
                  </p>
                  <Field label="Enter OTP">
                    <input
                      type="text"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.slice(0, 6))}
                      placeholder="000000"
                      maxLength={6}
                      className={inputBase}
                      disabled={submitting}
                    />
                  </Field>
                  {otpTimer > 0 && (
                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      OTP expires in {Math.floor(otpTimer / 60)}:
                      {String(otpTimer % 60).padStart(2, "0")}
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full rounded-xl bg-gradient-to-r from-brand to-[var(--accent-violet)] px-6 py-3 font-semibold text-brand-foreground shadow-lg hover:shadow-xl disabled:opacity-70 disabled:cursor-not-allowed transition-all"
                  >
                    {submitting ? "Verifying..." : "Verify OTP"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOtpSent(false);
                      setOtp("");
                    }}
                    className="w-full text-sm text-brand hover:text-accent-violet transition-colors"
                  >
                    Change Email
                  </button>
                </form>
              )}
            </div>
          </motion.div>
        )}

        {/* ── Registration Form Step ── */}
        {step === "form" && (
          <form onSubmit={handleSubmit} className="mt-6 space-y-6">
            {role === "student" ? (
              <>
                {/* Personal Details */}
                <motion.section
                  custom={0}
                  initial="hidden"
                  animate="visible"
                  variants={sectionVariants}
                  className="rounded-3xl border border-border bg-card/60 backdrop-blur-xl p-6 md:p-8 shadow-lg"
                >
                  <SectionHeader
                    icon={Users}
                    title="Personal Details"
                    subtitle="Tell us who you are"
                  />
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field label="Full Name">
                      <input
                        type="text"
                        name="name"
                        placeholder="Your Name"
                        value={studentData.name}
                        onChange={handleStudentChange}
                        className={inputBase}
                        disabled={submitting}
                      />
                    </Field>
                    <Field label="Date of Birth">
                      <input
                        type="date"
                        name="dob"
                        value={studentData.dob}
                        onChange={handleStudentChange}
                        className={inputBase}
                        disabled={submitting}
                      />
                    </Field>
                    <Field label="Gender">
                      <select
                        name="gender"
                        value={studentData.gender}
                        onChange={handleStudentChange}
                        className={inputBase}
                        disabled={submitting}
                      >
                        <option value="">Select gender</option>
                        <option>Male</option>
                        <option>Female</option>
                        <option>Other</option>
                      </select>
                    </Field>
                    <Field label="Nationality">
                      <input
                        type="text"
                        name="nationality"
                        placeholder="e.g. Indian"
                        value={studentData.nationality}
                        onChange={handleStudentChange}
                        className={inputBase}
                        disabled={submitting}
                      />
                    </Field>
                  </div>
                </motion.section>

                {/* Contact Information */}
                <motion.section
                  custom={1}
                  initial="hidden"
                  animate="visible"
                  variants={sectionVariants}
                  className="rounded-3xl border border-border bg-card/60 backdrop-blur-xl p-6 md:p-8 shadow-lg"
                >
                  <SectionHeader
                    icon={Mail}
                    title="Contact Information"
                    subtitle="How we reach you"
                  />
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field label="Email">
                      <input
                        type="email"
                        value={email}
                        placeholder="your@email.com"
                        className={inputBase}
                        disabled={true}
                      />
                    </Field>
                    <Field label="Phone Number">
                      <input
                        type="tel"
                        name="phone"
                        placeholder="+1 555 000 0000"
                        value={studentData.phone}
                        onChange={handleStudentChange}
                        className={inputBase}
                        disabled={submitting}
                      />
                    </Field>
                    <Field label="Current Address" span="md:col-span-2">
                      <textarea
                        name="currentAddress"
                        placeholder="Where you live now"
                        value={studentData.currentAddress}
                        onChange={handleStudentChange}
                        className={`${inputBase} min-h-[110px] resize-none disabled:opacity-50`}
                        disabled={submitting}
                      />
                    </Field>
                    <Field label="Permanent Address" span="md:col-span-2">
                      <textarea
                        name="permanentAddress"
                        placeholder="Permanent residence"
                        value={studentData.permanentAddress}
                        onChange={handleStudentChange}
                        className={`${inputBase} min-h-[110px] resize-none disabled:opacity-50`}
                        disabled={submitting}
                      />
                    </Field>
                  </div>
                </motion.section>

                {/* Academic Information */}
                <motion.section
                  custom={2}
                  initial="hidden"
                  animate="visible"
                  variants={sectionVariants}
                  className="rounded-3xl border border-border bg-card/60 backdrop-blur-xl p-6 md:p-8 shadow-lg"
                >
                  <SectionHeader
                    icon={BookOpen}
                    title="Academic Information"
                    subtitle="Your study profile"
                  />
                  <div className="grid gap-4 md:grid-cols-2">

                    {/* Department — fetched from DB */}
                    <Field label="Department">
                      <select
                        name="department"
                        value={studentData.department}
                        onChange={handleStudentChange}
                        className={inputBase}
                        disabled={submitting || loadingDepts}
                      >
                        <option value="">
                          {loadingDepts
                            ? "Loading departments…"
                            : "Select Department"}
                        </option>
                        {departments.map((dept) => (
                          <option key={dept} value={dept}>
                            {dept}
                          </option>
                        ))}
                      </select>
                    </Field>

                    {/* Course — filtered by selected department */}
                    <Field label="Course / Program">
                      <select
                        name="course"
                        value={studentData.course}
                        onChange={handleStudentChange}
                        className={inputBase}
                        disabled={
                          submitting ||
                          !studentData.department ||
                          loadingCourses
                        }
                      >
                        <option value="">
                          {!studentData.department
                            ? "Select a department first"
                            : loadingCourses
                            ? "Loading courses…"
                            : coursesForDept.length === 0
                            ? "No courses available"
                            : "Select Course"}
                        </option>
                        {coursesForDept.map((course) => (
                          <option key={course.name} value={course.name}>
                            {course.name}
                          </option>
                        ))}
                      </select>
                    </Field>

                    {/* Semester — dynamic count based on selected course */}
                    <Field label="Semester / Year" span="md:col-span-2">
                      <select
                        name="semester"
                        value={studentData.semester}
                        onChange={handleStudentChange}
                        className={inputBase}
                        disabled={submitting || !studentData.course}
                      >
                        <option value="">
                          {!studentData.course
                            ? "Select a course first"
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
                    </Field>

                  </div>
                </motion.section>

                {/* Account Security */}
                <motion.section
                  custom={3}
                  initial="hidden"
                  animate="visible"
                  variants={sectionVariants}
                  className="rounded-3xl border border-border bg-card/60 backdrop-blur-xl p-6 md:p-8 shadow-lg"
                >
                  <SectionHeader
                    icon={Lock}
                    title="Account Security"
                    subtitle="Lock down your account"
                  />
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field label="Password">
                      <PasswordInput
                        name="password"
                        value={studentData.password}
                        onChange={handleStudentChange}
                        disabled={submitting}
                      />
                    </Field>
                    <Field label="Confirm Password">
                      <PasswordInput
                        name="confirmPassword"
                        value={studentData.confirmPassword}
                        onChange={handleStudentChange}
                        disabled={submitting}
                      />
                    </Field>
                  </div>
                </motion.section>
              </>
            ) : (
              <>
                {/* ── TEACHER SECTIONS ── */}

                {/* Personal Details */}
                <motion.section
                  custom={0}
                  initial="hidden"
                  animate="visible"
                  variants={sectionVariants}
                  className="rounded-3xl border border-border bg-card/60 backdrop-blur-xl p-6 md:p-8 shadow-lg"
                >
                  <SectionHeader
                    icon={Users}
                    title="Personal Details"
                    subtitle="Tell us who you are"
                  />
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field label="Full Name">
                      <input
                        type="text"
                        name="name"
                        placeholder="Your Name"
                        value={teacherData.name}
                        onChange={handleTeacherChange}
                        className={inputBase}
                        disabled={submitting}
                      />
                    </Field>
                    <Field label="Date of Birth">
                      <input
                        type="date"
                        name="dob"
                        value={teacherData.dob}
                        onChange={handleTeacherChange}
                        className={inputBase}
                        disabled={submitting}
                      />
                    </Field>
                    <Field label="Gender">
                      <select
                        name="gender"
                        value={teacherData.gender}
                        onChange={handleTeacherChange}
                        className={inputBase}
                        disabled={submitting}
                      >
                        <option value="">Select gender</option>
                        <option>Male</option>
                        <option>Female</option>
                        <option>Other</option>
                      </select>
                    </Field>
                    <Field label="Nationality">
                      <input
                        type="text"
                        name="nationality"
                        placeholder="e.g. Indian"
                        value={teacherData.nationality}
                        onChange={handleTeacherChange}
                        className={inputBase}
                        disabled={submitting}
                      />
                    </Field>
                  </div>
                </motion.section>

                {/* Contact Information */}
                <motion.section
                  custom={1}
                  initial="hidden"
                  animate="visible"
                  variants={sectionVariants}
                  className="rounded-3xl border border-border bg-card/60 backdrop-blur-xl p-6 md:p-8 shadow-lg"
                >
                  <SectionHeader
                    icon={Mail}
                    title="Contact Information"
                    subtitle="How we reach you"
                  />
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field label="Email">
                      <input
                        type="email"
                        value={email}
                        placeholder="your@email.com"
                        className={inputBase}
                        disabled={true}
                      />
                    </Field>
                    <Field label="Phone Number">
                      <input
                        type="tel"
                        name="phone"
                        placeholder="+1 555 000 0000"
                        value={teacherData.phone}
                        onChange={handleTeacherChange}
                        className={inputBase}
                        disabled={submitting}
                      />
                    </Field>
                    <Field label="Current Address" span="md:col-span-2">
                      <textarea
                        name="currentAddress"
                        placeholder="Where you live now"
                        value={teacherData.currentAddress}
                        onChange={handleTeacherChange}
                        className={`${inputBase} min-h-[110px] resize-none disabled:opacity-50`}
                        disabled={submitting}
                      />
                    </Field>
                  </div>
                </motion.section>

                {/* Professional Information */}
                <motion.section
                  custom={2}
                  initial="hidden"
                  animate="visible"
                  variants={sectionVariants}
                  className="rounded-3xl border border-border bg-card/60 backdrop-blur-xl p-6 md:p-8 shadow-lg"
                >
                  <SectionHeader
                    icon={Briefcase}
                    title="Professional Information"
                    subtitle="Your teaching profile"
                  />
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field label="Institution Name" span="md:col-span-2">
                      <input
                        type="text"
                        name="institution"
                        placeholder="University Name"
                        value={teacherData.institution}
                        onChange={handleTeacherChange}
                        className={inputBase}
                        disabled={submitting}
                      />
                    </Field>
                    <Field label="Department">
                      <select
                        name="department"
                        value={teacherData.department}
                        onChange={handleTeacherChange}
                        className={inputBase}
                        disabled={submitting}
                      >
                        <option value="">Select Department</option>
                        {teacherDepartments.map((dept) => (
                          <option key={dept} value={dept}>
                            {dept}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Designation">
                      <select
                        name="designation"
                        value={teacherData.designation}
                        onChange={handleTeacherChange}
                        className={inputBase}
                        disabled={submitting}
                      >
                        <option value="">Select Designation</option>
                        {designations.map((des) => (
                          <option key={des} value={des}>
                            {des}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field
                      label="Preferred Subjects"
                      span="md:col-span-2"
                      hint="Select the subjects you teach"
                    >
                      <div className="grid grid-cols-2 gap-2">
                        {subjectsList.map((subject) => (
                          <label
                            key={subject}
                            className="flex items-center gap-2 cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={teacherData.subjects.includes(subject)}
                              onChange={(e) => {
                                setTeacherData({
                                  ...teacherData,
                                  subjects: e.target.checked
                                    ? [...teacherData.subjects, subject]
                                    : teacherData.subjects.filter(
                                        (s) => s !== subject
                                      ),
                                });
                              }}
                              disabled={submitting}
                              className="h-4 w-4 rounded border-border accent-[var(--brand)]"
                            />
                            <span className="text-sm text-muted-foreground">
                              {subject}
                            </span>
                          </label>
                        ))}
                      </div>
                    </Field>
                  </div>
                </motion.section>

                {/* Account Security */}
                <motion.section
                  custom={3}
                  initial="hidden"
                  animate="visible"
                  variants={sectionVariants}
                  className="rounded-3xl border border-border bg-card/60 backdrop-blur-xl p-6 md:p-8 shadow-lg"
                >
                  <SectionHeader
                    icon={Lock}
                    title="Account Security"
                    subtitle="Lock down your account"
                  />
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field label="Password">
                      <PasswordInput
                        name="password"
                        value={teacherData.password}
                        onChange={handleTeacherChange}
                        disabled={submitting}
                      />
                    </Field>
                    <Field label="Confirm Password">
                      <PasswordInput
                        name="confirmPassword"
                        value={teacherData.confirmPassword}
                        onChange={handleTeacherChange}
                        disabled={submitting}
                      />
                    </Field>
                  </div>
                  <p className="mt-4 text-xs text-muted-foreground">
                    Your account will be pending admin approval. You'll receive
                    an email once approved.
                  </p>
                </motion.section>
              </>
            )}

            {/* Submit */}
            <motion.div
              custom={4}
              initial="hidden"
              animate="visible"
              variants={sectionVariants}
              className="flex flex-col items-center gap-3 pt-2"
            >
              <motion.button
                whileHover={{ scale: submitting ? 1 : 1.01 }}
                whileTap={{ scale: submitting ? 1 : 0.985 }}
                type="submit"
                disabled={submitting}
                className="group relative w-full overflow-hidden rounded-2xl bg-gradient-to-r from-brand via-brand-glow to-[var(--accent-violet)] px-8 py-4 text-base font-semibold text-brand-foreground shadow-[0_10px_40px_-10px_oklch(0.78_0.16_200/0.6)] transition-all duration-300 hover:shadow-[0_14px_50px_-10px_oklch(0.78_0.16_200/0.8)] disabled:opacity-70 disabled:cursor-not-allowed"
              >
                <span className="relative z-10 inline-flex items-center justify-center gap-2">
                  <GraduationCap className="h-5 w-5" />
                  {submitting
                    ? "Registering..."
                    : role === "teacher"
                    ? "Register Teacher"
                    : "Register Student"}
                </span>
              </motion.button>
              <p className="text-xs text-muted-foreground">
                By registering you agree to the proctoring terms & privacy
                policy.
              </p>
              <p className="text-sm text-muted-foreground">
                Already have an account?{" "}
                <Link
                  to="/"
                  className="font-semibold text-brand transition-colors hover:text-accent-violet"
                >
                  Login here
                </Link>
              </p>
            </motion.div>
          </form>
        )}
      </motion.div>
    </div>
  );
}