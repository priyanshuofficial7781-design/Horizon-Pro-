import React, { useEffect, useState } from 'react';
import {
  ArrowUp,
  ExternalLink,
  Pause,
  Play,
  Repeat,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  Youtube,
} from 'lucide-react';
import { AppModuleId } from '../types/horizon';
import { useHorizon } from '../context/HorizonContext';
import { getYoutubeEmbedUrl } from '../lib/validators';

interface BottomCinemaBarProps {
  activeTab: AppModuleId;
  onSelectTab: (tab: AppModuleId) => void;
}

export const BottomCinemaBar: React.FC<BottomCinemaBarProps> = ({ activeTab, onSelectTab }) => {
  const {
    youtubeItems,
    activeVideo,
    isMiniPlayerPlaying,
    setIsMiniPlayerPlaying,
    playNextVideo,
    playPrevVideo,
    setActiveVideoId,
    preferences,
  } = useHorizon();

  const [showBackToTop, setShowBackToTop] = useState(false);
  const [shuffled, setShuffled] = useState(false);
  const [repeated, setRepeated] = useState(false);
  const [muted, setMuted] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      setShowBackToTop(window.scrollY > 240);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setElapsedSec(0);
  }, [activeVideo?.id]);

  useEffect(() => {
    if (!isMiniPlayerPlaying || !activeVideo) return;
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeVideo, isMiniPlayerPlaying]);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const thumbUrl = activeVideo
    ? `https://img.youtube.com/vi/${encodeURIComponent(activeVideo.youtubeId)}/mqdefault.jpg`
    : null;

  const progressPct = activeVideo ? Math.min(100, Math.round(((elapsedSec % 1800) / 1800) * 100)) : 0;

  return (
    <>
      {/* Hidden/compact audio-video embed only when user explicitly clicks Play outside YoutubeCinema */}
      {isMiniPlayerPlaying && activeVideo && activeTab !== 'youtube' && (
        <div className="sr-only" aria-hidden="true">
          <iframe
            title={`Mini-player audio for ${activeVideo.title}`}
            src={`${getYoutubeEmbedUrl(activeVideo.youtubeId, activeVideo.itemType)}&autoplay=1&mute=${muted ? 1 : 0}`}
            allow="autoplay; encrypted-media"
          />
        </div>
      )}

      {/* Persistent Floating Bottom Bar */}
      <div
        className={`fixed z-30 left-3 right-3 lg:left-[268px] lg:right-6 transition-all duration-200 ${
          activeVideo ? 'bottom-[72px] lg:bottom-4' : 'hidden lg:block lg:bottom-4'
        }`}
      >
        <div className="max-w-[1400px] mx-auto flex items-center gap-3">
          <div className="flex-1 glass-panel-elevated rounded-full px-3.5 sm:px-5 py-2 flex items-center justify-between gap-3 sm:gap-5 border border-violet-400/30">
            {activeVideo ? (
              <>
                {/* Left Track Thumbnail + Info */}
                <button
                  type="button"
                  onClick={() => {
                    setActiveVideoId(activeVideo.id);
                    onSelectTab('youtube');
                  }}
                  className="flex items-center gap-3 min-w-0 max-w-[240px] text-left group"
                >
                  <div className="w-10 h-10 rounded-xl overflow-hidden bg-slate-900 border border-white/15 shrink-0 relative">
                    {thumbUrl ? (
                      <img
                        src={thumbUrl}
                        alt={activeVideo.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-violet-400">
                        <Youtube className="w-4 h-4" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white truncate group-hover:text-violet-400 transition-colors">
                      {activeVideo.title}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {activeVideo.category}
                      {activeVideo.playlistName ? ` · ${activeVideo.playlistName}` : ''}
                    </p>
                  </div>
                </button>

                {/* Center Playback Controls */}
                <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShuffled((s) => !s)}
                    aria-label="Toggle shuffle queue"
                    className={`hidden sm:inline-flex p-1.5 rounded-full transition-colors ${
                      shuffled ? 'text-cyan-400' : 'text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={playPrevVideo}
                    disabled={youtubeItems.length < 2}
                    aria-label="Previous video"
                    className="p-1.5 rounded-full text-slate-500 dark:text-slate-300 hover:text-white disabled:opacity-35 transition-colors"
                  >
                    <SkipBack className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsMiniPlayerPlaying((p) => !p)}
                    aria-label={isMiniPlayerPlaying ? 'Pause mini-player' : 'Play mini-player'}
                    className="w-9 h-9 rounded-full btn-cosmic-primary flex items-center justify-center shrink-0"
                  >
                    {isMiniPlayerPlaying ? (
                      <Pause className="w-4 h-4" />
                    ) : (
                      <Play className="w-4 h-4 translate-x-[1px]" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={playNextVideo}
                    disabled={youtubeItems.length < 2}
                    aria-label="Next video"
                    className="p-1.5 rounded-full text-slate-500 dark:text-slate-300 hover:text-white disabled:opacity-35 transition-colors"
                  >
                    <SkipForward className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setRepeated((r) => !r)}
                    aria-label="Toggle repeat"
                    className={`hidden sm:inline-flex p-1.5 rounded-full transition-colors ${
                      repeated ? 'text-cyan-400' : 'text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Repeat className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Progress Bar & Audio Equalizer */}
                <div className="hidden md:flex items-center gap-3 flex-1 max-w-xs">
                  <div className="flex-1 h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-violet-500 transition-all duration-300"
                      style={{ width: `${Math.max(4, progressPct)}%` }}
                    />
                  </div>
                  <span className="font-mono-num text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                    {formatTimer(elapsedSec)}
                  </span>
                </div>

                <div className="hidden sm:flex items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setMuted((m) => !m)}
                    aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                    className="p-1.5 rounded-full text-slate-500 dark:text-slate-300 hover:text-white"
                  >
                    {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                  </button>
                  <div className="flex items-end gap-0.5 h-4" aria-hidden="true">
                    {[10, 16, 12, 15, 9].map((h, i) => (
                      <span
                        key={i}
                        className={`w-1 rounded-full bg-gradient-to-t from-violet-500 to-cyan-400 transition-all ${
                          isMiniPlayerPlaying && !preferences.reducedMotion ? 'animate-pulse' : 'opacity-45'
                        }`}
                        style={{ height: `${isMiniPlayerPlaying ? h : Math.max(4, Math.floor(h / 2))}px` }}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectTab('youtube')}
                    title="Open in YouTube Cinema"
                    className="p-1.5 rounded-full text-slate-400 hover:text-cyan-400 transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                </div>
              </>
            ) : (
              /* Clean Idle Mini-Player State when no YouTube lecture is saved yet */
              <div className="w-full flex items-center justify-between gap-4 py-0.5">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-violet-500/15 border border-violet-400/30 flex items-center justify-center text-violet-500 dark:text-violet-300 shrink-0">
                    <Youtube className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 truncate">
                      YouTube Cinema Mini-Player
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      Idle — Add a study lecture in YouTube Cinema to play distraction-free
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectTab('youtube')}
                  className="px-4 py-1.5 rounded-full btn-cosmic-primary text-xs font-medium shrink-0"
                >
                  Open Cinema
                </button>
              </div>
            )}
          </div>

          {/* Scroll-triggered Back to Top Pill */}
          {showBackToTop && (
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              aria-label="Back to Top"
              className="shrink-0 glass-panel rounded-full px-4 py-2.5 text-xs font-medium text-slate-800 dark:text-slate-100 hover:border-violet-400/60 inline-flex items-center gap-1.5 shadow-lg transition-all"
            >
              <ArrowUp className="w-3.5 h-3.5 text-cyan-400" />
              <span className="hidden sm:inline">Back to Top</span>
            </button>
          )}
        </div>
      </div>
    </>
  );
};
