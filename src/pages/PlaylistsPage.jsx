import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../services/apiClient";
import { useAuth } from "../context/AuthContext";
import { usePlayer } from "../context/PlayerContext";
import { ListMusic, Plus, Trash2, Play, Shuffle, Loader2, Pencil } from "lucide-react";
import { PlaylistCover } from "../components/PlaylistCover";
import { EditPlaylistModal } from "../components/EditPlaylistModal";

export const PlaylistsPage = () => {
  const { isAuthenticated } = useAuth();
  const { playPlaylist } = usePlayer();
  const [playlists, setPlaylists] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [editingPlaylist, setEditingPlaylist] = useState(null);
  const [error, setError] = useState(null);

  const fetchPlaylists = () => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    api
      .get("/v1/playlists/")
      .then((data) => {
        const list = Array.isArray(data) ? data : (data?.playlists || []);
        setPlaylists(list);
      })
      .catch((err) => {
        setError(err?.message || "Failed to load playlists.");
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchPlaylists();
  }, [isAuthenticated]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!name.trim() || creating) return;
    setCreating(true);
    setError(null);
    try {
      const pl = await api.post("/v1/playlists/", { name: name.trim() });
      if (pl && pl.playlist_id) {
        setPlaylists((prev) => [pl, ...prev.filter((p) => p.playlist_id !== pl.playlist_id)]);
      }
      setName("");
      setIsCreating(false);
      fetchPlaylists();
    } catch (err) {
      setError(err?.message || "Failed to create playlist.");
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (e, playlistId) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      await api.delete(`/v1/playlists/${playlistId}`);
      setPlaylists((prev) => prev.filter((p) => p.playlist_id !== playlistId));
    } catch (err) {
      setError(err?.message || "Failed to delete playlist.");
    }
  };

  const handlePlayPlaylist = async (e, playlistId) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      const details = await api.get(`/v1/playlists/${playlistId}`);
      if (details.tracks && details.tracks.length > 0) {
        await playPlaylist(details.tracks, { shuffle: false });
      }
    } catch {}
  };

  const handleShufflePlaylist = async (e, playlistId) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      const details = await api.get(`/v1/playlists/${playlistId}`);
      if (details.tracks && details.tracks.length > 0) {
        await playPlaylist(details.tracks, { shuffle: true });
      }
    } catch {}
  };

  if (!isAuthenticated) {
    return (
      <div style={{ textAlign: "center", padding: "60px 20px" }}>
        <h2 style={{ fontSize: "22px", color: "#FFFFFF", marginBottom: "12px" }}>
          Playlists
        </h2>
        <p style={{ color: "var(--color-text-secondary)", marginBottom: "20px" }}>
          Sign in to create and manage personal playlists.
        </p>
        <Link to="/sign-in" className="btn-glass" style={{ textDecoration: "none" }}>
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div data-testid="page-playlists" style={{ display: "flex", flexDirection: "column", gap: "28px" }}>
      <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "14px" }}>
        <div>
          <h1
            className="font-display"
            style={{ fontSize: "28px", color: "#FFFFFF", marginBottom: "8px", display: "flex", alignItems: "center", gap: "10px" }}
          >
            <ListMusic size={26} /> Playlists
          </h1>
          <p style={{ color: "var(--color-text-secondary)", fontSize: "15px" }}>
            Curate and customize your personal track collections.
          </p>
        </div>

        <button
          onClick={() => {
            setIsCreating((prev) => !prev);
            setError(null);
          }}
          className="btn-glass"
          style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "14px" }}
        >
          <Plus size={16} /> New Playlist
        </button>
      </header>

      {error && (
        <div
          className="glass-panel"
          style={{
            padding: "12px 16px",
            borderColor: "var(--color-danger)",
            color: "var(--color-danger)",
            fontSize: "14px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span>{error}</span>
          <button
            onClick={() => setError(null)}
            style={{ background: "transparent", border: "none", color: "inherit", cursor: "pointer" }}
          >
            ×
          </button>
        </div>
      )}

      {isCreating && (
        <form
          onSubmit={handleCreate}
          className="glass-panel"
          style={{ padding: "20px", display: "flex", gap: "12px", alignItems: "center", flexWrap: "wrap" }}
        >
          <input
            type="text"
            placeholder="Playlist name..."
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={creating}
            autoFocus
            style={{
              flex: 1,
              padding: "10px 14px",
              borderRadius: "var(--radius-md)",
              border: "1px solid var(--color-border)",
              backgroundColor: "rgba(255, 255, 255, 0.05)",
              color: "#FFFFFF",
              fontSize: "14px",
            }}
          />
          <button
            type="submit"
            disabled={creating || !name.trim()}
            className="btn-glass"
            style={{ padding: "10px 20px", display: "flex", alignItems: "center", gap: "6px" }}
          >
            {creating ? <Loader2 size={15} className="animate-spin" /> : null}
            Create
          </button>
          <button
            type="button"
            disabled={creating}
            onClick={() => setIsCreating(false)}
            style={{
              background: "transparent",
              border: "none",
              color: "var(--color-text-secondary)",
              cursor: "pointer",
            }}
          >
            Cancel
          </button>
        </form>
      )}

      {loading ? (
        <p style={{ color: "var(--color-text-tertiary)" }}>Loading playlists...</p>
      ) : playlists.length === 0 ? (
        <div className="glass-panel" style={{ padding: "40px", textAlign: "center" }}>
          <p style={{ color: "var(--color-text-secondary)", marginBottom: "16px" }}>
            You haven't created any playlists yet.
          </p>
          <button
            onClick={() => setIsCreating(true)}
            className="btn-glass"
            style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}
          >
            <Plus size={15} /> Create First Playlist
          </button>
        </div>
      ) : (
        <div className="playlists-grid">
          {playlists.map((pl) => {
            const trackCount = pl.track_count || pl.tracks?.length || 0;
            return (
              <Link
                key={pl.playlist_id}
                to={`/playlists/${pl.playlist_id}`}
                data-testid={`playlist-card-${pl.playlist_id}`}
                className="glass-card hover-lift playlist-card"
                style={{
                  display: "flex",
                  flexDirection: "column",
                  textDecoration: "none",
                  color: "#FFFFFF",
                  borderRadius: "var(--radius-card)",
                  transition: "all var(--duration-normal)",
                  justifyContent: "space-between",
                  position: "relative",
                  background: "linear-gradient(135deg, rgba(255, 255, 255, 0.08) 0%, rgba(255, 255, 255, 0.02) 100%)",
                  border: "1px solid var(--border-glass)",
                  backdropFilter: "blur(var(--blur-glass))",
                  WebkitBackdropFilter: "blur(var(--blur-glass))",
                  boxShadow: "var(--shadow-fan)",
                }}
              >
                <PlaylistCover
                  playlist={pl}
                  className="playlist-card-cover"
                  iconSize={34}
                />

                <div style={{ minWidth: 0 }}>
                  <div
                    className="playlist-card-title"
                    style={{
                      fontSize: "18px",
                      fontWeight: 600,
                      marginBottom: "4px",
                      wordBreak: "break-word",
                      color: "#FFFFFF",
                      letterSpacing: "-0.01em",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {pl.name}
                  </div>
                  <div style={{ fontSize: "12px", color: "rgba(255, 255, 255, 0.6)" }}>
                    {trackCount} {trackCount === 1 ? "track" : "tracks"}
                  </div>
                </div>

                <div className="playlist-card-actions">
                  <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                    {trackCount > 0 && (
                      <>
                        <button
                          onClick={(e) => handlePlayPlaylist(e, pl.playlist_id)}
                          title="Play all"
                          aria-label={`Play ${pl.name}`}
                          className="btn-glass playlist-card-action-pill"
                          style={{
                            borderRadius: "var(--radius-pill)",
                            padding: "6px 12px",
                            minHeight: "36px",
                            display: "flex",
                            alignItems: "center",
                            gap: "6px",
                            fontSize: "12px",
                            fontWeight: 600,
                          }}
                        >
                          <Play size={12} fill="currentColor" />
                          <span className="playlist-card-btn-label">Play</span>
                        </button>
                        <button
                          onClick={(e) => handleShufflePlaylist(e, pl.playlist_id)}
                          title="Shuffle playlist"
                          aria-label={`Shuffle ${pl.name}`}
                          className="btn-glass playlist-card-action-pill"
                          style={{
                            borderRadius: "var(--radius-pill)",
                            padding: "6px 12px",
                            minHeight: "36px",
                            display: "flex",
                            alignItems: "center",
                            gap: "6px",
                            fontSize: "12px",
                            fontWeight: 600,
                          }}
                        >
                          <Shuffle size={12} />
                          <span className="playlist-card-btn-label">Shuffle</span>
                        </button>
                      </>
                    )}
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: "6px", marginLeft: "auto" }}>
                    <button
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setEditingPlaylist(pl);
                      }}
                      title="Edit playlist"
                      aria-label={`Edit ${pl.name}`}
                      data-testid={`edit-playlist-card-btn-${pl.playlist_id}`}
                      className="btn-circle playlist-card-icon-btn"
                      style={{
                        width: "36px",
                        height: "36px",
                        color: "rgba(255, 255, 255, 0.8)",
                      }}
                    >
                      <Pencil size={15} />
                    </button>

                    <button
                      onClick={(e) => handleDelete(e, pl.playlist_id)}
                      title="Delete playlist"
                      aria-label={`Delete ${pl.name}`}
                      className="btn-circle playlist-card-icon-btn"
                      style={{
                        width: "36px",
                        height: "36px",
                        color: "rgba(255, 255, 255, 0.6)",
                      }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      <EditPlaylistModal
        playlist={editingPlaylist}
        isOpen={Boolean(editingPlaylist)}
        onClose={() => setEditingPlaylist(null)}
        onUpdated={(updated) => {
          setPlaylists((prev) =>
            prev.map((item) =>
              item.playlist_id === updated.playlist_id ? updated : item
            )
          );
        }}
      />
    </div>
  );
};
