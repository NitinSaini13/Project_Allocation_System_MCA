import api from "./authService";

const USE_MOCK = import.meta.env.VITE_USE_MOCK === "true";

let mockSettings = {
    id: 1,
    department_name: "MCA Department",
    academic_year: "2025-26",
    project_coordinator: "Dr. Rajeev Saxena",
    selection_deadline: "2026-12-31",
    max_team_size: 4,
    allocation_mode: "TEAM",
    allow_student_self_selection: true,
    require_faculty_approval: false
};

let mockTags = [
    { id: 1, tag_type: "DOMAIN", code: "AI_ML", label: "AI & Machine Learning", is_active: true },
    { id: 2, tag_type: "DOMAIN", code: "WEB_CLOUD", label: "Web & Cloud Systems", is_active: true },
    { id: 3, tag_type: "DOMAIN", code: "CYBERSEC", label: "Cybersecurity", is_active: true },
    { id: 4, tag_type: "CATEGORY", code: "RESEARCH", label: "Research & Innovation", is_active: true },
    { id: 5, tag_type: "CATEGORY", code: "INDUSTRY", label: "Industry Problem", is_active: true },
    { id: 6, tag_type: "SDG", code: "SDG_4", label: "Quality Education", is_active: true },
    { id: 7, tag_type: "SDG", code: "SDG_9", label: "Industry, Innovation & Infrastructure", is_active: true }
];

const mockAdminAnalytics = {
    filters: {
        batch: null,
        availableBatches: ["2025-27", "2024-26"]
    },
    settings: mockSettings,
    kpis: {
        students: { total: 120, active: 112, pending: 8 },
        faculty: { total: 14, active: 14 },
        alumni: { total: 24, notInvited: 6, invitationSent: 10, linkOpened: 4, ideaSubmitted: 4 },
        projects: { total: 42, approved: 34, pendingReview: 6, rejected: 2, available: 18 },
        allocations: {
            total: 32,
            pendingApproval: 3,
            assigned: 9,
            inProgress: 16,
            changed: 1,
            completed: 3,
            avgProgress: 48.5,
            activeCount: 28
        },
        concerns: {
            total: 7,
            openCount: 3,
            pendingReview: 2,
            underDiscussion: 1,
            approved: 3,
            rejected: 1
        }
    },
    breakdowns: {
        allocationByType: [
            { type: "STUDENT_SELECTED", count: 18 },
            { type: "FACULTY_ASSIGNED", count: 12 },
            { type: "FACULTY_REASSIGNED", count: 2 }
        ],
        projectsByDomain: [
            { domain: "AI & Machine Learning", count: 15 },
            { domain: "Web & Cloud Systems", count: 14 },
            { domain: "Cybersecurity", count: 7 },
            { domain: "Data Engineering", count: 6 }
        ],
        concernsByCategory: [
            { category: "INTEREST_MISMATCH", count: 3 },
            { category: "TECHNOLOGY_ISSUE", count: 2 },
            { category: "PROJECT_DIFFICULTY", count: 2 }
        ],
        facultyLoad: [
            { id: 2, name: "Dr. Meera Sharma", email: "meera@kiet.edu", designation: "Professor", maxLimit: 10, activeAllocations: 8, completedAllocations: 1, utilizationPercent: 80 },
            { id: 3, name: "Prof. Arvind Verma", email: "arvind@kiet.edu", designation: "Associate Professor", maxLimit: 10, activeAllocations: 7, completedAllocations: 1, utilizationPercent: 70 },
            { id: 4, name: "Dr. Neha Gupta", email: "neha@kiet.edu", designation: "Assistant Professor", maxLimit: 8, activeAllocations: 6, completedAllocations: 0, utilizationPercent: 75 },
            { id: 5, name: "Prof. Rohit Tiwari", email: "rohit@kiet.edu", designation: "Assistant Professor", maxLimit: 8, activeAllocations: 4, completedAllocations: 1, utilizationPercent: 50 }
        ]
    },
    recentAllocations: [
        { id: 1, allocation_code: "ALLOC-2026-001", target_type: "TEAM", allocation_type: "STUDENT_SELECTED", status: "IN_PROGRESS", progress_percent: 60, batch: "2024-26", assigned_date: "2026-10-12", project_title: "Smart Campus Energy Monitor", faculty_name: "Dr. Meera Sharma", target_name: "Team Alpha" },
        { id: 2, allocation_code: "ALLOC-2026-002", target_type: "TEAM", allocation_type: "FACULTY_ASSIGNED", status: "ASSIGNED", progress_percent: 20, batch: "2024-26", assigned_date: "2026-10-18", project_title: "Automated Code Review Assistant", faculty_name: "Prof. Arvind Verma", target_name: "Team Nova" },
        { id: 3, allocation_code: "ALLOC-2026-003", target_type: "STUDENT", allocation_type: "STUDENT_SELECTED", status: "PENDING_APPROVAL", progress_percent: 0, batch: "2025-27", assigned_date: "2026-11-02", project_title: "Federated Healthcare Analytics", faculty_name: "Dr. Neha Gupta", target_name: "Aarav Patel" }
    ]
};

