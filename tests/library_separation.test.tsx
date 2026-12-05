import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { LibraryPage } from '../src/pages/LibraryPage';
import { api } from '../src/services/apiClient';

const playPlaylist = vi.hoisted(() => vi.fn());
vi.mock('../src/context/AuthContext', () => ({ useAuth: () => ({ isAuthenticated: true }) }));
vi.mock('../src/context/PlayerContext', () => ({ usePlayer: () => ({ currentTrack: null, playTrack: vi.fn(), addToQueue: vi.fn(), playPlaylist }) }));
vi.mock('../src/services/apiClient', () => ({ api: { get: vi.fn(), post: vi.fn(), delete: vi.fn() } }));

describe('separate liked tracks and library songs', () => {
  beforeEach(() => {
    playPlaylist.mockClear();
  });

  it('plays or shuffles a whole library section and pages through long lists', async () => {
    const user = userEvent.setup();
    const tracks = Array.from({ length: 12 }, (_, i) => ({ track_id: `saved-${i}`, title: `Saved ${i}`, artist: 'Artist' }));
    vi.mocked(api.get).mockImplementation((url: string) => Promise.resolve(url === '/v1/library/' ? { tracks } : { tracks: [] }));

    render(<MemoryRouter><LibraryPage /></MemoryRouter>);
    const saved = await screen.findByRole('region', { name: 'Library Songs' });

    // 12 saved tracks show as 10 rows plus one paging control
    await waitFor(() => expect(within(saved).getAllByTestId(/^track-row-/)).toHaveLength(10));
    expect(within(saved).getByText('Page 1 of 2')).toBeInTheDocument();

    await user.click(within(saved).getByRole('button', { name: 'Next page' }));
    await waitFor(() => expect(within(saved).getAllByTestId(/^track-row-/)).toHaveLength(2));

    await user.click(within(saved).getByRole('button', { name: 'Play All' }));
    expect(playPlaylist).toHaveBeenCalledWith(tracks);
    await user.click(within(saved).getByRole('button', { name: 'Shuffle' }));
    expect(playPlaylist).toHaveBeenCalledWith(tracks, { shuffle: true });
  });

  it('opens the track menu on right click', async () => {
    vi.mocked(api.get).mockImplementation((url: string) => Promise.resolve(url === '/v1/library/' ? {
      tracks: [{ track_id: 'saved-1', title: 'Saved Song', artist: 'Artist' }],
    } : { tracks: [] }));

    render(<MemoryRouter><LibraryPage /></MemoryRouter>);
    const saved = await screen.findByRole('region', { name: 'Library Songs' });
    const row = within(saved).getByTestId('track-row-saved-1');
    fireEvent.contextMenu(row);
    expect(within(saved).getByRole('menu', { name: 'Track actions' })).toBeInTheDocument();
  });

  it('opens the liked track options above the list and keeps library and playlist actions separate', async () => {
    const user = userEvent.setup();
    vi.mocked(api.get).mockImplementation((url: string) => Promise.resolve(url === '/v1/library/likes' ? {
      tracks: [{ track_id: 'liked-1', title: 'Liked Song', artist: 'Artist' }],
    } : { tracks: [] }));
    render(<MemoryRouter><LibraryPage /></MemoryRouter>);
    const liked = await screen.findByRole('region', { name: 'Liked Tracks' });
    const options = await within(liked).findByRole('button', { name: 'Track options menu' });
    expect(options.closest('.glass-panel')).toHaveStyle({ overflow: 'visible' });
    await user.click(options);
    expect(within(liked).getByRole('menu', { name: 'Track actions' })).toBeInTheDocument();
    expect(within(liked).getByRole('menuitem', { name: 'Add to Library' })).toBeInTheDocument();
    expect(within(liked).getByRole('menuitem', { name: 'Add to Playlist' })).toBeInTheDocument();
  });

  it('keeps an existing saved song unliked and liking it does not remove it from the library', async () => {
    const user = userEvent.setup();
    vi.mocked(api.get).mockImplementation((url: string) => Promise.resolve(url === '/v1/library/' ? {
      tracks: [{ track_id: 'saved-1', title: 'Saved Song', artist: 'Artist' }],
    } : { tracks: [] }));
    vi.mocked(api.post).mockResolvedValue({ status: 'liked' });

    render(<MemoryRouter><LibraryPage /></MemoryRouter>);
    const saved = await screen.findByRole('region', { name: 'Library Songs' });
    expect(within(saved).getByText('Saved Song')).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Liked Tracks' })).queryByText('Saved Song')).not.toBeInTheDocument();
    await user.click(within(saved).getByRole('button', { name: 'Like track' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/v1/library/likes', { track_id: 'saved-1' }));
    expect(api.delete).not.toHaveBeenCalled();
    expect(within(saved).getByText('Saved Song')).toBeInTheDocument();
  });
});
