import { createContext, useContext, useReducer, useRef, useEffect, useCallback } from 'react'

/**
 * PlayerContext
 * ─────────────
 * Global playback state powered by the YouTube IFrame API.
 *
 * Key addition vs Milestone 4:
 *   - iframeContainerRef  exposed so VideoPanel can reposition/show the real iframe
 *   - videoVisible state  toggled by the video button in PlayerBar
 *   - The YT iframe is no longer invisible by default — VideoPanel controls its visibility
 *
 * Exposes:
 *   state      — { queue, currentIndex, status, progress, duration, volume, shuffle, repeat, videoVisible }
 *   actions    — { loadQueue, playAt, togglePlay, next, prev, seek, setVolume, toggleShuffle, toggleRepeat, toggleVideo }
 *   currentSong
 *   iframeContainerRef  — attach to the DOM node that should HOST the iframe
 */

const INITIAL_STATE = {
  queue: [],
  currentIndex: -1,
  status: 'idle',
  progress: 0,
  duration: 0,
  volume: 70,
  shuffle: false,
  repeat: 'none',       // 'none' | 'one' | 'all'
  shuffleOrder: [],
  shufflePos: 0,
  videoVisible: false,  // whether the video panel is open
  playlistMeta: null,   // { playlistId, ownerId } — set when a queue is loaded
}

function playerReducer(state, action) {
  switch (action.type) {
    case 'LOAD_QUEUE': {
      const queue = action.payload.songs
      const startIndex = action.payload.startIndex ?? 0
      const shuffleOrder = buildShuffleOrder(queue.length, startIndex)
      const playlistMeta = action.payload.playlistMeta ?? null
      return { ...state, queue, currentIndex: startIndex, shuffleOrder, shufflePos: 0, status: 'loading', progress: 0, duration: 0, playlistMeta }
    }
    case 'PLAY_AT': {
      const idx = clamp(action.payload, 0, state.queue.length - 1)
      return { ...state, currentIndex: idx, status: 'loading', progress: 0, duration: 0 }
    }
    case 'SET_STATUS':   return { ...state, status: action.payload }
    case 'SET_PROGRESS': return { ...state, progress: action.payload }
    case 'SET_DURATION': return { ...state, duration: action.payload }
    case 'SET_VOLUME':   return { ...state, volume: clamp(action.payload, 0, 100) }
    case 'TOGGLE_SHUFFLE': {
      const shuffle = !state.shuffle
      const shuffleOrder = shuffle ? buildShuffleOrder(state.queue.length, state.currentIndex) : []
      return { ...state, shuffle, shuffleOrder, shufflePos: 0 }
    }
    case 'TOGGLE_REPEAT': {
      const order = ['none', 'all', 'one']
      const next = order[(order.indexOf(state.repeat) + 1) % order.length]
      return { ...state, repeat: next }
    }
    case 'SET_SHUFFLE_POS':   return { ...state, shufflePos: action.payload }
    case 'TOGGLE_VIDEO':      return { ...state, videoVisible: !state.videoVisible }
    case 'SET_VIDEO_VISIBLE': return { ...state, videoVisible: action.payload }
    case 'RESET': return { ...INITIAL_STATE, volume: state.volume }
    default: return state
  }
}

function clamp(val, min, max) { return Math.min(Math.max(val, min), max) }

function buildShuffleOrder(length, startIndex) {
  const indices = Array.from({ length }, (_, i) => i).filter(i => i !== startIndex)
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]]
  }
  return [startIndex, ...indices]
}

const PlayerContext = createContext(null)

export function usePlayer() {
  const ctx = useContext(PlayerContext)
  if (!ctx) throw new Error('usePlayer must be used inside PlayerProvider')
  return ctx
}

