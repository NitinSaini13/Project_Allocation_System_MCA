// Project Ideas & Marketplace service layer.
//
// Mock-to-live switch:
//   Set `VITE_USE_MOCK=false` in frontend/.env (or the environment) to talk to
//   the real backend at `/api/projects`. Default is mock mode so the UI works
//   before MySQL credentials and teammate tables exist.
//
// Every project method resolves to the same response contract regardless of
// mode: { success: true, message: "...", data: [...] | {...}, pagination?: {...} }
// so .jsx components never change when the flag flips. `selectProjectForStudent`
// is the exception: it delegates to the allocation module and resolves to
// { success, message, allocation } in both modes.

import api from "./authService";
import { MOCK_PROJECTS, MOCK_LOOKUP_TAGS } from "./mockProjects";

const USE_MOCK = import.meta.env.VITE_USE_MOCK !== "false";

const delay = (ms = 200) => new Promise((resolve) => setTimeout(resolve, ms));

// ---------------------------------------------------------------------------
// Mock store (in-memory, mirrors the DB contract)
// ---------------------------------------------------------------------------

let mockProjects = MOCK_PROJECTS.map((p) => ({ ...p, tags: [...p.tags] }));
let mockIdCounter = mockProjects.reduce((max, p) => Math.max(max, p.id), 0);
let mockCodeCounter = mockProjects.length;

const lookupName = (kind, id) => {
    const list = MOCK_LOOKUP_TAGS[kind] || [];
    return list.find((item) => item.id === Number(id))?.name || null;
};

const enrichProject = (project) => ({
    ...project,
    allow_multiple_teams: project.allow_multiple_teams ?? project.multi_team_eligible,
    multi_team_eligible: project.multi_team_eligible ?? project.allow_multiple_teams,
    faculty_id: project.faculty_id ?? (project.contributor_type === "FACULTY" ? project.contributor_id : null),
    alumni_id: project.alumni_id ?? (project.contributor_type === "ALUMNI" ? project.contributor_id : null),
    category_name: project.category_name || lookupName("categories", project.category_id),
    sdg_name: project.sdg_name || lookupName("sdgs", project.sdg_id),
    domain_name: project.domain_name || lookupName("domains", project.domain_id),
});

const applyMockFilters = (projects, params = {}) => {
    const {
        search = "",
        category_id,
        sdg_id,
        domain_id,
        difficulty,
        contributor_type,
        approval_status,
        availability_status,
        role,
    } = params;

    const term = String(search).trim().toLowerCase();

    return projects.filter((project) => {
        // Students only ever see approved projects.
        if (role === "STUDENT" && project.approval_status !== "APPROVED") {
            return false;
        }

        if (term) {
            const haystack = `${project.title} ${project.project_code}`.toLowerCase();
            if (!haystack.includes(term)) return false;
        }

        if (category_id && project.category_id !== Number(category_id)) return false;
        if (sdg_id && project.sdg_id !== Number(sdg_id)) return false;
        if (domain_id && project.domain_id !== Number(domain_id)) return false;
        if (difficulty && project.difficulty !== difficulty) return false;
        if (contributor_type && project.contributor_type !== contributor_type) return false;
        if (approval_status && project.approval_status !== approval_status) return false;
        if (availability_status && project.availability_status !== availability_status) return false;

        return true;
    });
};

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

export const getProjects = async (params = {}) => {
    if (USE_MOCK) {
        await delay();
        const filtered = applyMockFilters(
            mockProjects.map(enrichProject),
            params
        );
        const { data, pagination } = paginate(filtered, params);

        return {
            success: true,
            message: "Projects fetched successfully.",
            data,
            pagination,
        };
    }

    const response = await api.get("/projects", { params });
    return response.data;
};

export const getProjectById = async (id) => {
    if (USE_MOCK) {
        await delay();
        const project = mockProjects.find((p) => p.id === Number(id));

        if (!project) {
            const error = new Error("Project not found.");
            error.status = 404;
            throw error;
        }

        return {
            success: true,
            message: "Project fetched successfully.",
            data: enrichProject({ ...project, tags: [...project.tags] }),
        };
    }

    const response = await api.get(`/projects/${id}`);
    return response.data;
};

