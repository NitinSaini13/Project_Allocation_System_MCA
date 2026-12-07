
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Login from "./pages/Login";
import ResetPassword from "./pages/ResetPassword";
import ProtectedRoute from "./components/ProtectedRoute";
import DashboardLayout from "./components/dashboard/DashboardLayout";
import AdminDashboard from "./pages/dashboards/AdminDashboard";
import FacultyDashboard from "./pages/dashboards/FacultyDashboard"
import StudentDashboard from "./pages/dashboards/StudentDashboard";
import FacultyProjectAssignment from "./pages/allocations/FacultyProjectAssignment";
import AllocationLedger from "./pages/allocations/AllocationLedger";
import { AuthProvider } from "./context/AuthContext";
import ForgotPassword from "./pages/ForgotPassword";
import DirectoryManagement from "./pages/directory/DirectoryManagement";
import StudentProfile from "./pages/directory/StudentProfile";
import TeamManagement from "./pages/directory/TeamManagement";
import ProjectManagement from "./pages/project-ideas/ProjectManagement";
import StudentMarketplace from "./pages/project-ideas/StudentMarketplace";
import ProjectDetails from "./pages/project-ideas/ProjectDetails";
import StudentConcerns from "./pages/student/concerns/StudentConcerns";
import FacultyConcerns from "./pages/faculty/concerns/FacultyConcerns";
import AlumniDashboard from "./components/alumni/AlumniDashboard";
import AlumniDirectory from "./components/alumni/AlumniDirectory";
import AlumniInvitations from "./pages/alumni/AlumniInvitations";
import AlumniInvitationPage from "./pages/alumni/AlumniInvitationPage";
import ReportsAnalytics from "./pages/admin/ReportsAnalytics";
import SystemSettings from "./pages/admin/SystemSettings";

import "./App.css";

function App() {
    return (
        <BrowserRouter>
            <AuthProvider>
                <Routes>

                    {/* Public Routes */}
                    <Route path="/" element={<Login />} />
                    <Route path="/reset-password" element={<ResetPassword />} />
                    <Route path="/forgot-password" element={<ForgotPassword />} />
                    <Route path="/alumni/invitation" element={<AlumniInvitationPage />} />

                    {/* Admin Routes */}
                    <Route element={<ProtectedRoute allowedRoles={["ADMIN"]} />}>
                        <Route element={<DashboardLayout />}>
                            <Route
                                path="/admin/dashboard"
                                element={<AdminDashboard />}
                            />
                            <Route
                                path="/admin/allocations"
                                element={<AllocationLedger />}
                            />
                            <Route path="/admin/students" element={<DirectoryManagement key="STUDENT" role="STUDENT" />} />
                            <Route path="/admin/faculty" element={<DirectoryManagement key="FACULTY" role="FACULTY" />} />
                            <Route path="/admin/teams" element={<TeamManagement />} />
                            <Route path="/admin/assignments" element={<FacultyProjectAssignment />} />

                            {/* Person 3 - Project Ideas */}
                            <Route path="/admin/projects" element={<ProjectManagement role="ADMIN" />} />
                            <Route path="/admin/projects/:id" element={<ProjectDetails />} />

                            {/* Person 5 - Student Concerns */}
                            <Route path="/admin/concerns" element={<FacultyConcerns />} />

                            {/* Person 6 - Alumni Portal & Invitations */}
                            <Route path="/admin/alumni" element={<AlumniDashboard />} />
                            <Route path="/admin/alumni/directory" element={<AlumniDirectory />} />
                            <Route path="/admin/invitations" element={<AlumniInvitations />} />

                            {/* Person 7 - Administration, Analytics & Notifications */}
                            <Route path="/admin/reports" element={<ReportsAnalytics />} />
                            <Route path="/admin/settings" element={<SystemSettings />} />
                        </Route>
                    </Route>

                    {/* Faculty Routes */}
                    <Route element={<ProtectedRoute allowedRoles={["FACULTY"]} />}>
                        <Route element={<DashboardLayout />}>
                            <Route
                                path="/faculty/dashboard"
                                element={<FacultyDashboard />}
                            />
                            <Route path="/faculty/projects" element={<ProjectManagement role="FACULTY" />} />
                            <Route path="/faculty/projects/:id" element={<ProjectDetails />} />
                            <Route
                                path="/faculty/assignments"
                                element={<FacultyProjectAssignment />}
                            />
                            <Route path="/faculty/concerns" element={<FacultyConcerns />} />
                            <Route
                                path="/faculty/history"
                                element={<AllocationLedger />}
                            />

                            {/* Person 7 - Faculty Reports */}
                            <Route
                                path="/faculty/reports"
                                element={<ReportsAnalytics />}
                            />
                        </Route>
                    </Route>

                    {/* Student Routes */}
                    <Route element={<ProtectedRoute allowedRoles={["STUDENT"]} />}>
                        <Route element={<DashboardLayout />}>
                            <Route
                                path="/student/dashboard"
                                element={<StudentDashboard />}
                            />
                            <Route path="/student/projects" element={<StudentMarketplace />} />
                            <Route path="/student/projects/:id" element={<ProjectDetails />} />
                            <Route path="/student/concerns" element={<StudentConcerns />} />
                            <Route path="/student/profile" element={<StudentProfile />} />
                        </Route>
                    </Route>

                    {/* Unauthorized */}
                    <Route
                        path="/unauthorized"
                        element={<h1>403 - Access Denied</h1>}
                    />

                </Routes>
            </AuthProvider>
        </BrowserRouter>
    );
}

export default App;
