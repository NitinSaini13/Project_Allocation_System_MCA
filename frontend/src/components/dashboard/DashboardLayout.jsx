
import { useState } from "react";
import { Outlet } from "react-router-dom";

import Sidebar from "./Sidebar";
import Topbar from "./Topbar";

function DashboardLayout() {
    const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
    const [desktopCollapsed, setDesktopCollapsed] = useState(false);

    return (
        <div className="flex h-screen overflow-hidden bg-[#F5F7FB]">
            {/* Left Sidebar */}
            <Sidebar
                mobileOpen={mobileSidebarOpen}
                onCloseMobile={() => setMobileSidebarOpen(false)}
                collapsed={desktopCollapsed}
                onToggleCollapse={() => setDesktopCollapsed((prev) => !prev)}
            />

            {/* Main Dashboard Area */}
            <div className="flex min-w-0 flex-1 flex-col">
                {/* Top Navigation */}
                <Topbar onOpenMobileMenu={() => setMobileSidebarOpen(true)} />

                {/* Page Content */}
                <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
                    <Outlet />
                </main>
            </div>
        </div>
    );
}

export default DashboardLayout;
