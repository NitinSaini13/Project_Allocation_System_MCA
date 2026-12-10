const STATUS_LABELS = {
    // Allocation & milestone statuses
    PENDING_APPROVAL: "Pending Approval",
    ASSIGNED: "Assigned",
    IN_PROGRESS: "In Progress",
    COMPLETED: "Completed",
    CHANGED: "Changed",
    CURRENT: "Current",
    UPCOMING: "Upcoming",

    // Allocation types
    FACULTY_ASSIGNED: "Faculty Assigned",
    STUDENT_SELECTED: "Student Selected",
    FACULTY_REASSIGNED: "Faculty Reassigned",

    // Project idea statuses, availability, difficulty & contributors
    PENDING_REVIEW: "Pending Review",
    APPROVED: "Approved",
    REJECTED: "Rejected",
    AVAILABLE: "Available",
    SELECTED: "Selected",
    EASY: "Easy",
    INTERMEDIATE: "Intermediate",
    ADVANCED: "Advanced",
    ADMIN: "Admin",
    FACULTY: "Faculty",
    STUDENT: "Student",
    ALUMNI: "Alumni",
    TEAM: "Team",

    // Account statuses
    ACTIVE: "Active",
    INACTIVE: "Inactive",
    ON_LEAVE: "On Leave",
    PENDING_ACTIVATION: "Pending Activation",
    NOT_SELECTED: "Not Selected",

    // Alumni outreach statuses
    NOT_INVITED: "Not Invited",
    INVITATION_SENT: "Invitation Sent",
    LINK_OPENED: "Link Opened",
    IDEA_SUBMITTED: "Idea Submitted",

    // Concern categories & statuses
    INTEREST_MISMATCH: "Interest Mismatch",
    TECHNOLOGY_ISSUE: "Technology Issue",
    TEAM_ISSUE: "Team Issue",
    PROJECT_DIFFICULTY: "Project Difficulty",
    UNDER_DISCUSSION: "Under Discussion",

    // Taxonomy tag types
    DOMAIN: "Domain",
    CATEGORY: "Category",
    SDG: "SDG",
};

const ACRONYMS = new Set(["SDG", "AI", "ML", "UI", "UX", "API", "IT", "ID", "MCA"]);

export function formatStatusLabel(value, fallback = "Unknown") {
    if (value === null || value === undefined) return fallback;
    const raw = String(value).trim();
    if (!raw) return fallback;

    const normalized = raw.toUpperCase().replace(/\s+/g, "_");
    if (STATUS_LABELS[normalized]) {
        return STATUS_LABELS[normalized];
    }
    if (STATUS_LABELS[raw]) {
        return STATUS_LABELS[raw];
    }

    return raw
        .split(/[_-]+|\s+/)
        .filter(Boolean)
        .map((word) => {
            const upper = word.toUpperCase();
            if (ACRONYMS.has(upper)) return upper;
            return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
        })
        .join(" ");
}

export function isSmallMilestone(milestone) {
    return (
        Boolean(milestone?.isMinor) ||
        /^presentation\s+\d+$/i.test(String(milestone?.title || "").trim())
    );
}

export default formatStatusLabel;
