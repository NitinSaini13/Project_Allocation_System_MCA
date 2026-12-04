import React, { useEffect, useState } from "react";
import api from "../../services/authService";

function AlumniDirectory() {
    const [alumni, setAlumni] = useState([]);
    const [search, setSearch] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [sendingId, setSendingId] = useState(null);

    const [durations, setDurations] = useState({});

    const [showForm, setShowForm] = useState(false);
    const [editingId, setEditingId] = useState(null);

    const initialForm = {
        name: "",
        email: "",
        graduationYear: "",
        company: "",
        designation: ""
    };

    const durationOptions = [
        { value: 24, label: "24 Hours" },
        { value: 48, label: "2 Days" },
        { value: 72, label: "3 Days" },
        { value: 120, label: "5 Days" },
        { value: 168, label: "7 Days" },
        { value: 360, label: "15 Days" }
    ];

    const [form, setForm] = useState(initialForm);

    // Fetch alumni
    const fetchAlumni = async () => {
        try {
            setLoading(true);
            setError("");

            const response = await api.get("/alumni", {
                params: { search }
            });

            setAlumni(response.data.alumni || []);

        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to load alumni records."
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchAlumni();
        }, 300);

        return () => clearTimeout(timer);
    }, [search]);

    // Handle form input
    const handleChange = (e) => {
        setForm({
            ...form,
            [e.target.name]: e.target.value
        });
    };

    // Open Add Form
    const handleAdd = () => {
        setEditingId(null);
        setForm(initialForm);
        setShowForm(true);
    };

    // Open Edit Form
    const handleEdit = (item) => {
        setEditingId(item.id);

        setForm({
            name: item.name || "",
            email: item.email || "",
            graduationYear: item.graduation_year || "",
            company: item.company || "",
            designation: item.designation || ""
        });

        setShowForm(true);
    };

    // Add or Update Alumni
    const handleSubmit = async (e) => {
        e.preventDefault();

        try {
            const payload = {
                ...form,
                graduationYear: form.graduationYear
                    ? Number(form.graduationYear)
                    : null
            };

            if (editingId) {
                await api.put(`/alumni/${editingId}`, payload);
                alert("Alumni updated successfully!");
            } else {
                await api.post("/alumni", payload);
                alert("Alumni added successfully!");
            }

            setShowForm(false);
            setForm(initialForm);
            setEditingId(null);

            await fetchAlumni();

        } catch (err) {
            alert(
                err.response?.data?.message ||
                "Unable to save alumni."
            );
        }
    };

    // Delete Alumni
    const handleDelete = async (id) => {
        const confirmDelete = window.confirm(
            "Are you sure you want to delete this alumni?"
        );

        if (!confirmDelete) return;

        try {
            await api.delete(`/alumni/${id}`);

            alert("Alumni deleted successfully!");

            await fetchAlumni();

        } catch (err) {
            alert(
                err.response?.data?.message ||
                "Unable to delete alumni."
            );
        }
    };

    // Send or Resend Invitation
    const handleSendInvitation = async (item) => {
        const durationHours = Number(durations[item.id] || 48);

        const selectedDuration = durationOptions.find(
            option => option.value === durationHours
        );

        const confirmSend = window.confirm(
            `Send invitation to ${item.name}?\n\nValidity: ${selectedDuration.label}\n\nResending will generate a fresh invitation link.`
        );

        if (!confirmSend) return;

        try {
            setSendingId(item.id);

            const response = await api.post(
                `/alumni/${item.id}/invite`,
                { durationHours }
            );

            alert(
                response.data.message ||
                "Invitation sent successfully!"
            );

            await fetchAlumni();

        } catch (err) {
            alert(
                err.response?.data?.message ||
                "Unable to send invitation."
            );
        } finally {
            setSendingId(null);
        }
    };

    const inputStyle = {
        width: "100%",
        padding: "11px",
        marginTop: "6px",
        marginBottom: "14px",
        border: "1px solid #ddd",
        borderRadius: "7px",
        boxSizing: "border-box"
    };

    const buttonStyle = {
        padding: "9px 16px",
        border: "none",
        borderRadius: "6px",
        cursor: "pointer",
        marginRight: "7px"
    };

    return (
        <div style={{ padding: "30px" }}>

            <h1>Alumni Directory</h1>

            <p>Manage and view registered alumni.</p>

            {/* Search and Add */}
            <div style={{
                display: "flex",
                justifyContent: "space-between",
                gap: "15px",
                flexWrap: "wrap",
                margin: "25px 0"
            }}>

                <input
                    type="text"
                    placeholder="Search by name, email or company..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    style={{
                        padding: "12px",
                        width: "100%",
                        maxWidth: "450px",
                        border: "1px solid #ddd",
                        borderRadius: "8px"
                    }}
                />

                <button
                    onClick={handleAdd}
                    style={{
                        ...buttonStyle,
                        background: "#2563eb",
                        color: "white"
                    }}
                >
                    + Add Alumni
                </button>

            </div>

            {/* Add / Edit Form */}
            {showForm && (
                <div style={{
                    padding: "22px",
                    marginBottom: "25px",
                    border: "1px solid #ddd",
                    borderRadius: "10px",
                    maxWidth: "600px"
                }}>

                    <h2>
                        {editingId ? "Edit Alumni" : "Register New Alumni"}
                    </h2>

                    <form onSubmit={handleSubmit}>

                        <label>Full Name *</label>
                        <input
                            name="name"
                            value={form.name}
                            onChange={handleChange}
                            required
                            style={inputStyle}
                        />

                        <label>Email *</label>
                        <input
                            type="email"
                            name="email"
                            value={form.email}
                            onChange={handleChange}
                            required
                            style={inputStyle}
                        />

                        <label>Graduation Year</label>
                        <input
                            type="number"
                            name="graduationYear"
                            value={form.graduationYear}
                            onChange={handleChange}
                            min="1900"
                            max="2100"
                            style={inputStyle}
                        />

                        <label>Company</label>
                        <input
                            name="company"
                            value={form.company}
                            onChange={handleChange}
                            style={inputStyle}
                        />

                        <label>Designation</label>
                        <input
                            name="designation"
                            value={form.designation}
                            onChange={handleChange}
                            style={inputStyle}
                        />

                        <button
                            type="submit"
                            style={{
                                ...buttonStyle,
                                background: "#16a34a",
                                color: "white"
                            }}
                        >
                            {editingId ? "Update Alumni" : "Save Alumni"}
                        </button>

                        <button
                            type="button"
                            onClick={() => setShowForm(false)}
                            style={{
                                ...buttonStyle,
                                background: "#e5e7eb"
                            }}
                        >
                            Cancel
                        </button>

                    </form>
                </div>
            )}

            {/* Alumni Table */}
            <div style={{ overflowX: "auto" }}>

                <table
                    width="100%"
                    cellPadding="14"
                    style={{
                        borderCollapse: "collapse",
                        minWidth: "1250px"
                    }}
                >

                    <thead>
                        <tr style={{
                            background: "#eef2ff",
                            textAlign: "left"
                        }}>
                            <th>Name</th>
                            <th>Email</th>
                            <th>Graduation Year</th>
                            <th>Company</th>
                            <th>Designation</th>
                            <th>Invitation Status</th>
                            <th>Validity</th>
                            <th>Actions</th>
                        </tr>
                    </thead>

                    <tbody>

                        {loading ? (
                            <tr>
                                <td colSpan="8" style={{ textAlign: "center" }}>
                                    Loading alumni...
                                </td>
                            </tr>
                        ) : error ? (
                            <tr>
                                <td colSpan="8" style={{
                                    textAlign: "center",
                                    color: "red"
                                }}>
                                    {error}
                                </td>
                            </tr>
                        ) : alumni.length === 0 ? (
                            <tr>
                                <td colSpan="8" style={{ textAlign: "center" }}>
                                    No alumni found.
                                </td>
                            </tr>
                        ) : (
                            alumni.map((item) => (
                                <tr
                                    key={item.id}
                                    style={{
                                        borderBottom: "1px solid #ddd"
                                    }}
                                >
                                    <td>{item.name}</td>

                                    <td>{item.email}</td>

                                    <td>{item.graduation_year || "-"}</td>

                                    <td>{item.company || "-"}</td>

                                    <td>{item.designation || "-"}</td>

                                    <td>
                                        <span style={{
                                            padding: "5px 9px",
                                            borderRadius: "5px",
                                            background:
                                                item.invitation_status === "INVITATION_SENT"
                                                    ? "#dcfce7"
                                                    : "#f3f4f6",
                                            color:
                                                item.invitation_status === "INVITATION_SENT"
                                                    ? "#15803d"
                                                    : "#374151"
                                        }}>
                                            {item.invitation_status || "NOT_INVITED"}
                                        </span>
                                    </td>

                                    {/* Invitation Duration */}
                                    <td>
                                        <select
                                            value={durations[item.id] || 48}
                                            onChange={(e) => setDurations({
                                                ...durations,
                                                [item.id]: Number(e.target.value)
                                            })}
                                            style={{
                                                padding: "8px",
                                                border: "1px solid #ddd",
                                                borderRadius: "6px",
                                                cursor: "pointer"
                                            }}
                                        >
                                            {durationOptions.map(option => (
                                                <option
                                                    key={option.value}
                                                    value={option.value}
                                                >
                                                    {option.label}
                                                </option>
                                            ))}
                                        </select>
                                    </td>

                                    <td>

                                        <button
                                            onClick={() => handleSendInvitation(item)}
                                            disabled={sendingId === item.id}
                                            style={{
                                                ...buttonStyle,
                                                background: "#16a34a",
                                                color: "white",
                                                opacity: sendingId === item.id ? 0.6 : 1
                                            }}
                                        >
                                            {sendingId === item.id
                                                ? "Sending..."
                                                : item.invitation_status === "INVITATION_SENT"
                                                    ? "Resend Invite"
                                                    : "Send Invite"}
                                        </button>

                                        <button
                                            onClick={() => handleEdit(item)}
                                            style={{
                                                ...buttonStyle,
                                                background: "#dbeafe"
                                            }}
                                        >
                                            Edit
                                        </button>

                                        <button
                                            onClick={() => handleDelete(item.id)}
                                            style={{
                                                ...buttonStyle,
                                                background: "#fee2e2",
                                                color: "#dc2626"
                                            }}
                                        >
                                            Delete
                                        </button>

                                    </td>
                                </tr>
                            ))
                        )}

                    </tbody>

                </table>

            </div>

        </div>
    );
}

export default AlumniDirectory;