import { NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  UserRound,
  FolderOpen,
  ClipboardList,
  AlertTriangle,
  History,
  ChartNoAxesColumn,
  Mail,
  Search,
  LogOut,
  Settings,
} from "lucide-react";

import { useAuth } from "../../context/AuthContext";
import kietLogo from "../../assets/logo.png";

const navigation = {
  ADMIN: [
    { name: "Dashboard", path: "/admin/dashboard", icon: LayoutDashboard },
    { name: "Student Management", path: "/admin/students", icon: Users },
    { name: "Faculty Management", path: "/admin/faculty", icon: GraduationCap },
    { name: "Alumni Management", path: "/admin/alumni", icon: UserRound },
    { name: "Project Ideas", path: "/admin/projects", icon: FolderOpen },
    {
      name: "Project Allocations",
      path: "/admin/allocations",
      icon: ClipboardList,
    },
    { name: "Email Invitations", path: "/admin/invitations", icon: Mail },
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

function Sidebar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  if (!user) return null;

  const menuItems = navigation[user.role] || [];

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
    <aside className="flex h-screen w-[270px] shrink-0 flex-col border-r border-slate-200 bg-white">
      {/* ProjectHub Branding */}
      <div className="flex h-[105px] items-center gap-3 border-b border-slate-200 px-5">
        <img
          src={kietLogo}
          alt="KIET University"
          className="h-16 w-16 object-contain"
        />

        <div>
          <h1 className="text-lg font-bold tracking-tight text-[#23418F]">
            ProjectHub
          </h1>

          <p className="text-[11px] text-slate-500">Department Portal</p>
        </div>
      </div>

      {/* User Information */}
      <div className="px-4 py-5">
        <div className="flex items-center gap-3 rounded-xl border border-blue-100 bg-[#F7F9FE] p-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-[#23418F] font-semibold text-white">
            {initials || "U"}
          </div>

          <div className="min-w-0">
            <h2 className="truncate text-[13px] font-semibold text-slate-900">
              {user.name}
            </h2>

            <p className="text-[11px] text-slate-500">
              {roleLabels[user.role] || user.role}
            </p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3">
        {menuItems.map((item) => {
          const Icon = item.icon;

          return (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                `relative flex items-center gap-3 rounded-lg px-4 py-3 text-[13px] font-medium transition-colors ${
                  isActive
                    ? "bg-[#EDF3FF] text-[#23418F]"
                    : "text-slate-600 hover:bg-slate-50 hover:text-[#23418F]"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span className="absolute left-0 top-1/2 h-8 w-1 -translate-y-1/2 rounded-r-full bg-[#23418F]" />
                  )}

                  <Icon width={21} height={16} strokeWidth={1.8} />
                  <span>{item.name}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Logout and Footer */}
      <div className="border-t border-slate-200 px-3 py-5">
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-4 rounded-lg px-4 py-3 text-left font-medium text-slate-600 transition-colors hover:bg-red-50 hover:text-red-600"
        >
          <LogOut size={22} />
          Sign out
        </button>
      </div>
    </aside>
  );
}

export default Sidebar;
