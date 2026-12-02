import React, { useState, useCallback, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Menu, Search, X, ChevronDown, User, LogOut, Settings, Mail, Briefcase, Building2, PanelLeft, Bell, ArrowLeft } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import NotificationBell from '../ui/NotificationBell';
import SoundAlertsToggle from '../ui/SoundAlertsToggle';
import { Modal } from '../ui/Modal';
import socket from '../../socket/socket';
import { cn } from '../../utils/cn';

const ROLE_LABELS = {
  vendorAdmin: 'Vendor Admin',
  chef: 'Chef',
  superAdmin: 'Super Admin',
};

function getUser() {
  try {
    const raw = localStorage.getItem('user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function getInitials(name) {
  if (!name) return '?';
  return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
}

export default function Topbar({ setIsSidebarOpen, onToggleCollapse, collapsed }) {
  const navigate = useNavigate();
  const location = useLocation();
  const dropdownRef = useRef(null);

  const [user, setUser] = useState(getUser);
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const sync = () => setUser(getUser());
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  useEffect(() => { setUser(getUser()); }, [location.pathname]);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(t);
  }, []);

  const displayName = user?.name || 'Admin User';
  const displayEmail = user?.email || '';
  const displayRole = ROLE_LABELS[user?.role] || user?.role || 'Vendor';

  const getInitialSearch = () => {
    const params = new URLSearchParams(location.search);
    return params.get('search') || '';
  };

  const [searchQuery, setSearchQuery] = useState(getInitialSearch);

  const handleSearchSubmit = useCallback((e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const query = searchQuery.trim();
      if (!query) return;
      const encoded = encodeURIComponent(query);
      const upper = query.toUpperCase();
      const base = location.pathname.startsWith('/admin') ? '/admin' : '/vendor';
      if (upper.startsWith('T') || upper.startsWith('ORD') || upper.startsWith('#')) {
        navigate(`${base}/orders?search=${encoded}`);
      } else {
        navigate(`${base}/menu?search=${encoded}`);
      }
    }
  }, [searchQuery, navigate, location.pathname]);

  const clearSearch = useCallback(() => {
    setSearchQuery('');
    if (location.pathname.match(/\/(vendor|admin)\/(menu|orders|vendors)/)) {
      const params = new URLSearchParams(location.search);
      params.delete('search');
      const qs = params.toString();
      navigate(location.pathname + (qs ? `?${qs}` : ''), { replace: true });
    }
  }, [location, navigate]);

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  useEffect(() => {
    if (!dropdownOpen) return;
    const handler = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) setDropdownOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [dropdownOpen]);

  useEffect(() => {
    if (!dropdownOpen) return;
    const handler = (e) => { if (e.key === 'Escape') setDropdownOpen(false); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [dropdownOpen]);

  const handleLogout = () => {
    setDropdownOpen(false);
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    socket.disconnect();
    navigate('/login');
  };

  const isAreaRoot = /^\/(vendor|admin)\/dashboard\/?$/.test(location.pathname);
  const backFallback = location.pathname.startsWith('/admin') ? '/admin/dashboard' : '/vendor/dashboard';

  const handleBack = () => {
    const idx = window.history.state?.idx;
    if (typeof idx === 'number' && idx > 0) {
      navigate(-1);
    } else {
      navigate(backFallback, { replace: true });
    }
  };

  const dateLabel = now.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  const timeLabel = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

  return (
    <>
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-border bg-surface px-4 md:px-6">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <button
            className="rounded-lg p-2 text-text-secondary transition-colors hover:bg-surface-muted hover:text-text-primary lg:hidden"
            onClick={() => setIsSidebarOpen(true)}
            aria-label="Open navigation"
          >
            <Menu className="h-5 w-5" />
          </button>

          <button
            className="hidden rounded-lg p-2 text-text-secondary transition-colors hover:bg-surface-muted hover:text-text-primary lg:flex"
            onClick={onToggleCollapse}
            aria-label="Toggle sidebar"
          >
            <PanelLeft className={cn("h-[18px] w-[18px]", collapsed && "text-primary")} />
          </button>

          {!isAreaRoot && (
            <button
              type="button"
              onClick={handleBack}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-[12.5px] font-semibold text-text-secondary transition-colors hover:border-border-strong hover:bg-surface-muted hover:text-text-primary"
              aria-label="Go back"
              title="Go back"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">Back</span>
            </button>
          )}

          <div className="relative hidden w-full max-w-[380px] md:block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
            <input
              type="text"
              placeholder="Search orders, menus, vendors..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={handleSearchSubmit}
              className="h-10 w-full rounded-lg border border-transparent bg-surface-subtle pl-9 pr-9 text-sm text-text-primary placeholder:text-text-muted outline-none transition-all focus:border-border focus:bg-surface focus:ring-2 focus:ring-primary/15"
            />
            {searchQuery && (
              <button
                onClick={clearSearch}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-text-muted transition-colors hover:text-text-primary"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 md:gap-3">
          <div className="hidden items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-[12.5px] font-medium text-text-secondary xl:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-success" />
            {dateLabel}
            <span className="text-border-strong">•</span>
            <span className="tabular-nums text-text-primary">{timeLabel}</span>
          </div>

          <SoundAlertsToggle />

          <NotificationBell />

          <div className="mx-1 hidden h-6 w-px bg-border sm:block" />

          <div className="relative" ref={dropdownRef}>
            <button
              onClick={() => setDropdownOpen(!dropdownOpen)}
              className="flex items-center gap-2.5 rounded-lg p-1 pr-1.5 transition-colors hover:bg-surface-muted sm:pr-2.5"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-soft text-[12px] font-bold text-primary ring-1 ring-primary/10">
                {getInitials(displayName)}
              </div>
              <div className="hidden flex-col items-start leading-tight sm:flex">
                <span className="text-[13px] font-semibold text-text-primary">{displayName}</span>
                <span className="text-[11px] font-medium text-text-secondary">{displayRole}</span>
              </div>
              <ChevronDown className={cn("hidden h-3.5 w-3.5 text-text-muted transition-transform sm:block", dropdownOpen && "rotate-180")} />
            </button>

            <AnimatePresence>
              {dropdownOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.98 }}
                  transition={{ duration: 0.14, ease: 'easeOut' }}
                  className="absolute right-0 top-full z-50 mt-2 w-64 overflow-hidden rounded-xl border border-border bg-surface shadow-popover"
                >
                  <div className="border-b border-border px-4 py-3.5">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-soft text-sm font-bold text-primary">
                        {getInitials(displayName)}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-text-primary">{displayName}</p>
                        <p className="truncate text-xs text-text-secondary">{displayEmail}</p>
                      </div>
                    </div>
                    <span className="mt-2.5 inline-block rounded-md bg-primary-soft px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary">
                      {displayRole}
                    </span>
                  </div>

                  <div className="p-1.5">
                    <button
                      onClick={() => { setDropdownOpen(false); setProfileModalOpen(true); }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium text-text-secondary transition-colors hover:bg-surface-muted hover:text-text-primary"
                    >
                      <User className="h-4 w-4 text-text-muted" />
                      Profile
                    </button>
                    {user?.role === 'vendorAdmin' && (
                      <button
                        onClick={() => { setDropdownOpen(false); navigate('/vendor/settings'); }}
                        className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium text-text-secondary transition-colors hover:bg-surface-muted hover:text-text-primary"
                      >
                        <Settings className="h-4 w-4 text-text-muted" />
                        Settings
                      </button>
                    )}
                    <div className="my-1 border-t border-border" />
                    <button
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium text-danger transition-colors hover:bg-danger-soft"
                    >
                      <LogOut className="h-4 w-4" />
                      Sign Out
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </header>

      <Modal isOpen={profileModalOpen} onClose={() => setProfileModalOpen(false)} title="Your profile">
        <div className="space-y-5">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary-soft text-lg font-bold text-primary">
              {getInitials(displayName)}
            </div>
            <div>
              <h3 className="text-lg font-bold text-text-primary">{displayName}</h3>
              <span className="mt-1 inline-block rounded-md bg-primary-soft px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary">
                {displayRole}
              </span>
            </div>
          </div>

          <div className="divide-y divide-[#F3F4F6] overflow-hidden rounded-xl border border-border">
            <InfoRow icon={Mail} label="Email" value={displayEmail || '—'} />
            <InfoRow icon={Briefcase} label="Role" value={displayRole} />
            {user?.vendorId && <InfoRow icon={Building2} label="Vendor ID" value={user.vendorId} mono />}
          </div>
        </div>
      </Modal>
    </>
  );
}

function InfoRow({ icon: Icon, label, value, mono }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-muted">
        <Icon className="h-4 w-4 text-text-muted" />
      </div>
      <div className="min-w-0">
        <p className="text-[11px] font-medium uppercase tracking-wider text-text-muted">{label}</p>
        <p className={cn("truncate text-sm font-medium text-text-primary", mono && "font-mono text-xs")}>{value}</p>
      </div>
    </div>
  );
}
