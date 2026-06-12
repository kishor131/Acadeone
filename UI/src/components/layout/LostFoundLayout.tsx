import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";;
import {
  GraduationCap,
  LayoutDashboard,
  Search,
  Bell,
  LogOut,
  Menu,
  X,
  UserCircle,
  Package,
  ClipboardList,
  ShieldCheck,
  Sparkles,
  PackageSearch,
  ChevronRight,
  PackageCheck,
} from "lucide-react";
import { useAuth } from '../../context/useAuth';
// Mock auth (kept compatible with original logic shape)

// ─────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────

type Role = "student" | "teacher" | "admin";

const ROLE_LABEL: Record<Role, string> = {
  student: "Student",
  teacher: "Teacher",
  admin: "Administrator",
};

type NavItem = {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  key: string;
  path: string;
};

// ─────────────────────────────────────────────
// LOST & FOUND NAVIGATION
// ─────────────────────────────────────────────

const LOST_FOUND_NAV: Record<Role, NavItem[]> = {
  student: [
    { label: "Dashboard", icon: LayoutDashboard, key: "dashboard", path: "" },
    { label: "Report Lost Item", icon: PackageSearch, key: "report-lost", path: "report-lost" },
    { label: "Report Found Item", icon: PackageCheck, key: "report-found", path: "report-found" },
    { label: "Matches", icon: ClipboardList, key: "matches", path: "matches" },
    { label: "My Reports", icon: Package, key: "my-reports", path: "my-reports" },
  ],
  teacher: [
    { label: "Dashboard", icon: LayoutDashboard, key: "dashboard", path: "" },
    { label: "Report Lost Item", icon: PackageSearch, key: "report-lost", path: "report-lost" },
    { label: "Report Found Item", icon: PackageCheck, key: "report-found", path: "report-found" },
    { label: "Matches", icon: ClipboardList, key: "matches", path: "matches" },
    { label: "My Reports", icon: Package, key: "my-reports", path: "my-reports" },
  ],
  admin: [
    { label: "Dashboard", icon: LayoutDashboard, key: "dashboard", path: "dashboard/admin" },
    { label: "Manage Items", icon: Package, key: "manage-items", path: "manage-items" },
    { label: "Manage Users", icon: UserCircle, key: "manage-users", path: "manage-users" },
    { label: "View Claims", icon: ShieldCheck, key: "view-claims", path: "view-claims" },
  ],
};

// ─────────────────────────────────────────────
// MAIN LAYOUT
// ─────────────────────────────────────────────

type Props = { basePath?: string };

function LostFoundLayout({ basePath }: Props = {}) {
  const { user, logout } = useAuth();

  const role = (user?.role?.toLowerCase() ?? "student") as Role;
  const userName = user?.name ?? "User";
  const userEmail = user?.email ?? "";

  const base = basePath ?? `/lost-and-found`;
  const rawItems = LOST_FOUND_NAV[role];

  const items = rawItems.map((item) => ({
    ...item,
    path: item.path === "" ? base : `${base}/${item.path}`,
  }));

  const { pathname } = useLocation();
  const navigate = useNavigate();

  const active =
    items.find((i) => pathname === i.path || pathname.startsWith(i.path + "/"))
      ?.key ?? items[0]?.key;

  const [mobileOpen, setMobileOpen] = useState(false);

  const initials = (userName ?? "")
    .split(" ")
    .filter(Boolean)
    .map((n: string) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const handleLogout = () => {
    logout();
    navigate( "/" );
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-background">
      {/* BACKGROUND BLOBS */}
      <div className="pointer-events-none absolute -top-40 -left-40 h-[28rem] w-[28rem] rounded-full bg-brand/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 -right-40 h-[28rem] w-[28rem] rounded-full bg-accent-violet/20 blur-3xl" />

      <div className="relative flex min-h-screen">
        {/* DESKTOP SIDEBAR */}
        <aside className="hidden lg:flex lg:w-72 lg:flex-col lg:border-r lg:border-border/60 lg:bg-card/70 lg:backdrop-blur-xl">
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
                className="fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-border/60 bg-card lg:hidden"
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
          <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border/60 bg-card/70 px-4 backdrop-blur-xl sm:px-6">
            <button
              onClick={() => setMobileOpen(true)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-input/40 text-foreground transition hover:border-brand/40 hover:bg-input lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* SEARCH */}
            <div className="relative hidden max-w-md flex-1 sm:block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search lost & found..."
                className="w-full rounded-xl border border-border bg-input/60 py-2.5 pl-10 pr-4 text-sm text-foreground placeholder:text-muted-foreground outline-none transition-all focus:border-brand focus:bg-input focus:ring-4 focus:ring-brand/20"
              />
            </div>

            {/* RIGHT SECTION */}
            <div className="ml-auto flex items-center gap-2">
              <button
                className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-input/40 text-foreground transition hover:border-brand/40 hover:bg-input"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-gradient-to-br from-brand to-accent-violet ring-2 ring-card" />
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
  items,
  active,
  userName,
  userEmail,
  initials,
  onClose,
  onLogout,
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
            <div className="font-serif text-base font-semibold text-foreground">AcadeOne</div>
            <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
              <Sparkles className="h-3 w-3" />
              Lost & Found Suite
            </div>
          </div>
        </div>

        {onClose && (
          <button
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-muted-foreground transition hover:text-foreground"
            aria-label="Close menu"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* NAV */}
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
                  ? "bg-gradient-to-r from-brand/15 to-accent-violet/10 text-foreground shadow-sm ring-1 ring-brand/20"
                  : "text-muted-foreground hover:bg-input/60 hover:text-foreground"
              }`}
            >
              {isActive && (
                <span className="absolute left-0 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-gradient-to-b from-brand to-accent-violet" />
              )}
              <Icon
                className={`h-4 w-4 transition-colors ${
                  isActive
                    ? "text-brand"
                    : "text-muted-foreground group-hover:text-foreground"
                }`}
              />
              <span className="flex-1 text-left">{item.label}</span>
              {isActive && <ChevronRight className="h-3.5 w-3.5 text-brand" />}
            </Link>
          );
        })}
      </nav>

      {/* USER + LOGOUT */}
      <div className="m-3 space-y-2 rounded-2xl border border-border bg-card/60 p-3 backdrop-blur">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-brand to-accent-violet text-sm font-semibold text-brand-foreground shadow-md shadow-brand/30">
            {initials}
          </div>
          <div className="min-w-0 flex-1 leading-tight">
            <div className="truncate text-sm font-medium text-foreground">{userName}</div>
            <div className="truncate text-[11px] text-muted-foreground">{userEmail}</div>
          </div>
        </div>
        <button
          onClick={onLogout}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-input/40 px-3 py-2 text-xs font-medium text-muted-foreground transition hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
        >
          <LogOut className="h-3.5 w-3.5" />
          Logout
        </button>
      </div>
    </div>
  );
}

export default LostFoundLayout;
