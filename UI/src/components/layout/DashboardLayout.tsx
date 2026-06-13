import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/useAuth";

import {
  GraduationCap, LayoutDashboard, BookOpen, Users, ClipboardList,
 BarChart3, Shield, Bell, Search, LogOut, Menu, X,
  Sparkles, ChevronRight, PlusCircle, FileText, UserCircle, Package,CalendarCheck,
} from "lucide-react";

// ─────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────

type Role = "student" | "teacher" | "admin";

type NavItem = {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  key: string;
  path: string;
};

const ROLE_LABEL: Record<Role, string> = {
  student: "Student",
  teacher: "Teacher",
  admin: "Administrator",
};

// ─────────────────────────────────────────────
// MAIN LAYOUT
// ─────────────────────────────────────────────

function DashboardLayout() {
  const { user, logout } = useAuth();

  const role      = (user?.role?.toLowerCase() ?? "student") as Role;
  const userName  = user?.name  ?? "User";
  const userEmail = user?.email ?? "";

  // Built inside component so lostFoundItem picks up role dynamically
  // and ESLint react-refresh/only-export-components stays happy
  const lostFoundItem: NavItem = {
    label: "Lost & Found",
    icon: Package,
    key: "lost-found",
    path: `/${role}/lost-and-found`,
  };

  const items: NavItem[] = (() => {
    switch (role) {
      case "student":
        return [
          { label: "Overview",    icon: LayoutDashboard, key: "overview",          path: "/student" },
          { label: "Exams",  icon: BookOpen,             key: "exam-page",         path: "/student/exam-page" },
          { label: "Assignments", icon: ClipboardList,   key: "submit-assignment", path: "/student/submit-assignment" },
          { label: "Grades",      icon: BarChart3,       key: "performance",       path: "/student/performance" },
          { label: "Profile",     icon: UserCircle,     key: "profile",            path: "/student/profile", },
          {label: "Attendance",   icon: CalendarCheck,  key: "attendance",         path: "/student/attendance",},

          lostFoundItem,
        ];
      case "teacher":
        return [
          { label: "Overview",     icon: LayoutDashboard, key: "overview",           path: "/teacher" },
          { label: "Create Exam",  icon: PlusCircle,      key: "create-exam",        path: "/teacher/create-exam" },
          { label: "Manage Exams", icon: FileText,        key: "manage-exams",       path: "/teacher/manage-exams" },
          { label: "Assignments",  icon: ClipboardList,   key: "manage-assignments", path: "/teacher/manage-assignments" },
          { label: "Reports",      icon: BarChart3,       key: "proctoringreports",  path: "/teacher/proctoringreports"},
          { label: "Profile",      icon: UserCircle,      key: "profile",     path: "/teacher/profile" },
          { label: "Attendance",   icon: CalendarCheck,  key: "attendances",         path: "/teacher/attendances" },
          { label: "My Classes",   icon: CalendarCheck,  key: "myclasseschedule",         path: "/teacher/myclasseschedule" },
          {label:"Notes Upload", icon: FileText, key:"notes-upload", path:"/teacher/notes-upload"},
          {label:"Live Dashboard", icon: LayoutDashboard, key:"livedashboard", path:"/teacher/livedashboard"},
          lostFoundItem,
        ];
      case "admin":
        return [
          { label: "Overview",    icon: LayoutDashboard, key: "overview",     path: "/admin" },
          { label: "Users",       icon: Users,           key: "users",        path: "/admin/users" },
          { label: "Courses",     icon: BookOpen,        key: "courses",      path: "/admin/courses" },
          { label: "Reports",     icon: BarChart3,       key: "reports",      path: "/admin/reports" },
          { label: "Permissions", icon: Shield,          key: "permissions",   path: "/admin/permissions" },
          { label: "Profile",     icon: UserCircle,      key: "profile",    path: "/admin/profile" },
          lostFoundItem,
        ];
    }
  })();

  const { pathname } = useLocation();
  const navigate     = useNavigate();

  const active =
    items.find((i) => pathname === i.path || pathname.startsWith(i.path + "/"))
      ?.key ?? items[0].key;

  const [mobileOpen, setMobileOpen] = useState(false);

  const initials = userName
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden">
      <div className="pointer-events-none absolute -top-40 -left-40 h-[28rem] w-[28rem] rounded-full bg-brand/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 -right-40 h-[28rem] w-[28rem] rounded-full bg-accent-violet/20 blur-3xl" />

      <div className="relative flex min-h-screen">

        {/* DESKTOP SIDEBAR */}
        <aside className="hidden lg:flex lg:w-72 lg:flex-col lg:border-r lg:border-border/60 lg:bg-surface-elevated/70 lg:backdrop-blur-xl">
          <SidebarInner
            role={role}
            items={items}
            active={active}
            userName={userName}
            userEmail={userEmail}
            initials={initials}
            onLogout={handleLogout}
          />
        </aside>

        {/* MOBILE SIDEBAR */}
        <AnimatePresence>
          {mobileOpen && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setMobileOpen(false)}
                className="fixed inset-0 z-40 bg-foreground/40 backdrop-blur-sm lg:hidden"
              />
              <motion.aside
                initial={{ x: -320 }}
                animate={{ x: 0 }}
                exit={{ x: -320 }}
                transition={{ type: "spring", damping: 24, stiffness: 240 }}
                className="fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-border/60 bg-surface-elevated lg:hidden"
              >
                <SidebarInner
                  role={role}
                  items={items}
                  active={active}
                  userName={userName}
                  userEmail={userEmail}
                  initials={initials}
                  onClose={() => setMobileOpen(false)}
                  onLogout={handleLogout}
                />
              </motion.aside>
            </>
          )}
        </AnimatePresence>

        {/* MAIN CONTENT */}
        <div className="flex min-w-0 flex-1 flex-col">

          {/* HEADER */}
          <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border/60 bg-surface-elevated/70 px-4 backdrop-blur-xl sm:px-6">
            <button
              onClick={() => setMobileOpen(true)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-input/40 text-foreground transition hover:border-brand/40 hover:bg-input lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* SEARCH */}
            <div className="relative hidden flex-1 max-w-md sm:block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search…"
                className="w-full rounded-xl border border-border bg-input/60 py-2.5 pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-all focus:border-brand focus:bg-input focus:ring-4 focus:ring-brand/20"
              />
            </div>

            {/* RIGHT SECTION */}
            <div className="ml-auto flex items-center gap-2">
              <button className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-input/40 text-foreground transition hover:border-brand/40 hover:bg-input">
                <Bell className="h-4 w-4" />
                <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-accent-violet" />
              </button>

              <div className="hidden items-center gap-3 rounded-xl border border-border bg-input/40 px-3 py-1.5 sm:flex">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-brand to-accent-violet text-xs font-semibold text-brand-foreground">
                  {initials}
                </div>
                <div className="text-left leading-tight">
                  <div className="text-sm font-medium text-foreground">{userName}</div>
                  <div className="text-[11px] text-muted-foreground">{ROLE_LABEL[role]}</div>
                </div>
              </div>
            </div>
          </header>

          {/* PAGE CONTENT */}
          <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
            <motion.div
              key={active}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
            >
              <Outlet />  

            </motion.div>
          </main>

        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// SIDEBAR COMPONENT
