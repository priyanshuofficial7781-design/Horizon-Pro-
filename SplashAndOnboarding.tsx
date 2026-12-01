import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  CalendarCheck2,
  Compass,
  FolderGit2,
  LineChart,
  Rocket,
} from 'lucide-react';
import { HorizonLogo } from './HorizonLogo';
import { HORIZON_EASE } from './ui/HorizonMotion';

const SPLASH_STARS = [
  { top: '14%', left: '18%', delay: 0.05 },
  { top: '20%', left: '74%', delay: 0.12 },
  { top: '28%', left: '34%', delay: 0.18 },
  { top: '16%', left: '54%', delay: 0.24 },
  { top: '38%', left: '84%', delay: 0.15 },
  { top: '48%', left: '12%', delay: 0.22 },
  { top: '62%', left: '82%', delay: 0.28 },
  { top: '70%', left: '24%', delay: 0.14 },
  { top: '78%', left: '66%', delay: 0.2 },
  { top: '84%', left: '42%', delay: 0.3 },
  { top: '12%', left: '89%', delay: 0.16 },
  { top: '66%', left: '10%', delay: 0.25 },
];

export const SplashScreen: React.FC<{ onDone: () => void }> = ({ onDone }) => {
  const [exiting, setExiting] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const media = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const prefersReduced = Boolean(media?.matches);
    setReducedMotion(prefersReduced);

    const fadeDelay = prefersReduced ? 420 : 1950;
    const doneDelay = prefersReduced ? 520 : 2350;

    const fadeTimer = window.setTimeout(() => setExiting(true), fadeDelay);
    const doneTimer = window.setTimeout(onDone, doneDelay);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onDone]);

  const handleSkip = () => {
    setExiting(true);
    window.setTimeout(onDone, reducedMotion ? 40 : 240);
  };

  return (
    <motion.div
      initial={{ opacity: 1 }}
      animate={{ opacity: exiting ? 0 : 1 }}
      transition={{ duration: reducedMotion ? 0.1 : 0.4, ease: HORIZON_EASE }}
      className="fixed inset-0 z-50 bg-[#070817] flex flex-col items-center justify-center p-6 overflow-hidden select-none"
    >
      {/* Step 2: Tiny stars gradually appearing with gentle starfield depth */}
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        {SPLASH_STARS.map((s, idx) => (
          <motion.span
            key={idx}
            initial={reducedMotion ? { opacity: 0.55 } : { opacity: 0, scale: 0.4 }}
            animate={{ opacity: 0.75, scale: 1 }}
            transition={{ duration: 0.7, delay: reducedMotion ? 0 : s.delay, ease: 'easeOut' }}
            className="absolute w-1 h-1 rounded-full bg-violet-200/80 shadow-[0_0_8px_rgba(196,181,253,0.75)]"
            style={{ top: s.top, left: s.left }}
          />
        ))}
      </div>

      {/* Step 3: Soft purple & cyan nebula formation */}
      <motion.div
        aria-hidden="true"
        initial={reducedMotion ? { opacity: 0.5 } : { opacity: 0, scale: 0.75 }}
        animate={{ opacity: 0.65, scale: 1 }}
        transition={{ duration: 1.0, delay: reducedMotion ? 0 : 0.15, ease: HORIZON_EASE }}
        className="pointer-events-none absolute w-[480px] h-[480px] rounded-full bg-gradient-to-tr from-violet-700/35 via-indigo-600/25 to-cyan-500/30 blur-[110px]"
      />

      <div className="relative z-10 flex flex-col items-center text-center gap-7 max-w-md w-full">
        {/* Steps 4-6: 3D Perspective Logo + Luminous Energy Ring */}
        <div className="relative flex items-center justify-center" style={{ perspective: '900px' }}>
          {/* Outer rotating luminous energy ring */}
          <motion.div
            aria-hidden="true"
            initial={reducedMotion ? { opacity: 0.8 } : { opacity: 0, scale: 0.65 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.85, delay: reducedMotion ? 0 : 0.25, ease: HORIZON_EASE }}
            className="absolute -inset-6 rounded-full border border-cyan-400/35 shadow-[0_0_40px_rgba(56,189,248,0.28)]"
          >
            <div
              className={`w-full h-full rounded-full border-t-2 border-r border-cyan-300/80 border-r-violet-400/60 ${
                reducedMotion ? '' : 'animate-orbit-slow'
              }`}
            />
          </motion.div>

          {/* Secondary counter-rotating violet ring */}
          <motion.div
            aria-hidden="true"
            initial={reducedMotion ? { opacity: 0.6 } : { opacity: 0, scale: 0.8 }}
            animate={{ opacity: 0.75, scale: 1 }}
            transition={{ duration: 0.9, delay: reducedMotion ? 0 : 0.35, ease: HORIZON_EASE }}
            className="absolute -inset-3 rounded-full border border-violet-400/30"
          >
            <div
              className={`w-full h-full rounded-full border-b-2 border-violet-400/75 ${
                reducedMotion ? '' : 'animate-orbit-reverse'
              }`}
            />
          </motion.div>

          {/* Logo emerging with subtle 3D rotation & depth */}
          <motion.div
            initial={
              reducedMotion
                ? { opacity: 1 }
                : { opacity: 0, scale: 0.65, rotateX: 22, rotateY: -28 }
            }
            animate={{ opacity: 1, scale: 1, rotateX: 0, rotateY: 0 }}
            transition={{ duration: 0.8, delay: reducedMotion ? 0 : 0.2, ease: HORIZON_EASE }}
            className="relative rounded-3xl p-2 bg-[#0D1025]/80 backdrop-blur-xl border border-white/15 shadow-[0_20px_50px_rgba(124,58,237,0.45)]"
          >
            <HorizonLogo size="xl" />
          </motion.div>
        </div>

        {/* Steps 7-8: HORIZON 3.0 Brand Name & Tagline */}
        <motion.div
          initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: reducedMotion ? 0 : 0.55, ease: HORIZON_EASE }}
          className="space-y-2.5"
        >
          <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-white whitespace-nowrap">
            HORIZON <span className="bg-gradient-to-r from-violet-400 via-lavender-300 to-cyan-300 bg-clip-text text-transparent">3.0</span>
          </h1>
          <motion.p
            initial={reducedMotion ? { opacity: 1 } : { opacity: 0, letterSpacing: '0.18em' }}
            animate={{ opacity: 1, letterSpacing: '0.08em' }}
            transition={{ duration: 0.6, delay: reducedMotion ? 0 : 0.85, ease: HORIZON_EASE }}
            className="text-sm sm:text-base font-medium text-violet-200/90"
          >
            Plan. Learn. Build. Grow.
          </motion.p>
        </motion.div>

        {/* Step 9: Liquid light sweep progress bar */}
        <div className="w-48 h-1 rounded-full bg-white/10 overflow-hidden relative">
          <motion.div
            initial={reducedMotion ? { x: '0%' } : { x: '-100%' }}
            animate={{ x: '0%' }}
            transition={{ duration: reducedMotion ? 0.1 : 1.55, delay: reducedMotion ? 0 : 0.25, ease: HORIZON_EASE }}
            className="h-full w-full bg-gradient-to-r from-violet-500 via-cyan-400 to-violet-300"
          />
        </div>

        <button
          type="button"
          onClick={handleSkip}
          className="text-xs font-medium text-slate-400 hover:text-white transition-colors px-3 py-1.5 rounded-full hover:bg-white/5"
        >
          Enter Workspace
        </button>
      </div>
    </motion.div>
  );
};

