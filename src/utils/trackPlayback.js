import { api } from "../services/apiClient";

/**
 * Returns a stable identifier for UI keys/matching across stored and un-ingested tracks.
 */
export function getTrackKey(track) {
  return (
    track?.track_id ||
    track?.id ||
    (track?.apple_track_id ? `apple-${track.apple_track_id}` : undefined)
  );
}

/**
 * Ensures a track has a stored track_id (ingesting from Apple Music metadata if needed),
 * mutating track.track_id on success so subsequent actions reuse it.
 */
export async function ensureStoredTrackId(track) {
  const existingId = track?.track_id || track?.id;
  if (existingId) return existingId;

  if (!track?.apple_track_id && !(track?.title && track?.artist)) {
    throw new Error("Track metadata incomplete");
  }

  const res = await fetch("/api/v1/tracks/ingest", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title: track.title,
      artist: track.artist,
      apple_track_id: track.apple_track_id,
      apple_music_url: track.apple_music_url,
    }),
  });

  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.detail || `Ingest failed (${res.status})`);
  }

  const data = await res.json();
  if (!data?.track_id) {
    throw new Error("Ingest did not return a track_id");
  }

  track.track_id = data.track_id;
  return data.track_id;
}

/**
 * Resolves a playable track object with a live stream_url, ingesting first if needed.
 */
export async function ensureStreamableTrack(track) {
  if (track?.audio_url) return track;

  const resolvedId = await ensureStoredTrackId(track);
  const res = await api.get(`/api/v1/tracks/${resolvedId}/stream-link`);

  return {
    id: resolvedId,
    track_id: resolvedId,
    title: track.title,
    artist: track.artist,
    duration_seconds:
      track.duration_seconds || Math.round((track.duration_ms || 0) / 1000),
    audio_url: res.stream_url,
    cover_url: track.cover_url || track.artwork_url,
  };
}
