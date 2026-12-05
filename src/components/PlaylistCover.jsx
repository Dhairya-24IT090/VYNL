import React from "react";
import { ListMusic } from "lucide-react";

/**
 * Reusable playlist artwork component.
 * Renders uploaded cover_url if present; otherwise falls back to a 2x2 collage
 * of the first 4 tracks' artwork (or single artwork / glass icon when < 2 tracks).
 */
export const PlaylistCover = ({
  playlist,
  coverUrlOverride,
  className = "",
  style = {},
  iconSize = 28,
}) => {
  const effectiveCover =
    coverUrlOverride !== undefined ? coverUrlOverride : playlist?.cover_url;

  const trackCovers = (playlist?.tracks || [])
    .map((t) => t?.cover_url || t?.artwork_url)
    .filter(Boolean)
    .slice(0, 4);

  const containerStyle = {
    position: "relative",
    overflow: "hidden",
    backgroundColor: "rgba(255, 255, 255, 0.05)",
    border: "1px solid var(--color-border)",
    flexShrink: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    ...style,
  };

  if (effectiveCover) {
    return (
      <div className={className} style={containerStyle} data-testid="playlist-cover">
        <img
          src={effectiveCover}
          alt={playlist?.name || "Playlist cover"}
          data-testid="playlist-cover-custom"
          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
        />
      </div>
    );
  }

  if (trackCovers.length === 0) {
    return (
      <div className={className} style={containerStyle} data-testid="playlist-cover">
        <ListMusic size={iconSize} color="rgba(255, 255, 255, 0.45)" />
      </div>
    );
  }

  if (trackCovers.length === 1) {
    return (
      <div className={className} style={containerStyle} data-testid="playlist-cover">
        <img
          src={trackCovers[0]}
          alt={playlist?.name || "Playlist cover"}
          data-testid="playlist-cover-single"
          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
        />
      </div>
    );
  }

  return (
    <div
      className={className}
      data-testid="playlist-cover"
      style={{
        ...containerStyle,
        display: "grid",
        gridTemplateColumns: "1fr 1fr",
        gridTemplateRows: "1fr 1fr",
        gap: "1px",
        backgroundColor: "rgba(0, 0, 0, 0.45)",
      }}
    >
      {[0, 1, 2, 3].map((idx) => {
        const src = trackCovers[idx];
        return src ? (
          <img
            key={idx}
            src={src}
            alt=""
            aria-hidden="true"
            data-testid={`playlist-collage-img-${idx}`}
            style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
          />
        ) : (
          <div
            key={idx}
            aria-hidden="true"
            style={{
              width: "100%",
              height: "100%",
              backgroundColor: "rgba(255, 255, 255, 0.04)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <ListMusic size={Math.max(12, Math.round(iconSize * 0.5))} color="rgba(255, 255, 255, 0.25)" />
          </div>
        );
      })}
    </div>
  );
};
