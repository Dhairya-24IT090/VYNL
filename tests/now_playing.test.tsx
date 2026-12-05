import { describe, it, expect, afterEach } from 'vitest'
import { useState } from 'react'
import { render, screen, act, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { NowPlayingBar } from '../src/components/NowPlayingBar'
import { PlayerProvider, usePlayer } from '../src/context/PlayerContext'
import type { Track } from '../src/types'
import indexCss from '../src/index.css?raw'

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

const VolumeHarness = () => {
  const { volume, autoplayEnabled, setVolume } = usePlayer()
  return (
    <>
      <NowPlayingBar />
      <span data-testid="current-volume">{volume}</span>
      <span data-testid="autoplay-enabled">{String(autoplayEnabled)}</span>
      <button onClick={() => setVolume(0.35)}>Set volume elsewhere</button>
    </>
  )
}

describe('Now-playing volume and autoplay controls', () => {
  const originalInnerWidth = window.innerWidth

  afterEach(() => {
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: originalInnerWidth,
    })
  })

  it.each([1440, 390])('controls shared volume and autoplay at %ipx', (width) => {
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: width,
    })
    render(<PlayerProvider><VolumeHarness /></PlayerProvider>)

    const options = screen.getByRole('button', { name: 'Player Options & Volume' })
    expect(options).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(options)
    expect(options).toHaveAttribute('aria-expanded', 'true')
    const slider = screen.getByRole('slider', { name: 'Volume Slider' })
    expect(slider).toHaveValue('0.8')
    fireEvent.change(slider, { target: { value: '0.25' } })
    expect(screen.getByTestId('current-volume')).toHaveTextContent('0.25')
    fireEvent.click(screen.getByRole('button', { name: 'Mute' }))
    expect(slider).toHaveValue('0')
    fireEvent.click(screen.getByRole('button', { name: 'Unmute' }))
    expect(slider).toHaveValue('0.8')
    fireEvent.click(screen.getByRole('button', { name: 'Set volume elsewhere' }))
    expect(slider).toHaveValue('0.35')

    const autoplay = screen.getByRole('button', { name: 'Autoplay' })
    const initial = screen.getByTestId('autoplay-enabled').textContent
    expect(autoplay).toHaveAttribute('aria-pressed', initial)
    fireEvent.click(autoplay)
    expect(screen.getByTestId('autoplay-enabled')).not.toHaveTextContent(initial!)
    expect(autoplay).toHaveAttribute('aria-pressed', String(initial !== 'true'))

    fireEvent.mouseDown(document.body)
    expect(screen.queryByRole('slider', { name: 'Volume Slider' })).not.toBeInTheDocument()
    expect(options).toHaveAttribute('aria-expanded', 'false')
  })

  it('keeps compact volume accessible when the top cradle is hidden', () => {
    expect(indexCss).toMatch(/\.now-playing-root:not\(\.is-mobile-expanded\) \.player-top-notch-cradle,[\s\S]*?display: none/)
    expect(indexCss).toMatch(/\.now-playing-root:not\(\.is-mobile-expanded\) \.player-compact-options-btn\s*\{\s*display: flex/)
  })
})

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