const mockFacultyAnalytics = {
    faculty: {
        id: 2,
        name: "Dr. Meera Sharma",
        email: "meera@kiet.edu",
        designation: "Professor",
        room_no: "MCA-204",
        max_supervision_limit: 10,
        activeSupervisions: 8,
        utilizationPercent: 80
    },
    kpis: {
        totalAllocations: 9,
        pendingApproval: 1,
        assigned: 2,
        inProgress: 5,
        completed: 1,
        avgProgress: 54.0,
        openConcerns: 1,
        totalConcerns: 2,
        submittedIdeas: 6,
        approvedIdeas: 5
    },
    recentAllocations: mockAdminAnalytics.recentAllocations
};

export const getAdminAnalytics = async (params = {}) => {
    if (USE_MOCK) {
        return { success: true, analytics: { ...mockAdminAnalytics, settings: mockSettings } };
    }
    const response = await api.get("/analytics/admin", { params });
    return response.data;
};

export const getFacultyAnalytics = async (params = {}) => {
    if (USE_MOCK) {
        return { success: true, analytics: mockFacultyAnalytics };
    }
    const response = await api.get("/analytics/faculty", { params });
    return response.data;
};

export const exportDepartmentAnalyticsExcel = async (params = {}) => {
    const response = await api.get("/analytics/export", {
        params,
        responseType: "blob"
    });

    const blob = new Blob([response.data], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "department-analytics-report.xlsx");
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
};

export const getSystemSettings = async () => {
    if (USE_MOCK) {
        return { success: true, settings: { ...mockSettings } };
    }
    const response = await api.get("/admin/settings");
    return response.data;
};

export const updateSystemSettings = async (payload) => {
    if (USE_MOCK) {
        mockSettings = { ...mockSettings, ...payload };
        return {
            success: true,
            message: "System settings updated (Mock).",
            settings: { ...mockSettings }
        };
    }
    const response = await api.put("/admin/settings", payload);
    return response.data;
};

export const getAdminLookupTags = async (params = {}) => {
    if (USE_MOCK) {
        return { success: true, tags: [...mockTags] };
    }
    const response = await api.get("/admin/lookup-tags", { params });
    return response.data;
};

export const createAdminLookupTag = async (payload) => {
    if (USE_MOCK) {
        const newTag = {
            id: Date.now(),
            tag_type: payload.tag_type,
            code: payload.code.toUpperCase().replace(/\s+/g, "_"),
            label: payload.label,
            is_active: true
        };
        mockTags = [...mockTags, newTag];
        return { success: true, tag: newTag };
    }
    const response = await api.post("/admin/lookup-tags", payload);
    return response.data;
};

export const toggleAdminLookupTag = async (id, is_active) => {
    if (USE_MOCK) {
        mockTags = mockTags.map((t) => (t.id === id ? { ...t, is_active } : t));
        const updated = mockTags.find((t) => t.id === id);
        return { success: true, tag: updated };
    }
    const response = await api.patch(`/admin/lookup-tags/${id}`, { is_active });
    return response.data;
};

export const getActivityLogs = async (params = {}) => {
    if (USE_MOCK) {
        return {
            success: true,
            logs: [],
            pagination: { page: 1, limit: 20, total: 0, totalPages: 1 },
            availableFilters: { modules: [], actions: [], roles: [] }
        };
    }
    const response = await api.get("/admin/logs", { params });
    return response.data;
};

