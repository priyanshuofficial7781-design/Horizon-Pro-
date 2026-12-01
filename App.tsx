import React, { useState } from 'react';
import { AppModuleId } from './types/horizon';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HorizonProvider, useHorizon } from './context/HorizonContext';
import { OnboardingFlow, SplashScreen } from './components/SplashAndOnboarding';
import { AuthScreen } from './components/AuthScreen';
import { AppShell } from './components/AppShell';
import { PageTransition } from './components/ui/HorizonMotion';
import { DashboardModule } from './modules/DashboardModule';
import { StudyPlannerModule } from './modules/StudyPlannerModule';
import { CourseHubModule, CourseSubTab } from './modules/CourseHubModule';
import { AiPracticeHubModule, AiPracticeSubTab } from './modules/AiPracticeHubModule';
import { WorkspaceHubModule, WorkspaceSubTab } from './modules/WorkspaceHubModule';
import { CareerCenterModule } from './modules/CareerCenterModule';
import { NotificationsModule } from './modules/NotificationsModule';
import { SettingsModule } from './modules/SettingsModule';

const HorizonRouter: React.FC = () => {
  const { user, authLoading, dataLoading, profile, preferences, updateProfile, setLastActiveModule } = useHorizon();
  const [splashDone, setSplashDone] = useState(false);
  const [activeTab, setActiveTab] = useState<AppModuleId>('dashboard');
  const [courseSubTab, setCourseSubTab] = useState<CourseSubTab>('dsa');
  const [aiPracticeSubTab, setAiPracticeSubTab] = useState<AiPracticeSubTab>('smart_practice');
  const [workspaceSubTab, setWorkspaceSubTab] = useState<WorkspaceSubTab>('personal_universe');

  const handleNavigate = (tab: AppModuleId) => {
    if (tab !== 'dashboard') {
      setLastActiveModule(tab);
    }

    if (tab === 'dsa' || tab === 'coding_space' || tab === 'cybersecurity' || tab === 'analytics_center') {
      setCourseSubTab(tab);
      setActiveTab('course_hub');
    } else if (tab === 'course_hub') {
      setActiveTab('course_hub');
    } else if (tab === 'smart_practice' || tab === 'ai_tutor' || tab === 'automation_studio') {
      setAiPracticeSubTab(tab);
      setActiveTab('ai_practice_hub');
    } else if (tab === 'ai_practice_hub') {
      setActiveTab('ai_practice_hub');
    } else if (
      tab === 'personal_universe' ||
      tab === 'youtube' ||
      tab === 'projects' ||
      tab === 'notes' ||
      tab === 'analytics'
    ) {
      setWorkspaceSubTab(tab);
      setActiveTab('workspace_hub');
    } else if (tab === 'workspace_hub') {
      setActiveTab('workspace_hub');
    } else {
      setActiveTab(tab);
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!splashDone) {
    return <SplashScreen onDone={() => setSplashDone(true)} />;
  }

  if (authLoading || (user && dataLoading && !profile)) {
    return (
      <div className="min-h-screen cosmic-canvas flex items-center justify-center p-6">
        <div className="glass-panel-elevated rounded-3xl px-8 py-6 text-center space-y-2 border border-violet-400/25">
          <p className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            Synchronizing HORIZON 3.0...
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Verifying your account and loading saved records
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  if (profile && !profile.onboardingCompleted) {
    return (
      <OnboardingFlow
        onComplete={() => {
          updateProfile({ onboardingCompleted: true });
        }}
      />
    );
  }

  const renderModule = () => {
    switch (activeTab) {
      case 'dashboard':
        return <DashboardModule onNavigate={handleNavigate} />;
      case 'planner':
        return <StudyPlannerModule />;
      case 'course_hub':
        return <CourseHubModule subTab={courseSubTab} onChangeSubTab={setCourseSubTab} />;
      case 'ai_practice_hub':
        return (
          <AiPracticeHubModule
            subTab={aiPracticeSubTab}
            onChangeSubTab={setAiPracticeSubTab}
            onNavigate={handleNavigate}
          />
        );
      case 'workspace_hub':
        return (
          <WorkspaceHubModule
            subTab={workspaceSubTab}
            onChangeSubTab={setWorkspaceSubTab}
            onNavigate={handleNavigate}
          />
        );
      case 'career':
        return <CareerCenterModule />;
      case 'notifications':
        return <NotificationsModule onNavigate={handleNavigate} />;
      case 'settings':
        return <SettingsModule />;
      default:
        return <DashboardModule onNavigate={handleNavigate} />;
    }
  };

  return (
    <AppShell activeTab={activeTab} onSelectTab={handleNavigate}>
      <PageTransition routeKey={activeTab} reducedMotion={preferences.reducedMotion}>
        {renderModule()}
      </PageTransition>
    </AppShell>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <HorizonProvider>
        <HorizonRouter />
      </HorizonProvider>
    </ErrorBoundary>
  );
}
