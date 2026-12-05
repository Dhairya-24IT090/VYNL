import React, { useEffect, useRef, useState } from "react";
import { X, Upload, RotateCcw, Loader2, Check } from "lucide-react";
import { api } from "../services/apiClient";
import { PlaylistCover } from "./PlaylistCover";

/**
 * Resizes and compresses an uploaded image file to a compact square/bounded JPEG data URL.
 * Falls back to raw FileReader data URL when canvas is unavailable (e.g., headless tests).
 */
async function readAndCompressImage(file, maxDimension = 480) {
  const rawDataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.readAsDataURL(file);
  });

  if (typeof document === "undefined") return rawDataUrl;

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      } catch {
        resolve(rawDataUrl);
      }
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}

export const EditPlaylistModal = ({ playlist, isOpen, onClose, onUpdated }) => {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [coverUrl, setCoverUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!isOpen || !playlist) return;
    setName(playlist.name || "");
    setDescription(playlist.description || "");
    setCoverUrl(playlist.cover_url || "");
    setError(null);
  }, [isOpen, playlist]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && !saving) {
        onClose();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, saving, onClose]);

  if (!isOpen || !playlist) return null;

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please select a valid image file.");
      return;
    }
    setError(null);
    try {
      const compressed = await readAndCompressImage(file, 480);
      setCoverUrl(compressed);
    } catch (err) {
      setError(err?.message || "Failed to load selected image.");
    } finally {
      e.target.value = "";
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName || saving) return;

    setSaving(true);
    setError(null);
    try {
      const updated = await api.patch(`/v1/playlists/${playlist.playlist_id}`, {
        name: trimmedName,
        description: description.trim(),
        cover_url: coverUrl || null,
      });
      if (onUpdated) {
        onUpdated(updated);
      }
      onClose();
    } catch (err) {
      setError(err?.message || "Failed to update playlist.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(0, 0, 0, 0.72)",
        backdropFilter: "blur(8px)",
        WebkitBackdropFilter: "blur(8px)",
        zIndex: 220,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
      }}
      onClick={() => !saving && onClose()}
    >
      <div
        className="glass-panel modal-bottom-sheet"
        role="dialog"
        aria-modal="true"
        aria-label="Edit Playlist"
        data-testid="edit-playlist-dialog"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          maxWidth: "460px",
          padding: "24px",
          borderRadius: "var(--radius-panel)",
          backgroundColor: "rgba(18, 18, 22, 0.96)",
          border: "1px solid var(--color-border-active)",
          boxShadow: "var(--shadow-floating)",
          display: "flex",
          flexDirection: "column",
          gap: "18px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <h3 style={{ fontSize: "18px", fontWeight: 600, color: "#FFFFFF", margin: 0 }}>
            Edit Playlist
          </h3>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close edit playlist dialog"
            style={{
              background: "transparent",
              border: "none",
              color: "var(--color-text-tertiary)",
              cursor: "pointer",
              padding: "4px",
            }}
          >
            <X size={20} />
          </button>
        </div>

        {error && (
          <div
            style={{
              padding: "10px 14px",
              borderRadius: "var(--radius-md)",
              backgroundColor: "var(--color-danger-glass)",
              border: "1px solid var(--color-danger)",
              color: "#FFFFFF",
              fontSize: "13px",
            }}
          >
            {error}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          style={{ display: "flex", flexDirection: "column", gap: "16px" }}
        >
          {/* Cover Preview + Upload / Reset Controls */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "16px",
              flexWrap: "wrap",
            }}
          >
            <PlaylistCover
              playlist={playlist}
              coverUrlOverride={coverUrl || null}
              iconSize={30}
              style={{
                width: "96px",
                height: "96px",
                borderRadius: "18px",
              }}
            />

            <div style={{ display: "flex", flexDirection: "column", gap: "8px", flex: 1, minWidth: "160px" }}>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                data-testid="edit-playlist-photo-input"
                onChange={handleFileChange}
                style={{ display: "none" }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={saving}
                data-testid="upload-playlist-photo-btn"
                className="btn-glass"
                style={{
                  fontSize: "13px",
                  padding: "8px 14px",
                  minHeight: "38px",
                  justifyContent: "flex-start",
                }}
              >
                <Upload size={14} /> Upload Photo
              </button>

              {coverUrl && (
                <button
                  type="button"
                  onClick={() => setCoverUrl("")}
                  disabled={saving}
                  data-testid="reset-playlist-photo-btn"
                  className="btn-glass"
                  style={{
                    fontSize: "12px",
                    padding: "6px 12px",
                    minHeight: "34px",
                    justifyContent: "flex-start",
                    color: "var(--color-text-secondary)",
                  }}
                >
                  <RotateCcw size={13} /> Use 4-Song Collage
                </button>
              )}
            </div>
          </div>

          {/* Playlist Name */}
          <label style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "12px", fontWeight: 600, color: "var(--color-text-secondary)" }}>
              Name
            </span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={100}
              required
              disabled={saving}
              data-testid="edit-playlist-name-input"
              placeholder="Playlist name..."
              className="input-glass"
            />
          </label>

          {/* Playlist Description */}
          <label style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontSize: "12px", fontWeight: 600, color: "var(--color-text-secondary)" }}>
              Description
            </span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={500}
              rows={2}
              disabled={saving}
              data-testid="edit-playlist-desc-input"
              placeholder="Add an optional description..."
              className="input-glass"
              style={{ resize: "vertical", minHeight: "64px" }}
            />
          </label>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "flex-end",
              gap: "10px",
              marginTop: "4px",
            }}
          >
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="btn-glass"
              style={{ fontSize: "13px", padding: "8px 18px", minHeight: "40px" }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !name.trim()}
              data-testid="save-playlist-btn"
              className="btn-primary"
              style={{ fontSize: "13px", padding: "8px 20px", minHeight: "40px" }}
            >
              {saving ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
