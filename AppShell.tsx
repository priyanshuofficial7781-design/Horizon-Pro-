import React, { useEffect, useMemo, useState } from 'react';
import { sendEmailVerification } from 'firebase/auth';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertCircle,
  Bell,
  Bot,
  Briefcase,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudOff,
  Compass,
  Flame,
  GraduationCap,
  Home,
  Layers,
  Loader2,
  Menu,
  Moon,
  Play,
  Search,
  Settings,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { AppModuleId } from '../types/horizon';
import { useHorizon } from '../context/HorizonContext';
import { HorizonLogo } from './HorizonLogo';
import { CommandPalette } from './CommandPalette';
import { AiCoreDrawer } from './AiCoreDrawer';
import { HolographicRadialMenu } from './HolographicRadialMenu';
import { CosmicAmbientBackdrop, HORIZON_EASE } from './ui/HorizonMotion';
import { getTodayIsoDate } from '../lib/validators';

interface NavItem {
  id: AppModuleId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Home', icon: Home },
  { id: 'planner', label: 'Study Planner', icon: CalendarDays },
  { id: 'course_hub', label: 'Course', icon: GraduationCap },
  { id: 'ai_practice_hub', label: 'AI & Practice', icon: Sparkles },
  { id: 'workspace_hub', label: 'Workspace', icon: Layers },
  { id: 'career', label: 'Career Center', icon: Briefcase },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'settings', label: 'Settings', icon: Settings },
];

