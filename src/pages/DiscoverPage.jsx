import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Sparkles, TrendingUp, RefreshCw, LogIn, Loader2 } from "lucide-react";
import { SearchUI } from "../components/SearchUI";
import { TrackCard } from "../components/TrackCard";
import { useAuth } from "../context/AuthContext";
import { api } from "../services/apiClient";
import { getTrackKey } from "../utils/trackPlayback";

export const DiscoverPage = () => {
  const { user, isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const [tracks, setTracks] = useState([]);
  const [feedMode, setFeedMode] = useState("popular");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const fetchDiscoverFeed = useCallback(async ({ refresh = false } = {}) => {
    if (refresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      const params = new URLSearchParams({ limit: "18" });
      if (refresh) {
        params.set("seed", String(Date.now()));
      }
      const data = await api.get(`/v1/recommendations/discover?${params.toString()}`, {
        skipAuth: !isAuthenticated,
      });
      setTracks(Array.isArray(data?.recommendations) ? data.recommendations : []);
      setFeedMode(data?.mode || (isAuthenticated ? "personalized" : "popular"));
    } catch (err) {
      // Fallback to /v1/recommendations/trending for public popular songs if /discover fails
      try {
        const fallback = await api.get("/v1/recommendations/trending?limit=18", {
          skipAuth: true,
        });
        setTracks(Array.isArray(fallback?.trending) ? fallback.trending : []);
        setFeedMode("popular");
      } catch {
        setError(err?.message || "Unable to load recommendations right now.");
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (isAuthLoading) return;
    void fetchDiscoverFeed();
  }, [isAuthLoading, fetchDiscoverFeed]);

  const isPersonalized = isAuthenticated && feedMode === "personalized";

  return (
    <div
      data-testid="page-discover"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "32px",
        width: "100%",
      }}
    >
      <header>
        <h1
          className="font-display"
          style={{
            fontSize: "var(--text-hero)",
            color: "#FFFFFF",
            marginBottom: "8px",
            textTransform: "uppercase",
            letterSpacing: "0.04em",
          }}
        >
          Discover Music
        </h1>
        <p style={{ color: "var(--color-text-secondary)", fontSize: "15px" }}>
          {isAuthenticated
            ? "Explore fresh recommendations tailored to your listening profile, or search any track."
            : "Search for songs or browse today's most popular tracks."}
        </p>
      </header>

      <SearchUI />

      {!isAuthenticated && !isAuthLoading && (
        <div
          className="glass-panel"
          data-testid="discover-signin-banner"
          style={{
            padding: "18px 22px",
            borderRadius: "var(--radius-card)",
            border: "1px solid var(--color-border-active)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "14px",
          }}
        >
          <div>
            <div style={{ fontSize: "15px", fontWeight: 600, color: "#FFFFFF" }}>
              Want personalized picks?
            </div>
            <div style={{ fontSize: "13px", color: "var(--color-text-subtle)", marginTop: "2px" }}>
              Sign in to unlock new song recommendations tailored to your taste.
            </div>
          </div>
          <Link
            to="/sign-in"
            className="btn-primary"
            style={{ textDecoration: "none", fontSize: "13px", padding: "8px 18px" }}
          >
            <LogIn size={15} /> Sign In
          </Link>
        </div>
      )}

      {isAuthenticated && user && !user.onboarding_complete && (
        <div
          className="glass-panel"
          style={{
            padding: "16px 22px",
            borderRadius: "var(--radius-card)",
            border: "1px solid var(--color-border)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "12px",
          }}
        >
          <div style={{ fontSize: "13px", color: "var(--color-text-secondary)" }}>
            Pick your favorite genres and artists for even sharper recommendations.
          </div>
          <Link
            to="/onboarding"
            className="btn-glass"
            style={{ textDecoration: "none", fontSize: "13px", padding: "8px 16px" }}
          >
            Personalize Taste
          </Link>
        </div>
      )}

      <section aria-labelledby="discover-feed-heading">
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "12px",
            marginBottom: "18px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            {isPersonalized ? (
              <Sparkles size={20} color="var(--color-accent)" />
            ) : (
              <TrendingUp size={20} color="var(--color-accent)" />
            )}
            <div>
              <h2
                id="discover-feed-heading"
                style={{ fontSize: "20px", fontWeight: 600, color: "#FFFFFF" }}
              >
                {isPersonalized ? "Recommended For You" : "Popular Songs"}
              </h2>
              <p style={{ fontSize: "13px", color: "var(--color-text-subtle)" }}>
                {isPersonalized
                  ? "Fresh tracks matched to your profile, likes, and playlists"
                  : "Most popular tracks on VYNL right now"}
              </p>
            </div>
          </div>

          {isAuthenticated && (
            <button
              type="button"
              onClick={() => fetchDiscoverFeed({ refresh: true })}
              disabled={loading || refreshing}
              data-testid="discover-refresh-btn"
              className="btn-glass"
              style={{ fontSize: "13px", padding: "8px 16px" }}
            >
              <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
              {refreshing ? "Refreshing..." : "Refresh Picks"}
            </button>
          )}
        </div>

        {loading ? (
          <div
            data-testid="discover-loading"
            className="glass-panel"
            style={{
              padding: "48px 24px",
              borderRadius: "var(--radius-card)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "12px",
              color: "var(--color-text-secondary)",
            }}
          >
            <Loader2 size={20} className="animate-spin" />
            <span>
              {isAuthenticated
                ? "Curating new recommendations for you..."
                : "Loading popular songs..."}
            </span>
          </div>
        ) : error ? (
          <div
            data-testid="discover-error"
            className="glass-panel"
            style={{
              padding: "28px 24px",
              borderRadius: "var(--radius-card)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: "12px",
            }}
          >
            <span style={{ color: "var(--color-text-secondary)", fontSize: "14px" }}>
              {error}
            </span>
            <button
              type="button"
              onClick={() => fetchDiscoverFeed()}
              className="btn-primary"
              style={{ fontSize: "13px", padding: "8px 18px" }}
            >
              Retry
            </button>
          </div>
        ) : tracks.length > 0 ? (
          <div
            data-testid="discover-tracks-grid"
            className="discover-tracks-grid"
          >
            {tracks.map((track, idx) => (
              <TrackCard
                key={getTrackKey(track) || `discover-${idx}`}
                track={track}
              />
            ))}
          </div>
        ) : (
          <div
            className="glass-panel"
            style={{
              padding: "40px 24px",
              textAlign: "center",
              borderRadius: "var(--radius-card)",
              color: "var(--color-text-tertiary)",
              fontSize: "14px",
            }}
          >
            No songs available right now. Try searching above!
          </div>
        )}
      </section>
    </div>
  );
};
