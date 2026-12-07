// Student Concerns & Project Reassignment service layer.
// Mock-to-live switch:
//   Set `VITE_USE_MOCK=false` in frontend/.env (or the environment) to talk to
//   the real backend at `/api/concerns`. Default is mock mode.

import api from "./authService";

const USE_MOCK = import.meta.env.VITE_USE_MOCK !== "false";

const delay = (ms = 200) => new Promise((resolve) => setTimeout(resolve, ms));

// ---------------------------------------------------------------------------
// Mock store (in-memory, mirrors the DB contract)
// ---------------------------------------------------------------------------

let mockConcerns = [
    {
        id: 1,
        allocationId: 101,
        allocationCode: "AL-250101",
        studentId: 5,
        studentName: "Alice Sharma",
        collegeId: "MCA2023005",
        facultyId: 2,
        facultyName: "Dr. Rajesh Kumar",
        category: "TEAM_ISSUE",
        reasonSummary: "Team member not contributing",
        detailedExplanation:
            "One team member is not participating in project discussions and has not submitted any deliverables.",
        attachmentUrl: null,
        status: "PENDING_REVIEW",
        submittedAt: new Date(Date.now() - 86400000 * 2).toISOString(),
        resolvedAt: null,
        reviewNotes: null,
        projectId: 10,
        projectCode: "PRJ-2025-0010",
        projectTitle: "AI-Based Attendance System",
    },
    {
        id: 2,
        allocationId: 102,
        allocationCode: "AL-250102",
        studentId: 7,
        studentName: "Bob Singh",
        collegeId: "MCA2023007",
        facultyId: 3,
        facultyName: "Prof. Neha Gupta",
        category: "INTEREST_MISMATCH",
        reasonSummary: "Not interested in assigned domain",
        detailedExplanation:
            "The assigned project is in web development but I am interested in machine learning.",
        attachmentUrl: null,
        status: "UNDER_DISCUSSION",
        submittedAt: new Date(Date.now() - 86400000 * 5).toISOString(),
        resolvedAt: null,
        reviewNotes: "Discussed with student, exploring alternatives.",
        projectId: 11,
        projectCode: "PRJ-2025-0011",
        projectTitle: "E-Commerce Platform",
    },
    {
        id: 3,
        allocationId: 103,
        allocationCode: "AL-250103",
        studentId: 9,
        studentName: "Carol Reddy",
        collegeId: "MCA2023009",
        facultyId: 2,
        facultyName: "Dr. Rajesh Kumar",
        category: "PROJECT_DIFFICULTY",
        reasonSummary: "Project too advanced for current skill level",
        detailedExplanation:
            "The project requires advanced blockchain knowledge which I haven't studied yet.",
        attachmentUrl: null,
        status: "APPROVED",
        submittedAt: new Date(Date.now() - 86400000 * 10).toISOString(),
        resolvedAt: new Date(Date.now() - 86400000 * 3).toISOString(),
        reviewNotes: "Approved for reassignment to a beginner-level project.",
        projectId: 12,
        projectCode: "PRJ-2025-0012",
        projectTitle: "Blockchain Supply Chain Tracker",
    },
];

let mockConcernIdCounter = mockConcerns.reduce(
    (max, c) => Math.max(max, c.id),
    0
);

const paginate = (items, { page = 1, limit = 10 } = {}) => {
    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 10));
    const start = (safePage - 1) * safeLimit;

    return {
        data: items.slice(start, start + safeLimit),
        pagination: {
            page: safePage,
            limit: safeLimit,
            total: items.length,
            totalPages: Math.max(1, Math.ceil(items.length / safeLimit)),
        },
    };
};

// ---------------------------------------------------------------------------
// Public API (identical signatures in mock and live mode)
// ---------------------------------------------------------------------------

export const submitConcern = async (payload) => {
    if (USE_MOCK) {
        await delay(400);

        mockConcernIdCounter += 1;

        const concern = {
            id: mockConcernIdCounter,
            allocationId: payload.allocationId,
            allocationCode: `AL-250${String(mockConcernIdCounter).padStart(3, "0")}`,
            studentId: payload.studentUserId,
            studentName: "Current User",
            collegeId: "MCA2023XXX",
            facultyId: payload.facultyId || 2,
            facultyName: "Dr. Rajesh Kumar",
            category: payload.category,
            reasonSummary: payload.reasonSummary,
            detailedExplanation: payload.detailedExplanation,
            attachmentUrl: payload.attachmentUrl || null,
            status: "PENDING_REVIEW",
            submittedAt: new Date().toISOString(),
            resolvedAt: null,
            reviewNotes: null,
            projectId: 999,
            projectCode: "PRJ-2025-0999",
            projectTitle: "New Project",
        };

        mockConcerns.push(concern);

        return {
            success: true,
            message: "Concern submitted successfully.",
            concern,
        };
    }

    if (payload.attachmentFile) {
        const formData = new FormData();
        formData.append("allocationId", String(payload.allocationId));
        formData.append("category", payload.category);
        formData.append("reasonSummary", payload.reasonSummary);
        formData.append("detailedExplanation", payload.detailedExplanation);
        formData.append("attachment", payload.attachmentFile);

        const response = await api.post("/concerns", formData, {
            headers: { "Content-Type": "multipart/form-data" },
        });
        return response.data;
    }

    const response = await api.post("/concerns", payload);
    return response.data;
};

