import React, { useMemo, useState } from 'react';
import { CheckCircle2, ExternalLink, ListVideo, Play, Plus, Trash2, Youtube } from 'lucide-react';
import { useHorizon } from '../context/HorizonContext';
import { LEARNING_CATEGORIES } from '../data/roadmaps';
import { YoutubeItem } from '../types/horizon';
import { generateDocId, getYoutubeEmbedUrl, parseYoutubeUrl } from '../lib/validators';

export const YoutubeCinemaModule: React.FC = () => {
  const {
    youtubeItems,
    activeVideo,
    setActiveVideoId,
    createItem,
    updateItem,
    deleteItem,
    pushToast,
  } = useHorizon();

  const [urlInput, setUrlInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [categoryInput, setCategoryInput] = useState<string>(LEARNING_CATEGORIES[1]);
  const [playlistInput, setPlaylistInput] = useState('My Study Playlist');

  const [statusFilter, setStatusFilter] = useState<'all' | 'watchlist' | 'watching' | 'completed'>('all');
  const [selectedPlaylistFolder, setSelectedPlaylistFolder] = useState<string>('All Playlists');
  const [notesDraft, setNotesDraft] = useState('');
  const [loadedNoteId, setLoadedNoteId] = useState<string | null>(null);

  if (activeVideo && loadedNoteId !== activeVideo.id) {
    setLoadedNoteId(activeVideo.id);
    setNotesDraft(activeVideo.personalNotes || '');
  }

  const playlists = useMemo(() => {
    const names = new Set<string>();
    youtubeItems.forEach((i) => {
      if (i.playlistName) names.add(i.playlistName);
    });
    return Array.from(names);
  }, [youtubeItems]);

  const filteredItems = useMemo(() => {
    return youtubeItems.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (selectedPlaylistFolder !== 'All Playlists' && item.playlistName !== selectedPlaylistFolder) {
        return false;
      }
      return true;
    });
  }, [selectedPlaylistFolder, statusFilter, youtubeItems]);

  const handleAddVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseYoutubeUrl(urlInput);
    if (!parsed) {
      pushToast('Please paste a valid YouTube video or playlist URL (youtube.com or youtu.be).', 'error');
      return;
    }
    const title = titleInput.trim() || `YouTube ${parsed.itemType === 'playlist' ? 'Playlist' : 'Lecture'}`;
    const newId = generateDocId('yt');
    const ok = await createItem('youtubeItems', newId, {
      youtubeId: parsed.youtubeId,
      itemType: parsed.itemType,
      title: title.slice(0, 140),
      category: categoryInput,
      playlistName: playlistInput.trim().slice(0, 80) || 'General Lectures',
      url: parsed.normalizedUrl,
      status: 'watchlist',
      personalNotes: '',
    });
    if (ok) {
      setUrlInput('');
      setTitleInput('');
      setActiveVideoId(newId);
      pushToast('Added to YouTube Cinema playlist.', 'success');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            YouTube Cinema
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Playlist theater — all playlist videos loaded on one side, playing in sync on the other side.
          </p>
        </div>

        <div className="inline-flex p-1 rounded-full glass-panel-subtle self-start">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'watchlist', label: 'Watchlist' },
              { id: 'watching', label: 'Watching' },
              { id: 'completed', label: 'Completed' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all ${
                statusFilter === f.id ? 'btn-cosmic-primary' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Add YouTube Link Form */}
      <form onSubmit={handleAddVideo} className="glass-panel glass-panel-glow rounded-3xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <input
          type="url"
          value={urlInput}
          onChange={(e) => setUrlInput(e.target.value)}
          placeholder="Paste YouTube video or playlist URL..."
          required
          className="lg:col-span-2 px-3.5 py-2.5 rounded-xl bg-white/70 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-sm"
        />
        <input
          type="text"
          value={titleInput}
          onChange={(e) => setTitleInput(e.target.value)}
          placeholder="Lecture title"
          maxLength={140}
          required
          className="px-3.5 py-2.5 rounded-xl bg-white/70 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-sm"
        />
        <select
          value={categoryInput}
          onChange={(e) => setCategoryInput(e.target.value)}
          aria-label="Video category"
          className="px-3.5 py-2.5 rounded-xl bg-white/70 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-sm"
        >
          {LEARNING_CATEGORIES.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <div className="flex gap-2">
          <input
            type="text"
            value={playlistInput}
            onChange={(e) => setPlaylistInput(e.target.value)}
            placeholder="Playlist folder"
            maxLength={80}
            required
            className="w-full px-3 py-2.5 rounded-xl bg-white/70 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-sm"
          />
          <button
            type="submit"
            className="btn-cosmic-primary inline-flex items-center gap-1 px-4 py-2.5 rounded-full text-sm font-medium shrink-0"
          >
            <Plus className="w-4 h-4" />
            Add
          </button>
        </div>
      </form>

      {/* Synchronized Split Layout: Playlist Videos on Left (One Side) & Player on Right (Other Side in Sync) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Side: Synchronized Playlist Queue & Video List */}
        <div className="lg:col-span-5 glass-panel glass-panel-glow rounded-3xl p-5 space-y-4 h-fit">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <ListVideo className="w-4 h-4 text-cyan-400" />
              Playlist Queue ({filteredItems.length})
            </h2>
            <select
              value={selectedPlaylistFolder}
              onChange={(e) => setSelectedPlaylistFolder(e.target.value)}
              aria-label="Filter by playlist folder"
              className="px-3 py-1 rounded-full bg-white/70 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-xs font-medium text-cyan-600 dark:text-cyan-300"
            >
              <option value="All Playlists">All Playlists</option>
              {playlists.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>

          {filteredItems.length === 0 ? (
            <div className="py-12 text-center space-y-2 border border-dashed border-slate-300 dark:border-white/10 rounded-2xl">
              <Youtube className="w-6 h-6 mx-auto text-slate-400" />
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No videos in this playlist folder. Add a YouTube URL above.
              </p>
            </div>
          ) : (
            <div className="space-y-2 max-h-[560px] overflow-y-auto pr-1">
              {filteredItems.map((item, idx) => {
                const selected = activeVideo?.id === item.id;
                const thumbUrl = `https://img.youtube.com/vi/${encodeURIComponent(item.youtubeId)}/mqdefault.jpg`;
                return (
                  <div
                    key={item.id}
                    className={`p-3 rounded-2xl flex items-center justify-between gap-3 border transition-all ${
                      selected
                        ? 'bg-gradient-to-r from-violet-600/20 to-cyan-500/15 border-cyan-400/60 shadow-lg'
                        : 'glass-panel-subtle border-transparent hover:border-violet-400/35'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveVideoId(item.id)}
                      className="flex items-center gap-3 text-left min-w-0 flex-1"
                    >
                      <div className="w-16 h-11 rounded-xl overflow-hidden bg-slate-900 border border-white/10 shrink-0 relative">
                        <img
                          src={thumbUrl}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-slate-950/40 flex items-center justify-center">
                          {selected ? (
                            <span className="w-3 h-3 rounded-full bg-cyan-400 animate-pulse shadow-[0_0_10px_#22d3ee]" />
                          ) : item.status === 'completed' ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                          ) : (
                            <Play className="w-3.5 h-3.5 text-white" />
                          )}
                        </div>
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-[10px] text-cyan-600 dark:text-cyan-300 font-mono">
                          <span>#{idx + 1}</span>
                          <span>·</span>
                          <span className="truncate">{item.playlistName || 'General'}</span>
                        </div>
                        <p className={`text-xs font-medium truncate mt-0.5 ${selected ? 'text-cyan-500 dark:text-cyan-200 font-semibold' : 'text-slate-900 dark:text-white'}`}>
                          {item.title}
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => deleteItem('youtubeItems', item.id)}
                      aria-label="Remove video"
                      className="p-1.5 text-slate-400 hover:text-rose-500 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Side: Active Synchronized Player Theater + Notes */}
        <div className="lg:col-span-7 space-y-4">
          {activeVideo ? (
            <div className="glass-panel-elevated rounded-3xl p-5 space-y-4">
              <div className="aspect-video w-full rounded-2xl overflow-hidden bg-[#070817] border border-violet-400/30">
                <iframe
                  title={activeVideo.title}
                  src={getYoutubeEmbedUrl(activeVideo.youtubeId, activeVideo.itemType)}
                  className="w-full h-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>

              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-cyan-600 dark:text-cyan-400 font-medium">
                    {activeVideo.category} · Playlist: {activeVideo.playlistName || 'General'}
                  </p>
                  <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white mt-0.5">
                    {activeVideo.title}
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={activeVideo.status}
                    onChange={(e) =>
                      updateItem('youtubeItems', activeVideo.id, {
                        status: e.target.value as YoutubeItem['status'],
                      })
                    }
                    aria-label="Video watch status"
                    className="px-3 py-1.5 rounded-full bg-white/70 dark:bg-slate-950/60 border border-slate-200 dark:border-white/10 text-xs"
                  >
                    <option value="watchlist">Watchlist</option>
                    <option value="watching">Watching</option>
                    <option value="completed">Completed</option>
                  </select>
                  <a
                    href={activeVideo.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full glass-panel-subtle text-xs text-slate-600 dark:text-slate-300 hover:text-cyan-400"
                  >
                    YouTube <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-200/70 dark:border-white/10">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Synchronized Personal Lecture Notes
                </label>
                <textarea
                  rows={4}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="Record timestamps, key takeaways, and formulas while watching..."
                  maxLength={2000}
                  className="w-full px-3.5 py-2.5 rounded-2xl bg-white/70 dark:bg-slate-950/50 border border-slate-200 dark:border-white/10 text-sm"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={async () => {
                      await updateItem('youtubeItems', activeVideo.id, {
                        personalNotes: notesDraft.slice(0, 2000),
                      });
                      pushToast('Video notes saved in sync.', 'success');
                    }}
                    className="btn-cosmic-primary px-5 py-2 rounded-full text-xs font-medium"
                  >
                    Save Notes
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="glass-panel rounded-3xl p-12 text-center space-y-3">
              <Youtube className="w-10 h-10 mx-auto text-violet-400" />
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Select a video from the playlist queue
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Click any video on the left to load and play it in the synchronized theater.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
