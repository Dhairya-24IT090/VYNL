import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { DiscoverPage } from "../src/pages/DiscoverPage";
import { AuthContext } from "../src/context/AuthContext";
import { PlayerProvider } from "../src/context/PlayerContext";
import { api } from "../src/services/apiClient";

vi.mock("../src/services/apiClient", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../src/services/apiClient")>();
  return {
    ...actual,
    api: {
      get: vi.fn(),
      post: vi.fn(),
      delete: vi.fn(),
    },
  };
});

describe("DiscoverPage recommendations", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows Popular Songs and sign-in banner for non-signed-in users", async () => {
    (api.get as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      mode: "popular",
      recommendations: [
        {
          track_id: "pop-1",
          title: "Blinding Lights",
          artist: "The Weeknd",
          artwork_url: "https://example.com/1.jpg",
          recommendation_reason: "Popular on VYNL",
        },
      ],
    });

    render(
      <MemoryRouter>
        <AuthContext.Provider
          value={{
            user: null,
            isAuthenticated: false,
            isLoading: false,
            login: vi.fn(),
            logout: vi.fn(),
            checkSession: vi.fn(),
          }}
        >
          <PlayerProvider>
            <DiscoverPage />
          </PlayerProvider>
        </AuthContext.Provider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("Popular Songs")).toBeInTheDocument();
      expect(screen.getByText("Blinding Lights")).toBeInTheDocument();
    });
    expect(screen.getByTestId("discover-signin-banner")).toBeInTheDocument();
    expect(screen.queryByTestId("discover-refresh-btn")).not.toBeInTheDocument();
  });

  it("shows personalized Recommended For You songs and supports refresh for signed-in users", async () => {
    const getMock = api.get as ReturnType<typeof vi.fn>;
    getMock
      .mockResolvedValueOnce({
        mode: "personalized",
        recommendations: [
          {
            apple_track_id: 9001,
            title: "Fresh Horizon",
            artist: "Solaris",
            artwork_url: "https://example.com/2.jpg",
            recommendation_reason: "New Pop discovery",
          },
        ],
      })
      .mockResolvedValueOnce({
        mode: "personalized",
        recommendations: [
          {
            apple_track_id: 9002,
            title: "Neon Drift",
            artist: "Midnight Echo",
            artwork_url: "https://example.com/3.jpg",
            recommendation_reason: "Fresh pick for you",
          },
        ],
      });

    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <AuthContext.Provider
          value={{
            user: { user_id: "u-1", username: "Dhairya", onboarding_complete: true },
            isAuthenticated: true,
            isLoading: false,
            login: vi.fn(),
            logout: vi.fn(),
            checkSession: vi.fn(),
          }}
        >
          <PlayerProvider>
            <DiscoverPage />
          </PlayerProvider>
        </AuthContext.Provider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("Recommended For You")).toBeInTheDocument();
      expect(screen.getByText("Fresh Horizon")).toBeInTheDocument();
    });

    await user.click(screen.getByTestId("discover-refresh-btn"));

    await waitFor(() => {
      expect(screen.getByText("Neon Drift")).toBeInTheDocument();
    });
    expect(getMock).toHaveBeenCalledTimes(2);
    expect(getMock.mock.calls[1][0]).toContain("seed=");
  });
});