export const createProject = async (payload) => {
    if (USE_MOCK) {
        await delay(300);

        mockIdCounter += 1;
        mockCodeCounter += 1;

        const contributorType = payload.contributor_type || "FACULTY";
        const contributorId =
            contributorType === "ADMIN"
                ? null
                : contributorType === "ALUMNI"
                  ? payload.alumni_id ?? payload.contributor_id ?? null
                  : payload.contributor_id ?? null;

        const project = {
            id: mockIdCounter,
            project_code: `PRJ-${new Date().getFullYear()}-${String(mockCodeCounter).padStart(4, "0")}`,
            title: payload.title,
            description: payload.description,
            contributor_type: contributorType,
            contributor_id: contributorId,
            contributor_name:
                contributorType === "ADMIN"
                    ? "Department Admin"
                    : payload.contributor_name || "Current User",
            faculty_id: contributorType === "FACULTY" ? contributorId : null,
            alumni_id: contributorType === "ALUMNI" ? contributorId : null,
            category_id: Number(payload.category_id),
            sdg_id: Number(payload.sdg_id),
            domain_id:
                payload.domain_id === "OTHER" && payload.custom_domain
                    ? (() => {
                          const name = String(payload.custom_domain).trim();
                          let found = MOCK_LOOKUP_TAGS.domains.find(
                              (d) => d.name.toLowerCase() === name.toLowerCase()
                          );
                          if (!found) {
                              found = {
                                  id: Date.now(),
                                  name,
                                  code: name.toUpperCase().replace(/[^A-Z0-9]+/g, "_").slice(0, 32),
                              };
                              MOCK_LOOKUP_TAGS.domains.push(found);
                          }
                          return found.id;
                      })()
                    : Number(payload.domain_id),
            difficulty: payload.difficulty,
            approval_status: "PENDING_REVIEW",
            availability_status: "AVAILABLE",
            allow_multiple_teams: Boolean(
                payload.allow_multiple_teams ?? payload.multi_team_eligible ?? false
            ),
            tags: Array.isArray(payload.tags) ? payload.tags : [],
            created_at: new Date().toISOString(),
        };

        mockProjects.push(project);

        return {
            success: true,
            message: "Project created successfully and is pending approval.",
            data: enrichProject({ ...project, tags: [...project.tags] }),
        };
    }

    const response = await api.post("/projects", payload);
    return response.data;
};

export const updateProject = async (id, payload) => {
    if (USE_MOCK) {
        await delay(300);
        const project = mockProjects.find((p) => p.id === Number(id));

        if (!project) {
            const error = new Error("Project not found.");
            error.status = 404;
            throw error;
        }

        Object.assign(project, {
            title: payload.title,
            description: payload.description,
            category_id: Number(payload.category_id),
            sdg_id: Number(payload.sdg_id),
            domain_id:
                payload.domain_id === "OTHER" && payload.custom_domain
                    ? (() => {
                          const name = String(payload.custom_domain).trim();
                          let found = MOCK_LOOKUP_TAGS.domains.find(
                              (d) => d.name.toLowerCase() === name.toLowerCase()
                          );
                          if (!found) {
                              found = {
                                  id: Date.now(),
                                  name,
                                  code: name.toUpperCase().replace(/[^A-Z0-9]+/g, "_").slice(0, 32),
                              };
                              MOCK_LOOKUP_TAGS.domains.push(found);
                          }
                          return found.id;
                      })()
                    : Number(payload.domain_id),
            difficulty: payload.difficulty,
            allow_multiple_teams: Boolean(
                payload.allow_multiple_teams ?? payload.multi_team_eligible ?? project.allow_multiple_teams
            ),
            tags: Array.isArray(payload.tags) ? payload.tags : [],
        });

        return {
            success: true,
            message: "Project updated successfully.",
            data: enrichProject({ ...project, tags: [...project.tags] }),
        };
    }

    const response = await api.patch(`/projects/${id}`, payload);
    return response.data;
};

