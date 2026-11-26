
import { Outlet } from "react-router-dom";

import Sidebar from "./Sidebar";
import Topbar from "./Topbar";

function DashboardLayout() {
    return (
        <div className="flex h-screen overflow-hidden bg-[#F5F7FB]">

            {/* Left Sidebar */}
            <Sidebar />

            {/* Main Dashboard Area */}
            <div className="flex min-w-0 flex-1 flex-col">

                {/* Top Navigation */}
                <Topbar />

                {/* Page Content */}
                <main className="flex-1 overflow-y-auto p-5 md:p-8 lg:p-10">
                    <Outlet />
                </main>

            </div>
        </div>
    );
}

export default DashboardLayout;
