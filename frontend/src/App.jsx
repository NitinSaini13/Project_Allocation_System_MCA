import { BrowserRouter, Routes, Route } from "react-router-dom";

import Login from "./pages/Login";
import ResetPassword from "./pages/ResetPassword";
import ForgotPassword from "./pages/ForgotPassword";

import ProtectedRoute from "./components/ProtectedRoute";
import DashboardLayout from "./components/dashboard/DashboardLayout";

import AdminDashboard from "./pages/dashboards/AdminDashboard";
import FacultyDashboard from "./pages/dashboards/FacultyDashboard";
import StudentDashboard from "./pages/dashboards/StudentDashboard";

import FacultyProjectAssignment from "./pages/allocations/FacultyProjectAssignment";
import AllocationLedger from "./pages/allocations/AllocationLedger";

import ProjectManagement from "./pages/project-ideas/ProjectManagement";
import StudentMarketplace from "./pages/project-ideas/StudentMarketplace";
import ProjectDetails from "./pages/project-ideas/ProjectDetails";

import StudentConcerns from "./pages/student/concerns/StudentConcerns";
import FacultyConcerns from "./pages/faculty/concerns/FacultyConcerns";

import { AuthProvider } from "./context/AuthContext";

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

                    {/* Admin Routes */}
                    <Route element={<ProtectedRoute allowedRoles={["ADMIN"]} />}>
                        <Route element={<DashboardLayout />}>
                            <Route
                                path="/admin/dashboard"
                                element={<AdminDashboard />}
                            />

                            {/* Person 4 - Allocation */}
                            <Route
                                path="/admin/allocations"
                                element={<AllocationLedger />}
                            />

                            {/* Person 3 - Project Ideas */}
                            <Route
                                path="/admin/projects"
                                element={<ProjectManagement role="ADMIN" />}
                            />

                            <Route
                                path="/admin/projects/:id"
                                element={<ProjectDetails />}
                            />
                        </Route>
                    </Route>

                    {/* Faculty Routes */}
                    <Route element={<ProtectedRoute allowedRoles={["FACULTY"]} />}>
                        <Route element={<DashboardLayout />}>
                            <Route
                                path="/faculty/dashboard"
                                element={<FacultyDashboard />}
                            />

                            {/* Person 4 - Allocation */}
                            <Route
                                path="/faculty/assignments"
                                element={<FacultyProjectAssignment />}
                            />

                            <Route
                                path="/faculty/history"
                                element={<AllocationLedger />}
                            />

                            {/* Person 3 - Project Ideas */}
                            <Route
                                path="/faculty/projects"
                                element={<ProjectManagement role="FACULTY" />}
                            />

                            <Route
                                path="/faculty/projects/:id"
                                element={<ProjectDetails />}
                            />

                            {/* Person 5 - Student Concerns & Reassignment */}
                            <Route
                                path="/faculty/concerns"
                                element={<FacultyConcerns />}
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

                            {/* Person 3 - Student Marketplace */}
                            <Route
                                path="/student/projects"
                                element={<StudentMarketplace />}
                            />

                            <Route
                                path="/student/projects/:id"
                                element={<ProjectDetails />}
                            />

                            {/* Person 5 - Raise a Concern */}
                            <Route
                                path="/student/concerns"
                                element={<StudentConcerns />}
                            />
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