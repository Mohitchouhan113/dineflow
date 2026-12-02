import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import AdminSidebar from './AdminSidebar';
import Topbar from './Topbar';
import { cn } from '../../utils/cn';

export default function AdminLayout() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('df-sidebar-collapsed') === '1');

  const toggleCollapse = () => {
    setCollapsed((prev) => {
      localStorage.setItem('df-sidebar-collapsed', prev ? '0' : '1');
      return !prev;
    });
  };

  return (
    <div className="min-h-screen bg-background">
      <AdminSidebar
        isOpen={isSidebarOpen}
        setIsOpen={setIsSidebarOpen}
        collapsed={collapsed}
        onToggleCollapse={toggleCollapse}
      />
      <div className={cn("flex min-h-screen flex-col transition-[padding] duration-300", collapsed ? "lg:pl-[84px]" : "lg:pl-[264px]")}>
        <Topbar setIsSidebarOpen={setIsSidebarOpen} onToggleCollapse={toggleCollapse} collapsed={collapsed} />
        <main className="flex-1 overflow-x-hidden p-4 md:p-6">
          <div className="mx-auto w-full max-w-[1400px] space-y-5">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
