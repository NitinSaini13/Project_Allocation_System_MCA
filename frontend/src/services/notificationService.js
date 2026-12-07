import api from "./authService";

const USE_MOCK = import.meta.env.VITE_USE_MOCK === "true";

let mockNotifications = [
    {
        id: 1,
        title: "Selection Deadline Reminder",
        message: "Final project self-selection closes on Dec 31, 2026. Ensure all teams are finalized.",
        is_read: false,
        created_at: new Date(Date.now() - 1000 * 60 * 25).toISOString()
    },
    {
        id: 2,
        title: "New Project Idea Submitted",
        message: "Dr. Meera Sharma submitted 'AI-Driven Attendance Analytics' for review.",
        is_read: false,
        created_at: new Date(Date.now() - 1000 * 60 * 140).toISOString()
    },
    {
        id: 3,
        title: "Milestone Stage 2 Completed",
        message: "Team Alpha completed 'System Architecture & Design' (40% progress).",
        is_read: true,
        created_at: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString()
    }
];

export const getMyNotifications = async (params = {}) => {
    if (USE_MOCK) {
        const unreadCount = mockNotifications.filter((n) => !n.is_read).length;
        return {
            success: true,
            notifications: [...mockNotifications],
            totalCount: mockNotifications.length,
            unreadCount
        };
    }

    const response = await api.get("/notifications", { params });
    return response.data;
};

export const markNotificationAsRead = async (id) => {
    if (USE_MOCK) {
        mockNotifications = mockNotifications.map((n) =>
            n.id === id ? { ...n, is_read: true } : n
        );
        return { success: true };
    }

    const response = await api.patch(`/notifications/${id}/read`);
    return response.data;
};

export const markAllNotificationsAsRead = async () => {
    if (USE_MOCK) {
        mockNotifications = mockNotifications.map((n) => ({ ...n, is_read: true }));
        return { success: true };
    }

    const response = await api.patch("/notifications/read-all");
    return response.data;
};

export const deleteNotificationById = async (id) => {
    if (USE_MOCK) {
        mockNotifications = mockNotifications.filter((n) => n.id !== id);
        return { success: true };
    }

    const response = await api.delete(`/notifications/${id}`);
    return response.data;
};

export const broadcastAnnouncement = async (payload) => {
    if (USE_MOCK) {
        mockNotifications = [
            {
                id: Date.now(),
                title: payload.title,
                message: payload.message,
                is_read: false,
                created_at: new Date().toISOString()
            },
            ...mockNotifications
        ];
        return {
            success: true,
            recipientCount: 48,
            message: "Notification sent to 48 recipient(s) (Mock)."
        };
    }

    const response = await api.post("/notifications/broadcast", payload);
    return response.data;
};