export const getConcerns = async (params = {}) => {
    if (USE_MOCK) {
        await delay();

        let filtered = [...mockConcerns];

        if (params.status) {
            filtered = filtered.filter((c) => c.status === params.status);
        }
        if (params.category) {
            filtered = filtered.filter((c) => c.category === params.category);
        }
        if (params.search) {
            const term = String(params.search).toLowerCase();
            filtered = filtered.filter(
                (c) =>
                    c.reasonSummary.toLowerCase().includes(term) ||
                    c.projectTitle.toLowerCase().includes(term) ||
                    c.allocationCode.toLowerCase().includes(term)
            );
        }

        filtered.sort(
            (a, b) =>
                new Date(b.submittedAt).getTime() -
                new Date(a.submittedAt).getTime()
        );

        const { data, pagination } = paginate(filtered, params);

        return {
            success: true,
            message: "Concerns fetched successfully.",
            concerns: data,
            pagination,
        };
    }

    const response = await api.get("/concerns", { params });
    return response.data;
};

export const getConcernStats = async () => {
    if (USE_MOCK) {
        await delay(100);

        const total = mockConcerns.length;
        const pendingReview = mockConcerns.filter(
            (c) => c.status === "PENDING_REVIEW"
        ).length;
        const underDiscussion = mockConcerns.filter(
            (c) => c.status === "UNDER_DISCUSSION"
        ).length;
        const approved = mockConcerns.filter((c) => c.status === "APPROVED").length;
        const rejected = mockConcerns.filter((c) => c.status === "REJECTED").length;

        return {
            success: true,
            message: "Concern statistics fetched successfully.",
            stats: { total, pendingReview, underDiscussion, approved, rejected },
        };
    }

    const response = await api.get("/concerns/stats");
    return response.data;
};

export const getConcernById = async (concernId) => {
    if (USE_MOCK) {
        await delay();

        const concern = mockConcerns.find((c) => c.id === Number(concernId));

        if (!concern) {
            const error = new Error("Concern not found.");
            error.status = 404;
            throw error;
        }

        return {
            success: true,
            message: "Concern fetched successfully.",
            concern,
        };
    }

    const response = await api.get(`/concerns/${concernId}`);
    return response.data;
};

export const reviewConcern = async (concernId, payload) => {
    if (USE_MOCK) {
        await delay(300);

        const concern = mockConcerns.find((c) => c.id === Number(concernId));

        if (!concern) {
            const error = new Error("Concern not found.");
            error.status = 404;
            throw error;
        }

        concern.status = payload.decision;
        concern.reviewNotes = payload.reviewNotes || null;
        concern.resolvedAt =
            payload.decision === "APPROVED" || payload.decision === "REJECTED"
                ? new Date().toISOString()
                : null;

        return {
            success: true,
            message: `Concern ${payload.decision.toLowerCase().replace("_", " ")} successfully.`,
            concern,
        };
    }

    const response = await api.patch(
        `/concerns/${concernId}/review`,
        payload
    );
    return response.data;
};

export const reassignProject = async (concernId, payload) => {
    if (USE_MOCK) {
        await delay(400);

        const concern = mockConcerns.find((c) => c.id === Number(concernId));

        if (!concern) {
            const error = new Error("Concern not found.");
            error.status = 404;
            throw error;
        }

        if (concern.status !== "APPROVED") {
            const error = new Error("Only approved concerns can be reassigned.");
            error.status = 400;
            throw error;
        }

        concern.status = "APPROVED";
        concern.resolvedAt = new Date().toISOString();

        return {
            success: true,
            message: "Student reassigned to new project successfully.",
            concernId,
            newAllocationId: mockConcernIdCounter + 1,
            allocationCode: `AL-250${String(mockConcernIdCounter + 1).padStart(3, "0")}`,
            newProject: {
                id: payload.newProjectId,
                projectCode: `PRJ-2025-${String(payload.newProjectId).padStart(4, "0")}`,
                title: "Reassigned Project",
            },
            facultyId: payload.newFacultyId || 2,
            studentIds: [concern.studentId],
        };
    }

    const response = await api.patch(
        `/concerns/${concernId}/reassign`,
        payload
    );
    return response.data;
};

export const downloadConcernAttachment = async (concernId, fallbackName = "concern-attachment") => {
    const response = await api.get(`/concerns/${concernId}/attachment`, {
        responseType: "blob",
    });
    const disposition = response.headers?.["content-disposition"] || "";
    const match = disposition.match(/filename="?([^"]+)"?/i);
    const fileName = match?.[1] || fallbackName;
    const url = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", fileName);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
};

export const exportConcernsExcel = async (params = {}) => {
    const response = await api.get("/concerns/export", {
        params,
        responseType: "blob",
    });
    const url = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "student-concerns-export.xlsx");
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
};