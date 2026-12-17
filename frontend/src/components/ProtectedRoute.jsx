
import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { getDashboardPathByRole } from "../utils/roleRoutes";

function ProtectedRoute({ allowedRoles, requirePasswordChangeOnly = false }) {
    const { user, loading } = useAuth();

    if (loading) {
        return <div className="p-6 text-center">Checking session...</div>;
    }

    if (!user) {
        return <Navigate to="/" replace />;
    }

    const pendingPasswordChange =
        Boolean(user.mustChangePassword) ||
        user.accountStatus === "PENDING_ACTIVATION";

    if (requirePasswordChangeOnly) {
        if (!pendingPasswordChange) {
            return (
                <Navigate
                    to={getDashboardPathByRole(user.role) || "/"}
                    replace
                />
            );
        }
        return <Outlet />;
    }

    if (pendingPasswordChange) {
        return <Navigate to="/change-password" replace />;
    }

    if (allowedRoles && !allowedRoles.includes(user.role)) {
        return <Navigate to="/unauthorized" replace />;
    }

    return <Outlet />;
}

export default ProtectedRoute;
