import React, { useEffect } from 'react';
import { motion } from 'motion/react';
import { HORIZON_EASE } from './ui/HorizonMotion';
import {
  Bell,
  Bot,
  Briefcase,
  CalendarDays,
  GraduationCap,
  Home,
  Layers,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import { AppModuleId } from '../types/horizon';
import { useHorizon } from '../context/HorizonContext';

interface RadialNode {
  id: AppModuleId | 'ai_drawer';
  label: string;
  subtitle: string;
  angleDeg: number;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
}

const RADIAL_NODES: RadialNode[] = [
  { id: 'dashboard', label: 'Home', subtitle: 'Cockpit', angleDeg: -90, icon: Home, accent: 'from-violet-500 to-indigo-500' },
  { id: 'planner', label: 'Planner', subtitle: 'Goals & Focus', angleDeg: -45, icon: CalendarDays, accent: 'from-indigo-500 to-sky-400' },
  { id: 'course_hub', label: 'Course', subtitle: 'DSA · Cyber · Data', angleDeg: 0, icon: GraduationCap, accent: 'from-cyan-500 to-emerald-400' },
  { id: 'ai_practice_hub', label: 'AI & Practice', subtitle: 'AI · QGen · Auto', angleDeg: 45, icon: Sparkles, accent: 'from-violet-500 to-fuchsia-500' },
  { id: 'workspace_hub', label: 'Workspace', subtitle: 'Notes · Cinema · 3D', angleDeg: 90, icon: Layers, accent: 'from-fuchsia-500 to-cyan-400' },
  { id: 'career', label: 'Career', subtitle: 'Resume & Prep', angleDeg: 135, icon: Briefcase, accent: 'from-amber-400 to-rose-500' },
  { id: 'notifications', label: 'Alerts', subtitle: 'Reminders', angleDeg: 180, icon: Bell, accent: 'from-emerald-400 to-cyan-500' },
  { id: 'settings', label: 'Settings', subtitle: 'Preferences', angleDeg: 225, icon: Settings, accent: 'from-slate-500 to-indigo-500' },
];

interface HolographicRadialMenuProps {
  open: boolean;
  activeTab: AppModuleId;
  onClose: () => void;
  onSelectTab: (tab: AppModuleId) => void;
}

export const HolographicRadialMenu: React.FC<HolographicRadialMenuProps> = ({
  open,
  activeTab,
  onClose,
  onSelectTab,
}) => {
  const { preferences, setAiDrawerOpen } = useHorizon();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, open]);

  if (!open) return null;

  const radius = 178;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Holographic 3D Navigation Menu"
    >
      <div
        className="fixed inset-0 bg-slate-950/75 backdrop-blur-md"
        onClick={onClose}
      />

      <motion.div
        initial={preferences.reducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.2, ease: HORIZON_EASE }}
        className="relative z-10 w-full max-w-[520px] rounded-3xl glass-panel-elevated border border-[#28E5FF]/30 p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#28E5FF]" />
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-[#F5F5FF]">
              3D Spatial Navigation
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <kbd className="hidden sm:inline-flex px-2 py-0.5 rounded-lg bg-slate-900/10 dark:bg-white/10 text-[11px] font-mono-num text-slate-600 dark:text-slate-300">
              Alt + Space
            </kbd>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close radial menu"
              className="p-1.5 rounded-xl text-slate-500 dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Desktop Radial Ring */}
        <div className="hidden sm:flex relative h-[430px] items-center justify-center">
          <div className="absolute w-[356px] h-[356px] rounded-full border border-[#28E5FF]/25 pointer-events-none" />
          <div className="absolute w-[240px] h-[240px] rounded-full border border-[#B66BFF]/25 pointer-events-none" />

          {/* Center AI Core Action */}
          <button
            type="button"
            onClick={() => {
              onClose();
              setAiDrawerOpen(true);
            }}
            className="relative z-20 w-28 h-28 rounded-full btn-cosmic-primary flex flex-col items-center justify-center gap-1 shadow-xl border border-white/30"
          >
            <Bot className="w-6 h-6" />
            <span className="text-xs font-semibold">AI Core</span>
            <span className="text-[10px] text-cyan-100">Quick Drawer</span>
          </button>

          {RADIAL_NODES.map((node) => {
            const Icon = node.icon;
            const rad = (node.angleDeg * Math.PI) / 180;
            const x = Math.cos(rad) * radius;
            const y = Math.sin(rad) * radius;
            const isActive = activeTab === node.id;

            return (
              <button
                key={node.id}
                type="button"
                onClick={() => {
                  if (node.id !== 'ai_drawer') onSelectTab(node.id);
                  onClose();
                }}
                style={{
                  transform: `translate(${x}px, ${y}px)`,
                }}
                className={`absolute z-10 w-[108px] px-2.5 py-2.5 rounded-2xl border text-center flex flex-col items-center gap-1.5 transition-all ${
                  isActive
                    ? 'sidebar-active-pill shadow-lg'
                    : 'bg-white/95 dark:bg-[#111735]/95 border-slate-200 dark:border-[#B66BFF]/30 text-slate-800 dark:text-[#F5F5FF] hover:border-[#28E5FF]/70 shadow-lg'
                }`}
              >
                <div
                  className={`w-7 h-7 rounded-xl clay-icon bg-gradient-to-br ${node.accent} text-white flex items-center justify-center`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </div>
                <span className="text-[11px] font-semibold leading-tight truncate w-full">{node.label}</span>
              </button>
            );
          })}
        </div>

        {/* Mobile Accessible Grid Fallback */}
        <div className="grid grid-cols-2 gap-2.5 sm:hidden">
          <button
            type="button"
            onClick={() => {
              onClose();
              setAiDrawerOpen(true);
            }}
            className="col-span-2 py-3 rounded-2xl btn-cosmic-primary flex items-center justify-center gap-2 text-xs font-semibold"
          >
            <Bot className="w-4 h-4" />
            <span>Open AI Core Drawer</span>
          </button>
          {RADIAL_NODES.map((node) => {
            const Icon = node.icon;
            const isActive = activeTab === node.id;
            return (
              <button
                key={node.id}
                type="button"
                onClick={() => {
                  if (node.id !== 'ai_drawer') onSelectTab(node.id);
                  onClose();
                }}
                className={`p-3 rounded-2xl border flex items-center gap-2.5 text-left ${
                  isActive
                    ? 'sidebar-active-pill'
                    : 'glass-panel-subtle border-slate-200 dark:border-white/10 text-slate-800 dark:text-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0 text-cyan-400" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold truncate">{node.label}</p>
                  <p className="text-[10px] opacity-75 truncate">{node.subtitle}</p>
                </div>
              </button>
            );
          })}
        </div>

        <p className="text-[11px] text-center text-slate-500 dark:text-slate-400 mt-3">
          Press Esc to close · Sidebar &amp; Ctrl+K remain available anytime
        </p>
      </motion.div>
    </div>
  );
};
