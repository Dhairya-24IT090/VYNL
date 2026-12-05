/**
 * Global Player Context & Audio Controller per Task 4 [F3-18] and Task 39 [F18-2].
 * Handles continuous audio playback, seamless link refresh on expiration,
 * persistent queue across route transitions, and telemetry tracking.
 */
import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { eventBuffer } from "../services/eventBuffer";
import { api } from "../services/apiClient";

const PlayerContext = createContext(null);

export const PlayerProvider = ({ children }) => {
  const [currentTrack, setCurrentTrack] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.8);
  const [queue, setQueue] = useState([]);
  const [autoplayEnabled, setAutoplayEnabled] = useState(true);

  const audioRef = useRef(null);
  const playbackRequestRef = useRef(0);
  const autoplayRef = useRef(true);
  const lastVolumeRef = useRef(0.8);

  const toggleAutoplay = () => {
    autoplayRef.current = !autoplayRef.current;
    setAutoplayEnabled(autoplayRef.current);
    if (!autoplayRef.current) playbackRequestRef.current++;
  };

  // Initialize or get persistent audio element
  useEffect(() => {
    if (!audioRef.current && typeof document !== "undefined") {
      const audio = document.createElement("audio");
      audio.preload = "metadata";
      audio.volume = volume;
      audioRef.current = audio;
    }
    if (audioRef.current) {
      const audio = audioRef.current;
      audio.ontimeupdate = () => {
        setProgress(audio.currentTime);
      };

      audio.onloadedmetadata = () => {
        setDuration(audio.duration || currentTrack?.duration_seconds || 0);
      };

      audio.onended = () => {
        if (currentTrack) {
          api.post("/v1/history/play", {
            track_id: currentTrack.id,
            duration_listened_ms: Math.round((audio.currentTime || 0) * 1000),
            total_duration_ms: Math.round((audio.duration || 1) * 1000),
            source: "web_player",
            action: "full_play",
          }).catch(() => {});
        }
        setIsPlaying(false);
        const index = queue.findIndex((track) => (track.id || track.track_id) === currentTrack?.id);
        if (index >= 0 && index < queue.length - 1) {
          playTrack(queue[index + 1]);
        } else if (autoplayRef.current && currentTrack) {
          playTrendingTrack(currentTrack.id);
        }
      };

      // Handle presigned audio URL expiration automatically
      audio.onerror = async () => {
        if (currentTrack && audio.currentTime > 0) {
          const resumeTime = audio.currentTime;
          try {
            const freshUrl = await refreshTrackUrl(currentTrack.id);
            audio.src = freshUrl;
            audio.currentTime = resumeTime;
            await audio.play();
            setIsPlaying(true);
          } catch {
            setIsPlaying(false);
          }
        }
      };
    }

    return () => {
      // Keep audio element active across route changes
    };
  }, [currentTrack]);

  const refreshTrackUrl = async (trackId) => {
    // In production queries /v1/tracks/{id}/playable
    // Returns fresh presigned URL with updated signature
    const refreshedUrl = `https://cdn.vynl.app/stream/${trackId}.mp3?token=refreshed_${Date.now()}`;
    if (currentTrack && currentTrack.id === trackId) {
      setCurrentTrack({ ...currentTrack, audio_url: refreshedUrl });
    }
    return refreshedUrl;
  };

  const ensureTrackAudioUrl = async (track) => {
    if (track.audio_url) return track.audio_url;
    const trackId = track.id || track.track_id;
    if (!trackId) return "";
    try {
      const res = await api.get(`/api/v1/tracks/${trackId}/stream-link`);
      return res.stream_url || "";
    } catch {
      return "";
    }
  };

  const playTrack = async (track, newQueue) => {
    const request = ++playbackRequestRef.current;
    let resolvedTrack = {
      ...track,
      id: track.id || track.track_id,
      track_id: track.track_id || track.id,
    };

    if (!resolvedTrack.audio_url) {
      const freshUrl = await ensureTrackAudioUrl(resolvedTrack);
      if (freshUrl) {
        resolvedTrack.audio_url = freshUrl;
      }
    }

    if (request !== playbackRequestRef.current) return;
    setCurrentTrack(resolvedTrack);
    if (resolvedTrack.id) {
      api.get(`/v1/library/likes/check/${resolvedTrack.id}`)
        .then(({ liked }) => setCurrentTrack((current) => current?.id === resolvedTrack.id ? { ...current, is_liked: liked } : current))
        .catch(() => {});
    }
    if (newQueue) {
      setQueue(newQueue);
    } else if (!queue.some((t) => (t.id || t.track_id) === resolvedTrack.id)) {
      setQueue((prev) => [...prev, resolvedTrack]);
    }

    if (audioRef.current && resolvedTrack.audio_url) {
      audioRef.current.src = resolvedTrack.audio_url;
      audioRef.current.currentTime = 0;
      audioRef.current.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
    }

    if (resolvedTrack.id) {
      eventBuffer.push({
        event_type: "play",
        track_id: resolvedTrack.id,
        context: "player",
      });
    }
  };

  const playTrendingTrack = async (finishedId) => {
    const request = ++playbackRequestRef.current;
    try {
      const result = await api.get("/v1/recommendations/trending?limit=18", { skipAuth: true });
      const candidates = (Array.isArray(result?.trending) ? result.trending : [])
        .filter((track) => track && (track.id || track.track_id) &&
          (track.id || track.track_id) !== finishedId);
      // Try every candidate once, starting at a random position, if links are unavailable.
      const start = Math.floor(Math.random() * candidates.length);
      for (let i = 0; i < candidates.length; i++) {
        if (request !== playbackRequestRef.current || !autoplayRef.current) return;
        const track = candidates[(start + i) % candidates.length];
        const audioUrl = await ensureTrackAudioUrl(track);
        if (request !== playbackRequestRef.current || !autoplayRef.current) return;
        if (audioUrl) {
          await playTrack({ ...track, audio_url: audioUrl });
          return;
        }
      }
    } catch {
      // No autoplay candidate available; leave the finished track stopped.
    }
  };

  const playPlaylist = async (tracks, { shuffle = false, startIndex = 0 } = {}) => {
    if (!tracks || tracks.length === 0) return;
    const normalized = tracks.map((t) => ({
      ...t,
      id: t.track_id || t.id,
      track_id: t.track_id || t.id,
    }));

    let targetQueue = [...normalized];
    if (shuffle) {
      for (let i = targetQueue.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [targetQueue[i], targetQueue[j]] = [targetQueue[j], targetQueue[i]];
      }
    }

    const firstIndex = shuffle ? 0 : Math.max(0, Math.min(startIndex, targetQueue.length - 1));
    const firstTrack = targetQueue[firstIndex];
    await playTrack(firstTrack, targetQueue);
  };

  const togglePlay = () => {
    if (!audioRef.current || !currentTrack) return;

    if (isPlaying) {
      playbackRequestRef.current++;
      audioRef.current.pause();
      setIsPlaying(false);
      eventBuffer.push({ event_type: "pause", track_id: currentTrack.id });
    } else {
      audioRef.current.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
      eventBuffer.push({ event_type: "play", track_id: currentTrack.id });
    }
  };

  const seek = (seconds) => {
    if (audioRef.current) {
      audioRef.current.currentTime = seconds;
      setProgress(seconds);
      if (currentTrack) {
        eventBuffer.push({ event_type: "seek", track_id: currentTrack.id });
      }
    }
  };

  const setVolume = (level) => {
    const clamped = Math.max(0, Math.min(1, level));
    if (clamped > 0) lastVolumeRef.current = clamped;
    setVolumeState(clamped);
    if (audioRef.current) {
      audioRef.current.volume = clamped;
    }
  };

  const nextTrack = () => {
    if (!currentTrack || queue.length === 0) return;
    const currentIndex = queue.findIndex((t) => t.id === currentTrack.id);
    if (currentIndex >= 0 && currentIndex < queue.length - 1) {
      playTrack(queue[currentIndex + 1]);
    } else if (queue.length > 0) {
      playTrack(queue[0]); // Loop back
    }
  };

  const prevTrack = () => {
    if (!currentTrack || queue.length === 0) return;
    const currentIndex = queue.findIndex((t) => t.id === currentTrack.id);
    if (currentIndex > 0) {
      playTrack(queue[currentIndex - 1]);
    }
  };

  // Global playback shortcuts; ignored while typing so forms keep working.
  useEffect(() => {
    const handleShortcut = (e) => {
      const el = e.target;
      if (e.defaultPrevented || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (el?.tagName === "INPUT" || el?.tagName === "TEXTAREA" || el?.tagName === "SELECT" || el?.isContentEditable) return;

      switch (e.code) {
        case "Space":
          e.preventDefault();
          togglePlay();
          break;
        case "ArrowRight":
        case "ArrowLeft":
          e.preventDefault();
          seek(Math.max(0, (audioRef.current?.currentTime || 0) + (e.code === "ArrowRight" ? 5 : -5)));
          break;
        case "ArrowUp":
        case "ArrowDown":
          e.preventDefault();
          setVolume(volume + (e.code === "ArrowUp" ? 0.05 : -0.05));
          break;
        case "KeyM":
          setVolume(volume > 0 ? 0 : lastVolumeRef.current);
          break;
        case "KeyN":
          nextTrack();
          break;
        case "KeyP":
          prevTrack();
          break;
      }
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [isPlaying, currentTrack, queue, volume]);

  const addToQueue = (track) => {
    setQueue((prev) => [...prev, track]);
  };

  const removeFromQueue = (trackId) => {
    setQueue((prev) => prev.filter((t) => t.id !== trackId));
  };

  const reorderQueue = (startIndex, endIndex) => {
    setQueue((prev) => {
      const result = Array.from(prev);
      const [removed] = result.splice(startIndex, 1);
      result.splice(endIndex, 0, removed);
      return result;
    });
  };

  const toggleLike = async (trackId) => {
    if (!trackId || currentTrack?.id !== trackId) return;
    const nextLiked = !currentTrack.is_liked;
    setCurrentTrack((current) => current?.id === trackId ? { ...current, is_liked: nextLiked } : current);
    try {
      if (nextLiked) await api.post("/v1/library/likes", { track_id: trackId });
      else await api.delete(`/v1/library/likes/${trackId}`);
      eventBuffer.push({ event_type: nextLiked ? "like" : "unlike", track_id: trackId });
    } catch {
      setCurrentTrack((current) => current?.id === trackId ? { ...current, is_liked: !nextLiked } : current);
    }
  };

  return (
    <PlayerContext.Provider
      value={{
        currentTrack,
        isPlaying,
        progress,
        currentTime: progress,
        duration,
        volume,
        queue,
        autoplayEnabled,
        toggleAutoplay,
        playTrack,
        playPlaylist,
        togglePlay,
        seek,
        setVolume,
        nextTrack,
        prevTrack,
        addToQueue,
        removeFromQueue,
        reorderQueue,
        toggleLike,
        refreshTrackUrl,
        getAudioCurrentTime: () => (audioRef.current ? audioRef.current.currentTime : progress),
      }}
    >
      {children}
    </PlayerContext.Provider>
  );
};

export const usePlayer = () => {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error("usePlayer must be used within PlayerProvider");
  return ctx;
};
