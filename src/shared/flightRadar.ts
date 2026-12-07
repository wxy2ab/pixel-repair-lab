import type { FlightState } from './flight'
import { FLIGHT_WIDTH, FLIGHT_HZ } from './flightConstants'

const trackingRadius = 26
const lockTicks = 3 * FLIGHT_HZ
const warningTicks = 38
const strikeTicks = 76

/** The sector radar needs an uninterrupted fix. A confirmed barrage stays on its original coordinates. */
export function advanceFlightRadar(state: FlightState): boolean {
  if (!state.config.airDefense) return false
  const { player, tick } = state
  const strike = state.airstrike
  if (strike && tick < strike.endTick) {
    return tick >= strike.fireTick && Math.hypot(player.x - strike.x, player.y - strike.y) <= strike.radius
  }
  state.airstrike = undefined
  const track = state.radarTrack
  if (!track || Math.hypot(player.x - track.x, player.y - track.y) > trackingRadius) {
    state.radarTrack = { x: player.x, y: player.y, since: tick }
  } else if (tick >= track.since + lockTicks) {
    const fireTick = tick + warningTicks
    state.airstrike = { x: player.x, y: player.y, radius: 52, fireTick, endTick: fireTick + strikeTicks }
    state.radarTrack = undefined
  }
  return false
}

export function flightRadarEscape(state: FlightState) {
  const strike = state.airstrike
  if (!strike) return
  const dx = state.player.x - strike.x, dy = state.player.y - strike.y
  const distance = Math.hypot(dx, dy)
  if (distance > strike.radius + 16) return
  if (distance > 4) return { x: dx / distance, y: dy / distance }
  return { x: state.player.x < FLIGHT_WIDTH / 2 ? 1 : -1, y: 0 }
}
