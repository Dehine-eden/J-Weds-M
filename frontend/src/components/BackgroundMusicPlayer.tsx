import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import type { EventDisplayConfig } from '../config/eventConfig';
import type { TranslationBundle } from '../i18n/translations';

// #region Music Player Props & Helpers
interface MusicToggleButtonProps {
  hasMusic: boolean;
  playing: boolean;
  copy: TranslationBundle['music'];
  onToggle: () => void;
}

interface BackgroundMusicPlayerProps {
  musicPath: string;
  youtubeId: string;
  youtubeEmbedBaseUrl: string;
  started: boolean;
  playing: boolean;
  onPauseForVisibility: () => void;
}

function MusicNoteIcon() {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M9 18V5l12-2v13" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="18" cy="16" r="3" />
    </svg>
  );
}

function MutedSpeakerIcon() {
  return (
    <svg
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
      <line x1="22" x2="16" y1="9" y2="15" />
      <line x1="16" x2="22" y1="9" y2="15" />
    </svg>
  );
}

function extractSafeOrigin(url: string): string {
  if (!url) {
    return '';
  }
  try {
    return new URL(url).origin;
  } catch {
    return '';
  }
}

function buildYoutubeEmbedUrl(baseUrl: string, videoId: string): string {
  if (!baseUrl || !videoId) {
    return '';
  }
  const cleanBase = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
  const query = new URLSearchParams({
    autoplay: '1',
    mute: '0',
    loop: '1',
    playlist: videoId,
    playsinline: '1',
    enablejsapi: '1',
    controls: '0',
    rel: '0',
  });
  return `${cleanBase}/${videoId}?${query.toString()}`;
}

function postYoutubeCommand(
  iframe: HTMLIFrameElement | null,
  func: 'playVideo' | 'pauseVideo' | 'unMute' | 'setVolume',
  origin: string,
  args: Array<number | string> = []
): void {
  if (!iframe?.contentWindow || !origin) {
    return;
  }
  iframe.contentWindow.postMessage(
    JSON.stringify({ event: 'command', func, args }),
    origin
  );
}

function syncYoutubePlaybackState(
  iframe: HTMLIFrameElement | null,
  origin: string,
  playing: boolean
): void {
  if (playing) {
    postYoutubeCommand(iframe, 'unMute', origin);
    postYoutubeCommand(iframe, 'setVolume', origin, [75]);
    postYoutubeCommand(iframe, 'playVideo', origin);
    return;
  }
  postYoutubeCommand(iframe, 'pauseVideo', origin);
}

function useAudioElementSync(
  audioRef: RefObject<HTMLAudioElement | null>,
  musicPath: string,
  started: boolean,
  playing: boolean
): void {
  useEffect(() => {
    const audio = audioRef.current;
    if (!musicPath || !audio || !started) {
      return;
    }
    audio.volume = 0.45;
    if (playing) {
      void audio.play().catch(() => {
        // Wait for explicit guest tap if strict autoplay blocks first play.
      });
    } else {
      audio.pause();
    }
  }, [audioRef, musicPath, started, playing]);
}

function useYoutubeEmbedSync(
  iframeRef: RefObject<HTMLIFrameElement | null>,
  enabled: boolean,
  started: boolean,
  playing: boolean,
  origin: string
): void {
  useEffect(() => {
    if (!enabled || !started) {
      return;
    }
    syncYoutubePlaybackState(iframeRef.current, origin, playing);
  }, [iframeRef, enabled, started, playing, origin]);
}
// #endregion

// #region Music State Hook & Header Toggle Component
export function useWeddingMusicState(config: EventDisplayConfig) {
  const [started, setStarted] = useState(false);
  const [playing, setPlaying] = useState(true);
  const hasMusic = Boolean(
    config.weddingMusicPath || (config.weddingYoutubeId && config.youtubeEmbedBaseUrl)
  );

  function start(): void {
    if (hasMusic && !started) {
      setStarted(true);
    }
  }

  function toggle(): void {
    if (!hasMusic) {
      return;
    }
    if (!started) {
      const nextPlaying = !playing;
      setPlaying(nextPlaying);
      if (nextPlaying) {
        setStarted(true);
      }
      return;
    }
    setPlaying((prev) => !prev);
  }

  function pause(): void {
    setPlaying(false);
  }

  return { hasMusic, started, playing, start, toggle, pause };
}

export function MusicToggleButton({
  hasMusic,
  playing,
  copy,
  onToggle,
}: MusicToggleButtonProps) {
  if (!hasMusic) {
    return null;
  }
  const label = playing ? copy.muteAria : copy.unmuteAria;
  const shortText = playing ? copy.labelOn : copy.labelOff;

  return (
    <button
      type="button"
      className={playing ? 'music-toggle-btn is-playing' : 'music-toggle-btn'}
      aria-label={label}
      aria-pressed={playing}
      title={label}
      onClick={onToggle}
    >
      {playing ? <MusicNoteIcon /> : <MutedSpeakerIcon />}
      <span className="music-toggle-label">{shortText}</span>
    </button>
  );
}
// #endregion

// #region Persistent Looping Background Music Player
/**
 * Plays looping wedding background music without cutting when transitioning from
 * the envelope intro to the main invitation. Prefers local MP3 when configured,
 * otherwise uses the configured YouTube embed triggered by the guest's tap gesture.
 */
export function BackgroundMusicPlayer({
  musicPath,
  youtubeId,
  youtubeEmbedBaseUrl,
  started,
  playing,
  onPauseForVisibility,
}: BackgroundMusicPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const youtubeOrigin = useMemo(
    () => extractSafeOrigin(youtubeEmbedBaseUrl),
    [youtubeEmbedBaseUrl]
  );
  const youtubeEmbedUrl = useMemo(
    () => buildYoutubeEmbedUrl(youtubeEmbedBaseUrl, youtubeId),
    [youtubeEmbedBaseUrl, youtubeId]
  );

  useAudioElementSync(audioRef, musicPath, started, playing);
  useYoutubeEmbedSync(iframeRef, !musicPath && Boolean(youtubeEmbedUrl), started, playing, youtubeOrigin);

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden' && playing) {
        onPauseForVisibility();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [playing, onPauseForVisibility]);

  if (musicPath) {
    return <audio ref={audioRef} src={musicPath} loop preload="metadata" aria-hidden="true" />;
  }

  if (!started || !youtubeEmbedUrl) {
    return null;
  }

  return (
    <div className="wedding-youtube-dock" aria-hidden="true">
      <iframe
        ref={iframeRef}
        src={youtubeEmbedUrl}
        title="Wedding background music player"
        width="200"
        height="112"
        tabIndex={-1}
        allow="autoplay; encrypted-media"
        onLoad={() => syncYoutubePlaybackState(iframeRef.current, youtubeOrigin, playing)}
      />
    </div>
  );
}
// #endregion
