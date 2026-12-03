import React, { useState, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import SubscriptionBanner from '../ui/SubscriptionBanner';
import NewOrderAlert from '../orders/NewOrderAlert';
import { cn } from '../../utils/cn';

export default function DashboardLayout() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('df-sidebar-collapsed') === '1');
  const location = useLocation();

  useEffect(() => {
    setIsSidebarOpen(false);
  }, [location.pathname]);

  const toggleCollapse = () => {
    setCollapsed((prev) => {
      localStorage.setItem('df-sidebar-collapsed', prev ? '0' : '1');
      return !prev;
    });
  };

  return (
    <div className="min-h-screen bg-background">
      <Sidebar
        isOpen={isSidebarOpen}
        setIsOpen={setIsSidebarOpen}
        collapsed={collapsed}
        onToggleCollapse={toggleCollapse}
      />

      <div className={cn("flex min-h-screen flex-col transition-[padding] duration-300", collapsed ? "lg:pl-[84px]" : "lg:pl-[264px]")}>
        <Topbar setIsSidebarOpen={setIsSidebarOpen} onToggleCollapse={toggleCollapse} collapsed={collapsed} />

        <main className="flex-1 overflow-x-hidden p-4 md:p-6">
          <div className="mx-auto w-full max-w-[1400px] space-y-5">
            <SubscriptionBanner />
            <Outlet />
            <NewOrderAlert mode="vendor" />
          </div>
        </main>
      </div>
    </div>
  );
}
