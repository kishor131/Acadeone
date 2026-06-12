import { useState } from "react";
import { motion } from "framer-motion";
import { GraduationCap, Mail, Lock, Sparkles, Eye, EyeOff, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from '../context/useAuth';

type LoginData = {
  credential: string;
  password: string;
  remember: boolean;
};

const inputBase =
  "w-full rounded-xl bg-input/60 border border-border px-4 py-3 text-foreground placeholder:text-muted-foreground outline-none transition-all duration-200 focus:border-brand focus:bg-input focus:ring-4 focus:ring-brand/20 hover:border-brand/40";

function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [data, setData] = useState<LoginData>({
    credential: "",
    password: "",
    remember: false,
  });
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Auto-detect role based on credential format
  const detectRole = (credential: string): "student" | "teacher" | "admin" | null => {
    if (credential.startsWith("STU")) return "student";
    if (credential.startsWith("TECH")) return "teacher";
    if (credential.startsWith("ADMIN")) return "admin";
    return null;
  };

  const detectedRole = detectRole(data.credential);

  const update = <K extends keyof LoginData>(key: K, value: LoginData[K]) =>
    setData((d) => ({ ...d, [key]: value }));

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    console.log('FORM SUBMIT STARTED');
    
    if (!data.credential || !data.password) {
      toast.error("Please enter your email/ID and password");
      return;
    }

    setSubmitting(true);

    try {
      console.log('CALLING LOGIN FUNCTION');
      await login(data.credential, data.password);
      console.log('LOGIN SUCCESSFUL');

      toast.success("Welcome back!");
      
      setTimeout(() => {
        // ✅ FIX: Get the user from localStorage after login
        const storedUser = localStorage.getItem('user');
        const token = localStorage.getItem('token');
        
        console.log('✅ Token stored:', token ? 'YES' : 'NO');
        console.log('✅ User stored:', storedUser ? 'YES' : 'NO');
        
        if (storedUser) {
          const userData = JSON.parse(storedUser);
          const role = userData.role?.toLowerCase();
          
          console.log('✅ USER ROLE:', role);
          
          // ✅ Navigate based on role instead of hardcoding /student
          const dashboardPath = role === 'teacher' ? '/teacher' : role === 'admin' ? '/admin' : '/student';
          console.log('✅ NAVIGATING TO:', dashboardPath);
          navigate(dashboardPath);
        } else {
          console.error('❌ No user found in localStorage');
          navigate('/student');
        }
      }, 500);
    } catch (error: unknown) {
      console.error('❌ CATCH ERROR:', error);
      const err = error as { response?: { data?: { message?: string } }; message?: string };
      toast.error(err.response?.data?.message || "Login failed");
    } finally {
      console.log('FINALLY BLOCK');
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden">
      {/* Decorative blobs */}
      <div className="pointer-events-none absolute -top-40 -left-40 h-[28rem] w-[28rem] rounded-full bg-brand/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 -right-40 h-[28rem] w-[28rem] rounded-full bg-accent-violet/20 blur-3xl" />

      <div className="relative mx-auto flex min-h-screen w-full max-w-6xl items-center justify-center px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid w-full gap-10 lg:grid-cols-2 lg:gap-16">

          {/* Left: Branding */}
          <motion.div
            initial={{ opacity: 0, x: -24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="hidden flex-col justify-between lg:flex"
          >
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-border bg-surface-elevated/70 px-3 py-1 text-xs font-medium text-muted-foreground backdrop-blur">
                <Sparkles className="h-3.5 w-3.5 text-brand" />
                Acadeone
              </div>
              <h1 className="mt-6 text-5xl font-bold leading-tight tracking-tight text-foreground">
                Welcome{" "}
                <span className="bg-gradient-to-r from-brand to-accent-violet bg-clip-text text-transparent">
                  back.
                </span>
              </h1>
              <p className="mt-4 max-w-md text-base leading-relaxed text-muted-foreground">
                Sign in to continue your secure exam journey. Verified, monitored, and built for fairness.
              </p>
            </div>

            <ul className="mt-10 space-y-3">
              {[
                "End-to-end encrypted sessions",
                "Real-time AI proctoring",
                "Instant access to your exams",
              ].map((t) => (
                <li key={t} className="flex items-center gap-3 text-sm text-muted-foreground">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand/15 text-brand">
                    ✓
                  </span>
                  {t}
                </li>
              ))}
            </ul>
          </motion.div>

          {/* Right: Form Card */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="relative"
          >
            <div className="relative rounded-2xl border border-border bg-surface-elevated/80 p-6 shadow-xl backdrop-blur-xl sm:p-8">
              <div className="mb-6 flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-brand to-accent-violet shadow-lg shadow-brand/30">
                  <GraduationCap className="h-6 w-6 text-brand-foreground" />
                </div>
                <div>
                  <h2 className="text-xl font-semibold text-foreground">Login</h2>
                  <p className="text-xs text-muted-foreground">
                    {detectedRole 
                      ? `${detectedRole.charAt(0).toUpperCase() + detectedRole.slice(1)} Login` 
                      : "Access your dashboard"}
                  </p>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Email or ID */}
                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Email or ID
                  </span>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                      type="text"
                      name="credential"
                      autoComplete="username"
                      value={data.credential}
                      onChange={(e) => update("credential", e.target.value)}
                      placeholder="STU2026001, TECH2026001 or email@example.com"
                      className={`${inputBase} pl-10`}
                      disabled={submitting}
                    />
                  </div>
                  {detectedRole && (
                    <p className="mt-2 text-xs text-brand font-medium">
                      ✓ {detectedRole === "student" 
                        ? "Student" 
                        : detectedRole === "teacher" 
                          ? "Teacher" 
                          : "Admin"} ID detected
                    </p>
                  )}
                </label>

                {/* Password */}
                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Password
                  </span>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                      type={showPassword ? "text" : "password"}
                      name="password"
                      autoComplete="current-password"
                      value={data.password}
                      onChange={(e) => update("password", e.target.value)}
                      placeholder="Enter your password"
                      className={`${inputBase} pl-10 pr-10`}
                      disabled={submitting}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground disabled:opacity-50"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      disabled={submitting}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </label>

                {/* Remember + Forgot */}
                <div className="flex items-center justify-between pt-1">
                  <label className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
                    <input
                      type="checkbox"
                      name="remember"
                      checked={data.remember}
                      onChange={(e) => update("remember", e.target.checked)}
                      className="h-4 w-4 rounded border-border accent-[var(--brand)]"
                      disabled={submitting}
                    />
                    Remember me
                  </label>
                  <a
                    href="#"
                    className="text-sm font-medium text-brand transition-colors hover:text-accent-violet"
                  >
                    Forgot password?
                  </a>
                </div>

                {/* Submit */}
                <button
                  type="submit"
                  disabled={submitting}
                  className="group mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand to-accent-violet px-6 py-3 font-semibold text-brand-foreground shadow-lg shadow-brand/30 transition-all duration-300 hover:shadow-xl hover:shadow-brand/40 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {submitting ? "Signing in…" : "Sign In"}
                  {!submitting && (
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  )}
                </button>

                <div className="relative my-2 flex items-center">
                  <div className="h-px flex-1 bg-border" />
                  <span className="px-3 text-xs uppercase tracking-wider text-muted-foreground">or</span>
                  <div className="h-px flex-1 bg-border" />
                </div>

                <p className="text-center text-sm text-muted-foreground">
                  Don't have an account?{" "}
                  <Link
                    to="/register"
                    className="font-semibold text-brand transition-colors hover:text-accent-violet"
                  >
                    Register here
                  </Link>
                </p>
              </form>
            </div>

            <p className="mt-4 text-center text-xs text-muted-foreground">
              Protected by AI Proctoring · Your data stays secure
            </p>
          </motion.div>
        </div>
      </div>
    </div>
  );
}

export default Login;