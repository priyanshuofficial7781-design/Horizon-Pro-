import React, { Suspense } from 'react';
import { Bot, Sparkles, Workflow } from 'lucide-react';
import { AppModuleId } from '../types/horizon';
import { SmartPracticeModule } from './SmartPracticeModule';
import { AiTutorModule } from './AiTutorModule';
import { GlassSkeleton } from '../components/ui/HorizonMotion';

const AutomationStudioModule = React.lazy(() =>
  import('./AutomationStudioModule').then((m) => ({ default: m.AutomationStudioModule }))
);

export type AiPracticeSubTab = 'smart_practice' | 'ai_tutor' | 'automation_studio';

interface AiPracticeHubModuleProps {
  subTab: AiPracticeSubTab;
  onChangeSubTab: (tab: AiPracticeSubTab) => void;
  onNavigate: (tab: AppModuleId) => void;
}

const TABS: {
  id: AiPracticeSubTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'smart_practice', label: 'Smart Practice', icon: Sparkles },
  { id: 'ai_tutor', label: 'HORIZON AI', icon: Bot },
  { id: 'automation_studio', label: 'Automations', icon: Workflow },
];

export const AiPracticeHubModule: React.FC<AiPracticeHubModuleProps> = ({
  subTab,
  onChangeSubTab,
  onNavigate,
}) => {
  return (
    <div className="space-y-6 holographic-stage">
      <div className="glass-panel-elevated glass-panel-glow rounded-3xl px-5 py-4 flex flex-wrap items-center justify-between gap-4 border border-slate-200/70 dark:border-[#B66BFF]/25">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl clay-icon bg-gradient-to-br from-[#873CFF]/25 to-[#28E5FF]/20 border border-[#B66BFF]/35 flex items-center justify-center text-[#873CFF] dark:text-[#28E5FF] shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-[#F5F5FF] truncate">
              AI &amp; Smart Practice
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              1–60 Question Generator, QOTD &amp; Mistakes · 6 Free Chatbots &amp; Agents · Personal Automations
            </p>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="AI and Smart Practice sections"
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

      {subTab === 'smart_practice' && <SmartPracticeModule />}
      {subTab === 'ai_tutor' && <AiTutorModule onNavigate={onNavigate} />}
      {subTab === 'automation_studio' && (
        <Suspense
          fallback={
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <GlassSkeleton className="h-44" />
              <GlassSkeleton className="h-44" />
            </div>
          }
        >
          <AutomationStudioModule onNavigate={onNavigate} />
        </Suspense>
      )}
    </div>
  );
};
