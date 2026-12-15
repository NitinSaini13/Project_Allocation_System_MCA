import api from "./authService";

export const getAssignmentOptions = async (courseId = null) => {
    const response = await api.get("/allocations/options", {
        params: courseId ? { courseId } : {}
    });
    return response.data;
};

export const facultyAssignProject = async (payload) => {
    const response = await api.post("/allocations/faculty-assign", payload);
    return response.data;
};

export const studentSelectProject = async (payload) => {
    const response = await api.post("/allocations/student-select", payload);
    return response.data;
};

export const decidePendingAllocation = async (allocationId, payload) => {
    const response = await api.patch(`/allocations/${allocationId}/decision`, payload);
    return response.data;
};

export const deleteAllocation = async (allocationId) => {
    const response = await api.delete(`/allocations/${allocationId}`);
    return response.data;
};

export const bulkManageAllocations = async (payload) => {
    const response = await api.post("/allocations/bulk-action", payload);
    return response.data;
};

export const getAllocations = async (params = {}) => {
    const response = await api.get("/allocations", { params });
    return response.data;
};

export const getAllocationById = async (allocationId) => {
    const response = await api.get(`/allocations/${allocationId}`);
    return response.data;
};

export const exportAllocationsExcel = async (params = {}) => {
    const response = await api.get("/allocations/export", {
        params,
        responseType: "blob"
    });

    const blob = new Blob([response.data], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "project-allocations.xlsx");
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
};

export const getMyProject = async (courseId = null) => {
    const response = await api.get("/allocations/my-project", {
        params: courseId ? { courseId } : {}
    });
    return response.data;
};

export const updateMilestoneStage = async (allocationId, stageOrder, payload) => {
    const response = await api.patch(
        `/allocations/${allocationId}/milestones/${stageOrder}`,
        payload
    );
    return response.data;
};

export const bulkUpdateMilestones = async (allocationId, stages) => {
    const response = await api.patch(`/allocations/${allocationId}/milestones`, {
        stages
    });
    return response.data;
};

export const assignAllocationFaculty = async (allocationId, facultyId) => {
    const response = await api.patch(`/allocations/${allocationId}/faculty`, {
        facultyId: facultyId || null
    });
    return response.data;
};
