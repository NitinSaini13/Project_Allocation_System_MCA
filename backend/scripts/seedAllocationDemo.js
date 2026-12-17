import "../config/env.js";
import bcrypt from "bcryptjs";
import { db } from "../config/db.js";

const upsertUser = async ({ name, email, collegeId, passwordHash, role, section = null }) => {
    const [existing] = await db.execute(
        `SELECT id FROM users WHERE email = ? OR college_id = ? LIMIT 1`,
        [email, collegeId]
    );
    if (existing.length > 0) {
        return existing[0].id;
    }

    const [result] = await db.execute(
        `INSERT INTO users
            (name, email, college_id, password_hash, role, account_status, section, created_by)
         VALUES (?, ?, ?, ?, ?, 'ACTIVE', ?, NULL)`,
        [name, email, collegeId, passwordHash, role, section]
    );
    return result.insertId;
};

const upsertLookupTag = async (tagType, code, label) => {
    await db.execute(
        `INSERT IGNORE INTO lookup_tags (tag_type, code, label, is_active)
         VALUES (?, ?, ?, TRUE)`,
        [tagType, code, label]
    );
    const [rows] = await db.execute(
        `SELECT id FROM lookup_tags WHERE tag_type = ? AND code = ? LIMIT 1`,
        [tagType, code]
    );
    return rows[0].id;
};

