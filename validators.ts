export function sanitizeHttpUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString().slice(0, 300);
    }
    return '';
  } catch {
    return '';
  }
}

export function parseYoutubeUrl(rawUrl: string): {
  valid: boolean;
  youtubeId: string;
  itemType: 'video' | 'playlist';
  embedUrl: string;
  normalizedUrl: string;
} | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  try {
    const url = new URL(trimmed);
    const host = url.hostname.replace(/^www\./, '').toLowerCase();
    const allowedHosts = ['youtube.com', 'm.youtube.com', 'youtu.be', 'youtube-nocookie.com'];
    if (!allowedHosts.includes(host)) {
      return null;
    }

    const listParam = url.searchParams.get('list');
    const vParam = url.searchParams.get('v');

    if (host === 'youtu.be') {
      const id = url.pathname.replace('/', '').split('/')[0];
      if (/^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
        return {
          valid: true,
          youtubeId: id,
          itemType: 'video',
          embedUrl: `https://www.youtube-nocookie.com/embed/${id}`,
          normalizedUrl: `https://www.youtube.com/watch?v=${id}`,
        };
      }
      return null;
    }

    if (url.pathname === '/playlist' && listParam && /^[a-zA-Z0-9_-]{10,64}$/.test(listParam)) {
      return {
        valid: true,
        youtubeId: listParam,
        itemType: 'playlist',
        embedUrl: `https://www.youtube-nocookie.com/embed/videoseries?list=${listParam}`,
        normalizedUrl: `https://www.youtube.com/playlist?list=${listParam}`,
      };
    }

    if (vParam && /^[a-zA-Z0-9_-]{6,20}$/.test(vParam)) {
      return {
        valid: true,
        youtubeId: vParam,
        itemType: 'video',
        embedUrl: `https://www.youtube-nocookie.com/embed/${vParam}`,
        normalizedUrl: `https://www.youtube.com/watch?v=${vParam}`,
      };
    }

    if (url.pathname.startsWith('/embed/') || url.pathname.startsWith('/shorts/') || url.pathname.startsWith('/live/')) {
      const parts = url.pathname.split('/').filter(Boolean);
      const id = parts[1];
      if (id && /^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
        return {
          valid: true,
          youtubeId: id,
          itemType: 'video',
          embedUrl: `https://www.youtube-nocookie.com/embed/${id}`,
          normalizedUrl: `https://www.youtube.com/watch?v=${id}`,
        };
      }
    }

    return null;
  } catch {
    return null;
  }
}

export function getYoutubeEmbedUrl(youtubeId: string, itemType: 'video' | 'playlist'): string {
  const safeId = youtubeId.replace(/[^a-zA-Z0-9_-]/g, '');
  if (itemType === 'playlist') {
    return `https://www.youtube-nocookie.com/embed/videoseries?list=${safeId}`;
  }
  return `https://www.youtube-nocookie.com/embed/${safeId}`;
}

export function getTodayIsoDate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function generateDocId(prefix: string): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20);
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  return `${cleanPrefix}_${rand}`;
}

export function clampStr(val: string, maxLen: number): string {
  return val.trim().slice(0, maxLen);
}
