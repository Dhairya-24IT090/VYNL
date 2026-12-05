import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../services/apiClient";
import { useAuth } from "../context/AuthContext";
import { usePlayer } from "../context/PlayerContext";
import { TrackRow } from "../components/TrackRow";
import { Heart, Compass, Library, Play, Shuffle } from "lucide-react";

const PAGE_SIZE = 10;

const PageControls = ({ page, total, onChange }) => {
  const pages = Math.ceil(total / PAGE_SIZE);
  if (pages <= 1) return null;
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: "10px", padding: "8px 4px", color: "var(--color-text-secondary)", fontSize: "13px" }}>
      <button className="btn-glass" style={{ padding: "6px 12px" }} disabled={page === 0} onClick={() => onChange(page - 1)} aria-label="Previous page">Prev</button>
      <span>Page {page + 1} of {pages}</span>
      <button className="btn-glass" style={{ padding: "6px 12px" }} disabled={page + 1 >= pages} onClick={() => onChange(page + 1)} aria-label="Next page">Next</button>
    </div>
  );
};

const pageItems = (items, page) => items.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

export const LibraryPage = () => {
  const { isAuthenticated } = useAuth();
  const { playPlaylist } = usePlayer();
  const [tracks, setTracks] = useState([]);
  const [likedTracks, setLikedTracks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savedPage, setSavedPage] = useState(0);
  const [likedPage, setLikedPage] = useState(0);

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

  const lastPage = (total) => Math.max(0, Math.ceil(total / PAGE_SIZE) - 1);
  const savedPageSafe = Math.min(savedPage, lastPage(tracks.length));
  const likedPageSafe = Math.min(likedPage, lastPage(likedTracks.length));

  const renderActions = (list) => (
    <>
      <button className="btn-glass" style={{ display: "flex", alignItems: "center", gap: "8px", padding: "10px 18px" }} onClick={() => playPlaylist(list)} title="Play All">
        <Play size={16} fill="currentColor" /> Play All
      </button>
      <button className="btn-glass" style={{ display: "flex", alignItems: "center", gap: "8px", padding: "10px 18px" }} onClick={() => playPlaylist(list, { shuffle: true })} title="Shuffle">
        <Shuffle size={16} /> Shuffle
      </button>
    </>
  );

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
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", flexWrap: "wrap", marginBottom: "12px" }}>
              <h2 style={{ color: "#FFFFFF", fontSize: "20px", display: "flex", alignItems: "center", gap: "8px" }}><Library size={20} /> Library Songs</h2>
              {tracks.length > 0 && <div style={{ display: "flex", gap: "8px" }}>{renderActions(tracks)}</div>}
            </div>
            {tracks.length ? (
              <>
                <div className="glass-panel" style={{ overflow: "visible" }}>
                  {pageItems(tracks, savedPageSafe).map((track, i) => (
                    <TrackRow key={track.track_id || track.id} track={{ ...track, saved: true, is_liked: likedTracks.some((liked) => liked.track_id === track.track_id) }} index={i} onRemoveFromLibrary={handleRemoveSaved} onRemoveFromLikes={handleRemoveLiked} />
                  ))}
                </div>
                <PageControls page={savedPageSafe} total={tracks.length} onChange={setSavedPage} />
              </>
            ) : <p style={{ color: "var(--color-text-secondary)" }}>No saved songs yet. Use Add to Library on a track.</p>}
          </section>
          <section aria-label="Liked Tracks">
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", flexWrap: "wrap", marginBottom: "12px" }}>
              <h2 style={{ color: "#FFFFFF", fontSize: "20px", display: "flex", alignItems: "center", gap: "8px" }}><Heart size={20} /> Liked Tracks</h2>
              {likedTracks.length > 0 && <div style={{ display: "flex", gap: "8px" }}>{renderActions(likedTracks)}</div>}
            </div>
            {likedTracks.length ? (
              <>
                <div className="glass-panel" style={{ overflow: "visible" }}>
                  {pageItems(likedTracks, likedPageSafe).map((track, i) => (
                    <TrackRow key={track.track_id || track.id} track={{ ...track, is_liked: true, saved: tracks.some((saved) => saved.track_id === track.track_id) }} index={i} onRemoveFromLibrary={handleRemoveSaved} onRemoveFromLikes={handleRemoveLiked} />
                  ))}
                </div>
                <PageControls page={likedPageSafe} total={likedTracks.length} onChange={setLikedPage} />
              </>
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
