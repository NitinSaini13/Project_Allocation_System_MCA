import { useEffect, useState } from "react";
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
  Lightbulb,
  LogOut,
  Settings,
  UserCheck,
  ChevronLeft,
  ChevronRight,
  ScrollText,
  X,
} from "lucide-react";

import { useAuth } from "../../context/AuthContext";
import kietLogo from "../../assets/logo.png";
import { getInitials, resolveAvatarSrc } from "../../utils/avatar";
import formatStatusLabel from "../../utils/formatLabel";

const navigation = {
  ADMIN: [
    { name: "Dashboard", path: "/admin/dashboard", icon: LayoutDashboard },
    { name: "Student Management", path: "/admin/students", icon: Users },
    { name: "Faculty Management", path: "/admin/faculty", icon: GraduationCap },
    { name: "Team Management", path: "/admin/teams", icon: UsersRound },
    { name: "Courses & Sections", path: "/admin/sections", icon: Settings },
    { name: "Alumni Management", path: "/admin/alumni", icon: UserRound },
    { name: "Project Ideas", path: "/admin/projects", icon: FolderOpen },
    { name: "Assign Project", path: "/admin/assignments", icon: UserCheck },
    { name: "Project Allocations", path: "/admin/allocations", icon: ClipboardList },
    { name: "Student Concerns", path: "/admin/concerns", icon: AlertTriangle },
    { name: "Reports", path: "/admin/reports", icon: ChartNoAxesColumn },
    { name: "Activity Logs", path: "/admin/logs", icon: ScrollText },
    { name: "System Settings", path: "/admin/settings", icon: Settings },
  ],

  FACULTY: [
    { name: "Dashboard", path: "/faculty/dashboard", icon: LayoutDashboard },
    { name: "Class & Teams", path: "/faculty/class", icon: UsersRound },
    { name: "Project Ideas", path: "/faculty/projects", icon: FolderOpen },
    { name: "Project Assignment", path: "/faculty/assignments", icon: ClipboardList },
    { name: "Student Concerns", path: "/faculty/concerns", icon: AlertTriangle },
    { name: "Project Allocation History", path: "/faculty/history", icon: History },
    { name: "Reports", path: "/faculty/reports", icon: ChartNoAxesColumn },
    { name: "Profile", path: "/faculty/profile", icon: UserRound },
  ],

  STUDENT: [
    { name: "Dashboard", path: "/student/dashboard", icon: LayoutDashboard },
    { name: "Team Formation", path: "/student/team", icon: UsersRound },
    { name: "Browse Projects", path: "/student/projects", icon: Search },
    { name: "Submit Project Idea", path: "/student/submit-idea", icon: Lightbulb },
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
  isOpen = false,
  onClose,
  collapsed = false,
  onToggleCollapse,
}) {
  const { user, portalRules, logout } = useAuth();
  const navigate = useNavigate();
  const [failedAvatarUrl, setFailedAvatarUrl] = useState("");

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        onClose?.();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!user) return null;

  const rawMenuItems = navigation[user.role] || [];
  const menuItems =
    user.role === "STUDENT" && portalRules?.allocationMode === "INDIVIDUAL"
      ? rawMenuItems.filter((item) => item.path !== "/student/team")
      : rawMenuItems;
  const roleLabel = roleLabels[user.role] || formatStatusLabel(user.role);
  const avatarSrc = resolveAvatarSrc(user.avatarUrl);
  const showAvatarImg = Boolean(avatarSrc && failedAvatarUrl !== avatarSrc);
  const initials = getInitials(user.name, "U");

  const handleLogout = async () => {
    try {
      await logout();
      onClose?.();
      navigate("/", { replace: true });
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  const renderAvatar = (sizeClass) => (
    <div
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-blue-200 bg-[#E8EEFC] font-semibold text-[#23418F] ${sizeClass}`}
    >
      {showAvatarImg ? (
        <img
          src={avatarSrc}
          alt={user.name || "User"}
          onError={() => setFailedAvatarUrl(avatarSrc)}
          className="h-full w-full object-cover"
        />
      ) : (
        initials
      )}
    </div>
  );

  return (
    <>
      {/* Mobile / Tablet Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-[1px] transition-opacity lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Sidebar navigation"
        className={`fixed inset-y-0 left-0 z-50 flex h-full shrink-0 flex-col border-r border-slate-200 bg-white transition-all duration-200 ease-in-out lg:static lg:translate-x-0 lg:shadow-none ${
          isOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full"
        } ${collapsed ? "w-[232px] lg:w-[76px]" : "w-[232px] max-w-[85vw]"}`}
      >
        {/* Branding */}
        <div
          className={`relative flex h-16 shrink-0 items-center border-b border-slate-200 lg:h-[76px] ${
            collapsed
              ? "justify-start px-3 lg:justify-start lg:px-3"
              : "justify-center px-11"
          }`}
        >
          <img
            src={kietLogo}
            alt="KIET University"
            className={
              collapsed
                ? "h-9 w-auto max-w-[52px] shrink-0 object-contain object-left"
                : "h-11 w-auto max-w-[144px] shrink-0 object-contain"
            }
          />

          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700 lg:hidden"
          >
            <X size={20} />
          </button>

          {!collapsed && onToggleCollapse && (
            <button
              type="button"
              onClick={onToggleCollapse}
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
              className="absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 lg:inline-flex"
            >
              <ChevronLeft size={17} />
            </button>
          )}
        </div>

        {collapsed && onToggleCollapse && (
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
        <nav className="flex-1 space-y-1 overflow-y-auto px-2.5 py-3">
          {menuItems.map((item) => {
            const Icon = item.icon;

            return (
              <NavLink
                key={item.path}
                to={item.path}
                title={collapsed ? item.name : undefined}
                onClick={() => onClose?.()}
                className={({ isActive }) =>
                  `flex items-center rounded-lg text-[13px] font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-200 ${
                    collapsed
                      ? "justify-center px-2 py-2.5"
                      : "gap-2.5 px-3 py-2.5"
                  } ${
                    isActive
                      ? "bg-[#EDF3FF] text-[#23418F]"
                      : "text-slate-600 hover:bg-slate-50 hover:text-[#23418F]"
                  }`
                }
              >
                <Icon width={18} height={18} strokeWidth={1.8} className="shrink-0" />
                {!collapsed && <span className="truncate">{item.name}</span>}
              </NavLink>
            );
          })}
        </nav>

        {/* User Info & Logout Footer */}
        <div className={`shrink-0 border-t border-slate-200 ${collapsed ? "px-2 py-3" : "px-3 py-3"}`}>
          <div
            className={
              collapsed
                ? "flex w-full flex-col items-center gap-2"
                : "flex items-center justify-between gap-2 rounded-xl border border-blue-100 bg-[#F7F9FE] p-2.5"
            }
          >
            {collapsed ? (
              <div
                className="hidden justify-center lg:flex"
                title={`${user.name} (${roleLabel})`}
              >
                {renderAvatar("h-10 w-10 text-xs")}
              </div>
            ) : (
              <div className="flex min-w-0 items-center gap-2.5">
                {renderAvatar("h-10 w-10 text-sm")}

                <div className="min-w-0">
                  <h2 className="truncate text-[13px] font-semibold text-slate-900">
                    {user.name}
                  </h2>
                  <p className="truncate text-[11px] text-slate-500">
                    {roleLabel}
                  </p>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handleLogout}
              title="Sign out"
              aria-label="Sign out"
              className={`flex shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-red-50 hover:text-red-600 ${
                collapsed ? "w-full p-2.5" : "h-9 w-9"
              }`}
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}

export default Sidebar;
