import { NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  UsersRound,
  GraduationCap,
  UserRound,
  FolderOpen,
  ClipboardList,
  AlertTriangle,
  History,
  ChartNoAxesColumn,
  Search,
  LogOut,
  Settings,
  UserCheck,
  ChevronLeft,
  ChevronRight,
  X,
} from "lucide-react";

import { useAuth } from "../../context/AuthContext";
import kietLogo from "../../assets/logo.png";
import formatStatusLabel from "../../utils/formatLabel";

const navigation = {
  ADMIN: [
    { name: "Dashboard", path: "/admin/dashboard", icon: LayoutDashboard },
    { name: "Student Management", path: "/admin/students", icon: Users },
    { name: "Faculty Management", path: "/admin/faculty", icon: GraduationCap },
    { name: "Team Management", path: "/admin/teams", icon: UsersRound },
    { name: "Alumni Management", path: "/admin/alumni", icon: UserRound },
    { name: "Project Ideas", path: "/admin/projects", icon: FolderOpen },
    {
      name: "Assign Project",
      path: "/admin/assignments",
      icon: UserCheck,
    },
    {
      name: "Project Allocations",
      path: "/admin/allocations",
      icon: ClipboardList,
    },
    { name: "Student Concerns", path: "/admin/concerns", icon: AlertTriangle },
    { name: "Reports", path: "/admin/reports", icon: ChartNoAxesColumn },
    { name: "System Settings", path: "/admin/settings", icon: Settings },
  ],

  FACULTY: [
    { name: "Dashboard", path: "/faculty/dashboard", icon: LayoutDashboard },
    { name: "Project Ideas", path: "/faculty/projects", icon: FolderOpen },
    {
      name: "Project Assignment",
      path: "/faculty/assignments",
      icon: ClipboardList,
    },
    {
      name: "Student Concerns",
      path: "/faculty/concerns",
      icon: AlertTriangle,
    },
    {
      name: "Project Allocation History",
      path: "/faculty/history",
      icon: History,
    },
    { name: "Reports", path: "/faculty/reports", icon: ChartNoAxesColumn },
  ],

  STUDENT: [
    { name: "Dashboard", path: "/student/dashboard", icon: LayoutDashboard },
    { name: "Browse Projects", path: "/student/projects", icon: Search },
    { name: "Raise Concern", path: "/student/concerns", icon: AlertTriangle },
    { name: "Profile", path: "/student/profile", icon: UserRound },
  ],
};

const roleLabels = {
  ADMIN: "Admin",
  FACULTY: "Faculty",
  STUDENT: "Student",
};

function Sidebar({
  mobileOpen = false,
  onCloseMobile,
  collapsed = false,
  onToggleCollapse,
}) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  if (!user) return null;

  const menuItems = navigation[user.role] || [];
  const roleLabel = roleLabels[user.role] || formatStatusLabel(user.role);
  const showRoleSubtext =
    user.name &&
    roleLabel &&
    user.name.trim().toLowerCase() !== roleLabel.trim().toLowerCase();

  const initials = user.name
    ?.split(" ")
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const handleLogout = async () => {
    try {
      await logout();
      navigate("/", { replace: true });
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-[1px] lg:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex h-screen flex-col border-r border-slate-200 bg-white transition-all duration-200 lg:static lg:z-auto ${
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        } ${collapsed ? "w-[260px] lg:w-[76px]" : "w-[260px]"}`}
      >
        {/* Project Allocation System Branding */}
        <div
          className={`flex h-16 shrink-0 items-center justify-between border-b border-slate-200 ${
            collapsed ? "px-4 lg:justify-center lg:px-2" : "px-4"
          }`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src={kietLogo}
              alt="KIET University"
              className="h-11 w-11 shrink-0 object-contain"
            />

            {!collapsed && (
              <div className="min-w-0">
                <h1 className="text-[14px] font-bold leading-tight tracking-tight text-[#23418F]">
                  Project Allocation System
                </h1>
                <p className="text-[11px] text-slate-500">Department Portal</p>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:hidden"
          >
            <X size={18} />
          </button>

          {!collapsed && (
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
              className="hidden rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 lg:inline-flex"
            >
              <ChevronLeft size={17} />
            </button>
          )}
        </div>

        {collapsed && (
          <div className="hidden justify-center border-b border-slate-100 py-2 lg:flex">
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Expand sidebar"
              aria-label="Expand sidebar"
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            >
              <ChevronRight size={17} />
            </button>
          </div>
        )}

        {/* Navigation */}
        <nav className="flex-1 space-y-0.5 overflow-y-auto px-2.5 py-3">
          {menuItems.map((item) => {
            const Icon = item.icon;

            return (
              <NavLink
                key={item.path}
                to={item.path}
                title={collapsed ? item.name : undefined}
                onClick={onCloseMobile}
                className={({ isActive }) =>
                  `relative flex items-center rounded-lg text-[13px] font-medium transition-colors ${
                    collapsed
                      ? "justify-center px-2 py-2.5"
                      : "gap-3 px-3.5 py-2.5"
                  } ${
                    isActive
                      ? "bg-[#EDF3FF] text-[#23418F]"
                      : "text-slate-600 hover:bg-slate-50 hover:text-[#23418F]"
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <span className="absolute left-0 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-[#23418F]" />
                    )}

                    <Icon width={18} height={18} strokeWidth={1.8} className="shrink-0" />
                    {!collapsed && <span className="truncate">{item.name}</span>}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Minimal Footer: User beside Logout */}
        <div
          className={`shrink-0 border-t border-slate-200 px-3 py-3 ${
            collapsed
              ? "flex flex-col items-center gap-2"
              : "flex items-center justify-between gap-2"
          }`}
        >
          <div
            className="flex min-w-0 items-center gap-2.5"
            title={`${user.name} (${roleLabel})`}
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#23418F] text-xs font-semibold text-white">
              {initials || "U"}
            </div>

            {!collapsed && (
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-slate-800">
                  {user.name}
                </p>
                {showRoleSubtext && (
                  <p className="truncate text-[10px] text-slate-500">
                    {roleLabel}
                  </p>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            aria-label="Sign out"
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg text-xs font-medium text-slate-600 transition-colors hover:bg-red-50 hover:text-red-600 ${
              collapsed ? "p-2" : "px-2.5 py-1.5"
            }`}
          >
            <LogOut size={16} />
            {!collapsed && <span>Sign out</span>}
          </button>
        </div>
      </aside>
    </>
  );
}

export default Sidebar;