const seedDemoData = async () => {
    try {
        console.log("Seeding demo data for Project Allocation & Milestones (Person 4)...");

        const adminHash = await bcrypt.hash(process.env.ADMIN_INITIAL_PASSWORD || "Admin@12345678", 10);
        const facultyHash = await bcrypt.hash("Faculty@12345", 10);
        const studentHash = await bcrypt.hash("Student@12345", 10);

        await upsertUser({
            name: process.env.ADMIN_NAME || "Department Admin",
            email: (process.env.ADMIN_EMAIL || "admin@kiet.edu").toLowerCase(),
            collegeId: process.env.ADMIN_COLLEGE_ID || "ADMIN001",
            passwordHash: adminHash,
            role: "ADMIN"
        });

        const faculty1Id = await upsertUser({
            name: "Dr. Rajeev Saxena",
            email: "faculty1@kiet.edu",
            collegeId: "KIET-FAC-1042",
            passwordHash: facultyHash,
            role: "FACULTY"
        });
        await db.execute(
            `INSERT IGNORE INTO faculty_profiles
                (user_id, department, designation, room_no, extension_no, max_supervision_limit)
             VALUES (?, 'MCA Department', 'Associate Professor', 'Room A-304', '214', 10)`,
            [faculty1Id]
        );

        const faculty2Id = await upsertUser({
            name: "Prof. Neha Sharma",
            email: "faculty2@kiet.edu",
            collegeId: "KIET-FAC-1055",
            passwordHash: facultyHash,
            role: "FACULTY"
        });
        await db.execute(
            `INSERT IGNORE INTO faculty_profiles
                (user_id, department, designation, room_no, extension_no, max_supervision_limit)
             VALUES (?, 'MCA Department', 'Assistant Professor', 'Room B-210', '318', 8)`,
            [faculty2Id]
        );

        const studentSpecs = [
            { name: "Aarav Verma", email: "student1@kiet.edu", collegeId: "2500290100101", section: "A" },
            { name: "Priya Nair", email: "student2@kiet.edu", collegeId: "2500290100102", section: "A" },
            { name: "Rohan Mehta", email: "student3@kiet.edu", collegeId: "2500290100103", section: "A" },
            { name: "Ishita Bansal", email: "student4@kiet.edu", collegeId: "2500290100104", section: "B" },
            { name: "Kabir Malhotra", email: "student5@kiet.edu", collegeId: "2500290100105", section: "B" },
            { name: "Ananya Tiwari", email: "student6@kiet.edu", collegeId: "2500290100106", section: "B" }
        ];

        const studentIds = [];
        for (const s of studentSpecs) {
            const id = await upsertUser({
                ...s,
                passwordHash: studentHash,
                role: "STUDENT"
            });
            studentIds.push(id);
            await db.execute(
                `INSERT IGNORE INTO student_profiles
                    (user_id, batch, department, course, semester)
                 VALUES (?, '2025-27', 'MCA Department', 'MCA', 'Semester I')`,
                [id]
            );
        }

        // Seed 2 Teams (student6 stays individual for individual assignment testing)
        await db.execute(
            `INSERT IGNORE INTO teams (team_code, team_name, batch, leader_student_id, assigned_faculty_id)
             VALUES ('MCA-T01', 'Team InnoVision', '2025-27', ?, NULL),
                    ('MCA-T02', 'Team ByteForce', '2025-27', ?, NULL)`,
            [studentIds[0], studentIds[3]]
        );

        const [teamRows] = await db.execute(
            `SELECT id, team_code FROM teams WHERE team_code IN ('MCA-T01', 'MCA-T02')`
        );
        const teamMap = new Map(teamRows.map((t) => [t.team_code, t.id]));

        const team1Id = teamMap.get("MCA-T01");
        const team2Id = teamMap.get("MCA-T02");

        await db.execute(
            `INSERT IGNORE INTO team_members (team_id, student_id) VALUES (?, ?), (?, ?), (?, ?)`,
            [team1Id, studentIds[0], team1Id, studentIds[1], team1Id, studentIds[2]]
        );
        await db.execute(
            `INSERT IGNORE INTO team_members (team_id, student_id) VALUES (?, ?), (?, ?)`,
            [team2Id, studentIds[3], team2Id, studentIds[4]]
        );

        // Seed Lookup Tags
        const catIndustry = await upsertLookupTag("CATEGORY", "IND", "Industry Problem");
        const catSmartCampus = await upsertLookupTag("CATEGORY", "CMP", "Smart Campus");
        // Seed all 17 UN SDGs (idempotent; keeps existing labels/ids).
        // Codes use the 'SDG n' format to match uq_lookup_tag (tag_type, code).
        const SDG_TAGS = [
            [1, "No Poverty"],
            [2, "Zero Hunger"],
            [3, "Good Health and Well-Being"],
            [4, "Quality Education"],
            [5, "Gender Equality"],
            [6, "Clean Water and Sanitation"],
            [7, "Affordable and Clean Energy"],
            [8, "Decent Work and Economic Growth"],
            [9, "Industry Innovation and Infrastructure"],
            [10, "Reduced Inequalities"],
            [11, "Sustainable Cities & Communities"],
            [12, "Responsible Consumption and Production"],
            [13, "Climate Action"],
            [14, "Life Below Water"],
            [15, "Life on Land"],
            [16, "Peace Justice and Strong Institutions"],
            [17, "Partnerships for the Goals"]
        ];
        const sdgIds = new Map();
        for (const [sdgNum, sdgLabel] of SDG_TAGS) {
            sdgIds.set(sdgNum, await upsertLookupTag("SDG", `SDG ${sdgNum}`, sdgLabel));
        }
        await db.execute(
            `UPDATE lookup_tags SET is_active = TRUE WHERE tag_type = 'SDG'`
        );
        const sdg3 = sdgIds.get(3);
        const sdg7 = sdgIds.get(7);
        const sdg11 = sdgIds.get(11);
        const domAi = await upsertLookupTag("DOMAIN", "AI", "Artificial Intelligence");
        const domIot = await upsertLookupTag("DOMAIN", "IOT", "Internet of Things");
        const domWeb = await upsertLookupTag("DOMAIN", "WEB", "Web & Cloud");

        // Seed 4 Approved Project Ideas
        const projectSeeds = [
            {
                code: "PH-2025-038",
                title: "Smart Campus Energy & Occupancy Analytics",
                description: "IoT sensor telemetry dashboard predicting classroom occupancy and HVAC load optimization across campus blocks.",
                facultyId: faculty1Id,
                categoryId: catSmartCampus,
                sdgId: sdg7,
                domainId: domIot,
                difficulty: "ADVANCED",
                allowMultipleTeams: true,
                tech: ["ESP32", "MQTT", "React", "Node.js"]
            },
            {
                code: "PH-2025-041",
                title: "AI-Powered Medical Triage & Appointment Assistant",
                description: "Multilingual symptom classifier and priority queue scheduler built for campus and rural clinics.",
                facultyId: faculty1Id,
                categoryId: catIndustry,
                sdgId: sdg3,
                domainId: domAi,
                difficulty: "ADVANCED",
                allowMultipleTeams: true,
                tech: ["Python", "FastAPI", "React", "TensorFlow"]
            },
            {
                code: "PH-2025-044",
                title: "Automated Waste Segregation Vision Pipeline",
                description: "Real-time edge camera classifier separating dry, wet, and recyclable campus waste streams.",
                facultyId: faculty2Id,
                categoryId: catSmartCampus,
                sdgId: sdg11,
                domainId: domAi,
                difficulty: "INTERMEDIATE",
                allowMultipleTeams: false,
                tech: ["Python", "YOLO", "OpenCV"]
            },
            {
                code: "PH-2025-049",
                title: "Unified Alumni Mentorship & Micro-Internship Portal",
                description: "Cloud-hosted matching engine connecting MCA cohorts with alumni mentors for short industry sprints.",
                facultyId: faculty2Id,
                categoryId: catIndustry,
                sdgId: sdg11,
                domainId: domWeb,
                difficulty: "INTERMEDIATE",
                allowMultipleTeams: true,
                tech: ["React", "Express", "MySQL", "Tailwind"]
            }
        ];

        for (const p of projectSeeds) {
            await db.execute(
                `INSERT IGNORE INTO project_ideas
                    (project_code, title, description, contributor_type, faculty_id,
                     category_id, sdg_id, domain_id, difficulty, approval_status,
                     availability_status, allow_multiple_teams)
                 VALUES (?, ?, ?, 'FACULTY', ?, ?, ?, ?, ?, 'APPROVED', 'AVAILABLE', ?)`,
                [
                    p.code,
                    p.title,
                    p.description,
                    p.facultyId,
                    p.categoryId,
                    p.sdgId,
                    p.domainId,
                    p.difficulty,
                    p.allowMultipleTeams
                ]
            );

            const [pRows] = await db.execute(
                `SELECT id FROM project_ideas WHERE project_code = ? LIMIT 1`,
                [p.code]
            );
            const projectId = pRows[0].id;
            for (const tech of p.tech) {
                await db.execute(
                    `INSERT IGNORE INTO project_tech_tags (project_id, tech_name) VALUES (?, ?)`,
                    [projectId, tech]
                );
            }
        }

        console.log("Demo seed completed!");
        console.log("Login Credentials for testing:");
        console.log("  Admin   : admin@kiet.edu / Admin@12345678");
        console.log("  Faculty : faculty1@kiet.edu / Faculty@12345");
        console.log("  Student1 (Team InnoVision Leader) : student1@kiet.edu / Student@12345");
        console.log("  Student4 (Team ByteForce Leader)  : student4@kiet.edu / Student@12345");
        console.log("  Student6 (Individual Student)     : student6@kiet.edu / Student@12345");
    } catch (error) {
        console.error("Seed failed:", error.message);
        process.exitCode = 1;
    } finally {
        await db.end();
    }
};

seedDemoData();
