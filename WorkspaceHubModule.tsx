import React, { Suspense } from 'react';
import { BarChart3, FolderGit2, Globe2, NotebookPen, Youtube } from 'lucide-react';
import { AppModuleId } from '../types/horizon';
import { YoutubeCinemaModule } from './YoutubeCinemaModule';
import { ProjectStudioModule } from './ProjectStudioModule';
import { NotesRevisionModule } from './NotesRevisionModule';
import { AnalyticsModule } from './AnalyticsModule';
import { GlassSkeleton } from '../components/ui/HorizonMotion';

const PersonalUniverseModule = React.lazy(() =>
  import('./PersonalUniverseModule').then((m) => ({ default: m.PersonalUniverseModule }))
);

export type WorkspaceSubTab =
  | 'personal_universe'
  | 'youtube'
  | 'projects'
  | 'notes'
  | 'analytics';

interface WorkspaceHubModuleProps {
  subTab: WorkspaceSubTab;
  onChangeSubTab: (tab: WorkspaceSubTab) => void;
  onNavigate: (tab: AppModuleId) => void;
}

const TABS: {
  id: WorkspaceSubTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'personal_universe', label: 'Personal Universe', icon: Globe2 },
  { id: 'youtube', label: 'YouTube Cinema', icon: Youtube },
  { id: 'projects', label: 'Projects', icon: FolderGit2 },
  { id: 'notes', label: 'Notes & Flashcards', icon: NotebookPen },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
];

export const WorkspaceHubModule: React.FC<WorkspaceHubModuleProps> = ({
  subTab,
  onChangeSubTab,
  onNavigate,
}) => {
  return (
    <div className="space-y-6 holographic-stage">
      <div className="glass-panel-elevated glass-panel-glow rounded-3xl px-5 py-4 flex flex-wrap items-center justify-between gap-4 border border-slate-200/70 dark:border-[#B66BFF]/25">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl clay-icon bg-gradient-to-br from-[#28E5FF]/25 to-[#873CFF]/20 border border-[#28E5FF]/35 flex items-center justify-center text-[#258BFF] dark:text-[#28E5FF] shrink-0">
            <Globe2 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-[#F5F5FF] truncate">
              Workspace Studio
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              Personal Universe · YouTube Cinema · Projects · Notes &amp; Flashcards · Analytics
            </p>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Workspace tools"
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

      {subTab === 'personal_universe' && (
        <Suspense
          fallback={
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <GlassSkeleton className="h-44" />
              <GlassSkeleton className="h-44" />
              <GlassSkeleton className="h-44" />
            </div>
          }
        >
          <PersonalUniverseModule onNavigate={onNavigate} />
        </Suspense>
      )}
      {subTab === 'youtube' && <YoutubeCinemaModule />}
      {subTab === 'projects' && <ProjectStudioModule />}
      {subTab === 'notes' && <NotesRevisionModule />}
      {subTab === 'analytics' && <AnalyticsModule onNavigate={onNavigate} />}
    </div>
  );
};