const ONBOARDING_PILLARS = [
  {
    step: '01',
    title: 'Organize your study life.',
    description:
      'Plan daily, weekly, and monthly study blocks, set subject priorities, and run focused study timers that record real hours.',
    icon: CalendarCheck2,
  },
  {
    step: '02',
    title: 'Learn valuable technical skills.',
    description:
      'Follow structured roadmaps across BCA subjects, C++, DSA, Cybersecurity, Data Analytics, AI/ML, and Web Development.',
    icon: BookOpen,
  },
  {
    step: '03',
    title: 'Build real-world projects.',
    description:
      'Turn concepts into portfolio-ready projects with milestone checklists, tech stacks, GitHub links, and live project previews.',
    icon: FolderGit2,
  },
  {
    step: '04',
    title: 'Prepare for your career.',
    description:
      'Organize your fresher resume, track mock interviews, manage internship applications, and build genuine career readiness.',
    icon: Rocket,
  },
  {
    step: '05',
    title: 'Track your growth.',
    description:
      'Every metric starts at zero and grows strictly from your real study sessions, solved problems, revisions, and shipped milestones.',
    icon: LineChart,
  },
];

interface OnboardingFlowProps {
  onComplete: () => void;
}

export const OnboardingFlow: React.FC<OnboardingFlowProps> = ({ onComplete }) => {
  const [index, setIndex] = useState(0);
  const current = ONBOARDING_PILLARS[index];
  const Icon = current.icon;

  return (
    <div className="min-h-screen cosmic-canvas flex items-center justify-center p-4 sm:p-8">
      <div className="glass-panel-elevated glass-panel-glow max-w-2xl w-full rounded-3xl p-6 sm:p-10 space-y-8">
        <div className="flex items-center justify-between">
          <HorizonLogo size="sm" showText />
          <button
            type="button"
            onClick={onComplete}
            className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors px-3 py-1.5 rounded-lg"
          >
            Skip Intro
          </button>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={current.step}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22, ease: HORIZON_EASE }}
            className="space-y-6"
          >
            <div className="inline-flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-violet-600/15 dark:bg-violet-500/20 border border-violet-500/30 flex items-center justify-center text-violet-600 dark:text-cyan-300">
                <Icon className="w-6 h-6" />
              </div>
              <span className="font-mono-num text-xs text-slate-500 dark:text-slate-400">
                Step {current.step} of 05
              </span>
            </div>

            <div className="space-y-3">
              <h2 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-white leading-tight [text-wrap:balance]">
                {current.title}
              </h2>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                {current.description}
              </p>
            </div>
          </motion.div>
        </AnimatePresence>

        <div className="grid grid-cols-5 gap-2">
          {ONBOARDING_PILLARS.map((item, idx) => (
            <button
              key={item.step}
              type="button"
              aria-label={`Go to step ${idx + 1}: ${item.title}`}
              onClick={() => setIndex(idx)}
              className={`h-1.5 rounded-full transition-colors ${
                idx === index
                  ? 'bg-gradient-to-r from-cyan-400 to-violet-500'
                  : idx < index
                    ? 'bg-violet-500/45'
                    : 'bg-slate-200 dark:bg-white/10'
              }`}
            />
          ))}
        </div>

        <div className="flex items-center justify-between pt-2">
          <button
            type="button"
            disabled={index === 0}
            onClick={() => setIndex((i) => Math.max(0, i - 1))}
            className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 disabled:opacity-40 hover:bg-slate-900/5 dark:hover:bg-white/5 transition-colors"
          >
            Back
          </button>

          {index < ONBOARDING_PILLARS.length - 1 ? (
            <button
              type="button"
              onClick={() => setIndex((i) => i + 1)}
              className="btn-cosmic-primary inline-flex items-center gap-2 px-6 py-2.5 rounded-full text-sm font-semibold"
            >
              Next
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onComplete}
              className="btn-cosmic-primary inline-flex items-center gap-2 px-6 py-2.5 rounded-full text-sm font-semibold"
            >
              <Compass className="w-4 h-4" />
              Enter HORIZON 3.0
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
