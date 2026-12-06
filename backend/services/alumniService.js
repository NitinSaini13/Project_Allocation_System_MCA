import { db } from "../config/db.js";

// Get all alumni
export const getAllAlumni = async (search = "") => {
    const [rows] = await db.execute(
        `SELECT * FROM alumni
         WHERE name LIKE ?
         OR email LIKE ?
         OR company LIKE ?
         ORDER BY created_at DESC`,
        [`%${search}%`, `%${search}%`, `%${search}%`]
    );

    return rows;
};

// Add new alumni
export const addAlumni = async (data) => {
    const {
        name,
        email,
        graduationYear,
        company,
        designation
    } = data;

    const [result] = await db.execute(
        `INSERT INTO alumni
        (name, email, graduation_year, company, designation)
        VALUES (?, ?, ?, ?, ?)`,
        [
            name,
            email,
            graduationYear || null,
            company || null,
            designation || null
        ]
    );

    return result.insertId;
};

// Update alumni
export const updateAlumni = async (id, data) => {
    const {
        name,
        email,
        graduationYear,
        company,
        designation
    } = data;

    const [result] = await db.execute(
        `UPDATE alumni
         SET name = ?, email = ?, graduation_year = ?,
             company = ?, designation = ?
         WHERE id = ?`,
        [
            name,
            email,
            graduationYear || null,
            company || null,
            designation || null,
            id
        ]
    );

    return result.affectedRows;
};

// Delete alumni
export const deleteAlumni = async (id) => {
    const [result] = await db.execute(
        "DELETE FROM alumni WHERE id = ?",
        [id]
    );

    return result.affectedRows;
};