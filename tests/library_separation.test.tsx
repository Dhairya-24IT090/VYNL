import { describe, it, expect, vi } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { LibraryPage } from '../src/pages/LibraryPage';
import { api } from '../src/services/apiClient';

vi.mock('../src/context/AuthContext', () => ({ useAuth: () => ({ isAuthenticated: true }) }));
vi.mock('../src/context/PlayerContext', () => ({ usePlayer: () => ({ currentTrack: null, playTrack: vi.fn(), addToQueue: vi.fn() }) }));
vi.mock('../src/services/apiClient', () => ({ api: { get: vi.fn(), post: vi.fn(), delete: vi.fn() } }));

describe('separate liked tracks and library songs', () => {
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
