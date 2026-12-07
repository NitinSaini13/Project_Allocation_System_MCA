import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { UserRound, GraduationCap, Users, FolderKanban, Pencil, Save, X, ArrowRight } from "lucide-react";
import { getMyProfile, updateMyProfile } from "../../services/directoryService";
import formatStatusLabel from "../../utils/formatLabel";

const Field = ({ label, value }) => <div><p className="text-xs font-medium uppercase tracking-wide text-slate-400">{label}</p><p className="mt-1 text-sm font-semibold text-slate-800">{value || "Not available"}</p></div>;

export default function StudentProfile() {
    const [profile, setProfile] = useState(null);
    const [form, setForm] = useState({});
    const [editing, setEditing] = useState(false);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const load = async () => {
        try { const data = await getMyProfile(); setProfile(data.profile); setForm({ name: data.profile.name, mobile: data.profile.mobile || "", alternateEmail: data.profile.alternateEmail || "" }); }
        catch (e) { setError(e.response?.data?.message || "Unable to load your profile."); }
        finally { setLoading(false); }
    };
    useEffect(() => {
        let active = true;
        getMyProfile()
            .then((data) => {
                if (!active) return;
                setProfile(data.profile);
                setForm({
                    name: data.profile.name,
                    mobile: data.profile.mobile || "",
                    alternateEmail: data.profile.alternateEmail || ""
                });
            })
            .catch((e) => {
                if (!active) return;
                setError(e.response?.data?.message || "Unable to load your profile.");
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, []);
    const save = async (e) => {
        e.preventDefault(); setSaving(true); setError("");
        try { await updateMyProfile(form); setNotice("Your personal information has been updated."); setEditing(false); await load(); }
        catch (e) { setError(e.response?.data?.message || "Unable to update profile."); }
        finally { setSaving(false); }
    };
    if (loading) return <div className="rounded-2xl bg-white p-12 text-center text-sm text-slate-500">Loading your profile…</div>;
    if (!profile) return <div className="rounded-xl bg-red-50 p-5 text-sm text-red-700">{error || "Profile unavailable."}</div>;
    const sections = [
        { title: "Academic Information", icon: GraduationCap, fields: [["College ID", profile.collegeId], ["Department", profile.department], ["Course", profile.course], ["Academic batch", profile.batch], ["Current semester", profile.semester], ["Last Excel sync", profile.excelSyncedAt ? new Date(profile.excelSyncedAt).toLocaleString() : "Not synced"]] },
        { title: "Team Information", icon: Users, fields: [["Team name", profile.teamName], ["Team code", profile.teamCode], ["Your role", profile.isTeamLeader ? "Team Leader" : profile.teamId ? "Team Member" : "Not assigned"], ["Assigned faculty", profile.assignedFacultyName || "No faculty assigned"]] },
        { title: "Project Information", icon: FolderKanban, fields: [["Project title", profile.project?.projectTitle], ["Project ID", profile.project?.projectId], ["Assigned faculty", profile.project ? (profile.assignedFacultyName || "No faculty assigned") : "Not available"], ["Project status", formatStatusLabel(profile.project?.projectStatus, "")], ["Allocation type", formatStatusLabel(profile.project?.allocationType, "")]] }
    ];
    return <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-[.16em] text-blue-700">My account</p><h1 className="mt-1 text-2xl font-bold text-[#0B1B5A]">Student Profile</h1><p className="mt-1 text-sm text-slate-500">Your personal, academic, team and project information.</p></div><button onClick={()=>{setEditing(!editing);setNotice("");}} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">{editing?<><X size={16}/> Cancel</>:<><Pencil size={16}/> Edit profile</>}</button></div>
        {notice && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</div>}
        {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div className="flex flex-wrap items-center gap-4 bg-gradient-to-r from-[#10265f] to-[#2852a7] p-6 text-white">
                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/15"><UserRound size={30}/></div>
                <div className="min-w-0 flex-1"><h2 className="text-xl font-bold">{profile.name}</h2><p className="mt-1 text-sm text-blue-100">{profile.collegeId} · MCA Student</p><p className="mt-1 text-xs text-blue-100">{profile.email}</p></div>
                <span className="rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold">Student Account</span>
            </div>
            <div className="p-6">
                <div className="mb-5 flex items-center gap-2"><UserRound size={18} className="text-blue-700"/><h3 className="font-bold text-slate-900">Personal Information</h3></div>
                {editing ? <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
                    {[["Full name","name"],["Mobile number","mobile"],["Alternate email","alternateEmail"]].map(([label,key])=><label key={key} className="text-sm font-medium text-slate-700">{label}<input required={key==="name"} type={key==="alternateEmail"?"email":"text"} value={form[key]||""} onChange={e=>setForm({...form,[key]:e.target.value})} className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5 outline-none focus:border-blue-400"/></label>)}
                    <div className="flex items-end"><button disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-[#23418F] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"><Save size={16}/>{saving?"Saving…":"Save changes"}</button></div>
                </form> : <div className="grid gap-5 sm:grid-cols-3"><Field label="Full name" value={profile.name}/><Field label="College email" value={profile.email}/><Field label="Mobile number" value={profile.mobile}/><Field label="Alternate email" value={profile.alternateEmail}/><Field label="College ID" value={profile.collegeId}/></div>}
            </div>
        </section>
        {sections.map(({title,icon:Icon,fields})=><section key={title} className="rounded-2xl border border-slate-200 bg-white p-6"><div className="mb-5 flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-2"><Icon size={19} className="text-blue-700"/><h3 className="font-bold text-slate-900">{title}</h3></div>{title==="Project Information" && !profile.project && <Link to="/student/projects" className="inline-flex items-center gap-1.5 rounded-xl bg-[#23418F] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#1b3475]">Browse & Select Project <ArrowRight size={14}/></Link>}</div><div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{fields.map(([label,value])=><Field key={label} label={label} value={value}/>)}</div>{title==="Team Information" && profile.teamMembers?.length>0 && <div className="mt-5 border-t border-slate-100 pt-4"><p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-400">Team members</p><div className="flex flex-wrap gap-2">{profile.teamMembers.map(m=><span key={m.id} className="rounded-full bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-800">{m.name}{m.isLeader ? " · Leader" : ""}</span>)}</div></div>}</section>)}
    </div>;
}
