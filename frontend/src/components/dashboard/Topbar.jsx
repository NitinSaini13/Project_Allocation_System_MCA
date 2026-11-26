import { Bell, ChevronRight } from "lucide-react";
import { useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

const pageTitles = {
  "/admin/dashboard": "Dashboard",
  "/faculty/dashboard": "Dashboard",
  "/student/dashboard": "Dashboard",

  "/admin/students": "Student Management",
  "/admin/faculty": "Faculty Management",
  "/admin/alumni": "Alumni Management",
  "/admin/projects": "Project Ideas",
  "/admin/allocations": "Project Allocations",
  "/admin/invitations": "Email Invitations",
  "/admin/reports": "Reports",

  "/faculty/projects": "Project Ideas",
  "/faculty/assignments": "Project Assignment",
  "/faculty/concerns": "Student Concerns",
  "/faculty/history": "Project Allocation History",
  "/faculty/reports": "Reports",

  "/student/projects": "Browse Projects",
  "/student/concerns": "Raise Concern",
  "/student/profile": "Profile",
};

const roleLabels = {
  ADMIN: "Admin",
  FACULTY: "Faculty",
  STUDENT: "Student",
};

function Topbar() {
  const { user } = useAuth();
  const location = useLocation();

  const currentPage = pageTitles[location.pathname] || "Dashboard";

  const initials = user?.name
    ?.split(" ")
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="flex h-[90px] shrink-0 items-center justify-between border-b border-slate-200 bg-white px-6 md:px-10">
      {/* Breadcrumb */}
      <div className="flex items-center gap-3 text-sm md:text-sm">
        <span className="text-slate-400">ProjectHub</span>

        <span className="text-slate-300">/</span>

        <span className="font-semibold text-slate-800">{currentPage}</span>
      </div>

      {/* Right Section */}
      <div className="flex items-center gap-5 md:gap-7">
        {/* Notification */}
        <button
          type="button"
          aria-label="Notifications"
          className="relative rounded-full p-2 text-slate-600 transition hover:bg-slate-100"
        >
          <Bell size={23} strokeWidth={1.8} />

          <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-red-500" />
        </button>

        <div className="h-12 w-px bg-slate-200" />

        {/* User Profile */}
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#E8EEFC] text-sm font-semibold text-[#23418F]">
            {initials || "U"}
          </div>

          <div className="hidden min-w-0 sm:block">
            <p className="max-w-[170px] truncate text-sm font-semibold text-slate-900">
              {user?.name || "User"}
            </p>
            <p className="text-xs text-slate-500">
              {roleLabels[user?.role] || user?.role}
            </p>
          </div>

          <ChevronRight size={20} className="text-slate-700" />
        </div>
      </div>
    </header>
  );
}

export default Topbar;
