import { useEffect, useRef, useState } from "react";
import { Bell, CheckCheck, ChevronRight, Megaphone, Trash2 } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import {
  deleteNotificationById,
  getMyNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
} from "../../services/notificationService";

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
  "/admin/settings": "System Settings",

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

function formatRelativeTime(dateInput) {
  if (!dateInput) return "";
  const diffMs = Date.now() - new Date(dateInput).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function Topbar() {
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [openNotifications, setOpenNotifications] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loadingNotifications, setLoadingNotifications] = useState(false);
  const dropdownRef = useRef(null);

  const currentPage = pageTitles[location.pathname] || "Dashboard";

  const loadNotifications = async () => {
    if (!user) return;
    try {
      setLoadingNotifications(true);
      const data = await getMyNotifications({ limit: 15 });
      setNotifications(data.notifications || []);
      setUnreadCount(Number(data.unreadCount || 0));
    } catch (error) {
      console.error("Failed to fetch notifications:", error);
    } finally {
      setLoadingNotifications(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, [user?.id]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setOpenNotifications(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleToggleDropdown = () => {
    const nextState = !openNotifications;
    setOpenNotifications(nextState);
    if (nextState) {
      loadNotifications();
    }
  };

  const handleMarkRead = async (notif) => {
    if (notif.is_read) return;
    try {
      await markNotificationAsRead(notif.id);
      setNotifications((prev) =>
        prev.map((item) =>
          item.id === notif.id ? { ...item, is_read: true } : item
        )
      );
      setUnreadCount((prev) => Math.max(prev - 1, 0));
    } catch (error) {
      console.error("Failed to mark notification read:", error);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllNotificationsAsRead();
      setNotifications((prev) => prev.map((item) => ({ ...item, is_read: true })));
      setUnreadCount(0);
    } catch (error) {
      console.error("Failed to mark all notifications read:", error);
    }
  };

  const handleDeleteNotification = async (e, id, wasUnread) => {
    e.stopPropagation();
    try {
      await deleteNotificationById(id);
      setNotifications((prev) => prev.filter((item) => item.id !== id));
      if (wasUnread) {
        setUnreadCount((prev) => Math.max(prev - 1, 0));
      }
    } catch (error) {
      console.error("Failed to delete notification:", error);
    }
  };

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
        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            aria-label="Notifications"
            onClick={handleToggleDropdown}
            className="relative rounded-full p-2 text-slate-600 transition hover:bg-slate-100"
          >
            <Bell size={23} strokeWidth={1.8} />

            {unreadCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-[20px] items-center justify-center rounded-full border-2 border-white bg-red-500 px-1 text-[10px] font-bold text-white">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </button>

          {openNotifications && (
            <div className="absolute right-0 z-50 mt-3 w-80 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl sm:w-96">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Notifications
                  </h3>
                  <p className="text-xs text-slate-500">
                    {unreadCount} unread
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-[#23418F] hover:bg-[#EDF3FF]"
                    >
                      <CheckCheck size={14} />
                      Mark all read
                    </button>
                  )}

                  {user?.role === "ADMIN" && (
                    <button
                      type="button"
                      onClick={() => {
                        setOpenNotifications(false);
                        navigate("/admin/settings");
                      }}
                      title="Broadcast Notification"
                      className="inline-flex items-center gap-1 rounded-lg bg-[#EDF3FF] px-2 py-1 text-xs font-medium text-[#23418F] hover:bg-blue-100"
                    >
                      <Megaphone size={13} />
                      Broadcast
                    </button>
                  )}
                </div>
              </div>

              <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
                {loadingNotifications && notifications.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">
                    Loading notifications...
                  </div>
                ) : notifications.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-500">
                    You have no notifications yet.
                  </div>
                ) : (
                  notifications.map((notif) => (
                    <div
                      key={notif.id}
                      onClick={() => handleMarkRead(notif)}
                      className={`group flex cursor-pointer items-start justify-between gap-3 px-4 py-3 transition hover:bg-slate-50 ${
                        !notif.is_read ? "bg-[#F7F9FE]" : "bg-white"
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          {!notif.is_read && (
                            <span className="h-2 w-2 shrink-0 rounded-full bg-[#23418F]" />
                          )}
                          <p className="truncate text-xs font-semibold text-slate-900">
                            {notif.title}
                          </p>
                        </div>
                        <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                          {notif.message}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-400">
                          {formatRelativeTime(notif.created_at)}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={(e) =>
                          handleDeleteNotification(e, notif.id, !notif.is_read)
                        }
                        aria-label="Delete notification"
                        className="rounded p-1 text-slate-400 opacity-0 transition hover:bg-red-50 hover:text-red-600 group-hover:opacity-100"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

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
