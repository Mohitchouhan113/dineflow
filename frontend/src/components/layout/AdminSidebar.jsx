import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { LayoutDashboard, Store, CreditCard, TrendingUp, LogOut, Shield, ChevronsLeft, ChevronsRight, Package, Megaphone } from 'lucide-react';
import { cn } from '../../utils/cn';
import socket from '../../socket/socket';
import { clearAuth, readAuth } from '../../utils/authStorage';

const navItems = [
  { icon: LayoutDashboard, label: 'Overview', path: '/admin/dashboard' },
  { icon: Store, label: 'Vendors', path: '/admin/vendors' },
  { icon: CreditCard, label: 'Payments', path: '/admin/payments' },
  { icon: Package, label: 'Plans & Offers', path: '/admin/plans' },
  { icon: Megaphone, label: 'Broadcasts', path: '/admin/broadcasts' },
  { icon: TrendingUp, label: 'Analytics', path: '/admin/analytics' },
];

export default function AdminSidebar({ isOpen, setIsOpen, collapsed = false, onToggleCollapse }) {
  const navigate = useNavigate();

  const handleLogout = () => {
    clearAuth();
    socket.disconnect();
    navigate('/login');
  };

  const user = readAuth('admin').user || {};

  return (
    <>
      <AnimatePresence>
        {isOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-gray-900/30 backdrop-blur-sm lg:hidden" onClick={() => setIsOpen(false)} />
        )}
      </AnimatePresence>

      <aside className={cn(
        "fixed inset-y-0 left-0 z-50 flex w-[264px] flex-col border-r border-border bg-surface transition-[width,transform] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]",
        !isOpen && "-translate-x-full", isOpen && "translate-x-0", "lg:translate-x-0",
        collapsed ? "lg:w-[84px]" : "lg:w-[264px]"
      )}>
        <div className={cn("flex h-16 shrink-0 items-center border-b border-border", collapsed ? "lg:justify-center lg:px-0 px-5" : "px-5")}>
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary shadow-primary-soft">
              <Shield className="h-[18px] w-[18px] text-white" strokeWidth={2.4} />
            </div>
            <div className={cn("min-w-0 leading-tight", collapsed && "lg:hidden")}>
              <span className="block truncate text-[17px] font-extrabold tracking-tight text-text-primary">DineFlow</span>
              <span className="block truncate text-[11px] font-medium text-text-secondary">Platform Console</span>
            </div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4">
          <p className={cn("section-label mb-2 px-3", collapsed && "lg:hidden")}>Administration</p>
          <div className="space-y-1">
            {navItems.map((item) => (
              <NavLink key={item.path} to={item.path} onClick={() => setIsOpen(false)}
                title={collapsed ? item.label : undefined}
                className={({ isActive }) => cn(
                  "group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13.5px] font-medium transition-colors",
                  collapsed && "lg:justify-center lg:px-0",
                  isActive ? "bg-primary-soft text-primary" : "text-text-secondary hover:bg-surface-muted hover:text-text-primary"
                )}>
                {({ isActive }) => (
                  <>
                    <span className={cn(
                      "absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-primary transition-opacity",
                      isActive ? "opacity-100" : "opacity-0"
                    )} />
                    <item.icon className={cn("h-[18px] w-[18px] shrink-0", isActive ? "text-primary" : "text-text-muted group-hover:text-text-secondary")} strokeWidth={2} />
                    <span className={cn("truncate", collapsed && "lg:hidden")}>{item.label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </div>
        </nav>

        <div className="shrink-0 border-t border-border p-3">
          <div className={cn(
            "flex items-center gap-3 rounded-xl border border-border bg-surface-muted p-2.5",
            collapsed && "lg:justify-center lg:border-0 lg:bg-transparent lg:p-0"
          )}>
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft">
              <Shield className="h-4 w-4 text-primary" />
            </div>
            <div className={cn("min-w-0 flex-1", collapsed && "lg:hidden")}>
              <p className="truncate text-[13px] font-semibold text-text-primary">{user?.name || 'Super Admin'}</p>
              <p className="mt-0.5 truncate text-[11.5px] font-medium text-text-secondary">Super Admin</p>
            </div>
          </div>

          <div className={cn("mt-2 flex items-center gap-1", collapsed && "lg:flex-col")}>
            <button onClick={handleLogout}
              className={cn(
                "flex flex-1 items-center justify-center gap-2 rounded-lg py-2 text-[13px] font-medium text-text-secondary transition-colors hover:bg-danger-soft hover:text-danger",
                collapsed && "lg:flex-none lg:w-full"
              )}>
              <LogOut className="h-4 w-4" />
              <span className={cn(collapsed && "lg:hidden")}>Sign Out</span>
            </button>
            <button
              onClick={onToggleCollapse}
              className="hidden h-8 w-8 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-surface-muted hover:text-text-primary lg:flex"
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <ChevronsRight className="h-4 w-4" /> : <ChevronsLeft className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
