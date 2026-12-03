import type { GridSnapshot, RunFrame, Scenario } from '../shared/types'
import { warehouseMatches, warehousePushDestination } from '../shared/warehouse'
import type { GameSoundCue } from './challengeSound'

export function gridMoveSound(scenario: Scenario, before: GridSnapshot, after: GridSnapshot): GameSoundCue | undefined {
  const box = warehousePushDestination(before, after)
  if (box) {
    if (scenario.warehouse?.targets.some(pad => warehouseMatches(box, pad))) return 'park'
    // Only a permanent corner traps a crate. Another crate or a closed door can move later.
    const wall = (x: number, y: number) => scenario.tiles[y]?.[x] !== '.'
    if ((wall(box.x - 1, box.y) || wall(box.x + 1, box.y)) && (wall(box.x, box.y - 1) || wall(box.x, box.y + 1))) return 'stuck'
    return 'push'
  }
  if (before.devices && after.devices) {
    if (after.devices.keys.length > before.devices.keys.length) return 'pick'
    if (after.devices.switches.length > before.devices.switches.length) return 'activate'
  }
  if (before.player.x !== after.player.x || before.player.y !== after.player.y) return 'walk'
}

export function gridFrameSound(scenario: Scenario, before: GridSnapshot, frame: RunFrame): GameSoundCue | undefined {
  if (frame.issue) {
    if (['blocked', 'boxBlocked', 'fixtureBlocked', 'lockedDoor', 'lockedChest', 'noItem'].includes(frame.issue.code)) return 'blocked'
    return
  }
  switch (frame.action) {
    case 'move': return gridMoveSound(scenario, before, frame.state)
    case 'pick': return 'pick'
    case 'scan': case 'read_map': return 'scan'
    case 'store': case 'submit': return 'activate'
    case 'load': case 'say': case 'step': return 'action'
  }
}
