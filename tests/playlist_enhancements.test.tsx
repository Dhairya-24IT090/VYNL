import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AddToPlaylistModal } from '../src/components/AddToPlaylistModal';
import { PlaylistDetailPage } from '../src/pages/PlaylistDetailPage';
import { PlayerProvider, usePlayer } from '../src/context/PlayerContext';
import { api } from '../src/services/apiClient';
import indexCss from '../src/index.css?raw';

function PlayingTrack() {
  const { currentTrack } = usePlayer();
  return <div data-testid="playing-track">{currentTrack?.title}</div>;
}

vi.mock('../src/services/apiClient', () => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

describe('Playlist layout beside the docked player', () => {
  it('constrains long titles to the space before the remove button', () => {
    expect(indexCss).toMatch(/\.playlist-listening-page \.track-row-text\s*\{[^}]*min-width:\s*0/);
    expect(indexCss).toMatch(/\.playlist-listening-page \.track-row > div:last-child\s*\{[^}]*flex-shrink:\s*0/);
  });
});

describe('Playlist Enhancements: Swoosh & 5-Song Sliding Window', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('AddToPlaylistModal: adds track, triggers swoosh and auto-closes dialog', async () => {
    const user = userEvent.setup();
    const handleClose = vi.fn();
    const mockTrack = {
      id: 'track-1',
      track_id: 'track-1',
      title: 'Daylight',
      artist: 'David Kushner',
    };

    (api.get as any).mockResolvedValueOnce({
      playlists: [
        { playlist_id: 'pl-1', name: 'Dhairya ke gaane', track_count: 1 },
      ],
    });
    (api.post as any).mockResolvedValueOnce({ success: true });

    render(
      <AddToPlaylistModal
        isOpen={true}
        onClose={handleClose}
        track={mockTrack}
      />
    );

    expect(await screen.findByText('Dhairya ke gaane')).toBeInTheDocument();

    const playlistRow = screen.getByText('Dhairya ke gaane');
    await user.click(playlistRow);

    // Verify post was made
    expect(api.post).toHaveBeenCalledWith(
      '/v1/playlists/pl-1/tracks',
      expect.objectContaining({
        track_id: 'track-1',
        title: 'Daylight',
        artist: 'David Kushner',
      })
    );

    // Dialog has swoosh styles applied
    const dialog = screen.getByTestId('add-to-playlist-dialog');
    expect(dialog).toHaveStyle({ opacity: '0' });

    // Auto-close is called after timeout
    await waitFor(() => {
      expect(handleClose).toHaveBeenCalled();
    }, { timeout: 1000 });
  });

  it('PlaylistDetailPage: renders Add Songs button and toggles search panel', async () => {
    const user = userEvent.setup();
    (api.get as any).mockImplementation((url: string) => {
      if (url.includes('/v1/playlists/pl-1')) {
        return Promise.resolve({
          playlist_id: 'pl-1',
          name: 'My Playlist',
          tracks: [{ track_id: 't-1', title: 'Song 1', artist: 'Artist 1' }],
        });
      }
      if (url.includes('/v1/recommendations/trending')) {
        return Promise.resolve({
          trending: [
            { track_id: 'rec-1', title: 'Rec 1', artist: 'Artist A' },
            { track_id: 'rec-2', title: 'Rec 2', artist: 'Artist B' },
            { track_id: 'rec-3', title: 'Rec 3', artist: 'Artist C' },
            { track_id: 'rec-4', title: 'Rec 4', artist: 'Artist D' },
            { track_id: 'rec-5', title: 'Rec 5', artist: 'Artist E' },
            { track_id: 'rec-6', title: 'Rec 6', artist: 'Artist F' },
          ],
        });
      }
      return Promise.resolve([]);
    });

    render(
      <PlayerProvider>
        <MemoryRouter initialEntries={['/playlists/pl-1']}>
          <Routes>
            <Route path="/playlists/:id" element={<PlaylistDetailPage />} />
          </Routes>
        </MemoryRouter>
      </PlayerProvider>
    );

    const addSongsBtn = await screen.findByTestId('add-songs-btn');
    expect(addSongsBtn).toBeInTheDocument();

    // Click Add Songs button to open search panel
    await user.click(addSongsBtn);
    expect(screen.getByTestId('playlist-search-input')).toBeInTheDocument();
  });

  it('plays the chosen recommendation instead of the first playlist track', async () => {
    const user = userEvent.setup();
    (api.get as any).mockImplementation((url: string) => {
      if (url.includes('/v1/playlists/pl-1')) return Promise.resolve({
        playlist_id: 'pl-1', name: 'My Playlist',
        tracks: [{ track_id: 't-1', title: 'Playlist Song', artist: 'Artist' }],
      });
      if (url.includes('/v1/recommendations/trending')) return Promise.resolve({
        trending: [{ track_id: 'rec-1', title: 'Recommended Song', artist: 'Other Artist', audio_url: '/preview.mp3' }],
      });
      return Promise.resolve([]);
    });

    render(
      <PlayerProvider>
        <PlayingTrack />
        <MemoryRouter initialEntries={['/playlists/pl-1']}>
          <Routes>
            <Route path="/playlists/:id" element={<PlaylistDetailPage />} />
          </Routes>
        </MemoryRouter>
      </PlayerProvider>
    );

    const recommendation = await screen.findByTestId('sliding-window-item-0');
    await user.click(within(recommendation).getByTitle('Preview track'));
    expect(await screen.findByTestId('playing-track')).toHaveTextContent('Recommended Song');
  });

  it('PlaylistDetailPage: displays exactly 5 songs in bottom sliding window and auto-refills when added', async () => {
    const user = userEvent.setup();
    const candidateTracks = [
      { track_id: 'rec-1', title: 'Rec 1', artist: 'Artist A' },
      { track_id: 'rec-2', title: 'Rec 2', artist: 'Artist B' },
      { track_id: 'rec-3', title: 'Rec 3', artist: 'Artist C' },
      { track_id: 'rec-4', title: 'Rec 4', artist: 'Artist D' },
      { track_id: 'rec-5', title: 'Rec 5', artist: 'Artist E' },
      { track_id: 'rec-6', title: 'Rec 6', artist: 'Artist F' },
      { track_id: 'rec-7', title: 'Rec 7', artist: 'Artist G' },
    ];

    (api.get as any).mockImplementation((url: string) => {
      if (url.includes('/v1/playlists/pl-1')) {
        return Promise.resolve({
          playlist_id: 'pl-1',
          name: 'My Playlist',
          tracks: [{ track_id: 't-1', title: 'Song 1', artist: 'Artist 1' }],
        });
      }
      if (url.includes('/v1/recommendations/trending')) {
        return Promise.resolve({
          trending: candidateTracks,
        });
      }
      return Promise.resolve([]);
    });
    (api.post as any).mockResolvedValue({ success: true });

    render(
      <PlayerProvider>
        <MemoryRouter initialEntries={['/playlists/pl-1']}>
          <Routes>
            <Route path="/playlists/:id" element={<PlaylistDetailPage />} />
          </Routes>
        </MemoryRouter>
      </PlayerProvider>
    );

    expect(await screen.findByTestId('recommended-sliding-window-section')).toBeInTheDocument();

    // Verify exactly 5 songs rendered in sliding window
    expect(screen.getByTestId('sliding-window-item-0')).toHaveTextContent('Rec 1');
    expect(screen.getByTestId('sliding-window-item-1')).toHaveTextContent('Rec 2');
    expect(screen.getByTestId('sliding-window-item-2')).toHaveTextContent('Rec 3');
    expect(screen.getByTestId('sliding-window-item-3')).toHaveTextContent('Rec 4');
    expect(screen.getByTestId('sliding-window-item-4')).toHaveTextContent('Rec 5');
    expect(screen.queryByTestId('sliding-window-item-5')).toBeNull();

    // Click single + button on the first recommended track (Rec 1)
    const plusBtn = screen.getByTestId('add-recommended-track-rec-1');
    await user.click(plusBtn);

    // Verify it was added to playlist API
    expect(api.post).toHaveBeenCalledWith(
      '/v1/playlists/pl-1/tracks',
      expect.objectContaining({ track_id: 'rec-1', title: 'Rec 1' })
    );

    // Auto-refill: Rec 6 should immediately slide into the 5th spot, keeping exactly 5 items
    await waitFor(() => {
      expect(screen.getByTestId('sliding-window-item-0')).toHaveTextContent('Rec 2');
      expect(screen.getByTestId('sliding-window-item-4')).toHaveTextContent('Rec 6');
    });
  });
});


