import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { HomePage } from '../src/pages/HomePage';
import { api } from '../src/services/apiClient';

const playTrack = vi.hoisted(() => vi.fn());
vi.mock('../src/context/AuthContext', () => ({ useAuth: () => ({ isAuthenticated: false, user: null }) }));
vi.mock('../src/context/PlayerContext', () => ({
  usePlayer: () => ({ currentTrack: null, playTrack, addToQueue: vi.fn(), playPlaylist: vi.fn(), togglePlay: vi.fn() }),
}));
vi.mock('../src/services/apiClient', () => ({ api: { get: vi.fn(), post: vi.fn(), delete: vi.fn() } }));

describe('home fanned shelf', () => {
  it('shows 3 random trending tracks and leaves the rest in rows', async () => {
    const trending = Array.from({ length: 5 }, (_, i) => ({ track_id: `t${i}`, title: `Track ${i}`, artist: 'Artist' }));
    vi.mocked(api.get).mockImplementation((url: string) => Promise.resolve(url.includes('/v1/recommendations/trending') ? { trending } : {}));

    render(<MemoryRouter><HomePage /></MemoryRouter>);

    const fanned = await screen.findAllByTestId(/fanned-card-/);
    const rows = screen.getAllByTestId(/^track-row-/);
    expect(fanned).toHaveLength(3);
    expect(rows).toHaveLength(2);

    const shown = [...fanned, ...rows].map((el) => el.getAttribute('data-testid').replace(/^fanned-card-|^track-row-/, ''));
    expect(new Set(shown)).toEqual(new Set(['t0', 't1', 't2', 't3', 't4']));
  });
});
