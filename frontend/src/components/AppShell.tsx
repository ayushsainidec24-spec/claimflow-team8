import React, { useMemo, useState } from 'react';
import { useClaimFlow } from '../context/ClaimFlowContext';
import type { AppRoute, LanguageCode, UserRole } from '../types';
import { Icon } from './Icon';

interface NavItem {
  id: string;
  label: string;
  icon: string;
  route: AppRoute;
  roles: UserRole[] | 'all';
  badge?: number;
}

interface AppShellProps {
  children: React.ReactNode;
  topbarLeft?: React.ReactNode;
  topbarRight?: React.ReactNode;
  showGlobalSearch?: boolean;
}

export function AppShell({
  children,
  topbarLeft,
  topbarRight,
  showGlobalSearch = true,
}: AppShellProps) {
  const {
    route,
    navigate,
    role,
    sidebarOpen,
    toggleSidebar,
    setSidebarOpen,
    darkMode,
    toggleDarkMode,
    language,
    setLanguage,
    claims,
    user,
    isAuthenticated,
    signOutUser,
  } = useClaimFlow();

  const [searchTerm, setSearchTerm] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);

  const pendingCount = useMemo(
    () =>
      claims.filter(
        (c) => c.stage === 'Registered' || c.stage === 'Under Review' || c.stage === 'Query Raised',
      ).length,
    [claims],
  );
  const pendingClaims = useMemo(
    () =>
      claims
        .filter((claim) => ['Registered', 'Under Review', 'Query Raised'].includes(claim.stage))
        .slice(0, 2),
    [claims],
  );

  const navItems: NavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: 'dashboard', route: 'dashboard', roles: 'all' },
    {
      id: 'claim-details',
      label: 'Cashless Claims',
      icon: 'assignment',
      route: 'claim-details',
      roles: 'all',
      badge: pendingCount,
    },
    {
      id: 'register-claim',
      label: 'Register Claim',
      icon: 'add_circle',
      route: 'register-claim',
      roles: ['Administrator', 'Desk Executive'],
    },
    {
      id: 'final-bill',
      label: 'Final Bill Engine',
      icon: 'receipt_long',
      route: 'final-bill',
      roles: ['Administrator', 'Desk Executive', 'Medical Officer', 'Senior Medical Officer'],
    },
    {
      id: 'documents-reports',
      label: 'Docs & Reports',
      icon: 'folder_open',
      route: 'documents-reports',
      roles: ['Administrator', 'Desk Executive', 'Medical Officer', 'Senior Medical Officer', 'Accounts', 'Insurer Viewer'],
    },
    {
      id: 'users-rbac',
      label: 'Users & RBAC',
      icon: 'admin_panel_settings',
      route: 'users-rbac',
      roles: ['Administrator'],
    },
  ];

  const searchResults = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return [];
    return claims
      .filter(
        (c) =>
          c.claimNumber.toLowerCase().includes(q) ||
          c.memberId.toLowerCase().includes(q) ||
          c.memberName.toLowerCase().includes(q) ||
          c.corporate.toLowerCase().includes(q) ||
          c.hospital.toLowerCase().includes(q),
      )
      .slice(0, 5);
  }, [claims, searchTerm]);

  const displayUserName = user?.name || user?.email || 'ClaimFlow User';
  const displayUserInitials = user?.name
    ? user.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : displayUserName.slice(0, 2).toUpperCase();

  const isNavAllowed = (item: NavItem) => item.roles === 'all' || item.roles.includes(role);

  return (
    <div className="min-h-screen flex bg-light-background dark:bg-dark-background text-light-on-background dark:text-dark-on-background">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 lg:hidden no-print"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Collapsible Role-Based Sidebar */}
      <aside
        className={`${
          sidebarOpen ? 'translate-x-0 flex' : '-translate-x-full hidden lg:hidden'
        } fixed lg:sticky top-0 left-0 z-40 w-64 shrink-0 h-screen bg-light-surface dark:bg-dark-surface border-r border-light-outline-variant dark:border-dark-outline-variant flex-col justify-between transition-transform duration-200 overflow-y-auto no-print`}
      >
        <div className="flex flex-col gap-gutter-md p-gutter-md">
          {/* Brand */}
          <div className="flex items-center justify-between px-2 py-1">
            <button
              type="button"
              onClick={() => navigate('landing')}
              className="flex items-center gap-2.5 text-left"
            >
              <div className="w-9 h-9 rounded-md bg-light-primary text-light-on-primary flex items-center justify-center shadow-sm shrink-0">
                <Icon name="health_and_safety" className="text-[20px]" />
              </div>
              <div>
                <div className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface leading-none">
                  ClaimFlow
                </div>
                <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Arogya Mitra TPA
                </div>
              </div>
            </button>
          </div>

          {/* Dynamic Navigation Menu */}
          <nav className="flex flex-col gap-1" aria-label="Main Navigation">
            {navItems.filter(isNavAllowed).map((item) => {
              const active = route === item.route;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    navigate(item.route);
                    if (window.innerWidth < 1024) setSidebarOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-md font-label text-label-lg transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon name={item.icon} className="text-[20px]" />
                    <span>{item.label}</span>
                  </span>
                  {item.badge !== undefined && (
                    <span className="px-2 py-0.5 rounded-full bg-warning-container text-on-warning-container font-label text-label-sm tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

        </div>

        {/* User Footer */}
        <div className="p-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-headline text-title-md shrink-0">
              {displayUserInitials}
            </div>
            <div className="min-w-0">
              <div className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface leading-tight truncate">
                {displayUserName}
              </div>
              <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                {user?.role || user?.branch || ''}
              </div>
            </div>
          </div>
          {isAuthenticated ? (
            <button
              type="button"
              onClick={() => void signOutUser()}
              aria-label="Sign out"
              title="Sign out"
              className="p-2 rounded-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high shrink-0"
            >
              <Icon name="logout" className="text-[20px]" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => navigate('login')}
              aria-label="Sign in"
              title="Sign in"
              className="p-2 rounded-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high shrink-0"
            >
              <Icon name="login" className="text-[20px]" />
            </button>
          )}
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Sticky Glassmorphic Topbar */}
        <header className="sticky top-0 z-20 h-16 px-gutter-md lg:px-gutter-lg border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface/90 dark:bg-dark-surface/90 backdrop-blur-md flex items-center justify-between gap-gutter-md no-print">
          <div className="flex items-center gap-gutter-sm lg:gap-gutter-md flex-1 min-w-0">
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label="Toggle sidebar"
              className="p-2 rounded-md hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container shrink-0"
            >
              <Icon name="menu" className="text-[22px]" />
            </button>

            {topbarLeft ? (
              <div className="min-w-0 flex-1">{topbarLeft}</div>
            ) : (
              showGlobalSearch && (
                <div className="relative flex-1 max-w-xl hidden sm:flex items-center">
                  <Icon
                    name="search"
                    className="absolute left-3 text-light-on-surface-variant dark:text-dark-on-surface-variant text-[20px]"
                  />
                  <input
                    type="search"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search Claim ID, Member ID, Corporate, or Mobile..."
                    className="w-full rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container pl-10 pr-4 py-2 font-body text-body-md text-light-on-surface dark:text-dark-on-surface outline-none focus:border-light-primary"
                  />
                  {searchResults.length > 0 && (
                    <div className="absolute left-0 right-0 top-12 rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant shadow-lg py-1 z-50">
                      {searchResults.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setSearchTerm('');
                            navigate('claim-details', item.id);
                          }}
                          className="w-full px-3.5 py-2 text-left hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="font-mono text-mono-md text-light-primary dark:text-dark-primary">
                              {item.claimNumber}
                            </div>
                            <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                              {item.memberName} · {item.corporate}
                            </div>
                          </div>
                          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                            {item.stage}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )
            )}
          </div>

          <div className="flex items-center gap-gutter-sm shrink-0">
            {topbarRight ? (
              topbarRight
            ) : (
              <>
                <select
                  aria-label="Language"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as LanguageCode)}
                  className="hidden md:block rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-2.5 py-1.5 font-label text-label-sm text-light-on-surface dark:text-dark-on-surface"
                >
                  <option value="EN">EN</option>
                  <option value="HI">HI</option>
                  <option value="TE">TE</option>
                </select>

                <button
                  type="button"
                  onClick={toggleDarkMode}
                  aria-label="Toggle dark mode"
                  className="w-10 h-10 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container flex items-center justify-center hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high transition-colors"
                >
                  <Icon name={darkMode ? 'light_mode' : 'dark_mode'} className="text-[20px]" />
                </button>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setNotifOpen((o) => !o)}
                    aria-label="Notifications"
                    className="w-10 h-10 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container flex items-center justify-center hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high transition-colors relative"
                  >
                    <Icon name="notifications" className="text-[20px]" />
                    <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-light-error" />
                  </button>
                  {notifOpen && (
                    <div className="absolute right-0 mt-2 w-80 rounded-lg bg-light-surface dark:bg-dark-surface border border-light-outline-variant dark:border-dark-outline-variant shadow-lg p-gutter-md z-50">
                      <div className="flex items-center justify-between mb-2">
                        <div className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                          SLA &amp; Claim Alerts
                        </div>
                        <button
                          type="button"
                          onClick={() => setNotifOpen(false)}
                          className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
                        >
                          <Icon name="close" className="text-[16px]" />
                        </button>
                      </div>
                      <div className="flex flex-col gap-2 font-body text-body-sm">
                        {pendingClaims.length ? (
                          pendingClaims.map((claim) => (
                            <button
                              key={claim.id}
                              type="button"
                              onClick={() => {
                                setNotifOpen(false);
                                navigate('claim-details', claim.id);
                              }}
                              className="text-left p-2.5 rounded-md bg-warning-container text-on-warning-container hover:opacity-90"
                            >
                              {claim.claimNumber} · {claim.stage}
                            </button>
                          ))
                        ) : (
                          <p className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            No open claims.
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {(role === 'Administrator' || role === 'Desk Executive') && (
                  <button
                    type="button"
                    onClick={() => navigate('register-claim')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg shadow-sm hover:opacity-95 transition-opacity whitespace-nowrap shrink-0"
                  >
                    <Icon name="add" className="text-[18px]" />
                    <span className="hidden sm:inline">New Claim</span>
                  </button>
                )}
              </>
            )}
          </div>
        </header>

        {children}
      </div>
    </div>
  );
}