describe('Playlist Cover Collage & Edit Metadata Modal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('PlaylistDetailPage: renders 4-song collage when no cover_url and opens Edit modal to update metadata', async () => {
    const user = userEvent.setup();
    const fourTracks = [
      { track_id: 't-1', title: 'Song 1', artist: 'A1', cover_url: 'https://img/1.jpg' },
      { track_id: 't-2', title: 'Song 2', artist: 'A2', cover_url: 'https://img/2.jpg' },
      { track_id: 't-3', title: 'Song 3', artist: 'A3', cover_url: 'https://img/3.jpg' },
      { track_id: 't-4', title: 'Song 4', artist: 'A4', cover_url: 'https://img/4.jpg' },
      { track_id: 't-5', title: 'Song 5', artist: 'A5', cover_url: 'https://img/5.jpg' },
    ];

    (api.get as any).mockImplementation((url: string) => {
      if (url.includes('/v1/playlists/pl-1')) {
        return Promise.resolve({
          playlist_id: 'pl-1',
          name: 'Dhairya ke gaane',
          description: '',
          cover_url: null,
          tracks: fourTracks,
        });
      }
      if (url.includes('/v1/recommendations/trending')) {
        return Promise.resolve({ trending: [] });
      }
      return Promise.resolve([]);
    });

    (api.patch as any).mockResolvedValueOnce({
      playlist_id: 'pl-1',
      name: 'Midnight Drive',
      description: 'Updated vibes',
      cover_url: null,
      tracks: fourTracks,
    });

    render(
      <PlayerProvider>
        <MemoryRouter initialEntries={['/playlists/pl-1']}>
          <Routes>
            <Route path="/playlists/:id" element={<PlaylistDetailPage />} />
          </Routes>
        </MemoryRouter>
      </PlayerProvider>
    );

    expect(await screen.findByText('Dhairya ke gaane')).toBeInTheDocument();

    // 4-song collage is rendered before the playlist name
    expect(screen.getByTestId('playlist-collage-img-0')).toHaveAttribute('src', 'https://img/1.jpg');
    expect(screen.getByTestId('playlist-collage-img-3')).toHaveAttribute('src', 'https://img/4.jpg');

    // Open Edit modal
    await user.click(screen.getByTestId('edit-playlist-btn'));
    expect(screen.getByTestId('edit-playlist-dialog')).toBeInTheDocument();

    const nameInput = screen.getByTestId('edit-playlist-name-input');
    const descInput = screen.getByTestId('edit-playlist-desc-input');
    await user.clear(nameInput);
    await user.type(nameInput, 'Midnight Drive');
    await user.type(descInput, 'Updated vibes');

    await user.click(screen.getByTestId('save-playlist-btn'));

    expect(api.patch).toHaveBeenCalledWith(
      '/v1/playlists/pl-1',
      expect.objectContaining({
        name: 'Midnight Drive',
        description: 'Updated vibes',
        cover_url: null,
      })
    );

    await waitFor(() => {
      expect(screen.getByText('Midnight Drive')).toBeInTheDocument();
      expect(screen.getByText('Updated vibes')).toBeInTheDocument();
    });
  });

  it('PlaylistsPage: renders custom photo when cover_url exists and collage when missing, with edit button', async () => {
    const user = userEvent.setup();
    const { PlaylistsPage } = await import('../src/pages/PlaylistsPage');
    const { AuthContext } = await import('../src/context/AuthContext');

    (api.get as any).mockResolvedValueOnce({
      playlists: [
        {
          playlist_id: 'pl-custom',
          name: 'Custom Art List',
          track_count: 1,
          cover_url: 'https://img/custom.jpg',
          tracks: [{ track_id: 't1', cover_url: 'https://img/1.jpg' }],
        },
        {
          playlist_id: 'pl-collage',
          name: 'Auto Collage List',
          track_count: 4,
          cover_url: null,
          tracks: [
            { track_id: 't1', cover_url: 'https://img/1.jpg' },
            { track_id: 't2', cover_url: 'https://img/2.jpg' },
            { track_id: 't3', cover_url: 'https://img/3.jpg' },
            { track_id: 't4', cover_url: 'https://img/4.jpg' },
          ],
        },
      ],
    });

    (api.patch as any).mockResolvedValueOnce({
      playlist_id: 'pl-custom',
      name: 'Renamed Custom List',
      description: '',
      cover_url: 'https://img/custom.jpg',
      track_count: 1,
      tracks: [{ track_id: 't1', cover_url: 'https://img/1.jpg' }],
    });

    render(
      <AuthContext.Provider
        value={{
          user: { user_id: 'u1', username: 'Dhairya' },
          isAuthenticated: true,
          isLoading: false,
          login: vi.fn(),
          logout: vi.fn(),
          checkSession: vi.fn(),
        }}
      >
        <PlayerProvider>
          <MemoryRouter>
            <PlaylistsPage />
          </MemoryRouter>
        </PlayerProvider>
      </AuthContext.Provider>
    );

    expect(await screen.findByText('Custom Art List')).toBeInTheDocument();
    expect(screen.getByTestId('playlist-cover-custom')).toHaveAttribute('src', 'https://img/custom.jpg');
    expect(screen.getByTestId('playlist-collage-img-0')).toHaveAttribute('src', 'https://img/1.jpg');
    expect(screen.getByTestId('playlist-collage-img-3')).toHaveAttribute('src', 'https://img/4.jpg');

    await user.click(screen.getByTestId('edit-playlist-card-btn-pl-custom'));
    const nameInput = screen.getByTestId('edit-playlist-name-input');
    await user.clear(nameInput);
    await user.type(nameInput, 'Renamed Custom List');
    await user.click(screen.getByTestId('save-playlist-btn'));

    await waitFor(() => {
      expect(screen.getByText('Renamed Custom List')).toBeInTheDocument();
    });
  });
});