interface AppShellProps {
  activeTab: AppModuleId;
  onSelectTab: (tab: AppModuleId) => void;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({ activeTab, onSelectTab, children }) => {
  const {
    user,
    profile,
    preferences,
    setTheme,
    syncState,
    syncError,
    quotaExceeded,
    notifications,
    studySessions,
    toasts,
    dismissToast,
    pushToast,
    aiCoreState,
    setAiDrawerOpen,
  } = useHorizon();

  const avatarGradientClass = 'from-violet-500 via-indigo-500 to-cyan-400';
  const avatarFrameClass = 'ring-2 ring-violet-400/40 shadow-md shadow-violet-600/30';

  const [collapsed, setCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [radialMenuOpen, setRadialMenuOpen] = useState(false);
  const [resendingVerify, setResendingVerify] = useState(false);

  const unreadCount = useMemo(() => notifications.filter((n) => !n.read).length, [notifications]);

  const todayIso = getTodayIsoDate();
  const todayMinutes = useMemo(
    () =>
      studySessions
        .filter((s) => s.sessionDate.slice(0, 10) === todayIso)
        .reduce((sum, s) => sum + (s.durationMinutes || 0), 0),
    [studySessions, todayIso]
  );

  const dailyGoalPct =
    preferences.dailyGoalMinutes > 0
      ? Math.min(100, Math.round((todayMinutes / preferences.dailyGoalMinutes) * 100))
      : 0;

  // Global Ctrl+K / Cmd+K (Command Palette) & Alt+Space (3D Radial Menu)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      } else if (e.altKey && e.code === 'Space') {
        e.preventDefault();
        setRadialMenuOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleResendVerification = async () => {
    if (!user) return;
    setResendingVerify(true);
    try {
      await sendEmailVerification(user);
      pushToast('Verification email sent. Check your inbox.', 'success');
    } catch {
      pushToast('Could not send verification email right now.', 'error');
    } finally {
      setResendingVerify(false);
    }
  };

  const renderSyncBadge = () => {
    switch (syncState) {
      case 'saving':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs text-amber-600 dark:text-amber-300 whitespace-nowrap">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>Saving...</span>
          </span>
        );
      case 'syncing':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs text-cyan-600 dark:text-cyan-300 whitespace-nowrap">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>Syncing...</span>
          </span>
        );
      case 'saved':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
            <Cloud className="w-3.5 h-3.5" />
            <span>Saved</span>
          </span>
        );
      case 'offline':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
            <CloudOff className="w-3.5 h-3.5" />
            <span>Offline</span>
          </span>
        );
      case 'error':
        return (
          <span
            title={syncError || 'Sync failed'}
            className="inline-flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400 whitespace-nowrap"
          >
            <AlertCircle className="w-3.5 h-3.5" />
            <span>Sync failed</span>
          </span>
        );
      default:
        return null;
    }
  };

  const initials = (profile?.displayName || user?.displayName || 'S')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const depthOff = preferences.holographicDepth === false || Boolean(preferences.reducedMotion);

  return (
    <div
      className={`min-h-screen cosmic-canvas flex relative ${
        preferences.reducedMotion ? 'reduced-motion-active' : ''
      } ${depthOff ? 'spatial-depth-off' : ''}`}
    >
      <CosmicAmbientBackdrop reducedMotion={preferences.reducedMotion} />

      {/* Desktop Detached Floating Spatial Glass Dock */}
      <div className="hidden lg:block shrink-0 p-4 pr-0 z-30">
        <aside
          className={`flex flex-col sticky top-4 h-[calc(100vh-2rem)] rounded-[28px] spatial-dock transition-[width] duration-200 ease-out overflow-hidden ${
            collapsed ? 'w-[80px]' : 'w-[260px]'
          }`}
        >
          {/* Brand Block */}
          <div className="px-4 pt-5 pb-4 flex items-start justify-between gap-2 border-b border-slate-200/60 dark:border-white/10">
            {collapsed ? (
              <HorizonLogo size="sm" />
            ) : (
              <div className="min-w-0">
                <div className="flex items-center gap-2.5">
                  <HorizonLogo size="sm" />
                  <div className="leading-none">
                    <span className="font-display font-bold text-base tracking-tight text-slate-900 dark:text-[#F5F5FF] whitespace-nowrap">
                      HORIZON <span className="text-[#873CFF] dark:text-[#28E5FF]">3.0</span>
                    </span>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 whitespace-nowrap">
                      Plan. Learn. Build. Grow.
                    </p>
                  </div>
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="p-1.5 rounded-xl glass-panel-subtle clay-chip text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white active:scale-95 transition-all shrink-0"
            >
              {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
          </div>

          {/* Navigation Links with Glowing Active Spatial Pill */}
          <nav className="flex-1 overflow-y-auto px-3 py-3.5 space-y-1.5" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  title={collapsed ? item.label : undefined}
                  className={`relative w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-medium transition-all whitespace-nowrap group ${
                    active
                      ? 'text-[#F5F5FF]'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/6 hover:text-slate-900 dark:hover:text-[#F5F5FF]'
                  } ${collapsed ? 'justify-center px-0' : ''}`}
                >
                  {active && (
                    <motion.span
                      layoutId={preferences.reducedMotion ? undefined : 'sidebarActiveIndicator'}
                      transition={{ duration: 0.22, ease: HORIZON_EASE }}
                      className="absolute inset-0 rounded-2xl sidebar-active-pill z-0"
                      aria-hidden="true"
                    />
                  )}
                  <Icon
                    className={`relative z-10 w-4 h-4 shrink-0 transition-transform duration-150 group-hover:scale-110 ${
                      active ? 'text-[#F5F5FF]' : 'text-[#873CFF] dark:text-[#B66BFF]'
                    }`}
                  />
                  {!collapsed && <span className="relative z-10 truncate">{item.label}</span>}
                  {!collapsed && item.id === 'notifications' && unreadCount > 0 && (
                    <span className="relative z-10 ml-auto font-mono-num text-[11px] px-2 py-0.5 rounded-full bg-rose-500 text-white shadow-sm shadow-rose-500/40">
                      {unreadCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Bottom Daily Focus Goal Spatial Glass Card */}
          {!collapsed && (
            <div className="p-3">
              <div className="rounded-2xl p-4 glass-panel-subtle border border-[#873CFF]/25 dark:border-[#B66BFF]/25 relative overflow-hidden space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-slate-900 dark:text-[#F5F5FF]">
                      Daily Focus Goal
                    </p>
                    <p className="text-[11px] font-mono-num text-slate-500 dark:text-slate-300 mt-0.5">
                      {todayMinutes} / {preferences.dailyGoalMinutes} min
                    </p>
                  </div>
                  <div className="w-8 h-8 rounded-xl clay-icon bg-gradient-to-br from-[#873CFF]/25 to-[#28E5FF]/20 border border-[#28E5FF]/35 flex items-center justify-center text-[#258BFF] dark:text-[#28E5FF] shrink-0">
                    <Flame className="w-4 h-4" />
                  </div>
                </div>

                <div className="h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#28E5FF] via-[#258BFF] to-[#873CFF] transition-all duration-300"
                    style={{ width: `${dailyGoalPct}%` }}
                  />
                </div>

                <button
                  type="button"
                  onClick={() => onSelectTab('planner')}
                  className="w-full py-2 px-3 rounded-xl btn-cosmic-primary text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Start Focus Timer</span>
                </button>
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* Main Content Column */}
      <div className="relative z-10 flex-1 flex flex-col min-w-0 pb-20 lg:pb-8">
        {/* Top Floating Spatial Glass Navigation Bar */}
        <div className="sticky top-0 lg:top-3 z-20 px-0 lg:px-6 lg:pt-4">
          <header className="h-16 px-4 sm:px-5 lg:rounded-2xl glass-panel border-b lg:border border-slate-200/70 dark:border-[#B66BFF]/20 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 lg:hidden">
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                aria-label="Open navigation menu"
                className="p-2 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-900/5 dark:hover:bg-white/5 active:scale-95 transition-all"
              >
                <Menu className="w-5 h-5" />
              </button>
              <HorizonLogo size="sm" showText />
            </div>

            {/* Search Command Palette Trigger */}
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="hidden sm:flex items-center justify-between gap-3 flex-1 max-w-md px-4 py-2 rounded-xl glass-panel-subtle clay-chip border border-slate-200/80 dark:border-[#B66BFF]/22 hover:border-[#28E5FF]/55 active:scale-[0.99] text-left transition-all"
            >
              <span className="flex items-center gap-2.5 text-xs sm:text-sm text-slate-500 dark:text-slate-300 truncate">
                <Search className="w-4 h-4 text-[#873CFF] dark:text-[#28E5FF] shrink-0" />
                <span className="truncate">Search modules, notes, courses... (Ctrl + K)</span>
              </span>
              <kbd className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-900/5 dark:bg-white/10 text-[11px] font-mono-num text-slate-500 dark:text-slate-300 shrink-0">
                ⌘ K
              </kbd>
            </button>

            {/* Right Header Controls */}
            <div className="flex items-center gap-2 sm:gap-2.5 shrink-0 ml-auto">
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                aria-label="Search workspace"
                className="sm:hidden p-2 rounded-xl glass-panel-subtle text-slate-600 dark:text-slate-300 active:scale-95 transition-transform"
              >
                <Search className="w-4 h-4" />
              </button>

              <div className="hidden md:flex items-center px-3 py-1.5 rounded-xl glass-panel-subtle clay-chip">
                {renderSyncBadge()}
              </div>

              <button
                type="button"
                onClick={() => setRadialMenuOpen(true)}
                aria-label="Open 3D Radial Navigation"
                title="3D Radial Menu (Alt + Space)"
                className="w-9 h-9 rounded-xl glass-panel-subtle clay-chip flex items-center justify-center text-[#258BFF] dark:text-[#28E5FF] hover:border-[#28E5FF]/60 hover:scale-105 active:scale-95 transition-all"
              >
                <Compass className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setAiDrawerOpen(true)}
                aria-label="Open HORIZON AI Core Drawer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl btn-cosmic-primary text-xs font-semibold shrink-0 whitespace-nowrap"
              >
                <Bot className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">AI Core</span>
                {aiCoreState !== 'idle' && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#00E6A0]" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setTheme(preferences.theme === 'dark' ? 'light' : 'dark')}
                aria-label="Toggle dark or light theme"
                className="w-9 h-9 rounded-xl glass-panel-subtle clay-chip flex items-center justify-center text-slate-600 dark:text-slate-200 hover:border-[#873CFF]/55 hover:scale-105 active:scale-95 transition-all"
              >
                {preferences.theme === 'dark' ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4 text-[#873CFF]" />}
              </button>

              <button
                type="button"
                onClick={() => onSelectTab('notifications')}
                aria-label="Notifications"
                className="relative w-9 h-9 rounded-xl glass-panel-subtle clay-chip flex items-center justify-center text-slate-600 dark:text-slate-200 hover:border-[#873CFF]/55 hover:scale-105 active:scale-95 transition-all"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-mono-num flex items-center justify-center shadow-sm shadow-rose-500/40">
                    {unreadCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => onSelectTab('settings')}
                className={`relative w-9 h-9 rounded-xl clay-icon bg-gradient-to-br ${avatarGradientClass} text-white text-xs font-semibold flex items-center justify-center shrink-0 hover:scale-105 active:scale-95 transition-transform ${avatarFrameClass}`}
                aria-label="Account settings"
              >
                {initials}
              </button>
            </div>
          </header>
        </div>

        {/* Quota & Email Verification Alerts */}
        {quotaExceeded && (
          <div className="mx-4 sm:mx-6 mt-4 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs sm:text-sm text-amber-800 dark:text-amber-200">
            Free-tier Firestore daily quota has been reached. Quota resets tomorrow; existing cached data remains viewable.
          </div>
        )}

        {user && !user.emailVerified && user.providerData.some((p) => p.providerId === 'password') && (
          <div className="mx-4 sm:mx-6 mt-4 rounded-2xl border border-[#28E5FF]/30 bg-[#28E5FF]/10 px-4 py-3 text-xs sm:text-sm text-cyan-800 dark:text-cyan-200 flex flex-wrap items-center justify-between gap-3">
            <span>Please verify your email address ({user.email}) to secure your account recovery.</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={resendingVerify}
                onClick={handleResendVerification}
                className="px-3 py-1 rounded-full bg-[#258BFF] hover:bg-[#28E5FF] text-white text-xs font-medium"
              >
                {resendingVerify ? 'Sending...' : 'Resend Email'}
              </button>
              <button
                type="button"
                onClick={() => user.reload().then(() => pushToast('Account status refreshed.', 'info'))}
                className="px-3 py-1 rounded-full border border-[#28E5FF]/40 text-xs font-medium hover:bg-[#28E5FF]/10"
              >
                I Verified
              </button>
            </div>
          </div>
        )}

        {/* Active Module Viewport */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Spatial Glass Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-2 inset-x-3 z-30 h-16 rounded-2xl glass-panel-elevated border border-slate-200/70 dark:border-[#B66BFF]/25 grid grid-cols-5 items-center px-1"
      >
        {(
          [
            { id: 'dashboard', label: 'Home', icon: Home },
            { id: 'course_hub', label: 'Course', icon: GraduationCap },
            { id: 'ai_practice_hub', label: 'Practice', icon: Sparkles },
            { id: 'workspace_hub', label: 'Workspace', icon: Layers },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl text-[11px] font-medium min-h-[44px] transition-colors ${
                active ? 'text-[#873CFF] dark:text-[#28E5FF]' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          className="flex flex-col items-center justify-center gap-1 py-1.5 rounded-xl text-[11px] font-medium text-slate-500 dark:text-slate-400 min-h-[44px]"
        >
          <Menu className="w-5 h-5" />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile All-Modules Drawer */}
      {mobileDrawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-[#07091B]/75 backdrop-blur-sm"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] h-full spatial-dock rounded-r-3xl p-4 flex flex-col z-10 overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-white/10">
              <HorizonLogo size="sm" showText />
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Close navigation"
                className="p-2 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="py-3 flex items-center justify-between text-xs">
              <span className="text-slate-500 dark:text-slate-400">Cloud Sync</span>
              {renderSyncBadge()}
            </div>
            <div className="space-y-1 mt-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectTab(item.id);
                      setMobileDrawerOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-full text-sm font-medium ${
                      active
                        ? 'sidebar-active-pill'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/5'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Command Palette Modal */}
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onSelectTab={onSelectTab}
      />

      {/* Holographic 3D Radial Navigation Menu */}
      <HolographicRadialMenu
        open={radialMenuOpen}
        activeTab={activeTab}
        onClose={() => setRadialMenuOpen(false)}
        onSelectTab={onSelectTab}
      />

      {/* Slide-over HORIZON AI Core Drawer */}
      <AiCoreDrawer onNavigate={onSelectTab} />

      {/* Toast Stack */}
      <div className="fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-50 space-y-2 max-w-sm w-full pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto glass-panel rounded-2xl px-4 py-3 flex items-center justify-between gap-3 shadow-xl border ${
              toast.type === 'error'
                ? 'border-rose-500/40 text-rose-700 dark:text-rose-200'
                : toast.type === 'success'
                  ? 'border-emerald-500/40 text-emerald-700 dark:text-emerald-200'
                  : 'border-violet-500/40 text-slate-800 dark:text-slate-100'
            }`}
          >
            <div className="flex items-center gap-2.5 text-xs sm:text-sm font-medium">
              {toast.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />}
              {toast.type === 'error' && <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />}
              <span>{toast.title}</span>
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="text-slate-400 hover:text-slate-700 dark:hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