// ─────────────────────────────────────────────

function SidebarInner({
  role, items, active, userName, userEmail, initials, onClose, onLogout,
}: {
  role: Role;
  items: NavItem[];
  active: string;
  userName: string;
  userEmail: string;
  initials: string;
  onClose?: () => void;
  onLogout?: () => void;
}) {
  return (
    <div className="flex h-full flex-col">

      {/* LOGO */}
      <div className="flex items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand to-accent-violet shadow-lg shadow-brand/30">
            <GraduationCap className="h-5 w-5 text-brand-foreground" />
          </div>
          <div className="leading-tight">
            <div className="text-sm font-semibold text-foreground">AcadeOne</div>
            <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
              <Sparkles className="h-3 w-3" /> {ROLE_LABEL[role]} Suite
            </div>
          </div>
        </div>

        {onClose && (
          <button
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-input hover:text-foreground"
            aria-label="Close menu"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* NAVIGATION */}
      <nav className="flex-1 space-y-1 px-3">
        {items.map((item) => {
          const isActive = item.key === active;
          const Icon = item.icon;
          return (
            <Link
              key={item.key}
              to={item.path}
              className={`group relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                isActive
                  ? "bg-linear-to-r from-brand/15 to-accent-violet/10 text-foreground"
                  : "text-muted-foreground hover:bg-input/60 hover:text-foreground"
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="active-pill"
                  className="absolute left-0 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-gradient-to-b from-brand to-accent-violet"
                />
              )}
              <Icon className={`h-4 w-4 transition-colors ${isActive ? "text-brand" : "text-muted-foreground group-hover:text-foreground"}`} />
              <span className="flex-1 text-left">{item.label}</span>
              {isActive && <ChevronRight className="h-3.5 w-3.5 text-brand" />}
            </Link>
          );
        })}
      </nav>

      {/* USER CARD */}
      <div className="m-3 rounded-2xl border border-border/60 bg-input/40 p-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand to-accent-violet text-sm font-semibold text-brand-foreground">
            {initials}
          </div>
          <div className="min-w-0 flex-1 leading-tight">
            <div className="truncate text-sm font-medium text-foreground">{userName}</div>
            <div className="truncate text-[11px] text-muted-foreground">{userEmail}</div>
          </div>
          <button
            onClick={onLogout}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-background hover:text-foreground"
            aria-label="Sign out"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>

    </div>
  );
}

export default DashboardLayout;