// Admin-only availability management. In live mode this hits the same
// service function the allocation module uses (single writer path).
export const updateProjectAvailability = async (id, availabilityStatus) => {
    if (USE_MOCK) {
        await delay(250);
        const project = mockProjects.find((p) => p.id === Number(id));

        if (!project) {
            const error = new Error("Project not found.");
            error.status = 404;
            throw error;
        }

        project.availability_status = availabilityStatus;

        return {
            success: true,
            message: "Project availability updated successfully.",
            data: enrichProject({ ...project, tags: [...project.tags] }),
        };
    }

    const response = await api.patch(`/projects/${id}/availability`, {
        availability_status: availabilityStatus,
    });
    return response.data;
};

export const updateProjectMultiTeam = async (id, allowMultipleTeams) => {
    if (USE_MOCK) {
        await delay(250);
        const project = mockProjects.find((p) => p.id === Number(id));

        if (!project) {
            const error = new Error("Project not found.");
            error.status = 404;
            throw error;
        }

        project.allow_multiple_teams = Boolean(allowMultipleTeams);

        return {
            success: true,
            message: allowMultipleTeams
                ? "Multi-team assignment enabled for this project."
                : "Project restricted to a single team.",
            data: enrichProject({ ...project, tags: [...project.tags] }),
        };
    }

    const response = await api.patch(`/projects/${id}/multi-team`, {
        allow_multiple_teams: Boolean(allowMultipleTeams),
    });
    return response.data;
};

export const updateProjectStatus = async (id, approvalStatus) => {
    if (USE_MOCK) {
        await delay(250);
        const project = mockProjects.find((p) => p.id === Number(id));

        if (!project) {
            const error = new Error("Project not found.");
            error.status = 404;
            throw error;
        }

        project.approval_status = approvalStatus;

        return {
            success: true,
            message: `Project ${
                approvalStatus === "APPROVED"
                    ? "approved"
                    : approvalStatus === "REJECTED"
                      ? "rejected"
                      : "updated"
            } successfully.`,
            data: enrichProject({ ...project, tags: [...project.tags] }),
        };
    }

    const response = await api.patch(`/projects/${id}/status`, {
        approval_status: approvalStatus,
    });
    return response.data;
};

export const getLookupTags = async () => {
    if (USE_MOCK) {
        await delay(100);

        return {
            success: true,
            message: "Lookup tags fetched successfully.",
            data: {
                categories: MOCK_LOOKUP_TAGS.categories,
                sdgs: MOCK_LOOKUP_TAGS.sdgs,
                domains: MOCK_LOOKUP_TAGS.domains,
            },
        };
    }

    const response = await api.get("/projects/lookups");
    return response.data;
};

// Student project selection. In mock mode this only simulates the handoff to
// the allocation module — it NEVER creates an allocation locally.
// In live mode it calls the allocation contract: POST /api/allocations/student-select
// with body { projectId } and resolves to { success, message, allocation }.
export const selectProjectForStudent = async (projectId) => {
    if (USE_MOCK) {
        await delay(400);

        const project = mockProjects.find((p) => p.id === Number(projectId));

        if (!project) {
            const error = new Error("Project not found.");
            error.status = 404;
            throw error;
        }

        if (project.approval_status !== "APPROVED") {
            const error = new Error("Only approved projects can be selected.");
            error.status = 403;
            throw error;
        }

        if (project.availability_status !== "AVAILABLE") {
            const error = new Error("This project is not available for selection.");
            error.status = 409;
            throw error;
        }

        project.availability_status = "SELECTED";

        return {
            success: true,
            message:
                "Mock mode: selection request recorded. The real allocation will be created by the allocation module once the backend is connected.",
            allocation: {
                allocationCode: `MOCK-${project.project_code}`,
                status: "MOCK_PENDING",
                targetName: project.title,
                projectCode: project.project_code,
            },
        };
    }

    const response = await api.post("/allocations/student-select", {
        projectId,
    });
    return response.data;
};
