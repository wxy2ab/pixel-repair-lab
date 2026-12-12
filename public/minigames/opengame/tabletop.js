// Keep the station toolbar in sync when a player uses a game's own controls.
(() => {
  const game = window.stationGame
  if (!game) return
  let previous
  let timer
  function publish() {
    const phase = game.phase()
    if (phase === previous) return
    previous = phase
    window.frameElement?.dispatchEvent(new Event('station-game-phase'))
  }
  // A player can restart from the canvas before the next toolbar poll.
  // Publish starts and finishes synchronously while the result is still readable.
  game.publish = publish
  function observe() {
    clearInterval(timer)
    publish()
    if (!document.hidden) timer = setInterval(publish, 150)
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) game.pause()
    observe()
  })
  window.addEventListener('pagehide', () => { clearInterval(timer); game.pause() })
  window.addEventListener('pageshow', observe)
  observe()
})()