export function PlayerProvider({ children }) {
  const [state, dispatch] = useReducer(playerReducer, INITIAL_STATE)
  const playerRef           = useRef(null)   // YT.Player instance
  const iframeContainerRef  = useRef(null)   // DOM node where YT iframe lives
  const progressRef         = useRef(null)   // interval ID
  const stateRef            = useRef(state)
  stateRef.current = state

  // ── Load YT IFrame API SDK ──────────────────────────────
  useEffect(() => {
    if (window.YT && window.YT.Player) { initPlayer(); return }
    const tag = document.createElement('script')
    tag.src = 'https://www.youtube.com/iframe_api'
    document.head.appendChild(tag)
    window.onYouTubeIframeAPIReady = initPlayer
    return () => { window.onYouTubeIframeAPIReady = null }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  function initPlayer() {
    if (playerRef.current || !iframeContainerRef.current) return
    playerRef.current = new window.YT.Player(iframeContainerRef.current, {
      height: '100%',
      width: '100%',
      playerVars: {
        autoplay: 1,
        controls: 0,
        disablekb: 1,
        fs: 0,
        iv_load_policy: 3,
        modestbranding: 1,
        rel: 0,
        playsinline: 1,
        origin: window.location.origin,
      },
      events: {
        onReady:       onPlayerReady,
        onStateChange: onStateChange,
        onError:       onPlayerError,
      },
    })
  }

  function onPlayerReady(event) {
    event.target.setVolume(stateRef.current.volume)
  }

  function onStateChange(event) {
    const YT = window.YT.PlayerState
    switch (event.data) {
      case YT.PLAYING:
        dispatch({ type: 'SET_STATUS', payload: 'playing' })
        dispatch({ type: 'SET_DURATION', payload: Math.round(event.target.getDuration()) })
        startProgressPoll()
        break
      case YT.PAUSED:
        dispatch({ type: 'SET_STATUS', payload: 'paused' })
        stopProgressPoll()
        break
      case YT.ENDED:
        dispatch({ type: 'SET_STATUS', payload: 'ended' })
        stopProgressPoll()
        handleEnded()
        break
      case YT.BUFFERING:
        dispatch({ type: 'SET_STATUS', payload: 'loading' })
        break
    }
  }

  function onPlayerError() {
    dispatch({ type: 'SET_STATUS', payload: 'error' })
    stopProgressPoll()
    setTimeout(() => advanceQueue(1), 1500)
  }

  function handleEnded() {
    const { repeat } = stateRef.current
    if (repeat === 'one') {
      playerRef.current?.seekTo(0)
      playerRef.current?.playVideo()
      return
    }
    advanceQueue(1)
  }

  function startProgressPoll() {
    stopProgressPoll()
    progressRef.current = setInterval(() => {
      const t = playerRef.current?.getCurrentTime?.()
      if (typeof t === 'number') dispatch({ type: 'SET_PROGRESS', payload: Math.round(t) })
    }, 500)
  }

  function stopProgressPoll() {
    if (progressRef.current) { clearInterval(progressRef.current); progressRef.current = null }
  }

  const advanceQueue = useCallback((delta) => {
    const { queue, currentIndex, shuffle, shuffleOrder, shufflePos, repeat } = stateRef.current
    if (!queue.length) return

    if (shuffle && shuffleOrder.length > 0) {
      let nextPos = shufflePos + delta
      if (nextPos >= shuffleOrder.length) {
        if (repeat === 'all') nextPos = 0
        else return
      }
      if (nextPos < 0) nextPos = 0
      dispatch({ type: 'SET_SHUFFLE_POS', payload: nextPos })
      dispatch({ type: 'PLAY_AT', payload: shuffleOrder[nextPos] })
    } else {
      let nextIndex = currentIndex + delta
      if (nextIndex >= queue.length) {
        if (repeat === 'all') nextIndex = 0
        else return
      }
      if (nextIndex < 0) nextIndex = queue.length - 1
      dispatch({ type: 'PLAY_AT', payload: nextIndex })
    }
  }, [])

  // Load video when currentIndex changes
  useEffect(() => {
    const { queue, currentIndex } = state
    if (currentIndex < 0 || !queue[currentIndex]) return
    const videoId = queue[currentIndex].youtube_video_id
    if (!videoId || !playerRef.current) return
    playerRef.current.loadVideoById(videoId)
  }, [state.currentIndex, state.queue])

  // Sync volume
  useEffect(() => {
    playerRef.current?.setVolume?.(state.volume)
  }, [state.volume])

  const actions = {
    loadQueue(songs, startIndex = 0, playlistMeta = null) {
      dispatch({ type: 'LOAD_QUEUE', payload: { songs, startIndex, playlistMeta } })
    },
    playAt(index) { dispatch({ type: 'PLAY_AT', payload: index }) },
    togglePlay() {
      if (!playerRef.current) return
      stateRef.current.status === 'playing'
        ? playerRef.current.pauseVideo()
        : playerRef.current.playVideo()
    },
    next() { advanceQueue(1) },
    prev() {
      if (stateRef.current.progress > 3) {
        playerRef.current?.seekTo(0)
        dispatch({ type: 'SET_PROGRESS', payload: 0 })
      } else {
        advanceQueue(-1)
      }
    },
    seek(seconds) {
      playerRef.current?.seekTo(seconds, true)
      dispatch({ type: 'SET_PROGRESS', payload: Math.round(seconds) })
    },
    setVolume(v) { dispatch({ type: 'SET_VOLUME', payload: v }) },
    toggleShuffle() { dispatch({ type: 'TOGGLE_SHUFFLE' }) },
    toggleRepeat()  { dispatch({ type: 'TOGGLE_REPEAT' }) },
    toggleVideo()   { dispatch({ type: 'TOGGLE_VIDEO' }) },
    closeVideo()    { dispatch({ type: 'SET_VIDEO_VISIBLE', payload: false }) },
  }

  const currentSong = state.queue[state.currentIndex] ?? null

  return (
    <PlayerContext.Provider value={{ state, actions, currentSong, iframeContainerRef }}>
      {children}
    </PlayerContext.Provider>
  )
}
