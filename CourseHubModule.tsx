import React from 'react';
import { Code2, Database, ShieldCheck, Terminal } from 'lucide-react';
import { useHorizon } from '../context/HorizonContext';
import { DsaModule } from './DsaModule';
import { CybersecurityModule } from './CybersecurityModule';
import { DataAnalyticsModule } from './DataAnalyticsModule';
import { CodingSpaceModule } from './CodingSpaceModule';

export type CourseSubTab = 'dsa' | 'coding_space' | 'cybersecurity' | 'analytics_center';

interface CourseHubModuleProps {
  subTab: CourseSubTab;
  onChangeSubTab: (tab: CourseSubTab) => void;
}

const TABS: {
  id: CourseSubTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'dsa', label: 'DSA & Coding', icon: Code2 },
  { id: 'coding_space', label: 'Coding Space', icon: Terminal },
  { id: 'cybersecurity', label: 'Cybersecurity', icon: ShieldCheck },
  { id: 'analytics_center', label: 'Data Analytics', icon: Database },
];

export const CourseHubModule: React.FC<CourseHubModuleProps> = ({
  subTab,
  onChangeSubTab,
}) => {
  const { metrics } = useHorizon();

  return (
    <div className="space-y-6 holographic-stage">
      <div className="glass-panel-elevated glass-panel-glow rounded-3xl px-5 py-4 flex flex-wrap items-center justify-between gap-4 border border-slate-200/70 dark:border-[#B66BFF]/25">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl clay-icon bg-gradient-to-br from-[#873CFF]/25 to-[#28E5FF]/20 border border-[#28E5FF]/35 flex items-center justify-center text-[#873CFF] dark:text-[#28E5FF] shrink-0">
            <Code2 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-[#F5F5FF] truncate">
              Course
            </p>
            <p className="text-xs font-mono-num text-slate-500 dark:text-slate-400 truncate">
              DSA {metrics.dsaProgressPercent}% · Cybersecurity {metrics.cyberProgressPercent}% · Data Analytics {metrics.analyticsProgressPercent}%
            </p>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Course tracks"
          className="inline-flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl glass-panel-subtle clay-chip"
        >
          {TABS.map((item) => {
            const Icon = item.icon;
            const active = subTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangeSubTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                  active
                    ? 'btn-cosmic-primary'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-[#F5F5FF]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {subTab === 'dsa' && <DsaModule />}
      {subTab === 'coding_space' && <CodingSpaceModule />}
      {subTab === 'cybersecurity' && <CybersecurityModule />}
      {subTab === 'analytics_center' && <DataAnalyticsModule />}
    </div>
  );
};
