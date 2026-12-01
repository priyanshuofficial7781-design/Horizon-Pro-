import React from 'react';

interface HorizonLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
  className?: string;
}

const SIZE_MAP = {
  sm: 28,
  md: 36,
  lg: 54,
  xl: 84,
};

export const HorizonLogo: React.FC<HorizonLogoProps> = ({
  size = 'md',
  showText = false,
  className = '',
}) => {
  const px = SIZE_MAP[size];

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width={px}
        height={px}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0 drop-shadow-[0_6px_20px_rgba(124,58,237,0.45)]"
      >
        <defs>
          <linearGradient id="horizonGlassBg" x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#171C47" />
            <stop offset="100%" stopColor="#070817" />
          </linearGradient>
          <linearGradient id="horizonLeft" x1="12" y1="8" x2="26" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="52%" stopColor="#818CF8" />
            <stop offset="100%" stopColor="#7C3AED" />
          </linearGradient>
          <linearGradient id="horizonRight" x1="38" y1="8" x2="52" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#C4B5FD" />
            <stop offset="50%" stopColor="#8B5CF6" />
            <stop offset="100%" stopColor="#4F46E5" />
          </linearGradient>
          <linearGradient id="horizonBridge" x1="18" y1="32" x2="48" y2="30" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="55%" stopColor="#A78BFA" />
            <stop offset="100%" stopColor="#C4B5FD" />
          </linearGradient>
          <linearGradient id="horizonRim" x1="4" y1="4" x2="60" y2="60" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="rgba(255,255,255,0.45)" />
            <stop offset="50%" stopColor="rgba(167,139,250,0.25)" />
            <stop offset="100%" stopColor="rgba(56,189,248,0.4)" />
          </linearGradient>
        </defs>
        <rect
          x="3"
          y="3"
          width="58"
          height="58"
          rx="16"
          fill="url(#horizonGlassBg)"
          stroke="url(#horizonRim)"
          strokeWidth="1.5"
        />
        <path
          d="M19 15C19 13.3431 20.3431 12 22 12H25.5C27.1569 12 28.5 13.3431 28.5 15V49C28.5 50.6569 27.1569 52 25.5 52H22C20.3431 52 19 50.6569 19 49V15Z"
          transform="skewX(-8)"
          fill="url(#horizonLeft)"
        />
        <path
          d="M39 15C39 13.3431 40.3431 12 42 12H45.5C47.1569 12 48.5 13.3431 48.5 15V49C48.5 50.6569 47.1569 52 45.5 52H42C40.3431 52 39 50.6569 39 49V15Z"
          transform="skewX(-8)"
          fill="url(#horizonRight)"
        />
        <path
          d="M21 31.5C26 27.5 37 26.5 43.5 30.5C38 35.5 27 36.5 21 31.5Z"
          fill="url(#horizonBridge)"
        />
      </svg>
      {showText && (
        <span className="font-display font-bold tracking-tight whitespace-nowrap text-slate-900 dark:text-white text-lg shrink-0">
          HORIZON <span className="text-violet-600 dark:text-cyan-400">3.0</span>
        </span>
      )}
    </div>
  );
};
