import { describe, it, expect, afterEach } from 'vitest'
import { useState } from 'react'
import { render, screen, act } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { NowPlayingBar } from '../src/components/NowPlayingBar'
import { PlayerProvider, usePlayer } from '../src/context/PlayerContext'
import type { Track } from '../src/types'

const TestEnrichmentHarness = () => {
  const { playTrack } = usePlayer()

  const minimalTrack: Track = {
    id: 'track-minimal',
    title: 'Sparse Beat',
    duration_seconds: 120,
    audio_url: 'https://cdn.vynl.app/sample.mp3',
    // album and cover_url omitted, artist omitted
  }

  const enrichedTrack: Track = {
    id: 'track-minimal',
    title: 'Sparse Beat (Deluxe Remaster)',
    artist: 'Master Producer',
    album: 'Neon Horizon',
    duration_seconds: 120,
    audio_url: 'https://cdn.vynl.app/sample.mp3',
    cover_url: 'https://cdn.vynl.app/artwork/neon.jpg',
  }

  return (
    <div>
      <NowPlayingBar />
      <button
        data-testid="load-minimal-btn"
        onClick={() => playTrack(minimalTrack)}
      >
        Load Minimal
      </button>
      <button
        data-testid="enrich-track-btn"
        onClick={() => playTrack(enrichedTrack)}
      >
        Enrich Metadata
      </button>
    </div>
  )
}

describe('Task 6 [F5-7]: Now-playing metadata panel', () => {
  it('renders gracefully when track has missing fields, and updates after metadata enrichment', async () => {
    render(
      <MemoryRouter>
        <PlayerProvider>
          <TestEnrichmentHarness />
        </PlayerProvider>
      </MemoryRouter>
    )

    // Initial state before playing
    expect(screen.getByTestId('now-playing-title')).toHaveTextContent('No Track Selected')

    // Load track with missing metadata fields (no album, no cover, no artist)
    act(() => {
      screen.getByTestId('load-minimal-btn').click()
    })

    // Gracefully handles missing fields
    expect(screen.getByTestId('now-playing-title')).toHaveTextContent('Sparse Beat')
    expect(screen.getByTestId('now-playing-artist')).toHaveTextContent('Unknown Artist')
    expect(screen.getByText('No Art')).toBeInTheDocument()

    // Now enrich the track with full album, artist, and cover
    act(() => {
      screen.getByTestId('enrich-track-btn').click()
    })

    // Metadata panel updates immediately
    expect(screen.getByTestId('now-playing-title')).toHaveTextContent('Sparse Beat (Deluxe Remaster)')
    expect(screen.getByTestId('now-playing-artist')).toHaveTextContent('Master Producer • Neon Horizon')
    expect(screen.queryByText('No Art')).not.toBeInTheDocument()
    const img = screen.getByRole('img', { name: 'Sparse Beat (Deluxe Remaster)' })
    expect(img).toHaveAttribute('src', 'https://cdn.vynl.app/artwork/neon.jpg')
  })
})

const ControlledLyricsHarness = () => {
  const [isLyricsOpen, setIsLyricsOpen] = useState(false)
  const { playTrack } = usePlayer()

  return (
    <div>
      <button
        data-testid="seed-track-btn"
        onClick={() =>
          playTrack({
            id: 'track-mobile-lyrics',
            title: 'Starboy',
            artist: 'The Weeknd',
            duration_seconds: 230,
            audio_url: 'https://cdn.vynl.app/sample.mp3',
            lyrics: '[00:00.00] Look what you done',
          })
        }
      >
        Seed
      </button>
      <NowPlayingBar
        isLyricsOpen={isLyricsOpen}
        onToggleLyrics={() => setIsLyricsOpen((prev) => !prev)}
        onOpenLyrics={() => setIsLyricsOpen(true)}
        onCloseLyrics={() => setIsLyricsOpen(false)}
      />
    </div>
  )
}

describe('Mobile & compact viewport lyrics lifecycle', () => {
  const originalInnerWidth = window.innerWidth

  afterEach(() => {
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: originalInnerWidth,
    })
  })

  it('closes lyrics when collapsing full-screen view on mobile and keeps lyrics toggle accessible', () => {
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: 390,
    })

    render(
      <MemoryRouter>
        <PlayerProvider>
          <ControlledLyricsHarness />
        </PlayerProvider>
      </MemoryRouter>
    )

    act(() => {
      screen.getByTestId('seed-track-btn').click()
    })

    const panel = screen.getByTestId('now-playing-panel')
    const lyricsBtn = screen.getByTestId('lyrics-toggle-btn')
    expect(lyricsBtn).toBeInTheDocument()

    // Pop open lyrics from the collapsed mini-player
    act(() => {
      lyricsBtn.click()
    })
    expect(panel).toHaveClass('is-mobile-expanded')
    expect(panel).toHaveClass('lyrics-mode-active')
    expect(screen.getByTestId('lyrics-lines-container')).toBeInTheDocument()

    // Collapse full-screen view to browse the site: lyrics must close too
    act(() => {
      screen.getByTestId('collapse-mobile-player-btn').click()
    })
    expect(panel).not.toHaveClass('is-mobile-expanded')
    expect(panel).not.toHaveClass('lyrics-mode-active')
    expect(screen.queryByTestId('lyrics-lines-container')).not.toBeInTheDocument()

    // Lyrics button remains present to pop lyrics back out
    const reopenedBtn = screen.getByTestId('lyrics-toggle-btn')
    act(() => {
      reopenedBtn.click()
    })
    expect(panel).toHaveClass('is-mobile-expanded')
    expect(panel).toHaveClass('lyrics-mode-active')
    expect(screen.getByTestId('lyrics-lines-container')).toBeInTheDocument()
  })

  it('keeps constant inline lyrics open on desktop viewports (>= 1280px)', () => {
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: 1440,
    })

    render(
      <MemoryRouter>
        <PlayerProvider>
          <ControlledLyricsHarness />
        </PlayerProvider>
      </MemoryRouter>
    )

    const panel = screen.getByTestId('now-playing-panel')
    act(() => {
      screen.getByTestId('lyrics-toggle-btn').click()
    })

    expect(panel).not.toHaveClass('is-mobile-expanded')
    expect(panel).toHaveClass('lyrics-mode-active')
    expect(screen.getByTestId('lyrics-lines-container')).toBeInTheDocument()
  })
})
