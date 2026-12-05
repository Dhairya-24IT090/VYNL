import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../services/apiClient";
import { useAuth } from "../context/AuthContext";
import { TrackRow } from "../components/TrackRow";
import { Heart, Compass, Library } from "lucide-react";

export const LibraryPage = () => {
  const { isAuthenticated } = useAuth();
  const [tracks, setTracks] = useState([]);
  const [likedTracks, setLikedTracks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    let isMounted = true;
    api.get("/v1/library/")
      .then((library) => { if (isMounted) setTracks(library.tracks || []); })
      .catch(() => {})
      .finally(() => { if (isMounted) setLoading(false); });
    api.get("/v1/library/likes")
      .then((likes) => { if (isMounted) setLikedTracks(likes.tracks || []); })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [isAuthenticated]);

  const handleRemoveSaved = (trackId) => {
    setTracks((prev) => prev.filter((t) => (t.track_id || t.id) !== trackId));
  };
  const handleRemoveLiked = (trackId) => {
    setLikedTracks((prev) => prev.filter((t) => (t.track_id || t.id) !== trackId));
  };

  if (!isAuthenticated) {
    return (
      <div style={{ textAlign: "center", padding: "60px 20px" }}>
        <h2 style={{ fontSize: "22px", color: "#FFFFFF", marginBottom: "12px" }}>
          Your Library
        </h2>
        <p style={{ color: "var(--color-text-secondary)", marginBottom: "20px" }}>
          Sign in to view your saved songs and liked tracks.
        </p>
        <Link to="/sign-in" className="btn-glass" style={{ textDecoration: "none" }}>
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div data-testid="page-library" style={{ display: "flex", flexDirection: "column", gap: "28px" }}>
      <header>
        <h1 className="font-display" style={{ fontSize: "28px", color: "#FFFFFF" }}>Your Library</h1>
        <p style={{ color: "var(--color-text-secondary)", fontSize: "15px" }}>
          Saved songs and tracks you like, kept separately
        </p>
      </header>

      {loading ? <p style={{ color: "var(--color-text-tertiary)" }}>Loading library...</p> : (
        <>
          <section aria-label="Library Songs">
            <h2 style={{ color: "#FFFFFF", fontSize: "20px", marginBottom: "12px" }}><Library size={20} /> Library Songs</h2>
            {tracks.length ? (
              <div className="glass-panel" style={{ overflow: "visible" }}>
                {tracks.map((track, i) => (
                  <TrackRow key={track.track_id || track.id} track={{ ...track, saved: true, is_liked: likedTracks.some((liked) => liked.track_id === track.track_id) }} index={i} onRemoveFromLibrary={handleRemoveSaved} onRemoveFromLikes={handleRemoveLiked} />
                ))}
              </div>
            ) : <p style={{ color: "var(--color-text-secondary)" }}>No saved songs yet. Use Add to Library on a track.</p>}
          </section>
          <section aria-label="Liked Tracks">
            <h2 style={{ color: "#FFFFFF", fontSize: "20px", marginBottom: "12px" }}><Heart size={20} /> Liked Tracks</h2>
            {likedTracks.length ? (
              <div className="glass-panel" style={{ overflow: "visible" }}>
                {likedTracks.map((track, i) => (
                  <TrackRow key={track.track_id || track.id} track={{ ...track, is_liked: true, saved: tracks.some((saved) => saved.track_id === track.track_id) }} index={i} onRemoveFromLibrary={handleRemoveSaved} onRemoveFromLikes={handleRemoveLiked} />
                ))}
              </div>
            ) : <p style={{ color: "var(--color-text-secondary)" }}>No liked tracks yet. Tap a heart to help shape recommendations.</p>}
          </section>
          {!tracks.length && !likedTracks.length && (
            <Link to="/discover" className="btn-glass" style={{ textDecoration: "none", alignSelf: "flex-start" }}><Compass size={15} /> Discover Music</Link>
          )}
        </>
      )}
    </div>
  );
};
