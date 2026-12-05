import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import { PlayerProvider, usePlayer } from '../src/context/PlayerContext'
import { api } from '../src/services/apiClient'

vi.mock('../src/services/apiClient', () => ({ api: { get: vi.fn(), post: vi.fn(() => Promise.resolve()) } }))
vi.mock('../src/services/eventBuffer', () => ({ eventBuffer: { push: vi.fn() } }))

let audio: HTMLAudioElement
const tracks = [
  { id: 'first', title: 'First', audio_url: '/first.mp3' },
  { id: 'second', title: 'Second', audio_url: '/second.mp3' },
]

function Controls() {
  const player = usePlayer()
  return <>
    <span data-testid="track">{player.currentTrack?.id || 'none'}</span>
    <span data-testid="playing">{String(player.isPlaying)}</span>
    <span data-testid="autoplay">{String(player.autoplayEnabled)}</span>
    <button onClick={() => player.playTrack(tracks[0], tracks)}>playlist</button>
    <button onClick={() => player.playTrack(tracks[0], [tracks[0]])}>single</button>
    <button onClick={() => player.playTrack(tracks[1])}>other</button>
    <button onClick={player.nextTrack}>next</button>
    <button onClick={player.togglePlay}>pause</button>
    <button onClick={player.toggleAutoplay}>autoplay</button>
  </>
}

const click = async (label: string) => { await act(async () => { screen.getByText(label).click() }) }
const finish = async () => { await act(async () => { audio.onended?.(new Event('ended')) }) }
const deferred = () => {
  let resolve!: (value: unknown) => void
  const promise = new Promise((r) => { resolve = r })
  return { promise, resolve }
}

function setup() {
  const create = document.createElement.bind(document)
  vi.spyOn(document, 'createElement').mockImplementation(((tag: string, options?: ElementCreationOptions) => {
    const element = create(tag, options)
    if (tag === 'audio') audio = element as HTMLAudioElement
    return element
  }) as typeof document.createElement)
  vi.mocked(api.get).mockImplementation(async (url: string) => {
    if (url.includes('trending')) return { trending: [{ id: 'third', title: 'Third' }, tracks[0]] }
    if (url.includes('stream-link')) return { stream_url: '/third.mp3' }
    return { liked: false }
  })
  render(<PlayerProvider><Controls /></PlayerProvider>)
}

afterEach(() => { vi.restoreAllMocks(); vi.clearAllMocks() })

describe('player autoplay at the end of the queue', () => {
  it('finishes remaining queued tracks, then plays a different trending track', async () => {
    setup()
    await click('playlist')
    await finish()
    expect(screen.getByTestId('track')).toHaveTextContent('second')
    expect(api.get).not.toHaveBeenCalledWith(expect.stringContaining('trending'), expect.anything())
    vi.spyOn(Math, 'random').mockReturnValue(0)
    await finish()
    expect(screen.getByTestId('track')).toHaveTextContent('third')
    expect(screen.getByTestId('playing')).toHaveTextContent('true')
  })

  it('does not autoplay when disabled; manual Next still loops', async () => {
    setup()
    await click('playlist')
    await click('autoplay')
    expect(screen.getByTestId('autoplay')).toHaveTextContent('false')
    await finish()
    await finish()
    expect(screen.getByTestId('track')).toHaveTextContent('second')
    expect(screen.getByTestId('playing')).toHaveTextContent('false')
    expect(api.get).not.toHaveBeenCalledWith(expect.stringContaining('trending'), expect.anything())
    await click('next')
    expect(screen.getByTestId('track')).toHaveTextContent('first')
  })

  it('leaves playback stopped on failed or unplayable recommendations', async () => {
    setup()
    await click('single')
    vi.mocked(api.get).mockRejectedValue(new Error('offline'))
    await finish()
    expect(screen.getByTestId('track')).toHaveTextContent('first')
    expect(screen.getByTestId('playing')).toHaveTextContent('false')
    vi.mocked(api.get).mockResolvedValue({ trending: [tracks[0], { title: 'no id' }] })
    await finish()
    expect(screen.getByTestId('track')).toHaveTextContent('first')
  })

  it('ignores pending recommendations after an explicit track change or toggle off', async () => {
    setup()
    await click('single')
    const pending = deferred()
    vi.mocked(api.get).mockImplementation((url: string) => url.includes('trending') ? pending.promise : Promise.resolve({ liked: false }))
    await finish()
    await click('other')
    await act(async () => { pending.resolve({ trending: [{ id: 'third', audio_url: '/third.mp3' }] }); await pending.promise })
    expect(screen.getByTestId('track')).toHaveTextContent('second')

    await finish()
    const pendingAgain = deferred()
    vi.mocked(api.get).mockImplementation((url: string) => url.includes('trending') ? pendingAgain.promise : Promise.resolve({ liked: false }))
    await click('single')
    await finish()
    await click('autoplay')
    await act(async () => { pendingAgain.resolve({ trending: [{ id: 'third', audio_url: '/third.mp3' }] }); await pendingAgain.promise })
    expect(screen.getByTestId('track')).toHaveTextContent('first')
  })
})
