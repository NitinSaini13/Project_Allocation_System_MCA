const ROLE_DASHBOARD_MAP = {
  ADMIN: "/admin/dashboard",
  FACULTY: "/faculty/dashboard",
  STUDENT: "/student/dashboard",
};

export const getDashboardPathByRole = (role) =>
  ROLE_DASHBOARD_MAP[String(role || "").toUpperCase()] || null;

export default getDashboardPathByRole;
