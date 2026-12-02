import React, { useState, useEffect, useCallback } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard, ShoppingBag, Utensils, ListTree, Users, QrCode,
  TrendingUp, Settings, CreditCard, LogOut, Store, ChevronsLeft, ChevronsRight, ExternalLink,
} from 'lucide-react';
import { cn } from '../../utils/cn';
import socket from '../../socket/socket';
import api from '../../api/axios';

const navItems = [
  { icon: LayoutDashboard, label: 'Overview', path: '/vendor/dashboard' },
  { icon: ShoppingBag, label: 'Orders', path: '/vendor/orders' },
  { icon: Utensils, label: 'Menu', path: '/vendor/menu' },
  { icon: ListTree, label: 'Categories', path: '/vendor/categories' },
  { icon: Users, label: 'Chefs', path: '/vendor/chefs' },
  { icon: QrCode, label: 'Tables & QR', path: '/vendor/tables' },
  { icon: TrendingUp, label: 'Analytics', path: '/vendor/analytics' },
  { icon: CreditCard, label: 'Billing', path: '/vendor/billing' },
  { icon: Settings, label: 'Settings', path: '/vendor/settings' },
];

export default function Sidebar({ isOpen, setIsOpen, collapsed = false, onToggleCollapse }) {
  const navigate = useNavigate();
  const [vendorInfo, setVendorInfo] = useState({
    restaurantName: 'Restaurant',
    city: '',
    isOpen: true,
  });

  const fetchVendorInfo = useCallback(async () => {
    try {
      const res = await api.get('/api/vendor/info');
      setVendorInfo({
        restaurantName: res.data.restaurantName || 'Restaurant',
        city: res.data.city || '',
        isOpen: res.data.isOpen !== false,
      });
      const user = JSON.parse(localStorage.getItem('user') || '{}');
      user.vendorRestaurantName = res.data.restaurantName;
      user.vendorCity = res.data.city;
      user.vendorIsOpen = res.data.isOpen;
      localStorage.setItem('user', JSON.stringify(user));
    } catch (err) {
      const user = JSON.parse(localStorage.getItem('user') || '{}');
      if (user.vendorRestaurantName) {
        setVendorInfo({
          restaurantName: user.vendorRestaurantName,
          city: user.vendorCity || '',
          isOpen: user.vendorIsOpen !== false,
        });
      }
    }
  }, []);

  useEffect(() => { fetchVendorInfo(); }, [fetchVendorInfo]);

  useEffect(() => {
    const handler = () => fetchVendorInfo();
    window.addEventListener('vendor-settings-updated', handler);
    return () => window.removeEventListener('vendor-settings-updated', handler);
  }, [fetchVendorInfo]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    socket.disconnect();
    navigate('/login');
  };

  const utilities = [
    { icon: ExternalLink, label: 'View live menu', action: () => window.open('/vendor/tables', '_self') },
  ];

  return (
    <>
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-gray-900/30 backdrop-blur-sm lg:hidden"
            onClick={() => setIsOpen(false)}
          />
        )}
      </AnimatePresence>

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-[264px] flex-col border-r border-border bg-surface transition-[width,transform] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]",
          !isOpen && "-translate-x-full",
          isOpen && "translate-x-0",
          "lg:translate-x-0",
          collapsed ? "lg:w-[84px]" : "lg:w-[264px]"
        )}
      >
        {/* Brand */}
        <div className={cn("flex h-16 shrink-0 items-center border-b border-border", collapsed ? "lg:justify-center lg:px-0 px-5" : "px-5")}>
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary shadow-primary-soft">
              <Utensils className="h-[18px] w-[18px] text-white" strokeWidth={2.4} />
            </div>
            <div className={cn("min-w-0 leading-tight", collapsed && "lg:hidden")}>
              <span className="block truncate text-[17px] font-extrabold tracking-tight text-text-primary">DineFlow</span>
              <span className="block truncate text-[11px] font-medium text-text-secondary">{vendorInfo.restaurantName}</span>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-4">
          <p className={cn("section-label mb-2 px-3", collapsed && "lg:hidden")}>Workspace</p>
          <div className="space-y-1">
            {navItems.map((item) => (
              <NavLink
                key={item.path}
                to={item.path}
                title={collapsed ? item.label : undefined}
                onClick={() => setIsOpen(false)}
                className={({ isActive }) => cn(
                  "group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13.5px] font-medium transition-colors",
                  collapsed && "lg:justify-center lg:px-0",
                  isActive
                    ? "bg-primary-soft text-primary"
                    : "text-text-secondary hover:bg-surface-muted hover:text-text-primary"
                )}
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={cn(
                        "absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-primary transition-opacity",
                        isActive ? "opacity-100" : "opacity-0"
                      )}
                    />
                    <item.icon
                      className={cn("h-[18px] w-[18px] shrink-0", isActive ? "text-primary" : "text-text-muted group-hover:text-text-secondary")}
                      strokeWidth={2}
                    />
                    <span className={cn("truncate", collapsed && "lg:hidden")}>{item.label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </div>

          <div className={cn("mt-6", collapsed && "lg:hidden")}>
            <p className="section-label mb-2 px-3">Tools</p>
            {utilities.map((item, i) => (
              <button
                key={i}
                onClick={item.action}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-[13.5px] font-medium text-text-secondary transition-colors hover:bg-surface-muted hover:text-text-primary"
              >
                <item.icon className="h-[18px] w-[18px] shrink-0 text-text-muted" strokeWidth={2} />
                {item.label}
              </button>
            ))}
          </div>
        </nav>

        {/* Footer */}
        <div className="shrink-0 border-t border-border p-3">
          <div className={cn(
            "flex items-center gap-3 rounded-xl border border-border bg-surface-muted p-2.5",
            collapsed && "lg:justify-center lg:border-0 lg:bg-transparent lg:p-0"
          )}>
            <div className="relative shrink-0">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white border border-border">
                <Store className="h-4 w-4 text-text-secondary" />
              </div>
              <span className={cn(
                "absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white",
                vendorInfo.isOpen ? "bg-success" : "bg-text-muted"
              )} />
            </div>
            <div className={cn("min-w-0 flex-1", collapsed && "lg:hidden")}>
              <p className="truncate text-[13px] font-semibold text-text-primary">{vendorInfo.restaurantName}</p>
              <p className="mt-0.5 flex items-center gap-1.5 truncate text-[11.5px] text-text-secondary">
                <span className={vendorInfo.isOpen ? "font-medium text-success" : "font-medium text-danger"}>
                  {vendorInfo.isOpen ? 'Open now' : 'Closed'}
                </span>
                {vendorInfo.city && <><span className="h-1 w-1 rounded-full bg-text-muted" />{vendorInfo.city}</>}
              </p>
            </div>
          </div>

          <div className={cn("mt-2 flex items-center gap-1", collapsed && "lg:flex-col")}>
            <button
              onClick={handleLogout}
              className={cn(
                "flex flex-1 items-center justify-center gap-2 rounded-lg py-2 text-[13px] font-medium text-text-secondary transition-colors hover:bg-danger-soft hover:text-danger",
                collapsed && "lg:flex-none lg:w-full"
              )}
            >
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
